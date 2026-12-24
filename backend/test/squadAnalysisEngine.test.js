const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { parseCsv } = require('../scripts/importIplLegendsCsv')
const {
  MODE_SCORING_CONFIG,
  scoreAllPlayers,
  selectBestPlayingXI,
  buildDeterministicAnalysis,
  mergeGeminiNarratives,
  extractBlockMetrics,
  auditPoolMetadata,
} = require('../src/utils/squadAnalysisEngine')

function makePlayer(overrides = {}) {
  return {
    id: overrides.id || overrides.name || Math.random().toString(36).slice(2),
    name: overrides.name || 'Player',
    role: overrides.role || 'batsman',
    country: overrides.is_overseas ? 'Australia' : 'India',
    is_overseas: Boolean(overrides.is_overseas),
    is_capped: true,
    batting_style: 'right_hand',
    bowling_style: overrides.bowling_style ?? 'none',
    price_paid: overrides.price_paid ?? 500,
    stats_total_ipl: overrides.stats_total_ipl || { matches: 100, runs: 3000, average: 35, strike_rate: 138, fifties: 20, hundreds: 2, highest_score: '105*', wickets: 0, economy: 0, best_bowling: '0/0' },
    stats_last_ipl: overrides.stats_last_ipl || { matches: 14, runs: 420, average: 35, strike_rate: 145, fifties: 3, hundreds: 0, highest_score: '82', wickets: 0, economy: 0, best_bowling: '0/0' },
    stats_total_t20: overrides.stats_total_t20 || { matches: 180, runs: 5200, average: 36, strike_rate: 136, fifties: 35, hundreds: 3, highest_score: '112*', wickets: 0, economy: 0, best_bowling: '0/0' },
    ...overrides,
  }
}

function makeBowler(name, style = 'right_arm_fast', wkts = 120, eco = 7.5, overrides = {}) {
  return makePlayer({
    name,
    role: 'bowler',
    bowling_style: style,
    stats_total_ipl: { matches: 100, runs: 80, average: 9, strike_rate: 95, fifties: 0, hundreds: 0, highest_score: '15*', wickets: wkts, economy: eco, best_bowling: '4/18' },
    stats_last_ipl: { matches: 14, runs: 10, average: 5, strike_rate: 90, fifties: 0, hundreds: 0, highest_score: '6', wickets: 16, economy: eco, best_bowling: '3/22' },
    stats_total_t20: { matches: 180, runs: 150, average: 10, strike_rate: 92, fifties: 0, hundreds: 0, highest_score: '18', wickets: wkts + 80, economy: eco, best_bowling: '5/19' },
    ...overrides,
  })
}

function makeAllRounder(name, style = 'right_arm_off_spin', overrides = {}) {
  return makePlayer({
    name,
    role: 'allrounder',
    bowling_style: style,
    stats_total_ipl: { matches: 140, runs: 2200, average: 28, strike_rate: 142, fifties: 10, hundreds: 0, highest_score: '78*', wickets: 95, economy: 7.4, best_bowling: '4/24' },
    stats_last_ipl: { matches: 14, runs: 260, average: 28, strike_rate: 145, fifties: 1, hundreds: 0, highest_score: '55', wickets: 12, economy: 7.6, best_bowling: '3/21' },
    stats_total_t20: { matches: 230, runs: 3600, average: 27, strike_rate: 140, fifties: 18, hundreds: 0, highest_score: '84*', wickets: 160, economy: 7.5, best_bowling: '4/20' },
    ...overrides,
  })
}

test('extractBlockMetrics never mistakes batting average/strike_rate for bowling stats', () => {
  const m = extractBlockMetrics({ matches: 158, runs: 75, average: 9.38, strike_rate: 87.21, wickets: 187, economy: 7.34, best_bowling: '5/10' })
  assert.equal(m.batAvg, 9.38)
  assert.equal(m.batSr, 87.21)
  assert.equal(m.bowlAvg, null)
  assert.equal(m.bowlSr, null)
  assert.equal(m.fours, null)
  assert.equal(m.sixes, null)
  assert.equal(m.catches, null)
  assert.equal(m.stumpings, null)
})

