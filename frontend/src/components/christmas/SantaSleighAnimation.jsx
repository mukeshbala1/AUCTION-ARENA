import { useEffect, useRef, useState } from 'react'
import { useChristmasTheme } from './ChristmasThemeProvider'

/**
 * Triggers the illustrated Santa Claus & 4 left-facing reindeer sleigh flight
 * RIGHT → LEFT strictly ONCE per genuinely new auction lot.
 * Never loops and never triggers on bid updates, timer ticks, or reconnects.
 */
export default function SantaSleighAnimation({ lotId, triggerNonce = null }) {
  const { active } = useChristmasTheme()
  const lastAnimatedKeyRef = useRef(null)
  const [flightKey, setFlightKey] = useState(0)
  const [isFlying, setIsFlying] = useState(false)
  const timerRef = useRef(null)

  const triggerKey = triggerNonce !== null ? `preview:${triggerNonce}` : lotId

  useEffect(() => {
    if (!active || !triggerKey) return undefined
    if (lastAnimatedKeyRef.current === triggerKey) return undefined

    // Respect prefers-reduced-motion cleanly
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        lastAnimatedKeyRef.current = triggerKey
        return undefined
      }
    }

    lastAnimatedKeyRef.current = triggerKey
    setFlightKey((k) => k + 1)
    setIsFlying(true)

    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setIsFlying(false)
    }, 4500)

    return () => {
      clearTimeout(timerRef.current)
    }
  }, [active, triggerKey])

  useEffect(() => {
    if (!active) {
      clearTimeout(timerRef.current)
      setIsFlying(false)
    }
  }, [active])

  if (!active || !isFlying) return null

  return (
    <div className="xmas-santa-stage" aria-hidden="true">
      <div className="xmas-santa-track">
        <div
          key={flightKey}
          className="xmas-santa-runner"
          onAnimationEnd={() => setIsFlying(false)}
        >
          <img
            src="/christmas/santa-sleigh.png"
            alt=""
            className="xmas-santa-img"
            decoding="async"
            draggable={false}
          />
          <div className="xmas-santa-trail relative">
            <span className="xmas-santa-sparkle" style={{ top: '12%', left: '16%', animationDelay: '0s' }} />
            <span className="xmas-santa-sparkle" style={{ top: '58%', left: '42%', animationDelay: '0.18s' }} />
            <span className="xmas-santa-sparkle" style={{ top: '28%', left: '72%', animationDelay: '0.35s' }} />
          </div>
        </div>
      </div>
    </div>
  )
}
