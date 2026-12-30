import { useNewYearTheme } from './NewYearThemeProvider'

export default function NewYearLogoAccent({ compact = false }) {
  const { active } = useNewYearTheme()
  if (!active) return null

  return (
    <span
      className="ny-logo-badge hidden sm:inline-flex items-center gap-1 shrink-0 pointer-events-none select-none"
      aria-hidden="true"
      style={{
        marginRight: compact ? 6 : 8,
        padding: compact ? '2px 6px' : '2px 7px',
        fontSize: compact ? '9px' : '10px',
      }}
    >
      <svg
        width={compact ? 9 : 10}
        height={compact ? 9 : 10}
        viewBox="0 0 16 16"
        fill="none"
      >
        <path
          d="M8 0.5L9.8 6.2L15.5 8L9.8 9.8L8 15.5L6.2 9.8L0.5 8L6.2 6.2L8 0.5Z"
          fill="#F2D28B"
        />
      </svg>
      <span>2027</span>
    </span>
  )
}
