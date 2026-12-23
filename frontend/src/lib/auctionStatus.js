export const BANNER_THRESHOLDS = {
  DISCONNECT_GRACE_MS: 1500,
  SYNC_GRACE_MS: 2000,
  STALL_THRESHOLD_MS: 8000,
}

export function getLoadingMessage(mode = 'auction') {
  return mode === 'reauction'
    ? '⚠️ Loading re-auction. Please wait...'
    : '⚠️ Loading auction. Please wait...'
}

export const BANNER_MESSAGES = {
  disconnected: '⚠️ Auction temporarily interrupted. Reconnecting, please wait...',
  syncing: '⚠️ Synchronizing auction state. The auction will resume shortly...',
  stalled: '⚠️ Auction temporarily interrupted. Reconnecting, please wait...',
}

/**
 * Pure state classifier for the dynamic Auction Status Banner.
 * Never falsely claims "heavy traffic" or promises fixed recovery windows.
 */
export function computeAuctionBannerState(ctx = {}) {
  const {
    phase = 'main',
    hasPlayer = false,
    hasAuthoritativeState = false,
    paused = false,
    isTransitioning = false,
    transitionAgeMs = 0,
    socketConnected = true,
    disconnectAgeMs = 0,
    isReconciling = false,
    reconcileAgeMs = 0,
    timeSinceLastSignalMs = 0,
    mode = 'auction',
  } = ctx

  // 1. Auction completed / moving to unsold selection — never show warning
  if (phase === 'finished' || phase === 'unsold_selection') {
    return { visible: false, status: 'completed', message: null }
  }

  // 2. Manual admin pause — preserve intentional pause UI, keep warning hidden
  if (paused) {
    return { visible: false, status: 'paused', message: null }
  }

  // 3. Socket disconnection (with brief grace to prevent flicker)
  if (!socketConnected) {
    if (disconnectAgeMs >= BANNER_THRESHOLDS.DISCONNECT_GRACE_MS) {
      return {
        visible: true,
        status: 'disconnected',
        message: BANNER_MESSAGES.disconnected,
      }
    }
    if (!hasPlayer || !hasAuthoritativeState) {
      return {
        visible: true,
        status: 'loading',
        message: getLoadingMessage(mode),
      }
    }
    return { visible: false, status: 'transition', message: null }
  }

  // 4. Active state reconciliation taking longer than normal latency
  if (isReconciling && reconcileAgeMs >= BANNER_THRESHOLDS.SYNC_GRACE_MS) {
    return {
      visible: true,
      status: 'syncing',
      message: BANNER_MESSAGES.syncing,
    }
  }

  // 5. Initial auction loading (waiting for authoritative player state)
  if (!hasPlayer || !hasAuthoritativeState) {
    return {
      visible: true,
      status: 'loading',
      message: getLoadingMessage(mode),
    }
  }

  // 6. Normal SOLD / UNSOLD / next-player transition (with stall fallback)
  if (isTransitioning) {
    if (transitionAgeMs >= BANNER_THRESHOLDS.STALL_THRESHOLD_MS) {
      return {
        visible: true,
        status: 'stalled',
        message: BANNER_MESSAGES.syncing,
      }
    }
    return { visible: false, status: 'transition', message: null }
  }

  // 7. Unexpected auction stall (connected, player visible, not paused/transitioning, no signal)
  if (timeSinceLastSignalMs >= BANNER_THRESHOLDS.STALL_THRESHOLD_MS) {
    return {
      visible: true,
      status: 'stalled',
      message: BANNER_MESSAGES.stalled,
    }
  }

  // 8. Normal operational auction — completely hidden
  return { visible: false, status: 'normal', message: null }
}
