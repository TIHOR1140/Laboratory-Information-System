import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { CheckCircle2, LoaderCircle, ShieldAlert, FileText } from 'lucide-react'
import { api } from '../lib/api.js'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'

export function VerifyReportPage() {
  const { barcode } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchVerification = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await api.get(`/results/verify/${barcode}`)
        setData(res.data)
      } catch (err) {
        setError(err?.response?.data?.message || 'Verification failed. This barcode is invalid or record does not exist.')
      } finally {
        setLoading(false)
      }
    }
    if (barcode) {
      void fetchVerification()
    }
  }, [barcode])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center px-4 py-8 sm:py-12 font-sans transition-colors">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600" />

        {loading ? (
          <div className="py-12 space-y-3 text-center">
            <LoaderCircle className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Querying LIS Registry...
            </p>
          </div>
        ) : error ? (
          <div className="py-6 space-y-4 text-center">
            <ShieldAlert className="h-12 w-12 text-rose-600 dark:text-rose-400 mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Report Verification Failed
            </h1>
            <div className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 font-medium max-w-md mx-auto">
              {error}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verify the printed code matches the barcode label on your report.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 dark:bg-slate-100 px-5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition"
              >
                Go to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-3">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                AUTHENTIC LIS CLINICAL RECORD
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
                Clinical Report Verified
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                This report matches the electronic records in our central laboratory registry.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 rounded-xl">
              <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                <p>
                  Patient Name:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{data.appointment.patient_name}</strong>
                </p>
                <p>
                  Patient Email:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{data.appointment.patient_email}</strong>
                </p>
              </div>
              <div className="space-y-1.5 text-slate-600 dark:text-slate-300 sm:text-right">
                <p>
                  Specimen Barcode:{' '}
                  <strong className="font-mono text-blue-700 dark:text-blue-400">{data.appointment.barcode}</strong>
                </p>
                <p className="tabular-nums">
                  Collection Date:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {new Date(data.appointment.appointment_date).toLocaleString()}
                  </strong>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Transcribed Test Results
              </h2>

              {data.results && data.results.length > 0 ? (
                <>
                  {/* Mobile cards */}
                  <div className="space-y-2 sm:hidden">
                    {data.results.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-1.5 bg-white dark:bg-slate-950"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {r.parameter_name || r.test_name}
                            </p>
                            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              {r.test_code}
                              {r.parameter_name && r.parameter_name !== r.test_name ? ` • ${r.test_name}` : ''}
                            </p>
                          </div>
                          <StatusBadge status={r.is_normal ? 'NORMAL' : 'ABNORMAL'} />
                        </div>
                        <div className="flex items-baseline justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {r.result_value} <span className="font-normal text-slate-500">{r.unit}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Ref: {r.reference_range} {r.unit}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="px-4 py-3">Test Panel</th>
                          <th className="px-4 py-3">Report Value</th>
                          <th className="px-4 py-3">Reference Limits</th>
                          <th className="px-4 py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                        {data.results.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                                {r.parameter_name || r.test_name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                {r.test_code}
                                {r.parameter_name && r.parameter_name !== r.test_name ? ` • ${r.test_name}` : ''}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm font-bold text-slate-900 dark:text-slate-100">
                              {r.result_value}{' '}
                              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{r.unit}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              {r.reference_range} {r.unit}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <StatusBadge status={r.is_normal ? 'NORMAL' : 'ABNORMAL'} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 border-dashed rounded-xl">
                  Laboratory analyses are currently in progress for this specimen.
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-center">
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 px-5 text-xs font-semibold text-white transition"
              >
                Return to Portal Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
