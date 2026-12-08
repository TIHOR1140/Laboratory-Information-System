import { Calendar, Clock3, FlaskConical, ShieldCheck, Users2, LoaderCircle, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'
import { api } from '../lib/api.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { AdminTestOrdersOverview } from '../components/admin/AdminTestOrdersOverview.jsx'

const dashboardMeta = {
  ADMIN: {
    eyebrow: 'System Administration',
    title: 'Admin Dashboard',
    description: 'Manage user authentication, diagnostic catalog, security policies, and monitor system audit activity.',
  },
  RECEPTIONIST: {
    eyebrow: 'Reception Desk',
    title: 'Reception Dashboard',
    description: 'Manage patient onboarding, front-desk intake registers, schedule listings, and pre-processing queues.',
  },
  TECHNICIAN: {
    eyebrow: 'Laboratory Console',
    title: 'Laboratory Dashboard',
    description: 'Analyze diagnostic requests, process specimens, input test readings, and sign off verified results.',
  },
  PATIENT: {
    eyebrow: 'Patient Portal',
    title: 'Patient Dashboard',
    description: 'Schedule test slots, view your diagnostic history, and manage medical settings.',
  },
}

export function DashboardPage({ role }) {
  const { user } = useAuth()
  const meta = dashboardMeta[role] || dashboardMeta.PATIENT

  const [stats, setStats] = useState({
    usersCount: 0,
    testsCount: 0,
    apptCount: 0,
    pendingInvoicesCount: 0,
    collectedSamplesCount: 0,
    completedReportsCount: 0,
  })
  const [auditLogs, setAuditLogs] = useState([])
  const [appointments, setAppointments] = useState([])
  const [loadingStats, setLoadingStats] = useState(false)

  useEffect(() => {
    const fetchStats = async () => {
      setLoadingStats(true)
      try {
        if (role === 'ADMIN') {
          const [usersRes, testsRes, apptRes, auditRes] = await Promise.all([
            api.get('/users'),
            api.get('/tests'),
            api.get('/appointments/all'),
            api.get('/users/audit-logs'),
          ])
          setStats({
            usersCount: usersRes.data.users?.length || 0,
            testsCount: testsRes.data.tests?.length || 0,
            apptCount: apptRes.data?.length || 0,
          })
          setAppointments(apptRes.data || [])
          setAuditLogs(auditRes.data.logs?.slice(0, 8) || [])
        } else if (role === 'RECEPTIONIST') {
          const [apptRes, usersRes] = await Promise.all([
            api.get('/appointments/all'),
            api.get('/users'),
          ])
          const patients = usersRes.data.users?.filter((u) => u.role === 'PATIENT') || []
          setStats({
            usersCount: patients.length,
            apptCount: apptRes.data?.filter((a) => a.status === 'SCHEDULED').length || 0,
            pendingInvoicesCount: apptRes.data?.filter((a) => a.payment_status === 'PENDING').length || 0,
          })
        } else if (role === 'TECHNICIAN') {
          const [samplesRes, apptRes] = await Promise.all([
            api.get('/samples'),
            api.get('/appointments/all'),
          ])
          setStats({
            collectedSamplesCount:
              samplesRes.data.samples?.filter((s) => s.status === 'COLLECTED' || s.status === 'PROCESSING').length || 0,
            completedReportsCount: apptRes.data?.filter((a) => a.status === 'COMPLETED').length || 0,
          })
        }
      } catch (err) {
        console.warn('Failed to load live statistics:', err.message)
      } finally {
        setLoadingStats(false)
      }
    }

    void fetchStats()
  }, [role])

  const cards = useMemo(() => {
    if (role === 'ADMIN') {
      return [
        { label: 'User Accounts', value: stats.usersCount, subtext: 'Registered in system', icon: Users2 },
        { label: 'Diagnostic Catalog', value: stats.testsCount, subtext: 'Active test profiles', icon: FlaskConical },
        { label: 'Total Appointments', value: stats.apptCount, subtext: 'Diagnostic bookings', icon: Calendar },
      ]
    }
    if (role === 'RECEPTIONIST') {
      return [
        { label: 'Patient Directory', value: stats.usersCount, subtext: 'Onboarded patients', icon: Users2 },
        { label: 'Scheduled Queue', value: stats.apptCount, subtext: 'Active appointment slots', icon: Clock3 },
        { label: 'Pending Invoices', value: stats.pendingInvoicesCount, subtext: 'Awaiting checkout', icon: Calendar },
      ]
    }
    if (role === 'TECHNICIAN') {
      return [
        { label: 'Samples Queue', value: stats.collectedSamplesCount, subtext: 'Pending analysis', icon: FlaskConical },
        { label: 'Certified Reports', value: stats.completedReportsCount, subtext: 'Signed off', icon: ShieldCheck },
        { label: 'Access Scope', value: 'Technologist', subtext: 'Laboratory verified', icon: ShieldCheck },
      ]
    }
    return [
      { label: 'Account Profile', value: 'Active', subtext: 'View and update details', icon: Users2 },
      { label: 'Self-Service', value: 'Enabled', subtext: 'Manage diagnostic bookings', icon: ShieldCheck },
      { label: 'Care Context', value: 'Personal', subtext: 'Laboratory portal', icon: Calendar },
    ]
  }, [role, stats])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
      />

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{card.subtext}</p>
            </div>
          )
        })}
      </section>

      {/* Details Row */}
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr] items-start">
        {role === 'ADMIN' ? (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Audit Activity
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest system-wide administrative and clinical events.
                </p>
              </div>
            </div>

            <div>
              {loadingStats ? (
                <div className="flex items-center justify-center gap-2.5 p-8 text-slate-500 dark:text-slate-400 text-xs">
                  <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" /> Loading audit history...
                </div>
              ) : auditLogs.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{log.action}</span>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{log.description}</p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                        <StatusBadge status={log.user_role || 'SYSTEM'} label={log.user_role || 'System'} />
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-8 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No system actions audited yet.
                </p>
              )}
            </div>
          </section>
        ) : (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-4">
              Credentials &amp; Status
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="Full Name" value={`${user?.firstName || ''} ${user?.lastName || ''}`.trim()} />
              <Info label="Assigned Role" value={user?.role} highlight />
              <Info label="Email Address" value={user?.email} />
              <Info label="System Status" value={user?.isActive ? 'Active User' : 'Inactive'} status={user?.isActive} />
            </div>
          </section>
        )}

        {/* System Status Summary */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Platform Status
            </span>
            <StatusBadge status="ACTIVE" label="Operational" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            LIS Core Services
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            All clinical modules—appointment scheduling, receptionist demographic intake, billing checkout, specimen tracking, and certified report verification—are active and synchronized.
          </p>
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Role Scope</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{role}</span>
          </div>
        </section>
      </div>

      {role === 'ADMIN' ? (
        <AdminTestOrdersOverview appointments={appointments} loading={loadingStats} />
      ) : null}
    </div>
  )
}

function Info({ label, value, highlight, status }) {
  const isStatus = status !== undefined

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5">
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      {isStatus ? (
        <div className="mt-1.5 flex items-center gap-2">
          <StatusBadge status={status ? 'ACTIVE' : 'INACTIVE'} label={value} />
        </div>
      ) : (
        <p
          className={`mt-1.5 text-sm font-semibold ${
            highlight ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {value || 'Not provided'}
        </p>
      )}
    </div>
  )
}