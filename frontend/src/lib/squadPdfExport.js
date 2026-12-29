import { API_BASE_URL } from './config'
import {
  cleanImageUrl,
  getPhotoAttributionsForPlayers,
  getPlayerImageCandidates,
  isValidLoadedImageDimensions,
  resolvePlayerPhoto,
} from './playerImageResolver'
import {
  assemblePdfFromJpegPages,
  buildAllTeamsPdfFilename,
  buildMyTeamPdfFilename,
  computeSquadGrid,
  formatInrPrice,
  getRoleColors,
  normalizeRoleCode,
} from './squadDisplay'

// A4 landscape @ ~205 DPI — razor-sharp on screen and print while staying compact.
const PAGE_W = 2400
const PAGE_H = 1697
const IMAGE_TIMEOUT_MS = 8000
const IMAGE_CONCURRENCY = 6
const JPEG_QUALITY = 0.84

function decodeBlobToImage(blob) {
  return new Promise((resolve) => {
    const objUrl = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objUrl)
      if (isValidLoadedImageDimensions(img.naturalWidth, img.naturalHeight)) resolve(img)
      else resolve(null)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objUrl)
      resolve(null)
    }
    img.src = objUrl
  })
}

async function loadSingleImage(url, timeoutMs = IMAGE_TIMEOUT_MS) {
  // Using fetch({ mode: 'cors', cache: 'no-store' }) prevents Chrome from rejecting
  // an earlier non-CORS <img> cache entry on CDNs that actually send ACAO: *.
  if (typeof fetch === 'function') {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      clearTimeout(timer)
      if (!res.ok) return null
      const ct = String(res.headers.get('content-type') || '').toLowerCase()
      if (ct && (!ct.startsWith('image/') || ct.includes('svg'))) return null
      const blob = await res.blob()
      if (!blob || blob.size < 400) return null
      return await decodeBlobToImage(blob)
    } catch {
      clearTimeout(timer)
      return null
    }
  }

  return new Promise((resolve) => {
    let settled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      img.onload = null
      img.onerror = null
      resolve(result)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    img.onload = () =>
      finish(isValidLoadedImageDimensions(img.naturalWidth, img.naturalHeight) ? img : null)
    img.onerror = () => finish(null)
    img.src = url
  })
}

function getCacheKeyForPlayer(player, photoMap) {
  const resolved = resolvePlayerPhoto(player, photoMap)
  return cleanImageUrl(resolved) || ''
}

async function fetchCorsImageCached(rawUrl, cache, apiBaseUrl = API_BASE_URL) {
  const cacheKey = cleanImageUrl(rawUrl)
  if (!cacheKey) return null
  if (cache.has(cacheKey)) return cache.get(cacheKey)

  const candidates = getPlayerImageCandidates(rawUrl, { mode: 'pdf', apiBaseUrl })
  for (const url of candidates) {
    const img = await loadSingleImage(url)
    if (img) {
      cache.set(cacheKey, img)
      return img
    }
  }
  cache.set(cacheKey, null)
  return null
}

