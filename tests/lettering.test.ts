import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pieceGlyphs } from '../src/pieceGlyphs.ts'
import { chars } from '../src/xgame.ts'

test('every piece has a distinct inscription centered inside the disc rim', () => {
  const labels = Array.from(Object.values(chars).join(''))
  assert.deepEqual(Object.keys(pieceGlyphs).sort(), labels.sort())
  assert.equal(new Set(Object.values(pieceGlyphs)).size, labels.length)
  for (const label of labels) {
    // The absolute SVG commands use pairs of integer coordinates on a 1000-unit disc.
    const d = pieceGlyphs[label]
    assert.match(d, /^M[MLQZ\d ]+Z$/)
    const points = Array.from(d.matchAll(/(\d+) (\d+)/g), ([, x, y]) => [Number(x), Number(y)])
    // Include the control points so even the outermost curves clear the ring.
    for (const [x, y] of points) assert.ok(Math.hypot(x - 500, y - 500) < 390, label)
    for (const axis of [0, 1]) {
      const coords = points.map((p) => p[axis])
      const center = (Math.min(...coords) + Math.max(...coords)) / 2
      assert.ok(Math.abs(center - 500) < 15, label)
    }
  }
})
