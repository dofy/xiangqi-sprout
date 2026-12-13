import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { XGame } from '../src/xgame.ts'
import { xmates } from '../src/xmates.ts'
import { moveEffect, resultEffect } from '../src/effects.ts'

test('move audio follows the rules without playing on the displayed board', () => {
  const c = new Chess()
  assert.equal(moveEffect(c, 'e4'), 'move')
  assert.deepEqual(c.history(), [])
  c.move('e4')
  c.move('d5')
  assert.equal(moveEffect(c, 'exd5'), 'capture')
  assert.equal(moveEffect(new Chess('7k/8/8/8/8/8/4K3/6R1 w - - 0 1'), 'Rh1+'), 'check')
  assert.equal(moveEffect(new Chess('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'), 'O-O'), 'castle')
  assert.equal(moveEffect(new Chess('8/P6k/8/8/8/8/8/7K w - - 0 1'), 'a8=Q'), 'promote')
  const x = new XGame()
  assert.equal(moveEffect(x, 'h3e3'), 'move')
  assert.equal(moveEffect(x, 'h3h10'), 'capture')
  assert.deepEqual(x.line, [])
})
test('checkmate and resignation have opposite sounds for the two seats', () => {
  const c = new Chess()
  for (const m of ['f3', 'e5', 'g4']) c.move(m)
  assert.equal(moveEffect(c, 'Qh4#', 'w'), 'loss')
  assert.equal(moveEffect(c, 'Qh4#', 'b'), 'win')
  const m = xmates.find((m) => m.depth === 1)!
  const x = new XGame(m.fen)
  assert.equal(moveEffect(x, m.s, x.turn()), 'win')
  assert.equal(moveEffect(x, m.s, x.turn() === 'w' ? 'b' : 'w'), 'loss')
  assert.equal(resultEffect('b', 'w'), 'loss')
  assert.equal(resultEffect('b', 'b'), 'win')
  assert.equal(resultEffect('draw', 'b'), 'draw')
  assert.equal(moveEffect(new Chess('7k/5K2/8/6Q1/8/8/8/8 w - - 0 1'), 'Qg6'), 'draw')
})
