const pool = require('../config/db')
const HttpError = require('../utils/httpError')
const { logAudit } = require('../services/auditService')
const { sendResultReadySms } = require('../services/smsService')
const { checkIsNormal, resolveGenderReferenceRange } = require('../utils/referenceRange')
const { sendReportReadyEmail } = require('../services/emailService')
const { generateReportPdfBuffer } = require('../utils/reportPdfGenerator')

async function dispatchReportReadyEmail(appointmentId) {
  const apptRes = await pool.query(
    `
      SELECT a.*, u.name as patient_name, u.email as patient_email, s.barcode
      FROM appointments a
      JOIN users u ON a.patient_id = u.id
      LEFT JOIN samples s ON a.id = s.appointment_id
      WHERE a.id = $1
    `,
    [appointmentId]
  )

  if (apptRes.rows.length === 0) return { status: 'failed', reason: 'Patient details could not be found.' }
  const appointment = apptRes.rows[0]
  if (!appointment.patient_email) return { status: 'skipped', reason: 'No email address is available.' }

  const resultsRes = await pool.query(
    `
      SELECT tr.*,
             t.name as test_name,
             t.code as test_code,
             COALESCE(tp.name, t.name) as parameter_name,
             COALESCE(tr.unit, tp.unit, t.unit) as unit,
             COALESCE(
               NULLIF(tr.reference_range, ''),
               CASE
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'male' THEN tp.male_reference_range
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'female' THEN tp.female_reference_range
                 ELSE NULL
               END,
               tp.reference_range,
               t.reference_range
             ) as reference_range
      FROM test_results tr
      JOIN appointments a ON tr.appointment_id = a.id
      JOIN tests t ON tr.test_id = t.id
      LEFT JOIN test_parameters tp ON tr.parameter_id = tp.id
      LEFT JOIN patients p ON a.patient_id = p.user_id
      LEFT JOIN user_profiles up ON a.patient_id = up.user_id
      WHERE tr.appointment_id = $1
      ORDER BY t.name, tp.display_order ASC, tr.entered_at ASC
    `,
    [appointmentId]
  )

  const results = resultsRes.rows
  const pdfBuffer = await generateReportPdfBuffer(appointment, results)
  const testNames = [...new Set(results.map((r) => r.test_name).filter(Boolean))]

  return sendReportReadyEmail({
    toEmail: appointment.patient_email,
    patientName: appointment.patient_name,
    appointment,
    testNames,
    pdfBuffer,
  })
}

async function getResultsByAppointment(req, res) {
  const { appointmentId } = req.params

  const allowedRoles = ['PATIENT', 'RECEPTIONIST', 'TECHNICIAN', 'ADMIN']
  if (!allowedRoles.includes(req.auth.role)) throw new HttpError(403, 'You are not allowed to access this resource.')
  const appointment = await pool.query(
    'SELECT id FROM appointments WHERE id = $1 AND ($2 <> \'PATIENT\' OR patient_id = $3)',
    [appointmentId, req.auth.role, req.auth.sub],
  )
  if (!appointment.rowCount) throw new HttpError(404, 'Appointment not found.')

  const result = await pool.query(
    `
      SELECT tr.*, 
             t.name as test_name, 
             t.code as test_code, 
             COALESCE(tp.name, t.name) as parameter_name,
             COALESCE(tr.unit, tp.unit, t.unit) as unit,
             COALESCE(
               NULLIF(tr.reference_range, ''),
               CASE
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'male' THEN tp.male_reference_range
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'female' THEN tp.female_reference_range
                 ELSE NULL
               END,
               tp.reference_range,
               t.reference_range
             ) as reference_range
      FROM test_results tr
      JOIN appointments a ON tr.appointment_id = a.id
      JOIN tests t ON tr.test_id = t.id
      LEFT JOIN test_parameters tp ON tr.parameter_id = tp.id
      LEFT JOIN patients p ON a.patient_id = p.user_id
      LEFT JOIN user_profiles up ON a.patient_id = up.user_id
      WHERE tr.appointment_id = $1
      ORDER BY t.name, tp.display_order ASC, tr.entered_at ASC
    `,
    [appointmentId]
  )

  res.status(200).json(result.rows)
}

