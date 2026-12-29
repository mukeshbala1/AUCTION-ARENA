const express = require('express')
const https = require('https')
const dns = require('dns').promises
const net = require('net')

// Allowlisted HTTPS image CDNs verified against all 385 active players
// (235 Normal IPL + 150 Greatest IPL Players). Arbitrary internet hosts are rejected.
const ALLOWED_IMAGE_HOSTS = new Set([
  'arisepedia.org',
  'assets.thehansindia.com',
  'blogger.googleusercontent.com',
  'c.ndtvimg.com',
  'cdn1.wionews.com',
  'crictrends.in',
  'd16f573ilcot6q.cloudfront.net',
  'documents.bcci.tv',
  'documents.iplt20.com',
  'external-content.duckduckgo.com',
  'i0.wp.com',
  'ik.imagekit.io',
  'images.icc-cricket.com',
  'images.lifestyleasia.com',
  'images.mid-day.com',
  'images.mykhel.com',
  'img.ipl.com',
  'img.mathrubhumi.com',
  'img.playerswiki.com',
  'img.wegreenkw.com',
  'img1.hscicdn.com',
  'kheltoday.com',
  'm.economictimes.com',
  'media.crictracker.com',
  'miro.medium.com',
  'news24online.com',
  'replsports.com',
  'resize.indiatv.in',
  'sportsgazette.co.uk',
  'sportsmatik.com',
  'static-files.cricket-australia.pulselive.com',
  'static.cricbuzz.com',
  'static.toiimg.com',
  'static.wixstatic.com',
  'staticc.sportskeeda.com',
  'statico.sportskeeda.com',
  'studybizz.com',
  'tse1.explicit.bing.net',
  'tse1.mm.bing.net',
  'tse2.explicit.bing.net',
  'tse2.mm.bing.net',
  'tse3.explicit.bing.net',
  'tse3.mm.bing.net',
  'tse4.mm.bing.net',
  'udaipurkiran.com',
  'upload.wikimedia.org',
  'wisden.com',
  'www.cricinfo360.com',
  'www.crictotal.com',
  'www.current-affairs.org',
  'www.gujarattitansipl.com',
  'www.hindustantimes.com',
  'www.iplbetonline.in',
  'www.lakriders.us',
  'www.lucknowsupergiants.in',
  'www.nzc.nz',
  'www.panthalassanews.com',
  'www.rajasthanroyals.com',
  'www.salaryleaks.com',
  'www.wisden.com',
])

const MAX_REDIRECTS = 3
const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const MIN_IMAGE_BYTES = 400 // Rejects 280B HTML stubs / 1x1 tracking pixels; keeps 1.9KB Cricbuzz portraits
const FETCH_TIMEOUT_MS = 8000
const CACHE_TTL_MS = 30 * 60 * 1000
const CACHE_MAX_BYTES = 20 * 1024 * 1024
const CACHE_MAX_ENTRIES = 250
const CACHE_MAX_ENTRY_BYTES = 1.5 * 1024 * 1024
const RATE_LIMIT_WINDOW_MS = 60 * 1000
const RATE_LIMIT_MAX_TOTAL = 1200 // Allows concurrent 250-player exports on shared Wi-Fi/NAT IPs
const RATE_LIMIT_MAX_UPSTREAM = 420 // Covers cold 250-player exports + retries or full 385-player audits while limiting abuse
const MAX_CONCURRENT_UPSTREAMS = 12
const MAX_QUEUED_UPSTREAMS = 60

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
const WIKIMEDIA_USER_AGENT =
  'AuctionArenaImageProxy/1.0 (https://auctionarena.org)'

