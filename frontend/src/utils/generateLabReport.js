import { api } from '../lib/api.js'

/**
 * Fetches the official, server-generated PDF report from the backend.
 * Signature inclusion is enforced server-side by user role (signed for patients,
 * blank for receptionists so they can sign/stamp physically).
 */
export async function generateLabReport(
  appointment,
  _results,
  { showSignature = false, output = 'download' } = {}
) {
  if (!appointment?.id) {
    throw new Error('Missing appointment reference for report.')
  }

  const response = await api.get(`/results/appointment/${appointment.id}/report.pdf`, {
    params: {
      signed: showSignature ? 'true' : 'false',
      download: output === 'download' ? '1' : '0',
    },
    responseType: 'blob',
  })

  const blob = new Blob([response.data], { type: 'application/pdf' })

  if (output === 'blob') {
    return blob
  }

  const fileIdentifier = appointment.barcode || String(appointment.id).slice(0, 8)
  const blobUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = `LifeCare_Report_${fileIdentifier}.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)

  return blob
}

export async function printLabReport(
  appointment,
  results,
  { showSignature = false } = {}
) {
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    throw new Error('Please allow pop-ups to print the report.')
  }

  let pdfUrl = null

  try {
    printWindow.opener = null
    printWindow.document.title = 'Laboratory Report'
    printWindow.document.body.textContent = 'Preparing report...'

    const blob = await generateLabReport(appointment, results, {
      showSignature,
      output: 'blob',
    })

    pdfUrl = URL.createObjectURL(blob)
    printWindow.location.replace(pdfUrl)
    setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000)
  } catch (error) {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    printWindow.close()
    throw error
  }
}
