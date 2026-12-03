import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock, XCircle, Loader2 } from 'lucide-react'

import AppHeader from '../components/AppHeader'
import { useAuth } from '../context/AuthContext'
import { verifyPayment } from '../services/billing'

const buttonPrimary =
  'inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700'
const buttonSecondary =
  'rounded-xl border border-slate-200 bg-white px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50'

// Paystack sends the customer back here after paying.
export default function BillingCallback() {
  const [params] = useSearchParams()
  const { user } = useAuth()

  // Paystack adds ?reference=...&trxref=... to the address. Our own cancel link adds status=cancelled.
  const txRef = params.get('reference') || params.get('trxref')
  const returned = params.get('status')

  const [state, setState] = useState(returned === 'cancelled' ? 'cancelled' : 'checking')
  const [until, setUntil] = useState(null)
  const [error, setError] = useState('')
  const started = useRef(false)

  async function check() {
    setState('checking')
    setError('')
    try {
      const result = await verifyPayment({ reference: txRef })
      setUntil(result.premiumUntil)
      setState(result.status)
    } catch (err) {
      setError(err.message)
      setState('error')
    }
  }

  useEffect(() => {
    if (!user || started.current || returned === 'cancelled' || !txRef) return
    started.current = true
    check()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const missing = !txRef && state !== 'cancelled'

  return (
    <div className="min-h-dvh bg-slate-50">
      <AppHeader />
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        {missing ? (
          <>
            <h1 className="text-2xl font-semibold text-slate-900">Nothing to confirm</h1>
            <Link to="/pricing" className={`${buttonPrimary} mt-6`}>See plans</Link>
          </>
        ) : state === 'checking' ? (
          <>
            <Loader2 size={40} className="mx-auto animate-spin text-blue-600" />
            <h1 className="mt-5 text-2xl font-semibold text-slate-900">Confirming your payment</h1>
            <p className="mt-2 text-slate-600">This takes a few seconds.</p>
          </>
        ) : state === 'paid' ? (
          <>
            <CheckCircle2 size={44} className="mx-auto text-green-600" />
            <h1 className="mt-5 text-2xl font-semibold text-slate-900">You are Premium</h1>
            <p className="mt-2 text-slate-600">
              {until
                ? `Your plan is active until ${new Date(until).toLocaleDateString([], { dateStyle: 'long' })}.`
                : 'Your plan is active.'}
            </p>
            <Link to="/dashboard" className={`${buttonPrimary} mt-6`}>Go to dashboard</Link>
          </>
        ) : state === 'pending' ? (
          <>
            <Clock size={44} className="mx-auto text-amber-500" />
            <h1 className="mt-5 text-2xl font-semibold text-slate-900">Waiting for your payment</h1>
            <p className="mt-2 text-slate-600">
              We have not received it yet. Bank transfers can take a few minutes. You can close this
              page: Premium turns on automatically once the payment arrives.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button onClick={check} className={buttonPrimary}>Check again</button>
              <Link to="/dashboard" className={buttonSecondary}>Go to dashboard</Link>
            </div>
          </>
        ) : (
          <>
            <XCircle size={44} className="mx-auto text-red-500" />
            <h1 className="mt-5 text-2xl font-semibold text-slate-900">
              {state === 'cancelled' ? 'Payment cancelled' : 'Payment not completed'}
            </h1>
            <p className="mt-2 text-slate-600">
              {error || 'No money was taken. If you were charged, contact support with your payment reference.'}
            </p>
            {txRef && state !== 'cancelled' && (
              <p className="mt-2 font-mono text-xs text-slate-400">Reference: {txRef}</p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {state === 'error' && <button onClick={check} className={buttonPrimary}>Try again</button>}
              <Link to="/pricing" className={buttonSecondary}>Back to plans</Link>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
