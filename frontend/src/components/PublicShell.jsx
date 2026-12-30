import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import NewYearLogoAccent from './newyear/NewYearLogoAccent'
import { openCookieSettings } from './CookieConsentBanner'

export function usePageSeo({ title, description, canonical, jsonLd }) {
  useEffect(() => {
    const prevTitle = document.title
    document.title = title

    const setMeta = (selector, attr, key, value) => {
      let el = document.head.querySelector(selector)
      const created = !el
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      const prev = el.getAttribute('content')
      el.setAttribute('content', value)
      return () => {
        if (created) el.remove()
        else if (prev !== null) el.setAttribute('content', prev)
      }
    }

    const cleanups = [
      setMeta('meta[name="description"]', 'name', 'description', description),
      setMeta('meta[property="og:title"]', 'property', 'og:title', title),
      setMeta('meta[property="og:description"]', 'property', 'og:description', description),
      setMeta('meta[property="og:url"]', 'property', 'og:url', canonical),
    ]

    let link = document.head.querySelector('link[rel="canonical"]')
    const createdLink = !link
    const prevHref = link?.getAttribute('href')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonical)

    let ld = null
    if (jsonLd) {
      ld = document.createElement('script')
      ld.type = 'application/ld+json'
      ld.id = 'aa-page-jsonld'
      document.getElementById(ld.id)?.remove()
      ld.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(ld)
    }

    return () => {
      document.title = prevTitle
      cleanups.forEach((fn) => fn())
      if (createdLink) link.remove()
      else if (prevHref) link.setAttribute('href', prevHref)
      if (ld) ld.remove()
    }
  }, [title, description, canonical, jsonLd])
}

export default function PublicShell({ children, active = '' }) {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])

  const navLinks = [
    { to: '/demo', label: 'Demo', key: 'demo' },
    { to: '/guides', label: 'Guides', key: 'guides' },
    { to: '/rules', label: 'Rules', key: 'rules' },
    { to: '/help', label: 'Help', key: 'help' },
    { to: '/gallery', label: 'Gallery', key: 'gallery' },
  ]

  return (
    <div className="min-h-screen bg-bg text-white flex flex-col overflow-x-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#F2A623] focus:text-black focus:font-bold"
      >
        Skip to main content
      </a>

      <nav
        aria-label="Primary navigation"
        className="sticky top-0 z-40 px-3 sm:px-8 py-3 sm:py-3.5 flex items-center justify-between gap-2"
        style={{ background: 'rgba(7,7,14,0.9)', backdropFilter: 'blur(20px)', borderBottom: '0.5px solid rgba(255,255,255,0.08)' }}
      >
        <Link to="/" className="font-bebas text-base sm:text-2xl tracking-[1.5px] sm:tracking-[3px] text-gold inline-flex items-center no-underline whitespace-nowrap shrink-0">
          <NewYearLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span>
        </Link>

        <div className="hidden md:flex items-center gap-5 text-xs font-medium">
          {navLinks.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className="no-underline transition-colors whitespace-nowrap"
              style={{ color: active === item.key ? '#F2A623' : '#9ca3af' }}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link to="/demo" className="hidden sm:inline-flex md:hidden text-xs text-gold no-underline px-2 py-1 whitespace-nowrap">Demo</Link>
          <Link to="/login" className="btn-gold text-[11px] sm:text-xs no-underline whitespace-nowrap" style={{ padding: '0.42rem 0.85rem' }}>Play Now</Link>
        </div>
      </nav>

      <main id="main-content" className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
        {children}
      </main>

      <footer className="border-t px-4 sm:px-8 py-8 mt-10" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(0,0,0,0.2)' }}>
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center gap-4">
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs">
            <Link to="/" className="text-muted hover:text-white no-underline">Home</Link>
            <Link to="/demo" className="text-muted hover:text-white no-underline">Guest Demo</Link>
            <Link to="/guides" className="text-muted hover:text-white no-underline">Guides</Link>
            <Link to="/rules" className="text-muted hover:text-white no-underline">Rules</Link>
            <Link to="/help" className="text-muted hover:text-white no-underline">Help Center</Link>
            <Link to="/changelog" className="text-muted hover:text-white no-underline">Changelog</Link>
            <Link to="/gallery" className="text-muted hover:text-white no-underline">Gallery</Link>
            <Link to="/about" className="text-muted hover:text-white no-underline">About</Link>
            <Link to="/how-it-works" className="text-muted hover:text-white no-underline">How It Works</Link>
            <Link to="/privacy-policy" className="text-muted hover:text-white no-underline">Privacy</Link>
            <Link to="/terms" className="text-muted hover:text-white no-underline">Terms</Link>
            <Link to="/contact" className="text-muted hover:text-white no-underline">Contact</Link>
            <button
              type="button"
              onClick={openCookieSettings}
              className="text-muted hover:text-white bg-transparent border-0 p-0 cursor-pointer text-xs"
            >
              Cookie Settings
            </button>
          </div>
          <p className="text-[11px] text-muted max-w-2xl leading-relaxed">
            © 2026 Auction Arena · Independent fan-made cricket auction simulator. Virtual currency only — no real-money wagering, gambling, or cash prizes. Not affiliated with IPL, BCCI, or any franchise.
          </p>
        </div>
      </footer>
    </div>
  )
}
