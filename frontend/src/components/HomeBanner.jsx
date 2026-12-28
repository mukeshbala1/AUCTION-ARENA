import ResponsiveBanner from './ResponsiveBanner'

export default function HomeBanner({ slot, className = '' }) {
  return <ResponsiveBanner slot={slot} className={`relative z-10 ${className}`} lazy fullWidth />
}
