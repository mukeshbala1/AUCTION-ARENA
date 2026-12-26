import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ADSENSE_CLIENT,
  ADSENSE_SCRIPT_ID,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseAdRequests,
} from '../lib/adsenseGuard'

export { ADSENSE_CLIENT, ADSENSE_SCRIPT_ID, isAdEligiblePath, shouldLoadAds, shouldPauseAdRequests }

// Strictly targets ad units/wrappers only — NEVER Google CMP UI (.fc-consent-root, googlefc iframes).
const AD_NODE_SELECTOR =
  'ins.adsbygoogle, .google-auto-placed, iframe[id^="aswift_"], div[id^="google_ads_iframe_"]'

const CMP_UI_SELECTOR = '.fc-consent-root, .fc-dialog-container, iframe[name^="googlefc"]'
const NO_CMP_CHECK_DELAY_MS = 2500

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
  const [tcfState, setTcfState] = useState(null)
  const [scriptLoaded, setScriptLoaded] = useState(false)

  // Listen to Google CMP / IAB TCF v2.2 consent updates when __tcfapi is available.
  useEffect(() => {
    if (typeof window === 'undefined') return
    let active = true
    let registered = false
    let listenerId = null

    const onTcfEvent = (tcData, success) => {
      if (!active || !success || !tcData) return
      if (tcData.listenerId !== undefined) listenerId = tcData.listenerId
      setTcfState({
        gdprApplies: tcData.gdprApplies,
        eventStatus: tcData.eventStatus,
        tcString: Boolean(tcData.tcString),
      })
    }

    const attach = () => {
      if (registered || typeof window.__tcfapi !== 'function') return
      try {
        window.__tcfapi('addEventListener', 2, onTcfEvent)
        registered = true
      } catch {}
    }

    attach()
    // Google's certified CMP registers __tcfapi asynchronously via googlefc.
    window.googlefc = window.googlefc || {}
    window.googlefc.callbackQueue = window.googlefc.callbackQueue || []
    try {
      window.googlefc.callbackQueue.push({
        CONSENT_API_READY: () => attach(),
        CONSENT_DATA_READY: () => attach(),
      })
    } catch {}

    const retry = setTimeout(attach, 1000)

    return () => {
      active = false
      clearTimeout(retry)
      if (registered && listenerId !== null && typeof window.__tcfapi === 'function') {
        try {
          window.__tcfapi('removeEventListener', 2, () => {}, listenerId)
        } catch {}
      }
    }
  }, [])

  // After adsbygoogle.js loads on an eligible route, wait briefly for Google CMP / __tcfapi.
  // Only if __tcfapi is absent AND no CMP UI is rendered do we classify the session as non-EEA
  // (no_cmp_detected) so countries outside EEA/UK/CH receive normal Google ad coverage.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!shouldLoadAds(pathname) || !scriptLoaded || tcfState !== null) return

    const timer = setTimeout(() => {
      const hasTcf = typeof window.__tcfapi === 'function'
      const hasCmpUi = Boolean(document.querySelector(CMP_UI_SELECTOR))
      if (!hasTcf && !hasCmpUi) {
        setTcfState((prev) =>
          prev === null ? { gdprApplies: false, eventStatus: 'no_cmp_detected', tcString: false } : prev
        )
      }
    }, NO_CMP_CHECK_DELAY_MS)

    return () => clearTimeout(timer)
  }, [pathname, scriptLoaded, tcfState])

  // Manage AdSense script injection and strict route-based exclusions.
  useEffect(() => {
    const eligible = shouldLoadAds(pathname)
    const paused = shouldPauseAdRequests(pathname, tcfState)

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

    // Load adsbygoogle.js once on eligible public routes (starting with pauseAdRequests = 1
    // until TCF consent state resolves) so Google's certified CMP initializes natively first.
    const existing = document.getElementById(ADSENSE_SCRIPT_ID)
    if (existing) {
      if (existing.dataset.loaded === 'true') setScriptLoaded(true)
      return
    }
    const script = document.createElement('script')
    script.id = ADSENSE_SCRIPT_ID
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true'
      setScriptLoaded(true)
    })
    document.head.appendChild(script)
  }, [pathname, tcfState])

  return null
}
