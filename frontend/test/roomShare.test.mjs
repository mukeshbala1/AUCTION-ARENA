import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PRODUCTION_SHARE_ORIGIN,
  PENDING_JOIN_CODE_KEY,
  sanitizeRoomCode,
  buildRoomInviteUrl,
  buildRoomInviteMessage,
  buildShareUrls,
  savePendingJoinCode,
  readPendingJoinCode,
  clearPendingJoinCode,
  consumePostAuthRoute,
  triggerNativeShare,
} from '../src/lib/roomShare.js'

function createMockStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  }
}

test('sanitizeRoomCode accepts only clean 6-character alphanumeric codes', () => {
  assert.equal(sanitizeRoomCode('td7nny'), 'TD7NNY')
  assert.equal(sanitizeRoomCode(' td-7n ny '), 'TD7NNY')
  assert.equal(sanitizeRoomCode('ABC12'), '')
  assert.equal(sanitizeRoomCode('ABC1234'), '')
  assert.equal(sanitizeRoomCode('<script>'), '')
  assert.equal(sanitizeRoomCode(''), '')
})

test('buildRoomInviteUrl uses https://auctionarena.org with zero sensitive params', () => {
  const url = buildRoomInviteUrl('td7nny')
  assert.equal(url, `${PRODUCTION_SHARE_ORIGIN}/join?code=TD7NNY`)
  assert.equal(url.includes('token'), false)
  assert.equal(buildRoomInviteUrl('bad'), `${PRODUCTION_SHARE_ORIGIN}/join`)
})

test('buildRoomInviteMessage generates dynamic message per sport and room code', () => {
  const ipl = buildRoomInviteMessage({ roomCode: 'TD7NNY', sport: 'ipl' })
  assert.equal(ipl.includes('\uFFFD'), false)
  assert.match(ipl, /🏏 You're invited to Auction Arena!/)
  assert.match(ipl, /live cricket auction/)
  assert.match(ipl, /🔑 Room Code: TD7NNY/)
  assert.match(ipl, /🔗 Join Now: https:\/\/auctionarena\.org\/join\?code=TD7NNY/)
  assert.match(ipl, /Don't miss the action! 🔥/)

  const wa = buildRoomInviteMessage({ roomCode: 'TD7NNY', sport: 'ipl', format: 'whatsapp' })
  assert.match(wa, /🏏 \*You're invited to Auction Arena!\*/)
  assert.match(wa, /🔑 \*Room Code:\* TD7NNY/)
  assert.match(wa, /🔗 \*Join Now:\* https:\/\/auctionarena\.org\/join\?code=TD7NNY/)
  assert.match(wa, /Don't miss the action! 🔥/)

  const legends = buildRoomInviteMessage({ roomCode: 'LG90AB', sport: 'ipl_legends', roomName: 'Sunday Legends' })
  assert.match(legends, /🏆 You're invited to Auction Arena!/)
  assert.match(legends, /Greatest IPL Players/)
  assert.match(legends, /Room: Sunday Legends/)
  assert.match(legends, /Room Code: LG90AB/)
  assert.equal(legends.includes('\uFFFD'), false)
})

test('buildShareUrls creates properly encoded links for WhatsApp, Telegram, Facebook, X, SMS and Email', () => {
  const urls = buildShareUrls({ roomCode: 'AX94KL', sport: 'ipl' })
  assert.ok(urls.whatsapp.startsWith('https://api.whatsapp.com/send?text='))
  assert.ok(urls.whatsapp.includes('%F0%9F%8F%8F')) // 🏏 UTF-8 encoded
  assert.ok(urls.whatsapp.includes('%F0%9F%94%91')) // 🔑 UTF-8 encoded
  assert.ok(urls.whatsapp.includes('%F0%9F%94%97')) // 🔗 UTF-8 encoded
  assert.ok(urls.whatsapp.includes('%F0%9F%94%A5')) // 🔥 UTF-8 encoded
  assert.ok(decodeURIComponent(urls.whatsapp).includes('AX94KL'))
  assert.ok(decodeURIComponent(urls.whatsapp).includes('https://auctionarena.org/join?code=AX94KL'))
  assert.ok(decodeURIComponent(urls.whatsapp).includes('*Room Code:*'))
  assert.equal(decodeURIComponent(urls.whatsapp).includes('\uFFFD'), false)

  assert.ok(urls.telegram.startsWith('https://t.me/share/url?url='))
  assert.ok(decodeURIComponent(urls.telegram).includes('https://auctionarena.org/join?code=AX94KL'))

  assert.ok(urls.facebook.startsWith('https://www.facebook.com/sharer/sharer.php?u='))
  assert.ok(urls.x.startsWith('https://twitter.com/intent/tweet?text='))
  assert.ok(urls.sms.startsWith('sms:?&body='))
  assert.ok(urls.email.startsWith('mailto:?subject='))
  assert.ok(decodeURIComponent(urls.email).includes('Join my Auction Arena room (AX94KL)'))
  assert.equal(decodeURIComponent(urls.email).includes('*Room Code:*'), false)
})

test('pending join code persists across auth flow, expires after TTL, and clears on consume', () => {
  const mockStorage = createMockStorage()
  globalThis.window = { localStorage: mockStorage }

  try {
    assert.equal(savePendingJoinCode('invalid'), false)
    assert.equal(readPendingJoinCode(), '')

    assert.equal(savePendingJoinCode('td7nny'), true)
    assert.equal(readPendingJoinCode(), 'TD7NNY')
    assert.equal(consumePostAuthRoute('/dashboard'), '/join?code=TD7NNY')
    assert.equal(readPendingJoinCode(), '')
    assert.equal(consumePostAuthRoute('/dashboard'), '/dashboard')

    // Expired entry should be cleared automatically
    mockStorage.setItem(
      PENDING_JOIN_CODE_KEY,
      JSON.stringify({ code: 'OLD123', savedAt: Date.now() - 31 * 60 * 1000 })
    )
    assert.equal(readPendingJoinCode(), '')
    clearPendingJoinCode()
  } finally {
    delete globalThis.window
  }
})

test('triggerNativeShare handles unavailable API and AbortError cancellation gracefully', async () => {
  const origNav = globalThis.navigator
  try {
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true })
    assert.deepEqual(await triggerNativeShare({ title: 't', text: 'x', url: 'https://auctionarena.org' }), {
      status: 'unavailable',
    })

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        share: async () => {
          const err = new Error('User cancelled')
          err.name = 'AbortError'
          throw err
        },
      },
      configurable: true,
    })
    assert.deepEqual(await triggerNativeShare({ title: 't', text: 'x', url: 'https://auctionarena.org' }), {
      status: 'cancelled',
    })

    let received = null
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        share: async (payload) => {
          received = payload
        },
      },
      configurable: true,
    })
    const ok = await triggerNativeShare({ title: 'Room', text: 'Join', url: 'https://auctionarena.org/join?code=TD7NNY' })
    assert.equal(ok.status, 'shared')
    assert.equal(received.url, 'https://auctionarena.org/join?code=TD7NNY')
  } finally {
    if (origNav === undefined) delete globalThis.navigator
    else Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true })
  }
})
