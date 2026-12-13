import test from 'node:test'
import assert from 'node:assert/strict'
import { database } from './database.ts'
import { pull, push } from '../worker/records.ts'
import {
  acknowledge,
  applyPage,
  modified,
  nextBatch,
  maxBatchBytes,
  pageSize,
  type Change,
} from '../src/changes.ts'
import { fresh, uid, type Match, type Profile } from '../src/model.ts'
import { createKey, encrypt, decrypt } from '../src/vault.ts'

function game(): Match {
  return { id: uid(), x: false, start: 2, time: 3, level: 1, side: 'w', resigned: false, moves: ['e4'] }
}
const lesson = { time: 5, line: [], errors: 2, done: 4 }
test('one changed row per logical record, indexed pulls, stale writes are atomic and owners isolated', async (t) => {
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','A',0),('b','B',0)")
  const g = game()
  const batch: Change[] = [
    { kind: 'settings', value: { board: 1, pieces: 2, edited: 3 } },
    { kind: 'study', id: 'board', value: lesson },
    { kind: 'study', id: 'cb-opera', value: { ...lesson, ply: 2, errors: 0 } },
    { kind: 'game', value: g },
  ]
  const sql = binding as never
  assert.equal(await push(sql, 'a', 0, batch), 4)
  assert.deepEqual(await pull(sql, 'a', 0), { rev: 4, changes: batch })
  assert.equal(db.prepare('SELECT errors FROM training_stats').get()!.errors, 2)
  assert.deepEqual(await pull(sql, 'b', 0), { rev: 0, changes: [] })
  const move: Change = { kind: 'game', value: { ...g, moves: ['e4', 'e5'], time: 6 } }
  assert.equal(await push(sql, 'a', 4, [move]), 5)
  assert.deepEqual(await pull(sql, 'a', 4), { rev: 5, changes: [move] })
  assert.equal(db.prepare('SELECT rev FROM lesson_progress').get()!.rev, 2)
  assert.equal(db.prepare('SELECT rev FROM player_settings').get()!.rev, 1)
  assert.equal(db.prepare('SELECT rev FROM book_progress').get()!.rev, 3)
  assert.equal(
    await push(sql, 'a', 4, [batch[0], { kind: 'study', id: 'x-board', value: lesson }]),
    null,
  )
  assert.equal(db.prepare('SELECT count(*) n FROM training_stats').get()!.n, 1)
  assert.equal(db.prepare('SELECT rev FROM player_settings').get()!.rev, 1)
  assert.deepEqual(await pull(sql, 'a', 5), { rev: 5, changes: [] })
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON games BEGIN SELECT RAISE(ABORT,'rollback'); END")
  await assert.rejects(push(sql, 'a', 5, batch), /rollback/)
  assert.equal(db.prepare('SELECT rev FROM player_settings').get()!.rev, 1)
  assert.equal(db.prepare("SELECT revision FROM player_profiles WHERE owner='a'").get()!.revision, 5)
})

test('large saves transfer in bounded batches and resume from a cursor with revision gaps', async (t) => {
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','A',0)")
  const sql = binding as never
  let p: Profile = { ...fresh('player'), rev: 0 }
  const data = {
    ...p.data,
    games: Array.from({ length: 48 }, () => ({ ...game(), moves: Array(1800).fill('e4') })),
  }
  assert.ok(JSON.stringify(data).length > 256 * 1024)
  p = { ...p, data, pending: modified(p.data, data) }
  while (p.pending!.length) {
    const changes = nextBatch(p)
    assert.ok(changes.length <= pageSize)
    assert.ok(Buffer.byteLength(JSON.stringify(changes)) <= maxBatchBytes)
    p = acknowledge(p, changes, (await push(sql, 'a', p.rev!, changes))!)
  }
  assert.equal(p.rev, 48)
  await push(sql, 'a', 48, [{ kind: 'game', value: { ...data.games[0], moves: [] } }])
  let q: Profile = { ...fresh('second'), rev: 0 }
  while (q.rev! < 49) {
    const page = await pull(sql, 'a', q.rev!)
    assert.ok(page.rev > q.rev! && page.changes.length <= pageSize)
    q = applyPage(q, page.changes, page.rev)
  }
  assert.equal(q.data.games.length, 48)
  assert.equal(q.data.games.find((g) => g.id === data.games[0].id)!.moves.length, 0)
  assert.deepEqual(q.pending, [])
})

