const { rateLimit, MemoryStore, ipKeyGenerator } = require('express-rate-limit')
const { rateLimit: rateLimitConfig } = require('../config/env')

/**
 * Key authenticated requests by user ID when available, falling back to a normalized IP key.
 */
function userOrIpKeyGenerator(req) {
  if (req.auth?.sub) {
    return `user:${req.auth.sub}`
  }
  return `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`
}

/**
 * Create a rate-limiting middleware backed by express-rate-limit.
 */
function createRateLimiter({
  name = 'rate-limiter',
  windowMs = 15 * 60 * 1000,
  limit = 100,
  message = 'Too many requests. Please try again later.',
  keyGenerator,
  skip,
  skipSuccessfulRequests = false,
  enabled = rateLimitConfig.enabled,
} = {}) {
  const store = new MemoryStore()

  const limiter = rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    passOnStoreError: true,
    store,
    ...(keyGenerator ? { keyGenerator } : {}),
    skip: (req, res) => {
      if (!enabled) return true
      if (typeof skip === 'function') return Boolean(skip(req, res))
      return false
    },
    handler: (req, res) => {
      console.warn(`[RateLimit:${name}] Limit exceeded path=${req.baseUrl || ''}${req.path || ''}`)
      return res.status(429).json({
        message,
      })
    },
  })

  limiter.resetAll = () => store.resetAll()
  limiter.shutdown = () => store.shutdown()

  return limiter
}

const apiLimiter = createRateLimiter({
  name: 'api',
  windowMs: rateLimitConfig.windowMs,
  limit: rateLimitConfig.apiMax,
  skip: (req) => req.path === '/health',
  message: 'Too many requests. Please slow down and try again later.',
})

const loginLimiter = createRateLimiter({
  name: 'login',
  windowMs: rateLimitConfig.loginWindowMs,
  limit: rateLimitConfig.loginMax,
  skipSuccessfulRequests: true,
  message: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
})

const otpSendLimiter = createRateLimiter({
  name: 'otp-send',
  windowMs: rateLimitConfig.otpWindowMs,
  limit: rateLimitConfig.otpMax,
  keyGenerator: userOrIpKeyGenerator,
  message: 'Too many verification code requests. Please wait 10 minutes before trying again.',
})

const forgotPasswordLimiter = createRateLimiter({
  name: 'forgot-password',
  windowMs: rateLimitConfig.forgotPasswordWindowMs,
  limit: rateLimitConfig.forgotPasswordMax,
  message: 'Too many password reset requests. Please wait 15 minutes before trying again.',
})

const registrationLimiter = createRateLimiter({
  name: 'registration',
  windowMs: rateLimitConfig.registerWindowMs,
  limit: rateLimitConfig.registerMax,
  message: 'Too many registration attempts. Please wait an hour before trying again.',
})

const twoFactorLimiter = createRateLimiter({
  name: 'two-factor',
  windowMs: rateLimitConfig.windowMs,
  limit: rateLimitConfig.twoFactorMax,
  keyGenerator: userOrIpKeyGenerator,
  skipSuccessfulRequests: true,
  message: 'Too many failed verification attempts. Please wait 15 minutes before trying again.',
})

const publicLookupLimiter = createRateLimiter({
  name: 'public-lookup',
  windowMs: rateLimitConfig.windowMs,
  limit: rateLimitConfig.publicLookupMax,
  message: 'Too many report verification requests. Please try again later.',
})

const chatLimiter = createRateLimiter({
  name: 'chat',
  windowMs: rateLimitConfig.windowMs,
  limit: rateLimitConfig.chatMax,
  message: 'Too many assistant messages sent in a short time. Please wait a moment and try again.',
})

module.exports = {
  createRateLimiter,
  userOrIpKeyGenerator,
  apiLimiter,
  loginLimiter,
  otpSendLimiter,
  forgotPasswordLimiter,
  registrationLimiter,
  twoFactorLimiter,
  publicLookupLimiter,
  chatLimiter,
}