function isPrivateOrReservedIp(ip) {
  if (!ip) return true
  const lower = String(ip).toLowerCase()

  // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7)
    if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped)
  }

  if (net.isIPv4(lower)) {
    const parts = lower.split('.').map(Number)
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
    const [a, b, c] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    if (a === 169 && b === 254) return true // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true // RFC 6890 / TEST-NET-1 only (allows public 192.0.77.x CDNs)
    if (a === 198 && (b === 18 || b === 19)) return true
    if (a >= 224) return true // multicast / reserved
    return false
  }

  if (net.isIPv6(lower)) {
    if (lower === '::' || lower === '::1') return true
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true // ULA
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true // link-local
    if (lower.startsWith('ff')) return true // multicast
    return false
  }

  return true
}

function validateImageUrl(rawUrl, allowedHosts = ALLOWED_IMAGE_HOSTS) {
  const cleaned = String(rawUrl || '').trim().replace(/\$0$/, '')
  if (!cleaned || cleaned.length > 2048) {
    return { ok: false, error: 'Missing or invalid image URL.' }
  }
  let parsed
  try {
    parsed = new URL(cleaned)
  } catch {
    return { ok: false, error: 'Malformed image URL.' }
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS image URLs are allowed.' }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials in image URL are not allowed.' }
  }
  if (parsed.port && parsed.port !== '443') {
    return { ok: false, error: 'Non-standard ports are not allowed.' }
  }
  const hostname = parsed.hostname.toLowerCase()
  if (net.isIP(hostname) || !allowedHosts.has(hostname)) {
    return { ok: false, error: 'Image host is not in the allowlist.' }
  }
  return { ok: true, url: parsed }
}

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return ''
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }
  // GIF
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif'
  }
  // WebP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp'
  }
  // AVIF / HEIF (ISO BMFF 'ftyp' at bytes 4..7)
  if (
    buffer[4] === 0x66 &&
    buffer[5] === 0x74 &&
    buffer[6] === 0x79 &&
    buffer[7] === 0x70
  ) {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase()
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'heic') {
      return brand.startsWith('avi') ? 'image/avif' : 'image/heic'
    }
  }
  return ''
}

function getHeadersForHost(hostname) {
  const headers = {
    'User-Agent': hostname === 'upload.wikimedia.org' ? WIKIMEDIA_USER_AGENT : BROWSER_USER_AGENT,
    'Accept': 'image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.5',
    'Accept-Encoding': 'identity',
  }
  if (
    hostname === 'external-content.duckduckgo.com' ||
    hostname === 'upload.wikimedia.org' ||
    hostname === 'images.icc-cricket.com'
  ) {
    return headers
  }
  if (hostname === 'documents.iplt20.com') headers.Referer = 'https://www.iplt20.com/'
  else if (hostname === 'documents.bcci.tv') headers.Referer = 'https://www.bcci.tv/'
  else headers.Referer = `https://${hostname}/`
  return headers
}

