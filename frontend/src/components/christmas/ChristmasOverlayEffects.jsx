import { useChristmasTheme } from './ChristmasThemeProvider'

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${5 + (i * 5.2) % 90}%`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 9)}px`,
  delay: `${(i * 0.06).toFixed(2)}s`,
  color: ['#F5C451', '#C41E3A', '#0F6B46', '#FFE599'][i % 4],
}))

export function SoldChristmasEffect() {
  const { active } = useChristmasTheme()
  if (!active) return null

  return (
    <>
      <div className="xmas-confetti-layer" aria-hidden="true">
        {CONFETTI_PIECES.map((c) => (
          <span
            key={c.id}
            className="xmas-confetti"
            style={{
              left: c.left,
              background: c.color,
              animationDelay: c.delay,
              '--drift': c.drift,
            }}
          />
        ))}
      </div>
      <div className="xmas-gift-wrap relative z-10">
        <div className="xmas-gift-glow" aria-hidden="true" />
        <img
          src="/christmas/sold-gift.png"
          alt="Opening Christmas gift box"
          className="xmas-gift-pop"
          loading="lazy"
          decoding="async"
        />
      </div>
    </>
  )
}

export function UnsoldChristmasEffect() {
  const { active } = useChristmasTheme()
  if (!active) return null

  return (
    <>
      <div className="xmas-confetti-layer" aria-hidden="true">
        {CONFETTI_PIECES.slice(0, 10).map((c) => (
          <span
            key={c.id}
            className="xmas-confetti"
            style={{
              left: c.left,
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: 'rgba(215, 232, 255, 0.85)',
              animationDelay: c.delay,
              '--drift': c.drift,
            }}
          />
        ))}
      </div>
      <img
        src="/christmas/unsold-snowman.png"
        alt=""
        className="xmas-snowman-img"
        loading="lazy"
        decoding="async"
      />
    </>
  )
}

export function CompletionChristmasEffect() {
  const { active } = useChristmasTheme()
  if (!active) return null

  return (
    <>
      <div className="xmas-confetti-layer" aria-hidden="true">
        <span className="xmas-firework" style={{ top: '20%', left: '16%', animationDelay: '0s' }} />
        <span className="xmas-firework" style={{ top: '18%', right: '16%', animationDelay: '0.6s' }} />
        <span className="xmas-firework" style={{ bottom: '24%', left: '50%', animationDelay: '1.1s' }} />
        {CONFETTI_PIECES.map((c) => (
          <span
            key={c.id}
            className="xmas-confetti"
            style={{
              left: c.left,
              background: c.color,
              animationDelay: c.delay,
              '--drift': c.drift,
            }}
          />
        ))}
      </div>
      <div
        className="xmas-script text-3xl leading-none mb-1"
        style={{ color: '#F5C451', textShadow: '0 0 18px rgba(245, 196, 81, 0.4)' }}
      >
        Merry Christmas!
      </div>
    </>
  )
}
