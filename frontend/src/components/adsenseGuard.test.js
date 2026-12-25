import test from 'node:test'
import assert from 'node:assert/strict'
import { isAdEligiblePath, shouldLoadAds, CONSENT_KEY } from '../lib/adsenseGuard.js'

function mockStorage(val) {
  return {
    getItem: (k) => (k === CONSENT_KEY ? val : null),
  }
}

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

test('isAdEligiblePath blocks auth, setup, live auction, demo, legal, and admin pages', () => {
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

test('shouldLoadAds requires BOTH eligible path AND explicit accepted consent', () => {
  assert.equal(shouldLoadAds('/', null, mockStorage(null)), false)
  assert.equal(shouldLoadAds('/', 'essential', mockStorage('accepted')), false)
  assert.equal(shouldLoadAds('/', 'withdrawn', mockStorage('accepted')), false)
  assert.equal(shouldLoadAds('/', null, mockStorage('essential')), false)
  assert.equal(shouldLoadAds('/', null, mockStorage('accepted')), true)
  assert.equal(shouldLoadAds('/guides/auction-bidding-strategies', 'accepted', mockStorage('essential')), true)
  assert.equal(shouldLoadAds('/auction/ROOM1', 'accepted', mockStorage('accepted')), false)
  assert.equal(shouldLoadAds('/login', 'accepted', mockStorage('accepted')), false)
  assert.equal(shouldLoadAds('/demo', 'accepted', mockStorage('accepted')), false)
})
