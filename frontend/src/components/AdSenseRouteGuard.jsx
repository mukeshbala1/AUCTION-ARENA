import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  CONSENT_KEY,
  isAdEligiblePath,
  hasAdConsent,
  shouldLoadAds,
} from '../lib/adsenseGuard'

export { ADSENSE_CLIENT, ADSENSE_SCRIPT_ID, CONSENT_KEY, isAdEligiblePath, hasAdConsent, shouldLoadAds }

const AD_NODE_SELECTOR =
  'ins.adsbygoogle, .google-auto-placed, iframe[id^="aswift_"], div[id^="google_ads_iframe_"]'

function purgeAdElements() {
  if (typeof document === 'undefined') return
  document.querySelectorAll(AD_NODE_SELECTOR).forEach((el) => {
    try {
      el.remove()
    } catch {}
  })
}

export default function AdSenseRouteGuard({ consentState }) {
  const { pathname } = useLocation()

  useEffect(() => {
    const allowed = shouldLoadAds(pathname, consentState)
    const consented =
      consentState === 'accepted' ||
      (consentState !== 'essential' && consentState !== 'withdrawn' && hasAdConsent())

    if (!allowed) {
      // Pause AdSense requests immediately even if adsbygoogle.js was already loaded
      // on an earlier public editorial route during SPA navigation.
      if (typeof window !== 'undefined') {
        window.adsbygoogle = window.adsbygoogle || []
        window.adsbygoogle.pauseAdRequests = 1
      }
      purgeAdElements()

      // If consent was explicitly withdrawn, also remove the script element itself.
      if (!consented) {
        document.getElementById(ADSENSE_SCRIPT_ID)?.remove()
      }

      // Guard against async auto-ad injections arriving after SPA transition.
      const observer = new MutationObserver(() => {
        purgeAdElements()
      })
      observer.observe(document.documentElement, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    if (typeof window !== 'undefined') {
      window.adsbygoogle = window.adsbygoogle || []
      window.adsbygoogle.pauseAdRequests = 0
    }

    if (document.getElementById(ADSENSE_SCRIPT_ID)) return
    const script = document.createElement('script')
    script.id = ADSENSE_SCRIPT_ID
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`
    document.head.appendChild(script)
  }, [pathname, consentState])

  return null
}
