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

const baseHtml = fs.readFileSync(indexPath, 'utf8')

function writePage(routePath, { title, description, bodyHtml, jsonLd }) {
  const canonical = `${ORIGIN}${routePath}`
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
    <a href="/gallery" style="color:#cbd5e1;margin-right:14px;text-decoration:none;">Gallery</a>
    <a href="/changelog" style="color:#cbd5e1;text-decoration:none;">Changelog</a>
  </nav>`

// 1. /guides index
writePage('/guides', {
  title: 'Cricket Auction Guides & Strategy Tutorials | Auction Arena',
  description:
    'Original step-by-step tutorials covering IPL auction hosting, increment slab rules, 15-second timer mechanics, purse strategies, re-auctions, and deterministic AI squad analysis.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Auction Arena Guides', url: `${ORIGIN}/guides` },
  bodyHtml: `${renderNav()}<main style="max-width:960px;margin:0 auto;padding:40px 20px;color:#fff;font-family:sans-serif;line-height:1.7;">
    <h1>Auction Arena Guides &amp; Tutorials</h1>
    <p>Original tutorials written directly from Auction Arena’s live cricket auction engine rules.</p>
    <ul>${GUIDES.map((g) => `<li style="margin-bottom:14px;"><a href="/guides/${g.slug}" style="color:#F2A623;font-weight:600;">${esc(g.title)}</a> — ${esc(g.summary)}</li>`).join('')}</ul>
  </main>`,
})

// 2. /guides/:slug (all 6 articles)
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

  writePage(`/guides/${g.slug}`, {
    title: `${g.title} | Auction Arena Guides`,
    description: g.summary,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.title,
      description: g.summary,
      image: `${ORIGIN}${g.image}`,
      dateModified: '2026-12-25',
      author: { '@type': 'Organization', name: 'Auction Arena' },
      publisher: { '@type': 'Organization', name: 'Auction Arena', url: `${ORIGIN}/` },
      mainEntityOfPage: `${ORIGIN}/guides/${g.slug}`,
    },
    bodyHtml: `${renderNav()}<article style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
      <h1>${esc(g.title)}</h1>
      <p>${esc(g.summary)}</p>
      <img src="${esc(g.image)}" alt="${esc(g.imageAlt)}" style="width:100%;height:auto;border-radius:12px;" />
      ${secHtml}
    </article>`,
  })
}

// 3. /rules, /help, /changelog, /demo, /about, /how-it-works
writePage('/rules', {
  title: 'Official Auction Rules, Bid Slabs & Playing XI Scoring | Auction Arena',
  description:
    'Complete official rulebook for Auction Arena covering bid increment slabs, 15-second timer, overseas limits, re-auctions, Playing XI requirements, penalty caps, and virtual currency policy.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Auction Arena Rules', url: `${ORIGIN}/rules` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Official Auction Arena Rules</h1>
    <h2>Bid Increment Slabs</h2>
    <ul><li>Below ₹5 Cr: +₹25 L only</li><li>₹5 Cr – ₹6.99 Cr: +₹25 L or +₹50 L</li><li>₹7 Cr and above: +₹25 L, +₹50 L, or +₹1 Cr</li></ul>
    <h2>Timer &amp; Fair Play</h2>
    <p>Shared 15-second server countdown timer resets only after a valid accepted bid. Teams cannot outbid themselves. Purse, squad, and overseas limits are enforced server-side.</p>
    <h2>Virtual Currency &amp; Non-Affiliation</h2>
    <p>All purses and prices are 100% virtual simulation points with zero real-world monetary value. Independent fan-made simulator — not affiliated with IPL, BCCI, or any franchise.</p>
  </main>`,
})

