import { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  ClipboardList,
  LoaderCircle,
  Search,
  Barcode,
  FlaskConical,
  Beaker,
  X,
  FileCheck,
} from 'lucide-react'
import { api } from '../lib/api.js'
import { checkIsNormal, resolveGenderReferenceRange } from '../lib/referenceRange.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { Modal } from '../components/ui/Modal.jsx'

export function TechnicianDashboardPage() {
  const [samples, setSamples] = useState([])
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [notificationStatus, setNotificationStatus] = useState(null)

  // Search & Filter State
  const [search, setSearch] = useState('')
  const [showScanner, setShowScanner] = useState(false)

  const playSynthBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.type = 'sine'
      osc.frequency.value = 1100
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12)
      osc.start()
      osc.stop(audioCtx.currentTime + 0.12)
    } catch (e) {
      console.log(e)
    }
  }

  const handleSimulatedScan = (sample) => {
    playSynthBeep()
    setSearch(sample.barcode || '')
    setShowScanner(false)
    startResultEntry(sample)
  }

  // Active Result Entry Session
  const [activeSession, setActiveSession] = useState(null) // holds appointment metadata
  const [resultsForm, setResultsForm] = useState({}) // testId: { value: '', isNormal: true }

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [samplesRes, apptRes] = await Promise.all([
        api.get('/samples'),
        api.get('/appointments/all')
      ])
      setSamples(samplesRes.data.samples)
      setAppointments(apptRes.data)
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load technician console data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  // Filters
  const filteredSamples = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return samples
    return samples.filter(s =>
      s.patient_name.toLowerCase().includes(query) ||
      (s.barcode && s.barcode.toLowerCase().includes(query))
    )
  }, [search, samples])

  const handleUpdateStatus = async (sampleId, newStatus) => {
    setSaving(true)
    setError('')
    setMessage('')
    setNotificationStatus(null)
    try {
      await api.patch(`/samples/${sampleId}`, { status: newStatus })
      setMessage(`Sample marked as ${newStatus.toLowerCase()} successfully!`)
      await loadData()
    } catch (err) {
      setError(err?.response?.data?.message || 'Sample status update failed.')
    } finally {
      setSaving(false)
    }
  }

  const startResultEntry = (sample) => {
    const matchedAppt = appointments.find(a => a.id === sample.appointment_id)
    if (!matchedAppt) {
      setError('Appointment metadata not found.')
      return
    }

    // Initialize resultsForm with empty values for each parameter using gender-matched reference range
    const patientGender = matchedAppt.patient_gender
    const initialForm = {}
    matchedAppt.tests?.forEach(t => {
      if (Array.isArray(t.parameters) && t.parameters.length > 0) {
        t.parameters.forEach(p => {
          const key = `${t.id}_${p.id}`
          initialForm[key] = {
            testId: t.id,
            parameterId: p.id,
            paramName: p.name,
            unit: p.unit,
            referenceRange: resolveGenderReferenceRange(p, patientGender),
            value: '',
            isNormal: true
          }
        })
      } else {
        const key = `${t.id}_default`
        initialForm[key] = {
          testId: t.id,
          parameterId: null,
          paramName: t.name,
          unit: t.unit,
          referenceRange: resolveGenderReferenceRange(t, patientGender),
          value: '',
          isNormal: true
        }
      }
    })

    setActiveSession({
      sample,
      appointment: matchedAppt
    })
    setResultsForm(initialForm)
  }

  const handleResultSubmit = async (e) => {
    e.preventDefault()
    if (!activeSession) return
    setSaving(true)
    setError('')
    setMessage('')
    setNotificationStatus(null)

    const submissionResults = Object.values(resultsForm).map(r => ({
      testId: r.testId,
      parameterId: r.parameterId,
      resultValue: r.value,
      isNormal: r.isNormal
    }))

    if (submissionResults.length === 0) {
      setError('No test parameters found for this appointment. Cannot submit empty results.')
      setSaving(false)
      return
    }

    // Validate that all fields have values
    const isAnyEmpty = submissionResults.some(r => !r.resultValue.trim())
    if (isAnyEmpty) {
      setError('Please fill in observation values for all test parameters before signing off.')
      setSaving(false)
      return
    }

    try {
      const response = await api.post('/results', {
        appointmentId: activeSession.appointment.id,
        results: submissionResults
      })
      setMessage('Test results saved and signed off successfully.')
      setNotificationStatus(response.data.notifications || { email: { status: 'unknown' }, sms: { status: 'unknown' } })
      setActiveSession(null)
      await loadData()
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to submit test results.')
    } finally {
      setSaving(false)
    }
  }

  const handleFormValueChange = (key, val) => {
    setResultsForm(c => {
      const current = c[key]
      const isNormal = checkIsNormal(val, current?.referenceRange)
      return {
        ...c,
        [key]: { ...current, value: val, isNormal }
      }
    })
  }

  const handleFormNormalChange = (key, normalVal) => {
    setResultsForm(c => ({
      ...c,
      [key]: { ...c[key], isNormal: normalVal }
    }))
  }

  const formatDateTime = (dateTimeStr) => {
    const options = {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
    return new Date(dateTimeStr).toLocaleDateString('en-US', options)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lab Technician Console"
        title="Specimen Processing Worklist"
        description="Track specimen processing workflows, run analysis stages, and transcribe observed diagnostic values."
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <label className="flex h-10 flex-1 sm:w-56 items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
              <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search barcode or patient..."
                aria-label="Search barcode or patient"
                className="input-bare w-full border-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold px-3.5 text-xs transition shrink-0"
              title="Camera Scan Specimen"
            >
              <Barcode className="h-4 w-4" aria-hidden="true" />
              Scan Specimen
            </button>
          </div>
        }
      />

      {message && <AlertBanner tone="success">{message}</AlertBanner>}
      {notificationStatus && <AlertBanner tone={Object.values(notificationStatus).some((item) => item.status !== 'accepted') ? 'warning' : 'info'}>
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">Notification status</p>
          <button type="button" onClick={() => { setNotificationStatus(null); setMessage('') }} aria-label="Close notification status" className="rounded p-1 -mt-1 -mr-1 hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {['email', 'sms'].map((channel) => {
          const item = notificationStatus[channel] || { status: 'unknown' }
          const label = item.status === 'accepted' ? 'Accepted by provider (delivery not confirmed).' : item.reason || 'Status unavailable; check server logs.'
          return <p key={channel}>{channel === 'email' ? 'Email' : 'SMS'}: {label}</p>
        })}
        <p className="mt-1">Results are saved. Contact the patient if a notification could not be sent.</p>
      </AlertBanner>}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {/* Main Grids */}
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">

        {/* Left Col: Worklist */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 shadow-sm">
              <FlaskConical className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Specimen Processing Queue</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">List of collected blood/urine samples ready for analysis entry.</p>
            </div>
          </div>

          <div className="mt-4 flex-1">
            {loading ? (
              <div className="flex items-center justify-center gap-3 p-12 text-slate-500 dark:text-slate-400">
                <LoaderCircle className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" /> Fetching active worklist...
              </div>
            ) : filteredSamples.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSamples.map((sample) => {
                  const isPending = sample.status === 'PENDING'
                  const isCollected = sample.status === 'COLLECTED'
                  const isProcessing = sample.status === 'PROCESSING'

                  return (
                    <div key={sample.id} className="py-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between group hover:bg-slate-50/70 dark:hover:bg-slate-800/50 px-2 rounded-2xl transition">
                      <div className="space-y-1.5 font-semibold">
                        <p className="font-extrabold text-slate-900 dark:text-slate-100 text-sm">{sample.patient_name}</p>

                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>Booked: {formatDateTime(sample.appointment_date)}</span>
                        </div>

                        {sample.barcode && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 px-2.5 py-0.5 rounded-md mt-1">
                            <Barcode className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                            <span>{sample.barcode}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2.5 shrink-0 justify-center">
                        <StatusBadge status={sample.status} />

                        <div className="flex items-center gap-1.5">
                          {isCollected && (
                            <button
                              onClick={() => handleUpdateStatus(sample.id, 'PROCESSING')}
                              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 transition"
                            >
                              Process
                            </button>
                          )}
                          {(isCollected || isProcessing) && (
                            <button
                              onClick={() => startResultEntry(sample)}
                              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 transition shadow"
                            >
                              Enter Results
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400">No diagnostic samples in queue. Wait for receptionist check-ins.</div>
            )}
          </div>
        </section>

        {/* Right Col: Result Entry Form */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col">
          {activeSession ? (
            <form onSubmit={handleResultSubmit} className="space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                    <Beaker className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Observation Register</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Transcribe diagnostic values.</p>
                  </div>
                </div>
                <button type="button" onClick={() => setActiveSession(null)} className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500 transition">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Patient Details */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>Patient Name: <span className="font-bold text-slate-900 dark:text-slate-100">{activeSession.appointment.patient_name}</span></p>
                  <p>Gender: <span className="font-bold text-blue-700 dark:text-blue-300">{activeSession.appointment.patient_gender || 'Not specified'}</span></p>
                </div>
                <p>Sample Barcode: <span className="font-bold text-slate-900 dark:text-slate-100">{activeSession.sample.barcode}</span></p>
                <p>Diagnostics Reason: <span className="font-bold text-slate-800 dark:text-slate-200">{activeSession.appointment.reason}</span></p>
              </div>

              {/* Observation Fields */}
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1">Observation Sheets</p>

                {(!activeSession.appointment.tests || activeSession.appointment.tests.length === 0) ? (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 font-semibold text-center space-y-1">
                    <p className="font-bold">No Tests Package Linked</p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 font-normal">There are no laboratory test packages assigned to this appointment.</p>
                  </div>
                ) : (
                  activeSession.appointment.tests.map((t) => {
                    const paramItems = (Array.isArray(t.parameters) && t.parameters.length > 0)
                      ? t.parameters
                      : [{ id: null, name: t.name, unit: t.unit, reference_range: t.reference_range }]

                    return (
                      <div key={t.id} className="p-4 rounded-2xl bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                          <span className="inline-block bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[9px] font-bold rounded px-1.5 py-0.5 uppercase">
                            {t.code}
                          </span>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{t.name}</p>
                        </div>

                        <div className="space-y-3">
                          {paramItems.map((p, idx) => {
                            const formKey = p.id ? `${t.id}_${p.id}` : `${t.id}_default`
                            const currentItem = resultsForm[formKey] || { value: '', isNormal: true }
                            const isAbnormal = !currentItem.isNormal
                            const hasValue = Boolean(currentItem.value && currentItem.value.trim())

                            return (
                              <div
                                key={p.id || idx}
                                className={`p-3 rounded-lg border transition-all space-y-2 ${
                                  isAbnormal
                                    ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60'
                                    : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <div className="flex justify-between items-center text-xs font-semibold">
                                  <span className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                    {p.name}
                                    {isAbnormal && hasValue && (
                                      <span className="text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                                        Auto-flagged
                                      </span>
                                    )}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                                    Ref: <strong className="text-slate-700 dark:text-slate-200">{p.reference_range}</strong> {p.unit}
                                  </span>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-3 items-center">
                                  <div className="sm:col-span-2">
                                    <input
                                      type="text"
                                      required
                                      value={currentItem.value || ''}
                                      onChange={(e) => handleFormValueChange(formKey, e.target.value)}
                                      placeholder={`Enter value (${p.unit})`}
                                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none transition font-medium ${
                                        isAbnormal
                                          ? 'border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-rose-900 dark:text-rose-200 placeholder:text-slate-400 font-bold focus:border-rose-500 focus:ring-1 focus:ring-rose-400'
                                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500'
                                      }`}
                                    />
                                  </div>
                                  <label className="flex items-center gap-2 cursor-pointer select-none font-bold">
                                    <input
                                      type="checkbox"
                                      checked={isAbnormal}
                                      onChange={(e) => handleFormNormalChange(formKey, !e.target.checked)}
                                      className="rounded text-rose-600 focus:ring-rose-500 h-4 w-4 cursor-pointer accent-rose-600"
                                    />
                                    <span className={`text-[10px] font-extrabold uppercase tracking-wider ${isAbnormal ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                      Abnormal
                                    </span>
                                  </label>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <button
                type="submit"
                disabled={saving || !activeSession.appointment.tests || activeSession.appointment.tests.length === 0}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-lg transition flex items-center justify-center gap-2 mt-4"
              >
                <FileCheck className="h-4 w-4" aria-hidden="true" />
                Verify &amp; Sign Off Results
              </button>
            </form>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl min-h-[300px]">
              <Beaker className="h-9 w-9 text-slate-400" aria-hidden="true" />
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mt-3">Observation sheet empty</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Select &ldquo;Enter Results&rdquo; next to any active specimen queue item to log observation fields.
              </p>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={showScanner}
        onClose={() => setShowScanner(false)}
        title="Specimen Scanner Simulator"
        icon={Barcode}
        size="sm"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 relative h-44 flex flex-col items-center justify-center text-center text-slate-300 p-4 select-none">
            <div className="absolute left-0 right-0 h-0.5 bg-rose-500/80 animate-bounce motion-reduce:animate-none top-1/2" />
            <div className="absolute inset-x-10 inset-y-7 border-2 border-dashed border-blue-500/40 rounded-lg" />
            <span className="text-[10px] font-mono font-semibold tracking-widest text-blue-400">
              WEBCAM LIVE SIMULATION
            </span>
            <p className="text-[11px] text-slate-400 max-w-xs mt-2 leading-relaxed">
              Select a specimen below to simulate barcode scanning and open result entry.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Specimens in Queue
            </span>

            <div className="border border-slate-200 dark:border-slate-700 rounded-lg max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
              {samples.filter((s) => s.status === 'COLLECTED' || s.status === 'PROCESSING').length > 0 ? (
                samples
                  .filter((s) => s.status === 'COLLECTED' || s.status === 'PROCESSING')
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSimulatedScan(s)}
                      className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between font-medium text-slate-800 dark:text-slate-200 transition"
                    >
                      <span className="flex items-center gap-1.5">
                        <Barcode className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{s.barcode}</span>
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
                        {s.patient_name}
                      </span>
                    </button>
                  ))
              ) : (
                <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  No specimen tubes collected or processing in the active queue.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowScanner(false)}
            className="w-full h-10 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 font-semibold text-xs rounded-lg transition"
          >
            Close Scanner
          </button>
        </div>
      </Modal>
    </div>
  )
}
