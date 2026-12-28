import { useContext, useEffect, useRef, useState } from 'react'
import { ADSENSE_CLIENT, ManualAuctionContext } from './AdSenseRouteGuard'

// One request per auction view, including StrictMode, breakpoint changes and tab switches.
// Only mount the unit in the visible layout. The route guard owns the shared script.
export default function LiveAuctionBanner({ requested, mobile = false, active = true }) {
  const manual = useContext(ManualAuctionContext)
  const host = useRef(null)
  const unit = useRef(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const element = host.current
    if (!manual || !active || mounted || requested.current || !element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width >= 300 && element.clientWidth >= 300 && !requested.current) {
        setMounted(true)
        observer.disconnect()
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [manual, active, mounted, requested])

  useEffect(() => {
    if (!manual || !active || !mounted || requested.current) return
    const frame = requestAnimationFrame(() => {
      if (!unit.current || unit.current.clientWidth < 300 || requested.current) return
      requested.current = true
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch (error) {
        console.warn('Live auction banner unavailable', error)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [manual, active, mounted, requested])

  if (!manual) return null
  return (
    <div ref={host} hidden={!active} className="shrink-0 mx-auto"
      style={{ width: mobile ? 'calc(100% - 16px)' : 'calc(100% - 300px)',
        maxWidth: mobile ? 468 : 728, paddingBlock: mounted ? 150 : 0 }}>
      {mounted && (
        <ins ref={unit} className="adsbygoogle"
          style={{ display: 'block', width: '100%', height: mobile ? 50 : 90 }}
          data-ad-client={ADSENSE_CLIENT} data-ad-slot="6339727655" />
      )}
    </div>
  )
}
