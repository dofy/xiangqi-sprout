import { Xiangqi } from 'elephantops/xiangqi'
import { INITIAL_FEN, parseFen, makeFen } from 'elephantops/fen'
import { parseUci, makeUci, makeSquare, parseSquare } from 'elephantops/util'
import type { Role, Move } from 'elephantops/types'
export { INITIAL_FEN }
export const chars: Record<Role, string> = {
  chariot: '车車',
  cannon: '炮砲',
  horse: '马馬',
  elephant: '相象',
  advisor: '仕士',
  king: '帅将',
  pawn: '兵卒',
}
export function xMoves(pos: Xiangqi) {
  const out: Move[] = []
  for (const [from, set] of pos.allDests()) for (const to of set) out.push({ from, to })
  return out
}
export function notation(pos: Xiangqi, move: Move) {
  const piece = pos.board.get(move.from)!
  const red = piece.color === 'red'
  const digits = red ? '九八七六五四三二一' : '１２３４５６７８９'
  const dif = Math.floor(move.to / 9) - Math.floor(move.from / 9)
  const pieces = [...pos.board]
    .filter(([s, p]) => p.color === piece.color && p.role === piece.role && s % 9 === move.from % 9)
    .sort(([a], [b]) => (red ? b - a : a - b))
  const mark = chars[piece.role][+!red]
  const who =
    pieces.length === 1
      ? mark + digits[move.from % 9]
      : (pieces.length === 2 ? '前后' : pieces.length === 3 ? '前中后' : '一二三四五')[
          pieces.findIndex(([s]) => s === move.from)
        ] + mark
  return (
    who +
    (!dif ? '平' : dif * (red ? 1 : -1) > 0 ? '进' : '退') +
    (move.to % 9 === move.from % 9
      ? (red ? '零一二三四五六七八九' : '０１２３４５６７８９')[Math.abs(dif)]
      : digits[move.to % 9])
  )
}
export class XGame {
  pos: Xiangqi
  line: string[] = []
  seen = new Map<string, number>()
  constructor(fen = INITIAL_FEN) {
    this.pos = Xiangqi.fromSetup(parseFen(fen).unwrap()).unwrap()
    this.record()
  }
  key() {
    return this.fen().split(' ').slice(0, 2).join(' ')
  }
  record() {
    this.seen.set(this.key(), (this.seen.get(this.key()) || 0) + 1)
  }
  turn() {
    return this.pos.turn === 'red' ? 'w' : 'b'
  }
  fen() {
    return makeFen(this.pos.toSetup())
  }
  move(m: string) {
    const move = parseUci(m)
    if (!move || !this.pos.isLegal(move)) throw Error('不合法走法 ' + m)
    this.pos.play(move)
    this.line.push(m)
    this.record()
  }
  moves(options?: { square?: string; verbose?: boolean }) {
    return xMoves(this.pos)
      .map((m) => ({
        from: makeSquare(m.from),
        to: makeSquare(m.to),
        san: makeUci(m),
        lan: makeUci(m),
        piece: this.pos.board.get(m.from)!.role,
      }))
      .filter((m) => !options?.square || options.square === m.from)
  }
  get(sq: string) {
    return this.pos.board.get(parseSquare(sq)!)
  }
  history() {
    return this.line
  }
  labels() {
    const p = Xiangqi.default()
    return this.line.map((s) => {
      const m = parseUci(s)!
      const n = notation(p, m)
      p.play(m)
      return n
    })
  }
  isCheck() {
    return this.pos.isCheck()
  }
  isCheckmate() {
    return this.pos.isCheckmate()
  }
  isStalemate() {
    return this.pos.isStalemate()
  }
  isThreefoldRepetition() {
    return (this.seen.get(this.key()) ?? 0) >= 3
  }
  isDrawByFiftyMoves() {
    return this.pos.halfmoves >= 100
  }
  isDraw() {
    return this.isThreefoldRepetition() || this.pos.isInsufficientMaterial() || this.isDrawByFiftyMoves()
  }
  isGameOver() {
    return this.isCheckmate() || this.isStalemate() || this.isDraw()
  }
}
