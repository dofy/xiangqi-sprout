import { test } from 'node:test'
import assert from 'node:assert/strict'

import { lessons, replay } from '../src/course.ts'
import { mates } from '../src/mates.ts'
import { xmates } from '../src/xmates.ts'
import { XGame } from '../src/xgame.ts'
import { fresh, merge, valid } from '../src/model.ts'
test('unique ids, legal demonstration moves and teaching positions', () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length)
  for (const l of lessons) {
    replay(l.fen, l.line)
    assert.ok(l.title && l.text && l.why)
    for (const alt of l.alts || []) replay(l.fen, [alt])
    if (l.targets) for (const t of l.targets) assert.ok(/^[a-i](10|[1-9])$/.test(t))
    if (l.quiz) assert.ok(l.quiz[l.correct!])
  }
})
test('every mate position, all legal replies and every advertised finish', () => {
  for (const m of [...mates, ...xmates]) {
    const g = replay(m.fen, [m.s])
    assert.ok(g.isCheck())
    if (m.depth === 1) {
      assert.ok(g.isCheckmate())
      continue
    }
    assert.ok(!g.isCheckmate())
    assert.deepEqual(
      g
        .moves({ verbose: true })
        .map((m) => m.san)
        .sort(),
      Object.keys(m.answers).sort(),
    )
    for (const [reply, finishes] of Object.entries(m.answers)) {
      assert.ok(finishes.length > 0)
      for (const f of finishes) assert.ok(replay(m.fen, [m.s, reply, f]).isCheckmate(), m.fen)
    }
  }
})
test('horse leg, flying kings, cannon screen and elephant eye', () => {
  const initial = new XGame()
  assert.equal(initial.moves().length, 44)
  assert.throws(() => initial.move('h3h8'))
  const g = new XGame('4k4/9/9/9/4n4/9/9/9/7R1/3K3N1 w - - 0 1')
  assert.throws(() => g.move('h1g3'))
  const h = new XGame('4k4/9/9/9/4N4/9/9/9/5R3/4K1B2 w - - 0 1')
  assert.throws(() => h.move('g1e3'))
  assert.throws(() => h.move('e6c7'))
})
test('merging completes the union and keeps divergent games', () => {
  const a = fresh('A').data,
    b = structuredClone(a)
  const p = { time: 1, done: 1, line: ['e4'], errors: 0 }
  a.study.a = p
  b.study.b = p
  const game = {
    id: a.player,
    moves: ['e4'],
    start: 2,
    time: 2,
    level: 0,
    side: 'w' as const,
    resigned: false,
  }
  a.games.push(game)
  b.games.push({ ...game, moves: ['d4'] })
  const result = merge(a, b)
  assert.ok(valid(result))
  assert.equal(result.games.length, 2)
  assert.equal(Object.keys(result.study).length, 2)
})

import { readScore, western, eastern } from '../src/scores.ts'
import { INITIAL_FEN } from '../src/xgame.ts'
import { DEFAULT_POSITION, Chess } from 'chess.js'
test('historical lines replay, export and re-import', () => {
  for (const s of [...western, ...eastern]) {
    const x = eastern.includes(s)
    const g = replay(x ? INITIAL_FEN : DEFAULT_POSITION, s.moves)
    const text = g instanceof XGame ? g.labels().join(' ') : g.pgn()
    assert.deepEqual(readScore(text, x), s.moves)
    if (s.id !== 'plum') assert.ok(g.isCheckmate())
  }
  assert.throws(() => readScore('马二进九', true))
  assert.throws(() => readScore('1. e5', false))
})
