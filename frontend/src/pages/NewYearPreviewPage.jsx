import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useNewYearTheme } from '../components/newyear/NewYearThemeProvider'
import NewYearLogoAccent from '../components/newyear/NewYearLogoAccent'
import {
  CompletionNewYearEffect,
  SoldNewYearEffect,
  UnsoldNewYearEffect,
} from '../components/newyear/NewYearOverlayEffects'
import { evaluateNewYearTheme } from '../lib/newYearSchedule'

const SAMPLE_DATES = [
  ['30 Dec 2026, 11:59 PM IST', '2026-12-30T23:59:00+05:30'],
  ['31 Dec 2026, 12:00 AM IST', '2026-12-31T00:00:00+05:30'],
  ['1 Jan 2027, 02:30 PM IST',  '2027-01-01T14:30:00+05:30'],
  ['2 Jan 2027, 11:59 PM IST',  '2027-01-02T23:59:00+05:30'],
  ['3 Jan 2027, 12:00 AM IST',  '2027-01-03T00:00:00+05:30'],
]

export default function NewYearPreviewPage() {
  const { active, themeId, setPreviewMode } = useNewYearTheme()
  const [overlay, setOverlay] = useState('sold')

  return (
    <div className="min-h-screen bg-bg relative pb-24">
      <nav
        className="sticky top-0 z-40 px-3 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-2"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <Link to="/" className="inline-flex items-center no-underline font-bebas text-lg sm:text-2xl tracking-[1.5px] sm:tracking-[2px] text-gold whitespace-nowrap shrink-0">
          <NewYearLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span>
        </Link>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button type="button" onClick={() => setPreviewMode('off')} className="btn-outline !py-1.5 sm:!py-2 !px-2.5 sm:!px-4 !text-[11px] sm:!text-xs whitespace-nowrap">
            Normal<span className="hidden sm:inline">&nbsp;UI</span>
          </button>
          <button type="button" onClick={() => setPreviewMode('on')} className="btn-theme !py-1.5 sm:!py-2 !px-2.5 sm:!px-4 !text-[11px] sm:!text-xs whitespace-nowrap">
            NY<span className="hidden sm:inline">&nbsp;2027 UI</span><span className="sm:hidden">&nbsp;27</span>
          </button>
        </div>
      </nav>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className={active ? 'ny-gala-ribbon mb-3' : 'text-xs uppercase tracking-[3px] text-gold mb-2'}>
              {active && <span className="ny-gala-dot" aria-hidden="true" />}
              <span>Happy New Year 2027 — Preview</span>
              {active && <span className="ny-gala-dot" aria-hidden="true" />}
            </div>
            <h1 className="font-bebas text-4xl sm:text-5xl tracking-tight">
              <span className={active ? 'ny-gold-text' : 'text-gold'}>Design System</span>{' '}
              <span className="text-white">Showcase</span>
            </h1>
            <p className="text-sm text-muted mt-2 max-w-2xl">
              Single consistent theme active 31 Dec 2026 – 2 Jan 2027 IST. Current state: <strong className="text-white font-mono">{themeId}</strong> ({active ? 'active' : 'normal'}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['/', '/login', '/dashboard', '/create-room', '/join', '/demo'].map((p) => (
              <Link key={p} to={p} className="btn-outline !py-2 !px-3.5 !text-xs no-underline">
                {p === '/' ? 'Landing' : p.slice(1)}
              </Link>
            ))}
          </div>
        </div>

        {/* Palette Swatches */}
        <section className="glass p-6">
          <h2 className="text-sm uppercase tracking-[2px] text-gold mb-4">Color Palette</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Royal Sapphire',  '#0D1D44', '#FFF9EE'],
              ['Champagne Gold',  '#F2C45E', '#0D162C'],
              ['Ruby Celebration','#C23B54', '#FFF9EE'],
              ['Warm Ivory',      '#FFF9EE', '#0D162C'],
            ].map(([name, hex, ink]) => (
              <div key={name} className="rounded-xl p-4 border border-white/10" style={{ background: hex, color: ink }}>
                <div className="font-bold text-sm">{name}</div>
                <div className="font-mono text-xs opacity-80 mt-1">{hex}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Components & Overlays */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="gold-card p-6 space-y-4">
            <h2 className="text-sm uppercase tracking-[2px] text-gold">Buttons, Inputs &amp; Cards</h2>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn-theme !py-2.5 !px-5">Host Auction</button>
              <button type="button" className="btn-outline !py-2.5 !px-5">Join Room</button>
            </div>
            <input className="aa-input" placeholder="Enter 6-character room code (e.g. NY2027)" readOnly />
            <div className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(242,210,139,0.2)' }}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Virat Kohli</span>
                <span className="font-mono font-bold text-gold">₹21.00 Cr</span>
              </div>
              <div className="text-xs text-muted mt-1">BAT · Lot #1 · Sample Preview Card</div>
            </div>
          </div>

          <div className="glass p-6 flex flex-col items-center justify-center text-center ny-overlay-card">
            <div className="flex gap-2 mb-4">
              {['sold', 'unsold', 'done'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOverlay(k)}
                  className={overlay === k ? 'btn-theme !py-1.5 !px-3 !text-xs' : 'btn-outline !py-1.5 !px-3 !text-xs'}
                >
                  {k.toUpperCase()}
                </button>
              ))}
            </div>
            {overlay === 'sold' && <SoldNewYearEffect />}
            {overlay === 'unsold' && <UnsoldNewYearEffect />}
            {overlay === 'done' && <CompletionNewYearEffect />}
            <div className="font-bebas text-2xl text-white tracking-wide mt-1">
              {overlay === 'sold' ? 'SOLD! ₹18.00 Cr' : overlay === 'unsold' ? 'UNSOLD' : 'AUCTION COMPLETE'}
            </div>
          </div>
        </section>

        {/* IST Schedule Boundary Simulator */}
        <section className="glass p-6">
          <h2 className="text-sm uppercase tracking-[2px] text-gold mb-4">IST Schedule Verification (Asia/Kolkata)</h2>
          <div className="space-y-2">
            {SAMPLE_DATES.map(([label, iso]) => {
              const res = evaluateNewYearTheme({ now: Date.parse(iso) })
              return (
                <div key={iso} className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs sm:text-sm" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                  <span className="font-mono text-white/90">{label}</span>
                  <span
                    className="px-2.5 py-0.5 rounded-full font-bold text-[11px]"
                    style={{
                      background: res.active ? 'rgba(232,184,75,0.16)' : 'rgba(155,165,188,0.12)',
                      color: res.active ? '#FCE5A6' : '#9BA5BC',
                      border: res.active ? '1px solid rgba(244,200,96,0.44)' : '1px solid rgba(155,165,188,0.28)',
                    }}
                  >
                    {res.active ? 'NEW YEAR 2027' : 'NORMAL UI'}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
