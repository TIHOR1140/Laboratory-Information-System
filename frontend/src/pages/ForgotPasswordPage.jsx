import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Loader2, CheckCircle2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { api } from '../lib/api.js'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await api.post('/auth/forgot-password', { email })
      setSuccess(true)
      setMessage(response.data.message)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send password reset link.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Forgot your password?"
      subtitle="Enter your email address and we'll send you a link to reset your password."
    >
      {success ? (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-emerald-900 dark:text-emerald-100">Request received</h2>
          <p className="mt-1.5 text-sm text-emerald-800 dark:text-emerald-200">{message}</p>
          <button type="button" onClick={() => setSuccess(false)} className="mt-4 block w-full text-xs font-semibold text-emerald-800 underline dark:text-emerald-200">Try again</button>
          <Link
            to="/login"
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition"
          >
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <AlertBanner tone="error">{error}</AlertBanner>}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email Address
            </span>
            <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="email"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm disabled:opacity-50"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Send Reset Link'}
          </button>

          <div className="pt-1 text-center">
            <Link
              to="/login"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition"
            >
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  )
}
