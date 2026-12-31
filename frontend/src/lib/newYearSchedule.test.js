import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateNewYearTheme,
  getNextNewYearTransitionMs,
  NEW_YEAR_START_ISO,
  NEW_YEAR_END_ISO,
} from './newYearSchedule.js'

test('30 Dec 2026 11:59 PM IST keeps normal Auction Arena UI', () => {
  const res = evaluateNewYearTheme({ now: Date.parse('2026-12-30T23:59:00+05:30') })
  assert.equal(res.active, false)
  assert.equal(res.mode, 'off')
  assert.equal(res.themeId, 'normal')
})

test('30 Dec 2026 11:59:59.999 PM IST keeps normal UI (1 ms before activation)', () => {
  const res = evaluateNewYearTheme({ now: Date.parse('2026-12-30T23:59:59.999+05:30') })
  assert.equal(res.active, false)
  assert.equal(res.themeId, 'normal')
})

test('31 Dec 2026 12:00 AM IST activates single consistent New Year 2027 UI', () => {
  const res = evaluateNewYearTheme({ now: Date.parse(NEW_YEAR_START_ISO) })
  assert.equal(res.active, true)
  assert.equal(res.mode, 'active')
  assert.equal(res.themeId, 'newyear-2027')
  assert.equal(res.istDateKey, '2026-12-31')
})

test('1 Jan 2027 keeps identical single theme across morning, afternoon and night IST', () => {
  const morning = evaluateNewYearTheme({ now: Date.parse('2027-01-01T07:00:00+05:30') })
  const afternoon = evaluateNewYearTheme({ now: Date.parse('2027-01-01T14:30:00+05:30') })
  const night = evaluateNewYearTheme({ now: Date.parse('2027-01-01T23:15:00+05:30') })
  assert.equal(morning.active, true)
  assert.equal(afternoon.active, true)
  assert.equal(night.active, true)
  assert.equal(morning.themeId, afternoon.themeId)
  assert.equal(afternoon.themeId, night.themeId)
  assert.equal(morning.mode, 'active')
})

test('2 Jan 2027 11:59 PM IST stays active', () => {
  const res = evaluateNewYearTheme({ now: Date.parse('2027-01-02T23:59:59.999+05:30') })
  assert.equal(res.active, true)
  assert.equal(res.themeId, 'newyear-2027')
  assert.equal(res.istDateKey, '2027-01-02')
})

test('3 Jan 2027 12:00 AM IST automatically restores normal Auction Arena UI', () => {
  const res = evaluateNewYearTheme({ now: Date.parse(NEW_YEAR_END_ISO) })
  assert.equal(res.active, false)
  assert.equal(res.mode, 'off')
  assert.equal(res.themeId, 'normal')
  assert.equal(res.istDateKey, '2027-01-03')
})

test('timezone consistency works for UTC timestamps across global visitors', () => {
  // 2026-12-30T18:29:59Z === 2026-12-30 23:59:59 IST (off)
  assert.equal(evaluateNewYearTheme({ now: Date.parse('2026-12-30T18:29:59Z') }).active, false)
  // 2026-12-30T18:30:00Z === 2026-12-31 00:00:00 IST (active)
  assert.equal(evaluateNewYearTheme({ now: Date.parse('2026-12-30T18:30:00Z') }).active, true)
  // 2027-01-02T18:29:59Z === 2027-01-02 23:59:59 IST (active)
  assert.equal(evaluateNewYearTheme({ now: Date.parse('2027-01-02T18:29:59Z') }).active, true)
  // 2027-01-02T18:30:00Z === 2027-01-03 00:00:00 IST (off)
  assert.equal(evaluateNewYearTheme({ now: Date.parse('2027-01-02T18:30:00Z') }).active, false)
})

test('getNextNewYearTransitionMs returns exact ms to next boundary for live tab switching', () => {
  const beforeStart = Date.parse('2026-12-30T23:59:00+05:30')
  assert.equal(getNextNewYearTransitionMs(beforeStart), 60_000)

  const beforeEnd = Date.parse('2027-01-02T23:59:30+05:30')
  assert.equal(getNextNewYearTransitionMs(beforeEnd), 30_000)

  const afterEnd = Date.parse('2027-01-03T00:00:00+05:30')
  assert.equal(getNextNewYearTransitionMs(afterEnd), null)
})

test('dev preview works only when allowPreview is true and emergency disable always overrides', () => {
  const normalNow = Date.parse('2026-12-29T12:00:00+05:30')
  assert.equal(evaluateNewYearTheme({ now: normalNow, previewMode: 'on', allowPreview: false }).active, false)
  assert.equal(evaluateNewYearTheme({ now: normalNow, previewMode: 'on', allowPreview: true }).active, true)
  assert.equal(evaluateNewYearTheme({ now: normalNow, previewMode: 'on', allowPreview: true }).isPreview, true)

  const eventNow = Date.parse('2027-01-01T12:00:00+05:30')
  assert.equal(evaluateNewYearTheme({ now: eventNow, emergencyDisabled: true, previewMode: 'on', allowPreview: true }).active, false)
  assert.equal(evaluateNewYearTheme({ now: eventNow, emergencyDisabled: true }).isEmergencyDisabled, true)
})
