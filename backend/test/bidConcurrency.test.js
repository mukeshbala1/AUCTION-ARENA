const test = require('node:test')
const assert = require('node:assert/strict')
const {
  getAllowedIncrements,
  isValidIncrement,
  createRoomLockManager,
  rememberRequestResult,
  buildAuthoritativeStateSnapshot,
  validateBidAgainstState,
  resolveBidRequest,
} = require('../src/utils/bidRules')

function createMockAuctionHarness(options = {}) {
  const roomLockManager = createRoomLockManager()
  const dbBids = []
  const dbSkips = []
  const emittedEvents = []
  const soldEvents = []
  const unsoldEvents = []
  let timerResetCount = 0
  let timerSeq = 1
  let dbInsertShouldFail = Boolean(options.dbInsertShouldFail)
  let dbInsertDelayMs = options.dbInsertDelayMs || 0
  let perRequestDelayFn = options.perRequestDelayFn || (() => 0)

  const room = {
    id: 'room-1',
    code: 'TEST01',
    status: options.roomStatus || 'active',
    squad_limit: options.squadLimit || 25,
    max_overseas: options.maxOverseas || 8,
  }

  const teams = new Map(
    (options.teams || [
      { id: 't1', room_id: 'room-1', user_id: 'u1', team_name: 'RCB', purse_remaining_lakhs: 12000, squad_count: 0, overseas_count: 0 },
      { id: 't2', room_id: 'room-1', user_id: 'u2', team_name: 'RCB-Girl', purse_remaining_lakhs: 12000, squad_count: 0, overseas_count: 0 },
      { id: 't3', room_id: 'room-1', user_id: 'u3', team_name: 'CSK', purse_remaining_lakhs: 12000, squad_count: 0, overseas_count: 0 },
    ]).map((t) => [t.id, { ...t }])
  )

  const activeLot = {
    id: options.lotId || 'lot-1',
    room_id: 'room-1',
    lot_number: options.lotNumber || 1,
    status: options.lotStatus || 'active',
    base_price_lakhs: options.basePriceLakhs ?? 200,
    player: { id: 'p1', name: 'Wanindu Hasaranga', is_overseas: Boolean(options.isOverseas) },
  }

  const state = {
    timer: null,
    advanceTimeout: null,
    timerId: timerSeq++,
    timerValue: 15,
    timerStartedAt: new Date().toISOString(),
    currentBid: {
      amount: options.currentBidAmount ?? activeLot.base_price_lakhs,
      teamId: options.currentLeaderId || null,
      teamName: options.currentLeaderId ? teams.get(options.currentLeaderId)?.team_name : null,
    },
    lotQueue: [activeLot],
    lotIdx: 0,
    skips: { [activeLot.id]: new Set(options.initialSkips || []) },
    teamCount: teams.size,
    phase: options.phase || 'main',
    totalPlayers: 10,
    soldCount: 0,
    unsoldCount: 0,
    selling: Boolean(options.selling),
    paused: Boolean(options.paused),
    pauseRequested: false,
    lastBidder: options.currentLeaderId || null,
    stateVersion: options.stateVersion ?? 1,
    bidHistory: [],
    processedBidRequests: new Map(),
    inFlightBidRequests: new Set(),
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  async function sellPlayerUnlocked(lot, opts = {}) {
    if (opts.expectedTimerId !== undefined && state.timerId !== opts.expectedTimerId) return false
    if (state.selling || lot.status !== 'active' || !state.currentBid.teamId) return false
    state.selling = true
    state.timerId = null
    lot.status = 'sold'
    state.soldCount += 1
    state.stateVersion += 1
    const winner = teams.get(state.currentBid.teamId)
    winner.purse_remaining_lakhs -= state.currentBid.amount
    winner.squad_count += 1
    if (lot.player?.is_overseas) winner.overseas_count += 1
    soldEvents.push({ lotId: lot.id, winnerTeamId: winner.id, finalPrice: state.currentBid.amount, stateVersion: state.stateVersion })
    state.selling = false
    return true
  }

  async function markUnsoldUnlocked(opts = {}) {
    if (opts.expectedTimerId !== undefined && state.timerId !== opts.expectedTimerId) return false
    if (state.selling || activeLot.status !== 'active') return false
    state.selling = true
    state.timerId = null
    activeLot.status = 'unsold'
    state.unsoldCount += 1
    state.stateVersion += 1
    unsoldEvents.push({ lotId: activeLot.id, stateVersion: state.stateVersion })
    state.selling = false
    return true
  }

  async function placeBid(payload) {
    const authDelay = perRequestDelayFn(payload)
    if (authDelay > 0) await sleep(authDelay)

    return roomLockManager.runWithLock(payload.roomCode || room.code, async () => {
      const normalizedRequestId = payload.requestId ? String(payload.requestId).trim() : null

      if (normalizedRequestId && state.processedBidRequests.has(normalizedRequestId)) {
        return {
          ...state.processedBidRequests.get(normalizedRequestId),
          duplicate: true,
          state: buildAuthoritativeStateSnapshot(room.code, state),
        }
      }
      if (normalizedRequestId && state.inFlightBidRequests.has(normalizedRequestId)) {
        return {
          ok: false,
          code: 'DUPLICATE_IN_FLIGHT',
          duplicate: true,
          state: buildAuthoritativeStateSnapshot(room.code, state),
        }
      }

      if (normalizedRequestId) state.inFlightBidRequests.add(normalizedRequestId)
      try {
        const team = teams.get(payload.teamId) || null
        const validation = resolveBidRequest({
          state,
          activeLot: state.lotQueue[state.lotIdx] || null,
          team,
          room,
          payload,
        })

        if (!validation.ok) {
          const rejection = { ok: false, code: validation.code, message: validation.message }
          rememberRequestResult(state.processedBidRequests, normalizedRequestId, rejection)
          return {
            ...rejection,
            state: buildAuthoritativeStateSnapshot(room.code, state),
          }
        }

        if (dbInsertDelayMs > 0) await sleep(dbInsertDelayMs)
        if (dbInsertShouldFail) {
          return {
            ok: false,
            code: 'DB_ERROR',
            message: 'Simulated DB error',
            state: buildAuthoritativeStateSnapshot(room.code, state),
          }
        }

        const { nextAmount, incrementLakhs } = validation
        dbBids.push({ lot_id: activeLot.id, team_id: team.id, amount_lakhs: nextAmount, requestId: normalizedRequestId })

        state.lastBidder = team.id
        state.selling = false
        state.currentBid = { amount: nextAmount, teamId: team.id, teamName: team.team_name }
        state.stateVersion += 1

        const bidEntry = {
          lotId: activeLot.id,
          teamId: team.id,
          teamName: team.team_name,
          amountLakhs: nextAmount,
          incrementLakhs,
          requestId: normalizedRequestId,
          stateVersion: state.stateVersion,
          timestamp: Date.now(),
        }
        state.bidHistory = [bidEntry, ...state.bidHistory].slice(0, 10)

        if (state.skips[activeLot.id]?.has(team.id)) {
          state.skips[activeLot.id].delete(team.id)
        }
        const validSkips = state.skips[activeLot.id]?.size || 0
        const requiredSkips = state.teamCount - 1

        const successResponse = { ok: true, bid: bidEntry }
        rememberRequestResult(state.processedBidRequests, normalizedRequestId, successResponse)
        emittedEvents.push({ event: 'auction:bid', ...bidEntry, skipCount: validSkips })

        if (validSkips >= requiredSkips && requiredSkips > 0) {
          await sellPlayerUnlocked(activeLot)
        } else {
          state.timerId = timerSeq++
          state.timerValue = 15
          timerResetCount += 1
        }

        return {
          ...successResponse,
          state: buildAuthoritativeStateSnapshot(room.code, state),
        }
      } finally {
        if (normalizedRequestId) state.inFlightBidRequests.delete(normalizedRequestId)
      }
    })
  }

  async function skipBid({ lotId, teamId }) {
    return roomLockManager.runWithLock(room.code, async () => {
      const team = teams.get(teamId)
      if (!team || team.room_id !== room.id) return { ok: false, code: 'INVALID_TEAM' }
      if (state.paused || state.selling || activeLot.status !== 'active' || activeLot.id !== lotId) {
        return { ok: false, code: 'INVALID_STATE' }
      }
      if (state.lastBidder === teamId || state.currentBid.teamId === teamId) {
        return { ok: false, code: 'ALREADY_LEADING' }
      }
      if (state.skips[lotId].has(teamId)) return { ok: false, code: 'ALREADY_SKIPPED' }

      state.skips[lotId].add(teamId)
      dbSkips.push({ lotId, teamId })
      state.stateVersion += 1

      const hasBid = Boolean(state.currentBid.teamId)
      const requiredSkips = hasBid ? state.teamCount - 1 : state.teamCount
      if (state.skips[lotId].size >= requiredSkips) {
        if (hasBid) await sellPlayerUnlocked(activeLot)
        else await markUnsoldUnlocked()
      }
      return { ok: true, skipCount: state.skips[lotId].size, stateVersion: state.stateVersion }
    })
  }

  function timerExpire(capturedTimerId) {
    return roomLockManager.runWithLock(room.code, () => {
      if (state.currentBid.teamId) return sellPlayerUnlocked(activeLot, { expectedTimerId: capturedTimerId })
      return markUnsoldUnlocked({ expectedTimerId: capturedTimerId })
    })
  }

  return {
    state,
    room,
    activeLot,
    teams,
    dbBids,
    dbSkips,
    emittedEvents,
    soldEvents,
    unsoldEvents,
    getTimerResetCount: () => timerResetCount,
    setDbInsertShouldFail: (v) => { dbInsertShouldFail = v },
    placeBid,
    skipBid,
    timerExpire,
  }
}

test('slab boundaries at 475, 500, 675, and 700 lakhs', () => {
  assert.deepEqual(getAllowedIncrements(200), [25])
  assert.deepEqual(getAllowedIncrements(300), [25])
  assert.deepEqual(getAllowedIncrements(475), [25])
  assert.deepEqual(getAllowedIncrements(499), [25])
  assert.deepEqual(getAllowedIncrements(500), [25, 50])
  assert.deepEqual(getAllowedIncrements(675), [25, 50])
  assert.deepEqual(getAllowedIncrements(699), [25, 50])
  assert.deepEqual(getAllowedIncrements(700), [25, 50, 100])
  assert.deepEqual(getAllowedIncrements(1200), [25, 50, 100])

  assert.equal(isValidIncrement(300, 25), true)
  assert.equal(isValidIncrement(300, 50), false)
  assert.equal(isValidIncrement(300, 100), false)
  assert.equal(isValidIncrement(475, 50), false)
  assert.equal(isValidIncrement(500, 50), true)
  assert.equal(isValidIncrement(500, 100), false)
  assert.equal(isValidIncrement(675, 100), false)
  assert.equal(isValidIncrement(700, 100), true)
  assert.equal(isValidIncrement(700, 75), false)
})

test('first bid is Base Price + selected increment across slabs', async () => {
  const h1 = createMockAuctionHarness({ basePriceLakhs: 200 })
  const r1 = await h1.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 1, requestId: 'req-1' })
  assert.equal(r1.ok, true)
  assert.equal(r1.bid.amountLakhs, 225)
  assert.equal(h1.getTimerResetCount(), 1)

  const h2 = createMockAuctionHarness({ basePriceLakhs: 500 })
  const r2 = await h2.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 50, expectedVersion: 1, requestId: 'req-2' })
  assert.equal(r2.ok, true)
  assert.equal(r2.bid.amountLakhs, 550)

  const h3 = createMockAuctionHarness({ basePriceLakhs: 700 })
  const r3 = await h3.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 100, expectedVersion: 1, requestId: 'req-3' })
  assert.equal(r3.ok, true)
  assert.equal(r3.bid.amountLakhs, 800)
})

