import { auth, account, ownedDigest } from './auth'
export { ChessRoom } from './room'
import { valid } from '../src/model'
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
const hex = (bytes: Uint8Array) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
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
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url)

    if (url.pathname.startsWith('/auth/')) {
      if (!(await env.ACCESS_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'dev' })).success)
        return json({}, 429)
      return auth(req, env)
    }
    if (req.headers.has('Origin') && req.headers.get('Origin') !== url.origin) return json({}, 403)
    const ip = req.headers.get('CF-Connecting-IP') || 'dev'
    const room = url.pathname.match(/^\/api\/room\/([a-f0-9-]{36})$/)
    if (room) {
      if (req.headers.get('Origin') !== url.origin || req.headers.get('Upgrade') !== 'websocket')
        return json({}, 403)
      if (!(await env.ACCESS_LIMIT.limit({ key: ip })).success) return json({}, 429)
      return env.ROOMS.getByName(room[1]).fetch(req)
    }
    const bearer = req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{32})$/)?.[1]
    const digest = async (key: string) =>
      hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))))
    if (url.pathname.startsWith('/api/account')) {
      if (!(await env.ACCESS_LIMIT.limit({ key: ip })).success) return json({}, 429)
      return account(req, env, bearer ? await digest(bearer) : undefined)
    }
    if (url.pathname != '/api/save') return json({}, 404)
    const create = req.method === 'POST'
    if (!['POST', 'GET', 'PUT', 'DELETE'].includes(req.method)) return json({}, 405)
    if (
      !(await env.ACCESS_LIMIT.limit({ key: ip })).success ||
      (create && !(await env.CREATE_LIMIT.limit({ key: ip })).success)
    )
      return json({}, 429)
    const key = create ? hex(crypto.getRandomValues(new Uint8Array(16))) : bearer
    const profile = req.headers.get('X-Profile')
    if (profile && req.method !== 'GET' && req.headers.get('Origin') !== url.origin) return json({}, 403)
    const id = key ? await digest(key) : profile ? await ownedDigest(req, env, profile) : null
    if (!id) return json({}, 401)
    try {
      if (req.method === 'GET') {
        const row = await env.DB.prepare('SELECT payload,revision FROM saves WHERE digest=?')
          .bind(id)
          .first<{ payload: string; revision: number }>()
        if (!row) return json({}, 404)
        return json({ data: JSON.parse(row.payload), rev: row.revision })
      }
      const rev = Number(req.headers.get('If-Match'))
      if (!create && (!Number.isSafeInteger(rev) || rev < 1)) return json({}, 400)
      if (req.method === 'DELETE') {
        const r = await env.DB.prepare('DELETE FROM saves WHERE digest=? AND revision=?')
          .bind(id, rev)
          .run()
        return r.meta.changes ? json({ ok: true }) : json({}, 409)
      }
      if (!req.headers.get('content-type')?.startsWith('application/json')) return json({}, 415)
      const data = await read(req)
      if (!data) return json({}, 413)
      if (!valid(data)) return json({}, 400)
      const payload = JSON.stringify(data)
      if (create) {
        await env.DB.prepare('INSERT INTO saves(digest,payload,updated) VALUES(?,?,?)')
          .bind(id, payload, Date.now())
          .run()
        return json({ key, rev: 1 }, 201)
      }
      const r = await env.DB.prepare(
        'UPDATE saves SET revision=revision+1,payload=?,updated=? WHERE digest=? AND revision=?',
      )
        .bind(payload, Date.now(), id, rev)
        .run()
      return r.meta.changes ? json({ rev: rev + 1 }) : json({}, 409)
    } catch {
      return json({}, 503)
    }
  },
} satisfies ExportedHandler<Env>