// DNS-rebinding-immune HTTPS GET: pins the pre-validated IP on the TCP socket while
// keeping TLS SNI (servername) set to the allowlisted hostname for certificate verification.
function httpsGetPinned(parsedUrl, pinnedAddress, pinnedFamily, headers, timeoutMs, maxBytes) {
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (err, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) reject(err)
      else resolve(value)
    }

    const req = https.request(
      {
        protocol: 'https:',
        hostname: parsedUrl.hostname,
        port: 443,
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method: 'GET',
        headers,
        servername: parsedUrl.hostname,
        agent: false,
        lookup: (_host, opts, cb) => {
          const family = pinnedFamily || (net.isIPv6(pinnedAddress) ? 6 : 4)
          if (opts && opts.all) cb(null, [{ address: pinnedAddress, family }])
          else cb(null, pinnedAddress, family)
        },
      },
      (res) => {
        const status = res.statusCode || 0
        if (status >= 300 && status < 400) {
          res.resume()
          finish(null, { status, location: res.headers.location || '', contentType: '', buffer: null })
          return
        }

        const rawCt = String(res.headers['content-type'] || '').toLowerCase().split(';')[0].trim()
        const contentLength = Number(res.headers['content-length'] || 0)
        if (status === 200 && rawCt && (!rawCt.startsWith('image/') || rawCt === 'image/svg+xml')) {
          res.destroy()
          const err = new Error('Upstream response is not a supported raster image.')
          err.status = 415
          finish(err)
          return
        }
        if (contentLength > maxBytes) {
          res.destroy()
          const err = new Error('Upstream image exceeds size limit.')
          err.status = 413
          finish(err)
          return
        }

        const chunks = []
        let total = 0
        res.on('data', (chunk) => {
          total += chunk.length
          if (total > maxBytes) {
            res.destroy()
            const err = new Error('Upstream image exceeds size limit.')
            err.status = 413
            finish(err)
            return
          }
          chunks.push(chunk)
        })
        res.on('end', () => {
          finish(null, {
            status,
            location: '',
            contentType: rawCt,
            buffer: Buffer.concat(chunks, total),
          })
        })
        res.on('error', (err) => finish(err))
      }
    )

    const timer = setTimeout(() => {
      req.destroy()
      const err = new Error('Upstream image request timed out.')
      err.status = 504
      finish(err)
    }, timeoutMs)

    req.on('error', (err) => finish(err))
    req.end()
  })
}

async function readFetchResponseWithLimit(response, maxBytes) {
  if (!response.body || typeof response.body.getReader !== 'function') {
    const buf = Buffer.from(await response.arrayBuffer())
    if (buf.length > maxBytes) throw new Error('IMAGE_TOO_LARGE')
    return buf
  }
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        total += value.byteLength
        if (total > maxBytes) {
          await reader.cancel().catch(() => {})
          throw new Error('IMAGE_TOO_LARGE')
        }
        chunks.push(Buffer.from(value))
      }
    }
  } finally {
    reader.releaseLock?.()
  }
  return Buffer.concat(chunks, total)
}

function createSemaphore(maxConcurrent, maxQueued) {
  let active = 0
  const queue = []

  const release = () => {
    active -= 1
    if (queue.length > 0) {
      const next = queue.shift()
      active += 1
      next.resolve(release)
    }
  }

  return function acquire() {
    if (active < maxConcurrent) {
      active += 1
      return Promise.resolve(release)
    }
    if (queue.length >= maxQueued) {
      const err = new Error('Image proxy is busy. Please retry shortly.')
      err.status = 503
      err.retryAfter = 2
      return Promise.reject(err)
    }
    return new Promise((resolve) => queue.push({ resolve }))
  }
}

function setSecurityHeaders(res, contentType, cacheStatus) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Type', contentType)
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800')
  res.setHeader('X-Image-Proxy-Cache', cacheStatus)
}

