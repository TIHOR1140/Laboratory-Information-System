const dotenv = require('dotenv')

dotenv.config()

const required = ['JWT_SECRET', 'DATABASE_URL']
const missing = required.filter((key) => !process.env[key])

if (missing.length > 0) {
  console.warn(`Missing environment variables: ${missing.join(', ')}`)
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback
}

function parseTrustProxy(value) {
  if (value === undefined || value === '') {
    return process.env.NODE_ENV === 'production' ? 1 : false
  }
  if (value === 'false' || value === '0') return false
  if (value === 'true') {
    console.warn('TRUST_PROXY=true is permissive for IP-based rate limiting; using 1 proxy hop instead.')
    return 1
  }
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : value
}

module.exports = {
  port: process.env.PORT || 4000,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  databaseUrl: process.env.DATABASE_URL || '',
  dbHost: process.env.DB_HOST || '127.0.0.1',
  dbPort: Number(process.env.DB_PORT || 5432),
  dbName: process.env.DB_NAME || 'lis_db',
  dbUser: process.env.DB_USER || 'postgres',
  dbPassword: process.env.DB_PASSWORD || '',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
    windowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    apiMax: parsePositiveInt(process.env.RATE_LIMIT_API_MAX, 1000),
    loginWindowMs: parsePositiveInt(process.env.RATE_LIMIT_LOGIN_WINDOW_MS, 15 * 60 * 1000),
    loginMax: parsePositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 5),
    otpWindowMs: parsePositiveInt(process.env.RATE_LIMIT_OTP_WINDOW_MS, 10 * 60 * 1000),
    otpMax: parsePositiveInt(process.env.RATE_LIMIT_OTP_MAX, 3),
    forgotPasswordWindowMs: parsePositiveInt(process.env.RATE_LIMIT_FORGOT_PASSWORD_WINDOW_MS, 15 * 60 * 1000),
    forgotPasswordMax: parsePositiveInt(process.env.RATE_LIMIT_FORGOT_PASSWORD_MAX, 3),
    registerWindowMs: parsePositiveInt(process.env.RATE_LIMIT_REGISTER_WINDOW_MS, 60 * 60 * 1000),
    registerMax: parsePositiveInt(process.env.RATE_LIMIT_REGISTER_MAX, 5),
    twoFactorMax: parsePositiveInt(process.env.RATE_LIMIT_2FA_MAX, 8),
    publicLookupMax: parsePositiveInt(process.env.RATE_LIMIT_PUBLIC_LOOKUP_MAX, 30),
    chatMax: parsePositiveInt(process.env.RATE_LIMIT_CHAT_MAX, 20),
  },
}
