import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ADSENSE_CLIENT,
  ADSENSE_PUB_ID,
  isAdEligiblePath,
  shouldLoadAds,
  shouldPauseForExcludedRoute,
  triggerGoogleCmpRevocation,
} from '../lib/adsenseGuard.js'

test('AdSense client and publisher IDs match Auction Arena account', () => {
  assert.equal(ADSENSE_CLIENT, 'ca-pub-3543205420609830')
  assert.equal(ADSENSE_PUB_ID, 'pub-3543205420609830')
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

test('shouldLoadAds loads official AdSense tag only on eligible public routes with zero country blocking', () => {
  assert.equal(shouldLoadAds('/'), true)
  assert.equal(shouldLoadAds('/guides/auction-bidding-strategies'), true)
  assert.equal(shouldLoadAds('/rules'), true)
  assert.equal(shouldLoadAds('/help'), true)
  assert.equal(shouldLoadAds('/changelog'), true)
  assert.equal(shouldLoadAds('/about'), true)
  assert.equal(shouldLoadAds('/how-it-works'), true)
  assert.equal(shouldLoadAds('/gallery'), true)
  assert.equal(shouldLoadAds('/login'), false)
  assert.equal(shouldLoadAds('/auction/ROOM1'), false)
  assert.equal(shouldLoadAds('/reauction/ROOM1'), false)
  assert.equal(shouldLoadAds('/demo'), false)
  assert.equal(shouldLoadAds('/contact'), false)
  assert.equal(shouldLoadAds('/privacy-policy'), false)
  assert.equal(shouldLoadAds('/terms'), false)
})

test('shouldPauseForExcludedRoute pauses strictly on excluded routes without timeout or region guessing', () => {
  assert.equal(shouldPauseForExcludedRoute('/'), false)
  assert.equal(shouldPauseForExcludedRoute('/guides'), false)
  assert.equal(shouldPauseForExcludedRoute('/gallery'), false)
  assert.equal(shouldPauseForExcludedRoute('/login'), true)
  assert.equal(shouldPauseForExcludedRoute('/auction/ROOM1'), true)
  assert.equal(shouldPauseForExcludedRoute('/demo'), true)
  assert.equal(shouldPauseForExcludedRoute('/contact'), true)
  assert.equal(shouldPauseForExcludedRoute('/privacy-policy'), true)
  assert.equal(shouldPauseForExcludedRoute('/terms'), true)
})

test('triggerGoogleCmpRevocation uses documented googlefc.callbackQueue + showRevocationMessage safely', () => {
  const queue = []
  const fn = () => {}
  const officialWin = { googlefc: { callbackQueue: queue, showRevocationMessage: fn } }
  assert.deepEqual(triggerGoogleCmpRevocation(officialWin), { invoked: true, mode: 'queued_official' })
  assert.equal(queue[0], fn)

  let directCalls = 0
  const directWin = { googlefc: { showRevocationMessage: () => { directCalls++ } } }
  assert.deepEqual(triggerGoogleCmpRevocation(directWin), { invoked: true, mode: 'direct' })
  assert.equal(directCalls, 1)

  const lateQueue = []
  assert.deepEqual(triggerGoogleCmpRevocation({ googlefc: { callbackQueue: lateQueue } }), {
    invoked: true,
    mode: 'queued',
  })
  assert.equal(lateQueue.length, 1)

  assert.deepEqual(triggerGoogleCmpRevocation({}), { invoked: false, mode: 'unavailable' })
  assert.deepEqual(triggerGoogleCmpRevocation(null), { invoked: false, mode: 'unavailable' })
})
