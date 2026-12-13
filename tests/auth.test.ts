import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { auth, account, client, issuer, origin, ownedDigest } from '../worker/auth.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('worker login, PKCE, signed identity, independent bindings and logout', async (t) => {
  const db = new DatabaseSync(':memory:')
  for (const f of ['0001_saves', '0002_account', '0003_oidc_transactions'])
    db.exec(readFileSync('migrations/' + f + '.sql', 'utf8'))
  const env = {
    DB: {
      prepare(s: string) {
        const stmt = db.prepare(s)
        return {
          bind(...args: any[]) {
            return {
              run: () => ({ meta: stmt.run(...args) }),
              first: () => stmt.get(...args),
              all: () => ({ results: stmt.all(...args) }),
            }
          },
        }
      },
      batch: (stmts: any[]) => stmts.map((s) => s.run()),
    },
  }
  const { publicKey, privateKey } = await generateKeyPair('ES256')
  const badKey = await generateKeyPair('ES256')
  const jwk = await exportJWK(publicKey)
  const meta = {
    issuer,
    authorization_endpoint: issuer + '/authorize',
    token_endpoint: issuer + '/token',
    jwks_uri: issuer + '/jwks',
    userinfo_endpoint: issuer + '/userinfo',
    id_token_signing_alg_values_supported: ['ES256'],
  }
  const fetchDefault = globalThis.fetch
  t.after(() => {
    globalThis.fetch = fetchDefault
    db.close()
  })
  let nonce = '',
    challenge = '',
    fault = '',
    exchanges = 0,
    pkceOk = false
  let redirectsBlocked = true
  globalThis.fetch = async (url, init) => {
    if (init?.redirect !== 'manual') redirectsBlocked = false
    if (fault === 'redirect') return Response.redirect('https://other.example.test')
    if (String(url) === issuer + '/.well-known/openid-configuration') return Response.json(meta)
    if (String(url) === meta.jwks_uri) return Response.json({ keys: [jwk] })
    if (String(url) === meta.userinfo_endpoint) {
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer test-only')
      return Response.json({ sub: fault === 'profile' ? 'other' : 'abc', name: 'Test display' })
    }
    assert.equal(String(url), meta.token_endpoint)
    const body = init!.body as URLSearchParams
    exchanges++
    pkceOk =
      challenge === createHash('sha256').update(body.get('code_verifier')!).digest('base64url') &&
      !body.has('client_secret') &&
      body.get('client_id') === client &&
      body.get('redirect_uri') === origin + '/auth/callback'
    const token = await new SignJWT({
      nonce: fault === 'nonce' ? 'wrong' : nonce,
      name: 'Tester',
      azp: fault === 'azp' ? 'other' : client,
    })
      .setProtectedHeader({ alg: 'ES256' })
      .setIssuer(fault === 'issuer' ? issuer + '/wrong' : issuer)
      .setAudience(fault === 'aud' ? 'wrong' : client)
      .setIssuedAt()
      .setSubject('abc')
      .setExpirationTime(fault === 'exp' ? 1 : '2m')
      .sign(fault === 'signature' ? badKey.privateKey : privateKey)
    return Response.json({ id_token: token, access_token: 'test-only' })
  }
  async function start() {
    const login = await auth(new Request(origin + '/auth/login'), env as never)
    const location = new URL(login.headers.get('Location')!)
    assert.equal(location.origin + location.pathname, meta.authorization_endpoint)
    const q = location.searchParams
    assert.equal(q.get('scope'), 'openid profile')
    assert.equal(q.get('response_type'), 'code')
    assert.equal(q.get('code_challenge_method'), 'S256')
    assert.equal(q.get('client_id'), client)
    assert.equal(q.get('redirect_uri'), origin + '/auth/callback')
    const cookie = login.headers.get('set-cookie')!.split(';')[0]
    challenge = q.get('code_challenge')!
    nonce = q.get('nonce')!
    return (params: Record<string, string> = {}, sendCookie = true) =>
      auth(
        new Request(
          origin +
            '/auth/callback?' +
            new URLSearchParams({ code: 'test', state: q.get('state')!, iss: issuer, ...params }),
          { headers: sendCookie ? { cookie } : {} },
        ),
        env as never,
      )
  }
  function failed(r: Response, reason?: string) {
    assert.equal(r.headers.get('Location'), '/#auth-failed', reason)
  }
  fault = 'redirect'
  const blocked = await auth(new Request(origin + '/auth/login'), env as never)
  assert.equal(blocked.headers.get('Location'), '/#auth-unavailable')
  assert.equal(blocked.headers.has('Set-Cookie'), false)
  fault = ''
  const wrong = await start()
  failed(await wrong({ state: 'x'.repeat(43) }))
  failed(await wrong({}, false))
  failed(await wrong({ iss: 'https://other.yahaha.net' }))
  failed(await wrong())
  const cancelled = await start()
  failed(await cancelled({ error: 'access_denied' }))
  failed(await cancelled())
  const expired = await start()
  db.exec('UPDATE oidc_transactions SET expires=0')
  failed(await expired())
  assert.equal(exchanges, 0)
  for (fault of ['signature', 'nonce', 'aud', 'issuer', 'azp', 'exp', 'profile'])
    failed(await (await start())(), fault)
  fault = ''
  const go = await start()
  const response = await go()
  const count = exchanges
  failed(await go())
  assert.equal(exchanges, count)
  assert.ok(pkceOk)
  assert.ok(redirectsBlocked)
  assert.equal(response.headers.get('Location'), '/#account')
  const session = response.headers.getSetCookie().find((c) => c.includes('sprout-session'))!
  assert.match(session, /Secure; HttpOnly; SameSite=Lax/)
  assert.ok(!session.includes('Domain='))
  function call(path = '', method = 'GET', host = origin, id = '', player = 'fixture') {
    return new Request(host + '/api/account' + path, {
      method,
      headers: { cookie: session.split(';')[0], origin: host, 'X-Profile': id, 'X-Player': player },
    })
  }
  const list = async (host = origin) =>
    (await (await account(call('', 'GET', host), env as never)).json()) as {
      logged: boolean
      name: string
      links: { id: string }[]
    }
  assert.equal((await list()).name, 'Test display')
  assert.equal((await list()).links.length, 0)
  assert.equal((await list('https://other.yahaha.net')).logged, false)
  for (const d of ['one', 'two']) {
    db.prepare('INSERT INTO saves(digest,payload,updated) VALUES(?,?,?)').run(
      d,
      '{"name":"tester","player":"fixture"}',
      1,
    )
    assert.equal(
      (await account(call('/bind', 'POST', origin, '', 'wrong'), env as never, d)).status,
      409,
    )
    assert.equal((await account(call('/bind', 'POST'), env as never, d)).status, 200)
    assert.equal((await account(call('/bind', 'POST'), env as never, d)).status, 200)
  }
  assert.equal((await account(call('/bind', 'POST'), env as never, 'no-proof')).status, 409)
  assert.equal((await account(call('/bind', 'POST'), env as never)).status, 400)
  db.exec("UPDATE sessions SET subject='other'")
  assert.equal((await account(call('/bind', 'POST'), env as never, 'one')).status, 409)
  assert.equal((await list()).links.length, 0)
  db.exec("UPDATE sessions SET subject='abc'")
  const links = (await list()).links
  assert.equal(links.length, 2)
  const first = links[0].id
  const saved = await ownedDigest(call(), env as never, first)
  assert.ok(saved)
  assert.equal((await account(call('/unbind', 'POST', origin, first), env as never)).status, 200)
  assert.equal(await ownedDigest(call(), env as never, first), undefined)
  assert.ok(db.prepare('SELECT 1 FROM saves WHERE digest=?').get(saved))
  await account(call('/logout', 'POST'), env as never)
  assert.equal((await list()).logged, false)
})
