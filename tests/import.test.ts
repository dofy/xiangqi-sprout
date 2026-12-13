import assert from 'node:assert/strict'
import test from 'node:test'
import { currentNotation, moveText } from '../src/notation.ts'
import { eastern } from '../src/scores.ts'
import { INITIAL_FEN } from '../src/xgame.ts'
import { readXiangqi, writeXiangqi, ScoreError, type RecordLine } from '../src/xiangqiScore.ts'
import { xchapters } from '../src/xcourse.ts'
import { xmates } from '../src/xmates.ts'
import { readXqf } from '../src/xqf.ts'

// Black to move from the UCCI example at https://www.xqbase.com/protocol/cchess_fen.htm
const fen = '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1'
const opening = { moves: ['h3e3', 'h10g8'] }

function roundTrip(record: RecordLine) {
  for (const format of ['zh', 'wxf'] as const) {
    for (const pgn of [true, false]) {
      const text = writeXiangqi(record, format, pgn)
      assert.deepEqual(readXiangqi(text), record, text)
    }
  }
}

test('notation follows the interface until explicitly overridden', () => {
  const root = { lang: 'zh-CN', dataset: { notation: 'auto' } }
  Object.assign(globalThis, { document: { documentElement: root } })
  try {
    assert.equal(currentNotation(), 'zh')
    root.lang = 'en'
    assert.equal(currentNotation(), 'wxf')
    assert.equal(moveText('炮二平五，马8进7。'), 'C2=5，h8+7。')
    root.dataset.notation = 'zh'
    assert.equal(currentNotation(), 'zh')
    root.dataset.notation = 'wxf'
    root.lang = 'zh-CN'
    assert.equal(currentNotation(), 'wxf')
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
  }
})

