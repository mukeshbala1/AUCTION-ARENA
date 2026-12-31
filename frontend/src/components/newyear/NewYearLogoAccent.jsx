import { useNewYearTheme } from './NewYearThemeProvider'

export default function NewYearLogoAccent({ compact = false }) {
  const { active } = useNewYearTheme()
  if (!active) return null

  return (
    <span
      className="ny-logo-badge hidden sm:inline-flex items-center gap-1 shrink-0 pointer-events-none select-none"
      aria-hidden="true"
      style={{
        marginRight: compact ? 8 : 10,
        padding: compact ? '3px 7px' : '3px 8px',
        fontSize: compact ? '9px' : '10px',
      }}
    >
      <span
        style={{
          width: 4,
          height: 4,
          borderRadius: '9999px',
          background: '#F4C860',
          boxShadow: '0 0 6px rgba(244,200,96,0.9)',
        }}
      />
      <span>NY&nbsp;2027</span>
    </span>
  )
}
