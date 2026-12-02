const TEXTLK_API_URL = 'https://app.text.lk/api/v3/sms/send'

/**
 * Normalize a phone number into Text.lk format (digits only with country code, e.g. 94771234567).
 */
function formatPhoneForTextLk(rawPhone, defaultCountryCode = '94') {
  if (!rawPhone) return null
  let digits = String(rawPhone).replace(/[^\d]/g, '')
  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  } else if (digits.startsWith('0')) {
    digits = `${defaultCountryCode}${digits.slice(1)}`
  }
  return digits.length >= 9 ? digits : null
}

/**
 * Send a plain SMS via Text.lk v3 REST API (falls back to console log when disabled or unconfigured).
 */
async function sendSms(toPhone, message) {
  const smsEnabled = String(process.env.SMS_ENABLED || 'false').trim().toLowerCase() === 'true'
  const apiToken = (process.env.TEXTLK_API_TOKEN || '').trim()
  const senderId = (process.env.TEXTLK_SENDER_ID || 'TextLKDemo').trim()
  const countryCode = (process.env.SMS_COUNTRY_CODE || '94').trim()

  const recipient = formatPhoneForTextLk(toPhone, countryCode)
  if (!recipient) {
    return { sent: false, reason: 'Invalid or missing recipient phone number.' }
  }

  if (!smsEnabled || !apiToken) {
    console.log(`[SMS Mock] To: ${recipient} | Sender: ${senderId} | Message: ${message}`)
    return { sent: false, mocked: true, reason: 'SMS_ENABLED is not true or TEXTLK_API_TOKEN is missing.' }
  }

  const response = await fetch(TEXTLK_API_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      recipient,
      sender_id: senderId,
      type: 'plain',
      message,
    }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data?.status === 'error') {
    const errMsg = data?.message || `Text.lk API returned HTTP ${response.status}`
    throw new Error(errMsg)
  }

  console.log(`[SMS Sent] To: ${recipient} | Sender: ${senderId} | Status: ${data?.status || 'ok'}`)
  return { sent: true, recipient, data }
}

/**
 * Send a privacy-safe "lab result ready" notification (kept under 160 chars = 1 SMS credit).
 */
async function sendResultReadySms({ phone, patientName, referenceCode }) {
  const firstName = (patientName || 'Patient').trim().split(/\s+/)[0].slice(0, 20)
  const refPart = referenceCode ? ` (Ref: ${referenceCode})` : ''
  const message = `Dear ${firstName}, your lab result${refPart} is ready. Please check the patient portal or visit the lab to collect your report.`
  return sendSms(phone, message)
}

module.exports = {
  formatPhoneForTextLk,
  sendSms,
  sendResultReadySms,
}
