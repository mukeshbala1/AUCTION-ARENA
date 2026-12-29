// Centralized player image resolver shared across ALL 8 Auction Arena views:
// Auction, Re-Auction, Final Squads, Export Preview, My Team PDF, All Teams PDF,
// Dream Playing XI, and Individual Best Playing XI.
// Zero browser-only dependencies at top level so everything is unit-testable in Node.

export const MIN_VALID_IMAGE_PX = 40

// Verified ID-keyed overrides for permanently dead upstream database URLs (never modifies DB/CSV).
// Shivam Dube: documents.bcci.tv/resizedimageskirti/11089_compress.png returns HTTP 403/400.
// Replacement: Wikimedia Commons CC BY-SA 4.0 (author: Dee03, https://commons.wikimedia.org/wiki/File:Shivam_Dube.jpg).
export const VERIFIED_PLAYER_PHOTO_OVERRIDES = Object.freeze({
  '932570f5-c7ef-4d94-a8ce-1a352063408a': 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Shivam_Dube.jpg',
})

// Normalized name::role fallback override for legacy snapshots missing player IDs.
const VERIFIED_NAME_ROLE_PHOTO_OVERRIDES = Object.freeze({
  'shivam dube::ALL': 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Shivam_Dube.jpg',
})

// Verified Creative Commons attributions required when rendering or exporting Wikimedia Commons photos.
export const PHOTO_ATTRIBUTIONS = Object.freeze([
  Object.freeze({
    id: '932570f5-c7ef-4d94-a8ce-1a352063408a',
    nameKey: 'shivam dube',
    playerName: 'Shivam Dube',
    creator: 'Dee03',
    sourceLabel: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shivam_Dube.jpg',
    licenseLabel: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    modifications: 'cropped and resized to fit card frame',
  }),
  Object.freeze({
    id: null,
    nameKey: 'shane warne',
    playerName: 'Shane Warne',
    creator: 'Tourism Victoria from Australia',
    sourceLabel: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shane_Warne_February_2015.jpg',
    licenseLabel: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    modifications: 'cropped and resized to fit card frame',
  }),
  Object.freeze({
    id: null,
    nameKey: 'jacques kallis',
    playerName: 'Jacques Kallis',
    creator: 'Kolkata Knight Riders - Official',
    sourceLabel: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Jacques_Kallis_1.jpg',
    licenseLabel: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    modifications: 'cropped and resized to fit card frame',
  }),
])

export function getPhotoAttributionsForPlayers(players = []) {
  const matched = []
  const seen = new Set()
  for (const p of players) {
    if (!p) continue
    const idKey = p.id ? String(p.id) : ''
    const nKey = normalizePlayerNameKey(p.name)
    for (const attr of PHOTO_ATTRIBUTIONS) {
      if (seen.has(attr.sourceUrl)) continue
      if ((attr.id && idKey && attr.id === idKey) || (nKey && attr.nameKey === nKey)) {
        seen.add(attr.sourceUrl)
        matched.push(attr)
      }
    }
  }
  return matched
}

// Hosts verified in the 385-player audit to lack Access-Control-Allow-Origin headers
// on direct browser canvas/fetch requests.
const KNOWN_NO_CORS_HOSTS = new Set([
  'assets.thehansindia.com',
  'c.ndtvimg.com',
  'img.ipl.com',
  'img.playerswiki.com',
  'kheltoday.com',
  'm.economictimes.com',
  'resize.indiatv.in',
  'sportsmatik.com',
  'static-files.cricket-australia.pulselive.com',
  'static.cricbuzz.com',
  'studybizz.com',
  'www.crictotal.com',
  'www.gujarattitansipl.com',
  'www.lucknowsupergiants.in',
  'www.panthalassanews.com',
  'www.rajasthanroyals.com',
])

// Hosts verified to intermittently return 503/403 hotlink errors when hit directly.
const KNOWN_FLAKY_DIRECT_HOSTS = new Set([
  'c.ndtvimg.com',
  'documents.bcci.tv',
  'static.cricbuzz.com',
  'www.gujarattitansipl.com',
  'www.lucknowsupergiants.in',
  'www.rajasthanroyals.com',
])

