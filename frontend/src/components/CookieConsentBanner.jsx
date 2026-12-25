import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const CONSENT_KEY = 'aa_cookie_consent'
const OPEN_EVENT = 'aa:open-cookie-settings'

export function getSavedCookieConsent() {
  try {
    return window.localStorage.getItem(CONSENT_KEY)
  } catch {
    return null
  }
}

export function openCookieSettings() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT))
  }
}

export default function CookieConsentBanner({ onChange }) {
  const { pathname } = useLocation()
  const [choice, setChoice] = useState(() => getSavedCookieConsent())
  const [reopened, setReopened] = useState(false)

  useEffect(() => {
    const onOpen = () => setReopened(true)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  // Never cover active bidding, re-auction, or auth/setup screens unless user explicitly opened settings
  const hiddenRoutes = ['/auction/', '/reauction/', '/unsold/', '/lobby/', '/setup', '/login', '/auth/']
  const shouldHide = (!reopened && Boolean(choice)) || (!reopened && hiddenRoutes.some((p) => pathname.startsWith(p)))
  if (shouldHide) return null

  const save = (val) => {
    try {
      window.localStorage.setItem(CONSENT_KEY, val)
    } catch {}
    setChoice(val)
    setReopened(false)
    onChange?.(val)
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie and advertising preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 rounded-2xl p-4 shadow-2xl"
      style={{
        background: 'rgba(13, 13, 24, 0.96)',
        border: '1px solid rgba(255,255,255,0.14)',
        backdropFilter: 'blur(16px)',
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span className="text-xs font-bold text-white">Cookie &amp; Ad Preferences</span>
        {reopened && (
          <button
            type="button"
            onClick={() => setReopened(false)}
            className="text-muted hover:text-white text-sm leading-none px-1"
            aria-label="Close cookie preferences"
          >
            ×
          </button>
        )}
      </div>
      <p className="text-xs text-slate-200 leading-relaxed mb-3">
        We use essential storage for login and preferences. With your permission, Google AdSense may use cookies on public editorial pages to support free hosting.{' '}
        {choice === 'accepted' && <span className="text-emerald-300">Currently: All accepted. </span>}
        {choice === 'essential' && <span className="text-slate-300">Currently: Essential only. </span>}
        <Link to="/privacy-policy" onClick={() => setReopened(false)} className="text-[#F2A623] hover:underline">Privacy Policy</Link>
      </p>
      <div className="flex flex-wrap items-center gap-2 justify-end">
        <button
          type="button"
          onClick={() => save('essential')}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          style={{ background: 'rgba(255,255,255,0.08)', border: '0.5px solid rgba(255,255,255,0.18)' }}
        >
          {choice === 'accepted' ? 'Withdraw / Essential Only' : 'Essential Only'}
        </button>
        <button
          type="button"
          onClick={() => save('accepted')}
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-black"
          style={{ background: 'linear-gradient(135deg, #F2A623, #FF8C1A)' }}
        >
          Accept All
        </button>
      </div>
    </div>
  )
}
