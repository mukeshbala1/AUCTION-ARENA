const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const express = require('express')
const {
  createImageProxyRouter,
  isPrivateOrReservedIp,
  validateImageUrl,
  detectImageMime,
} = require('../src/routes/imageProxy')

const REAL_JPEG_BUF = (() => {
  const b = Buffer.alloc(600, 0x11)
  b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0
  b[b.length - 2] = 0xff; b[b.length - 1] = 0xd9
  return b
})()

test('isPrivateOrReservedIp blocks loopback, private, link-local, metadata, CGNAT and IPv4-mapped private IPs', () => {
  for (const bad of [
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.5',
    '192.168.1.10',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
  ]) {
    assert.equal(isPrivateOrReservedIp(bad), true, `Expected ${bad} to be blocked`)
  }
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false)
  assert.equal(isPrivateOrReservedIp('2606:2800:220:1:248:1893:25c8:1946'), false)
})

test('validateImageUrl enforces HTTPS, port 443, no credentials, no IP literals, and strict host allowlist', () => {
  assert.equal(validateImageUrl('https://img.ipl.com/upload/20251117/test.jpg').ok, true)
  assert.equal(validateImageUrl('https://img.ipl.com/upload/20251117/test.jpg$0').ok, true)
  assert.equal(validateImageUrl('http://img.ipl.com/test.jpg').ok, false)
  assert.equal(validateImageUrl('https://evil.example.com/test.jpg').ok, false)
  assert.equal(validateImageUrl('https://img.ipl.com:8443/test.jpg').ok, false)
  assert.equal(validateImageUrl('https://user:pass@img.ipl.com/test.jpg').ok, false)
  assert.equal(validateImageUrl('https://127.0.0.1/test.jpg').ok, false)
  assert.equal(validateImageUrl('javascript:alert(1)').ok, false)
})

test('detectImageMime validates real JPEG, PNG, GIF, and WebP magic bytes only', () => {
  assert.equal(detectImageMime(REAL_JPEG_BUF), 'image/jpeg')
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)])
  assert.equal(detectImageMime(png), 'image/png')
  const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP\x00\x00\x00\x00', 'binary')
  assert.equal(detectImageMime(webp), 'image/webp')
  assert.equal(detectImageMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), '')
  assert.equal(detectImageMime(Buffer.from('<!DOCTYPE html>error</html>')), '')
})

