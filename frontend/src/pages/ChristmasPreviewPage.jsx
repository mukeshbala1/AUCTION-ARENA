import { useState } from 'react'
import { Link } from 'react-router-dom'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'
import SantaSleighAnimation from '../components/christmas/SantaSleighAnimation'
import {
  SoldChristmasEffect,
  UnsoldChristmasEffect,
  CompletionChristmasEffect,
} from '../components/christmas/ChristmasOverlayEffects'
import { useChristmasTheme } from '../components/christmas/ChristmasThemeProvider'

const SAMPLE_PLAYERS = [
  { id: 'lot-demo-1', name: 'Wanindu Hasaranga', role: 'allrounder', country: 'Sri Lanka', is_overseas: true, base: 200, bid: 325, leader: 'RCB-Girl' },
  { id: 'lot-demo-2', name: 'Virat Kohli', role: 'batsman', country: 'India', is_overseas: false, base: 200, bid: 1450, leader: 'RCB' },
  { id: 'lot-demo-3', name: 'Ben Duckett', role: 'batsman', country: 'England', is_overseas: true, base: 150, bid: 525, leader: 'CSK' },
  { id: 'lot-demo-4', name: 'Nathan Ellis', role: 'bowler', country: 'Australia', is_overseas: true, base: 100, bid: 250, leader: 'MI' },
]

