import { useState } from 'react'
import { Link } from 'react-router-dom'
import PublicShell, { usePageSeo } from '../components/PublicShell'

const HELP_ITEMS = [
  {
    cat: 'Getting Started',
    q: 'Do my friends need to install an app to join?',
    a: 'No. Auction Arena runs completely in modern web browsers on Android, iOS, laptops, and desktops. Guests simply sign in with Google, enter the 6-character room code, and join immediately.',
  },
  {
    cat: 'Getting Started',
    q: 'Can I try bidding before creating an account?',
    a: 'Yes! Visit the public Guest Demo at /demo to test real increment slabs, the 15-second timer, skips, and simulated rival bids with zero login required.',
  },
  {
    cat: 'Rooms & Codes',
    q: 'How many teams can play in one room?',
    a: 'Normal IPL supports 2 to 10 teams per room. Greatest IPL Players (IPL Legends) supports 2 to 8 teams (maximum 8).',
  },
  {
    cat: 'Rooms & Codes',
    q: 'Why does my room code say not found?',
    a: 'Double-check all 6 characters without extra spaces. Finished or deleted rooms cannot be re-entered from the Join form; check your Dashboard history to view finished squads.',
  },
  {
    cat: 'Live Bidding',
    q: 'Why are my bid buttons temporarily disabled?',
    a: 'Two normal protections lock bid buttons: (1) right after clicking, while the server confirms your bid atomically so rapid double-clicks cannot cause an accidental jump, and (2) whenever your team is already the highest bidder.',
  },
  {
    cat: 'Live Bidding',
    q: 'What does the warning banner above the player card mean?',
    a: 'The smart status banner stays hidden during normal play and manual admin pauses. It appears only while initially loading the room, reconnecting after a dropped connection, or syncing authoritative server state.',
  },
  {
    cat: 'Re-Auction',
    q: 'Why didn’t a player appear in the Re-Auction round?',
    a: 'Only players who went UNSOLD during the main round of that specific room can be nominated during Unsold Selection. Sold players and players from the other auction mode never appear.',
  },
  {
    cat: 'Analysis & Export',
    q: 'Why is a Golden Gloves or opener award marked Unavailable or Unverified?',
    a: 'Auction Arena never fabricates missing cricket statistics. When source records lack a field (for example, wicketkeeping catches not separated from outfield catches in Cricsheet IPL JSON), the engine reports it transparently rather than inventing numbers.',
  },
  {
    cat: 'Analysis & Export',
    q: 'Can Gemini AI change my team’s score or ranking?',
    a: 'No. In v2.0.0, all player scores, penalties, Best Playing XI selections, awards, and rankings are calculated mathematically. Gemini only writes natural-language commentary and falls back safely if quota is exhausted.',
  },
  {
    cat: 'Account & Privacy',
    q: 'Is real money involved anywhere in Auction Arena?',
    a: 'Never. All purses and player prices are virtual simulation points with zero monetary value. Voluntary donations to help cover hosting are optional and give no gameplay advantage.',
  },
]

export default function HelpCenterPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')

  usePageSeo({
    title: 'Help Center & Troubleshooting | Auction Arena',
    description:
      'Get clear answers on creating rooms, joining by code, bid locks, smart reconnection banners, re-auctions, deterministic squad analysis, Excel exports, and privacy.',
    canonical: 'https://www.auctionarena.org/help',
  })

  const cats = ['All', ...new Set(HELP_ITEMS.map((i) => i.cat))]
  const filtered = HELP_ITEMS.filter((item) => {
    const matchCat = category === 'All' || item.cat === category
    const q = query.trim().toLowerCase()
    const matchQ = !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    return matchCat && matchQ
  })

  return (
    <PublicShell active="help">
      <header className="text-center max-w-3xl mx-auto mb-8">
        <div className="text-[11px] uppercase tracking-[3px] text-gold mb-2">Support &amp; Troubleshooting</div>
        <h1 className="font-bebas text-4xl sm:text-6xl tracking-[3px] mb-3">
          Help <span className="text-gold">Center</span>
        </h1>
        <p className="text-muted text-sm sm:text-base leading-relaxed">
          Quick, factual answers for hosting rooms, fixing connection hiccups, understanding bidding locks, and reading squad analysis reports.
        </p>
      </header>

      <div className="max-w-2xl mx-auto mb-6">
        <label htmlFor="help-search" className="sr-only">Search help topics</label>
        <input
          id="help-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help articles (e.g., bid lock, room code, re-auction, Gemini)..."
          className="w-full px-4 py-3 rounded-xl text-sm text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[#F2A623]/60"
          style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.14)' }}
        />
      </div>

      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors"
            style={{
              background: category === c ? 'rgba(242,166,35,0.18)' : 'rgba(255,255,255,0.04)',
              border: category === c ? '0.5px solid rgba(242,166,35,0.55)' : '0.5px solid rgba(255,255,255,0.1)',
              color: category === c ? '#F2A623' : '#9ca3af',
            }}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3 max-w-3xl mx-auto">
        {filtered.map((item) => (
          <details
            key={item.q}
            className="rounded-xl p-4 group"
            style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}
          >
            <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-gold mb-1">{item.cat}</div>
                <div className="text-sm font-semibold text-white">{item.q}</div>
              </div>
              <span className="text-gold font-mono text-lg shrink-0">+</span>
            </summary>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mt-3 pt-3" style={{ borderTop: '0.5px solid rgba(255,255,255,0.07)' }}>
              {item.a}
            </p>
          </details>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-muted text-sm py-8">No matching articles found. Try another keyword or contact support below.</p>
        )}
      </div>

      <div className="mt-12 text-center">
        <p className="text-muted text-sm mb-3">Still stuck? Reach out directly to our team.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/contact" className="btn-gold no-underline text-xs">Contact Support</Link>
          <Link to="/guides" className="btn-outline no-underline text-xs">Read Detailed Guides</Link>
        </div>
      </div>
    </PublicShell>
  )
}
