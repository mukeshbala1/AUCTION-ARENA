import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanImageUrl,
  getPhotoAttributionsForPlayers,
  getPlayerImageCandidates,
  buildPlayerPhotoMap,
  resolvePlayerPhoto,
  isPlaceholderOrLogoUrl,
  isValidLoadedImageDimensions,
} from '../src/lib/playerImageResolver.js'

const API = 'https://api.example.com'

test('cleanImageUrl strips trailing $0 and blocks unsafe or placeholder URLs', () => {
  assert.equal(
    cleanImageUrl('https://img.ipl.com/upload/20251117/bdb9ca1de95e73f57ee20db592acc407.jpg$0'),
    'https://img.ipl.com/upload/20251117/bdb9ca1de95e73f57ee20db592acc407.jpg'
  )
  assert.equal(cleanImageUrl('javascript:alert(1)'), '')
  assert.equal(cleanImageUrl('data:image/png;base64,AAAA'), '')
  assert.equal(cleanImageUrl('https://example.com/default-player.png'), '')
  assert.equal(cleanImageUrl('https://example.com/placeholder.jpg'), '')
  assert.equal(isPlaceholderOrLogoUrl('https://img.ipl.com/upload/20251117/jadeja.jpg'), false)
})

test('getPlayerImageCandidates routes non-CORS and flaky hosts safely in DOM and PDF modes', () => {
  // Ravindra Jadeja (img.ipl.com lacks ACAO on both raw & inner)
  const jadejaRaw =
    'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Fimg.ipl.com%2Fupload%2F20251117%2Fbdb9ca1de95e73f57ee20db592acc407.jpg&f=1&nofb=1&ipt=abc$0'
  const jadejaPdf = getPlayerImageCandidates(jadejaRaw, { mode: 'pdf', apiBaseUrl: API })
  assert.ok(jadejaPdf[0].startsWith(`${API}/api/image-proxy?url=`))
  assert.ok(!jadejaPdf.includes('https://img.ipl.com/upload/20251117/bdb9ca1de95e73f57ee20db592acc407.jpg'))

  // Finn Allen (static.cricbuzz.com is flaky 503 directly -> DDG cached first in DOM, proxied DDG first in PDF)
  const finnRaw =
    'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Fstatic.cricbuzz.com%2Fa%2Fimg%2Fv1%2Fi1%2Fc845498%2Ffinn-allen.jpg%3Fd%3Dlow%26p%3Dgthumb&f=1&nofb=1&ipt=def$0'
  const finnDom = getPlayerImageCandidates(finnRaw, { mode: 'dom', apiBaseUrl: API })
  assert.ok(finnDom[0].includes('external-content.duckduckgo.com'))
  const finnPdf = getPlayerImageCandidates(finnRaw, { mode: 'pdf', apiBaseUrl: API })
  assert.ok(finnPdf[0].startsWith(`${API}/api/image-proxy?url=https%3A%2F%2Fexternal-content.duckduckgo.com`))

  // CORS-safe host (documents.iplt20.com Virat Kohli): PDF tries direct inner CDN first, proxy backup second
  const viratRaw =
    'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Fdocuments.iplt20.com%2Fipl%2FIPLHeadshot2025%2F2.png&f=1&nofb=1'
  const viratPdf = getPlayerImageCandidates(viratRaw, { mode: 'pdf', apiBaseUrl: API })
  assert.equal(viratPdf[0], 'https://documents.iplt20.com/ipl/IPLHeadshot2025/2.png')
  assert.ok(viratPdf[1].startsWith(`${API}/api/image-proxy?url=`))
})

