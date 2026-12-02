const PDFDocument = require('pdfkit')
const fs = require('fs')
const path = require('path')

const MM = 2.83465 // 1mm in PDF points

function formatDateTime(dateInput) {
  if (!dateInput) return 'N/A'
  return new Date(dateInput).toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Generates an A4 laboratory report PDF buffer matching the patient portal layout.
 * @param {object} appointment - Appointment & patient metadata
 * @param {Array<object>} results - Ordered test_results rows
 * @returns {Promise<Buffer>}
 */
function generateReportPdfBuffer(appointment, results) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `LIS Report - ${appointment.barcode || appointment.id.slice(0, 8)}`,
          Author: 'Laboratory Information System (LIS)',
        },
      })

      const chunks = []
      doc.on('data', (chunk) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      const margin = 20 * MM
      const pageWidth = doc.page.width
      const pageHeight = doc.page.height
      const contentWidth = pageWidth - 2 * margin
      let y = 22 * MM

      // Header branding
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a')
      doc.text('LABORATORY INFORMATION SYSTEM (LIS)', margin, y, {
        width: contentWidth,
        align: 'center',
      })

      y += 6 * MM
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#2563eb')
      doc.text('MEDICAL DIAGNOSTICS CLINIC & LABORATORY SERVICES', margin, y, {
        width: contentWidth,
        align: 'center',
      })

      y += 5 * MM
      doc.font('Helvetica').fontSize(8).fillColor('#64748b')
      doc.text('Colombo, Sri Lanka  |  Tel: +94 11 234 5678', margin, y, {
        width: contentWidth,
        align: 'center',
      })

      y += 6 * MM
      doc
        .moveTo(margin, y)
        .lineTo(pageWidth - margin, y)
        .lineWidth(1)
        .strokeColor('#0f172a')
        .stroke()

      // Metadata Box
      y += 6 * MM
      const boxHeight = 35 * MM
      doc
        .roundedRect(margin, y, contentWidth, boxHeight, 3 * MM)
        .fillAndStroke('#f8fafc', '#e2e8f0')

      const textYStart = y + 5 * MM
      const leftLabelX = margin + 6 * MM
      const leftValX = margin + 35 * MM
      const rightLabelX = margin + 105 * MM
      const rightValX = margin + 135 * MM

      doc.font('Helvetica-Bold').fontSize(9).fillColor('#475569')
      doc.text('Patient Name:', leftLabelX, textYStart)
      doc.text('Appointment:', leftLabelX, textYStart + 7 * MM)
      doc.text('Barcode Sample:', leftLabelX, textYStart + 14 * MM)

      doc.text('Report Code:', rightLabelX, textYStart)
      doc.text('Status:', rightLabelX, textYStart + 7 * MM)
      doc.text('Completed Date:', rightLabelX, textYStart + 14 * MM)
      doc.text('Time:', rightLabelX, textYStart + 20 * MM)

      // Metadata Values
      doc.font('Helvetica').fontSize(9).fillColor('#0f172a')
      doc.text(appointment.patient_name || 'Patient', leftValX, textYStart, { width: 65 * MM })
      doc.text(formatDateTime(appointment.appointment_date), leftValX, textYStart + 7 * MM, { width: 65 * MM })
      doc.text(appointment.barcode || 'N/A', leftValX, textYStart + 14 * MM, { width: 65 * MM })

      doc.text(String(appointment.id || '').slice(0, 8).toUpperCase(), rightValX, textYStart)

      doc.font('Helvetica-Bold').fillColor('#10b981')
      doc.text('CERTIFIED', rightValX, textYStart + 7 * MM)

      const compDate = appointment.updated_at ? new Date(appointment.updated_at) : new Date()
      doc.font('Helvetica').fillColor('#0f172a')
      doc.text(
        compDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          weekday: 'short',
        }),
        rightValX,
        textYStart + 14 * MM
      )
      doc.text(
        compDate.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        rightValX,
        textYStart + 20 * MM
      )

      y += boxHeight + 8 * MM

      // Results Table Header
      const drawTableHeader = (currentY) => {
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#64748b')
        doc.text('DIAGNOSTIC PANELS', margin, currentY)

        currentY += 6 * MM
        doc
          .moveTo(margin, currentY)
          .lineTo(pageWidth - margin, currentY)
          .lineWidth(0.6)
          .strokeColor('#cbd5e1')
          .stroke()

        currentY += 3 * MM
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#64748b')
        doc.text('Test Parameter', margin + 2 * MM, currentY)
        doc.text('Observed Value', margin + 60 * MM, currentY)
        doc.text('Reference Range', margin + 100 * MM, currentY)
        doc.text('Measurement Unit', margin + 140 * MM, currentY)

        currentY += 5 * MM
        doc
          .moveTo(margin, currentY)
          .lineTo(pageWidth - margin, currentY)
          .lineWidth(0.6)
          .strokeColor('#cbd5e1')
          .stroke()

        return currentY + 3 * MM
      }

      y = drawTableHeader(y)

      // Table Rows
      let lastTestName = ''
      for (const res of results) {
        if (y > pageHeight - 55 * MM) {
          doc.addPage()
          y = 22 * MM
          y = drawTableHeader(y)
          lastTestName = ''
        }

        if (res.test_name !== lastTestName) {
          y += 2 * MM
          doc.font('Helvetica-Bold').fontSize(9).fillColor('#1e3a8a')
          const codeLabel = res.test_code ? ` (${String(res.test_code).toUpperCase()})` : ''
          doc.text(`${res.test_name}${codeLabel}`, margin, y)
          lastTestName = res.test_name
          y += 5 * MM
        }

        const displayName = res.parameter_name || res.test_name || 'Parameter'
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a')
        doc.text(displayName, margin + 4 * MM, y, { width: 54 * MM })

        if (res.is_normal) {
          doc.font('Helvetica').fillColor('#0f172a')
          doc.text(String(res.result_value ?? ''), margin + 60 * MM, y, { width: 38 * MM })
        } else {
          doc.font('Helvetica-Bold').fillColor('#e11d48')
          doc.text(`${res.result_value}  (ABNORMAL)`, margin + 60 * MM, y, { width: 38 * MM })
        }

        doc.font('Helvetica').fillColor('#475569')
        doc.text(res.reference_range || '', margin + 100 * MM, y, { width: 38 * MM })
        doc.text(res.unit || '', margin + 140 * MM, y, { width: 30 * MM })

        y += 6 * MM
        doc
          .moveTo(margin, y)
          .lineTo(pageWidth - margin, y)
          .lineWidth(0.4)
          .strokeColor('#f1f5f9')
          .stroke()
        y += 2 * MM
      }

      // Sign-off & Seal Section
      if (y > pageHeight - 65 * MM) {
        doc.addPage()
        y = 25 * MM
      } else {
        y += 14 * MM
      }

      // Embed blue lab seal PNG if present
      const sealPath = path.resolve(__dirname, '../../../frontend/public/lab-seal.png')
      if (fs.existsSync(sealPath)) {
        try {
          doc.image(sealPath, margin + 35 * MM, y - 4 * MM, {
            width: 26 * MM,
            height: 26 * MM,
          })
        } catch (sealErr) {
          console.warn('Could not embed seal image in backend PDF:', sealErr.message)
        }
      }

      doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b')
      doc.text('AUTHORIZED SIGNATORY', margin, y)

      const sigY = y + 7 * MM
      doc.font('Times-Italic').fontSize(13).fillColor('#1e3a8a')
      doc.text('[Put Doctor / Officer Name Here]', margin, sigY)

      const lineY = sigY + 6 * MM
      doc
        .moveTo(margin, lineY)
        .lineTo(margin + 65 * MM, lineY)
        .lineWidth(0.6)
        .strokeColor('#cbd5e1')
        .stroke()

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a')
      doc.text('LIS Certified Medical Officer', margin, lineY + 2 * MM)

      doc.font('Helvetica').fontSize(7.5).fillColor('#64748b')
      doc.text('Head of Diagnostic Pathology & Clinical Services', margin, lineY + 6 * MM)

      // Right Column: Electronic Verification Info
      const rightX = margin + 95 * MM
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#10b981')
      doc.text('VERIFIED & CERTIFIED CLINICAL REPORT', rightX, y)

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#475569')
      doc.text('Report Generated Electronically', rightX, y + 5 * MM)

      doc.font('Helvetica').fontSize(7).fillColor('#94a3b8')
      doc.text('This is an authentic system generated medical report.', rightX, y + 9 * MM)
      doc.text(
        `Verify online using Barcode Reference: ${appointment.barcode || 'N/A'}`,
        rightX,
        y + 13 * MM
      )

      doc.end()
    } catch (err) {
      reject(err)
    }
  })
}

module.exports = {
  generateReportPdfBuffer,
}

