const express = require('express')
const { buildPlayerEmbed, getAuctionMode } = require('../utils/auctionModes')
const {
  SCORING_VERSION,
  buildDeterministicAnalysis,
  mergeGeminiNarratives,
} = require('../utils/squadAnalysisEngine')
const {
  loadLocalEnrichmentCache,
  buildEnrichmentMap,
  mergePlayerEnrichment,
  loadSupabaseEnrichmentRows,
  loadAnalysisSnapshot,
  saveAnalysisSnapshotOnce,
} = require('../utils/statsEnrichment')

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-pro-preview',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-001',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash-lite-001',
]

function safeJsonParse(text, fallback = null) {
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

function toNum(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function uniqueText(arr, limit = 3) {
  const seen = new Set()
  const out = []
  for (const raw of arr || []) {
    const s = String(raw || '').trim()
    if (!s) continue
    const key = s.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
    if (out.length >= limit) break
  }
  return out
}

function getSquadCompletionPenalty(squadCount, targetCount) {
  const target = Math.max(1, toNum(targetCount) || 1)
  const actual = Math.max(0, toNum(squadCount))
  const missing = Math.max(0, target - actual)
  // Strong enough to matter in rankings; capped to avoid excessive punishment.
  const penalty = clamp(Math.round(missing * 2.5), 0, 18)
  return { missing, penalty, target, actual }
}

function finishLabel(index, total) {
  if (index === 0) return 'Top 2'
  if (index <= Math.max(1, Math.floor(total * 0.35))) return 'Playoffs'
  if (index < Math.floor(total * 0.7)) return 'Top Half'
  if (index === total - 1) return 'Last Place'
  return 'Bottom Half'
}

function computeLegendsStatBlockScore(stats = {}, scope = 'total_ipl') {
  const s = stats || {}
  const runs = toNum(s.runs)
  const wickets = toNum(s.wickets)
  const sr = toNum(s.strike_rate)
  const economy = toNum(s.economy)
  const avg = toNum(s.average)
  const fifties = toNum(s.fifties)
  const hundreds = toNum(s.hundreds)
  const matches = toNum(s.matches)
  const fours = toNum(s.fours)
  const sixes = toNum(s.sixes)
  const stumpings = toNum(s.stumpings)

  let score = 28

  if (scope === 'last_ipl') {
    score += Math.min(runs / 20, 26)
    score += Math.min(wickets * 2.4, 24)
    if (runs >= 50) score += Math.min(sr / 11, 16)
    if (wickets > 0 && economy > 0) score += clamp((10.5 - economy) * 4.5, 0, 16)
    score += Math.min(fours * 0.25, 6)
    score += Math.min(sixes * 0.55, 8)
    score += Math.min(stumpings * 2.5, 8)
    score += Math.min(fifties * 1.5 + hundreds * 4, 8)
  } else if (scope === 'total_t20') {
    score += Math.min(runs / 420, 26)
    score += Math.min(wickets / 14, 24)
    if (runs >= 500) score += Math.min(sr / 11, 15)
    if (wickets >= 10 && economy > 0) score += clamp((10 - economy) * 4.5, 0, 15)
    score += Math.min(fours / 120, 6)
    score += Math.min(sixes / 45, 8)
    score += Math.min(stumpings / 6, 8)
    score += Math.min(fifties / 18 + hundreds / 2.5, 8)
    score += Math.min(matches / 60, 6)
  } else {
    // stats_total_ipl (highest Legends weight)
    score += Math.min(runs / 260, 28)
    score += Math.min(wickets / 7.5, 26)
    if (runs >= 250) score += Math.min(sr / 10, 16)
    if (wickets >= 10 && economy > 0) score += clamp((10 - economy) * 5, 0, 16)
    score += Math.min(fours / 75, 6)
    score += Math.min(sixes / 28, 8)
    score += Math.min(stumpings / 4, 10)
    score += Math.min(avg / 6, 7)
    score += Math.min(fifties / 10 + hundreds * 1.5, 8)
    score += Math.min(matches / 40, 7)
  }

  return clamp(score, 0, 100)
}

function computeLegendsLeaders(squads = []) {
  const all = squads.flatMap((sq) =>
    (sq.players || []).map((p) => ({
      name: p.name,
      team_name: sq.team_name,
      role: p.role,
      is_overseas: Boolean(p.is_overseas),
      last: p.stats_last_ipl || {},
      total: p.stats_total_ipl || {},
      t20: p.stats_total_t20 || {},
    }))
  )
  if (all.length === 0) return null

  const pickBest = (list, getVal, { minVal = 0, lowest = false } = {}) => {
    const filtered = list.filter((p) => {
      const v = toNum(getVal(p))
      return Number.isFinite(v) && (lowest ? v > 0 : v > minVal)
    })
    if (filtered.length === 0) return null
    filtered.sort((a, b) => (lowest ? getVal(a) - getVal(b) : getVal(b) - getVal(a)))
    const top = filtered[0]
    return {
      player_name: top.name,
      team_name: top.team_name,
      is_overseas: top.is_overseas,
      value: toNum(getVal(top)),
    }
  }

  const mostRuns = pickBest(all, (p) => toNum(p.total.runs))
  const mostWickets = pickBest(all, (p) => toNum(p.total.wickets))
  const bestSr = pickBest(
    all.filter((p) => toNum(p.total.runs) >= 200),
    (p) => toNum(p.total.strike_rate)
  )
  const bestEconomy = pickBest(
    all.filter((p) => toNum(p.total.wickets) >= 20 && toNum(p.total.economy) > 0),
    (p) => toNum(p.total.economy),
    { lowest: true }
  )
  const mostSixes = pickBest(all, (p) => toNum(p.total.sixes))
  const mostFours = pickBest(all, (p) => toNum(p.total.fours))
  const mostStumpings = pickBest(
    all.filter((p) => p.role === 'wicketkeeper' || toNum(p.total.stumpings) > 0),
    (p) => toNum(p.total.stumpings)
  )

  return {
    most_runs: mostRuns,
    most_wickets: mostWickets,
    best_strike_rate: bestSr,
    best_economy: bestEconomy,
    most_sixes: mostSixes,
    most_fours: mostFours,
    most_stumpings: mostStumpings,
    boundary_data_present: Boolean(mostSixes || mostFours),
    stumping_data_present: Boolean(mostStumpings),
  }
}

function getPlayerPerformanceSignals(player, sport) {
  const last = player?.stats_last_ipl || {}
  const total = player?.stats_total_ipl || {}
  const t20 = player?.stats_total_t20 || {}
  let recent = 40
  let current = 40

  if (sport === 'ipl_legends') {
    const iplCareerScore = computeLegendsStatBlockScore(total, 'total_ipl')
    const lastIplScore = computeLegendsStatBlockScore(last, 'last_ipl')
    const t20CareerScore = computeLegendsStatBlockScore(t20, 'total_t20')
    return {
      ipl_career_score: Math.round(iplCareerScore * 10) / 10,
      last_ipl_score: Math.round(lastIplScore * 10) / 10,
      t20_career_score: Math.round(t20CareerScore * 10) / 10,
      recent_score: Math.round(lastIplScore * 10) / 10,
      current_score: 0, // Explicitly excluded: no current-form impact in Legends mode
      trend_score: 0,
      sixes_total: toNum(total.sixes) + toNum(last.sixes),
      fours_total: toNum(total.fours) + toNum(last.fours),
      stumpings_total: toNum(total.stumpings) + toNum(last.stumpings),
    }
  }

  if (sport === 'ipl') {
    recent += Math.min(toNum(last.runs) / 20, 24)
    recent += Math.min(toNum(last.wickets) * 2.5, 18)
    recent += Math.min(toNum(last.strike_rate) / 8, 16)
    recent += Math.min(toNum(last.economy) > 0 ? (10 - toNum(last.economy)) * 4 : 0, 14)
    current += Math.min(toNum(t20.runs) / 200, 18)
    current += Math.min(toNum(t20.wickets) / 8, 16)
    current += Math.min(toNum(t20.strike_rate) / 10, 12)
    current += Math.min(toNum(t20.economy) > 0 ? (10 - toNum(t20.economy)) * 3 : 0, 10)
    current += Math.min(toNum(total.matches) / 15, 8)
  } else if (sport === 'kabaddi') {
    recent += Math.min(toNum(last.raid_points) / 12, 24)
    recent += Math.min(toNum(last.tackle_points) / 10, 18)
    recent += Math.min(toNum(last.super_raids) * 2.5, 14)
    current += Math.min(toNum(total.raid_points) / 20, 22)
    current += Math.min(toNum(total.tackle_points) / 14, 18)
    current += Math.min(toNum(total.super_raids) * 1.5, 10)
    current += Math.min(toNum(total.matches) / 12, 8)
  } else {
    recent += Math.min(toNum(last.goals) * 5, 22)
    recent += Math.min(toNum(last.assists) * 4, 16)
    recent += Math.min(toNum(last.clean_sheets) * 4, 14)
    recent += Math.min(toNum(last.rating) * 8, 18)
    current += Math.min(toNum(total.goals) / 3, 20)
    current += Math.min(toNum(total.assists) / 3, 16)
    current += Math.min(toNum(total.clean_sheets) / 3, 14)
    current += Math.min(toNum(total.rating) * 6, 18)
    current += Math.min(toNum(total.matches) / 15, 8)
  }

  recent = clamp(recent, 0, 100)
  current = clamp(current, 0, 100)
  const trend = clamp((current - recent) / 12, -5, 5)
  return {
    recent_score: recent,
    current_score: current,
    trend_score: trend,
  }
}

function estimatePlayerValue(player, sport) {
  const perf = getPlayerPerformanceSignals(player, sport)
  if (sport === 'ipl_legends') {
    // Strictly historical: 50% IPL Career + 25% Last IPL + 25% Career T20 (ZERO current form weight)
    let value =
      toNum(perf.ipl_career_score) * 0.5 +
      toNum(perf.last_ipl_score) * 0.25 +
      toNum(perf.t20_career_score) * 0.25
    if (player?.is_capped) value += 2
    return clamp(value, 0, 100)
  }
  let value = perf.recent_score * 0.52 + perf.current_score * 0.43 + (perf.trend_score + 5) * 0.5
  if (player?.is_capped) value += 4
  if (player?.is_overseas) value += 2
  return clamp(value, 0, 100)
}

function getRoleTargets(sport) {
  if (sport === 'ipl' || sport === 'ipl_legends') return { batsman: 3, bowler: 3, allrounder: 2, wicketkeeper: 1 }
  if (sport === 'kabaddi') return { raider: 2, defender: 3, allrounder: 1 }
  return { st: 1, lw: 1, rw: 1, cm: 1, cdm: 1, cam: 1, cb: 2, lb: 1, rb: 1, gk: 1 }
}

function buildFallbackAnalysis(room, squads) {
  const roleTargets = getRoleTargets(room.sport)
  const drafts = squads.map((sq) => {
    const roleCounts = {}
    for (const p of sq.players) {
      roleCounts[p.role] = (roleCounts[p.role] || 0) + 1
    }

    const roleCoverage = Object.entries(roleTargets).reduce((acc, [role, target]) => {
      return acc + Math.min((roleCounts[role] || 0) / target, 1)
    }, 0) / Math.max(Object.keys(roleTargets).length, 1)

    const avgValue =
      sq.players.length > 0
        ? sq.players.reduce((a, p) => a + estimatePlayerValue(p, room.sport), 0) / sq.players.length
        : 0
    const avgRecent =
      sq.players.length > 0
        ? sq.players.reduce((a, p) => a + toNum(p.performance?.recent_score), 0) / sq.players.length
        : 0
    const avgCurrent =
      sq.players.length > 0
        ? sq.players.reduce((a, p) => a + toNum(p.performance?.current_score), 0) / sq.players.length
        : 0

    const isLegends = room.sport === 'ipl_legends'
    const avgIplCareer =
      sq.players.length > 0
        ? sq.players.reduce((a, p) => a + toNum(p.performance?.ipl_career_score), 0) / sq.players.length
        : 0
    const avgT20Career =
      sq.players.length > 0
        ? sq.players.reduce((a, p) => a + toNum(p.performance?.t20_career_score), 0) / sq.players.length
        : 0
    const spentRatio = sq.purse_spent / Math.max(room.purse_lakhs || 1, 1)
    const budgetScore = Math.max(0, 100 - Math.abs(spentRatio - 0.82) * 120)
    const depthScore = Math.min((sq.squad_count / Math.max(room.squad_limit || 1, 1)) * 100, 100)
    const overseasScore = room.max_overseas
      ? Math.max(0, 100 - Math.abs(sq.overseas_count - Math.min(isLegends ? 5 : 6, room.max_overseas)) * 14)
      : 60

    const overallScore = isLegends
      ? Math.round(
          avgValue * 0.38 +
          avgIplCareer * 0.18 +
          avgRecent * 0.09 +
          avgT20Career * 0.09 +
          roleCoverage * 100 * 0.14 +
          budgetScore * 0.07 +
          depthScore * 0.03 +
          overseasScore * 0.02
        )
      : Math.round(
          avgValue * 0.33 +
          avgRecent * 0.2 +
          avgCurrent * 0.14 +
          roleCoverage * 100 * 0.18 +
          budgetScore * 0.1 +
          depthScore * 0.03 +
          overseasScore * 0.02
        )
    const squadPenalty = getSquadCompletionPenalty(sq.squad_count, room.squad_limit)
    const adjustedScore = clamp(overallScore - squadPenalty.penalty, 1, 100)

    const topPlayers = [...sq.players]
      .sort((a, b) => estimatePlayerValue(b, room.sport) - estimatePlayerValue(a, room.sport))
      .slice(0, 11)
      .map((p) => p.name)

    const strengths = []
    const weaknesses = []
    if (avgValue >= 58) strengths.push('Strong core players with high combined-impact metrics')
    if (avgRecent >= 62) strengths.push('Last-season player performances are consistently strong')
    if (!isLegends && avgCurrent >= 60) strengths.push('Current-form signals across picks are above average')
    if (isLegends && avgIplCareer >= 62) strengths.push('Elite all-time IPL career runs, wickets & impact')
    if (isLegends && avgT20Career >= 62) strengths.push('Proven T20 career dominance across formats')
    if (roleCoverage >= 0.85) strengths.push('Well-balanced role distribution for match flexibility')
    if (budgetScore >= 70) strengths.push('Healthy purse efficiency with value-focused buys')
    if (depthScore < 70) weaknesses.push('Squad depth is below ideal for long tournament runs')
    if (roleCoverage < 0.75) weaknesses.push('Role imbalance may create tactical gaps in key phases')
    if (budgetScore < 50) weaknesses.push('Spend pattern suggests a few expensive risk picks')
    if (!isLegends && avgCurrent < 48) weaknesses.push('Current-form trend of picks is below top contenders')
    if (squadPenalty.missing > 0) {
      weaknesses.push(
        `Incomplete squad: ${squadPenalty.actual}/${squadPenalty.target} players (missing ${squadPenalty.missing})`
      )
    }
    if (strengths.length === 0) strengths.push('Competitive foundation with multiple usable combinations')
    if (weaknesses.length === 0) weaknesses.push('Ceiling depends on consistency from secondary picks')

    return {
      team_name: sq.team_name,
      owner: sq.owner || 'Unknown',
      raw_overall_score: clamp(overallScore, 1, 100),
      overall_score: Math.max(40, Math.min(96, adjustedScore)),
      strengths: strengths.slice(0, 3),
      weaknesses: weaknesses.slice(0, 2),
      best_xi: topPlayers,
      analysis:
        squadPenalty.missing > 0
          ? `This team is penalized for not reaching full squad size (${squadPenalty.actual}/${squadPenalty.target}), which directly lowers ranking points.`
          : isLegends
          ? 'This Legends squad is ranked purely on IPL Career (50%), Last IPL (25%), and T20 Career (25%) — runs, wickets, strike rate, economy, boundaries/stumpings (when available) — with ZERO current-form weight.'
          : avgValue >= 60
          ? 'This squad ranks high due to strong last-season returns and dependable current-form indicators across key picks.'
          : 'This squad can compete, but final rank depends on whether recent performers sustain current form under pressure.',
      predicted_finish: 'Top Half',
      _roleCounts: roleCounts,
      _metrics: { avgRecent, avgCurrent, avgIplCareer, avgT20Career, roleCoverage, budgetScore, depthScore },
    }
  })

  const total = drafts.length || 1
  const rankMetric = (key) => {
    const sorted = [...drafts].sort((a, b) => toNum(b._metrics[key]) - toNum(a._metrics[key]))
    const idx = new Map(sorted.map((t, i) => [t.team_name, i + 1]))
    return idx
  }
  const rRecent = rankMetric('avgRecent')
  const rCurrent = rankMetric('avgCurrent')
  const rRole = rankMetric('roleCoverage')
  const rBudget = rankMetric('budgetScore')
  const rDepth = rankMetric('depthScore')
  const topCut = Math.max(1, Math.ceil(total / 3))
  const lowCut = Math.max(1, Math.ceil(total / 3))

  const teams = drafts.map((t) => {
    const strengths = []
    const weaknesses = []
    const m = t._metrics

    if (rRecent.get(t.team_name) <= topCut) strengths.push(`Last-season impact among the best (${m.avgRecent.toFixed(1)} score)`)
    if (room.sport === 'ipl_legends') {
      if (m.avgIplCareer >= 58) strengths.push(`All-time IPL career output leads the room (${m.avgIplCareer.toFixed(1)} score)`)
      if (m.avgT20Career >= 58) strengths.push(`Career T20 numbers add proven firepower (${m.avgT20Career.toFixed(1)} score)`)
    } else if (rCurrent.get(t.team_name) <= topCut) {
      strengths.push(`Current form is a clear advantage (${m.avgCurrent.toFixed(1)} score)`)
    }
    if (rRole.get(t.team_name) <= topCut) strengths.push('Role balance is strong across the likely first XI')
    if (rBudget.get(t.team_name) <= topCut) strengths.push('Budget usage is efficient relative to other teams')
    if (rDepth.get(t.team_name) <= topCut) strengths.push('Squad depth supports rotation and tactical flexibility')

    if (rRecent.get(t.team_name) > total - lowCut) weaknesses.push(`Last-season output trails most teams (${m.avgRecent.toFixed(1)} score)`)
    if (room.sport !== 'ipl_legends' && rCurrent.get(t.team_name) > total - lowCut) weaknesses.push(`Current form trend is below the top teams (${m.avgCurrent.toFixed(1)} score)`)
    if (rRole.get(t.team_name) > total - lowCut) weaknesses.push('Role distribution has some tactical gaps')
    if (rBudget.get(t.team_name) > total - lowCut) weaknesses.push('Budget conversion is weaker than rivals')
    if (rDepth.get(t.team_name) > total - lowCut) weaknesses.push('Depth looks thinner for a long tournament')

    const mergedStrengths = uniqueText([...strengths, ...t.strengths], 3)
    const mergedWeaknesses = uniqueText([...weaknesses, ...t.weaknesses], 2)
    const coreA = t.best_xi?.[0]
    const coreB = t.best_xi?.[1]

    return {
      ...t,
      strengths: mergedStrengths.length ? mergedStrengths : ['Competitive foundation with useful combinations'],
      weaknesses: mergedWeaknesses.length ? mergedWeaknesses : ['Ceiling depends on consistency from secondary picks'],
      roster_summary: {
        player_count: t.best_xi?.length || 0,
        role_counts: t._roleCounts || {},
      },
      analysis:
        coreA && coreB
          ? `${t.analysis} Key upside comes from ${coreA} and ${coreB}, whose recent/current indicators lift this squad profile.`
          : t.analysis,
    }
  })

  teams.sort((a, b) => b.overall_score - a.overall_score)
  teams.forEach((t, i) => {
    t.rank = i + 1
    t.predicted_finish = finishLabel(i, total)
    delete t._roleCounts
    delete t._metrics
  })

  const allPicks = squads.flatMap((s) =>
    s.players.map((p) => ({
      team_name: s.team_name,
      player_name: p.name,
      price_paid: p.price_paid,
      value: estimatePlayerValue(p, room.sport),
    }))
  )

  const byValue = [...allPicks]
    .filter((p) => p.price_paid > 0)
    .map((p) => ({
      ...p,
      value_per_lakh: p.value / p.price_paid,
    }))

  byValue.sort((a, b) => b.value_per_lakh - a.value_per_lakh)
  const mvp = byValue[0]
  byValue.sort((a, b) => a.value_per_lakh - b.value_per_lakh)
  const overpay = byValue[0]

  return {
    ranked_teams: teams,
    tournament_summary:
      'Rankings were generated from every final pick using last-season impact, current-form indicators, role balance, and budget efficiency.',
    most_valuable_pick: mvp
      ? {
          player_name: mvp.player_name,
          team_name: mvp.team_name,
          price_paid: mvp.price_paid,
          reason: 'Delivered strong projected impact for the purchase price.',
        }
      : null,
    biggest_overpay: overpay
      ? {
          player_name: overpay.player_name,
          team_name: overpay.team_name,
          price_paid: overpay.price_paid,
          reason: 'Price paid appears high relative to projected impact.',
        }
      : null,
  }
}

function normalizeAnalysis(raw, squads, fallback, room) {
  if (!raw || typeof raw !== 'object') return fallback
  const list = Array.isArray(raw.ranked_teams) ? raw.ranked_teams : []
  if (list.length === 0) return fallback

  const byTeam = new Map(squads.map((s) => [String(s.team_name).toLowerCase(), s]))
  const fbByTeam = new Map((fallback?.ranked_teams || []).map((t) => [String(t.team_name).toLowerCase(), t]))
  const normalized = []

  for (const item of list) {
    const teamName = String(item.team_name || '').trim()
    if (!teamName) continue
    const sq = byTeam.get(teamName.toLowerCase())
    if (!sq) continue
    const fb = fbByTeam.get(teamName.toLowerCase())
    const aiScore = Math.max(1, Math.min(100, Math.round(toNum(item.overall_score) || 60)))
    const squadPenalty = getSquadCompletionPenalty(sq.squad_count, room?.squad_limit)
    // Use the unpenalized fallback score so the incomplete-squad penalty is applied exactly once.
    const fbBaseScore = fb ? toNum(fb.raw_overall_score ?? fb.overall_score) : aiScore
    const blended = fb ? Math.round(aiScore * 0.65 + fbBaseScore * 0.35) : aiScore
    const stableScore = clamp(blended - squadPenalty.penalty, 1, 100)
    const bestXI = Array.isArray(item.best_xi)
      ? item.best_xi.slice(0, 11)
      : sq.players.slice(0, 11).map((p) => p.name)
    const firstTwo = bestXI.slice(0, 2).filter(Boolean)
    let analysis = String(item.analysis || '').trim()
    if (!analysis) analysis = fb?.analysis || 'Balanced squad with clear upside if key players perform consistently.'
    if (firstTwo.length === 2 && !firstTwo.some((n) => analysis.toLowerCase().includes(String(n).toLowerCase()))) {
      analysis = `${analysis} Key players: ${firstTwo[0]} and ${firstTwo[1]}.`
    }
    if (squadPenalty.missing > 0 && !analysis.toLowerCase().includes('squad size')) {
      analysis = `${analysis} Ranking penalty applied for incomplete squad size (${squadPenalty.actual}/${squadPenalty.target}, missing ${squadPenalty.missing}).`
    }

    normalized.push({
      team_name: sq.team_name,
      owner: item.owner || sq.owner || 'Unknown',
      overall_score: stableScore,
      strengths: uniqueText([...(fb?.strengths || []), ...(item.strengths || [])], 3),
      weaknesses: uniqueText(
        [
          ...(fb?.weaknesses || []),
          ...(item.weaknesses || []),
          ...(squadPenalty.missing > 0
            ? [`Incomplete squad: ${squadPenalty.actual}/${squadPenalty.target} players (missing ${squadPenalty.missing})`]
            : []),
        ],
        2
      ),
      best_xi: bestXI,
      analysis,
      predicted_finish: item.predicted_finish || 'Top Half',
    })
  }

  for (const sq of squads) {
    if (!normalized.find((t) => t.team_name === sq.team_name)) {
      const fallbackTeam = fallback?.ranked_teams?.find((t) => t.team_name === sq.team_name)
      if (fallbackTeam) {
        const cleanFallback = { ...fallbackTeam }
        delete cleanFallback.raw_overall_score
        normalized.push(cleanFallback)
      }
    }
  }

  normalized.sort((a, b) => b.overall_score - a.overall_score)
  const total = normalized.length || 1
  normalized.forEach((t, i) => {
    t.rank = i + 1
    t.predicted_finish = finishLabel(i, total)
    if (!t.strengths?.length) t.strengths = ['Competitive foundation with useful combinations']
    if (!t.weaknesses?.length) t.weaknesses = ['Needs consistent output from secondary picks']
  })

  return {
    ranked_teams: normalized,
    tournament_summary:
      String(raw.tournament_summary || '').trim() ||
      fallback.tournament_summary,
    most_valuable_pick: raw.most_valuable_pick || fallback.most_valuable_pick,
    biggest_overpay: raw.biggest_overpay || fallback.biggest_overpay,
  }
}

async function fetchGeminiAnalysis({ apiKey, model, systemPrompt, userPrompt }) {
  const prompt = `${systemPrompt}\n\n${userPrompt}\n\nReturn valid JSON only.`
  const response = await fetch(`${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Gemini request failed (${response.status}): ${errText}`)
  }

  const data = await response.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Gemini returned empty response content.')
  return text
}

function parseGeminiModelList(rawList) {
  if (Array.isArray(rawList)) {
    return rawList.map((m) => String(m || '').trim()).filter(Boolean)
  }
  return String(rawList || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean)
}

function buildGeminiModelCandidates(primaryModel, configuredModels) {
  const fromEnv = parseGeminiModelList(configuredModels)
  return [...new Set([String(primaryModel || '').trim(), ...fromEnv, ...DEFAULT_GEMINI_MODELS].filter(Boolean))]
}

function isRetryableGeminiError(error) {
  const msg = String(error?.message || '')
  const status = Number(error?.status) || 0

  if (status === 401 || status === 403 || /api key not valid|invalid api key|permission_denied/i.test(msg)) {
    return false
  }

  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /\b(404|429|500|502|503|504)\b/.test(msg) ||
    /not found|not supported|resource_exhausted|quota|rate limit|overloaded|unavailable/i.test(msg)
  )
}

