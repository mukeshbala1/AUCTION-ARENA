import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'
import { openCookieSettings } from '../components/CookieConsentBanner'

const STEPS_DETAILED = [
  {
    num: '01',
    icon: '🔐',
    title: 'Google Sign-In & Profile Setup',
    desc: 'Click "Play Now" to complete (1) Google Sign-In via OAuth 2.0 and (2) one-time Profile Setup (display name and avatar). No passwords to store or remember.',
    tips: [
      'Required for creating or joining private live multiplayer auction rooms.',
      'Want to practice bidding with zero login? Open the isolated Guest Demo at /demo.',
      'Profile records are protected by Supabase row-level security.',
    ],
    screenshot: null,
    screenshotNote: 'Screenshot omitted because Google OAuth and profile setup run behind authentication.',
  },
  {
    num: '02',
    icon: '🏏',
    title: 'Auction Mode Selection & Create Room',
    desc: 'From the Dashboard, complete (3) Auction Mode Selection — choose Normal IPL (235 active players) or Greatest IPL Players (150 Legends) — then open (4) Create Room to configure team count, virtual purse (₹50–₹150 Cr, default ₹120 Cr), squad limit, overseas cap, and player order.',
    tips: [
      'Normal IPL: 2–10 teams, squad size 10–30, overseas cap 4–11.',
      'Greatest IPL Players: 2–8 teams (max 8), squad size 12–16, overseas cap 4–6.',
      'World Football is planned as Coming Soon — only the two cricket modes are live today.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-create-room.webp',
      alt: 'Auction Arena Create Room screen displaying purse, squad limit, team count, and overseas cap controls',
      caption: 'Select your cricket mode and configure every room rule before inviting friends.',
    },
  },
  {
    num: '03',
    icon: '📨',
    title: 'Invite Friends & Join Room',
    desc: 'Creating a room generates a unique 6-character room code. (5) Invite Friends by sharing the code or /join?code=XXXXXX link; they open (6) Join Room, enter the code, preview room settings, and step right in.',
    tips: [
      'Friends sign in with Google and enter the 6-character code from any mobile or desktop browser.',
      'Preview purse, squad size, overseas cap, and team count before confirming Join.',
      'No app installation required — works smoothly on Chrome, Safari, Firefox, and Edge.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-join-room.webp',
      alt: 'Auction Arena Join Room screen with 6-character room code input boxes',
      caption: 'Join a friend’s private IPL auction game room using a 6-character code.',
    },
  },
  {
    num: '04',
    icon: '✅',
    title: 'Lobby, Team Selection & Start Auction',
    desc: 'Inside the (7) Waiting Lobby, managers handle (8) Team Selection (picking open franchises and toggling Ready). Once every joined manager is ready, the host triggers (9) Start Auction to launch everyone into live bidding together.',
    tips: [
      'Only the room Admin sees the Start Auction button.',
      'Ready indicators update in real time as friends pick franchises.',
      'Each room stays permanently locked to its chosen player pool.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-team-selection.webp',
      alt: 'Auction Arena waiting lobby displaying franchise team selection and ready toggles',
      caption: 'Coordinate franchises, confirm Ready status, and start the auction together.',
    },
  },
  {
    num: '05',
    icon: '🎙️',
    title: 'Live Player Bidding, 15s Timer & Admin Pause',
    desc: 'During (10) Live Player Bidding, players appear one by one under a shared server-side 15-second countdown. Increments follow official slabs (<₹5 Cr: +₹25L · ₹5–6.99 Cr: +₹25L/+₹50L · ≥₹7 Cr: +₹25L/+₹50L/+₹1 Cr). Every valid accepted bid resets the timer to 15 seconds.',
    tips: [
      'Synchronous client bid locks + atomic server validation stop duplicate double-click jumps.',
      'Current highest bidder buttons stay locked until another team outbids them.',
      'Host Pause (⏸) freezes the timer across every device with a synced pause overlay.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-live-auction.webp',
      alt: 'Auction Arena live bidding room showing current bid, 15-second countdown timer, and bid increment buttons',
      caption: 'Real-time Socket.IO bidding with atomic increment validation and 15-second reset clock.',
    },
    extraScreenshots: [
      {
        src: '/seo-images/auction-arena-pause-overlay.webp',
        alt: 'Auction Arena paused overlay shown to participants when the admin clicks the Pause button',
        caption: 'When the admin taps Pause (⏸), participants see this synced pause screen until resumed.',
      },
    ],
  },
  {
    num: '06',
    icon: '📈',
    title: 'Inspect Player Statistics Live',
    desc: 'Use (11) Player Statistics right inside the live card — toggle Last IPL, IPL Career, and T20 Total tabs to compare runs, wickets, strike rate, average, economy, and overseas status (✈️) before placing a bid.',
    tips: [
      'Normal IPL analysis weights Last IPL (45%), IPL Career (25%), T20 Career (15%), and recent form (15%, redistributed when unavailable).',
      'Greatest IPL Players analysis weights IPL Career (75%) and T20 Career (25%) — Last IPL is display only.',
      'Missing statistics are never fabricated or treated as zero.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-player-statistics.webp',
      alt: 'Auction Arena player statistics card showing IPL career, last IPL season, and T20 career figures',
      caption: 'Compare career vs recent numbers inside the bidding room.',
    },
  },
  {
    num: '07',
    icon: '↩️',
    title: 'End Main Auction, Unsold Selection & Re-Auction',
    desc: 'When the host confirms (12) End Main Auction (or all lots finish), remaining players move to (13) Unsold Player Selection where each team nominates up to 5 players for (14) Re-Auction under the exact same 15-second timer, purse, and cap rules.',
    tips: [
      'Clicking "End Main" opens a confirmation modal before transitioning remaining lots to unsold.',
      'Filter unsold players by role and submit up to 5 picks per team for the second-chance round.',
      'All overseas (✈️), squad-size, and purse caps remain strictly enforced during Re-Auction.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-end-main-auction-modal.webp',
      alt: 'Auction Arena End Main Auction confirmation modal noting that remaining players will be marked unsold and each team can select up to 5 players',
      caption: '1. Host clicks End Main and confirms moving remaining players to Unsold Selection.',
    },
    extraScreenshots: [
      {
        src: '/seo-images/auction-arena-unsold-selection-demo.webp',
        alt: 'Illustrative demo preview of Auction Arena Unsold Selection screen with role filters, 2/5 counter, fictional player names, and initials avatars',
        caption: '2. Demo preview: teams pick up to 5 unsold players with role filters (fictional preview names; live gameplay unchanged).',
      },
      {
        src: '/seo-images/auction-arena-re-auction.webp',
        alt: 'Auction Arena re-auction round featuring an unsold overseas player and live countdown',
        caption: '3. Nominated players return for the live Re-Auction round.',
      },
    ],
  },
  {
    num: '08',
    icon: '🏆',
    title: 'Final Squads, Squad Analysis & Results',
    desc: 'Review every franchise inside (15) Final Squads, then open (16) Squad Analysis & Results. Engine v2.0.0 deterministically calculates role-normalized 0–100 player scores, selects each team’s Best Playing XI, applies capped penalties (max −30), assigns 24 special awards, and saves an immutable snapshot. Google Gemini generates natural-language commentary only.',
    tips: [
      'Supplemental IPL career stats come from open Cricsheet match data (ODC-By / CC-BY-4.0).',
      'Missing or unverified metadata (such as keeper catches or unmatched openers) is clearly labeled.',
      'Completed room snapshots are frozen permanently so results never change on refresh.',
    ],
    screenshot: {
      src: '/seo-images/auction-arena-results.webp',
      alt: 'Auction Arena deterministic squad analysis results screen showing team rankings and champion banner',
      caption: 'Deterministic rankings, Best Playing XI optimization, awards, and Gemini commentary.',
    },
  },
  {
    num: '09',
    icon: '📊',
    title: 'Excel Export (.xlsx)',
    desc: 'Finish with (17) Excel Export — download a formatted .xlsx workbook generated right inside your browser using SheetJS, containing every team’s purchased players, bid prices, purse spent, and remaining balance.',
    tips: [
      'Runs 100% client-side in your browser — no external spreadsheet upload.',
      'Opens directly in Microsoft Excel, Google Sheets, or Apple Numbers.',
      'Ideal for saving permanent records of friend-group or college tournaments.',
    ],
    screenshot: null,
    screenshotNote: 'Screenshot omitted because Excel export downloads a local .xlsx file from an authenticated finished room.',
  },
]

