import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'

const BULB_CLASSES = ['xmas-bulb-red', 'xmas-bulb-gold', 'xmas-bulb-green', 'xmas-bulb-blue']

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 5.7 + 2) % 98}%`,
  size: i % 3 === 0 ? 5 : i % 2 === 0 ? 4 : 3,
  duration: `${9 + (i % 6) * 2.2}s`,
  delay: `${-((i * 1.3) % 11)}s`,
  desktopOnly: i >= 11,
}))

const STARS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + 1.5) % 97}%`,
  top: `${(i * 7.1 + 3) % 58}%`,
  delay: `${(i * 0.45) % 4}s`,
}))

const PAGE_ART_VARIANTS = {
  createRoom: {
    tree: '/christmas/tree-minimal-red.png',
    gift: '/christmas/gift-single-red.png',
    giftTall: true,
  },
  joinOrSetup: {
    tree: '/christmas/tree-white-gold.png',
    gift: '/christmas/gift-stack-trio.png',
    giftTall: true,
  },
  lobby: {
    tree: '/christmas/christmas-tree.png',
    gift: '/christmas/gift-stack-trio.png',
    giftTall: true,
  },
  postAuction: {
    tree: '/christmas/tree-minimal-red.png',
    gift: '/christmas/gift-boxes.png',
    giftTall: false,
  },
  info: {
    tree: '/christmas/tree-white-gold.png',
    gift: '/christmas/gift-single-red.png',
    giftTall: true,
  },
  auction: {
    tree: '/christmas/tree-minimal-red.png',
    gift: '/christmas/gift-single-red.png',
    giftTall: true,
  },
  dashboard: {
    tree: null,
    gift: '/christmas/gift-single-red.png',
    giftTall: true,
  },
}

function getPageArt(pathname) {
  if (pathname === '/' || pathname === '/login') return null
  if (pathname === '/dashboard') return PAGE_ART_VARIANTS.dashboard
  if (pathname === '/create-room') return PAGE_ART_VARIANTS.createRoom
  if (pathname === '/join' || pathname === '/setup') return PAGE_ART_VARIANTS.joinOrSetup
  if (pathname.startsWith('/lobby/')) return PAGE_ART_VARIANTS.lobby
  if (pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')) return PAGE_ART_VARIANTS.auction
  if (
    pathname.startsWith('/unsold/') ||
    pathname.startsWith('/squads/') ||
    pathname.startsWith('/analysis/') ||
    pathname.startsWith('/export/')
  ) {
    return PAGE_ART_VARIANTS.postAuction
  }
  return PAGE_ART_VARIANTS.info
}

export default function ChristmasDecorations({ mode }) {
  const { pathname } = useLocation()
  const isAuctionRoom = pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')
  const pageArt = getPageArt(pathname)
  const showCornerTree = Boolean(pageArt?.tree)
  const showCornerGifts = Boolean(pageArt?.gift)

  const bulbs = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        cls: BULB_CLASSES[i % BULB_CLASSES.length],
        delay: `${(i * 0.23) % 2.4}s`,
      })),
    []
  )

  return (
    <>
      {/* Hanging Christmas Fairy Lights */}
      <div className="xmas-lights-bar" aria-hidden="true">
        <div className="xmas-lights-wire" />
        {bulbs.map((b) => (
          <span
            key={b.id}
            className={`xmas-bulb ${b.cls}`}
            style={{ animationDelay: b.delay }}
          />
        ))}
      </div>

      {/* Night Mode Moonlight Halo & Twinkling Stars */}
      {mode === 'night' && <div className="xmas-moon-glow" aria-hidden="true" />}

      <div className="xmas-sky-layer" aria-hidden="true">
        {mode === 'night' &&
          STARS.map((s) => (
            <span
              key={`st-${s.id}`}
              className="xmas-star"
              style={{
                left: s.left,
                top: s.top,
                animationDelay: s.delay,
              }}
            />
          ))}

        {SNOWFLAKES.map((f) => (
          <span
            key={`sf-${f.id}`}
            className={`xmas-snowflake ${f.desktopOnly ? 'xmas-snowflake-desktop-only' : ''}`}
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>

      {/* Festive Corner Christmas Tree & Gift Boxes (route-varied, click-through) */}
      {showCornerTree && (
        <img
          src={pageArt.tree}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className={`xmas-corner-tree ${isAuctionRoom ? 'xmas-corner-auction' : ''}`}
        />
      )}
      {showCornerGifts && (
        <img
          src={pageArt.gift}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className={`xmas-corner-gifts ${pageArt.giftTall ? 'xmas-corner-gifts-tall' : ''} ${isAuctionRoom ? 'xmas-corner-auction' : ''}`}
        />
      )}
    </>
  )
}