// Reject obvious generic placeholder/logo URLs without ever blocking real player photos.
const PLACEHOLDER_URL_PATTERNS = [
  /\/placeholder([._/-]|$)/i,
  /\/default[-_]?(player|avatar|profile|user|image)([._/-]|$)/i,
  /\/no[-_]?(photo|image|avatar)([._/-]|$)/i,
  /\/missing[-_]?(photo|image|player)([._/-]|$)/i,
  /\/favicon\.(ico|png)$/i,
  /\/generic[-_]?silhouette/i,
  /\/site[-_]?logo\./i,
]

export function normalizePlayerRoleCode(role) {
  const raw = String(role || '').trim().toLowerCase().replace(/[\s_-]/g, '')
  if (raw === 'batsman' || raw === 'bat' || raw === 'batter') return 'BAT'
  if (raw === 'bowler' || raw === 'bowl') return 'BOWL'
  if (raw === 'allrounder' || raw === 'all' || raw === 'ar') return 'ALL'
  if (raw === 'wicketkeeper' || raw === 'wk' || raw === 'keeper') return 'WK'
  return raw ? raw.slice(0, 4).toUpperCase() : 'PLR'
}

export function normalizePlayerNameKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isPlaceholderOrLogoUrl(url) {
  const val = String(url || '').trim()
  if (!val) return true
  return PLACEHOLDER_URL_PATTERNS.some((re) => re.test(val))
}

export function cleanImageUrl(rawUrl) {
  const raw = String(rawUrl || '').trim().replace(/\$0$/, '')
  if (!raw) return ''
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    if (parsed.username || parsed.password) return ''
    if (isPlaceholderOrLogoUrl(parsed.pathname)) return ''
    return parsed.href
  } catch {
    return ''
  }
}

export function extractWrappedImageUrls(rawUrl) {
  const primary = cleanImageUrl(rawUrl)
  if (!primary) return { rawUrl: '', innerUrl: '', primaryHost: '', innerHost: '' }
  let innerUrl = ''
  let primaryHost = ''
  let innerHost = ''
  try {
    const parsed = new URL(primary)
    primaryHost = parsed.hostname.toLowerCase()
    if (primaryHost.includes('duckduckgo.com') && parsed.searchParams.get('u')) {
      const inner = cleanImageUrl(parsed.searchParams.get('u'))
      if (inner && inner !== primary) {
        innerUrl = inner
        innerHost = new URL(inner).hostname.toLowerCase()
      }
    }
  } catch {
    // ignore malformed URL
  }
  return { rawUrl: primary, innerUrl, primaryHost, innerHost }
}

export function buildProxyImageUrl(targetUrl, apiBaseUrl) {
  const cleanTarget = cleanImageUrl(targetUrl)
  const base = String(apiBaseUrl || '').trim().replace(/\/+$/, '')
  if (!cleanTarget || !base) return ''
  // Only proxy HTTPS URLs (matches backend imageProxy allowlist rules).
  if (!cleanTarget.startsWith('https://')) return ''
  return `${base}/api/image-proxy?url=${encodeURIComponent(cleanTarget)}`
}

