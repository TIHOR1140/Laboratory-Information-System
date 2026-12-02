const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

const source = path.resolve(__dirname, '../src')
function stub(file, exports) {
  const id = require.resolve(path.join(source, file))
  require.cache[id] = { id, filename: id, loaded: true, exports }
}

test('email delivery failures are surfaced without revealing account existence', async () => {
  const queries = []
  let accountExists = true
  let deliveryFails = true
  const user = { id: 'user-1', name: 'Test User', email: 'test@example.com', is_active: true, password_hash: 'hash', two_factor_enabled: true, two_factor_method: 'EMAIL' }
  stub('config/db.js', { query: async (sql) => {
    queries.push(sql)
    if (sql.startsWith('SELECT id, name FROM users')) return { rows: accountExists ? [user] : [], rowCount: accountExists ? 1 : 0 }
    if (sql.startsWith('SELECT * FROM users WHERE email')) return { rows: [user], rowCount: 1 }
    return { rows: [], rowCount: 1 }
  } })
  stub('utils/password.js', { comparePassword: async () => true, hashPassword: async () => 'hash' })
  stub('services/auditService.js', { logAudit: async () => {} })
  stub('services/emailService.js', {
    sendOTPEmail: async () => { if (deliveryFails) throw new Error('SMTP unavailable') },
    sendPasswordResetEmail: async () => { if (deliveryFails) throw new Error('SMTP unavailable') },
  })
  const controller = require('../src/controllers/authController')
  const response = () => ({ status(code) { this.code = code; return this }, json(body) { this.body = body; return this } })

  await assert.rejects(controller.login({ body: { email: user.email, password: 'password' } }, response()), (error) => error.statusCode === 503 && /could not send/i.test(error.message))

  const failed = response()
  await controller.forgotPassword({ body: { email: user.email } }, failed)
  accountExists = false
  const missing = response()
  await controller.forgotPassword({ body: { email: 'missing@example.com' } }, missing)
  assert.equal(failed.code, 200)
  assert.deepEqual(failed.body, missing.body)
  assert.match(failed.body.message, /attempt to send/i)

  accountExists = true
  deliveryFails = false
  const accepted = response()
  await controller.forgotPassword({ body: { email: user.email } }, accepted)
  assert.deepEqual(accepted.body, missing.body)
  assert.ok(queries.some((sql) => sql.includes('reset_password_token')))
})