test('Legends mode gives ZERO weight to Last IPL and Current Form (retired player not penalized)', () => {
  assert.equal(MODE_SCORING_CONFIG.ipl_legends.componentWeights.last_ipl, 0)
  assert.equal(MODE_SCORING_CONFIG.ipl_legends.componentWeights.recent_t20, 0)
  assert.equal(MODE_SCORING_CONFIG.ipl_legends.componentWeights.total_ipl, 0.75)
  assert.equal(MODE_SCORING_CONFIG.ipl_legends.componentWeights.total_t20, 0.25)

  const activeStar = makePlayer({ id: 'a', name: 'Active Star' })
  const retiredIdentical = makePlayer({
    id: 'b',
    name: 'Retired Star',
    stats_last_ipl: { matches: 0, runs: 0, wickets: 0, average: 0, strike_rate: 0, economy: 0 },
  })
  const scored = scoreAllPlayers([activeStar, retiredIdentical], 'ipl_legends')
  assert.equal(scored[0].player_score, scored[1].player_score)
  assert.equal(scored[0].component_scores.recent_t20, null)
})

test('Normal IPL redistributes missing recent_t20 cleanly without penalizing inactive players', () => {
  const p = makePlayer({ id: 'x', name: 'Veteran', stats_recent_t20: undefined })
  const [scored] = scoreAllPlayers([p], 'ipl')
  assert.ok(scored.player_score >= 0 && scored.player_score <= 100)
  assert.ok(scored.redistributed_components.includes('recent_t20'))
})

test('incomplete squad penalty applies 2.5 per missing player (15/20 = 12.5 pts) capped at 18', () => {
  const baseSquad = [
    makePlayer({ name: 'Bat1', role: 'batsman' }),
    makePlayer({ name: 'Bat2', role: 'batsman' }),
    makePlayer({ name: 'Bat3', role: 'batsman' }),
    makePlayer({ name: 'Bat4', role: 'batsman' }),
    makePlayer({ name: 'Bat5', role: 'batsman' }),
    makePlayer({ name: 'WK1', role: 'wicketkeeper' }),
    makeAllRounder('AR1', 'right_arm_off_spin'),
    makeAllRounder('AR2', 'right_arm_medium'),
    makeAllRounder('AR3', 'left_arm_orthodox'),
    makeBowler('Bowl1', 'right_arm_fast', 150, 7.2),
    makeBowler('Bowl2', 'right_arm_fast_medium', 120, 7.7),
    makeBowler('Bowl3', 'left_arm_fast_medium', 100, 8.0),
    makeBowler('Bowl4', 'right_arm_leg_spin', 130, 7.3),
    makePlayer({ name: 'Bat6', role: 'batsman' }),
    makePlayer({ name: 'WK2', role: 'wicketkeeper' }),
  ]

  const res = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 20, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'CSK', owner: 'A', purse_spent: 10000, purse_remaining: 2000, players: baseSquad }],
    baseSquad
  )
  assert.equal(res.ranked_teams[0].incomplete_penalty, 12.5)
  assert.equal(res.ranked_teams[0].xi_valid, false)
  assert.equal(res.ranked_teams[0].xi_compliance_status, 'unverified')
  assert.deepEqual(res.ranked_teams[0].xi_unverified_checks, ['openers'])
  assert.equal(res.ranked_teams[0].best_xi_players.length, 11)
  assert.equal(res.ranked_teams[0].bench_players.length, 4)

  // Missing 10 players should cap incomplete penalty at 18
  const shortRes = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 25, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'MI', owner: 'B', purse_spent: 8000, purse_remaining: 4000, players: baseSquad }],
    baseSquad
  )
  assert.equal(shortRes.ranked_teams[0].incomplete_penalty, 18)
})

test('penalties apply for missing WK (-8), missing spinner (-5), and verified missing openers (-4 each)', () => {
  const noWkNoSpin = [
    makePlayer({ name: 'B1', role: 'batsman', is_opener: false }),
    makePlayer({ name: 'B2', role: 'batsman', is_opener: false }),
    makePlayer({ name: 'B3', role: 'batsman', is_opener: false }),
    makePlayer({ name: 'B4', role: 'batsman', is_opener: false }),
    makePlayer({ name: 'B5', role: 'batsman', is_opener: false }),
    makeAllRounder('AR1', 'right_arm_medium', { is_opener: false }),
    makeAllRounder('AR2', 'right_arm_medium', { is_opener: false }),
    makeBowler('P1', 'right_arm_fast', 140, 7.5, { is_opener: false }),
    makeBowler('P2', 'right_arm_fast_medium', 120, 7.6, { is_opener: false }),
    makeBowler('P3', 'left_arm_fast', 110, 7.8, { is_opener: false }),
    makeBowler('P4', 'right_arm_medium', 90, 8.1, { is_opener: false }),
  ]

  const scored = scoreAllPlayers(noWkNoSpin, 'ipl_legends')
  const xi = selectBestPlayingXI(scored, { maxOverseas: 4, openerMetadataAvailable: true })
  assert.equal(xi.isValid, false)
  // No WK (8) + No spinner (5) + 2 missing openers (8) = 21
  assert.equal(xi.structuralPenalty, 21)

  // When opener metadata is NOT available, zero opener penalty!
  const xiNoOpenerMeta = selectBestPlayingXI(scored, { maxOverseas: 4, openerMetadataAvailable: false })
  assert.equal(xiNoOpenerMeta.structuralPenalty, 13) // 8 + 5 only
})

