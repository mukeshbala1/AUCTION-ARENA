import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { GALLERY_URL, SEO_GALLERY_IMAGES, SITE_ORIGIN } from '../src/data/seoGalleryImages.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../dist')
const indexPath = path.join(distDir, 'index.html')

if (!fs.existsSync(indexPath)) {
  console.error('[prerender-gallery] dist/index.html not found — run vite build first.')
  process.exit(1)
}

const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const baseHtml = fs.readFileSync(indexPath, 'utf8')
const PAGE_TITLE = 'Gallery — Auction Arena Live Screenshots & Milestones'
const PAGE_DESC =
  'Explore original Auction Arena artwork, live IPL auction screenshots, re-auction rounds, player statistics, squad analysis, mobile interface, and historical milestones (9,214 users / 12,110 rooms as of Dec 2026).'

const jsonLd = {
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
}

const galleryFigures = SEO_GALLERY_IMAGES.map(
  (img) => `      <figure style="margin:0;background:#13131f;border:1px solid rgba(255,255,255,0.09);border-radius:16px;overflow:hidden;">
        <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.alt)}" width="${img.width}" height="${img.height}" loading="${img.featured ? 'eager' : 'lazy'}" style="width:100%;height:auto;display:block;" />
        <figcaption style="padding:14px;">
          <h2 style="margin:0 0 6px;font-size:18px;color:#F2A623;">${escapeHtml(img.title)}</h2>
          <p style="margin:0;font-size:13px;color:#cbd5e1;line-height:1.5;">${escapeHtml(img.caption)}</p>
        </figcaption>
      </figure>`
).join('\n')

const prerenderBody = `  <main style="max-width:1152px;margin:0 auto;padding:48px 20px;font-family:system-ui,-apple-system,sans-serif;color:#fff;background:#07070e;">
    <header style="text-align:center;margin-bottom:36px;">
      <p style="color:#F2A623;font-size:12px;letter-spacing:3px;text-transform:uppercase;margin:0 0 8px;">Auction Arena Showcase</p>
      <h1 style="font-size:40px;margin:0 0 12px;">Platform Gallery &amp; Milestones</h1>
      <p style="color:#9ca3af;max-width:680px;margin:0 auto;line-height:1.6;">${escapeHtml(PAGE_DESC)}</p>
    </header>
    <section aria-label="Auction Arena image gallery" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px;">
${galleryFigures}
    </section>
  </main>`

let html = baseHtml
  .replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(PAGE_TITLE)}</title>`)
  .replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(PAGE_DESC)}" />`
  )
  .replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${GALLERY_URL}" />`
  )
  .replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(PAGE_TITLE)}" />`
  )
  .replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(PAGE_DESC)}" />`
  )
  .replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${GALLERY_URL}" />`
  )
  .replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${SITE_ORIGIN}/seo-images/auction-arena-milestone-12110-rooms.webp" />`
  )

// Ensure canonical exists if baseHtml didn't already include one
if (!/<link\s+rel="canonical"/i.test(html)) {
  html = html.replace('</head>', `  <link rel="canonical" href="${GALLERY_URL}" />\n</head>`)
}

html = html.replace(
  '</head>',
  `  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n</head>`
)

html = html.replace('<div id="root"></div>', `<div id="root">\n${prerenderBody}\n  </div>`)

const outDir = path.join(distDir, 'gallery')
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
console.log(`[prerender-gallery] Generated dist/gallery/index.html with ${SEO_GALLERY_IMAGES.length} crawlable images & ImageObject JSON-LD.`)
