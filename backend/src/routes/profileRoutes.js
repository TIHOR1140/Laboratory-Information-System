const express = require('express')
const asyncHandler = require('../utils/asyncHandler')
const { validateBody, optional, minLength, required, passwordStrength, matchesField } = require('../utils/validation')
const { authenticate } = require('../middleware/auth')
const { twoFactorLimiter } = require('../middleware/rateLimit')
const { getProfile, updateProfile, changePassword, getActiveSessions, revokeSession } = require('../controllers/profileController')

const router = express.Router()

router.get('/', authenticate, asyncHandler(getProfile))

router.get('/sessions', authenticate, asyncHandler(getActiveSessions))

router.post(
  '/sessions/revoke',
  authenticate,
  validateBody({
    jti: [required('Session ID')],
  }),
  asyncHandler(revokeSession),
)

router.put(
  '/',
  authenticate,
  validateBody({
    firstName: [optional([minLength('First name', 2)])],
    lastName: [optional([minLength('Last name', 2)])],
    phone: [optional([required('Phone')])],
    emergencyContactNumber: [optional([required('Emergency contact number')])],
    streetAddress: [optional([required('Street address')])],
    city: [optional([required('City')])],
    district: [optional([required('District')])],
    bloodGroup: [],
    allergies: [],
    medicalNotes: [],
  }),
  asyncHandler(updateProfile),
)

router.put(
  '/change-password',
  authenticate,
  twoFactorLimiter,
  validateBody({
    currentPassword: [required('Current password')],
    newPassword: [required('New password'), passwordStrength('New password')],
    confirmPassword: [required('Confirm password'), matchesField('newPassword', 'Confirm password')],
  }),
  asyncHandler(changePassword),
)

module.exports = router