export const CHRISTMAS_TIMEZONE = 'Asia/Kolkata'

// Active window: 23 Dec 2026 00:00:00 IST through 28 Dec 2026 23:59:59.999 IST
// Automatically deactivates at 29 Dec 2026 00:00:00 IST
export const CHRISTMAS_START_ISO = '2026-12-23T00:00:00+05:30'
export const CHRISTMAS_END_ISO = '2026-12-29T00:00:00+05:30'

export const CHRISTMAS_START_MS = Date.parse(CHRISTMAS_START_ISO)
export const CHRISTMAS_END_MS = Date.parse(CHRISTMAS_END_ISO)

// Day Mode: 06:00 AM to 05:59:59 PM IST
// Night Mode: 06:00 PM to 05:59:59 AM IST
export const DAY_START_HOUR_IST = 6
export const NIGHT_START_HOUR_IST = 18

const istFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: CHRISTMAS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function getIstParts(now = Date.now()) {
  const date = now instanceof Date ? now : new Date(now)
  const parts = istFormatter.formatToParts(date)
  const map = {}
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value
  }
  const hour = Number(map.hour) % 24
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
    dateKey: `${map.year}-${map.month}-${map.day}`,
  }
}

export function getChristmasModeFromIstHour(istHour) {
  const h = Number(istHour)
  return h >= DAY_START_HOUR_IST && h < NIGHT_START_HOUR_IST ? 'day' : 'night'
}

export function evaluateChristmasTheme({
  now = Date.now(),
  emergencyDisabled = false,
  previewMode = null,
  allowPreview = false,
} = {}) {
  const timestamp = now instanceof Date ? now.getTime() : Number(now)
  const ist = getIstParts(timestamp)

  if (emergencyDisabled) {
    return {
      active: false,
      mode: 'off',
      isDay: false,
      isNight: false,
      istHour: ist.hour,
      istDateKey: ist.dateKey,
      isEmergencyDisabled: true,
      isPreview: false,
    }
  }

  if (allowPreview && (previewMode === 'day' || previewMode === 'night' || previewMode === 'off')) {
    const active = previewMode !== 'off'
    return {
      active,
      mode: previewMode,
      isDay: previewMode === 'day',
      isNight: previewMode === 'night',
      istHour: ist.hour,
      istDateKey: ist.dateKey,
      isEmergencyDisabled: false,
      isPreview: true,
    }
  }

  const isInWindow = timestamp >= CHRISTMAS_START_MS && timestamp < CHRISTMAS_END_MS
  if (!isInWindow) {
    return {
      active: false,
      mode: 'off',
      isDay: false,
      isNight: false,
      istHour: ist.hour,
      istDateKey: ist.dateKey,
      isEmergencyDisabled: false,
      isPreview: false,
    }
  }

  const mode = getChristmasModeFromIstHour(ist.hour)
  return {
    active: true,
    mode,
    isDay: mode === 'day',
    isNight: mode === 'night',
    istHour: ist.hour,
    istDateKey: ist.dateKey,
    isEmergencyDisabled: false,
    isPreview: false,
  }
}

export function isChristmasEmergencyDisabled() {
  try {
    if (import.meta.env?.VITE_DISABLE_CHRISTMAS === 'true') return true
    if (typeof window !== 'undefined' && window.localStorage?.getItem('aa_disable_christmas') === 'true') {
      return true
    }
  } catch {
    // Ignore storage access errors
  }
  return false
}

export function readDevChristmasPreview() {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return null
  try {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('christmas')
    if (fromQuery === 'day' || fromQuery === 'night' || fromQuery === 'off') {
      window.localStorage?.setItem('aa_christmas_preview', fromQuery)
      return fromQuery
    }
    if (fromQuery === 'auto') {
      window.localStorage?.removeItem('aa_christmas_preview')
      return null
    }
    const stored = window.localStorage?.getItem('aa_christmas_preview')
    if (stored === 'day' || stored === 'night' || stored === 'off') return stored
  } catch {
    return null
  }
  return null
}

export function writeDevChristmasPreview(mode) {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return
  try {
    if (mode === 'day' || mode === 'night' || mode === 'off') {
      window.localStorage?.setItem('aa_christmas_preview', mode)
    } else {
      window.localStorage?.removeItem('aa_christmas_preview')
    }
  } catch {
    // Ignore storage access errors
  }
}
