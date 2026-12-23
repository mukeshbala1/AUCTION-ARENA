import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  evaluateChristmasTheme,
  isChristmasEmergencyDisabled,
  readDevChristmasPreview,
  writeDevChristmasPreview,
} from '../../lib/christmasSchedule'
import ChristmasDecorations from './ChristmasDecorations'

const ChristmasThemeContext = createContext({
  active: false,
  mode: 'off',
  isDay: false,
  isNight: false,
  isPreview: false,
  isEmergencyDisabled: false,
  setPreviewMode: () => {},
})

export function useChristmasTheme() {
  return useContext(ChristmasThemeContext)
}

export default function ChristmasThemeProvider({ children }) {
  const allowPreview = Boolean(import.meta.env?.DEV)
  const [previewMode, setPreviewModeState] = useState(() => (allowPreview ? readDevChristmasPreview() : null))
  const [themeState, setThemeState] = useState(() =>
    evaluateChristmasTheme({
      now: Date.now(),
      emergencyDisabled: isChristmasEmergencyDisabled(),
      previewMode: allowPreview ? readDevChristmasPreview() : null,
      allowPreview,
    })
  )

  const recompute = useCallback((overridePreview) => {
    const nextPreview = overridePreview !== undefined ? overridePreview : previewMode
    const next = evaluateChristmasTheme({
      now: Date.now(),
      emergencyDisabled: isChristmasEmergencyDisabled(),
      previewMode: nextPreview,
      allowPreview,
    })
    setThemeState((prev) => {
      if (
        prev.active === next.active &&
        prev.mode === next.mode &&
        prev.isPreview === next.isPreview &&
        prev.isEmergencyDisabled === next.isEmergencyDisabled &&
        prev.istDateKey === next.istDateKey &&
        prev.istHour === next.istHour
      ) {
        return prev
      }
      return next
    })
  }, [allowPreview, previewMode])

  const setPreviewMode = useCallback((nextMode) => {
    if (!allowPreview) return
    const normalized = nextMode === 'day' || nextMode === 'night' || nextMode === 'off' ? nextMode : null
    writeDevChristmasPreview(normalized)
    setPreviewModeState(normalized)
    recompute(normalized)
  }, [allowPreview, recompute])

  // Apply/remove data-christmas on <html> without remounting React children
  useEffect(() => {
    const root = document.documentElement
    if (themeState.active && (themeState.mode === 'day' || themeState.mode === 'night')) {
      root.setAttribute('data-christmas', themeState.mode)
    } else {
      root.removeAttribute('data-christmas')
    }
    return () => {
      root.removeAttribute('data-christmas')
    }
  }, [themeState.active, themeState.mode])

  // Automatically switch IST day/night and deactivate on Dec 29 00:00 IST while page stays open
  useEffect(() => {
    const intervalId = setInterval(() => recompute(), 15000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') recompute()
    }
    const handleStorage = (event) => {
      if (event.key === 'aa_disable_christmas' || event.key === 'aa_christmas_preview') {
        recompute()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)
    window.addEventListener('storage', handleStorage)
    return () => {
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
      window.removeEventListener('storage', handleStorage)
    }
  }, [recompute])

  const value = useMemo(() => ({
    ...themeState,
    setPreviewMode,
  }), [themeState, setPreviewMode])

  return (
    <ChristmasThemeContext.Provider value={value}>
      {themeState.active && <ChristmasDecorations mode={themeState.mode} />}
      {children}
      {allowPreview && (
        <div
          className="fixed bottom-3 right-3 z-[90] flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold shadow-lg"
          style={{
            background: 'rgba(10, 18, 34, 0.88)',
            border: '1px solid rgba(245, 196, 81, 0.45)',
            color: '#f5f8ff',
            backdropFilter: 'blur(8px)',
          }}
          aria-label="Development Christmas theme preview switcher"
        >
          <span className="px-1 text-gold">🎄 DEV</span>
          {[
            [null, 'Auto'],
            ['off', 'Orig'],
            ['day', 'Day'],
            ['night', 'Night'],
          ].map(([key, label]) => {
            const selected = previewMode === key
            return (
              <button
                key={label}
                type="button"
                onClick={() => setPreviewMode(key)}
                className="rounded-full px-2 py-0.5 transition-colors"
                style={{
                  background: selected ? '#F2A623' : 'transparent',
                  color: selected ? '#07070e' : '#dbe5f5',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </ChristmasThemeContext.Provider>
  )
}
