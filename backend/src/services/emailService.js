const nodemailer = require('nodemailer')
const fs = require('fs')
const path = require('path')

// const resendApiKey = process.env.RESEND_API_KEY
// const resendFrom = process.env.RESEND_FROM || 'onboarding@resend.dev'

// let resendClient
// if (resendApiKey) {
//   try {
//     const { Resend } = require('resend')
//     resendClient = new Resend(resendApiKey)
//     console.log('✔ Resend client initialized successfully.')
//   } catch (err) {
//     console.error('Failed to load Resend SDK:', err.message)
//   }
// }

// const smtpHost = process.env.SMTP_HOST || (process.env.SMTP_USER ? 'smtp.gmail.com' : null)
// const smtpPort = process.env.SMTP_PORT || 587
// const smtpUser = process.env.SMTP_USER
// const smtpPass = process.env.SMTP_PASS
// const smtpFrom = process.env.SMTP_FROM || (smtpUser ? `LIS Workspace <${smtpUser}>` : 'no-reply@lis.local')

// let transporter
// if (smtpUser && smtpPass) {
//   try {
//     transporter = nodemailer.createTransport({
//       host: smtpHost || 'smtp.gmail.com',
//       port: parseInt(smtpPort) || 587,
//       secure: smtpPort == 465,
//       connectionTimeout: 10000,
//       greetingTimeout: 10000,
//       socketTimeout: 20000,
//       auth: {
//         user: smtpUser,
//         pass: smtpPass,
//       },
//     })
//     console.log('✔ SMTP Mail Transporter initialized successfully.')
//   } catch (err) {
//     console.error('Failed to initialize SMTP Transporter:', err.message)
//   }
// }

const brevoApiKey = process.env.BREVO_API_KEY
const brevoFromEmail = process.env.BREVO_FROM_EMAIL || process.env.SMTP_USER
const brevoFromName = process.env.BREVO_FROM_NAME || 'LIS Workspace'

async function sendViaBrevo({ toEmail, toName, subject, htmlContent, textContent, attachments }) {
  if (!brevoApiKey || !brevoFromEmail) {
    throw new Error('Brevo is not configured (missing BREVO_API_KEY or BREVO_FROM_EMAIL).')
  }

  const payload = {
    sender: { name: brevoFromName, email: brevoFromEmail },
    to: [{ email: toEmail, name: toName || toEmail }],
    subject,
    htmlContent,
    ...(textContent ? { textContent } : {}),
    ...(attachments?.length ? { attachment: attachments } : {}),
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': brevoApiKey,
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const errBody = await res.text()
    throw new Error(`Brevo API error (${res.status}): ${errBody}`)
  }
}

