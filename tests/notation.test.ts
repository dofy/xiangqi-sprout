import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileLabel, pointName, scoreText, XGame } from '../src/xgame.ts'
import { eastern, readScore } from '../src/scores.ts'
import { xchapters } from '../src/xcourse.ts'
import { xmates } from '../src/xmates.ts'

test('each side counts files from its right, independent of viewing direction', () => {
  const files = Array.from({ length: 9 }, (_, i) => i)
  assert.equal(files.map((i) => fileLabel(i, true)).join(''), '九八七六五四三二一')
  assert.equal(files.map((i) => fileLabel(i, false)).join(''), '123456789')
  assert.equal(pointName('a1'), '红方九路的底线交叉点')
  assert.equal(pointName('i10'), '黑方9路的底线交叉点')
  assert.equal(pointName('e9'), '黑方九宫的中心')
  assert.equal(pointName('e5'), '红方五路与河沿的交点')
})

test('numbered Chinese scores work with odd plies, fullwidth numbers and older saves', () => {
  const g = new XGame()
  const moves = ['h3e3', 'h10g8', 'h1g3', 'b10c8', 'i1h1']
  for (const m of moves) g.move(m)
  assert.deepEqual(g.labels(), ['炮二平五', '马8进7', '马二进三', '马2进3', '车一平二'])
  assert.equal(scoreText(g.labels()), '1. 炮二平五　马8进7\n2. 马二进三　马2进3\n3. 车一平二')
  assert.deepEqual(readScore('红方　小棋手\n' + scoreText(g.labels()) + '\n结果　红胜', true), moves)
  assert.deepEqual(readScore('１． 砲二平五 馬８進７、２． 馬二進三 馬２進３ 3. 車一平二', true), moves)
  assert.deepEqual(readScore(moves.join(' '), true), moves)
  assert.deepEqual(g.history(), moves)
  for (const s of eastern) {
    const game = new XGame()
    for (const m of s.moves) game.move(m)
    assert.deepEqual(readScore(scoreText(game.labels()), true), s.moves)
  }
})

test('move names use the actual lesson position and disambiguate identical pieces', () => {
  const g = new XGame('9/9/r3k4/9/9/1N7/9/9/9/3K5 w - - 0 1')
  for (const m of ['b5c7', 'e8e9', 'c7a8']) g.move(m)
  assert.deepEqual(g.labels(), ['马八进七', '将5退1', '马七进九'])
  const check = (fen: string, moves: Record<string, string>) => {
    const p = new XGame(fen)
    for (const [m, label] of Object.entries(moves)) {
      assert.ok(
        p.moves().some((x) => x.san === m),
        m,
      )
      assert.equal(p.describe(m), label)
    }
  }
  check('4k4/9/9/9/9/9/9/3A5/9/3A1K3 w - - 0 1', { d1e2: '仕六进五', d3e2: '仕六退五' })
  check('3k5/9/9/9/9/2B6/9/9/9/2B1K4 w - - 0 1', { c1e3: '相七进五', c5e3: '相七退五' })
  check('4k4/1r7/9/9/1r7/9/9/9/9/3K5 b - - 0 1', { b9b8: '后车进1', b6b7: '前车退1' })
  check('4k4/9/4P4/4P4/4P4/9/9/9/9/3K5 w - - 0 1', {
    e6d6: '后兵平六',
    e7f7: '中兵平四',
    e8e9: '前兵进一',
  })
  check('4k4/5P3/3P1P3/4P4/3P5/9/9/9/9/3K5 w - - 0 1', {
    f9e9: '一兵平五',
    f8e8: '二兵平五',
    d8e8: '三兵平五',
    d6e6: '四兵平五',
    e7e8: '兵五进一',
  })
})

test('all Xiangqi lessons and mating lines use Chinese notation on screen', () => {
  for (const c of xchapters)
    for (const l of c.lessons) {
      for (const s of [l.title, l.text, l.why, l.hint, ...(l.notes || []), ...(l.quiz || [])])
        assert.doesNotMatch(s, /[a-i](?:10|[1-9])|字母|[a-i] 路/)
      const game = new XGame(l.fen)
      for (const s of l.line) game.move(s)
      for (const label of game.labels()) assert.match(label, /^..[进退平][一二三四五六七八九1-9]$/u)
    }
  for (const m of xmates) {
    const lines =
      m.depth === 1
        ? [[m.s]]
        : Object.entries(m.answers).flatMap(([reply, finishes]) => finishes.map((f) => [m.s, reply, f]))
    for (const line of lines) {
      const game = new XGame(m.fen)
      for (const s of line) game.move(s)
      assert.ok(game.labels().every((s) => /^..[进退平][一二三四五六七八九1-9]$/u.test(s)))
    }
  }
})
