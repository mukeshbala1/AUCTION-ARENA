#!/usr/bin/env node
/**
 * AUCTION ARENA — Zero-Cost Cricsheet Ball-by-Ball Enrichment Generator
 *
 * Reads downloaded Cricsheet IPL JSON matches (https://cricsheet.org/downloads/ipl_json.zip)
 * and computes verified, reproducible career + last-season statistics and opener
 * classifications WITHOUT any paid API or Google Search grounding.
 *
 * Attribution: Match data courtesy of Cricsheet (https://cricsheet.org),
 * licensed under ODC-By / CC-BY-4.0 open data terms.
 *
 * Usage:
 *   node backend/scripts/enrichFromCricsheet.js \
 *     --dir=/path/to/ipl_json \
 *     --legends-csv=supabase/data/ipl_legends_ready_for_supabase.csv \
 *     [--ipl-csv=/path/to/active_235_ipl_export.csv] \
 *     --out=backend/src/data/enrichmentCache.json
 */

const fs = require('fs')
const path = require('path')
const { parseCsv } = require('./importIplLegendsCsv')

const BOWLER_WICKET_KINDS = new Set([
  'caught',
  'bowled',
  'lbw',
  'stumped',
  'caught and bowled',
  'hit wicket',
])

// Explicit verified aliases where Cricsheet uses abbreviated or alternate spellings
const MANUAL_ALIASES = {
  'kl rahul': 'KL Rahul',
  'ms dhoni': 'MS Dhoni',
  'ab de villiers': 'AB de Villiers',
  'jp duminy': 'JP Duminy',
  's badrinath': 'S Badrinath',
  'qs de kock': 'Q de Kock',
  'quinton de kock': 'Q de Kock',
  'suryakumar yadav': 'SA Yadav',
  'tilak varma': 'NT Tilak Varma',
  'yashasvi jaiswal': 'YBK Jaiswal',
  'abhishek sharma': 'Abhishek Sharma',
  'varun chakravarthy': 'CV Varun',
  'varun chakaravarthy': 'CV Varun',
  'virat kohli': 'V Kohli',
  'rohit sharma': 'RG Sharma',
  'chris gayle': 'CH Gayle',
  'david warner': 'DA Warner',
  'shikhar dhawan': 'S Dhawan',
  'suresh raina': 'SK Raina',
  'gautam gambhir': 'G Gambhir',
  'sachin tendulkar': 'SR Tendulkar',
  'virender sehwag': 'V Sehwag',
  'ravindra jadeja': 'RA Jadeja',
  'sunil narine': 'SP Narine',
  'dwayne bravo': 'DJ Bravo',
  'dwayne smith': 'DR Smith',
  'kieron pollard': 'KA Pollard',
  'andre russell': 'AD Russell',
  'shane watson': 'SR Watson',
  'hardik pandya': 'HH Pandya',
  'krunal pandya': 'KH Pandya',
  'jasprit bumrah': 'JJ Bumrah',
  'bhuvneshwar kumar': 'B Kumar',
  'lasith malinga': 'SL Malinga',
  'yuzvendra chahal': 'YS Chahal',
  'ravichandran ashwin': 'R Ashwin',
  'rashid khan': 'Rashid Khan',
  'harbhajan singh': 'Harbhajan Singh',
  'amit mishra': 'A Mishra',
  'piyush chawla': 'PP Chawla',
  'axar patel': 'AR Patel',
  'shaun marsh': 'SE Marsh',
  'faf du plessis': 'F du Plessis',
  'michael hussey': 'MEK Hussey',
  'david hussey': 'DJ Hussey',
  'matthew hayden': 'ML Hayden',
  'david miller': 'DA Miller',
  'ajinkya rahane': 'AM Rahane',
  'ambati rayudu': 'AT Rayudu',
  'manish pandey': 'MK Pandey',
  'murali vijay': 'M Vijay',
  'rahul dravid': 'R Dravid',
  'sourav ganguly': 'SC Ganguly',
  'mahela jayawardene': 'DPMD Jayawardene',
  'kane williamson': 'KS Williamson',
  'kevin pietersen': 'KP Pietersen',
  'ross taylor': 'LRPL Taylor',
  'herschelle gibbs': 'HH Gibbs',
  'lendl simmons': 'LMP Simmons',
  'paul valthaty': 'PC Valthaty',
  'mandeep singh': 'Mandeep Singh',
  'mayank agarwal': 'MA Agarwal',
  'karun nair': 'KK Nair',
  'shreyas iyer': 'SS Iyer',
  'nitish rana': 'N Rana',
  'rahul tripathi': 'RA Tripathi',
  'shubman gill': 'Shubman Gill',
  'eoin morgan': 'EJG Morgan',
  'aaron finch': 'AJ Finch',
  'saurabh tiwary': 'SS Tiwary',
  'adam gilchrist': 'AC Gilchrist',
  'brendon mccullum': 'BB McCullum',
  'kumar sangakkara': 'KC Sangakkara',
  'dinesh karthik': 'KD Karthik',
  'robin uthappa': 'RV Uthappa',
  'jos buttler': 'JC Buttler',
  'sanju samson': 'SV Samson',
  'rishabh pant': 'RR Pant',
  'wriddhiman saha': 'WP Saha',
  'parthiv patel': 'PA Patel',
  'naman ojha': 'NV Ojha',
  'ishan kishan': 'Ishan Kishan',
  'jonny bairstow': 'JM Bairstow',
  'nicholas pooran': 'N Pooran',
  'kedar jadhav': 'KM Jadhav',
  'manvinder bisla': 'MS Bisla',
  'shreevats goswami': 'SP Goswami',
  'jacques kallis': 'JH Kallis',
  'yuvraj singh': 'Yuvraj Singh',
  'yusuf pathan': 'YK Pathan',
  'irfan pathan': 'IK Pathan',
  'glenn maxwell': 'GJ Maxwell',
  'ben stokes': 'BA Stokes',
  'shakib al hasan': 'Shakib Al Hasan',
  'andrew symonds': 'A Symonds',
  'albie morkel': 'JA Morkel',
  'tillakaratne dilshan': 'TM Dilshan',
  'james faulkner': 'JP Faulkner',
  'chris morris': 'CH Morris',
  'thisara perera': 'NLTC Perera',
  'angelo mathews': 'AD Mathews',
  'kevon cooper': 'KK Cooper',
  'rajat bhatia': 'R Bhatia',
  'marcus stoinis': 'MP Stoinis',
  'sam curran': 'SM Curran',
  'mohammad nabi': 'Mohammad Nabi',
  'moises henriques': 'MC Henriques',
  'ravi bopara': 'RS Bopara',
  'daniel christian': 'DT Christian',
  'mitchell marsh': 'MR Marsh',
  'rahul tewatia': 'R Tewatia',
  'washington sundar': 'Washington Sundar',
  'stuart binny': 'STR Binny',
  'abhishek nayar': 'AM Nayar',
  'pawan negi': 'P Negi',
  'dale steyn': 'DW Steyn',
  'zaheer khan': 'Z Khan',
  'ashish nehra': 'A Nehra',
  'umesh yadav': 'UT Yadav',
  'ishant sharma': 'I Sharma',
  'mohammed shami': 'Mohammed Shami',
  'mohammad shami': 'Mohammed Shami',
  'mohit sharma': 'MM Sharma',
  'sandeep sharma': 'Sandeep Sharma',
  'kagiso rabada': 'K Rabada',
  'trent boult': 'TA Boult',
  'pat cummins': 'PJ Cummins',
  'mitchell starc': 'MA Starc',
  'josh hazlewood': 'JR Hazlewood',
  'lockie ferguson': 'LH Ferguson',
  'mustafizur rahman': 'Mustafizur Rahman',
  'imran tahir': 'Imran Tahir',
  'kuldeep yadav': 'Kuldeep Yadav',
  'pragyan ojha': 'PP Ojha',
  'praveen kumar': 'P Kumar',
  'rp singh': 'RP Singh',
  'r p singh': 'RP Singh',
  'l balaji': 'L Balaji',
  'munaf patel': 'MM Patel',
  'dhawal kulkarni': 'DS Kulkarni',
  'jaydev unadkat': 'JD Unadkat',
  'vinay kumar': 'R Vinay Kumar',
  'r vinay kumar': 'R Vinay Kumar',
  'doug bollinger': 'DE Bollinger',
  'ryan harris': 'RJ Harris',
  'morne morkel': 'M Morkel',
  'harshal patel': 'HV Patel',
  'deepak chahar': 'DL Chahar',
  'shardul thakur': 'SN Thakur',
  'arshdeep singh': 'Arshdeep Singh',
  'mohammed siraj': 'Mohammed Siraj',
  'khaleel ahmed': 'KK Ahmed',
  'avesh khan': 'Avesh Khan',
  't natarajan': 'T Natarajan',
  'varun aaron': 'VR Aaron',
  'ashok dinda': 'AB Dinda',
  'siddarth kaul': 'S Kaul',
  'basil thampi': 'Basil Thampi',
  'shivam mavi': 'Shivam Mavi',
  'praveen tambe': 'PV Tambe',
  'iqbal abdulla': 'Iqbal Abdulla',
  'shahbaz nadeem': 'S Nadeem',
  'karn sharma': 'KV Sharma',
  'shreyas gopal': 'S Gopal',
  'rahul chahar': 'RD Chahar',
  'mayank markande': 'M Markande',
  'murali kartik': 'M Kartik',
  'anil kumble': 'A Kumble',
  'shane warne': 'SK Warne',
  'muttiah muralitharan': 'M Muralitharan',
  'daniel vettori': 'DL Vettori',
  'nathan bracken': 'NW Bracken',
  'shaun tait': 'SW Tait',
  'dirk nannes': 'DP Nannes',
  'mitchell johnson': 'MG Johnson',
  'lasith malinga': 'SL Malinga',
  'sohail tanvir': 'Sohail Tanvir',
  'shoaib akhtar': 'Shoaib Akhtar',
  'bret lee': 'B Lee',
  'brett lee': 'B Lee',
  'glenn mcgrath': 'GD McGrath',
  'k s bharat': 'KS Bharat',
  'ks bharat': 'KS Bharat',
  'wanindu hasaranga': 'PWH de Silva',
  'jofra archer': 'JC Archer',
  'ruturaj gaikwad': 'RD Gaikwad',
  'devdutt padikkal': 'D Padikkal',
  'rajat patidar': 'RM Patidar',
  'rinku singh': 'RK Singh',
  'shivam dube': 'S Dube',
  'venkatesh iyer': 'VR Iyer',
  'riyan parag': 'R Parag',
  'sai sudharsan': 'B Sai Sudharsan',
  'prabhsimran singh': 'P Simran Singh',
  'dhruv jurel': 'DC Jurel',
  'jitesh sharma': 'JM Sharma',
  'phil salt': 'PD Salt',
  'travis head': 'TM Head',
  'heinrich klaasen': 'H Klaasen',
  'cameron green': 'C Green',
  'tim david': 'TH David',
  'devon conway': 'DP Conway',
  'rachin ravindra': 'R Ravindra',
  'aiden markram': 'AK Markram',
  'mitchell santner': 'MJ Santner',
  'marco jansen': 'M Jansen',
  'liam livingstone': 'LS Livingstone',
  'matheesha pathirana': 'M Pathirana',
  'maheesh theekshana': 'M Theekshana',
  'noor ahmad': 'Noor Ahmad',
  'ravi bishnoi': 'Ravi Bishnoi',
  'harpreet brar': 'Harpreet Brar',
  'prasidh krishna': 'M Prasidh Krishna',
  'mukesh kumar': 'Mukesh Kumar',
  'akash deep': 'Akash Deep',
  'mayank yadav': 'Mayank Yadav',
  'umran malik': 'Umran Malik',
  'sai kishore': 'R Sai Kishore',
  'shashank singh': 'Shashank Singh',
  'nehal wadhera': 'N Wadhera',
  'ashutosh sharma': 'Ashutosh Sharma',
  'abdul samad': 'Abdul Samad',
  'shahrukh khan': 'M Shahrukh Khan',
  'prithvi shaw': 'PP Shaw',
  'angkrish raghuvanshi': 'A Raghuvanshi',
  'rovman powell': 'R Powell',
  'shimron hetmyer': 'SO Hetmyer',
  'jacob bethell': 'JG Bethell',
  'romario shepherd': 'R Shepherd',
  'will jacks': 'WG Jacks',
  'ryan rickelton': 'RD Rickelton',
  'tristan stubbs': 'T Stubbs',
  'abishek porel': 'Abishek Porel',
  'nitish kumar reddy': 'K Nitish Reddy',
  'josh inglis': 'JP Inglis',
  'rahmanullah gurbaz': 'Rahmanullah Gurbaz',
  'jake fraser mcgurk': 'J Fraser-McGurk',
  'jake fraser-mcgurk': 'J Fraser-McGurk',
  'glenn phillips': 'GD Phillips',
  'steve smith': 'SPD Smith',
  'daryl mitchell': 'DJ Mitchell',
  'azmatullah omarzai': 'Azmatullah Omarzai',
  'sherfane rutherford': 'SE Rutherford',
  'ben duckett': 'BM Duckett',
  'finn allen': 'FH Allen',
  'dewald brevis': 'D Brevis',
  'sarfaraz khan': 'SN Khan',
  'ayush badoni': 'A Badoni',
  'sameer rizvi': 'Sameer Rizvi',
  'suyash sharma': 'Suyash Sharma',
  'digvesh rathi': 'Digvesh Rathi',
  'vaibhav arora': 'VG Arora',
  'harshit rana': 'Harshit Rana',
  'anshul kamboj': 'A Kamboj',
  'yash dayal': 'Yash Dayal',
  'vyshak vijaykumar': 'Vijaykumar Vyshak',
  'swapnil singh': 'Swapnil Singh',
  'deepak hooda': 'DJ Hooda',
  'vijay shankar': 'V Shankar',
  'mahipal lomror': 'MK Lomror',
  'manoj tiwary': 'MK Tiwary',
  'srirats goswami': 'SP Goswami',
  'sreesanth': 'S Sreesanth',
  'brad hogg': 'GB Hogg',
  'vaibhav sooryavanshi': 'V Suryavanshi',
  'shahbaz ahamad': 'Shahbaz Ahmed',
  'dushmantha chameera': 'PVD Chameera',
  'shubham dubey': 'SB Dubey',
  'kamindu mendis': 'PHKD Mendis',
  'dasun shanaka': 'MD Shanaka',
  'wiaan mulder': 'PWA Mulder',
  'mukul choudhary': 'MD Choudhary',
}

