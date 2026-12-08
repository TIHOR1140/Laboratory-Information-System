import { Calendar, CheckCircle2, Clock3, Download, FlaskConical, LoaderCircle, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { StatusBadge } from '../ui/StatusBadge.jsx'
import { generateLabReport } from '../../utils/generateLabReport.js'

/**
 * Simple admin overview of upcoming and finished laboratory test orders.
 */
export function AdminTestOrdersOverview({ appointments = [], loading = false }) {
  const [activeTab, setActiveTab] = useState('upcoming')
  const [searchQuery, setSearchQuery] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)
  const [downloadError, setDownloadError] = useState('')

  const { upcoming, finished } = useMemo(() => {
    const nextUpcoming = []
    const nextFinished = []

    for (const appt of appointments) {
      const status = String(appt.status || '').toUpperCase()
      if (status === 'COMPLETED') {
        nextFinished.push(appt)
      } else if (status !== 'CANCELLED') {
        nextUpcoming.push(appt)
      }
    }

    nextUpcoming.sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))
    nextFinished.sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date))

    return { upcoming: nextUpcoming, finished: nextFinished }
  }, [appointments])

  const filteredList = useMemo(() => {
    const source = activeTab === 'finished' ? finished : upcoming
    const q = searchQuery.trim().toLowerCase()
    if (!q) return source

    return source.filter((appt) => {
      const patientName = String(appt.patient_name || '').toLowerCase()
      const patientCode = String(appt.patient_code || '').toLowerCase()
      const barcode = String(appt.barcode || '').toLowerCase()
      const testMatch = (appt.tests || []).some(
        (t) =>
          String(t.name || '').toLowerCase().includes(q) ||
          String(t.code || '').toLowerCase().includes(q)
      )
      return patientName.includes(q) || patientCode.includes(q) || barcode.includes(q) || testMatch
    })
  }, [activeTab, finished, upcoming, searchQuery])

  const handleDownloadPdf = async (appt) => {
    try {
      setDownloadError('')
      setDownloadingId(appt.id)
      await generateLabReport(appt, null, { showSignature: true, output: 'download' })
    } catch (err) {
      setDownloadError(err?.response?.data?.message || err?.message || 'Failed to download report PDF.')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Finished &amp; Upcoming Tests
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track scheduled, in-progress, and completed laboratory orders with patient and sample details.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'upcoming'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              Upcoming ({upcoming.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('finished')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'finished'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Finished ({finished.length})
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, test, barcode..."
              className="w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {downloadError ? (
        <div className="mx-5 mt-4 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {downloadError}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 p-8 text-xs text-slate-500 dark:text-slate-400">
          <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" /> Loading test orders...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {searchQuery.trim()
            ? 'No matching test orders found.'
            : activeTab === 'finished'
              ? 'No finished tests yet.'
              : 'No upcoming tests scheduled.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Patient</th>
                <th className="px-5 py-3">Tests</th>
                <th className="px-5 py-3">Schedule</th>
                <th className="px-5 py-3">Sample &amp; Status</th>
                <th className="px-5 py-3">Billing</th>
                {activeTab === 'finished' ? <th className="px-5 py-3 text-right">Report</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredList.map((appt) => {
                const tests = appt.tests || []
                const apptDate = appt.appointment_date ? new Date(appt.appointment_date) : null
                const isDownloading = downloadingId === appt.id

                return (
                  <tr
                    key={appt.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-3.5 align-top">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {appt.patient_name || 'Unknown Patient'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {appt.patient_code || 'No ID'}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 align-top">
                      {tests.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {tests.map((test) => (
                            <span
                              key={test.id}
                              className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                            >
                              {test.name}
                              {test.code ? (
                                <span className="ml-1 text-slate-400 dark:text-slate-400">({test.code})</span>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">{appt.reason || 'General'}</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 align-top whitespace-nowrap">
                      {apptDate ? (
                        <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300 tabular-nums">
                          <Calendar className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <div>
                            <p className="font-medium">{apptDate.toLocaleDateString()}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {apptDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 align-top">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={appt.sample_status || appt.status || 'SCHEDULED'} />
                        {appt.barcode ? (
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {appt.barcode}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-5 py-3.5 align-top">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={appt.payment_status || 'PENDING'} />
                        {appt.net_amount !== null && appt.net_amount !== undefined ? (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                            LKR {Number(appt.net_amount).toFixed(2)}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {activeTab === 'finished' ? (
                      <td className="px-5 py-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(appt)}
                          disabled={isDownloading}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                        >
                          {isDownloading ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          PDF
                        </button>
                      </td>
                    ) : null}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