async function downloadReportPdf(req, res) {
  const { appointmentId } = req.params
  const { role, sub: userId } = req.auth

  const apptRes = await pool.query(
    `
      SELECT a.*, u.name as patient_name, u.email as patient_email, s.barcode
      FROM appointments a
      JOIN users u ON a.patient_id = u.id
      LEFT JOIN samples s ON a.id = s.appointment_id
      WHERE a.id = $1
    `,
    [appointmentId]
  )

  if (apptRes.rows.length === 0) {
    throw new HttpError(404, 'Appointment not found.')
  }

  const appointment = apptRes.rows[0]

  if (role === 'PATIENT' && appointment.patient_id !== userId) {
    throw new HttpError(403, 'You are not authorized to access this report.')
  }

  const resultsRes = await pool.query(
    `
      SELECT tr.*,
             t.name as test_name,
             t.code as test_code,
             COALESCE(tp.name, t.name) as parameter_name,
             COALESCE(tr.unit, tp.unit, t.unit) as unit,
             COALESCE(
               NULLIF(tr.reference_range, ''),
               CASE
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'male' THEN tp.male_reference_range
                 WHEN LOWER(COALESCE(p.gender, up.gender)) = 'female' THEN tp.female_reference_range
                 ELSE NULL
               END,
               tp.reference_range,
               t.reference_range
             ) as reference_range
      FROM test_results tr
      JOIN appointments a ON tr.appointment_id = a.id
      JOIN tests t ON tr.test_id = t.id
      LEFT JOIN test_parameters tp ON tr.parameter_id = tp.id
      LEFT JOIN patients p ON a.patient_id = p.user_id
      LEFT JOIN user_profiles up ON a.patient_id = up.user_id
      WHERE tr.appointment_id = $1
      ORDER BY t.name, tp.display_order ASC, tr.entered_at ASC
    `,
    [appointmentId]
  )

  // Patients always receive the signed report; receptionists always receive an unsigned copy for physical signing
  let includeSignature = true
  if (role === 'RECEPTIONIST') {
    includeSignature = false
  } else if (role !== 'PATIENT' && req.query.signed === 'false') {
    includeSignature = false
  }

  const pdfBuffer = await generateReportPdfBuffer(appointment, resultsRes.rows, {
    includeSignature,
  })

  const fileIdentifier = appointment.barcode || String(appointment.id).slice(0, 8)
  const disposition = req.query.download === '1' ? 'attachment' : 'inline'

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `${disposition}; filename="LifeCare_Report_${fileIdentifier}.pdf"`)
  res.status(200).send(pdfBuffer)
}

