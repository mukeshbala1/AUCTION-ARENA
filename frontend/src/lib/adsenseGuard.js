export const ADSENSE_CLIENT = 'ca-pub-3543205420609830'
export const ADSENSE_SCRIPT_ID = 'aa-adsense-script'
export const CONSENT_KEY = 'aa_cookie_consent'

// Strict allowlist: ONLY rich editorial/informational public pages may load AdSense.
// Ads are NEVER loaded on login, setup, loading, empty, room-creation, lobby, live
// auction/re-auction bidding, results, export, admin, demo, or legal/contact pages.
export function isAdEligiblePath(pathname = '/') {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/'
  if (clean === '/') return true
  if (clean === '/guides' || clean.startsWith('/guides/')) return true
  if (clean === '/rules' || clean === '/help' || clean === '/changelog') return true
  if (clean === '/about' || clean === '/how-it-works' || clean === '/gallery') return true
  return false
}

export function hasAdConsent(storage) {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
    return store?.getItem(CONSENT_KEY) === 'accepted'
  } catch {
    return false
  }
}

export function shouldLoadAds(pathname, consentState, storage) {
  if (!isAdEligiblePath(pathname)) return false
  if (consentState === 'essential' || consentState === 'withdrawn') return false
  if (consentState === 'accepted') return true
  return hasAdConsent(storage)
}
