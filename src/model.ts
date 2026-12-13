export type Match = {
  record?: boolean
  x?: boolean
  room?: boolean
  roomPlayer?: string
  winner?: string
  id: string
  side: 'w' | 'b'
  level: number
  start: number
  time: number
  moves: string[]
  resigned: boolean
}
export type Progress = { ply?: number; time: number; done: number; line: string[]; errors: number }
export type Save = {
  player: string
  name: string
  avatar: number
  board: number
  pieces: number
  edited: number
  study: Record<string, Progress>
  games: Match[]
}
export type Profile = {
  id: string
  data: Save
  key?: string
  link?: string
  rev?: number
  dirty?: boolean
}
export const uid = () => crypto.randomUUID()
export const fresh = (name: string, avatar = 0): Profile => ({
  id: uid(),
  data: { player: uid(), name, avatar, board: 0, pieces: 0, edited: Date.now(), study: {}, games: [] },
})
const integer = (n: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max
const moves = (a: unknown, n: number) =>
  Array.isArray(a) &&
  a.length <= n &&
  a.every((m) => typeof m === 'string' && /^[a-i0-9xKQRBNPO=+#-]{1,12}$/.test(m))
export function valid(x: unknown): x is Save {
  if (!x || typeof x !== 'object') return false
  const v = x as Save
  return (
    typeof v.player === 'string' &&
    /^[a-f0-9-]{36}$/.test(v.player) &&
    typeof v.name === 'string' &&
    !!v.name.trim() &&
    v.name.length <= 20 &&
    integer(v.avatar, 5) &&
    integer(v.board, 4) &&
    integer(v.pieces, 2) &&
    integer(v.edited) &&
    !!v.study &&
    typeof v.study === 'object' &&
    !Array.isArray(v.study) &&
    Object.keys(v.study).length <= 1200 &&
    Object.entries(v.study).every(
      ([k, p]) =>
        /^[a-z][a-z0-9-]{0,35}$/.test(k) &&
        Object.hasOwn(p ?? {}, 'line') &&
        integer(p.time) &&
        integer(p.done) &&
        integer(p.errors) &&
        (p.ply === undefined || integer(p.ply, 3000)) &&
        moves(p.line, 32),
    ) &&
    Array.isArray(v.games) &&
    v.games.every(
      (g) =>
        g &&
        (g.x === undefined || typeof g.x === 'boolean') &&
        (g.roomPlayer === undefined ||
          (g.room === true &&
            typeof g.roomPlayer === 'string' &&
            /^[a-f0-9-]{36}$/.test(g.roomPlayer))) &&
        (g.record === undefined || typeof g.record === 'boolean') &&
        (g.room === undefined || typeof g.room === 'boolean') &&
        (!g.winner || ['w', 'b', 'draw'].includes(g.winner)) &&
        typeof g.id === 'string' &&
        /^[0-9a-f-]{36}$/.test(g.id) &&
        integer(g.time) &&
        integer(g.start) &&
        integer(g.level, 4) &&
        (g.side === 'b' || g.side === 'w') &&
        typeof g.resigned === 'boolean' &&
        moves(g.moves, 3000),
    ) &&
    new Set(v.games.map((g) => g.id)).size === v.games.length
  )
}
export function merge(local: Save, remote: Save): Save {
  const study = { ...remote.study }
  for (const [k, p] of Object.entries(local.study)) {
    const r = study[k]
    study[k] = r
      ? {
          ...(p.time >= r.time ? p : r),
          done: Math.max(p.done, r.done),
          errors: Math.max(p.errors, r.errors),
        }
      : p
  }
  // A room seat was derived from the player ID at the time the game started.
  // Keep that ID per room when guest games join an existing account.
  const games = local.games.map((g) =>
    g.room && !g.roomPlayer && local.player !== remote.player ? { ...g, roomPlayer: local.player } : g,
  )
  for (const g of remote.games) {
    const index = games.findIndex((a) => a.id === g.id)
    if (index === -1) {
      games.push(g)
      continue
    }
    const a = games[index]
    const branches = a.moves.slice(0, g.moves.length).some((m, i) => g.moves[i] !== m)
    if (branches && !games.some((b) => b.start === g.start && b.moves.join(' ') === g.moves.join(' '))) {
      // Preserve both continuations of a shared game played offline.
      games.push({ ...g, id: uid() })
    } else if (!branches && g.time > a.time) games[index] = g
  }
  return { ...(local.edited > remote.edited ? local : remote), player: remote.player, study, games }
}
