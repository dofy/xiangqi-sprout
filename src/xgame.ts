import { currentNotation, letters, type Notation } from './notation.ts'
import { inEnglish } from './language.ts'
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
// Internal files run left to right as Red sees them. Each side counts from its own right.
const chinese = '零一二三四五六七八九'
export function fileLabel(file: number, red: boolean) {
  return red ? chinese[9 - file] : String(file + 1)
}

// Describe an intersection in words without inventing a rank coordinate.
export function pointName(square: string) {
  const n = parseSquare(square)!
  const row = Math.floor(n / 9),
    red = row < 5
  const distance = red ? row : 9 - row
  if (inEnglish()) {
    const side = red ? 'Red' : 'Black'
    if (n % 9 === 4 && distance === 1) return side + ' palace center'
    const file = side + ' file ' + (red ? 9 - (n % 9) : (n % 9) + 1)
    if (!distance) return file + ' on the back rank'
    if (distance === 4) return file + ' at the river'
    return file + ', ' + distance + (distance === 1 ? ' step' : ' steps') + ' from the back rank'
  }
  const side = red ? '红方' : '黑方'
  if (n % 9 === 4 && distance === 1) return side + '九宫的中心'
  const file = side + fileLabel(n % 9, red) + '路'
  if (distance === 0) return file + '的底线交叉点'
  if (distance === 4) return file + '与河沿的交点'
  return file + '从底线向前' + chinese[distance] + '步的位置'
}

function pieceName(pos: Xiangqi, from: number) {
  const { color, role } = pos.board.get(from)!
  const red = color === 'red'
  const mark =
    role === 'horse' ? '马' : role === 'chariot' ? '车' : role === 'cannon' ? '炮' : chars[role][+!red]
  const normal = mark + fileLabel(from % 9, red)
  // Advisors and elephants on the same file are distinguished by advancing or retreating.
  if (role === 'advisor' || role === 'elephant' || role === 'king') return normal
  const group = [...pos.board.pieces(color, role)]
  const onFile = group.filter((s) => s % 9 === from % 9).sort((a, b) => (red ? b - a : a - b))
  if (onFile.length < 2) return normal
  if (role === 'pawn' && group.length >= 4) {
    // Only stacked pawns are numbered, right file first, then front to back.
    const stacked = group.filter((s) => group.some((t) => t !== s && t % 9 === s % 9))
    if (stacked.length >= 4) {
      stacked.sort((a, b) => (red ? 1 : -1) * ((b % 9) - (a % 9) || b - a))
      return chinese[stacked.indexOf(from) + 1] + mark
    }
  }
  return (onFile.length === 2 ? '前后' : '前中后')[onFile.indexOf(from)] + mark
}

export function notation(pos: Xiangqi, move: Move, format: Notation = 'zh') {
  const red = pos.board.get(move.from)!.color === 'red'
  const dif = Math.floor(move.to / 9) - Math.floor(move.from / 9)
  const action = !dif ? '平' : dif * (red ? 1 : -1) > 0 ? '进' : '退'
  const dest =
    move.to % 9 === move.from % 9
      ? red
        ? chinese[Math.abs(dif)]
        : String(Math.abs(dif))
      : fileLabel(move.to % 9, red)
  const name = pieceName(pos, move.from)
  const label = name + action + dest
  if (format === 'zh') return label
  // WXF 7.5 numbers stacked soldiers from the front within their own file.
  if (/^[前中后一二三四五][兵卒]$/.test(name)) {
    const pawns = [...pos.board.pieces(pos.turn, 'pawn')].filter((s) => s % 9 === move.from % 9)
    if (pawns.length === 2 && /^[前后]/.test(name)) return letters(label)
    const index = (red ? pawns.reverse() : pawns).indexOf(move.from) + 1
    return String(index) + (red ? 9 - (move.from % 9) : (move.from % 9) + 1) + letters(action + dest)
  }
  return letters(label)
}

export function moveNumber(ply: number, blackFirst = false, fullmove = 1) {
  if (!ply && blackFirst) return fullmove + '... '
  const offset = ply + Number(blackFirst)
  return offset % 2 ? '' : fullmove + offset / 2 + '. '
}

export function scoreText(labels: string[], blackFirst = false, fullmove = 1) {
  const rows: string[] = []
  for (const [i, label] of labels.entries()) {
    const prefix = moveNumber(i, blackFirst, fullmove)
    if (prefix) rows.push(prefix + label)
    else rows[rows.length - 1] += '　' + label
  }
  return rows.join('\n')
}
export class XGame {
  pos: Xiangqi
  private readonly initial: Xiangqi
  line: string[] = []
  seen = new Map<string, number>()
  constructor(fen = INITIAL_FEN) {
    this.initial = Xiangqi.fromSetup(parseFen(fen).unwrap()).unwrap()
    this.pos = this.initial.clone()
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
  describe(s: string, format = currentNotation()) {
    return notation(this.pos, parseUci(s)!, format)
  }
  labels(format = currentNotation()) {
    const p = this.initial.clone()
    return this.line.map((s) => {
      const m = parseUci(s)!
      const n = notation(p, m, format)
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
    // A pair of cannons can screen each other even without advisors or pawns.
    // elephantops 0.1.1 treats that position as insufficient material.
    const board = this.pos.board
    const insufficient =
      this.pos.isInsufficientMaterial() &&
      !board.pieces('red', 'cannon').moreThanOne() &&
      !board.pieces('black', 'cannon').moreThanOne()
    return this.isThreefoldRepetition() || insufficient || this.isDrawByFiftyMoves()
  }
  isGameOver() {
    return this.isCheckmate() || this.isStalemate() || this.isDraw()
  }
}
