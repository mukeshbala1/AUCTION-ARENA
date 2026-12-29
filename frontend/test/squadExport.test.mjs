import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatInrPrice,
  normalizeRoleCode,
  computeSquadGrid,
  buildAllTeamsPdfFilename,
  buildMyTeamPdfFilename,
  getImageCandidates,
  buildPlayerPhotoMap,
  resolvePlayerPhoto,
  assemblePdfFromJpegPages,
} from '../src/lib/squadDisplay.js'

test('formatInrPrice renders Indian currency accurately without rounding away decimals', () => {
  assert.equal(formatInrPrice(75), '₹75 L')
  assert.equal(formatInrPrice(30), '₹30 L')
  assert.equal(formatInrPrice(225), '₹2.25 Cr')
  assert.equal(formatInrPrice(900), '₹9.00 Cr')
  assert.equal(formatInrPrice(1100), '₹11.00 Cr')
  assert.equal(formatInrPrice(0), '₹0 L')
})

test('normalizeRoleCode maps all auction roles to BAT, BOWL, ALL, WK', () => {
  assert.equal(normalizeRoleCode('batsman'), 'BAT')
  assert.equal(normalizeRoleCode('bowler'), 'BOWL')
  assert.equal(normalizeRoleCode('allrounder'), 'ALL')
  assert.equal(normalizeRoleCode('all-rounder'), 'ALL')
  assert.equal(normalizeRoleCode('wicketkeeper'), 'WK')
})

test('computeSquadGrid fits 1, 5, 10, 11, 15, 20, 25 and 30 players cleanly on 1 page', () => {
  for (const count of [1, 5, 10, 11, 15, 20, 25, 30]) {
    const g = computeSquadGrid(count)
    assert.ok(g.cols * g.rows >= count, `Grid ${g.cols}x${g.rows} too small for ${count}`)
    assert.ok(g.rows <= 5, `Grid rows exceeded 5 for ${count}`)
  }
  assert.deepEqual(computeSquadGrid(25), { cols: 5, rows: 5 })
  assert.deepEqual(computeSquadGrid(1), { cols: 1, rows: 1 })
})

test('PDF filenames sanitize special characters cleanly', () => {
  assert.equal(buildAllTeamsPdfFilename('td7nny'), 'AuctionArena_AllTeams_TD7NNY.pdf')
  assert.equal(buildMyTeamPdfFilename('Royal Strikers!', 'td7nny'), 'AuctionArena_Royal_Strikers_TD7NNY.pdf')
})

test('getImageCandidates safely extracts inner CDN URL for DDG links and blocks unsafe schemes', () => {
  const ddg = 'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Fdocuments.iplt20.com%2Fipl%2FIPLHeadshot2025%2F2.png&f=1&nofb=1'
  const cands = getImageCandidates(ddg)
  assert.equal(cands[0], 'https://documents.iplt20.com/ipl/IPLHeadshot2025/2.png')
  assert.ok(cands[1].includes('duckduckgo.com'))
  assert.deepEqual(getImageCandidates('javascript:alert(1)'), [])
  assert.deepEqual(getImageCandidates(''), [])
})

test('resolvePlayerPhoto matches strictly by ID first, then name+role only', () => {
  const map = buildPlayerPhotoMap([
    { id: 'p-1', name: 'Virat Kohli', role: 'batsman', photo_url: 'https://documents.iplt20.com/2.png' },
    { id: 'p-2', name: 'Rahul Sharma', role: 'bowler', photo_url: 'https://documents.iplt20.com/9.png' },
  ])
  assert.equal(resolvePlayerPhoto({ id: 'p-1', name: 'Virat Kohli', role: 'batsman' }, map), 'https://documents.iplt20.com/2.png')
  assert.equal(resolvePlayerPhoto({ name: 'Virat Kohli', role: 'batsman' }, map), 'https://documents.iplt20.com/2.png')
  // Different role must NOT return another player's photo
  assert.equal(resolvePlayerPhoto({ name: 'Rahul Sharma', role: 'batsman' }, map), '')
})

test('assemblePdfFromJpegPages creates valid binary PDF 1.4 with exact page count', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9])
  for (const pageCount of [1, 2, 10]) {
    const pages = Array.from({ length: pageCount }, () => ({
      widthPx: 2400,
      heightPx: 1697,
      jpegBytes: fakeJpeg,
    }))
    const bytes = assemblePdfFromJpegPages(pages)
    const text = new TextDecoder('latin1').decode(bytes)
    assert.ok(text.startsWith('%PDF-1.4\n'))
    assert.ok(text.includes(`/Count ${pageCount} `))
    assert.ok(text.includes('xref\n'))
    assert.ok(text.endsWith('%%EOF\n'))
    assert.equal((text.match(/\/Type \/Page\b/g) || []).length, pageCount)
    assert.equal((text.match(/\/Subtype \/Image\b/g) || []).length, pageCount)
  }
})
