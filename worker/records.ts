import { type Change, pageSize } from '../src/changes.ts'
import type { Match } from '../src/model.ts'

// Each SELECT is an indexed range scan for this owner. At most one page
// crosses the binding. Repeated edits coalesce into the latest row.
const page = `
  SELECT rev,'settings' kind,json_object('board',board,'pieces',pieces,'edited',edited) body
  FROM player_settings WHERE owner=? AND rev>?
  UNION ALL
  SELECT l.rev,'study',json_object('id',l.lesson,'time',l.updated,'line',json(l.line),
    'done',s.completed_at,'errors',s.errors)
  FROM lesson_progress l JOIN training_stats s USING(owner,lesson)
  WHERE l.owner=? AND l.rev>?
  UNION ALL
  SELECT rev,'study',json_object('id',book,'time',updated,'line',json('[]'),
    'done',completed_at,'errors',0,'ply',ply)
  FROM book_progress WHERE owner=? AND rev>?
  UNION ALL
  SELECT rev,'game',json_object('id',game,'variant',variant,'kind',kind,'side',side,
    'level',level,'start',started,'time',updated,'moves',json(moves),'resigned',resigned,
    'winner',winner,'roomPlayer',room_player,'fen',start_fen)
  FROM games WHERE owner=? AND rev>?
  ORDER BY rev LIMIT ?`

type Row = { rev: number; kind: Change['kind']; body: string }
function change(row: Row): Change {
  const value = JSON.parse(row.body)
  switch (row.kind) {
    case 'settings':
      return { kind: 'settings', value }
    case 'study': {
      const { id, ...progress } = value
      return { kind: 'study', id, value: progress }
    }
    case 'game': {
      const { variant, kind, roomPlayer, fen, winner, resigned, ...fields } = value
      const game: Match = { ...fields, x: variant === 'xiangqi', resigned: !!resigned }
      if (kind === 'record') game.record = true
      if (kind === 'friend') game.room = true
      if (fen) game.fen = fen
      if (roomPlayer) game.roomPlayer = roomPlayer
      if (winner) game.winner = winner
      return { kind: 'game', value: game }
    }
  }
}
export async function pull(db: D1Database, owner: string, since: number) {
  const { results } = await db
    .prepare(page)
    .bind(owner, since, owner, since, owner, since, owner, since, pageSize)
    .all<Row>()
  return { rev: results.at(-1)?.rev ?? since, changes: results.map(change) }
}

// A D1 batch is a transaction. Guard *every* statement with the same
// owner and base revision, then advance the cursor last. A stale writer
// inserts/updates zero rows even if it raced us after reading the account.
export async function push(db: D1Database, owner: string, base: number, changes: Change[]) {
  const batch: D1PreparedStatement[] = []
  function upsert(table: string, columns: string[], keys: string[], values: (string | number | null)[]) {
    const updates = columns.filter((col) => !keys.includes(col)).map((col) => col + '=excluded.' + col)
    // Identifiers only come from fixed lists below. User data is always bound.
    batch.push(
      db
        .prepare(
          `INSERT INTO ${table}(owner,${columns.join(',')})
      SELECT owner,${columns.map(() => '?').join(',')} FROM player_profiles
      WHERE owner=? AND revision=?
      ON CONFLICT(${['owner', ...keys].join(',')}) DO UPDATE SET ${updates.join(',')}`,
        )
        .bind(...values, owner, base),
    )
  }
  let rev = base
  for (const c of changes) {
    rev++
    switch (c.kind) {
      case 'settings': {
        const v = c.value
        upsert(
          'player_settings',
          ['board', 'pieces', 'edited', 'rev'],
          [],
          [v.board, v.pieces, v.edited, rev],
        )
        break
      }
      case 'study': {
        const v = c.value
        if (v.ply !== undefined) {
          upsert(
            'book_progress',
            ['book', 'ply', 'completed_at', 'updated', 'rev'],
            ['book'],
            [c.id, v.ply, v.done, v.time, rev],
          )
        } else {
          upsert(
            'lesson_progress',
            ['lesson', 'line', 'updated', 'rev'],
            ['lesson'],
            [c.id, JSON.stringify(v.line), v.time, rev],
          )
          upsert(
            'training_stats',
            ['lesson', 'errors', 'completed_at'],
            ['lesson'],
            [c.id, v.errors, v.done],
          )
        }
        break
      }
      case 'game': {
        const v = c.value
        upsert(
          'games',
          [
            'game',
            'variant',
            'kind',
            'side',
            'level',
            'started',
            'updated',
            'moves',
            'resigned',
            'winner',
            'room_player',
            'start_fen',
            'rev',
          ],
          ['game'],
          [
            v.id,
            v.x ? 'xiangqi' : 'chess',
            v.room ? 'friend' : v.record ? 'record' : 'computer',
            v.side,
            v.level,
            v.start,
            v.time,
            JSON.stringify(v.moves),
            Number(v.resigned),
            v.winner || null,
            v.roomPlayer ?? null,
            v.fen ?? null,
            rev,
          ],
        )
      }
    }
  }
  batch.push(
    db
      .prepare('UPDATE player_profiles SET revision=? WHERE owner=? AND revision=?')
      .bind(rev, owner, base),
  )
  const results = await db.batch(batch)
  return results.at(-1)?.meta.changes === 1 ? rev : null
}
