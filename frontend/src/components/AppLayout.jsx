import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  UsersRound,
  FlaskConical,
  Sun,
  Moon,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { ChatbotWidget } from './ChatbotWidget.jsx'

const navigationByRole = {
  ADMIN: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'User Management', to: '/admin/users', icon: UsersRound },
    { label: 'Test Directory', to: '/admin/tests', icon: FlaskConical },
    { label: 'Security & Sessions', to: '/admin/security', icon: ShieldCheck },
    { label: 'Profile', to: '/profile', icon: UserCircle2 },
  ],
  RECEPTIONIST: [
    { label: 'Reception Desk', to: '/reception/dashboard', icon: LayoutDashboard },
    { label: 'Profile', to: '/profile', icon: UserCircle2 },
  ],
  TECHNICIAN: [
    { label: 'Lab Console', to: '/lab/dashboard', icon: LayoutDashboard },
    { label: 'Profile', to: '/profile', icon: UserCircle2 },
  ],
  PATIENT: [
    { label: 'Overview', to: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Profile & Security', to: '/profile', icon: UserCircle2 },
  ],
}

const roleLabels = {
  ADMIN: 'Administration',
  RECEPTIONIST: 'Reception Desk',
  TECHNICIAN: 'Laboratory Console',
  PATIENT: 'Patient Portal',
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigation = navigationByRole[user?.role] || []
  const location = useLocation()
  const displayUserName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.email ||
    'User'
  const initials = (user?.firstName || user?.lastName
    ? `${user?.firstName?.[0] || ''}${user?.lastName?.[0] || ''}`
    : displayUserName.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('')).toUpperCase()
  const currentPage = navigation.find((item) => location.pathname === item.to)?.label

  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('lis_theme') === 'dark'
  })

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('lis_theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('lis_theme', 'light')
    }
  }, [darkMode])

  useEffect(() => {
    if (!mobileNavOpen) return
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [mobileNavOpen])

  useEffect(() => {
    if (!profileOpen) return
    const closeOnOutside = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileOpen])

  return (
    <div className="flex min-h-screen md:h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-150">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 md:flex md:flex-col print:hidden shrink-0">
        <div className="flex h-16 items-center border-b border-slate-200 dark:border-slate-800 px-5">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-slate-200 dark:ring-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <img src="/lab-logo.png" alt="Life Care LIS" className="h-full w-full object-contain" />
            </span>
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Life Care LIS
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {roleLabels[user?.role] || 'Clinical Portal'}
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-100 dark:bg-blue-950 text-xs font-bold text-blue-700 dark:text-blue-300">
              {initials || 'U'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {displayUserName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
              <Link to="/" className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-slate-200 dark:ring-slate-700 bg-white dark:bg-slate-900 p-0.5">
                  <img src="/lab-logo.png" alt="Life Care LIS" className="h-full w-full object-contain" />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                    Life Care LIS
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {roleLabels[user?.role] || 'Clinical Portal'}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation links" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
              {navigation.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-950 text-xs font-bold text-blue-700 dark:text-blue-300">
                  {initials || 'U'}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {displayUserName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Panel Content Area */}
      <div className="flex flex-1 flex-col min-w-0 md:overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 shadow-sm print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden transition"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link to="/" className="flex items-center gap-2 md:hidden min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-slate-200 dark:ring-slate-700 bg-white dark:bg-slate-900 p-0.5">
                <img src="/lab-logo.png" alt="Life Care LIS" className="h-full w-full object-contain" />
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">Life Care LIS</span>
            </Link>

            <nav aria-label="Current page" className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 dark:text-slate-400">{roleLabels[user?.role] || 'Clinical Workspace'}</span>
              {currentPage && <><ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" /><span aria-current="page" className="font-semibold text-slate-800 dark:text-slate-100 truncate">{currentPage}</span></>}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {darkMode ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <div ref={profileRef} className="relative">
              <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-label="Account menu" aria-expanded={profileOpen} aria-controls="account-menu" className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 sm:px-3 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-100 dark:bg-blue-950 text-[11px] font-bold text-blue-700 dark:text-blue-300">{initials || 'U'}</span>
                <span className="hidden sm:block text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[140px] truncate">{displayUserName}</span>
                <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
              </button>
              {profileOpen && <div id="account-menu" className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-lg">
                <div className="border-b border-slate-100 dark:border-slate-800 px-3 py-2"><p className="truncate text-sm font-semibold">{displayUserName}</p><p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p></div>
                <Link to="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><UserCircle2 className="h-4 w-4" aria-hidden="true" />Profile &amp; settings</Link>
              </div>}
            </div>
            <button type="button" onClick={logout} aria-label="Sign out" title="Sign out" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {/* Scrollable View Area */}
        <main className="flex-1 min-w-0 md:overflow-y-auto p-4 sm:p-6 lg:p-8 print:p-0 print:overflow-visible">
          <div className="mx-auto max-w-7xl min-w-0">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Floating Medical Assistant Chatbot (Patients & Guests only) */}
      {(!user?.role || user?.role === 'PATIENT') && <ChatbotWidget />}
    </div>
  )
}