test('in-flight edits survive acknowledgement, concurrent branches and completions survive a pull', () => {
  let p = fresh('player')
  const g = game()
  const initial = { ...p.data, study: { board: lesson }, games: [g] }
  p = { ...p, pending: modified(p.data, initial), data: initial }
  const sent = nextBatch(p)
  const data = {
    ...p.data,
    study: { board: { ...lesson, time: 10, errors: 7 } },
    games: [{ ...g, moves: ['e4', 'e5'] }],
  }
  p = acknowledge({ ...p, data }, sent, 2)
  assert.equal(p.pending!.length, 2)
  p = applyPage(
    p,
    [
      { kind: 'study', id: 'board', value: { ...lesson, time: 8, done: 8 } },
      { kind: 'game', value: { ...g, moves: ['d4'] } },
    ],
    4,
  )
  assert.equal(p.data.games.length, 2)
  assert.equal(p.data.study.board.errors, 7)
  assert.equal(p.data.study.board.done, 8)
  assert.equal(p.pending!.length, 3)
})

test('local encryption uses a non-exportable key and fresh IV, rejects wrong keys and tampering', async () => {
  const key = await createKey()
  const data = JSON.stringify(fresh('Guest').data)
  const a = await encrypt(key, data),
    b = await encrypt(key, data)
  assert.equal(key.extractable, false)
  await assert.rejects(crypto.subtle.exportKey('raw', key))
  assert.notDeepEqual(a.iv, b.iv)
  assert.notDeepEqual(a.ciphertext, b.ciphertext)
  assert.equal(await decrypt(key, a), data)
  await assert.rejects(decrypt(await createKey(), a))
  new Uint8Array(a.ciphertext)[0] ^= 1
  await assert.rejects(decrypt(key, a))
})

test('retiring test snapshots leaves the current schema and account sessions available', (t) => {
  const { db } = database()
  t.after(() => db.close())
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all()
  assert.deepEqual(
    tables.map((row) => row.name),
    [
      'book_progress',
      'games',
      'lesson_progress',
      'oidc_transactions',
      'player_profiles',
      'player_settings',
      'sessions',
      'training_stats',
    ],
  )
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
})

test('shared saves preserve a black-to-move Xiangqi endgame, even with no recorded moves', async (t) => {
  const { validGame } = await import('../src/model.ts')
  const { XGame } = await import('../src/xgame.ts')
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','A',0)")
  const sql = binding as never
  const fen = '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1'
  const record: Match = { ...game(), x: true, record: true, side: 'b', moves: [], fen }
  assert.ok(validGame(record))
  for (const overrides of [
    { x: false },
    { record: false, room: true },
    { room: true },
    { moves: ['a1a2'] },
    { fen: 'invalid' },
    { side: 'w' },
  ])
    assert.equal(validGame({ ...record, ...overrides } as Match), false)
  const changes: Change[] = [{ kind: 'game', value: record }]
  assert.equal(await push(sql, 'a', 0, changes), 1)
  const page = await pull(sql, 'a', 0)
  assert.deepEqual(page.changes, changes)
  const other = applyPage(fresh('Player'), page.changes, page.rev)
  assert.equal(other.data.games[0].fen, fen)
  const board = new XGame(other.data.games[0].fen)
  board.move('i1i2')
  const next = { ...record, moves: board.history(), time: 6 }
  assert.equal(await push(sql, 'a', 1, [{ kind: 'game', value: next }]), 2)
  assert.deepEqual((await pull(sql, 'a', 1)).changes, [{ kind: 'game', value: next }])
})

test('both readers sync Chess FEN, black-first lines and separate unfinished positions', async (t) => {
  const { validGame } = await import('../src/model.ts')
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','Player',0)")
  const fen = '7k/8/8/8/8/8/4K3/6R1 b - - 0 17'
  const diagram: Match = { ...game(), record: true, fen, side: 'b', moves: [] }
  const line: Match = { ...diagram, id: uid(), moves: ['Kh7', 'Kf3'] }
  for (const bad of [
    { side: 'w' },
    { moves: ['e4'] },
    { moves: ['--'] },
    { x: true },
    { room: true },
    { record: false, room: true },
  ]) {
    assert.equal(validGame({ ...line, ...bad } as Match), false)
  }
  const changes: Change[] = [diagram, line].map((value) => ({ kind: 'game', value }))
  assert.ok(validGame(diagram) && validGame(line))
  assert.equal(await push(binding as never, 'a', 0, changes), 2)
  const page = await pull(binding as never, 'a', 0)
  assert.deepEqual(page.changes, changes)
  assert.equal(applyPage(fresh('Player'), page.changes, page.rev).data.games.length, 2)
})

