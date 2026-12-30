import { Link } from 'react-router-dom'
import NewYearLogoAccent from './NewYearLogoAccent'

// Single consistent premium Midnight Navy + Royal Purple + Champagne Gold + Electric Cyan
// New Year 2027 Login experience. Zero raster downloads — razor-sharp SVG stadium horizon.
export default function NewYearLoginView({ onLogin, loading, error, code = '', setCode, onJoinCode }) {
  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col justify-between">
      {/* Subtle architectural stadium silhouette horizon */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="pointer-events-none fixed bottom-0 left-0 right-0 w-full h-44 sm:h-64 opacity-40"
        style={{ zIndex: 0 }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nyStadiumGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#2A155E" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#050918" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        <path
          d="M0 240 Q 260 155 520 210 Q 720 120 920 210 Q 1180 155 1440 240 L1440 320 L0 320 Z"
          fill="url(#nyStadiumGlow)"
        />
        <path
          d="M120 215 L120 130 M112 130 L128 130 M1320 215 L1320 130 M1312 130 L1328 130"
          stroke="#F2D28B"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.55"
        />
        <circle cx="120" cy="126" r="14" fill="#22D3EE" opacity="0.25" />
        <circle cx="1320" cy="126" r="14" fill="#F2D28B" opacity="0.25" />
      </svg>

      {/* Top minimal nav */}
      <header className="relative z-10 px-4 sm:px-10 py-4 sm:py-5 flex items-center justify-between gap-2">
        <Link to="/" className="no-underline inline-flex items-center whitespace-nowrap shrink-0">
          <NewYearLogoAccent compact />
          <span className="ny-brand-wordmark text-lg sm:text-2xl font-extrabold tracking-[1.5px] sm:tracking-[2px]">
            <span className="ny-gold-text">AUCTION</span>
            <span className="text-white">&nbsp;ARENA</span>
          </span>
        </Link>
        <Link
          to="/demo"
          className="text-xs font-semibold px-3 sm:px-3.5 py-2 rounded-full no-underline transition-all whitespace-nowrap shrink-0"
          style={{
            background: 'rgba(34,211,238,0.1)',
            color: '#67E8F9',
            border: '1px solid rgba(34,211,238,0.32)',
          }}
        >
          <span className="hidden sm:inline">Try Guest </span>Demo →
        </Link>
      </header>

      {/* Centered gala sign-in card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px]">
          <div className="text-center mb-6">
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[2.5px] mb-4"
              style={{
                background: 'linear-gradient(90deg, rgba(242,210,139,0.16), rgba(34,211,238,0.12))',
                border: '1px solid rgba(242,210,139,0.42)',
                color: '#F2D28B',
              }}
            >
              <span>✦</span>
              <span>Happy New Year 2027</span>
              <span>✦</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.06] mb-3">
              <span className="text-white">Enter the </span>
              <span className="ny-gold-text">2027 Arena</span>
            </h1>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: '#A5B4D4' }}>
              Host live multiplayer IPL &amp; Legends cricket auctions with friends — completely free, virtual currency only.
            </p>
          </div>

          <div
            className="glass p-6 sm:p-8"
            style={{
              background: 'linear-gradient(165deg, rgba(16, 22, 54, 0.84), rgba(10, 14, 34, 0.9))',
              border: '1px solid rgba(242, 210, 139, 0.28)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55), 0 0 40px rgba(79, 40, 148, 0.22)',
            }}
          >
            {error && (
              <div
                className="mb-4 px-4 py-3 rounded-xl text-xs font-medium"
                style={{
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(248,113,113,0.35)',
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
              className="w-full py-3.5 px-5 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-3 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none"
              style={{
                background: 'linear-gradient(135deg, #F8E3AE 0%, #E7B95D 55%, #D49A3A 100%)',
                color: '#050918',
                boxShadow: '0 8px 28px rgba(231, 185, 93, 0.35)',
              }}
            >
              {loading ? (
                <>
                  <span
                    className="inline-block w-4 h-4 rounded-full border-2 border-[#050918]/30 border-t-[#050918]"
                    style={{ animation: 'spin 0.8s linear infinite' }}
                  />
                  <span>Signing you in…</span>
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

            <div className="grid grid-cols-3 gap-2.5 mt-6 pt-5" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              {[
                ['235', 'IPL Stars'],
                ['150', 'Legends'],
                ['15s', 'Live Timer'],
              ].map(([val, lbl]) => (
                <div
                  key={lbl}
                  className="rounded-xl py-2.5 px-2 text-center"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(242,210,139,0.14)',
                  }}
                >
                  <div className="text-lg font-bold tabular-nums" style={{ color: '#F2D28B' }}>
                    {val}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider" style={{ color: '#94A3B8' }}>
                    {lbl}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-center mt-5 leading-relaxed" style={{ color: '#8CA0C4' }}>
              By continuing, you agree to our{' '}
              <Link to="/terms" className="text-[#67E8F9] hover:underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="text-[#67E8F9] hover:underline">
                Privacy Policy
              </Link>
              .
            </p>

            {setCode && onJoinCode && (
              <div className="mt-5 pt-4" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="text-[10px] uppercase tracking-[2px] text-center mb-2" style={{ color: '#A5B4D4' }}>
                  Have a room invite code?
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
                    className="btn-outline !py-2.5 !px-4 !text-xs shrink-0"
                  >
                    Join →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center text-[11px]" style={{ color: '#64748B' }}>
        Auction Arena · New Year 2027 Gala Edition · Free Virtual Simulation
      </footer>
    </div>
  )
}
