import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Lock, Menu, X } from 'lucide-react'

import { Logo, AccountIcon } from './ui'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../context/AuthContext'
import { logoutUser, refreshVerification, resendVerification } from '../services/auth'
import { friendlyError } from '../utils/authErrors'
import { getUsage } from '../services/files'
import { tools } from '../tools'

const liveTools = tools.filter((t) => t.ready)

const mobileLink = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium transition ${
    isActive ? 'bg-blue-50 text-link-strong' : 'text-slate-700 hover:bg-slate-50'
  }`

export default function AppHeader() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [isAdmin, setIsAdmin] = useState(false)
  const [verified, setVerified] = useState(false)
  const [verifyNote, setVerifyNote] = useState('')
  const [open, setOpen] = useState(false)

  // Email and password accounts must confirm their email before downloading. Google accounts are already confirmed.
  const needsVerify = Boolean(
    user && !verified && !user.emailVerified && user.providerData?.some((p) => p.providerId === 'password')
  )

  async function resend() {
    setVerifyNote('')
    try {
      await resendVerification()
      setVerifyNote('Link sent. Check your inbox and spam folder.')
    } catch (err) {
      setVerifyNote(friendlyError(err))
    }
  }

  async function checkVerified() {
    try {
      if (await refreshVerification()) setVerified(true)
      else setVerifyNote('Not verified yet. Open the link in the email first.')
    } catch (err) {
      setVerifyNote(friendlyError(err))
    }
  }

  useEffect(() => {
    if (!user) {
      setIsAdmin(false)
      return
    }
    getUsage()
      .then((usage) => setIsAdmin(Boolean(usage.isAdmin)))
      .catch(() => {})
  }, [user])

  // The phone menu closes whenever the page changes, and with the Escape key.
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // After signing in, send visitors back to the page they were on.
  const authState = { from: location.pathname }

  async function handleLogout() {
    setOpen(false)
    await logoutUser()
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
        <Logo />

        {/* Wide screens: every tool in the bar. */}
        <nav aria-label="Tools" className="hidden min-w-0 flex-1 gap-1 overflow-x-auto lg:flex">
          {liveTools.map((tool) => (
            <NavLink
              key={tool.id}
              to={`/tools/${tool.id}`}
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-link-strong'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {tool.title}
              {!user && !tool.guest && (
                <Lock size={12} className="ml-1.5 inline text-slate-400" aria-label="Free account required" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-1 text-sm font-medium lg:flex">
          <ThemeToggle />
          {user ? (
            <>
              {isAdmin && (
                <Link to="/admin" className="rounded-lg px-3 py-2 text-link-strong hover:bg-blue-50">
                  Admin
                </Link>
              )}
              <NavLink
                to="/account"
                aria-label="Account"
                title="Account"
                className={({ isActive }) =>
                  `flex h-10 w-10 items-center justify-center rounded-xl transition ${
                    isActive
                      ? 'bg-blue-50 text-link-strong'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <AccountIcon />
              </NavLink>
              <Link
                to="/dashboard"
                className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                Dashboard
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-slate-600 transition hover:bg-red-50 hover:text-red-600"
              >
                <LogOut size={16} />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" state={authState} className="rounded-lg px-3 py-2 text-slate-600 hover:text-slate-900">
                Log in
              </Link>
              <Link
                to="/register"
                state={authState}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        {/* Phones and tablets: logo, a quick sign-up for visitors, and the menu button. */}
        <div className="ml-auto flex items-center gap-2 lg:hidden">
          {!user && (
            <Link
              to="/register"
              state={authState}
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Sign up
            </Link>
          )}
          <ThemeToggle />
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className="max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-slate-100 bg-surface lg:hidden"
        >
          <nav aria-label="Menu" className="mx-auto max-w-6xl px-3 py-3 sm:px-5">
            <p className="px-3 pb-1 text-sm font-medium text-slate-400">Tools</p>
            <ul>
              {liveTools.map((tool) => {
                const Icon = tool.icon
                return (
                  <li key={tool.id}>
                    <NavLink to={`/tools/${tool.id}`} className={mobileLink}>
                      <Icon size={20} className="shrink-0" />
                      <span className="flex-1">{tool.title}</span>
                      {!user && !tool.guest && (
                        <Lock size={14} className="text-slate-400" aria-label="Free account required" />
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>

            <div className="my-3 border-t border-slate-100" />

            <ul>
              <li>
                <NavLink to="/pricing" className={mobileLink}>
                  Pricing
                </NavLink>
              </li>
              {user ? (
                <>
                  <li>
                    <NavLink to="/dashboard" className={mobileLink}>
                      Dashboard
                    </NavLink>
                  </li>
                  <li>
                    <NavLink to="/account" className={mobileLink}>
                      <AccountIcon size={20} className="shrink-0" />
                      Account
                    </NavLink>
                  </li>
                  {isAdmin && (
                    <li>
                      <NavLink to="/admin" className={mobileLink}>
                        Admin
                      </NavLink>
                    </li>
                  )}
                  <li>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-base font-medium text-red-600 hover:bg-red-50"
                    >
                      <LogOut size={20} />
                      Log out
                    </button>
                  </li>
                </>
              ) : (
                <li>
                  <NavLink to="/login" state={authState} className={mobileLink}>
                    Log in
                  </NavLink>
                </li>
              )}
            </ul>

            {!user && (
              <Link
                to="/register"
                state={authState}
                className="mt-2 block rounded-xl bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700"
              >
                Create a free account
              </Link>
            )}
          </nav>
        </div>
      )}

      {needsVerify && (
        <div className="border-t border-amber-100 bg-amber-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm text-warning sm:px-6">
            <span>Verify your email to download your files. We sent a link to {user.email}.</span>
            <button onClick={resend} className="font-semibold underline">Resend link</button>
            <button onClick={checkVerified} className="font-semibold underline">I have verified</button>
            {verifyNote && <span className="text-warning">{verifyNote}</span>}
          </div>
        </div>
      )}
    </header>
  )
}
