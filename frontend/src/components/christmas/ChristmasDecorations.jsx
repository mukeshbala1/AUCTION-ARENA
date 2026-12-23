import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'

const BULB_CLASSES = ['xmas-bulb-red', 'xmas-bulb-gold', 'xmas-bulb-green', 'xmas-bulb-blue']

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 5.7 + 2) % 98}%`,
  size: i % 3 === 0 ? 5 : i % 2 === 0 ? 4 : 3,
  duration: `${9 + (i % 6) * 2.2}s`,
  delay: `${-((i * 1.3) % 11)}s`,
  desktopOnly: i >= 11,
}))

const STARS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + 1.5) % 97}%`,
  top: `${(i * 7.1 + 3) % 58}%`,
  delay: `${(i * 0.45) % 4}s`,
}))

export default function ChristmasDecorations({ mode }) {
  const { pathname } = useLocation()
  const isLanding = pathname === '/'
  const isLogin = pathname === '/login'
  const isDashboard = pathname === '/dashboard'
  const isAuctionRoom = pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')
  const showCornerTree = !isLanding && !isLogin && !isDashboard
  const showCornerGifts = !isLanding && !isLogin

  const bulbs = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        cls: BULB_CLASSES[i % BULB_CLASSES.length],
        delay: `${(i * 0.23) % 2.4}s`,
      })),
    []
  )

  return (
    <>
      {/* Hanging Christmas Fairy Lights */}
      <div className="xmas-lights-bar" aria-hidden="true">
        <div className="xmas-lights-wire" />
        {bulbs.map((b) => (
          <span
            key={b.id}
            className={`xmas-bulb ${b.cls}`}
            style={{ animationDelay: b.delay }}
          />
        ))}
      </div>

      {/* Night Mode Moonlight Halo & Twinkling Stars */}
      {mode === 'night' && <div className="xmas-moon-glow" aria-hidden="true" />}

      <div className="xmas-sky-layer" aria-hidden="true">
        {mode === 'night' &&
          STARS.map((s) => (
            <span
              key={`st-${s.id}`}
              className="xmas-star"
              style={{
                left: s.left,
                top: s.top,
                animationDelay: s.delay,
              }}
            />
          ))}

        {SNOWFLAKES.map((f) => (
          <span
            key={`sf-${f.id}`}
            className={`xmas-snowflake ${f.desktopOnly ? 'xmas-snowflake-desktop-only' : ''}`}
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>

      {/* Festive Corner Christmas Tree & Gift Boxes (route-aware, click-through) */}
      {showCornerTree && (
        <img
          src="/christmas/christmas-tree.png"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className={`xmas-corner-tree ${isAuctionRoom ? 'xmas-corner-auction' : ''}`}
        />
      )}
      {showCornerGifts && (
        <img
          src="/christmas/gift-boxes.png"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className={`xmas-corner-gifts ${isAuctionRoom ? 'xmas-corner-auction' : ''}`}
        />
      )}
    </>
  )
}
