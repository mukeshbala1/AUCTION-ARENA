import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { GUIDES } from '../src/data/guidesData.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../dist')
const indexPath = path.join(distDir, 'index.html')
const ORIGIN = 'https://www.auctionarena.org'

if (!fs.existsSync(indexPath)) {
  console.error('[prerender-public] dist/index.html missing — run vite build first.')
  process.exit(1)
}

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// Capture unmodified Vite template BEFORE writing the prerendered homepage back to dist/index.html
const baseHtml = fs.readFileSync(indexPath, 'utf8')

function writePage(routePath, { title, description, bodyHtml, jsonLd, isRoot = false }) {
  const canonical = isRoot ? `${ORIGIN}/` : `${ORIGIN}${routePath}`
  let html = baseHtml
    .replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${esc(description)}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${canonical}" />`)

  if (jsonLd) {
    html = html.replace('</head>', `  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n</head>`)
  }
  html = html.replace('<div id="root"></div>', `<div id="root">\n${bodyHtml}\n</div>`)

  if (isRoot) {
    fs.writeFileSync(indexPath, html, 'utf8')
    return
  }

  const outDir = path.join(distDir, routePath.replace(/^\/+/, ''))
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
}

const renderNav = () =>
  `<nav aria-label="Primary" style="padding:16px 24px;border-bottom:1px solid rgba(255,255,255,0.08);font-family:sans-serif;color:#fff;background:#07070e;">
    <a href="/" style="color:#F2A623;font-weight:700;text-decoration:none;margin-right:18px;">AUCTION ARENA</a>
    <a href="/demo" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Demo</a>
    <a href="/guides" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Guides</a>
    <a href="/rules" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Rules</a>
    <a href="/help" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Help</a>
    <a href="/how-it-works" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">How It Works</a>
    <a href="/gallery" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Gallery</a>
    <a href="/about" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">About</a>
    <a href="/changelog" style="color:#cbd5e1;text-decoration:none;">Changelog</a>
  </nav>`

const renderFooter = () =>
  `<footer style="max-width:1040px;margin:0 auto;padding:28px 20px;border-top:1px solid rgba(255,255,255,0.08);font-family:sans-serif;color:#9ca3af;font-size:13px;line-height:1.7;">
    <p><strong style="color:#fff;">AUCTION ARENA</strong> — © 2026 Auction Arena. Virtual currency only · Not affiliated with IPL, BCCI, or any franchise.</p>
    <p>
      <a href="/demo" style="color:#F2A623;margin-right:12px;">Demo</a>
      <a href="/guides" style="color:#cbd5e1;margin-right:12px;">Guides</a>
      <a href="/rules" style="color:#cbd5e1;margin-right:12px;">Rules</a>
      <a href="/help" style="color:#cbd5e1;margin-right:12px;">Help</a>
      <a href="/changelog" style="color:#cbd5e1;margin-right:12px;">Changelog</a>
      <a href="/about" style="color:#cbd5e1;margin-right:12px;">About</a>
      <a href="/how-it-works" style="color:#cbd5e1;margin-right:12px;">How It Works</a>
      <a href="/gallery" style="color:#cbd5e1;margin-right:12px;">Gallery</a>
      <a href="/privacy-policy" style="color:#cbd5e1;margin-right:12px;">Privacy</a>
      <a href="/terms" style="color:#cbd5e1;margin-right:12px;">Terms</a>
      <a href="/contact" style="color:#cbd5e1;">Contact</a>
    </p>
  </footer>`

