export const GUIDES = [
  {
    slug: 'how-to-host-ipl-auction-with-friends',
    title: 'How to Host a Live IPL Auction Game with Friends Online',
    shortTitle: 'Host an IPL Auction',
    category: 'Getting Started',
    readTime: '7 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-create-room.webp',
    imageAlt: 'Auction Arena Create Room settings showing purse, squad limit, team count and overseas cap',
    summary:
      'Complete host walkthrough for running a free multiplayer IPL auction game online — choosing modes, setting fair purse and overseas caps, sharing your 6-character code, managing pauses, and completing analysis.',
    sections: [
      {
        heading: '1. Choose Between Normal IPL and IPL Legends',
        paragraphs: [
          'Running a smooth IPL auction game online starts with picking the right player pool before inviting friends. Auction Arena maintains two completely independent cricket datasets that never mix: Normal IPL (235 active modern players) and Greatest IPL Players / IPL Legends (150 historic icons — 80 Indian and 70 overseas).',
          'Normal IPL suits friend groups that want current franchise rosters, recent-season form weighting, and larger room sizes (2 to 10 teams with 10 to 30 squad slots). Greatest IPL Players suits nostalgic 2 to 8 team battles (12 to 16 squad slots, 4 to 6 overseas cap) where career greats compete on complete IPL and T20 history with zero retirement or inactivity penalty.',
        ],
      },
      {
        heading: '2. Configure Balanced Room Settings',
        paragraphs: [
          'Every participant signs in with Google, and the host (admin) defines the room rules before the lobby opens. Well-chosen settings keep every manager competitive from the opening lot through the final re-auction pick.',
        ],
        table: {
          headers: ['Setting', 'Normal IPL (ipl)', 'Greatest IPL Players (ipl_legends)'],
          rows: [
            ['Teams per Room', '2 – 10 teams', '2 – 8 teams (max 8)'],
            ['Virtual Purse', '₹50 Cr – ₹150 Cr (default ₹120 Cr)', '₹50 Cr – ₹150 Cr (default ₹120 Cr)'],
            ['Squad Size Limit', '10 – 30 players (default 25)', '12 – 16 players (default 15)'],
            ['Overseas Cap', '4 – 11 players (default 8)', '4 – 6 players (default 5)'],
            ['Player Order', 'Shuffled or role-serial', 'Shuffled or role-serial'],
            ['Bidding Timer', '15 seconds (server-synced)', '15 seconds (server-synced)'],
          ],
        },
        bullets: [
          'Shuffled order creates unpredictable drama because marquee players can appear at any stage, rewarding flexible purse discipline.',
          'Serial (role) order presents batsmen, all-rounders, bowlers, and wicketkeepers in structured waves so first-time hosts find budgeting easier.',
          'Every currency figure (purse, bid, base price) is 100% virtual simulation currency with zero real-world monetary value.',
        ],
      },
      {
        heading: '3. Share Your 6-Character Code & Coordinate the Lobby',
        paragraphs: [
          'Creating the room generates a unique 6-character code (for example, DEMO26) and opens the Waiting Lobby. Paste that code or the direct /join?code=XXXXXX link into WhatsApp or Discord so friends enter in one tap from any mobile or desktop browser — no app download required.',
          'Each manager selects a franchise, confirms their Ready status, and watches the lobby update in real time. Once every joined manager is ready, the host clicks Start Auction to transition everyone simultaneously into the live bidding room.',
        ],
      },
      {
        heading: '4. Manage Live Bidding, Pauses & Breaks Smoothly',
        paragraphs: [
          'During live bidding, Auction Arena runs one authoritative 15-second server-side countdown timer shared across every device. As host, you have three essential room controls: Pause (⏸), Resume (▶), and End Main (⏹). If someone gets a phone call or loses Wi-Fi, tapping Pause freezes the timer instantly across all connected devices and displays the synced pause overlay below.',
          'When all main-round lots complete — or when the host confirms End Main — any remaining unsold players move cleanly into Unsold Selection so managers can nominate up to 5 players each for a second-chance Re-Auction round.',
        ],
        image: '/seo-images/auction-arena-pause-overlay.webp',
        imageAlt: 'Auction Arena paused overlay displayed to participants when the host pauses the live auction',
      },
      {
        heading: '5. Common First-Time Host Mistakes to Avoid',
        paragraphs: [
          'New hosts occasionally set squad limits too high for a small player pool or jump straight into a 10-team mega auction without explaining the increment slabs. Taking 60 seconds before clicking Start Auction saves confusion later.',
        ],
        bullets: [
          'Check team count × squad size: in an 8-team IPL Legends room, max squad size is 16 (128 slots across 150 players) so every manager still has genuine choice.',
          'Remind players they can practice increment slabs and timer resets in the free /demo Guest Demo before joining the real room.',
          'Avoid rushing the End Main button — confirm with all teams before moving remaining players to the Unsold Round.',
          'After the re-auction finishes, open Analysis for deterministic squad rankings and Export to download the Excel (.xlsx) workbook.',
        ],
      },
      {
        heading: 'Frequently Asked Questions for Hosts',
        paragraphs: [
          'Can friends join without creating an account? Creating or joining live multiplayer rooms requires Google sign-in so room ownership, team assignments, and bid validation stay secure. Anyone wanting to practice with zero login can use the isolated Guest Demo at /demo.',
          'What happens if a manager disconnects mid-auction? Their squad, purse, and team assignment stay saved in the server state. When they reconnect, the smart status banner briefly syncs authoritative state and restores the live timer automatically — you can also press Pause if needed.',
          'Is there any cost to host multiple rooms? None. Auction Arena is free to use with virtual currency only — no real-money wagering, entry fees, or cash prizes.',
        ],
      },
    ],
  },
  {
    slug: 'bidding-increment-slabs-and-timer',
    title: 'IPL Auction Bidding Slabs, First-Bid Rule & 15s Timer Guide',
    shortTitle: 'Increment Slabs & Timer',
    category: 'Rules & Mechanics',
    readTime: '6 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-live-auction.webp',
    imageAlt: 'Auction Arena live bidding room showing current bid, 15-second countdown timer, and increment buttons',
    summary:
      'Complete breakdown of Auction Arena’s official bid increment slabs, opening-bid formula, worked price ladder, 15-second countdown resets, skip confirmation, and duplicate-click protection.',
    sections: [
      {
        heading: 'Authoritative Bid Increment Slabs',
        paragraphs: [
          'Every cricket auction game simulator needs fair, predictable price steps. On Auction Arena, valid bid increments scale upward as a player’s price crosses ₹5 Cr and ₹7 Cr. Rather than trusting a client-calculated price, each click sends only the selected increment, lot ID, unique request ID, and expected state version — the backend computes and validates the authoritative next bid.',
        ],
        table: {
          headers: ['Current Bid Range', 'Allowed Increments', 'Example Valid Next Bids'],
          rows: [
            ['Below ₹5 Cr (< 500 Lakhs)', '+₹25 Lakhs only', '₹3.00 Cr → ₹3.25 Cr (₹3.50 Cr rejected)'],
            ['₹5 Cr – ₹6.99 Cr (500–699 Lakhs)', '+₹25 L or +₹50 L', '₹5.50 Cr → ₹5.75 Cr or ₹6.00 Cr'],
            ['₹7 Cr and above (≥ 700 Lakhs)', '+₹25 L, +₹50 L, or +₹1 Cr', '₹8.00 Cr → ₹8.25 Cr, ₹8.50 Cr, or ₹9.00 Cr'],
          ],
        },
      },
      {
        heading: 'Worked Bidding Ladder Example (Slab Boundaries)',
        paragraphs: [
          'Many new players wonder exactly when the +₹50 L and +₹1 Cr buttons unlock. Here is a real step-by-step ladder starting from a ₹2.00 Cr (200 Lakhs) base price:',
        ],
        table: {
          headers: ['Step', 'Action Taken', 'New Current Bid', 'Next Allowed Buttons'],
          rows: [
            ['Opening Bid', 'Base ₹2.00 Cr + ₹25 L', '₹2.25 Cr (225 L)', '+₹25 L only'],
            ['Mid-Tier War', 'Current ₹4.75 Cr + ₹25 L', '₹5.00 Cr (500 L)', '+₹25 L, +₹50 L unlocked'],
            ['Climbing Fast', 'Current ₹5.00 Cr + ₹50 L', '₹5.50 Cr (550 L)', '+₹25 L, +₹50 L'],
            ['Threshold Step', 'Current ₹6.75 Cr + ₹25 L', '₹7.00 Cr (700 L)', '+₹25 L, +₹50 L, +₹1 Cr unlocked'],
            ['Marquee Battle', 'Current ₹7.00 Cr + ₹1 Cr', '₹8.00 Cr (800 L)', '+₹25 L, +₹50 L, +₹1 Cr'],
          ],
        },
      },
      {
        heading: 'First-Bid Rule & Base Price Formula',
        paragraphs: [
          'When a fresh player enters the auction block with no leading bidder yet, the opening bid equals Base Price plus the selected increment — not simply Base Price alone. For example, a player with a ₹2.00 Cr base price opens at ₹2.25 Cr when the first manager clicks +₹25 L. An uncapped player with a ₹30 L base price opens at ₹55 L when the first manager clicks +₹25 L.',
          'Why does this matter? Always budget for one extra ₹25 L step above base price when planning late-round bargain buys on a tight purse.',
        ],
      },
      {
        heading: 'Shared 15-Second Countdown & Skip Resolution',
        paragraphs: [
          'Every new lot starts a server-side 15-second countdown. Each valid accepted bid resets the timer back to 15 seconds. Rejected, stale, or duplicate clicks never reset the clock — preventing stalling tactics.',
          'When a lot finishes either because the timer reaches 0 or because every other eligible team clicks Skip (with skip confirmation), the backend resolves it instantly: SOLD to the highest bidder (deducting virtual purse and updating squad/overseas totals) or UNSOLD if zero bids were placed.',
        ],
      },
      {
        heading: 'How Double-Click & Race Condition Protection Works',
        paragraphs: [
          'In fast mobile bidding wars, two frantic taps used to risk jumping two increments by accident. Auction Arena stops this at three independent layers:',
        ],
        bullets: [
          'Synchronous client lock: clicking any bid button immediately disables all increment buttons using a synchronous ref lock (not delayed React state).',
          'Highest-bidder lock: while your team holds the top bid, your bid buttons stay locked on both frontend and backend until another manager outbids you.',
          'Atomic server validation: each bid carries a unique requestId and stateVersion. Duplicate or stale requests are safely rejected without auto-bumping against a newer price.',
        ],
      },
      {
        heading: 'Quick Troubleshooting FAQ',
        paragraphs: [
          'Why are my bid buttons greyed out even though I have plenty of purse? Either (a) you are already the highest bidder, (b) your team reached the room squad size limit, (c) the player is overseas (✈️) and you hit the room overseas cap, or (d) a bid acknowledgement is briefly in flight.',
          'What happens on a slow network? Auction Arena reconciles directly against authoritative server state rather than blindly retrying pending bids, keeping every participant synchronized on the exact same price.',
        ],
      },
    ],
  },
  {
    slug: 'auction-bidding-strategies',
    title: 'Winning IPL Auction Strategies: Purse & Squad Balance Guide',
    shortTitle: 'Bidding Strategies',
    category: 'Strategy',
    readTime: '7 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-player-statistics.webp',
    imageAlt: 'Auction Arena player statistics card showing IPL career runs, wickets, average, strike rate, and economy',
    summary:
      'Data-driven tactics for dominating your free IPL auction game — sample ₹120 Cr budget allocation, scarcity prioritization, overseas slot planning, skip discipline, and Avoiding common traps.',
    sections: [
      {
        heading: '1. Plan Your Virtual Budget Before Lot #1',
        paragraphs: [
          'The fastest way to lose any cricket auction game online is spending ₹40–₹50 Cr on two marquee batters early and running dry before specialist bowlers, wicketkeepers, and verified openers arrive. Before the first player appears, divide your ₹120 Cr virtual purse across defined role buckets.',
          'Below is a practical sample budget for a balanced 15-player squad (leaving flexibility for a late re-auction steal):',
        ],
        table: {
          headers: ['Squad Bucket', 'Target Slots', 'Suggested Budget', 'Notes'],
          rows: [
            ['Marquee Core (1–2 anchors)', '2 players', '₹28 – ₹34 Cr', 'High-impact batter + strike bowler'],
            ['Verified Openers & Top Order', '3 players', '₹20 – ₹24 Cr', 'Avoid missing-opener penalty (−4 each)'],
            ['Wicketkeeper(s)', '2 players', '₹12 – ₹16 Cr', '1 starter + 1 affordable backup'],
            ['All-Rounders (1 spin AR ideal)', '3 players', '₹20 – ₹24 Cr', 'Dual-role flexibility boosts Best XI'],
            ['Frontline Bowlers (pace + spin)', '3 players', '₹18 – ₹22 Cr', 'Ensure ≥1 verified spinner (−5 if missing)'],
            ['Bench & Re-Auction Reserve', '2 players', '₹6 – ₹10 Cr', 'Target high-value unsold bargains'],
          ],
        },
      },
      {
        heading: '2. Prioritize High-Scarcity Roles Early',
        paragraphs: [
          'Genuine spin-bowling all-rounders, proven Indian death bowlers, and wicketkeeper-openers are always the scarcest archetypes in both Normal IPL (235 players) and IPL Legends (150 players). A single multi-role keeper-opener satisfies two tactical Playing XI requirements without burning an extra roster spot.',
        ],
        bullets: [
          'Lock at least one designated wicketkeeper early — missing a keeper applies an −8 penalty in deterministic squad analysis.',
          'Secure at least one verified frontline spinner or spin-bowling all-rounder — missing spin triggers a −5 penalty.',
          'Track the overseas airplane indicator (✈️): even if your room cap allows 6–8 overseas squad players, your Best Playing XI allows at most 4 overseas players (or the room cap if lower).',
        ],
      },
      {
        heading: '3. Track Per-Slot Spending Power During the War',
        paragraphs: [
          'Always compare your remaining virtual purse against your unfilled squad slots. Suppose you still need 8 players to hit a 15-player squad size and only have ₹16 Cr remaining — your average spend per slot is just ₹2.00 Cr. Placing a ₹10 Cr emotional bid on a single player immediately drops your remaining 7 slots to ₹0.85 Cr each, guaranteeing incomplete-squad or weak-bench penalties.',
        ],
      },
      {
        heading: '4. Read Career vs Recent Tabs Strategically',
        paragraphs: [
          'Use the Last IPL, IPL Career, and T20 Career tabs right inside the live player card before clicking bid. Because the two modes score players differently, the exact same player can be worth far more in one mode than the other:',
        ],
        bullets: [
          'In Normal IPL (235 pool), Last IPL carries the largest weight (45%), followed by IPL Career (25%), T20 Career (15%), and verified recent T20 form (15%, redistributed cleanly when unavailable).',
          'In IPL Legends (150 pool), complete IPL Career carries 75% and T20 Career carries 25% — Last IPL is display only, and retired icons face zero inactivity penalty.',
        ],
      },
      {
        heading: '5. Common Mistakes That Wreck Good Drafts',
        paragraphs: [
          'Even experienced players fall into emotional bidding traps when the 15-second timer drops below 4 seconds. Watching for these four mistakes consistently lifts final squad scores:',
        ],
        bullets: [
          'Over-bidding just to drive up a rival’s price ("price inflation" trap) — if they click Skip, you are stuck holding an expensive asset that broke your budget.',
          'Ignoring overseas balance — drafting 6 superstar overseas batters leaves 2 of them stranded on the bench because the Playing XI caps overseas players at 4.',
          'Forgetting Indian openers — verified opener shortages cost −4 points each when metadata is available.',
          'Ignoring the Skip button — skipping players you do not want saves room energy and helps you conserve purse for the Unsold Re-Auction wave.',
        ],
      },
    ],
  },
  {
    slug: 'ipl-vs-legends-auction-modes',
    title: 'Normal IPL (235) vs IPL Legends (150): Mode Comparison Guide',
    shortTitle: 'IPL vs Legends Modes',
    category: 'Game Modes',
    readTime: '6 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-homepage-day.webp',
    imageAlt: 'Auction Arena homepage displaying Normal IPL and Greatest IPL Players auction modes',
    summary:
      'Complete side-by-side comparison of Auction Arena’s two live cricket modes — dataset isolation, team limits, squad caps, overseas rules, scoring weights, and when to pick each mode.',
    sections: [
      {
        heading: 'Side-by-Side Comparison: Every Rule & Weight',
        paragraphs: [
          'Both cricket modes run on the same tested real-time bidding engine and 15-second server countdown timer while keeping their player pools, auction lots, squad picks, and normalized analysis baselines strictly isolated. A Normal IPL room can never leak a Legends player, and vice versa.',
        ],
        table: {
          headers: ['Feature', 'Normal IPL (ipl)', 'Greatest IPL Players (ipl_legends)'],
          rows: [
            ['Active Player Pool', '235 active players', '150 legendary players (80 IN / 70 OS)'],
            ['Teams Allowed', '2 – 10 teams', '2 – 8 teams (max 8)'],
            ['Virtual Purse Range', '₹50–₹150 Cr (default ₹120 Cr)', '₹50–₹150 Cr (default ₹120 Cr)'],
            ['Squad Size Range', '10 – 30 players (default 25)', '12 – 16 players (default 15)'],
            ['Overseas Cap (Squad)', '4 – 11 players (default 8)', '4 – 6 players (default 5)'],
            ['Overseas Cap (Playing XI)', 'Max 4 (or lower room cap)', 'Max 4 (or lower room cap)'],
            ['Timer & Bid Slabs', '15s reset · standard slabs', '15s reset · standard slabs'],
            ['Analysis: Last IPL', '45% weight', '0% (display only)'],
            ['Analysis: IPL Career', '25% weight', '75% weight'],
            ['Analysis: T20 Career', '15% weight', '25% weight'],
            ['Analysis: Recent T20 Form', '15% (redistributed if unavailable)', '0% (never penalized)'],
            ['Team Score Split', 'XI 60 · Bench 15 · Bal 15 · Bud 5 · Comp 5', 'XI 70 · Bench 15 · Bal 10 · Bud 5'],
          ],
        },
      },
      {
        heading: 'When Should You Pick Normal IPL?',
        paragraphs: [
          'Pick Normal IPL when your group has 9 or 10 managers, wants a deep franchise mega-auction feel with 18–25 players per roster, or prefers rewarding recent IPL form over lifetime nostalgia. Because Last IPL performance carries 45% of each player’s normalized score, drafting breakout current-season performers can outperform expensive veteran names.',
        ],
      },
      {
        heading: 'When Should You Pick Greatest IPL Players (IPL Legends)?',
        paragraphs: [
          'Pick IPL Legends when you want a tight, high-intensity 6 to 8 team draft filled exclusively with iconic players from every era — 80 Indian legends and 70 overseas greats. With 12 to 16 squad slots and a stricter 4 to 6 overseas cap, every single lot feels like a marquee bidding war, and retired players are scored purely on complete IPL (75%) and T20 (25%) career impact.',
        ],
      },
      {
        heading: 'Key Frequently Asked Questions',
        paragraphs: [
          'Are World Football auctions live yet? No — World Football is clearly marked as Coming Soon. Only Normal IPL and Greatest IPL Players are active today.',
          'Does my room permanently keep its chosen mode? Yes. Every room, lot, unsold selection, re-auction, squad view, analysis snapshot, and Excel export stays permanently locked to its selected auction mode.',
          'Are overseas or capped tags worth bonus points? No. Neither mode awards free points simply for overseas nationality or capped status — scores are computed purely from role-specific performance statistics.',
        ],
      },
    ],
  },
  {
    slug: 're-auction-unsold-players-guide',
    title: 'How End Main Auction, Unsold Selection & Re-Auction Work',
    shortTitle: 'Re-Auction Guide',
    category: 'Gameplay',
    readTime: '6 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-re-auction.webp',
    imageAlt: 'Auction Arena re-auction round featuring overseas player indicator and live countdown timer',
    summary:
      'Step-by-step guide to closing the main round safely, selecting up to 5 unsold players with search and role filters, running the second-chance re-auction, and avoiding last-minute squad gaps.',
    sections: [
      {
        heading: 'Why the Re-Auction Round Matters',
        paragraphs: [
          'Even in well-managed cricket auction games, quality players often go unsold early on when managers are conserving budget for marquee names. Instead of leaving valuable players permanently stranded, Auction Arena transitions straight from the main round into Unsold Selection whenever unsold players remain — giving every franchise a structured second chance to complete its roster.',
        ],
      },
      {
        heading: 'Step 1: Ending the Main Auction Safely',
        paragraphs: [
          'When all main lots finish — or when the room host clicks the red "End Main" button inside the live auction toolbar — Auction Arena opens the confirmation modal below. It clearly warns that any remaining un-auctioned players will be marked unsold and moved to the Unsold Selection page, and reminds every manager of the 5-player nomination cap.',
        ],
        image: '/seo-images/auction-arena-end-main-auction-modal.webp',
        imageAlt: 'Auction Arena End Main Auction confirmation modal noting that remaining players will be marked unsold and each team can select up to 5 players',
      },
      {
        heading: 'Step 2: Selecting Up to 5 Unsold Players',
        paragraphs: [
          'On the Unsold Selection screen, each team sees only unsold players from its own room’s dataset — Normal IPL and IPL Legends never mix. Use the search bar and role filters (ALL, BATSMAN, ALLROUNDER, BOWLER, WICKETKEEPER, UNCAPPED) to shortlist up to 5 players, track your 0/5 counter, and click Submit Selections when ready. Once all teams submit, the host starts the Re-Auction round.',
        ],
        image: '/seo-images/auction-arena-unsold-selection-demo.webp',
        imageAlt: 'Illustrative demo preview of Auction Arena Unsold Selection screen with role filters, 2/5 counter, fictional player names, and initials avatars',
      },
      {
        heading: 'Worked Re-Auction Nomination Example',
        paragraphs: [
          'Suppose your team exits the main round with 13 of 15 slots filled, ₹9.50 Cr remaining purse, 1 empty wicketkeeper backup slot, and 0 verified frontline spinners. Wasting all 5 nominations on extra top-order batters gives zero strategic value. Instead, spend your 5 picks intentionally:',
        ],
        bullets: [
          'Pick 1 & 2: Two reliable Indian spinners (prevents the −5 no-spinner penalty even if a rival wins your first choice).',
          'Pick 3: One affordable backup wicketkeeper (protects bench coverage if you already have a starter, or prevents the −8 no-WK penalty).',
          'Pick 4: One verified opener or top-order Indian batter to cover potential opener gaps (−4 per missing verified opener).',
          'Pick 5: One high-upside pace all-rounder who fits comfortably inside your remaining overseas cap (✈️).',
        ],
      },
      {
        heading: 'Rules Enforced During Live Re-Auction',
        paragraphs: [
          'The Re-Auction round uses the exact same server-side rules as the main round: identical 15-second reset timer, standard increment slabs (<₹5 Cr: +₹25 L · ₹5–6.99 Cr: +₹25 L/+₹50 L · ≥₹7 Cr: +₹25 L/+₹50 L/+₹1 Cr), synchronous double-click protection, and strict enforcement of remaining purse, squad limit, and overseas cap. No team can overspend or exceed its overseas limit during the second chance.',
        ],
      },
    ],
  },
  {
    slug: 'ai-squad-analysis-scoring-explained',
    title: 'IPL Auction Game with AI: Squad Scoring Formula & Awards',
    shortTitle: 'Analysis Scoring Explained',
    category: 'Analytics',
    readTime: '7 min read',
    updated: 'December 2026',
    image: '/seo-images/auction-arena-results.webp',
    imageAlt: 'Auction Arena deterministic squad analysis results showing team rankings, champion banner, and 24 special awards',
    summary:
      'Transparent breakdown of Auction Arena’s v2.0.0 analysis engine — exact role-specific player weights, Best Playing XI rules, worked penalty cap calculation, immutable snapshots, and Gemini’s exact role.',
    sections: [
      {
        heading: 'Deterministic Math First — Gemini Writes Commentary Only',
        paragraphs: [
          'When players search for an IPL auction game with AI, they want trustworthy, repeatable rankings — not random scores that change every time you refresh. In Auction Arena v2.0.0, every player score, Best Playing XI selection, penalty deduction, special award, and final team ranking is calculated mathematically by our deterministic scoring engine.',
          'Google Gemini receives the already-computed results strictly to generate readable natural-language strengths, weaknesses, and squad commentary. It cannot alter any score, penalty, ranking, or champion. Once an auction finishes and analysis executes for the first time, the snapshot is frozen permanently so future updates never rewrite a completed room’s winner.',
        ],
      },
      {
        heading: 'Role-Specific Player Scoring (0–100 Normalized)',
        paragraphs: [
          'Players are normalized strictly against peers in the same role and the same auction mode dataset. Missing statistics are never treated as zero — available weights re-normalize proportionately. Batting average and batting strike rate are never mistaken for bowling statistics.',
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
        heading: 'Team Score Weights: Normal IPL vs Legends',
        paragraphs: [
          'Each team’s final score (0–100) combines weighted squad components minus any applicable capped penalties:',
        ],
        table: {
          headers: ['Component', 'Normal IPL', 'Greatest IPL Players'],
          rows: [
            ['Best Playing XI', '60%', '70%'],
            ['Bench Strength', '15%', '15%'],
            ['Squad Balance', '15%', '10%'],
            ['Budget Efficiency', '5%', '5%'],
            ['Squad Completion', '5%', '0% (penalties handle shortfall)'],
          ],
        },
      },
      {
        heading: 'Worked Penalty Calculation & Double-Counting Guard',
        paragraphs: [
          'Suppose a room uses squad size 20, and Team A buys only 15 players with no designated wicketkeeper and no verified spinner (all other tactical checks met):',
        ],
        bullets: [
          'Incomplete squad penalty: 5 missing players × 2.5 = −12.5 points (capped at −18 maximum even if 8+ players are missing).',
          'No wicketkeeper penalty: −8 points.',
          'No verified spinner penalty: −5 points.',
          'Combined total: 12.5 + 8 + 5 = −25.5 points (stays inside the overall combined −30 point cap).',
          'What if a team is missing both 2 specialist bowlers AND 2 bowling options? The engine prevents double-counting overlapping bowling deficiencies, and overall penalties can never exceed −30 points.',
          'If opener metadata is unavailable for a player pool, the XI displays an Unverified status rather than applying unfair missing-opener penalties (−4 each only when verified).',
        ],
      },
      {
        heading: 'Zero-Cost Open Data Attribution & Transparency',
        paragraphs: [
          'Supplemental IPL career metrics (fours, sixes, bowling average, bowling strike rate, 4W/5W hauls, stumpings, and verified primary/secondary opener counts) are precomputed locally from open Cricsheet IPL ball-by-ball match records (https://cricsheet.org, ODC-By / CC-BY-4.0, covering 1,243 matches through May 31, 2026). Where Cricsheet does not distinguish wicketkeeping catches from outfield catches, those catches remain unavailable rather than being fabricated.',
        ],
      },
    ],
  },
]

export function getGuideBySlug(slug) {
  return GUIDES.find((g) => g.slug === slug) || null
}
