export const ADSENSE_CLIENT = 'ca-pub-3543205420609830'
export const ADSENSE_PUB_ID = ADSENSE_CLIENT.replace(/^ca-/, '')
export const ADSENSE_SCRIPT_ID = 'aa-adsense-script'
export const OPEN_COOKIE_SETTINGS_EVENT = 'aa:open-cookie-settings'

// Protected pages opt in only after mounting meaningful content for this location.
export function isAdEligiblePath(pathname = '/', contentReady = false) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/'
  if (clean === '/dashboard' || /^\/(lobby|squads|analysis)\/[^/?#]+$/.test(clean)) {
    return contentReady === true
  }
  if (clean === '/') return true
  if (clean === '/guides' || clean.startsWith('/guides/')) return true
  if (clean === '/rules' || clean === '/help' || clean === '/changelog') return true
  if (clean === '/about' || clean === '/how-it-works' || clean === '/gallery') return true
  return false
}

// Keep both auction sections excluded in the AdSense Auto ads dashboard.
export function manualAuctionSlot(pathname, contentReady = false) {
  if (contentReady !== true) return null
  const match = /^\/(auction|reauction)\/[^/?#]+\/?$/.exec(pathname)
  if (!match) return null
  return match[1] === 'reauction' ? '6383959686' : '6339727655'
}

export function isManualAuctionPath(pathname, contentReady = false) {
  return manualAuctionSlot(pathname, contentReady) !== null
}

// Standard official AdSense integration:
// Load only the official AdSense tag (adsbygoogle.js) on eligible routes.
// Google natively handles European regulations CMP prompting, IAB TCF v2.2 signals,
// and eligibility for personalized, non-personalized, or limited ads worldwide.
// No custom country blocks, no spoofed signals, and no timeout-based region guessing.
export function shouldLoadAds(pathname, contentReady = false) {
  return isAdEligiblePath(pathname, contentReady) || isManualAuctionPath(pathname, contentReady)
}

// Best-effort client-side guard for SPA route exclusions only.
// Note: DOM cleanup and pauseAdRequests are NOT Google's guaranteed SPA exclusion mechanism;
// pair this with AdSense Dashboard → Auto Ads → Page exclusions (or manual ad units).
export function shouldPauseForExcludedRoute(pathname, contentReady = false) {
  return !shouldLoadAds(pathname, contentReady)
}

// Official Google Funding Choices / Privacy & messaging revocation API:
// https://developers.google.com/funding-choices/fc-api-docs
export function triggerGoogleCmpRevocation(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return { invoked: false, mode: 'unavailable' }
  try {
    if (win.googlefc && typeof win.googlefc.showRevocationMessage === 'function') {
      if (Array.isArray(win.googlefc.callbackQueue)) {
        win.googlefc.callbackQueue.push(win.googlefc.showRevocationMessage)
        return { invoked: true, mode: 'queued_official' }
      }
      win.googlefc.showRevocationMessage()
      return { invoked: true, mode: 'direct' }
    }
    if (win.googlefc && Array.isArray(win.googlefc.callbackQueue)) {
      win.googlefc.callbackQueue.push(() => {
        if (typeof win.googlefc?.showRevocationMessage === 'function') {
          win.googlefc.showRevocationMessage()
        }
      })
      return { invoked: true, mode: 'queued' }
    }
  } catch {
    return { invoked: false, mode: 'error' }
  }
  return { invoked: false, mode: 'unavailable' }
}
