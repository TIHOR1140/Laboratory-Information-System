const test = require('node:test')
const assert = require('node:assert/strict')
const speakeasy = require('speakeasy')
const pool = require('../src/config/db')
const { verifyTwoFactorLogin, resendTwoFactor } = require('../src/controllers/authController')

function res() { return { status() { return this }, json(body) { this.body = body; return this } } }

test('user ID and OTP alone cannot verify or resend a 2FA login', async () => {
  const original = pool.query
  try {
    pool.query = async () => { throw new Error('database must not be queried') }
    await assert.rejects(verifyTwoFactorLogin({ body: { userId: 'victim', code: '123456' } }, res()), { statusCode: 401 })
    await assert.rejects(resendTwoFactor({ body: { userId: 'victim' } }, res()), { statusCode: 401 })
  } finally { pool.query = original }
})

test('successful TOTP challenge is single-use and invalid challenges are rejected', async () => {
  const original = pool.query
  const secret = speakeasy.generateSecret().base32
  const code = speakeasy.totp({ secret, encoding: 'base32' })
  let used = false
  let attempts = 0
  const challenge = 'a'.repeat(64)
  try {
    pool.query = async (sql) => {
      if (sql.includes('SET attempts = attempts + 1')) {
        if (used || attempts >= 5) return { rowCount: 0, rows: [] }
        attempts++
        return { rowCount: 1, rows: [{ user_id: 'patient' }] }
      }
      if (sql.includes('SELECT * FROM users')) return { rows: [{ id: 'patient', name: 'Patient', role: 'PATIENT', is_active: true, two_factor_enabled: true, two_factor_method: 'TOTP', two_factor_secret: secret }] }
      if (sql.includes('SET consumed_at = NOW()')) {
        if (used) return { rowCount: 0, rows: [] }
        used = true
        return { rowCount: 1, rows: [{ user_id: 'patient' }] }
      }
      if (sql.includes('SELECT COUNT(*) FROM user_sessions')) return { rows: [{ count: '0' }] }
      return { rowCount: 1, rows: [] }
    }
    const result = res()
    await verifyTwoFactorLogin({ body: { challenge, code }, headers: {}, ip: '127.0.0.1' }, result)
    assert.ok(result.body.token)
    await assert.rejects(verifyTwoFactorLogin({ body: { challenge, code } }, res()), { statusCode: 401 })
  } finally { pool.query = original }
})

test('incorrect codes consume the limited challenge attempts', async () => {
  const original = pool.query
  const secret = speakeasy.generateSecret().base32
  const valid = speakeasy.totp({ secret, encoding: 'base32' })
  const wrong = valid === '000000' ? '000001' : '000000'
  let attempts = 0
  try {
    pool.query = async (sql) => {
      if (sql.includes('SET attempts = attempts + 1')) return attempts++ < 5 ? { rowCount: 1, rows: [{ user_id: 'patient' }] } : { rowCount: 0, rows: [] }
      if (sql.includes('SELECT * FROM users')) return { rows: [{ id: 'patient', is_active: true, two_factor_enabled: true, two_factor_method: 'TOTP', two_factor_secret: secret }] }
      throw new Error('unexpected query')
    }
    for (let i = 0; i < 5; i++) await assert.rejects(verifyTwoFactorLogin({ body: { challenge: 'b'.repeat(64), code: wrong } }, res()), { statusCode: 401 })
    await assert.rejects(verifyTwoFactorLogin({ body: { challenge: 'b'.repeat(64), code: valid } }, res()), { statusCode: 401 })
  } finally { pool.query = original }
})
