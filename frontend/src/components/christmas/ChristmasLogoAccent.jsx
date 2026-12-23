import { useChristmasTheme } from './ChristmasThemeProvider'

export default function ChristmasLogoAccent({ compact = false }) {
  const { active } = useChristmasTheme()
  if (!active) return null

  const size = compact ? 16 : 20
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="inline-block pointer-events-none flex-shrink-0"
      style={{
        marginLeft: -4,
        marginRight: 4,
        marginTop: compact ? -10 : -14,
        transform: 'rotate(-16deg)',
        filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.28))',
      }}
    >
      <path d="M4 22 C8 8, 22 4, 28 15 L23 19 C19 14, 14 16, 11 22 Z" fill="#C41E3A" />
      <rect x="2" y="20" width="22" height="6" rx="3" fill="#FFFFFF" />
      <circle cx="27" cy="17" r="3.5" fill="#FFFFFF" />
      <circle cx="22" cy="7" r="1.4" fill="#F5C451" />
    </svg>
  )
}
