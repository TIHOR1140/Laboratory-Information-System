import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'

export function VerifyReportPage() {
  const { barcode } = useParams()
  const [state, setState] = useState('loading')

  useEffect(() => {
    let active = true
    api.get(`/results/verify/${encodeURIComponent(barcode)}`)
      .then(() => { if (active) setState('found') })
      .catch((error) => { if (active) setState(error.response?.status === 404 ? 'missing' : 'error') })
    return () => { active = false }
  }, [barcode])

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Report reference lookup</h1>
        {state === 'loading' && <p role="status">Checking the reference…</p>}
        {state === 'found' && <p className="text-slate-700 dark:text-slate-300">A matching reference exists. This does not verify the contents or authenticity of a report. Contact the laboratory to confirm it.</p>}
        {state === 'missing' && <p className="text-rose-700 dark:text-rose-400">No matching reference was found. Check the code or contact the laboratory.</p>}
        {state === 'error' && <p className="text-rose-700 dark:text-rose-400">The reference could not be checked. Please try again later.</p>}
        <Link to="/login" className="inline-block rounded-lg bg-blue-600 px-5 py-2 text-white">Go to sign in</Link>
      </section>
    </main>
  )
}
