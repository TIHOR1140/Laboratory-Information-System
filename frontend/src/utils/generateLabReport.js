
import jsPDF from 'jspdf'

const navy = '#103550'
const teal = '#008B8B'
const grey = '#64748B'

async function loadImage(path) {
  try {
    const image = new Image()
    image.src = path
    await image.decode()
    return image
  } catch {
  console.warn('Image unavailable:', path)
  return null
}
}

export async function generateLabReport(
  appointment,
  results,
  { showSignature = false, output = 'download' } = {}
) {
  const logo = await loadImage('/lab-logo.png')

  let signature = null
  let seal = null

  if (showSignature) {
    [signature, seal] = await Promise.all([
      loadImage('/lab-signature.png'),
      loadImage('/lab-seal.png')
    ])
  }

  const pdf = new jsPDF('p', 'mm', 'a4')

  function addImage(image, x, y, width, height) {
    if (!image) return

    const scale = Math.min(
      width / image.naturalWidth,
      height / image.naturalHeight
    )

    pdf.addImage(
      image, 'PNG', x, y,
      image.naturalWidth * scale,
      image.naturalHeight * scale
    )
  }

  function text(value, x, y, size = 10, color = navy, bold = false) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    pdf.setFontSize(size)
    pdf.setTextColor(color)
    pdf.text(String(value ?? 'N/A'), x, y)
  }

  function date(value) {
    return value
      ? new Date(value).toLocaleString('en-GB')
      : 'N/A'
  }

  function header() {
    pdf.setFillColor(navy)
    pdf.rect(0, 0, 210, 5, 'F')

    addImage(logo, 14, 10, 42, 32)

    text('LIFE CARE LABORATORY', 61, 20, 19, navy, true)
    text('Medical Diagnostics & Laboratory Services', 61, 27, 10, teal)
    text('Laboratory Information System', 61, 34, 9, grey)

    pdf.setDrawColor(teal)
    pdf.setLineWidth(0.8)
    pdf.line(14, 45, 196, 45)
  }

  header()

  text('LABORATORY DIAGNOSTIC REPORT', 14, 56, 15, navy, true)

  pdf.setFillColor('#F0F7FA')
  pdf.roundedRect(14, 62, 182, 43, 3, 3, 'F')

  text('PATIENT NAME', 19, 69, 8, grey, true)
  text(appointment.patient_name || 'Patient', 19, 75, 11, navy, true)

  text('APPOINTMENT', 19, 83, 8, grey, true)
  text(date(appointment.appointment_date), 19, 89, 9)

  text('SAMPLE BARCODE', 19, 96, 8, grey, true)
  text(appointment.barcode, 19, 101, 9)

  text('REPORT CODE', 115, 69, 8, grey, true)
  text(appointment.id.slice(0, 8).toUpperCase(), 115, 75, 11, navy, true)

  text('STATUS', 115, 83, 8, grey, true)
  text(appointment.status || 'N/A', 115, 89, 10, teal, true)

  text('LAST UPDATED', 115, 96, 8, grey, true)
  text(date(appointment.updated_at), 115, 101, 9)

  let y = 116

  function tableHeader() {
    pdf.setFillColor(teal)
    pdf.rect(14, y, 182, 10, 'F')

    text('Test Parameter', 18, y + 6, 9, '#FFFFFF', true)
    text('Result', 91, y + 6, 9, '#FFFFFF', true)
    text('Reference Range', 122, y + 6, 9, '#FFFFFF', true)
    text('Unit', 174, y + 6, 9, '#FFFFFF', true)

    y += 10
  }

  text('DIAGNOSTIC RESULTS', 14, 112, 11, navy, true)
  tableHeader()

  let lastTest = ''

  for (const result of results) {
    const columns = [
      [result.parameter_name || result.test_name, 18, 68],
      [result.result_value, 91, 27],
      [result.reference_range, 122, 48],
      [result.unit, 174, 19]
    ]

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)

    const lines = columns.map(([value, , width]) =>
  pdf.splitTextToSize(String(value ?? 'N/A'), width)
)

    const rowHeight = Math.max(
      12,
      ...lines.map(line => line.length * 4 + 6)
    )

    if (y + rowHeight + 12 > 245) {
      pdf.addPage()
      header()
      y = 55
      tableHeader()
      lastTest = ''
    }

    if (result.test_name !== lastTest) {
      pdf.setFillColor('#E0F2F1')
      pdf.rect(14, y, 182, 10, 'F')

      text(
        `${result.test_name} (${result.test_code || ''})`,
        18, y + 6, 9, navy, true
      )

      lastTest = result.test_name
      y += 10
    }

    pdf.setFillColor('#F8FAFC')
    pdf.rect(14, y, 182, rowHeight, 'F')

    columns.forEach((column, index) => {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(9)

      pdf.setTextColor(
        index === 1 && result.is_normal === false
          ? '#DC2626'
          : navy
      )

      pdf.text(lines[index], column[1], y + 5)
    })

    y += rowHeight

    pdf.setDrawColor('#DCE5EB')
    pdf.setLineWidth(0.2)
    pdf.line(14, y, 196, y)
  }

  if (y + 65 > 270) {
    pdf.addPage()
    header()
    y = 55
  }

  y += 14

  text('AUTHORIZATION & CERTIFICATION', 14, y, 11, navy, true)

  pdf.setDrawColor(teal)
  pdf.line(14, y + 3, 196, y + 3)

  if (showSignature) {
    // Authorized report: 80x37mm box at (16, y + 5) matching LabReportPreview (240x111px)
    if (signature) {
      addImage(signature, 16, y + 7, 80, 30)
    } else {
      pdf.setFont('times', 'italic')
      pdf.setFontSize(12)
      pdf.setTextColor(navy)
      pdf.text('Digitally Authorized', 16, y + 29)

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(6.5)
      pdf.setTextColor(teal)
      pdf.text('ELECTRONIC VERIFICATION', 16, y + 34)

      pdf.setDrawColor(teal)
      pdf.setLineWidth(0.3)
      pdf.line(16, y + 36, 62, y + 36)
    }

    if (seal) {
      // left-[36%] of 80mm = 28.8mm -> 16 + 28.8 = 44.8mm
      addImage(seal, 44.8, y + 5, 35, 35)
    }

    text('Medical Officer', 16, y + 43, 9, navy, true)
    text('Head of Diagnostic Pathology', 16, y + 48, 8, grey)
  } else {
    // Unsigned report for manual authorization
    pdf.setDrawColor(grey)
    pdf.setLineWidth(0.3)
    pdf.line(16, y + 35, 86, y + 35)

    text('Signature', 16, y + 40, 8, grey)
    text('Medical Officer', 16, y + 46, 10, navy, true)
  }

   text('Barcode reference:', 112, y + 15, 8, grey, true)

  pdf.setFontSize(8)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(navy)

  pdf.text(
    pdf.splitTextToSize(
      String(appointment.barcode || 'N/A'),
      80
    ),
    112, y + 21
  )

  const pageCount = pdf.getNumberOfPages()

  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page)

    pdf.setFillColor(navy)
    pdf.rect(0, 279, 210, 18, 'F')

    text('LIFE CARE LABORATORY', 14, 285, 9, '#FFFFFF', true)
   text('Sample report', 14, 291, 7, '#FFFFFF')
    text(`${page} / ${pageCount}`, 183, 290, 9, '#FFFFFF')
  }

    if (output === 'blob') {
    return pdf.output('blob')
  }

  pdf.save(
    `LifeCare_Report_${appointment.barcode || appointment.id}.pdf`
  )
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

    const blob = await generateLabReport(
      appointment,
      results,
      {
        showSignature,
        output: 'blob'
      }
    )

    if (printWindow.closed) return

    pdfUrl = URL.createObjectURL(blob)
    printWindow.location.replace(pdfUrl)

    const cleanup = window.setInterval(() => {
      if (printWindow.closed) {
        URL.revokeObjectURL(pdfUrl)
        window.clearInterval(cleanup)
      }
    }, 1000)
  } catch (error) {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    printWindow.close()
    throw error
  }
}