async function preloadSquadImages(squads, cache, onProgress, apiBaseUrl = API_BASE_URL, photoMap = null) {
  const uniqueUrls = []
  const seen = new Set()
  for (const sq of squads) {
    for (const p of sq.players || []) {
      const resolved = getCacheKeyForPlayer(p, photoMap)
      if (!resolved) continue
      if (!seen.has(resolved) && !cache.has(resolved)) {
        seen.add(resolved)
        uniqueUrls.push(resolved)
      }
    }
  }

  let completed = 0
  let cursor = 0
  const workers = Array.from({ length: Math.min(IMAGE_CONCURRENCY, uniqueUrls.length) }, async () => {
    while (cursor < uniqueUrls.length) {
      const url = uniqueUrls[cursor++]
      await fetchCorsImageCached(url, cache, apiBaseUrl)
      completed++
      onProgress?.({ stage: 'images', done: completed, total: uniqueUrls.length })
    }
  })
  await Promise.all(workers)
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawSilhouette(ctx, x, y, w, h) {
  ctx.save()
  ctx.fillStyle = '#1d1f30'
  ctx.fillRect(x, y, w, h)
  const cx = x + w / 2
  const headR = Math.min(w, h) * 0.19
  const headY = y + h * 0.37
  ctx.fillStyle = '#3f435f'
  ctx.beginPath()
  ctx.arc(cx, headY, headR, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, y + h * 0.94, headR * 2.1, Math.min(w, h) * 0.36, 0, Math.PI, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawCoverImage(ctx, img, x, y, w, h) {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    drawSilhouette(ctx, x, y, w, h)
    return
  }
  const imgRatio = img.naturalWidth / img.naturalHeight
  const boxRatio = w / h
  let sx = 0
  let sy = 0
  let sw = img.naturalWidth
  let sh = img.naturalHeight
  if (imgRatio > boxRatio) {
    sw = sh * boxRatio
    sx = (img.naturalWidth - sw) / 2
  } else {
    sh = sw / boxRatio
    // Slightly top-aligned crop so player faces/heads stay cleanly framed
    sy = (img.naturalHeight - sh) * 0.12
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

// Vector airplane icon (never depends on system emoji fonts!)
function drawAirplaneBadge(ctx, cx, cy, badgeR) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, badgeR, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(11, 16, 30, 0.92)'
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, badgeR * 0.1)
  ctx.strokeStyle = '#60A5FA'
  ctx.stroke()

  ctx.translate(cx, cy)
  ctx.rotate(-Math.PI / 4)
  const s = badgeR * 0.56
  ctx.fillStyle = '#93C5FD'
  ctx.beginPath()
  // Fuselage + wings + tail
  ctx.moveTo(s * 1.1, 0)
  ctx.lineTo(s * 0.2, s * 0.22)
  ctx.lineTo(-s * 0.15, s * 0.98)
  ctx.lineTo(-s * 0.36, s * 0.98)
  ctx.lineTo(-s * 0.18, s * 0.22)
  ctx.lineTo(-s * 0.72, s * 0.16)
  ctx.lineTo(-s * 0.96, s * 0.48)
  ctx.lineTo(-s * 1.08, s * 0.48)
  ctx.lineTo(-s * 0.92, 0)
  ctx.lineTo(-s * 1.08, -s * 0.48)
  ctx.lineTo(-s * 0.96, -s * 0.48)
  ctx.lineTo(-s * 0.72, -s * 0.16)
  ctx.lineTo(-s * 0.18, -s * 0.22)
  ctx.lineTo(-s * 0.36, -s * 0.98)
  ctx.lineTo(-s * 0.15, -s * 0.98)
  ctx.lineTo(s * 0.2, -s * 0.22)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function wrapTextTwoLines(ctx, text, maxWidth) {
  const words = String(text || 'Player').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['Player']
  const single = words.join(' ')
  if (ctx.measureText(single).width <= maxWidth) return [single]

  let line1 = ''
  let i = 0
  while (i < words.length) {
    const attempt = line1 ? `${line1} ${words[i]}` : words[i]
    if (ctx.measureText(attempt).width <= maxWidth || !line1) {
      line1 = attempt
      i++
    } else {
      break
    }
  }
  const rest = words.slice(i).join(' ')
  if (!rest) return [line1]
  let line2 = rest
  while (ctx.measureText(line2).width > maxWidth && line2.length > 3) {
    line2 = `${line2.slice(0, -2).trimEnd()}…`
  }
  return [line1, line2]
}

function drawTeamPageCanvas({ squad, pageIndex, totalPages, roomCode, imageCache, photoMap = null }) {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE_W
  canvas.height = PAGE_H
  const ctx = canvas.getContext('2d')

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H)
  bg.addColorStop(0, '#070913')
  bg.addColorStop(0.55, '#0c0d1a')
  bg.addColorStop(1, '#15100c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)

  // Subtle top golden glow
  const glow = ctx.createRadialGradient(PAGE_W * 0.5, -180, 40, PAGE_W * 0.5, 60, 1250)
  glow.addColorStop(0, 'rgba(242, 166, 35, 0.2)')
  glow.addColorStop(0.6, 'rgba(255, 90, 0, 0.04)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, PAGE_W, 700)

  // Top accent strip
  const strip = ctx.createLinearGradient(0, 0, PAGE_W, 0)
  strip.addColorStop(0, '#BA7517')
  strip.addColorStop(0.5, '#F2A623')
  strip.addColorStop(1, '#FF5A00')
  ctx.fillStyle = strip
  ctx.fillRect(0, 0, PAGE_W, 10)

  const padX = 88
  const headerTop = 44
  const headerBottom = 178
  const footerH = 66
  const players = Array.isArray(squad?.players) ? squad.players : []

  // Header left: Brand + Team emblem + Team Name
  ctx.fillStyle = '#F2A623'
  ctx.font = '700 22px "DM Sans", system-ui, -apple-system, sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText('AUCTION', padX, headerTop)
  const auctionW = ctx.measureText('AUCTION').width
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(' ARENA', padX + auctionW, headerTop)

  const teamName = String(squad?.team_name || 'Team').trim()
  const badgeSize = 72
  const badgeY = headerTop + 40
  drawRoundedRect(ctx, padX, badgeY, badgeSize, badgeSize, 18)
  const badgeGrad = ctx.createLinearGradient(padX, badgeY, padX + badgeSize, badgeY + badgeSize)
  badgeGrad.addColorStop(0, '#F2A623')
  badgeGrad.addColorStop(1, '#D97706')
  ctx.fillStyle = badgeGrad
  ctx.fill()

  ctx.fillStyle = '#090910'
  ctx.font = '800 38px "DM Sans", system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const teamInitial = teamName.charAt(0).toUpperCase() || 'T'
  ctx.fillText(teamInitial, padX + badgeSize / 2, badgeY + badgeSize / 2 + 2)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  let teamFontSize = 54
  const maxTeamW = PAGE_W - padX * 2 - badgeSize - 560
  ctx.font = `800 ${teamFontSize}px "Bebas Neue", "DM Sans", system-ui, sans-serif`
  while (ctx.measureText(teamName.toUpperCase()).width > maxTeamW && teamFontSize > 30) {
    teamFontSize -= 2
    ctx.font = `800 ${teamFontSize}px "Bebas Neue", "DM Sans", system-ui, sans-serif`
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(teamName.toUpperCase(), padX + badgeSize + 24, badgeY + badgeSize / 2 + 2)

  // Header right: Squad count + Total spent pills
  const totalSpentLakhs = players.reduce((sum, p) => sum + (Number(p?.price_paid_lakhs) || 0), 0)
  const statsText = `${players.length} ${players.length === 1 ? 'PLAYER' : 'PLAYERS'}`
  const spentText = `SPENT: ${formatInrPrice(totalSpentLakhs)}`
  const rightX = PAGE_W - padX

  ctx.textAlign = 'right'
  ctx.textBaseline = 'top'
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#94A3B8'
  ctx.fillText(`ROOM ${String(roomCode || '').toUpperCase()}`, rightX, headerTop)

  const pillY = badgeY + 12
  const pillH = 48
  ctx.font = '700 22px "DM Sans", system-ui, sans-serif'
  const spentPillW = ctx.measureText(spentText).width + 44
  drawRoundedRect(ctx, rightX - spentPillW, pillY, spentPillW, pillH, 24)
  ctx.fillStyle = 'rgba(242,166,35,0.16)'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(242,166,35,0.5)'
  ctx.stroke()
  ctx.fillStyle = '#F7C96A'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(spentText, rightX - spentPillW / 2, pillY + pillH / 2 + 1)

  const countPillW = ctx.measureText(statsText).width + 40
  const countPillX = rightX - spentPillW - 14 - countPillW
  drawRoundedRect(ctx, countPillX, pillY, countPillW, pillH, 24)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.stroke()
  ctx.fillStyle = '#E2E8F0'
  ctx.fillText(statsText, countPillX + countPillW / 2, pillY + pillH / 2 + 1)

  // Header divider line
  ctx.strokeStyle = 'rgba(242,166,35,0.28)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(padX, headerBottom)
  ctx.lineTo(PAGE_W - padX, headerBottom)
  ctx.stroke()

  // Grid area
  const gridTop = headerBottom + 26
  const gridBottom = PAGE_H - footerH - 18
  const gridW = PAGE_W - padX * 2
  const gridH = gridBottom - gridTop

  if (players.length === 0) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#94A3B8'
    ctx.font = '600 36px "DM Sans", system-ui, sans-serif'
    ctx.fillText('No players purchased by this team', PAGE_W / 2, gridTop + gridH / 2)
  } else {
    const { cols, rows } = computeSquadGrid(players.length)
    const gap = rows >= 5 ? 16 : rows === 4 ? 20 : 26
    const maxCardW = cols === 1 ? 560 : cols === 2 ? 520 : cols === 3 ? 460 : gridW
    const cellW = Math.min(maxCardW, (gridW - gap * (cols - 1)) / cols)
    const cellH = Math.min(rows === 1 ? 760 : gridH, (gridH - gap * (rows - 1)) / rows)
    const totalUsedW = cellW * cols + gap * (cols - 1)
    const totalUsedH = cellH * rows + gap * (rows - 1)
    const startX = padX + (gridW - totalUsedW) / 2
    const startY = gridTop + (gridH - totalUsedH) / 2

    players.forEach((player, idx) => {
      const r = Math.floor(idx / cols)
      const c = idx % cols
      // Center last incomplete row cleanly
      const itemsInRow = r === rows - 1 ? players.length - r * cols : cols
      const rowOffsetX = ((cols - itemsInRow) * (cellW + gap)) / 2
      const x = startX + rowOffsetX + c * (cellW + gap)
      const y = startY + r * (cellH + gap)

      const cardRadius = Math.max(12, Math.min(24, cellW * 0.055))
      drawRoundedRect(ctx, x, y, cellW, cellH, cardRadius)
      const cardGrad = ctx.createLinearGradient(x, y, x, y + cellH)
      cardGrad.addColorStop(0, '#161829')
      cardGrad.addColorStop(1, '#10121f')
      ctx.fillStyle = cardGrad
      ctx.fill()
      ctx.lineWidth = 1.6
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'
      ctx.stroke()

      const innerPad = Math.max(10, Math.min(20, cellW * 0.045))
      const textAreaH = Math.max(114, Math.min(195, cellH * (rows >= 5 ? 0.44 : 0.36)))
      const photoAvailW = cellW - innerPad * 2
      const photoAvailH = Math.max(76, cellH - textAreaH - innerPad * 1.35)
      // Cap photo aspect ratio so wide 5x5 cells still frame heads & jerseys naturally (never 3:1 cropped strips)
      const maxPhotoAspect = 1.2
      const photoW = Math.min(photoAvailW, photoAvailH * maxPhotoAspect)
      const photoH = photoAvailH
      const photoX = x + (cellW - photoW) / 2
      const photoY = y + innerPad

      // Photo frame clipped cleanly
      ctx.save()
      drawRoundedRect(ctx, photoX, photoY, photoW, photoH, Math.max(8, cardRadius * 0.7))
      ctx.clip()
      const cacheKey = getCacheKeyForPlayer(player, photoMap)
      const img = cacheKey ? imageCache.get(cacheKey) : null
      drawCoverImage(ctx, img, photoX, photoY, photoW, photoH)
      ctx.restore()

      // Subtle photo border
      drawRoundedRect(ctx, photoX, photoY, photoW, photoH, Math.max(8, cardRadius * 0.7))
      ctx.lineWidth = 1.2
      ctx.strokeStyle = 'rgba(242,166,35,0.25)'
      ctx.stroke()

      // Overseas vector airplane badge
      if (player?.is_overseas) {
        const badgeR = Math.max(14, Math.min(24, Math.min(photoW, photoH) * 0.13))
        drawAirplaneBadge(ctx, photoX + photoW - badgeR - 8, photoY + badgeR + 8, badgeR)
      }

      // Typography scaled strictly inside infoAvailH so name, role pill, and price NEVER overlap
      const infoTop = photoY + photoH + Math.max(6, textAreaH * 0.05)
      const infoBottom = y + cellH - innerPad
      const infoAvailH = infoBottom - infoTop
      const nameMaxW = cellW - innerPad * 2

      const priceFontSize = Math.max(16, Math.min(32, cellW * 0.082, infoAvailH * 0.24))
      const badgeFontSize = Math.max(12, Math.min(20, infoAvailH * 0.15))
      const rolePillH = badgeFontSize + Math.max(7, badgeFontSize * 0.52)
      const gapPriceRole = Math.max(5, infoAvailH * 0.06)
      const gapRoleName = Math.max(6, infoAvailH * 0.06)

      const priceY = infoBottom - priceFontSize * 1.02
      const roleY = priceY - gapPriceRole - rolePillH
      const maxNameH = Math.max(20, roleY - gapRoleName - infoTop)

      let nameSize = Math.max(14, Math.min(32, cellW * 0.075, maxNameH * 0.72))
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.font = `700 ${nameSize}px "DM Sans", system-ui, sans-serif`
      let lines = wrapTextTwoLines(ctx, player?.name || 'Player', nameMaxW)
      while (lines.length === 2 && nameSize * 2.25 > maxNameH && nameSize > 12) {
        nameSize -= 1
        ctx.font = `700 ${nameSize}px "DM Sans", system-ui, sans-serif`
        lines = wrapTextTwoLines(ctx, player?.name || 'Player', nameMaxW)
      }
      const lineH = nameSize * 1.12
      const totalNameH = lines.length * lineH
      const nameStartY = infoTop + Math.max(0, (maxNameH - totalNameH) / 2)
      ctx.fillStyle = '#F8FAFC'
      lines.forEach((line, li) => {
        ctx.fillText(line, x + cellW / 2, nameStartY + li * lineH)
      })

      // Role badge (BAT / BOWL / ALL / WK)
      const roleCode = normalizeRoleCode(player?.role)
      const roleCol = getRoleColors(roleCode)
      ctx.font = `800 ${badgeFontSize}px "DM Sans", system-ui, sans-serif`
      const rolePillW = Math.max(56, ctx.measureText(roleCode).width + 26)
      drawRoundedRect(ctx, x + (cellW - rolePillW) / 2, roleY, rolePillW, rolePillH, rolePillH / 2)
      ctx.fillStyle = roleCol.solidBg
      ctx.fill()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = roleCol.solidBorder
      ctx.stroke()
      ctx.fillStyle = roleCol.text
      ctx.textBaseline = 'middle'
      ctx.fillText(roleCode, x + cellW / 2, roleY + rolePillH / 2 + 1)

      // Actual final sold price in Indian currency
      ctx.font = `800 ${priceFontSize}px "DM Sans", "JetBrains Mono", system-ui, sans-serif`
      ctx.fillStyle = '#F7B733'
      ctx.textBaseline = 'top'
      ctx.fillText(formatInrPrice(player?.price_paid_lakhs), x + cellW / 2, priceY)
    })
  }

  // Footer
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(padX, PAGE_H - footerH)
  ctx.lineTo(PAGE_W - padX, PAGE_H - footerH)
  ctx.stroke()

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = '600 20px "DM Sans", system-ui, sans-serif'
  ctx.fillStyle = '#94A3B8'
  ctx.fillText('auctionarena.org', padX, PAGE_H - footerH / 2)

  // Compact CC image attribution centered cleanly inside the existing footer (zero extra pages).
  const pageCredits = getPhotoAttributionsForPlayers(players)
  if (pageCredits.length > 0) {
    const creditText = pageCredits
      .map((c) => `${c.playerName}: ${c.creator} (${c.sourceLabel}, ${c.licenseLabel}, cropped/resized)`)
      .join('  |  ')
    ctx.textAlign = 'center'
    let creditFontSize = 14
    const maxCreditW = PAGE_W - padX * 2 - 420
    ctx.font = `500 ${creditFontSize}px "DM Sans", system-ui, sans-serif`
    while (ctx.measureText(`Photo credit — ${creditText}`).width > maxCreditW && creditFontSize > 10) {
      creditFontSize -= 1
      ctx.font = `500 ${creditFontSize}px "DM Sans", system-ui, sans-serif`
    }
    ctx.fillStyle = '#64748B'
    ctx.fillText(`Photo credit — ${creditText}`, PAGE_W / 2, PAGE_H - footerH / 2)
  }

  ctx.textAlign = 'right'
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#64748B'
  ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, PAGE_W - padX, PAGE_H - footerH / 2)

  return canvas
}

async function canvasToJpegBytes(canvas, quality = JPEG_QUALITY) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Could not encode PDF page image.'))
          return
        }
        try {
          const buf = await blob.arrayBuffer()
          resolve(new Uint8Array(buf))
        } catch (err) {
          reject(err)
        }
      },
      'image/jpeg',
      quality
    )
  })
}