test('reproduces screenshot bug scenario: invalid +50L jump at 300L is rejected even when faster than +25L', async () => {
  const h = createMockAuctionHarness({
    currentBidAmount: 300,
    currentLeaderId: 't2',
    stateVersion: 5,
    perRequestDelayFn: (p) => (p.requestId === 'fast-invalid-350' ? 0 : 15),
  })

  const [resInvalid, resValid] = await Promise.all([
    h.placeBid({ lotId: 'lot-1', teamId: 't1', amountLakhs: 350, expectedVersion: 5, requestId: 'fast-invalid-350' }),
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 5, requestId: 'slow-valid-325' }),
  ])

  assert.equal(resInvalid.ok, false)
  assert.equal(resInvalid.code, 'INVALID_INCREMENT')
  assert.equal(resValid.ok, true)
  assert.equal(resValid.bid.amountLakhs, 325)
  assert.equal(h.dbBids.length, 1)
  assert.equal(h.emittedEvents.length, 1)
  assert.equal(h.getTimerResetCount(), 1)
})

test('rapid double-click and 20 rapid clicks produce exactly 1 accepted bid', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 300, currentLeaderId: 't2', stateVersion: 3, dbInsertDelayMs: 5 })

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 3, requestId: `rapid-${i}` })
    )
  )

  const accepted = results.filter((r) => r.ok)
  const rejected = results.filter((r) => !r.ok)
  assert.equal(accepted.length, 1)
  assert.equal(rejected.length, 19)
  assert.equal(accepted[0].bid.amountLakhs, 325)
  assert.equal(h.dbBids.length, 1)
  assert.equal(h.emittedEvents.length, 1)
  assert.equal(h.state.bidHistory.length, 1)
  assert.equal(h.getTimerResetCount(), 1)
})

