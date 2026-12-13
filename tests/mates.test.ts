import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { makeUci } from 'elephantops/util'
import { replay, lessons, choices } from '../src/course.ts'
import { type Mate } from '../src/mateLessons.ts'
import { XGame, xMoves } from '../src/xgame.ts'
import { xiang } from '../src/variant.ts'

const puzzles = lessons.filter((l) => l.mate)
type Game = Chess | XGame

// Look at every legal first move, including quiet moves, and every defense.
function finishes(game: Game) {
  if (game instanceof Chess)
    return game
      .moves()
      .filter((s) => s.endsWith('#'))
      .sort()
  return xMoves(game.pos)
    .filter((m) => {
      const p = game.pos.clone()
      p.play(m)
      return p.isCheckmate()
    })
    .map(makeUci)
    .sort()
}

function afterFirst(fen: string, s: string): Mate['answers'] | undefined {
  const game = replay(fen, [s])
  if (game.isCheckmate()) return {}
  const replies = game.moves({ verbose: true })
  if (!replies.length) return // Stalemate is not a checkmate.
  const answers: Mate['answers'] = {}
  for (const reply of replies) {
    const wins = finishes(replay(fen, [s, reply.san]))
    if (!wins.length) return
    answers[reply.san] = wins
  }
  return answers
}

test('sourced bilingual puzzles have distinct coaching and fresh progress IDs', () => {
  assert.deepEqual(
    [1, 2].map((n) => puzzles.filter((l) => l.mate!.depth === n).length),
    [12, xiang ? 11 : 8],
  )
  for (const l of puzzles) {
    const m = l.mate!
    assert.match(m.source.url, /^https:\/\//)
    assert.ok(m.source.label)
    assert.ok(
      l.id !== l.legacyId && l.id.length <= 36 && !lessons.some((other) => other.id === l.legacyId),
    )
    assert.deepEqual(choices(l, []), [m.s])
    for (const [reply, moves] of Object.entries(m.answers))
      assert.deepEqual(choices(l, [m.s, reply]), moves)
  }
  for (const lang of ['zh', 'en'] as const) {
    for (const field of ['title', 'text', 'hint', 'why', 'finishHint'] as const) {
      const entries = puzzles
        .filter((l) => field !== 'finishHint' || l.mate!.depth === 2)
        .map((l) => l.mate![lang][field])
      assert.ok(entries.every(Boolean))
      assert.equal(new Set(entries).size, entries.length, field)
    }
  }
})

const expand = (fen: string) => fen.split(' ')[0].replace(/\d/g, (n) => '.'.repeat(+n))

for (const { mate, id } of puzzles) {
  const m = mate!
  test(id + ' has one key, exact depth and all winning continuations', () => {
    const game = replay(m.fen, [])
    assert.ok(!game.isGameOver())
    assert.deepEqual(finishes(game), m.depth === 1 ? [m.s] : [])
    if (m.depth === 2) {
      const solutions = game.moves({ verbose: true }).filter((move) => afterFirst(m.fen, move.san))
      assert.deepEqual(
        solutions.map((move) => move.san),
        [m.s],
      )
    }
    assert.deepEqual(afterFirst(m.fen, m.s), m.answers)
    if (m.original) {
      const source = expand(m.original)
      const board = expand(m.fen)
      assert.notEqual(source, board)
      for (const [i, c] of [...board].entries()) if (c !== '.') assert.equal(source[i], c)
      assert.deepEqual(afterFirst(m.original, m.s), m.answers)
    }
  })

  test(id + ' has no bystanders', () => {
    const board = expand(m.fen)
    for (const [i, c] of [...board].entries()) {
      if ('./kK'.includes(c)) continue // Kings are mandatory.
      const reduced = (board.slice(0, i) + '.' + board.slice(i + 1)).replace(/\.+/g, (s) =>
        String(s.length),
      )
      const fen = reduced + m.fen.slice(m.fen.indexOf(' '))
      let game: Game
      try {
        game = replay(fen, [])
      } catch (error) {
        // Removing a screen can leave the opposing general illegally in check.
        assert.ok(xiang && /ERR_(OPPOSITE_CHECK|FACING_KINGS)/.test(String(error)), String(error))
        continue
      }
      if (game instanceof Chess) {
        const defender = game.turn() === 'w' ? 'b' : 'w'
        if (game.isAttacked(game.findPiece({ type: 'k', color: defender })[0], game.turn())) continue
      }
      // A capture becoming a non-capture alone does not justify a piece.
      const normalize = (s: string) => s.replaceAll('x', '')
      const key = game.moves({ verbose: true }).find((move) => normalize(move.san) === normalize(m.s))
      if (!key) continue
      const remaining = afterFirst(fen, key.san)
      if (!remaining) continue
      const lines = (answers: Mate['answers']) =>
        Object.entries(answers)
          .flatMap(([reply, wins]) => wins.map((win) => normalize(reply + ' ' + win)))
          .sort()
      assert.notDeepEqual(lines(remaining), lines(m.answers), fen)
    }
  })
}
