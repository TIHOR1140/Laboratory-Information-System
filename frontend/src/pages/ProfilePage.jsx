import { useEffect, useState } from 'react'
import { LoaderCircle, Lock, Save, UserRound, ShieldCheck, Mail, Monitor, LogOut } from 'lucide-react'
import { useAuth } from '../hooks/useAuth.js'
import { api } from '../lib/api.js'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'

const parseUA = (ua) => {
  if (!ua) return 'Unknown Device'
  let os = 'Unknown OS'
  let browser = 'Unknown Browser'

  if (ua.includes('Windows')) os = 'Windows'
  else if (ua.includes('Macintosh') || ua.includes('Mac OS')) os = 'macOS'
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS'
  else if (ua.includes('Android')) os = 'Android'
  else if (ua.includes('Linux')) os = 'Linux'

  if (ua.includes('Chrome') && !ua.includes('Chromium')) browser = 'Google Chrome'
  else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Apple Safari'
  else if (ua.includes('Firefox')) browser = 'Mozilla Firefox'
  else if (ua.includes('Edg')) browser = 'Microsoft Edge'
  else if (ua.includes('Opera') || ua.includes('OPR')) browser = 'Opera'

  return `${browser} on ${os}`
}

export function ProfilePage() {
  const { user, refreshProfile, updateProfile, changePassword } = useAuth()
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    emergencyContactNumber: '',
    streetAddress: '',
    city: '',
    district: '',
    bloodGroup: '',
    allergies: '',
    medicalNotes: '',
  })
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Two-Factor Authentication states
  const [mfaMethod, setMfaMethod] = useState('TOTP')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaSetup, setMfaSetup] = useState(false)
  const [qrCode, setQrCode] = useState('')
  const [totpSecret, setTotpSecret] = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)
  const [mfaError, setMfaError] = useState('')
  const [mfaSuccess, setMfaSuccess] = useState('')
  const [sendingCode, setSendingCode] = useState(false)

  // Active Sessions states
  const [sessions, setSessions] = useState([])
  const [sessionsLoading, setSessionsLoading] = useState(false)

  const initials = `${profile.firstName?.[0] || user?.firstName?.[0] || ''}${profile.lastName?.[0] || user?.lastName?.[0] || ''}`.toUpperCase()

  const fetchSessions = async () => {
    setSessionsLoading(true)
    try {
      const response = await api.get('/profile/sessions')
      setSessions(response.data.sessions || [])
    } catch (err) {
      console.error('Failed to load active sessions:', err)
    } finally {
      setSessionsLoading(false)
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        const response = await refreshProfile()
        setProfile({
          firstName: response.user.firstName || user?.firstName || '',
          lastName: response.user.lastName || user?.lastName || '',
          phone: response.user.phone || '',
          emergencyContactNumber: response.patient?.emergencyContact || '',
          streetAddress: response.patient?.streetAddress || '',
          city: response.patient?.city || '',
          district: response.patient?.district || '',
          bloodGroup: response.patient?.bloodGroup || '',
          allergies: response.patient?.allergies || '',
          medicalNotes: response.patient?.medicalNotes || '',
        })
        await fetchSessions()
      } catch {
        setError('Unable to load profile details.')
      }
    }

    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await updateProfile(profile)
      setMessage('Profile updated successfully.')
    } catch (submitError) {
      const serverMessage = submitError?.response?.data?.message
      const serverErrors = submitError?.response?.data?.errors
      if (serverErrors && typeof serverErrors === 'object') {
        const errorDetails = Object.entries(serverErrors)
          .map(([field, msg]) => msg)
          .join(' ')
        setError(`${serverMessage ? `${serverMessage}: ` : ''}${errorDetails}`)
      } else {
        setError(serverMessage || 'Unable to update profile.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await changePassword(password)
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setMessage(response.message || 'Password changed successfully.')
      await fetchSessions() // Refresh active sessions since others were signed out
    } catch (submitError) {
      const serverMessage = submitError?.response?.data?.message
      const serverErrors = submitError?.response?.data?.errors
      if (serverErrors && typeof serverErrors === 'object') {
        const errorDetails = Object.entries(serverErrors)
          .map(([field, msg]) => msg)
          .join(' ')
        setError(`${serverMessage ? `${serverMessage}: ` : ''}${errorDetails}`)
      } else {
        setError(serverMessage || 'Unable to change password.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleStartMfaSetup = async () => {
    setMfaLoading(true)
    setMfaError('')
    setMfaSuccess('')
    try {
      const response = await api.post('/auth/setup-2fa', { method: mfaMethod })
      if (response.data?.secret) {
        setTotpSecret(response.data.secret)
      }
      if (mfaMethod === 'TOTP') {
        setQrCode(response.data.qrCodeDataUrl)
      }
      setMfaSetup(true)
      setMfaCode('')
    } catch (err) {
      setMfaError(err?.response?.data?.message || 'Failed to initialize 2FA setup.')
    } finally {
      setMfaLoading(false)
    }
  }

  const handleConfirmMfaSetup = async () => {
    setMfaLoading(true)
    setMfaError('')
    setMfaSuccess('')
    try {
      const response = await api.post('/auth/confirm-2fa', {
        code: mfaCode,
        token: mfaCode,
        secret: totpSecret,
        method: mfaMethod,
      })
      setMfaSetup(false)
      setMfaCode('')
      setMfaSuccess(response.data.message || '2FA enabled successfully.')
      await refreshProfile()
    } catch (err) {
      setMfaError(err?.response?.data?.message || 'Verification failed. Please check the code.')
    } finally {
      setMfaLoading(false)
    }
  }

  const handleDisable2FA = async () => {
    setMfaLoading(true)
    setMfaError('')
    setMfaSuccess('')
    try {
      const response = await api.post('/auth/disable-2fa', { code: mfaCode })
      setMfaCode('')
      setMfaSuccess(response.data.message || '2FA disabled successfully.')
      await refreshProfile()
    } catch (err) {
      setMfaError(err?.response?.data?.message || 'Failed to disable 2FA. Please verify the code.')
    } finally {
      setMfaLoading(false)
    }
  }

  const handleRequestDisableCode = async () => {
    setSendingCode(true)
    setMfaError('')
    setMfaSuccess('')
    try {
      const response = await api.post('/auth/request-disable-2fa')
      setMfaSuccess(response.data.message || 'Verification code sent to your email.')
    } catch (err) {
      setMfaError(err?.response?.data?.message || 'Failed to send verification code. Please try again.')
    } finally {
      setSendingCode(false)
    }
  }

  const handleRevokeSession = async (jti) => {
    try {
      await api.post('/profile/sessions/revoke', { jti })
      await fetchSessions()
    } catch (err) {
      console.error('Failed to revoke session:', err)
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white">
          {initials || 'U'}
        </div>
        <div className="text-center sm:text-left space-y-1 flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            {profile.firstName} {profile.lastName}
          </h1>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {user?.email}
            </span>
            <StatusBadge status={user?.role} />
            {profile?.patientCode && (
              <span className="inline-flex items-center rounded-md border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-300">
                ID: {profile.patientCode}
              </span>
            )}
          </div>
        </div>
      </section>

      {message && <AlertBanner tone="success">{message}</AlertBanner>}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr] items-start">
        <form
          onSubmit={handleProfileSubmit}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
        >
          <SectionHeader
            title="Profile Information"
            icon={UserRound}
            description="Update your contact, emergency, and clinical details."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="First Name"
              value={profile.firstName}
              onChange={(value) => setProfile((current) => ({ ...current, firstName: value }))}
            />
            <TextField
              label="Last Name"
              value={profile.lastName}
              onChange={(value) => setProfile((current) => ({ ...current, lastName: value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Phone Number"
              value={profile.phone}
              onChange={(value) => setProfile((current) => ({ ...current, phone: value }))}
            />
            <TextField
              label="Emergency Contact"
              value={profile.emergencyContactNumber}
              onChange={(value) => setProfile((current) => ({ ...current, emergencyContactNumber: value }))}
            />
          </div>

          <TextAreaField
            label="Street Address"
            value={profile.streetAddress}
            onChange={(value) => setProfile((current) => ({ ...current, streetAddress: value }))}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="City"
              value={profile.city}
              onChange={(value) => setProfile((current) => ({ ...current, city: value }))}
            />
            <TextField
              label="District"
              value={profile.district}
              onChange={(value) => setProfile((current) => ({ ...current, district: value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Blood Group"
              value={profile.bloodGroup}
              onChange={(value) => setProfile((current) => ({ ...current, bloodGroup: value }))}
            />
            <TextField
              label="Allergies"
              value={profile.allergies}
              onChange={(value) => setProfile((current) => ({ ...current, allergies: value }))}
            />
          </div>

          <TextAreaField
            label="Medical Notes"
            value={profile.medicalNotes}
            onChange={(value) => setProfile((current) => ({ ...current, medicalNotes: value }))}
          />

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60 w-full sm:w-auto"
          >
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            Save Changes
          </button>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={handlePasswordSubmit}
            className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
          >
            <SectionHeader
              title="Change Password"
              icon={Lock}
              description="Keep your account secure with a strong password."
            />

            <TextField
              label="Current Password"
              type="password"
              value={password.currentPassword}
              onChange={(value) => setPassword((current) => ({ ...current, currentPassword: value }))}
            />
            <TextField
              label="New Password"
              type="password"
              value={password.newPassword}
              onChange={(value) => setPassword((current) => ({ ...current, newPassword: value }))}
            />
            <TextField
              label="Confirm New Password"
              type="password"
              value={password.confirmPassword}
              onChange={(value) => setPassword((current) => ({ ...current, confirmPassword: value }))}
            />

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60 w-full"
            >
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
              Update Password
            </button>
          </form>

          <section className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <SectionHeader
              title="Two-Factor Authentication"
              icon={ShieldCheck}
              description="Protect your account with a secondary verification passcode."
            />

            {user?.twoFactorEnabled ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-emerald-800 dark:text-emerald-200 text-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold">2FA is Enabled</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      Method: {user.twoFactorMethod === 'EMAIL' ? 'Email OTP' : 'Authenticator App (TOTP)'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Disable 2FA
                  </p>
                  {user?.twoFactorMethod === 'EMAIL' && (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        Request a verification code sent to <strong>{user.email}</strong> to disable 2FA.
                      </p>
                      <button
                        type="button"
                        onClick={handleRequestDisableCode}
                        disabled={sendingCode}
                        className="inline-flex h-9 items-center rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/60 px-3.5 text-xs font-semibold text-blue-700 dark:text-blue-300 transition disabled:opacity-60"
                      >
                        {sendingCode ? 'Sending...' : 'Send Verification Code'}
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="2FA verification code"
                      placeholder="000000"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="w-36 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-mono font-semibold tracking-widest text-center text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={handleDisable2FA}
                      disabled={mfaLoading || !mfaCode}
                      className="h-10 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 transition disabled:opacity-60"
                    >
                      {mfaLoading ? 'Disabling...' : 'Disable 2FA'}
                    </button>
                  </div>
                  {mfaError && <AlertBanner tone="error">{mfaError}</AlertBanner>}
                  {mfaSuccess && <AlertBanner tone="success">{mfaSuccess}</AlertBanner>}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {!mfaSetup ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Two-Factor Authentication is currently disabled. Choose a verification method:
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label
                        className={`flex items-start gap-2.5 rounded-lg border p-3.5 cursor-pointer transition ${
                          mfaMethod === 'TOTP'
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mfaMethod"
                          value="TOTP"
                          checked={mfaMethod === 'TOTP'}
                          onChange={() => setMfaMethod('TOTP')}
                          className="mt-0.5 h-4 w-4 text-blue-600"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Authenticator App</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            Google or Microsoft Authenticator
                          </p>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-2.5 rounded-lg border p-3.5 cursor-pointer transition ${
                          mfaMethod === 'EMAIL'
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mfaMethod"
                          value="EMAIL"
                          checked={mfaMethod === 'EMAIL'}
                          onChange={() => setMfaMethod('EMAIL')}
                          className="mt-0.5 h-4 w-4 text-blue-600"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Email OTP Code</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            6-digit code sent to your inbox
                          </p>
                        </div>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartMfaSetup}
                      disabled={mfaLoading}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
                    >
                      {mfaLoading ? 'Starting Setup...' : 'Setup 2FA Security'}
                    </button>
                    {mfaError && <AlertBanner tone="error">{mfaError}</AlertBanner>}
                    {mfaSuccess && <AlertBanner tone="success">{mfaSuccess}</AlertBanner>}
                  </div>
                ) : (
                  <div className="space-y-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4">
                    <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700 pb-2.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Confirm {mfaMethod === 'EMAIL' ? 'Email OTP' : 'Authenticator App'} Setup
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMfaSetup(false)
                          setMfaError('')
                          setMfaSuccess('')
                        }}
                        className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      >
                        Cancel
                      </button>
                    </div>

                    {mfaMethod === 'TOTP' && qrCode && (
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="bg-white p-2 border border-slate-200 rounded-lg shrink-0">
                          <img src={qrCode} alt="TOTP QR Code" className="h-24 w-24 object-contain" />
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">Scan QR Code</p>
                          <p>1. Scan this QR code with your Authenticator App.</p>
                          <p>2. Or enter this secret key manually:</p>
                          <p className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded font-mono font-semibold text-slate-800 dark:text-slate-200 text-center select-all text-[11px]">
                            {totpSecret}
                          </p>
                        </div>
                      </div>
                    )}

                    {mfaMethod === 'EMAIL' && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">Check Your Inbox</p>
                        <p>
                          We dispatched a 6-digit confirmation code to <strong>{user?.email}</strong>.
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          6-Digit Passcode
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          value={mfaCode}
                          onChange={(e) => setMfaCode(e.target.value)}
                          className="block w-36 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-mono font-semibold tracking-widest text-center text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={handleConfirmMfaSetup}
                        disabled={mfaLoading || !mfaCode}
                        className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
                      >
                        {mfaLoading ? 'Verifying...' : 'Verify & Enable'}
                      </button>
                    </div>

                    {mfaError && <AlertBanner tone="error">{mfaError}</AlertBanner>}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <SectionHeader
              title="Active Sessions"
              icon={Monitor}
              description="Devices currently signed into your account."
            />

            <div>
              {sessionsLoading && sessions.length === 0 ? (
                <div className="flex justify-center py-6 text-slate-400">
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sessions.map((sess) => (
                    <div key={sess.jti} className="flex items-center justify-between py-3 first:pt-0 last:pb-0 gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                            sess.isCurrent
                              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/60'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Monitor className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {parseUA(sess.userAgent)}
                            </p>
                            {sess.isCurrent && <StatusBadge status="SCHEDULED" label="Current" />}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            IP: {sess.ipAddress || 'Unknown'} • {new Date(sess.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      {!sess.isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(sess.jti)}
                          aria-label={`Revoke session on ${parseUA(sess.userAgent)}`}
                          title="Revoke session"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-200 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-400 transition shrink-0"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function SectionHeader({ title, description, icon: Icon }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/50">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
    </div>
  )
}

function TextField({ label, value, onChange, type = 'text' }) {
  return (
    <label className="block space-y-1.5 w-full">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      <input
        type={type}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition"
      />
    </label>
  )
}

function TextAreaField({ label, value, onChange }) {
  return (
    <label className="block space-y-1.5 w-full">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      <textarea
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        rows="3"
        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition"
      />
    </label>
  )
}