function parseArgs(argv) {
  const out = {}
  for (const arg of argv.slice(2)) {
    const m = arg.match(/^--([^=]+)=(.*)$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function round2(v) {
  return Math.round(v * 100) / 100
}

function makeEmptyStats() {
  return {
    matches: new Set(),
    batting_innings: 0,
    balls_faced: 0,
    runs: 0,
    fours: 0,
    sixes: 0,
    opening_innings: 0,
    opening_runs: 0,
    opening_balls: 0,
    legal_balls_bowled: 0,
    runs_conceded: 0,
    wickets: 0,
    four_wicket_hauls: 0,
    five_wicket_hauls: 0,
    stumpings: 0,
    last_season: null,
  }
}

function finalizeBlock(st) {
  if (!st) return null
  const bowlAvg = st.wickets > 0 ? round2(st.runs_conceded / st.wickets) : null
  const bowlSr = st.wickets > 0 ? round2(st.legal_balls_bowled / st.wickets) : null
  const economy = st.legal_balls_bowled > 0 ? round2((st.runs_conceded / st.legal_balls_bowled) * 6) : null
  const openingPct = st.batting_innings > 0 ? round2((st.opening_innings / st.batting_innings) * 100) : null
  const openingSr = st.opening_balls > 0 ? round2((st.opening_runs / st.opening_balls) * 100) : null
  return {
    matches: st.matches.size,
    batting_innings: st.batting_innings,
    balls_faced: st.balls_faced,
    runs: st.runs,
    fours: st.fours,
    sixes: st.sixes,
    legal_balls_bowled: st.legal_balls_bowled,
    runs_conceded: st.runs_conceded,
    wickets: st.wickets,
    bowling_average: bowlAvg,
    bowling_strike_rate: bowlSr,
    economy,
    four_wicket_hauls: st.four_wicket_hauls,
    five_wicket_hauls: st.five_wicket_hauls,
    // Cricsheet IPL JSON does not tag the match wicketkeeper on regular caught dismissals,
    // so stumpings are 100% exact while WK catches remain honestly null (never fabricated).
    stumpings: st.stumpings,
    catches: null,
    dismissals: null,
    opening_innings: st.opening_innings,
    opening_pct: openingPct,
    opening_runs: st.opening_runs,
    opening_strike_rate: openingSr,
  }
}

function classifyOpener(totalBlock) {
  if (!totalBlock || totalBlock.matches === 0) return 'unknown'
  if (totalBlock.opening_innings >= 10 && (totalBlock.opening_pct ?? 0) >= 25) return 'primary'
  if (totalBlock.opening_innings >= 10) return 'secondary'
  return 'non_qualifying'
}

function parseIplSchemaSeedPlayers(schemaPath) {
  const sql = fs.readFileSync(schemaPath, 'utf8')
  const re = /\(\s*'ipl'\s*,\s*'([^']+)'\s*,\s*'[^']*'\s*,\s*(true|false)\s*,\s*(true|false)\s*,\s*'([^']+)'/g
  const players = []
  let m
  while ((m = re.exec(sql)) !== null) {
    players.push({
      id: `schema-ipl:${norm(m[1]).replace(/\s+/g, '-')}`,
      source_player_id: null,
      name: m[1],
      role: m[4],
      is_overseas: m[2] === 'true',
    })
  }
  return players
}

function buildNameResolver(allCricNames) {
  const exactMap = new Map()
  const bySurname = new Map()
  for (const cname of allCricNames) {
    exactMap.set(norm(cname), cname)
    const parts = norm(cname).split(' ').filter(Boolean)
    if (parts.length >= 2) {
      const surname = parts[parts.length - 1]
      if (!bySurname.has(surname)) bySurname.set(surname, [])
      bySurname.get(surname).push(cname)
    }
  }

  return function resolveName(fullName) {
    const key = norm(fullName)
    if (MANUAL_ALIASES[key]) {
      const aliased = norm(MANUAL_ALIASES[key])
      if (exactMap.has(aliased)) return exactMap.get(aliased)
    }
    if (exactMap.has(key)) return exactMap.get(key)
    const parts = key.split(' ').filter(Boolean)
    if (parts.length >= 2) {
      const firstInit = parts[0][0]
      const surname = parts[parts.length - 1]
      const candidates = (bySurname.get(surname) || []).filter((c) => {
        const cp = norm(c).split(' ')
        return cp[0] && cp[0][0] === firstInit
      })
      if (candidates.length === 1) return candidates[0]
      // Disambiguate with two-letter prefix if available
      if (candidates.length > 1 && parts[0].length >= 2) {
        const exactFirst = candidates.filter((c) => norm(c).startsWith(parts[0]))
        if (exactFirst.length === 1) return exactFirst[0]
      }
    }
    return null
  }
}

function aggregateCricsheetMatches(dirPath) {
  const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.json')).sort()
  const career = new Map()
  const bySeason = new Map() // cname -> Map(season -> stats)
  const registryIds = new Map()
  let maxDate = ''
  let matchCount = 0

  const getCareer = (p) => {
    if (!career.has(p)) career.set(p, makeEmptyStats())
    return career.get(p)
  }
  const getSeasonStats = (p, season) => {
    if (!bySeason.has(p)) bySeason.set(p, new Map())
    const m = bySeason.get(p)
    if (!m.has(season)) m.set(season, makeEmptyStats())
    return m.get(season)
  }

  for (const file of files) {
    const match = JSON.parse(fs.readFileSync(path.join(dirPath, file), 'utf8'))
    const date = (match.info?.dates && match.info.dates[0]) || ''
    if (date > maxDate) maxDate = date
    const season = String(match.info?.season || date.slice(0, 4) || 'unknown')
    const matchId = file.replace('.json', '')
    matchCount++

    if (match.info?.registry?.people) {
      for (const [n, id] of Object.entries(match.info.registry.people)) {
        if (!registryIds.has(n)) registryIds.set(n, id)
      }
    }

    const teamsPlayers = match.info?.players || {}
    for (const plist of Object.values(teamsPlayers)) {
      for (const p of plist) {
        getCareer(p).matches.add(matchId)
        getSeasonStats(p, season).matches.add(matchId)
      }
    }

    for (const inn of match.innings || []) {
      if (inn.super_over) continue // Exclude super overs per official IPL stats convention
      const appeared = new Set()
      const openers = new Set()
      const bowlerWkts = new Map()

      let firstDeliverySeen = false
      for (const over of inn.overs || []) {
        for (const d of over.deliveries || []) {
          const batter = d.batter
          const nonStriker = d.non_striker
          const bowler = d.bowler
          const cBat = getCareer(batter)
          const sBat = getSeasonStats(batter, season)
          const cBowl = getCareer(bowler)
          const sBowl = getSeasonStats(bowler, season)

          if (!firstDeliverySeen) {
            firstDeliverySeen = true
            openers.add(batter)
            openers.add(nonStriker)
            getCareer(batter).opening_innings++
            getCareer(nonStriker).opening_innings++
            getSeasonStats(batter, season).opening_innings++
            getSeasonStats(nonStriker, season).opening_innings++
          }

          appeared.add(batter)
          appeared.add(nonStriker)

          const extras = d.extras || {}
          const isWide = Boolean(extras.wides)
          const isNoBall = Boolean(extras.noballs)
          const isLegal = !isWide && !isNoBall
          const batRuns = Number(d.runs?.batter || 0)
          const nonBoundary = Boolean(d.runs?.non_boundary)

          if (!isWide) {
            cBat.balls_faced++
            sBat.balls_faced++
            if (openers.has(batter)) {
              cBat.opening_balls++
              sBat.opening_balls++
            }
          }
          cBat.runs += batRuns
          sBat.runs += batRuns
          if (openers.has(batter)) {
            cBat.opening_runs += batRuns
            sBat.opening_runs += batRuns
          }
          if (batRuns === 4 && !nonBoundary) {
            cBat.fours++
            sBat.fours++
          }
          if (batRuns === 6 && !nonBoundary) {
            cBat.sixes++
            sBat.sixes++
          }

          if (isLegal) {
            cBowl.legal_balls_bowled++
            sBowl.legal_balls_bowled++
          }
          const conceded = batRuns + Number(extras.wides || 0) + Number(extras.noballs || 0)
          cBowl.runs_conceded += conceded
          sBowl.runs_conceded += conceded

          for (const w of d.wickets || []) {
            if (w.player_out) appeared.add(w.player_out)
            if (BOWLER_WICKET_KINDS.has(w.kind)) {
              cBowl.wickets++
              sBowl.wickets++
              bowlerWkts.set(bowler, (bowlerWkts.get(bowler) || 0) + 1)
            }
            if (w.kind === 'stumped' && Array.isArray(w.fielders) && w.fielders[0]?.name) {
              const wkName = w.fielders[0].name
              getCareer(wkName).stumpings++
              getSeasonStats(wkName, season).stumpings++
            }
          }
        }
      }

      for (const p of appeared) {
        getCareer(p).batting_innings++
        getSeasonStats(p, season).batting_innings++
      }
      for (const [b, wk] of bowlerWkts.entries()) {
        if (wk === 4) {
          getCareer(b).four_wicket_hauls++
          getSeasonStats(b, season).four_wicket_hauls++
        } else if (wk >= 5) {
          getCareer(b).five_wicket_hauls++
          getSeasonStats(b, season).five_wicket_hauls++
        }
      }
    }
  }

  return { career, bySeason, registryIds, maxDate, matchCount }
}

function buildModeEntries(players, mode, agg, resolveName) {
  const entries = []
  const unmatched = []
  let primary = 0, secondary = 0, nonQualifying = 0, unknown = 0

  for (const p of players) {
    const cname = resolveName(p.name)
    if (!cname || !agg.career.has(cname)) {
      unknown++
      unmatched.push(p.name)
      entries.push({
        auction_mode: mode,
        source_player_id: p.source_player_id || p.id,
        player_name: p.name,
        stats_scope: 'total_ipl',
        verified_stats: { total_ipl: null, last_ipl: null },
        opener_classification: 'unknown',
        opening_innings: null,
        batting_innings: null,
        opening_pct: null,
        opening_runs: null,
        opening_strike_rate: null,
        source_name: 'cricsheet',
        source_urls: ['https://cricsheet.org/downloads/ipl_json.zip'],
        verification_status: 'unverified',
        data_cutoff_date: agg.maxDate,
        last_verified_at: new Date().toISOString(),
        scoring_version: '2.0.0',
      })
      continue
    }

    const totalBlock = finalizeBlock(agg.career.get(cname))
    const seasonsMap = agg.bySeason.get(cname) || new Map()
    const latestSeasonKey = [...seasonsMap.keys()].sort().pop()
    const lastBlock = latestSeasonKey ? finalizeBlock(seasonsMap.get(latestSeasonKey)) : null
    const openerClass = classifyOpener(totalBlock)
    if (openerClass === 'primary') primary++
    else if (openerClass === 'secondary') secondary++
    else nonQualifying++

    entries.push({
      auction_mode: mode,
      source_player_id: p.source_player_id || p.id,
      player_name: p.name,
      cricsheet_name: cname,
      cricsheet_registry_id: agg.registryIds.get(cname) || null,
      stats_scope: 'total_ipl',
      verified_stats: {
        total_ipl: totalBlock,
        last_ipl: lastBlock,
      },
      opener_classification: openerClass,
      opening_innings: totalBlock.opening_innings,
      batting_innings: totalBlock.batting_innings,
      opening_pct: totalBlock.opening_pct,
      opening_runs: totalBlock.opening_runs,
      opening_strike_rate: totalBlock.opening_strike_rate,
      source_name: 'cricsheet',
      source_urls: ['https://cricsheet.org/downloads/ipl_json.zip'],
      verification_status: p.role === 'wicketkeeper' ? 'partial' : 'verified',
      verification_notes: p.role === 'wicketkeeper'
        ? 'Stumpings verified exact from Cricsheet. WK catches left null because Cricsheet does not distinguish outfield catches from WK catches without keeper roster tags.'
        : undefined,
      data_cutoff_date: agg.maxDate,
      last_verified_at: new Date().toISOString(),
      scoring_version: '2.0.0',
    })
  }

  return {
    entries,
    summary: {
      total: players.length,
      matched: players.length - unknown,
      unmatched_count: unknown,
      unmatched_players: unmatched,
      primary_openers: primary,
      secondary_openers: secondary,
      qualified_openers_total: primary + secondary,
      non_qualifying_openers: nonQualifying,
      unknown_openers: unknown,
    },
  }
}

function main() {
  const args = parseArgs(process.argv)
  const dirPath = args.dir
  const legendsCsv = args['legends-csv'] || path.resolve(__dirname, '../../supabase/data/ipl_legends_ready_for_supabase.csv')
  const iplCsv = args['ipl-csv'] || null
  const schemaPath = path.resolve(__dirname, '../../supabase/schema.sql')
  const outPath = args.out || path.resolve(__dirname, '../src/data/enrichmentCache.json')

  if (!dirPath || !fs.existsSync(dirPath)) {
    console.error('Usage: node backend/scripts/enrichFromCricsheet.js --dir=/path/to/ipl_json [--legends-csv=...] [--ipl-csv=...] [--out=...]')
    process.exit(1)
  }

  console.log('[cricsheet] Reading match JSONs from:', dirPath)
  const agg = aggregateCricsheetMatches(dirPath)
  console.log(`[cricsheet] Parsed ${agg.matchCount} IPL matches (latest date: ${agg.maxDate}), ${agg.career.size} unique players.`)

  const resolveName = buildNameResolver([...agg.career.keys()])

  // Legends 150-player pool
  const { records: legRecords } = parseCsv(fs.readFileSync(legendsCsv, 'utf8'))
  const legendsPlayers = legRecords.map((r) => ({
    id: r.source_player_id || r.id,
    source_player_id: r.source_player_id || r.id,
    name: r.name,
    role: r.role,
    is_overseas: String(r.is_overseas).toLowerCase() === 'true',
  }))

  // Normal IPL pool (prefer active 235 CSV export if provided; otherwise schema.sql 350 seed labeled clearly)
  let iplPlayers = []
  let iplSourceLabel = 'schema.sql_350_seed_pending_live_235_export'
  if (iplCsv && fs.existsSync(iplCsv)) {
    const { records } = parseCsv(fs.readFileSync(iplCsv, 'utf8'))
    iplPlayers = records.map((r) => ({
      id: r.id || r.source_player_id,
      source_player_id: r.id || r.source_player_id,
      name: r.name,
      role: r.role,
      is_overseas: String(r.is_overseas).toLowerCase() === 'true',
    }))
    iplSourceLabel = path.basename(iplCsv)
  } else {
    iplPlayers = parseIplSchemaSeedPlayers(schemaPath)
  }

  const legResult = buildModeEntries(legendsPlayers, 'ipl_legends', agg, resolveName)
  const iplResult = buildModeEntries(iplPlayers, 'ipl', agg, resolveName)

  const output = {
    source: 'cricsheet',
    attribution: 'Data provided by Cricsheet (https://cricsheet.org) under open data license (ODC-By / CC-BY-4.0). Zero paid APIs used (₹0 cost).',
    cost_inr: 0,
    matches_parsed: agg.matchCount,
    data_cutoff_date: agg.maxDate,
    generated_at: new Date().toISOString(),
    scoring_version: '2.0.0',
    coverage_notes: [
      'Cricsheet IPL archive covers ball-by-ball IPL matches only (not complete lifetime T20 career across all domestic leagues).',
      'Fours, sixes, batting innings, balls faced, bowling average, bowling strike rate, legal balls bowled, runs conceded, 4w/5w hauls, stumpings, and opening records are calculated directly from official IPL deliveries.',
      'Wicketkeeping catches are intentionally left null because Cricsheet does not distinguish outfield catches from wicketkeeper catches without keeper roster metadata.',
      `Normal IPL pool source: ${iplSourceLabel}. Re-run with --ipl-csv=<active_235_export.csv> for exact 235 active production reconciliation.`,
    ],
    summaries: {
      ipl_legends: legResult.summary,
      ipl: iplResult.summary,
    },
    modes: {
      ipl_legends: legResult.entries,
      ipl: iplResult.entries,
    },
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2))
  console.log('[cricsheet] Saved cache:', outPath)
  console.log('[cricsheet] LEGENDS SUMMARY:', JSON.stringify(legResult.summary, null, 2))
  console.log('[cricsheet] NORMAL IPL SUMMARY:', JSON.stringify(iplResult.summary, null, 2))
}

if (require.main === module) {
  main()
}

module.exports = {
  aggregateCricsheetMatches,
  classifyOpener,
  finalizeBlock,
  buildNameResolver,
}
