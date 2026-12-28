import { useContext } from 'react'
import { ManualAuctionContext } from './AdSenseRouteGuard'
import ResponsiveBanner from './ResponsiveBanner'

export default function LiveAuctionBanner({ bidTab }) {
  const slot = useContext(ManualAuctionContext)
  if (!slot) return null

  // Keep the same unit across lots and tabs, confined to the central column.
  return (
    <ResponsiveBanner slot={slot}
      className={`auction-banner ${bidTab ? '' : 'auction-banner--other-tab'}`} />
  )
}
