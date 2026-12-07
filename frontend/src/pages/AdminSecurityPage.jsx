import { useEffect, useState } from 'react'
import { ShieldCheck, UserX, LoaderCircle, RefreshCw, Activity } from 'lucide-react'
import { api } from '../lib/api.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx'

export function AdminSecurityPage() {
  const [sessions, setSessions] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState(false)
  const [confirmRevokeJti, setConfirmRevokeJti] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [sessionsRes, logsRes] = await Promise.all([
        api.get('/admin/sessions'),
        api.get('/admin/audit-logs-full'),
      ])
      setSessions(sessionsRes.data.sessions || [])
      setAuditLogs(logsRes.data.auditLogs || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to retrieve security status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const loadTimer = window.setTimeout(() => void loadData(), 0)
    return () => window.clearTimeout(loadTimer)
  }, [])

  const handleConfirmRevoke = async () => {
    if (!confirmRevokeJti) return
    setRevoking(true)
    setActionError('')
    setSuccess('')
    try {
      await api.delete(`/admin/sessions/${confirmRevokeJti}`)
      setSuccess('User session revoked successfully.')
      setConfirmRevokeJti(null)
      await loadData()
    } catch (err) {
      setActionError(err?.response?.data?.message || 'Failed to revoke user session.')
      setConfirmRevokeJti(null)
    } finally {
      setRevoking(false)
    }
  }

  const getReadableUA = (ua) => {
    if (!ua) return 'Unknown Client'
    if (ua.includes('Firefox')) return 'Mozilla Firefox'
    if (ua.includes('Chrome')) return 'Google Chrome'
    if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Apple Safari'
    if (ua.includes('Edge')) return 'Microsoft Edge'
    return ua.length > 30 ? `${ua.slice(0, 30)}...` : ua
  }

  const sessionCounts = sessions.reduce((acc, s) => {
    acc[s.userEmail] = (acc[s.userEmail] || 0) + 1
    return acc
  }, {})
  const hasConcurrent = Object.values(sessionCounts).some((c) => c >= 2)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access Management"
        title="Security & Sessions Console"
        description="Monitor active logins in real time, audit system activities, and revoke access keys."
        actions={
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold px-4 transition"
          >
            <RefreshCw className={`h-4 w-4 text-slate-500 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Sync Console
          </button>
        }
      />

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {actionError && <AlertBanner tone="error">{actionError}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr] items-start">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Active User Sessions</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently authenticated login keys active in the LIS.
              </p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {hasConcurrent && (
              <AlertBanner tone="warning">
                <strong>Concurrent logins detected:</strong> One or more user accounts are currently authenticated on multiple devices.
              </AlertBanner>
            )}

            {loading ? (
              <div className="flex items-center justify-center gap-2.5 py-10 text-slate-500 dark:text-slate-400 text-xs">
                <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" /> Fetching active login keys...
              </div>
            ) : sessions.length > 0 ? (
              <>
                <div className="space-y-3 sm:hidden">
                  {sessions.map((session) => {
                    const isConcurrent = sessionCounts[session.userEmail] >= 2
                    return (
                      <div
                        key={session.jti}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {session.userName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {session.userEmail}
                            </p>
                          </div>
                          <StatusBadge status={session.userRole} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-1 border-t border-slate-200/70 dark:border-slate-800">
                          <span>
                            {getReadableUA(session.userAgent)} • {session.ipAddress || '127.0.0.1'}
                          </span>
                          {isConcurrent && (
                            <StatusBadge status="PENDING" label={`Concurrent (${sessionCounts[session.userEmail]})`} />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeJti(session.jti)}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 transition"
                        >
                          <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                          Revoke Session
                        </button>
                      </div>
                    )
                  })}
                </div>

                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                        <th className="pb-3 pr-3">User / Role</th>
                        <th className="pb-3 pr-3">IP Address</th>
                        <th className="pb-3 pr-3">Device / Browser</th>
                        <th className="pb-3 pr-3">Logged In</th>
                        <th className="pb-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                      {sessions.map((session) => {
                        const isConcurrent = sessionCounts[session.userEmail] >= 2
                        return (
                          <tr key={session.jti} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">{session.userName}</p>
                                {isConcurrent && (
                                  <StatusBadge status="PENDING" label={`Concurrent (${sessionCounts[session.userEmail]})`} />
                                )}
                              </div>
                              <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                                {session.userEmail} •{' '}
                                <span className="font-semibold text-blue-600 dark:text-blue-400">{session.userRole}</span>
                              </p>
                            </td>
                            <td className="py-3 pr-3 font-mono text-slate-600 dark:text-slate-300">
                              {session.ipAddress || '127.0.0.1'}
                            </td>
                            <td className="py-3 pr-3 text-slate-600 dark:text-slate-300" title={session.userAgent}>
                              {getReadableUA(session.userAgent)}
                            </td>
                            <td className="py-3 pr-3 text-slate-500 dark:text-slate-400">
                              <div>{new Date(session.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                              <div className="text-[11px]">
                                {new Date(session.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                              </div>
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeJti(session.jti)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold px-2.5 transition"
                              >
                                <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                Revoke
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">No active sessions located.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Security Audit Trail</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Database updates, creations, and security operations.
              </p>
            </div>
          </div>

          <div className="overflow-y-auto max-h-[520px] text-xs">
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-10 text-slate-500 dark:text-slate-400">
                <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" /> Synchronizing logs...
              </div>
            ) : auditLogs.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{log.action}</span>
                      <StatusBadge status={log.userRole} />
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{log.description}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      <span>Operator: {log.userName}</span>
                      <span>{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-8 text-center text-slate-500 dark:text-slate-400">No actions tracked in system logs.</p>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmRevokeJti)}
        onClose={() => setConfirmRevokeJti(null)}
        onConfirm={handleConfirmRevoke}
        title="Revoke User Session"
        message="Are you sure you want to revoke this session? The user will be signed out immediately."
        confirmLabel="Revoke Session"
        cancelLabel="Keep Active"
        tone="danger"
        loading={revoking}
      />
    </div>
  )
}
