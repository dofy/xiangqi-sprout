import { hash, origin, owner, signOut, issuer } from './auth.ts'
import { valid } from '../src/model.ts'

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })

async function read(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const buf = new Uint8Array(256 * 1024)
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (n + value.byteLength > buf.length) {
      await reader.cancel()
      return null
    }
    buf.set(value, n)
    n += value.byteLength
  }
  try {
    return JSON.parse(new TextDecoder().decode(buf.subarray(0, n)))
  } catch {
    return null
  }
}

// The newest legacy save stays primary. Older links are read-only archives.
// A stable tie-breaker and monotonic timestamps keep both Workers on the same save.
const owned = `FROM links l JOIN saves s ON s.digest=l.digest
  WHERE l.issuer=? AND l.subject=? ORDER BY s.updated DESC,l.id ASC`

type Display = { name: string; avatar: number }
async function display(env: Env, subject: string, initial?: Display) {
  const response = await env.PROFILES.fetch('https://profiles.internal/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subject, initial }),
    signal: AbortSignal.timeout(4000),
  })
  if (!response.ok) throw Error('Profile unavailable')
  return (await response.json()) as Display & { initialized: boolean }
}
export async function account(req: Request, env: Env) {
  const { pathname } = new URL(req.url)
  const method = req.method
  if (method !== 'GET' && req.headers.get('Origin') !== origin) return json({}, 403)
  if (pathname === '/api/account/logout' && method === 'POST') return signOut(req, env)
  const u = await owner(req, env)
  const inspect = pathname === '/api/account' && method === 'GET'
  if (!u) return inspect ? json({ logged: false }) : json({}, 401)
  if (u.issuer !== issuer) return json({}, 401)
  const identity = [u.issuer, u.subject]
  const ref = await hash(JSON.stringify(identity))
  if (inspect) {
    const { results } = await env.DB.prepare(
      `SELECT l.id,s.revision AS rev,json_extract(s.payload,'$.name') AS name,json_extract(s.payload,'$.avatar') AS avatar ${owned} LIMIT 50`,
    )
      .bind(...identity)
      .all<{ id: string; rev: number; name: string | null; avatar: number | null }>()
    const [primary, ...archives] = results
    const profile = await display(env, u.subject)
    const legacy = primary?.name != null && primary.avatar != null
    // The first signed-in write upgrades the old active save. Archives are untouched.
    const source = legacy && !profile.initialized ? primary : profile
    return json({
      logged: true,
      ref,
      name: source.name,
      avatar: source.avatar,
      initialized: profile.initialized,
      legacy,
      id: primary?.id,
      rev: primary?.rev,
      archives,
    })
  }
  if (pathname !== '/api/save') return json({}, 404)
  // The session authorizes the request. The account reference prevents a delayed
  // upload from following a changed cookie into a different account.
  if (req.headers.get('X-Account') !== ref) return json({}, 401)
  const id = req.headers.get('X-Profile')
  if (method === 'GET') {
    if (!id) return json({}, 400)
    const row = await env.DB.prepare(
      'SELECT s.payload,s.revision FROM saves s JOIN links l ON s.digest=l.digest WHERE l.issuer=? AND l.subject=? AND l.id=?',
    )
      .bind(...identity, id)
      .first<{ payload: string; revision: number }>()
    return row ? json({ data: JSON.parse(row.payload), rev: row.revision }) : json({}, 404)
  }
  if (method !== 'POST' && method !== 'PUT') return json({}, 405)
  if (!req.headers.get('Content-Type')?.startsWith('application/json')) return json({}, 415)
  const data = await read(req)
  if (data === null) return json({}, 413)
  if (!valid(data)) return json({}, 400)
  const { name, avatar, ...progress } = data
  const payload = JSON.stringify(progress)
  const now = Date.now()
  if (method === 'POST') {
    if (!(await env.CREATE_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'dev' })).success)
      return json({}, 429)
    const profile = await display(env, u.subject, { name, avatar })
    const link = crypto.randomUUID()
    const digest = await hash(crypto.randomUUID())
    // Both statements run in one D1 transaction, even for simultaneous first
    // sign-ins on the two sites. The losing request reloads and merges.
    const [created] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO saves(digest,payload,updated)
        SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM links WHERE issuer=? AND subject=?)`,
      ).bind(digest, payload, now, ...identity),
      env.DB.prepare(
        `INSERT INTO links(id,issuer,subject,digest)
        SELECT ?,?,?,digest FROM saves WHERE digest=?`,
      ).bind(link, ...identity, digest),
    ])
    return created.meta.changes ? json({ id: link, rev: 1, profile }, 201) : json({}, 409)
  }
  const rev = Number(req.headers.get('If-Match'))
  if (!id || !Number.isSafeInteger(rev) || rev < 1) return json({}, 400)
  const previous = await env.DB.prepare(
    `SELECT l.id, s.revision, json_extract(s.payload,'$.name') AS name,
      json_extract(s.payload,'$.avatar') AS avatar ${owned} LIMIT 1`,
  )
    .bind(...identity)
    .first<{ id: string; revision: number; name: string | null; avatar: number | null }>()
  if (!previous || previous.id !== id || previous.revision !== rev) return json({}, 409)
  const profile =
    previous.name != null && previous.avatar != null
      ? await display(env, u.subject, { name: previous.name, avatar: previous.avatar })
      : undefined
  const result = await env.DB.prepare(
    `UPDATE saves SET revision=revision+1,payload=?,updated=MAX(updated,?)
     WHERE revision=? AND digest=(SELECT digest FROM links WHERE id=? AND issuer=? AND subject=?)
     AND digest=(SELECT s.digest ${owned} LIMIT 1)`,
  )
    .bind(payload, now, rev, id, ...identity, ...identity)
    .run()
  return result.meta.changes ? json({ rev: rev + 1, id, profile }) : json({}, 409)
}
