import { Link } from 'react-router-dom'
import NewYearLogoAccent from './NewYearLogoAccent'
import NewYearCountdown from './NewYearCountdown'

// Art Deco Midnight Gold New Year's Eve Gala Sign-In experience.
// Features subtle fine-line clockwork sunburst behind the card, gold L-bracket corners,
// and a live countdown to 2027 midnight IST (auto-flipping to Happy New Year 2027).
export default function NewYearLoginView({ onLogin, loading, error, code = '', setCode, onJoinCode }) {
  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col justify-between">
      {/* Fine-line Art Deco New Year sunburst & clockwork dial (background texture only) */}
      <svg
        viewBox="0 0 1000 1000"
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] sm:w-[1160px] sm:h-[1160px] opacity-[0.14]"
        style={{ zIndex: 0 }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nyDecoFade" cx="50%" cy="50%" r="50%">
            <stop offset="18%" stopColor="#F4C860" stopOpacity="0.9" />
            <stop offset="72%" stopColor="#E8B84B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#E8B84B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g stroke="url(#nyDecoFade)" fill="none">
          <circle cx="500" cy="500" r="240" strokeWidth="0.9" strokeDasharray="3 9" />
          <circle cx="500" cy="500" r="320" strokeWidth="1" />
          <circle cx="500" cy="500" r="334" strokeWidth="0.5" />
          <circle cx="500" cy="500" r="420" strokeWidth="0.7" strokeDasharray="2 14" />
          {Array.from({ length: 24 }, (_, i) => {
            const rad = (Math.PI * 2 * i) / 24
            const r1 = i % 2 === 0 ? 252 : 280
            const r2 = i % 2 === 0 ? 485 : 400
            return (
              <line
                key={i}
                x1={500 + Math.cos(rad) * r1}
                y1={500 + Math.sin(rad) * r1}
                x2={500 + Math.cos(rad) * r2}
                y2={500 + Math.sin(rad) * r2}
                strokeWidth={i % 6 === 0 ? '1.3' : '0.65'}
              />
            )
          })}
        </g>
      </svg>

      {/* Top minimal navigation */}
      <header className="relative z-10 px-5 sm:px-10 py-4 sm:py-5 flex items-center justify-between gap-2 border-b border-[#F4C860]/15">
        <Link to="/" className="no-underline inline-flex items-center whitespace-nowrap shrink-0">
          <NewYearLogoAccent compact />
          <span className="font-bebas text-xl sm:text-2xl tracking-[2.5px] sm:tracking-[3.5px] leading-none">
            <span className="text-[#FFF8E7]">AUCTION</span>
            <span className="text-[#F4C860]">&nbsp;ARENA</span>
          </span>
        </Link>
        <Link
          to="/demo"
          className="text-xs font-semibold px-3.5 py-2 rounded-md no-underline transition-colors whitespace-nowrap shrink-0"
          style={{
            background: 'rgba(232, 184, 75, 0.08)',
            color: '#FCE5A6',
            border: '1px solid rgba(244, 200, 96, 0.32)',
          }}
        >
          <span className="hidden sm:inline">Guest </span>Demo →
        </Link>
      </header>

      {/* Centered New Year's Eve Gala Sign-In */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px]">
          <div className="text-center mb-6">
            <div className="mb-4 flex flex-col items-center gap-2.5">
              <NewYearCountdown compact />
            </div>
            <h1 className="font-bebas text-5xl sm:text-[4.25rem] tracking-[0.04em] leading-[0.95] mb-3 text-[#FFF8E7]">
              Celebrate <span className="ny-gold-text">2027</span> Live
            </h1>
            <p className="text-sm leading-relaxed max-w-[365px] mx-auto" style={{ color: '#9BA5BC' }}>
              Ring in the New Year with live multiplayer IPL &amp; Legends auctions — free virtual simulation, no real money involved.
            </p>
          </div>

          <div
            className="glass ny-deco-frame p-6 sm:p-8"
            style={{
              background: 'linear-gradient(180deg, rgba(20, 38, 84, 0.8) 0%, rgba(12, 24, 58, 0.88) 100%)',
              border: '1px solid rgba(255, 226, 148, 0.4)',
              boxShadow: '0 26px 64px rgba(5, 12, 34, 0.52), 0 0 40px rgba(244, 200, 96, 0.14)',
            }}
          >
            <span className="ny-deco-corner ny-deco-corner--tl" aria-hidden="true" />
            <span className="ny-deco-corner ny-deco-corner--tr" aria-hidden="true" />
            <span className="ny-deco-corner ny-deco-corner--bl" aria-hidden="true" />
            <span className="ny-deco-corner ny-deco-corner--br" aria-hidden="true" />

            {error && (
              <div
                className="mb-4 px-3.5 py-2.5 rounded-lg text-xs font-medium"
                style={{
                  background: 'rgba(220, 38, 38, 0.12)',
                  border: '1px solid rgba(248, 113, 113, 0.35)',
                  color: '#FCA5A5',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={onLogin}
              disabled={loading}
              className="w-full py-3.5 px-5 rounded-lg font-bold text-sm flex items-center justify-center gap-3 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none"
              style={{
                background: 'linear-gradient(135deg, #FCE5A6 0%, #E8B84B 52%, #C98E24 100%)',
                color: '#090C14',
                border: '1px solid rgba(255, 248, 231, 0.45)',
                boxShadow: '0 8px 24px rgba(232, 184, 75, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.45)',
              }}
            >
              {loading ? (
                <>
                  <span
                    className="inline-block w-4 h-4 rounded-full border-2 border-[#090C14]/30 border-t-[#090C14]"
                    style={{ animation: 'spin 0.8s linear infinite' }}
                  />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div
              className="grid grid-cols-3 mt-6 pt-5"
              style={{ borderTop: '1px solid rgba(244, 200, 96, 0.16)' }}
            >
              {[
                ['235', 'IPL Players'],
                ['150', 'Legends'],
                ['15s', 'Bid Timer'],
              ].map(([val, lbl], idx) => (
                <div
                  key={lbl}
                  className="text-center px-2"
                  style={idx > 0 ? { borderLeft: '1px solid rgba(244, 200, 96, 0.16)' } : undefined}
                >
                  <div className="font-bebas text-2xl tracking-[0.06em] tabular-nums leading-none" style={{ color: '#FCE5A6' }}>
                    {val}
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.14em] mt-1.5" style={{ color: '#9BA5BC' }}>
                    {lbl}
                  </div>
                </div>
              ))}
            </div>

            {setCode && onJoinCode && (
              <div className="mt-6 pt-5" style={{ borderTop: '1px solid rgba(244, 200, 96, 0.16)' }}>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-center mb-2.5" style={{ color: '#9BA5BC' }}>
                  Join by invite code
                </div>
                <div className="flex gap-2">
                  <input
                    className="aa-input flex-1 text-center font-mono uppercase tracking-[3px] !py-2.5 !text-xs"
                    placeholder="ROOM CODE"
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                  />
                  <button
                    type="button"
                    onClick={onJoinCode}
                    className="btn-outline !py-2.5 !px-4 !text-xs !rounded-lg shrink-0"
                  >
                    Join →
                  </button>
                </div>
              </div>
            )}

            <p className="text-[11px] text-center mt-5 leading-relaxed" style={{ color: '#7D879E' }}>
              By continuing, you agree to our{' '}
              <Link to="/terms" className="text-[#F4C860] hover:underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="text-[#F4C860] hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center font-mono text-[10px] uppercase tracking-[0.18em] border-t border-[#F4C860]/20" style={{ color: '#C2CCE2' }}>
        Auction Arena · Happy New Year 2027 · Free Virtual Simulation
      </footer>
    </div>
  )
}
