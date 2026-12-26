import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PublicShell, { usePageSeo } from '../components/PublicShell'

// 100% isolated local mock dataset — ZERO backend, Socket.IO, or Supabase connections.
const DEMO_PLAYERS = [
  {
    id: 'demo-1',
    name: 'Virat Kohli',
    role: 'batsman',
    country: 'India',
    isOverseas: false,
    baseLakhs: 200,
    stats: { matches: 282, runs: 9336, sixes: 316, sr: '134.80', wickets: 4, eco: '8.80' },
  },
  {
    id: 'demo-2',
    name: 'Sunil Narine',
    role: 'allrounder',
    country: 'West Indies',
    isOverseas: true,
    baseLakhs: 200,
    stats: { matches: 201, runs: 1820, sixes: 120, sr: '165.30', wickets: 207, eco: '6.79' },
  },
  {
    id: 'demo-3',
    name: 'Jasprit Bumrah',
    role: 'bowler',
    country: 'India',
    isOverseas: false,
    baseLakhs: 200,
    stats: { matches: 158, runs: 75, sixes: 1, sr: '87.21', wickets: 187, eco: '7.34' },
  },
  {
    id: 'demo-4',
    name: 'MS Dhoni',
    role: 'wicketkeeper',
    country: 'India',
    isOverseas: false,
    baseLakhs: 200,
    stats: { matches: 277, runs: 5439, sixes: 264, sr: '137.45', wickets: 0, eco: '—' },
  },
  {
    id: 'demo-5',
    name: 'Ben Duckett',
    role: 'batsman',
    country: 'England',
    isOverseas: true,
    baseLakhs: 200,
    stats: { matches: '—', runs: '—', sixes: '—', sr: '—', wickets: '—', eco: '—' },
  },
]

const STARTING_PURSE_LAKHS = 12000 // ₹120 Cr virtual demo purse
const OVERSEAS_CAP = 2
const BOT_TEAMS = [
  { id: 'bot-1', name: 'Demo Bot — Mumbai', maxCap: 900 },
  { id: 'bot-2', name: 'Demo Bot — Chennai', maxCap: 750 },
]

function getAllowedIncrements(currentBidLakhs) {
  if (currentBidLakhs >= 700) return [25, 50, 100]
  if (currentBidLakhs >= 500) return [25, 50]
  return [25]
}

function fmtLakhs(l) {
  if (l >= 100) return `₹${(l / 100).toFixed(l % 100 === 0 ? 0 : 2)} Cr`
  return `₹${l} L`
}

