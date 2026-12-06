const express = require('express')
const asyncHandler = require('../utils/asyncHandler')
const { authenticate, authorizeRoles } = require('../middleware/auth')
const { publicLookupLimiter } = require('../middleware/rateLimit')
const { getResultsByAppointment, downloadReportPdf, submitResults, verifyReport } = require('../controllers/resultController')

const router = express.Router()

// Public verification route (bypasses check authentication)
router.get('/verify/:barcode', publicLookupLimiter, asyncHandler(verifyReport))

router.use(authenticate)

// All roles can retrieve results of an appointment
router.get('/appointment/:appointmentId', asyncHandler(getResultsByAppointment))

// Backend-generated official PDF report (signed for patients, unsigned for receptionists)
router.get('/appointment/:appointmentId/report.pdf', asyncHandler(downloadReportPdf))

// Technicians and Admins can log/submit laboratory test results
router.post('/', authorizeRoles('TECHNICIAN', 'ADMIN'), asyncHandler(submitResults))

module.exports = router
