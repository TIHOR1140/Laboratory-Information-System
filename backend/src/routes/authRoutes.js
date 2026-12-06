const express = require('express')
const asyncHandler = require('../utils/asyncHandler')
const { validateBody, required, minLength, email, phone, beforeToday, passwordStrength, oneOf } = require('../utils/validation')
const { registerPatient, verifyRegistration, login, logout, setupTwoFactor, enableTwoFactor, disableTwoFactor, requestDisableTwoFactor, verifyTwoFactorLogin, resendTwoFactor, forgotPassword, resetPassword } = require('../controllers/authController')
const { authenticate } = require('../middleware/auth')
const {
  loginLimiter,
  otpSendLimiter,
  forgotPasswordLimiter,
  registrationLimiter,
  twoFactorLimiter,
} = require('../middleware/rateLimit')

const router = express.Router()

router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validateBody({
    email: [required('Email address'), email('Email address')],
  }),
  asyncHandler(forgotPassword),
)

router.post(
  '/reset-password',
  twoFactorLimiter,
  validateBody({
    token: [required('Token')],
    password: [required('New Password'), passwordStrength('New Password')],
  }),
  asyncHandler(resetPassword),
)

router.post(
  '/register',
  registrationLimiter,
  validateBody({
    name: [required('Name'), minLength('Name', 2)],
    dateOfBirth: [beforeToday('Date of birth')],
    gender: [required('Gender'), oneOf('Gender', ['Male', 'Female', 'Other', 'Prefer not to say'])],
    email: [required('Email address'), email('Email address')],
    phone: [required('Phone number'), phone('Phone number')],
    password: [required('Password'), passwordStrength('Password')],
  }),
  asyncHandler(registerPatient),
)

router.post(
  '/register/verify',
  twoFactorLimiter,
  validateBody({
    registrationId: [required('Registration ID')],
    otp: [required('Verification code'), minLength('Verification code', 6)],
  }),
  asyncHandler(verifyRegistration),
)

router.post(
  '/login',
  loginLimiter,
  validateBody({
    email: [required('Email address'), email('Email address')],
    password: [required('Password')],
  }),
  asyncHandler(login),
)

router.post('/logout', authenticate, asyncHandler(logout))

router.post('/setup-2fa', authenticate, otpSendLimiter, asyncHandler(setupTwoFactor))
router.post('/confirm-2fa', authenticate, twoFactorLimiter, asyncHandler(enableTwoFactor))
router.post('/disable-2fa', authenticate, twoFactorLimiter, asyncHandler(disableTwoFactor))
router.post('/request-disable-2fa', authenticate, otpSendLimiter, asyncHandler(requestDisableTwoFactor))
router.post('/verify-2fa', twoFactorLimiter, asyncHandler(verifyTwoFactorLogin))
router.post('/resend-2fa', otpSendLimiter, asyncHandler(resendTwoFactor))

module.exports = router