const FAQ = [
  { q: 'Is Auction Arena free?', a: 'Yes, completely free. You can create rooms, invite friends, bid across both cricket modes, view deterministic squad analysis, and export Excel workbooks at zero cost.' },
  { q: 'Is real money involved?', a: 'No. All currency values (purses, bids, and player prices) are 100% virtual simulation points with zero real-world monetary value. There is no gambling or real-money wagering.' },
  { q: 'How many teams can join a room?', a: 'Normal IPL supports 2–10 teams. Greatest IPL Players (IPL Legends) supports 2–8 teams (maximum 8).' },
  { q: 'Do friends need to sign in?', a: 'Yes — creating or joining live multiplayer rooms requires Google sign-in. To try Auction Arena with zero login, open the isolated Guest Demo at /demo.' },
  { q: 'What sports are supported?', a: 'Two live cricket modes are active today: Normal IPL (235 active players) and Greatest IPL Players (150 iconic players). World Football is planned as coming soon.' },
  { q: 'How does the 15-second timer work?', a: 'The countdown timer runs authoritatively on our backend server so every participant sees the same clock. It resets to 15 seconds only after a valid accepted bid.' },
  { q: 'What happens to unsold players?', a: 'Unsold players move to Unsold Selection after the main round so teams can nominate them for a second-chance Re-Auction round.' },
  { q: 'Can Gemini AI change team scores?', a: 'No. In v2.0.0, all player scores, Playing XI selections, penalties, awards, and team rankings are mathematically deterministic. Gemini writes natural-language commentary only.' },
  { q: 'Can I export auction results?', a: 'Yes. The Export page generates a formatted Excel (.xlsx) workbook directly inside your browser using SheetJS.' },
  { q: 'Is there a voice announcer?', a: 'Yes — optional real-time voice announcements call out bids and final sales via the Web Speech API.' },
]

