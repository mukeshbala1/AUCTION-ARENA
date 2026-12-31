export const NEW_YEAR_TIMEZONE = 'Asia/Kolkata'

// Single consistent Happy New Year 2027 window:
// Activation:   31 December 2026, 12:00:00 AM IST
// Deactivation: 3 January 2027, 12:00:00 AM IST (active throughout 31 Dec 2026, 1 Jan, and 2 Jan 2027)
export const NEW_YEAR_START_ISO = '2026-12-31T00:00:00+05:30'
export const NEW_YEAR_END_ISO = '2027-01-03T00:00:00+05:30'

export const NEW_YEAR_START_MS = Date.parse(NEW_YEAR_START_ISO)
export const NEW_YEAR_END_MS = Date.parse(NEW_YEAR_END_ISO)

const istFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: NEW_YEAR_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function getNewYearIstParts(now = Date.now()) {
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

export function getNextNewYearTransitionMs(now = Date.now()) {
  const ts = now instanceof Date ? now.getTime() : Number(now)
  if (!Number.isFinite(ts)) return null
  if (ts < NEW_YEAR_START_MS) return NEW_YEAR_START_MS - ts
  if (ts < NEW_YEAR_END_MS) return NEW_YEAR_END_MS - ts
  return null
}

export function evaluateNewYearTheme({
  now = Date.now(),
  emergencyDisabled = false,
  previewMode = null,
  allowPreview = false,
} = {}) {
  const timestamp = now instanceof Date ? now.getTime() : Number(now)
  const ist = getNewYearIstParts(timestamp)

  if (emergencyDisabled) {
    return {
      active: false,
      mode: 'off',
      themeId: 'normal',
      istHour: ist.hour,
      istDateKey: ist.dateKey,
      isEmergencyDisabled: true,
      isPreview: false,
    }
  }

  if (allowPreview && (previewMode === 'on' || previewMode === 'off')) {
    const active = previewMode === 'on'
    return {
      active,
      mode: active ? 'active' : 'off',
      themeId: active ? 'newyear-2027' : 'normal',
      istHour: ist.hour,
      istDateKey: ist.dateKey,
      isEmergencyDisabled: false,
      isPreview: true,
    }
  }

  const isInWindow = timestamp >= NEW_YEAR_START_MS && timestamp < NEW_YEAR_END_MS
  return {
    active: isInWindow,
    mode: isInWindow ? 'active' : 'off',
    themeId: isInWindow ? 'newyear-2027' : 'normal',
    istHour: ist.hour,
    istDateKey: ist.dateKey,
    isEmergencyDisabled: false,
    isPreview: false,
  }
}

export function isNewYearEmergencyDisabled() {
  try {
    if (import.meta.env?.VITE_DISABLE_NEW_YEAR === 'true') return true
    if (typeof window !== 'undefined' && window.localStorage?.getItem('aa_disable_new_year') === 'true') {
      return true
    }
  } catch {
    // Ignore storage access errors
  }
  return false
}

export function readDevNewYearPreview() {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return null
  try {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('newyear')
    if (fromQuery === 'on' || fromQuery === 'off') {
      window.localStorage?.setItem('aa_newyear_preview', fromQuery)
      return fromQuery
    }
    if (fromQuery === 'auto') {
      window.localStorage?.removeItem('aa_newyear_preview')
      return null
    }
    const stored = window.localStorage?.getItem('aa_newyear_preview')
    if (stored === 'on' || stored === 'off') return stored
  } catch {
    return null
  }
  return null
}

export function writeDevNewYearPreview(mode) {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return
  try {
    if (mode === 'on' || mode === 'off') {
      window.localStorage?.setItem('aa_newyear_preview', mode)
    } else {
      window.localStorage?.removeItem('aa_newyear_preview')
    }
  } catch {
    // Ignore storage access errors
  }
}
