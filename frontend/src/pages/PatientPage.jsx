import { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  PlusCircle,
  Clock,
  ClipboardList,
  LoaderCircle,
  FlaskConical,
  ShieldCheck,
  Printer,
  FileText,
  Download,
  QrCode,
  Droplets,
  FileCheck2,
  CreditCard,
} from 'lucide-react'
import jsPDF from 'jspdf'
import { api } from '../lib/api.js'
import { socket } from '../lib/socket.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'

export function PatientPage() {
  const [appointments, setAppointments] = useState([])
  const [testsCatalog, setTestsCatalog] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [confirmCancelId, setConfirmCancelId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('ALL')

  // Receipt QR Modal State
  const [activeReceiptAppt, setActiveReceiptAppt] = useState(null)

  // Report Modal State
  const [activeReportAppt, setActiveReportAppt] = useState(null)
  const [reportResults, setReportResults] = useState([])
  const [loadingReport, setLoadingReport] = useState(false)
  const [downloadingPDF, setDownloadingPDF] = useState(false)

  // Booking Form State
  const [bookingDate, setBookingDate] = useState('')
  const [bookingTime, setBookingTime] = useState('08:30')
  const [reason, setReason] = useState('')
  const [selectedTests, setSelectedTests] = useState([])
  const [formError, setFormError] = useState('')

  const todayLocalDate = useMemo(() => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }, [])

  const loadPageData = async () => {
    setLoading(true)
    setError('')
    try {
      const [apptRes, testsRes] = await Promise.all([
        api.get('/appointments'),
        api.get('/tests'),
      ])
      setAppointments(apptRes.data)
      setTestsCatalog(testsRes.data.tests || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load dashboard information.')
    } finally {
      setLoading(false)
    }
  }


useEffect(() => {
  void loadPageData()

  const handleStatusUpdate = () => {
    void loadPageData()
  }

  socket.on('status-update', handleStatusUpdate)

  return () => {
    socket.off('status-update', handleStatusUpdate)
  }
}, [])


  const stats = useMemo(() => {
    const scheduled = appointments.filter((a) => a.status === 'SCHEDULED').length
    const completed = appointments.filter((a) => a.status === 'COMPLETED').length
    const totalTests = appointments.reduce((acc, a) => acc + (a.tests?.length || 0), 0)
    const pendingPayments = appointments.filter((a) => a.payment_status === 'PENDING' && a.status !== 'CANCELLED')
    const pendingAmount = pendingPayments.reduce((acc, a) => acc + parseFloat(a.net_amount || 0), 0)
    return { scheduled, completed, totalTests, pendingCount: pendingPayments.length, pendingAmount }
  }, [appointments])

  const filteredAppointments = useMemo(() => {
    if (statusFilter === 'ALL') return appointments
    return appointments.filter((a) => a.status === statusFilter)
  }, [appointments, statusFilter])

  const handleBookAppointment = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    setSuccess('')

    const combinedDateTime = bookingDate && bookingTime ? `${bookingDate}T${bookingTime}` : ''

    if (!combinedDateTime || !reason.trim()) {
      setFormError('Please select a valid date, time, and state the reason.')
      setSaving(false)
      return
    }

    if (selectedTests.length === 0) {
      setFormError('Please select at least one laboratory test package.')
      setSaving(false)
      return
    }

    if (new Date(combinedDateTime) < new Date()) {
      setFormError('Appointment date and time cannot be in the past.')
      setSaving(false)
      return
    }

    try {
      await api.post('/appointments', {
        appointment_date: combinedDateTime,
        reason,
        testIds: selectedTests,
      })

      setBookingDate('')
      setBookingTime('08:30')
      setReason('')
      setSelectedTests([])
      setIsModalOpen(false)
      setSuccess('Appointment and invoice created successfully.')
      await loadPageData()
    } catch (err) {
      setFormError(err?.response?.data?.message || 'Failed to book appointment.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelAppointment = async () => {
    if (!confirmCancelId) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await api.patch(`/appointments/${confirmCancelId}/cancel`)
      setSuccess('Appointment successfully cancelled.')
      setConfirmCancelId(null)
      await loadPageData()
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to cancel appointment.')
      setConfirmCancelId(null)
    } finally {
      setSaving(false)
    }
  }

  const fetchReportResults = async (appt) => {
    setLoadingReport(true)
    setActiveReportAppt(appt)
    try {
      const res = await api.get(`/results/appointment/${appt.id}`)
      setReportResults(res.data)
    } catch {
      setError('Unable to fetch report results.')
    } finally {
      setLoadingReport(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleDownloadPDF = async () => {
    if (!activeReportAppt) return
    setDownloadingPDF(true)

    try {
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      })

      const margin = 20
      const pageWidth = pdf.internal.pageSize.getWidth()
      const contentWidth = pageWidth - 2 * margin
      let y = 25

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(16)
      pdf.setTextColor(15, 23, 42)
      pdf.text('LABORATORY INFORMATION SYSTEM (LIS)', pageWidth / 2, y, { align: 'center' })

      y += 6
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(37, 99, 235)
      pdf.text('MEDICAL DIAGNOSTICS CLINIC & LABORATORY SERVICES', pageWidth / 2, y, { align: 'center' })

      y += 5
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(100, 116, 139)
      pdf.text('Colombo, Sri Lanka  |  Tel: +94 11 234 5678', pageWidth / 2, y, { align: 'center' })

      y += 8
      pdf.setDrawColor(15, 23, 42)
      pdf.setLineWidth(0.5)
      pdf.line(margin, y, pageWidth - margin, y)

      y += 8
      pdf.setFillColor(248, 250, 252)
      pdf.setDrawColor(226, 232, 240)
      pdf.setLineWidth(0.2)
      pdf.roundedRect(margin, y, contentWidth, 35, 3, 3, 'FD')

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(71, 85, 105)

      const textYStart = y + 7
      pdf.text('Patient Name:', margin + 6, textYStart)
      pdf.text('Appointment:', margin + 6, textYStart + 7)
      pdf.text('Barcode Sample:', margin + 6, textYStart + 14)

      pdf.text('Report Code:', margin + 105, textYStart)
      pdf.text('Status:', margin + 105, textYStart + 7)
      pdf.text('Completed Date:', margin + 105, textYStart + 14)
      pdf.text('Time:', margin + 105, textYStart + 20)

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(15, 23, 42)
      pdf.text(activeReportAppt.patient_name || 'Patient', margin + 35, textYStart)
      pdf.text(formatDateTime(activeReportAppt.appointment_date), margin + 35, textYStart + 7)
      pdf.text(activeReportAppt.barcode || 'N/A', margin + 35, textYStart + 14)

      pdf.text(activeReportAppt.id.slice(0, 8).toUpperCase(), margin + 135, textYStart)

      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(16, 185, 129)
      pdf.text('CERTIFIED', margin + 135, textYStart + 7)

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(15, 23, 42)
      const compDate = activeReportAppt.updated_at ? new Date(activeReportAppt.updated_at) : new Date()
      pdf.text(
        compDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }),
        margin + 135,
        textYStart + 14
      )
      pdf.text(compDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }), margin + 135, textYStart + 20)

      y += 46
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.setTextColor(100, 116, 139)
      pdf.text('DIAGNOSTIC PANELS', margin, y)

      y += 6
      pdf.setDrawColor(203, 213, 225)
      pdf.line(margin, y, pageWidth - margin, y)

      y += 6
      pdf.setFontSize(8.5)
      pdf.text('Test Parameter', margin + 2, y)
      pdf.text('Observed Value', margin + 60, y)
      pdf.text('Reference Range', margin + 100, y)
      pdf.text('Measurement Unit', margin + 145, y)

      y += 4
      pdf.line(margin, y, pageWidth - margin, y)

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(51, 65, 85)

      let lastTestName = ''
      for (const res of reportResults) {
        if (res.test_name !== lastTestName) {
          y += 6
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(9)
          pdf.setTextColor(30, 58, 138)
          pdf.text(`${res.test_name} (${res.test_code.toUpperCase()})`, margin, y)
          lastTestName = res.test_name
          y += 2
        }

        y += 6
        const displayName = res.parameter_name || res.test_name
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(8.5)
        pdf.setTextColor(15, 23, 42)
        pdf.text(displayName, margin + 4, y)

        if (res.is_normal) {
          pdf.setTextColor(15, 23, 42)
          pdf.text(String(res.result_value), margin + 60, y)
        } else {
          pdf.setTextColor(225, 29, 72)
          pdf.setFont('helvetica', 'bold')
          pdf.text(`${res.result_value}  (ABNORMAL)`, margin + 60, y)
          pdf.setFont('helvetica', 'normal')
        }

        pdf.setTextColor(71, 85, 105)
        pdf.text(res.reference_range || '', margin + 100, y)
        pdf.text(res.unit || '', margin + 145, y)

        y += 2
        pdf.setDrawColor(241, 245, 249)
        pdf.line(margin, y + 1, pageWidth - margin, y + 1)
      }

      y += 18
      try {
        const sealImg = new Image()
        sealImg.crossOrigin = 'anonymous'
        sealImg.src = '/lab-seal.png'
        if (sealImg.complete && sealImg.naturalWidth) {
          pdf.addImage(sealImg, 'PNG', margin + 35, y - 6, 26, 26, undefined, 'FAST')
        }
      } catch (sealErr) {
        console.warn('Seal could not be added to PDF:', sealErr)
      }

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8)
      pdf.setTextColor(100, 116, 139)
      pdf.text('AUTHORIZED SIGNATORY', margin, y)

      y += 7
      pdf.setFont('times', 'italic')
      pdf.setFontSize(13)
      pdf.setTextColor(30, 58, 138)
      pdf.text('Dr. H. K. Jayawardena', margin, y)

      y += 2
      pdf.setDrawColor(203, 213, 225)
      pdf.setLineWidth(0.4)
      pdf.line(margin, y, margin + 65, y)

      y += 5
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8.5)
      pdf.setTextColor(15, 23, 42)
      pdf.text('LIS Certified Medical Officer', margin, y)

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 116, 139)
      pdf.setFontSize(7.5)
      y += 4
      pdf.text('Head of Diagnostic Pathology & Clinical Services', margin, y)

      const rightX = margin + 100
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(71, 85, 105)
      pdf.text('Report Generated Electronically', rightX, y - 9)

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(148, 163, 184)
      pdf.setFontSize(7)
      pdf.text('This is an authentic system generated medical report.', rightX, y - 5)
      pdf.text(`Verify online using Barcode Reference: ${activeReportAppt.barcode || 'N/A'}`, rightX, y - 1)

      pdf.save(`LIS_Report_${activeReportAppt.barcode || activeReportAppt.id.slice(0, 8)}.pdf`)
    } catch (err) {
      console.error('PDF generation error:', err)
      setError('Could not download PDF. Please try printing or use another browser.')
    } finally {
      setDownloadingPDF(false)
    }
  }

  const toggleTestSelection = (testId) => {
    setSelectedTests((current) =>
      current.includes(testId) ? current.filter((id) => id !== testId) : [...current, testId]
    )
  }

  const formatDateTime = (dateTimeStr) => {
    return new Date(dateTimeStr).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const selectedTotal = useMemo(() => {
    return testsCatalog
      .filter((t) => selectedTests.includes(t.id))
      .reduce((acc, t) => acc + parseFloat(t.price || 0), 0)
  }, [testsCatalog, selectedTests])

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
        <PageHeader
          eyebrow="Patient Portal"
          title="Health Overview"
          description="Schedule laboratory visits, track specimen progress, and download certified diagnostic reports."
          badge={
            appointments[0]?.patient_code && (
              <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 font-mono">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {appointments[0].patient_code}
              </span>
            )
          }
          actions={
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 transition w-full sm:w-auto"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Book Appointment
            </button>
          }
        />

        {/* Summary Metrics Strip */}
        <section aria-label="Patient activity summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <MetricTile
            icon={Calendar}
            label="Scheduled Visits"
            value={stats.scheduled}
            subtext="Upcoming appointments"
          />
          <MetricTile
            icon={ShieldCheck}
            label="Completed Reports"
            value={stats.completed}
            subtext="Ready to view & print"
          />
          <MetricTile
            icon={FlaskConical}
            label="Tests Ordered"
            value={stats.totalTests}
            subtext="Across all bookings"
          />
          <MetricTile
            icon={CreditCard}
            label="Pending Billing"
            value={`LKR ${stats.pendingAmount.toFixed(0)}`}
            subtext={`${stats.pendingCount} unpaid ${stats.pendingCount === 1 ? 'invoice' : 'invoices'}`}
            highlight={stats.pendingCount > 0}
          />
        </section>

        {success && <AlertBanner tone="success">{success}</AlertBanner>}
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3 items-start">
          {/* Appointments & Reports Section */}
          <section className="lg:col-span-2 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-4 min-w-0">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Appointments &amp; Reports
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  View booking status, QR receipts, and certified lab results.
                </p>
              </div>

              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter appointments by status"
                className="flex w-full sm:w-auto max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
              >
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'SCHEDULED', label: 'Scheduled' },
                  { id: 'COMPLETED', label: 'Completed' },
                  { id: 'CANCELLED', label: 'Cancelled' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === tab.id}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {loading ? (
                <div className="flex items-center justify-center gap-2.5 py-12 text-slate-500 dark:text-slate-400">
                  <LoaderCircle className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
                  <span className="text-sm font-medium">Loading your appointments...</span>
                </div>
              ) : filteredAppointments.length > 0 ? (
                <div className="space-y-3">
                  {filteredAppointments.map((appt) => {
                    const isScheduled = appt.status === 'SCHEDULED'
                    const isCompleted = appt.status === 'COMPLETED'

                    return (
                      <article
                        key={appt.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-4 transition-colors hover:bg-white dark:hover:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                            <span>{formatDateTime(appt.appointment_date)}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {appt.payment_status && <StatusBadge status={appt.payment_status} />}
                            <StatusBadge status={appt.status} />
                          </div>
                        </div>

                        <div className="mt-3 space-y-2.5">
                          <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <ClipboardList className="h-4 w-4 mt-0.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <p className="leading-relaxed">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Reason: </span>
                              {appt.reason}
                            </p>
                          </div>

                          {appt.tests && appt.tests.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {appt.tests.map((t) => (
                                <span
                                  key={t.id || t.code}
                                  className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                                >
                                  {t.name}
                                  <span className="ml-1 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                                    {t.code}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80 dark:border-slate-800 pt-3">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {appt.net_amount && (
                              <span>
                                Total:{' '}
                                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                                  LKR {parseFloat(appt.net_amount).toFixed(2)}
                                </strong>
                              </span>
                            )}
                            {appt.barcode && (
                              <span className="font-mono text-[11px]">
                                Ref: <strong className="text-slate-700 dark:text-slate-300">{appt.barcode}</strong>
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveReceiptAppt(appt)}
                              className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                            >
                              <QrCode className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                              QR Receipt
                            </button>

                            {isCompleted && (
                              <button
                                type="button"
                                onClick={() => fetchReportResults(appt)}
                                className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                View Report
                              </button>
                            )}

                            {isScheduled && (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appt.id)}
                                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={Calendar}
                  title={statusFilter === 'ALL' ? 'No appointments yet' : `No ${statusFilter.toLowerCase()} appointments`}
                  description={
                    statusFilter === 'ALL'
                      ? 'Book your first laboratory visit to receive a digital token and QR receipt.'
                      : 'Switch filter tabs or schedule a new laboratory appointment.'
                  }
                  action={
                    statusFilter === 'ALL' ? (
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
                      >
                        <PlusCircle className="h-4 w-4" aria-hidden="true" />
                        Book Appointment
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStatusFilter('ALL')}
                        className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition"
                      >
                        Show all appointments
                      </button>
                    )
                  }
                />
              )}
            </div>
          </section>

          {/* Right Rail: Preparation Guidelines */}
          <aside className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Pre-Visit Preparation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Follow these guidelines for accurate specimen results.
              </p>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <div className="flex items-start gap-3 rounded-lg border border-blue-100 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-3.5">
                <Droplets className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Fasting Requirements</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    For Lipid Profiles and Fasting Blood Sugar, fast for 8–12 hours prior to collection. Plain water is permitted.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5">
                <FileCheck2 className="h-4 w-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Required Documentation</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Bring your physician referral and a valid national ID or digital QR receipt to the reception desk.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5">
                <Clock className="h-4 w-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Arrival Window</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Arrive 10–15 minutes before your scheduled slot to complete specimen labeling and check-in.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Book Appointment Modal */}
      <Modal
        open={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedTests([])
          setFormError('')
        }}
        title="Schedule Appointment"
        subtitle="Select your preferred date, reason, and diagnostic panels."
        icon={Calendar}
        size="md"
      >
        <form onSubmit={handleBookAppointment} className="space-y-4">
          {formError && <AlertBanner tone="error">{formError}</AlertBanner>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <label className="block space-y-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Date
              </span>
              <input
                type="date"
                min={todayLocalDate}
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                required
                className="block w-full min-w-0 max-w-full min-h-[44px] appearance-none rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
              />
            </label>

            <label className="block space-y-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Time
              </span>
              <input
                type="time"
                value={bookingTime}
                onChange={(e) => setBookingTime(e.target.value)}
                required
                className="block w-full min-w-0 max-w-full min-h-[44px] appearance-none rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reason for Test / Symptoms
            </span>
            <textarea
              rows="3"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              placeholder="e.g., Annual health checkup, fasting blood glucose..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Select Diagnostic Tests
            </span>
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950 max-h-48 overflow-y-auto">
              {testsCatalog.length > 0 ? (
                testsCatalog.map((test) => {
                  const checked = selectedTests.includes(test.id)
                  return (
                    <label
                      key={test.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] cursor-pointer text-xs transition ${
                        checked ? 'bg-blue-50/70 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTestSelection(test.id)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0 cursor-pointer"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{test.name}</span>
                        <span className="font-mono text-[10px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded px-1.5 py-0.5 shrink-0">
                          {test.code}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        LKR {parseFloat(test.price).toFixed(2)}
                      </span>
                    </label>
                  )
                })
              ) : (
                <p className="text-xs text-slate-500 text-center py-4">No tests configured in directory.</p>
              )}
            </div>
          </div>

          {selectedTests.length > 0 && (
            <div className="space-y-3">
              {testsCatalog.some((t) => selectedTests.includes(t.id) && t.prerequisites?.trim()) && (
                <AlertBanner tone="warning">
                  <p className="font-semibold mb-1">Test Preparation Prerequisites</p>
                  <ul className="space-y-1 text-xs">
                    {testsCatalog
                      .filter((t) => selectedTests.includes(t.id) && t.prerequisites?.trim())
                      .map((t) => (
                        <li key={t.id}>
                          <strong>{t.name}:</strong> {t.prerequisites}
                        </li>
                      ))}
                  </ul>
                </AlertBanner>
              )}

              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-4 py-3 flex justify-between items-center text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Estimated Total</span>
                <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  LKR {selectedTotal.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false)
                setSelectedTests([])
                setFormError('')
              }}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
            >
              {saving && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Confirm Booking
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Appointment Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmCancelId)}
        onClose={() => setConfirmCancelId(null)}
        onConfirm={handleCancelAppointment}
        title="Cancel Appointment"
        message="Are you sure you want to cancel this scheduled laboratory appointment? This action cannot be undone."
        confirmLabel="Cancel Appointment"
        cancelLabel="Keep Appointment"
        tone="danger"
        loading={saving}
      />

      {/* Laboratory Report Viewer Modal */}
      <Modal
        open={Boolean(activeReportAppt)}
        onClose={() => {
          setActiveReportAppt(null)
          setReportResults([])
        }}
        title="Laboratory Diagnostics Report"
        icon={FileText}
        size="lg"
        headerActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPDF || loadingReport}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition"
            >
              {downloadingPDF ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{downloadingPDF ? 'Exporting...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Print</span>
            </button>
          </div>
        }
      >
        {loadingReport ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-slate-500">
            <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" />
            <span className="text-sm font-medium">Loading certified report...</span>
          </div>
        ) : activeReportAppt ? (
          <div
            id="printable-report-content"
            className="space-y-5 bg-white text-slate-900 rounded-lg p-2 sm:p-4 font-sans"
          >
            <div className="text-center pb-4 border-b-2 border-slate-900">
              <h2 className="text-lg sm:text-xl font-bold uppercase tracking-wider text-slate-900">
                Laboratory Information System (LIS)
              </h2>
              <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mt-0.5">
                Medical Diagnostics Clinic &amp; Laboratory Services
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Colombo, Sri Lanka • Tel: +94 11 234 5678</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-slate-200 rounded-lg p-3.5 bg-slate-50 print:grid-cols-2 print:bg-transparent">
              <div className="space-y-1 text-xs text-slate-600">
                <p>
                  Patient Name:{' '}
                  <strong className="text-slate-900">{activeReportAppt.patient_name || 'Patient'}</strong>
                </p>
                <p>
                  Appointment:{' '}
                  <strong className="text-slate-800 tabular-nums">
                    {formatDateTime(activeReportAppt.appointment_date)}
                  </strong>
                </p>
                <p>
                  Barcode Sample:{' '}
                  <strong className="font-mono text-slate-800">{activeReportAppt.barcode || 'N/A'}</strong>
                </p>
              </div>
              <div className="space-y-1 text-xs text-slate-600 sm:text-right print:text-right">
                <p>
                  Report Code:{' '}
                  <strong className="font-mono text-slate-800 uppercase">{activeReportAppt.id.slice(0, 8)}</strong>
                </p>
                <p>
                  Status: <strong className="text-emerald-700 uppercase">Certified</strong>
                </p>
                <p className="tabular-nums">
                  Completed:{' '}
                  <strong className="text-slate-800">
                    {activeReportAppt.updated_at
                      ? new Date(activeReportAppt.updated_at).toLocaleString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'N/A'}
                  </strong>
                </p>
              </div>
            </div>

            <div className="space-y-2.5 sm:hidden print:hidden">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Diagnostic Panels
              </h4>
              {reportResults.map((res) => (
                <div
                  key={res.id}
                  className="rounded-lg border border-slate-200 p-3 space-y-1.5 bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {res.parameter_name || res.test_name}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 uppercase">
                        {res.test_code}
                        {res.parameter_name && res.parameter_name !== res.test_name ? ` • ${res.test_name}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={res.is_normal ? 'NORMAL' : 'ABNORMAL'} />
                  </div>
                  <div className="flex items-baseline justify-between pt-1 border-t border-slate-100 text-xs tabular-nums">
                    <span className={res.is_normal ? 'font-bold text-slate-900' : 'font-bold text-rose-700'}>
                      {res.result_value} <span className="font-normal text-slate-500">{res.unit}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">Ref: {res.reference_range}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block print:block">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-2 mb-2">
                Diagnostic Panels
              </h4>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500 uppercase tracking-wider text-[10px] font-semibold">
                    <th className="py-2">Test Parameter</th>
                    <th className="py-2">Observed Value</th>
                    <th className="py-2">Reference Range</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {reportResults.map((res) => (
                    <tr key={res.id} className="text-slate-700">
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900">{res.parameter_name || res.test_name}</p>
                        <p className="text-[10px] font-mono text-slate-400 uppercase">
                          {res.test_code}
                          {res.parameter_name && res.parameter_name !== res.test_name ? ` • ${res.test_name}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">
                        <span className={res.is_normal ? 'text-slate-900' : 'text-rose-700'}>
                          {res.result_value}
                        </span>{' '}
                        <span className="text-[11px] font-normal text-slate-500">{res.unit}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{res.reference_range}</td>
                      <td className="py-2.5 text-right">
                        <StatusBadge status={res.is_normal ? 'NORMAL' : 'ABNORMAL'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-500 print:grid-cols-2">
              <div className="relative text-left">
                <div className="absolute -top-5 left-28 pointer-events-none select-none z-10 opacity-85">
                  <img
                    src="/lab-seal.png"
                    alt="Official Laboratory Certified Seal"
                    className="w-24 h-24 object-contain"
                  />
                </div>
                <p className="text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  Authorized Signatory
                </p>
                <div className="h-10 flex items-end">
                  <span className="font-serif italic text-base text-blue-900">Dr. H. K. Jayawardena</span>
                </div>
                <div className="h-[1px] w-48 bg-slate-300 mt-1 mb-1.5" />
                <p className="font-semibold text-slate-800 text-[11px]">LIS Certified Medical Officer</p>
                <p className="text-[10px] text-slate-500">Head of Diagnostic Pathology &amp; Clinical Services</p>
              </div>

              <div className="sm:text-right print:text-right flex flex-row items-center sm:justify-end gap-3">
                <div className="space-y-1">
                  <StatusBadge status="COMPLETED" label="Verified & Certified" />
                  <p className="text-[11px] font-semibold text-slate-700">Report Generated Electronically</p>
                  <p className="text-[10px] text-slate-500 max-w-[210px] sm:ml-auto leading-tight">
                    Scan QR code to verify specimen integrity online.
                  </p>
                </div>
                {activeReportAppt.barcode && (
                  <div className="bg-white p-1.5 border border-slate-200 rounded-lg flex flex-col items-center shrink-0">
                    <img
                      alt="Verification QR"
                      crossOrigin="anonymous"
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(
                        `${window.location.origin}/verify/${activeReportAppt.barcode}`
                      )}`}
                      className="w-14 h-14 object-contain"
                    />
                    <span className="text-[8px] font-semibold text-blue-700 uppercase tracking-wider mt-1 font-mono">
                      {activeReportAppt.barcode}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Digital QR Receipt Modal */}
      <Modal
        open={Boolean(activeReceiptAppt)}
        onClose={() => setActiveReceiptAppt(null)}
        title="Digital Receipt & QR Code"
        icon={QrCode}
        size="sm"
      >
        {activeReceiptAppt && (
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
              {activeReceiptAppt.qrCodeDataUrl ? (
                <img
                  src={activeReceiptAppt.qrCodeDataUrl}
                  alt="Receipt QR Code"
                  className="w-40 h-40 object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                />
              ) : (
                <div className="w-40 h-40 flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-medium rounded-lg">
                  Generating QR...
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2.5 text-center">
                Present this QR code at reception for check-in verification.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <span className="text-slate-500 dark:text-slate-400">Token Number</span>
                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                  {activeReceiptAppt.patient_code || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <span className="text-slate-500 dark:text-slate-400">Sample Barcode</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {activeReceiptAppt.barcode || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <span className="text-slate-500 dark:text-slate-400">Payment Status</span>
                <StatusBadge status={activeReceiptAppt.payment_status || 'PENDING'} />
              </div>

              <div className="pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Ordered Tests
                </p>
                <div className="space-y-1.5 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700 max-h-36 overflow-y-auto tabular-nums">
                  {activeReceiptAppt.tests?.map((t) => (
                    <div key={t.id || t.code} className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                      <span className="truncate pr-2">{t.name}</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                        LKR {parseFloat(t.price || 0).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 text-sm font-bold border-t border-slate-200 dark:border-slate-800 tabular-nums">
                <span className="text-slate-800 dark:text-slate-200">Total Net Amount</span>
                <span className="text-blue-600 dark:text-blue-400">
                  LKR {parseFloat(activeReceiptAppt.net_amount || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveReceiptAppt(null)}
              className="w-full h-10 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 font-semibold text-xs rounded-lg transition"
            >
              Close Receipt
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function MetricTile({ icon: Icon, label, value, subtext, highlight = false }) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-4 transition-colors ${
        highlight
          ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</span>
        <Icon
          className={`h-4 w-4 shrink-0 ${
            highlight ? 'text-amber-600 dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'
          }`}
          aria-hidden="true"
        />
      </div>
      <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
    </div>
  )
}
