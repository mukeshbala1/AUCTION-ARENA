import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseAdRequests,
  triggerGoogleCmpRevocation,
} from '../lib/adsenseGuard.js'

test('isAdEligiblePath allows only approved public editorial pages', () => {
  const allowed = [
    '/',
    '/guides',
    '/guides/',
    '/guides/bidding-increment-slabs-and-timer',
    '/rules',
    '/help',
    '/changelog',
    '/about',
    '/how-it-works',
    '/gallery',
  ]
  for (const p of allowed) {
    assert.equal(isAdEligiblePath(p), true, `Expected ${p} to be ad-eligible`)
  }
})

test('isAdEligiblePath blocks auth, setup, live auction, demo, legal, and contact pages', () => {
  const blocked = [
    '/login',
    '/auth/callback',
    '/setup',
    '/dashboard',
    '/create-room',
    '/join',
    '/lobby/DEMO26',
    '/auction/DEMO26',
    '/reauction/DEMO26',
    '/unsold/DEMO26',
    '/squads/DEMO26',
    '/export/DEMO26',
    '/analysis/DEMO26',
    '/admin',
    '/demo',
    '/privacy-policy',
    '/terms',
    '/contact',
  ]
  for (const p of blocked) {
    assert.equal(isAdEligiblePath(p), false, `Expected ${p} to be blocked from ads`)
  }
})

test('shouldLoadAds lets Google CMP load on eligible public routes with no custom gate', () => {
  assert.equal(shouldLoadAds('/'), true)
  assert.equal(shouldLoadAds('/guides/auction-bidding-strategies'), true)
  assert.equal(shouldLoadAds('/gallery'), true)
  assert.equal(shouldLoadAds('/login'), false)
  assert.equal(shouldLoadAds('/auction/ROOM1'), false)
  assert.equal(shouldLoadAds('/reauction/ROOM1'), false)
  assert.equal(shouldLoadAds('/demo'), false)
  assert.equal(shouldLoadAds('/contact'), false)
  assert.equal(shouldLoadAds('/privacy-policy'), false)
  assert.equal(shouldLoadAds('/terms'), false)
})

test('shouldPauseAdRequests stays paused while TCF state is unknown and enforces route exclusions', () => {
  // Always paused on ineligible routes regardless of TCF consent
  assert.equal(shouldPauseAdRequests('/login', { gdprApplies: false, eventStatus: 'tcloaded' }), true)
  assert.equal(shouldPauseAdRequests('/auction/ROOM1', { gdprApplies: true, eventStatus: 'useractioncomplete' }), true)
  assert.equal(shouldPauseAdRequests('/contact', null), true)
  assert.equal(shouldPauseAdRequests('/privacy-policy', null), true)
  assert.equal(shouldPauseAdRequests('/terms', null), true)

  // Fail-closed: NEVER bypass consent while TCF state is unknown on initial page load
  assert.equal(shouldPauseAdRequests('/', null), true)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: undefined, eventStatus: undefined }), true)

  // Paused on eligible route while Google's EEA/UK/CH CMP dialog is actively open or pending
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'cmpuishown' }), true)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'stub' }), true)

  // Unpaused ONLY after TCF resolves or non-EEA no-CMP state is verified post-load
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: false, eventStatus: 'tcloaded' }), false)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: false, eventStatus: 'no_cmp_detected' }), false)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'tcloaded' }), false)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'useractioncomplete' }), false)
})

test('triggerGoogleCmpRevocation calls Google CMP revocation API safely without throwing', () => {
  let directCalls = 0
  const directWin = { googlefc: { showRevocationMessage: () => { directCalls++ } } }
  assert.deepEqual(triggerGoogleCmpRevocation(directWin), { invoked: true, mode: 'direct' })
  assert.equal(directCalls, 1)

  const queue = []
  const queuedWin = { googlefc: { callbackQueue: queue } }
  assert.deepEqual(triggerGoogleCmpRevocation(queuedWin), { invoked: true, mode: 'queued' })
  assert.equal(queue.length, 1)

  assert.deepEqual(triggerGoogleCmpRevocation({}), { invoked: false, mode: 'unavailable' })
  assert.deepEqual(triggerGoogleCmpRevocation(null), { invoked: false, mode: 'unavailable' })
})