export function getPlayerImageCandidates(rawUrl, options = {}) {
  const { mode = 'dom', apiBaseUrl = '' } = options
  const { rawUrl: ddgOrDirect, innerUrl, primaryHost, innerHost } = extractWrappedImageUrls(rawUrl)
  if (!ddgOrDirect) return []

  const candidates = []
  const add = (url) => {
    if (url && !candidates.includes(url)) candidates.push(url)
  }

  const proxyRaw = buildProxyImageUrl(ddgOrDirect, apiBaseUrl)
  const proxyInner = innerUrl ? buildProxyImageUrl(innerUrl, apiBaseUrl) : ''

  if (mode === 'pdf') {
    if (innerUrl) {
      const directCorsRisk = KNOWN_NO_CORS_HOSTS.has(innerHost) || KNOWN_FLAKY_DIRECT_HOSTS.has(innerHost)
      if (!directCorsRisk && innerUrl.startsWith('https://')) {
        // Most IPL/ESPN hosts (~303/385 players) support direct ACAO:* cleanly; proxy is backup.
        add(innerUrl)
        add(proxyRaw)
        add(proxyInner)
      } else {
        // Non-CORS / flaky hosts (img.ipl.com, Cricbuzz, cricket-australia, etc.) go straight via proxy.
        add(proxyRaw)
        add(proxyInner)
        if (!KNOWN_NO_CORS_HOSTS.has(innerHost)) add(innerUrl)
      }
    } else {
      const directCorsRisk = KNOWN_NO_CORS_HOSTS.has(primaryHost) || KNOWN_FLAKY_DIRECT_HOSTS.has(primaryHost)
      if (directCorsRisk) {
        add(proxyRaw)
        add(ddgOrDirect)
      } else {
        add(ddgOrDirect)
        add(proxyRaw)
      }
    }
    return candidates
  }

  // DOM mode: prefer DDG cached URL when wrapped (zero Cricbuzz 503 / iplt20 403 glitches),
  // then inner CDN, then backend proxy fallback.
  if (innerUrl) {
    add(ddgOrDirect)
    if (!KNOWN_FLAKY_DIRECT_HOSTS.has(innerHost)) {
      add(innerUrl)
    }
    add(proxyRaw)
    add(proxyInner)
    if (KNOWN_FLAKY_DIRECT_HOSTS.has(innerHost)) {
      add(innerUrl)
    }
  } else if (KNOWN_FLAKY_DIRECT_HOSTS.has(primaryHost)) {
    add(proxyRaw)
    add(ddgOrDirect)
  } else {
    add(ddgOrDirect)
    add(proxyRaw)
  }

  return candidates
}

// Backward-compatible wrapper used by existing callers/tests.
export function getImageCandidates(rawUrl, options) {
  return getPlayerImageCandidates(rawUrl, options)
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
    const nameKey = normalizePlayerNameKey(p.name)
    const roleCode = normalizePlayerRoleCode(p.role)
    if (nameKey) {
      const nrKey = `${nameKey}::${roleCode}`
      if (!byNameRole.has(nrKey)) byNameRole.set(nrKey, url)
    }
  }
  return { byId, byNameRole }
}

// Deterministic ID-first resolution so every view shows the exact same verified photo:
// 1. Authoritative photoMap match by stable player ID
// 2. Direct valid player.photo_url
// 3. Verified normalized name::role match in photoMap (never name-only!)
export function resolvePlayerPhoto(player, photoMap) {
  if (!player) return ''
  const idKey = player.id ? String(player.id) : ''
  if (idKey && VERIFIED_PLAYER_PHOTO_OVERRIDES[idKey]) {
    return VERIFIED_PLAYER_PHOTO_OVERRIDES[idKey]
  }
  const nameKey = normalizePlayerNameKey(player.name)
  const roleCode = normalizePlayerRoleCode(player.role)
  const nameRoleKey = nameKey ? `${nameKey}::${roleCode}` : ''
  if (nameRoleKey && VERIFIED_NAME_ROLE_PHOTO_OVERRIDES[nameRoleKey]) {
    return VERIFIED_NAME_ROLE_PHOTO_OVERRIDES[nameRoleKey]
  }
  if (photoMap && idKey && photoMap.byId?.has(idKey)) {
    return photoMap.byId.get(idKey)
  }
  const direct = cleanImageUrl(player.photo_url)
  if (direct) return direct
  if (photoMap && nameRoleKey && photoMap.byNameRole?.has(nameRoleKey)) {
    return photoMap.byNameRole.get(nameRoleKey)
  }
  return ''
}

export function isValidLoadedImageDimensions(naturalWidth, naturalHeight) {
  return (
    Number.isFinite(naturalWidth) &&
    Number.isFinite(naturalHeight) &&
    naturalWidth >= MIN_VALID_IMAGE_PX &&
    naturalHeight >= MIN_VALID_IMAGE_PX
  )
}
