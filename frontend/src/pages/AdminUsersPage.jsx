import { useEffect, useMemo, useState } from 'react'
import { LoaderCircle, PlusCircle, Search, UserRoundCog, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'

const roleOptions = ['RECEPTIONIST', 'TECHNICIAN']

export function AdminUsersPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', role: 'RECEPTIONIST' })

  const loadUsers = async () => {
    setLoading(true)
    try {
      const response = await api.get('/users')
      setUsers(response.data.users)
    } catch (loadError) {
      setError(loadError?.response?.data?.message || 'Unable to load users.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadUsers()
    }, 0)

    return () => clearTimeout(timer)
  }, [])

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return users

    return users.filter((user) => {
      const searchable = [user.firstName, user.lastName, user.email, user.role].join(' ').toLowerCase()
      return searchable.includes(query)
    })
  }, [search, users])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await api.post('/users', form)
      setForm({ firstName: '', lastName: '', email: '', phone: '', password: '', role: 'RECEPTIONIST' })
      setMessage('User created successfully.')
      await loadUsers()
    } catch (submitError) {
      setError(submitError?.response?.data?.message || 'Unable to create user.')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (userId, isActive) => {
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await api.patch(`/users/${userId}/status`, { isActive })
      setMessage('User status updated successfully.')
      await loadUsers()
    } catch (toggleError) {
      setError(toggleError?.response?.data?.message || 'Unable to update status.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Controls"
        title="Staff & User Management"
        description="Create staff accounts and manage access status for receptionists, technologists, and patients."
        actions={
          <label className="flex h-10 w-full sm:w-64 items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
            <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search staff or patients..."
              aria-label="Search staff or patients"
              className="input-bare w-full border-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </label>
        }
      />

      {message && <AlertBanner tone="success">{message}</AlertBanner>}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr] items-start">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Create Staff Account</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Provision receptionist and laboratory technician logins.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="First Name"
              value={form.firstName}
              onChange={(value) => setForm((current) => ({ ...current, firstName: value }))}
              placeholder="John"
            />
            <TextField
              label="Last Name"
              value={form.lastName}
              onChange={(value) => setForm((current) => ({ ...current, lastName: value }))}
              placeholder="Doe"
            />
          </div>

          <TextField
            label="Email Address"
            type="email"
            value={form.email}
            onChange={(value) => setForm((current) => ({ ...current, email: value }))}
            placeholder="staff@lifecare.org"
          />
          <TextField
            label="Phone Number"
            value={form.phone}
            onChange={(value) => setForm((current) => ({ ...current, phone: value }))}
            placeholder="07xxxxxxxx"
          />
          <TextField
            label="Temporary Password"
            type="password"
            value={form.password}
            onChange={(value) => setForm((current) => ({ ...current, password: value }))}
            placeholder="••••••••"
          />

          <label className="block space-y-1.5 w-full">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Access Role</span>
            <select
              value={form.role}
              onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition"
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
          >
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserRoundCog className="h-4 w-4" aria-hidden="true" />}
            Create User Account
          </button>
        </form>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Registered Accounts
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {filteredUsers.length} {filteredUsers.length === 1 ? 'account' : 'accounts'} shown
                </p>
              </div>
            </div>
          </div>

          <div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-slate-500 dark:text-slate-400 text-sm">
                <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" /> Loading account list...
              </div>
            ) : filteredUsers.length ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((user) => {
                  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase()

                  return (
                    <div
                      key={user.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {initials || 'U'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate">
                              {user.firstName} {user.lastName}
                            </p>
                            <StatusBadge status={user.role} />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{user.email}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 justify-between sm:justify-end shrink-0">
                        <StatusBadge
                          status={user.isActive ? 'ACTIVE' : 'CANCELLED'}
                          label={user.isActive ? 'Active' : 'Suspended'}
                        />

                        {user.role !== 'ADMIN' && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => toggleStatus(user.id, !user.isActive)}
                            className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-60 transition"
                          >
                            {user.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No registered accounts match your search.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function TextField({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <label className="block space-y-1.5 w-full">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      <input
        type={type}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required
        className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition"
      />
    </label>
  )
}
