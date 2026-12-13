import { uid, type Match } from './model.ts'
import { xiang } from './variant.ts'

export function computerGame(side: Match['side'], level: number, fen?: string): Match {
  const start = Date.now()
  return {
    id: uid(),
    x: xiang,
    ...(fen ? { fen } : {}),
    side,
    level,
    start,
    time: start,
    moves: [],
    resigned: false,
  }
}

export function firstSide(fen?: string): Match['side'] {
  return fen?.split(' ')[1] === 'b' ? 'b' : 'w'
}

// Undo the last human move and its reply, never the computer's opening move.
export function undoTarget(m: Match) {
  const humanOpens = firstSide(m.fen) === m.side
  const humanTurn = (m.moves.length % 2 === 0) === humanOpens
  const target = m.moves.length - (humanTurn ? 2 : 1)
  return target < 0 ? undefined : target
}
