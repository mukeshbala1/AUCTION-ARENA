import { useEffect, useState } from 'react'

// Midnight IST (New Year 2027 arrival)
const MIDNIGHT_2027_MS = Date.parse('2027-01-01T00:00:00+05:30')

function getRemaining(now = Date.now()) {
  const diff = MIDNIGHT_2027_MS - now
  if (diff <= 0) return null
  const totalSec = Math.floor(diff / 1000)
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  }
}

export default function NewYearCountdown({ compact = false }) {
  const [remaining, setRemaining] = useState(() => getRemaining())

  useEffect(() => {
    const id = setInterval(() => {
      const next = getRemaining()
      setRemaining(next)
      if (!next) clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [])

  if (!remaining) {
    return (
      <div className="ny-gala-ribbon">
        <span className="ny-gala-dot" aria-hidden="true" />
        <span>Happy New Year 2027</span>
        <span className="ny-gala-dot" aria-hidden="true" />
      </div>
    )
  }

  if (compact) {
    return (
      <div className="ny-gala-ribbon">
        <span className="ny-gala-dot" aria-hidden="true" />
        <span>Happy New Year 2027</span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span className="tabular-nums text-[#FFF8E7]">
          {remaining.hours}:{remaining.minutes}:{remaining.seconds}
        </span>
      </div>
    )
  }

  return (
    <div className="ny-countdown-chip" aria-live="polite">
      <span style={{ color: '#9BA5BC' }}>2027 IN</span>
      <strong>
        {remaining.hours}h : {remaining.minutes}m : {remaining.seconds}s
      </strong>
    </div>
  )
}