async function submitResults(req, res) {
  const { appointmentId, results } = req.body // results is array of { testId, parameterId, resultValue, isNormal }
  const userId = req.auth.sub

  if (!appointmentId || !results || !Array.isArray(results) || results.length === 0) {
    throw new HttpError(400, 'Appointment ID and results array are required.')
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Verify appointment exists and fetch patient gender
    const apptResult = await client.query(
      `
        SELECT a.status, COALESCE(p.gender, up.gender) as patient_gender
        FROM appointments a
        LEFT JOIN patients p ON a.patient_id = p.user_id
        LEFT JOIN user_profiles up ON a.patient_id = up.user_id
        WHERE a.id = $1
      `,
      [appointmentId]
    )
    if (apptResult.rows.length === 0) {
      throw new HttpError(404, 'Appointment not found.')
    }
    const patientGender = apptResult.rows[0].patient_gender

    // Insert/upsert each result
    for (const r of results) {
      const { testId, parameterId, resultValue, isNormal } = r
      if (!testId || resultValue === undefined) {
        throw new HttpError(400, 'Each result must include testId and resultValue.')
      }

      // Fetch unit & gender-specific reference_range from parameter if available, else test
      let unit = r.unit || null
      let referenceRange = null

      if (parameterId) {
        const paramRes = await client.query(
          'SELECT unit, reference_range, male_reference_range, female_reference_range FROM test_parameters WHERE id = $1',
          [parameterId]
        )
        if (paramRes.rows.length > 0) {
          unit = unit || paramRes.rows[0].unit
          referenceRange = resolveGenderReferenceRange(paramRes.rows[0], patientGender)
        }
      }
      if (!unit || !referenceRange) {
        const testRes = await client.query('SELECT unit, reference_range FROM tests WHERE id = $1', [testId])
        if (testRes.rows.length > 0) {
          unit = unit || testRes.rows[0].unit
          referenceRange = referenceRange || testRes.rows[0].reference_range
        }
      }
      referenceRange = referenceRange || r.referenceRange || null

      const finalIsNormal = (isNormal !== undefined && isNormal !== null)
        ? Boolean(isNormal)
        : checkIsNormal(resultValue, referenceRange)

      await client.query(
        `
          INSERT INTO test_results (appointment_id, test_id, parameter_id, result_value, unit, reference_range, is_normal, entered_by, entered_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
          ON CONFLICT (appointment_id, test_id, parameter_id)
          DO UPDATE SET result_value = EXCLUDED.result_value, 
                        unit = EXCLUDED.unit,
                        reference_range = EXCLUDED.reference_range,
                        is_normal = EXCLUDED.is_normal, 
                        entered_by = EXCLUDED.entered_by, 
                        entered_at = NOW()
        `,
        [appointmentId, testId, parameterId || null, String(resultValue).trim(), unit, referenceRange, finalIsNormal, userId]
      )
    }

    // Mark appointment as COMPLETED
    await client.query(
      `
        UPDATE appointments
        SET status = 'COMPLETED', updated_at = NOW()
        WHERE id = $1
      `,
      [appointmentId]
    )

    // Mark samples as COMPLETED
    await client.query(
      `
        UPDATE samples
        SET status = 'COMPLETED', updated_at = NOW()
        WHERE appointment_id = $1
      `,
      [appointmentId]
    )

    await client.query('COMMIT')

    await logAudit(userId, 'Submit Test Results', `Submitted ${results.length} test results for appointment ${appointmentId} and completed tests`).catch((err) => console.error('Failed to audit result submission:', err.message))

    // Send SMS notification if patient has SMS enabled (non-blocking on failure)
    let smsStatus = { status: 'failed', reason: 'SMS notification could not be processed.' }
    try {
      const patientRes = await pool.query(
        `
          SELECT u.name AS user_name,
                 COALESCE(p.phone, up.phone) AS phone,
                 COALESCE(p.sms_enabled, TRUE) AS sms_enabled,
                 COALESCE(p.notification_preference, 'BOTH') AS notification_preference,
                 s.barcode
          FROM appointments a
          JOIN users u ON a.patient_id = u.id
          LEFT JOIN patients p ON p.user_id = u.id
          LEFT JOIN user_profiles up ON up.user_id = u.id
          LEFT JOIN samples s ON s.appointment_id = a.id
          WHERE a.id = $1
          LIMIT 1
        `,
        [appointmentId]
      )

      if (patientRes.rows.length > 0) {
        const { user_name, phone, sms_enabled, notification_preference, barcode } = patientRes.rows[0]
        const wantsSms = sms_enabled && ['SMS', 'BOTH'].includes(notification_preference)

        if (!phone) {
          smsStatus = { status: 'skipped', reason: 'No phone number is available.' }
          console.warn(`[SMS Skipped] No phone number found for patient "${user_name}" (appointment ${appointmentId}).`)
        } else if (!wantsSms) {
          smsStatus = { status: 'skipped', reason: 'SMS notifications are disabled for this patient.' }
          console.log(`[SMS Skipped] SMS notifications disabled for patient "${user_name}" (appointment ${appointmentId}).`)
        } else {
          const referenceCode = barcode || appointmentId.slice(0, 8).toUpperCase()
          const smsOutcome = await sendResultReadySms({
            phone,
            patientName: user_name,
            referenceCode,
          })

          if (smsOutcome.sent) {
            smsStatus = { status: 'accepted' }
            try {
            await pool.query(
              `UPDATE reports SET sent_via_sms = TRUE, updated_at = NOW() WHERE appointment_id = $1`,
              [appointmentId]
            )
            await logAudit(userId, 'Send Result Ready SMS', `Sent result-ready SMS to ${smsOutcome.recipient} for appointment ${appointmentId}`)
            } catch (recordErr) {
              console.error('Failed to record SMS status:', recordErr.message)
            }
          } else {
            smsStatus = { status: 'failed', reason: smsOutcome.mocked ? 'SMS service is not configured. No SMS was sent.' : 'The phone number is invalid.' }
          }
        }
      } else {
        console.warn(`[SMS Skipped] Appointment ${appointmentId} not found when looking up patient phone.`)
      }
    } catch (smsErr) {
      console.error('Failed to send result-ready SMS:', smsErr.message)
      smsStatus = { status: 'failed', reason: 'SMS could not be sent. Check the SMS service configuration and server logs.' }
    }

    // Broadcast real-time status update to all connected clients
    try {
      const socketService = require('../services/socketService')
      socketService.broadcast('status-update', {
        appointmentId,
        status: 'COMPLETED',
        message: 'New test results submitted!'
      })
    } catch (socketErr) {
      console.error('Failed to broadcast status update:', socketErr.message)
    }

    // Return the actual provider outcome so staff can distinguish delivery failure from saved results.
    const emailStatus = await dispatchReportReadyEmail(appointmentId).catch((emailErr) => {
      console.error('Failed to dispatch report-ready email:', emailErr.message)
      return { status: 'failed', reason: 'The report email could not be prepared or sent. Check the server logs.' }
    })

    res.status(200).json({ message: 'Results submitted successfully and appointment marked as completed.', notifications: { email: emailStatus, sms: smsStatus } })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error;
  } finally {
    client.release()
  }
}

async function verifyReport(req, res) {
  const { barcode } = req.params
  res.set('Cache-Control', 'no-store')

  if (!barcode) {
    throw new HttpError(400, 'Barcode identifier is required.')
  }

  // Find appointment by barcode
  const apptResult = await pool.query(
    `
      SELECT 1 FROM samples s
      WHERE s.barcode = $1
    `,
    [barcode]
  )

  if (apptResult.rows.length === 0) {
    throw new HttpError(404, 'No matching clinical record found for this barcode.')
  }

  res.status(200).json({ referenceFound: true })
}

module.exports = {
  getResultsByAppointment,
  downloadReportPdf,
  submitResults,
  verifyReport,
}
