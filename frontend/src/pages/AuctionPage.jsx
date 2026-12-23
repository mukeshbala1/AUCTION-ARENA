import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getAccessToken, supabase } from '../lib/supabase'
import { getSocket } from '../lib/socket'
import { useStore } from '../store'
import { setMuted, primeAnnouncements, announcePlayer, announceBid, announceMyBid, announceSkip, announceSold, announceUnsold, announcePhase, stopAnnouncements } from '../lib/voice'
import { createBidRequestId, isValidIncrement, mergeBidHistory } from '../lib/bidRules'

const BID_ACK_TIMEOUT_MS = 6000
const SYNC_ACK_TIMEOUT_MS = 6000

const CIRC = 2 * Math.PI * 40

function TimerRing({ sec, small }) {
  const offset = CIRC * (1 - sec / 15)
  const red = sec <= 5
  const size = small ? 'w-16 h-16' : 'w-24 h-24'
  return (
    <div className={`relative ${size} mx-auto my-1`}>
      <svg className="w-full h-full" style={{transform:'rotate(-90deg)'}} viewBox="0 0 90 90">
        <circle cx="45" cy="45" r="40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5"/>
        <circle cx="45" cy="45" r="40" fill="none"
          stroke={red?'#E24B4A':'#F2A623'} strokeWidth="5"
          strokeDasharray={CIRC} strokeDashoffset={offset}
          strokeLinecap="round" style={{transition:'stroke-dashoffset 1s linear,stroke 0.3s'}}/>
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center font-mono font-bold ${small?'text-lg':'text-xl'} ${red?'text-red-400':'text-gold'}`}
           style={{animation:red?'pulse 1s infinite':'none'}}>{sec}</div>
    </div>
  )
}

function fmt(l) { return l>=100?`₹${(l/100).toFixed(2).replace(/\.?0+$/,'')} Cr`:`₹${l} L` }
const formatStyle = (str) => {
  if (!str || str === 'none') return ''
  return str.split('_').map(w => w.charAt(0).toUpperCase()+w.slice(1)).join(' ')
}

const FLAGS = {'India':'🇮🇳','Australia':'🇦🇺','England':'🏴󠁧󠁢󠁥󠁮󠁧󠁿','South Africa':'🇿🇦','New Zealand':'🇳🇿','West Indies':'🇯🇲','Sri Lanka':'🇱🇰','Afghanistan':'🇦🇫','France':'🇫🇷','Norway':'🇳🇴','Netherlands':'🇳🇱','Spain':'🇪🇸','Brazil':'🇧🇷','Iran':'🇮🇷','Bangladesh':'🇧🇩','Pakistan':'🇵🇰'}
const ROLE_COLORS = {batsman:{c:'#8ABCE8',bg:'rgba(100,149,237,0.12)',b:'rgba(100,149,237,0.25)'},bowler:{c:'#F2A623',bg:'rgba(242,166,35,0.1)',b:'rgba(242,166,35,0.2)'},allrounder:{c:'#6DCFA0',bg:'rgba(76,175,125,0.1)',b:'rgba(76,175,125,0.2)'},wicketkeeper:{c:'#F07050',bg:'rgba(216,90,48,0.1)',b:'rgba(216,90,48,0.2)'},raider:{c:'#F07050',bg:'rgba(216,90,48,0.12)',b:'rgba(216,90,48,0.25)'},defender:{c:'#8ABCE8',bg:'rgba(100,149,237,0.12)',b:'rgba(100,149,237,0.25)'},st:{c:'#F2A623',bg:'rgba(242,166,35,0.1)',b:'rgba(242,166,35,0.2)'},cm:{c:'#6DCFA0',bg:'rgba(76,175,125,0.1)',b:'rgba(76,175,125,0.2)'},cb:{c:'#8ABCE8',bg:'rgba(100,149,237,0.12)',b:'rgba(100,149,237,0.25)'},gk:{c:'#C99EF5',bg:'rgba(181,124,245,0.1)',b:'rgba(181,124,245,0.2)'}}
const TEAM_COLORS = ['#F2A623','#D85A30','#4CAF7D','#6495ED','#B57CF5','#4ECDC4','#FF6B6B','#FFE66D','#A8DADC','#F72585']

const CRICKET_ROLE_ORDER = ['batsman', 'bowler', 'wicketkeeper', 'allrounder']
const CRICKET_ROLE_LABELS = {
  batsman: 'Batsman',
  bowler: 'Bowler',
  wicketkeeper: 'Wicketkeeper',
  allrounder: 'All-Rounder',
}
const CRICKET_ROLE_SHORT_LABELS = {
  batsman: 'BAT',
  bowler: 'BWL',
  wicketkeeper: 'WK',
  allrounder: 'AR',
}

function normalizeRole(role) {
  const rawRole = String(role || '').toLowerCase()
  if (rawRole === 'wicket_keeper') return 'wicketkeeper'
  if (rawRole === 'all_rounder') return 'allrounder'
  return rawRole
}

function getTeamRoleSummary(picks = []) {
  const counts = { batsman: 0, bowler: 0, wicketkeeper: 0, allrounder: 0 }
  const grouped = { batsman: [], bowler: [], wicketkeeper: [], allrounder: [] }
  const others = []

  for (const pick of picks) {
    const normalizedRole = normalizeRole(pick?.player?.role)
    if (grouped[normalizedRole]) {
      grouped[normalizedRole].push(pick)
      counts[normalizedRole] += 1
    } else {
      others.push(pick)
    }
  }

  return { counts, grouped, others }
}

function TeamsList({ teams, leader, room, user, expandedTeam, setExpandedTeam }) {
  return (
    <div className="flex flex-col gap-2 p-2 pb-6">
      <div className="text-[10px] tracking-[2px] uppercase text-muted px-2 py-1">Teams</div>
      {teams.map((t,i)=>{
        const isLead = leader && t.team_name===leader
        const isFull = t.squad_count>=(room?.squad_limit||25)
        const isExpanded = expandedTeam === t.id
        const tColor = TEAM_COLORS[i%TEAM_COLORS.length]
        const { counts, grouped, others } = getTeamRoleSummary(t.picks || [])

        return (
          <div key={t.id} className="rounded-xl overflow-hidden transition-all duration-300"
               style={{border:`0.5px solid ${isLead?tColor+'60':'rgba(255,255,255,0.07)'}`,background:isLead?`${tColor}08`:'rgba(255,255,255,0.02)',opacity:isFull?0.6:1}}>

            <div
              className="flex items-center gap-2 px-3 py-2.5 cursor-pointer hover:bg-white/5 transition-colors"
              onClick={() => setExpandedTeam(isExpanded ? null : t.id)}
            >
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{background:tColor}}/>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <div className="text-sm font-semibold truncate">{t.team_name}</div>
                  {t.user_id===user?.id && <span className="text-[8px] bg-gold/20 text-gold px-1 py-0.5 rounded font-bold">YOU</span>}
                </div>
                <div className="font-mono text-[10px] text-muted flex items-center justify-between mt-0.5">
                  <span>{fmt(t.purse_remaining_lakhs)} left</span>
                  <span>{t.squad_count}/{room?.squad_limit||25}</span>
                </div>
                <div className="grid grid-cols-2 gap-1 mt-2">
                  {CRICKET_ROLE_ORDER.map((role) => {
                    const rc = ROLE_COLORS[role] || ROLE_COLORS.allrounder
                    return (
                      <div key={role} className="rounded-md px-2 py-1 min-w-0"
                           style={{background:rc.bg,color:rc.c,border:`0.5px solid ${rc.b}`}}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[8px] font-bold uppercase tracking-[1px] truncate">{CRICKET_ROLE_SHORT_LABELS[role]}</span>
                          <span className="text-[10px] font-mono font-bold leading-none flex-shrink-0">{counts[role]}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center pl-1">
                {isLead && <span className="text-[10px] text-gold font-bold mb-0.5 animate-pulse">↑</span>}
                {t.picks?.length > 0 && (
                  <span className="text-[10px] text-muted transition-transform duration-300" style={{transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)'}}>▼</span>
                )}
              </div>
            </div>

            <div className={`transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-64 opacity-100' : 'max-h-0 opacity-0'} overflow-y-auto custom-scrollbar`}>
              {t.picks && t.picks.length>0 && (
                <div className="px-3 pb-3 pt-1 flex flex-col gap-1" style={{background:'rgba(0,0,0,0.2)', borderTop:'0.5px solid rgba(255,255,255,0.03)'}}>
                  <div className="flex justify-between text-[8px] tracking-widest uppercase text-muted py-1">
                    <span>Squad ({t.picks.length})</span>
                    <span>Price</span>
                  </div>
                  {CRICKET_ROLE_ORDER.map((role) => {
                    const rolePicks = grouped[role]
                    const rc = ROLE_COLORS[role] || ROLE_COLORS.allrounder
                    if (!rolePicks.length) return null

                    return (
                      <div key={role} className="pt-1">
                        <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[1px] px-2 py-1 rounded-md mb-1"
                             style={{background:rc.bg,color:rc.c,border:`0.5px solid ${rc.b}`}}>
                          <span>{CRICKET_ROLE_LABELS[role]}</span>
                          <span>{rolePicks.length}</span>
                        </div>
                        {rolePicks.map((pk, pi) => (
                          <div key={`${role}-${pi}`} className="flex flex-col text-[10px] py-1 border-b border-white/5">
                            <div className="flex items-center justify-between">
                              <span className="truncate text-white/90 font-medium">{pk.player?.name}</span>
                              <span className="text-gold font-mono ml-2 flex-shrink-0">{fmt(pk.price_paid_lakhs)}</span>
                            </div>
                            <span className="text-white/40 capitalize text-[8px] mt-0.5">{CRICKET_ROLE_LABELS[role]}</span>
                          </div>
                        ))}
                      </div>
                    )
                  })}
                  {others.length > 0 && (
                    <div className="pt-1">
                      <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[1px] px-2 py-1 rounded-md mb-1"
                           style={{background:'rgba(255,255,255,0.05)',color:'#B8B6AE',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                        <span>Other Roles</span>
                        <span>{others.length}</span>
                      </div>
                      {others.map((pk, pi) => (
                        <div key={`other-${pi}`} className="flex flex-col text-[10px] py-1 border-b border-white/5">
                          <div className="flex items-center justify-between">
                            <span className="truncate text-white/90 font-medium">{pk.player?.name}</span>
                            <span className="text-gold font-mono ml-2 flex-shrink-0">{fmt(pk.price_paid_lakhs)}</span>
                          </div>
                          <span className="text-white/40 capitalize text-[8px] mt-0.5">{pk.player?.role?.replace('_',' ')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function AuctionPage() {
  const { code } = useParams()
  const navigate = useNavigate()
  const { user } = useStore()
  const [room, setRoom] = useState(null)
  const [teams, setTeams] = useState([])
  const [myTeam, setMyTeam] = useState(null)
  const [player, setPlayer] = useState(null)
  const [lot, setLot] = useState(null)
  const [lotNum, setLotNum] = useState(0)
  const [total, setTotal] = useState(0)
  const [soldCount, setSoldCount] = useState(0)
  const [unsoldCount, setUnsoldCount] = useState(0)
  const [bid, setBid] = useState(null)
  const [leader, setLeader] = useState(null)
  const [history, setHistory] = useState([])
  const [timer, setTimer] = useState(15)
  const [phase, setPhase] = useState('main')
  const [tab, setTab] = useState('last_ipl')
  const [muted, setMutedState] = useState(false)
  const [soldOverlay, setSoldOverlay] = useState(null)
  const [flash, setFlash] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [bidPending, setBidPending] = useState(false)
  const [isReconciling, setIsReconciling] = useState(false)
  const [isConfirmingSkip, setIsConfirmingSkip] = useState(false)
  const skipConfirmTimeoutRef = useRef(null)
  const [skipCount, setSkipCount] = useState(0)
  const [paused, setPaused] = useState(false)
  const [showEndConfirm, setShowEndConfirm] = useState(false)
  const [mobileTab, setMobileTab] = useState('bid')
  const [expandedTeam, setExpandedTeam] = useState(null)
  const currentPlayerRef = useRef(null)
  const currentLotNumRef = useRef(0)
  const currentTotalRef = useRef(0)
  const myTeamRef = useRef(null)
  const lotRef = useRef(null)
  const lotIdRef = useRef(null)
  const bidRef = useRef(null)
  const pausedRef = useRef(false)
  const skippedRef = useRef(false)
  const stateVersionRef = useRef(0)
  const bidLockRef = useRef(false)
  const isReconcilingRef = useRef(false)
  const pendingBidRef = useRef(null)
  const pendingAckTimeoutRef = useRef(null)
  const syncTimeoutRef = useRef(null)
  const flashTimeoutRef = useRef(null)
  const announcedLotIdRef = useRef(null)
  const mountedRef = useRef(true)
  const lastAuctionSignalAtRef = useRef(Date.now())
  const lastResyncAtRef = useRef(0)

  const isAdmin = room?.admin_id === user?.id || myTeam?.user_id === room?.admin_id && myTeam?.user_id === user?.id

  const releaseBidLock = (expectedRequestId = null) => {
    if (
      expectedRequestId &&
      pendingBidRef.current &&
      pendingBidRef.current.requestId !== expectedRequestId
    ) {
      return
    }
    clearTimeout(pendingAckTimeoutRef.current)
    pendingAckTimeoutRef.current = null
    pendingBidRef.current = null
    bidLockRef.current = false
    if (mountedRef.current) setBidPending(false)
  }

  const clearReconcileState = () => {
    clearTimeout(syncTimeoutRef.current)
    syncTimeoutRef.current = null
    isReconcilingRef.current = false
    if (mountedRef.current) setIsReconciling(false)
  }

  const applyAuthoritativeState = (snapshot) => {
    if (!snapshot) return false
    if (
      snapshot.stateVersion !== undefined &&
      snapshot.stateVersion < stateVersionRef.current
    ) {
      return false
    }
    if (snapshot.stateVersion !== undefined) {
      stateVersionRef.current = snapshot.stateVersion
    }
    if (snapshot.paused !== undefined) {
      pausedRef.current = Boolean(snapshot.paused)
      if (mountedRef.current) setPaused(Boolean(snapshot.paused))
    }
    if (snapshot.soldCount !== undefined && mountedRef.current) setSoldCount(snapshot.soldCount)
    if (snapshot.unsoldCount !== undefined && mountedRef.current) setUnsoldCount(snapshot.unsoldCount)
    if (snapshot.totalLots !== undefined && snapshot.totalLots > 0 && mountedRef.current) {
      setTotal(snapshot.totalLots)
    }

    if (snapshot.lotId) {
      const isNewLot = lotIdRef.current !== snapshot.lotId
      lotIdRef.current = snapshot.lotId
      if (snapshot.lot) lotRef.current = snapshot.lot
      const nextBid = {
        amount: snapshot.currentBidLakhs ?? snapshot.basePriceLakhs ?? 0,
        teamId: snapshot.teamId ?? null,
      }
      bidRef.current = nextBid

      const myId = myTeamRef.current?.id
      const nextSkipped = Array.isArray(snapshot.skippedTeamIds) && myId
        ? snapshot.skippedTeamIds.includes(myId)
        : (isNewLot ? false : skippedRef.current)
      skippedRef.current = nextSkipped

      if (mountedRef.current) {
        if (snapshot.player) setPlayer(snapshot.player)
        if (snapshot.lot) setLot(snapshot.lot)
        if (snapshot.lotNumber !== undefined && snapshot.lotNumber !== null) setLotNum(snapshot.lotNumber)
        setBid(nextBid)
        setLeader(snapshot.teamName ?? null)
        if (snapshot.timerSeconds !== undefined && snapshot.timerSeconds !== null) {
          setTimer(snapshot.timerSeconds)
        }
        if (snapshot.skipCount !== undefined) setSkipCount(snapshot.skipCount)
        setSkipped(nextSkipped)
        if (Array.isArray(snapshot.history)) {
          setHistory(snapshot.history.filter(h => h && h.teamId))
        } else if (isNewLot) {
          setHistory([])
        }
        if (isNewLot) {
          setSoldOverlay(null)
          setMobileTab('bid')
        }
      }
    }

    return true
  }

  const reconcileWithServer = async () => {
    if (isReconcilingRef.current) return
    isReconcilingRef.current = true
    if (mountedRef.current) setIsReconciling(true)

    const socket = getSocket()
    if (!socket.connected) {
      // Wait for socket reconnect -> room:join -> auction:player_up to release the lock
      return
    }

    try {
      const token = await getAccessToken()
      if (!token) return

      clearTimeout(syncTimeoutRef.current)
      syncTimeoutRef.current = setTimeout(() => {
        // Keep lock engaged if sync itself timed out; wait for reconnect snapshot
        syncTimeoutRef.current = null
      }, SYNC_ACK_TIMEOUT_MS)

      socket.emit('auction:sync_request', { roomCode: code, userId: user?.id, token }, (res) => {
        clearTimeout(syncTimeoutRef.current)
        syncTimeoutRef.current = null
        if (res?.ok && res?.state) {
          applyAuthoritativeState(res.state)
          clearReconcileState()
          releaseBidLock()
        }
      })
    } catch {
      // Keep lock engaged until reconnect snapshot restores authoritative state
    }
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimeout(pendingAckTimeoutRef.current)
      clearTimeout(syncTimeoutRef.current)
      clearTimeout(flashTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    currentPlayerRef.current = player
    currentLotNumRef.current = lotNum
    currentTotalRef.current = total
  }, [player, lotNum, total])

  useEffect(() => {
    myTeamRef.current = myTeam
  }, [myTeam])

  useEffect(() => {
    lotRef.current = lot
    lotIdRef.current = lot?.id || null
  }, [lot])

  useEffect(() => {
    bidRef.current = bid
  }, [bid])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    skippedRef.current = skipped
  }, [skipped])

  useEffect(() => {
    let cancelled = false
    loadRoom()
    primeAnnouncements()
    const socket = getSocket()
    const markAuctionSignal = () => {
      lastAuctionSignalAtRef.current = Date.now()
    }

    const joinRoom = async () => {
      const token = await getAccessToken()
      if (!token || cancelled) return
      socket.emit('room:join', { roomCode: code, userId: user?.id, token, page: 'auction' })
    }

    const handleConnect = () => { joinRoom() }
    const handleUnsoldRound = () => {
      navigate(`/reauction/${code}`, { replace: true })
    }
    const handlePlayerUp = (payload) => {
      const {
        player: p,
        lot: l,
        lotId,
        lotNumber,
        totalLots,
        basePriceLakhs,
        currentBidLakhs,
        currentLeaderId,
        currentLeaderName,
        stateVersion,
        timerSeconds,
        skipCount: incomingSkipCount,
        skippedTeamIds,
        history: incomingHistory,
        soldCount: sc,
        unsoldCount: uc,
      } = payload || {}
      markAuctionSignal()

      const resolvedLotId = lotId || l?.id || null
      if (
        stateVersion !== undefined &&
        resolvedLotId === lotIdRef.current &&
        stateVersion < stateVersionRef.current
      ) {
        return
      }

      const isNewLot = Boolean(resolvedLotId && resolvedLotId !== lotIdRef.current)
      lotIdRef.current = resolvedLotId
      lotRef.current = l || null
      if (stateVersion !== undefined) stateVersionRef.current = stateVersion

      const nextBid = {
        amount: currentBidLakhs ?? basePriceLakhs ?? 0,
        teamId: currentLeaderId ?? null,
      }
      bidRef.current = nextBid

      const myId = myTeamRef.current?.id
      const nextSkipped = Array.isArray(skippedTeamIds) && myId
        ? skippedTeamIds.includes(myId)
        : false
      skippedRef.current = nextSkipped

      setPlayer(p); setLot(l); setLotNum(lotNumber); setTotal(totalLots)
      if (sc !== undefined) setSoldCount(sc)
      if (uc !== undefined) setUnsoldCount(uc)
      setBid(nextBid)
      setLeader(currentLeaderName ?? null)
      if (Array.isArray(incomingHistory)) {
        setHistory(incomingHistory.filter(h => h && h.teamId))
      } else {
        setHistory([])
      }
      setTimer(timerSeconds ?? 15)
      setSoldOverlay(null)
      setSkipped(nextSkipped)
      setSkipCount(incomingSkipCount ?? 0)
      if (isNewLot) setMobileTab('bid')

      // Authoritative snapshot arrived — safe to clear pending/reconciling lock
      clearReconcileState()
      releaseBidLock()

      if (resolvedLotId && announcedLotIdRef.current !== resolvedLotId) {
        announcedLotIdRef.current = resolvedLotId
        announcePlayer(p, lotNumber, totalLots)
      }
    }

    const handleBid = (payload) => {
      const { lotId, teamId, teamName, amountLakhs, requestId, stateVersion, skipCount: sc, timestamp } = payload || {}
      markAuctionSignal()
      if (!teamId) return
      if (lotId && lotIdRef.current && lotId !== lotIdRef.current) return
      if (stateVersion !== undefined && stateVersion <= stateVersionRef.current) return

      if (stateVersion !== undefined) stateVersionRef.current = stateVersion
      const nextBid = { amount: amountLakhs, teamId }
      bidRef.current = nextBid
      setBid(nextBid)
      setLeader(teamName)
      if (sc !== undefined) setSkipCount(sc)
      setHistory(prev => mergeBidHistory(prev, {
        lotId,
        teamId,
        teamName,
        amountLakhs,
        requestId,
        stateVersion,
        time: new Date(timestamp || Date.now()),
      }))
      setFlash(true)
      clearTimeout(flashTimeoutRef.current)
      flashTimeoutRef.current = setTimeout(() => setFlash(false), 400)

      if (requestId && pendingBidRef.current?.requestId === requestId) {
        releaseBidLock(requestId)
      }

      if (teamId && teamId === myTeamRef.current?.id) announceMyBid(amountLakhs)
      else announceBid(teamName, amountLakhs)
    }

    const handleTimer = ({ seconds, lotId, stateVersion }) => {
      markAuctionSignal()
      if (lotId && lotIdRef.current && lotId !== lotIdRef.current) return
      if (stateVersion !== undefined && stateVersion < stateVersionRef.current) return
      setTimer(seconds)
    }

    const handleSkip = ({ lotId, teamId, skipCount: sc, stateVersion }) => {
      markAuctionSignal()
      if (lotId && lotIdRef.current && lotId !== lotIdRef.current) return
      if (stateVersion !== undefined && stateVersion < stateVersionRef.current) return
      if (stateVersion !== undefined) stateVersionRef.current = stateVersion
      setSkipCount(sc)
      if (teamId && teamId === myTeamRef.current?.id) {
        skippedRef.current = true
        setSkipped(true)
        announceSkip()
      }
    }

    const handleSold = ({ lotId, stateVersion, player: p, winnerTeam, finalPrice: fp, soldCount: sc, unsoldCount: uc, totalPlayers: tp }) => {
      markAuctionSignal()
      if (lotId && lotIdRef.current && lotId !== lotIdRef.current) return
      if (stateVersion !== undefined && stateVersion < stateVersionRef.current) return
      if (stateVersion !== undefined) stateVersionRef.current = stateVersion
      clearReconcileState()
      releaseBidLock()
      setSoldOverlay({ player:p, team:winnerTeam, price:fp })
      if (sc!==undefined) setSoldCount(sc)
      if (uc!==undefined) setUnsoldCount(uc)
      if (tp!==undefined) setTotal(tp)
      setTeams(prev => prev.map(t => t.id===winnerTeam.id ? {
        ...t, purse_remaining_lakhs:winnerTeam.purse_remaining_lakhs,
        squad_count:winnerTeam.squad_count, overseas_count:winnerTeam.overseas_count,
        picks:[...(t.picks||[]), { player:p, price_paid_lakhs:fp }]
      } : t))
      announceSold(p.name, winnerTeam.team_name, fp)
    }

    const handleUnsold = ({ lotId, stateVersion, player: p, soldCount: sc, unsoldCount: uc, totalPlayers: tp }) => {
      markAuctionSignal()
      if (lotId && lotIdRef.current && lotId !== lotIdRef.current) return
      if (stateVersion !== undefined && stateVersion < stateVersionRef.current) return
      if (stateVersion !== undefined) stateVersionRef.current = stateVersion
      clearReconcileState()
      releaseBidLock()
      announceUnsold(p.name); setSoldOverlay({ player:p, team:null, price:null })
      if (sc!==undefined) setSoldCount(sc)
      if (uc!==undefined) setUnsoldCount(uc)
      if (tp!==undefined) setTotal(tp)
    }

    const handlePhase = ({ phase: ph, soldCount: sc, unsoldCount: uc, totalPlayers: tp }) => {
      markAuctionSignal()
      clearReconcileState()
      releaseBidLock()
      setPhase(ph)
      if (sc!==undefined) setSoldCount(sc)
      if (uc!==undefined) setUnsoldCount(uc)
      if (tp!==undefined) setTotal(tp)
      if (ph==='unsold_round') announcePhase(0)
      if (ph==='finished') setTimeout(()=>navigate(`/analysis/${code}`), 3000)
      if (ph==='unsold_selection') setTimeout(()=>navigate(`/unsold/${code}`), 2000)
    }

    const handlePaused = (payload) => {
      markAuctionSignal()
      if (payload?.stateVersion !== undefined && payload.stateVersion < stateVersionRef.current) return
      if (payload?.stateVersion !== undefined) stateVersionRef.current = payload.stateVersion
      pausedRef.current = true
      setPaused(true)
      stopAnnouncements()
    }

    const handleResumed = (payload) => {
      markAuctionSignal()
      if (payload?.stateVersion !== undefined && payload.stateVersion < stateVersionRef.current) return
      if (payload?.stateVersion !== undefined) stateVersionRef.current = payload.stateVersion
      pausedRef.current = false
      setPaused(false)
      if (currentPlayerRef.current && currentLotNumRef.current && currentTotalRef.current) {
        announcePlayer(currentPlayerRef.current, currentLotNumRef.current, currentTotalRef.current)
      }
    }

    socket.on('connect', handleConnect)
    socket.on('auction:is_unsold_round', handleUnsoldRound)
    socket.on('auction:player_up', handlePlayerUp)
    socket.on('auction:bid', handleBid)
    socket.on('auction:timer', handleTimer)
    socket.on('auction:skip', handleSkip)
    socket.on('auction:sold', handleSold)
    socket.on('auction:unsold', handleUnsold)
    socket.on('auction:phase', handlePhase)
    socket.on('auction:paused', handlePaused)
    socket.on('auction:resumed', handleResumed)
    if (socket.connected) joinRoom()

    return () => {
      cancelled = true
      clearTimeout(skipConfirmTimeoutRef.current)
      stopAnnouncements()
      socket.off('connect', handleConnect)
      socket.off('auction:is_unsold_round', handleUnsoldRound)
      socket.off('auction:player_up', handlePlayerUp)
      socket.off('auction:bid', handleBid)
      socket.off('auction:timer', handleTimer)
      socket.off('auction:skip', handleSkip)
      socket.off('auction:sold', handleSold)
      socket.off('auction:unsold', handleUnsold)
      socket.off('auction:phase', handlePhase)
      socket.off('auction:paused', handlePaused)
      socket.off('auction:resumed', handleResumed)
      socket.emit('room:leave', { roomCode: code })
    }
  }, [code, user])

  // ✅ FIX: Resync loop with safer thresholds:
  // - 45s stale threshold (was 35s) — a lot takes 15-20s so 45s = ~2 missed cycles
  // - 90s minimum between resyncs (was 60s) — prevents hammering on reconnects
  // - 30s check interval (was 15s) — halves interval ticks
  // - Guard: skip resync if no player is currently shown (between-lot silence is normal)
  useEffect(() => {
    if (!room || !['active', 'paused'].includes(room.status)) return

    const intervalId = setInterval(async () => {
      const isAuctionPlayable = !paused && phase !== 'finished' && phase !== 'unsold_selection'
      // No player shown yet = normal gap between lots, not a stale state
      if (!isAuctionPlayable || !currentPlayerRef.current) return

      const staleForMs = Date.now() - lastAuctionSignalAtRef.current
      const timeSinceLastResync = Date.now() - lastResyncAtRef.current

      if (staleForMs < 45000 || timeSinceLastResync < 90000) return

      lastResyncAtRef.current = Date.now()
      const token = await getAccessToken()
      if (!token) return

      console.log('[resync] Stale auction state detected, rejoining room...')
      getSocket().emit('room:join', { roomCode: code, userId: user?.id, token, page: 'auction' })
    }, 30000) // Check every 30s instead of 15s

    return () => clearInterval(intervalId)
  }, [code, paused, phase, room, user])

  const loadRoom = async () => {
    const { data } = await supabase.from('rooms')
      .select(`
        *,
        room_teams(
          *,
          user:users(display_name,avatar_url),
          squad_picks(
            price_paid_lakhs,
            player:players(name, role)
          )
        )
      `)
      .eq('code', code)
      .single()

    if (!data) return
    setRoom(data)

    const formattedTeams = (data.room_teams || []).map(t => ({
      ...t,
      picks: t.squad_picks || []
    }))

    setTeams(formattedTeams)
    const my = formattedTeams.find(t=>t.user_id===user?.id)
    if (my) setMyTeam(my)
  }

  const placeBid = async (inc) => {
    // Immediate synchronous lock — never rely solely on React state
    if (bidLockRef.current || isReconcilingRef.current) return
    const activeLot = lotRef.current
    const activeTeam = myTeamRef.current
    const currentBidState = bidRef.current
    if (!activeLot || !activeTeam || pausedRef.current || skippedRef.current) return
    if (currentBidState?.teamId && currentBidState.teamId === activeTeam.id) return

    const currentAmt = currentBidState?.amount || 0
    if (!isValidIncrement(currentAmt, inc)) return
    const newAmt = currentAmt + inc
    if (activeTeam.squad_count >= (room?.squad_limit || 25)) return
    if (activeLot.player?.is_overseas && activeTeam.overseas_count >= (room?.max_overseas || 8)) return
    if (activeTeam.purse_remaining_lakhs < newAmt) return

    const requestId = createBidRequestId()
    const expectedVersion = stateVersionRef.current
    const lotId = activeLot.id
    const teamId = activeTeam.id

    bidLockRef.current = true
    pendingBidRef.current = { requestId, lotId, expectedVersion, inc }
    setBidPending(true)
    primeAnnouncements()

    let token = null
    try {
      token = await getAccessToken()
    } catch {
      token = null
    }

    // Pre-emit failure: nothing reached the network, safe to release lock
    if (!token || !mountedRef.current || pendingBidRef.current?.requestId !== requestId) {
      releaseBidLock(requestId)
      return
    }

    if (lotIdRef.current !== lotId || stateVersionRef.current !== expectedVersion || pausedRef.current || skippedRef.current) {
      releaseBidLock(requestId)
      return
    }

    const socket = getSocket()
    if (!socket.connected) {
      reconcileWithServer()
      return
    }

    let settled = false
    clearTimeout(pendingAckTimeoutRef.current)
    pendingAckTimeoutRef.current = setTimeout(() => {
      if (settled) return
      settled = true
      // Do NOT blindly unlock or retry — reconcile with authoritative server state
      reconcileWithServer()
    }, BID_ACK_TIMEOUT_MS)

    socket.emit('bid:place', {
      roomCode: code,
      lotId,
      teamId,
      incrementLakhs: inc,
      expectedVersion,
      requestId,
      userId: user?.id,
      token,
    }, (ack) => {
      if (settled) return
      settled = true
      clearTimeout(pendingAckTimeoutRef.current)
      pendingAckTimeoutRef.current = null
      if (ack?.state) applyAuthoritativeState(ack.state)
      if (ack?.ok || ack?.state) {
        releaseBidLock(requestId)
      } else {
        reconcileWithServer()
      }
    })
  }

  const executeSkip = async () => {
    if (!lot || !myTeam || paused) return
    primeAnnouncements()
    const token = await getAccessToken()
    if (!token) return
    setSkipped(true)
    getSocket().emit('bid:skip', { roomCode:code, lotId:lot.id, teamId:myTeam.id, token })
  }

  const handleSkipClick = () => {
    if (isConfirmingSkip) {
      clearTimeout(skipConfirmTimeoutRef.current)
      executeSkip()
      setIsConfirmingSkip(false)
    } else {
      setIsConfirmingSkip(true)
      skipConfirmTimeoutRef.current = setTimeout(() => {
        setIsConfirmingSkip(false)
      }, 3000) // 3 seconds to confirm
    }
  }

  const toggleMute = () => {
    primeAnnouncements()
    const m=!muted
    setMutedState(m)
    setMuted(m)
  }

  const togglePause = async () => {
    primeAnnouncements()
    const token = await getAccessToken()
    if (!token) return
    const s = getSocket()
    if (paused) s.emit('auction:resume', { roomCode:code, userId:user?.id, token })
    else s.emit('auction:pause', { roomCode:code, userId:user?.id, token })
  }

  const rc = ROLE_COLORS[player?.role] || ROLE_COLORS.allrounder
  const isLeading = Boolean(myTeam && (bid?.teamId ? bid.teamId === myTeam.id : leader === myTeam.team_name))
  const canBid = Boolean(myTeam && !skipped && !bidPending && !isReconciling && myTeam.squad_count<(room?.squad_limit||25) && myTeam.purse_remaining_lakhs>(bid?.amount||0) && !paused)
  const overseasFull = myTeam && player?.is_overseas && myTeam.overseas_count>=(room?.max_overseas||8)
  const squadFull = myTeam && myTeam.squad_count>=(room?.squad_limit||25)
  const purseInsuff = myTeam && myTeam.purse_remaining_lakhs<=(bid?.amount||0)

  const statsObj = tab==='last_ipl'?(player?.stats_last_ipl||{}):tab==='total_ipl'?(player?.stats_total_ipl||{}):(player?.stats_total_t20||{})
  const statFields = room?.sport==='ipl'
    ?[['matches','M'],['runs','Runs'],['wickets','Wkts'],['average','Avg'],['strike_rate','SR'],['economy','Eco'],['highest_score','HS'],['best_bowling','BB'],['fifties','50s'],['hundreds','100s']]
    :room?.sport==='kabaddi'
    ?[['matches','M'],['raid_points','Raid Pts'],['tackle_points','Tkl Pts'],['super_raids','S.Raids'],['super_tackles','S.Tackles'],['high_5s','High-5s']]
    :[['matches','M'],['goals','Goals'],['assists','Assists'],['clean_sheets','CS'],['pass_accuracy','Pass%'],['rating','Rating']]
  const TABS = room?.sport==='ipl'?[['last_ipl','Last IPL'],['total_ipl','IPL Career'],['total_t20','T20 Total']]:room?.sport==='kabaddi'?[['total_ipl','PKL Career']]:[['total_ipl','Career']]
  const decidedCount = soldCount + unsoldCount
  const sportIcon = room?.sport==='kabaddi'?'🤼':room?.sport==='football'?'⚽':'🏏'

  // ─── SUB-COMPONENTS ────────────────────────────────────────────────────

  const PlayerCard = ({ compact }) => !player ? (
    <div className="flex flex-col items-center justify-center h-48 text-muted">
      <div className="text-4xl mb-3">⏳</div>
      <p className="font-mono text-xs tracking-widest text-center">WAITING FOR AUCTION TO START… <br />Please Wait Auction Start with in 1 minute</p>
    </div>
  ) : (
    <div className={`glass ${compact?'p-4':'p-6'} w-full flex flex-col items-center text-center`}>
      <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">
        Lot #{lotNum} of {total>0?total:'…'}
      </div>
      <div className={`${compact?'w-16 h-16':'w-20 h-20'} rounded-full flex items-center justify-center text-3xl mb-3 relative flex-shrink-0`}
           style={{background:'linear-gradient(135deg,#1a2535,#2a1a2a)',border:`2.5px solid ${rc.b}`,boxShadow:`0 0 35px ${rc.bg}`}}>
        {player.photo_url && (
          <img src={player.photo_url} alt={player.name} className="w-full h-full rounded-full object-cover"
               onError={e=>{ e.target.style.display='none'; if(e.target.nextSibling) e.target.nextSibling.style.display='block' }}/>
        )}
        <span style={{display:player.photo_url?'none':'block'}}>{sportIcon}</span>
        <span className="absolute -bottom-1 -right-1 text-sm"
              style={{background:'#13131f',borderRadius:'50%',padding:'2px'}}>{FLAGS[player.country]||'🌍'}</span>
      </div>
      <h2 className={`font-bebas ${compact?'text-2xl':'text-3xl'} tracking-[3px] leading-none mb-1`}>{player.name}</h2>
      <div className="text-[10px] uppercase tracking-[2px] text-muted mb-2 flex flex-wrap items-center justify-center gap-1.5 font-semibold">
        {player.batting_style && player.batting_style!=='none' && <span className="text-white/70">{formatStyle(player.batting_style)} Bat</span>}
        {player.batting_style && player.batting_style!=='none' && player.bowling_style && player.bowling_style!=='none' && <span className="opacity-40">•</span>}
        {player.bowling_style && player.bowling_style!=='none' && <span className="text-white/70">{formatStyle(player.bowling_style)}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5 justify-center mb-3">
        <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded" style={{background:rc.bg,color:rc.c,border:`0.5px solid ${rc.b}`}}>{player.role?.replace('_',' ')}</span>
        {player.is_capped && <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded" style={{background:'rgba(100,149,237,0.08)',color:'#8ABCE8',border:'0.5px solid rgba(100,149,237,0.2)'}}>Capped</span>}
        {player.is_overseas && <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded" style={{background:'rgba(242,166,35,0.08)',color:'#F2A623',border:'0.5px solid rgba(242,166,35,0.2)'}}>Overseas</span>}
        <span className="text-[10px] tracking-widest uppercase font-bold px-2 py-1 rounded" style={{background:'rgba(76,175,125,0.08)',color:'#6DCFA0',border:'0.5px solid rgba(76,175,125,0.2)'}}>Base: {fmt(player.base_price_lakhs)}</span>
      </div>
      {TABS.length>1 && (
        <div className="flex w-full rounded-lg overflow-hidden mb-3" style={{border:'0.5px solid rgba(255,255,255,0.08)'}}>
          {TABS.map(([k,l])=>(
            <button key={k} onClick={()=>setTab(k)} className="flex-1 py-1.5 text-[10px] tracking-wider uppercase transition-colors"
                    style={{background:tab===k?'rgba(242,166,35,0.1)':'transparent',color:tab===k?'#F2A623':'#7A7870',borderRight:'0.5px solid rgba(255,255,255,0.07)'}}>
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5 w-full">
        {statFields.map(([key,label])=>(
          <div key={key} className="rounded-lg py-2 px-1 text-center" style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.07)'}}>
            <div className="font-mono text-sm font-semibold">{statsObj[key]??'—'}</div>
            <div className="text-muted text-[9px] uppercase tracking-wide mt-0.5">{label}</div>
          </div>
        ))}
      </div>
    </div>
  )

  const BidButtons = () => {
    let warningMsg = null;
    if (squadFull) warningMsg = 'Squad Limit Reached';
    else if (overseasFull) warningMsg = 'Overseas Cap Reached';
    else if (purseInsuff) warningMsg = 'Insufficient Funds';

    return (
      <div className="flex flex-col gap-2 w-full">
        {warningMsg && (
          <div className="w-full py-1.5 rounded-lg text-center text-[10px] tracking-[1px] uppercase font-bold"
               style={{background:'rgba(226,75,74,0.1)', color:'#E24B4A', border:'0.5px solid rgba(226,75,74,0.3)'}}>
            ⚠ {warningMsg}
          </div>
        )}

        <button onClick={()=>placeBid(25)} disabled={!canBid||skipped||isLeading||bidPending||isReconciling||overseasFull}
                className="w-full py-3 rounded-xl font-bold text-bg text-sm tracking-widest uppercase transition-all disabled:opacity-30 disabled:saturate-0 disabled:cursor-not-allowed"
                style={{background:'linear-gradient(135deg,#F2A623,#BA7517)',boxShadow:(!canBid||skipped||isLeading||bidPending||isReconciling||overseasFull)?'none':'0 0 20px rgba(242,166,35,0.2)'}}>
          + ₹25 Lakhs
        </button>

        {(bid?.amount||0)>=500 && (
          <button onClick={()=>placeBid(50)} disabled={!canBid||skipped||isLeading||bidPending||isReconciling||overseasFull}
                  className="w-full py-3 rounded-xl font-bold text-sm tracking-widest uppercase transition-all disabled:opacity-30 disabled:saturate-0 disabled:cursor-not-allowed"
                  style={{background:'rgba(216,90,48,0.15)',color:'#F07050',border:'0.5px solid rgba(216,90,48,0.35)'}}>
            + ₹50 Lakhs
          </button>
        )}

        {(bid?.amount||0)>=700 && (
          <button onClick={()=>placeBid(100)} disabled={!canBid||skipped||isLeading||bidPending||isReconciling||overseasFull}
                  className="w-full py-3 rounded-xl font-bold text-sm tracking-widest uppercase transition-all disabled:opacity-30 disabled:saturate-0 disabled:cursor-not-allowed"
                  style={{background:'rgba(181,124,245,0.15)',color:'#B57CF5',border:'0.5px solid rgba(181,124,245,0.35)'}}>
            + ₹1 Crore
          </button>
        )}

        <button onClick={handleSkipClick} disabled={skipped || paused || isLeading || bidPending || isReconciling}
                className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-30 ${isConfirmingSkip ? 'text-[#E24B4A]' : 'text-muted'}`}
                style={{
                  background: isConfirmingSkip ? 'rgba(226,75,74,0.15)' : 'rgba(255,255,255,0.04)',
                  border: isConfirmingSkip ? '0.5px solid rgba(226,75,74,0.35)' : '0.5px solid rgba(255,255,255,0.08)',
                }}
                onMouseLeave={() => {
                  if (isConfirmingSkip) {
                    clearTimeout(skipConfirmTimeoutRef.current)
                    setIsConfirmingSkip(false)
                  }
                }}>
          {skipped ? '✓ Skipped' : isConfirmingSkip ? 'Confirm Skip?' : 'Skip Player'}
          {skipCount > 0 && !isConfirmingSkip && <span className='ml-2 text-white/40'>{skipCount}/{teams.length}</span>}
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen bg-bg flex flex-col overflow-hidden relative">

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-y-2 px-3 py-2 flex-shrink-0 relative z-10"
           style={{background:'rgba(7,7,14,0.95)',borderBottom:'0.5px solid rgba(255,255,255,0.07)'}}>

        <div className="flex items-center justify-between w-full md:w-auto md:justify-start gap-2">
          <span className="font-bebas text-xl tracking-[3px] text-gold">AUCTION<span className="text-white hidden sm:inline"> ARENA</span></span>
          <button onClick={()=>navigate('/dashboard')} className="text-[10px] px-2 py-1.5 rounded-lg text-muted whitespace-nowrap md:hidden"
                  style={{border:'0.5px solid rgba(255,255,255,0.08)'}}>← Dashboard</button>
        </div>

        <div className="flex items-center justify-between md:justify-end w-full md:w-auto gap-2">

          <div className="flex items-center gap-1.5 md:gap-2">
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded text-muted"
                  style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>{code}</span>
            <span className="text-xs text-muted font-mono whitespace-nowrap">{decidedCount}/{total>0?total:'…'}</span>

            <div className="w-24 h-1.5 rounded overflow-hidden hidden lg:block mx-2" style={{background:'rgba(255,255,255,0.06)'}}>
              <div className="h-full float-left" style={{width:`${total>0?(soldCount/total)*100:0}%`,background:'linear-gradient(90deg,#2a7a4a,#4CAF7D)',transition:'width 0.5s'}}/>
              <div className="h-full float-left" style={{width:`${total>0?(unsoldCount/total)*100:0}%`,background:'linear-gradient(90deg,#8a2a2a,#D85A30)',transition:'width 0.5s'}}/>
            </div>

            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{background:'rgba(76,175,125,0.12)',color:'#4CAF7D',border:'0.5px solid rgba(76,175,125,0.25)'}}>✓{soldCount}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{background:'rgba(216,90,48,0.12)',color:'#D85A30',border:'0.5px solid rgba(216,90,48,0.25)'}}>✗{unsoldCount}</span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto md:ml-2">
            <button onClick={()=>navigate('/dashboard')} className="text-[10px] px-2 py-1.5 rounded-lg text-muted whitespace-nowrap hidden md:inline-block"
                    style={{border:'0.5px solid rgba(255,255,255,0.08)'}}>← Dashboard</button>
            {isAdmin && (
              <>
                <button onClick={togglePause} className="text-[10px] px-2 py-1.5 rounded-lg font-bold"
                        style={{background:paused?'rgba(76,175,125,0.15)':'rgba(242,166,35,0.1)',color:paused?'#4CAF7D':'#F2A623',border:`0.5px solid ${paused?'rgba(76,175,125,0.3)':'rgba(242,166,35,0.25)'}`}}>
                  {paused?'▶':'⏸'}
                </button>
                <button onClick={()=>setShowEndConfirm(true)}
                        className="text-[10px] px-2 py-1.5 rounded-lg font-bold whitespace-nowrap"
                        style={{background:'rgba(216,90,48,0.15)',color:'#F07050',border:'0.5px solid rgba(216,90,48,0.35)'}}>
                  ⏹ End Main
                </button>
              </>
            )}
            <button onClick={toggleMute} className="text-[10px] px-2 py-1.5 rounded-lg text-muted"
                    style={{border:'0.5px solid rgba(255,255,255,0.08)'}}>{muted?'🔇':'🔊'}</button>
          </div>
        </div>
      </div>

      <div className="hidden md:grid flex-1 overflow-hidden relative z-10"
           style={{gridTemplateColumns:'210px 1fr 250px'}}>
        <div className="overflow-y-auto border-r custom-scrollbar" style={{borderColor:'rgba(255,255,255,0.07)',background:'rgba(0,0,0,0.2)'}}>
          <TeamsList
            teams={teams}
            leader={leader}
            room={room}
            user={user}
            expandedTeam={expandedTeam}
            setExpandedTeam={setExpandedTeam}
          />
        </div>
        <div className="overflow-y-auto flex flex-col items-center justify-start px-6 py-5 custom-scrollbar">
          {/* Scrolling Banner */}
          <div className="w-full max-w-[460px] mb-4 overflow-hidden rounded-lg" style={{background:'rgba(216,90,48,0.1)', border:'0.5px solid rgba(216,90,48,0.3)'}}>
            <div className="inline-flex" style={{ animation: 'marquee 25s linear infinite' }}>
              <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                ⚠️ Due to heavy traffic, auction will start in 1 minute. Please wait...
              </span>
              <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                ⚠️ If Auction temporarily paused due to high traffic. It will resume in less than 1 minute...
              </span>
              {/* Duplicate for seamless scroll */}
              <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                ⚠️ Due to heavy traffic, auction will start in 1 minute. Please wait...
              </span>
              <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                ⚠️ If Auction temporarily paused due to high traffic. It will resume in less than 1 minute...
              </span>
            </div>
          </div>
          <div className="w-full max-w-[460px]"><PlayerCard compact={false}/></div>
        </div>
        <div className="overflow-y-auto border-l flex flex-col items-center py-5 px-4 custom-scrollbar"
             style={{borderColor:'rgba(255,255,255,0.07)',background:'rgba(0,0,0,0.15)'}}>
          <div className="text-[10px] tracking-[2px] uppercase text-muted mb-1">Current Bid</div>
          <div className={`font-bebas text-5xl tracking-[2px] text-gold ${flash?'scale-125':''}`}
               style={{textShadow:'0 0 50px rgba(242,166,35,0.6)',transition:'transform 0.3s'}}>
            {bid?fmt(bid.amount):'—'}
          </div>
          <div className="text-xs text-muted mb-2 text-center leading-tight">
            {leader?<>Led by<br/><span className="text-gold font-semibold text-sm">{leader}</span></>:'No bids yet'}
          </div>
          <TimerRing sec={timer}/>
          <div className="w-full mt-2"><BidButtons/></div>
          <div className="text-[10px] tracking-[2px] uppercase text-muted self-start mt-3 mb-2">Bid History</div>
          <div className="w-full space-y-1 pb-4">
            {history.length===0&&<p className="text-xs text-muted text-center py-4">No bids on this player yet</p>}
            {history.map((h,i)=>(
              <div key={i} className="flex items-center gap-2 px-2 py-2 rounded-lg"
                   style={{background:i===0?'rgba(242,166,35,0.06)':'rgba(255,255,255,0.02)',border:i===0?'0.5px solid rgba(242,166,35,0.15)':'none'}}>
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                     style={{background:TEAM_COLORS[teams.findIndex(t=>t.id===h.teamId)%TEAM_COLORS.length]||'#888'}}/>
                <span className="text-xs flex-1 truncate text-muted">{h.teamName}</span>
                <span className="font-mono text-xs text-gold font-bold">{fmt(h.amountLakhs)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex md:hidden flex-col flex-1 overflow-hidden relative z-10">
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Scrolling Banner - Mobile */}
          <div className="px-3 pt-3">
            <div className="w-full overflow-hidden rounded-lg" style={{background:'rgba(216,90,48,0.1)', border:'0.5px solid rgba(216,90,48,0.3)'}}>
              <div className="inline-flex" style={{ animation: 'marquee 25s linear infinite' }}>
                <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                  ⚠️ Due to heavy traffic, auction will start in 1 minute. Please wait...
                </span>
                <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                  ⚠️ If Auction temporarily paused due to high traffic. It will resume in less than 1 minute...
                </span>
                {/* Duplicate for seamless scroll */}
                <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                  ⚠️ Due to heavy traffic, auction will start in 1 minute. Please wait...
                </span>
                <span className="flex-shrink-0 py-1.5 text-xs mx-8 whitespace-nowrap" style={{ color: '#ffb89f' }}>
                  ⚠️ If Auction temporarily paused due to high traffic. It will resume in less than 1 minute...
                </span>
              </div>
            </div>
          </div>
          {mobileTab==='player' && <div className="px-3 py-3"><PlayerCard compact={true}/></div>}

          {mobileTab==='bid' && (
            <div className="px-4 py-4 flex flex-col gap-3">
              {player ? (
                <>
                  <div className="flex items-center gap-3 p-3 rounded-2xl mb-1 anim-1" style={{background:'rgba(255,255,255,0.02)', border:'0.5px solid rgba(255,255,255,0.08)'}}>
                    <div className="w-14 h-14 rounded-full flex items-center justify-center text-2xl flex-shrink-0 relative"
                         style={{background:'linear-gradient(135deg,#1a2535,#2a1a2a)', border:`2px solid ${rc.b}`, boxShadow:`0 0 15px ${rc.bg}`}}>
                      {player.photo_url && (
                        <img src={player.photo_url} alt={player.name} className="w-full h-full rounded-full object-cover"
                             onError={e=>{ e.target.style.display='none'; if(e.target.nextSibling) e.target.nextSibling.style.display='block' }}/>
                      )}
                      <span style={{display:player.photo_url?'none':'block'}}>{sportIcon}</span>
                      <span className="absolute -bottom-1 -right-1 text-[10px]" style={{background:'#13131f',borderRadius:'50%',padding:'2px'}}>{FLAGS[player.country]||'🌍'}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[9px] tracking-[2px] uppercase text-muted mb-0.5">Lot #{lotNum}</div>
                      <h3 className="font-bebas text-2xl tracking-[2px] leading-none mb-1 truncate text-white">{player.name}</h3>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <span className="text-[9px] tracking-widest uppercase font-bold px-1.5 py-0.5 rounded" style={{background:rc.bg,color:rc.c,border:`0.5px solid ${rc.b}`}}>{player.role?.replace('_',' ')}</span>
                        <span className="text-[9px] tracking-widest uppercase font-bold px-1.5 py-0.5 rounded" style={{background:'rgba(76,175,125,0.08)',color:'#6DCFA0',border:'0.5px solid rgba(76,175,125,0.2)'}}>Base: {fmt(player.base_price_lakhs)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3"
                       style={{background:'rgba(255,255,255,0.03)',border:'0.5px solid rgba(255,255,255,0.08)',borderRadius:14,padding:'12px 16px'}}>
                    <div className="flex-1">
                      <div className="text-[10px] tracking-[2px] uppercase text-muted mb-0.5">Current Bid</div>
                      <div className={`font-bebas text-4xl tracking-[2px] text-gold leading-none ${flash?'scale-110':''}`}
                           style={{textShadow:'0 0 30px rgba(242,166,35,0.5)',transition:'transform 0.2s'}}>{bid?fmt(bid.amount):'—'}</div>
                      <div className="text-xs text-muted mt-0.5">{leader?<>Led by <span className="text-gold font-semibold">{leader}</span></>:'No bids yet'}</div>
                    </div>
                    <TimerRing sec={timer} small/>
                  </div>
                  <BidButtons/>
                  {history.length>0 && (
                    <div>
                      <div className="text-[10px] tracking-[2px] uppercase text-muted mb-2">Recent Bids</div>
                      <div className="space-y-1">
                        {history.slice(0,5).map((h,i)=>(
                          <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg"
                               style={{background:i===0?'rgba(242,166,35,0.06)':'rgba(255,255,255,0.02)',border:i===0?'0.5px solid rgba(242,166,35,0.15)':'none'}}>
                            <div className="w-1.5 h-1.5 rounded-full" style={{background:TEAM_COLORS[teams.findIndex(t=>t.id===h.teamId)%TEAM_COLORS.length]||'#888'}}/>
                            <span className="text-xs flex-1 truncate text-muted">{h.teamName}</span>
                            <span className="font-mono text-xs text-gold font-bold">{fmt(h.amountLakhs)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-48 text-muted">
                  <div className="text-4xl mb-3">⏳</div>
                  <p className="font-mono text-xs tracking-widest text-center">WAITING FOR AUCTION TO START… <br />Please Wait Auction Start with in 1 minute</p>
                </div>
              )}
            </div>
          )}

          {mobileTab==='teams' && <TeamsList
            teams={teams}
            leader={leader}
            room={room}
            user={user}
            expandedTeam={expandedTeam}
            setExpandedTeam={setExpandedTeam}
          />}
        </div>

        <div className="flex-shrink-0 flex relative z-20"
             style={{background:'rgba(7,7,14,0.98)',borderTop:'0.5px solid rgba(255,255,255,0.09)'}}>
          <button onClick={()=>setMobileTab('bid')}
                  className="flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 relative transition-colors"
                  style={{color:mobileTab==='bid'?'#F2A623':'#555'}}>
            <span className="absolute top-2 right-4 w-2 h-2 rounded-full"
                  style={{background:timer<=5?'#E24B4A':timer<=10?'#F2A623':'#4CAF7D',
                          boxShadow:`0 0 5px ${timer<=5?'#E24B4A':timer<=10?'#F2A623':'#4CAF7D'}`}}/>
            <span className="font-bebas text-base leading-none" style={{color:mobileTab==='bid'?'#F2A623':bid?.teamId?'#F2A623aa':'#555'}}>
              {bid?fmt(bid.amount):'BID'}
            </span>
            <span className="text-[10px] font-semibold">Bid</span>
            {mobileTab==='bid' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-gold"/>}
          </button>
          <button onClick={()=>setMobileTab('player')}
                  className="flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 relative transition-colors"
                  style={{color:mobileTab==='player'?'#F2A623':'#555'}}>
            <span className="text-lg leading-none">{sportIcon}</span>
            <span className="text-[10px] font-semibold">Player</span>
            {mobileTab==='player' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-gold"/>}
          </button>
          <button onClick={()=>setMobileTab('teams')}
                  className="flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 relative transition-colors"
                  style={{color:mobileTab==='teams'?'#F2A623':'#555'}}>
            <span className="absolute top-2 right-3 text-[9px] font-bold px-1 rounded"
                  style={{background:'rgba(255,255,255,0.07)',color:'#777'}}>{teams.length}</span>
            <span className="text-lg leading-none">👥</span>
            <span className="text-[10px] font-semibold">Teams</span>
            {mobileTab==='teams' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-gold"/>}
          </button>
        </div>
      </div>

      {soldOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{background:'rgba(0,0,0,0.85)',backdropFilter:'blur(8px)'}}>
          <div className="text-center p-8 rounded-3xl w-full"
               style={{background:'#13131f',border:`1px solid ${soldOverlay.team?'rgba(76,175,125,0.4)':'rgba(216,90,48,0.4)'}`,animation:'soldPop 0.5s ease both',maxWidth:380}}>
            {soldOverlay.team ? (
              <>
                <div className="text-5xl mb-3">🔨</div>
                <div className="font-bebas text-5xl tracking-[5px] text-emerald mb-2">SOLD!</div>
                <div className="font-bebas text-3xl tracking-[2px] mb-3">{soldOverlay.player?.name}</div>
                <p className="text-muted text-sm mb-1">Goes to <strong className="text-white">{soldOverlay.team?.team_name}</strong></p>
                <div className="font-bebas text-4xl text-gold tracking-[2px]">{fmt(soldOverlay.price)}</div>
              </>
            ) : (
              <>
                <div className="text-5xl mb-3">❌</div>
                <div className="font-bebas text-5xl tracking-[5px] mb-2" style={{color:'#D85A30'}}>UNSOLD!</div>
                <div className="font-bebas text-3xl tracking-[2px] mb-3">{soldOverlay.player?.name}</div>
                <p className="text-muted text-sm">No bids — moving on</p>
              </>
            )}
            <div className="mt-4 flex justify-center gap-3 flex-wrap">
              <span className="text-[11px] font-bold px-2 py-1 rounded" style={{background:'rgba(76,175,125,0.1)',color:'#4CAF7D',border:'0.5px solid rgba(76,175,125,0.2)'}}>✓ {soldCount} Sold</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded" style={{background:'rgba(216,90,48,0.1)',color:'#D85A30',border:'0.5px solid rgba(216,90,48,0.2)'}}>✗ {unsoldCount} Unsold</span>
              <span className="text-[11px] text-muted px-2 py-1 rounded" style={{background:'rgba(255,255,255,0.04)',border:'0.5px solid rgba(255,255,255,0.08)'}}>
                {total-soldCount-unsoldCount} left
              </span>
            </div>
            <p className="text-muted text-xs mt-3">Next player coming up…</p>
          </div>
        </div>
      )}

      {showEndConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-6" style={{background:"rgba(0,0,0,0.85)",backdropFilter:"blur(8px)"}}>
          <div className="text-center p-8 rounded-2xl w-full" style={{background:"#13131f",border:"1px solid rgba(216,90,48,0.4)",maxWidth:360}}>
            <div className="text-4xl mb-4">⏹</div>
            <div className="font-bebas text-3xl tracking-[3px] mb-2" style={{color:"#F07050"}}>End Main Auction?</div>
              <p className="text-muted text-sm mb-6">
                Remaining players will be marked unsold, proceeding to the Unsold Round selection page.
                <br />
                <span className="text-red-500 font-bold">Note: Each team can only select 5 players.</span>
              </p>     
               <div className="flex gap-3 justify-center">
              <button onClick={()=>setShowEndConfirm(false)} className="px-6 py-2.5 rounded-xl text-sm font-bold text-muted" style={{background:"rgba(255,255,255,0.06)",border:"0.5px solid rgba(255,255,255,0.12)"}}>Cancel</button>
              <button onClick={async ()=>{ const token = await getAccessToken(); if (!token) return; setShowEndConfirm(false); getSocket().emit("admin:end_main", {roomCode:code, userId:user?.id, token}) }} className="px-6 py-2.5 rounded-xl text-sm font-bold" style={{background:"linear-gradient(135deg,#D85A30,#993C1D)",color:"#fff"}}>END AUCTION</button>
            </div>
          </div>
        </div>
      )}

      {paused && !isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{background:'rgba(0,0,0,0.85)',backdropFilter:'blur(8px)'}}>
          <div className="text-center p-10 rounded-3xl" style={{background:'#13131f',border:'1px solid rgba(242,166,35,0.3)',maxWidth:380}}>
            <div className="text-5xl mb-4">⏸</div>
            <div className="font-bebas text-4xl tracking-[3px] text-gold mb-2">Auction Paused</div>
            <p className="text-muted text-sm">The admin has paused the auction. Please wait for it to resume...</p>
          </div>
        </div>
      )}

      {phase==='finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
             style={{background:'rgba(0,0,0,0.9)',backdropFilter:'blur(8px)'}}>
          <div className="text-center p-10 rounded-3xl" style={{background:'#13131f',border:'1px solid rgba(242,166,35,0.4)',maxWidth:380}}>
            <div className="text-5xl mb-3">🏆</div>
            <div className="font-bebas text-4xl tracking-[3px] text-gold mb-2">Auction Complete!</div>
            <div className="flex justify-center gap-4 mb-4">
              <span className="text-sm font-bold" style={{color:'#4CAF7D'}}>✓ {soldCount} Sold</span>
              <span className="text-sm font-bold" style={{color:'#D85A30'}}>✗ {unsoldCount} Unsold</span>
            </div>
            <p className="text-muted text-sm">Redirecting to Final Squads…</p>
          </div>
        </div>
      )}
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}