test('resolvePlayerPhoto prioritizes authoritative ID match, then direct URL, then verified name+role only', () => {
  const map = buildPlayerPhotoMap([
    { id: 'p-1', name: 'Virat Kohli', role: 'batsman', photo_url: 'https://img.ipl.com/official-virat.jpg' },
    { id: 'p-2', name: 'Rahul Sharma', role: 'bowler', photo_url: 'https://img.ipl.com/rahul-bowl.jpg' },
  ])
  // ID wins even if stale snapshot had old URL
  assert.equal(
    resolvePlayerPhoto({ id: 'p-1', name: 'Virat Kohli', role: 'batsman', photo_url: 'https://old.example.com/stale.jpg' }, map),
    'https://img.ipl.com/official-virat.jpg'
  )
  // Missing ID falls back to direct valid URL
  assert.equal(
    resolvePlayerPhoto({ name: 'Finn Allen', role: 'batsman', photo_url: 'https://static.cricbuzz.com/finn.jpg' }, map),
    'https://static.cricbuzz.com/finn.jpg'
  )
  // Missing ID + missing URL uses verified name+role
  assert.equal(resolvePlayerPhoto({ name: 'Virat Kohli', role: 'batsman' }, map), 'https://img.ipl.com/official-virat.jpg')
  // Different role MUST NOT cross-match another player
  assert.equal(resolvePlayerPhoto({ name: 'Rahul Sharma', role: 'batsman' }, map), '')
})

test('isValidLoadedImageDimensions rejects tiny pixels/stubs while keeping 112x112 Cricbuzz portraits', () => {
  assert.equal(isValidLoadedImageDimensions(1, 1), false)
  assert.equal(isValidLoadedImageDimensions(32, 32), false)
  assert.equal(isValidLoadedImageDimensions(112, 112), true)
  assert.equal(isValidLoadedImageDimensions(600, 600), true)
})

test('verified Shivam Dube override replaces dead BCCI URL consistently across ID-based and legacy snapshots', () => {
  const expected = 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Shivam_Dube.jpg'
  // Live room with broken DB URL + ID
  assert.equal(
    resolvePlayerPhoto(
      {
        id: '932570f5-c7ef-4d94-a8ce-1a352063408a',
        name: 'Shivam Dube',
        role: 'allrounder',
        photo_url: 'https://documents.bcci.tv/resizedimageskirti/11089_compress.png',
      },
      null
    ),
    expected
  )
  // Legacy frozen room_analysis_snapshot without id or photo_url
  assert.equal(
    resolvePlayerPhoto({ name: 'Shivam Dube', role: 'allrounder', team_name: 'CSK', score: 82.4 }, null),
    expected
  )
  // Legacy frozen snapshot for another player resolves cleanly through photoMap.byNameRole
  const legacyMap = buildPlayerPhotoMap([
    { id: 'p-jadeja', name: 'Ravindra Jadeja', role: 'allrounder', photo_url: 'https://img.ipl.com/jadeja.jpg' },
    { id: 'p-finn', name: 'Finn Allen', role: 'batsman', photo_url: 'https://static.cricbuzz.com/finn.jpg' },
  ])
  assert.equal(
    resolvePlayerPhoto({ name: 'Ravindra Jadeja', role: 'allrounder', team_name: 'CSK', score: 88.1 }, legacyMap),
    'https://img.ipl.com/jadeja.jpg'
  )
  assert.equal(
    resolvePlayerPhoto({ name: 'Finn Allen', role: 'batsman', team_name: 'RCB', score: 74.2 }, legacyMap),
    'https://static.cricbuzz.com/finn.jpg'
  )
})

test('getPhotoAttributionsForPlayers returns verified CC attribution metadata with source and license links', () => {
  const attrs = getPhotoAttributionsForPlayers([
    { id: '932570f5-c7ef-4d94-a8ce-1a352063408a', name: 'Shivam Dube', role: 'allrounder' },
    { name: 'Shane Warne', role: 'bowler' },
    { name: 'Jacques Kallis', role: 'allrounder' },
    { name: 'Virat Kohli', role: 'batsman' },
  ])
  assert.equal(attrs.length, 3)
  assert.equal(attrs[0].creator, 'Dee03')
  assert.equal(attrs[0].licenseLabel, 'CC BY-SA 4.0')
  assert.equal(attrs[0].sourceUrl, 'https://commons.wikimedia.org/wiki/File:Shivam_Dube.jpg')
  assert.equal(attrs[0].licenseUrl, 'https://creativecommons.org/licenses/by-sa/4.0/')
  assert.ok(attrs[0].modifications.includes('cropped'))
})
