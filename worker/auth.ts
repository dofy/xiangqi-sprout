import { jwtVerify, createRemoteJWKSet, base64url } from 'jose'
import { xiang } from '../src/variant.ts'
export const issuer = 'https://auth.yahaha.net/api/auth'
export const client = xiang ? 'xiangqi-sprout' : 'chess-sprout'
export const origin = xiang ? 'https://xiangqi.yahaha.net' : 'https://chess.yahaha.net'
const callback = origin + '/auth/callback'
const loginCookie = '__Host-sprout-login',
  sessionCookie = '__Host-sprout-session'
const random = () => base64url.encode(crypto.getRandomValues(new Uint8Array(32)))
export const hash = async (s: string) =>
  base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
const cookie = (k: string, v: string, ttl: number) =>
  k + '=' + v + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + ttl
const current = (req: Request, name: string) =>
  req.headers
    .get('Cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(name + '='))
    ?.slice(name.length + 1)
const json = (x: unknown, status = 200) =>
  Response.json(x, { status, headers: { 'Cache-Control': 'no-store' } })
function redirect(path: string, ...cookies: string[]) {
  const h = new Headers({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    Location: path,
  })
  for (const value of cookies) h.append('Set-Cookie', value)
  return new Response(null, { status: 303, headers: h })
}
type Metadata = {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri: string
  id_token_signing_alg_values_supported?: string[]
}
async function discover() {
  const r = await fetch(issuer + '/.well-known/openid-configuration', {
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
  })
  if (!r.ok) throw Error()
  const meta = (await r.json()) as Metadata
  if (meta.issuer !== issuer) throw Error()
  for (const s of [meta.authorization_endpoint, meta.token_endpoint, meta.jwks_uri]) {
    const u = new URL(s)
    if (u.origin !== new URL(issuer).origin || u.username || u.password || u.hash) throw Error()
  }
  return meta
}
// A different, browser-bound secret is generated for every login. Neither
// domain gets a parent-domain cookie. The verifier never appears in a URL.
export async function params(secret: string) {
  return {
    state: await hash('state:' + client + ':' + secret),
    nonce: await hash('nonce:' + client + ':' + secret),
    code_challenge: await hash(secret),
  }
}
export async function verify(token: string, meta: Metadata, nonce: string) {
  const accepted = ['RS256', 'PS256', 'ES256', 'EdDSA'].filter(
    (a) =>
      !meta.id_token_signing_alg_values_supported ||
      meta.id_token_signing_alg_values_supported.includes(a),
  )
  const { payload } = await jwtVerify(token, createRemoteJWKSet(new URL(meta.jwks_uri)), {
    algorithms: accepted,
    issuer,
    audience: client,
    requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
    clockTolerance: 10,
    maxTokenAge: '10m',
  })
  if (
    !payload.sub ||
    typeof payload.sub !== 'string' ||
    payload.sub.length > 255 ||
    payload.nonce !== nonce ||
    (payload.azp !== undefined && payload.azp !== client) ||
    (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== client)
  )
    throw Error()
  return {
    sub: payload.sub,
    name: typeof payload.name === 'string' ? payload.name.slice(0, 40) : 'Yahaha 棋手',
  }
}
export async function auth(req: Request, env: Env) {
  const url = new URL(req.url)
  if (url.origin !== origin || req.method !== 'GET') return json({}, 404)
  if (url.pathname === '/auth/login') {
    try {
      const meta = await discover(),
        target = new URL(meta.authorization_endpoint)
      const verifier = random()
      const args = {
        client_id: client,
        redirect_uri: callback,
        response_type: 'code',
        scope: 'openid profile',
        code_challenge_method: 'S256',
        ...(await params(verifier)),
      }
      for (const [k, v] of Object.entries(args)) target.searchParams.set(k, v)
      return redirect(target.href, cookie(loginCookie, verifier, 600))
    } catch {
      return redirect('/#auth-unavailable')
    }
  }
  if (url.pathname !== '/auth/callback') return json({}, 404)
  const clear = cookie(loginCookie, '', 0)
  try {
    const v = current(req, loginCookie)
    const code = url.searchParams.get('code')
    if (
      !v ||
      !/^[a-zA-Z0-9_-]{43}$/.test(v) ||
      !code ||
      url.searchParams.has('error') ||
      url.searchParams.getAll('state').length !== 1 ||
      url.searchParams.getAll('code').length !== 1
    )
      throw Error()
    const { state, nonce } = await params(v)
    if (
      url.searchParams.get('state') !== state ||
      (url.searchParams.has('iss') && url.searchParams.get('iss') !== issuer)
    )
      throw Error()
    const meta = await discover()
    const resp = await fetch(meta.token_endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: v,
        client_id: client,
        redirect_uri: callback,
      }),
    })
    if (!resp.ok) throw Error()
    const tokens = (await resp.json()) as { id_token: string }
    const user = await verify(tokens.id_token, meta, nonce)
    const sid = random(),
      ttl = 7 * 86400,
      now = Date.now()
    await env.DB.batch([
      env.DB.prepare(
        'DELETE FROM sessions WHERE sid IN (SELECT sid FROM sessions WHERE expires<? LIMIT 40)',
      ).bind(now),
      env.DB.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?)').bind(
        await hash(sid),
        client,
        issuer,
        user.sub,
        user.name,
        now + ttl * 1000,
      ),
    ])
    return redirect('/#account', clear, cookie(sessionCookie, sid, ttl))
  } catch {
    return redirect('/#auth-failed', clear)
  }
}
type Owner = { issuer: string; subject: string; name: string }
async function owner(req: Request, env: Env) {
  const sid = current(req, sessionCookie)
  if (!sid || new URL(req.url).origin !== origin) return null
  return env.DB.prepare(
    'SELECT issuer,subject,name FROM sessions WHERE sid=? AND client=? AND expires>?',
  )
    .bind(await hash(sid), client, Date.now())
    .first<Owner>()
}
export async function ownedDigest(req: Request, env: Env, id: string) {
  const u = await owner(req, env)
  if (!u) return
  return (
    await env.DB.prepare('SELECT digest FROM links WHERE id=? AND issuer=? AND subject=?')
      .bind(id, u.issuer, u.subject)
      .first<{ digest: string }>()
  )?.digest
}
export async function account(req: Request, env: Env, digest?: string) {
  const { pathname } = new URL(req.url)
  const method = req.method
  if (method !== 'GET' && req.headers.get('Origin') !== origin) return json({}, 403)
  const u = await owner(req, env)
  if (pathname === '/api/account/logout' && method === 'POST') {
    const sid = current(req, sessionCookie)
    if (sid)
      await env.DB.prepare('DELETE FROM sessions WHERE sid=? AND client=?')
        .bind(await hash(sid), client)
        .run()
    const response = json({ ok: true })
    response.headers.set('Set-Cookie', cookie(sessionCookie, '', 0))
    return response
  }
  if (!u) return json({ logged: false }, method === 'GET' ? 200 : 401)
  if (pathname === '/api/account' && method === 'GET') {
    const links = await env.DB.prepare(
      "SELECT l.id, json_extract(s.payload,'$.name') AS name FROM links l JOIN saves s ON s.digest=l.digest WHERE l.issuer=? AND l.subject=? ORDER BY s.updated DESC LIMIT 50",
    )
      .bind(u.issuer, u.subject)
      .all()
    return json({ logged: true, name: u.name, links: links.results })
  }
  if (pathname === '/api/account/bind' && method === 'POST' && digest) {
    const result = await env.DB.prepare(
      'INSERT OR IGNORE INTO links(id,issuer,subject,digest) SELECT ?,?,?,digest FROM saves WHERE digest=? AND (SELECT count(*) FROM links WHERE issuer=? AND subject=?)<50',
    )
      .bind(crypto.randomUUID(), u.issuer, u.subject, digest, u.issuer, u.subject)
      .run()
    return result.meta.changes ? json({ ok: true }) : json({}, 409)
  }
  if (pathname === '/api/account/unbind' && method === 'POST') {
    const result = await env.DB.prepare('DELETE FROM links WHERE id=? AND issuer=? AND subject=?')
      .bind(req.headers.get('X-Profile'), u.issuer, u.subject)
      .run()
    return json({}, result.meta.changes ? 200 : 404)
  }
  return json({}, 400)
}
