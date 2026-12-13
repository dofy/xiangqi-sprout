import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { auth, client, issuer, origin } from '../worker/auth.ts'
import { account } from '../worker/account.ts'
import { fresh } from '../src/model.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('worker login, PKCE, signed identity, single account sync and logout', async (t) => {
  const db = new DatabaseSync(':memory:')
  for (const f of ['0001_saves', '0002_account', '0003_oidc_transactions', '0004_session_identity'])
    db.exec(readFileSync('migrations/' + f + '.sql', 'utf8'))
  const profiles = new Map<string, { name: string; avatar: number }>()
  const env = {
    PROFILES: {
      fetch(_url: string, init: RequestInit) {
        const { subject, initial } = JSON.parse(String(init.body))
        if (initial && !profiles.has(subject)) profiles.set(subject, initial)
        return Response.json({
          name: 'Test display',
          avatar: 0,
          ...profiles.get(subject),
          initialized: profiles.has(subject),
        })
      },
    },
    CREATE_LIMIT: { limit: () => ({ success: true }) },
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
  const sid = session.split(';')[0]
  const get = async (cookie = sid, host = origin) =>
    (await account(new Request(host + '/api/account', { headers: { cookie } }), env as never)).json()
  const user = await get()
  assert.equal(user.name, 'Test display')
  assert.equal(user.id, undefined)
  assert.equal((await get(sid, 'https://other.yahaha.net')).logged, false)
  const data = fresh('Account').data
  const save = (method: string, id = '', rev = 1, cookie = sid, ref = user.ref, site = origin) =>
    account(
      new Request(origin + '/api/save', {
        method,
        headers: {
          cookie,
          origin: site,
          'Content-Type': 'application/json',
          'X-Profile': id,
          'X-Account': ref,
          'If-Match': String(rev),
        },
        body: method === 'GET' ? undefined : JSON.stringify(data),
      }),
      env as never,
    )
  for (const method of ['POST', 'GET', 'PUT', 'DELETE']) {
    assert.equal((await save(method, '', 1, '')).status, 401)
  }
  assert.equal((await save('POST', '', 1, sid, user.ref, 'https://other.yahaha.net')).status, 403)
  assert.equal((await save('POST', '', 1, sid, 'stale')).status, 401)
  const created = await Promise.all([save('POST'), save('POST')])
  assert.deepEqual(created.map((r) => r.status).sort(), [201, 409])
  assert.equal(db.prepare('SELECT count(*) AS n FROM saves').get()!.n, 1)
  assert.equal(db.prepare('SELECT count(*) AS n FROM links').get()!.n, 1)
  const { id, rev, archives } = await get()
  assert.ok(id)
  assert.equal(rev, 1)
  assert.deepEqual(archives, [])
  const { name, avatar, ...progress } = data
  assert.deepEqual((await (await save('GET', id)).json()).data, progress)
  assert.equal((await get()).name, name)
  profiles.set('abc', { name: 'Shared display', avatar: 4 })
  assert.equal((await get()).avatar, 4)
  assert.equal((await save('PUT', id)).status, 200)
  assert.equal((await save('PUT', id)).status, 409)
  assert.equal((await save('DELETE', id)).status, 405)
  assert.equal((await get()).rev, 2)
  assert.equal((await get()).name, 'Shared display')
  assert.deepEqual(JSON.parse(String(db.prepare('SELECT payload FROM saves').get()!.payload)), progress)
  assert.equal(
    db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('sessions') WHERE name='name'").get()!.n,
    0,
  )
  for (const path of ['bind', 'unbind']) {
    assert.equal(
      (
        await account(
          new Request(origin + '/api/account/' + path, {
            method: 'POST',
            headers: { origin, cookie: sid },
          }),
          env as never,
        )
      ).status,
      404,
    )
  }
  db.prepare('INSERT INTO saves(digest,payload,updated) VALUES(?,?,?)').run(
    'old',
    JSON.stringify(fresh('Earlier').data),
    1,
  )
  db.prepare('INSERT INTO links VALUES(?,?,?,?)').run('earlier', issuer, 'abc', 'old')
  assert.equal((await get()).id, id)
  assert.equal((await get()).archives[0].name, 'Earlier')
  assert.equal((await save('GET', 'earlier')).status, 200)
  assert.equal((await save('PUT', 'earlier')).status, 409)
  db.exec("UPDATE sessions SET subject='other'")
  assert.equal((await get()).id, undefined)
  assert.equal((await save('POST')).status, 401)
  const other = (await get()).ref
  assert.equal((await save('GET', id, 1, sid, other)).status, 404)
  assert.equal((await save('GET', 'earlier', 1, sid, other)).status, 404)
  assert.equal((await save('PUT', id, 2, sid, other)).status, 409)
  assert.equal((await save('POST', '', 1, sid, other)).status, 201)
  assert.notEqual((await get()).id, id)
  await account(
    new Request(origin + '/api/account/logout', { method: 'POST', headers: { cookie: sid, origin } }),
    env as never,
  )
  assert.equal((await get()).logged, false)
  assert.equal((await save('GET', id)).status, 401)
})

test('the profile migration keeps existing sessions and saves intact', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const f of ['0001_saves', '0002_account', '0003_oidc_transactions'])
    db.exec(readFileSync('migrations/' + f + '.sql', 'utf8'))
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?)').run(
    'test-session',
    client,
    issuer,
    'subject',
    'Previous display',
    123,
  )
  db.prepare('INSERT INTO saves(digest,payload,updated) VALUES(?,?,?)').run('archived', '{}', 1)
  db.exec(readFileSync('migrations/0004_session_identity.sql', 'utf8'))
  assert.deepEqual(
    { ...db.prepare('SELECT * FROM sessions').get() },
    { sid: 'test-session', client, issuer, subject: 'subject', expires: 123 },
  )
  assert.equal(db.prepare('SELECT count(*) n FROM saves').get()!.n, 1)
})