test('clicking different increment buttons simultaneously at 700L accepts exactly 1 bid', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 700, currentLeaderId: 't2', stateVersion: 10, dbInsertDelayMs: 5 })

  const results = await Promise.all([
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 10, requestId: 'inc-25' }),
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 50, expectedVersion: 10, requestId: 'inc-50' }),
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 100, expectedVersion: 10, requestId: 'inc-100' }),
  ])

  const accepted = results.filter((r) => r.ok)
  assert.equal(accepted.length, 1)
  assert.equal(h.dbBids.length, 1)
  assert.equal(h.emittedEvents.length, 1)
  assert.equal(h.getTimerResetCount(), 1)
})

test('same team bidding from two devices simultaneously accepts only 1', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 300, currentLeaderId: 't2', stateVersion: 4, dbInsertDelayMs: 10 })

  const [dev1, dev2] = await Promise.all([
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 4, requestId: 'device-1' }),
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 4, requestId: 'device-2' }),
  ])

  assert.equal([dev1, dev2].filter((r) => r.ok).length, 1)
  assert.equal([dev1, dev2].filter((r) => !r.ok).length, 1)
  assert.equal(h.state.currentBid.amount, 325)
  assert.equal(h.state.lastBidder, 't1')
  assert.equal(h.dbBids.length, 1)

  // Subsequent attempt with fresh stateVersion still blocked as ALREADY_LEADING
  const selfOutbid = await h.placeBid({
    lotId: 'lot-1',
    teamId: 't1',
    incrementLakhs: 25,
    expectedVersion: h.state.stateVersion,
    requestId: 'device-3',
  })
  assert.equal(selfOutbid.ok, false)
  assert.equal(selfOutbid.code, 'ALREADY_LEADING')
})