// 0. Homepage (dist/index.html) — genuine user-visible HTML mirroring LandingPage.jsx
// Note: preserves existing meta tags, canonical, og:image-v3, and @graph JSON-LD from frontend/index.html.
const HOME_BODY = `${renderNav()}
<main style="max-width:1040px;margin:0 auto;padding:48px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;background:#07070e;">
  <section style="text-align:center;margin-bottom:48px;">
    <p style="color:#FF5A00;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:600;">Real-time Multiplayer · Up to 10 Teams · 2 Live Cricket Modes</p>
    <h1 style="font-size:44px;color:#fff;margin:12px 0;">Free Cricket Auction Game — Live IPL Bidding Simulator</h1>
    <p style="max-width:720px;margin:0 auto 24px;color:#cbd5e1;">
      Auction Arena is a free multiplayer IPL auction game and cricket bidding simulator that runs right in your browser. Host private real-time bidding wars with friends across 235 active IPL players or 150 Greatest IPL Players (IPL Legends) with a ₹120 Crore virtual purse, shared 15-second server countdown timer, unsold player re-auction rounds, deterministic v2.0.0 squad analysis, and instant Excel (.xlsx) export. All currency is virtual — no real money involved.
    </p>
    <p style="font-size:15px;color:#cbd5e1;line-height:1.75;max-width:780px;margin:0 0 24px;">
      Whether you want a free IPL auction game with friends, a free multiplayer cricket game on match night, a free online cricket auction game in your browser, or a free IPL auction simulator to test squad strategies, no app download is required.
    </p>
    <p>
      <a href="/login" style="color:#000;background:#F2A623;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:700;margin-right:12px;">Get started</a>
      <a href="/demo" style="color:#fff;border:1px solid rgba(255,255,255,0.25);padding:10px 20px;border-radius:999px;text-decoration:none;">Try Guest Demo</a>
    </p>
  </section>

  <section id="sports" style="margin-bottom:48px;">
    <h2 style="color:#fff;">The Arenas — Supported Auction Modes</h2>
    <p>Configure your room, invite friends with a 6-character room code, and bid live across two isolated cricket modes (World Football is planned as coming soon).</p>
    <article>
      <h3 style="color:#FF5A00;">Normal IPL (Indian Premier League)</h3>
      <p>235 active IPL players including capped stars, uncapped picks, and overseas players. Supports 2–10 teams, ₹50–₹150 Cr virtual purse (default ₹120 Cr), squad size 10–30, and overseas cap 4–11. <a href="/create-room?sport=ipl" style="color:#F2A623;">Create Room</a> · <a href="/join" style="color:#F2A623;">Join Room</a></p>
    </article>
    <article>
      <h3 style="color:#F5C451;">Greatest IPL Players (IPL Legends)</h3>
      <p>150 iconic IPL legends (80 Indian and 70 overseas) stored in a completely separate dataset. Supports 2–8 teams (max 8), ₹50–₹150 Cr virtual purse (default ₹120 Cr), squad size 12–16, and overseas cap 4–6. <a href="/create-room?sport=ipl_legends" style="color:#F2A623;">Create Room</a> · <a href="/join" style="color:#F2A623;">Join Room</a></p>
    </article>
    <article>
      <h3 style="color:#10B981;">World Football (Coming Soon)</h3>
      <p>Planned future football transfer auction mode. Follow updates on the <a href="/changelog" style="color:#F2A623;">Changelog</a>.</p>
    </article>
  </section>

  <section id="features" style="margin-bottom:48px;">
    <h2 style="color:#fff;">Built for Fair Real-Time Bidding</h2>
    <ul>
      <li><strong>Server-Side 15s Timer:</strong> Shared server countdown resets to 15 seconds only after a valid accepted bid — no desync or cheating.</li>
      <li><strong>Official Bid Increment Slabs:</strong> Below ₹5 Cr (+₹25 L only), ₹5 Cr – ₹6.99 Cr (+₹25 L or +₹50 L), and ₹7 Cr and above (+₹25 L, +₹50 L, or +₹1 Cr).</li>
      <li><strong>Real-Time Bidding &amp; Locks:</strong> Socket.IO syncs rival bids immediately with client bid locks and atomic server checks to stop double-click jumps.</li>
      <li><strong>Voice Announcer:</strong> Optional Web Speech API voice announces bids and final sales live.</li>
      <li><strong>Player Statistics Inside the Room:</strong> Compare Last IPL, IPL Career, and T20 Career numbers alongside overseas indicators (✈️) before bidding.</li>
      <li><strong>Overseas &amp; Purse Enforcement:</strong> Server blocks bids exceeding your remaining virtual purse, squad limit, or room overseas cap.</li>
      <li><strong>Unsold Player Re-Auction:</strong> Each team nominates up to 5 unsold players after the main round for a second-chance re-auction.</li>
      <li><strong>Deterministic Squad Analysis &amp; Excel Export:</strong> Engine v2.0.0 ranks squads mathematically using open Cricsheet stats (with Gemini commentary) and exports .xlsx rosters in the browser.</li>
    </ul>
  </section>

  <section id="works" style="margin-bottom:48px;">
    <h2 style="color:#fff;">How This IPL Auction Game Works</h2>
    <ol>
      <li><strong>Create a Room (Host):</strong> Sign in with Google and click Create Room. Choose Normal IPL or IPL Legends, purse, squad limits, and player order.</li>
      <li><strong>Invite Friends:</strong> Share your unique 6-character room code. Friends sign in and enter the code on the <a href="/join" style="color:#F2A623;">Join Room</a> page.</li>
      <li><strong>Mark Ready &amp; Start:</strong> Once every manager picks a franchise in the lobby and clicks Mark Ready, the host starts the auction.</li>
      <li><strong>Bid to Win:</strong> Place valid slab bids (+₹25 L, +₹50 L, or +₹1 Cr at ≥₹7 Cr). Each accepted bid resets the 15-second server timer.</li>
      <li><strong>Re-Auction, Analysis &amp; Export:</strong> Run the unsold re-auction round, review deterministic Best Playing XI rankings and 24 special awards, and export final squads to Excel (.xlsx).</li>
    </ol>
    <p>New to live auctions? Walk through every screen in <a href="/how-it-works" style="color:#F2A623;">How It Works</a>, read our <a href="/guides" style="color:#F2A623;">Auction Guides</a>, or practice offline in the <a href="/demo" style="color:#F2A623;">Guest Demo</a>.</p>
  </section>

  <section id="faq" style="margin-bottom:48px;">
    <h2 style="color:#fff;">Frequently Asked Questions</h2>
    <h3>Is Auction Arena a 100% free cricket auction game?</h3>
    <p>Yes, Auction Arena is free to play online. Create private rooms for Normal IPL (235 active players) or Greatest IPL Players (150 legends), review deterministic squad analysis, and export squads to Excel at zero cost. All currency is virtual with no real-money wagering.</p>
    <h3>How do I play the IPL auction game online with friends?</h3>
    <p>Click Create Room, choose Normal IPL or IPL Legends, customize your virtual purse (₹50–₹150 Cr, default ₹120 Cr), and share your 6-character room code with friends. They sign in, enter the code, pick a team, and join the live 15-second bidding room.</p>
    <h3>What other auction-related games can I play for free?</h3>
    <p>Alongside Normal IPL, you can play the Greatest IPL Players (IPL Legends) 150-player 2–8 team mode, with World Football planned as coming soon.</p>
    <h3>How does the live bidding timer, slabs, and team purse work?</h3>
    <p>Every accepted bid resets the synchronized 15-second server countdown. Increments follow official slabs: below ₹5 Cr (+₹25 L only), ₹5–6.99 Cr (+₹25 L or +₹50 L), and ₹7 Cr+ (+₹25 L, +₹50 L, or +₹1 Cr). Virtual purse, squad size, and configurable overseas caps (4–11 IPL / 4–6 Legends) are enforced server-side.</p>
    <h3>Can I export my cricket auction squads to Excel?</h3>
    <p>Yes. At the end of the auction, click Export to download a formatted .xlsx spreadsheet with squad rosters, purchase prices, remaining purse, and overseas stats.</p>
    <h3>Do my friends need to install an app or sign in?</h3>
    <p>No app download is required — Auction Arena runs in modern mobile and desktop browsers. Google sign-in is required for live multiplayer rooms, and anyone can practice with zero login in the isolated <a href="/demo" style="color:#F2A623;">Guest Demo</a>.</p>
  </section>

  <section style="margin-bottom:24px;">
    <h2 style="color:#fff;">Ready to Play?</h2>
    <p>Have a 6-character room code? Head to <a href="/join" style="color:#F2A623;">Join Room</a>, read the <a href="/rules" style="color:#F2A623;">Official Rules</a>, browse the <a href="/gallery" style="color:#F2A623;">Screenshot Gallery</a>, or check the <a href="/help" style="color:#F2A623;">Help Center</a>.</p>
  </section>
</main>
${renderFooter()}`

