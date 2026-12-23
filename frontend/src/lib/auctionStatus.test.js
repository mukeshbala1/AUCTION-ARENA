import test from 'node:test'
import assert from 'node:assert/strict'
import { computeAuctionBannerState, BANNER_THRESHOLDS, getLoadingMessage } from './auctionStatus.js'

test('initial auction loading shows loading banner without claiming heavy traffic', () => {
  const main = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: false,
    hasAuthoritativeState: false,
    socketConnected: true,
    mode: 'auction',
  })
  assert.equal(main.visible, true)
  assert.equal(main.status, 'loading')
  assert.equal(main.message, getLoadingMessage('auction'))
  assert.doesNotMatch(main.message, /heavy traffic|1 minute/i)

  const reauction = computeAuctionBannerState({
    phase: 'unsold_round',
    hasPlayer: false,
    hasAuthoritativeState: false,
    socketConnected: true,
    mode: 'reauction',
  })
  assert.equal(reauction.visible, true)
  assert.equal(reauction.status, 'loading')
  assert.equal(reauction.message, getLoadingMessage('reauction'))
})

test('normal operational auction completely hides banner', () => {
  const state = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    paused: false,
    isTransitioning: false,
    socketConnected: true,
    timeSinceLastSignalMs: 1200,
  })
  assert.deepEqual(state, { visible: false, status: 'normal', message: null })
})

test('manual admin pause hides warning banner even if signal is old or disconnected', () => {
  const state = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    paused: true,
    socketConnected: false,
    disconnectAgeMs: 20000,
    timeSinceLastSignalMs: 60000,
  })
  assert.deepEqual(state, { visible: false, status: 'paused', message: null })
})

test('socket disconnect respects grace period and shows reconnecting message', () => {
  const briefBlip = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: false,
    disconnectAgeMs: BANNER_THRESHOLDS.DISCONNECT_GRACE_MS - 100,
  })
  assert.equal(briefBlip.visible, false)

  const realDisconnect = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: false,
    disconnectAgeMs: BANNER_THRESHOLDS.DISCONNECT_GRACE_MS + 500,
  })
  assert.equal(realDisconnect.visible, true)
  assert.equal(realDisconnect.status, 'disconnected')
  assert.match(realDisconnect.message, /reconnecting/i)
  assert.doesNotMatch(realDisconnect.message, /heavy traffic|1 minute/i)
})

test('reconciling state shows syncing message after grace period', () => {
  const shortSync = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: true,
    isReconciling: true,
    reconcileAgeMs: 500,
  })
  assert.equal(shortSync.visible, false)

  const longSync = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: true,
    isReconciling: true,
    reconcileAgeMs: BANNER_THRESHOLDS.SYNC_GRACE_MS + 500,
  })
  assert.equal(longSync.visible, true)
  assert.equal(longSync.status, 'syncing')
  assert.match(longSync.message, /synchronizing/i)
})

test('SOLD/UNSOLD transitions suppress warning during normal window and detect true stall', () => {
  const normalTransition = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    isTransitioning: true,
    transitionAgeMs: 2500,
    timeSinceLastSignalMs: 2500,
  })
  assert.equal(normalTransition.visible, false)
  assert.equal(normalTransition.status, 'transition')

  const stuckTransition = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    isTransitioning: true,
    transitionAgeMs: BANNER_THRESHOLDS.STALL_THRESHOLD_MS + 1000,
    timeSinceLastSignalMs: BANNER_THRESHOLDS.STALL_THRESHOLD_MS + 1000,
  })
  assert.equal(stuckTransition.visible, true)
  assert.equal(stuckTransition.status, 'stalled')
})

test('unexpected stall shows warning and automatically clears on recovery', () => {
  const stalled = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: true,
    timeSinceLastSignalMs: BANNER_THRESHOLDS.STALL_THRESHOLD_MS + 100,
  })
  assert.equal(stalled.visible, true)
  assert.equal(stalled.status, 'stalled')

  const recovered = computeAuctionBannerState({
    phase: 'main',
    hasPlayer: true,
    hasAuthoritativeState: true,
    socketConnected: true,
    timeSinceLastSignalMs: 0,
  })
  assert.deepEqual(recovered, { visible: false, status: 'normal', message: null })
})

test('auction completion and unsold selection always hide banner', () => {
  for (const phase of ['finished', 'unsold_selection']) {
    const state = computeAuctionBannerState({
      phase,
      hasPlayer: false,
      hasAuthoritativeState: false,
      socketConnected: false,
      disconnectAgeMs: 30000,
      timeSinceLastSignalMs: 30000,
    })
    assert.deepEqual(state, { visible: false, status: 'completed', message: null })
  }
})
