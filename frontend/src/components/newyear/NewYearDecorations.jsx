import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// Lightweight, zero-dependency, GPU-friendly ambient fireworks & stardust layer.
// Automatically toned down on live bidding screens and paused for prefers-reduced-motion.
export default function NewYearDecorations() {
  const canvasRef = useRef(null)
  const { pathname } = useLocation()
  const isLiveAuction =
    pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Subtle static stardust when reduced-motion is requested
    const drawStaticStars = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)
      const count = isLiveAuction ? 12 : 28
      for (let i = 0; i < count; i++) {
        const x = ((i * 197.3) % 100) * (w / 100)
        const y = ((i * 83.7) % 72) * (h / 100)
        const r = i % 3 === 0 ? 1.8 : 1.1
        ctx.fillStyle = i % 4 === 0 ? 'rgba(34,211,238,0.35)' : 'rgba(242,210,139,0.4)'
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (reducedMotion) {
      drawStaticStars()
      return () => window.removeEventListener('resize', resize)
    }

    const COLORS = [
      '242, 210, 139', // champagne gold
      '231, 185, 93',  // warm gold
      '34, 211, 238',  // electric cyan
      '167, 139, 250', // royal violet
      '248, 250, 252', // diamond white
    ]

    const particles = []
    const stars = Array.from({ length: isLiveAuction ? 14 : 34 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.78,
      r: Math.random() * 1.4 + 0.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.015,
      color: Math.random() > 0.3 ? '242, 210, 139' : '103, 232, 249',
    }))

    const spawnBurst = () => {
      if (isLiveAuction) return
      const w = window.innerWidth
      const h = window.innerHeight
      // Frame left/right upper sky so center cards stay crisp & readable
      const onLeft = Math.random() > 0.5
      const cx = onLeft ? w * (0.08 + Math.random() * 0.24) : w * (0.68 + Math.random() * 0.24)
      const cy = h * (0.1 + Math.random() * 0.32)
      const colorA = COLORS[Math.floor(Math.random() * COLORS.length)]
      const colorB = COLORS[Math.floor(Math.random() * COLORS.length)]
      const count = w < 640 ? 18 : 28

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16
        const speed = 1.0 + Math.random() * 2.1
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.011 + Math.random() * 0.01,
          r: Math.random() * 1.8 + 1,
          color: i % 2 === 0 ? colorA : colorB,
        })
      }
    }

    let rafId = 0
    let frame = 0
    if (!isLiveAuction) {
      spawnBurst()
      setTimeout(spawnBurst, 700)
    }

    const tick = () => {
      frame += 1
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)

      // Ambient twinkling stars
      for (const s of stars) {
        s.phase += s.speed
        const alpha = (isLiveAuction ? 0.14 : 0.28) + Math.sin(s.phase) * (isLiveAuction ? 0.08 : 0.18)
        ctx.fillStyle = `rgba(${s.color}, ${Math.max(0.05, alpha)})`
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Occasional tasteful edge fireworks (never on live bidding routes)
      if (!isLiveAuction && frame % (w < 640 ? 220 : 150) === 0 && particles.length < 90) {
        spawnBurst()
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.022 // gentle gravity
        p.vx *= 0.985
        p.life -= p.decay
        if (p.life <= 0) {
          particles.splice(i, 1)
          continue
        }
        ctx.fillStyle = `rgba(${p.color}, ${p.life * 0.72})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * Math.max(0.4, p.life), 0, Math.PI * 2)
        ctx.fill()
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [isLiveAuction])

  return (
    <>
      <div className="ny-aurora-layer pointer-events-none" aria-hidden="true">
        <div className="ny-aurora-orb ny-aurora-purple" />
        <div className="ny-aurora-orb ny-aurora-cyan" />
        <div className="ny-aurora-orb ny-aurora-gold" />
      </div>
      <canvas
        ref={canvasRef}
        className="ny-fireworks-canvas pointer-events-none"
        aria-hidden="true"
        style={{ opacity: isLiveAuction ? 0.45 : 0.9 }}
      />
    </>
  )
}
