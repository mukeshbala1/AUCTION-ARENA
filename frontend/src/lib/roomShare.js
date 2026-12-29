export const PRODUCTION_SHARE_ORIGIN = 'https://auctionarena.org'
export const PENDING_JOIN_CODE_KEY = 'aa_pending_join_code'
const PENDING_JOIN_TTL_MS = 30 * 60 * 1000 // 30 minutes

const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/

export function sanitizeRoomCode(rawCode) {
  const input = String(rawCode || '').trim().toUpperCase()
  if (!input || /[^A-Z0-9\s-]/.test(input)) return ''
  const cleaned = input.replace(/[\s-]/g, '')
  return ROOM_CODE_PATTERN.test(cleaned) ? cleaned : ''
}

export function buildRoomInviteUrl(rawCode, origin = PRODUCTION_SHARE_ORIGIN) {
  const code = sanitizeRoomCode(rawCode)
  if (!code) return `${origin}/join`
  return `${origin}/join?code=${encodeURIComponent(code)}`
}

export function getSportInviteDetails(sport) {
  switch (sport) {
    case 'ipl_legends':
      return {
        emoji: '🏆',
        phrase: 'live Greatest IPL Players auction',
        label: 'Greatest IPL Players',
      }
    case 'football':
      return {
        emoji: '⚽',
        phrase: 'live football auction',
        label: 'World Football',
      }
    case 'kabaddi':
      return {
        emoji: '🏟️',
        phrase: 'live auction room',
        label: 'Auction Room',
      }
    case 'ipl':
    default:
      return {
        emoji: '🏏',
        phrase: 'live cricket auction',
        label: 'Indian Premier League',
      }
  }
}

export function buildRoomInviteMessage({ roomCode, sport, roomName, inviteUrl, format = 'plain' }) {
  const code = sanitizeRoomCode(roomCode)
  const url = inviteUrl || buildRoomInviteUrl(code)
  const { emoji, phrase } = getSportInviteDetails(sport)
  const cleanName = String(roomName || '').trim().slice(0, 60)
  const bold = (text) => (format === 'whatsapp' ? `*${text}*` : text)
  const roomLine = cleanName ? `\n${bold('Room:')} ${cleanName}\n` : ''

  return `${emoji} ${bold("You're invited to Auction Arena!")}

Join my ${phrase}, bid for your favourite players and build your dream team!${roomLine}
\u{1F511} ${bold('Room Code:')} ${code}

\u{1F517} ${bold('Join Now:')} ${url}

Don't miss the action! \u{1F525}`
}

export function buildShareUrls({ roomCode, sport, roomName, inviteUrl }) {
  const code = sanitizeRoomCode(roomCode)
  const url = inviteUrl || buildRoomInviteUrl(code)
  const message = buildRoomInviteMessage({ roomCode: code, sport, roomName, inviteUrl: url, format: 'plain' })
  const whatsappMessage = buildRoomInviteMessage({ roomCode: code, sport, roomName, inviteUrl: url, format: 'whatsapp' })
  const { emoji, phrase } = getSportInviteDetails(sport)
  const messageWithoutUrl = `${emoji} You're invited to Auction Arena! Join my ${phrase}, bid for your favourite players and build your dream team! Room Code: ${code} \u{1F525}`
  const emailSubject = `Join my Auction Arena room (${code})`

  return {
    message,
    whatsappMessage,
    emailSubject,
    // api.whatsapp.com avoids wa.me's redirect hop that can replace 4-byte UTF-8 emojis with U+FFFD on desktop clients
    whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappMessage)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(messageWithoutUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(messageWithoutUrl)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(messageWithoutUrl)}&url=${encodeURIComponent(url)}`,
    sms: `sms:?&body=${encodeURIComponent(message)}`,
    email: `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(message)}`,
  }
}

export async function copyTextSafely(text) {
  const value = String(text || '')
  if (!value) return false

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fall through to legacy execCommand copy fallback
    }
  }

  if (typeof document === 'undefined') return false
  try {
    const el = document.createElement('textarea')
    el.value = value
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.top = '-9999px'
    el.style.left = '-9999px'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.focus()
    el.select()
    el.setSelectionRange(0, value.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

export function canUseNativeShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

export async function triggerNativeShare({ title, text, url }) {
  if (!canUseNativeShare()) {
    return { status: 'unavailable' }
  }
  try {
    await navigator.share({ title, text, url })
    return { status: 'shared' }
  } catch (error) {
    if (error?.name === 'AbortError') {
      return { status: 'cancelled' }
    }
    return { status: 'error', error }
  }
}

export function savePendingJoinCode(rawCode) {
  const code = sanitizeRoomCode(rawCode)
  if (!code || typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(
      PENDING_JOIN_CODE_KEY,
      JSON.stringify({ code, savedAt: Date.now() })
    )
    return true
  } catch {
    return false
  }
}

export function readPendingJoinCode() {
  if (typeof window === 'undefined') return ''
  try {
    const raw = window.localStorage.getItem(PENDING_JOIN_CODE_KEY)
    if (!raw) return ''
    const parsed = JSON.parse(raw)
    const code = sanitizeRoomCode(parsed?.code)
    const savedAt = Number(parsed?.savedAt || 0)
    if (!code || !savedAt || Date.now() - savedAt > PENDING_JOIN_TTL_MS) {
      window.localStorage.removeItem(PENDING_JOIN_CODE_KEY)
      return ''
    }
    return code
  } catch {
    try {
      window.localStorage.removeItem(PENDING_JOIN_CODE_KEY)
    } catch {}
    return ''
  }
}

export function clearPendingJoinCode() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(PENDING_JOIN_CODE_KEY)
  } catch {}
}

export function consumePostAuthRoute(defaultPath = '/dashboard') {
  const code = readPendingJoinCode()
  if (!code) return defaultPath
  clearPendingJoinCode()
  return `/join?code=${encodeURIComponent(code)}`
}
