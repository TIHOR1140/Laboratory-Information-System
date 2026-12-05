const fs = require('fs')
const path = require('path')
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib')

const NAVY = rgb(16 / 255, 53 / 255, 80 / 255)
const TEAL = rgb(0 / 255, 139 / 255, 139 / 255)
const LIGHT_TEAL = rgb(224 / 255, 242 / 255, 241 / 255)
const META_BG = rgb(240 / 255, 247 / 255, 250 / 255)
const ROW_BG = rgb(248 / 255, 250 / 255, 252 / 255)
const BORDER_COLOR = rgb(220 / 255, 229 / 255, 235 / 255)
const GREY = rgb(100 / 255, 116 / 255, 139 / 255)
const RED = rgb(220 / 255, 38 / 255, 38 / 255)
const WHITE = rgb(1, 1, 1)

function resolveAssetPath(filename) {
  const backendPath = path.resolve(__dirname, '../../assets', filename)
  if (fs.existsSync(backendPath)) return backendPath
  const gitignorePath = path.resolve(__dirname, '../../../gitignore', filename)
  if (fs.existsSync(gitignorePath)) return gitignorePath
  return null
}

function formatDate(value) {
  if (!value) return 'N/A'
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function sanitizeWinAnsi(value) {
  return String(value ?? 'N/A')
    .replace(/\r?\n/g, ' ')
    .replace(/\u03BC/g, '\u00B5') // Greek mu -> micro sign (WinAnsi)
    .replace(/[\u2013\u2014]/g, '-') // en/em dash -> hyphen
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/[\u2070\u00B9\u00B2\u00B3\u2074-\u2079]+/g, (m) => {
      const map = { '\u2070': '0', '\u00B9': '1', '\u00B2': '2', '\u00B3': '3', '\u2074': '4', '\u2075': '5', '\u2076': '6', '\u2077': '7', '\u2078': '8', '\u2079': '9' }
      return '^' + [...m].map((c) => map[c] || c).join('')
    })
    .replace(/[^\x20-\xFF]/g, '')
    .trim() || 'N/A'
}

function wrapText(text, font, fontSize, maxWidth) {
  const str = sanitizeWinAnsi(text)
  const words = str.split(/\s+/)
  const lines = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // If single word exceeds maxWidth, hard-break it
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = ''
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch
          } else {
            if (chunk) lines.push(chunk)
            chunk = ch
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['N/A']
}

/**
 * Generates an A4 laboratory report PDF buffer using the official
 * LIFE-CARE LABORATORIES letterhead template (reportstructure.pdf).
 *
 * @param {object} appointment - Appointment & patient metadata
 * @param {Array<object>} results - Ordered test_results rows
 * @param {object} [options]
 * @param {boolean} [options.includeSignature=true] - Embed digital signature image (true for patient/email, false for receptionist physical printout)
 * @returns {Promise<Buffer>}
 */
