import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, replay } from '../src/course.ts'
import { computerGame, firstSide } from '../src/computer.ts'
import { validChange } from '../src/changes.ts'
import { xiang } from '../src/variant.ts'
import { decisions, endings } from '../src/trainingData.ts'
import {
  initial,
  decide,
  attempt,
  matches,
  grade,
  results,
  type Copy,
  type Ending,
} from '../src/training.ts'
import { recentItems, recentPage } from '../src/recentItems.ts'

function copy(pair: Copy) {
  assert.match(pair[0], /[\u4e00-\u9fff]/)
  assert.match(pair[1], /[a-z]/i)
  assert.doesNotMatch(pair[1], /[\u4e00-\u9fff]/)
}
const game = (e: Ending) => computerGame(firstSide(e.fen), 2, e.fen)

test('practice IDs are disjoint from chapters, old bookmarks, studies and the sibling site', () => {
  const ids = new Set(lessons.flatMap((l) => [l.id, l.legacyId]))
  for (const d of [...decisions, ...endings]) {
    assert.ok(!ids.has(d.id), d.id)
    ids.add(d.id)
    assert.match(d.id, xiang ? /^x[oe]-/ : /^c[oe]-/)
    assert.ok(validChange({ kind: 'study', id: d.id, value: attempt(undefined, true, 10) }))
    copy(d.title)
    copy(d.source.name)
    assert.equal(new URL(d.source.url).protocol, 'https:')
  }
})
test('opening prompts cover both sides with distinct legal branches and reply annotations', () => {
  const sides = new Set()
  let cautions = 0
  for (const d of decisions) {
    const g = initial(d)
    sides.add(g.turn())
    copy(d.question)
    copy(d.hint)
    assert.ok(!d.options[0].caution)
    const seen = new Set()
    for (const o of d.options) {
      const moves = o.line.split(' ')
      assert.ok(!seen.has(moves[0]))
      seen.add(moves[0])
      copy(o.why)
      const choice = decide(d, moves[0])
      assert.equal(choice.option, o)
      assert.equal(choice.solved, !o.caution)
      if (o.caution) {
        cautions++
        assert.ok(moves.length > 1)
      }
      const pos = initial(d)
      for (const move of moves) {
        assert.ok(!pos.isGameOver())
        assert.ok(
          pos.moves({ verbose: true }).some((m) => m.san === move),
          d.id + ' ' + move,
        )
        pos.move(move)
      }
      assert.equal(pos.fen(), replay(g.fen(), moves).fen())
    }
    const other = g.moves({ verbose: true }).find((m) => !seen.has(m.san))
    if (other) assert.equal(decide(d, other.san).option, undefined)
  }
  assert.equal(sides.size, 2)
  assert.ok(cautions)
})
test('unknown moves are neutral and later slips preserve earlier completion', () => {
  const other = attempt(undefined, undefined, 1)
  assert.equal(other.errors, 0)
  assert.equal(other.done, 0)
  const solved = attempt(other, true, 2)
  const later = attempt(solved, false, 3)
  assert.deepEqual(later, { done: 2, errors: 1, time: 3, line: [] })
})
test('each demo is playable, canonical in saved games and annotated at real positions', () => {
  const unique = new Set()
  let passed = 0
  for (const e of endings) {
    assert.ok(!unique.has(e.fen))
    unique.add(e.fen)
    copy(e.plan)
    copy(e.trap)
    const g = initial(e)
    const m = game(e)
    assert.ok(validChange({ kind: 'game', value: m }), e.id)
    assert.equal(grade(e, m), 'active')
    const moves = e.demo.split(' ')
    for (const s of moves) {
      assert.ok(!g.isGameOver())
      assert.ok(
        g.moves({ verbose: true }).some((m) => m.san === s),
        e.id + ' ' + s,
      )
      g.move(s)
    }
    for (const [n, note] of Object.entries(e.notes)) {
      assert.ok(+n > 0 && +n <= moves.length)
      copy(note)
    }
    assert.ok(e.notes[1])
    const full = { ...m, moves }
    assert.ok(validChange({ kind: 'game', value: full }), e.id)
    if (g.isGameOver()) {
      assert.equal(grade(e, full), 'passed', e.id)
      passed++
    } else assert.equal(grade(e, full), 'active')
  }
  assert.ok(passed >= 4)
})
test('only player games from the exact position qualify, with newest unfinished attempt and lasting credit', () => {
  const e = endings[0],
    m = game(e)
  const completed = { ...m, moves: e.demo.split(' ') }
  const retry = { ...game(e), resigned: true }
  const active = { ...game(e), time: m.time + 1 }
  assert.equal(grade(e, completed), 'passed')
  assert.equal(grade(e, retry), 'retry')
  for (const override of [
    { record: true },
    { room: true },
    { side: m.side === 'w' ? ('b' as const) : ('w' as const) },
    { x: !xiang },
    { fen: endings[1].fen },
  ]) {
    assert.equal(matches(e, { ...m, ...override }), false)
    assert.equal(grade(e, { ...completed, ...override }), undefined)
  }
  const grades = results(e, [active, completed, m, retry])
  assert.equal(grades.resume, active)
  assert.ok(grades.passed)
  const rows = recentItems({ games: [completed, active, m, retry], study: {} })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, e.id)
  assert.ok(rows[0].done)
})
test('stalemate means a win in Xiangqi, a draw in chess and no credit for failing to convert', () => {
  const e = xiang ? endings[0] : endings.find((e) => e.goal === 'hold')!
  const m = { ...game(e), moves: e.demo.split(' ') }
  assert.ok(replay(e.fen, m.moves).isStalemate())
  assert.equal(grade(e, m), 'passed')
  assert.equal(grade({ ...e, goal: 'win' }, m), xiang ? 'passed' : 'retry')
})
test('a full lesson history paginates without hiding any records or mutating saves', () => {
  const all = [...lessons, ...decisions]
  const study = Object.fromEntries(all.map((v, i) => [v.id, attempt(undefined, !!(i % 2), i + 1)]))
  const rows = recentItems({ study, games: [] })
  assert.equal(rows.length, all.length)
  assert.equal(rows[0].id, all.at(-1)!.id)
  const first = recentPage(rows, '', 'all', 0)
  assert.equal(first.items.length, 6)
  const ids = Array.from({ length: first.pages }, (_, n) =>
    recentPage(rows, '', 'all', n).items.map((i) => i.id),
  ).flat()
  assert.deepEqual(
    ids,
    rows.map((r) => r.id),
  )
  assert.equal(recentPage(rows, '', 'all', 999).current, first.pages - 1)
  assert.ok(recentPage(rows, '', 'active', 0).items.every((r) => !r.done))
  assert.ok(recentPage(rows, '', 'done', 0).items.every((r) => r.done))
  assert.equal(
    recentPage(rows, ' ' + rows[0].category.toUpperCase() + ' ', 'all', 0).total,
    decisions.length,
  )
  assert.equal(recentPage(rows, 'nobody-123', 'all', 5).current, 0)
  assert.equal(recentPage([], '', 'all', -1).items.length, 0)
})