async function sendOTPEmail(toEmail, code, userName) {
  const htmlContent = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #2563eb; margin-bottom: 16px;">LIS 2-Step Verification</h2>
      <p>Hello ${userName || 'User'},</p>
      <p>Your one-time passcode for Laboratory Information System access is:</p>
      <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; padding: 16px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 4px; margin: 24px 0; color: #0f172a; border-radius: 8px;">
        ${code}
      </div>
      <p style="color: #64748b; font-size: 14px;">This passcode is valid for 10 minutes. If you did not request this code, please secure your credentials immediately.</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">Clinical LIS Workspace © 2026</p>
    </div>
  `

  // 1. Try SMTP transporter if configured (Gmail / custom SMTP sends to any recipient)
  // if (transporter) {
  //   try {
  //     await transporter.sendMail({
  //       from: smtpFrom,
  //       to: toEmail,
  //       subject: 'Your LIS 2-Step Verification Code',
  //       text: `Your LIS 2-Step Verification Code is: ${code}. Valid for 10 minutes.`,
  //       html: htmlContent,
  //     })
  //     console.log(`[SMTP] Verification email successfully sent to ${toEmail}`)
  //     return
  //   } catch (error) {
  //     console.error('[SMTP] Failed to send mail, falling back:', error.message)
  //   }
  // }

  // 2. Try Resend if configured
  // if (resendClient) {
  //   try {
  //     const response = await resendClient.emails.send({
  //       from: resendFrom,
  //       to: toEmail,
  //       subject: 'Your LIS 2-Step Verification Code',
  //       html: htmlContent,
  //     })
  //     if (response.error) {
  //       throw new Error(response.error.message || 'Resend API Error')
  //     }
  //     console.log(`[Resend] Verification email successfully sent to ${toEmail}`)
  //     return
  //   } catch (error) {
  //     console.error('[Resend] Failed to send email via Resend:', error.message)
  //   }
  // }

  if (brevoApiKey) {
    try {
      await sendViaBrevo({
        toEmail,
        toName: userName,
        subject: 'Your LIS 2-Step Verification Code',
        textContent: `Your LIS 2-Step Verification Code is: ${code}. Valid for 10 minutes.`,
        htmlContent,
      })
      console.log(`[Brevo] Verification email successfully sent to ${toEmail}`)
      return
    } catch (error) {
      console.error('[Brevo] Failed to send email:', error.message)
    }
  }

  throw new Error('Verification email could not be sent by any configured provider.')
}

async function sendPasswordResetEmail(toEmail, resetLink, userName) {
  const htmlContent = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #2563eb; margin-bottom: 16px;">LIS Password Reset</h2>
      <p>Hello ${userName || 'User'},</p>
      <p>We received a request to reset the password for your Laboratory Information System account.</p>
      <div style="text-align: center; margin: 32px 0;">
        <a href="${resetLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
      </div>
      <p style="color: #64748b; font-size: 14px;">This link is valid for 30 minutes. If you did not request a password reset, please ignore this email or secure your account.</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">Clinical LIS Workspace © 2026</p>
    </div>
  `

  // if (transporter) {
  //   try {
  //     await transporter.sendMail({
  //       from: smtpFrom,
  //       to: toEmail,
  //       subject: 'Reset your LIS Password',
  //       text: `You requested a password reset. Please click this link to reset your password: ${resetLink} . Valid for 30 minutes.`,
  //       html: htmlContent,
  //     })
  //     console.log(`[SMTP] Password reset email successfully sent to ${toEmail}`)
  //     return
  //   } catch (error) {
  //     console.error('[SMTP] Failed to send mail, falling back:', error.message)
  //   }
  // }

  // if (resendClient) {
  //   try {
  //     const response = await resendClient.emails.send({
  //       from: resendFrom,
  //       to: toEmail,
  //       subject: 'Reset your LIS Password',
  //       html: htmlContent,
  //     })
  //     if (response.error) throw new Error(response.error.message || 'Resend API Error')
  //     console.log(`[Resend] Password reset email successfully sent to ${toEmail}`)
  //     return
  //   } catch (error) {
  //     console.error('[Resend] Failed to send email via Resend:', error.message)
  //   }
  // }

  if (brevoApiKey) {
    try {
      await sendViaBrevo({
        toEmail,
        toName: userName,
        subject: 'Reset your LIS Password',
        textContent: `You requested a password reset. Please click this link to reset your password: ${resetLink} . Valid for 30 minutes.`,
        htmlContent,
      })
      console.log(`[Brevo] Password reset email successfully sent to ${toEmail}`)
      return
    } catch (error) {
      console.error('[Brevo] Failed to send email:', error.message)
    }
  }

  throw new Error('Password reset email could not be sent by any configured provider.')
}

