import { XGame, xMoves } from './xgame'
import { makeUci } from 'elephantops/util'
import type { Xiangqi } from 'elephantops/xiangqi'
const value = {
  chariot: 900,
  cannon: 450,
  horse: 425,
  advisor: 195,
  elephant: 200,
  pawn: 95,
  king: 100000,
}
function score(p: Xiangqi) {
  let s = 0
  for (const [square, piece] of p.board) {
    const rank = Math.floor(square / 9),
      advanced = piece.color === 'red' ? rank : 9 - rank
    const bonus =
      piece.role === 'pawn'
        ? (advanced >= 5 ? 100 : 0) + advanced * 5
        : piece.role === 'horse'
          ? 22 - 5 * Math.abs((square % 9) - 4)
          : 0
    s += (piece.color === p.turn ? 1 : -1) * (value[piece.role] + bonus)
  }
  return s
}
let deadline = 0
function search(p: Xiangqi, depth: number, alpha: number, beta: number) {
  const moves = xMoves(p)
  if (!moves.length) return -90000 - depth
  if (!depth || performance.now() > deadline) return score(p)
  const v = (s: number) => {
    const t = p.board.get(s)
    return t ? value[t.role] : 0
  }
  moves.sort((a, b) => v(b.to) - v(a.to))
  for (const m of moves) {
    const q = p.clone()
    q.play(m)
    alpha = Math.max(alpha, -search(q, depth - 1, -beta, -alpha))
    if (alpha >= beta) break
  }
  return alpha
}
self.onmessage = ({ data: { fen, level } }) => {
  const g = new XGame(fen)
  const list = xMoves(g.pos).map((m) => ({ m, score: 0 }))
  deadline = performance.now() + [120, 300, 600, 1100, 1800][level]
  for (let d = 0; d <= [0, 1, 2, 3, 4][level]; d++) {
    const arr = []
    for (const a of list) {
      const q = g.pos.clone()
      q.play(a.m)
      arr.push(-search(q, d, -1e6, 1e6) + Math.random() * [270, 80, 22, 8, 2][level])
      if (performance.now() > deadline) break
    }
    if (arr.length !== list.length) break
    arr.forEach((n, i) => (list[i].score = n))
    list.sort((a, b) => b.score - a.score)
  }
  self.postMessage(makeUci(list[0].m))
}
