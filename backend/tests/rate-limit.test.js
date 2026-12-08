const { test, beforeEach, after } = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const path = require('node:path')

const source = path.resolve(__dirname, '../src')

function stub(file, exports) {
  const id = require.resolve(path.join(source, file))
  require.cache[id] = { id, filename: id, loaded: true, exports }
}

// Configure predictable test environment before loading app modules
process.env.JWT_SECRET = 'test-jwt-secret-for-rate-limiting-suite-123456'
process.env.DATABASE_URL = 'postgresql://localhost:5432/test_db'
process.env.TRUST_PROXY = '1'
process.env.RATE_LIMIT_ENABLED = 'true'

const testUser = {
  id: 'user-1',
  name: 'Test Patient',
  email: 'patient@example.com',
  role: 'PATIENT',
  is_active: true,
  password_hash: 'hashed-pw',
  two_factor_enabled: false,
  two_factor_method: 'TOTP',
}

let passwordMatches = true

stub('config/db.js', {
  query: async (sql) => {
    if (sql.includes('FROM user_sessions WHERE jti')) {
      return {
        rows: [{ is_revoked: false, expires_at: new Date(Date.now() + 60 * 60 * 1000) }],
        rowCount: 1,
      }
    }
    if (sql.startsWith('SELECT id FROM users WHERE email')) {
      return { rows: [], rowCount: 0 }
    }
    if (sql.startsWith('SELECT id, name FROM users')) {
      return { rows: [testUser], rowCount: 1 }
    }
    if (sql.startsWith('SELECT id, name, email FROM users')) {
      return { rows: [testUser], rowCount: 1 }
    }
    if (sql.startsWith('SELECT * FROM users WHERE email')) {
      return { rows: [testUser], rowCount: 1 }
    }
    if (sql.startsWith('SELECT * FROM users WHERE id')) {
      return {
        rows: [{ ...testUser, two_factor_enabled: true, two_factor_method: 'EMAIL' }],
        rowCount: 1,
      }
    }
    if (sql.includes('UPDATE two_factor_login_challenges SET last_resent_at')) {
      return { rows: [{ user_id: testUser.id }], rowCount: 1 }
    }
    if (sql.includes('COUNT(*) FROM user_sessions')) {
      return { rows: [{ count: '0' }], rowCount: 1 }
    }
    return { rows: [], rowCount: 1 }
  },
})

stub('utils/password.js', {
  comparePassword: async () => passwordMatches,
  hashPassword: async () => 'hashed-pw',
})

stub('services/auditService.js', {
  logAudit: async () => {},
})

stub('services/emailService.js', {
  sendOTPEmail: async () => {},
  sendPasswordResetEmail: async () => {},
})

const env = require('../src/config/env')
const { signToken } = require('../src/utils/jwt')
const rateLimiters = require('../src/middleware/rateLimit')
const createApp = require('../src/app')

const app = createApp()
let server
let baseUrl

async function ensureServer() {
  if (server) return
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
}

async function request(pathname, { method = 'POST', body, headers = {} } = {}) {
  await ensureServer()
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { status: res.status, headers: res.headers, data }
}

async function resetAllLimiters() {
  await Promise.all([
    rateLimiters.apiLimiter.resetAll(),
    rateLimiters.loginLimiter.resetAll(),
    rateLimiters.otpSendLimiter.resetAll(),
    rateLimiters.forgotPasswordLimiter.resetAll(),
    rateLimiters.registrationLimiter.resetAll(),
    rateLimiters.twoFactorLimiter.resetAll(),
    rateLimiters.publicLookupLimiter.resetAll(),
    rateLimiters.chatLimiter.resetAll(),
  ])
}

beforeEach(async () => {
  passwordMatches = true
  await resetAllLimiters()
})

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
  rateLimiters.apiLimiter.shutdown()
  rateLimiters.loginLimiter.shutdown()
  rateLimiters.otpSendLimiter.shutdown()
  rateLimiters.forgotPasswordLimiter.shutdown()
  rateLimiters.registrationLimiter.shutdown()
  rateLimiters.twoFactorLimiter.shutdown()
  rateLimiters.publicLookupLimiter.shutdown()
  rateLimiters.chatLimiter.shutdown()
})

test('rate limit configuration defaults match security requirements', () => {
  assert.equal(env.rateLimit.apiMax, 1000)
  assert.equal(env.rateLimit.windowMs, 15 * 60 * 1000)
  assert.equal(env.rateLimit.loginMax, 5)
  assert.equal(env.rateLimit.loginWindowMs, 15 * 60 * 1000)
  assert.equal(env.rateLimit.otpMax, 3)
  assert.equal(env.rateLimit.otpWindowMs, 10 * 60 * 1000)
  assert.equal(env.rateLimit.forgotPasswordMax, 3)
  assert.equal(env.rateLimit.forgotPasswordWindowMs, 15 * 60 * 1000)
  assert.equal(env.rateLimit.registerMax, 5)
  assert.equal(env.rateLimit.registerWindowMs, 60 * 60 * 1000)
  assert.equal(env.trustProxy, 1)
})

