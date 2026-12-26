import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  GOOGLEFC_SCRIPT_ID,
  GOOGLEFC_SCRIPT_URL,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseAdRequests,
} from '../lib/adsenseGuard'

export {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  GOOGLEFC_SCRIPT_ID,
  GOOGLEFC_SCRIPT_URL,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseAdRequests,
}

// Strictly targets ad units/wrappers only — NEVER Google CMP UI (.fc-consent-root, googlefc iframes).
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

// Official Google Funding Choices / Privacy & messaging presence signal iframe.
// Eliminates Google's "adsense_fc_has_namespace_but_no_iframes" condition.
function ensureGooglefcPresentFrame() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  if (window.frames?.googlefcPresent || document.querySelector('iframe[name="googlefcPresent"]')) {
    return
  }
  const append = () => {
    if (!document.body) {
      setTimeout(append, 10)
      return
    }
    if (document.querySelector('iframe[name="googlefcPresent"]')) return
    const iframe = document.createElement('iframe')
    iframe.name = 'googlefcPresent'
    iframe.style.cssText =
      'display:none;width:0;height:0;border:none;z-index:-1000;left:-1000px;top:-1000px;'
    document.body.appendChild(iframe)
  }
  append()
}

export default function AdSenseRouteGuard() {
  const { pathname } = useLocation()
  const [consentState, setConsentState] = useState(null)
  const eligible = shouldLoadAds(pathname)

  // Attach authoritative Google CMP listeners (Funding Choices + IAB TCF v2.2)
  // ONLY on eligible public routes so excluded pages never initialize Google CMP namespaces.
  useEffect(() => {
    if (!eligible || typeof window === 'undefined' || typeof document === 'undefined') return

    let active = true
    let registered = false
    let listenerId = null

    const onTcfEvent = (tcData, success) => {
      if (!active || !success || !tcData) return
      if (tcData.listenerId !== undefined) listenerId = tcData.listenerId
      setConsentState((prev) => ({
        ...prev,
        gdprApplies: tcData.gdprApplies,
        eventStatus: tcData.eventStatus,
        tcString: Boolean(tcData.tcString),
      }))
    }

    const attachTcf = () => {
      if (registered || typeof window.__tcfapi !== 'function') return
      try {
        window.__tcfapi('addEventListener', 2, onTcfEvent)
        registered = true
      } catch {}
    }

    const checkGooglefcInactive = () => {
      if (!active) return
      const inactive = Boolean(
        window.frames?.googlefcInactive || document.querySelector('iframe[name="googlefcInactive"]')
      )
      if (inactive) {
        setConsentState((prev) => (prev?.googlefcInactive ? prev : { ...prev, googlefcInactive: true }))
      }
    }

    ensureGooglefcPresentFrame()
    window.googlefc = window.googlefc || {}
    window.googlefc.callbackQueue = window.googlefc.callbackQueue || []
    try {
      window.googlefc.callbackQueue.push({
        CONSENT_API_READY: () => attachTcf(),
        CONSENT_DATA_READY: () => {
          attachTcf()
          checkGooglefcInactive()
        },
      })
    } catch {}

    attachTcf()
    checkGooglefcInactive()

    // Observe Google's own Funding Choices iframe signals (no timeout-based region guessing!).
    const fcObserver = new MutationObserver(() => {
      attachTcf()
      checkGooglefcInactive()
    })
    fcObserver.observe(document.documentElement, { childList: true, subtree: true })

    return () => {
      active = false
      fcObserver.disconnect()
      if (registered && listenerId !== null && typeof window.__tcfapi === 'function') {
        try {
          window.__tcfapi('removeEventListener', 2, () => {}, listenerId)
        } catch {}
      }
    }
  }, [eligible])

  // Manage Funding Choices script, AdSense script, and strict route-based exclusions.
  useEffect(() => {
    const paused = shouldPauseAdRequests(pathname, consentState)

    if (typeof window !== 'undefined') {
      window.adsbygoogle = window.adsbygoogle || []
      window.adsbygoogle.pauseAdRequests = paused ? 1 : 0
    }

    if (!eligible) {
      purgeAdElements()
      // Guard against async auto-ad injections arriving after SPA navigation.
      // Does NOT affect Google CMP containers (.fc-consent-root / googlefc iframes).
      const observer = new MutationObserver(() => {
        purgeAdElements()
      })
      observer.observe(document.documentElement, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    // 1. Ensure Google's official Funding Choices presence iframe + script load first.
    ensureGooglefcPresentFrame()
    if (!document.getElementById(GOOGLEFC_SCRIPT_ID)) {
      const fcScript = document.createElement('script')
      fcScript.id = GOOGLEFC_SCRIPT_ID
      fcScript.async = true
      fcScript.src = GOOGLEFC_SCRIPT_URL
      document.head.appendChild(fcScript)
    }

    // 2. Load AdSense script once on eligible public routes (starts paused until Google CMP resolves).
    if (!document.getElementById(ADSENSE_SCRIPT_ID)) {
      const script = document.createElement('script')
      script.id = ADSENSE_SCRIPT_ID
      script.async = true
      script.crossOrigin = 'anonymous'
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`
      document.head.appendChild(script)
    }
  }, [pathname, eligible, consentState])

  return null
}
