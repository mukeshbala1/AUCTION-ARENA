import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'
import { openCookieSettings } from '../components/CookieConsentBanner'
import { GALLERY_URL, SEO_GALLERY_IMAGES, SITE_ORIGIN } from '../data/seoGalleryImages'

const PAGE_TITLE = 'Gallery — Auction Arena Live Screenshots & Milestones'
const PAGE_DESC =
  'Explore original Auction Arena artwork, live IPL auction screenshots, re-auction rounds, player statistics, squad analysis, mobile interface, and historical milestones (9,214 users / 12,110 rooms as of Dec 2026).'

export default function GalleryPage() {
  const [selected, setSelected] = useState(null)
  const [activeCategory, setActiveCategory] = useState('All')

  const categories = ['All', 'Milestones', 'Artwork', 'Day Mode', 'Night Mode']
  const filtered = activeCategory === 'All'
    ? SEO_GALLERY_IMAGES
    : SEO_GALLERY_IMAGES.filter((img) => img.category === activeCategory)

  useEffect(() => {
    const prevTitle = document.title
    document.title = PAGE_TITLE

    const ensureMeta = (selector, attr, name, content) => {
      let el = document.head.querySelector(selector)
      const created = !el
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, name)
        document.head.appendChild(el)
      }
      const prev = el.getAttribute('content')
      el.setAttribute('content', content)
      return () => {
        if (created) el.remove()
        else if (prev !== null) el.setAttribute('content', prev)
      }
    }

    const restoreDesc = ensureMeta('meta[name="description"]', 'name', 'description', PAGE_DESC)
    const restoreOgTitle = ensureMeta('meta[property="og:title"]', 'property', 'og:title', PAGE_TITLE)
    const restoreOgDesc = ensureMeta('meta[property="og:description"]', 'property', 'og:description', PAGE_DESC)
    const restoreOgUrl = ensureMeta('meta[property="og:url"]', 'property', 'og:url', GALLERY_URL)

    let canonical = document.head.querySelector('link[rel="canonical"]')
    const createdCanonical = !canonical
    const prevHref = canonical?.getAttribute('href')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.setAttribute('rel', 'canonical')
      document.head.appendChild(canonical)
    }
    canonical.setAttribute('href', GALLERY_URL)

    const schemaId = 'gallery-imageobject-jsonld'
    let ld = document.getElementById(schemaId)
    if (!ld) {
      ld = document.createElement('script')
      ld.type = 'application/ld+json'
      ld.id = schemaId
      document.head.appendChild(ld)
    }
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ImageGallery',
      name: PAGE_TITLE,
      description: PAGE_DESC,
      url: GALLERY_URL,
      publisher: {
        '@type': 'Organization',
        name: 'Auction Arena',
        url: SITE_ORIGIN,
      },
      associatedMedia: SEO_GALLERY_IMAGES.map((img) => ({
        '@type': 'ImageObject',
        name: img.title,
        caption: img.caption,
        description: img.alt,
        contentUrl: img.url,
        url: GALLERY_URL,
        width: img.width,
        height: img.height,
        encodingFormat: 'image/webp',
      })),
    })

    return () => {
      document.title = prevTitle
      restoreDesc()
      restoreOgTitle()
      restoreOgDesc()
      restoreOgUrl()
      if (createdCanonical) canonical.remove()
      else if (prevHref !== undefined && prevHref !== null) canonical.setAttribute('href', prevHref)
      document.getElementById(schemaId)?.remove()
    }
  }, [])

  useEffect(() => {
    if (!selected) return
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  return (
    <div className="min-h-screen bg-bg text-white overflow-x-hidden">
      <nav
        className="sticky top-0 z-40 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3"
        style={{ background: 'rgba(7,7,14,0.88)', backdropFilter: 'blur(20px)', borderBottom: '0.5px solid rgba(255,255,255,0.08)' }}
      >
        <Link to="/" className="font-bebas text-xl sm:text-2xl tracking-[3px] text-gold inline-flex items-center no-underline whitespace-nowrap">
          <ChristmasLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span>
        </Link>
        <div className="flex items-center gap-3 sm:gap-5 text-xs sm:text-sm">
          <Link to="/" className="text-muted hover:text-gold transition-colors no-underline whitespace-nowrap">← Home</Link>
          <Link to="/how-it-works" className="hidden sm:inline text-muted hover:text-white transition-colors no-underline whitespace-nowrap">How It Works</Link>
          <Link to="/login" className="btn-gold text-xs no-underline whitespace-nowrap" style={{ padding: '0.45rem 0.9rem' }}>Play Now</Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <header className="text-center max-w-3xl mx-auto mb-10">
          <div className="text-[11px] uppercase tracking-[3px] text-gold mb-2">Auction Arena Showcase</div>
          <h1 className="font-bebas text-4xl sm:text-6xl tracking-[3px] mb-3">
            Platform <span className="text-gold">Gallery</span> &amp; Milestones
          </h1>
          <p className="text-muted text-sm sm:text-base leading-relaxed">
            Explore genuine screenshots from our multiplayer cricket auction platform — including live bidding, re-auction rounds, player statistics, AI squad analysis, mobile bidding, and our growing community milestones.
          </p>
        </header>

        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {categories.map((cat) => {
            const active = activeCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
                style={{
                  background: active ? 'rgba(242,166,35,0.18)' : 'rgba(255,255,255,0.04)',
                  border: active ? '0.5px solid rgba(242,166,35,0.55)' : '0.5px solid rgba(255,255,255,0.1)',
                  color: active ? '#F2A623' : '#9ca3af',
                }}
              >
                {cat}
              </button>
            )
          })}
        </div>

        <section aria-label="Auction Arena image gallery" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((img) => {
            const isMobileShot = img.id.startsWith('mobile-interface')
            return (
              <figure
                key={img.id}
                className={`rounded-2xl overflow-hidden flex flex-col ${img.featured ? 'md:col-span-1 lg:col-span-1' : ''}`}
                style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}
              >
                <button
                  type="button"
                  onClick={() => setSelected(img)}
                  className="block w-full text-left overflow-hidden cursor-zoom-in focus:outline-none"
                  style={{ background: 'rgba(0,0,0,0.35)' }}
                  aria-label={`Open full preview of ${img.title}`}
                >
                  <img
                    src={img.src}
                    alt={img.alt}
                    width={img.width}
                    height={img.height}
                    loading={img.featured ? 'eager' : 'lazy'}
                    decoding="async"
                    className={`w-full transition-transform duration-300 hover:scale-[1.03] ${
                      isMobileShot ? 'h-64 object-contain p-2' : 'aspect-video object-cover'
                    }`}
                  />
                </button>
                <figcaption className="p-4 flex-1 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[2px] text-gold font-semibold">{img.category}</span>
                    <span className="text-[10px] font-mono text-muted">{img.width}×{img.height}</span>
                  </div>
                  <h2 className="font-bebas text-xl tracking-[1.5px] leading-tight">{img.title}</h2>
                  <p className="text-muted text-xs leading-relaxed">{img.caption}</p>
                </figcaption>
              </figure>
            )
          })}
        </section>

        <div className="mt-12 text-center">
          <p className="text-muted text-sm mb-4">Ready to host your own live IPL or IPL Legends auction with friends?</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/login" className="btn-gold no-underline">Start Free Auction</Link>
            <Link to="/about" className="btn-outline no-underline">About Auction Arena</Link>
          </div>
        </div>
      </main>

      <footer className="border-t px-6 py-8 text-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
        <div className="flex flex-wrap justify-center gap-5 text-xs text-muted mb-3">
          <Link to="/" className="hover:text-white no-underline text-muted">Home</Link>
          <Link to="/about" className="hover:text-white no-underline text-muted">About</Link>
          <Link to="/how-it-works" className="hover:text-white no-underline text-muted">How It Works</Link>
          <Link to="/gallery" className="text-gold no-underline">Gallery</Link>
          <Link to="/contact" className="hover:text-white no-underline text-muted">Contact</Link>
          <Link to="/privacy-policy" className="hover:text-white no-underline text-muted">Privacy</Link>
          <Link to="/terms" className="hover:text-white no-underline text-muted">Terms</Link>
          <button
            type="button"
            onClick={openCookieSettings}
            className="hover:text-white bg-transparent border-0 p-0 cursor-pointer text-xs text-muted"
          >
            Cookie Settings
          </button>
        </div>
        <p className="text-[11px] text-muted">© 2026 Auction Arena · All rights reserved</p>
      </footer>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(5,5,12,0.92)', backdropFilter: 'blur(8px)' }}
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
        >
          <div className="max-w-5xl w-full rounded-2xl overflow-hidden" style={{ background: '#11111c', border: '0.5px solid rgba(242,166,35,0.35)' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.08)' }}>
              <div>
                <div className="font-bebas text-xl tracking-[2px] text-gold">{selected.title}</div>
                <div className="text-[11px] text-muted">{selected.caption}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-muted hover:text-white text-xl leading-none px-2 py-1"
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <div className="p-3 flex items-center justify-center bg-black/50 max-h-[80vh] overflow-auto">
              <img
                src={selected.src}
                alt={selected.alt}
                width={selected.width}
                height={selected.height}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
