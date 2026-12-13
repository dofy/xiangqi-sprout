import { Chess, type Square } from 'chess.js'

// chess.js checks the FEN syntax and kings. Also reject inconsistent rights and
// positions where the player who just moved left their own king in check.
export function chessPosition(fen: string) {
  if (
    fen.length > 128 ||
    !/^[prnbqk1-8/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d{1,7} \d{1,7}$/i.test(fen)
  )
    throw Error('Invalid FEN')
  const board = new Chess(fen)
  const pieces = board
    .board()
    .flat()
    .filter((p) => p !== null)
  for (const color of ['w', 'b'] as const) {
    const own = pieces.filter((p) => p.color === color)
    const king = own.find((p) => p.type === 'k')
    if (
      !king ||
      own.length > 16 ||
      own.filter((p) => p.type === 'p').length > 8 ||
      (color !== board.turn() && board.isAttacked(king.square, board.turn()))
    )
      throw Error('Invalid position')
    const home = color === 'w' ? '1' : '8'
    const rights = board.getCastlingRights(color)
    for (const wing of ['k', 'q'] as const)
      if (rights[wing]) {
        const rook = board.get(((wing === 'k' ? 'h' : 'a') + home) as Square)
        if (king.square !== 'e' + home || rook?.type !== 'r' || rook.color !== color)
          throw Error('Invalid castling rights')
      }
  }
  const ep = fen.split(' ')[3]
  if (ep !== '-') {
    const pawn = board.get((ep[0] + (board.turn() === 'w' ? '5' : '4')) as Square)
    if (board.get(ep as Square) || pawn?.type !== 'p' || pawn.color === board.turn())
      throw Error('Invalid en passant')
  }
  return board
}