test('incomplete squad (<11 players) never invents players', () => {
  const tiny = scoreAllPlayers([makePlayer({ name: 'Solo' }), makeBowler('B1')], 'ipl_legends')
  const xi = selectBestPlayingXI(tiny, { maxOverseas: 4 })
  assert.equal(xi.xi.length, 2)
  assert.equal(xi.isValid, false)
  assert.ok(xi.deficiencies.some((d) => d.key === 'incomplete_xi'))
})

test('Best XI enforces max 4 overseas players even when 6 overseas stars have higher scores', () => {
  const squad = [
    ...Array.from({ length: 6 }, (_, i) => makePlayer({
      name: `OS${i}`,
      role: i === 0 ? 'wicketkeeper' : 'batsman',
      is_overseas: true,
      stats_total_ipl: { matches: 200, runs: 7000, average: 45, strike_rate: 160, fifties: 50, hundreds: 6, highest_score: '150*' },
    })),
    makePlayer({ name: 'IND1', role: 'batsman' }),
    makePlayer({ name: 'IND2', role: 'batsman' }),
    makePlayer({ name: 'IND3', role: 'batsman' }),
    makePlayer({ name: 'IND4', role: 'wicketkeeper' }),
    makeAllRounder('IND_AR1', 'right_arm_off_spin'),
    makeAllRounder('IND_AR2', 'right_arm_medium'),
    makeBowler('IND_B1', 'right_arm_fast'),
    makeBowler('IND_B2', 'right_arm_fast_medium'),
    makeBowler('IND_B3', 'right_arm_leg_spin'),
  ]
  const scored = scoreAllPlayers(squad, 'ipl_legends')
  const xi = selectBestPlayingXI(scored, { maxOverseas: 4 })
  assert.equal(xi.xi.length, 11)
  assert.ok(xi.counts.overseas <= 4)
  assert.equal(xi.isValid, false)
  assert.equal(xi.complianceStatus, 'unverified')
  assert.deepEqual(xi.unverifiedChecks, ['openers'])
})

test('mergeGeminiNarratives NEVER alters scores, rankings, penalties, or winner', () => {
  const teamA = [makePlayer({ name: 'Star1' }), makePlayer({ name: 'WK1', role: 'wicketkeeper' })]
  const teamB = [makePlayer({ name: 'Avg1', stats_total_ipl: { matches: 20, runs: 200, average: 15, strike_rate: 105, fifties: 0, hundreds: 0, highest_score: '30' } })]
  const det = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 12, purse_lakhs: 12000, max_overseas: 5 },
    [
      { team_name: 'Alpha', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: teamA },
      { team_name: 'Beta', owner: 'B', purse_spent: 5000, purse_remaining: 7000, players: teamB },
    ]
  )
  const merged = mergeGeminiNarratives(det, {
    ranked_teams: [
      { team_name: 'Beta', rank: 1, overall_score: 99, strengths: ['Fake hype'], analysis: 'AI tries to hijack.' },
      { team_name: 'Alpha', rank: 2, overall_score: 10, weaknesses: ['Fake weak'], analysis: 'Commentary here.' },
    ],
    tournament_summary: 'Deterministic order preserved.',
  })
  assert.equal(merged.ranked_teams[0].team_name, det.ranked_teams[0].team_name)
  assert.equal(merged.ranked_teams[0].overall_score, det.ranked_teams[0].overall_score)
  assert.equal(merged.ranked_teams[0].rank, 1)
  assert.equal(merged.ranked_teams[1].overall_score, det.ranked_teams[1].overall_score)
  assert.equal(merged.tournament_summary, 'Deterministic order preserved.')
})