async function sendReportReadyEmail({ toEmail, patientName, appointment, testNames = [], pdfBuffer }) {
  const reportCode = String(appointment.id || '').slice(0, 8).toUpperCase()
  const barcode = appointment.barcode || reportCode
  const filename = `LIS_Report_${barcode}.pdf`
  const frontendUrl = (process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')
  const verifyUrl = appointment.barcode ? `${frontendUrl}/verify/${appointment.barcode}` : `${frontendUrl}/login`

  const completedDate = appointment.updated_at ? new Date(appointment.updated_at) : new Date()
  const formattedCompleted = completedDate.toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const panelsList = testNames.length > 0 ? testNames.join(', ') : 'Diagnostic Laboratory Panel'
  const subject = `Your Laboratory Diagnostics Report is Ready (${barcode})`

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; background-color: #f8fafc; color: #0f172a;">
      <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background-color: #1e3a8a; padding: 22px 24px; text-align: center;">
          <h1 style="margin: 0; color: #ffffff; font-size: 18px; letter-spacing: 1px; text-transform: uppercase;">Laboratory Information System (LIS)</h1>
          <p style="margin: 6px 0 0; color: #bfdbfe; font-size: 12px; font-weight: 600;">Medical Diagnostics Clinic &amp; Laboratory Services</p>
        </div>

        <div style="padding: 28px 24px;">
          <p style="margin: 0 0 14px; font-size: 15px; font-weight: 600; color: #0f172a;">
            Dear ${patientName || 'Valued Patient'},
          </p>
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #334155;">
            Your laboratory diagnostic results have been reviewed, certified, and are now ready. A copy of your official signed laboratory report is attached to this email as a PDF document.
          </p>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600; width: 40%;">Report Code:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${reportCode}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Sample Barcode:</td>
                <td style="padding: 6px 0; color: #1d4ed8; font-weight: 700; font-family: monospace;">${appointment.barcode || 'N/A'}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Tests Completed:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${panelsList}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Completed On:</td>
                <td style="padding: 6px 0; color: #0f172a;">${formattedCompleted}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Status:</td>
                <td style="padding: 6px 0; color: #059669; font-weight: 700;">CERTIFIED</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin: 26px 0;">
            <a href="${verifyUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Verify / View Report Online
            </a>
          </div>

          <p style="margin: 0 0 10px; font-size: 13px; line-height: 1.5; color: #475569;">
            <strong>Attached File:</strong> ${filename}
          </p>
          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #64748b;">
            If you have any questions about your results, please consult your physician or contact our laboratory desk at +94 11 234 5678.
          </p>
        </div>

        <div style="background-color: #f1f5f9; padding: 14px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0; font-size: 11px; color: #64748b;">
            Confidential Medical Communication • Clinical LIS Workspace © 2026
          </p>
        </div>
      </div>
    </div>
  `

  const textContent = [
    `Dear ${patientName || 'Valued Patient'},`,
    '',
    'Your laboratory diagnostic results have been reviewed, certified, and are now ready.',
    'Your official laboratory report PDF is attached to this email.',
    '',
    `Report Code: ${reportCode}`,
    `Sample Barcode: ${appointment.barcode || 'N/A'}`,
    `Tests Completed: ${panelsList}`,
    `Completed On: ${formattedCompleted}`,
    `Status: CERTIFIED`,
    '',
    `Verify online: ${verifyUrl}`,
    '',
    'Clinical LIS Workspace © 2026',
  ].join('\n')

  // if (transporter) {
  //   try {
  //     await transporter.sendMail({
  //       from: smtpFrom,
  //       to: toEmail,
  //       subject,
  //       text: textContent,
  //       html: htmlContent,
  //       attachments: pdfBuffer
  //         ? [{ filename, content: pdfBuffer, contentType: 'application/pdf' }]
  //         : [],
  //     })
  //     console.log(`[SMTP] Report email with PDF successfully sent to ${toEmail}`)
  //     return { status: 'accepted' }
  //   } catch (error) {
  //     console.error('[SMTP] Failed to send report email, falling back:', error.message)
  //   }
  // }

  // if (resendClient) {
  //   try {
  //     const response = await resendClient.emails.send({
  //       from: resendFrom,
  //       to: toEmail,
  //       subject,
  //       html: htmlContent,
  //       text: textContent,
  //       attachments: pdfBuffer
  //         ? [{ filename, content: pdfBuffer }]
  //         : [],
  //     })
  //     if (response.error) throw new Error(response.error.message || 'Resend API Error')
  //     console.log(`[Resend] Report email with PDF successfully sent to ${toEmail}`)
  //     return { status: 'accepted' }
  //   } catch (error) {
  //     console.error('[Resend] Failed to send report email via Resend:', error.message)
  //   }
  // }

  if (brevoApiKey) {
  try {
    await sendViaBrevo({
      toEmail,
      toName: patientName,
      subject,
      textContent,
      htmlContent,
      attachments: pdfBuffer
        ? [{ name: filename, content: pdfBuffer.toString('base64') }]
        : undefined,
    })
    console.log(`[Brevo] Report email with PDF successfully sent to ${toEmail}`)
    return { status: 'accepted' }
  } catch (error) {
    console.error('[Brevo] Failed to send report email:', error.message)
  }
}

  // Fallback: Log to file
  const logDir = path.join(__dirname, '../../tmp')
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true })
  const logPath = path.join(logDir, 'sent_emails.log')
  fs.appendFileSync(
    logPath,
    `[${new Date().toISOString()}] To: ${toEmail} | Patient: ${patientName} | Report: ${filename} (${pdfBuffer ? pdfBuffer.length : 0} bytes)\n`
  )

  console.log(`\n======================================================`)
  console.log(`[EMAIL SERVICE MOCK] Report Ready Email -> ${toEmail}`)
  console.log(`[EMAIL SERVICE MOCK] Attachment: ${filename} (${pdfBuffer ? pdfBuffer.length : 0} bytes)`)
  console.log(`======================================================\n`)
  return { status: 'failed', reason: 'Email delivery failed or is not configured. No email was sent.' }
}

module.exports = {
  sendOTPEmail,
  sendPasswordResetEmail,
  sendReportReadyEmail,
}
