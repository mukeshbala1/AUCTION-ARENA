import { useContext, useEffect, useRef } from 'react'
import { ADSENSE_CLIENT, ManualAuctionContext } from './AdSenseRouteGuard'

// One DOM slot survives viewport changes, tab switches, bids and new lots.
// Auto ads stay excluded for both sections in the AdSense dashboard.
export default function LiveAuctionBanner({ bidTab }) {
  const slot = useContext(ManualAuctionContext)
  const unit = useRef(null)

  useEffect(() => {
    const node = unit.current
    if (!slot || !node) return
    const observer = new ResizeObserver(() => {
      if (!node.isConnected || node.clientWidth < 300 || !node.clientHeight) return
      observer.disconnect()
      if (node.dataset.requested || node.hasAttribute('data-adsbygoogle-status')) return
      node.dataset.requested = 'true'
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch (error) {
        console.warn('Auction banner unavailable', error)
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [slot])

  if (!slot) return null
  return (
    <div className={`auction-banner ${bidTab ? '' : 'auction-banner--other-tab'}`}>
      <ins key={slot} ref={unit} className="adsbygoogle auction-banner-unit"
        data-ad-client={ADSENSE_CLIENT} data-ad-slot={slot} />
    </div>
  )
}
