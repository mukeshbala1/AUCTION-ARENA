import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  triggerGoogleCmpRevocation,
} from '../lib/adsenseGuard'

export function openCookieSettings() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT))
  }
}

// Option A + Google Default:
// We do NOT render a duplicate custom consent banner. Google's certified European
// regulations CMP handles Consent / Do not consent / Manage options natively for
// EEA/UK/CH visitors. This component only handles the footer "Cookie Settings" action
// by invoking Google's revocation dialog (googlefc.showRevocationMessage) and showing
// a brief informational fallback if the CMP is unavailable in the user's region/browser.
export default function CookieConsentBanner() {
  const [fallbackOpen, setFallbackOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => {
      const result = triggerGoogleCmpRevocation(window)
      if (!result.invoked || result.mode === 'queued') {
        // Give a queued CMP callback a moment; only show fallback if showRevocationMessage is still absent.
        const checkMs = result.mode === 'queued' ? 700 : 0
        setTimeout(() => {
          const hasGoogleCmp =
            typeof window.googlefc?.showRevocationMessage === 'function'
          if (!hasGoogleCmp) {
            setFallbackOpen(true)
          }
        }, checkMs)
      }
    }
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen)
  }, [])

  if (!fallbackOpen) return null

  return (
    <div
      role="dialog"
      aria-label="Ad and privacy settings information"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 rounded-2xl p-4 shadow-2xl"
      style={{
        background: 'rgba(13, 13, 24, 0.96)',
        border: '1px solid rgba(255,255,255,0.14)',
        backdropFilter: 'blur(16px)',
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span className="text-xs font-bold text-white xmas-keep-white">Privacy &amp; Ad Settings</span>
        <button
          type="button"
          onClick={() => setFallbackOpen(false)}
          className="text-muted hover:text-white text-sm leading-none px-1 bg-transparent border-0 cursor-pointer xmas-keep-white"
          aria-label="Close privacy settings notice"
        >
          ×
        </button>
      </div>
      <p className="text-xs leading-relaxed mb-3 xmas-keep-white" style={{ color: '#e2e8f0' }}>
        European privacy consent is managed directly by Google&apos;s certified consent dialog when applicable to your region. You can also manage personalized ads anytime in{' '}
        <a
          href="https://adssettings.google.com/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#F2A623' }}
          className="hover:underline"
        >
          Google Ad Settings
        </a>{' '}
        or review our{' '}
        <Link to="/privacy-policy" onClick={() => setFallbackOpen(false)} style={{ color: '#F2A623' }} className="hover:underline">
          Privacy Policy
        </Link>.
      </p>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setFallbackOpen(false)}
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-black cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #F2A623, #FF8C1A)' }}
        >
          Got it
        </button>
      </div>
    </div>
  )
}