export default function ChristmasPreviewPage() {
  const { mode, active, setPreviewMode } = useChristmasTheme()
  const [playerIdx, setPlayerIdx] = useState(0)
  const [santaNonce, setSantaNonce] = useState(1)
  const [overlay, setOverlay] = useState(null) // null | 'sold' | 'unsold' | 'complete'
  const [roomKind, setRoomKind] = useState('auction') // 'auction' | 'reauction'

  const current = SAMPLE_PLAYERS[playerIdx]
  const triggerNextPlayer = () => {
    setOverlay(null)
    setPlayerIdx((i) => (i + 1) % SAMPLE_PLAYERS.length)
    setSantaNonce((n) => n + 1)
  }

  return (
    <div className={`min-h-screen bg-bg flex flex-col relative ${active ? 'xmas-auction-shell' : ''}`}>
      {/* Header */}
      <nav className="relative z-20 px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3 border-b"
           style={{ background: 'rgba(7,7,14,0.9)', borderColor: 'rgba(255,255,255,0.08)' }}>
        <span className="font-bebas text-2xl tracking-[3px] text-gold inline-flex items-center">
          <ChristmasLogoAccent compact />
          {roomKind === 'reauction' ? 'RE-AUCTION' : 'AUCTION'}
          <span className="text-white">&nbsp;{roomKind === 'reauction' ? 'ROUND' : 'ARENA'}</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {['day', 'night', 'off'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPreviewMode(m)}
              className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
              style={{
                background: mode === m ? '#F2A623' : (active && mode === 'day' ? '#e2e8f0' : 'rgba(255,255,255,0.08)'),
                color: mode === m ? '#07070e' : (active && mode === 'day' ? '#0f172a' : '#dbe5f5'),
                border: active && mode === 'day' ? '1px solid #cbd5e1' : '1px solid rgba(255,255,255,0.14)',
              }}
            >
              {m === 'off' ? 'Original' : m}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRoomKind((k) => (k === 'auction' ? 'reauction' : 'auction'))}
            className="px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: active && mode === 'day' ? '#ffe4e6' : 'rgba(216,90,48,0.2)',
              color: active && mode === 'day' ? '#9f1239' : '#ffb89f',
              border: active && mode === 'day' ? '1px solid #fb7185' : '1px solid rgba(216,90,48,0.4)',
            }}
          >
            Switch: {roomKind === 'auction' ? 'Re-Auction' : 'Main Auction'}
          </button>
        </div>
      </nav>

      {/* Main interactive stage */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-[240px_1fr_250px] gap-6 items-start">
        {/* Expanded squad mock */}
        <div className="surface p-4 space-y-2">
          <div className="text-[10px] tracking-[2px] uppercase text-muted">Expanded Squad List</div>
          {SAMPLE_PLAYERS.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
              <span className="truncate text-white font-medium">
                {p.name}{p.is_overseas ? ' ✈️' : ''}
              </span>
              <span className="text-gold font-mono ml-2 flex-shrink-0">
                {p.bid >= 100 ? `₹${(p.bid / 100).toFixed(2).replace(/\.?0+$/, '')} Cr` : `₹${p.bid} L`}
              </span>
            </div>
          ))}
        </div>

        {/* Center stage with Santa sleigh RIGHT → LEFT directly above PlayerCard */}
        <div className="flex flex-col items-center w-full relative">
          <SantaSleighAnimation lotId={current.id} triggerNonce={santaNonce} />

          <div className="glass p-6 w-full max-w-[460px] text-center">
            <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">
              {roomKind === 'reauction' ? 'Re-Auction Lot' : 'Lot'} #{playerIdx + 14} of 235
            </div>
            <h2 className="font-bebas text-3xl tracking-[3px] text-white mb-2">
              {current.name}{current.is_overseas ? ' ✈️' : ''}
            </h2>
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded"
                    style={{ background: 'rgba(76,175,125,0.12)', color: '#4CAF7D', border: '0.5px solid rgba(76,175,125,0.3)' }}>
                {current.role}
              </span>
              {current.is_overseas && (
                <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded"
                      style={{ background: 'rgba(242,166,35,0.12)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.3)' }}>
                  Overseas
                </span>
              )}
              <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded"
                    style={{ background: 'rgba(100,149,237,0.12)', color: '#6495ED', border: '0.5px solid rgba(100,149,237,0.3)' }}>
                Base: ₹{current.base} L
              </span>
            </div>
            <div className="font-bebas text-4xl text-gold mb-1">
              {current.bid >= 100 ? `₹${(current.bid / 100).toFixed(2).replace(/\.?0+$/, '')} Cr` : `₹${current.bid} L`}
            </div>
            <p className="text-xs text-muted">Led by <strong className="text-gold">{current.leader}</strong></p>
          </div>

          {/* Interactive preview controls */}
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            <button
              type="button"
              onClick={triggerNextPlayer}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
              style={{ background: 'linear-gradient(135deg,#F2A623,#BA7517)', color: '#07070e' }}
            >
              🎅 Next Player (Santa → ←)
            </button>
            <button
              type="button"
              onClick={() => setOverlay('sold')}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
              style={{ background: 'rgba(15,107,70,0.85)', color: '#ffffff' }}
            >
              🎁 Preview SOLD
            </button>
            <button
              type="button"
              onClick={() => setOverlay('unsold')}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
              style={{ background: 'rgba(196,30,58,0.85)', color: '#ffffff' }}
            >
              ☃️ Preview UNSOLD
            </button>
            <button
              type="button"
              onClick={() => setOverlay('complete')}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
              style={{
                background: active && mode === 'day' ? '#fef3c7' : 'rgba(245,196,81,0.2)',
                color: active && mode === 'day' ? '#92400e' : '#F5C451',
                border: active && mode === 'day' ? '1px solid #d97706' : '1px solid rgba(245,196,81,0.4)',
              }}
            >
              🎆 Preview Complete
            </button>
          </div>
        </div>

        {/* All pages quick navigation */}
        <div className="surface p-4 space-y-2">
          <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Preview All Pages</div>
          {[
            ['/', 'Landing Page'],
            ['/login', 'Login Page'],
            ['/about', 'About Page'],
            ['/how-it-works', 'How It Works'],
            ['/contact', 'Contact Page'],
            ['/privacy-policy', 'Privacy Policy'],
            ['/terms', 'Terms Page'],
            ['/dashboard', 'Dashboard (auth)'],
            ['/create-room', 'Create Room (auth)'],
            ['/join', 'Join Room (auth)'],
          ].map(([to, label]) => (
            <Link
              key={to}
              to={to}
              className="block px-3 py-1.5 rounded-lg text-xs text-white no-underline hover:opacity-80"
              style={{ background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.08)' }}
            >
              {label} →
            </Link>
          ))}
        </div>
      </main>

      {/* Overlays Preview */}
      {overlay === 'sold' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{ background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)' }}
             onClick={() => setOverlay(null)}>
          <div className="text-center p-8 rounded-3xl w-full relative overflow-hidden xmas-overlay-card"
               style={{ background: '#13131f', border: '1px solid rgba(76,175,125,0.45)', maxWidth: 380 }}
               onClick={(e) => e.stopPropagation()}>
            {active ? <SoldChristmasEffect /> : <div className="text-5xl mb-3">🔨</div>}
            <div className="font-bebas text-5xl tracking-[5px] text-emerald mb-2 relative z-10">SOLD!</div>
            <div className="font-bebas text-3xl tracking-[2px] mb-3 relative z-10 text-white">
              {current.name}{current.is_overseas ? ' ✈️' : ''}
            </div>
            <p className="text-muted text-sm mb-1 relative z-10">Goes to <strong className="text-white">{current.leader}</strong></p>
            <div className="font-bebas text-4xl text-gold tracking-[2px] relative z-10">₹{(current.bid / 100).toFixed(2).replace(/\.?0+$/, '')} Cr</div>
            <button onClick={() => setOverlay(null)} className="mt-5 px-5 py-2 rounded-xl text-xs font-bold relative z-10"
                    style={{
                      background: active && mode === 'day' ? '#e2e8f0' : 'rgba(255,255,255,0.1)',
                      color: active && mode === 'day' ? '#0f172a' : '#fff',
                      border: active && mode === 'day' ? '1px solid #cbd5e1' : 'none',
                    }}>Close Preview</button>
          </div>
        </div>
      )}

      {overlay === 'unsold' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{ background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)' }}
             onClick={() => setOverlay(null)}>
          <div className="text-center p-8 rounded-3xl w-full relative overflow-hidden xmas-overlay-card"
               style={{ background: '#13131f', border: '1px solid rgba(216,90,48,0.45)', maxWidth: 380 }}
               onClick={(e) => e.stopPropagation()}>
            {active ? <UnsoldChristmasEffect /> : <div className="text-5xl mb-3">❌</div>}
            <div className="font-bebas text-5xl tracking-[5px] mb-2 relative z-10" style={{ color: '#D85A30' }}>UNSOLD!</div>
            <div className="font-bebas text-3xl tracking-[2px] mb-3 relative z-10 text-white">
              {current.name}{current.is_overseas ? ' ✈️' : ''}
            </div>
            <p className="text-muted text-sm relative z-10">No bids — moving on</p>
            <button onClick={() => setOverlay(null)} className="mt-5 px-5 py-2 rounded-xl text-xs font-bold relative z-10"
                    style={{
                      background: active && mode === 'day' ? '#e2e8f0' : 'rgba(255,255,255,0.1)',
                      color: active && mode === 'day' ? '#0f172a' : '#fff',
                      border: active && mode === 'day' ? '1px solid #cbd5e1' : 'none',
                    }}>Close Preview</button>
          </div>
        </div>
      )}

      {overlay === 'complete' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(8px)' }}
             onClick={() => setOverlay(null)}>
          <div className="text-center p-10 rounded-3xl w-full relative overflow-hidden xmas-overlay-card"
               style={{ background: '#13131f', border: '1px solid rgba(242,166,35,0.45)', maxWidth: 380 }}
               onClick={(e) => e.stopPropagation()}>
            <CompletionChristmasEffect />
            <div className="text-5xl mb-3 relative z-10">🏆</div>
            <div className="font-bebas text-4xl tracking-[3px] text-gold mb-2 relative z-10">Auction Complete!</div>
            <p className="text-muted text-sm relative z-10">Redirecting to Final Squads…</p>
            <button onClick={() => setOverlay(null)} className="mt-5 px-5 py-2 rounded-xl text-xs font-bold relative z-10"
                    style={{
                      background: active && mode === 'day' ? '#e2e8f0' : 'rgba(255,255,255,0.1)',
                      color: active && mode === 'day' ? '#0f172a' : '#fff',
                      border: active && mode === 'day' ? '1px solid #cbd5e1' : 'none',
                    }}>Close Preview</button>
          </div>
        </div>
      )}
    </div>
  )
}