writePage('/help', {
  title: 'Help Center & Troubleshooting | Auction Arena',
  description:
    'Get clear answers on creating rooms, joining by code, bid locks, smart reconnection banners, re-auctions, deterministic squad analysis, Excel exports, and privacy.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Auction Arena Help Center', url: `${ORIGIN}/help` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Auction Arena Help Center</h1>
    <p>Answers for hosting rooms, joining with 6-character codes, understanding temporary bid locks, smart reconnection banners, re-auctions, deterministic analysis, and Excel exports.</p>
    <p>Need direct help? Visit <a href="/contact" style="color:#F2A623;">Contact Support</a> or try our <a href="/demo" style="color:#F2A623;">Guest Demo</a>.</p>
  </main>`,
})

writePage('/changelog', {
  title: 'Changelog & Release History | Auction Arena',
  description:
    'Verified update history for Auction Arena including AI Analysis Engine v2.0.0, Greatest IPL Players mode, concurrency protections, and Google Image SEO.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Auction Arena Changelog', url: `${ORIGIN}/changelog` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Auction Arena Changelog</h1>
    <h2>December 25, 2026 — Public SEO &amp; Learning Hub</h2>
    <p>Added /gallery with 27 WebP screenshots &amp; posters, /guides, /rules, /help, /changelog, isolated /demo, route-gated AdSenseRouteGuard, and CookieConsentBanner.</p>
    <h2>December 24, 2026 — AI Analysis Engine v2.0.0</h2>
    <p>Deterministic scoring for Normal IPL (235) and IPL Legends (150), open Cricsheet stats cache, 24 awards, combined −30 penalty cap, and immutable analysis snapshots.</p>
  </main>`,
})

writePage('/demo', {
  title: 'Interactive Guest Demo — Try Cricket Auction Bidding Free | Auction Arena',
  description:
    'Practice Auction Arena bidding increment slabs, 15-second countdown resets, purse management, and overseas limits offline with simulated bots — no login required.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Auction Arena Guest Demo', url: `${ORIGIN}/demo`, applicationCategory: 'GameApplication' },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Interactive Guest Demo</h1>
    <p>Try real Auction Arena bidding increment slabs, 15-second timer resets, purse limits, and overseas caps directly in your browser using simulated bot rivals. Zero login, zero live room connection, zero ads.</p>
  </main>`,
})

writePage('/about', {
  title: 'About Us - Free Cricket Auction Game Creators | Auction Arena',
  description:
    'Meet the creators behind Auction Arena, an independent free multiplayer cricket auction simulator offering Normal IPL (235 players) and Greatest IPL Players (150 legends).',
  jsonLd: { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Auction Arena', url: `${ORIGIN}/about` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>About Auction Arena</h1>
    <p>Independent fan-made multiplayer cricket auction simulator built by Subrata Bala and Mukesh Bala. Two live modes: Normal IPL (235 active players) and Greatest IPL Players (150 legends). Virtual currency only; not affiliated with IPL, BCCI, or any franchise.</p>
  </main>`,
})

writePage('/how-it-works', {
  title: 'How It Works — Complete Visual Cricket Auction Guide | Auction Arena',
  description:
    'Step-by-step visual walkthrough from profile setup and room creation to live 15-second bidding, re-auction rounds, deterministic AI squad analysis, and Excel export.',
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'How Auction Arena Works', url: `${ORIGIN}/how-it-works` },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>How Auction Arena Works</h1>
    <p>Every step from Google sign-in and profile setup to creating a Normal IPL (235 players) or Greatest IPL Players (150 legends) room, joining by 6-character code, selecting franchises, live 15-second bidding, inspecting player statistics, unsold re-auctions, deterministic v2.0.0 squad analysis with Cricsheet data, and browser-side Excel (.xlsx) export.</p>
  </main>`,
})

// 4. /contact, /privacy-policy, /terms (strictly excluded from ads via AdSenseRouteGuard)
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
  </main>`,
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
    dateModified: '2026-12-25',
  },
  bodyHtml: `${renderNav()}<main style="max-width:820px;margin:0 auto;padding:40px 20px;color:#e2e8f0;font-family:sans-serif;line-height:1.75;">
    <h1>Privacy Policy</h1>
    <p><strong>Last updated:</strong> December 2026</p>
    <p>Auction Arena (www.auctionarena.org) respects your privacy. This policy explains what information we collect, how we use it, and how you can manage or withdraw cookie consent.</p>
    <h2>1. Information We Collect</h2>
    <ul>
      <li><strong>Account Information:</strong> Display name, username, and email address via Google OAuth sign-in.</li>
      <li><strong>Gameplay Data:</strong> Auction room history, bids placed, team selections, and squad compositions.</li>
      <li><strong>Technical Data:</strong> Browser, device, OS, IP address, and referring URLs used for platform stability.</li>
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
  </main>`,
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
    dateModified: '2026-12-25',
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
  </main>`,
})

console.log(`[prerender-public] Generated ${GUIDES.length + 10} static public HTML pages.`)