test('real 150-player Legends CSV stays 0–100 and marks missing-data awards unavailable', () => {
  const csvPath = path.resolve(__dirname, '../../supabase/data/ipl_legends_ready_for_supabase.csv')
  if (!fs.existsSync(csvPath)) return
  const { records } = parseCsv(fs.readFileSync(csvPath, 'utf8'))
  const players = records.map((r) => ({
    ...r,
    is_overseas: String(r.is_overseas).toLowerCase() === 'true',
    is_capped: String(r.is_capped).toLowerCase() === 'true',
    base_price_lakhs: Number(r.base_price_lakhs),
    price_paid: Number(r.base_price_lakhs) * 2,
    stats_last_ipl: JSON.parse(r.stats_last_ipl || '{}'),
    stats_total_ipl: JSON.parse(r.stats_total_ipl || '{}'),
    stats_total_t20: JSON.parse(r.stats_total_t20 || '{}'),
  }))

  const audit = auditPoolMetadata(players)
  assert.equal(audit.total_players, 150)
  assert.equal(audit.opener_metadata_available, false)
  assert.equal(audit.missing_counts.fours, 150)
  assert.equal(audit.missing_counts.sixes, 150)
  assert.equal(audit.missing_counts.stumpings, 150)

  const scored = scoreAllPlayers(players, 'ipl_legends')
  assert.ok(scored.every((p) => p.player_score >= 0 && p.player_score <= 100))

  // Distribute into 8 teams deterministically
  const teams = Array.from({ length: 8 }, (_, i) => ({
    team_name: `Team ${i + 1}`,
    owner: `Owner ${i + 1}`,
    purse_spent: 10000,
    purse_remaining: 2000,
    players: players.filter((_, idx) => idx % 8 === i),
  }))

  const result = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 15, purse_lakhs: 12000, max_overseas: 6 },
    teams,
    players
  )
  assert.equal(result.ranked_teams.length, 8)
  assert.equal(result.awards.length, 24)
  assert.equal(result.awards.find((a) => a.key === 'six_machine').status, 'unavailable')
  assert.equal(result.awards.find((a) => a.key === 'boundary_king').status, 'unavailable')
  assert.equal(result.awards.find((a) => a.key === 'golden_gloves').status, 'unavailable')
  assert.equal(result.awards.find((a) => a.key === 'best_opening_pair').status, 'unavailable')
  assert.equal(result.awards.find((a) => a.key === 'orange_cap_legacy').status, 'awarded')
  assert.equal(result.awards.find((a) => a.key === 'purple_cap_legacy').status, 'awarded')
  assert.equal(result.awards.find((a) => a.key === 'peak_match_winner').status, 'awarded')
  assert.equal(result.awards.find((a) => a.key === 'best_indian_player').status, 'awarded')
  assert.equal(result.awards.find((a) => a.key === 'best_overseas_player').status, 'awarded')
})

test('AUDIT #6a: all-batsmen squad avoids double-counting bowling option deficiency and respects structural cap 30', () => {
  const batsmen = Array.from({ length: 11 }, (_, i) =>
    makePlayer({ id: `bat-${i}`, name: `Bat ${i + 1}`, role: 'batsman', is_opener: false })
  )
  // Opener metadata NOT verified in pool -> -8 (no WK) -9 (3 bowl) -6 (2 AR) -5 (no spin) = 28 (0 netBowlOptionMissing!)
  const unverifiedRes = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 11, purse_lakhs: 12000, max_overseas: 5 },
    [{ team_name: 'BatOnly', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: batsmen }],
    batsmen.map((b) => ({ ...b, is_opener: undefined }))
  )
  const uTeam = unverifiedRes.ranked_teams[0]
  assert.equal(uTeam.xi_compliance_status, 'invalid')
  assert.equal(uTeam.raw_structural_penalty, 28)
  assert.equal(uTeam.structural_penalty, 28)
  assert.equal(uTeam.structural_cap_applied, false)
  assert.equal(uTeam.penalty_breakdown.some((p) => p.key === 'missing_bowling_option'), false)

  // With verified opener metadata (0 openers selected) -> raw 36 capped at 30!
  const verifiedPool = [
    ...batsmen,
    makePlayer({ id: 'op-ref', name: 'Opener Ref', role: 'batsman', is_opener: true }),
  ]
  const verifiedRes = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 11, purse_lakhs: 12000, max_overseas: 5 },
    [{ team_name: 'BatOnly', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: batsmen }],
    verifiedPool
  )
  const vTeam = verifiedRes.ranked_teams[0]
  assert.equal(vTeam.xi_compliance_status, 'invalid')
  assert.equal(vTeam.raw_structural_penalty, 36)
  assert.equal(vTeam.structural_penalty, 30)
  assert.equal(vTeam.structural_cap_applied, true)
})

