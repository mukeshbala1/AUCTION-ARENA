// Shared pure helpers for Visual Squad PDF Export & Analysis player cards.
// Zero browser-only dependencies at top level so everything is unit-testable in Node.

export function formatInrPrice(lakhs) {
  const value = Number(lakhs)
  if (!Number.isFinite(value) || value <= 0) return '₹0 L'
  if (value >= 100) return `₹${(value / 100).toFixed(2)} Cr`
  return `₹${Number.isInteger(value) ? value : value.toFixed(0)} L`
}

export function normalizeRoleCode(role) {
  const raw = String(role || '').trim().toLowerCase().replace(/[\s_-]/g, '')
  if (raw === 'batsman' || raw === 'bat' || raw === 'batter') return 'BAT'
  if (raw === 'bowler' || raw === 'bowl') return 'BOWL'
  if (raw === 'allrounder' || raw === 'all' || raw === 'ar') return 'ALL'
  if (raw === 'wicketkeeper' || raw === 'wk' || raw === 'keeper') return 'WK'
  return raw ? raw.slice(0, 4).toUpperCase() : 'PLR'
}

export function getRoleColors(roleCode) {
  switch (roleCode) {
    case 'BAT':
      return { bg: 'rgba(59,130,246,0.18)', border: 'rgba(96,165,250,0.45)', text: '#93C5FD', solidBg: '#1D3557', solidBorder: '#60A5FA' }
    case 'BOWL':
      return { bg: 'rgba(239,68,68,0.18)', border: 'rgba(248,113,113,0.45)', text: '#FCA5A5', solidBg: '#4A1D24', solidBorder: '#F87171' }
    case 'ALL':
      return { bg: 'rgba(76,175,125,0.18)', border: 'rgba(109,207,160,0.45)', text: '#6DCFA0', solidBg: '#143B2B', solidBorder: '#4CAF7D' }
    case 'WK':
      return { bg: 'rgba(242,166,35,0.2)', border: 'rgba(242,166,35,0.5)', text: '#F7C96A', solidBg: '#423010', solidBorder: '#F2A623' }
    default:
      return { bg: 'rgba(148,163,184,0.18)', border: 'rgba(148,163,184,0.4)', text: '#CBD5E1', solidBg: '#252B3B', solidBorder: '#94A3B8' }
  }
}

export function computeSquadGrid(playerCount) {
  const n = Math.max(0, Math.floor(Number(playerCount) || 0))
  if (n <= 1) return { cols: 1, rows: 1 }
  if (n === 2) return { cols: 2, rows: 1 }
  if (n === 3) return { cols: 3, rows: 1 }
  if (n === 4) return { cols: 4, rows: 1 }
  if (n === 5) return { cols: 5, rows: 1 }
  if (n === 6) return { cols: 3, rows: 2 }
  if (n <= 8) return { cols: 4, rows: 2 }
  if (n <= 10) return { cols: 5, rows: 2 }
  if (n <= 12) return { cols: 4, rows: 3 }
  if (n <= 15) return { cols: 5, rows: 3 }
  if (n <= 20) return { cols: 5, rows: 4 }
  if (n <= 25) return { cols: 5, rows: 5 }
  const cols = 6
  return { cols, rows: Math.ceil(n / cols) }
}

export function sanitizePdfFilenamePart(raw, fallback = 'Team') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)
  return cleaned || fallback
}

export function buildAllTeamsPdfFilename(roomCode) {
  const code = sanitizePdfFilenamePart(String(roomCode || '').toUpperCase(), 'ROOM')
  return `AuctionArena_AllTeams_${code}.pdf`
}

export function buildMyTeamPdfFilename(teamName, roomCode) {
  const team = sanitizePdfFilenamePart(teamName, 'MyTeam')
  const code = sanitizePdfFilenamePart(String(roomCode || '').toUpperCase(), 'ROOM')
  return `AuctionArena_${team}_${code}.pdf`
}

export function cleanImageUrl(rawUrl) {
  const raw = String(rawUrl || '').trim().replace(/\$0$/, '')
  if (!raw) return ''
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    return parsed.href
  } catch {
    return ''
  }
}

