import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// Soft out-of-focus bokeh circles for immediate frame-0 New Year's Eve depth
const BOKEH_DOTS = [
  { left: '9%',  top: '22%', size: 18, bg: 'rgba(255,226,148,0.42)', delay: '0s' },
  { left: '16%', top: '38%', size: 11, bg: 'rgba(255,244,214,0.38)', delay: '1.2s' },
  { left: '24%', top: '16%', size: 26, bg: 'rgba(244,185,68,0.22)',  delay: '2.4s' },
  { left: '31%', top: '62%', size: 14, bg: 'rgba(232,135,62,0.28)',  delay: '0.8s' },
  { left: '68%', top: '18%', size: 24, bg: 'rgba(255,226,148,0.24)', delay: '1.8s' },
  { left: '76%', top: '34%', size: 12, bg: 'rgba(255,244,214,0.4)',  delay: '0.4s' },
  { left: '84%', top: '24%', size: 20, bg: 'rgba(214,72,92,0.26)',   delay: '2.9s' },
  { left: '91%', top: '52%', size: 14, bg: 'rgba(244,200,96,0.34)',  delay: '1.5s' },
]

// Luminous Midnight Sapphire + Floodlights + Bokeh + Skyline + Realistic Fireworks.
// Full spectacle on Landing & Login; calmed on inner screens; silent on live bidding routes.
export default function NewYearDecorations() {
  const canvasRef = useRef(null)
  const { pathname } = useLocation()
  const isLiveAuction =
    pathname.startsWith('/auction/') || pathname.startsWith('/reauction/')
  const isHeroPage = pathname === '/' || pathname === '/login' || pathname === '/newyear-preview'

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

    // Dense twinkling night-sky stars
    const stars = Array.from({ length: isLiveAuction ? 24 : 78 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.78,
      r: 0.45 + Math.random() * 1.25,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.022,
      alpha: 0.28 + Math.random() * 0.55,
    }))

    const drawStaticStars = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        ctx.fillStyle = `rgba(255, 249, 232, ${(s.alpha * 0.65).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (reducedMotion || isLiveAuction) {
      drawStaticStars()
      return () => window.removeEventListener('resize', resize)
    }

    // Real pyrotechnic metal palettes (gold, warm amber-copper, titanium silver, ruby spark)
    const PALETTES = [
      ['255, 236, 178', '242, 185, 68'],   // Champagne Gold
      ['255, 244, 214', '232, 135, 62'],   // Gold + Amber Copper
      ['255, 250, 240', '220, 230, 248'],  // Titanium Silver
      ['255, 224, 152', '214, 72, 92'],    // Gold + Ruby Celebration
    ]

    const rockets = []
    const sparks = []
    const flashes = []

    const foilCount = window.innerWidth < 640 ? 12 : 22
    const foils = Array.from({ length: foilCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      w: 3.5 + Math.random() * 3.5,
      h: 1.5 + Math.random() * 2.2,
      vy: 0.28 + Math.random() * 0.4,
      vx: (Math.random() - 0.5) * 0.3,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.045,
      color: Math.random() > 0.3 ? '244, 200, 96' : '255, 248, 231',
      alpha: 0.3 + Math.random() * 0.32,
    }))

    const explode = (x, y, palette, scale = 1) => {
      const isMobile = window.innerWidth < 640
      const count = Math.floor((isMobile ? 42 : 70) * scale)
      const primary = palette[0]
      const secondary = palette[1]

      flashes.push({ x, y, r: 14, maxR: (isMobile ? 115 : 175) * scale, alpha: 0.3, color: secondary })

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.08
        const speed = ((isMobile ? 2.0 : 2.8) + Math.random() * (isMobile ? 2.6 : 3.5)) * scale
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: 0.962 + Math.random() * 0.012,
          gravity: 0.044,
          life: 1,
          decay: 0.0095 + Math.random() * 0.0075,
          size: 1.2 + Math.random() * 1.2,
          color: i % 3 === 0 ? secondary : primary,
          glitter: Math.random() < 0.38,
          hist: [{ x, y }],
        })
      }

      const innerCount = Math.floor((isMobile ? 16 : 24) * scale)
      for (let i = 0; i < innerCount; i++) {
        const angle = (Math.PI * 2 * i) / innerCount + (Math.random() - 0.5) * 0.14
        const speed = (0.9 + Math.random() * 1.5) * scale
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: 0.955,
          gravity: 0.032,
          life: 1,
          decay: 0.015 + Math.random() * 0.008,
          size: 1.35,
          color: '255, 250, 232',
          glitter: true,
          hist: [{ x, y }],
        })
      }
    }

    const launchRocket = (preferredZone) => {
      const w = window.innerWidth
      const h = window.innerHeight
      const zone =
        preferredZone ??
        (isHeroPage
          ? ['left', 'right', 'left', 'right', 'upper'][Math.floor(Math.random() * 5)]
          : Math.random() < 0.5
          ? 'left'
          : 'right')

      let x
      let targetY
      if (zone === 'left') {
        x = w * (0.07 + Math.random() * 0.22)
        targetY = h * (0.14 + Math.random() * 0.26)
      } else if (zone === 'right') {
        x = w * (0.71 + Math.random() * 0.22)
        targetY = h * (0.14 + Math.random() * 0.26)
      } else {
        x = w * (0.34 + Math.random() * 0.32)
        targetY = h * (0.09 + Math.random() * 0.12)
      }

      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)]
      rockets.push({
        x,
        y: h * (0.82 + Math.random() * 0.12),
        vx: (Math.random() - 0.5) * 0.65,
        vy: -(6.4 + Math.random() * 2.4),
        targetY,
        palette,
        trail: [],
      })
    }

    // Immediate opening salute on frame 0 so the very first view is alive with fireworks!
    const w0 = window.innerWidth
    const h0 = window.innerHeight
    const timeoutIds = []
    if (isHeroPage) {
      explode(w0 * 0.17, h0 * 0.24, PALETTES[0], 1.05)
      explode(w0 * 0.83, h0 * 0.21, PALETTES[3], 1.0)
      timeoutIds.push(setTimeout(() => launchRocket('upper'), 350))
      timeoutIds.push(setTimeout(() => launchRocket('left'), 950))
      timeoutIds.push(setTimeout(() => launchRocket('right'), 1450))
    } else {
      launchRocket('left')
      timeoutIds.push(setTimeout(() => launchRocket('right'), 520))
    }

    let rafId = 0
    let frame = 0
    const nextLaunchGap = () => (isHeroPage ? (window.innerWidth < 640 ? 110 : 78) : 145)
    let launchAt = isHeroPage ? 95 : 135

    const tick = () => {
      frame += 1
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)

      // Twinkling night sky stars
      for (const s of stars) {
        s.phase += s.speed
        const a = s.alpha * (0.58 + 0.42 * Math.sin(s.phase))
        ctx.fillStyle = `rgba(255, 249, 232, ${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (frame >= launchAt && rockets.length < 3 && sparks.length < 340) {
        launchRocket()
        if (isHeroPage && Math.random() < 0.36) {
          timeoutIds.push(setTimeout(() => launchRocket(), 280))
        }
        launchAt = frame + nextLaunchGap() + Math.floor(Math.random() * 35)
      }

      // Drifting gold champagne foil flecks
      for (const f of foils) {
        f.y += f.vy / h
        f.x += (f.vx + Math.sin(frame * 0.02 + f.rot) * 0.24) / w
        f.rot += f.vrot
        if (f.y > 1.03) {
          f.y = -0.03
          f.x = Math.random()
        }
        ctx.save()
        ctx.translate(f.x * w, f.y * h)
        ctx.rotate(f.rot)
        ctx.scale(Math.cos(f.rot * 1.3), 1)
        ctx.fillStyle = `rgba(${f.color}, ${f.alpha.toFixed(3)})`
        ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h)
        ctx.restore()
      }

      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      // Burst flashes lighting the midnight clouds
      for (let i = flashes.length - 1; i >= 0; i--) {
        const fl = flashes[i]
        fl.r += (fl.maxR - fl.r) * 0.14
        fl.alpha *= 0.9
        if (fl.alpha < 0.008) {
          flashes.splice(i, 1)
          continue
        }
        const grad = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r)
        grad.addColorStop(0, `rgba(${fl.color}, ${fl.alpha.toFixed(3)})`)
        grad.addColorStop(1, `rgba(${fl.color}, 0)`)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Rockets with tapered golden tails
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        r.trail.push({ x: r.x, y: r.y })
        if (r.trail.length > 12) r.trail.shift()
        r.x += r.vx
        r.y += r.vy
        r.vy *= 0.986

        if (r.trail.length > 1) {
          for (let j = 1; j < r.trail.length; j++) {
            const t = j / r.trail.length
            ctx.strokeStyle = `rgba(255, 232, 166, ${(t * 0.62).toFixed(3)})`
            ctx.lineWidth = t * 2.2
            ctx.beginPath()
            ctx.moveTo(r.trail[j - 1].x, r.trail[j - 1].y)
            ctx.lineTo(r.trail[j].x, r.trail[j].y)
            ctx.stroke()
          }
        }
        ctx.fillStyle = 'rgba(255, 250, 232, 0.95)'
        ctx.beginPath()
        ctx.arc(r.x, r.y, 2, 0, Math.PI * 2)
        ctx.fill()

        if (r.y <= r.targetY || r.vy >= -0.7) {
          explode(r.x, r.y, r.palette, isHeroPage ? 1 : 0.85)
          rockets.splice(i, 1)
        }
      }

      // Firework sparks with glowing motion tails & glitter
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]
        p.hist.push({ x: p.x, y: p.y })
        if (p.hist.length > 7) p.hist.shift()

        p.vx *= p.drag
        p.vy = p.vy * p.drag + p.gravity
        p.x += p.vx
        p.y += p.vy
        p.life -= p.decay

        if (p.life <= 0) {
          sparks.splice(i, 1)
          continue
        }

        const flicker = p.glitter && Math.random() < 0.35 ? 0.32 : 1
        const alpha = Math.max(0, p.life * 0.92 * flicker)

        if (p.hist.length > 1) {
          ctx.strokeStyle = `rgba(${p.color}, ${(alpha * 0.6).toFixed(3)})`
          ctx.lineWidth = Math.max(0.6, p.size * p.life)
          ctx.beginPath()
          ctx.moveTo(p.hist[0].x, p.hist[0].y)
          for (let j = 1; j < p.hist.length; j++) {
            ctx.lineTo(p.hist[j].x, p.hist[j].y)
          }
          ctx.stroke()
        }

        ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      for (const id of timeoutIds) clearTimeout(id)
      window.removeEventListener('resize', resize)
    }
  }, [isLiveAuction, isHeroPage])

  return (
    <>
      <div className="ny-top-rule pointer-events-none" aria-hidden="true" />

      {/* Luminous Midnight Sky, Spotlights & Bokeh — visible immediately on frame 0 */}
      {!isLiveAuction && (
        <div className="ny-sky-scene" aria-hidden="true">
          <div className="ny-bokeh ny-bokeh-1" />
          <div className="ny-bokeh ny-bokeh-2" />
          <div className="ny-bokeh ny-bokeh-3" />
          <div className="ny-spotlight ny-spotlight--left" />
          <div className="ny-spotlight ny-spotlight--right" />
          {isHeroPage &&
            BOKEH_DOTS.map((d, i) => (
              <span
                key={i}
                className="ny-bokeh-dot"
                style={{
                  left: d.left,
                  top: d.top,
                  width: d.size,
                  height: d.size,
                  background: `radial-gradient(circle, ${d.bg} 0%, transparent 72%)`,
                  animationDelay: d.delay,
                }}
              />
            ))}
        </div>
      )}

      {/* Subtle golden-lit New Year skyline along the bottom of hero & login pages */}
      {isHeroPage && (
        <div className="ny-skyline-wrap" aria-hidden="true">
          <svg
            viewBox="0 0 1440 180"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="nySkylineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1A2447" stopOpacity="0.88" />
                <stop offset="65%" stopColor="#0E1938" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#0B1530" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="nyHorizonMist" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F2B944" stopOpacity="0" />
                <stop offset="100%" stopColor="#F2B944" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <rect x="0" y="60" width="1440" height="120" fill="url(#nyHorizonMist)" />
            <path
              d="M0 180 L0 132 L42 132 L42 110 L76 110 L76 138 L108 138 L108 92 L134 92 L134 84 L142 84 L142 66 L146 66 L146 84 L154 84 L154 92 L176 92 L176 124 L214 124 L214 102 L264 102 L264 134 L310 134 L310 116 L358 116 L358 142 L412 142 L412 122 L468 122 L468 140 L530 140 L530 112 L592 112 L592 138 L660 138 L660 126 L720 126 L720 108 L784 108 L784 134 L850 134 L850 118 L912 118 L912 140 L976 140 L976 120 L1038 120 L1038 102 L1094 102 L1094 134 L1144 134 L1144 108 L1196 108 L1196 128 L1238 128 L1238 82 L1266 82 L1266 58 L1272 58 L1272 82 L1296 82 L1296 118 L1342 118 L1342 98 L1388 98 L1388 128 L1440 128 L1440 180 Z"
              fill="url(#nySkylineGrad)"
            />
            {/* Warm distant window & celebration lights */}
            {[
              [122,106],[136,106],[150,118],[128,122],[144,132],
              [226,116],[244,116],[232,128],[324,128],[342,128],
              [546,126],[568,126],[736,120],[756,120],[746,132],
              [1054,116],[1072,116],[1158,122],[1178,122],
              [1250,98],[1268,98],[1284,98],[1256,114],[1276,114],
              [1356,112],[1374,112],
            ].map(([x, y], i) => (
              <rect
                key={i}
                x={x}
                y={y}
                width="3"
                height="4"
                fill={i % 3 === 0 ? '#FFEAB0' : '#F2B944'}
                opacity="0.65"
              />
            ))}
          </svg>
        </div>
      )}

      <canvas
        ref={canvasRef}
        className="ny-fireworks-canvas pointer-events-none"
        aria-hidden="true"
        style={{ opacity: isLiveAuction ? 0.22 : isHeroPage ? 1 : 0.72 }}
      />
    </>
  )
}
