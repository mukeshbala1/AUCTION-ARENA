import { Link } from 'react-router-dom'
import ChristmasLogoAccent from './ChristmasLogoAccent'

export default function ChristmasLoginView({
  mode,
  code,
  setCode,
  loading,
  handleGoogle,
  onJoinCode,
}) {
  const isDay = mode === 'day'

  if (isDay) {
    return (
      <div
        className="login-viewport w-full relative flex flex-col"
        style={{
          background:
            'radial-gradient(ellipse at 14% 12%, rgba(209, 232, 252, 0.72), transparent 46%), radial-gradient(ellipse at 86% 10%, rgba(254, 229, 234, 0.62), transparent 44%), linear-gradient(180deg, #ffffff 0%, #f1f7fd 58%, #eef6f2 100%)',
          color: '#142235',
        }}
      >
        {/* Top festive brand bar */}
        <header className="relative z-20 flex-shrink-0 w-full max-w-7xl mx-auto px-3 sm:px-10 pt-6 pb-2 flex items-center justify-between">
          <Link to="/" className="font-bebas text-2xl sm:text-3xl tracking-[4px] no-underline inline-flex items-center" style={{ color: '#C41E3A' }}>
            <ChristmasLogoAccent />
            <span>AUCTION</span>
            <span style={{ color: '#0F6B46' }}>&nbsp;ARENA</span>
          </Link>
          <span
            className="hidden sm:inline-block text-[10px] sm:text-xs font-bold uppercase tracking-[2px] px-3 py-1 rounded-full"
            style={{
              background: 'rgba(15, 107, 70, 0.09)',
              color: '#0F6B46',
              border: '1px solid rgba(15, 107, 70, 0.22)',
            }}
          >
            Christmas Edition 2026
          </span>
        </header>

        {/* Main 2-column snowy editorial composition — fits cleanly in viewport */}
        <main className="relative z-20 flex-1 min-h-0 overflow-y-auto w-full max-w-7xl mx-auto px-3 sm:px-10 py-3 lg:py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] gap-6 lg:gap-10 items-center">
          {/* LEFT ILLUSTRATED SANTA + CHRISTMAS TREE + GIFTS */}
          <div className="login-art hidden lg:flex flex-col items-center lg:items-start text-center lg:text-left order-2 lg:order-1 min-h-0">
            <div
              className="xmas-script leading-none mb-1.5"
              style={{ fontSize: 'clamp(2.6rem, 4.6vw, 4.1rem)', color: '#C41E3A' }}
            >
              Merry Christmas
            </div>
            <p className="text-xs sm:text-sm font-medium mb-3 max-w-md" style={{ color: '#475870' }}>
              Celebrate the season with live IPL-style multiplayer auctions, festive surprises, and AI-ranked squads.
            </p>
            <div className="w-full flex justify-center lg:justify-start">
              <img
                src="/christmas/login-day-hero.png"
                alt="Santa Claus standing beside a decorated Christmas tree and colorful gifts"
                className="h-auto w-auto max-w-full max-h-[44vh] sm:max-h-[50vh] lg:max-h-[60vh] object-contain select-none"
                style={{ filter: 'drop-shadow(0 16px 30px rgba(20, 48, 84, 0.14))' }}
                decoding="async"
              />
            </div>
          </div>

          {/* RIGHT LOGIN CARD (ZERO overlap, crystal-clear contrast) */}
          <div className="login-form min-w-0 w-full max-w-md mx-auto order-1 lg:order-2">
            <div
              className="rounded-3xl p-4 sm:p-8 relative overflow-hidden"
              style={{
                background: 'rgba(255, 255, 255, 0.94)',
                border: '1px solid rgba(15, 107, 70, 0.18)',
                boxShadow: '0 22px 60px rgba(20, 48, 84, 0.12)',
                backdropFilter: 'blur(16px)',
              }}
            >
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{ background: 'linear-gradient(90deg, #C41E3A, #D9A418, #0F6B46)' }}
              />

              <div className="text-[11px] tracking-[3px] uppercase font-bold mb-3 flex items-center gap-3" style={{ color: '#0F6B46' }}>
                <span>Season&apos;s Greetings</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(15, 107, 70, 0.22)' }} />
              </div>

              <h1 className="font-bebas text-4xl sm:text-5xl tracking-[3px] leading-none mb-2" style={{ color: '#142235' }}>
                Sign In to <span style={{ color: '#C41E3A' }}>Arena</span>
              </h1>
              <p className="text-sm mb-6" style={{ color: '#52657e' }}>
                Your profile, teams and festive auction rooms are waiting.
              </p>

              <button
                onClick={handleGoogle}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50"
                style={{
                  background: '#ffffff',
                  color: '#142235',
                  border: '1px solid rgba(20, 34, 53, 0.18)',
                  boxShadow: '0 6px 18px rgba(20, 48, 84, 0.08)',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                {loading ? 'Redirecting…' : 'Continue with Google'}
              </button>

              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px" style={{ background: 'rgba(20, 34, 53, 0.12)' }} />
                <span className="text-xs" style={{ color: '#5c6e86' }}>or join with a room code</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(20, 34, 53, 0.12)' }} />
              </div>

              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && onJoinCode()}
                  className="aa-input min-w-0 flex-1 text-center font-mono text-xl tracking-[6px] uppercase"
                  placeholder="AX94KL"
                />
                <button
                  onClick={onJoinCode}
                  className="xmas-keep-white flex items-center justify-center rounded-xl font-bold transition-all hover:-translate-y-0.5 active:scale-95"
                  style={{
                    padding: '0.8rem 1.2rem',
                    whiteSpace: 'nowrap',
                    fontSize: '0.85rem',
                    background: 'linear-gradient(135deg, #0F6B46, #0A4F33)',
                    color: '#FFFFFF',
                    border: 'none',
                    boxShadow: '0 8px 20px rgba(15, 107, 70, 0.28)',
                  }}
                >
                  Join →
                </button>
              </div>

              <p className="text-center text-xs mt-6 leading-relaxed" style={{ color: '#5c6e86' }}>
                By continuing, you agree to our{' '}
                <Link to="/terms" className="no-underline font-semibold" style={{ color: '#C41E3A' }}>Terms</Link> and{' '}
                <Link to="/privacy-policy" className="no-underline font-semibold" style={{ color: '#C41E3A' }}>Privacy Policy</Link>.<br />
                <span style={{ color: '#7a8a9e' }}>First time? We&apos;ll set up your profile in 30 seconds.</span>
              </p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // ── NIGHT LOGIN PAGE: Cinematic Midnight Navy Winter Landscape ────────────
  return (
    <div
      className="login-viewport w-full relative flex flex-col"
      style={{ background: '#050f24', color: '#F4F7FF' }}
    >
      {/* Full-bleed moonlit winter landscape background */}
      <img
        src="/christmas/login-night-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none select-none"
        style={{ opacity: 0.92 }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4, 13, 30, 0.72) 0%, rgba(4, 13, 30, 0.42) 52%, rgba(4, 13, 30, 0.78) 100%)',
        }}
      />

      {/* Header */}
      <header className="relative z-20 flex-shrink-0 w-full max-w-7xl mx-auto px-3 sm:px-10 pt-6 pb-2 flex items-center justify-between">
        <Link to="/" className="font-bebas text-2xl sm:text-3xl tracking-[4px] no-underline inline-flex items-center" style={{ color: '#F5C451' }}>
          <ChristmasLogoAccent />
          <span>AUCTION</span>
          <span className="text-white">&nbsp;ARENA</span>
        </Link>
        <span
          className="hidden sm:inline-block text-[10px] sm:text-xs font-bold uppercase tracking-[2px] px-3 py-1 rounded-full"
          style={{
            background: 'rgba(245, 196, 81, 0.14)',
            color: '#FFE08A',
            border: '1px solid rgba(245, 196, 81, 0.35)',
          }}
        >
          Christmas Edition 2026
        </span>
      </header>

      {/* Main 2-column cinematic composition */}
      <main className="relative z-20 flex-1 min-h-0 overflow-y-auto w-full max-w-7xl mx-auto px-3 sm:px-10 py-3 lg:py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] gap-6 lg:gap-10 items-center">
        {/* LEFT MERRY CHRISTMAS SCRIPT + SANTA & REINDEER ILLUSTRATION */}
        <div className="login-art hidden lg:flex flex-col items-center lg:items-start text-center lg:text-left">
          <div
            className="xmas-script leading-[0.95] mb-3"
            style={{
              fontSize: 'clamp(3.2rem, 5.6vw, 5.2rem)',
              color: '#F5C451',
              textShadow: '0 0 28px rgba(245, 196, 81, 0.45)',
            }}
          >
            Merry<br />Christmas
          </div>
          <p className="text-xs sm:text-sm max-w-md mb-5" style={{ color: '#d2def2' }}>
            Real-time IPL-style auctions under the winter sky. Voice announced. AI ranked. Built for champions.
          </p>
          <div className="w-full flex justify-center lg:justify-start">
            <img
              src="/christmas/santa-sleigh.png"
              alt="Santa Claus in his golden sleigh pulled by four flying reindeer"
              className="h-auto w-auto max-w-[380px] sm:max-w-[460px] max-h-[30vh] lg:max-h-[34vh] object-contain select-none"
              style={{ filter: 'drop-shadow(0 12px 28px rgba(0, 0, 0, 0.5))' }}
              decoding="async"
            />
          </div>
        </div>

        {/* RIGHT FROSTED MIDNIGHT LOGIN CARD */}
        <div className="login-form min-w-0 w-full max-w-md mx-auto">
          <div
            className="rounded-3xl p-4 sm:p-8 relative overflow-hidden"
            style={{
              background: 'rgba(7, 20, 44, 0.78)',
              border: '1px solid rgba(245, 196, 81, 0.28)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.58)',
              backdropFilter: 'blur(20px)',
            }}
          >
            <div
              className="absolute top-0 left-0 right-0 h-1"
              style={{ background: 'linear-gradient(90deg, transparent, #F5C451, #D93848, #F5C451, transparent)' }}
            />

            <div className="text-[11px] tracking-[3px] uppercase font-bold mb-3 flex items-center gap-3" style={{ color: '#F5C451' }}>
              <span>Winter Night Edition</span>
              <div className="flex-1 h-px" style={{ background: 'rgba(245, 196, 81, 0.25)' }} />
            </div>

            <h1 className="font-bebas text-4xl sm:text-5xl tracking-[3px] leading-none mb-2 text-white">
              Sign In to <span style={{ color: '#F5C451' }}>Arena</span>
            </h1>
            <p className="text-sm mb-6" style={{ color: '#b4c5e0' }}>
              Your profile, teams and festive auction history are waiting.
            </p>

            <button
              onClick={handleGoogle}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl font-semibold text-white text-sm transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              {loading ? 'Redirecting…' : 'Continue with Google'}
            </button>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px" style={{ background: 'rgba(255, 255, 255, 0.14)' }} />
              <span className="text-xs" style={{ color: '#a5b7d4' }}>or join with a room code</span>
              <div className="flex-1 h-px" style={{ background: 'rgba(255, 255, 255, 0.14)' }} />
            </div>

            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && onJoinCode()}
                className="aa-input min-w-0 flex-1 text-center font-mono text-xl tracking-[6px] uppercase"
                placeholder="AX94KL"
              />
              <button
                onClick={onJoinCode}
                className="flex items-center justify-center rounded-xl font-bold transition-all hover:-translate-y-0.5 active:scale-95"
                style={{
                  padding: '0.8rem 1.2rem',
                  whiteSpace: 'nowrap',
                  fontSize: '0.85rem',
                  background: 'linear-gradient(135deg, #F5C451, #D49B1A)',
                  color: '#071124',
                  border: 'none',
                  boxShadow: '0 8px 22px rgba(245, 196, 81, 0.35)',
                }}
              >
                Join →
              </button>
            </div>

            <p className="text-center text-xs mt-6 leading-relaxed" style={{ color: '#a5b7d4' }}>
              By continuing, you agree to our{' '}
              <Link to="/terms" className="no-underline font-semibold" style={{ color: '#F5C451' }}>Terms</Link> and{' '}
              <Link to="/privacy-policy" className="no-underline font-semibold" style={{ color: '#F5C451' }}>Privacy Policy</Link>.<br />
              <span style={{ color: '#7f93b5' }}>First time? We&apos;ll set up your profile in 30 seconds.</span>
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
