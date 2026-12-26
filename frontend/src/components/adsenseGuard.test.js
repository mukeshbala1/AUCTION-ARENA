import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ADSENSE_PUB_ID,
  GOOGLEFC_SCRIPT_URL,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseAdRequests,
  triggerGoogleCmpRevocation,
} from '../lib/adsenseGuard.js'

test('Funding Choices URL matches publisher ID', () => {
  assert.equal(ADSENSE_PUB_ID, 'pub-3543205420609830')
  assert.equal(GOOGLEFC_SCRIPT_URL, 'https://fundingchoicesmessages.google.com/i/pub-3543205420609830?ers=1')
})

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

test('shouldPauseAdRequests uses authoritative Google CMP / TCF signals with no timeout fallback', () => {
  // Always paused on ineligible routes regardless of TCF or googlefcInactive
  assert.equal(shouldPauseAdRequests('/login', { gdprApplies: false, eventStatus: 'tcloaded' }), true)
  assert.equal(shouldPauseAdRequests('/auction/ROOM1', { googlefcInactive: true }), true)
  assert.equal(shouldPauseAdRequests('/contact', null), true)
  assert.equal(shouldPauseAdRequests('/privacy-policy', null), true)
  assert.equal(shouldPauseAdRequests('/terms', null), true)

  // Fail-closed while state is unknown or CMP UI is open
  assert.equal(shouldPauseAdRequests('/', null), true)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: undefined, eventStatus: undefined }), true)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'cmpuishown' }), true)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: true, eventStatus: 'stub' }), true)
  assert.equal(shouldPauseAdRequests('/', { googlefcInactive: true, eventStatus: 'cmpuishown' }), true)

  // Unpause ONLY on authoritative Google signals
  assert.equal(shouldPauseAdRequests('/', { googlefcInactive: true }), false)
  assert.equal(shouldPauseAdRequests('/', { gdprApplies: false, eventStatus: 'tcloaded' }), false)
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
