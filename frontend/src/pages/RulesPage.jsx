import { Link } from 'react-router-dom'
import PublicShell, { usePageSeo } from '../components/PublicShell'

export default function RulesPage() {
  usePageSeo({
    title: 'Official Auction Rules, Bid Slabs & Playing XI Scoring | Auction Arena',
    description:
      'Complete official rulebook for Auction Arena covering bid increment slabs, 15-second timer, overseas limits, re-auctions, Playing XI requirements, penalty caps, and virtual currency policy.',
    canonical: 'https://www.auctionarena.org/rules',
  })

  return (
    <PublicShell active="rules">
      <header className="max-w-3xl mb-10">
        <div className="text-[11px] uppercase tracking-[3px] text-gold mb-2">Rulebook v2.0</div>
        <h1 className="font-bebas text-4xl sm:text-6xl tracking-[3px] mb-3">
          Official Auction <span className="text-gold">Rules</span>
        </h1>
        <p className="text-muted text-sm sm:text-base leading-relaxed">
          Every room on Auction Arena runs on deterministic server-side rules so all participating managers compete on a fair, transparent, lag-proof playing field.
        </p>
      </header>

      <div className="space-y-8">
        <section className="rounded-2xl p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-3">1. Bid Increment Slabs</h2>
          <p className="text-sm text-slate-300 mb-4 leading-relaxed">
            Clients send only the selected increment, lot ID, unique request ID, and expected state version. The server computes and validates the authoritative next bid amount.
          </p>
          <div className="overflow-x-auto rounded-xl" style={{ border: '0.5px solid rgba(255,255,255,0.1)' }}>
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr style={{ background: 'rgba(242,166,35,0.1)' }}>
                  <th className="px-4 py-3 text-gold uppercase text-[11px]">Current Bid</th>
                  <th className="px-4 py-3 text-gold uppercase text-[11px]">Allowed Increments</th>
                  <th className="px-4 py-3 text-gold uppercase text-[11px]">First Bid Formula</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderTop: '0.5px solid rgba(255,255,255,0.07)' }}>
                  <td className="px-4 py-3">Below ₹5 Cr (&lt; 500 L)</td>
                  <td className="px-4 py-3">+₹25 L only</td>
                  <td className="px-4 py-3">Base Price + ₹25 L</td>
                </tr>
                <tr style={{ borderTop: '0.5px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.02)' }}>
                  <td className="px-4 py-3">₹5 Cr – ₹6.99 Cr (500–699 L)</td>
                  <td className="px-4 py-3">+₹25 L or +₹50 L</td>
                  <td className="px-4 py-3">Base Price + selected increment</td>
                </tr>
                <tr style={{ borderTop: '0.5px solid rgba(255,255,255,0.07)' }}>
                  <td className="px-4 py-3">₹7 Cr and above (≥ 700 L)</td>
                  <td className="px-4 py-3">+₹25 L, +₹50 L, or +₹1 Cr</td>
                  <td className="px-4 py-3">Base Price + selected increment</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-3">2. Timer, Concurrency &amp; Fair Play</h2>
          <ul className="list-disc pl-6 space-y-2 text-sm text-slate-300 leading-relaxed">
            <li><strong className="text-white">Shared 15-second timer:</strong> Resets to 15 seconds only after a valid accepted bid. Rejected, stale, or duplicate bids never reset the clock.</li>
            <li><strong className="text-white">No self-outbidding:</strong> While your team holds the highest bid, your bid buttons stay locked on both frontend and backend until another team places a higher bid.</li>
            <li><strong className="text-white">Instant SOLD / UNSOLD:</strong> Lots resolve when the timer hits zero or when every other eligible team clicks Skip.</li>
            <li><strong className="text-white">Purse &amp; cap enforcement:</strong> A team cannot place a bid exceeding its remaining virtual purse, squad limit, or room overseas cap.</li>
          </ul>
        </section>

        <section className="rounded-2xl p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-3">3. Mode Limits (Isolated Datasets)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-300">
            <div className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.08)' }}>
              <div className="font-semibold text-white mb-2">Normal IPL (`ipl`)</div>
              <ul className="space-y-1 text-xs">
                <li>• Pool: <strong>235 active players</strong></li>
                <li>• Teams: <strong>2 – 10</strong></li>
                <li>• Purse: <strong>₹50–₹150 Cr (default ₹120 Cr)</strong></li>
                <li>• Squad Size: <strong>10 – 30 players</strong></li>
                <li>• Overseas Cap: <strong>4 – 11 players</strong></li>
              </ul>
            </div>
            <div className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.08)' }}>
              <div className="font-semibold text-white mb-2">Greatest IPL Players (`ipl_legends`)</div>
              <ul className="space-y-1 text-xs">
                <li>• Pool: <strong>150 legendary players</strong></li>
                <li>• Teams: <strong>2 – 8 (max 8)</strong></li>
                <li>• Purse: <strong>₹50–₹150 Cr (default ₹120 Cr)</strong></li>
                <li>• Squad Size: <strong>12 – 16 players</strong></li>
                <li>• Overseas Cap: <strong>4 – 6 players</strong></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-2xl p-6" style={{ background: '#13131f', border: '0.5px solid rgba(255,255,255,0.09)' }}>
          <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-3">4. Best Playing XI &amp; Mandatory Penalty Caps</h2>
          <p className="text-sm text-slate-300 mb-3 leading-relaxed">
            Post-auction squad analysis builds the strongest deterministic Playing XI (max 4 overseas or room cap if lower, min 1 wicketkeeper, min 2 qualified openers when verified, min 3 batsmen, min 3 bowlers, min 2 all-rounders, min 1 verified spinner, min 5 batting-capable, min 5 bowling options).
          </p>
          <ul className="list-disc pl-6 space-y-1.5 text-sm text-slate-300">
            <li>Incomplete squad: <strong>−2.5 pts</strong> per missing player (capped at <strong>−18 pts</strong>).</li>
            <li>No wicketkeeper: <strong>−8 pts</strong> · No verified spinner: <strong>−5 pts</strong>.</li>
            <li>Missing verified opener: <strong>−4 pts</strong> each (never penalized if opener metadata is unavailable).</li>
            <li>Missing specialist batsman / bowler / all-rounder: <strong>−3 pts</strong> each.</li>
            <li>Missing bowling option beyond already-penalized bowler/AR slots: <strong>−2 pts</strong> each.</li>
            <li><strong>Overall combined penalty cap: −30 pts maximum.</strong></li>
          </ul>
        </section>

        <section className="rounded-2xl p-6" style={{ background: 'rgba(242,166,35,0.06)', border: '0.5px solid rgba(242,166,35,0.28)' }}>
          <h2 className="font-bebas text-2xl tracking-[2px] text-gold mb-2">5. Virtual Currency &amp; Non-Affiliation Notice</h2>
          <p className="text-sm text-slate-200 leading-relaxed">
            Auction Arena is a free entertainment simulator. All purses, bids, and final player prices are <strong>100% virtual simulation points with zero real-world cash value</strong>. There is no real-money wagering, gambling, or prize payout. Auction Arena is an independent fan-made project and is <strong>not affiliated with, endorsed by, or sponsored by the IPL, BCCI, or any cricket franchise</strong>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/demo" className="btn-gold no-underline text-xs">Practice in Guest Demo</Link>
            <Link to="/guides/ai-squad-analysis-scoring-explained" className="btn-outline no-underline text-xs">Full Scoring Breakdown</Link>
          </div>
        </section>
      </div>
    </PublicShell>
  )
}
