import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import AppHeader from '../components/AppHeader'
import { getUsage } from '../services/files'
import { getPlans, startCheckout } from '../services/billing'

const money = (symbol, value) => `${symbol}${Number(value).toLocaleString()}`

export default function Pricing() {
  const { user } = useAuth()

  const [prices, setPrices] = useState(null)
  const [currency, setCurrency] = useState('')
  const [interval, setBilling] = useState('month')
  const [method, setMethod] = useState('')
  const [usage, setUsage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // The server picks the currency from the visitor's location. The visitor can change it.
  useEffect(() => {
    getPlans(currency)
      .then((p) => {
        setPrices(p)
        setMethod((m) => (p.methods.includes(m) ? m : p.methods[0]))
        if (!currency) setCurrency(p.currency)
      })
      .catch((err) => setError(err.message))
  }, [currency])

  useEffect(() => {
    if (user) getUsage().then(setUsage).catch(() => {})
  }, [user])

  async function upgrade() {
    setBusy(true)
    setError('')
    try {
      window.location.href = await startCheckout({ interval, currency: prices.currency, method })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const isPremium = usage?.plan === 'premium'
  const saving = prices ? Math.round((1 - prices.year / (prices.month * 12)) * 100) : 0

  return (
    <div className="min-h-dvh bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Plans</h1>
        <p className="mt-2 text-slate-600">
          Try the image tools without an account. Sign up free to download and unlock every tool, and
          upgrade when you need more.
        </p>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Guest</h2>
            <p className="mt-1 text-sm text-slate-500">Try it right now</p>
            <p className="mt-4 text-3xl font-semibold text-slate-900">No account</p>
            <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
              {['3 conversions per day', 'Compress and convert images only', 'Files up to 50 MB', 'Sign up free to download'].map((f) => (
                <li key={f} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-blue-600" />{f}</li>
              ))}
            </ul>
            <Link to="/tools/compress-image" className="mt-6 block rounded-xl border border-slate-200 py-2.5 text-center font-semibold text-slate-700 hover:bg-slate-50">
              Try an image tool
            </Link>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Free</h2>
            <p className="mt-1 text-sm text-slate-500">For occasional use</p>
            <p className="mt-4 text-3xl font-semibold text-slate-900">{prices ? money(prices.symbol, 0) : '0'}</p>
            <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
              {['10 conversions per day', 'All tools, including Word to PDF and PDF compression', 'Merge PDFs and combine images into a PDF', 'Files up to 25 MB', 'Download your files'].map((f) => (
                <li key={f} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-blue-600" />{f}</li>
              ))}
            </ul>
            <Link
              to={user ? '/dashboard' : '/register'}
              state={{ from: '/pricing' }}
              className="mt-6 block rounded-xl border border-slate-200 py-2.5 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              {user ? 'Dashboard' : 'Sign up free'}
            </Link>
          </div>

          <div className="flex flex-col rounded-2xl border border-blue-600 bg-white p-6 ring-4 ring-blue-50">
            <h2 className="text-lg font-semibold text-slate-900">Premium</h2>
            <p className="mt-1 text-sm text-slate-500">For regular use</p>

            <div className="mt-4 inline-flex w-fit rounded-lg border border-slate-200 p-0.5 text-sm font-medium">
              {[['month', 'Monthly'], ['year', 'Yearly']].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setBilling(id)}
                  aria-pressed={interval === id}
                  className={`rounded-md px-3 py-1.5 transition ${
                    interval === id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {prices ? money(prices.symbol, prices[interval]) : '...'}
              <span className="text-base font-normal text-slate-500">/{interval === 'year' ? 'year' : 'month'}</span>
            </p>
            {prices && interval === 'year' && saving > 0 && (
              <p className="mt-1 text-sm font-medium text-green-700">Save {saving}% compared with monthly</p>
            )}

            <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
              {['Unlimited conversions', 'Several files at once, in one ZIP download', 'Files up to 100 MB', 'Everything in Free'].map((f) => (
                <li key={f} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-blue-600" />{f}</li>
              ))}
            </ul>

            {prices && (
              <div className="mt-5 space-y-2 text-xs text-slate-500">
                {prices.methods.length > 1 && (
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 font-medium">
                    {prices.methods.map((m) => (
                      <button
                        key={m}
                        onClick={() => setMethod(m)}
                        aria-pressed={method === m}
                        className={`rounded-md px-3 py-1.5 transition ${
                          method === m ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {m === 'banktransfer' ? 'Bank transfer' : 'Card'}
                      </button>
                    ))}
                  </div>
                )}
                <p>
                  {method === 'banktransfer'
                    ? 'You get a bank account number to transfer to on the next page. Premium turns on as soon as the transfer arrives.'
                    : 'Pay with your debit or credit card.'}
                </p>
                {prices.currencies.length > 1 && (
                  <label className="flex items-center gap-2">
                    Currency
                    <select
                      value={prices.currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      {prices.currencies.map((c) => (
                        <option key={c.code} value={c.code}>{c.code}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {isPremium && (
              <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                You are Premium
                {usage.premiumUntil
                  ? ` until ${new Date(usage.premiumUntil).toLocaleDateString([], { dateStyle: 'medium' })}`
                  : ''}
                . Paying again adds more time.
              </p>
            )}

            {user ? (
              <button
                onClick={upgrade}
                disabled={busy || !prices}
                className="mt-5 w-full rounded-xl bg-blue-600 py-2.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Opening payment...' : isPremium ? 'Add more time' : 'Upgrade to Premium'}
              </button>
            ) : (
              <Link
                to="/register"
                state={{ from: '/pricing' }}
                className="mt-5 block w-full rounded-xl bg-blue-600 py-2.5 text-center font-semibold text-white hover:bg-blue-700"
              >
                Sign up to upgrade
              </Link>
            )}
          </div>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Premium does not renew by itself. When your time ends, your account goes back to Free and you
          can pay again.
        </p>
      </main>
    </div>
  )
}