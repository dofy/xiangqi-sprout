import { auth } from './auth'
import { account, roomMember } from './account'
export { ChessRoom } from './room'
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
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
    // A spectator receives only the opaque DO id, never the private invitation UUID.
    const watch = url.pathname.match(/^\/api\/watch\/([a-f0-9]{64})$/)
    if (room || watch) {
      if (req.headers.get('Origin') !== url.origin || req.headers.get('Upgrade') !== 'websocket')
        return json({}, 403)
      if (!(await env.ACCESS_LIMIT.limit({ key: ip })).success) return json({}, 429)
      if (watch) {
        try {
          const id = env.ROOMS.idFromString(watch[1])
          return env.ROOMS.get(id).fetch(req.url, { headers: { Upgrade: 'websocket', 'X-Watch': '1' } })
        } catch {
          return json({}, 404)
        }
      }
      try {
        const member = await roomMember(req, env, room![1])
        // Replace any client-provided identity headers and keep cookies out of the room.
        return env.ROOMS.getByName(room![1]).fetch(req.url, {
          headers: { Upgrade: 'websocket', 'X-Room-Member': encodeURIComponent(JSON.stringify(member)) },
        })
      } catch {
        return json({}, 503)
      }
    }
    if (url.pathname === '/api/save' || url.pathname.startsWith('/api/account')) {
      if (!(await env.ACCESS_LIMIT.limit({ key: ip })).success) return json({}, 429)
      try {
        return await account(req, env)
      } catch {
        return json({}, 503)
      }
    }
    return json({}, 404)
  },
} satisfies ExportedHandler<Env>
