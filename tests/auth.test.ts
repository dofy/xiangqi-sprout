import { database } from './database.ts'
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
  const { db, binding } = database()
  const profiles = new Map<string, { name: string; avatar: number }>()
  let blockedAt = 0, accountBlocked = false, authUnavailable = false
  const env = {
    PROFILES: {
      fetch(url: string, init: RequestInit) {
        if (new URL(url).pathname === '/session') {
          const { subject, startedAt } = JSON.parse(String(init.body))
          assert.ok(['abc', 'other'].includes(subject))
          assert.ok(Number.isSafeInteger(startedAt))
          if (authUnavailable) return new Response(null, { status: 503 })
          return new Response(null, { status: !accountBlocked && startedAt > blockedAt ? 204 : 403 })
        }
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
    DB: binding,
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
  assert.equal(user.player, undefined)
  assert.equal((await get(sid, 'https://other.yahaha.net')).logged, false)
  const { player, name, avatar } = fresh('Account').data
  const save = (
    method: string,
    body: unknown = { player, name, avatar },
    ref = user.ref,
    cookie = sid,
    site = origin,
    rev = 0,
  ) =>
    account(
      new Request(origin + '/api/save?since=0', {
        method,
        headers: {
          cookie,
          origin: site,
          'Content-Type': 'application/json',
          'X-Account': ref,
          'If-Match': String(rev),
        },
        body: method === 'GET' ? undefined : JSON.stringify(body),
      }),
      env as never,
    )
  for (const method of ['POST', 'GET', 'PATCH', 'DELETE'])
    assert.equal((await save(method, undefined, user.ref, '')).status, 401)
  assert.equal((await save('POST', undefined, user.ref, sid, 'https://other.example.test')).status, 403)
  assert.equal((await save('POST', undefined, 'stale')).status, 401)
  for (const avatar of [-1, 36, 0.5, '6', null])
    assert.equal((await save('POST', { player, name, avatar })).status, 400)
  for (const avatarColor of [-1, 12, 0.5, '2', null])
    assert.equal((await save('POST', { player, name, avatar, avatarColor })).status, 400)
  assert.equal((await save('POST', { player, name, avatar, extra: 1 })).status, 400)
  for (const profileMode of ['invalid', false, 1, null])
    assert.equal((await save('POST', { player, name, avatar, profileMode })).status, 400)
  const created = await Promise.all([save('POST'), save('POST')])
  assert.deepEqual(created.map((r) => r.status).sort(), [201, 409])
  assert.equal((await get()).player, player)
  assert.equal((await get()).name, name)
  profiles.set('abc', { name: 'Shared display', avatar: 4 })
  assert.equal((await get()).avatar, 4)
  const patch = [{ kind: 'study', id: 'board', value: { time: 2, done: 1, line: [], errors: 0 } }]
  assert.equal((await save('PATCH', patch)).status, 200)
  assert.equal((await save('PATCH', patch)).status, 409)
  for (const body of [
    [],
    [...patch, ...patch],
    {},
    { name: 'oops' },
    [null],
    [{ kind: 'settings', value: { board: 9 } }],
    Array(21).fill(patch[0]),
  ])
    assert.equal((await save('PATCH', body)).status, 400)
  assert.equal((await save('PATCH', 'a'.repeat(131073))).status, 413)
  assert.equal((await save('PUT')).status, 405)
  assert.equal((await get()).rev, 1)
  assert.equal((await get()).name, 'Shared display')
  assert.deepEqual(await (await save('GET')).json(), { rev: 1, changes: patch })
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
  db.exec("UPDATE sessions SET subject='other'")
  assert.equal((await get()).player, undefined)
  const other = (await get()).ref
  assert.equal((await save('GET')).status, 401)
  assert.equal((await save('PATCH', patch)).status, 401)
  assert.deepEqual(await (await save('GET', undefined, other)).json(), { rev: 0, changes: [] })
  assert.equal((await save('POST', undefined, other)).status, 201)
  assert.equal((await get()).rev, 0)
  authUnavailable = true
  await assert.rejects(() => get(), /session check unavailable/)
  authUnavailable = false
  accountBlocked = true
  const beforeUnban = await start()
  failed(await beforeUnban())
  assert.equal((await get()).logged, false)
  assert.equal((await save('GET', undefined, other)).status, 401)
  blockedAt = Date.now()
  accountBlocked = false
  assert.equal((await get()).logged, false)
  await new Promise((resolve) => setTimeout(resolve, 3))
  const pending = await start()
  blockedAt = Date.now()
  failed(await pending())
  await new Promise((resolve) => setTimeout(resolve, 3))
  const freshLogin = await (await start())()
  assert.equal(freshLogin.headers.get('Location'), '/#account')
  const freshSession = freshLogin.headers.getSetCookie().find((value) => value.includes('sprout-session'))!.split(';')[0]
  assert.equal((await get(freshSession)).logged, true)
  await account(
    new Request(origin + '/api/account/logout', { method: 'POST', headers: { cookie: freshSession, origin } }),
    env as never,
  )
  assert.equal((await get(freshSession)).logged, false)
  assert.equal((await save('GET')).status, 401)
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