export function getImageCandidates(rawUrl) {
  const primary = cleanImageUrl(rawUrl)
  if (!primary) return []
  const candidates = []
  try {
    const parsed = new URL(primary)
    // For DDG-wrapped URLs, keep the inner origin CDN as a clean CORS fallback (never modifies DB/CSV URLs).
    if (parsed.hostname.includes('duckduckgo.com') && parsed.searchParams.get('u')) {
      const inner = cleanImageUrl(parsed.searchParams.get('u'))
      if (inner && inner !== primary) candidates.push(inner)
    }
  } catch {
    // ignore malformed URL
  }
  if (!candidates.includes(primary)) candidates.push(primary)
  return candidates
}

function normalizeNameKey(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

export function buildPlayerPhotoMap(players = []) {
  const byId = new Map()
  const byNameRole = new Map()
  for (const p of players) {
    if (!p) continue
    const url = cleanImageUrl(p.photo_url)
    if (!url) continue
    if (p.id && !byId.has(String(p.id))) {
      byId.set(String(p.id), url)
    }
    const nameKey = normalizeNameKey(p.name)
    const roleCode = normalizeRoleCode(p.role)
    if (nameKey) {
      const nrKey = `${nameKey}::${roleCode}`
      if (!byNameRole.has(nrKey)) byNameRole.set(nrKey, url)
    }
  }
  return { byId, byNameRole }
}

export function resolvePlayerPhoto(player, photoMap) {
  if (!player) return ''
  const direct = cleanImageUrl(player.photo_url)
  if (direct) return direct
  if (!photoMap) return ''
  if (player.id && photoMap.byId?.has(String(player.id))) {
    return photoMap.byId.get(String(player.id))
  }
  const nameKey = normalizeNameKey(player.name)
  const roleCode = normalizeRoleCode(player.role)
  if (nameKey && photoMap.byNameRole?.has(`${nameKey}::${roleCode}`)) {
    return photoMap.byNameRole.get(`${nameKey}::${roleCode}`)
  }
  return ''
}

// ── Minimal Pure-JS Binary PDF 1.4 Writer (A4 Landscape, 1 JPEG XObject per page) ──
// Zero external dependencies, exact xref byte offsets, guaranteed 1 page per team.
export function assemblePdfFromJpegPages(pages) {
  const A4_LANDSCAPE_W = 841.89
  const A4_LANDSCAPE_H = 595.28
  const encoder = new TextEncoder()
  const chunks = []
  let byteLength = 0
  const offsets = [0] // index 0 reserved for free object 0

  const pushBytes = (arr) => {
    chunks.push(arr)
    byteLength += arr.byteLength
  }
  const pushStr = (s) => pushBytes(encoder.encode(s))

  const startObj = (id) => {
    offsets[id] = byteLength
    pushStr(`${id} 0 obj\n`)
  }
  const endObj = () => pushStr('\nendobj\n')

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  // Object layout:
  // 1 = Catalog, 2 = Pages
  // For page i (0..n-1): imgId = 3 + i*3, contentId = 4 + i*3, pageId = 5 + i*3
  const pageIds = pages.map((_, i) => 5 + i * 3)

  startObj(1)
  pushStr('<< /Type /Catalog /Pages 2 0 R >>')
  endObj()

  startObj(2)
  pushStr(`<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`)
  endObj()

  pages.forEach((page, i) => {
    const imgId = 3 + i * 3
    const contentId = 4 + i * 3
    const pageId = 5 + i * 3
    const jpeg = page.jpegBytes instanceof Uint8Array ? page.jpegBytes : new Uint8Array(page.jpegBytes)

    startObj(imgId)
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.byteLength} >>\nstream\n`
    )
    pushBytes(jpeg)
    pushStr('\nendstream')
    endObj()

    const stream = `q\n${A4_LANDSCAPE_W.toFixed(2)} 0 0 ${A4_LANDSCAPE_H.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`
    const streamBytes = encoder.encode(stream)

    startObj(contentId)
    pushStr(`<< /Length ${streamBytes.byteLength} >>\nstream\n`)
    pushBytes(streamBytes)
    pushStr('endstream')
    endObj()

    startObj(pageId)
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_LANDSCAPE_W.toFixed(2)} ${A4_LANDSCAPE_H.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    )
    endObj()
  })

  const totalObjs = offsets.length
  const xrefOffset = byteLength
  pushStr(`xref\n0 ${totalObjs}\n`)
  pushStr('0000000000 65535 f \n')
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  )

  const out = new Uint8Array(byteLength)
  let pos = 0
  for (const chunk of chunks) {
    out.set(chunk, pos)
    pos += chunk.byteLength
  }
  return out
}
