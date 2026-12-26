import { Link } from 'react-router-dom'
import PublicShell, { usePageSeo } from '../components/PublicShell'

const RELEASES = [
  {
    date: 'December 26, 2026',
    version: 'Editorial Content, Original Artwork & Rights Cleanup',
    items: [
      'Replaced legacy promotional posters and Open Graph banner with original cricket illustrations, historical milestone cards (9,214 users / 12,110 rooms as of Dec 2026), and an anonymized Unsold Selection demo preview.',
      'Deepened all six strategy guides with worked increment-slab examples, budget allocation tables, penalty walkthroughs, and FAQs.',
      'Added full user-visible prerendering for the homepage and expanded static HTML mirroring for Rules, Help, About, How It Works, Demo, and Changelog.',
    ],
  },
  {
    date: 'December 25, 2026',
    version: 'Public SEO & Learning Hub',
    items: [
      'Added public /gallery page with optimized WebP screenshots (Day & Night modes), original artwork, and milestone cards, plus pre-rendered ImageObject structured data and image-sitemap.xml.',
      'Launched public /guides tutorials, /rules, /help, /changelog, and an isolated no-login /demo interactive auction simulator.',
      'Restricted AdSense loading strictly to eligible editorial public pages via AdSenseRouteGuard using Google’s certified CMP.',
    ],
  },
  {
    date: 'December 24, 2026',
    version: 'AI Analysis Engine v2.0.0',
    items: [
      'Replaced blended AI ranking with deterministic role-specific scoring for both Normal IPL (235 players) and Greatest IPL Players (150 Legends).',
      'Added zero-cost Cricsheet ball-by-ball statistics cache covering 1,243 IPL matches through 2026-05-31 (fours, sixes, bowling avg/SR, 4W/5W hauls, stumpings, and verified primary/secondary opener counts).',
      'Added constrained Best Playing XI optimization, 24 special awards, combined −30 penalty cap, and immutable room_analysis_snapshots with restricted RLS.',
    ],
  },
  {
    date: 'December 23, 2026',
    version: 'Greatest IPL Players Mode & Seasonal Theme',
    items: [
      'Launched isolated Greatest IPL Players (150 Legends) auction mode with separate player table, 2–8 teams, 12–16 squad cap, and 4–6 overseas cap.',
      'Added automatic IST Day/Night Christmas Edition 2026 theme (active through December 28, auto-restoring on December 29).',
      'Upgraded Gemini commentary model fallback chain to handle rate limits gracefully.',
    ],
  },
  {
    date: 'December 2026',
    version: 'Bidding Reliability & UX Upgrades',
    items: [
      'Implemented synchronous client bid locks, request idempotency, state version checks, and atomic server-side bid processing to eliminate duplicate jumps.',
      'Added overseas player airplane indicator (✈️) across live auction, re-auction, and squad lists.',
      'Added smart condition-based connection status banner that stays hidden during normal play and manual admin pauses.',
    ],
  },
  {
    date: 'April – October 2026',
    version: 'Core Platform Launch',
    items: [
      'Launched real-time multiplayer IPL cricket auctions powered by Socket.io and Supabase.',
      'Added 15-second synchronized countdown timer, unsold selection & re-auction flow, browser-side Excel (.xlsx) export, and mobile responsive bidding interface.',
    ],
  },
]

export default function ChangelogPage() {
  usePageSeo({
    title: 'Changelog & Release History | Auction Arena',
    description:
      'Verified update history for Auction Arena including AI Analysis Engine v2.0.0, Greatest IPL Players mode, concurrency protections, and Google Image SEO.',
    canonical: 'https://www.auctionarena.org/changelog',
  })

  return (
    <PublicShell active="changelog">
      <header className="max-w-3xl mb-10">
        <div className="text-[11px] uppercase tracking-[3px] text-gold mb-2">Verified Releases</div>
        <h1 className="font-bebas text-4xl sm:text-6xl tracking-[3px] mb-3">
          Platform <span className="text-gold">Changelog</span>
        </h1>
        <p className="text-muted text-sm sm:text-base leading-relaxed">
          Transparent log of real updates shipped to Auction Arena — focused on bidding fairness, deterministic analysis, performance, and accessibility.
        </p>
      </header>

      <div className="relative pl-6 space-y-8" style={{ borderLeft: '1px solid rgba(242,166,35,0.35)' }}>
        {RELEASES.map((rel) => (
          <section key={rel.version} className="relative rounded-2xl p-5 sm:p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
            <div className="absolute -left-[31px] top-6 w-3 h-3 rounded-full bg-[#F2A623]" />
            <div className="text-[11px] uppercase tracking-wider text-gold font-semibold mb-1">{rel.date}</div>
            <h2 className="font-bebas text-2xl tracking-[1.5px] text-white mb-3">{rel.version}</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
              {rel.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/guides" className="btn-gold no-underline text-xs">Explore Guides</Link>
        <Link to="/demo" className="btn-outline no-underline text-xs">Try Guest Demo</Link>
      </div>
    </PublicShell>
  )
}
