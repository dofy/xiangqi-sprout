import { chessPosition } from './chessPosition.ts'
import { XGame } from './xgame.ts'
import { avatars, avatarColors } from './avatars.ts'

export type Match = {
  record?: boolean
  fen?: string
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
  avatarColor?: number
  profileMode?: 'default' | 'linked' | 'custom'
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
  rev?: number
  pending?: string[]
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
export const validAvatar = (id: unknown, color: unknown = 0) =>
  integer(id, avatars.length - 1) && integer(color, avatarColors.length - 1)
export const validProfileMode = (mode: unknown) =>
  mode === undefined || mode === 'default' || mode === 'linked' || mode === 'custom'
export const validPlayer = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
export function validProgress(k: string, p: Progress) {
  return (
    !!p &&
    k !== 'constructor' &&
    /^[a-z][a-z0-9-]{0,35}$/.test(k) &&
    integer(p.time) &&
    integer(p.done) &&
    integer(p.errors) &&
    moves(p.line, 32) &&
    (/^[cx]b-/.test(k)
      ? integer(p.ply, 3000) && p.errors === 0 && p.line.length === 0
      : p.ply === undefined)
  )
}
// A record's side is the first mover. In live games it is the player's seat.
function validStart(g: Match) {
  if (g.fen === undefined) return true
  if (typeof g.fen !== 'string' || g.fen.length > 128) return false
  if (g.room && !validPlayer(g.roomPlayer)) return false
  if (g.record && g.moves.length > 500) return false
  try {
    if (!g.x) {
      const start = chessPosition(g.fen)
      if (g.room && start.isGameOver()) return false
      if (start.fen({ forceEnpassantSquare: true }) !== g.fen || (g.record && start.turn() !== g.side))
        return false
      for (const move of g.moves)
        if (move === '--' || start.move(move, { strict: true }).san !== move) return false
      return true
    }
    const start = new XGame(g.fen)
    if (g.room && start.isGameOver()) return false
    if (start.fen() !== g.fen || (g.record && start.turn() !== g.side)) return false
    for (const move of g.moves) start.move(move)
    return true
  } catch {
    return false
  }
}
export function validGame(g: Match) {
  return (
    !!g &&
    validPlayer(g.id) &&
    (g.x === undefined || typeof g.x === 'boolean') &&
    (g.roomPlayer === undefined || (g.room === true && validPlayer(g.roomPlayer))) &&
    (g.record === undefined || typeof g.record === 'boolean') &&
    (g.room === undefined || typeof g.room === 'boolean') &&
    !(g.record && g.room) &&
    (g.winner === undefined || g.winner === '' || ['w', 'b', 'draw'].includes(g.winner)) &&
    integer(g.time) &&
    integer(g.start) &&
    integer(g.level, 4) &&
    (g.side === 'b' || g.side === 'w') &&
    typeof g.resigned === 'boolean' &&
    moves(g.moves, 3000) &&
    validStart(g)
  )
}
export function validSettings(v: Pick<Save, 'board' | 'pieces' | 'edited'>) {
  return !!v && integer(v.board, 4) && integer(v.pieces, 2) && integer(v.edited)
}
export function valid(x: unknown): x is Save {
  if (!x || typeof x !== 'object') return false
  const v = x as Save
  return (
    validPlayer(v.player) &&
    typeof v.name === 'string' &&
    !!v.name.trim() &&
    v.name.length <= 32 &&
    validAvatar(v.avatar, v.avatarColor) &&
    validProfileMode(v.profileMode) &&
    validSettings(v) &&
    !!v.study &&
    typeof v.study === 'object' &&
    !Array.isArray(v.study) &&
    Object.entries(v.study).every(([k, p]) => validProgress(k, p)) &&
    Array.isArray(v.games) &&
    v.games.every(validGame) &&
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
    const branches = a.fen !== g.fen || a.moves.slice(0, g.moves.length).some((m, i) => g.moves[i] !== m)
    if (
      branches &&
      !games.some(
        (b) => b.start === g.start && b.fen === g.fen && b.moves.join(' ') === g.moves.join(' '),
      )
    ) {
      // Preserve both continuations of a shared game played offline.
      games.push({ ...g, id: uid() })
    } else if (!branches && g.time > a.time) games[index] = g
  }
  return { ...(local.edited > remote.edited ? local : remote), player: remote.player, study, games }
}
