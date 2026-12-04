import { useSyncExternalStore } from 'react'

// "light", "dark", or "system" (follow the phone or computer setting). Saved in the browser.
const KEY = 'ff_theme'
const listeners = new Set()
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function read() {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

let current = read()

const resolve = (choice) => (choice === 'system' ? (media?.matches ? 'dark' : 'light') : choice)

function apply() {
  const dark = resolve(current) === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

function notify() {
  apply()
  listeners.forEach((listener) => listener())
}

export function setTheme(choice) {
  current = choice
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // storage blocked: the choice still applies until the page closes
  }
  notify()
}

// Follow the device when it switches (for example at sunset) and changes made in another tab.
media?.addEventListener?.('change', () => current === 'system' && notify())
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === KEY) {
      current = read()
      notify()
    }
  })
}

apply()

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const snapshot = () => `${current}|${resolve(current)}`

// theme: what the user chose. resolved: what is actually showing ("light" or "dark").
export function useTheme() {
  const [theme, resolved] = useSyncExternalStore(subscribe, snapshot, () => 'system|light').split('|')
  return { theme, resolved, setTheme }
}