async function generateSquadPdfBytes(squads, roomCode, onProgress, options = {}) {
  if (!Array.isArray(squads) || squads.length === 0) {
    throw new Error('No team squads available to export.')
  }
  const apiBaseUrl = options.apiBaseUrl ?? API_BASE_URL
  const photoMap = options.photoMap ?? null

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))])
    } catch {}
  }

  const imageCache = new Map()
  await preloadSquadImages(squads, imageCache, onProgress, apiBaseUrl, photoMap)

  const pages = []
  for (let i = 0; i < squads.length; i++) {
    onProgress?.({ stage: 'pages', done: i + 1, total: squads.length })
    const canvas = drawTeamPageCanvas({
      squad: squads[i],
      pageIndex: i,
      totalPages: squads.length,
      roomCode,
      imageCache,
      photoMap,
    })
    let jpegBytes
    try {
      jpegBytes = await canvasToJpegBytes(canvas)
    } catch {
      // Defensive retry without any external image if canvas became tainted unexpectedly
      const emptyCache = new Map()
      const cleanCanvas = drawTeamPageCanvas({
        squad: squads[i],
        pageIndex: i,
        totalPages: squads.length,
        roomCode,
        imageCache: emptyCache,
        photoMap,
      })
      jpegBytes = await canvasToJpegBytes(cleanCanvas)
    }
    pages.push({ widthPx: PAGE_W, heightPx: PAGE_H, jpegBytes })
    // Release backing store promptly for 10-team exports on mobile
    canvas.width = 0
    canvas.height = 0
    // Yield to keep UI responsive during large exports
    await new Promise((r) => setTimeout(r, 0))
  }

  return assemblePdfFromJpegPages(pages)
}

function triggerBlobDownload(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function downloadAllTeamsPdf(squads, roomCode, onProgress, options) {
  const pdfBytes = await generateSquadPdfBytes(squads, roomCode, onProgress, options)
  const filename = buildAllTeamsPdfFilename(roomCode)
  triggerBlobDownload(pdfBytes, filename)
  return { filename, pages: squads.length, bytes: pdfBytes.byteLength }
}

export async function downloadMyTeamPdf(squad, roomCode, onProgress, options) {
  if (!squad) throw new Error('No team linked to your account in this room.')
  const pdfBytes = await generateSquadPdfBytes([squad], roomCode, onProgress, options)
  const filename = buildMyTeamPdfFilename(squad.team_name, roomCode)
  triggerBlobDownload(pdfBytes, filename)
  return { filename, pages: 1, bytes: pdfBytes.byteLength }
}
