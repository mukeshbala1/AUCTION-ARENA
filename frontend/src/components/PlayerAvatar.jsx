import { useEffect, useMemo, useState } from 'react'
import { API_BASE_URL } from '../lib/config'
import {
  getPlayerImageCandidates,
  isValidLoadedImageDimensions,
  resolvePlayerPhoto,
} from '../lib/playerImageResolver'

// Neutral cricket player silhouette fallback (used when photo is missing or fails to load)
function Silhouette({ className = '' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-full h-full ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <rect width="64" height="64" fill="#1b1c2c" />
      <circle cx="32" cy="24" r="11" fill="#3a3d56" />
      <path d="M12 58c1.5-11.5 10-19 20-19s18.5 7.5 20 19" fill="#3a3d56" />
    </svg>
  )
}

export default function PlayerAvatar({
  src,
  player,
  photoMap,
  alt = '',
  className = '',
  style,
  loading = 'lazy',
  fallback,
}) {
  const effectiveSrc = useMemo(
    () => (player ? resolvePlayerPhoto({ ...player, photo_url: src ?? player.photo_url }, photoMap) : src || ''),
    [player, photoMap, src]
  )
  const candidates = useMemo(
    () => getPlayerImageCandidates(effectiveSrc, { mode: 'dom', apiBaseUrl: API_BASE_URL }),
    [effectiveSrc]
  )
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    setIdx(0)
  }, [effectiveSrc])

  const activeSrc = candidates[idx] || ''

  return (
    <div
      className={`relative overflow-hidden shrink-0 select-none ${className}`}
      style={{ background: '#1b1c2c', ...style }}
    >
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top block"
          onLoad={(e) => {
            const img = e.currentTarget
            if (!isValidLoadedImageDimensions(img.naturalWidth, img.naturalHeight)) {
              setIdx((prev) => prev + 1)
            }
          }}
          onError={() => {
            setIdx((prev) => prev + 1)
          }}
        />
      ) : fallback ? (
        <div className="w-full h-full flex items-center justify-center">{fallback}</div>
      ) : (
        <Silhouette />
      )}
    </div>
  )
}
