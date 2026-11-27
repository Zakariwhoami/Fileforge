import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Lock, CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode
} from 'firebase/auth'

import { auth } from '../firebase/config'
import AuthLayout from '../components/AuthLayout'
import { Field } from '../components/ui'
import { friendlyError } from '../utils/authErrors'

const MODES = ['resetPassword', 'verifyEmail', 'recoverEmail']

const buttonPrimary =
  'mt-6 block w-full rounded-xl bg-blue-600 py-2.5 text-center font-semibold text-white transition hover:bg-blue-700'

// The page Firebase's emails link to: password reset, email verification and email-change undo.
export default function AuthAction() {
  const [params] = useSearchParams()
  const mode = params.get('mode')
  const code = params.get('oobCode')

  const [phase, setPhase] = useState('loading') // loading, form, done, error
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    // Each link works once, so make sure it is only used once even in development mode.
    if (started.current) return
    started.current = true

    if (!code || !MODES.includes(mode)) {
      setError('This link is not valid.')
      setPhase('error')
      return
    }

    async function run() {
      try {
        if (mode === 'resetPassword') {
          setEmail(await verifyPasswordResetCode(auth, code))
          setPhase('form')
        } else if (mode === 'verifyEmail') {
          await applyActionCode(auth, code)
          await auth.currentUser?.reload().catch(() => {})
          await auth.currentUser?.getIdToken(true).catch(() => {})
          setPhase('done')
        } else {
          const info = await checkActionCode(auth, code)
          setEmail(info.data?.email || '')
          await applyActionCode(auth, code)
          setPhase('done')
        }
      } catch (err) {
        setError(friendlyError(err))
        setPhase('error')
      }
    }
    run()
  }, [code, mode])

  async function submit(e) {
    e.preventDefault()
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setBusy(true)
    setError('')
    try {
      await confirmPasswordReset(auth, code, password)
      setPhase('done')
    } catch (err) {
      setError(friendlyError(err))
      if (['auth/expired-action-code', 'auth/invalid-action-code'].includes(err.code)) {
        setPhase('error')
      }
    } finally {
      setBusy(false)
    }
  }

  const footer = (
    <Link to="/" className="font-semibold text-blue-600 hover:underline">
      Back to FileForge
    </Link>
  )
  const signedIn = Boolean(auth.currentUser)

  if (phase === 'loading') {
    return (
      <AuthLayout title="One moment" subtitle="We are checking your link." footer={footer}>
        <Loader2 size={32} className="mt-8 animate-spin text-blue-600" />
      </AuthLayout>
    )
  }

  if (phase === 'form') {
    return (
      <AuthLayout
        title="Choose a new password"
        subtitle={`For ${email}. Use at least 6 characters.`}
        footer={footer}
      >
        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field
            id="password"
            label="New password"
            icon={Lock}
            type="password"
            required
            minLength={6}
            autoFocus
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
          <Field
            id="confirm"
            label="Repeat the password"
            icon={Lock}
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Type it again"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 py-2.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </AuthLayout>
    )
  }

  if (phase === 'done') {
    const text = {
      resetPassword: ['Password changed', 'You can now log in with your new password.'],
      verifyEmail: ['Email verified', 'Thank you. Your email address is confirmed and you can download your files.'],
      recoverEmail: ['Email restored', `Your account email is back to ${email || 'the original address'}.`],
    }[mode]

    return (
      <AuthLayout title={text[0]} subtitle={text[1]} footer={footer}>
        <CheckCircle2 size={40} className="mt-6 text-green-600" />
        <Link to={mode === 'verifyEmail' && signedIn ? '/dashboard' : '/login'} className={buttonPrimary}>
          {mode === 'verifyEmail' && signedIn ? 'Go to dashboard' : 'Log in'}
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="This link did not work" subtitle={error} footer={footer}>
      <XCircle size={40} className="mt-6 text-red-500" />
      <Link to={mode === 'resetPassword' ? '/forgot-password' : '/login'} className={buttonPrimary}>
        {mode === 'resetPassword' ? 'Request a new link' : 'Go to log in'}
      </Link>
    </AuthLayout>
  )
}
