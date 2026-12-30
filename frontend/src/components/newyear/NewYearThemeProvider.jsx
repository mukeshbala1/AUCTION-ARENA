import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  clearSessionNewYearPreview,
  evaluateNewYearTheme,
  getNextNewYearTransitionMs,
  isNewYearEmergencyDisabled,
  readDevNewYearPreview,
  readSessionNewYearPreview,
  writeDevNewYearPreview,
} from '../../lib/newYearSchedule'
import NewYearDecorations from './NewYearDecorations'

const NY_FONTS_LINK_ID = 'aa-ny2027-fonts'
const NY_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Sora:wght@500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap'

const MAX_TIMEOUT_MS = 2_147_483_647 // 32-bit signed int cap for setTimeout

const NewYearThemeContext = createContext({
  active: false,
  mode: 'off',
  themeId: 'normal',
  isPreview: false,
  isSessionPreview: false,
  isEmergencyDisabled: false,
  setPreviewMode: () => {},
  exitSessionPreview: () => {},
})

export function useNewYearTheme() {
  return useContext(NewYearThemeContext)
}

function ensureNewYearFontsLoaded() {
  if (typeof document === 'undefined' || document.getElementById(NY_FONTS_LINK_ID)) return
  const link = document.createElement('link')
  link.id = NY_FONTS_LINK_ID
  link.rel = 'stylesheet'
  link.href = NY_FONTS_HREF
  document.head.appendChild(link)
}

