import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldLoadAds, shouldPauseForExcludedRoute } from '../src/lib/adsenseGuard.js'

for (const path of ['/dashboard', '/lobby/ABC', '/squads/ABC/', '/analysis/ABC']) {
  test(path + ' requires populated content', () => {
    assert.equal(shouldLoadAds(path), false)
    assert.equal(shouldPauseForExcludedRoute(path, false), true)
    assert.equal(shouldLoadAds(path, true), true)
    assert.equal(shouldPauseForExcludedRoute(path, true), false)
  })
}
test('other routes retain their original restrictions', () => {
  for (const path of ['/reauction/A', '/login', '/join', '/admin', '/setup', '/lobby', '/analysis/A/B', '/export/A', '/unsold/A']) {
    assert.equal(shouldLoadAds(path, true), false, path)
  }
  for (const path of ['/', '/guides/ipl', '/rules', '/gallery']) assert.equal(shouldLoadAds(path), true)
})

test('only populated live auctions may request the manual tag', () => {
  assert.equal(shouldLoadAds('/auction/A'), false)
  assert.equal(shouldLoadAds('/auction/A', true), true)
  assert.equal(shouldPauseForExcludedRoute('/auction/A', true), false)
  assert.equal(shouldLoadAds('/auction/', true), false)
  assert.equal(shouldLoadAds('/reauction/A', true), false)
})
