import {
  merge,
  validGame,
  validProgress,
  validSettings,
  type Match,
  type Profile,
  type Progress,
  type Save,
} from './model.ts'

type Style = Pick<Save, 'board' | 'pieces' | 'edited'>
export type Change =
  | { kind: 'settings'; value: Style }
  | { kind: 'study'; id: string; value: Progress }
  | { kind: 'game'; value: Match }

export const pageSize = 20
export const maxBatchBytes = 128 * 1024
export function keyOf(c: Change) {
  switch (c.kind) {
    case 'settings':
      return 'settings'
    case 'study':
      return 'study/' + c.id
    case 'game':
      return 'game/' + c.value.id
  }
}
export function validChange(c: Change) {
  if (!c || typeof c !== 'object') return false
  switch (c.kind) {
    case 'settings':
      return validSettings(c.value)
    case 'study':
      return typeof c.id === 'string' && validProgress(c.id, c.value)
    case 'game':
      return validGame(c.value)
    default:
      return false
  }
}
function style(d: Style): Style {
  return { board: d.board, pieces: d.pieces, edited: d.edited }
}
// Compare only like records. Absent optional match flags mean false.
function same(a: Change, b: Change) {
  if (a.kind === 'settings' && b.kind === 'settings')
    return (
      a.value.board === b.value.board &&
      a.value.pieces === b.value.pieces &&
      a.value.edited === b.value.edited
    )
  if (a.kind === 'study' && b.kind === 'study') {
    const x = a.value,
      y = b.value
    return (
      x.time === y.time &&
      x.done === y.done &&
      x.errors === y.errors &&
      x.ply === y.ply &&
      x.line.join(' ') === y.line.join(' ')
    )
  }
  if (a.kind === 'game' && b.kind === 'game') {
    const x = a.value,
      y = b.value
    return (
      x.start === y.start &&
      x.fen === y.fen &&
      x.time === y.time &&
      x.side === y.side &&
      x.level === y.level &&
      x.resigned === y.resigned &&
      !!x.x === !!y.x &&
      !!x.record === !!y.record &&
      !!x.room === !!y.room &&
      x.roomPlayer === y.roomPlayer &&
      (x.winner || '') === (y.winner || '') &&
      x.moves.join(' ') === y.moves.join(' ')
    )
  }
  return false
}
function records(d: Save) {
  const map = new Map<string, Change>()
  map.set('settings', { kind: 'settings', value: style(d) })
  for (const [id, value] of Object.entries(d.study)) map.set('study/' + id, { kind: 'study', id, value })
  for (const value of d.games) map.set('game/' + value.id, { kind: 'game', value })
  return map
}
export function modified(before: Save, after: Save, pending: string[] = []) {
  const keys = new Set(pending)
  if (!same({ kind: 'settings', value: style(before) }, { kind: 'settings', value: style(after) }))
    keys.add('settings')
  if (before.study !== after.study)
    for (const [id, p] of Object.entries(after.study)) {
      if (
        before.study[id] !== p &&
        (!before.study[id] ||
          !same({ kind: 'study', id, value: p }, { kind: 'study', id, value: before.study[id] }))
      )
        keys.add('study/' + id)
    }
  if (before.games !== after.games) {
    const old = new Map(before.games.map((g) => [g.id, g]))
    for (const g of after.games) {
      const prev = old.get(g.id)
      if (prev !== g && (!prev || !same({ kind: 'game', value: prev }, { kind: 'game', value: g })))
        keys.add('game/' + g.id)
    }
  }
  return [...keys]
}
export function nextBatch(p: Profile) {
  const map = records(p.data)
  const batch: Change[] = []
  let size = 2
  for (const k of p.pending ?? []) {
    const c = map.get(k)
    if (!c) throw Error('Missing local record')
    size += new TextEncoder().encode(JSON.stringify(c)).length + 1
    if (size > maxBatchBytes) break
    batch.push(c)
    if (batch.length === pageSize) break
  }
  if (!batch.length) throw Error('Invalid batch')
  return batch
}
// A response acknowledges the transmitted values only. Edits during the request stay queued.
export function acknowledge(p: Profile, changes: Change[], rev: number): Profile {
  const pending = new Set(p.pending)
  const now = records(p.data)
  for (const c of changes) {
    const key = keyOf(c)
    if (same(c, now.get(key)!)) pending.delete(key)
  }
  return { ...p, pending: [...pending], rev }
}
export function applyPage(p: Profile, changes: Change[], rev: number): Profile {
  const pending = new Set(p.pending)
  const local = { ...p.data, study: { ...p.data.study } }
  const remote: Save = { ...p.data, study: {}, games: [] }
  const replaced = new Set<string>()
  for (const c of changes) {
    const clean = !pending.has(keyOf(c))
    switch (c.kind) {
      case 'settings':
        Object.assign(remote, style(c.value))
        if (clean) Object.assign(local, style(c.value))
        break
      case 'study':
        remote.study[c.id] = c.value
        if (clean) delete local.study[c.id]
        break
      case 'game':
        remote.games.push(c.value)
        if (clean) replaced.add(c.value.id)
        break
    }
  }
  local.games = local.games.filter((g) => !replaced.has(g.id))
  const data = merge(local, remote)
  // A concurrent offline continuation can produce an additional game.
  const known = new Set([...local.games, ...remote.games].map((g) => g.id))
  for (const g of data.games) if (!known.has(g.id)) pending.add('game/' + g.id)
  return acknowledge({ ...p, data, pending: [...pending] }, changes, rev)
}
