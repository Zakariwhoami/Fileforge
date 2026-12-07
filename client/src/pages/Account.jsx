import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import AppHeader from '../components/AppHeader'
import { useAuth } from '../context/AuthContext'
import { getUsage } from '../services/files'
import { deleteAccount } from '../services/account'
import { logoutUser } from '../services/auth'
import { useTheme } from '../theme'

export default function Account() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()

  const [usage, setUsage] = useState(null)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) getUsage().then(setUsage).catch(() => {})
  }, [user])

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deleteAccount()
      await logoutUser().catch(() => {})
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Account</h1>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-surface p-6">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium text-slate-900">{user?.displayName || 'Not set'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Plan</dt>
              <dd className="font-medium text-slate-900">
                {usage?.planLabel || '...'}
                {usage?.plan === 'premium' && usage.premiumUntil &&
                  ` until ${new Date(usage.premiumUntil).toLocaleDateString([], { dateStyle: 'medium' })}`}
              </dd>
            </div>
          </dl>
          {usage?.plan !== 'premium' && (
            <Link to="/pricing" className="mt-5 inline-block text-sm font-semibold text-link hover:underline">
              See Premium
            </Link>
          )}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-surface p-6">
          <h2 className="font-semibold text-slate-900">Appearance</h2>
          <div className="mt-4 inline-flex flex-wrap rounded-xl border border-slate-200 p-0.5 text-sm font-medium">
            {[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match my device']].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTheme(id)}
                aria-pressed={theme === id}
                className={`rounded-lg px-4 py-2 transition ${
                  theme === id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-red-200 bg-surface p-6">
          <h2 className="font-semibold text-danger">Delete my account</h2>
          <p className="mt-2 text-sm text-slate-600">
            This permanently removes your account, your file history and your payment records from
            FileForge. Any Premium time you have left is lost. It cannot be undone.
          </p>

          {error && (
            <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <label htmlFor="confirm" className="mt-4 block text-sm font-medium text-slate-700">
            Type DELETE to confirm
          </label>
          <input
            id="confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="mt-1.5 w-full max-w-xs rounded-xl border border-slate-200 px-3.5 py-2.5 outline-none focus:border-red-400"
          />
          <div>
            <button
              onClick={remove}
              disabled={typed !== 'DELETE' || busy}
              className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Deleting...' : 'Delete my account'}
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
