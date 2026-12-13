import { hash, origin, owner, signOut, issuer } from './auth.ts'
import { validAvatar, validPlayer, validProfileMode, type Save } from '../src/model.ts'
import { keyOf, validChange, maxBatchBytes, pageSize } from '../src/changes.ts'
import { pull, push } from './records.ts'

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })

async function read(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const buf = new Uint8Array(maxBatchBytes)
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

type Display = Pick<Save, 'name' | 'avatar' | 'avatarColor' | 'profileMode'>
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
// Authenticated by the Worker before upgrading. Only the room-scoped key is persisted.
export async function roomMember(req: Request, env: Env, room: string) {
  const u = await owner(req, env)
  if (!u) return null
  const ref = await hash(JSON.stringify([u.issuer, u.subject]))
  const { name, avatar, avatarColor } = await display(env, u.subject)
  return { ref, key: await hash(JSON.stringify([ref, room])), profile: { name, avatar, avatarColor } }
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
  const ref = await hash(JSON.stringify([u.issuer, u.subject]))
  if (inspect) {
    const [profile, player] = await Promise.all([
      display(env, u.subject),
      env.DB.prepare('SELECT player,revision AS rev FROM player_profiles WHERE owner=?')
        .bind(ref)
        .first<{ player: string; rev: number }>(),
    ])
    return json({ logged: true, ref, ...profile, ...player })
  }
  if (pathname !== '/api/save') return json({}, 404)
  // Do not follow an old tab's queued changes into a different user's session.
  if (req.headers.get('X-Account') !== ref) return json({}, 401)
  if (method === 'GET') {
    const since = new URL(req.url).searchParams.get('since')
    if (!since || !/^\d+$/.test(since) || !Number.isSafeInteger(Number(since))) return json({}, 400)
    return json(await pull(env.DB, ref, Number(since)))
  }
  if (method !== 'POST' && method !== 'PATCH') return json({}, 405)
  if (!req.headers.get('Content-Type')?.startsWith('application/json')) return json({}, 415)
  const body = await read(req)
  if (body === null) return json({}, 413)
  if (method === 'POST') {
    if (
      !validPlayer(body?.player) ||
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.length > 32 ||
      !validAvatar(body.avatar, body.avatarColor) ||
      !validProfileMode(body.profileMode) ||
      Object.keys(body).some(
        (key) => !['player', 'name', 'avatar', 'avatarColor', 'profileMode'].includes(key),
      )
    )
      return json({}, 400)
    if (!(await env.CREATE_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'dev' })).success)
      return json({}, 429)
    const profile = await display(env, u.subject, {
      name: body.name,
      avatar: body.avatar,
      avatarColor: body.avatarColor,
      profileMode: body.profileMode,
    })
    const result = await env.DB.prepare(
      'INSERT INTO player_profiles(owner,player) VALUES(?,?) ON CONFLICT(owner) DO NOTHING',
    )
      .bind(ref, body.player)
      .run()
    return result.meta.changes ? json({ player: body.player, rev: 0, ...profile }, 201) : json({}, 409)
  }
  const match = req.headers.get('If-Match')
  if (!match || !/^\d+$/.test(match) || !Number.isSafeInteger(Number(match) + pageSize))
    return json({}, 400)
  if (
    !Array.isArray(body) ||
    !body.length ||
    body.length > pageSize ||
    !body.every(validChange) ||
    new Set(body.map(keyOf)).size !== body.length
  )
    return json({}, 400)
  const rev = await push(env.DB, ref, Number(match), body)
  return rev === null ? json({}, 409) : json({ rev })
}
