import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStore } from '../store'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'
import PlayerAvatar from '../components/PlayerAvatar'
import { getPhotoAttributionsForPlayers } from '../lib/playerImageResolver'
import {
  computeSquadGrid,
  formatInrPrice,
  getRoleColors,
  normalizeRoleCode,
} from '../lib/squadDisplay'

export default function ExportPage() {
  const { code } = useParams()
  const { user } = useStore()
  const [room, setRoom] = useState(null)
  const [squads, setSquads] = useState([])
  const [mySquad, setMySquad] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTeam, setActiveTeam] = useState(0)
  const [generating, setGenerating] = useState('') // '' | 'all' | 'mine'
  const [progressText, setProgressText] = useState('')
  const [progressPct, setProgressPct] = useState(0)
  const [status, setStatus] = useState(null) // { tone: 'success' | 'error', text: string }

  useEffect(() => {
    load()
  }, [code, user?.id])

  const load = async () => {
    setLoading(true)
    setMySquad(null)
    setStatus(null)

    try {
      const { data: roomData } = await supabase.from('rooms').select('*').eq('code', code).single()
      if (!roomData) {
        setRoom(null)
        setSquads([])
        return
      }

      setRoom(roomData)

      // Resolve the real logged-in user even if store hydration is late.
      const { data: authData } = await supabase.auth.getUser()
      const resolvedUserId = user?.id || authData?.user?.id || null

      const { data: teams } = await supabase
        .from('room_teams')
        .select('*, user:users(display_name,avatar_url)')
        .eq('room_id', roomData.id)
        .order('joined_at', { ascending: true })

      const playerTable = roomData.sport === 'ipl_legends' ? 'ipl_legends_players' : 'players'
      const allSquads = await Promise.all(
        (teams || []).map(async (t) => {
          const { data: picks } = await supabase
            .from('squad_picks')
            .select(`*, player:${playerTable}(*)`)
            .eq('team_id', t.id)
            .order('price_paid_lakhs', { ascending: false })
          return {
            ...t,
            players: (picks || [])
              .filter((p) => p.player)
              .map((p) => ({ ...p.player, price_paid_lakhs: p.price_paid_lakhs })),
          }
        })
      )

      setSquads(allSquads)

      // Strict: My Team = team row mapped to the currently logged-in user only.
      const mine = resolvedUserId ? allSquads.find((s) => s.user_id === resolvedUserId) : null
      setMySquad(mine || null)
    } finally {
      setLoading(false)
    }
  }

  const updateProgress = (p) => {
    if (!p) {
      setProgressText('Preparing PDF…')
      setProgressPct(5)
      return
    }
    const total = Math.max(1, Number(p.total) || 1)
    const done = Math.min(total, Math.max(0, Number(p.done) || 0))
    if (p.stage === 'images') {
      const pct = Math.min(75, Math.round(5 + (done / total) * 70))
      setProgressPct(pct)
      setProgressText(`Loading photos (${done}/${total}) · ${pct}%`)
      return
    }
    if (p.stage === 'pages') {
      const pct = Math.min(98, Math.round(75 + (done / total) * 23))
      setProgressPct(pct)
      setProgressText(`Rendering page ${done}/${total} · ${pct}%`)
      return
    }
    setProgressText('Finalizing PDF…')
    setProgressPct(99)
  }

  const dlAllPdf = async () => {
    if (generating || squads.length === 0) return
    setGenerating('all')
    setProgressPct(5)
    setProgressText('Preparing PDF…')
    setStatus(null)
    try {
      const { downloadAllTeamsPdf } = await import('../lib/squadPdfExport')
      const res = await downloadAllTeamsPdf(squads, code, updateProgress)
      setProgressPct(100)
      const mb = (res.bytes / (1024 * 1024)).toFixed(2)
      setStatus({
        tone: 'success',
        text: `Downloaded ${res.filename} (${res.pages} ${res.pages === 1 ? 'page' : 'pages'}, ${mb} MB).`,
      })
    } catch (err) {
      setStatus({
        tone: 'error',
        text: err?.message || 'Failed to generate All Teams PDF. Please try again.',
      })
    } finally {
      setGenerating('')
      setProgressText('')
      setProgressPct(0)
    }
  }

  const dlMyPdf = async () => {
    if (generating || !mySquad) return
    setGenerating('mine')
    setProgressPct(5)
    setProgressText('Preparing PDF…')
    setStatus(null)
    try {
      const { downloadMyTeamPdf } = await import('../lib/squadPdfExport')
      const res = await downloadMyTeamPdf(mySquad, code, updateProgress)
      setProgressPct(100)
      const mb = (res.bytes / (1024 * 1024)).toFixed(2)
      setStatus({
        tone: 'success',
        text: `Downloaded ${res.filename} (1 page, ${mb} MB).`,
      })
    } catch (err) {
      setStatus({
        tone: 'error',
        text: err?.message || 'Failed to generate My Team PDF. Please try again.',
      })
    } finally {
      setGenerating('')
      setProgressText('')
      setProgressPct(0)
    }
  }

  // Preserved existing All Players CSV export
  const dlCSV = () => {
    const rows = squads.flatMap((sq) =>
      (sq.players || []).map((p) =>
        [
          sq.team_name,
          p.name,
          p.role,
          p.country,
          p.is_overseas ? 'Yes' : 'No',
          p.is_capped ? 'Capped' : 'Uncapped',
          p.base_price_lakhs,
          p.price_paid_lakhs,
        ].join(',')
      )
    )
    const csv = ['Team,Player,Role,Country,Overseas,Capped,Base(L),Sold(L)', ...rows].join('\n')
    const b = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `AuctionArena_${code}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-5xl" style={{ animation: 'spin 1s linear infinite' }}>⚡</div>
      </div>
    )
  }

  const squad = squads[activeTeam] || squads[0]
  const totalSoldPlayers = squads.reduce((sum, s) => sum + (s.players?.length || 0), 0)
  const previewPlayers = squad?.players || []
  const previewGrid = computeSquadGrid(previewPlayers.length)
  const previewSpentLakhs = previewPlayers.reduce((sum, p) => sum + (Number(p?.price_paid_lakhs) || 0), 0)
  const roomAttributions = getPhotoAttributionsForPlayers(squads.flatMap((s) => s.players || []))

  return (
    <div className="min-h-screen bg-bg relative overflow-x-hidden">
      <nav
        className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-2"
        style={{ background: 'rgba(7,7,14,0.85)', backdropFilter: 'blur(24px)', borderBottom: '0.5px solid rgba(255,255,255,0.07)' }}
      >
        <span className="font-bebas text-lg sm:text-2xl tracking-[2px] sm:tracking-[4px] text-gold inline-flex items-center whitespace-nowrap shrink-0">
          <ChristmasLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span>
        </span>
        <Link to={`/squads/${code}`} className="text-muted text-xs sm:text-sm hover:text-gold transition-colors no-underline whitespace-nowrap">
          ← Final Squads
        </Link>
      </nav>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-20 sm:pt-24 pb-12">
        <div className="text-xs tracking-[3px] uppercase text-gold flex items-center gap-3 mb-2 anim-1">
          Export &amp; Download<div className="flex-1 h-px" style={{ background: 'rgba(242,166,35,0.2)' }} />
        </div>
        <h1 className="font-bebas text-4xl sm:text-5xl tracking-[3px] mb-1 anim-2">
          Squad <span className="text-gold">Export</span>
        </h1>
        <p className="text-muted text-xs sm:text-sm mb-8 anim-3 max-w-2xl leading-relaxed">
          Download print-ready A4 landscape visual squad PDFs with player photographs, roles, overseas badges, and final purchase prices — generated right in your browser with offline-embedded images.
        </p>

        {/* DOWNLOAD CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6 anim-3">
          {/* All Teams PDF */}
          <div className="glass p-5 sm:p-6 flex flex-col" style={{ borderColor: 'rgba(76,175,125,0.32)' }}>
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(76,175,125,0.14)', border: '0.5px solid rgba(76,175,125,0.35)', color: '#6DCFA0' }}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6M9 15h6M9 11h6" />
                </svg>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[1.5px] px-2.5 py-1 rounded-full" style={{ background: 'rgba(76,175,125,0.12)', color: '#6DCFA0', border: '0.5px solid rgba(76,175,125,0.3)' }}>
                A4 Landscape PDF
              </span>
            </div>
            <div className="font-bebas text-2xl tracking-[2px] mb-2">All Teams PDF</div>
            <p className="text-muted text-xs sm:text-sm leading-relaxed mb-4">
              One visual PDF with exactly one page per team showing every purchased player card. No extra cover pages.
            </p>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {squads.map((sq) => (
                <span key={sq.id} className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(76,175,125,0.1)', color: '#4CAF7D', border: '0.5px solid rgba(76,175,125,0.2)' }}>
                  {sq.team_name.slice(0, 14)}
                </span>
              ))}
            </div>
            <div className="text-muted text-xs mb-4 mt-auto">
              📄 {squads.length} {squads.length === 1 ? 'page' : 'pages'} · .pdf format
            </div>
            <button
              type="button"
              onClick={dlAllPdf}
              disabled={Boolean(generating) || squads.length === 0}
              className="w-full py-3 rounded-xl font-bold text-bg text-xs sm:text-sm tracking-wider uppercase transition-all hover:-translate-y-0.5 disabled:opacity-55 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2 min-h-[46px]"
              style={{ background: 'linear-gradient(135deg,#4CAF7D,#3A9060)', boxShadow: '0 0 25px rgba(76,175,125,0.2)' }}
            >
              {generating === 'all' ? (
                <>
                  <span className="inline-block w-4 h-4 rounded-full border-2 border-bg/30 border-t-bg" style={{ animation: 'spin 0.8s linear infinite' }} />
                  {progressText || 'Generating PDF…'}
                </>
              ) : (
                '⬇ Download All Teams PDF'
              )}
            </button>
          </div>

          {/* My Team PDF */}
          <div className="glass p-5 sm:p-6 flex flex-col" style={{ borderColor: 'rgba(242,166,35,0.34)' }}>
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(242,166,35,0.14)', border: '0.5px solid rgba(242,166,35,0.38)', color: '#F2A623' }}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2 15 8l6.5.9-4.7 4.6 1.1 6.5L12 17l-5.9 3 1.1-6.5L2.5 8.9 9 8z" />
                </svg>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[1.5px] px-2.5 py-1 rounded-full" style={{ background: 'rgba(242,166,35,0.12)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.32)' }}>
                Single Page PDF
              </span>
            </div>
            <div className="font-bebas text-2xl tracking-[2px] mb-2">My Team PDF</div>
            <p className="text-muted text-xs sm:text-sm leading-relaxed mb-4">
              Single-page A4 landscape poster featuring only your team’s complete purchased squad and final prices.
            </p>
            {mySquad && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                <span className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(242,166,35,0.1)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.2)' }}>
                  {mySquad.team_name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(242,166,35,0.08)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.15)' }}>
                  {mySquad.players?.length || 0} players
                </span>
              </div>
            )}
            {!mySquad && (
              <div className="text-xs text-muted mb-4">
                No team is linked to this logged-in account in room <span className="font-mono text-white">{code?.toUpperCase()}</span>.
              </div>
            )}
            <div className="text-muted text-xs mb-4 mt-auto">📄 1 page · .pdf format</div>
            <button
              type="button"
              onClick={dlMyPdf}
              disabled={!mySquad || Boolean(generating)}
              className="arena-action w-full justify-center text-xs sm:text-sm uppercase tracking-wider gap-2"
            >
              {generating === 'mine' ? (
                <>
                  <span className="inline-block w-4 h-4 rounded-full border-2 border-black/30 border-t-black" style={{ animation: 'spin 0.8s linear infinite' }} />
                  {progressText || 'Generating PDF…'}
                </>
              ) : mySquad ? (
                '⬇ Download My Team PDF'
              ) : (
                'No Team Found'
              )}
            </button>
          </div>

          {/* All Players CSV (Preserved) */}
          <div className="glass p-5 sm:p-6 flex flex-col">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(100,149,237,0.14)', border: '0.5px solid rgba(100,149,237,0.35)', color: '#8ABCE8' }}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M3 15h18M9 3v18" />
                </svg>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[1.5px] px-2.5 py-1 rounded-full" style={{ background: 'rgba(100,149,237,0.12)', color: '#8ABCE8', border: '0.5px solid rgba(100,149,237,0.25)' }}>
                Spreadsheet Data
              </span>
            </div>
            <div className="font-bebas text-2xl tracking-[2px] mb-2">All Players CSV</div>
            <p className="text-muted text-xs sm:text-sm leading-relaxed mb-4">
              Flat CSV of all sold players combined. Import into Google Sheets, Notion, Excel, or any tool.
            </p>
            <div className="flex flex-wrap gap-1.5 mb-4">
              <span className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(100,149,237,0.1)', color: '#8ABCE8', border: '0.5px solid rgba(100,149,237,0.2)' }}>
                {totalSoldPlayers} players
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(100,149,237,0.1)', color: '#8ABCE8', border: '0.5px solid rgba(100,149,237,0.2)' }}>
                CSV format
              </span>
            </div>
            <div className="text-muted text-xs mb-4 mt-auto">📄 1 file · .csv format</div>
            <button type="button" onClick={dlCSV} disabled={Boolean(generating)} className="btn-outline w-full justify-center text-xs sm:text-sm min-h-[46px]">
              ⬇ Download CSV
            </button>
          </div>
        </div>

        {/* PDF GENERATION PROGRESS */}
        {generating && (
          <div
            className="mb-6 p-4 rounded-xl"
            style={{ background: 'rgba(242,166,35,0.08)', border: '0.5px solid rgba(242,166,35,0.3)' }}
          >
            <div className="flex items-center justify-between gap-3 text-xs font-semibold mb-2">
              <span className="text-gold">{progressText || 'Preparing PDF…'}</span>
              <span className="font-mono text-white/80">{progressPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="PDF export progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.08)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{ width: `${Math.max(4, progressPct)}%`, background: 'linear-gradient(90deg, #F2A623, #4CAF7D)' }}
              />
            </div>
            <p className="text-[11px] text-muted mt-2">
              Large exports (up to 10 teams × 25 players) embed every photo offline — please keep this tab open until download finishes.
            </p>
          </div>
        )}

        {/* STATUS FEEDBACK */}
        {status && (
          <div
            role="status"
            aria-live="polite"
            className="mb-8 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between gap-3"
            style={
              status.tone === 'success'
                ? { background: 'rgba(76,175,125,0.12)', border: '0.5px solid rgba(76,175,125,0.35)', color: '#6DCFA0' }
                : { background: 'rgba(216,90,48,0.14)', border: '0.5px solid rgba(216,90,48,0.4)', color: '#FCA5A5' }
            }
          >
            <span>{status.tone === 'success' ? '✓ ' : '⚠ '}{status.text}</span>
            <button type="button" onClick={() => setStatus(null)} className="text-xs opacity-70 hover:opacity-100 shrink-0" aria-label="Dismiss">✕</button>
          </div>
        )}

        {/* VISUAL PLAYER-CARD PREVIEW */}
        <div className="anim-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="font-bebas text-2xl sm:text-3xl tracking-[2px]">
                PDF Preview — <span className="text-gold">{squad?.team_name || 'Team'}</span>
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {previewPlayers.length} {previewPlayers.length === 1 ? 'player' : 'players'} · Spent <strong className="text-gold font-mono">{formatInrPrice(previewSpentLakhs)}</strong> · PDF grid: {previewGrid.cols}×{previewGrid.rows} (A4 Landscape)
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 max-w-full">
              {squads.map((sq, i) => (
                <button
                  key={sq.id}
                  type="button"
                  onClick={() => setActiveTeam(i)}
                  className="text-xs px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-all shrink-0"
                  style={{
                    background: activeTeam === i ? 'rgba(242,166,35,0.16)' : 'rgba(255,255,255,0.04)',
                    color: activeTeam === i ? '#F2A623' : '#9ca3af',
                    border: activeTeam === i ? '0.5px solid rgba(242,166,35,0.4)' : '0.5px solid rgba(255,255,255,0.08)',
                  }}
                >
                  {sq.team_name.slice(0, 14)}
                </button>
              ))}
            </div>
          </div>

          <div
            className="rounded-2xl p-4 sm:p-6"
            style={{
              background: 'linear-gradient(180deg, #0b0d19 0%, #14100d 100%)',
              border: '1px solid rgba(242,166,35,0.22)',
            }}
          >
            {/* Preview Sheet Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5" style={{ borderBottom: '0.5px solid rgba(242,166,35,0.25)' }}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bebas text-2xl shrink-0"
                  style={{ background: 'linear-gradient(135deg,#F2A623,#D97706)', color: '#090910' }}
                >
                  {(squad?.team_name || 'T').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold tracking-[2px] uppercase text-gold">Auction Arena</div>
                  <div className="font-bebas text-xl sm:text-2xl tracking-[2px] text-white truncate">{squad?.team_name || 'Team'}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-full" style={{ background: 'rgba(255,255,255,0.06)', color: '#e2e8f0', border: '0.5px solid rgba(255,255,255,0.12)' }}>
                  {previewPlayers.length} Players
                </span>
                <span className="px-2.5 py-1 rounded-full" style={{ background: 'rgba(242,166,35,0.15)', color: '#F7C96A', border: '0.5px solid rgba(242,166,35,0.4)' }}>
                  {formatInrPrice(previewSpentLakhs)}
                </span>
              </div>
            </div>

            {previewPlayers.length === 0 ? (
              <div className="py-16 text-center text-muted text-sm">
                No players purchased by this team.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {previewPlayers.map((p, idx) => {
                  const roleCode = normalizeRoleCode(p.role)
                  const roleCol = getRoleColors(roleCode)
                  return (
                    <article
                      key={`${p.id || p.name}-${idx}`}
                      className="rounded-xl p-2.5 sm:p-3 flex flex-col items-center text-center"
                      style={{
                        background: 'linear-gradient(180deg, #161829 0%, #10121f 100%)',
                        border: '0.5px solid rgba(255,255,255,0.1)',
                      }}
                    >
                      <div className="relative w-full shrink-0 overflow-hidden rounded-lg mb-2.5" style={{ aspectRatio: '1 / 1' }}>
                        <PlayerAvatar
                          player={p}
                          src={p.photo_url}
                          alt={p.name}
                          className="!absolute inset-0 w-full h-full rounded-lg"
                          style={{ border: '0.5px solid rgba(242,166,35,0.28)' }}
                        />
                        {p.is_overseas && (
                          <span
                            title="Overseas player"
                            aria-label="Overseas player"
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] z-10"
                            style={{ background: 'rgba(11,16,30,0.9)', border: '1px solid #60A5FA' }}
                          >
                            ✈️
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2 min-h-[2.4em] w-full">
                        {p.name}
                      </h3>
                      <span
                        className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider"
                        style={{ background: roleCol.solidBg, color: roleCol.text, border: `0.5px solid ${roleCol.solidBorder}` }}
                      >
                        {roleCode}
                      </span>
                      <div className="mt-2 font-mono text-xs sm:text-sm font-bold text-gold">
                        {formatInrPrice(p.price_paid_lakhs)}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-muted pt-4 mt-5" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
              <span>auctionarena.org</span>
              <span className="font-mono">Page {activeTeam + 1} of {Math.max(1, squads.length)}</span>
            </div>
          </div>
          <p className="text-muted text-[11px] mt-3 leading-relaxed">
            PDF embeds player photographs offline with clean vector overseas badges and crisp Indian currency formatting (<strong className="text-white">₹75 L, ₹2.25 Cr, ₹11.00 Cr</strong>). Each team fits on exactly one A4 landscape page.
          </p>
          {roomAttributions.length > 0 && (
            <div className="mt-3 text-[11px] text-muted leading-relaxed">
              <span className="text-white/80 font-semibold">Photo credits: </span>
              {roomAttributions.map((attr, idx) => (
                <span key={attr.sourceUrl}>
                  {idx > 0 && ' · '}
                  {attr.playerName} by {attr.creator} (
                  <a href={attr.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
                    {attr.sourceLabel}
                  </a>
                  ,{' '}
                  <a href={attr.licenseUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
                    {attr.licenseLabel}
                  </a>
                  , {attr.modifications})
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