const homeHtml = baseHtml.replace('<div id="root"></div>', `<div id="root">\n${HOME_BODY}\n</div>`)
fs.writeFileSync(indexPath, homeHtml, 'utf8')

// 1. /guides index
writePage('/guides', {
  title: 'Cricket Auction Guides & Strategy Tutorials | Auction Arena',
  description:
    'Original step-by-step tutorials covering IPL auction hosting, increment slab rules, 15-second timer mechanics, purse strategies, re-auctions, and deterministic AI squad analysis.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Auction Arena Guides', url: `${ORIGIN}/guides` },
  bodyHtml: `${renderNav()}<main style="max-width:960px;margin:0 auto;padding:40px 20px;color:#fff;font-family:sans-serif;line-height:1.7;">
    <h1>Auction Arena Guides &amp; Tutorials</h1>
    <p>Original tutorials written directly from Auction Arena’s live cricket auction engine rules — complete with worked slab examples, budget allocation tables, penalty walkthroughs, and FAQs.</p>
    <ul>${GUIDES.map((g) => `<li style="margin-bottom:14px;"><a href="/guides/${g.slug}" style="color:#F2A623;font-weight:600;">${esc(g.title)}</a> — ${esc(g.summary)}</li>`).join('')}</ul>
  </main>${renderFooter()}`,
})

