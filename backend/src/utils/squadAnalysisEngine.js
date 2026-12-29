/**
 * AUCTION ARENA — Shared Deterministic Squad Analysis Engine
 * Supports BOTH 'ipl' (235 players) and 'ipl_legends' (150 players) with
 * completely independent scoring weights and shared Playing XI optimizer,
 * penalty rules, deterministic ranking, and special awards.
 *
 * Strictly zero fabrication: missing stats are NEVER treated as zero,
 * and batting average/strike_rate are NEVER mistaken for bowling stats.
 */

const SPIN_STYLE_RE = /spin|orthodox|chinaman|leg_break|off_break|leg_spin|off_spin|googly|slow/i
const PACE_STYLE_RE = /fast|medium|seam|swing|pace/i

const MODE_SCORING_CONFIG = {
  ipl: {
    id: 'ipl',
    label: 'Indian Premier League',
    componentWeights: {
      last_ipl: 0.45,
      total_ipl: 0.25,
      total_t20: 0.15,
      recent_t20: 0.15,
    },
    teamWeights: {
      playing_xi: 0.60,
      bench: 0.15,
      balance: 0.15,
      budget: 0.05,
      completion: 0.05,
    },
    includeLastIplInScore: true,
    includeCurrentForm: true,
    penalizeInactivity: false,
  },
  ipl_legends: {
    id: 'ipl_legends',
    label: 'Greatest IPL Players',
    componentWeights: {
      total_ipl: 0.75,
      total_t20: 0.25,
      last_ipl: 0,
      recent_t20: 0,
    },
    teamWeights: {
      playing_xi: 0.70,
      bench: 0.15,
      balance: 0.10,
      budget: 0.05,
      completion: 0,
    },
    includeLastIplInScore: false, // Display only
    includeCurrentForm: false,    // Strictly 0%
    penalizeInactivity: false,
  },
}

const ROLE_METRIC_WEIGHTS = {
  batsman: {
    runs: 0.30,
    batting_sr: 0.20,
    batting_avg: 0.15,
    boundaries: 0.15, // fours + sixes
    milestones: 0.10, // 50s + 100s
    highest_score: 0.10,
  },
  bowler: {
    wickets: 0.35,
    economy: 0.25,
    bowling_avg: 0.15,
    bowling_sr: 0.10,
    best_bowling: 0.10,
    wicket_hauls: 0.05, // 4w + 5w hauls
  },
  allrounder: {
    batting: 0.40,
    bowling: 0.40,
    combined: 0.20,
  },
  wicketkeeper: {
    batting: 0.60,
    catches: 0.20,
    stumpings: 0.20,
  },
}

const XI_REQUIREMENTS = {
  size: 11,
  minOpeners: 2,
  minWicketkeepers: 1,
  minBatsmen: 3,
  minBowlers: 3,
  minAllrounders: 2,
  minSpinners: 1,
  minBattingCapable: 5,
  minBowlingOptions: 5,
  maxOverseasDefault: 4,
}

const SCORING_VERSION = '2.0.0'

