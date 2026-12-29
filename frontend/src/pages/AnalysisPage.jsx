import { useAdContentReady } from '../components/AdSenseRouteGuard'
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { API_BASE_URL } from '../lib/config'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'
import PlayerAvatar from '../components/PlayerAvatar'
import { buildPlayerPhotoMap, resolvePlayerPhoto } from '../lib/squadDisplay'
import { getPhotoAttributionsForPlayers } from '../lib/playerImageResolver'

const STEPS = ['Parsing all squad data and player statistics…','Evaluating batting depth and opening combinations…','Scoring bowling attack — pace, spin, powerplay, death…','Analysing overseas slot optimization and budget efficiency…','Ranking all teams and generating written insights…']
const fmt = l => l>=100?`₹${(l/100).toFixed(0)} Cr`:`${l} L`
const breakdownLabels = {
  player_quality: 'Player Quality',
  t20_record: 'T20 Record',
  five_year_ipl: '5Y IPL Proxy',
  recent_form: 'Last Season',
  current_form: 'Current Form',
  consistency: 'Consistency',
  fitness_availability: 'Availability',
  specialization: 'Specialization',
  role_balance: 'Role Balance',
  budget_efficiency: 'Budget',
  squad_completion: 'Squad Size',
  overseas_usage: 'Overseas Use',
  auction_timing: 'Buying Time',
}

function fmtDateTime(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not available'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function hasValue(value) {
  return value !== null && value !== undefined
}

function getTeamActualSize(team) {
  return team?.squad_status?.actual_size ?? team?.roster_summary?.player_count ?? null
}

function getTeamTargetSize(team, room, roomSettings) {
  return team?.squad_status?.target_size ?? roomSettings?.squad_limit ?? room?.squad_limit ?? 25
}

function isMeaningfulTeam(team) {
  const actualSize = getTeamActualSize(team)
  if (hasValue(actualSize) && Number(actualSize) > 0) return true
  if ((team?.best_xi || []).length > 0) return true
  if ((team?.top_players || []).length > 0) return true
  return false
}

function Confetti() {
  const colors = ['#F2A623','#4CAF7D','#6495ED','#D85A30','#B57CF5','#fff']
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{zIndex:0}}>
      {Array.from({length:40}).map((_,i)=>(
        <div key={i} style={{position:'absolute',width:8,height:8,borderRadius:2,left:`${Math.random()*100}%`,background:colors[Math.floor(Math.random()*colors.length)],animation:`confetti ${2+Math.random()*3}s linear ${Math.random()*2}s infinite`,transform:`rotate(${Math.random()*360}deg)`}}/>
      ))}
    </div>
  )
}