test('login rate limiter allows 5 failed attempts per 15 min, returns 429 on 6th, and skips successful logins', async () => {
  passwordMatches = true
  for (let i = 0; i < 6; i++) {
    const res = await request('/api/auth/login', {
      body: { email: testUser.email, password: 'ValidPassword1!' },
    })
    assert.equal(res.status, 200)
  }

  passwordMatches = false
  for (let i = 0; i < 5; i++) {
    const res = await request('/api/auth/login', {
      body: { email: testUser.email, password: 'WrongPassword1!' },
    })
    assert.equal(res.status, 401)
  }

  const blocked = await request('/api/auth/login', {
    body: { email: testUser.email, password: 'WrongPassword1!' },
  })
  assert.equal(blocked.status, 429)
  assert.match(blocked.data.message, /too many failed login attempts/i)
  assert.ok(blocked.data.retryAfterSeconds > 0)
  assert.ok(blocked.headers.get('retry-after'))
  assert.ok(blocked.headers.get('ratelimit-limit'))
  assert.doesNotMatch(JSON.stringify(blocked.data), /127\.0\.0\.1|patient@example\.com|password/i)

  // Even a valid password for the locked-out user must stay blocked until the window resets
  passwordMatches = true
  const blockedValid = await request('/api/auth/login', {
    body: { email: testUser.email, password: 'ValidPassword1!' },
  })
  assert.equal(blockedValid.status, 429)

  // Another user on the same IP is not locked out
  const otherUserRes = await request('/api/auth/login', {
    body: { email: 'other@example.com', password: 'ValidPassword1!' },
  })
  assert.equal(otherUserRes.status, 200)
})

test('OTP sending routes allow 3 requests per 10 min and return 429 on 4th', async () => {
  const challenge = 'a'.repeat(64)
  for (let i = 0; i < 3; i++) {
    const res = await request('/api/auth/resend-2fa', {
      body: { challenge },
    })
    assert.equal(res.status, 200)
  }

  const blockedPublic = await request('/api/auth/resend-2fa', {
    body: { challenge },
  })
  assert.equal(blockedPublic.status, 429)
  assert.match(blockedPublic.data.message, /too many verification code requests/i)

  await resetAllLimiters()

  const authToken = signToken(testUser, 'jti-1')
  for (let i = 0; i < 3; i++) {
    const res = await request('/api/auth/setup-2fa', {
      headers: { Authorization: `Bearer ${authToken}` },
      body: { method: 'EMAIL' },
    })
    assert.equal(res.status, 200)
  }

  const blockedSetup = await request('/api/auth/setup-2fa', {
    headers: { Authorization: `Bearer ${authToken}` },
    body: { method: 'EMAIL' },
  })
  assert.equal(blockedSetup.status, 429)

  await resetAllLimiters()

  for (let i = 0; i < 3; i++) {
    const res = await request('/api/auth/request-disable-2fa', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
    assert.equal(res.status, 200)
  }

  const blockedDisable = await request('/api/auth/request-disable-2fa', {
    headers: { Authorization: `Bearer ${authToken}` },
  })
  assert.equal(blockedDisable.status, 429)
})

test('forgot password allows 3 requests per 15 min and returns 429 on 4th without leaking existence', async () => {
  for (let i = 0; i < 3; i++) {
    const res = await request('/api/auth/forgot-password', {
      body: { email: 'anyone@example.com' },
    })
    assert.equal(res.status, 200)
  }

  const blocked = await request('/api/auth/forgot-password', {
    body: { email: 'anyone@example.com' },
  })
  assert.equal(blocked.status, 429)
  assert.match(blocked.data.message, /too many password reset requests/i)
  assert.doesNotMatch(JSON.stringify(blocked.data), /anyone@example\.com|exists|account/i)
})

test('patient registration allows 5 requests per hour and returns 429 on 6th', async () => {
  const payload = {
    name: 'Jane Doe',
    dateOfBirth: '1995-05-10',
    gender: 'Female',
    email: 'jane.doe@example.com',
    phone: '0771234567',
    password: 'StrongPassword1',
  }

  for (let i = 0; i < 5; i++) {
    const res = await request('/api/auth/register', { body: payload })
    assert.equal(res.status, 200)
  }

  const blocked = await request('/api/auth/register', { body: payload })
  assert.equal(blocked.status, 429)
  assert.match(blocked.data.message, /too many registration attempts/i)
})

test('general API rate limiter allows 1000 requests per 15 min, returns 429 on 1001st, and skips health check', async () => {
  for (let i = 0; i < 1000; i++) {
    const res = await request('/api/tests', { method: 'GET' })
    assert.equal(res.status, 401)
  }

  const blocked = await request('/api/tests', { method: 'GET' })
  assert.equal(blocked.status, 429)
  assert.match(blocked.data.message, /too many requests/i)

  const health = await request('/api/health', { method: 'GET' })
  assert.equal(health.status, 200)
  assert.equal(health.data.status, 'ok')
})

test('rate limiter tracks distinct client IPs behind a trusted proxy', async () => {
  passwordMatches = false

  for (let i = 0; i < 5; i++) {
    const res = await request('/api/auth/login', {
      headers: { 'X-Forwarded-For': '203.0.113.10' },
      body: { email: testUser.email, password: 'WrongPassword1!' },
    })
    assert.equal(res.status, 401)
  }

  const blockedFirstIp = await request('/api/auth/login', {
    headers: { 'X-Forwarded-For': '203.0.113.10' },
    body: { email: testUser.email, password: 'WrongPassword1!' },
  })
  assert.equal(blockedFirstIp.status, 429)

  const secondIp = await request('/api/auth/login', {
    headers: { 'X-Forwarded-For': '203.0.113.11' },
    body: { email: testUser.email, password: 'WrongPassword1!' },
  })
  assert.equal(secondIp.status, 401)
})
