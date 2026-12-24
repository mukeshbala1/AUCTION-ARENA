import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getAccessToken, supabase } from '../lib/supabase'
import { useStore } from '../store'
import { API_BASE_URL } from '../lib/config'
import ChristmasLogoAccent from '../components/christmas/ChristmasLogoAccent'

const SPORTS = [
  { id:'ipl',         icon:'🏏', label:'IPL Cricket',          color:'#F2A623', glow:'rgba(242,166,35,0.12)', border:'rgba(242,166,35,0.4)',  isEnabled:true,  pool:235, maxTeams:10 },
  { id:'ipl_legends', icon:'🏆', label:'Greatest IPL Players', color:'#F5C451', glow:'rgba(245,196,81,0.16)', border:'rgba(245,196,81,0.5)',  isEnabled:true,  pool:150, maxTeams:8  },
  { id:'football',    icon:'⚽', label:'World Football',       color:'#4CAF7D', glow:'rgba(76,175,125,0.12)', border:'rgba(76,175,125,0.4)',  isEnabled:false, pool:500, maxTeams:10 },
]

const LEGENDS_SQUAD_OPTIONS = [12, 13, 14, 15, 16]
const LEGENDS_OVERSEAS_OPTIONS = [4, 5, 6]

function getInitialSport(sportParam) {
  const selectedSport = SPORTS.find(s => s.id === sportParam && s.isEnabled)
  return selectedSport?.id || 'ipl'
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({length:6}, () => chars[Math.floor(Math.random()*chars.length)]).join('')
}

