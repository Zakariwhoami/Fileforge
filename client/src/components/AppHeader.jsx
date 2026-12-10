import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Lock, Menu, X } from 'lucide-react'

import { Logo, AccountIcon } from './ui'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../context/AuthContext'
import { logoutUser, refreshVerification, resendVerification } from '../services/auth'
import { friendlyError } from '../utils/authErrors'
import { getUsage } from '../services/files'
import { tools } from '../tools'

const liveTools = tools.filter((t) => t.ready)
const VISIBLE_TOOL_COUNT = 4
const primaryTools = liveTools.slice(0, VISIBLE_TOOL_COUNT)
const extraTools = liveTools.slice(VISIBLE_TOOL_COUNT)

const mobileLink = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium transition ${isActive ? 'bg-blue-50 text-link-strong' : 'text-slate-700 hover:bg-slate-50'
  }`

export default function AppHeader() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [isAdmin, setIsAdmin] = useState(false)
  const [verified, setVerified] = useState(false)
  const [verifyNote, setVerifyNote] = useState('')
  const [open, setOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const moreRef = useRef(null)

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
      .catch(() => { })
  }, [user])

  // Close menus whenever the page changes.
  useEffect(() => {
    setOpen(false)
    setMoreOpen(false)
  }, [location.pathname])

  // Close the desktop "More" dropdown on outside click or Escape key.
  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e) => e.key === 'Escape' && setMoreOpen(false)
    const onClick = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [moreOpen])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  // After signing in, send visitors back to the page they were on.
  const authState = { from: location.pathname }

  async function handleLogout() {
    setOpen(false)
    await logoutUser()
    navigate('/')
  }

  useEffect(() => {
    let lastY = window.scrollY
    let ticking = false

    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = Math.max(window.scrollY, 0) // ignore iOS rubber-band
        setScrolled(y > 8)
        if (Math.abs(y - lastY) > 6) {
          const shouldHide = y > lastY && y > 80
          setHidden(shouldHide) // hide going down, show going up
          if (shouldHide) setMoreOpen(false)
          lastY = y
        }
        ticking = false
      })
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const isExtraActive = extraTools.some((t) => location.pathname === `/tools/${t.id}`)

  return (
    <header
      className={`sticky top-0 z-20 border-b transition-[transform,box-shadow,background-color] duration-300 ease-out
    ${hidden && !open ? '-translate-y-full' : 'translate-y-0'}
    ${scrolled || open
          ? 'border-slate-200 bg-surface/90 shadow-sm backdrop-blur-md'
          : 'border-transparent bg-surface'
        }`}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
        <Logo />

        {/* Wide screens: primary tools + More dropdown. */}
        <nav
          aria-label="Tools"
          className="hidden min-w-0 flex-1 items-center gap-1 lg:flex"
        >
          {primaryTools.map((tool) => (
            <NavLink
              key={tool.id}
              to={`/tools/${tool.id}`}
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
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

          {extraTools.length > 0 && (
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className={`flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition ${isExtraActive || moreOpen
                    ? 'bg-blue-50 text-link-strong'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                More
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-150 ${moreOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-60 rounded-xl border border-slate-200 bg-surface p-1.5 shadow-lg"
                >
                  {extraTools.map((tool) => {
                    const Icon = tool.icon
                    return (
                      <NavLink
                        key={tool.id}
                        role="menuitem"
                        to={`/tools/${tool.id}`}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
                            ? 'bg-blue-50 text-link-strong'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`
                        }
                      >
                        {Icon && <Icon size={16} className="shrink-0 text-slate-400" />}
                        <span className="flex-1 truncate">{tool.title}</span>
                        {!user && !tool.guest && (
                          <Lock size={12} className="shrink-0 text-slate-400" aria-label="Free account required" />
                        )}
                      </NavLink>
                    )
                  })}
                </div>
              )}
            </div>
          )}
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
                  `flex h-10 w-10 items-center justify-center rounded-xl transition ${isActive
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