export default function AnalysisPage() {
  const { code } = useParams()
  const [phase, setPhase] = useState('loading')
  const [stepIdx, setStepIdx] = useState(0)
  const [pct, setPct] = useState(0)
  const [analysis, setAnalysis] = useState(null)
  const [room, setRoom] = useState(null)
  const [photoMap, setPhotoMap] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { run() }, [code])

  const run = async () => {
    const { data: r } = await supabase.from('rooms').select('*').eq('code', code).single()
    if (!r) {
      setError('Room not found.');
      setPhase('error');
      return;
    }
    setRoom(r);

    // Lightweight read-only photo lookup keyed by player ID (supports older frozen snapshots too)
    const playerTable = r.sport === 'ipl_legends' ? 'ipl_legends_players' : 'players'
    supabase
      .from('squad_picks')
      .select(`player:${playerTable}(id, name, role, photo_url)`)
      .eq('room_id', r.id)
      .then(({ data: pickRows }) => {
        if (pickRows?.length) {
          setPhotoMap(buildPlayerPhotoMap(pickRows.map((row) => row.player).filter(Boolean)))
        }
      })
      .catch(() => {})

    // Animate steps
    let si = 0
    const iv = setInterval(() => { si++; setStepIdx(si); setPct(Math.min(90, si*20)); if(si>=STEPS.length) clearInterval(iv) }, 1800)

    try {
      // Securely call the backend, which in turn calls the Gemini API.
      // This avoids exposing the API key on the client-side.
      const res = await fetch(`${API_BASE_URL}/api/analysis/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!res.ok) {
        const raw = await res.text();
        let errMsg = `Analysis failed with status: ${res.status}`

        try {
          const errData = JSON.parse(raw);
          if (errData?.error && errData?.details) {
            errMsg = `${errData.error} (${errData.details})`
          } else {
            errMsg = errData?.error || errData?.details || errMsg
          }
        } catch {
          if (raw) errMsg = raw
        }

        throw new Error(errMsg);
      }

      const parsed = await res.json();
      clearInterval(iv); setPct(100); setStepIdx(STEPS.length);
      setTimeout(() => { setAnalysis(parsed); setPhase('results') }, 800);
    } catch(e) {
      clearInterval(iv);
      setError(e.message || 'Analysis failed. Check the backend server and your Gemini API key.');
      setPhase('error');
    }
  }

  const visibleTeams = (analysis?.ranked_teams || []).filter(isMeaningfulTeam)
  const rank1 = visibleTeams?.[0]
  useAdContentReady(
    phase === 'results' && room?.code === code && !analysis?.analysis_pending && visibleTeams.length > 0
  )
  const generatedBy = analysis?.generated_by || 'unknown'
  const participantCount = analysis?.participant_team_count || visibleTeams?.length || 0
  const isGemini = String(generatedBy).startsWith('gemini:')
  const roomSettings = analysis?.room_settings || {}
  const winnerSummary = analysis?.winner_summary
  const rankBadge = [null,'🥇','🥈','🥉']
  const predictColor = { 'Top 2':'#4CAF7D', 'Playoffs':'#F2A623', 'Top Half':'#F2A623', 'Bottom Half':'#7A7870', 'Last Place':'#D85A30' }

  return (
    <div className="min-h-screen bg-bg relative overflow-x-hidden">
      {phase==='results'&&!analysis?.analysis_pending&&<Confetti/>}

      <nav className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-2" style={{background:'rgba(7,7,14,0.85)',backdropFilter:'blur(24px)',borderBottom:'0.5px solid rgba(255,255,255,0.07)'}}>
        <span className="font-bebas text-lg sm:text-2xl tracking-[2px] sm:tracking-[4px] text-gold inline-flex items-center whitespace-nowrap shrink-0"><ChristmasLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span></span>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link to={`/squads/${code}`} className="text-muted text-[11px] sm:text-sm hover:text-gold transition-colors no-underline whitespace-nowrap">← Squads</Link>
          <Link to={`/export/${code}`} className="btn-outline text-[11px] sm:text-xs no-underline ml-1 sm:ml-2 whitespace-nowrap rounded-lg" style={{padding:'0.45rem 0.7rem', borderRadius:'0.5rem'}}>📊 Export</Link>
        </div>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-24 pb-12">

        {/* LOADING */}
        {phase==='loading' && (
          <div className="min-h-[80vh] flex flex-col items-center justify-center gap-8 anim-1">
            <div className="relative w-32 h-32">
              <div className="absolute inset-0 rounded-full flex items-center justify-center text-5xl" style={{background:'rgba(76,175,125,0.1)',border:'1px solid rgba(76,175,125,0.3)'}}>🤖</div>
              <div className="absolute inset-[-12px] rounded-full" style={{border:'1px solid rgba(76,175,125,0.15)',animation:'ringPulse 2s ease infinite'}}/>
              <div className="absolute inset-[-24px] rounded-full" style={{border:'1px solid rgba(76,175,125,0.08)',animation:'ringPulse 2s 0.5s ease infinite'}}/>
            </div>
            <div className="text-center">
              <h2 className="font-bebas text-5xl tracking-[3px] mb-2">Gemini is<br/><span className="text-emerald">Analysing</span></h2>
              <p className="text-muted text-sm max-w-sm">Evaluating all final squads with Gemini to generate team rankings and expert comments.</p>
            </div>
            <div className="flex items-center gap-6 w-full max-w-lg">
              <div className="flex-1 space-y-2">
                {STEPS.map((s,i)=>(
                  <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all" style={{background:i<stepIdx?'rgba(76,175,125,0.06)':i===stepIdx?'rgba(242,166,35,0.06)':'rgba(255,255,255,0.02)',border:`0.5px solid ${i<stepIdx?'rgba(76,175,125,0.2)':i===stepIdx?'rgba(242,166,35,0.25)':'rgba(255,255,255,0.07)'}`,color:i<stepIdx?'#6DCFA0':i===stepIdx?'#E8E2D9':'#7A7870'}}>
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{background:i<stepIdx?'#4CAF7D':i===stepIdx?'#F2A623':'rgba(255,255,255,0.2)',animation:i===stepIdx?'pulse 1.5s infinite':'none'}}/>
                    {s}
                  </div>
                ))}
              </div>
              <div className="font-bebas text-5xl tracking-[2px] text-emerald">{pct}%</div>
            </div>
          </div>
        )}

        {/* ERROR */}
        {phase==='error' && (
          <div className="min-h-[80vh] flex items-center justify-center">
            <div className="text-center p-12 rounded-3xl" style={{background:'#13131f',border:'1px solid rgba(216,90,48,0.3)'}}>
              <div className="text-5xl mb-4">❌</div>
              <h2 className="font-bebas text-3xl tracking-[3px] text-crimson mb-3">Analysis Failed</h2>
              <p className="text-muted text-sm mb-6">{error}</p>
              <p className="text-xs text-muted mb-6">Make sure your Gemini API key is set in `backend/.env` as `GEMINI_API_KEY`.</p>
              <Link to={`/squads/${code}`} className="btn-outline no-underline">← Back to Squads</Link>
            </div>
          </div>
        )}

        {/* LEGENDS TEMPORARY RESULTS (No scoring/ranking/winner yet) */}
        {phase==='results' && analysis?.analysis_pending && (
          <div>
            <div className="text-xs tracking-[3px] uppercase flex items-center gap-3 mb-2 anim-1" style={{color:'#F5C451'}}>
              🏆 Greatest IPL Players · Final Squads<div className="flex-1 h-px" style={{background:'rgba(245,196,81,0.28)'}}/>
            </div>
            <div className="mb-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] tracking-[1px] uppercase font-bold"
                 style={{background:'rgba(245,196,81,0.12)',border:'0.5px solid rgba(245,196,81,0.4)',color:'#F5C451'}}>
              Scoring Rules Pending — Raw Squad Summary Only
            </div>
            <h1 className="font-bebas text-5xl tracking-[3px] mb-1 anim-2">Legends <span className="text-gold">Results</span></h1>
            <p className="text-muted text-sm mb-8 anim-3">
              {analysis.message || 'Team rankings, points, and winner calculation are intentionally disabled until the Greatest IPL Players scoring system is finalized.'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(analysis.teams || []).map((team, idx) => (
                <div key={`${team.team_name}-${idx}`} className="surface p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3 mb-4 pb-3" style={{borderBottom:'0.5px solid rgba(255,255,255,0.08)'}}>
                    <div>
                      <h2 className="font-bebas text-2xl tracking-[2px] text-gold">{team.team_name}</h2>
                      <p className="text-xs text-muted">{team.owner}</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg" style={{background:'rgba(245,196,81,0.1)',color:'#F5C451',border:'0.5px solid rgba(245,196,81,0.3)'}}>
                      {team.squad_size} / {analysis.room_settings?.squad_limit || 15}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                    {[
                      ['Indian', team.indian_count],
                      ['Overseas', team.overseas_count],
                      ['Spent', fmt(team.total_spent || 0)],
                      ['Remaining', fmt(team.purse_remaining || 0)],
                    ].map(([label, value]) => (
                      <div key={label} className="p-2.5 rounded-xl text-center" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
                        <div className="font-mono text-sm font-bold">{value}</div>
                        <div className="text-[10px] uppercase tracking-wider text-muted mt-0.5">{label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {(team.players || []).map((p, pIdx) => (
                      <div key={`${p.name}-${pIdx}`} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.06)'}}>
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold truncate">{p.name}{p.is_overseas ? ' ✈️' : ''}</span>
                          <span className="text-muted uppercase text-[10px] ml-2">{p.role}</span>
                        </div>
                        <span className="font-mono font-bold text-gold shrink-0">{fmt(p.price_paid || 0)}</span>
                      </div>
                    ))}
                    {(team.players || []).length === 0 && (
                      <div className="text-center text-muted text-xs py-4">No players purchased</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RESULTS */}
        {phase==='results' && analysis && !analysis.analysis_pending && (
          <div>
            <div className="text-xs tracking-[3px] uppercase flex items-center gap-3 mb-2 anim-1" style={{color:'#4CAF7D'}}>
              Gemini · Squad Intelligence<div className="flex-1 h-px" style={{background:'rgba(76,175,125,0.2)'}}/>
            </div>
            <div className="mb-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] tracking-[1px] uppercase max-w-full break-words"
                 style={{background:isGemini?'rgba(76,175,125,0.12)':'rgba(242,166,35,0.12)',border:isGemini?'0.5px solid rgba(76,175,125,0.3)':'0.5px solid rgba(242,166,35,0.3)',color:isGemini?'#6DCFA0':'#F2A623'}}>
              {isGemini ? `Live AI: ${generatedBy}` : `Fallback Mode: ${generatedBy}`}
            </div>
            <div className="mb-3 text-xs text-muted">Room: <span className="text-white font-mono">{analysis?.room_code || code?.toUpperCase()}</span> · Participating teams analysed: <span className="text-gold">{participantCount}</span></div>
            <h1 className="font-bebas text-5xl tracking-[3px] mb-1 anim-2">{analysis?.mode === 'ipl_legends' ? <>Legends <span className="text-gold">Rankings</span></> : <>Team <span style={{color:'#4CAF7D'}}>Rankings</span></>}</h1>
            <p className="text-muted text-sm mb-8 anim-3">
              {analysis?.mode === 'ipl_legends'
                ? 'Deterministic Legends ranking: Player score uses Complete IPL Career (75%) and Complete T20 Career (25%) — Last IPL is display only, with zero current-form or retirement penalty. Team score = Best XI (70%), Bench (15%), Balance (10%), Budget Value (5%) minus applicable penalties. Gemini provides commentary only.'
                : 'Deterministic IPL ranking: Player score uses Last IPL (45%), Complete IPL Career (25%), Complete T20 Career (15%), and Recent T20 Form (15%, proportionately redistributed when unavailable — zero inactivity penalty). Team score = Best XI (60%), Bench (15%), Balance (15%), Budget Value (5%), Completion (5%) minus applicable penalties. Gemini provides commentary only.'}
            </p>

            {analysis?.mode === 'ipl_legends' && analysis?.legends_leaders && (
              <div className="surface p-5 mb-8 anim-3">
                <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">🏆 Legends Stat Leaders (IPL Career)</div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    ['Most Runs', analysis.legends_leaders.most_runs, (v) => `${v} runs`],
                    ['Most Wickets', analysis.legends_leaders.most_wickets, (v) => `${v} wkts`],
                    ['Best Strike Rate', analysis.legends_leaders.best_strike_rate, (v) => `${v} SR`],
                    ['Best Economy', analysis.legends_leaders.best_economy, (v) => `${v} Eco`],
                    analysis.legends_leaders.most_sixes ? ['Most Sixes', analysis.legends_leaders.most_sixes, (v) => `${v} sixes`] : null,
                    analysis.legends_leaders.most_fours ? ['Most Fours', analysis.legends_leaders.most_fours, (v) => `${v} fours`] : null,
                    analysis.legends_leaders.most_stumpings ? ['WK Stumpings', analysis.legends_leaders.most_stumpings, (v) => `${v} st`] : null,
                  ].filter(Boolean).map(([label, leader, formatVal]) => (
                    <div key={label} className="p-3 rounded-xl" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(242,166,35,0.22)'}}>
                      <div className="text-[10px] uppercase tracking-wider text-muted mb-1">{label}</div>
                      {leader ? (
                        <>
                          <div className="text-sm font-bold text-white truncate">{leader.player_name}{leader.is_overseas ? ' ✈️' : ''}</div>
                          <div className="text-xs font-mono text-gold mt-0.5">{formatVal(leader.value)} · {leader.team_name}</div>
                        </>
                      ) : (
                        <div className="text-xs text-muted">No qualifier</div>
                      )}
                    </div>
                  ))}
                </div>
                {!!analysis?.missing_stat_fields?.length && (
                  <p className="text-[11px] text-muted mt-3">
                    Note: <span className="font-mono">{analysis.missing_stat_fields.join(', ')}</span> columns are not present in the imported Legends dataset yet; scoring activates automatically once those stats are added.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 anim-3">
              {[
                ['Teams Analysed', participantCount],
                ['Squad Target', `${roomSettings?.squad_limit || room?.squad_limit || 25} players`],
                ['Purse Per Team', fmt(roomSettings?.purse_lakhs || room?.purse_lakhs || 0)],
                ['Overseas Cap', roomSettings?.max_overseas || room?.max_overseas || 0],
              ].map(([label, value]) => (
                <div key={label} className="surface p-4">
                  <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">{label}</div>
                  <div className="font-bebas text-3xl tracking-[2px] text-white">{value}</div>
                </div>
              ))}
            </div>

            {!!analysis.analysis_criteria?.length && (
              <div className="surface p-5 mb-8 anim-4">
                <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">Scoring Criteria</div>
                <div className="flex flex-wrap gap-2">
                  {analysis.analysis_criteria.map((item) => (
                    <span key={item} className="px-3 py-2 rounded-full text-[11px]" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)',color:'#E8E2D9'}}>
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* WINNER BANNER */}
            {rank1 && (
              <div className="relative overflow-hidden rounded-3xl p-6 sm:p-10 text-center mb-8 anim-3" style={{background:'rgba(242,166,35,0.06)',border:'1px solid rgba(242,166,35,0.3)'}}>
                <div className="absolute inset-0 pointer-events-none" style={{background:'radial-gradient(ellipse at 50% -20%,rgba(242,166,35,0.15),transparent 60%)'}}/>
                <div className="text-5xl mb-2 relative z-10" style={{animation:'float 3s ease infinite'}}>🏆</div>
                <div className="text-xs tracking-[3px] uppercase text-gold mb-2 relative z-10">Tournament Winner · {room?.sport?.toUpperCase()} Auction</div>
                <h2 className="font-bebas text-5xl tracking-[4px] mb-1 relative z-10">{rank1.team_name}</h2>
                <div className="font-mono text-xl text-gold relative z-10">Score: {rank1.overall_score} / 100</div>
                {rank1.squad_status && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 relative z-10">
                    <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(255,255,255,0.05)',border:'0.5px solid rgba(255,255,255,0.09)'}}>
                      Squad: {rank1.squad_status.actual_size}/{rank1.squad_status.target_size}
                    </span>
                    <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(76,175,125,0.12)',border:'0.5px solid rgba(76,175,125,0.3)',color:'#6DCFA0'}}>
                      {rank1.squad_status.is_complete ? 'Full squad completed' : `${rank1.squad_status.missing_players} player short`}
                    </span>
                    {rank1.auction_strategy?.label && (
                      <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(100,149,237,0.12)',border:'0.5px solid rgba(100,149,237,0.28)',color:'#8ABCE8'}}>
                        Owner timing: {rank1.auction_strategy.label}
                      </span>
                    )}
                  </div>
                )}
                <p className="text-muted text-sm max-w-xl mx-auto mt-3 leading-relaxed relative z-10">{rank1.analysis}</p>
                {analysis.tournament_summary&&<div className="mt-4 p-4 rounded-xl text-xs text-muted relative z-10" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>{analysis.tournament_summary}</div>}
              </div>
            )}

            {winnerSummary && (
              <div className="surface p-6 mb-8 anim-4">
                <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">Why This Is The Best Team</div>
                <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-5">
                  <div>
                    <div className="text-sm text-muted mb-3">
                      Ranking priority: unrounded final score → Best Playing XI score → Bench strength → Squad balance (shared rank if identical).
                    </div>
                    <div className="space-y-2">
                      {winnerSummary.reasons?.map((reason, idx) => (
                        <div key={idx} className="px-4 py-3 rounded-xl text-sm" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
                          {idx + 1}. {reason}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs tracking-[2px] uppercase text-muted mb-3">Top 3 Players Behind Rank 1</div>
                    <div className="space-y-2">
                      {winnerSummary.top_players?.map((player, idx) => (
                        <div key={`${player.name}-${idx}`} className="rounded-xl p-4" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <div className="font-semibold text-sm">{player.name}</div>
                            <div className="font-bebas text-2xl tracking-[2px] text-gold">{player.impact_score}</div>
                          </div>
                          <div className="text-[10px] uppercase tracking-[1px] text-muted mb-1">{player.role}</div>
                          <div className="text-xs text-muted">{player.reason}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SPECIAL AWARDS GALLERY (All 21 awards, honest unavailable badges) */}
            {Array.isArray(analysis.awards) && analysis.awards.length > 0 && (
              <div className="surface p-5 mb-8 anim-4">
                <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">🏆 Special Awards & Dream XI</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {analysis.awards.filter((a) => a.key !== 'dream_playing_xi').map((award) => (
                    <div key={award.key} className="p-3 rounded-xl" style={{background:'rgba(255,255,255,0.03)',border:`0.5px solid ${award.status==='awarded'?'rgba(242,166,35,0.28)':'rgba(255,255,255,0.07)'}`}}>
                      <div className="text-[10px] uppercase tracking-wider text-muted mb-1">{award.title}</div>
                      {award.status === 'awarded' && award.winner ? (
                        <>
                          <div className="text-sm font-bold truncate">
                            {award.winner.player_name || award.winner.team_name}{award.winner.is_overseas ? ' ✈️' : ''}
                          </div>
                          <div className="text-xs font-mono text-gold mt-0.5">
                            {award.winner.display}{award.winner.player_name && award.winner.team_name ? ` · ${award.winner.team_name}` : ''}
                          </div>
                        </>
                      ) : (
                        <div className="text-[11px] text-muted italic">Unavailable — {award.reason || 'Missing data'}</div>
                      )}
                    </div>
                  ))}
                </div>
                {(() => {
                  const dream = analysis.awards.find((a) => a.key === 'dream_playing_xi')
                  if (!dream?.players?.length) return null
                  return (
                    <div className="mt-4 pt-4" style={{borderTop:'0.5px solid rgba(255,255,255,0.08)'}}>
                      <div className="text-[10px] tracking-[2px] uppercase text-gold mb-2">Dream Playing XI (Across Auction)</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                        {dream.players.map((dp, idx) => (
                          <div key={`${dp.id || dp.name}-${idx}`} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[11px]" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
                            <PlayerAvatar
                              src={resolvePlayerPhoto(dp, photoMap)}
                              alt={dp.name}
                              className="w-10 h-10 rounded-lg"
                              style={{border:'0.5px solid rgba(242,166,35,0.28)'}}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">{idx + 1}. {dp.name}{dp.is_overseas ? ' ✈️' : ''}</div>
                              <div className="text-[10px] text-muted flex items-center justify-between gap-1.5 mt-0.5">
                                <span className="uppercase truncate">{dp.role} · {dp.team_name}</span>
                                <span className="font-mono text-gold font-bold shrink-0">{dp.score}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>
            )}

            {/* TOP 2 STATISTICAL COMPARISON */}
            {analysis.top_two_comparison && (
              <div className="surface p-5 mb-8 anim-4">
                <div className="text-[10px] tracking-[2px] uppercase text-gold mb-1">Top 2 Statistical Comparison</div>
                <p className="text-[11px] text-muted mb-3">{analysis.top_two_comparison.note}</p>
                <div className="overflow-x-auto">
                  <div className="grid grid-cols-[1fr_auto_1fr] gap-2 text-xs min-w-[280px]">
                    <div className="font-bebas text-xl tracking-[1px] text-gold">{analysis.top_two_comparison.team_a.team_name}</div>
                    <div className="text-[10px] uppercase tracking-widest text-muted self-center">Metric</div>
                    <div className="font-bebas text-xl tracking-[1px] text-right">{analysis.top_two_comparison.team_b.team_name}</div>
                    {[
                      ['Overall Score', analysis.top_two_comparison.team_a.overall_score, analysis.top_two_comparison.team_b.overall_score],
                      ['Best Playing XI', analysis.top_two_comparison.team_a.playing_xi, analysis.top_two_comparison.team_b.playing_xi],
                      ['Bench Strength', analysis.top_two_comparison.team_a.bench_strength, analysis.top_two_comparison.team_b.bench_strength],
                      ['Batting Unit', analysis.top_two_comparison.team_a.batting, analysis.top_two_comparison.team_b.batting],
                      ['Bowling Unit', analysis.top_two_comparison.team_a.bowling, analysis.top_two_comparison.team_b.bowling],
                      ['Spin / Pace', `${analysis.top_two_comparison.team_a.spin}/${analysis.top_two_comparison.team_a.pace}`, `${analysis.top_two_comparison.team_b.spin}/${analysis.top_two_comparison.team_b.pace}`],
                      ['Penalties', `-${analysis.top_two_comparison.team_a.total_penalty}`, `-${analysis.top_two_comparison.team_b.total_penalty}`],
                    ].map(([metric, va, vb]) => (
                      <div key={metric} className="contents">
                        <div className="font-mono font-bold py-1.5 px-2 rounded" style={{background:'rgba(255,255,255,0.03)'}}>{va}</div>
                        <div className="text-[10px] uppercase text-muted self-center text-center px-2">{metric}</div>
                        <div className="font-mono font-bold py-1.5 px-2 rounded text-right" style={{background:'rgba(255,255,255,0.03)'}}>{vb}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SPECIAL AWARDS */}
            {!analysis.awards?.length && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 anim-4">
              {analysis.most_valuable_pick&&(
                <div className="surface p-5 flex items-start gap-4">
                  <span className="text-3xl flex-shrink-0">💎</span>
                  <div>
                    <div className="text-xs tracking-[2px] uppercase text-gold mb-1">Most Valuable Pick</div>
                    <div className="font-semibold text-sm mb-0.5">{analysis.most_valuable_pick.player_name}</div>
                    <div className="text-gold font-mono text-xs mb-2">{fmt(analysis.most_valuable_pick.price_paid)}</div>
                    <div className="text-muted text-xs leading-relaxed">{analysis.most_valuable_pick.reason}</div>
                  </div>
                </div>
              )}
              {analysis.biggest_overpay&&(
                <div className="surface p-5 flex items-start gap-4">
                  <span className="text-3xl flex-shrink-0">💸</span>
                  <div>
                    <div className="text-xs tracking-[2px] uppercase mb-1" style={{color:'#F07050'}}>Biggest Overpay</div>
                    <div className="font-semibold text-sm mb-0.5">{analysis.biggest_overpay.player_name}</div>
                    <div className="font-mono text-xs mb-2" style={{color:'#F07050'}}>{fmt(analysis.biggest_overpay.price_paid)}</div>
                    <div className="text-muted text-xs leading-relaxed">{analysis.biggest_overpay.reason}</div>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* FULL RANKINGS */}
            <div className="font-bebas text-3xl tracking-[3px] mb-5">Full Team Rankings</div>
            <div className="space-y-6">
              {visibleTeams?.map((team, i) => (
                <div key={i} className="rounded-2xl overflow-hidden transition-all sm:hover:translate-x-1 anim-1" style={{background:'#13131f',border:`0.5px solid ${i===0?'rgba(242,166,35,0.35)':i===1?'rgba(192,192,192,0.25)':i===2?'rgba(205,127,50,0.25)':'rgba(255,255,255,0.07)'}`,animationDelay:`${i*0.07}s`, boxShadow:'0 12px 34px rgba(0,0,0,0.2)'}}>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-4 sm:p-5" style={{borderBottom:'0.5px solid rgba(255,255,255,0.07)'}}>
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0" style={{background:i===0?'rgba(242,166,35,0.12)':i===1?'rgba(192,192,192,0.1)':i===2?'rgba(205,127,50,0.1)':'rgba(255,255,255,0.04)',border:`0.5px solid ${i===0?'rgba(242,166,35,0.35)':i===1?'rgba(192,192,192,0.25)':i===2?'rgba(205,127,50,0.25)':'rgba(255,255,255,0.1)'}`}}>
                      {rankBadge[team.rank]&&!team.is_shared_rank?rankBadge[team.rank]:<span className="font-bebas text-xl text-muted">{team.is_shared_rank ? `T-${team.rank}` : team.rank}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bebas text-xl sm:text-2xl tracking-[2px] break-words">{team.team_name}</div>
                      <div className="text-xs text-muted truncate">{team.owner}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bebas text-2xl sm:text-3xl tracking-[2px] text-gold">{team.overall_score}</div>
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden sm:block w-24 h-1 rounded overflow-hidden" style={{background:'rgba(255,255,255,0.07)'}}>
                          <div className="h-full rounded" style={{width:`${team.overall_score}%`,background:'linear-gradient(90deg,#BA7517,#F2A623)',transition:'width 1s ease'}}/>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold tracking-widest uppercase whitespace-nowrap" style={{background:`${predictColor[team.predicted_finish]||'#7A7870'}15`,color:predictColor[team.predicted_finish]||'#7A7870',border:`0.5px solid ${predictColor[team.predicted_finish]||'#7A7870'}40`}}>
                          {team.predicted_finish}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        Squad {hasValue(getTeamActualSize(team)) ? getTeamActualSize(team) : 'Not available'}/{getTeamTargetSize(team, room, roomSettings)}
                      </span>
                      <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        Purse Left {hasValue(team?.roster_summary?.purse_remaining) ? fmt(team.roster_summary.purse_remaining) : 'Not available'}
                      </span>
                      <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        Overseas {hasValue(team?.roster_summary?.overseas_count) ? team.roster_summary.overseas_count : 'Not available'}/{roomSettings?.max_overseas ?? room?.max_overseas ?? 0}
                      </span>
                      {!!team.roster_summary?.specialization_tags?.length && (
                        <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(76,175,125,0.08)',border:'0.5px solid rgba(76,175,125,0.18)',color:'#6DCFA0'}}>
                          {team.roster_summary.specialization_tags.join(' · ')}
                        </span>
                      )}
                      {team.auction_strategy?.label && (
                        <span className="px-3 py-1.5 rounded-full text-[11px]" style={{background:'rgba(100,149,237,0.12)',border:'0.5px solid rgba(100,149,237,0.25)',color:'#8ABCE8'}}>
                          {team.auction_strategy.label}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
                      <div className="rounded-xl p-4" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">Rule Compliance</div>
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="text-sm font-semibold">{team.squad_status?.is_complete ? 'Squad target completed' : 'Squad target not completed'}</div>
                            <div className="text-xs text-muted">
                              {hasValue(team?.squad_status?.actual_size) ? team.squad_status.actual_size : 'Not available'}/{team.squad_status?.target_size ?? roomSettings?.squad_limit ?? 25} players
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bebas text-2xl tracking-[2px]" style={{color:team.squad_status?.is_complete ? '#4CAF7D' : '#F07050'}}>
                              {team.squad_status?.completion_pct ?? 0}%
                            </div>
                            {!!(team.score_breakdown?.penalty_points ?? team.total_penalty) && (
                              <div className="text-[10px] uppercase tracking-[1px]" style={{color:'#F07050'}}>
                                -{team.score_breakdown?.penalty_points ?? team.total_penalty} penalty
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full overflow-hidden" style={{background:'rgba(255,255,255,0.06)'}}>
                          <div className="h-full rounded-full" style={{width:`${team.squad_status?.completion_pct ?? 0}%`,background:team.squad_status?.is_complete ? 'linear-gradient(90deg,#2f8f56,#4CAF7D)' : 'linear-gradient(90deg,#c4533b,#F07050)'}}/>
                        </div>
                      </div>

                      <div className="rounded-xl p-4" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        <div className="text-[10px] tracking-[2px] uppercase text-gold mb-3">Owner Buying Timing</div>
                        <div className="text-sm font-semibold mb-1">{team.auction_strategy?.label || 'Not available'}</div>
                        <div className="text-xs text-muted leading-relaxed mb-3">{team.auction_strategy?.summary || 'No buy timing data available for this team.'}</div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="px-3 py-2 rounded-lg" style={{background:'rgba(255,255,255,0.04)'}}>
                            <div className="text-muted mb-1">First Buy</div>
                            <div>{fmtDateTime(team.auction_strategy?.first_buy_at)}</div>
                          </div>
                          <div className="px-3 py-2 rounded-lg" style={{background:'rgba(255,255,255,0.04)'}}>
                            <div className="text-muted mb-1">Last Buy</div>
                            <div>{fmtDateTime(team.auction_strategy?.last_buy_at)}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {!!team.score_breakdown && (
                      <div className="mb-4">
                        <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Score Breakdown</div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {Object.entries(team.score_breakdown)
                            .filter(([key]) => key !== 'penalty_points' && key !== 'total_before_penalty')
                            .map(([key, value]) => (
                              <div key={key} className="rounded-xl p-3" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.06)'}}>
                                <div className="text-[10px] text-muted uppercase tracking-[1px] mb-1">{breakdownLabels[key] || key}</div>
                                <div className="font-bebas text-2xl tracking-[2px] text-white">{value}</div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {!!team.breakdown && (
                      <div className="mb-4">
                        <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Score Breakdown (Weighted {team.weighted_team_score} − Penalties {team.total_penalty ?? 0} = {team.overall_score})</div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          {[
                            ['Best XI', team.breakdown.playing_xi],
                            ['Bench', team.breakdown.bench_strength],
                            ['Balance', team.breakdown.squad_balance],
                            ['Budget Val', team.breakdown.budget_efficiency],
                            ['Completion', `${team.breakdown.squad_completion}%`],
                          ].map(([label, val]) => (
                            <div key={label} className="rounded-xl p-2.5 text-center" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.06)'}}>
                              <div className="text-[10px] text-muted uppercase tracking-[1px] mb-0.5">{label}</div>
                              <div className="font-bebas text-2xl tracking-[1px]">{val}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {!!team.penalty_breakdown?.length && (
                      <div className="mb-4 rounded-xl p-3" style={{background:'rgba(216,90,48,0.08)',border:'0.5px solid rgba(216,90,48,0.3)'}}>
                        <div className="text-[10px] tracking-[2px] uppercase mb-1.5" style={{color:'#F07050'}}>
                          Penalties & Missing Roles (-{team.total_penalty} pts{team.combined_cap_applied ? ` · capped from -${team.raw_combined_penalty} at -30` : ''})
                        </div>
                        <div className="space-y-1">
                          {team.penalty_breakdown.map((pb, idx) => (
                            <div key={`${pb.key}-${idx}`} className="flex justify-between gap-2 text-xs">
                              <span>{pb.label}</span>
                              <span className="font-mono font-bold shrink-0" style={{color:'#F07050'}}>{pb.points}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {!!team.xi_unverified_notes?.length && (
                      <div className="mb-4 px-3 py-2 rounded-lg text-[11px]" style={{background:'rgba(242,166,35,0.08)',border:'0.5px solid rgba(242,166,35,0.32)',color:'#F2A623'}}>
                        ⚠️ {team.xi_unverified_notes.join(' · ')}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <div className="text-[10px] tracking-[2px] uppercase mb-2" style={{color:'#4CAF7D'}}>✅ Strengths</div>
                        <div className="space-y-1.5">
                          {team.strengths?.map((s,j)=><div key={j} className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg leading-relaxed" style={{background:'rgba(76,175,125,0.06)',border:'0.5px solid rgba(76,175,125,0.15)',color:'var(--text)'}}>⚡ {s}</div>)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] tracking-[2px] uppercase mb-2" style={{color:'#F07050'}}>⚠️ Weaknesses</div>
                        <div className="space-y-1.5">
                          {team.weaknesses?.map((w,j)=><div key={j} className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg leading-relaxed" style={{background:'rgba(216,90,48,0.06)',border:'0.5px solid rgba(216,90,48,0.15)',color:'var(--text)'}}>⚠ {w}</div>)}
                        </div>
                      </div>
                    </div>

                    {team.best_xi_players?.length > 0 ? (
                      <div className="mb-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="text-[10px] tracking-[2px] uppercase text-gold">
                            Automatic Best Playing XI ({team.best_xi_players.length}/11 · Batting Order)
                          </div>
                          {team.xi_compliance_status && (
                            <span
                              className="text-[9px] font-bold uppercase tracking-[1px] px-2 py-0.5 rounded-full"
                              style={
                                team.xi_compliance_status === 'valid'
                                  ? { background: 'rgba(76,175,125,0.14)', border: '0.5px solid rgba(76,175,125,0.4)', color: '#6DCFA0' }
                                  : team.xi_compliance_status === 'unverified'
                                  ? { background: 'rgba(242,166,35,0.14)', border: '0.5px solid rgba(242,166,35,0.4)', color: '#F2A623' }
                                  : { background: 'rgba(216,90,48,0.14)', border: '0.5px solid rgba(216,90,48,0.4)', color: '#F07050' }
                              }
                            >
                              {team.xi_compliance_status === 'valid'
                                ? 'Verified Valid XI'
                                : team.xi_compliance_status === 'unverified'
                                ? 'Unverified (Openers)'
                                : team.xi_compliance_status === 'incomplete'
                                ? 'Incomplete XI'
                                : 'Non-Compliant XI'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {team.best_xi_players.map((p, j) => (
                            <div key={`${p.id || p.name}-${j}`} className="flex items-center gap-2.5 text-[11px] px-2.5 py-2 rounded-lg" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
                              <PlayerAvatar
                                src={resolvePlayerPhoto(p, photoMap)}
                                alt={p.name}
                                className="w-10 h-10 rounded-lg"
                                style={{border:'0.5px solid rgba(242,166,35,0.25)'}}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold truncate">
                                  {j + 1}. {p.name}{p.is_overseas ? ' ✈️' : ''}
                                  {p.opener_classification === 'primary' && <span className="ml-1 text-[8px] px-1 py-0.5 rounded uppercase" style={{background:'rgba(242,166,35,0.18)',color:'#F2A623'}}>OP</span>}
                                  {p.opener_classification === 'secondary' && <span className="ml-1 text-[8px] px-1 py-0.5 rounded uppercase" style={{background:'rgba(100,149,237,0.18)',color:'#8ABCE8'}}>OP*</span>}
                                </div>
                                <div className="text-[9px] text-muted uppercase truncate">{p.role} · IPL {p.stats_total_ipl?.runs ?? '—'}R / {p.stats_total_ipl?.wickets ?? '—'}W · Last {p.stats_last_ipl?.runs ?? '—'}R · T20 {p.stats_total_t20?.runs ?? '—'}R</div>
                              </div>
                              <span className="font-mono font-bold text-gold shrink-0">{p.player_score}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : team.best_xi?.length > 0 && (
                      <div className="mb-4">
                        <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Predicted Best XI</div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {team.best_xi.map((p,j)=><div key={j} className="text-[10px] px-2 py-1.5 rounded-lg text-center text-muted truncate" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.06)'}}>{p}</div>)}
                        </div>
                      </div>
                    )}

                    {team.bench_players?.length > 0 && (
                      <div className="mb-4">
                        <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Bench Players ({team.bench_players.length})</div>
                        <div className="flex flex-wrap gap-1.5">
                          {team.bench_players.map((p, j) => (
                            <span key={`${p.name}-${j}`} className="text-[10px] px-2.5 py-1 rounded-full" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                              {p.name}{p.is_overseas ? ' ✈️' : ''} · {p.role} · <strong className="font-mono text-gold">{p.player_score}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {!!team.improvement_suggestions?.length && (
                      <div className="mb-4 text-xs text-muted">
                        <span className="uppercase tracking-[1px] text-[10px] text-gold font-bold mr-2">Suggestions:</span>
                        {team.improvement_suggestions.join(' · ')}
                      </div>
                    )}

                    {team.analysis&&<div className="px-4 py-3 rounded-xl text-sm text-muted leading-relaxed italic" style={{background:'rgba(255,255,255,0.02)',border:'0.5px solid rgba(255,255,255,0.06)'}}>{team.analysis}</div>}
                  </div>
                </div>
              ))}
            </div>

            {visibleTeams.length === 0 && (
              <div className="surface p-6 text-center">
                <div className="font-bebas text-2xl tracking-[2px] mb-2">No Valid Team Data</div>
                <div className="text-sm text-muted">Analysis response did not include any team with real squad data yet. Please re-run analysis after backend refresh.</div>
              </div>
            )}

            <div className="mt-10 text-center space-y-3">
              <button onClick={()=>window.print()} className="btn-gold">⬇ Download Analysis PDF</button>
              {analysis?.enrichment_attribution && (
                <div className="text-[10px] text-muted max-w-2xl mx-auto">
                  {analysis.scoring_version ? `Scoring v${analysis.scoring_version} · ` : ''}
                  {analysis.enrichment_data_cutoff ? `IPL data through ${analysis.enrichment_data_cutoff} · ` : ''}
                  {analysis.enrichment_attribution}
                </div>
              )}
              {(() => {
                const allXiPlayers = [
                  ...(analysis?.awards?.find((a) => a.key === 'dream_playing_xi')?.players || []),
                  ...visibleTeams.flatMap((t) => t.best_xi_players || []),
                ]
                const attrs = getPhotoAttributionsForPlayers(allXiPlayers)
                if (!attrs.length) return null
                return (
                  <div className="text-[10px] text-muted max-w-2xl mx-auto leading-relaxed">
                    <span className="text-white/80 font-semibold">Photo credits: </span>
                    {attrs.map((attr, idx) => (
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
                )
              })()}
            </div>
          </div>
        )}
      </div>
      <style>{`@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}} @keyframes ringPulse{0%{transform:scale(1);opacity:0.6}100%{transform:scale(1.4);opacity:0}}`}</style>
    </div>
  )
}