test('computer branches keep the position separate from the human seat in both shared readers', async (t) => {
  const { validGame } = await import('../src/model.ts')
  const { computerGame } = await import('../src/computer.ts')
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','Player',0)")
  const changes: Change[] = []
  for (const [x, fen, moves] of [
    [false, '7k/8/8/8/8/8/4K3/6R1 b - - 0 17', ['Kh7', 'Kf3']],
    [true, '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1', ['i1i2', 'e2e1']],
  ] as const) {
    const source: Match = { ...game(), x, record: true, side: 'b', moves: [...moves], fen }
    changes.push({ kind: 'game', value: source })
    for (const side of ['w', 'b'] as const) {
      const branch = { ...computerGame(side, 3, fen), x }
      assert.notEqual(branch.id, source.id)
      assert.equal(branch.side, side)
      assert.equal(branch.level, 3)
      assert.deepEqual(branch.moves, [])
      assert.ok(validGame(branch))
      assert.ok(!validGame({ ...branch, room: true }))
      assert.ok(!validGame({ ...branch, fen: 'bad' }))
      assert.ok(!validGame({ ...branch, moves: [moves[1]] }))
      branch.moves.push(moves[0])
      assert.ok(validGame(branch))
      changes.push({ kind: 'game', value: branch })
      assert.deepEqual(source.moves, moves)
    }
  }
  assert.equal(await push(binding as never, 'a', 0, changes), changes.length)
  const page = await pull(binding as never, 'a', 0)
  assert.deepEqual(page.changes, changes)
  assert.equal(applyPage(fresh('Player'), page.changes, page.rev).data.games.length, changes.length)
})

test('undo returns to a human turn, including while the engine is thinking and after a black opener', async () => {
  const { computerGame, undoTarget } = await import('../src/computer.ts')
  const { xiang } = await import('../src/variant.ts')
  const black = xiang ? '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1' : '7k/8/8/8/8/8/4K3/6R1 b - - 0 17'
  for (const fen of [undefined, black]) {
    for (const side of ['w', 'b'] as const) {
      const m = computerGame(side, 0, fen)
      const humanOpens = side === (fen ? 'b' : 'w')
      const targets = [0, 1, 2, 3, 4].map((n) => undoTarget({ ...m, moves: Array(n).fill('move') }))
      assert.deepEqual(targets, humanOpens ? [undefined, 0, 0, 2, 2] : [undefined, undefined, 1, 1, 3])
    }
  }
})

test('shared friend saves keep the custom start and player seat across updates in both readers', async (t) => {
  const { validGame } = await import('../src/model.ts')
  const { db, binding } = database()
  t.after(() => db.close())
  db.exec("INSERT INTO player_profiles VALUES('a','A',0)")
  const empty: Change[] = []
  const changes: Change[] = []
  for (const [x, fen, moves] of [
    [false, '7k/8/8/8/8/8/4K3/6R1 b - - 0 17', ['Kh7', 'Kf3']],
    [true, '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1', ['i1i2', 'e2e1']],
  ] as const) {
    const room: Match = { ...game(), x, room: true, roomPlayer: uid(), fen, moves: [] }
    assert.ok(validGame(room))
    assert.ok(validGame({ ...room, side: 'b' }))
    assert.ok(!validGame({ ...room, record: true }))
    assert.ok(!validGame({ ...room, fen: 'invalid' }))
    assert.ok(!validGame({ ...room, moves: [moves[1]] }))
    assert.ok(!validGame({ ...room, roomPlayer: undefined }))
    empty.push({ kind: 'game', value: room })
    const updated = { ...room, moves: [...moves], time: 8, winner: 'w' }
    assert.ok(validGame(updated))
    changes.push({ kind: 'game', value: updated })
  }
  const sql = binding as never
  assert.equal(await push(sql, 'a', 0, empty), 2)
  const page = await pull(sql, 'a', 0)
  const one = applyPage(fresh('Player'), page.changes, page.rev)
  assert.ok(one.data.games.every((g) => g.fen && g.room && g.moves.length === 0))
  assert.equal(await push(sql, 'a', 2, changes), 4)
  const next = await pull(sql, 'a', 2)
  assert.deepEqual(next.changes, changes)
  const two = applyPage(one, next.changes, next.rev)
  assert.equal(two.data.games.length, 2)
  assert.ok(two.data.games.every((g) => g.roomPlayer && g.fen && g.moves.length === 2))
})