export default function GuestDemoPage() {
  const [lotIdx, setLotIdx] = useState(0)
  const [currentBid, setCurrentBid] = useState(0)
  const [leaderId, setLeaderId] = useState(null)
  const [leaderName, setLeaderName] = useState(null)
  const [timer, setTimer] = useState(15)
  const [purse, setPurse] = useState(STARTING_PURSE_LAKHS)
  const [mySquad, setMySquad] = useState([])
  const [history, setHistory] = useState([])
  const [banner, setBanner] = useState(null)
  const [finished, setFinished] = useState(false)
  const botTimeoutRef = useRef(null)

  usePageSeo({
    title: 'Interactive Guest Demo — Try Cricket Auction Bidding Free | Auction Arena',
    description:
      'Practice Auction Arena bidding increment slabs, 15-second countdown resets, purse management, and overseas limits offline with simulated bots — no login required.',
    canonical: 'https://www.auctionarena.org/demo',
  })

  const player = DEMO_PLAYERS[lotIdx] || null
  const overseasUsed = mySquad.filter((p) => p.isOverseas).length
  const allowedIncrements = getAllowedIncrements(currentBid > 0 ? currentBid : player?.baseLakhs || 0)

  const advanceLot = () => {
    clearTimeout(botTimeoutRef.current)
    setTimeout(() => {
      setBanner(null)
      setHistory([])
      setCurrentBid(0)
      setLeaderId(null)
      setLeaderName(null)
      setTimer(15)
      setLotIdx((prev) => {
        if (prev + 1 >= DEMO_PLAYERS.length) {
          setFinished(true)
          return prev
        }
        return prev + 1
      })
    }, 1100)
  }

  const resolveLot = () => {
    if (!player || banner || finished) return
    if (leaderId === 'you') {
      setPurse((p) => p - currentBid)
      setMySquad((sq) => [...sq, { ...player, paid: currentBid }])
      setBanner(`SOLD to Your Demo Team for ${fmtLakhs(currentBid)}!`)
    } else if (leaderId) {
      setBanner(`SOLD to ${leaderName} for ${fmtLakhs(currentBid)}`)
    } else {
      setBanner('UNSOLD — Moving to next demo lot')
    }
    advanceLot()
  }

  useEffect(() => {
    if (finished || banner || !player) return
    const id = setInterval(() => {
      setTimer((t) => {
        if (t <= 1) {
          clearInterval(id)
          setTimeout(resolveLot, 0)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [lotIdx, finished, banner, leaderId, currentBid])

  useEffect(() => () => clearTimeout(botTimeoutRef.current), [])

  const placeUserBid = (inc) => {
    if (!player || banner || finished || leaderId === 'you') return
    if (player.isOverseas && overseasUsed >= OVERSEAS_CAP) return
    const nextBid = currentBid > 0 ? currentBid + inc : player.baseLakhs + inc
    if (nextBid > purse) return

    setCurrentBid(nextBid)
    setLeaderId('you')
    setLeaderName('Your Demo Team')
    setTimer(15)
    setHistory((h) => [{ team: 'Your Demo Team', amount: nextBid }, ...h].slice(0, 6))

    // Simulated bot counter-bid so visitors can feel the real bidding flow
    clearTimeout(botTimeoutRef.current)
    const eligibleBot = BOT_TEAMS.find((b) => nextBid + 25 <= b.maxCap)
    if (eligibleBot && nextBid < 850) {
      botTimeoutRef.current = setTimeout(() => {
        const botInc = nextBid >= 700 && Math.random() > 0.5 ? 50 : 25
        const botBid = nextBid + botInc
        setCurrentBid(botBid)
        setLeaderId(eligibleBot.id)
        setLeaderName(eligibleBot.name)
        setTimer(15)
        setHistory((h) => [{ team: eligibleBot.name, amount: botBid }, ...h].slice(0, 6))
      }, 1500)
    }
  }

  const skipPlayer = () => {
    if (!player || banner || finished) return
    resolveLot()
  }

  const restartDemo = () => {
    clearTimeout(botTimeoutRef.current)
    setLotIdx(0)
    setCurrentBid(0)
    setLeaderId(null)
    setLeaderName(null)
    setTimer(15)
    setPurse(STARTING_PURSE_LAKHS)
    setMySquad([])
    setHistory([])
    setBanner(null)
    setFinished(false)
  }

  return (
    <PublicShell active="demo">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-block text-[10px] font-bold uppercase tracking-[2px] px-2.5 py-1 rounded-full mb-2" style={{ background: 'rgba(76,175,125,0.14)', border: '0.5px solid rgba(76,175,125,0.4)', color: '#6DCFA0' }}>
            Isolated Guest Demo · No Login · No Ads · Simulated Bots
          </span>
          <h1 className="font-bebas text-4xl sm:text-5xl tracking-[2px]">
            Interactive Auction <span className="text-gold">Demo</span>
          </h1>
          <p className="text-muted text-xs sm:text-sm max-w-xl">
            Runs 100% inside your browser using mock data and real Auction Arena increment slabs. Never connects to live auction rooms.
          </p>
        </div>
        <button type="button" onClick={restartDemo} className="btn-outline text-xs self-start sm:self-auto">
          ↺ Restart Demo
        </button>
      </div>

      {/* Virtual Purse / Cap Strip */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-xl p-3 sm:p-4 text-center" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <div className="text-[10px] uppercase tracking-wider text-muted">Virtual Purse</div>
          <div className="font-bebas text-2xl sm:text-3xl text-gold">{fmtLakhs(purse)}</div>
        </div>
        <div className="rounded-xl p-3 sm:p-4 text-center" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <div className="text-[10px] uppercase tracking-wider text-muted">Squad Bought</div>
          <div className="font-bebas text-2xl sm:text-3xl text-white">{mySquad.length}/{DEMO_PLAYERS.length}</div>
        </div>
        <div className="rounded-xl p-3 sm:p-4 text-center" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <div className="text-[10px] uppercase tracking-wider text-muted">Overseas Cap</div>
          <div className="font-bebas text-2xl sm:text-3xl text-white">{overseasUsed}/{OVERSEAS_CAP}</div>
        </div>
      </div>

      {!finished && player ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6">
          {/* Player Card */}
          <div className="rounded-2xl p-6 relative overflow-hidden" style={{ background: '#13131f', border: '0.5px solid rgba(242,166,35,0.3)' }}>
            {banner && (
              <div className="mb-4 px-4 py-2.5 rounded-xl text-center text-sm font-bold text-black" style={{ background: 'linear-gradient(135deg, #F2A623, #FF8C1A)' }}>
                {banner}
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-muted mb-4">
              <span className="font-mono">DEMO LOT #{lotIdx + 1} OF {DEMO_PLAYERS.length}</span>
              <span className="font-mono font-bold text-gold">⏱ {timer}s</span>
            </div>

            <div className="text-center mb-5">
              <h2 className="font-bebas text-4xl sm:text-5xl tracking-[2px] text-white">
                {player.name}{player.isOverseas ? ' ✈️' : ''}
              </h2>
              <div className="flex flex-wrap justify-center gap-2 mt-2 text-[11px] uppercase tracking-wider">
                <span className="px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)', color: '#cbd5e1' }}>{player.role}</span>
                <span className="px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)', color: '#cbd5e1' }}>{player.country}</span>
                <span className="px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(76,175,125,0.14)', color: '#6DCFA0' }}>Base {fmtLakhs(player.baseLakhs)}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center mb-5">
              {[
                ['Matches', player.stats.matches],
                ['Runs', player.stats.runs],
                ['Wickets', player.stats.wickets],
                ['Bat 6s', player.stats.sixes],
                ['Bat SR', player.stats.sr],
                ['Economy', player.stats.eco],
              ].map(([label, val]) => (
                <div key={label} className="p-2.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.07)' }}>
                  <div className="font-mono text-base font-bold text-white">{val}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
                </div>
              ))}
            </div>

            <p className="text-center text-xs text-muted">
              Current Bid: <strong className="text-gold font-mono text-lg ml-1">{currentBid > 0 ? fmtLakhs(currentBid) : fmtLakhs(player.baseLakhs)}</strong>
              <span className="ml-2">{leaderName ? `· Leading: ${leaderName}` : '· No bids yet'}</span>
            </p>
            <p className="text-center text-[10px] text-muted mt-2">
              Stats from open Cricsheet IPL data (through 2026-05-31). Missing entries shown as —.
            </p>
          </div>

          {/* Controls & History */}
          <div className="rounded-2xl p-5 flex flex-col gap-4" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted mb-2">Allowed Increments (Real Slab Rules)</div>
              <div className="flex flex-col gap-2.5">
                {allowedIncrements.map((inc) => {
                  const nextAmt = currentBid > 0 ? currentBid + inc : player.baseLakhs + inc
                  const disabled = Boolean(banner) || leaderId === 'you' || nextAmt > purse || (player.isOverseas && overseasUsed >= OVERSEAS_CAP)
                  return (
                    <button
                      key={inc}
                      type="button"
                      disabled={disabled}
                      onClick={() => placeUserBid(inc)}
                      className="w-full py-3 px-4 rounded-xl font-bold text-sm transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ background: 'linear-gradient(135deg, #F2A623, #FF8C1A)', color: '#000' }}
                    >
                      + {fmtLakhs(inc)} → Bid {fmtLakhs(nextAmt)}
                    </button>
                  )
                })}
                <button
                  type="button"
                  disabled={Boolean(banner)}
                  onClick={skipPlayer}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-200 disabled:opacity-40"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '0.5px solid rgba(255,255,255,0.14)' }}
                >
                  Skip / Resolve Lot
                </button>
              </div>
              {leaderId === 'you' && (
                <p className="text-[11px] text-emerald-300 mt-2">You are leading — wait for a bot counter-bid or timer end.</p>
              )}
            </div>

            <div className="pt-3" style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}>
              <div className="text-[10px] uppercase tracking-widest text-muted mb-2">Demo Bid History</div>
              {history.length === 0 ? (
                <p className="text-xs text-muted">No bids yet on this lot.</p>
              ) : (
                <div className="space-y-1.5">
                  {history.map((h, idx) => (
                    <div key={idx} className="flex justify-between text-xs px-3 py-1.5 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
                      <span className="text-slate-200">{h.team}</span>
                      <span className="font-mono text-gold font-bold">{fmtLakhs(h.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl p-8 text-center" style={{ background: '#13131f', border: '0.5px solid rgba(242,166,35,0.35)' }}>
          <h2 className="font-bebas text-4xl tracking-[2px] text-gold mb-2">Demo Complete!</h2>
          <p className="text-sm text-slate-300 mb-5">
            You bought <strong>{mySquad.length}</strong> player(s) with <strong>{fmtLakhs(purse)}</strong> virtual purse remaining.
          </p>
          {mySquad.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {mySquad.map((p) => (
                <span key={p.id} className="px-3 py-1.5 rounded-full text-xs" style={{ background: 'rgba(255,255,255,0.05)', border: '0.5px solid rgba(255,255,255,0.1)' }}>
                  {p.name}{p.isOverseas ? ' ✈️' : ''} · {fmtLakhs(p.paid)}
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={restartDemo} className="btn-outline text-xs">Play Demo Again</button>
            <Link to="/login" className="btn-gold no-underline text-xs">Host a Real Auction with Friends</Link>
          </div>
        </div>
      )}

      {/* Helpful explanatory section below the demo (zero ads on /demo) */}
      <section className="mt-10 rounded-2xl p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
        <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-2">What This Offline Demo Teaches You</h2>
        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-4">
          This interactive cricket auction game demo mirrors the exact increment slabs, opening-bid formula, highest-bidder lock, overseas cap, and 15-second countdown reset used inside live Auction Arena rooms — running strictly inside your browser with simulated bot rivals and zero backend or live-room connection.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
          <div className="p-3.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.07)' }}>
            <strong className="text-white block mb-1">Increment Slabs</strong>
            &lt;₹5 Cr: +₹25 L · ₹5–6.99 Cr: +₹25 L/+₹50 L · ≥₹7 Cr: +₹25 L/+₹50 L/+₹1 Cr.
          </div>
          <div className="p-3.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.07)' }}>
            <strong className="text-white block mb-1">Overseas Cap (✈️)</strong>
            Limited to 2 overseas buys in this 5-lot demo; live rooms enforce 4–11 (IPL) or 4–6 (Legends).
          </div>
          <div className="p-3.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.07)' }}>
            <strong className="text-white block mb-1">Next Step</strong>
            Read the <Link to="/guides/auction-bidding-strategies" className="text-gold hover:underline">Bidding Strategies Guide</Link> or <Link to="/rules" className="text-gold hover:underline">Official Rules</Link>.
          </div>
        </div>
      </section>
    </PublicShell>
  )
}
