import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  evaluateNewYearTheme,
  getNextNewYearTransitionMs,
  isNewYearEmergencyDisabled,
  readDevNewYearPreview,
  writeDevNewYearPreview,
} from '../../lib/newYearSchedule'
import NewYearDecorations from './NewYearDecorations'

const MAX_TIMEOUT_MS = 2_147_483_647 // 32-bit signed int cap for setTimeout

const NewYearThemeContext = createContext({
  active: false,
  mode: 'off',
  themeId: 'normal',
  isPreview: false,
  isEmergencyDisabled: false,
  setPreviewMode: () => {},
})

export function useNewYearTheme() {
  return useContext(NewYearThemeContext)
}

export default function NewYearThemeProvider({ children }) {
  const allowPreview = Boolean(import.meta.env?.DEV)
  const [previewMode, setPreviewModeState] = useState(() =>
    allowPreview ? readDevNewYearPreview() : null
  )
  const [cssReady, setCssReady] = useState(false)
  const [themeState, setThemeState] = useState(() =>
    evaluateNewYearTheme({
      now: Date.now(),
      emergencyDisabled: isNewYearEmergencyDisabled(),
      previewMode: allowPreview ? readDevNewYearPreview() : null,
      allowPreview,
    })
  )

  const recompute = useCallback(
    (overridePreview) => {
      const nextPreview = overridePreview !== undefined ? overridePreview : previewMode
      const next = evaluateNewYearTheme({
        now: Date.now(),
        emergencyDisabled: isNewYearEmergencyDisabled(),
        previewMode: nextPreview,
        allowPreview,
      })
      setThemeState((prev) => {
        if (
          prev.active === next.active &&
          prev.mode === next.mode &&
          prev.themeId === next.themeId &&
          prev.isPreview === next.isPreview &&
          prev.isEmergencyDisabled === next.isEmergencyDisabled &&
          prev.istDateKey === next.istDateKey
        ) {
          return prev
        }
        return next
      })
    },
    [allowPreview, previewMode]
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

  // Lazy-load 2027 Edition CSS ONLY when active — normal UI pays 0 bytes.
  useEffect(() => {
    const root = document.documentElement
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    let cancelled = false

    if (themeState.active) {
      import('../../styles/newyear2027.css')
        .then(() => {
          if (!cancelled) {
            root.setAttribute('data-theme', 'newyear-2027')
            if (themeMeta) themeMeta.setAttribute('content', '#0D1D44')
            setCssReady(true)
          }
        })
        .catch(() => {
          if (!cancelled) {
            root.setAttribute('data-theme', 'newyear-2027')
            if (themeMeta) themeMeta.setAttribute('content', '#0D1D44')
          }
        })
    } else {
      root.removeAttribute('data-theme')
      if (themeMeta) themeMeta.setAttribute('content', '#0A0500')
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
    }),
    [themeState, cssReady, setPreviewMode]
  )

  return (
    <NewYearThemeContext.Provider value={value}>
      {children}
      {themeState.active && <NewYearDecorations />}
      {allowPreview && (
        <div
          className="fixed bottom-3 right-3 z-[95] flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-mono font-semibold shadow-2xl"
          style={{
            background: 'rgba(13, 29, 68, 0.92)',
            border: '1px solid rgba(255, 226, 148, 0.48)',
            color: '#FFF9EE',
            backdropFilter: 'blur(12px)',
          }}
          aria-label="Development New Year 2027 theme preview switcher"
        >
          <span className="px-1.5 tracking-[0.14em]" style={{ color: '#F4C860' }}>
            DEV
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
                className="rounded-full px-2.5 py-0.5 transition-colors"
                style={{
                  background: selected ? 'linear-gradient(135deg, #FCE5A6, #E8B84B)' : 'transparent',
                  color: selected ? '#090C14' : '#9BA5BC',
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