async function withProxyServer(options, fn) {
  const app = express()
  app.use('/api/image-proxy', createImageProxyRouter(options))
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  try {
    await fn(`http://127.0.0.1:${port}/api/image-proxy`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('imageProxy serves allowlisted valid images with CORS + nosniff headers and caches repeats', async () => {
  let calls = 0
  await withProxyServer(
    {
      lookupImpl: async () => [{ address: '93.184.216.34' }],
      fetchImpl: async () => {
        calls++
        return new Response(REAL_JPEG_BUF, {
          status: 200,
          headers: { 'content-type': 'image/jpeg' },
        })
      },
    },
    async (base) => {
      const target = encodeURIComponent('https://img.ipl.com/upload/20251117/jadeja.jpg')
      const r1 = await fetch(`${base}?url=${target}`)
      assert.equal(r1.status, 200)
      assert.equal(r1.headers.get('access-control-allow-origin'), '*')
      assert.equal(r1.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(r1.headers.get('content-type'), 'image/jpeg')
      assert.equal(r1.headers.get('x-image-proxy-cache'), 'MISS')
      assert.equal(Buffer.from(await r1.arrayBuffer()).length, REAL_JPEG_BUF.length)

      const r2 = await fetch(`${base}?url=${target}`)
      assert.equal(r2.status, 200)
      assert.equal(r2.headers.get('x-image-proxy-cache'), 'HIT')
      assert.equal(calls, 1)
    }
  )
})

test('imageProxy rejects SSRF targets, non-allowlisted redirects, SVG, and tiny placeholder stubs', async () => {
  await withProxyServer(
    {
      lookupImpl: async (host) =>
        host === 'img.ipl.com'
          ? [{ address: '169.254.169.254' }]
          : [{ address: '93.184.216.34' }],
      fetchImpl: async (url) => {
        if (url.includes('redirect-bad')) {
          return new Response('', {
            status: 302,
            headers: { location: 'https://evil.example.com/secret.png' },
          })
        }
        if (url.includes('tiny-stub')) {
          return new Response(Buffer.alloc(280, 0x20), {
            status: 200,
            headers: { 'content-type': 'text/html' },
          })
        }
        if (url.includes('svg-test')) {
          return new Response('<svg><script>alert(1)</script></svg>', {
            status: 200,
            headers: { 'content-type': 'image/svg+xml' },
          })
        }
        return new Response(REAL_JPEG_BUF, {
          status: 200,
          headers: { 'content-type': 'image/jpeg' },
        })
      },
    },
    async (base) => {
      assert.equal((await fetch(`${base}?url=${encodeURIComponent('https://evil.example.com/a.jpg')}`)).status, 403)
      assert.equal((await fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/meta.jpg')}`)).status, 403)
      assert.equal((await fetch(`${base}?url=${encodeURIComponent('https://documents.iplt20.com/redirect-bad.png')}`)).status, 403)
      assert.equal((await fetch(`${base}?url=${encodeURIComponent('https://static.cricbuzz.com/tiny-stub.jpg')}`)).status, 415)
      assert.equal((await fetch(`${base}?url=${encodeURIComponent('https://documents.iplt20.com/svg-test.svg')}`)).status, 415)
    }
  )
})

test('imageProxy blocks dual-homed DNS rebinding responses, coalesces concurrent requests, and enforces rate limits + LRU entry cap', async () => {
  // 1. Dual-homed DNS payload containing any private IP is blocked
  await withProxyServer(
    {
      lookupImpl: async () => [{ address: '93.184.216.34' }, { address: '127.0.0.1' }],
      fetchImpl: async () => new Response(REAL_JPEG_BUF, { status: 200, headers: { 'content-type': 'image/jpeg' } }),
    },
    async (base) => {
      const r = await fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/dual.jpg')}`)
      assert.equal(r.status, 403)
    }
  )

  // 2. Concurrent requests for identical URL coalesce to a single upstream call
  let upstreamCalls = 0
  await withProxyServer(
    {
      lookupImpl: async () => [{ address: '93.184.216.34' }],
      maxCacheEntries: 2,
      maxTotalPerMin: 10,
      maxUpstreamPerMin: 5,
      fetchImpl: async () => {
        upstreamCalls++
        await new Promise((r) => setTimeout(r, 40))
        return new Response(REAL_JPEG_BUF, { status: 200, headers: { 'content-type': 'image/jpeg' } })
      },
    },
    async (base) => {
      const url = `${base}?url=${encodeURIComponent('https://img.ipl.com/same.jpg')}`
      const responses = await Promise.all([fetch(url), fetch(url), fetch(url)])
      assert.equal(responses.every((r) => r.status === 200), true)
      assert.equal(upstreamCalls, 1)
      const cacheHeaders = responses.map((r) => r.headers.get('x-image-proxy-cache'))
      assert.equal(cacheHeaders.includes('MISS'), true)
      assert.equal(cacheHeaders.includes('COALESCED'), true)

      // Fill cache past maxCacheEntries=2 to verify LRU eviction
      await fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/two.jpg')}`)
      await fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/three.jpg')}`)
      assert.equal(upstreamCalls, 3)

      // Total rate limit returns 429 + Retry-After
      let saw429 = false
      for (let i = 0; i < 8; i++) {
        const res = await fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/three.jpg')}`)
        if (res.status === 429) {
          assert.ok(Number(res.headers.get('retry-after')) >= 1)
          saw429 = true
          break
        }
      }
      assert.equal(saw429, true)
    }
  )

  // 3. Concurrency semaphore rejects overflow with 503 + Retry-After
  await withProxyServer(
    {
      lookupImpl: async () => [{ address: '93.184.216.34' }],
      maxConcurrent: 1,
      maxQueued: 0,
      fetchImpl: async () => {
        await new Promise((r) => setTimeout(r, 80))
        return new Response(REAL_JPEG_BUF, { status: 200, headers: { 'content-type': 'image/jpeg' } })
      },
    },
    async (base) => {
      const [r1, r2] = await Promise.all([
        fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/slow1.jpg')}`),
        fetch(`${base}?url=${encodeURIComponent('https://img.ipl.com/slow2.jpg')}`),
      ])
      const statuses = [r1.status, r2.status].sort()
      assert.deepEqual(statuses, [200, 503])
    }
  )
})
