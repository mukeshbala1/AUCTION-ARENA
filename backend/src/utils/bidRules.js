const DEFAULT_SQUAD_LIMIT = 25
const DEFAULT_MAX_OVERSEAS = 8
const DEFAULT_MAX_PROCESSED_REQUESTS = 500
const DEFAULT_MAX_HISTORY_ENTRIES = 10

function getAllowedIncrements(currentBidLakhs) {
  const current = Number(currentBidLakhs)
  if (!Number.isFinite(current) || current < 0) return []
  if (current < 500) return [25]
  if (current < 700) return [25, 50]
  return [25, 50, 100]
}

function isValidIncrement(currentBidLakhs, incrementLakhs) {
  const inc = Number(incrementLakhs)
  if (!Number.isInteger(inc)) return false
  return getAllowedIncrements(currentBidLakhs).includes(inc)
}

function createRoomLockManager() {
  const tails = new Map()

  function runWithLock(roomCode, task) {
    const key = String(roomCode || '')
    const prev = tails.get(key) || Promise.resolve()
    const run = prev.catch(() => {}).then(() => task())
    const tail = run.catch(() => {})
    tails.set(key, tail)

    tail.finally(() => {
      if (tails.get(key) === tail) {
        tails.delete(key)
      }
    })

    return run
  }

  return { runWithLock }
}

function rememberRequestResult(cache, requestId, result, maxSize = DEFAULT_MAX_PROCESSED_REQUESTS) {
  if (!cache || !requestId) return
  if (cache.has(requestId)) {
    cache.delete(requestId)
  }
  cache.set(requestId, result)
  while (cache.size > maxSize) {
    const oldestKey = cache.keys().next().value
    cache.delete(oldestKey)
  }
}

function buildAuthoritativeStateSnapshot(roomCode, state) {
  if (!state) return null
  const activeLot = state.lotQueue?.[state.lotIdx] || null
  const isLotActive = Boolean(activeLot && activeLot.status === 'active')
  const skipSet = activeLot?.id ? state.skips?.[activeLot.id] : null
  const skippedTeamIds = skipSet ? [...skipSet] : []

  return {
    roomCode,
    phase: state.phase,
    paused: Boolean(state.paused || state.pauseRequested),
    lotId: isLotActive ? activeLot.id : null,
    lotNumber: isLotActive ? activeLot.lot_number : null,
    totalLots: state.totalPlayers || 0,
    lotStatus: activeLot?.status || null,
    player: isLotActive ? activeLot.player || null : null,
    lot: isLotActive ? activeLot : null,
    basePriceLakhs: isLotActive ? activeLot.base_price_lakhs : null,
    currentBidLakhs: isLotActive ? state.currentBid.amount : 0,
    teamId: isLotActive ? state.currentBid.teamId || null : null,
    teamName: isLotActive ? state.currentBid.teamName || null : null,
    lastBidderId: isLotActive ? state.lastBidder || null : null,
    stateVersion: state.stateVersion || 0,
    timerSeconds: state.timerValue,
    skipCount: skippedTeamIds.length,
    skippedTeamIds,
    history: isLotActive ? [...(state.bidHistory || [])] : [],
    soldCount: state.soldCount || 0,
    unsoldCount: state.unsoldCount || 0,
  }
}