test('one move list accepts Chinese, WXF, old WXF, UCCI and ICCS', () => {
  for (const input of [
    '１．砲二平五　馬８進７',
    '1. C2=5 h8+7',
    'C2.5 N8+7',
    '炮二平五 H8+7',
    '1. H2-E2 H9-G7',
    'position startpos moves h2e2 h9g7',
    'h3e3 h10g8',
    '[Game "Chinese Chess"]\n[Format "WXF"]\n1. C2.5 {note} (C2=4 (C2=1)) H8+7 $1 1-0',
  ])
    assert.deepEqual(readXiangqi(input), opening, input)
  assert.equal(writeXiangqi(opening, 'wxf'), '1. C2=5　h8+7')
  assert.match(writeXiangqi(opening, 'wxf', true), /1\. C2\.5　H8\+7/)
  for (const pgn of [true, false])
    assert.deepEqual(
      readXiangqi(writeXiangqi(opening, 'zh', pgn, { player: 'B "two"', side: 'b', result: '黑胜' })),
      opening,
    )
})
test('both formats round-trip manuals, lessons and all lines of every mate', () => {
  for (const s of eastern) roundTrip({ moves: s.moves })
  for (const c of xchapters)
    for (const l of c.lessons) if (l.line.length) roundTrip({ fen: l.fen, moves: l.line })
  for (const m of xmates) {
    const lines =
      m.depth === 1
        ? [[m.s]]
        : Object.entries(m.answers).flatMap(([reply, ends]) => ends.map((f) => [m.s, reply, f]))
    for (const moves of lines) roundTrip({ fen: m.fen, moves })
  }
})
test('position-only imports, starting side, move numbers and FEN aliases', () => {
  const board = fen.split(' ')[0]
  assert.deepEqual(readXiangqi(board, 'b'), { fen, moves: [] })
  assert.deepEqual(readXiangqi(fen.replaceAll(' ', '_')), { fen, moves: [] })
  assert.deepEqual(readXiangqi('fen: ' + fen, 'w'), { fen, moves: [] })
  const alternative = INITIAL_FEN.replace(/[nNbB]/g, (c) => 'hHeE'['nNbB'.indexOf(c)]).replace(
    ' w ',
    ' r ',
  )
  assert.deepEqual(readXiangqi(alternative), { fen: INITIAL_FEN, moves: [] })
  const record = readXiangqi('position fen ' + fen + ' moves i0i1 e1e0')
  assert.deepEqual(record, { fen, moves: ['i1i2', 'e2e1'] })
  const later = { ...record, fen: fen.slice(0, -1) + '37' }
  assert.ok(writeXiangqi(later, 'wxf').endsWith('37... r9-1\n38. K5-1'))
  roundTrip(record)
  roundTrip(later)
  roundTrip({ fen, moves: [] })
})
test('front, rear, middle and numbered soldiers import by the correct file', () => {
  const triple = '4k4/3P5/3P5/3P5/9/9/9/9/9/3K5 w - - 0 1'
  for (const [i, m] of ['d9e9', 'd8e8', 'd7e7'].entries()) {
    const rec = { fen: triple, moves: [m] }
    roundTrip(rec)
    assert.deepEqual(readXiangqi(triple + '\n' + (i + 1) + '6.5'), rec)
    assert.deepEqual(readXiangqi(triple + '\nP' + '+.-'[i] + '.5'), rec)
  }
  const stacks = '4k4/5P3/3P1P3/4P4/3P5/9/9/9/9/3K5 w - - 0 1'
  for (const m of ['f9e9', 'f8e8', 'd8e8', 'd6e6']) roundTrip({ fen: stacks, moves: [m] })
  const rook = '4k4/1r7/9/9/1r7/9/9/9/9/3K5 b - - 0 1'
  roundTrip({ fen: rook, moves: ['b9b8'] })
  roundTrip({ fen: rook, moves: ['b6b7'] })
})
test('DhtmlXQ uses zero at top left, preserves the start and reads only the main line', () => {
  const init =
    '[DhtmlXQ_binit]0919293949596979891777062646668600102030405060708012720323436383[/DhtmlXQ_binit]'
  const line = '[DhtmlXQ_movelist]77477062[/DhtmlXQ_movelist]'
  assert.deepEqual(readXiangqi(init + line + '[DhtmlXQ_move_0_2_1]1022[/DhtmlXQ_move_0_2_1]'), {
    fen: INITIAL_FEN,
    ...opening,
  })
  assert.throws(() => readXiangqi(init + init + line), ScoreError)
  assert.throws(() => readXiangqi(init.replace('0919', '0909') + line), ScoreError)
  assert.throws(() => readXiangqi(line.replace('7747', '9999')), ScoreError)
})
test('binary XQF main line imports by square, validates lengths and skips annotations', () => {
  const bytes = new Uint8Array(1043)
  bytes.set([88, 81, 10])
  bytes.fill(255, 16, 48)
  bytes[16] = 46
  bytes[20] = 40
  bytes[36] = 39
  bytes[1026] = 240
  bytes[1028] = 3
  bytes.set([97, 98, 99, 46 + 24, 36 + 32], 1032)
  const line = readXqf(bytes)
  assert.deepEqual(line, { fen: '3k5/9/9/4R4/9/9/9/9/9/4K4 w - - 0 1', moves: ['e7d7'] })
  roundTrip(line)
  assert.throws(() => readXqf(bytes.slice(0, -1)), ScoreError)
  bytes[1028] = 255
  assert.throws(() => readXqf(bytes), ScoreError)
  bytes[2] = 99
  assert.throws(() => readXqf(bytes), ScoreError)
})
test('no partial imports on invalid positions, extra games, damaged comments or oversized records', () => {
  for (const text of [
    '',
    '1. C2=5 * 1. c8=5',
    '1. C2=5 (h8+7',
    '1. C2=5 {note',
    '[SetUp "1"]\nC2=5',
    '[FEN "invalid"]',
    '4k4/9/9/9/9/9/9/9/9/4K4 w',
    'position fen ' + fen + ' moves a0a1',
    'x'.repeat(32001),
  ])
    assert.throws(() => readXiangqi(text), ScoreError, text.slice(0, 60))
  assert.throws(() => readXiangqi('C2=5 马2进3 马二进九'), /第 3 手/)
  const full = 'h0g2 h9g7 g2h0 g7h9 '.repeat(125)
  assert.equal(readXiangqi(full).moves.length, 500)
  assert.throws(() => readXiangqi(full + 'h0g2'), /500/)
})
