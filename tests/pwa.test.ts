import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'

test('the standalone app has correctly sized home screen icons', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.display, 'standalone')
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((entry: { sizes: string }) => entry.sizes === size + 'x' + size)
    const png = readFileSync('public' + icon.src)
    assert.equal(png.readUInt32BE(16), size)
    assert.equal(png.readUInt32BE(20), size)
  }
})

test('offline fallback stays scoped to the app and skips private traffic', async () => {
  const origin = 'https://example.test'
  const shellRequests: RequestCache[] = []
  const listeners: Record<string, (event: unknown) => void> = {}
  runInNewContext(readFileSync('pwa/sw.js', 'utf8'), {
    RELEASE: 'test',
    PATHS: ['/', '/preferences.js'],
    URL,
    self: {
      location: { origin },
      addEventListener(name: string, listener: (event: unknown) => void) {
        listeners[name] = listener
      },
    },
    fetch: async (_request: Request, options?: RequestInit) => {
      shellRequests.push(options?.cache ?? 'default')
      throw Error('offline')
    },
    caches: { match: async (path: string) => path },
  })
  function intercept(path: string, mode = 'navigate', method = 'GET') {
    let result: Promise<string> | undefined
    listeners.fetch({
      request: { url: new URL(path, origin).href, mode, method },
      respondWith(response: Promise<string>) {
        result = response
      },
    })
    return result
  }
  assert.equal(await intercept('/'), '/')
  assert.equal(await intercept('/index.html'), '/')
  assert.deepEqual(shellRequests, ['reload', 'reload'])
  assert.equal(await intercept('/preferences.js', 'cors'), '/preferences.js')
  for (const path of [
    '/api/me',
    '/api/account',
    '/api/rooms',
    '/auth/login',
    '/auth/callback?code=test',
    '/?code=test',
    'https://other.test/',
  ]) {
    assert.equal(intercept(path), undefined)
    assert.equal(intercept(path, 'cors'), undefined)
  }
  assert.equal(intercept('/preferences.js', 'cors', 'POST'), undefined)
  assert.equal(intercept('/preferences.js?x=1', 'cors'), undefined)
})

test('the app shell allows Cloudflare to inject only its analytics script alongside local scripts', () => {
  const headers = readFileSync('public/_headers', 'utf8')
  const shell = headers.split(/\n(?=\/)/).find((rule) => rule.startsWith('/*\n'))
  assert.ok(shell)
  assert.doesNotMatch(shell, /no-transform/i)
  const policy = shell.match(/Content-Security-Policy: (.+)/i)?.[1].split('; ')
  assert.ok(policy)
  const beacon = 'https://static.cloudflareinsights.com/beacon.min.js'
  assert.ok(policy.includes(`script-src-elem 'self' ${beacon} ${beacon}/`))
  assert.ok(policy.includes("script-src 'self' 'wasm-unsafe-eval'"))
  const connections = policy.find((rule) => rule.startsWith('connect-src ')) ?? policy[0]
  assert.match(connections, /^(connect-src|default-src) 'self'$/)
})