const PENALTY_RULES = {
  missingSquadPlayer: 2.5,
  missingSquadCap: 18,
  noWicketkeeper: 8,
  missingOpener: 4,
  missingBowler: 3,
  missingBatsman: 3,
  missingAllrounder: 3,
  noSpinner: 5,
  missingBowlingOption: 2,
  structuralCap: 30,
  combinedCap: 30,
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function round2(v) {
  return Math.round(v * 100) / 100
}

function hasNum(val) {
  if (val === undefined || val === null || val === '') return false
  const n = Number(val)
  return Number.isFinite(n)
}

function numOrNull(val) {
  return hasNum(val) ? Number(val) : null
}

function parseHighestScore(raw) {
  if (raw === undefined || raw === null || raw === '') return null
  const m = String(raw).match(/(\d+)/)
  return m ? Number(m[1]) : null
}

function parseBestBowling(raw) {
  if (raw === undefined || raw === null || raw === '') return null
  const m = String(raw).match(/(\d+)\s*\/\s*(\d+)/)
  if (!m) return null
  const wickets = Number(m[1])
  const runs = Number(m[2])
  if (wickets === 0 && runs === 0) return null
  return { wickets, runs, score: wickets * 15 - runs * 0.25 }
}

function getBowlingCategory(player) {
  const style = String(player?.bowling_style || '').trim().toLowerCase()
  if (!style || style === 'none') return 'none'
  if (SPIN_STYLE_RE.test(style)) return 'spin'
  if (PACE_STYLE_RE.test(style)) return 'pace'
  return 'other'
}

function isPrimaryOpener(player) {
  return String(player?.opener_classification || '').toLowerCase() === 'primary'
}

function isDesignatedOpener(player) {
  const cls = String(player?.opener_classification || '').toLowerCase()
  if (cls === 'primary' || cls === 'secondary') return true
  if (cls === 'non_qualifying' || cls === 'unknown') return false
  if (player?.is_opener === true) return true
  const pos = String(player?.batting_position || '').trim().toLowerCase()
  return pos === 'opener' || pos === 'opening' || pos === 'top_order_opener'
}

function hasOpenerMetadata(player) {
  const cls = String(player?.opener_classification || '').toLowerCase()
  if (cls === 'primary' || cls === 'secondary' || cls === 'non_qualifying') return true
  return (player?.is_opener !== undefined && player?.is_opener !== null) ||
    (player?.batting_position !== undefined && player?.batting_position !== null && String(player.batting_position).trim() !== '')
}

function isBowlingOption(player) {
  if (player?.role === 'bowler' || player?.role === 'allrounder') return true
  const cat = getBowlingCategory(player)
  const wkts = numOrNull(player?.stats_total_ipl?.wickets) || 0
  return cat !== 'none' && wkts >= 15
}

function isSpinOption(player) {
  if (player?.role !== 'bowler' && player?.role !== 'allrounder') return false
  return getBowlingCategory(player) === 'spin'
}

function isPaceOption(player) {
  if (player?.role !== 'bowler' && player?.role !== 'allrounder') return false
  return getBowlingCategory(player) === 'pace'
}

function isBattingCapable(player) {
  return ['batsman', 'wicketkeeper', 'allrounder'].includes(player?.role)
}

function normalizeHigherBetter(value, poolValues) {
  if (value === null || poolValues.length === 0) return null
  const min = Math.min(...poolValues)
  const max = Math.max(...poolValues)
  if (max === min) return 70
  return clamp(((value - min) / (max - min)) * 100, 0, 100)
}

function normalizeLowerBetter(value, poolValues) {
  if (value === null || poolValues.length === 0) return null
  const min = Math.min(...poolValues)
  const max = Math.max(...poolValues)
  if (max === min) return 70
  return clamp(((max - value) / (max - min)) * 100, 0, 100)
}

function applySampleConfidence(rawNorm, sample, threshold) {
  if (rawNorm === null) return null
  if (!Number.isFinite(sample) || sample <= 0) return null
  const factor = Math.min(1, sample / threshold)
  // Pull tiny samples smoothly toward neutral 45 instead of letting 1 match = 100
  return clamp(45 + (rawNorm - 45) * factor, 0, 100)
}

function weightedAverageAvailable(entries) {
  const active = entries.filter((e) => e.score !== null && Number.isFinite(e.score) && e.weight > 0)
  if (active.length === 0) return { score: null, usedWeight: 0, redistributedFrom: [] }
  const totalWeight = active.reduce((s, e) => s + e.weight, 0)
  const score = active.reduce((s, e) => s + e.score * (e.weight / totalWeight), 0)
  const missing = entries.filter((e) => e.score === null && e.weight > 0).map((e) => e.key)
  return { score: clamp(score, 0, 100), usedWeight: totalWeight, redistributedFrom: missing }
}

/**
 * Extract verified metrics from a stat block.
 * Never interprets missing keys as zero, and NEVER maps batting average/strike_rate
 * to bowling_average/bowling_strike_rate!
 */
function extractBlockMetrics(block = {}) {
  const b = block && typeof block === 'object' ? block : {}
  const matches = numOrNull(b.matches)
  const runs = numOrNull(b.runs)
  const wickets = numOrNull(b.wickets)
  const batAvg = numOrNull(b.batting_average ?? b.average)
  const batSr = numOrNull(b.batting_strike_rate ?? b.strike_rate)
  const economyRaw = numOrNull(b.economy)
  const economy = economyRaw !== null && economyRaw > 0 ? economyRaw : null
  const bowlAvg = numOrNull(b.bowling_average) // STRICTLY dedicated bowling_average key
  const bowlSr = numOrNull(b.bowling_strike_rate) // STRICTLY dedicated bowling_strike_rate key
  const fours = numOrNull(b.fours)
  const sixes = numOrNull(b.sixes)
  const boundaries = fours !== null || sixes !== null ? (fours || 0) + (sixes || 0) : null
  const fifties = numOrNull(b.fifties)
  const hundreds = numOrNull(b.hundreds)
  const milestones = fifties !== null || hundreds !== null ? (fifties || 0) + (hundreds || 0) * 2.5 : null
  const hs = parseHighestScore(b.highest_score)
  const bb = parseBestBowling(b.best_bowling)
  const fourW = numOrNull(b.four_wicket_hauls)
  const fiveW = numOrNull(b.five_wicket_hauls)
  const hauls = fourW !== null || fiveW !== null ? (fourW || 0) + (fiveW || 0) * 2 : null
  const catches = numOrNull(b.catches ?? b.wk_catches)
  const stumpings = numOrNull(b.stumpings)
  const dismissals = numOrNull(b.dismissals) ?? (catches !== null && stumpings !== null ? catches + stumpings : null)

  return {
    matches, runs, wickets, batAvg, batSr, economy, bowlAvg, bowlSr,
    fours, sixes, boundaries, fifties, hundreds, milestones,
    hs, bb, bbScore: bb ? bb.score : null,
    fourW, fiveW, hauls, catches, stumpings, dismissals,
  }
}

function getBlockKey(scope) {
  if (scope === 'last_ipl') return 'stats_last_ipl'
  if (scope === 'total_t20') return 'stats_total_t20'
  if (scope === 'recent_t20') return 'stats_recent_t20'
  return 'stats_total_ipl'
}

function getSampleThresholds(scope) {
  if (scope === 'last_ipl') return { runsMin: 80, wicketsMin: 5, matchesMin: 6 }
  if (scope === 'recent_t20') return { runsMin: 80, wicketsMin: 5, matchesMin: 5 }
  if (scope === 'total_t20') return { runsMin: 400, wicketsMin: 20, matchesMin: 25 }
  return { runsMin: 250, wicketsMin: 15, matchesMin: 20 }
}

/**
 * Audit missing metadata & stat fields across a player pool (zero fabrication).
 */
function auditPoolMetadata(players = []) {
  const fields = [
    'fours', 'sixes', 'bowling_average', 'bowling_strike_rate',
    'four_wicket_hauls', 'five_wicket_hauls', 'catches', 'stumpings', 'dismissals',
    'is_opener_or_position', 'stats_recent_t20',
  ]
  const missing = {}
  for (const f of fields) missing[f] = 0
  let openerVerifiedCount = 0
  let spinVerifiedCount = 0
  let paceVerifiedCount = 0

  for (const p of players) {
    const ipl = extractBlockMetrics(p.stats_total_ipl)
    if (ipl.fours === null) missing.fours++
    if (ipl.sixes === null) missing.sixes++
    if (ipl.bowlAvg === null) missing.bowling_average++
    if (ipl.bowlSr === null) missing.bowling_strike_rate++
    if (ipl.fourW === null) missing.four_wicket_hauls++
    if (ipl.fiveW === null) missing.five_wicket_hauls++
    if (ipl.catches === null) missing.catches++
    if (ipl.stumpings === null) missing.stumpings++
    if (ipl.dismissals === null) missing.dismissals++
    if (hasOpenerMetadata(p)) openerVerifiedCount++
    else missing.is_opener_or_position++
    if (!p.stats_recent_t20 || Object.keys(p.stats_recent_t20 || {}).length === 0) missing.stats_recent_t20++
    if (isSpinOption(p)) spinVerifiedCount++
    if (isPaceOption(p)) paceVerifiedCount++
  }

  return {
    total_players: players.length,
    opener_metadata_available: openerVerifiedCount > 0,
    opener_verified_count: openerVerifiedCount,
    bowling_style_available: spinVerifiedCount + paceVerifiedCount > 0,
    spin_option_count: spinVerifiedCount,
    pace_option_count: paceVerifiedCount,
    missing_counts: missing,
  }
}

/**
 * Score a single player within a role-specific & scope-specific reference pool.
 */
function scoreBlockForRole(player, scope, rolePools) {
  const m = extractBlockMetrics(player[getBlockKey(scope)])
  const th = getSampleThresholds(scope)
  const pool = rolePools[scope] || {}

  // Empty stat block -> unavailable (never treat missing as 0)
  const hasAnyCore = m.runs !== null || m.wickets !== null || m.matches !== null
  if (!hasAnyCore || (m.matches === 0 && !m.runs && !m.wickets)) {
    return { score: null, battingScore: null, bowlingScore: null, missingMetrics: ['all'] }
  }

  const batW = ROLE_METRIC_WEIGHTS.batsman
  const batEntries = [
    { key: 'runs', weight: batW.runs, score: normalizeHigherBetter(m.runs, pool.runs || []) },
    {
      key: 'batting_sr',
      weight: batW.batting_sr,
      score: m.runs !== null && m.runs > 0
        ? applySampleConfidence(normalizeHigherBetter(m.batSr, pool.batSr || []), m.runs, th.runsMin)
        : null,
    },
    {
      key: 'batting_avg',
      weight: batW.batting_avg,
      score: m.runs !== null && m.runs > 0
        ? applySampleConfidence(normalizeHigherBetter(m.batAvg, pool.batAvg || []), m.runs, th.runsMin)
        : null,
    },
    { key: 'boundaries', weight: batW.boundaries, score: normalizeHigherBetter(m.boundaries, pool.boundaries || []) },
    { key: 'milestones', weight: batW.milestones, score: normalizeHigherBetter(m.milestones, pool.milestones || []) },
    { key: 'highest_score', weight: batW.highest_score, score: normalizeHigherBetter(m.hs, pool.hs || []) },
  ]
  const batRes = weightedAverageAvailable(batEntries)

  const bowlW = ROLE_METRIC_WEIGHTS.bowler
  const bowlEntries = [
    { key: 'wickets', weight: bowlW.wickets, score: normalizeHigherBetter(m.wickets, pool.wickets || []) },
    {
      key: 'economy',
      weight: bowlW.economy,
      score: m.wickets !== null && m.wickets > 0
        ? applySampleConfidence(normalizeLowerBetter(m.economy, pool.economy || []), m.wickets, th.wicketsMin)
        : null,
    },
    {
      key: 'bowling_avg',
      weight: bowlW.bowling_avg,
      score: m.bowlAvg !== null && m.wickets !== null && m.wickets > 0
        ? applySampleConfidence(normalizeLowerBetter(m.bowlAvg, pool.bowlAvg || []), m.wickets, th.wicketsMin)
        : null,
    },
    {
      key: 'bowling_sr',
      weight: bowlW.bowling_sr,
      score: m.bowlSr !== null && m.wickets !== null && m.wickets > 0
        ? applySampleConfidence(normalizeLowerBetter(m.bowlSr, pool.bowlSr || []), m.wickets, th.wicketsMin)
        : null,
    },
    { key: 'best_bowling', weight: bowlW.best_bowling, score: normalizeHigherBetter(m.bbScore, pool.bbScore || []) },
    { key: 'wicket_hauls', weight: bowlW.wicket_hauls, score: normalizeHigherBetter(m.hauls, pool.hauls || []) },
  ]
  const bowlRes = weightedAverageAvailable(bowlEntries)

  if (player.role === 'batsman') {
    return {
      score: batRes.score,
      battingScore: batRes.score,
      bowlingScore: bowlRes.score,
      missingMetrics: batRes.redistributedFrom,
    }
  }

  if (player.role === 'bowler') {
    return {
      score: bowlRes.score,
      battingScore: batRes.score,
      bowlingScore: bowlRes.score,
      missingMetrics: bowlRes.redistributedFrom,
    }
  }

  if (player.role === 'wicketkeeper') {
    const wkW = ROLE_METRIC_WEIGHTS.wicketkeeper
    const wkRes = weightedAverageAvailable([
      { key: 'batting', weight: wkW.batting, score: batRes.score },
      { key: 'catches', weight: wkW.catches, score: normalizeHigherBetter(m.catches, pool.catches || []) },
      { key: 'stumpings', weight: wkW.stumpings, score: normalizeHigherBetter(m.stumpings, pool.stumpings || []) },
    ])
    return {
      score: wkRes.score,
      battingScore: batRes.score,
      bowlingScore: bowlRes.score,
      missingMetrics: [...new Set([...batRes.redistributedFrom, ...wkRes.redistributedFrom])],
    }
  }

  // All-rounder: 40% batting + 40% bowling + 20% combined balance/impact
  const bScore = batRes.score
  const wScore = bowlRes.score
  const combined = bScore !== null && wScore !== null
    ? clamp((bScore + wScore) / 2 + Math.min(bScore, wScore) * 0.15, 0, 100)
    : null
  const arW = ROLE_METRIC_WEIGHTS.allrounder
  const arRes = weightedAverageAvailable([
    { key: 'batting', weight: arW.batting, score: bScore },
    { key: 'bowling', weight: arW.bowling, score: wScore },
    { key: 'combined', weight: arW.combined, score: combined },
  ])
  return {
    score: arRes.score,
    battingScore: bScore,
    bowlingScore: wScore,
    missingMetrics: [...new Set([...batRes.redistributedFrom, ...bowlRes.redistributedFrom])],
  }
}

/**
 * Build role-specific metric distributions so players are ALWAYS normalized
 * against peers of the same role in the same auction dataset.
 */
function buildRolePools(players = []) {
  const scopes = ['last_ipl', 'total_ipl', 'total_t20', 'recent_t20']
  const byRole = {}

  for (const p of players) {
    const role = p.role || 'batsman'
    if (!byRole[role]) byRole[role] = {}
    for (const scope of scopes) {
      if (!byRole[role][scope]) {
        byRole[role][scope] = {
          runs: [], batSr: [], batAvg: [], boundaries: [], milestones: [], hs: [],
          wickets: [], economy: [], bowlAvg: [], bowlSr: [], bbScore: [], hauls: [],
          catches: [], stumpings: [],
        }
      }
      const bucket = byRole[role][scope]
      const m = extractBlockMetrics(p[getBlockKey(scope)])
      const th = getSampleThresholds(scope)
      if (m.runs !== null) bucket.runs.push(m.runs)
      if (m.batSr !== null && (m.runs || 0) >= th.runsMin * 0.4) bucket.batSr.push(m.batSr)
      if (m.batAvg !== null && (m.runs || 0) >= th.runsMin * 0.4) bucket.batAvg.push(m.batAvg)
      if (m.boundaries !== null) bucket.boundaries.push(m.boundaries)
      if (m.milestones !== null) bucket.milestones.push(m.milestones)
      if (m.hs !== null) bucket.hs.push(m.hs)
      if (m.wickets !== null) bucket.wickets.push(m.wickets)
      if (m.economy !== null && (m.wickets || 0) >= Math.max(1, th.wicketsMin * 0.25)) bucket.economy.push(m.economy)
      if (m.bowlAvg !== null && (m.wickets || 0) >= Math.max(1, th.wicketsMin * 0.25)) bucket.bowlAvg.push(m.bowlAvg)
      if (m.bowlSr !== null && (m.wickets || 0) >= Math.max(1, th.wicketsMin * 0.25)) bucket.bowlSr.push(m.bowlSr)
      if (m.bbScore !== null) bucket.bbScore.push(m.bbScore)
      if (m.hauls !== null) bucket.hauls.push(m.hauls)
      if (m.catches !== null) bucket.catches.push(m.catches)
      if (m.stumpings !== null) bucket.stumpings.push(m.stumpings)
    }
  }
  return byRole
}

function scoreAllPlayers(players = [], sport = 'ipl') {
  const config = MODE_SCORING_CONFIG[sport] || MODE_SCORING_CONFIG.ipl
  const rolePools = buildRolePools(players)
  const w = config.componentWeights

  return players.map((p) => {
    const poolsForRole = rolePools[p.role || 'batsman'] || {}
    const lastIpl = scoreBlockForRole(p, 'last_ipl', poolsForRole)
    const totalIpl = scoreBlockForRole(p, 'total_ipl', poolsForRole)
    const totalT20 = scoreBlockForRole(p, 'total_t20', poolsForRole)
    const recentT20 = config.includeCurrentForm
      ? scoreBlockForRole(p, 'recent_t20', poolsForRole)
      : { score: null, battingScore: null, bowlingScore: null, missingMetrics: [] }

    // Redistribute missing component weights proportionately (never penalize retired/missing recent data)
    const compRes = weightedAverageAvailable([
      { key: 'last_ipl', weight: w.last_ipl, score: lastIpl.score },
      { key: 'total_ipl', weight: w.total_ipl, score: totalIpl.score },
      { key: 'total_t20', weight: w.total_t20, score: totalT20.score },
      { key: 'recent_t20', weight: w.recent_t20, score: recentT20.score },
    ])

    const finalScore = compRes.score !== null ? clamp(compRes.score, 0, 100) : 45
    const batRes = weightedAverageAvailable([
      { key: 'last_ipl', weight: w.last_ipl, score: lastIpl.battingScore },
      { key: 'total_ipl', weight: w.total_ipl, score: totalIpl.battingScore },
      { key: 'total_t20', weight: w.total_t20, score: totalT20.battingScore },
      { key: 'recent_t20', weight: w.recent_t20, score: recentT20.battingScore },
    ])
    const bowlRes = weightedAverageAvailable([
      { key: 'last_ipl', weight: w.last_ipl, score: lastIpl.bowlingScore },
      { key: 'total_ipl', weight: w.total_ipl, score: totalIpl.bowlingScore },
      { key: 'total_t20', weight: w.total_t20, score: totalT20.bowlingScore },
      { key: 'recent_t20', weight: w.recent_t20, score: recentT20.bowlingScore },
    ])

    const iplMetrics = extractBlockMetrics(p.stats_total_ipl)
    const lastMetrics = extractBlockMetrics(p.stats_last_ipl)
    const t20Metrics = extractBlockMetrics(p.stats_total_t20)

    return {
      ...p,
      player_score: round2(finalScore),
      batting_score: batRes.score !== null ? round2(batRes.score) : 0,
      bowling_score: bowlRes.score !== null ? round2(bowlRes.score) : 0,
      component_scores: {
        last_ipl: lastIpl.score !== null ? round2(lastIpl.score) : null,
        total_ipl: totalIpl.score !== null ? round2(totalIpl.score) : null,
        total_t20: totalT20.score !== null ? round2(totalT20.score) : null,
        recent_t20: recentT20.score !== null ? round2(recentT20.score) : null,
      },
      redistributed_components: compRes.redistributedFrom,
      missing_metrics: [...new Set([
        ...(lastIpl.missingMetrics || []),
        ...(totalIpl.missingMetrics || []),
        ...(totalT20.missingMetrics || []),
      ])].filter((k) => k !== 'all'),
      bowling_category: getBowlingCategory(p),
      opener_classification: p.opener_classification || (p.is_opener === true ? 'primary' : p.is_opener === false ? 'non_qualifying' : 'unknown'),
      is_primary_opener: isPrimaryOpener(p),
      is_verified_opener: isDesignatedOpener(p),
      is_opener_verified_meta: hasOpenerMetadata(p),
      is_bowling_option: isBowlingOption(p),
      is_spin_option: isSpinOption(p),
      is_pace_option: isPaceOption(p),
      is_batting_capable: isBattingCapable(p),
      _metrics: { ipl: iplMetrics, last: lastMetrics, t20: t20Metrics },
    }
  })
}

function evaluateXIConstraints(xi = [], { maxOverseas = 4, openerMetadataAvailable = false } = {}) {
  const counts = {
    total: xi.length,
    overseas: xi.filter((p) => p.is_overseas).length,
    wicketkeepers: xi.filter((p) => p.role === 'wicketkeeper').length,
    openers: xi.filter((p) => p.is_verified_opener).length,
    batsmen: xi.filter((p) => p.role === 'batsman').length,
    bowlers: xi.filter((p) => p.role === 'bowler').length,
    allrounders: xi.filter((p) => p.role === 'allrounder').length,
    spinners: xi.filter((p) => p.is_spin_option).length,
    pacers: xi.filter((p) => p.is_pace_option).length,
    battingCapable: xi.filter((p) => p.is_batting_capable).length,
    bowlingOptions: xi.filter((p) => p.is_bowling_option).length,
  }

  const deficiencies = []
  let deficitCost = 0

  if (counts.total < XI_REQUIREMENTS.size) {
    deficiencies.push({ key: 'incomplete_xi', label: `Only ${counts.total}/${XI_REQUIREMENTS.size} players available for XI`, missing: XI_REQUIREMENTS.size - counts.total, penalty: 0 })
    deficitCost += (XI_REQUIREMENTS.size - counts.total) * 100
  }
  if (counts.overseas > maxOverseas) {
    deficiencies.push({ key: 'overseas_xi', label: `Too many overseas players in XI (${counts.overseas}/${maxOverseas})`, missing: counts.overseas - maxOverseas, penalty: 0 })
    deficitCost += (counts.overseas - maxOverseas) * 120
  }

  const wkMissing = Math.max(0, XI_REQUIREMENTS.minWicketkeepers - counts.wicketkeepers)
  if (wkMissing > 0) {
    deficiencies.push({ key: 'no_wicketkeeper', label: 'No wicketkeeper', missing: wkMissing, penalty: PENALTY_RULES.noWicketkeeper })
    deficitCost += wkMissing * PENALTY_RULES.noWicketkeeper
  }

  // Only enforce & penalize opener count when verified opener metadata exists
  const openerMissing = openerMetadataAvailable ? Math.max(0, XI_REQUIREMENTS.minOpeners - counts.openers) : 0
  if (openerMissing > 0) {
    deficiencies.push({ key: 'missing_opener', label: `Missing ${openerMissing} opener(s)`, missing: openerMissing, penalty: openerMissing * PENALTY_RULES.missingOpener })
    deficitCost += openerMissing * PENALTY_RULES.missingOpener
  }

  const batMissing = Math.max(0, XI_REQUIREMENTS.minBatsmen - counts.batsmen)
  if (batMissing > 0) {
    deficiencies.push({ key: 'missing_batsman', label: `Missing ${batMissing} specialist batsman/batsmen`, missing: batMissing, penalty: batMissing * PENALTY_RULES.missingBatsman })
    deficitCost += batMissing * PENALTY_RULES.missingBatsman
  }

  const bowlMissing = Math.max(0, XI_REQUIREMENTS.minBowlers - counts.bowlers)
  if (bowlMissing > 0) {
    deficiencies.push({ key: 'missing_bowler', label: `Missing ${bowlMissing} specialist bowler(s)`, missing: bowlMissing, penalty: bowlMissing * PENALTY_RULES.missingBowler })
    deficitCost += bowlMissing * PENALTY_RULES.missingBowler
  }

  const arMissing = Math.max(0, XI_REQUIREMENTS.minAllrounders - counts.allrounders)
  if (arMissing > 0) {
    deficiencies.push({ key: 'missing_allrounder', label: `Missing ${arMissing} all-rounder(s)`, missing: arMissing, penalty: arMissing * PENALTY_RULES.missingAllrounder })
    deficitCost += arMissing * PENALTY_RULES.missingAllrounder
  }

  const spinMissing = Math.max(0, XI_REQUIREMENTS.minSpinners - counts.spinners)
  if (spinMissing > 0) {
    deficiencies.push({ key: 'no_spinner', label: 'No verified spin bowling option', missing: spinMissing, penalty: PENALTY_RULES.noSpinner })
    deficitCost += spinMissing * PENALTY_RULES.noSpinner
  }

  // Avoid double-penalizing the exact same missing bowler/all-rounder slots
  const alreadyPenalizedBowling = bowlMissing + arMissing
  const rawBowlOptionMissing = Math.max(0, XI_REQUIREMENTS.minBowlingOptions - counts.bowlingOptions)
  const netBowlOptionMissing = Math.max(0, rawBowlOptionMissing - alreadyPenalizedBowling)
  if (netBowlOptionMissing > 0) {
    deficiencies.push({ key: 'missing_bowling_option', label: `Missing ${netBowlOptionMissing} bowling option(s)`, missing: netBowlOptionMissing, penalty: netBowlOptionMissing * PENALTY_RULES.missingBowlingOption })
    deficitCost += netBowlOptionMissing * PENALTY_RULES.missingBowlingOption
  }

  const rawStructuralPenalty = deficiencies.reduce((sum, d) => sum + (d.penalty || 0), 0)
  const structuralPenalty = clamp(rawStructuralPenalty, 0, PENALTY_RULES.structuralCap)
  const unverifiedChecks = openerMetadataAvailable ? [] : ['openers']
  const unverifiedNotes = openerMetadataAvailable
    ? []
    : ['Opener compliance unverified — opener metadata unavailable in dataset (not penalized)']

  let complianceStatus = 'valid'
  if (counts.total < XI_REQUIREMENTS.size) complianceStatus = 'incomplete'
  else if (deficiencies.length > 0) complianceStatus = 'invalid'
  else if (unverifiedChecks.length > 0) complianceStatus = 'unverified'

  return {
    counts,
    isValid: complianceStatus === 'valid',
    complianceStatus,
    deficiencies,
    unverifiedChecks,
    unverifiedNotes,
    deficitCost,
    rawStructuralPenalty,
    structuralCapApplied: rawStructuralPenalty > PENALTY_RULES.structuralCap,
    structuralPenalty,
  }
}

function orderPlayingXIBattingOrder(xi = []) {
  const rank = (p) => {
    if (p.is_verified_opener) return 0
    if (p.role === 'batsman') return 1
    if (p.role === 'wicketkeeper') return 2
    if (p.role === 'allrounder') return 3
    return 4
  }
  return [...xi].sort((a, b) => {
    const ra = rank(a), rb = rank(b)
    if (ra !== rb) return ra - rb
    return b.batting_score - a.batting_score || b.player_score - a.player_score
  })
}

/**
 * Deterministic constrained optimizer for Best Playing XI.
 * Prefers highest player_score sum among fully valid XIs (<= maxOverseas, WK,
 * openers if verified, 3 bat, 3 bowl, 2 ar, 1 spinner, 5 bat-capable, 5 bowl options).
 */
function selectBestPlayingXI(squadPlayers = [], { maxOverseas = 4, openerMetadataAvailable = false } = {}) {
  const effectiveOverseasCap = Math.min(XI_REQUIREMENTS.maxOverseasDefault, Math.max(0, Number(maxOverseas ?? XI_REQUIREMENTS.maxOverseasDefault)))
  // Deduplicate defensively
  const seen = new Set()
  const unique = squadPlayers.filter((p) => {
    const key = String(p.id || p.name || '').toLowerCase()
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })

  if (unique.length <= XI_REQUIREMENTS.size) {
    const ordered = orderPlayingXIBattingOrder(unique)
    const evalRes = evaluateXIConstraints(ordered, { maxOverseas: effectiveOverseasCap, openerMetadataAvailable })
    const avgScore = ordered.length > 0 ? ordered.reduce((s, p) => s + p.player_score, 0) / XI_REQUIREMENTS.size : 0
    return {
      xi: ordered,
      bench: [],
      score: round2(clamp(avgScore, 0, 100)),
      ...evalRes,
    }
  }

  // Sort deterministically by player_score desc, then name
  const sorted = [...unique].sort((a, b) => b.player_score - a.player_score || String(a.name).localeCompare(String(b.name)))

  // Greedy seed respecting overseas cap + role minimums first
  const selected = []
  const used = new Set()
  const canAdd = (p) => !used.has(p) && (!p.is_overseas || selected.filter((x) => x.is_overseas).length < effectiveOverseasCap)
  const addFirstMatching = (predicate, need) => {
    for (let i = 0; i < sorted.length && need > 0; i++) {
      const p = sorted[i]
      if (canAdd(p) && predicate(p)) {
        selected.push(p); used.add(p); need--
      }
    }
  }

  if (openerMetadataAvailable) {
    // Prioritize primary openers (>=10 inn & >=25%), allow secondary openers as backup options
    addFirstMatching((p) => p.is_primary_opener, XI_REQUIREMENTS.minOpeners)
    addFirstMatching((p) => p.is_verified_opener, Math.max(0, XI_REQUIREMENTS.minOpeners - selected.filter((p) => p.is_verified_opener).length))
  }
  addFirstMatching((p) => p.role === 'wicketkeeper', XI_REQUIREMENTS.minWicketkeepers)
  addFirstMatching((p) => p.is_spin_option, XI_REQUIREMENTS.minSpinners)
  addFirstMatching((p) => p.role === 'batsman', Math.max(0, XI_REQUIREMENTS.minBatsmen - selected.filter((p) => p.role === 'batsman').length))
  addFirstMatching((p) => p.role === 'bowler', Math.max(0, XI_REQUIREMENTS.minBowlers - selected.filter((p) => p.role === 'bowler').length))
  addFirstMatching((p) => p.role === 'allrounder', Math.max(0, XI_REQUIREMENTS.minAllrounders - selected.filter((p) => p.role === 'allrounder').length))
  addFirstMatching(() => true, Math.max(0, XI_REQUIREMENTS.size - selected.length))
  // If overseas cap prevented reaching 11, fill remaining carefully (still prefer domestic first)
  for (const p of sorted) {
    if (selected.length >= XI_REQUIREMENTS.size) break
    if (!used.has(p) && !p.is_overseas) { selected.push(p); used.add(p) }
  }
  for (const p of sorted) {
    if (selected.length >= XI_REQUIREMENTS.size) break
    if (!used.has(p)) { selected.push(p); used.add(p) }
  }

  const objective = (cand) => {
    const ev = evaluateXIConstraints(cand, { maxOverseas: effectiveOverseasCap, openerMetadataAvailable })
    const rawAvg = cand.reduce((s, p) => s + p.player_score, 0) / XI_REQUIREMENTS.size
    const primaryOpenerBonus = cand.filter((p) => p.is_primary_opener).length * 0.15
    return rawAvg + primaryOpenerBonus - ev.deficitCost * 3
  }

  // Deterministic 1-swap local search to reach optimal constrained XI
  let current = [...selected]
  let currentObj = objective(current)
  let improved = true
  let guard = 0
  while (improved && guard < 40) {
    improved = false
    guard++
    const inSet = new Set(current)
    const outside = sorted.filter((p) => !inSet.has(p))
    let bestSwap = null
    let bestObj = currentObj

    for (let i = 0; i < current.length; i++) {
      for (let j = 0; j < outside.length; j++) {
        const trial = [...current]
        trial[i] = outside[j]
        const obj = objective(trial)
        if (obj > bestObj + 1e-6) {
          bestObj = obj
          bestSwap = trial
        }
      }
    }
    if (bestSwap) {
      current = bestSwap
      currentObj = bestObj
      improved = true
    }
  }

  const ordered = orderPlayingXIBattingOrder(current)
  const xiSet = new Set(ordered)
  const bench = sorted.filter((p) => !xiSet.has(p))
  const evalRes = evaluateXIConstraints(ordered, { maxOverseas: effectiveOverseasCap, openerMetadataAvailable })
  const xiAvg = ordered.reduce((s, p) => s + p.player_score, 0) / XI_REQUIREMENTS.size

  return {
    xi: ordered,
    bench,
    score: round2(clamp(xiAvg, 0, 100)),
    ...evalRes,
  }
}

function computeBenchStrength(bench = [], squadLimit = 15) {
  const backupSlots = Math.max(0, squadLimit - XI_REQUIREMENTS.size)
  if (backupSlots === 0) return bench.length > 0 ? round2(clamp(bench.reduce((s, p) => s + p.player_score, 0) / bench.length, 0, 100)) : 60
  if (bench.length === 0) return 0
  const avgBench = bench.reduce((s, p) => s + p.player_score, 0) / bench.length
  const fillRatio = Math.min(1, bench.length / backupSlots)
  const hasBatBackup = bench.some((p) => p.role === 'batsman' || p.role === 'allrounder') ? 1 : 0
  const hasBowlBackup = bench.some((p) => p.role === 'bowler' || p.role === 'allrounder') ? 1 : 0
  const hasWkBackup = bench.some((p) => p.role === 'wicketkeeper') ? 1 : 0
  const hasSpinBackup = bench.some((p) => p.is_spin_option) ? 1 : 0
  const roleVariety = ((hasBatBackup + hasBowlBackup + hasWkBackup + hasSpinBackup) / 4) * 100
  return round2(clamp(avgBench * 0.55 + roleVariety * 0.25 + fillRatio * 100 * 0.20, 0, 100))
}

function computeSquadBalance(players = [], xiEval) {
  if (players.length === 0) return 0
  const xiRoles = xiEval.counts
  const batOk = Math.min(1, xiRoles.batsmen / XI_REQUIREMENTS.minBatsmen)
  const bowlOk = Math.min(1, xiRoles.bowlers / XI_REQUIREMENTS.minBowlers)
  const arOk = Math.min(1, xiRoles.allrounders / XI_REQUIREMENTS.minAllrounders)
  const wkOk = Math.min(1, xiRoles.wicketkeepers / XI_REQUIREMENTS.minWicketkeepers)
  const spinOk = Math.min(1, xiRoles.spinners / XI_REQUIREMENTS.minSpinners)
  const paceOk = Math.min(1, xiRoles.pacers / 1)
  return round2(clamp(((batOk + bowlOk + arOk + wkOk + spinOk + paceOk) / 6) * 100, 0, 100))
}

function computeBudgetEfficiency(players = []) {
  const paid = players.filter((p) => numOrNull(p.price_paid) !== null && Number(p.price_paid) > 0)
  if (paid.length === 0) return 50
  const totalPrice = paid.reduce((s, p) => s + Number(p.price_paid), 0)
  const weightedScore = paid.reduce((s, p) => s + p.player_score * Number(p.price_paid), 0) / totalPrice
  // Neutral around value/price — does not reward overspending or hoarding cash
  return round2(clamp(weightedScore, 0, 100))
}

function computeSpecialAwards(rankedTeams = [], allScoredPlayers = [], openerMetadataAvailable = false) {
  const withTeam = rankedTeams.flatMap((t) =>
    t.scored_players.map((p) => ({ ...p, team_name: t.team_name }))
  )

  const pickMax = (list, fn, minSampleFn = () => true, fmt = (v) => String(v)) => {
    const eligible = list.filter((p) => minSampleFn(p) && hasNum(fn(p)))
    if (eligible.length === 0) return null
    eligible.sort((a, b) => Number(fn(b)) - Number(fn(a)) || String(a.name).localeCompare(String(b.name)))
    const w = eligible[0]
    return { player_name: w.name, team_name: w.team_name, is_overseas: Boolean(w.is_overseas), value: round2(Number(fn(w))), display: fmt(round2(Number(fn(w)))) }
  }
  const pickMin = (list, fn, minSampleFn = () => true, fmt = (v) => String(v)) => {
    const eligible = list.filter((p) => minSampleFn(p) && hasNum(fn(p)) && Number(fn(p)) > 0)
    if (eligible.length === 0) return null
    eligible.sort((a, b) => Number(fn(a)) - Number(fn(b)) || String(a.name).localeCompare(String(b.name)))
    const w = eligible[0]
    return { player_name: w.name, team_name: w.team_name, is_overseas: Boolean(w.is_overseas), value: round2(Number(fn(w))), display: fmt(round2(Number(fn(w)))) }
  }

  const teamAward = (key, title, sorted, valFn, fmt) => {
    if (!sorted.length) return { key, title, status: 'unavailable', winner: null, reason: 'No teams available.' }
    const w = sorted[0]
    return { key, title, status: 'awarded', winner: { team_name: w.team_name, owner: w.owner, value: round2(valFn(w)), display: fmt(round2(valFn(w))) } }
  }
  const playerAward = (key, title, winner, unavailableReason) =>
    winner
      ? { key, title, status: 'awarded', winner }
      : { key, title, status: 'unavailable', winner: null, reason: unavailableReason }

  const dreamXI = selectBestPlayingXI(withTeam, { maxOverseas: 4, openerMetadataAvailable }).xi.map((p) => ({
    id: p.id || null,
    name: p.name,
    team_name: p.team_name,
    role: p.role,
    is_overseas: Boolean(p.is_overseas),
    photo_url: p.photo_url || null,
    score: p.player_score,
  }))

  const batAvgByTeam = [...rankedTeams].sort((a, b) => b.unit_scores.batting - a.unit_scores.batting)
  const bowlAvgByTeam = [...rankedTeams].sort((a, b) => b.unit_scores.bowling - a.unit_scores.bowling)
  const spinByTeam = [...rankedTeams].sort((a, b) => b.unit_scores.spin - a.unit_scores.spin)
  const paceByTeam = [...rankedTeams].sort((a, b) => b.unit_scores.pace - a.unit_scores.pace)
  const arByTeam = [...rankedTeams].sort((a, b) => b.unit_scores.allrounder - a.unit_scores.allrounder)
  const benchByTeam = [...rankedTeams].sort((a, b) => b.breakdown.bench_strength - a.breakdown.bench_strength)
  const balanceByTeam = [...rankedTeams].sort((a, b) => b.breakdown.squad_balance - a.breakdown.squad_balance)

  const openers = openerMetadataAvailable ? withTeam.filter((p) => p.is_verified_opener).sort((a, b) => b.batting_score - a.batting_score) : []
  const bestOpeningPair = openers.length >= 2
    ? { player_name: `${openers[0].name} & ${openers[1].name}`, team_name: `${openers[0].team_name} / ${openers[1].team_name}`, value: round2((openers[0].batting_score + openers[1].batting_score) / 2), display: `${round2((openers[0].batting_score + openers[1].batting_score) / 2)} avg` }
    : null

  const withPrice = withTeam.filter((p) => Number(p.price_paid) > 0)
  const steal = pickMax(withPrice, (p) => p.player_score / (Number(p.price_paid) / 100), () => true, (v) => `${v} pts/Cr`)
  const overpay = pickMin(withPrice, (p) => p.player_score / (Number(p.price_paid) / 100), () => true, (v) => `${v} pts/Cr`)

  const goldenGlovesWinner =
    pickMax(withTeam.filter((p) => p.role === 'wicketkeeper'), (p) => p._metrics.ipl.dismissals, () => true, (v) => `${v} dismissals`) ||
    pickMax(withTeam.filter((p) => p.role === 'wicketkeeper'), (p) => p._metrics.ipl.stumpings, () => true, (v) => `${v} stumpings (catches N/A)`)

  const peakMatchWinner = pickMax(
    withTeam,
    (p) => {
      const hs = p._metrics.ipl.hs || 0
      const bb = p._metrics.ipl.bbScore || 0
      const val = Math.max(hs, bb * 1.15)
      return val > 0 ? val : null
    },
    () => true,
    (v) => `${v} peak pts`
  )

  return [
    teamAward('auction_champion', 'Auction Champion', rankedTeams, (t) => t.overall_score, (v) => `${v}/100`),
    teamAward('best_playing_xi', 'Best Playing XI', [...rankedTeams].sort((a, b) => b.breakdown.playing_xi - a.breakdown.playing_xi), (t) => t.breakdown.playing_xi, (v) => `${v}/100`),
    { key: 'dream_playing_xi', title: 'Dream Playing XI', status: dreamXI.length ? 'awarded' : 'unavailable', players: dreamXI, reason: dreamXI.length ? undefined : 'No players purchased.' },
    playerAward('best_opening_pair', 'Best Opening Pair', bestOpeningPair, 'Opener metadata unavailable in dataset.'),
    teamAward('powerhouse_batting', 'Powerhouse Batting', batAvgByTeam, (t) => t.unit_scores.batting, (v) => `${v}/100`),
    teamAward('bowling_dominance', 'Bowling Dominance', bowlAvgByTeam, (t) => t.unit_scores.bowling, (v) => `${v}/100`),
    teamAward('spin_kings', 'Spin Kings', spinByTeam, (t) => t.unit_scores.spin, (v) => `${v}/100`),
    teamAward('pace_attack_kings', 'Pace Attack Kings', paceByTeam, (t) => t.unit_scores.pace, (v) => `${v}/100`),
    teamAward('allrounder_dominance', 'All-Rounder Dominance', arByTeam, (t) => t.unit_scores.allrounder, (v) => `${v}/100`),
    playerAward('golden_gloves', 'Golden Gloves', goldenGlovesWinner, 'Wicketkeeping catches/stumpings not present in dataset.'),
    playerAward('orange_cap_legacy', 'Orange Cap Legacy', pickMax(withTeam, (p) => p._metrics.ipl.runs, () => true, (v) => `${v} runs`), 'No IPL runs data.'),
    playerAward('purple_cap_legacy', 'Purple Cap Legacy', pickMax(withTeam, (p) => p._metrics.ipl.wickets, () => true, (v) => `${v} wkts`), 'No IPL wickets data.'),
    playerAward('six_machine', 'Six Machine', pickMax(withTeam, (p) => p._metrics.ipl.sixes, () => true, (v) => `${v} sixes`), 'Sixes data not present in dataset.'),
    playerAward('boundary_king', 'Boundary King', pickMax(withTeam, (p) => p._metrics.ipl.boundaries, () => true, (v) => `${v} boundaries`), 'Fours/sixes data not present in dataset.'),
    playerAward('strike_rate_king', 'Strike Rate King', pickMax(withTeam, (p) => p._metrics.ipl.batSr, (p) => (p._metrics.ipl.runs || 0) >= 250, (v) => `${v} SR`), 'No qualified batter (min 250 IPL runs).'),
    playerAward('economy_king', 'Economy King', pickMin(withTeam, (p) => p._metrics.ipl.economy, (p) => (p._metrics.ipl.wickets || 0) >= 20, (v) => `${v} Eco`), 'No qualified bowler (min 20 IPL wickets).'),
    playerAward('peak_match_winner', 'Peak Match Winner', peakMatchWinner, 'No peak batting/bowling records available.'),
    playerAward('best_indian_player', 'Best Indian Player', pickMax(withTeam.filter((p) => !p.is_overseas), (p) => p.player_score, () => true, (v) => `${v}/100`), 'No Indian players available.'),
    playerAward('best_overseas_player', 'Best Overseas Player', pickMax(withTeam.filter((p) => p.is_overseas), (p) => p.player_score, () => true, (v) => `${v}/100`), 'No overseas players available.'),
    playerAward('steal_of_auction', 'Steal of the Auction', steal, 'No purchase prices recorded.'),
    playerAward('biggest_overpay', 'Biggest Overpay', overpay, 'No purchase prices recorded.'),
    playerAward('auction_mvp', 'Auction MVP', pickMax(withTeam, (p) => p.player_score, () => true, (v) => `${v}/100`), 'No players available.'),
    teamAward('best_bench_strength', 'Best Bench Strength', benchByTeam, (t) => t.breakdown.bench_strength, (v) => `${v}/100`),
    teamAward('most_balanced_squad', 'Most Balanced Squad', balanceByTeam, (t) => t.breakdown.squad_balance, (v) => `${v}/100`),
  ]
}

function finishLabel(rankIndex, total) {
  if (rankIndex === 0) return 'Top 2'
  if (rankIndex <= Math.max(1, Math.floor(total * 0.35))) return 'Playoffs'
  if (rankIndex < Math.floor(total * 0.7)) return 'Top Half'
  if (rankIndex === total - 1) return 'Last Place'
  return 'Bottom Half'
}

/**
 * Main deterministic analysis builder for BOTH 'ipl' and 'ipl_legends'.
 */
function buildDeterministicAnalysis(room, squads = [], referencePool = null) {
  const sport = room?.sport === 'ipl_legends' ? 'ipl_legends' : 'ipl'
  const config = MODE_SCORING_CONFIG[sport]
  const squadLimit = Number(room?.squad_limit) || (sport === 'ipl_legends' ? 15 : 25)
  const roomMaxOverseas = Number(room?.max_overseas) || (sport === 'ipl_legends' ? 5 : 8)

  const allPickedPlayers = squads.flatMap((sq) => sq.players || [])
  const poolForNormalization = Array.isArray(referencePool) && referencePool.length > 0 ? referencePool : allPickedPlayers
  const metadataAudit = auditPoolMetadata(poolForNormalization)
  const scoredPool = scoreAllPlayers(poolForNormalization, sport)
  const scoreByKey = new Map()
  for (const sp of scoredPool) {
    const key = String(sp.id || `${sp.name}:${sp.role}`).toLowerCase()
    scoreByKey.set(key, sp)
  }

  const teamResults = squads.map((sq) => {
    const teamScoredPlayers = (sq.players || []).map((p) => {
      const key = String(p.id || `${p.name}:${p.role}`).toLowerCase()
      const ref = scoreByKey.get(key)
      return ref ? { ...ref, price_paid: p.price_paid } : { ...scoreAllPlayers([p], sport)[0], price_paid: p.price_paid }
    })

    const xiResult = selectBestPlayingXI(teamScoredPlayers, {
      maxOverseas: roomMaxOverseas,
      openerMetadataAvailable: metadataAudit.opener_metadata_available,
    })
    const benchStrength = computeBenchStrength(xiResult.bench, squadLimit)
    const squadBalance = computeSquadBalance(teamScoredPlayers, xiResult)
    const budgetEfficiency = computeBudgetEfficiency(teamScoredPlayers)
    const completionPct = round2(clamp((teamScoredPlayers.length / Math.max(1, squadLimit)) * 100, 0, 100))

    const tw = config.teamWeights
    const weightedTeamScore =
      xiResult.score * tw.playing_xi +
      benchStrength * tw.bench +
      squadBalance * tw.balance +
      budgetEfficiency * tw.budget +
      completionPct * tw.completion

    const missingPlayers = Math.max(0, squadLimit - teamScoredPlayers.length)
    const rawIncompletePenalty = round2(missingPlayers * PENALTY_RULES.missingSquadPlayer)
    const incompletePenalty = clamp(rawIncompletePenalty, 0, PENALTY_RULES.missingSquadCap)
    const structuralPenalty = xiResult.structuralPenalty
    const rawCombinedPenalty = round2(incompletePenalty + structuralPenalty)
    const totalPenalty = clamp(rawCombinedPenalty, 0, PENALTY_RULES.combinedCap)

    const unroundedFinal = clamp(weightedTeamScore - totalPenalty, 0, 100)
    const finalScore = round2(unroundedFinal)

    const avgUnit = (list, fn) => list.length ? round2(list.reduce((s, p) => s + fn(p), 0) / list.length) : 0
    const unitScores = {
      batting: avgUnit(xiResult.xi.filter((p) => p.is_batting_capable), (p) => p.batting_score),
      bowling: avgUnit(xiResult.xi.filter((p) => p.is_bowling_option), (p) => p.bowling_score),
      wicketkeeping: avgUnit(xiResult.xi.filter((p) => p.role === 'wicketkeeper'), (p) => p.player_score),
      allrounder: avgUnit(xiResult.xi.filter((p) => p.role === 'allrounder'), (p) => p.player_score),
      spin: avgUnit(xiResult.xi.filter((p) => p.is_spin_option), (p) => p.bowling_score),
      pace: avgUnit(xiResult.xi.filter((p) => p.is_pace_option), (p) => p.bowling_score),
    }

    const penaltyBreakdown = []
    if (incompletePenalty > 0) {
      penaltyBreakdown.push({
        key: 'incomplete_squad',
        label: `Incomplete squad (${teamScoredPlayers.length}/${squadLimit}, missing ${missingPlayers})`,
        points: -incompletePenalty,
      })
    }
    for (const d of xiResult.deficiencies) {
      if (d.penalty > 0) penaltyBreakdown.push({ key: d.key, label: d.label, points: -d.penalty })
    }

    const strengths = []
    const weaknesses = []
    if (xiResult.score >= 65) strengths.push(`Strong Best XI core (${xiResult.score}/100)`)
    if (unitScores.batting >= 65) strengths.push(`High-impact batting unit (${unitScores.batting}/100)`)
    if (unitScores.bowling >= 65) strengths.push(`Potent bowling attack (${unitScores.bowling}/100)`)
    if (xiResult.complianceStatus === 'valid') strengths.push('Fully compliant Playing XI across verified role & overseas rules')
    else if (xiResult.complianceStatus === 'unverified') strengths.push('No confirmed XI violations (opener compliance unverified)')
    if (benchStrength >= 60) strengths.push(`Solid bench depth & backup coverage (${benchStrength}/100)`)
    if (strengths.length === 0) strengths.push('Competitive core with room to optimize combinations')

    for (const pb of penaltyBreakdown) weaknesses.push(`${pb.label} (${pb.points} pts)`)
    if (unitScores.bowling < 45 && xiResult.counts.bowlingOptions > 0) weaknesses.push('Bowling unit lacks peak match-winning firepower')
    if (benchStrength < 40) weaknesses.push('Thin bench depth for rotation')
    if (weaknesses.length === 0) weaknesses.push('Marginal gap in peak depth versus top contender')

    const cleanPlayer = (p) => ({
      id: p.id || null,
      name: p.name,
      role: p.role,
      country: p.country,
      is_overseas: Boolean(p.is_overseas),
      photo_url: p.photo_url || null,
      bowling_style: p.bowling_style || null,
      batting_style: p.batting_style || null,
      opener_classification: p.opener_classification || 'unknown',
      opening_innings: p.opening_innings ?? null,
      opening_pct: p.opening_pct ?? null,
      price_paid: p.price_paid || 0,
      player_score: p.player_score,
      batting_score: p.batting_score,
      bowling_score: p.bowling_score,
      component_scores: p.component_scores,
      missing_metrics: p.missing_metrics,
      stats_total_ipl: p.stats_total_ipl || {},
      stats_last_ipl: p.stats_last_ipl || {},
      stats_total_t20: p.stats_total_t20 || {},
    })

    return {
      team_name: sq.team_name,
      owner: sq.owner || 'Unknown',
      overall_score: finalScore,
      unrounded_score: unroundedFinal,
      weighted_team_score: round2(weightedTeamScore),
      total_penalty: totalPenalty,
      raw_combined_penalty: rawCombinedPenalty,
      combined_cap_applied: rawCombinedPenalty > PENALTY_RULES.combinedCap,
      raw_incomplete_penalty: rawIncompletePenalty,
      incomplete_cap_applied: rawIncompletePenalty > PENALTY_RULES.missingSquadCap,
      incomplete_penalty: incompletePenalty,
      raw_structural_penalty: xiResult.rawStructuralPenalty,
      structural_cap_applied: xiResult.structuralCapApplied,
      structural_penalty: structuralPenalty,
      penalty_breakdown: penaltyBreakdown,
      squad_status: {
        actual_size: teamScoredPlayers.length,
        target_size: squadLimit,
        missing: missingPlayers,
        missing_players: missingPlayers,
        completion_pct: completionPct,
        is_complete: missingPlayers === 0,
        overseas_count: teamScoredPlayers.filter((p) => p.is_overseas).length,
        max_overseas: roomMaxOverseas,
      },
      purse_spent: sq.purse_spent ?? 0,
      purse_remaining: sq.purse_remaining ?? 0,
      breakdown: {
        playing_xi: xiResult.score,
        bench_strength: benchStrength,
        squad_balance: squadBalance,
        budget_efficiency: budgetEfficiency,
        squad_completion: completionPct,
      },
      unit_scores: unitScores,
      xi_valid: xiResult.isValid,
      xi_compliance_status: xiResult.complianceStatus,
      xi_unverified_checks: xiResult.unverifiedChecks,
      xi_deficiencies: xiResult.deficiencies,
      xi_unverified_notes: xiResult.unverifiedNotes,
      best_xi_players: xiResult.xi.map(cleanPlayer),
      best_xi: xiResult.xi.map((p) => p.name),
      bench_players: xiResult.bench.map(cleanPlayer),
      player_scores: [...teamScoredPlayers].sort((a, b) => b.player_score - a.player_score).map(cleanPlayer),
      roster_summary: {
        player_count: teamScoredPlayers.length,
        purse_remaining: sq.purse_remaining ?? 0,
        overseas_count: teamScoredPlayers.filter((p) => p.is_overseas).length,
        role_counts: teamScoredPlayers.reduce((acc, p) => {
          acc[p.role] = (acc[p.role] || 0) + 1
          return acc
        }, {}),
      },
      strengths: strengths.slice(0, 4),
      weaknesses: weaknesses.slice(0, 4),
      analysis: `${sq.team_name} scored ${finalScore}/100 (Weighted ${round2(weightedTeamScore)} − Penalties ${totalPenalty}). Best XI: ${xiResult.score}/100, Bench: ${benchStrength}/100, Balance: ${squadBalance}/100.`,
      scored_players: teamScoredPlayers,
    }
  })

  // Deterministic ranking with tie-breakers (unrounded -> XI -> bench -> balance -> shared rank)
  teamResults.sort((a, b) => {
    if (Math.abs(b.unrounded_score - a.unrounded_score) > 1e-6) return b.unrounded_score - a.unrounded_score
    if (Math.abs(b.breakdown.playing_xi - a.breakdown.playing_xi) > 1e-6) return b.breakdown.playing_xi - a.breakdown.playing_xi
    if (Math.abs(b.breakdown.bench_strength - a.breakdown.bench_strength) > 1e-6) return b.breakdown.bench_strength - a.breakdown.bench_strength
    if (Math.abs(b.breakdown.squad_balance - a.breakdown.squad_balance) > 1e-6) return b.breakdown.squad_balance - a.breakdown.squad_balance
    return String(a.team_name).localeCompare(String(b.team_name))
  })

  const totalTeams = teamResults.length || 1
  for (let i = 0; i < teamResults.length; i++) {
    const t = teamResults[i]
    const prev = i > 0 ? teamResults[i - 1] : null
    const tiedWithPrev = prev &&
      Math.abs(t.unrounded_score - prev.unrounded_score) <= 1e-6 &&
      Math.abs(t.breakdown.playing_xi - prev.breakdown.playing_xi) <= 1e-6 &&
      Math.abs(t.breakdown.bench_strength - prev.breakdown.bench_strength) <= 1e-6 &&
      Math.abs(t.breakdown.squad_balance - prev.breakdown.squad_balance) <= 1e-6
    t.rank = tiedWithPrev ? prev.rank : i + 1
    t.is_shared_rank = Boolean(tiedWithPrev)
    if (tiedWithPrev) prev.is_shared_rank = true
    t.predicted_finish = finishLabel(t.rank - 1, totalTeams)
  }

  const awards = computeSpecialAwards(teamResults, scoredPool, metadataAudit.opener_metadata_available)
  const topTwo = teamResults.length >= 2
    ? {
        team_a: {
          team_name: teamResults[0].team_name,
          overall_score: teamResults[0].overall_score,
          playing_xi: teamResults[0].breakdown.playing_xi,
          bench_strength: teamResults[0].breakdown.bench_strength,
          batting: teamResults[0].unit_scores.batting,
          bowling: teamResults[0].unit_scores.bowling,
          spin: teamResults[0].unit_scores.spin,
          pace: teamResults[0].unit_scores.pace,
          total_penalty: teamResults[0].total_penalty,
        },
        team_b: {
          team_name: teamResults[1].team_name,
          overall_score: teamResults[1].overall_score,
          playing_xi: teamResults[1].breakdown.playing_xi,
          bench_strength: teamResults[1].breakdown.bench_strength,
          batting: teamResults[1].unit_scores.batting,
          bowling: teamResults[1].unit_scores.bowling,
          spin: teamResults[1].unit_scores.spin,
          pace: teamResults[1].unit_scores.pace,
          total_penalty: teamResults[1].total_penalty,
        },
        note: 'Statistical strength comparison only — not a guaranteed match outcome.',
      }
    : null

  // Remove internal helper fields before returning
  const cleanTeams = teamResults.map((t) => {
    const out = { ...t }
    delete out.scored_players
    delete out.unrounded_score
    return out
  })

  const mvpAward = awards.find((a) => a.key === 'auction_mvp')
  const stealAward = awards.find((a) => a.key === 'steal_of_auction')
  const overpayAward = awards.find((a) => a.key === 'biggest_overpay')

  const criteriaLabels = sport === 'ipl_legends'
    ? [
        'IPL Career: 75%',
        'T20 Career: 25%',
        'Last IPL: Display Only',
        'Current Form: 0%',
        'Best XI: 70%',
        'Bench: 15%',
        'Balance: 10%',
        'Budget Value: 5%',
        'Deterministic Ranking',
      ]
    : [
        'Last IPL: 45%',
        'IPL Career: 25%',
        'T20 Career: 15%',
        'Recent T20: 15% (redistributed if unavailable)',
        'Best XI: 60%',
        'Bench: 15%',
        'Balance: 15%',
        'Budget Value: 5%',
        'Completion: 5%',
      ]

  return {
    scoring_version: SCORING_VERSION,
    mode: sport,
    mode_label: config.label,
    scoring_config: config,
    ranked_teams: cleanTeams,
    awards,
    top_two_comparison: topTwo,
    metadata_audit: metadataAudit,
    analysis_criteria: criteriaLabels,
    tournament_summary: `${cleanTeams[0]?.team_name || 'Top Team'} leads deterministically at ${cleanTeams[0]?.overall_score ?? 0}/100 under ${config.label} scoring rules (AI provides commentary only).`,
    most_valuable_pick: stealAward?.winner
      ? {
          player_name: stealAward.winner.player_name,
          team_name: stealAward.winner.team_name,
          price_paid: 0,
          reason: `Best score-to-price efficiency (${stealAward.winner.display}).`,
        }
      : mvpAward?.winner
      ? { player_name: mvpAward.winner.player_name, team_name: mvpAward.winner.team_name, price_paid: 0, reason: `Highest player score (${mvpAward.winner.display}).` }
      : null,
    biggest_overpay: overpayAward?.winner
      ? {
          player_name: overpayAward.winner.player_name,
          team_name: overpayAward.winner.team_name,
          price_paid: 0,
          reason: `Lowest score-to-price efficiency (${overpayAward.winner.display}).`,
        }
      : null,
    winner_summary: cleanTeams[0]
      ? {
          team_name: cleanTeams[0].team_name,
          owner: cleanTeams[0].owner,
          overall_score: cleanTeams[0].overall_score,
          is_shared_rank: cleanTeams[0].is_shared_rank,
        }
      : null,
  }
}

/**
 * Merge Gemini narrative explanations onto deterministic results.
 * Gemini is STRICTLY forbidden from modifying scores, rankings, penalties, Best XI, or winner.
 */
function mergeGeminiNarratives(deterministic, rawAi) {
  if (!rawAi || typeof rawAi !== 'object') return deterministic
  const aiTeams = Array.isArray(rawAi.ranked_teams) ? rawAi.ranked_teams : []
  const byName = new Map(aiTeams.map((t) => [String(t?.team_name || '').trim().toLowerCase(), t]))

  const enrichedTeams = deterministic.ranked_teams.map((team) => {
    const ai = byName.get(String(team.team_name || '').toLowerCase())
    if (!ai) return team
    const aiStrengths = Array.isArray(ai.strengths) ? ai.strengths.map((s) => String(s || '').trim()).filter(Boolean) : []
    const aiWeaknesses = Array.isArray(ai.weaknesses) ? ai.weaknesses.map((s) => String(s || '').trim()).filter(Boolean) : []
    const aiTips = Array.isArray(ai.improvement_suggestions) ? ai.improvement_suggestions.map((s) => String(s || '').trim()).filter(Boolean) : []
    const aiAnalysis = String(ai.analysis || '').trim()

    return {
      ...team,
      // Explicitly keep all mathematical fields locked!
      strengths: aiStrengths.length ? [...new Set([...team.strengths.slice(0, 1), ...aiStrengths])].slice(0, 4) : team.strengths,
      weaknesses: aiWeaknesses.length ? [...new Set([...team.weaknesses.slice(0, 1), ...aiWeaknesses])].slice(0, 4) : team.weaknesses,
      analysis: aiAnalysis || team.analysis,
      improvement_suggestions: aiTips.slice(0, 3),
    }
  })

  return {
    ...deterministic,
    ranked_teams: enrichedTeams,
    tournament_summary: String(rawAi.tournament_summary || '').trim() || deterministic.tournament_summary,
  }
}

module.exports = {
  SCORING_VERSION,
  MODE_SCORING_CONFIG,
  ROLE_METRIC_WEIGHTS,
  XI_REQUIREMENTS,
  PENALTY_RULES,
  auditPoolMetadata,
  buildRolePools,
  scoreAllPlayers,
  selectBestPlayingXI,
  evaluateXIConstraints,
  computeBenchStrength,
  computeSquadBalance,
  computeBudgetEfficiency,
  computeSpecialAwards,
  buildDeterministicAnalysis,
  mergeGeminiNarratives,
  getBowlingCategory,
  extractBlockMetrics,
}