export default function NewYearThemeProvider({ children }) {
  const { pathname } = useLocation()
  const allowPreview = Boolean(import.meta.env?.DEV)
  const [previewMode, setPreviewModeState] = useState(() =>
    allowPreview ? readDevNewYearPreview() : null
  )
  const [sessionPreviewActive, setSessionPreviewActive] = useState(() =>
    readSessionNewYearPreview()
  )
  const [cssReady, setCssReady] = useState(false)
  const [themeState, setThemeState] = useState(() =>
    evaluateNewYearTheme({
      now: Date.now(),
      emergencyDisabled: isNewYearEmergencyDisabled(),
      previewMode: allowPreview ? readDevNewYearPreview() : null,
      allowPreview,
      sessionPreviewActive: readSessionNewYearPreview(),
    })
  )

  const recompute = useCallback(
    (overridePreview, overrideSession) => {
      const nextPreview = overridePreview !== undefined ? overridePreview : previewMode
      const nextSession =
        overrideSession !== undefined ? overrideSession : sessionPreviewActive
      const next = evaluateNewYearTheme({
        now: Date.now(),
        emergencyDisabled: isNewYearEmergencyDisabled(),
        previewMode: nextPreview,
        allowPreview,
        sessionPreviewActive: nextSession,
      })
      setThemeState((prev) => {
        if (
          prev.active === next.active &&
          prev.mode === next.mode &&
          prev.themeId === next.themeId &&
          prev.isPreview === next.isPreview &&
          prev.isSessionPreview === next.isSessionPreview &&
          prev.isEmergencyDisabled === next.isEmergencyDisabled &&
          prev.istDateKey === next.istDateKey
        ) {
          return prev
        }
        return next
      })
    },
    [allowPreview, previewMode, sessionPreviewActive]
  )

  const setPreviewMode = useCallback(
    (nextMode) => {
      if (!allowPreview) return
      const normalized = nextMode === 'on' || nextMode === 'off' ? nextMode : null
      writeDevNewYearPreview(normalized)
      setPreviewModeState(normalized)
      recompute(normalized)
    },
    [allowPreview, recompute]
  )

  const exitSessionPreview = useCallback(() => {
    clearSessionNewYearPreview()
    setSessionPreviewActive(false)
    recompute(undefined, false)
  }, [recompute])

  // Lazy-load New Year 2027 CSS & Google Fonts ONLY when active — normal UI pays 0 bytes.
  useEffect(() => {
    const root = document.documentElement
    let cancelled = false

    if (themeState.active) {
      ensureNewYearFontsLoaded()
      import('../../styles/newyear2027.css')
        .then(() => {
          if (!cancelled) {
            root.setAttribute('data-theme', 'newyear-2027')
            setCssReady(true)
          }
        })
        .catch(() => {
          if (!cancelled) root.setAttribute('data-theme', 'newyear-2027')
        })
    } else {
      root.removeAttribute('data-theme')
      setCssReady(false)
    }

    return () => {
      cancelled = true
    }
  }, [themeState.active])

  // Seamless boundary switching even when a user leaves a tab open across midnight IST
  useEffect(() => {
    let boundaryTimer = null
    const scheduleNextBoundary = () => {
      const waitMs = getNextNewYearTransitionMs(Date.now())
      if (waitMs !== null && waitMs > 0) {
        boundaryTimer = setTimeout(() => {
          recompute()
          scheduleNextBoundary()
        }, Math.min(waitMs + 50, MAX_TIMEOUT_MS))
      }
    }
    scheduleNextBoundary()

    const intervalId = setInterval(() => recompute(), 15_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') recompute()
    }
    const handleStorage = (event) => {
      if (event.key === 'aa_disable_new_year' || event.key === 'aa_newyear_preview') {
        recompute()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)
    window.addEventListener('storage', handleStorage)

    return () => {
      if (boundaryTimer) clearTimeout(boundaryTimer)
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
      window.removeEventListener('storage', handleStorage)
    }
  }, [recompute])

  const value = useMemo(
    () => ({
      ...themeState,
      cssReady,
      setPreviewMode,
      exitSessionPreview,
    }),
    [themeState, cssReady, setPreviewMode, exitSessionPreview]
  )

  const isLiveAuction =
    pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')

  return (
    <NewYearThemeContext.Provider value={value}>
      {children}
      {themeState.active && <NewYearDecorations />}
      {themeState.isSessionPreview && !allowPreview && (
        <div
          className={`fixed z-[95] flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-2xl ${
            isLiveAuction ? 'bottom-16 left-2 sm:bottom-3 sm:left-3' : 'bottom-3 left-3'
          }`}
          style={{
            background: 'rgba(8, 13, 34, 0.94)',
            border: '1px solid rgba(242, 210, 139, 0.5)',
            color: '#F8FAFC',
            backdropFilter: 'blur(12px)',
          }}
          role="region"
          aria-label="New Year 2027 private preview controls"
        >
          <span className="whitespace-nowrap" style={{ color: '#F2D28B' }}>
            ✦ NY 2027 Preview
          </span>
          <button
            type="button"
            onClick={exitSessionPreview}
            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
            style={{
              background: 'linear-gradient(135deg, #F2D28B, #E7B95D)',
              color: '#050918',
            }}
          >
            Exit Preview
          </button>
        </div>
      )}
      {allowPreview && (
        <div
          className="fixed bottom-3 right-3 z-[95] flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-bold shadow-2xl"
          style={{
            background: 'rgba(8, 13, 34, 0.92)',
            border: '1px solid rgba(242, 210, 139, 0.45)',
            color: '#F8FAFC',
            backdropFilter: 'blur(12px)',
          }}
          aria-label="Development New Year 2027 theme preview switcher"
        >
          <span className="px-1 tracking-wider" style={{ color: '#F2D28B' }}>
            ✦ DEV
          </span>
          {[
            [null, 'Auto'],
            ['off', 'Normal'],
            ['on', 'NY 2027'],
          ].map(([key, label]) => {
            const selected = previewMode === key
            return (
              <button
                key={label}
                type="button"
                onClick={() => setPreviewMode(key)}
                className="rounded-full px-2.5 py-0.5 transition-all"
                style={{
                  background: selected
                    ? 'linear-gradient(135deg, #F2D28B, #E7B95D)'
                    : 'transparent',
                  color: selected ? '#050918' : '#CBD5E1',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </NewYearThemeContext.Provider>
  )
}