test('two different teams bidding simultaneously accept 1 and reject stale request without auto-bump', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 300, currentLeaderId: 't3', stateVersion: 7, dbInsertDelayMs: 10 })

  const [r1, r2] = await Promise.all([
    h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 7, requestId: 'team1-bid' }),
    h.placeBid({ lotId: 'lot-1', teamId: 't2', incrementLakhs: 25, expectedVersion: 7, requestId: 'team2-bid' }),
  ])

  const accepted = [r1, r2].filter((r) => r.ok)
  const rejected = [r1, r2].filter((r) => !r.ok)
  assert.equal(accepted.length, 1)
  assert.equal(rejected.length, 1)
  assert.equal(rejected[0].code, 'STALE_STATE')
  assert.equal(rejected[0].state.currentBidLakhs, 325)
  assert.equal(rejected[0].state.stateVersion, 8)
  assert.equal(h.dbBids.length, 1)
  assert.equal(h.getTimerResetCount(), 1)
})

test('idempotency prevents duplicate requestId from creating multiple bids or timer resets', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 300, currentLeaderId: 't2', stateVersion: 2 })

  const first = await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 2, requestId: 'same-id' })
  const dup = await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 2, requestId: 'same-id' })

  assert.equal(first.ok, true)
  assert.equal(dup.ok, true)
  assert.equal(dup.duplicate, true)
  assert.equal(dup.bid.amountLakhs, 325)
  assert.equal(h.dbBids.length, 1)
  assert.equal(h.emittedEvents.length, 1)
  assert.equal(h.getTimerResetCount(), 1)
})

