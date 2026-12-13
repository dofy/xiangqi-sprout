import { auth } from './auth'
import { account } from './account'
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
    if (room) {
      if (req.headers.get('Origin') !== url.origin || req.headers.get('Upgrade') !== 'websocket')
        return json({}, 403)
      if (!(await env.ACCESS_LIMIT.limit({ key: ip })).success) return json({}, 429)
      return env.ROOMS.getByName(room[1]).fetch(req)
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