function createImageProxyRouter(options = {}) {
  const customFetchImpl = options.fetchImpl || null
  const lookupImpl = options.lookupImpl || ((host) => dns.lookup(host, { all: true }))
  const allowedHosts = options.allowedHosts || ALLOWED_IMAGE_HOSTS
  const maxCacheBytes = options.maxCacheBytes ?? CACHE_MAX_BYTES
  const maxCacheEntries = options.maxCacheEntries ?? CACHE_MAX_ENTRIES
  const maxTotalPerMin = options.maxTotalPerMin ?? RATE_LIMIT_MAX_TOTAL
  const maxUpstreamPerMin = options.maxUpstreamPerMin ?? RATE_LIMIT_MAX_UPSTREAM
  const maxConcurrent = options.maxConcurrent ?? MAX_CONCURRENT_UPSTREAMS
  const maxQueued = options.maxQueued ?? MAX_QUEUED_UPSTREAMS
  const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS
  const router = express.Router()

  const cache = new Map() // LRU Map: key -> { buffer, contentType, expiresAt }
  let cacheBytes = 0
  const inFlight = new Map() // key -> Promise<{ buffer, contentType }>
  const rateBuckets = new Map() // ip -> { total, upstream, resetAt }
  const acquireUpstream = createSemaphore(maxConcurrent, maxQueued)

  function getBucket(ip) {
    const now = Date.now()
    let bucket = rateBuckets.get(ip)
    if (!bucket || bucket.resetAt <= now) {
      if (rateBuckets.size > 4000) {
        for (const [k, v] of rateBuckets.entries()) {
          if (v.resetAt <= now) rateBuckets.delete(k)
        }
      }
      bucket = { total: 0, upstream: 0, resetAt: now + RATE_LIMIT_WINDOW_MS }
      rateBuckets.set(ip, bucket)
    }
    return bucket
  }

  function pruneCache() {
    const now = Date.now()
    for (const [k, v] of cache.entries()) {
      if (v.expiresAt <= now) {
        cacheBytes -= v.buffer.length
        cache.delete(k)
      }
    }
    while ((cacheBytes > maxCacheBytes || cache.size > maxCacheEntries) && cache.size > 0) {
      const oldestKey = cache.keys().next().value
      const entry = cache.get(oldestKey)
      cache.delete(oldestKey)
      cacheBytes -= entry.buffer.length
    }
  }

  function readCache(key) {
    const entry = cache.get(key)
    if (!entry) return null
    if (entry.expiresAt <= Date.now()) {
      cacheBytes -= entry.buffer.length
      cache.delete(key)
      return null
    }
    // Refresh LRU position
    cache.delete(key)
    cache.set(key, entry)
    return entry
  }

  function writeCache(key, buffer, contentType) {
    if (buffer.length > CACHE_MAX_ENTRY_BYTES) return
    if (cache.has(key)) {
      cacheBytes -= cache.get(key).buffer.length
      cache.delete(key)
    }
    cache.set(key, { buffer, contentType, expiresAt: Date.now() + CACHE_TTL_MS })
    cacheBytes += buffer.length
    pruneCache()
  }

  async function resolveAndPickPinnedIp(hostname) {
    const records = await lookupImpl(hostname)
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('DNS_RESOLUTION_FAILED')
    }
    // Every resolved IP MUST be public — blocks dual-homed/split DNS rebinding payloads.
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        const err = new Error('PRIVATE_IP_BLOCKED')
        err.code = 'PRIVATE_IP_BLOCKED'
        throw err
      }
    }
    return { address: records[0].address, family: records[0].family || (net.isIPv6(records[0].address) ? 6 : 4) }
  }

  async function fetchSafeImage(initialUrl) {
    let currentUrl = initialUrl
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const check = validateImageUrl(currentUrl, allowedHosts)
      if (!check.ok) {
        const err = new Error(check.error)
        err.status = 403
        throw err
      }

      let pinned
      try {
        pinned = await resolveAndPickPinnedIp(check.url.hostname.toLowerCase())
      } catch (e) {
        const err = new Error(
          e.code === 'PRIVATE_IP_BLOCKED' ? 'Target IP is not permitted.' : 'Could not resolve image host.'
        )
        err.status = e.code === 'PRIVATE_IP_BLOCKED' ? 403 : 502
        throw err
      }

      const headers = getHeadersForHost(check.url.hostname.toLowerCase())
      let status
      let location
      let rawCt
      let buffer

      if (customFetchImpl) {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        let res
        try {
          res = await customFetchImpl(check.url.href, {
            method: 'GET',
            headers,
            redirect: 'manual',
            signal: controller.signal,
          })
        } finally {
          clearTimeout(timer)
        }
        status = res.status
        location = res.headers.get('location') || ''
        rawCt = String(res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim()
        if (!(status >= 300 && status < 400)) {
          if (status === 200 && rawCt && (!rawCt.startsWith('image/') || rawCt === 'image/svg+xml')) {
            const err = new Error('Upstream response is not a supported raster image.')
            err.status = 415
            throw err
          }
          const contentLength = Number(res.headers.get('content-length') || 0)
          if (contentLength > MAX_IMAGE_BYTES) {
            const err = new Error('Upstream image exceeds size limit.')
            err.status = 413
            throw err
          }
          try {
            buffer = await readFetchResponseWithLimit(res, MAX_IMAGE_BYTES)
          } catch (e) {
            const err = new Error(e.message === 'IMAGE_TOO_LARGE' ? 'Upstream image exceeds size limit.' : 'Failed to read upstream image.')
            err.status = e.message === 'IMAGE_TOO_LARGE' ? 413 : 502
            throw err
          }
        }
      } else {
        const result = await httpsGetPinned(check.url, pinned.address, pinned.family, headers, timeoutMs, MAX_IMAGE_BYTES)
        status = result.status
        location = result.location
        rawCt = result.contentType
        buffer = result.buffer
      }

      if (status >= 300 && status < 400) {
        if (!location) {
          const err = new Error('Redirect missing location header.')
          err.status = 502
          throw err
        }
        if (hop === MAX_REDIRECTS) {
          const err = new Error('Too many redirects.')
          err.status = 502
          throw err
        }
        currentUrl = new URL(location, check.url.href).href
        continue
      }

      if (status < 200 || status >= 300) {
        const err = new Error(`Upstream image returned HTTP ${status}.`)
        err.status = 502
        throw err
      }

      if (!buffer || buffer.length < MIN_IMAGE_BYTES) {
        const err = new Error('Upstream image is too small or a placeholder.')
        err.status = 502
        throw err
      }

      const detectedMime = detectImageMime(buffer)
      if (!detectedMime) {
        const err = new Error('Upstream image format is invalid or unsupported.')
        err.status = 415
        throw err
      }

      return { buffer, contentType: detectedMime }
    }

    const err = new Error('Too many redirects.')
    err.status = 502
    throw err
  }

  router.get('/', async (req, res) => {
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown'
    const bucket = getBucket(clientIp)
    bucket.total += 1
    if (bucket.total > maxTotalPerMin) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - Date.now()) / 1000))))
      return res.status(429).json({ error: 'Too many image requests.' })
    }

    const rawUrl = req.query.url
    const check = validateImageUrl(rawUrl, allowedHosts)
    if (!check.ok) {
      return res.status(403).json({ error: check.error })
    }

    const cacheKey = check.url.href
    const cached = readCache(cacheKey)
    if (cached) {
      setSecurityHeaders(res, cached.contentType, 'HIT')
      return res.status(200).send(cached.buffer)
    }

    // Coalesce concurrent upstream fetches for identical URLs across simultaneous PDF exports.
    let pending = inFlight.get(cacheKey)
    const isInitiator = !pending
    if (isInitiator) {
      bucket.upstream += 1
      if (bucket.upstream > maxUpstreamPerMin) {
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - Date.now()) / 1000))))
        return res.status(429).json({ error: 'Too many uncached image requests.' })
      }

      pending = (async () => {
        const release = await acquireUpstream()
        try {
          const result = await fetchSafeImage(cacheKey)
          writeCache(cacheKey, result.buffer, result.contentType)
          return result
        } finally {
          release()
          inFlight.delete(cacheKey)
        }
      })()
      inFlight.set(cacheKey, pending)
    }

    try {
      const { buffer, contentType } = await pending
      setSecurityHeaders(res, contentType, isInitiator ? 'MISS' : 'COALESCED')
      return res.status(200).send(buffer)
    } catch (err) {
      if (err.retryAfter) res.setHeader('Retry-After', String(err.retryAfter))
      return res.status(err.status || 502).json({ error: err.message || 'Image fetch failed.' })
    }
  })

  return router
}

module.exports = {
  createImageProxyRouter,
  ALLOWED_IMAGE_HOSTS,
  isPrivateOrReservedIp,
  validateImageUrl,
  detectImageMime,
}
