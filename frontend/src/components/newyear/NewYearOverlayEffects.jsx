// Tasteful New Year 2027 SOLD, UNSOLD & Completion celebration effects.
// Respects prefers-reduced-motion via CSS rules in newyear2027.css.

const CONFETTI_PIECES = [
  { x: '-90px', y: '-65px', c: '#F2D28B', r: '18deg', d: '0s' },
  { x: '88px',  y: '-72px', c: '#22D3EE', r: '-28deg', d: '0.04s' },
  { x: '-110px', y: '-12px', c: '#A78BFA', r: '45deg', d: '0.08s' },
  { x: '112px', y: '-18px', c: '#F2D28B', r: '-50deg', d: '0.06s' },
  { x: '-65px', y: '-95px', c: '#67E8F9', r: '62deg', d: '0.02s' },
  { x: '62px',  y: '-96px', c: '#F8FAFC', r: '-42deg', d: '0.07s' },
  { x: '-45px', y: '68px',  c: '#E7B95D', r: '24deg', d: '0.1s' },
  { x: '48px',  y: '64px',  c: '#22D3EE', r: '-18deg', d: '0.05s' },
  { x: '-100px', y: '40px', c: '#F8FAFC', r: '36deg', d: '0.09s' },
  { x: '98px',  y: '42px',  c: '#A78BFA', r: '-32deg', d: '0.03s' },
]

export function SoldNewYearEffect() {
  return (
    <div className="relative flex items-center justify-center mb-3" style={{ height: 74 }}>
      <div className="ny-burst-container" aria-hidden="true">
        {CONFETTI_PIECES.map((p, i) => (
          <span
            key={i}
            className="ny-confetti-dot"
            style={{
              background: p.c,
              '--ny-x': p.x,
              '--ny-y': p.y,
              '--ny-r': p.r,
              animationDelay: p.d,
            }}
          />
        ))}
      </div>
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center relative z-10"
        style={{
          background: 'linear-gradient(135deg, rgba(242,210,139,0.22), rgba(34,211,238,0.16))',
          border: '1px solid rgba(242,210,139,0.55)',
          boxShadow: '0 0 36px rgba(242,210,139,0.32)',
        }}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" fill="#F2D28B" />
          <path d="M19 3L19.8 5.2L22 6L19.8 6.8L19 9L18.2 6.8L16 6L18.2 5.2L19 3Z" fill="#22D3EE" />
        </svg>
      </div>
    </div>
  )
}

export function UnsoldNewYearEffect() {
  return (
    <div className="relative flex items-center justify-center mb-3" style={{ height: 68 }}>
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center"
        style={{
          background: 'rgba(148,163,184,0.1)',
          border: '1px solid rgba(148,163,184,0.35)',
        }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" opacity="0.45" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </svg>
      </div>
    </div>
  )
}

export function CompletionNewYearEffect() {
  return (
    <div className="relative flex flex-col items-center justify-center mb-3">
      <div className="ny-burst-container" aria-hidden="true">
        {CONFETTI_PIECES.map((p, i) => (
          <span
            key={i}
            className="ny-confetti-dot"
            style={{
              background: p.c,
              '--ny-x': p.x,
              '--ny-y': p.y,
              '--ny-r': p.r,
              animationDelay: p.d,
            }}
          />
        ))}
      </div>
      <div
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[2.5px] mb-3"
        style={{
          background: 'linear-gradient(90deg, rgba(242,210,139,0.2), rgba(34,211,238,0.18))',
          border: '1px solid rgba(242,210,139,0.45)',
          color: '#F2D28B',
        }}
      >
        <span>✦</span>
        <span>Happy New Year 2027</span>
        <span>✦</span>
      </div>
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center relative z-10"
        style={{
          background: 'linear-gradient(135deg, rgba(242,210,139,0.26), rgba(79,40,148,0.4))',
          border: '1px solid rgba(242,210,139,0.55)',
          boxShadow: '0 0 40px rgba(34,211,238,0.28)',
        }}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F2D28B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="rgba(242,210,139,0.2)" />
        </svg>
      </div>
    </div>
  )
}
