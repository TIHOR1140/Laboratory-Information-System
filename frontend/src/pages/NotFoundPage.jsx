import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 font-sans">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          404 • Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
          Page could not be located
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Use the sign-in page to continue to the Life Care LIS portal.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition"
        >
          Go to Sign In
        </Link>
      </div>
    </div>
  )
}