function validateBidAgainstState({ state, activeLot, payload }) {
  const { lotId, teamId, incrementLakhs, amountLakhs, expectedVersion } = payload || {}

  if (state.paused || state.pauseRequested) {
    return { ok: false, code: 'AUCTION_PAUSED', message: 'Auction is paused.' }
  }
  if (!activeLot || activeLot.status !== 'active' || activeLot.id !== lotId) {
    return { ok: false, code: 'LOT_CHANGED', message: 'This player is no longer active.' }
  }
  if (state.selling) {
    return { ok: false, code: 'LOT_CLOSING', message: 'This player is currently being finalized.' }
  }

  const currentBid = Number(state.currentBid?.amount)
  if (!Number.isFinite(currentBid) || currentBid < 0) {
    return { ok: false, code: 'INVALID_STATE', message: 'Invalid current bid state.' }
  }

  const hasExpectedVersion = expectedVersion !== undefined && expectedVersion !== null
  if (hasExpectedVersion && Number(expectedVersion) !== state.stateVersion) {
    return { ok: false, code: 'STALE_STATE', message: 'Bid rejected because the auction state has changed.' }
  }

  const hasIncrement = incrementLakhs !== undefined && incrementLakhs !== null
  const hasAmount = amountLakhs !== undefined && amountLakhs !== null

  if (!hasIncrement && !hasAmount) {
    return { ok: false, code: 'MISSING_INCREMENT', message: 'Missing bid increment.' }
  }
  if (hasIncrement && !hasExpectedVersion) {
    return { ok: false, code: 'MISSING_VERSION', message: 'Missing expected auction state version.' }
  }

  if (state.lastBidder === teamId || state.currentBid?.teamId === teamId) {
    return { ok: false, code: 'ALREADY_LEADING', message: 'You are already the highest bidder.' }
  }

  let resolvedIncrement
  if (hasIncrement) {
    resolvedIncrement = Number(incrementLakhs)
    if (!Number.isInteger(resolvedIncrement) || !isValidIncrement(currentBid, resolvedIncrement)) {
      return {
        ok: false,
        code: 'INVALID_INCREMENT',
        message: `Invalid increment for current bid ₹${currentBid}L. Allowed: ${getAllowedIncrements(currentBid).join(', ')}L.`,
      }
    }
  } else {
    const requestedAmount = Number(amountLakhs)
    if (!Number.isFinite(requestedAmount) || requestedAmount <= currentBid) {
      return { ok: false, code: 'STALE_STATE', message: 'Bid amount is no longer higher than the current bid.' }
    }
    resolvedIncrement = requestedAmount - currentBid
    if (!Number.isInteger(resolvedIncrement) || !isValidIncrement(currentBid, resolvedIncrement)) {
      return {
        ok: false,
        code: 'INVALID_INCREMENT',
        message: `Invalid bid jump for current bid ₹${currentBid}L. Allowed increment: ${getAllowedIncrements(currentBid).join(', ')}L.`,
      }
    }
  }

  const nextAmount = currentBid + resolvedIncrement
  if (hasAmount && Number(amountLakhs) !== nextAmount) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: 'Bid amount does not match the authoritative current bid and increment.',
    }
  }

  return {
    ok: true,
    incrementLakhs: resolvedIncrement,
    nextAmount,
  }
}

function resolveBidRequest({ state, activeLot, team, room, payload }) {
  const { teamId } = payload || {}

  if (!room || room.status !== 'active') {
    return { ok: false, code: 'AUCTION_NOT_ACTIVE', message: 'Auction is not active.' }
  }
  const stateCheck = validateBidAgainstState({ state, activeLot, payload })
  if (!stateCheck.ok) return stateCheck

  if (!team || team.id !== teamId || team.room_id !== room.id) {
    return { ok: false, code: 'INVALID_TEAM', message: 'Team does not belong to this room.' }
  }

  const { nextAmount, incrementLakhs: resolvedIncrement } = stateCheck
  const squadLimit = room.squad_limit || DEFAULT_SQUAD_LIMIT
  const maxOverseas = room.max_overseas || DEFAULT_MAX_OVERSEAS

  if (team.squad_count >= squadLimit) {
    return { ok: false, code: 'SQUAD_FULL', message: 'Squad limit reached.' }
  }
  if (activeLot.player?.is_overseas && team.overseas_count >= maxOverseas) {
    return { ok: false, code: 'OVERSEAS_FULL', message: 'Overseas player limit reached.' }
  }
  if (team.purse_remaining_lakhs < nextAmount) {
    return { ok: false, code: 'INSUFFICIENT_FUNDS', message: 'Insufficient remaining purse.' }
  }

  return {
    ok: true,
    incrementLakhs: resolvedIncrement,
    nextAmount,
  }
}

module.exports = {
  DEFAULT_SQUAD_LIMIT,
  DEFAULT_MAX_OVERSEAS,
  DEFAULT_MAX_PROCESSED_REQUESTS,
  DEFAULT_MAX_HISTORY_ENTRIES,
  getAllowedIncrements,
  isValidIncrement,
  createRoomLockManager,
  rememberRequestResult,
  buildAuthoritativeStateSnapshot,
  validateBidAgainstState,
  resolveBidRequest,
}
