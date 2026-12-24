const test = require('node:test')
const assert = require('node:assert/strict')
const {
  getAuctionMode,
  buildPlayerEmbed,
  buildLotInsertRow,
  buildSquadPickInsertRow,
  validateAndNormalizeRoomSettings,
} = require('../src/utils/auctionModes')
const { parseCsv, validateAndMapRows, deterministicUuid } = require('../scripts/importIplLegendsCsv')

test('mode isolation separates players table and FK columns cleanly', () => {
  const ipl = getAuctionMode('ipl')
  const legends = getAuctionMode('ipl_legends')

  assert.equal(ipl.playerTable, 'players')
  assert.equal(ipl.playerFkColumn, 'player_id')
  assert.equal(ipl.maxTeams, 10)
  assert.equal(ipl.filterBySport, true)
  assert.equal(ipl.hasPendingAnalysis, false)

  assert.equal(legends.playerTable, 'ipl_legends_players')
  assert.equal(legends.playerFkColumn, 'legend_player_id')
  assert.equal(legends.maxTeams, 8)
  assert.equal(legends.exactTeams, false)
  assert.equal(legends.filterBySport, false)
  assert.equal(legends.hasPendingAnalysis, false)

  assert.equal(buildPlayerEmbed('ipl', 'name, role'), 'player:players(name, role)')
  assert.equal(buildPlayerEmbed('ipl_legends', 'name, role'), 'player:ipl_legends_players(name, role)')
})

test('lot and squad_pick inserts use mutually exclusive foreign keys', () => {
  const iplLot = buildLotInsertRow({ roomId: 'r1', sport: 'ipl', player: { id: 'p-1', base_price_lakhs: 200 }, lotNumber: 1 })
  assert.equal(iplLot.player_id, 'p-1')
  assert.equal('legend_player_id' in iplLot, false)

  const legLot = buildLotInsertRow({ roomId: 'r2', sport: 'ipl_legends', player: { id: 'l-1', base_price_lakhs: 200 }, lotNumber: 1 })
  assert.equal(legLot.legend_player_id, 'l-1')
  assert.equal('player_id' in legLot, false)

  const iplPick = buildSquadPickInsertRow({ roomId: 'r1', teamId: 't1', lot: { id: 'lot1', player_id: 'p-1' }, sport: 'ipl', amountLakhs: 500 })
  assert.equal(iplPick.player_id, 'p-1')
  assert.equal('legend_player_id' in iplPick, false)

  const legPick = buildSquadPickInsertRow({ roomId: 'r2', teamId: 't2', lot: { id: 'lot2', legend_player_id: 'l-1' }, sport: 'ipl_legends', amountLakhs: 750 })
  assert.equal(legPick.legend_player_id, 'l-1')
  assert.equal('player_id' in legPick, false)
})

test('validateAndNormalizeRoomSettings enforces Legends limits without touching normal IPL', () => {
  // Normal IPL unchanged
  const iplOk = validateAndNormalizeRoomSettings('ipl', { purseLakhs: 12000, squadLimit: 25, maxOverseas: 8, playerOrder: 'shuffled' })
  assert.equal(iplOk.ok, true)
  assert.equal(iplOk.settings.max_teams, 10)
  assert.equal(iplOk.settings.squad_limit, 25)
  assert.equal(iplOk.settings.max_overseas, 8)

  // Legends valid options
  for (const sq of [12, 13, 14, 15, 16]) {
    for (const ov of [4, 5, 6]) {
      const ok = validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 12000, squadLimit: sq, maxOverseas: ov })
      assert.equal(ok.ok, true)
      assert.equal(ok.settings.max_teams, 8)
    }
  }

  // Legends rejects out-of-range squad / overseas
  assert.equal(validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 12000, squadLimit: 11, maxOverseas: 5 }).ok, false)
  assert.equal(validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 12000, squadLimit: 25, maxOverseas: 5 }).ok, false)
  assert.equal(validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 12000, squadLimit: 15, maxOverseas: 3 }).ok, false)
  assert.equal(validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 12000, squadLimit: 15, maxOverseas: 8 }).ok, false)
  assert.equal(validateAndNormalizeRoomSettings('ipl_legends', { purseLakhs: 20000, squadLimit: 15, maxOverseas: 5 }).ok, false)

  // Kabaddi disabled for room creation
  assert.equal(validateAndNormalizeRoomSettings('kabaddi', { purseLakhs: 400, squadLimit: 15, maxOverseas: 4 }).ok, false)
})

test('CSV parser and validator enforce 150 legends (80 Indian, 70 overseas) and force isolated sport', () => {
  const header = 'id,sport,name,country,is_overseas,is_capped,role,batting_style,bowling_style,base_price_lakhs,previous_team,stats_last_ipl,stats_total_ipl,stats_total_t20,photo_url'
  const lines = [header]
  for (let i = 1; i <= 150; i++) {
    const isOverseas = i > 80
    const country = isOverseas ? 'Australia' : 'India'
    const role = i % 4 === 0 ? 'wicketkeeper' : i % 3 === 0 ? 'allrounder' : i % 2 === 0 ? 'bowler' : 'batsman'
    lines.push(
      `leg-${i},ipl,Legend ${i},${country},${isOverseas},true,${role},right_hand,none,200,RCB,"{""matches"":10,""runs"":300}","{""matches"":100,""runs"":3000}","{""matches"":150,""runs"":4500}",https://example.com/${i}.jpg`
    )
  }

  const { records } = parseCsv(lines.join('\n'))
  const result = validateAndMapRows(records)
  assert.equal(result.errors.length, 0)
  assert.equal(result.mapped.length, 150)
  assert.equal(result.indianCount, 80)
  assert.equal(result.overseasCount, 70)
  assert.ok(result.mapped.every((p) => p.sport === 'ipl_legends'))
  assert.equal(result.mapped[0].id, deterministicUuid('leg-1'))
  assert.equal(result.mapped[0].stats_last_ipl.runs, 300)

  // Duplicate ID should fail validation
  const dup = [...records]
  dup[1] = { ...dup[0], name: 'Different Name' }
  const dupRes = validateAndMapRows(dup)
  assert.ok(dupRes.errors.some((e) => e.includes('duplicate player ID')))
})
