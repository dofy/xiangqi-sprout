import { Chess } from 'chess.js'
import { XGame } from './xgame.ts'
import { parseUci } from 'elephantops/util'

export type Effect =
  | 'select'
  | 'move'
  | 'capture'
  | 'check'
  | 'win'
  | 'loss'
  | 'draw'
  | 'undo'
  | 'wrong'
  | 'hint'
  | 'flip'
  | 'promote'
  | 'castle'

export function resultEffect(winner: string, side: string): Effect {
  return winner === 'draw' ? 'draw' : winner === side ? 'win' : 'loss'
}

// Test the resulting board without modifying the board being displayed. Pass
// the complete replay when repetition matters, as in a game against the engine.
export function moveEffect(
  before: Chess | XGame,
  move: string,
  side = before.turn(),
  full?: Chess | XGame,
): Effect {
  const after = full ?? (before instanceof XGame ? new XGame(before.fen()) : new Chess(before.fen()))
  if (!full) after.move(move)
  if (after.isCheckmate() || (after instanceof XGame && after.isStalemate()))
    return after.turn() === side ? 'loss' : 'win'
  if (after.isDraw()) return 'draw'
  if (after.isCheck()) return 'check'
  if (before instanceof XGame) return before.pos.board.get(parseUci(move)!.to) ? 'capture' : 'move'
  if (move.includes('=')) return 'promote'
  if (move.startsWith('O-O')) return 'castle'
  return move.includes('x') ? 'capture' : 'move'
}
