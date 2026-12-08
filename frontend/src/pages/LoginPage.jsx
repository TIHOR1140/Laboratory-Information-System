import { Eye, EyeOff, LoaderCircle, Lock, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { api } from '../lib/api.js'
import { ChatbotWidget } from '../components/ChatbotWidget.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'

const LOGIN_LOCKOUT_STORAGE_KEY = 'lis_login_lockout_until'

function readStoredLockoutUntil() {
  const raw = sessionStorage.getItem(LOGIN_LOCKOUT_STORAGE_KEY)
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= Date.now()) {
    sessionStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY)
    return null
  }
  return parsed
}

function formatCountdown(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function LoginPage() {
  const navigate = useNavigate()
  const { login, verify2FALogin, getDashboardPath } = useAuth()
  const [form, setForm] = useState({ email: '', password: '', rememberMe: true })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [lockoutUntil, setLockoutUntil] = useState(() => readStoredLockoutUntil())
  const [lockoutSeconds, setLockoutSeconds] = useState(() => {
    const stored = readStoredLockoutUntil()
    return stored ? Math.max(0, Math.ceil((stored - Date.now()) / 1000)) : 0
  })

  useEffect(() => {
    if (!lockoutUntil) return undefined

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000))
      setLockoutSeconds(remaining)
      if (remaining === 0) {
        sessionStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY)
        setLockoutUntil(null)
        setError('')
      }
    }

    updateRemaining()
    const timerId = window.setInterval(updateRemaining, 1000)
    return () => window.clearInterval(timerId)
  }, [lockoutUntil])

  const isLockedOut = lockoutSeconds > 0

  // Two-Factor states
  const [mfaRequired, setMfaRequired] = useState(false)
  const [mfaChallenge, setMfaChallenge] = useState('')
  const [mfaMethod, setMfaMethod] = useState('TOTP')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaResending, setMfaResending] = useState(false)
  const [mfaResendSuccess, setMfaResendSuccess] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isLockedOut) return
    setLoading(true)
    setError('')

    try {
      const response = await login(form)
      sessionStorage.removeItem(LOGIN_LOCKOUT_STORAGE_KEY)
      setLockoutUntil(null)
      setLockoutSeconds(0)
      if (response.require2FA) {
        setMfaChallenge(response.challenge)
        setMfaMethod(response.method)
        setMfaRequired(true)
        setMfaCode('')
      } else {
        navigate(getDashboardPath(response.user.role), { replace: true })
      }
    } catch (submitError) {
      const status = submitError?.response?.status
      if (status === 429) {
        const bodySeconds = Number(submitError?.response?.data?.retryAfterSeconds)
        const headerSeconds = Number(submitError?.response?.headers?.['retry-after'])
        const retrySeconds =
          Number.isFinite(bodySeconds) && bodySeconds > 0
            ? Math.ceil(bodySeconds)
            : Number.isFinite(headerSeconds) && headerSeconds > 0
              ? Math.ceil(headerSeconds)
              : 15 * 60
        const until = Date.now() + retrySeconds * 1000
        sessionStorage.setItem(LOGIN_LOCKOUT_STORAGE_KEY, String(until))
        setLockoutUntil(until)
        setLockoutSeconds(retrySeconds)
      }
      setError(submitError?.response?.data?.message || 'Unable to sign in right now.')
    } finally {
      setLoading(false)
    }
  }

  const handleMfaSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMfaResendSuccess('')

    try {
      const session = await verify2FALogin({
        challenge: mfaChallenge,
        code: mfaCode,
        rememberMe: form.rememberMe,
      })
      navigate(getDashboardPath(session.user.role), { replace: true })
    } catch (submitError) {
      setError(submitError?.response?.data?.message || 'Invalid verification code.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendMfa = async () => {
    setMfaResending(true)
    setError('')
    setMfaResendSuccess('')
    try {
      const response = await api.post('/auth/resend-2fa', { challenge: mfaChallenge })
      setMfaResendSuccess(response.data.message || 'Verification code resent successfully.')
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to resend code.')
    } finally {
      setMfaResending(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 font-sans transition-colors duration-150">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
        {/* Lab Logo */}
        <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 bg-white dark:bg-slate-900 p-1 shadow-xs">
          <img
            src="/lab-logo.png"
            alt="Life Care Medical Laboratory"
            className="h-full w-full object-contain"
          />
        </div>

        {!mfaRequired ? (
          <>
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Life Care Medical Laboratory
              </p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Sign In to Portal
              </h1>
            </div>

            {(error || isLockedOut) && (
              <AlertBanner tone="error" className="mt-4">
                {isLockedOut
                  ? `${error || 'Too many failed login attempts.'} Try again in ${formatCountdown(lockoutSeconds)}.`
                  : error}
              </AlertBanner>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </span>
                <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                    autoComplete="email"
                    placeholder="you@example.com"
                    disabled={isLockedOut}
                    required
                    className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </span>
                <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
                  <Lock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={(e) => setForm((c) => ({ ...c, password: e.target.value }))}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    disabled={isLockedOut}
                    required
                    className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((c) => !c)}
                    disabled={isLockedOut}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition disabled:opacity-50"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </label>

              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                id="login-submit"
                type="submit"
                disabled={loading || isLockedOut}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading && <LoaderCircle className="h-4 w-4 animate-spin text-white" aria-hidden="true" />}
                {isLockedOut
                  ? `Locked (${formatCountdown(lockoutSeconds)})`
                  : loading
                    ? 'Signing in...'
                    : 'Sign In'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">New patient?</span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <p className="text-center text-sm text-slate-600 dark:text-slate-400">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition"
              >
                Create an account
              </Link>
            </p>
          </>
        ) : (
          <>
            <div className="text-center">
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                2-Step Verification
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {mfaMethod === 'EMAIL'
                  ? 'We sent a 6-digit verification code to your email address.'
                  : 'Enter the 6-digit verification code from your authenticator app.'}
              </p>
            </div>

            {error && (
              <AlertBanner tone="error" className="mt-4">
                {error}
              </AlertBanner>
            )}

            {mfaResendSuccess && (
              <AlertBanner tone="success" className="mt-4">
                {mfaResendSuccess}
              </AlertBanner>
            )}

            <form onSubmit={handleMfaSubmit} className="mt-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  6-Digit Passcode
                </span>
                <div className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
                  <Lock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="000000"
                    required
                    className="input-bare w-full border-0 bg-transparent text-slate-900 dark:text-slate-100 text-sm font-mono font-semibold tracking-[0.35em] text-center"
                  />
                </div>
              </label>

              {mfaMethod === 'EMAIL' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleResendMfa}
                    disabled={mfaResending}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition disabled:opacity-50"
                  >
                    {mfaResending ? 'Resending...' : 'Resend Code'}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !mfaCode}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
              >
                {loading && <LoaderCircle className="h-4 w-4 animate-spin text-white" aria-hidden="true" />}
                {loading ? 'Verifying...' : 'Verify Code'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMfaRequired(false)
                  setError('')
                  setMfaResendSuccess('')
                }}
                className="inline-flex h-9 w-full items-center justify-center text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition"
              >
                Back to Sign In
              </button>
            </form>
          </>
        )}
      </div>

      <ChatbotWidget />
    </div>
  )
}