export default function CreateRoomPage() {
  const [params] = useSearchParams()
  const { user, profile } = useStore()
  const navigate = useNavigate()

  const initialSport = getInitialSport(params.get('sport'))
  const [sport, setSport]       = useState(initialSport)
  const [teams, setTeams]       = useState(initialSport === 'ipl_legends' ? 8 : 6)
  const [purse, setPurse]       = useState(120)
  const [squad, setSquad]       = useState(initialSport === 'ipl_legends' ? 15 : 25)
  const [overseas, setOverseas] = useState(initialSport === 'ipl_legends' ? 5 : 8)
  const [order, setOrder]       = useState('shuffled')
  const [roomName, setRoomName] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [code] = useState(genCode)

  const isLegends = sport === 'ipl_legends'
  const sc = SPORTS.find(s => s.id === sport) || SPORTS[0]

  useEffect(() => {
    if (sport === 'ipl_legends') {
      setTeams(t => Math.min(8, Math.max(2, t)))
      setSquad(s => LEGENDS_SQUAD_OPTIONS.includes(s) ? s : 15)
      setOverseas(o => LEGENDS_OVERSEAS_OPTIONS.includes(o) ? o : 5)
    } else if (sport === 'ipl') {
      setSquad(s => (s >= 10 && s <= 30) ? s : 25)
      setOverseas(o => (o >= 4 && o <= 11) ? o : 8)
    }
  }, [sport])

  const handleCreate = async () => {
    if (!user || !profile) return
    setLoading(true)
    setError('')
    try {
      const token = await getAccessToken()
      const res = await fetch(`${API_BASE_URL}/api/rooms`, {
        method:'POST', headers:{'Content-Type':'application/json', Authorization: `Bearer ${token}`},
        body: JSON.stringify({
          sport,
          adminId: user.id,
          teamName: profile?.team_name,
          roomName: roomName || null,
          code,
          settings: {
            squadLimit: squad,
            purseLakhs: purse * 100,
            maxOverseas: overseas,
            playerOrder: order,
          },
        })
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error || 'Could not create room.')
        setLoading(false)
        return
      }
      const roomCode = data?.room?.code || data?.code
      if (roomCode) navigate(`/lobby/${roomCode}`)
      else setLoading(false)
    } catch {
      setError('Could not connect to server.')
      setLoading(false)
    }
  }

  const copyCode = () => { navigator.clipboard.writeText(code); }

  return (
    <div className="min-h-screen bg-bg relative">
      <nav className="fixed top-0 left-0 right-0 z-50 px-8 py-4 flex items-center justify-between" style={{background:'rgba(7,7,14,0.85)',backdropFilter:'blur(24px)',borderBottom:'0.5px solid rgba(255,255,255,0.07)'}}>
        <span className="font-bebas text-2xl tracking-[4px] text-gold inline-flex items-center"><ChristmasLogoAccent compact />AUCTION<span className="text-white">&nbsp;ARENA</span></span>
        <Link to="/dashboard" className="text-muted text-xs no-underline hover:text-gold transition-colors">← Dashboard</Link>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-24 pb-12">
        <div className="text-xs tracking-[3px] uppercase text-gold mb-2 flex items-center gap-3 anim-1">Room Configuration<div className="flex-1 h-px" style={{background:'rgba(242,166,35,0.2)'}}/></div>
        <h1 className="font-bebas text-4xl sm:text-5xl tracking-[3px] mb-1 anim-2">
          Create Your <span className="text-gold">{isLegends ? 'Legends Room' : 'Auction Room'}</span>
        </h1>
        <p className="text-muted text-sm mb-10 anim-3">
          {isLegends
            ? 'Configure your Greatest IPL Players (150 legends · 8 teams) auction room. You’re automatically added as Team 1.'
            : "Configure settings, share the code, and let the bidding begin. You're automatically added as Team 1."}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
          {/* LEFT FORM */}
          <div className="space-y-5">
            {/* Sport selector */}
            <div className="surface p-5 sm:p-6 anim-3">
              <div className="text-xs tracking-[2px] uppercase text-muted mb-4 flex items-center gap-2">🏟️ Select Sport / Mode</div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SPORTS.map(s=>(
                  <button key={s.id} onClick={()=>s.isEnabled && setSport(s.id)} disabled={!s.isEnabled}
                          className="relative py-4 sm:py-5 px-5 sm:px-4 rounded-xl transition-all flex flex-row sm:flex-col items-center justify-between sm:justify-center"
                          style={{border:sport===s.id?`0.5px solid ${s.border}`:'0.5px solid rgba(255,255,255,0.08)',background:sport===s.id?s.glow:'rgba(255,255,255,0.02)',cursor:s.isEnabled?'pointer':'not-allowed',opacity:s.isEnabled?1:0.6}}>

                    <div className="flex flex-row sm:flex-col items-center gap-4 sm:gap-0">
                      <div className="text-2xl sm:text-3xl sm:mb-2">{s.icon}</div>
                      <div className="text-xs font-bold text-center" style={{color:sport===s.id?s.color:'#7A7870'}}>{s.label}</div>
                    </div>

                    <div className="shrink-0 sm:absolute sm:top-2 sm:right-2">
                      {sport===s.id&&<div className="w-5 h-5 sm:w-4 sm:h-4 rounded-full bg-gold flex items-center justify-center text-bg text-[12px] sm:text-[10px] font-bold">✓</div>}
                      {!s.isEnabled&&<div className="px-2 py-1.5 sm:py-1 rounded-md text-[9px] font-bold tracking-[1px] uppercase whitespace-nowrap" style={{background:'rgba(216,90,48,0.16)',color:'#ffb89f',border:'0.5px solid rgba(216,90,48,0.5)'}}>Coming Soon</div>}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Teams & Purse */}
            <div className="surface p-5 sm:p-6 anim-4">
              <div className="text-xs tracking-[2px] uppercase text-muted mb-4">👥 Teams & Budget</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="text-xs uppercase tracking-widest text-muted block mb-2">Number of Teams</label>
                  <select className="aa-select w-full" value={teams} onChange={e=>setTeams(+e.target.value)}>
                    {(isLegends ? [2,3,4,5,6,7,8] : [2,3,4,5,6,7,8,9,10]).map(n=><option key={n} value={n}>{n} Teams</option>)}
                  </select>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs uppercase tracking-widest text-muted">Purse per Team</label>
                    <span className="font-mono text-gold font-bold text-sm">₹{purse} Cr</span>
                  </div>
                  <input type="range" className="w-full accent-gold" min={50} max={150} step={5} value={purse} onChange={e=>setPurse(+e.target.value)}/>
                  <div className="flex justify-between text-xs text-muted mt-1"><span>₹50 Cr</span><span>₹150 Cr</span></div>
                </div>
              </div>
            </div>

            {/* Squad settings */}
            <div className="surface p-5 sm:p-6 anim-4">
              <div className="text-xs tracking-[2px] uppercase text-muted mb-4">📋 Squad Settings</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs uppercase tracking-widest text-muted">Squad Size</label>
                    <span className="font-mono text-gold font-bold text-sm">{squad} players</span>
                  </div>
                  {isLegends ? (
                    <div className="grid grid-cols-5 gap-2">
                      {LEGENDS_SQUAD_OPTIONS.map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setSquad(n)}
                          className="py-2 rounded-lg font-mono text-xs font-bold transition-all"
                          style={{
                            background: squad === n ? 'rgba(242,166,35,0.16)' : 'rgba(255,255,255,0.03)',
                            color: squad === n ? '#F2A623' : '#7A7870',
                            border: squad === n ? '1px solid rgba(242,166,35,0.5)' : '0.5px solid rgba(255,255,255,0.08)',
                          }}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <input type="range" className="w-full accent-gold" min={10} max={30} step={1} value={squad} onChange={e=>setSquad(+e.target.value)}/>
                      <div className="flex justify-between text-xs text-muted mt-1"><span>10</span><span>30</span></div>
                    </>
                  )}
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs uppercase tracking-widest text-muted">Overseas Cap</label>
                    <span className="font-mono text-gold font-bold text-sm">{overseas} max</span>
                  </div>
                  {isLegends ? (
                    <div className="grid grid-cols-3 gap-2">
                      {LEGENDS_OVERSEAS_OPTIONS.map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setOverseas(n)}
                          className="py-2 rounded-lg font-mono text-xs font-bold transition-all"
                          style={{
                            background: overseas === n ? 'rgba(242,166,35,0.16)' : 'rgba(255,255,255,0.03)',
                            color: overseas === n ? '#F2A623' : '#7A7870',
                            border: overseas === n ? '1px solid rgba(242,166,35,0.5)' : '0.5px solid rgba(255,255,255,0.08)',
                          }}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <input type="range" className="w-full accent-gold" min={4} max={11} step={1} value={overseas} onChange={e=>setOverseas(+e.target.value)}/>
                      <div className="flex justify-between text-xs text-muted mt-1"><span>4</span><span>11</span></div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Player order */}
            <div className="surface p-5 sm:p-6 anim-5">
              <div className="text-xs tracking-[2px] uppercase text-muted mb-4">🔀 Player Order</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[['shuffled','🎲','Shuffled (Random)','All players randomised at auction start. Maximum unpredictability.'],
                  ['serial','📋','Serial (By Role)','Batsmen → All-Rounders → Bowlers → Keepers, sorted by price.']].map(([v,ic,title,desc])=>(
                  <button key={v} onClick={()=>setOrder(v)} className="text-left p-4 rounded-xl transition-all"
                          style={{border:order===v?'0.5px solid rgba(242,166,35,0.4)':'0.5px solid rgba(255,255,255,0.08)',background:order===v?'rgba(242,166,35,0.06)':'rgba(255,255,255,0.02)'}}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full border transition-all flex-shrink-0"
                           style={{borderColor:order===v?'#F2A623':'#7A7870',background:order===v?'#F2A623':'transparent'}}/>
                      <span className="text-sm font-semibold">{ic} {title}</span>
                    </div>
                    <p className="text-xs text-muted leading-relaxed sm:ml-5">{desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Room Name optional */}
            <div className="surface p-5 sm:p-6 anim-5">
              <div className="text-xs tracking-[2px] uppercase text-muted mb-4">🏷️ Room Name (Optional)</div>
              <input className="aa-input w-full" value={roomName} onChange={e=>setRoomName(e.target.value)} placeholder={isLegends ? 'e.g. All-Time Legends Night…' : 'e.g. Friday Night Auction, IPL Fantasy 2026…'} maxLength={40}/>
              <p className="text-muted text-xs mt-2">Shown in the lobby header. Leave blank for default.</p>
            </div>
          </div>

          {/* RIGHT PREVIEW */}
          <div className="sticky top-24">
            <div className="glass p-5 sm:p-7">
              <div className="space-y-2 mb-6">
                {[
                  ['Mode', `${sc.icon} ${sc.label}`],
                  ['Pool', `${sc.pool} players`],
                  ['Teams', isLegends ? `${teams} (Max 8)` : teams],
                  ['Purse', `₹${purse} Cr`],
                  ['Squad', `${squad} players`],
                  ['Overseas', `${overseas} max`],
                  ['Timer', '15s'],
                  ['Order', order==='shuffled'?'Shuffled':'Serial'],
                ].map(([k,v])=>(
                  <div key={k} className="flex justify-between items-center py-2 px-3 rounded-lg" style={{background:'rgba(255,255,255,0.03)'}}>
                    <span className="text-xs text-muted">{k}</span>
                    <span className="font-mono text-xs font-bold">{v}</span>
                  </div>
                ))}
              </div>

              {error && <p className="text-red-400 text-xs mb-3 text-center">{error}</p>}

              <button
                onClick={handleCreate}
                disabled={loading}
                className="w-full flex items-center justify-center py-3.5 rounded-lg text-sm font-bold tracking-[1px] uppercase transition-all hover:-translate-y-1 disabled:opacity-50 disabled:transform-none"
                style={{
                  background: '#F2A623',
                  color: '#07070e',
                  boxShadow: '0 0 20px rgba(242, 166, 35, 0.3)',
                  border: 'none'
                }}
              >
                {loading ? '⏳ Creating…' : '🔨 Create Room & Enter Lobby →'}
              </button>

            </div>
          </div>
        </div>
      </div>
    </div>
  )
}