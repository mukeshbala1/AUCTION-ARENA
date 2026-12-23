import { useEffect, useState } from 'react'

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleChange = (event) => setReduced(event.matches)
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange)
      return () => mediaQuery.removeEventListener('change', handleChange)
    }
    mediaQuery.addListener(handleChange)
    return () => mediaQuery.removeListener(handleChange)
  }, [])

  return reduced
}

export default function AuctionStatusBanner({ visible, message, mobile = false }) {
  const prefersReducedMotion = usePrefersReducedMotion()

  if (!visible || !message) return null

  const containerClass = mobile ? 'px-3 pt-3' : 'w-full max-w-[460px] mb-4'

  return (
    <div className={containerClass} role="status" aria-live="polite">
      <div
        className="w-full overflow-hidden rounded-lg"
        style={{
          background: 'rgba(216,90,48,0.1)',
          border: '0.5px solid rgba(216,90,48,0.3)',
        }}
      >
        {prefersReducedMotion ? (
          <div
            className="py-1.5 px-3 text-xs text-center"
            style={{ color: '#ffb89f' }}
          >
            {message}
          </div>
        ) : (
          <div className="auction-marquee-track">
            <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
              {message}
            </span>
            <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
              {message}
            </span>
            <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }} aria-hidden="true">
              {message}
            </span>
            <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }} aria-hidden="true">
              {message}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