async function generateReportPdfBuffer(appointment, results = [], { includeSignature = true } = {}) {
  const templatePath = resolveAssetPath('reportstructure.pdf')
  if (!templatePath) {
    throw new Error('Report template reportstructure.pdf not found in backend/assets or gitignore.')
  }

  const templateBytes = fs.readFileSync(templatePath)
  const templateDoc = await PDFDocument.load(templateBytes)
  const pdfDoc = await PDFDocument.create()

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  let signImage = null
  if (includeSignature) {
    const signPath = resolveAssetPath('sign.png')
    if (signPath) {
      const signBytes = fs.readFileSync(signPath)
      signImage = await pdfDoc.embedPng(signBytes)
    }
  }

  const addTemplatePage = async () => {
    const [copiedPage] = await pdfDoc.copyPages(templateDoc, [0])
    pdfDoc.addPage(copiedPage)
    return copiedPage
  }

  let page = await addTemplatePage()
  const { width: pageWidth } = page.getSize()
  const marginX = 40
  const contentWidth = pageWidth - marginX * 2 // ~515.2 pt
  const footerTopY = 158 // Keep clear of QR/BIOLABO/signature footer

  // Top content start (below header divider line)
  let y = 668

  // Title
  page.drawText('LABORATORY DIAGNOSTIC REPORT', {
    x: marginX,
    y,
    size: 13,
    font: fontBold,
    color: NAVY,
  })

  // Metadata Box
  y -= 10
  const metaHeight = 82
  const metaBottomY = y - metaHeight
  page.drawRectangle({
    x: marginX,
    y: metaBottomY,
    width: contentWidth,
    height: metaHeight,
    color: META_BG,
    borderColor: BORDER_COLOR,
    borderWidth: 0.75,
  })

  const col1X = marginX + 14
  const col2X = marginX + 290

  // Left Metadata Column
  page.drawText('PATIENT NAME', { x: col1X, y: y - 14, size: 7.5, font: fontBold, color: GREY })
  page.drawText(sanitizeWinAnsi(appointment.patient_name || 'Patient'), { x: col1X, y: y - 26, size: 10, font: fontBold, color: NAVY })

  page.drawText('APPOINTMENT', { x: col1X, y: y - 41, size: 7.5, font: fontBold, color: GREY })
  page.drawText(sanitizeWinAnsi(formatDate(appointment.appointment_date)), { x: col1X, y: y - 52, size: 8.5, font: fontRegular, color: NAVY })

  page.drawText('SAMPLE BARCODE', { x: col1X, y: y - 65, size: 7.5, font: fontBold, color: GREY })
  page.drawText(sanitizeWinAnsi(appointment.barcode || 'N/A'), { x: col1X, y: y - 76, size: 8.5, font: fontBold, color: NAVY })

  // Right Metadata Column
  const reportCode = String(appointment.id || '').slice(0, 8).toUpperCase() || 'N/A'
  page.drawText('REPORT CODE', { x: col2X, y: y - 14, size: 7.5, font: fontBold, color: GREY })
  page.drawText(reportCode, { x: col2X, y: y - 26, size: 10, font: fontBold, color: NAVY })

  page.drawText('STATUS', { x: col2X, y: y - 41, size: 7.5, font: fontBold, color: GREY })
  page.drawText(sanitizeWinAnsi(String(appointment.status || 'COMPLETED').toUpperCase()), { x: col2X, y: y - 52, size: 9, font: fontBold, color: TEAL })

  page.drawText('COMPLETED ON', { x: col2X, y: y - 65, size: 7.5, font: fontBold, color: GREY })
  page.drawText(sanitizeWinAnsi(formatDate(appointment.updated_at)), { x: col2X, y: y - 76, size: 8.5, font: fontRegular, color: NAVY })

  y = metaBottomY - 20

  const drawTableHeader = (targetPage, startY) => {
    targetPage.drawText('DIAGNOSTIC RESULTS', {
      x: marginX,
      y: startY,
      size: 10,
      font: fontBold,
      color: NAVY,
    })

    const barTop = startY - 6
    const barHeight = 20
    const barBottom = barTop - barHeight

    targetPage.drawRectangle({
      x: marginX,
      y: barBottom,
      width: contentWidth,
      height: barHeight,
      color: TEAL,
    })

    const textY = barBottom + 6.5
    targetPage.drawText('Test Parameter', { x: marginX + 10, y: textY, size: 8.5, font: fontBold, color: WHITE })
    targetPage.drawText('Observed Value', { x: marginX + 215, y: textY, size: 8.5, font: fontBold, color: WHITE })
    targetPage.drawText('Reference Range', { x: marginX + 315, y: textY, size: 8.5, font: fontBold, color: WHITE })
    targetPage.drawText('Unit', { x: marginX + 445, y: textY, size: 8.5, font: fontBold, color: WHITE })

    return barBottom
  }

  y = drawTableHeader(page, y)

  let lastTestName = ''

  for (const res of results) {
    const paramText = res.parameter_name || res.test_name || 'Parameter'
    const valText = res.is_normal === false ? `${res.result_value ?? ''} (ABNORMAL)` : String(res.result_value ?? '')
    const refText = res.reference_range || '—'
    const unitText = res.unit || '—'

    const cols = [
      { lines: wrapText(paramText, fontBold, 8.5, 195), x: marginX + 10, font: fontBold, color: NAVY },
      {
        lines: wrapText(valText, res.is_normal === false ? fontBold : fontRegular, 8.5, 92),
        x: marginX + 215,
        font: res.is_normal === false ? fontBold : fontRegular,
        color: res.is_normal === false ? RED : NAVY,
      },
      { lines: wrapText(refText, fontRegular, 8.5, 122), x: marginX + 315, font: fontRegular, color: GREY },
      { lines: wrapText(unitText, fontRegular, 8.5, 62), x: marginX + 445, font: fontRegular, color: GREY },
    ]

    const maxLines = Math.max(...cols.map((c) => c.lines.length))
    const rowHeight = Math.max(22, maxLines * 11 + 10)
    const needsGroupHeader = res.test_name !== lastTestName
    const extraGroupHeight = needsGroupHeader ? 20 : 0

    if (y - rowHeight - extraGroupHeight < footerTopY) {
      page = await addTemplatePage()
      y = 668
      y = drawTableHeader(page, y)
      lastTestName = ''
    }

    if (res.test_name !== lastTestName) {
      const groupHeight = 20
      const groupBottom = y - groupHeight
      page.drawRectangle({
        x: marginX,
        y: groupBottom,
        width: contentWidth,
        height: groupHeight,
        color: LIGHT_TEAL,
      })

      const codePart = res.test_code ? ` (${String(res.test_code).toUpperCase()})` : ''
      page.drawText(sanitizeWinAnsi(`${res.test_name || 'Test Panel'}${codePart}`), {
        x: marginX + 10,
        y: groupBottom + 6.5,
        size: 8.5,
        font: fontBold,
        color: NAVY,
      })

      lastTestName = res.test_name
      y = groupBottom
    }

    const rowBottom = y - rowHeight
    page.drawRectangle({
      x: marginX,
      y: rowBottom,
      width: contentWidth,
      height: rowHeight,
      color: ROW_BG,
    })

    for (const col of cols) {
      col.lines.forEach((line, idx) => {
        page.drawText(line, {
          x: col.x,
          y: y - 13 - idx * 11,
          size: 8.5,
          font: col.font,
          color: col.color,
        })
      })
    }

    page.drawLine({
      start: { x: marginX, y: rowBottom },
      end: { x: marginX + contentWidth, y: rowBottom },
      thickness: 0.4,
      color: BORDER_COLOR,
    })

    y = rowBottom
  }

  // Draw signature above the dotted "MEDICAL LABORATORY SCIENTIST" line on the final page
  if (includeSignature && signImage) {
    const targetWidth = 125
    const scale = targetWidth / signImage.width
    const targetHeight = signImage.height * scale
    page.drawImage(signImage, {
      x: 405,
      y: 96,
      width: targetWidth,
      height: targetHeight,
    })
  }

  const finalBytes = await pdfDoc.save()
  return Buffer.from(finalBytes)
}

module.exports = {
  generateReportPdfBuffer,
}
