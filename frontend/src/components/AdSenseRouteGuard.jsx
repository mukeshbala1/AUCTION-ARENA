import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseForExcludedRoute,
} from '../lib/adsenseGuard'

export {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseForExcludedRoute,
}

// Best-effort selector for ad units/wrappers only — NEVER touches Google CMP UI elements.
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

export default function AdSenseRouteGuard() {
  const { pathname } = useLocation()
  const eligible = shouldLoadAds(pathname)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    // Best-effort SPA route exclusion: when on an excluded route, pause new requests if the
    // adsbygoogle namespace already exists and remove injected ad nodes. Never pre-create
    // window.googlefc stubs (avoids Google's "adsense_fc_has_namespace_but_no_iframes" beacon).
    if (shouldPauseForExcludedRoute(pathname)) {
      if (window.adsbygoogle) {
        window.adsbygoogle.pauseAdRequests = 1
      }
      purgeAdElements()
      const observer = new MutationObserver(() => {
        purgeAdElements()
      })
      observer.observe(document.documentElement, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    // Resume requests when returning to an eligible public editorial route via SPA navigation.
    if (window.adsbygoogle) {
      window.adsbygoogle.pauseAdRequests = 0
    }

    // Load the standard official AdSense tag once on eligible public routes.
    // Google natively initializes its certified European regulations CMP and manages
    // personalized, non-personalized, and limited ad eligibility across all regions.
    if (!document.getElementById(ADSENSE_SCRIPT_ID)) {
      const script = document.createElement('script')
      script.id = ADSENSE_SCRIPT_ID
      script.async = true
      script.crossOrigin = 'anonymous'
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`
      document.head.appendChild(script)
    }
  }, [pathname, eligible])

  return null
}
