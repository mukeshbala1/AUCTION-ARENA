import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateChristmasTheme, getIstParts } from './christmasSchedule.js'

test('before Dec 25 2026 00:00 IST keeps original Auction Arena UI', () => {
  const res = evaluateChristmasTheme({
    now: Date.parse('2026-12-24T23:59:59+05:30'),
  })
  assert.equal(res.active, false)
  assert.equal(res.mode, 'off')
})

test('activates automatically on Dec 25 2026 00:00 IST in night mode', () => {
  const res = evaluateChristmasTheme({
    now: Date.parse('2026-12-25T00:00:00+05:30'),
  })
  assert.equal(res.active, true)
  assert.equal(res.mode, 'night')
  assert.equal(res.istDateKey, '2026-12-25')
})

test('switches to day mode at 06:00 AM IST and stays day until 05:59:59 PM IST', () => {
  const before6 = evaluateChristmasTheme({ now: Date.parse('2026-12-25T05:59:59+05:30') })
  assert.equal(before6.active, true)
  assert.equal(before6.mode, 'night')

  const at6 = evaluateChristmasTheme({ now: Date.parse('2026-12-25T06:00:00+05:30') })
  assert.equal(at6.active, true)
  assert.equal(at6.mode, 'day')

  const before18 = evaluateChristmasTheme({ now: Date.parse('2026-12-26T17:59:59+05:30') })
  assert.equal(before18.active, true)
  assert.equal(before18.mode, 'day')
})

test('switches to night mode at 06:00 PM IST consistently across UTC timestamps', () => {
  // 2026-12-27T12:30:00Z == 2026-12-27 18:00:00 IST
  const ist = getIstParts(Date.parse('2026-12-27T12:30:00Z'))
  assert.equal(ist.dateKey, '2026-12-27')
  assert.equal(ist.hour, 18)

  const res = evaluateChristmasTheme({ now: Date.parse('2026-12-27T12:30:00Z') })
  assert.equal(res.active, true)
  assert.equal(res.mode, 'night')
})

test('stays active through end of Dec 28 2026 IST', () => {
  const dec28Day = evaluateChristmasTheme({ now: Date.parse('2026-12-28T12:00:00+05:30') })
  assert.equal(dec28Day.active, true)
  assert.equal(dec28Day.mode, 'day')

  const dec28Late = evaluateChristmasTheme({ now: Date.parse('2026-12-28T23:59:59+05:30') })
  assert.equal(dec28Late.active, true)
  assert.equal(dec28Late.mode, 'night')
})

test('deactivates automatically on Dec 29 2026 00:00 IST', () => {
  const res = evaluateChristmasTheme({
    now: Date.parse('2026-12-29T00:00:00+05:30'),
  })
  assert.equal(res.active, false)
  assert.equal(res.mode, 'off')
})

test('emergency disable overrides both schedule and dev preview', () => {
  const res1 = evaluateChristmasTheme({
    now: Date.parse('2026-12-25T10:00:00+05:30'),
    emergencyDisabled: true,
  })
  assert.equal(res1.active, false)
  assert.equal(res1.isEmergencyDisabled, true)

  const res2 = evaluateChristmasTheme({
    now: Date.parse('2026-12-20T10:00:00+05:30'),
    allowPreview: true,
    previewMode: 'day',
    emergencyDisabled: true,
  })
  assert.equal(res2.active, false)
})

test('preview mode works only when allowPreview is true', () => {
  const prod = evaluateChristmasTheme({
    now: Date.parse('2026-12-20T10:00:00+05:30'),
    allowPreview: false,
    previewMode: 'day',
  })
  assert.equal(prod.active, false)

  const devDay = evaluateChristmasTheme({
    now: Date.parse('2026-12-20T10:00:00+05:30'),
    allowPreview: true,
    previewMode: 'day',
  })
  assert.equal(devDay.active, true)
  assert.equal(devDay.mode, 'day')
  assert.equal(devDay.isPreview, true)

  const devNight = evaluateChristmasTheme({
    now: Date.parse('2026-12-20T10:00:00+05:30'),
    allowPreview: true,
    previewMode: 'night',
  })
  assert.equal(devNight.active, true)
  assert.equal(devNight.mode, 'night')
  assert.equal(devNight.isPreview, true)
})
