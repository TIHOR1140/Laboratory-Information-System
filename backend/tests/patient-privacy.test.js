const test = require('node:test')
const assert = require('node:assert/strict')
const pool = require('../src/config/db')
const { getResultsByAppointment, verifyReport } = require('../src/controllers/resultController')
const { getInvoiceByAppointment } = require('../src/controllers/invoiceController')
const { updateProfile } = require('../src/controllers/profileController')

function response() {
  return { statusCode: 200, headers: {}, status(code) { this.statusCode = code; return this }, set(k, v) { this.headers[k] = v; return this }, json(data) { this.body = data; return this } }
}

test('patient results require an owned appointment and staff retain access', async () => {
  const original = pool.query
  try {
    let calls = 0
    pool.query = async (sql, params) => {
      calls++
      if (calls === 1) {
        assert.match(sql, /patient_id = \$3/)
        return { rowCount: params[1] === 'PATIENT' && params[2] !== 'owner' ? 0 : 1 }
      }
      return { rows: [{ result_value: '42' }] }
    }
    await assert.rejects(getResultsByAppointment({ params: { appointmentId: 'a' }, auth: { role: 'PATIENT', sub: 'other' } }, response()), { statusCode: 404 })
    assert.equal(calls, 1)
    for (const auth of [{ role: 'PATIENT', sub: 'owner' }, { role: 'TECHNICIAN', sub: 'staff' }]) {
      calls = 0
      const res = response()
      await getResultsByAppointment({ params: { appointmentId: 'a' }, auth }, res)
      assert.equal(res.body[0].result_value, '42')
    }
    await assert.rejects(getResultsByAppointment({ params: { appointmentId: 'a' }, auth: { role: 'UNKNOWN', sub: 'x' } }, response()), { statusCode: 403 })
  } finally { pool.query = original }
})

test('invoice lookup filters patients by owner', async () => {
  const original = pool.query
  try {
    pool.query = async (sql, params) => {
      assert.match(sql, /a.patient_id = \$3/)
      assert.deepEqual(params, ['a', 'PATIENT', 'other'])
      return { rows: [] }
    }
    await assert.rejects(getInvoiceByAppointment({ params: { appointmentId: 'a' }, auth: { role: 'PATIENT', sub: 'other' } }, response()), { statusCode: 404 })
  } finally { pool.query = original }
})

test('public reference lookup never returns clinical or patient data', async () => {
  const original = pool.query
  try {
    pool.query = async (sql) => { assert.match(sql, /SELECT 1 FROM samples/); return { rows: [{ secret: 'must not be returned' }] } }
    const res = response()
    await verifyReport({ params: { barcode: 'BAR-123456' } }, res)
    assert.deepEqual(res.body, { referenceFound: true })
    assert.equal(res.headers['Cache-Control'], 'no-store')
  } finally { pool.query = original }
})

test('profile update clears supplied empty fields without changing omitted fields', async () => {
  const originalConnect = pool.connect
  const originalQuery = pool.query
  let update
  try {
    pool.connect = async () => ({
      async query(sql, params) {
        if (sql.includes('UPDATE users')) return { rows: [{ id: 'u', name: 'Test User', role: 'PATIENT' }] }
        if (sql.includes('SELECT id FROM user_profiles')) return { rowCount: 1 }
        if (sql.includes('UPDATE user_profiles')) update = { sql, params }
        return { rows: [] }
      },
      release() {},
    })
    pool.query = async (sql) => sql.includes('SELECT * FROM user_profiles') ? { rows: [{ user_id: 'u', allergies: null }] } : { rows: [] }
    await updateProfile({ body: { allergies: '', medicalNotes: null }, auth: { sub: 'u' } }, response())
    assert.match(update.sql, /allergies = \$1, medical_notes = \$2/)
    assert.doesNotMatch(update.sql, /phone =/)
    assert.deepEqual(update.params, [null, null, 'u'])
  } finally { pool.connect = originalConnect; pool.query = originalQuery }
})