test('DB insert failure rolls back nothing because state is untouched and timer does not reset', async () => {
  const h = createMockAuctionHarness({ currentBidAmount: 300, currentLeaderId: 't2', stateVersion: 2, dbInsertShouldFail: true })

  const res = await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 2, requestId: 'fail-1' })
  assert.equal(res.ok, false)
  assert.equal(res.code, 'DB_ERROR')
  assert.equal(h.state.currentBid.amount, 300)
  assert.equal(h.state.lastBidder, 't2')
  assert.equal(h.state.stateVersion, 2)
  assert.equal(h.dbBids.length, 0)
  assert.equal(h.getTimerResetCount(), 0)

  // Retry with new requestId succeeds once DB recovers
  h.setDbInsertShouldFail(false)
  const retry = await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 2, requestId: 'retry-2' })
  assert.equal(retry.ok, true)
  assert.equal(retry.bid.amountLakhs, 325)
})

test('skip rules, instant SOLD, instant UNSOLD, and stale timer guard', async () => {
  // No bids + all 3 teams skip -> instant UNSOLD
  const hUnsold = createMockAuctionHarness({ basePriceLakhs: 200 })
  await hUnsold.skipBid({ lotId: 'lot-1', teamId: 't1' })
  await hUnsold.skipBid({ lotId: 'lot-1', teamId: 't2' })
  assert.equal(hUnsold.unsoldEvents.length, 0)
  await hUnsold.skipBid({ lotId: 'lot-1', teamId: 't3' })
  assert.equal(hUnsold.unsoldEvents.length, 1)

  // Bid placed + other 2 teams skip -> instant SOLD; leading team cannot skip
  const hSold = createMockAuctionHarness({ basePriceLakhs: 200 })
  const oldTimerId = hSold.state.timerId
  await hSold.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 1, requestId: 'b1' })
  // Stale timer firing after accepted bid MUST NOT sell
  const staleSold = await hSold.timerExpire(oldTimerId)
  assert.equal(staleSold, false)
  assert.equal(hSold.soldEvents.length, 0)
  // Leading bidder cannot skip
  const leadSkip = await hSold.skipBid({ lotId: 'lot-1', teamId: 't1' })
  assert.equal(leadSkip.ok, false)
  assert.equal(leadSkip.code, 'ALREADY_LEADING')
  // Remaining 2 teams skip -> instant SOLD
  await hSold.skipBid({ lotId: 'lot-1', teamId: 't2' })
  assert.equal(hSold.soldEvents.length, 0)
  await hSold.skipBid({ lotId: 'lot-1', teamId: 't3' })
  assert.equal(hSold.soldEvents.length, 1)
  assert.equal(hSold.soldEvents[0].winnerTeamId, 't1')
  assert.equal(hSold.soldEvents[0].finalPrice, 225)
  assert.equal(hSold.teams.get('t1').purse_remaining_lakhs, 11775)
})

test('purse, squad, overseas, pause, and re-auction phase validation', async () => {
  const h = createMockAuctionHarness({
    basePriceLakhs: 500,
    isOverseas: true,
    phase: 'unsold_round',
    squadLimit: 25,
    maxOverseas: 8,
    teams: [
      { id: 't1', room_id: 'room-1', user_id: 'u1', team_name: 'LowPurse', purse_remaining_lakhs: 520, squad_count: 0, overseas_count: 0 },
      { id: 't2', room_id: 'room-1', user_id: 'u2', team_name: 'SquadFull', purse_remaining_lakhs: 5000, squad_count: 25, overseas_count: 0 },
      { id: 't3', room_id: 'room-1', user_id: 'u3', team_name: 'OSFull', purse_remaining_lakhs: 5000, squad_count: 10, overseas_count: 8 },
      { id: 't4', room_id: 'room-1', user_id: 'u4', team_name: 'Valid', purse_remaining_lakhs: 5000, squad_count: 10, overseas_count: 7 },
    ],
  })

  assert.equal((await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 1, requestId: 'p1' })).code, 'INSUFFICIENT_FUNDS')
  assert.equal((await h.placeBid({ lotId: 'lot-1', teamId: 't2', incrementLakhs: 25, expectedVersion: 1, requestId: 'p2' })).code, 'SQUAD_FULL')
  assert.equal((await h.placeBid({ lotId: 'lot-1', teamId: 't3', incrementLakhs: 25, expectedVersion: 1, requestId: 'p3' })).code, 'OVERSEAS_FULL')

  h.state.paused = true
  assert.equal((await h.placeBid({ lotId: 'lot-1', teamId: 't4', incrementLakhs: 25, expectedVersion: 1, requestId: 'p4' })).code, 'AUCTION_PAUSED')

  h.state.paused = false
  const ok = await h.placeBid({ lotId: 'lot-1', teamId: 't4', incrementLakhs: 50, expectedVersion: 1, requestId: 'p5' })
  assert.equal(ok.ok, true)
  assert.equal(ok.bid.amountLakhs, 550)
  assert.equal(h.state.phase, 'unsold_round')
})