test('AUDIT #6b: missing WK, missing spinner, no verified openers, and incomplete squad cap at 18', () => {
  const noWk = [
    makePlayer({ id: 'b1', name: 'B1', is_opener: true }),
    makePlayer({ id: 'b2', name: 'B2', is_opener: true }),
    makePlayer({ id: 'b3', name: 'B3' }),
    makePlayer({ id: 'b4', name: 'B4' }),
    makeAllRounder('AR1', 'right_arm_off_spin', { id: 'a1' }),
    makeAllRounder('AR2', 'right_arm_medium', { id: 'a2' }),
    makeBowler('BL1', 'right_arm_fast', 120, 7.5, { id: 'bl1' }),
    makeBowler('BL2', 'right_arm_fast', 120, 7.5, { id: 'bl2' }),
    makeBowler('BL3', 'right_arm_leg_spin', 120, 7.5, { id: 'bl3' }),
    makeBowler('BL4', 'left_arm_fast', 120, 7.5, { id: 'bl4' }),
    makePlayer({ id: 'b5', name: 'B5' }),
  ]
  const rNoWk = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 11, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'NoWK', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: noWk }],
    noWk
  ).ranked_teams[0]
  assert.equal(rNoWk.xi_compliance_status, 'invalid')
  assert.equal(rNoWk.xi_valid, false)
  assert.equal(rNoWk.structural_penalty, 8)

  const noSpin = [
    ...noWk.slice(0, 4),
    makePlayer({ id: 'wk1', name: 'WK1', role: 'wicketkeeper' }),
    makeAllRounder('AR1', 'right_arm_medium', { id: 'a1' }),
    makeAllRounder('AR2', 'right_arm_medium', { id: 'a2' }),
    makeBowler('BL1', 'right_arm_fast', 120, 7.5, { id: 'bl1' }),
    makeBowler('BL2', 'right_arm_fast', 120, 7.5, { id: 'bl2' }),
    makeBowler('BL3', 'left_arm_fast', 120, 7.5, { id: 'bl3' }),
    makeBowler('BL4', 'right_arm_fast_medium', 120, 7.5, { id: 'bl4' }),
  ]
  const rNoSpin = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 11, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'NoSpin', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: noSpin }],
    noSpin
  ).ranked_teams[0]
  assert.equal(rNoSpin.xi_compliance_status, 'invalid')
  assert.equal(rNoSpin.structural_penalty, 5)

  // Verified valid XI (all checks incl. openers verified & satisfied)
  const validXI = [
    makePlayer({ id: 'op1', name: 'Op1', is_opener: true }),
    makePlayer({ id: 'op2', name: 'Op2', is_opener: true }),
    makePlayer({ id: 'b3', name: 'B3' }),
    makePlayer({ id: 'wk1', name: 'WK1', role: 'wicketkeeper' }),
    makeAllRounder('AR1', 'right_arm_off_spin', { id: 'a1' }),
    makeAllRounder('AR2', 'right_arm_medium', { id: 'a2' }),
    makeBowler('BL1', 'right_arm_fast', 120, 7.5, { id: 'bl1' }),
    makeBowler('BL2', 'right_arm_fast', 120, 7.5, { id: 'bl2' }),
    makeBowler('BL3', 'right_arm_leg_spin', 120, 7.5, { id: 'bl3' }),
    makeBowler('BL4', 'left_arm_fast', 120, 7.5, { id: 'bl4' }),
    makePlayer({ id: 'b4', name: 'B4' }),
  ]
  const rValid = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 11, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'ValidXI', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: validXI }],
    validXI
  ).ranked_teams[0]
  assert.equal(rValid.xi_compliance_status, 'valid')
  assert.equal(rValid.xi_valid, true)
  assert.equal(rValid.structural_penalty, 0)

  // No verified openers (when pool HAS opener metadata via separate reference opener) -> -8 penalty
  const noOpeners = validXI.map((p) => ({ ...p, is_opener: false }))
  const noOpenersPool = [...noOpeners, makePlayer({ id: 'op-ref-other', name: 'OtherOpener', is_opener: true })]
  const rNoOpeners = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 11, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'NoOp', owner: 'A', purse_spent: 5000, purse_remaining: 7000, players: noOpeners }],
    noOpenersPool
  ).ranked_teams[0]
  assert.equal(rNoOpeners.xi_compliance_status, 'invalid')
  assert.equal(rNoOpeners.structural_penalty, 8)

  // Extremely incomplete squad: 5/20 -> raw 37.5 capped at 18
  const rCap18 = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 20, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'Short5', owner: 'A', purse_spent: 2000, purse_remaining: 10000, players: validXI.slice(0, 5) }],
    validXI
  ).ranked_teams[0]
  assert.equal(rCap18.xi_compliance_status, 'incomplete')
  assert.equal(rCap18.raw_incomplete_penalty, 37.5)
  assert.equal(rCap18.incomplete_penalty, 18)
  assert.equal(rCap18.incomplete_cap_applied, true)
})

