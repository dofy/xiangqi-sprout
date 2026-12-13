import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { auth, account, client, issuer, origin, ownedDigest } from '../worker/auth.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('worker login, PKCE, signed identity, independent bindings and logout', async (t) => {
  const db = new DatabaseSync(':memory:')
  for (const f of ['0001_saves', '0002_account'])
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
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const badKey = await generateKeyPair('RS256')
  const jwk = await exportJWK(publicKey)
  const meta = {
    issuer,
    authorization_endpoint: issuer + '/authorize',
    token_endpoint: issuer + '/token',
    jwks_uri: issuer + '/jwks',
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
  globalThis.fetch = async (url, init) => {
    if (String(url) === issuer + '/.well-known/openid-configuration') return Response.json(meta)
    if (String(url) === meta.jwks_uri) return Response.json({ keys: [jwk] })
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
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(fault === 'issuer' ? issuer + '/wrong' : issuer)
      .setAudience(fault === 'aud' ? 'wrong' : client)
      .setIssuedAt()
      .setSubject('abc')
      .setExpirationTime(fault === 'exp' ? 1 : '2m')
      .sign(fault === 'signature' ? badKey.privateKey : privateKey)
    return Response.json({ id_token: token })
  }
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
  const go = (state: string) =>
    auth(
      new Request(origin + '/auth/callback?code=test&state=' + state, { headers: { cookie } }),
      env as never,
    )
  assert.equal((await go('wrong')).headers.get('Location'), '/#auth-failed')
  assert.equal(exchanges, 0)
  for (fault of ['signature', 'nonce', 'aud', 'issuer', 'azp', 'exp'])
    assert.equal((await go(q.get('state')!)).headers.get('Location'), '/#auth-failed', fault)
  fault = ''
  const response = await go(q.get('state')!)
  assert.ok(pkceOk)
  assert.equal(response.headers.get('Location'), '/#account')
  const session = response.headers.getSetCookie().find((c) => c.includes('sprout-session'))!
  assert.match(session, /Secure; HttpOnly; SameSite=Lax/)
  assert.ok(!session.includes('Domain='))
  function call(path = '', method = 'GET', host = origin, id = '') {
    return new Request(host + '/api/account' + path, {
      method,
      headers: { cookie: session.split(';')[0], origin: host, 'X-Profile': id },
    })
  }
  const list = async (host = origin) =>
    (await (await account(call('', 'GET', host), env as never)).json()) as {
      logged: boolean
      links: { id: string }[]
    }
  assert.equal((await list()).links.length, 0)
  assert.equal((await list('https://other.yahaha.net')).logged, false)
  for (const d of ['one', 'two']) {
    db.prepare('INSERT INTO saves(digest,payload,updated) VALUES(?,?,?)').run(d, '{"name":"tester"}', 1)
    assert.equal((await account(call('/bind', 'POST'), env as never, d)).status, 200)
  }
  assert.equal((await account(call('/bind', 'POST'), env as never, 'no-proof')).status, 409)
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