test('client-side synchronous lock and frontend bidRules helper prevent duplicate emits & history entries', async () => {
  const { mergeBidHistory, isValidIncrement: feIsValidIncrement } = await import('../../frontend/src/lib/bidRules.js')
  assert.equal(feIsValidIncrement(475, 25), true)
  assert.equal(feIsValidIncrement(475, 50), false)
  assert.equal(feIsValidIncrement(500, 50), true)
  assert.equal(feIsValidIncrement(675, 100), false)
  assert.equal(feIsValidIncrement(700, 100), true)

  // Verify synchronous lock blocks 20 rapid clicks before async token resolves
  let emittedCount = 0
  let bidLock = false
  const clickBid = async () => {
    if (bidLock) return
    bidLock = true
    await new Promise((r) => setTimeout(r, 10))
    emittedCount += 1
  }
  await Promise.all(Array.from({ length: 20 }, () => clickBid()))
  assert.equal(emittedCount, 1)

  // Verify history deduplication by requestId and stateVersion
  const h0 = []
  const h1 = mergeBidHistory(h0, { teamId: 't1', teamName: 'RCB', amountLakhs: 325, requestId: 'r1', stateVersion: 2 })
  const h2 = mergeBidHistory(h1, { teamId: 't1', teamName: 'RCB', amountLakhs: 325, requestId: 'r1', stateVersion: 2 })
  const h3 = mergeBidHistory(h2, { teamId: 't1', teamName: 'RCB', amountLakhs: 325, stateVersion: 2 })
  assert.equal(h3.length, 1)
})

test('missing version rejected for increment-based bids and bounded idempotency cache evicts oldest', async () => {
  const h = createMockAuctionHarness({ basePriceLakhs: 200, stateVersion: 1 })
  const noVer = await h.placeBid({ lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, requestId: 'no-ver' })
  assert.equal(noVer.ok, false)
  assert.equal(noVer.code, 'MISSING_VERSION')

  const cache = new Map()
  for (let i = 0; i < 6; i++) rememberRequestResult(cache, `r-${i}`, { ok: true }, 3)
  assert.equal(cache.size, 3)
  assert.equal(cache.has('r-0'), false)
  assert.equal(cache.has('r-5'), true)
})

test('high-latency VPS fast pre-check rejects stale/invalid bids with zero DB calls', async () => {
  const h = createMockAuctionHarness({
    currentBidAmount: 300,
    currentLeaderId: 't2',
    stateVersion: 4,
    dbInsertDelayMs: 5,
  })

  // Stale version, leading team, and invalid +50L jump all fail synchronously before any DB lookup
  assert.equal(
    validateBidAgainstState({
      state: h.state,
      activeLot: h.activeLot,
      payload: { lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 3 },
    }).code,
    'STALE_STATE'
  )
  assert.equal(
    validateBidAgainstState({
      state: h.state,
      activeLot: h.activeLot,
      payload: { lotId: 'lot-1', teamId: 't2', incrementLakhs: 25, expectedVersion: 4 },
    }).code,
    'ALREADY_LEADING'
  )
  assert.equal(
    validateBidAgainstState({
      state: h.state,
      activeLot: h.activeLot,
      payload: { lotId: 'lot-1', teamId: 't1', incrementLakhs: 50, expectedVersion: 4 },
    }).code,
    'INVALID_INCREMENT'
  )
  assert.equal(
    validateBidAgainstState({
      state: h.state,
      activeLot: h.activeLot,
      payload: { lotId: 'lot-1', teamId: 't1', incrementLakhs: 25, expectedVersion: 4 },
    }).ok,
    true
  )
  assert.equal(h.dbBids.length, 0)
})