test('AUDIT #8 & #9: identical squads ignore hostile Gemini payloads & stay mode-isolated', () => {
  const squad = [
    makePlayer({ id: 'op1', name: 'Star', is_opener: true, stats_last_ipl: { matches: 14, runs: 680, average: 58, strike_rate: 168, fifties: 6, hundreds: 1, highest_score: '115*' } }),
    makePlayer({ id: 'op2', name: 'Legend', is_opener: true, stats_last_ipl: { matches: 0, runs: 0, average: 0, strike_rate: 0, fifties: 0, hundreds: 0, highest_score: '0' } }),
    makePlayer({ id: 'b3', name: 'B3', stats_last_ipl: { matches: 14, runs: 520, average: 44, strike_rate: 152, fifties: 4, hundreds: 0, highest_score: '89*' } }),
    makePlayer({ id: 'wk1', name: 'WK1', role: 'wicketkeeper' }),
    makeAllRounder('AR1', 'right_arm_off_spin', { id: 'a1' }),
    makeAllRounder('AR2', 'right_arm_medium', { id: 'a2' }),
    makeBowler('BL1', 'right_arm_fast', 140, 7.1, { id: 'bl1' }),
    makeBowler('BL2', 'right_arm_fast', 125, 7.4, { id: 'bl2' }),
    makeBowler('BL3', 'right_arm_leg_spin', 150, 7.0, { id: 'bl3' }),
    makeBowler('BL4', 'left_arm_fast', 110, 7.9, { id: 'bl4' }),
    makePlayer({ id: 'b4', name: 'B4' }),
  ]
  const detIpl = buildDeterministicAnalysis(
    { sport: 'ipl', squad_limit: 11, purse_lakhs: 12000, max_overseas: 8 },
    [{ team_name: 'TeamA', owner: 'X', purse_spent: 4000, purse_remaining: 8000, players: squad }],
    squad
  )
  const detLegends = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 11, purse_lakhs: 12000, max_overseas: 5 },
    [{ team_name: 'TeamA', owner: 'X', purse_spent: 4000, purse_remaining: 8000, players: squad }],
    squad
  )
  // Mode isolation: weights, criteria, and scores differ independently
  assert.equal(detIpl.mode, 'ipl')
  assert.equal(detLegends.mode, 'ipl_legends')
  assert.ok(detIpl.ranked_teams[0].overall_score > 0)
  assert.ok(detLegends.ranked_teams[0].overall_score > 0)
  assert.notEqual(detIpl.ranked_teams[0].overall_score, detLegends.ranked_teams[0].overall_score)
  assert.equal(detLegends.scoring_config.componentWeights.last_ipl, 0)
  assert.equal(detIpl.scoring_config.componentWeights.last_ipl, 0.45)

  // Identical squads across two completely different hostile Gemini outputs
  const merged1 = mergeGeminiNarratives(detLegends, {
    ranked_teams: [{ team_name: 'TeamA', rank: 99, overall_score: 1, total_penalty: 50, xi_valid: true, xi_compliance_status: 'valid', analysis: 'Resp 1' }],
    tournament_summary: 'Summary 1',
  })
  const merged2 = mergeGeminiNarratives(detLegends, {
    ranked_teams: [{ team_name: 'TeamA', rank: 1, overall_score: 100, total_penalty: 0, xi_valid: false, xi_compliance_status: 'invalid', analysis: 'Resp 2' }],
    tournament_summary: 'Summary 2',
  })
  assert.equal(merged1.ranked_teams[0].overall_score, detLegends.ranked_teams[0].overall_score)
  assert.equal(merged2.ranked_teams[0].overall_score, detLegends.ranked_teams[0].overall_score)
  assert.equal(merged1.ranked_teams[0].total_penalty, merged2.ranked_teams[0].total_penalty)
  assert.equal(merged1.ranked_teams[0].xi_compliance_status, merged2.ranked_teams[0].xi_compliance_status)
  assert.equal(merged1.ranked_teams[0].rank, merged2.ranked_teams[0].rank)
})

