import { useEffect, useRef, useState } from 'react'
import { ADSENSE_CLIENT } from '../lib/adsenseGuard'

// AdSenseRouteGuard owns the script. Mount only the slot approaching the viewport.
export default function HomeBanner({ slot }) {
  const host = useRef(null)
  const unit = useRef(null)
  const requested = useRef(false)
  const [nearby, setNearby] = useState(false)

  useEffect(() => {
    if (nearby) return
    if (!window.IntersectionObserver) {
      setNearby(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearby(true)
    }, { rootMargin: '250px 0px' })
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [nearby])

  useEffect(() => {
    if (!nearby || requested.current) return
    const node = unit.current
    const request = () => {
      if (requested.current || !node.isConnected || !node.clientWidth) return
      requested.current = true
      if (node.hasAttribute('data-adsbygoogle-status')) return
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch (error) {
        console.warn('Homepage ad unavailable', error)
      }
    }
    const observer = new ResizeObserver(request)
    observer.observe(node)
    return () => observer.disconnect()
  }, [nearby])

  return (
    <div ref={host} className="relative z-10 mx-auto w-[300px] min-[360px]:w-[320px] min-[500px]:w-[468px] min-[800px]:w-[728px] max-[299px]:hidden">
      {nearby ? (
        <ins ref={unit} className="adsbygoogle block w-full h-[50px] min-[500px]:h-[60px] min-[800px]:h-[90px]"
          data-ad-client={ADSENSE_CLIENT} data-ad-slot={slot} />
      ) : (
        <div className="h-[50px] min-[500px]:h-[60px] min-[800px]:h-[90px]" />
      )}
    </div>
  )
}
