export const ADSENSE_CLIENT = 'ca-pub-3543205420609830'
export const ADSENSE_SCRIPT_ID = 'aa-adsense-script'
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
// Allow AdSense + Google's certified European regulations CMP to load on eligible public routes
// across all countries with NO custom pre-consent blocker or duplicate banner.
export function shouldLoadAds(pathname) {
  return isAdEligiblePath(pathname)
}

// Strict fail-closed initial pause logic while TCF state is unknown:
// - Ineligible route: ALWAYS pause ad requests (1).
// - Unknown TCF state (null/undefined): pause (1) while waiting for __tcfapi or CMP resolution
//   so we NEVER bypass consent before Google's CMP initializes.
// - Active EEA/UK/CH CMP dialog (gdprApplies === true && eventStatus !== 'tcloaded' && !== 'useractioncomplete'):
//   pause (1) until user makes a choice.
// - Resolved state (gdprApplies === false, eventStatus === 'tcloaded' / 'useractioncomplete',
//   or verified 'no_cmp_detected' after adsbygoogle.js loaded without __tcfapi/CMP dialog):
//   unpause (0) so Google serves personalized, non-personalized, or limited ads natively
//   according to consent signals, regional policies, and user choices.
export function shouldPauseAdRequests(pathname, tcfState = null) {
  if (!isAdEligiblePath(pathname)) return true
  if (!tcfState) return true
  if (tcfState.eventStatus === 'no_cmp_detected' && tcfState.gdprApplies === false) {
    return false
  }
  if (tcfState.gdprApplies === false) {
    return false
  }
  if (
    tcfState.gdprApplies === true &&
    (tcfState.eventStatus === 'tcloaded' || tcfState.eventStatus === 'useractioncomplete')
  ) {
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
