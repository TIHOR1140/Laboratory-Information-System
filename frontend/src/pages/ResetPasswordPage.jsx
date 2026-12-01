import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Loader2, CheckCircle2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { api } from '../lib/api.js'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing password reset token. Please request a new link.')
    }
  }, [token])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await api.post('/auth/reset-password', { token, password })
      setSuccess(true)
      setMessage(response.data.message)
      setTimeout(() => navigate('/login'), 4000)
    } catch (err) {
      const serverMessage = err.response?.data?.message
      const serverErrors = err.response?.data?.errors
      if (serverErrors && typeof serverErrors === 'object') {
        const errorDetails = Object.entries(serverErrors)
          .map(([, msg]) => msg)
          .join(' ')
        setError(`${serverMessage ? `${serverMessage}: ` : ''}${errorDetails}`)
      } else {
        setError(serverMessage || 'Failed to reset password.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Create New Password"
      subtitle="Enter a strong new password for your account."
    >
      {success ? (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-emerald-900 dark:text-emerald-100">Password Reset</h2>
          <p className="mt-1.5 text-sm text-emerald-800 dark:text-emerald-200">{message}</p>
          <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">Redirecting to sign in...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <AlertBanner tone="error">{error}</AlertBanner>}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              New Password
            </span>
            <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
              <Lock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || !token}
                className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm disabled:opacity-50"
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Confirm New Password
            </span>
            <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
              <Lock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="password"
                placeholder="••••••••"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading || !token}
                className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm disabled:opacity-50"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading || !token}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Reset Password'}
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
