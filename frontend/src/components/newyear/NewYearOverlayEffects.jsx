// Celebratory champagne-gold & titanium-silver sparkler bursts for SOLD & Completion overlays.
// Respects prefers-reduced-motion via CSS rules in newyear2027.css.

const SPARK_RAYS = Array.from({ length: 16 }, (_, i) => ({
  angle: `${(360 / 16) * i}deg`,
  dist: i % 2 === 0 ? '48px' : '34px',
  color: i % 3 === 0 ? '#DCE3F0' : i % 3 === 1 ? '#FCE5A6' : '#E07A3F',
  delay: `${(i % 4) * 0.03}s`,
}))

function SparkBurst() {
  return (
    <div className="ny-spark-origin" aria-hidden="true">
      {SPARK_RAYS.map((r, i) => (
        <span
          key={i}
          className="ny-spark-ray"
          style={{
            background: `linear-gradient(90deg, transparent, ${r.color})`,
            '--ny-a': r.angle,
            '--ny-d': r.dist,
            animationDelay: r.delay,
          }}
        />
      ))}
    </div>
  )
}

export function SoldNewYearEffect() {
  return (
    <div className="ny-crest-wrap mb-3" style={{ height: 82 }}>
      <span className="ny-crest-ring" aria-hidden="true" />
      <span className="ny-crest-ring ny-crest-ring--delay" aria-hidden="true" />
      <SparkBurst />
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center relative z-10"
        style={{
          background: 'linear-gradient(135deg, rgba(252,229,166,0.22), rgba(224,122,63,0.14))',
          border: '1.5px solid rgba(244, 200, 96, 0.72)',
          boxShadow: '0 0 28px rgba(232, 184, 75, 0.28), inset 0 1px 0 rgba(255, 248, 231, 0.35)',
        }}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#FCE5A6"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </div>
    </div>
  )
}

export function UnsoldNewYearEffect() {
  return (
    <div className="ny-crest-wrap mb-3" style={{ height: 68 }}>
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center"
        style={{
          background: 'rgba(155, 165, 188, 0.1)',
          border: '1px solid rgba(155, 165, 188, 0.36)',
        }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#9BA5BC"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </div>
    </div>
  )
}

export function CompletionNewYearEffect() {
  return (
    <div className="flex flex-col items-center justify-center mb-4">
      <div className="ny-gala-ribbon mb-4">
        <span className="ny-gala-dot" aria-hidden="true" />
        <span>Happy New Year 2027</span>
        <span className="ny-gala-dot" aria-hidden="true" />
      </div>
      <div className="ny-crest-wrap" style={{ height: 84 }}>
        <span className="ny-crest-ring" aria-hidden="true" />
        <span className="ny-crest-ring ny-crest-ring--delay" aria-hidden="true" />
        <SparkBurst />
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center relative z-10"
          style={{
            background: 'linear-gradient(135deg, rgba(252,229,166,0.26), rgba(224,122,63,0.16))',
            border: '1.5px solid rgba(244, 200, 96, 0.78)',
            boxShadow: '0 0 34px rgba(232, 184, 75, 0.34), inset 0 1px 0 rgba(255, 248, 231, 0.4)',
          }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#FCE5A6"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="rgba(244, 200, 96, 0.24)" />
          </svg>
        </div>
      </div>
    </div>
  )
}
