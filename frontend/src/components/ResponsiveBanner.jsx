import { useEffect, useRef, useState } from 'react'
import { ADSENSE_CLIENT } from '../lib/adsenseGuard'

// Keep hidden tabs and offscreen homepage slots out of the AdSense queue.
export default function ResponsiveBanner({ slot, className, lazy = false, fullWidth = false }) {
  const host = useRef(null)
  const unit = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) return
    const container = host.current
    let nearby = !lazy || !window.IntersectionObserver
    const check = () => {
      if (nearby && container.clientWidth >= 300) setReady(true)
    }
    const resize = new ResizeObserver(check)
    resize.observe(container)
    const intersection = nearby ? null : new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting
      check()
    }, { rootMargin: '250px 0px' })
    intersection?.observe(container)
    return () => {
      resize.disconnect()
      intersection?.disconnect()
    }
  }, [lazy, ready])

  useEffect(() => {
    if (!ready) return
    const node = unit.current
    const observer = new ResizeObserver(() => {
      // A responsive unit has no height until Google selects a size.
      if (!node.isConnected || node.clientWidth < 300) return
      observer.disconnect()
      if (node.dataset.requested || node.hasAttribute('data-adsbygoogle-status')) return
      node.dataset.requested = 'true'
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch (error) {
        console.warn('Banner unavailable', slot, error)
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ready, slot])

  return (
    <div ref={host} className={`manual-banner ${className}`}>
      {ready && (
        <ins key={slot} ref={unit} className="adsbygoogle" style={{ display: 'block' }}
          data-ad-client={ADSENSE_CLIENT} data-ad-slot={slot}
          data-ad-format="horizontal" data-full-width-responsive={String(fullWidth)} />
      )}
    </div>
  )
}