test('V2 FINAL: zero-cost Cricsheet cache enriches all 150 Legends (44 primary, 10 secondary), activates 24/24 awards & caps combined penalty at 30', () => {
  const { loadLocalEnrichmentCache, buildEnrichmentMap, mergePlayerEnrichment } = require('../src/utils/statsEnrichment')
  const csvPath = path.resolve(__dirname, '../../supabase/data/ipl_legends_ready_for_supabase.csv')
  if (!fs.existsSync(csvPath)) return

  const cache = loadLocalEnrichmentCache()
  assert.ok(cache, 'enrichmentCache.json must exist')
  assert.equal(cache.cost_inr, 0)
  assert.equal(cache.summaries.ipl_legends.total, 150)
  assert.equal(cache.summaries.ipl_legends.matched, 150)
  assert.equal(cache.summaries.ipl_legends.primary_openers, 44)
  assert.equal(cache.summaries.ipl_legends.secondary_openers, 10)
  assert.equal(cache.summaries.ipl_legends.qualified_openers_total, 54)

  const enrichmentMap = buildEnrichmentMap('ipl_legends', cache, [])
  const { records } = parseCsv(fs.readFileSync(csvPath, 'utf8'))
  const rawPlayers = records.map((r) => ({
    ...r,
    is_overseas: String(r.is_overseas).toLowerCase() === 'true',
    is_capped: String(r.is_capped).toLowerCase() === 'true',
    base_price_lakhs: Number(r.base_price_lakhs),
    price_paid: Number(r.base_price_lakhs) * 2,
    stats_last_ipl: JSON.parse(r.stats_last_ipl || '{}'),
    stats_total_ipl: JSON.parse(r.stats_total_ipl || '{}'),
    stats_total_t20: JSON.parse(r.stats_total_t20 || '{}'),
  }))
  const enriched = rawPlayers.map((p) => mergePlayerEnrichment(p, enrichmentMap))

  // Original player objects remain completely untouched (non-destructive merge)
  assert.equal(rawPlayers[0].stats_total_ipl.fours, undefined)
  assert.equal(rawPlayers[0].opener_classification, undefined)
  assert.ok(enriched.find((p) => p.name === 'Virat Kohli').stats_total_ipl.fours > 700)
  assert.equal(enriched.find((p) => p.name === 'Virat Kohli').opener_classification, 'primary')
  assert.equal(enriched.find((p) => p.name === 'Ambati Rayudu').opener_classification, 'secondary')
  assert.equal(enriched.find((p) => p.name === 'MS Dhoni').stats_total_ipl.stumpings, 47)
  assert.equal(enriched.find((p) => p.name === 'MS Dhoni').stats_total_ipl.catches ?? null, null)

  // All 24 awards activate on enriched 8-team Legends auction
  const teams = Array.from({ length: 8 }, (_, i) => ({
    team_name: `Team ${i + 1}`,
    owner: `Owner ${i + 1}`,
    purse_spent: 10000,
    purse_remaining: 2000,
    players: enriched.filter((_, idx) => idx % 8 === i),
  }))
  const fullRes = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 15, purse_lakhs: 12000, max_overseas: 6 },
    teams,
    enriched
  )
  assert.equal(fullRes.scoring_version, '2.0.0')
  assert.equal(fullRes.awards.length, 24)
  assert.equal(fullRes.awards.find((a) => a.key === 'six_machine').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'boundary_king').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'golden_gloves').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'best_opening_pair').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'peak_match_winner').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'best_indian_player').status, 'awarded')
  assert.equal(fullRes.awards.find((a) => a.key === 'best_overseas_player').status, 'awarded')

  // Combined penalty cap = 30 (even when incomplete 18 + structural 28 = raw 46)
  const tinyTeam = buildDeterministicAnalysis(
    { sport: 'ipl_legends', squad_limit: 20, purse_lakhs: 12000, max_overseas: 6 },
    [{ team_name: 'Tiny', owner: 'Z', purse_spent: 500, purse_remaining: 11500, players: enriched.filter((p) => p.role === 'batsman').slice(0, 3) }],
    enriched
  ).ranked_teams[0]
  assert.equal(tinyTeam.incomplete_penalty, 18)
  assert.ok(tinyTeam.raw_combined_penalty > 30)
  assert.equal(tinyTeam.total_penalty, 30)
  assert.equal(tinyTeam.combined_cap_applied, true)
})

