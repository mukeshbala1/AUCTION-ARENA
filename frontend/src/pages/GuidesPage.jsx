import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import PublicShell, { usePageSeo } from '../components/PublicShell'
import { GUIDES, getGuideBySlug } from '../data/guidesData'

export default function GuidesPage() {
  const { slug } = useParams()
  const guide = slug ? getGuideBySlug(slug) : null

  const seo = useMemo(() => {
    if (guide) {
      const canonical = `https://www.auctionarena.org/guides/${guide.slug}`
      return {
        title: `${guide.title} | Auction Arena Guides`,
        description: guide.summary,
        canonical,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: guide.title,
          description: guide.summary,
          image: `https://www.auctionarena.org${guide.image}`,
          dateModified: '2026-12-25',
          author: { '@type': 'Organization', name: 'Auction Arena' },
          publisher: { '@type': 'Organization', name: 'Auction Arena', url: 'https://www.auctionarena.org/' },
          mainEntityOfPage: canonical,
        },
      }
    }
    return {
      title: 'Cricket Auction Guides & Strategy Tutorials | Auction Arena',
      description:
        'Original step-by-step tutorials covering IPL auction hosting, increment slab rules, 15-second timer mechanics, purse strategies, re-auctions, and deterministic AI squad analysis.',
      canonical: 'https://www.auctionarena.org/guides',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Auction Arena Guides',
        url: 'https://www.auctionarena.org/guides',
      },
    }
  }, [guide])

  usePageSeo(seo)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [slug])

  if (slug && !guide) {
    return (
      <PublicShell active="guides">
        <div className="text-center py-16">
          <h1 className="font-bebas text-4xl tracking-[2px] text-gold mb-3">Guide Not Found</h1>
          <p className="text-muted text-sm mb-6">The guide you requested does not exist or may have moved.</p>
          <Link to="/guides" className="btn-gold no-underline">Browse All Guides</Link>
        </div>
      </PublicShell>
    )
  }

  if (guide) {
    const others = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3)
    return (
      <PublicShell active="guides">
        <article className="max-w-3xl mx-auto">
          <nav aria-label="Breadcrumb" className="text-xs text-muted mb-5 flex flex-wrap gap-1.5">
            <Link to="/" className="hover:text-white no-underline text-muted">Home</Link>
            <span>/</span>
            <Link to="/guides" className="hover:text-white no-underline text-muted">Guides</Link>
            <span>/</span>
            <span className="text-gold">{guide.shortTitle}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[1.5px] mb-3">
            <span className="px-2.5 py-1 rounded-full text-gold font-semibold" style={{ background: 'rgba(242,166,35,0.12)', border: '0.5px solid rgba(242,166,35,0.35)' }}>
              {guide.category}
            </span>
            <span className="text-muted">{guide.readTime}</span>
            <span className="text-muted">Updated {guide.updated}</span>
          </div>

          <h1 className="font-sans font-bold text-3xl sm:text-4xl text-white leading-tight mb-4">
            {guide.title}
          </h1>
          <p className="text-slate-300 text-base leading-relaxed mb-7">{guide.summary}</p>

          <figure className="rounded-2xl overflow-hidden mb-9" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.1)' }}>
            <img src={guide.image} alt={guide.imageAlt} className="w-full aspect-video object-cover" loading="eager" />
            <figcaption className="px-4 py-2.5 text-[11px] text-muted">{guide.imageAlt}</figcaption>
          </figure>

          <div className="space-y-8">
            {guide.sections.map((sec) => (
              <section key={sec.heading}>
                <h2 className="font-bebas text-2xl sm:text-3xl tracking-[1.5px] text-gold mb-3">{sec.heading}</h2>
                {sec.paragraphs?.map((p, idx) => (
                  <p key={idx} className="text-slate-300 text-sm sm:text-[15px] leading-[1.8] mb-3">{p}</p>
                ))}
                {sec.image && (
                  <figure className="rounded-2xl overflow-hidden my-5" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.1)' }}>
                    <img src={sec.image} alt={sec.imageAlt || sec.heading} className="w-full aspect-video object-cover block" loading="lazy" decoding="async" />
                    {sec.imageAlt && <figcaption className="px-4 py-2 text-[11px] text-muted">{sec.imageAlt}</figcaption>}
                  </figure>
                )}
                {sec.bullets && (
                  <ul className="list-disc pl-6 space-y-2 text-slate-300 text-sm leading-relaxed mt-2">
                    {sec.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
                {sec.table && (
                  <div className="overflow-x-auto mt-4 rounded-xl" style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}>
                    <table className="w-full text-left text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr style={{ background: 'rgba(242,166,35,0.1)' }}>
                          {sec.table.headers.map((h) => (
                            <th key={h} className="px-4 py-3 text-gold font-semibold uppercase text-[11px] tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sec.table.rows.map((row, ri) => (
                          <tr key={ri} style={{ borderTop: '0.5px solid rgba(255,255,255,0.07)', background: ri % 2 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                            {row.map((cell, ci) => (
                              <td key={ci} className="px-4 py-3 text-slate-200">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>

          <div className="mt-10 p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4" style={{ background: 'rgba(242,166,35,0.08)', border: '0.5px solid rgba(242,166,35,0.3)' }}>
            <div>
              <div className="font-bebas text-2xl tracking-[1.5px] text-gold">Try These Rules Live — No Login Required</div>
              <p className="text-xs text-slate-300">Practice bidding increments, timer resets, and purse planning in our isolated Guest Demo.</p>
            </div>
            <Link to="/demo" className="btn-gold no-underline whitespace-nowrap text-xs">Launch Guest Demo →</Link>
          </div>

          <section className="mt-12">
            <h2 className="font-bebas text-2xl tracking-[2px] mb-4">More Guides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {others.map((o) => (
                <Link key={o.slug} to={`/guides/${o.slug}`} className="rounded-xl p-4 no-underline transition-colors hover:border-[#F2A623]/40" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.08)' }}>
                  <div className="text-[10px] uppercase tracking-wider text-gold mb-1">{o.category}</div>
                  <div className="text-sm font-semibold text-white leading-snug mb-1">{o.shortTitle}</div>
                  <div className="text-[11px] text-muted">{o.readTime}</div>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </PublicShell>
    )
  }

  return (
    <PublicShell active="guides">
      <header className="text-center max-w-3xl mx-auto mb-10">
        <div className="text-[11px] uppercase tracking-[3px] text-gold mb-2">Auction Arena Knowledge Hub</div>
        <h1 className="font-bebas text-4xl sm:text-6xl tracking-[3px] mb-3">
          Auction <span className="text-gold">Guides</span> &amp; Tutorials
        </h1>
        <p className="text-muted text-sm sm:text-base leading-relaxed">
          Original, practical guides written directly from Auction Arena’s actual engine rules — learn how to host live rooms, master increment slabs, manage your virtual purse, run re-auctions, and interpret deterministic squad rankings.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {GUIDES.map((g) => (
          <Link
            key={g.slug}
            to={`/guides/${g.slug}`}
            className="rounded-2xl overflow-hidden flex flex-col no-underline transition-transform hover:-translate-y-0.5"
            style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}
          >
            <img src={g.image} alt={g.imageAlt} className="w-full aspect-video object-cover" loading="lazy" />
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider mb-2">
                <span className="text-gold font-semibold">{g.category}</span>
                <span className="text-muted">{g.readTime}</span>
              </div>
              <h2 className="font-bebas text-xl tracking-[1.2px] text-white leading-snug mb-2">{g.title}</h2>
              <p className="text-muted text-xs leading-relaxed flex-1">{g.summary}</p>
              <div className="mt-4 text-xs font-semibold text-gold">Read Guide →</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/demo" className="rounded-xl p-5 no-underline" style={{ background: 'rgba(242,166,35,0.08)', border: '0.5px solid rgba(242,166,35,0.3)' }}>
          <div className="font-bebas text-2xl text-gold mb-1">Interactive Demo</div>
          <p className="text-xs text-slate-300">Practice live bidding with simulated bots without signing in.</p>
        </Link>
        <Link to="/rules" className="rounded-xl p-5 no-underline" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.08)' }}>
          <div className="font-bebas text-2xl text-white mb-1">Official Rules</div>
          <p className="text-xs text-muted">Full reference for slabs, caps, Playing XI checks, and penalties.</p>
        </Link>
        <Link to="/help" className="rounded-xl p-5 no-underline" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.08)' }}>
          <div className="font-bebas text-2xl text-white mb-1">Help Center</div>
          <p className="text-xs text-muted">Fast troubleshooting for room codes, sync, timers, and exports.</p>
        </Link>
      </div>
    </PublicShell>
  )
}