async function fetchGeminiAnalysisWithFallback({
  apiKey,
  model,
  models,
  systemPrompt,
  userPrompt,
  fetchFn = fetchGeminiAnalysis,
}) {
  const candidates = buildGeminiModelCandidates(model, models)
  let lastError = null

  for (const candidate of candidates) {
    try {
      const content = await fetchFn({
        apiKey,
        model: candidate,
        systemPrompt,
        userPrompt,
      })
      return { content, model: candidate }
    } catch (error) {
      lastError = error
      console.warn(`[analysis][gemini] model=${candidate} failed: ${error.message}`)

      if (!isRetryableGeminiError(error)) break
    }
  }

  throw lastError || new Error('Gemini request failed for all configured models.')
}

function stripInternalAnalysisFields(analysis) {
  if (!analysis || !Array.isArray(analysis.ranked_teams)) return analysis
  return {
    ...analysis,
    ranked_teams: analysis.ranked_teams.map((team) => {
      const clean = { ...team }
      delete clean.raw_overall_score
      return clean
    }),
  }
}

function createAnalysisRouter(supabase) {
  const router = express.Router()

  router.post('/:code', async (req, res) => {
    const roomCode = String(req.params.code || '').toUpperCase()
    try {
      const { data: room, error: roomError } = await supabase
        .from('rooms')
        .select('*')
        .eq('code', roomCode)
        .single()
      if (roomError) throw roomError
      if (!room) return res.status(404).json({ error: 'Room not found' })
      if (room.status !== 'finished') {
        return res.status(400).json({ error: 'Analysis is available after auction completion.' })
      }

      const { data: teams, error: teamsError } = await supabase
        .from('room_teams')
        .select('*, user:users(display_name)')
        .eq('room_id', room.id)
      if (teamsError) throw teamsError

      const isCricketMode = room.sport === 'ipl' || room.sport === 'ipl_legends'
      const mode = getAuctionMode(room.sport)
      const playerEmbed = buildPlayerEmbed(room.sport)
      let referencePoolQuery = supabase.from(mode.playerTable).select('*').eq('is_active', true)
      if (mode.filterBySport) referencePoolQuery = referencePoolQuery.eq('sport', room.sport)

      const [
        { data: picks, error: picksError },
        { data: lots, error: lotsError },
        referencePoolRes,
      ] = await Promise.all([
        supabase
          .from('squad_picks')
          .select(`team_id, price_paid_lakhs, ${playerEmbed}`)
          .eq('room_id', room.id),
        supabase
          .from('auction_lots')
          .select('id')
          .eq('room_id', room.id),
        isCricketMode ? referencePoolQuery : Promise.resolve({ data: null, error: null }),
      ])
      if (picksError) throw picksError
      if (lotsError) throw lotsError
      const referencePool = referencePoolRes?.data || null

      let bids = []
      const lotIds = (lots || []).map((l) => l.id)
      if (lotIds.length > 0) {
        const { data: roomBids, error: bidsError } = await supabase
          .from('bids')
          .select('team_id')
          .in('lot_id', lotIds)
        if (bidsError) throw bidsError
        bids = roomBids || []
      }

      const picksByTeam = (picks || []).reduce((acc, p) => {
        if (!acc[p.team_id]) acc[p.team_id] = []
        acc[p.team_id].push(p)
        return acc
      }, {})

      const activeTeamIds = new Set([
        ...(picks || []).map((p) => p.team_id),
        ...(bids || []).map((b) => b.team_id),
      ])

      const participantTeams = (teams || []).filter((t) =>
        activeTeamIds.size > 0 ? activeTeamIds.has(t.id) : true
      )

      const squads = participantTeams.map((t) => {
        const teamPicks = picksByTeam[t.id] || []
        return {
          team_name: t.team_name,
          owner: t.user?.display_name,
          purse_spent: room.purse_lakhs - t.purse_remaining_lakhs,
          purse_remaining: t.purse_remaining_lakhs,
          overseas_count: t.overseas_count,
          squad_count: t.squad_count,
          players: teamPicks.map((p) => {
            const player = {
              id: p.player?.id,
              name: p.player?.name,
              role: p.player?.role,
              country: p.player?.country,
              is_overseas: p.player?.is_overseas,
              is_capped: p.player?.is_capped,
              batting_style: p.player?.batting_style,
              bowling_style: p.player?.bowling_style,
              batting_position: p.player?.batting_position,
              is_opener: p.player?.is_opener,
              photo_url: p.player?.photo_url,
              price_paid: p.price_paid_lakhs,
              base_price: p.player?.base_price_lakhs,
              stats_last_ipl: p.player?.stats_last_ipl,
              stats_total_ipl: p.player?.stats_total_ipl,
              stats_total_t20: p.player?.stats_total_t20,
              stats_recent_t20: p.player?.stats_recent_t20,
            }
            return {
              ...player,
              performance: getPlayerPerformanceSignals(player, room.sport),
            }
          }),
        }
      })

      if (squads.length === 0) {
        return res.status(400).json({ error: 'No participating teams found for this bidding room.' })
      }

      if (isCricketMode) {
        // 1. Check immutable frozen snapshot strictly by room_id (independent of scoring_version)
        const existingSnapshot = await loadAnalysisSnapshot(supabase, room.id)
        if (existingSnapshot) {
          return res.json(existingSnapshot)
        }

        // 2. Zero-cost enrichment cache merge (Cricsheet local JSON + optional Supabase cache table)
        // Strictly non-destructive: never modifies public.players or public.ipl_legends_players
        const localCache = loadLocalEnrichmentCache()
        const dbEnrichmentRows = await loadSupabaseEnrichmentRows(supabase, room.sport)
        const enrichmentMap = buildEnrichmentMap(room.sport, localCache, dbEnrichmentRows)
        const enrichedReferencePool = Array.isArray(referencePool)
          ? referencePool.map((p) => mergePlayerEnrichment(p, enrichmentMap))
          : referencePool
        const enrichedSquads = squads.map((sq) => ({
          ...sq,
          players: (sq.players || []).map((p) => mergePlayerEnrichment(p, enrichmentMap)),
        }))

        const deterministic = buildDeterministicAnalysis(room, enrichedSquads, enrichedReferencePool)
        const apiKey = process.env.GEMINI_API_KEY
        const configuredModels = process.env.GEMINI_MODELS
        const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODELS[0]

        const modeLabel = room.sport === 'ipl_legends' ? 'GREATEST IPL PLAYERS (Historical Only, ZERO Current Form)' : 'INDIAN PREMIER LEAGUE'
        const commentaryPrompt = `You are an elite cricket analyst providing written commentary for ${modeLabel}.
CRITICAL: Scores, rankings, Best Playing XI, penalties, and the winner are ALREADY mathematically calculated and LOCKED. Do NOT recalculate, disagree with, or alter any rank, score, or penalty.
For each team, explain strengths, weaknesses, why the selected Best Playing XI is strongest, opening combination, batting depth & bowling variety (spin/pace), missing roles & penalties, bench strength, predicted finish relative to rankings, and practical improvement suggestions.
Return ONLY valid JSON:
{
  "ranked_teams": [
    {
      "team_name": "exact team name",
      "strengths": ["string","string","string"],
      "weaknesses": ["string","string"],
      "analysis": "3-4 sentence explanation citing at least 2 specific players, XI balance, penalties, and bench depth",
      "improvement_suggestions": ["string","string"]
    }
  ],
  "tournament_summary": "2-3 sentence comparison of top contenders and overall auction"
}`
        const summaryPayload = deterministic.ranked_teams.map((t) => ({
          rank: t.rank,
          team_name: t.team_name,
          overall_score: t.overall_score,
          weighted_team_score: t.weighted_team_score,
          total_penalty: t.total_penalty,
          penalty_breakdown: t.penalty_breakdown,
          breakdown: t.breakdown,
          unit_scores: t.unit_scores,
          squad_status: t.squad_status,
          best_xi: t.best_xi,
          bench: t.bench_players.map((p) => p.name),
          xi_deficiencies: t.xi_deficiencies.map((d) => d.label),
          predicted_finish: t.predicted_finish,
        }))

        let finalResult = deterministic
        let generatedBy = 'deterministic-engine'
        if (apiKey) {
          try {
            const geminiResult = await fetchGeminiAnalysisWithFallback({
              apiKey,
              model,
              models: configuredModels,
              systemPrompt: commentaryPrompt,
              userPrompt: JSON.stringify(summaryPayload, null, 2),
            })
            const parsed = safeJsonParse(geminiResult.content)
            finalResult = mergeGeminiNarratives(deterministic, parsed)
            generatedBy = `gemini:${geminiResult.model}+deterministic`
          } catch (aiErr) {
            console.error('Gemini commentary failed, returning pure deterministic analysis:', aiErr.message)
          }
        }

        const responsePayload = {
          ...finalResult,
          enrichment_source: enrichmentMap.source,
          enrichment_data_cutoff: enrichmentMap.data_cutoff_date,
          enrichment_attribution: enrichmentMap.attribution,
          enrichment_cost_inr: 0,
          room_code: roomCode,
          room_settings: {
            squad_limit: room.squad_limit,
            purse_lakhs: room.purse_lakhs,
            max_overseas: room.max_overseas,
            max_teams: mode.maxTeams,
          },
          participant_team_count: squads.length,
          generated_by: generatedBy,
        }

        // 3. Persist once for finished room only (UNIQUE(room_id)); concurrent duplicate returns already-frozen row
        const saved = await saveAnalysisSnapshotOnce(supabase, {
          roomId: room.id,
          roomCode,
          roomStatus: room.status,
          auctionMode: room.sport,
          scoringVersion: SCORING_VERSION,
          dataCutoffDate: enrichmentMap.data_cutoff_date,
          enrichmentSource: enrichmentMap.source,
          payload: responsePayload,
        })
        return res.json(saved.snapshot)
      }

      const isLegends = room.sport === 'ipl_legends'
      const fallback = buildFallbackAnalysis(room, squads)
      const legendsLeaders = isLegends ? computeLegendsLeaders(squads) : null

      const sportPrompts = {
        ipl: 'You are an elite IPL analyst. Rank final squads using ALL picked players. Evaluate each pick with last-IPL performance and current-form signals, then combine with role balance, batting depth, bowling quality, overseas optimization, and budget efficiency.',
        ipl_legends: 'You are an elite IPL Legends cricket analyst. Rank final Greatest IPL Players squads using ALL picked players strictly across IPL Career (stats_total_ipl, 50% weight), Last IPL (stats_last_ipl, 25% weight), and T20 Career (stats_total_t20, 25% weight). Focus on: highest runs, highest wickets, strike rate, bowling economy, fours/sixes (if provided), and wicketkeeper stumpings (if provided), plus role balance, budget efficiency, and squad size completion. DO NOT factor in current form or recent international form.',
        kabaddi:
          'You are an elite Pro Kabaddi analyst. Rank final squads using ALL picked players. Evaluate each pick with last-season output and current-form signals, then combine with raider/defender balance, all-round depth, reliability, and budget efficiency.',
        football:
          'You are an elite football analyst. Rank final squads using ALL picked players. Evaluate each pick with recent-season output and current-form signals, then combine with attack, midfield, defense, goalkeeper quality, depth, and budget efficiency.',
      }

      const systemPrompt = `${sportPrompts[room.sport] || sportPrompts.ipl}
Important ranking rule: room squad size target is ${room.squad_limit}. If any team has fewer players than this target, apply a clear score penalty and mention it in weaknesses and analysis reason.
Return only valid JSON using this exact shape:
{
  "ranked_teams": [
    {
      "rank": 1,
      "team_name": "string",
      "owner": "string",
      "overall_score": 85,
      "strengths": ["string","string","string"],
      "weaknesses": ["string","string"],
      "best_xi": ["Player1","Player2","Player3"],
      "analysis": "2-3 sentence explanation of rank that cites at least 2 specific picked players, references recent/current form, and mentions squad-size penalty when applicable",
      "predicted_finish": "Top 2"
    }
  ],
  "tournament_summary": "string",
  "most_valuable_pick": { "player_name":"string", "team_name":"string", "price_paid":0, "reason":"string" },
  "biggest_overpay": { "player_name":"string", "team_name":"string", "price_paid":0, "reason":"string" }
}`

      const userPrompt = isLegends
        ? `Analyse and rank these final GREATEST IPL PLAYERS (IPL Legends) squads.
IMPORTANT: Do NOT use current form! Judge every picked player ONLY on IPL Career (stats_total_ipl), Last IPL (stats_last_ipl), and T20 Career (stats_total_t20) — specifically runs, wickets, strike rate, bowling economy, fours/sixes (if present), and wicketkeeper stumpings (if present). Cite top stat leaders and player-specific reasons.
\n${JSON.stringify(squads, null, 2)}`
        : `Analyse and rank these final ${room.sport.toUpperCase()} squads.
Important: evaluate every picked player in each team. Give higher weight to last-season performance and current-form signals from the provided performance object. Explain rank with player-specific reasons.
\n${JSON.stringify(
        squads,
        null,
        2
      )}`

      const apiKey = process.env.GEMINI_API_KEY
      const configuredModels = process.env.GEMINI_MODELS
      const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODELS[0]

      let result = fallback
      let generatedBy = 'local-heuristic'

      let aiContent = null;
      let resolvedModel = model
      if (apiKey) {
        try {
          const geminiResult = await fetchGeminiAnalysisWithFallback({
            apiKey,
            model,
            models: configuredModels,
            systemPrompt,
            userPrompt,
          })
          aiContent = geminiResult.content
          resolvedModel = geminiResult.model
        } catch (aiErr) {
          console.error('Gemini analysis failed, using fallback:', aiErr.message)
          // The AI call failed, so we'll proceed with the local fallback.
        }
      } else {
        console.warn('GEMINI_API_KEY not set, using fallback analysis.')
      }

      if (aiContent) {
        const parsed = safeJsonParse(aiContent);
        result = normalizeAnalysis(parsed, squads, fallback, room);
        generatedBy = `gemini:${resolvedModel}`;
      }

      const analysisCriteria = isLegends
        ? [
            'IPL Career (50%)',
            'Last IPL (25%)',
            'T20 Career (25%)',
            'Runs & Wickets',
            'Strike Rate & Economy',
            'Fours/Sixes & WK Stumpings (if stored)',
            'No Current Form Impact',
            'Role Balance & Budget Efficiency',
            'Squad Size Completion Penalty',
          ]
        : undefined

      res.json({
        ...stripInternalAnalysisFields(result),
        mode: room.sport,
        mode_label: mode.label,
        room_code: roomCode,
        room_settings: {
          squad_limit: room.squad_limit,
          purse_lakhs: room.purse_lakhs,
          max_overseas: room.max_overseas,
          max_teams: mode.maxTeams,
        },
        ...(isLegends
          ? {
              analysis_criteria: analysisCriteria,
              legends_leaders: legendsLeaders,
              missing_stat_fields: [
                ...(!legendsLeaders?.boundary_data_present ? ['fours', 'sixes'] : []),
                ...(!legendsLeaders?.stumping_data_present ? ['stumpings'] : []),
              ],
            }
          : {}),
        participant_team_count: squads.length,
        generated_by: generatedBy,
      })
    } catch (e) {
      console.error('--- ANALYSIS ROUTE CRASH ---')
      console.error(`Error processing room: ${roomCode}`)
      console.error('Error message:', e.message)
      console.error('Error stack:', e.stack)
      console.error('--- END ANALYSIS CRASH ---')
      res.status(500).json({
        error: 'An unexpected error occurred during analysis.',
        details: e.message,
      })
    }
  })

  return router
}

createAnalysisRouter.DEFAULT_GEMINI_MODELS = DEFAULT_GEMINI_MODELS
createAnalysisRouter.buildGeminiModelCandidates = buildGeminiModelCandidates
createAnalysisRouter.isRetryableGeminiError = isRetryableGeminiError
createAnalysisRouter.fetchGeminiAnalysisWithFallback = fetchGeminiAnalysisWithFallback
createAnalysisRouter.buildFallbackAnalysis = buildFallbackAnalysis
createAnalysisRouter.normalizeAnalysis = normalizeAnalysis
createAnalysisRouter.getSquadCompletionPenalty = getSquadCompletionPenalty
createAnalysisRouter.stripInternalAnalysisFields = stripInternalAnalysisFields
createAnalysisRouter.computeLegendsStatBlockScore = computeLegendsStatBlockScore
createAnalysisRouter.computeLegendsLeaders = computeLegendsLeaders
createAnalysisRouter.getPlayerPerformanceSignals = getPlayerPerformanceSignals
createAnalysisRouter.estimatePlayerValue = estimatePlayerValue

module.exports = createAnalysisRouter
