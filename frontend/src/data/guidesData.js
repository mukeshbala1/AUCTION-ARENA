export const GUIDES = [
  {
    slug: 'how-to-host-ipl-auction-with-friends',
    title: 'How to Host a Live IPL Auction with Friends Online',
    shortTitle: 'Host an IPL Auction',
    category: 'Getting Started',
    readTime: '5 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-create-room.webp',
    imageAlt: 'Auction Arena Create Room settings showing purse, squad limit, team count and overseas cap',
    summary:
      'Step-by-step host walkthrough for creating a private cricket auction room, configuring purse and overseas limits, sharing the 6-character code, and starting live bidding.',
    sections: [
      {
        heading: '1. Choose Your Auction Mode',
        paragraphs: [
          'Auction Arena currently supports two active cricket auction datasets that stay completely isolated from each other: Normal IPL (235 active players) and Greatest IPL Players / IPL Legends (150 historic icons). Pick the mode from your dashboard or directly inside Create Room.',
          'Use Normal IPL if your group wants modern franchise squads with current-season data, or IPL Legends if you want all-time classics with zero current-form weighting.',
        ],
      },
      {
        heading: '2. Configure Fair Room Settings',
        paragraphs: [
          'As the room host (admin), you control the rules before anyone places a bid. For Normal IPL rooms, you can select 2 to 10 teams, a virtual purse between ₹50 Cr and ₹150 Cr (default ₹120 Cr), squad limits, overseas caps, and either shuffled or role-serial player order.',
          'For Greatest IPL Players rooms, settings are tuned to the 150-player pool: 2 to 8 teams (max 8), squad size from 12 to 16 players, and overseas cap from 4 to 6 players.',
        ],
        bullets: [
          'Shuffled order creates unpredictable drama because marquee players can appear at any time.',
          'Serial (role) order groups batsmen, all-rounders, bowlers, and wicketkeepers so managers can plan budgets by wave.',
          'All monetary figures are 100% virtual simulation points with zero real-world value.',
        ],
      },
      {
        heading: '3. Invite Friends Using the 6-Character Code',
        paragraphs: [
          'After creating the room, Auction Arena opens the Waiting Lobby and generates a unique 6-character code (for example, DEMO26). Share that code on WhatsApp or Discord — friends simply click Join Room, enter the code, and pick their franchise name.',
          'Every participant sees the lobby update live as teams join and toggle their Ready status. Once all teams are ready, click Start Auction to move everyone into the live bidding room together.',
        ],
      },
      {
        heading: '4. Manage Live Bidding Smoothly as Host',
        paragraphs: [
          'During live bidding, the server runs one shared 15-second countdown timer for every connected device. As admin, you also have Pause (⏸), Resume (▶), and End Main controls in case someone disconnects or your group needs a quick break.',
          'When all main-round lots conclude (or you confirm End Main), any remaining unsold players move into the Unsold Selection phase so managers can nominate up to 5 players each for a second-chance Re-Auction before finalizing squads.',
        ],
        image: '/seo-images/auction-arena-pause-overlay.webp',
        imageAlt: 'Auction Arena paused overlay displayed to participants when the host pauses the live auction',
      },
    ],
  },
  {
    slug: 'bidding-increment-slabs-and-timer',
    title: 'Bidding Increment Slabs, First-Bid Rule & 15s Timer Explained',
    shortTitle: 'Increment Slabs & Timer',
    category: 'Rules & Mechanics',
    readTime: '4 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-live-auction.webp',
    imageAlt: 'Auction Arena live bidding room showing current bid, 15-second countdown timer, and increment buttons',
    summary:
      'Understand exactly how Auction Arena validates every bid increment, calculates the opening bid from base price, resets the 15-second clock, and stops duplicate clicks.',
    sections: [
      {
        heading: 'Authoritative Bid Increment Slabs',
        paragraphs: [
          'To mirror authentic T20 auction pacing, valid bid steps scale upward as the price rises. The backend validates every incoming bid increment against the latest authoritative current bid — clients never dictate arbitrary prices.',
        ],
        table: {
          headers: ['Current Bid Range', 'Allowed Increments', 'Example Next Valid Bid'],
          rows: [
            ['Below ₹5 Cr (< 500 Lakhs)', '+₹25 Lakhs only', '₹3.00 Cr → ₹3.25 Cr'],
            ['₹5 Cr – ₹6.99 Cr (500–699 Lakhs)', '+₹25 L or +₹50 L', '₹5.50 Cr → ₹5.75 Cr or ₹6.00 Cr'],
            ['₹7 Cr and above (≥ 700 Lakhs)', '+₹25 L, +₹50 L, or +₹1 Cr', '₹8.00 Cr → ₹8.25 Cr, ₹8.50 Cr, or ₹9.00 Cr'],
          ],
        },
      },
      {
        heading: 'Opening Bid Rule (First Bid)',
        paragraphs: [
          'When a fresh player enters the block with no leader yet, the opening bid equals Base Price plus your selected increment. For example, a player with a ₹2 Cr base price opens at ₹2.25 Cr when the first team clicks +₹25 Lakhs.',
        ],
      },
      {
        heading: '15-Second Countdown & Instant Resolution',
        paragraphs: [
          'Every new lot starts a shared 15-second server countdown. Whenever a valid higher bid is accepted, the timer resets back to 15 seconds. Rejected, stale, or duplicate clicks never reset the clock.',
          'If every other team skips the current player, or the timer reaches zero, the lot resolves immediately: SOLD to the highest bidder (deducting purse and updating squad/overseas counts) or UNSOLD if no bids were placed.',
        ],
      },
      {
        heading: 'Duplicate-Click & Race Condition Protection',
        paragraphs: [
          'Rapid double-tapping cannot accidentally jump two slabs. The interface locks all bid buttons synchronously on click, keeps the current highest bidder disabled until another team outbids them, and the server processes each bid atomically with a unique request ID and state version check.',
        ],
      },
    ],
  },
  {
    slug: 'auction-bidding-strategies',
    title: 'Winning Cricket Auction Strategies for Purse & Squad Balance',
    shortTitle: 'Bidding Strategies',
    category: 'Strategy',
    readTime: '6 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-player-statistics.webp',
    imageAlt: 'Auction Arena player statistics card showing IPL career runs, wickets, average, strike rate, and economy',
    summary:
      'Practical, data-driven auction tactics for managing your virtual ₹120 Cr purse, securing verified openers and spin options, avoiding overpays, and protecting bench depth.',
    sections: [
      {
        heading: '1. Budget by Role Instead of Single Superstars',
        paragraphs: [
          'One of the fastest ways to lose a simulated auction is spending ₹40+ Cr on two marquee batters and running dry before bowlers and wicketkeepers arrive. Before the first lot, mentally divide your ₹120 Cr purse across batting core, bowling attack, all-rounders, wicketkeeper, and backup bench.',
          'If your room target is 15–18 players, track your average remaining spend per open slot. Falling below ₹2 Cr per required slot forces you to settle for leftovers late in the auction.',
        ],
      },
      {
        heading: '2. Lock High-Scarcity Roles Early',
        paragraphs: [
          'Genuine spin-bowling all-rounders, proven Indian fast bowlers, and wicketkeeper-openers are always the scarcest archetypes in both Normal IPL (235 pool) and IPL Legends (150 pool). A single keeper-opener like KL Rahul or Jos Buttler satisfies two tactical Playing XI requirements without using an extra slot.',
        ],
        bullets: [
          'Secure at least one designated wicketkeeper early — missing a keeper triggers an 8-point penalty in squad analysis.',
          'Ensure at least one verified frontline spinner or spin all-rounder — missing spin triggers a 5-point penalty.',
          'Watch the overseas indicator (✈️) closely so your Playing XI still fits inside the 4-overseas cap.',
        ],
      },
      {
        heading: '3. Use the Skip Button Strategically',
        paragraphs: [
          'Skipping a player you do not want speeds up the auction and prevents you from getting stuck with an expensive impulse buy. Reserve aggressive +₹50 L or +₹1 Cr jumps for players who genuinely fit your Playing XI gaps — not simply to inflate a rival’s spend when you could get trapped holding the final bid.',
        ],
      },
      {
        heading: '4. Read Career vs Recent Tabs Before Bidding',
        paragraphs: [
          'Switch between Last IPL, IPL Career, and T20 Total tabs inside the player card before clicking. In Normal IPL mode, Last IPL performance carries the highest analysis weight (45%). In IPL Legends mode, complete IPL career carries 75% and overall T20 career carries 25% — Last IPL is display only.',
        ],
      },
    ],
  },
  {
    slug: 'ipl-vs-legends-auction-modes',
    title: 'Normal IPL (235) vs Greatest IPL Players (150): Full Comparison',
    shortTitle: 'IPL vs Legends Modes',
    category: 'Game Modes',
    readTime: '4 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-homepage-day.webp',
    imageAlt: 'Auction Arena homepage displaying Normal IPL and Greatest IPL Players auction modes',
    summary:
      'Compare every setting, dataset size, team cap, overseas limit, and scoring weight between Normal IPL and Greatest IPL Players.',
    sections: [
      {
        heading: 'Side-by-Side Mode Comparison',
        paragraphs: [
          'Both modes run on the same tested real-time auction engine while keeping their player tables, lots, squad picks, and normalized analysis pools strictly isolated.',
        ],
        table: {
          headers: ['Feature', 'Normal IPL (ipl)', 'Greatest IPL Players (ipl_legends)'],
          rows: [
            ['Active Player Pool', '235 active players', '150 legendary players'],
            ['Dataset Table', 'public.players', 'public.ipl_legends_players'],
            ['Teams Allowed', '2 – 10 teams', '2 – 8 teams (max 8)'],
            ['Default Purse', '₹120 Cr (₹50–₹150 Cr range)', '₹120 Cr (₹50–₹150 Cr range)'],
            ['Squad Size Range', '10 – 30 players', '12 – 16 players'],
            ['Overseas Cap', '4 – 11 players', '4 – 6 players'],
            ['Timer & Slabs', '15s reset · standard slabs', '15s reset · standard slabs'],
            ['Analysis: Last IPL', '45% weight', '0% (display only)'],
            ['Analysis: IPL Career', '25% weight', '75% weight'],
            ['Analysis: T20 Career', '15% weight', '25% weight'],
            ['Analysis: Recent T20 Form', '15% (redistributed if unavailable)', '0% (never penalized)'],
          ],
        },
      },
      {
        heading: 'Which Mode Should Your Group Play?',
        paragraphs: [
          'Choose Normal IPL for larger friend groups (9–10 players) or deep mega-auction squads with 18–25 players per team. Choose Greatest IPL Players for nostalgic showdowns where retired icons like Sachin Tendulkar, Shane Warne, AB de Villiers, and Lasith Malinga compete strictly on career greatness with zero retirement penalty.',
        ],
      },
    ],
  },
  {
    slug: 're-auction-unsold-players-guide',
    title: 'How the Unsold Selection & Re-Auction Round Works',
    shortTitle: 'Re-Auction Guide',
    category: 'Gameplay',
    readTime: '3 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-re-auction.webp',
    imageAlt: 'Auction Arena re-auction round featuring unsold overseas player and live countdown',
    summary:
      'Learn how to nominate unsold players after the main round ends, fill missing squad gaps on a tight purse, and finish cleanly with full squad data.',
    sections: [
      {
        heading: 'Why Re-Auction Matters',
        paragraphs: [
          'In fast-paced auctions, strong players sometimes slip past unsold early on when teams are conserving budget for marquee names. Once the main round completes, Auction Arena transitions automatically to Unsold Selection whenever unsold players remain.',
        ],
      },
      {
        heading: 'Ending the Main Auction Safely',
        paragraphs: [
          'When the host clicks "End Main" during a live auction, Auction Arena displays the confirmation modal below explaining that all remaining players will be marked unsold and sent to the Unsold Round selection page. Each team can select up to 5 players for re-auction.',
        ],
        image: '/seo-images/auction-arena-end-main-auction-modal.webp',
        imageAlt: 'Auction Arena End Main Auction confirmation modal with 5-player selection note',
      },
      {
        heading: 'Selecting Up to 5 Unsold Players',
        paragraphs: [
          'Only unsold players from your own room’s dataset appear — Normal IPL rooms never mix with IPL Legends players. Teams can search by name, filter by role (Batsman, All-Rounder, Bowler, Wicketkeeper, Uncapped), nominate up to 5 unsold players, and click Submit Selections to launch the second-chance round.',
        ],
        image: '/seo-images/auction-arena-unsold-selection.webp',
        imageAlt: 'Auction Arena Unsold Selection screen showing search bar, role filters, 0/5 limit, and Submit Selections button',
      },
      {
        heading: 'Finalizing Your Squad Under Tight Caps',
        paragraphs: [
          'All purse, squad-size, and overseas restrictions remain enforced during re-auction. Focus on closing mandatory Playing XI gaps — such as a backup wicketkeeper, a specialist spinner, or an Indian opener — to avoid structural penalties in final squad analysis.',
        ],
      },
    ],
  },
  {
    slug: 'ai-squad-analysis-scoring-explained',
    title: 'AI Squad Analysis v2.0.0: Exact Scoring Formula & Awards',
    shortTitle: 'Analysis Scoring Explained',
    category: 'Analytics',
    readTime: '6 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-results.webp',
    imageAlt: 'Auction Arena AI Squad Analysis page showing deterministic rankings, champion banner, and 24 special awards',
    summary:
      'Complete breakdown of how Auction Arena calculates deterministic 0–100 player scores, selects the Best Playing XI, applies penalties, freezes results, and uses Gemini for commentary.',
    sections: [
      {
        heading: 'Deterministic Math First — AI Commentary Only',
        paragraphs: [
          'Every ranking, penalty, Best Playing XI selection, and tournament winner in Auction Arena is calculated deterministically by the mathematical scoring engine (v2.0.0). Google Gemini is used exclusively to write natural-language strengths, weaknesses, and improvement suggestions — it cannot alter scores, penalties, or rankings.',
          'Once a room reaches finished status and analysis runs for the first time, the result is saved as an immutable snapshot so later updates never change a completed auction’s winner.',
        ],
      },
      {
        heading: 'Role-Specific Player Scoring (0–100)',
        paragraphs: [
          'Players are normalized only against peers in the same role and same auction mode dataset. Missing statistics are never treated as zero — available weights re-normalize proportionately, and batting average/strike rate are never mistaken for bowling statistics.',
        ],
        table: {
          headers: ['Role', 'Metric Weight Breakdown'],
          rows: [
            ['Batsman', 'Runs 30% · Batting SR 20% · Batting Avg 15% · 4s+6s 15% · 50s+100s 10% · Highest Score 10%'],
            ['Bowler', 'Wickets 35% · Economy 25% · Bowling Avg 15% · Bowling SR 10% · Best Bowling 10% · 4W/5W Hauls 5%'],
            ['All-Rounder', 'Batting 40% · Bowling 40% · Combined Impact 20%'],
            ['Wicketkeeper', 'Batting 60% · Keeping Catches 20% · Stumpings 20%'],
          ],
        },
      },
      {
        heading: 'Team Score Weights & Penalty Caps',
        paragraphs: [
          'Normal IPL combines Best Playing XI (60%), Bench Strength (15%), Squad Balance (15%), Budget Efficiency (5%), and Squad Completion (5%). IPL Legends combines Best XI (70%), Bench (15%), Balance (10%), and Budget Efficiency (5%).',
        ],
        bullets: [
          'Incomplete squad penalty: −2.5 points per missing player (capped at −18).',
          'Structural penalties: No WK (−8), Missing verified opener (−4 each), Missing batsman/bowler/all-rounder (−3 each), No verified spinner (−5), Missing bowling option (−2 each).',
          'Combined penalty cap: never exceeds −30 points overall, and overlapping missing bowler/AR slots are never double-counted.',
          'When opener metadata is unavailable for a player pool, the XI is marked Unverified rather than penalized unfairly.',
        ],
      },
      {
        heading: 'Zero-Cost Open Data Attribution',
        paragraphs: [
          'Supplemental IPL career metrics (fours, sixes, bowling average, bowling strike rate, 4W/5W hauls, stumpings, and verified primary/secondary opener counts) are computed locally from open Cricsheet IPL ball-by-ball match records (https://cricsheet.org, ODC-By / CC-BY-4.0). Wicketkeeping catches are left unpopulated where Cricsheet does not distinguish keeper catches from outfield catches, ensuring zero fabricated statistics.',
        ],
      },
    ],
  },
]

export function getGuideBySlug(slug) {
  return GUIDES.find((g) => g.slug === slug) || null
}