test('SNAPSHOT IMMUTABILITY: one per finished room (UNIQUE room_id), version-independent lookup, never freezes unfinished room', async () => {
  const { loadAnalysisSnapshot, saveAnalysisSnapshotOnce } = require('../src/utils/statsEnrichment')
  const store = new Map()
  const mockSupabase = {
    from(table) {
      assert.equal(table, 'room_analysis_snapshots')
      return {
        _filters: {},
        select() { return this },
        eq(k, v) { this._filters[k] = v; return this },
        async maybeSingle() {
          // Strict lookup by room_id only (no scoring_version dependency!)
          assert.equal(this._filters.scoring_version, undefined)
          return { data: store.get(this._filters.room_id) || null, error: null }
        },
        async insert(row) {
          if (store.has(row.room_id)) return { error: { code: '23505', message: 'duplicate key value' } }
          store.set(row.room_id, { analysis_payload: row.analysis_payload, created_at: '2026-12-24T04:00:00Z', scoring_version: row.scoring_version })
          return { error: null }
        },
      }
    },
  }

  // Must NEVER freeze an unfinished room
  for (const st of ['waiting', 'active', 'paused', 'unsold_round', 'unsold_selection']) {
    const skipped = await saveAnalysisSnapshotOnce(mockSupabase, {
      roomId: 'room-open', roomCode: 'OPEN01', roomStatus: st, auctionMode: 'ipl', scoringVersion: '2.0.0',
      payload: { ranked_teams: [{ team_name: 'Temp', overall_score: 50 }] },
    })
    assert.equal(skipped.saved, false)
    assert.equal(skipped.skippedReason, 'room_not_finished')
  }
  assert.equal(store.size, 0)

  const first = await saveAnalysisSnapshotOnce(mockSupabase, {
    roomId: 'room-1', roomCode: 'ABC123', roomStatus: 'finished', auctionMode: 'ipl_legends', scoringVersion: '2.0.0',
    dataCutoffDate: '2026-05-31', enrichmentSource: 'cricsheet',
    payload: { ranked_teams: [{ team_name: 'WinnerA', overall_score: 62.5 }] },
  })
  assert.equal(first.saved, true)
  assert.equal(first.snapshot.snapshot_frozen, true)

  // Future scoring version attempt on same room_id must NOT overwrite!
  const second = await saveAnalysisSnapshotOnce(mockSupabase, {
    roomId: 'room-1', roomCode: 'ABC123', roomStatus: 'finished', auctionMode: 'ipl_legends', scoringVersion: '3.0.0',
    dataCutoffDate: '2027-01-01', enrichmentSource: 'cricsheet',
    payload: { ranked_teams: [{ team_name: 'HijackB', overall_score: 99.9 }] },
  })
  assert.equal(second.saved, false)
  assert.equal(second.alreadyFrozen, true)
  assert.equal(second.snapshot.ranked_teams[0].team_name, 'WinnerA')
  assert.equal(second.snapshot.ranked_teams[0].overall_score, 62.5)

  const loaded = await loadAnalysisSnapshot(mockSupabase, 'room-1')
  assert.equal(loaded.snapshot_frozen, true)
  assert.equal(loaded.ranked_teams[0].team_name, 'WinnerA')

  // Missing table (42P01) must fail gracefully without crashing
  const missingTableSupabase = {
    from() {
      return {
        select() { return this },
        eq() { return this },
        async maybeSingle() { return { data: null, error: { code: '42P01', message: 'relation does not exist' } } },
        async insert() { return { error: { code: '42P01', message: 'relation does not exist' } } },
      }
    },
  }
  assert.equal(await loadAnalysisSnapshot(missingTableSupabase, 'room-x'), null)
  const fallbackSave = await saveAnalysisSnapshotOnce(missingTableSupabase, {
    roomId: 'room-x', roomCode: 'XYZ', roomStatus: 'finished', auctionMode: 'ipl', scoringVersion: '2.0.0',
    payload: { ok: true },
  })
  assert.equal(fallbackSave.saved, false)
  assert.equal(fallbackSave.snapshot.ok, true)
})
