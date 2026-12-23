export function getAllowedIncrements(currentBidLakhs) {
  const current = Number(currentBidLakhs)
  if (!Number.isFinite(current) || current < 0) return []
  if (current < 500) return [25]
  if (current < 700) return [25, 50]
  return [25, 50, 100]
}

export function isValidIncrement(currentBidLakhs, incrementLakhs) {
  const inc = Number(incrementLakhs)
  if (!Number.isInteger(inc)) return false
  return getAllowedIncrements(currentBidLakhs).includes(inc)
}

export function createBidRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `bid_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export function mergeBidHistory(existing = [], incomingEntry, maxEntries = 10) {
  if (!incomingEntry || !incomingEntry.teamId) return existing
  const isDuplicate = existing.some((item) => {
    if (incomingEntry.requestId && item.requestId && item.requestId === incomingEntry.requestId) {
      return true
    }
    if (
      incomingEntry.stateVersion !== undefined &&
      item.stateVersion !== undefined &&
      item.stateVersion === incomingEntry.stateVersion
    ) {
      return true
    }
    return item.teamId === incomingEntry.teamId && item.amountLakhs === incomingEntry.amountLakhs
  })
  if (isDuplicate) return existing
  return [incomingEntry, ...existing].slice(0, maxEntries)
}