// 2. /guides/:slug (all 6 articles — full sections, tables, bullets, images, FAQs)
for (const g of GUIDES) {
  const secHtml = g.sections
    .map((s) => {
      const ps = (s.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')
      const img = s.image
        ? `<figure><img src="${esc(s.image)}" alt="${esc(s.imageAlt || s.heading)}" style="width:100%;height:auto;border-radius:12px;" /><figcaption>${esc(s.imageAlt || '')}</figcaption></figure>`
        : ''
      const ul = s.bullets ? `<ul>${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''
      const tbl = s.table
        ? `<table><thead><tr>${s.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows
            .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`
        : ''
      return `<section><h2>${esc(s.heading)}</h2>${ps}${img}${ul}${tbl}</section>`
    })
    .join('\n')

  const faqHtml = g.faqs?.length
    ? `<section><h2>Frequently Asked Questions</h2>${g.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>`
    : ''

  writePage(`/guides/${g.slug}`, {
    title: `${g.title} | Auction Arena Guides`,
    description: g.summary,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.title,
      description: g.summary,
      image: `${ORIGIN}${g.image}`,
      dateModified: '2026-12-26',
      author: { '@type': 'Organization', name: 'Auction Arena' },
      publisher: { '@type': 'Organization', name: 'Auction Arena', url: `${ORIGIN}/` },
      mainEntityOfPage: `${ORIGIN}/guides/${g.slug}`,
    },
    bodyHtml: `${renderNav()}<article style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
      <h1>${esc(g.title)}</h1>
      <p>${esc(g.summary)}</p>
      <img src="${esc(g.image)}" alt="${esc(g.imageAlt)}" style="width:100%;height:auto;border-radius:12px;" />
      ${secHtml}
      ${faqHtml}
    </article>${renderFooter()}`,
  })
}

// 3. /rules (mirrors full RulesPage.jsx)
writePage('/rules', {
  title: 'Official Auction Rules, Bid Slabs & Playing XI Scoring | Auction Arena',
  description:
    'Complete official rulebook for Auction Arena covering bid increment slabs, 15-second timer, overseas limits, re-auctions, Playing XI requirements, penalty caps, and virtual currency policy.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Auction Arena Rules', url: `${ORIGIN}/rules` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Official Auction Arena Rules</h1>
    <p>Every room on Auction Arena runs on deterministic server-side rules so all participating managers compete on a fair, transparent, lag-proof playing field.</p>
    <h2>1. Bid Increment Slabs</h2>
    <p>Clients send only the selected increment, lot ID, unique request ID, and expected state version. The server computes and validates the authoritative next bid amount.</p>
    <table>
      <thead><tr><th>Current Bid</th><th>Allowed Increments</th><th>First Bid Formula</th></tr></thead>
      <tbody>
        <tr><td>Below ₹5 Cr (&lt; 500 L)</td><td>+₹25 L only</td><td>Base Price + ₹25 L</td></tr>
        <tr><td>₹5 Cr – ₹6.99 Cr (500–699 L)</td><td>+₹25 L or +₹50 L</td><td>Base Price + selected increment</td></tr>
        <tr><td>₹7 Cr and above (≥ 700 L)</td><td>+₹25 L, +₹50 L, or +₹1 Cr</td><td>Base Price + selected increment</td></tr>
      </tbody>
    </table>
    <h2>2. Timer, Concurrency &amp; Fair Play</h2>
    <ul>
      <li><strong>Shared 15-second timer:</strong> Resets to 15 seconds only after a valid accepted bid. Rejected, stale, or duplicate bids never reset the clock.</li>
      <li><strong>No self-outbidding:</strong> While your team holds the highest bid, your bid buttons stay locked on both frontend and backend until another team places a higher bid.</li>
      <li><strong>Instant SOLD / UNSOLD:</strong> Lots resolve when the timer hits zero or when every other eligible team clicks Skip.</li>
      <li><strong>Purse &amp; cap enforcement:</strong> A team cannot place a bid exceeding its remaining virtual purse, squad limit, or room overseas cap.</li>
    </ul>
    <h2>3. Mode Limits (Isolated Datasets)</h2>
    <h3>Normal IPL (ipl)</h3>
    <ul><li>Pool: 235 active players</li><li>Teams: 2 – 10</li><li>Purse: ₹50–₹150 Cr (default ₹120 Cr)</li><li>Squad Size: 10 – 30 players</li><li>Overseas Cap: 4 – 11 players</li></ul>
    <h3>Greatest IPL Players (ipl_legends)</h3>
    <ul><li>Pool: 150 legendary players</li><li>Teams: 2 – 8 (max 8)</li><li>Purse: ₹50–₹150 Cr (default ₹120 Cr)</li><li>Squad Size: 12 – 16 players</li><li>Overseas Cap: 4 – 6 players</li></ul>
    <h2>4. Best Playing XI &amp; Mandatory Penalty Caps</h2>
    <p>Post-auction squad analysis builds the strongest deterministic Playing XI (max 4 overseas or room cap if lower, min 1 wicketkeeper, min 2 qualified openers when verified, min 3 batsmen, min 3 bowlers, min 2 all-rounders, min 1 verified spinner, min 5 batting-capable, min 5 bowling options).</p>
    <ul>
      <li>Incomplete squad: −2.5 pts per missing player (capped at −18 pts).</li>
      <li>No wicketkeeper: −8 pts · No verified spinner: −5 pts.</li>
      <li>Missing verified opener: −4 pts each (never penalized if opener metadata is unavailable).</li>
      <li>Missing specialist batsman / bowler / all-rounder: −3 pts each.</li>
      <li>Missing bowling option beyond already-penalized bowler/AR slots: −2 pts each.</li>
      <li>Overall combined penalty cap: −30 pts maximum.</li>
    </ul>
    <h2>5. Virtual Currency &amp; Non-Affiliation Notice</h2>
    <p>Auction Arena is a free entertainment simulator. All purses, bids, and final player prices are 100% virtual simulation points with zero real-world cash value. There is no real-money wagering, gambling, or prize payout. Auction Arena is an independent fan-made project and is not affiliated with, endorsed by, or sponsored by the IPL, BCCI, or any cricket franchise.</p>
    <p><a href="/demo" style="color:#F2A623;">Practice in Guest Demo</a> · <a href="/guides/ai-squad-analysis-scoring-explained" style="color:#F2A623;">Full Scoring Breakdown</a></p>
  </main>${renderFooter()}`,
})

// 4. /help (mirrors all 10 Q&As from HelpCenterPage.jsx)
const HELP_QA = [
  ['Getting Started', 'Do my friends need to install an app to join?', 'No. Auction Arena runs completely in modern web browsers on Android, iOS, laptops, and desktops. Guests simply sign in with Google, enter the 6-character room code, and join immediately.'],
  ['Getting Started', 'Can I try bidding before creating an account?', 'Yes! Visit the public Guest Demo at /demo to test real increment slabs, the 15-second timer, skips, and simulated rival bids with zero login required.'],
  ['Rooms & Codes', 'How many teams can play in one room?', 'Normal IPL supports 2 to 10 teams per room. Greatest IPL Players (IPL Legends) supports 2 to 8 teams (maximum 8).'],
  ['Rooms & Codes', 'Why does my room code say not found?', 'Double-check all 6 characters without extra spaces. Finished or deleted rooms cannot be re-entered from the Join form; check your Dashboard history to view finished squads.'],
  ['Live Bidding', 'Why are my bid buttons temporarily disabled?', 'Two normal protections lock bid buttons: (1) right after clicking, while the server confirms your bid atomically so rapid double-clicks cannot cause an accidental jump, and (2) whenever your team is already the highest bidder.'],
  ['Live Bidding', 'What does the warning banner above the player card mean?', 'The smart status banner stays hidden during normal play and manual admin pauses. It appears only while initially loading the room, reconnecting after a dropped connection, or syncing authoritative server state.'],
  ['Re-Auction', 'Why didn’t a player appear in the Re-Auction round?', 'Only players who went UNSOLD during the main round of that specific room can be nominated during Unsold Selection. Sold players and players from the other auction mode never appear.'],
  ['Analysis & Export', 'Why is a Golden Gloves or opener award marked Unavailable or Unverified?', 'Auction Arena never fabricates missing cricket statistics. When source records lack a field (for example, wicketkeeping catches not separated from outfield catches in Cricsheet IPL JSON), the engine reports it transparently rather than inventing numbers.'],
  ['Analysis & Export', 'Can Gemini AI change my team’s score or ranking?', 'No. In v2.0.0, all player scores, penalties, Best Playing XI selections, awards, and rankings are calculated mathematically. Gemini only writes natural-language commentary and falls back safely if quota is exhausted.'],
  ['Account & Privacy', 'Is real money involved anywhere in Auction Arena?', 'Never. All purses and player prices are virtual simulation points with zero monetary value. Voluntary donations to help cover hosting are optional and give no gameplay advantage.'],
]
writePage('/help', {
  title: 'Help Center & Troubleshooting | Auction Arena',
  description:
    'Get clear answers on creating rooms, joining by code, bid locks, smart reconnection banners, re-auctions, deterministic squad analysis, Excel exports, and privacy.',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    name: 'Auction Arena Help Center',
    url: `${ORIGIN}/help`,
    mainEntity: HELP_QA.map(([, q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Auction Arena Help Center</h1>
    <p>Quick, factual answers for hosting rooms, fixing connection hiccups, understanding bidding locks, and reading squad analysis reports.</p>
    ${HELP_QA.map(([cat, q, a]) => `<section><h2>${esc(q)}</h2><p><strong>${esc(cat)}:</strong> ${esc(a)}</p></section>`).join('\n')}
    <p>Need direct help? Visit <a href="/contact" style="color:#F2A623;">Contact Support</a>, read our <a href="/guides" style="color:#F2A623;">Detailed Guides</a>, or try our <a href="/demo" style="color:#F2A623;">Guest Demo</a>.</p>
  </main>${renderFooter()}`,
})

// 5. /changelog (mirrors full ChangelogPage.jsx)
writePage('/changelog', {
  title: 'Changelog & Release History | Auction Arena',
  description:
    'Verified update history for Auction Arena including AI Analysis Engine v2.0.0, Greatest IPL Players mode, concurrency protections, and Google Image SEO.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Auction Arena Changelog', url: `${ORIGIN}/changelog` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Auction Arena Changelog</h1>
    <p>Transparent log of real updates shipped to Auction Arena — focused on bidding fairness, deterministic analysis, performance, and accessibility.</p>
    <h2>December 26, 2026 — Editorial Content, Original Artwork &amp; Rights Cleanup</h2>
    <ul>
      <li>Replaced legacy promotional posters and Open Graph banner with original cricket illustrations, historical milestone cards (9,214 users / 12,110 rooms as of Dec 2026), and an anonymized Unsold Selection demo preview.</li>
      <li>Deepened all six strategy guides with worked increment-slab examples, budget allocation tables, penalty walkthroughs, and FAQs.</li>
      <li>Added full user-visible prerendering for the homepage and expanded static HTML mirroring for Rules, Help, About, How It Works, Demo, and Changelog.</li>
    </ul>
    <h2>December 25, 2026 — Public SEO &amp; Learning Hub</h2>
    <ul>
      <li>Added public /gallery page with optimized WebP screenshots (Day &amp; Night modes), original artwork, and milestone cards, plus pre-rendered ImageObject structured data and image-sitemap.xml.</li>
      <li>Launched public /guides tutorials, /rules, /help, /changelog, and an isolated no-login /demo interactive auction simulator.</li>
      <li>Restricted AdSense loading strictly to eligible editorial public pages via AdSenseRouteGuard using Google’s certified CMP.</li>
    </ul>
    <h2>December 24, 2026 — AI Analysis Engine v2.0.0</h2>
    <ul>
      <li>Replaced blended AI ranking with deterministic role-specific scoring for both Normal IPL (235 players) and Greatest IPL Players (150 Legends).</li>
      <li>Added zero-cost Cricsheet ball-by-ball statistics cache covering 1,243 IPL matches through 2026-05-31 (fours, sixes, bowling avg/SR, 4W/5W hauls, stumpings, and verified primary/secondary opener counts).</li>
      <li>Added constrained Best Playing XI optimization, 24 special awards, combined −30 penalty cap, and immutable room_analysis_snapshots with restricted RLS.</li>
    </ul>
    <h2>December 23, 2026 — Greatest IPL Players Mode &amp; Seasonal Theme</h2>
    <ul>
      <li>Launched isolated Greatest IPL Players (150 Legends) auction mode with separate player table, 2–8 teams, 12–16 squad cap, and 4–6 overseas cap.</li>
      <li>Scheduled Happy New Year 2027 Gala UI theme (auto-active Jan 1–3, 2027 IST, auto-restoring Jan 4).</li>
      <li>Upgraded Gemini commentary model fallback chain to handle rate limits gracefully.</li>
    </ul>
    <h2>December 2026 — Bidding Reliability &amp; UX Upgrades</h2>
    <ul>
      <li>Implemented synchronous client bid locks, request idempotency, state version checks, and atomic server-side bid processing to eliminate duplicate jumps.</li>
      <li>Added overseas player airplane indicator (✈️) across live auction, re-auction, and squad lists.</li>
      <li>Added smart condition-based connection status banner that stays hidden during normal play and manual admin pauses.</li>
    </ul>
    <h2>April – October 2026 — Core Platform Launch</h2>
    <ul>
      <li>Launched real-time multiplayer IPL cricket auctions powered by Socket.io and Supabase.</li>
      <li>Added 15-second synchronized countdown timer, unsold selection &amp; re-auction flow, browser-side Excel (.xlsx) export, and mobile responsive bidding interface.</li>
    </ul>
  </main>${renderFooter()}`,
})

// 6. /demo (mirrors GuestDemoPage.jsx explanatory content)
writePage('/demo', {
  title: 'Interactive Guest Demo — Try Cricket Auction Bidding Free | Auction Arena',
  description:
    'Practice Auction Arena bidding increment slabs, 15-second countdown resets, purse management, and overseas limits offline with simulated bots — no login required.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Auction Arena Guest Demo', url: `${ORIGIN}/demo`, applicationCategory: 'GameApplication' },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Interactive Auction Demo</h1>
    <p>Try real Auction Arena bidding increment slabs, 15-second timer resets, purse limits, and overseas caps directly in your browser using simulated bot rivals. Runs 100% locally with mock data — zero login, zero live room connection, zero ads.</p>
    <h2>What This Offline Demo Teaches You</h2>
    <p>This interactive cricket auction game demo mirrors the exact increment slabs, opening-bid formula, highest-bidder lock, overseas cap, and 15-second countdown reset used inside live Auction Arena rooms. You start with a ₹120 Cr virtual demo purse and bid across 5 sample lots (Virat Kohli, Sunil Narine, Jasprit Bumrah, MS Dhoni, and Ben Duckett) against two simulated bots (Mumbai and Chennai).</p>
    <ul>
      <li><strong>Increment Slabs:</strong> Below ₹5 Cr (+₹25 L only), ₹5–6.99 Cr (+₹25 L or +₹50 L), and ₹7 Cr and above (+₹25 L, +₹50 L, or +₹1 Cr).</li>
      <li><strong>Overseas Cap (✈️):</strong> Limited to 2 overseas buys in this 5-lot demo; live rooms enforce 4–11 (Normal IPL) or 4–6 (IPL Legends).</li>
      <li><strong>Highest-Bidder Lock:</strong> When your demo team leads a lot, bid buttons pause until a bot counter-bids or the 15-second timer ends.</li>
      <li><strong>Open Data Notice:</strong> Sample career statistics come from open Cricsheet IPL match data through 2026-05-31; missing entries display as — rather than zero.</li>
    </ul>
    <p>Ready to learn more? Read the <a href="/guides/auction-bidding-strategies" style="color:#F2A623;">Bidding Strategies Guide</a>, <a href="/rules" style="color:#F2A623;">Official Rules</a>, or <a href="/login" style="color:#F2A623;">host a real multiplayer auction room</a>.</p>
  </main>${renderFooter()}`,
})

// 7. /about (mirrors full AboutPage.jsx)
writePage('/about', {
  title: 'About Us - Free Cricket Auction Game Creators | Auction Arena',
  description:
    'Meet the creators behind Auction Arena, an independent free multiplayer cricket auction simulator offering Normal IPL (235 players) and Greatest IPL Players (150 legends).',
  jsonLd: { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Auction Arena', url: `${ORIGIN}/about` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>About Auction Arena — We Built the Auction Your Friends Deserved</h1>
    <p>Auction Arena was born from a simple frustration: planning cricket auctions with friends required spreadsheets, timers, and constant shouting across a room. We wanted a real-time, automated auction platform that anyone could use effortlessly in any browser.</p>
    <h2>Our Mission, Audience &amp; Free Access</h2>
    <ul>
      <li><strong>Our Mission:</strong> Make live auction gaming accessible, fair, and thrilling for every friend group — regardless of technical setup.</li>
      <li><strong>Who We Serve:</strong> Cricket fans, fantasy sports enthusiasts, office leagues, college tournaments, and groups hosting IPL-style player auctions.</li>
      <li><strong>Why Free:</strong> Auction Arena is completely free to use, sustained through voluntary community donations and advertising strictly on eligible public editorial pages.</li>
    </ul>
    <h2>What Is Auction Arena?</h2>
    <p>Auction Arena is an independent, fan-made, free multiplayer auction simulator featuring two live cricket modes: <strong>Normal IPL (235 active players)</strong> and <strong>Greatest IPL Players (150 legends)</strong>. World Football is planned as coming soon. Supplemental IPL career statistics are computed from open <a href="https://cricsheet.org" style="color:#F2A623;">Cricsheet</a> match data (ODC-By / CC-BY-4.0). Not affiliated with IPL, BCCI, or any franchise.</p>
    <p>Powered by a server-side 15-second countdown timer and Socket.IO real-time infrastructure, every participant sees identical timing and bids. After each auction, deterministic v2.0.0 math computes scores, Best Playing XI selections, and 24 special awards while Google Gemini writes post-auction squad commentary. Every currency figure (such as the ₹120 Crore purse) is virtual simulation currency with zero real-world monetary value.</p>
    <h2>Technology Stack</h2>
    <ul>
      <li><strong>AI Analysis:</strong> Google Gemini API — post-auction squad commentary &amp; insights.</li>
      <li><strong>Voice Announcer:</strong> Web Speech API — optional real-time voice announcements during bidding.</li>
      <li><strong>Export:</strong> SheetJS — browser-side Excel (.xlsx) export of squad data.</li>
    </ul>
    <h2>Our Journey</h2>
    <ul>
      <li><strong>Apr 2026:</strong> Launched live multiplayer IPL cricket auctions with a 15-second server countdown timer.</li>
      <li><strong>Jun 2026:</strong> Released Gemini AI squad commentary, browser-side Excel (.xlsx) export, and voice announcements.</li>
      <li><strong>Dec 2026:</strong> Replaced legacy Kabaddi placeholder with Greatest IPL Players (150 Legends), deterministic Analysis Engine v2.0.0 with open Cricsheet stats, and public Guides, Rules &amp; Guest Demo.</li>
    </ul>
    <h2>The Team</h2>
    <ul>
      <li><strong>Subrata Bala — Full-Stack Developer &amp; Co-Founder (Baharagora, Jharkhand):</strong> Built the core auction engine, real-time Socket.IO infrastructure, and backend API powering Auction Arena.</li>
      <li><strong>Mukesh Bala — Frontend Developer &amp; Co-Founder (Baharagora, Jharkhand):</strong> Designed and built the React frontend, live auction UI, real-time bidding animations, and squad analysis dashboard.</li>
    </ul>
    <p><a href="/demo" style="color:#F2A623;">Try Guest Demo</a> · <a href="/how-it-works" style="color:#F2A623;">How It Works</a> · <a href="/contact" style="color:#F2A623;">Contact Us</a></p>
  </main>${renderFooter()}`,
})

// 8. /how-it-works (mirrors all 17 numbered journey stages + screenshots + FAQs)
const HIW_STEPS = [
  ['01', 'Google Sign-In & Profile Setup', 'Click Play Now to complete (1) Google Sign-In via OAuth 2.0 and (2) one-time Profile Setup (display name and avatar). No passwords to store. For zero-login practice, open the isolated Guest Demo at /demo.', null],
  ['02', 'Auction Mode Selection & Create Room', 'From the Dashboard, complete (3) Auction Mode Selection — Normal IPL (235 active players) or Greatest IPL Players (150 Legends) — then open (4) Create Room to configure team count, virtual purse (₹50–₹150 Cr, default ₹120 Cr), squad limit, overseas cap, and player order.', ['/seo-images/auction-arena-create-room.webp', 'Auction Arena Create Room screen displaying purse, squad limit, team count, and overseas cap controls']],
  ['03', 'Invite Friends & Join Room', 'Creating a room generates a unique 6-character room code. (5) Invite Friends by sharing the code or /join?code=XXXXXX link; they open (6) Join Room, enter the code, preview settings, and step in.', ['/seo-images/auction-arena-join-room.webp', 'Auction Arena Join Room screen with 6-character room code input boxes']],
  ['04', 'Lobby, Team Selection & Start Auction', 'Inside the (7) Waiting Lobby, managers handle (8) Team Selection (picking open franchises and toggling Ready). Once ready, the host clicks (9) Start Auction to launch everyone together.', ['/seo-images/auction-arena-team-selection.webp', 'Auction Arena waiting lobby displaying franchise team selection and ready toggles']],
  ['05', 'Live Player Bidding, 15s Timer & Admin Pause', 'During (10) Live Player Bidding, players appear under a shared server-side 15-second countdown with official increment slabs (<₹5 Cr: +₹25L · ₹5–6.99 Cr: +₹25L/+₹50L · ≥₹7 Cr: +₹25L/+₹50L/+₹1 Cr). Host Pause freezes the timer across every device.', ['/seo-images/auction-arena-live-auction.webp', 'Auction Arena live bidding room showing current bid, 15-second countdown timer, and bid increment buttons']],
  ['06', 'Inspect Player Statistics Live', 'Use (11) Player Statistics inside the live card — toggle Last IPL, IPL Career, and T20 Total tabs to compare runs, wickets, strike rate, average, economy, and overseas status (✈️).', ['/seo-images/auction-arena-player-statistics.webp', 'Auction Arena player statistics card showing IPL career, last IPL season, and T20 career figures']],
  ['07', 'End Main Auction, Unsold Selection & Re-Auction', 'When the host confirms (12) End Main Auction (or all lots finish), remaining players move to (13) Unsold Player Selection where each team nominates up to 5 players for (14) Re-Auction under identical 15s timer, purse, and cap rules.', ['/seo-images/auction-arena-unsold-selection-demo.webp', 'Illustrative demo preview of Auction Arena Unsold Selection screen with role filters, 2/5 counter, fictional player names, and initials avatars']],
  ['08', 'Final Squads, Squad Analysis & Results', 'Review every franchise inside (15) Final Squads, then open (16) Squad Analysis & Results. Engine v2.0.0 deterministically calculates role-normalized 0–100 scores, Best Playing XI, capped penalties (max −30), and 24 awards, while Gemini generates commentary only.', ['/seo-images/auction-arena-results.webp', 'Auction Arena deterministic squad analysis results screen showing team rankings and champion banner']],
  ['09', 'Excel Export (.xlsx)', 'Finish with (17) Excel Export — download a formatted .xlsx workbook generated right inside your browser using SheetJS with every team’s purchased players, bid prices, purse spent, and remaining balance.', null],
]
writePage('/how-it-works', {
  title: 'How It Works — Complete Visual Cricket Auction Guide | Auction Arena',
  description:
    'Step-by-step visual walkthrough from profile setup and room creation to live 15-second bidding, re-auction rounds, deterministic AI squad analysis, and Excel export.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'HowTo', name: 'How to Play Auction Arena', url: `${ORIGIN}/how-it-works`, step: HIW_STEPS.map(([num, name, text]) => ({ '@type': 'HowToStep', position: Number(num), name, text })) },
  bodyHtml: `${renderNav()}<main style="max-width:860px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>How Auction Arena Works</h1>
    <p>Every step from Google sign-in and profile setup to final deterministic squad analysis and Excel (.xlsx) export — 17 complete workflow stages across Normal IPL (235 players) and Greatest IPL Players (150 Legends).</p>
    ${HIW_STEPS.map(([num, title, desc, img]) => `<section><h2>Step ${num}: ${esc(title)}</h2><p>${esc(desc)}</p>${img ? `<figure><img src="${esc(img[0])}" alt="${esc(img[1])}" style="width:100%;height:auto;border-radius:12px;" /><figcaption>${esc(img[1])}</figcaption></figure>` : ''}</section>`).join('\n')}
    <h2>Supported Auction Modes</h2>
    <ul>
      <li><strong>Normal IPL:</strong> 235 active players, 2–10 teams, ₹50–₹150 Cr virtual purse (default ₹120 Cr), 10–30 squad size, 4–11 overseas cap.</li>
      <li><strong>Greatest IPL Players:</strong> 150 legends (80 Indian &amp; 70 overseas), 2–8 teams (max 8), 12–16 squad size, 4–6 overseas cap.</li>
      <li><strong>World Football (Coming Soon):</strong> Planned future mode, not yet live.</li>
    </ul>
    <p><a href="/demo" style="color:#F2A623;">Try Guest Demo</a> · <a href="/guides" style="color:#F2A623;">Read Strategy Guides</a> · <a href="/rules" style="color:#F2A623;">Official Rules</a></p>
  </main>${renderFooter()}`,
})

// 9. /contact, /privacy-policy, /terms (strictly excluded from ads via AdSenseRouteGuard)
writePage('/contact', {
  title: 'Contact Us — Support & Feedback | Auction Arena',
  description:
    'Reach the Auction Arena team for support, bug reports, feedback, or privacy inquiries via email, phone, or our contact form. Typical response time: 24–48 hours.',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contact Auction Arena',
    url: `${ORIGIN}/contact`,
    mainEntity: {
      '@type': 'Organization',
      name: 'Auction Arena',
      email: 'support.auctionarena@gmail.com',
      telephone: '+91-9661055227',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Baharagora',
        addressRegion: 'Jharkhand',
        addressCountry: 'IN',
      },
    },
  },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Contact Auction Arena</h1>
    <p>Have a question, found a bug, or want to share feedback? We read every message and typically reply within 24–48 hours on business days.</p>
    <h2>Support Details</h2>
    <ul>
      <li><strong>Email:</strong> <a href="mailto:support.auctionarena@gmail.com" style="color:#F2A623;">support.auctionarena@gmail.com</a></li>
      <li><strong>Phone:</strong> <a href="tel:+919661055227" style="color:#F2A623;">+91 9661055227</a> · +91 9835656896</li>
      <li><strong>Location:</strong> Baharagora, Jharkhand, India</li>
    </ul>
    <p>Use the interactive contact form on this page once loaded, or email us directly for account, gameplay, or privacy requests.</p>
    <p><a href="/help" style="color:#F2A623;">Help Center</a> · <a href="/privacy-policy" style="color:#F2A623;">Privacy Policy</a> · <a href="/terms" style="color:#F2A623;">Terms of Service</a></p>
  </main>${renderFooter()}`,
})

writePage('/privacy-policy', {
  title: 'Privacy Policy | Auction Arena',
  description:
    'Read how Auction Arena collects, uses, and protects Google OAuth profile data, gameplay history, cookies, and Google AdSense advertising preferences.',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Privacy Policy — Auction Arena',
    url: `${ORIGIN}/privacy-policy`,
    dateModified: '2026-12-26',
  },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Privacy Policy</h1>
    <p><strong>Last updated:</strong> December 2026</p>
    <p>Auction Arena (www.auctionarena.org) respects your privacy. This policy explains what information we collect, how we use it, and how you can manage or withdraw cookie consent.</p>
    <h2>1. Information We Collect</h2>
    <ul>
      <li><strong>Account Information:</strong> Display name, username, and email address via Google OAuth sign-in.</li>
      <li><strong>Gameplay Data:</strong> Auction room history, bids placed, team selections, and squad compositions.</li>
      <li><strong>Technical Data:</strong> Browser, device, OS, IP address, and referring URLs used for diagnostics and platform stability.</li>
      <li><strong>Cookies &amp; Storage:</strong> Essential storage for login/preferences, plus optional advertising cookies only with your consent.</li>
    </ul>
    <h2>2. Virtual Currency &amp; No Real Money</h2>
    <p>All purses, bids, and player prices are virtual simulation points with zero real-world monetary value. Voluntary donations are processed exclusively via Razorpay; Auction Arena never stores card or bank details.</p>
    <h2>3. Third-Party Services</h2>
    <p>We do not sell personal information. Limited data is handled by Supabase (database/auth), Google Gemini API (non-personal post-auction squad commentary), Resend (opt-in transactional emails), and Google AdSense (only on eligible public editorial pages after consent).</p>
    <h2>4. Cookies, Google AdSense &amp; Certified CMP</h2>
    <p>Google AdSense scripts are restricted to eligible public editorial pages (Home, Guides, Rules, Help, Changelog, About, How It Works, Gallery) and never load on login, setup, lobby, live auction, re-auction, demo, export, analysis, legal, or contact pages. Where required (including the EEA, UK, and Switzerland), consent is collected and revoked through Google&apos;s certified European regulations CMP using IAB TCF v2.2 signals.</p>
    <h2>5. Data Retention, Children &amp; Security</h2>
    <p>Auction Arena is intended for users aged 13 and above. We use HTTPS, OAuth 2.0, and database row-level security. Deletion requests are processed within 30 days via <a href="mailto:support.auctionarena@gmail.com" style="color:#F2A623;">support.auctionarena@gmail.com</a>.</p>
    <p>Location: Baharagora, Jharkhand, India · Phone: +91 9661055227</p>
  </main>${renderFooter()}`,
})

writePage('/terms', {
  title: 'Terms of Service | Auction Arena',
  description:
    'Terms of Service for Auction Arena covering 13+ eligibility, virtual-only simulation rules, fair play, Cricsheet data attribution, non-affiliation with IPL/BCCI, and advertising.',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Terms of Service — Auction Arena',
    url: `${ORIGIN}/terms`,
    dateModified: '2026-12-26',
  },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Terms of Service</h1>
    <p><strong>Last updated:</strong> December 2026</p>
    <p>By accessing or using Auction Arena (www.auctionarena.org), you agree to these Terms of Service.</p>
    <h2>1. Eligibility &amp; Simulation-Only Platform</h2>
    <p>Users must be at least 13 years old. Auction Arena is strictly a free entertainment simulator: no real money is wagered, won, or lost, and all purses, bids, and player prices are virtual with zero real-world monetary value. This is not a gambling platform.</p>
    <h2>2. Accounts &amp; Fair Play</h2>
    <p>You are responsible for activity under your account. All auction bids resolved by server-side timer logic are final. Exploiting bugs, automating bids, or disrupting rooms is prohibited and may result in account suspension.</p>
    <h2>3. Intellectual Property &amp; Non-Affiliation</h2>
    <p>League and player references are used solely for non-commercial fan simulation and analysis. Supplemental historical IPL stats come from open Cricsheet match data (ODC-By / CC-BY-4.0). Auction Arena is not affiliated with, endorsed by, or sponsored by the IPL, BCCI, or any cricket franchise.</p>
    <h2>4. Advertisements &amp; Voluntary Donations</h2>
    <p>Google AdSense may display ads on eligible public editorial pages with your consent. Voluntary donations processed via Razorpay are non-refundable and confer no gameplay advantage.</p>
    <h2>5. Limitation of Liability &amp; Contact</h2>
    <p>Because Auction Arena is provided free of charge, liability is limited to zero to the maximum extent permitted by law. For questions, contact <a href="mailto:support.auctionarena@gmail.com" style="color:#F2A623;">support.auctionarena@gmail.com</a> (Baharagora, Jharkhand, India).</p>
  </main>${renderFooter()}`,
})

console.log(`[prerender-public] Prerendered homepage (dist/index.html) + ${GUIDES.length + 10} static public HTML pages.`)