export default function HowItWorksPage() {
  useEffect(() => {
    document.title = 'How It Works — Complete Visual Cricket Auction Guide | Auction Arena'
  }, [])

  return (
    <div className="min-h-screen bg-bg text-text overflow-x-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <div className="orb" style={{ width: '100vw', height: '60vh', background: 'radial-gradient(ellipse at top, rgba(255,90,0,0.1) 0%, transparent 70%)', top: 0, left: 0, filter: 'blur(100px)', position: 'fixed', zIndex: 0 }} />

      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 md:px-12 py-4" style={{ background: 'rgba(10,5,0,0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <Link to="/" className="font-bebas text-xl tracking-[3px] text-white no-underline inline-flex items-center">
          <ChristmasLogoAccent compact />AUCTION<span className="text-[#FF5A00]">&nbsp;ARENA</span>
        </Link>
        <div className="flex items-center gap-5">
          <Link to="/demo" className="text-gold text-xs font-semibold hover:text-white transition-colors no-underline hidden sm:block">Demo</Link>
          <Link to="/guides" className="text-muted text-xs font-semibold hover:text-white transition-colors no-underline hidden sm:block">Guides</Link>
          <Link to="/about" className="text-muted text-xs font-semibold hover:text-white transition-colors no-underline hidden sm:block">About</Link>
          <Link to="/" className="text-muted text-xs font-semibold hover:text-white transition-colors no-underline flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
            Home
          </Link>
        </div>
      </nav>

      <main className="relative z-10">
        {/* Hero */}
        <section className="max-w-4xl mx-auto px-6 md:px-8 py-16 pb-10 text-center">
          <span className="inline-block text-xs font-bold tracking-[2px] uppercase text-[#FF5A00] mb-5">Complete Visual Walkthrough</span>
          <h1 className="font-sans font-semibold text-4xl sm:text-6xl text-white mb-5" style={{ letterSpacing: '-0.03em', lineHeight: '1.06' }}>
            How Auction Arena Works
          </h1>
          <p className="text-muted text-base sm:text-lg leading-relaxed max-w-2xl mx-auto font-medium">
            Every step from profile setup to final AI squad analysis and Excel export — illustrated with real Auction Arena screenshots.
          </p>
        </section>

        {/* Quick Stats */}
        <section className="max-w-5xl mx-auto px-6 md:px-8 pb-14">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { value: '235 + 150', label: 'IPL & Legends Players' },
              { value: '10 / 8', label: 'Max Teams (IPL / Legends)' },
              { value: '15s', label: 'Server Timer' },
              { value: 'Free', label: 'Virtual Currency Only' },
            ].map(({ value, label }) => (
              <div key={label} className="text-center p-5 rounded-2xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="font-bebas text-3xl sm:text-4xl text-[#FF5A00] mb-1">{value}</div>
                <div className="text-muted text-xs font-medium uppercase tracking-wide">{label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Step-by-Step Visual Journey */}
        <section className="max-w-5xl mx-auto px-6 md:px-8 pb-20">
          <h2 className="font-sans font-semibold text-3xl sm:text-4xl text-white mb-10" style={{ letterSpacing: '-0.02em' }}>Step-by-Step Visual Journey</h2>
          <div className="space-y-6">
            {STEPS_DETAILED.map(({ num, icon, title, desc, tips, screenshot, screenshotNote, extraScreenshots }) => (
              <article key={num} className="p-6 sm:p-7 rounded-2xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className={`grid grid-cols-1 ${screenshot ? 'lg:grid-cols-[1.05fr_0.95fr]' : ''} gap-6 items-center`}>
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: 'rgba(255,90,0,0.1)', border: '1px solid rgba(255,90,0,0.2)' }}>
                        {icon}
                      </div>
                      <span className="text-[11px] font-bold text-[#FF5A00] font-mono tracking-widest">STEP {num}</span>
                    </div>
                    <h3 className="font-sans font-semibold text-xl text-white mb-3" style={{ letterSpacing: '-0.01em' }}>{title}</h3>
                    <p className="text-muted text-sm leading-relaxed font-medium mb-4">{desc}</p>
                    <ul className="space-y-1.5">
                      {tips.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-300 font-medium leading-relaxed">
                          <span className="text-[#FF5A00] mt-0.5 shrink-0">→</span>
                          {tip}
                        </li>
                      ))}
                    </ul>
                    {!screenshot && screenshotNote && (
                      <p className="text-[11px] text-muted italic mt-4">{screenshotNote}</p>
                    )}
                  </div>

                  {screenshot && (
                    <figure className="rounded-xl overflow-hidden m-0" style={{ background: '#0e0e18', border: '1px solid rgba(255,255,255,0.09)' }}>
                      <img
                        src={screenshot.src}
                        alt={screenshot.alt}
                        loading="lazy"
                        decoding="async"
                        className="w-full aspect-video object-cover block"
                      />
                      <figcaption className="px-3.5 py-2 text-[11px] text-muted">{screenshot.caption}</figcaption>
                    </figure>
                  )}
                </div>

                {extraScreenshots?.length > 0 && (
                  <div className={`grid grid-cols-1 ${extraScreenshots.length > 1 ? 'md:grid-cols-2' : 'max-w-xl'} gap-4 mt-5`}>
                    {extraScreenshots.map((ex) => (
                      <figure key={ex.src} className="rounded-xl overflow-hidden m-0" style={{ background: '#0e0e18', border: '1px solid rgba(255,255,255,0.09)' }}>
                        <img
                          src={ex.src}
                          alt={ex.alt}
                          loading="lazy"
                          decoding="async"
                          className="w-full aspect-video object-cover block"
                        />
                        <figcaption className="px-3.5 py-2 text-[11px] text-muted">{ex.caption}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Sports Arenas */}
        <section className="max-w-5xl mx-auto px-6 md:px-8 pb-20">
          <h2 className="font-sans font-semibold text-3xl sm:text-4xl text-white mb-4" style={{ letterSpacing: '-0.02em' }}>Supported Auction Modes</h2>
          <p className="text-muted text-sm mb-8 font-medium">Two live isolated cricket datasets are active today, with World Football planned next.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: '🏏', color: '#FF5A00', name: 'Normal IPL', stats: '235 Active Players · ₹120Cr Purse · 2–10 Teams', desc: 'Build modern franchise squads from 235 active IPL players with customizable purse (₹50–₹150 Cr), squad size (10–30), overseas cap (4–11), and deterministic squad analysis.' },
              { icon: '🏆', color: '#F5C451', name: 'Greatest IPL Players', stats: '150 Legends · ₹120Cr Purse · 2–8 Teams', desc: 'Bid on 150 all-time IPL icons (80 Indian & 70 overseas) in an exclusive Legends auction with 12–16 squad size and 4–6 overseas cap.' },
              { icon: '⚽', color: '#10B981', name: 'World Football (Coming Soon)', stats: 'Planned Mode · Not Yet Live', desc: 'A future football transfer auction mode is planned after our cricket modes. Check the Changelog for release announcements.' },
            ].map(({ icon, color, name, stats, desc }) => (
              <div key={name} className="p-7 rounded-2xl" style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${color}30` }}>
                <div className="text-4xl mb-4">{icon}</div>
                <h3 className="font-semibold text-white text-lg mb-1">{name}</h3>
                <p className="text-xs font-bold mb-3" style={{ color }}>{stats}</p>
                <p className="text-muted text-sm leading-relaxed font-medium">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-3xl mx-auto px-6 md:px-8 pb-24">
          <h2 className="font-sans font-semibold text-3xl sm:text-4xl text-white mb-10" style={{ letterSpacing: '-0.02em' }}>Frequently Asked Questions</h2>
          <div className="space-y-4">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group p-5 rounded-xl cursor-pointer" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <summary className="flex items-center justify-between gap-4 text-white text-sm font-semibold select-none list-none">
                  {q}
                  <svg className="shrink-0 w-4 h-4 text-[#FF5A00] transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
                </summary>
                <p className="mt-3 text-muted text-sm leading-relaxed font-medium">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* CTA */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 md:px-8 pb-16 text-center">
        <div className="p-10 sm:p-12 rounded-3xl" style={{ background: 'linear-gradient(180deg, rgba(255,90,0,0.1) 0%, rgba(0,0,0,0) 100%)', border: '1px solid rgba(255,90,0,0.2)' }}>
          <h2 className="font-sans font-semibold text-3xl sm:text-4xl text-white mb-4" style={{ letterSpacing: '-0.02em' }}>Try bidding or host a live room</h2>
          <p className="text-muted text-sm mb-8 font-medium">Practice risk-free in our offline Guest Demo, or sign in to create a real multiplayer auction room.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/demo" className="btn-theme no-underline inline-flex" style={{ padding: '0.9rem 2rem' }}>Try Guest Demo</Link>
            <Link to="/login" className="btn-outline no-underline inline-flex" style={{ padding: '0.9rem 2rem' }}>Create a Free Room</Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t px-6 py-8 text-center" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
        <span className="font-bebas text-lg tracking-[3px] text-white">AUCTION<span className="text-[#FF5A00]"> ARENA</span></span>
        <div className="flex flex-wrap justify-center gap-5 mt-4 text-xs">
          <Link to="/" className="text-muted hover:text-white transition-colors no-underline">Home</Link>
          <Link to="/demo" className="text-muted hover:text-white transition-colors no-underline">Demo</Link>
          <Link to="/guides" className="text-muted hover:text-white transition-colors no-underline">Guides</Link>
          <Link to="/rules" className="text-muted hover:text-white transition-colors no-underline">Rules</Link>
          <Link to="/help" className="text-muted hover:text-white transition-colors no-underline">Help</Link>
          <Link to="/gallery" className="text-muted hover:text-white transition-colors no-underline">Gallery</Link>
          <Link to="/about" className="text-muted hover:text-white transition-colors no-underline">About</Link>
          <Link to="/privacy-policy" className="text-muted hover:text-white transition-colors no-underline">Privacy Policy</Link>
          <Link to="/terms" className="text-muted hover:text-white transition-colors no-underline">Terms</Link>
          <Link to="/contact" className="text-muted hover:text-white transition-colors no-underline">Contact</Link>
          <button
            type="button"
            onClick={openCookieSettings}
            className="text-muted hover:text-white transition-colors bg-transparent border-0 p-0 cursor-pointer text-xs"
          >
            Cookie Settings
          </button>
        </div>
        <p className="text-muted text-xs mt-4">© 2026 Auction Arena · Virtual currency only. Not affiliated with IPL, BCCI, or any sports body.</p>
      </footer>
    </div>
  )
}
