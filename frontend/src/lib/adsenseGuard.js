export const ADSENSE_CLIENT = 'ca-pub-3543205420609830'
export const ADSENSE_PUB_ID = ADSENSE_CLIENT.replace(/^ca-/, '')
export const ADSENSE_SCRIPT_ID = 'aa-adsense-script'
export const GOOGLEFC_SCRIPT_ID = 'aa-googlefc-script'
export const GOOGLEFC_SCRIPT_URL = `https://fundingchoicesmessages.google.com/i/${ADSENSE_PUB_ID}?ers=1`
export const OPEN_COOKIE_SETTINGS_EVENT = 'aa:open-cookie-settings'

// Strict route-based allowlist: ONLY rich editorial/informational public pages may serve AdSense.
// Ads are NEVER loaded or displayed on login, setup, loading, empty, room-creation, lobby, live
// auction/re-auction bidding, results, export, admin, demo, or legal/contact pages.
export function isAdEligiblePath(pathname = '/') {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/'
  if (clean === '/') return true
  if (clean === '/guides' || clean.startsWith('/guides/')) return true
  if (clean === '/rules' || clean === '/help' || clean === '/changelog') return true
  if (clean === '/about' || clean === '/how-it-works' || clean === '/gallery') return true
  return false
}

// Option A + Google Default:
// Allow AdSense + Google's official certified European regulations CMP (Funding Choices)
// to load on eligible public routes across all countries with NO custom pre-consent blocker.
export function shouldLoadAds(pathname) {
  return isAdEligiblePath(pathname)
}

// Strict authoritative pause logic (ZERO timeout-based region guessing):
// - Ineligible route: ALWAYS pause ad requests (1).
// - Unknown state (null/undefined): pause (1) until Google's CMP / TCF v2.2 resolves.
// - Active EEA/UK/CH CMP dialog (gdprApplies === true && eventStatus not resolved): pause (1).
// - Authoritative resolution ONLY:
//   1. __tcfapi reports gdprApplies === false
//   2. __tcfapi reports gdprApplies === true with eventStatus 'tcloaded' or 'useractioncomplete'
//   3. Google's Funding Choices script itself appends the 'googlefcInactive' iframe
//      (signaling Google determined the European regulations message does not apply here)
//      and no TCF dialog is open.
export function shouldPauseAdRequests(pathname, consentState = null) {
  if (!isAdEligiblePath(pathname)) return true
  if (!consentState) return true

  if (consentState.gdprApplies === true) {
    if (consentState.eventStatus === 'tcloaded' || consentState.eventStatus === 'useractioncomplete') {
      return false
    }
    return true
  }

  if (consentState.gdprApplies === false) {
    return false
  }

  if (consentState.googlefcInactive === true && consentState.eventStatus !== 'cmpuishown') {
    return false
  }

  return true
}

export function triggerGoogleCmpRevocation(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return { invoked: false, mode: 'unavailable' }
  try {
    if (win.googlefc && typeof win.googlefc.showRevocationMessage === 'function') {
      win.googlefc.showRevocationMessage()
      return { invoked: true, mode: 'direct' }
    }
    if (win.googlefc && Array.isArray(win.googlefc.callbackQueue)) {
      let called = false
      win.googlefc.callbackQueue.push(() => {
        if (typeof win.googlefc?.showRevocationMessage === 'function') {
          win.googlefc.showRevocationMessage()
          called = true
        }
      })
      return { invoked: true, mode: called ? 'direct' : 'queued' }
    }
  } catch {
    return { invoked: false, mode: 'error' }
  }
  return { invoked: false, mode: 'unavailable' }
}
