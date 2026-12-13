import { makeUci } from 'elephantops/util'
import { tr } from './language.ts'
import { INITIAL_FEN, notation, scoreText, XGame, xMoves } from './xgame.ts'
import { letters, type Notation } from './notation.ts'

export class ScoreError extends Error {
  readonly describe: () => string
  constructor(describe: () => string) {
    super(describe())
    this.describe = describe
  }
}

export type RecordLine = { fen?: string; moves: string[] }
export const maxChars = 32000
export const maxPlies = 500
const badPosition = () =>
  new ScoreError(() =>
    tr(
      '无法还原起始局面，请检查棋子位置、将帅和先行方。',
      'Invalid position. Check piece placement, both generals and the starting side.',
    ),
  )
const badMove = (ply: number) => new ScoreError(() => tr('请检查第 ' + ply + ' 手', 'Check move ' + ply))
const badText = () =>
  new ScoreError(() =>
    tr(
      '无法读取。请一次导入一份完整的棋谱或 FEN 局面。',
      'Use one complete game or FEN position at a time.',
    ),
  )

// Drop only comments and nested variations. Never splice a second game into the main line.
function mainline(raw: string) {
  let text = '',
    depth = 0,
    comment = false,
    line = false
  for (const c of raw) {
    if (line) {
      if (c === '\n' || c === '\r') line = false
      continue
    }
    if (comment) {
      if (c === '}') comment = false
      continue
    }
    if (c === ';') line = true
    else if (c === '{') comment = true
    else if (c === '(') depth++
    else if (c === ')') {
      if (!depth--) throw badText()
    } else if (!depth) text += c
  }
  if (depth || comment) throw badText()
  return text.replace(/\$\d+/g, ' ').replace(/(?:1-0|0-1|1\/2-1\/2|\*|红胜|黑胜|和棋)\s*$/, '')
}

// DhtmlXQ uses the upper-left corner as 00, and 99 for a missing man.
function dongping(text: string, fallback: 'w' | 'b') {
  const field = (key: string) => {
    const tag = 'DhtmlXQ_' + key
    const values = Array.from(
      text.matchAll(new RegExp('\\[' + tag + '\\]([^\\[]*)\\[\\/' + tag + '\\]', 'gi')),
    )
    if (
      values.length > 1 ||
      (!values.length && text.toLowerCase().includes('[' + tag.toLowerCase() + ']'))
    )
      throw badText()
    return values[0]?.[1].replace(/\s/g, '')
  }
  const init = field('binit'),
    line = field('movelist') || ''
  if (!init && !line) throw badText()
  if (!/^(?:[0-8]\d[0-8]\d)*$/.test(line)) throw badText()
  let fen = INITIAL_FEN
  if (init) {
    if (!/^(?:[0-8]\d|99){32}$/.test(init)) throw badPosition()
    const board = Array<string>(90).fill(' ')
    const pieces = 'RNBAKABNRCCPPPPPrnbakabnrccppppp'
    for (let i = 0; i < 32; i++) {
      const square = init.slice(2 * i, 2 * i + 2)
      if (square === '99') continue
      const index = Number(square[1]) * 9 + Number(square[0])
      if (board[index] !== ' ') throw badPosition()
      board[index] = pieces[i]
    }
    const first = line && board[Number(line[1]) * 9 + Number(line[0])]
    const turn = first ? (/[a-z]/.test(first) ? 'b' : 'w') : fallback
    fen =
      Array.from({ length: 10 }, (_, i) =>
        board
          .slice(9 * i, 9 * i + 9)
          .join('')
          .replace(/ +/g, (s) => String(s.length)),
      ).join('/') +
      ' ' +
      turn
  }
  const moves = line.replace(/([0-8])(\d)/g, (_, x, y) => 'abcdefghi'[Number(x)] + String(9 - Number(y)))
  return { fen, body: moves }
}

function unpack(text: string, fallback: 'w' | 'b') {
  if (/\[DhtmlXQ_/i.test(text)) return { ...dongping(text, fallback), coords: true }
  const tags = new Map<string, string>()
  let body = text.replace(/^\s*(?:红方|黑方|结果|Red|Black|Result)[ \t:：]+.*$/gim, '').trim()
  while (body.startsWith('[')) {
    const tag = body.match(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]\s*/)
    if (!tag) throw badText()
    const key = tag[1].toLowerCase()
    if (tags.has(key)) throw badText()
    tags.set(key, tag[2])
    body = body.slice(tag[0].length)
  }
  let fen = tags.get('fen')
  const prefix = body.match(
    /^(?:position\s+)?(?:fen[\s:]+)?((?:[a-z1-9]+\/){9}[a-z1-9]+(?:[ \t_]+[wrb](?=[\s_]|$)(?:[ \t_]+-[ \t_]+-(?:[ \t_]+\d{1,4}(?:[ \t_]+\d{1,4})?)?)?)?)/i,
  )
  if (prefix) {
    if (fen) throw badText()
    fen = prefix[1]
    body = body.slice(prefix[0].length).trim()
  }
  if (/^position\s+startpos\b/i.test(body)) {
    if (fen) throw badText()
    body = body.replace(/^position\s+startpos\s*/i, '')
  }
  const coords = /^moves\b/i.test(body) || /^(ICCS|UCCI)$/i.test(tags.get('format') || '')
  if (tags.get('setup') === '1' && !fen) throw badPosition()
  if (fen !== undefined) {
    fen = fen
      .trim()
      .replace(/[\s_]+/g, ' ')
      .replace(/ [rR](?= |$)/, ' w')
      .replace(/ [BW](?= |$)/, (s) => s.toLowerCase())
    if (!fen.includes(' ')) fen += ' ' + fallback
    if (!/^(?:[rnbaekhcp1-9]+\/){9}[rnbaekhcp1-9]+ [wb](?: - -(?: \d{1,4}(?: \d{1,4})?)?)?$/i.test(fen))
      throw badPosition()
  }
  return { fen, body: mainline(body.replace(/^moves\s+/i, '')), coords }
}

const simplify = (s: string) =>
  s
    .replace(
      /[馬車俥傌砲進後將帥仕相]/g,
      (c) => '马车车马炮进后将帅士象'['馬車俥傌砲進後將帥仕相'.indexOf(c)],
    )
    .replace(/[一二三四五六七八九]/g, (c) => String('一二三四五六七八九'.indexOf(c) + 1))

function matchMove(g: XGame, token: string) {
  const western = /[a-z]/i.test(token) || /^\d\d/.test(token)
  const label = western
    ? token
        .toUpperCase()
        .replaceAll('.', '=')
        .replace(/^([+-]?)N/, '$1H')
        .replace(/^([+-]?)B/, '$1E')
        .replace(/^G/, 'K')
        .replace(/^([+-]?)S/, '$1P')
        .replace(/^([RCHP])([+-])/, '$2$1')
    : simplify(token)
  const matches = xMoves(g.pos).filter((m) => {
    if (!western) return simplify(notation(g.pos, m)) === label
    const name = notation(g.pos, m, 'wxf').toUpperCase()
    if (name === label) return true
    // Older WXF records also use P. and Pa through Pe for stacked pawns.
    if (/^\d\d/.test(name) && label.slice(2) === name.slice(2)) {
      const n = notation(g.pos, m)[0]
      const index = '一二三四五'.indexOf(n)
      return (
        (index >= 0 && label.slice(0, 2) === 'P' + 'ABCDE'[index]) ||
        (n === '中' && label.startsWith('P=')) ||
        (n === '前' && label.startsWith('+P')) ||
        (n === '后' && label.startsWith('-P'))
      )
    }
    return false
  })
  if (matches.length !== 1) throw badMove(g.line.length + 1)
  return makeUci(matches[0])
}

function decode(fen: string | undefined, body: string, legacy: boolean) {
  let game: XGame
  try {
    game = new XGame(fen)
  } catch {
    throw badPosition()
  }
  const start = game.fen()
  let rest = body.trim()
  while (rest) {
    if (!/^\d\d\.[1-9](?!\d|\.)/.test(rest))
      rest = rest.replace(/^\d{1,4}(?:\.{1,3}|、)\s*/, '').replace(/^\.\.\.\s*/, '')
    if (game.line.length >= maxPlies)
      throw new ScoreError(() => tr('最多可导入 500 手', 'Import up to 500 moves.'))
    const coords = rest.match(/^([a-i])(10|\d)-?([a-i])(10|\d)/i)
    let move: string, consumed: number
    if (coords) {
      const [, a, y, b, z] = coords
      const point = (file: string, row: string) => {
        const rank = Number(row) + (legacy ? 0 : 1)
        if (rank < 1 || rank > 10) throw badMove(game.line.length + 1)
        return file.toLowerCase() + rank
      }
      move = point(a, y) + point(b, z)
      consumed = coords[0].length
    } else {
      const token = rest.slice(0, 4)
      move = matchMove(game, token)
      consumed = 4
    }
    try {
      game.move(move)
    } catch {
      throw badMove(game.line.length + 1)
    }
    rest = rest.slice(consumed).replace(/^[\s,、。!?#]+/, '')
  }
  if (!game.line.length && !fen)
    throw new ScoreError(() => tr('没有可读的着法', 'No readable moves found'))
  return { ...(fen ? { fen: start } : {}), moves: game.line }
}

export function readXiangqi(raw: string, fallback: 'w' | 'b' = 'w'): RecordLine {
  if (raw.length > maxChars) throw new ScoreError(() => tr('棋谱过长', 'Game record is too long'))
  const { fen, body, coords } = unpack(raw.normalize('NFKC').replace(/[−–—]/g, '-').trim(), fallback)
  try {
    return decode(fen, body, false)
  } catch (e) {
    // Pre-0.5.0 Sprout used ranks 1–10 in raw move strings. Try the entire record
    // in that convention only if no explicit external coordinate format was given.
    if (!fen && !coords && /^[a-i](?:10|[1-9])[a-i]/i.test(body.trim())) {
      try {
        return decode(fen, body, true)
      } catch {
        /* report the standard-format error */
      }
    }
    throw e
  }
}

function pgnMove(chinese: string) {
  const move = letters(chinese).toUpperCase().replace('=', '.')
  const mark = chinese[0]
  if (mark === '中') return 'P.' + move.slice(2)
  const index = '一二三四五'.indexOf(mark)
  if (index >= 0) return 'P' + 'abcde'[index] + move.slice(2)
  return move.replace(/^([+-])([RCHP])/, '$2$1')
}

export function writeXiangqi(
  record: RecordLine,
  format: Notation,
  pgn = false,
  meta?: { player: string; side: 'w' | 'b'; result: string },
) {
  const g = new XGame(record.fen)
  const black = g.turn() === 'b',
    number = g.pos.fullmoves
  const fields: string[] = []
  if (pgn)
    fields.push('[Game "Chinese Chess"]', '[Format "' + (format === 'zh' ? 'Chinese' : 'WXF') + '"]')
  if (meta) {
    const name = meta.player.replace(/[\r\n]/g, ' ')
    if (pgn)
      fields.push(
        '[' + (meta.side === 'w' ? 'Red' : 'Black') + ' "' + name.replace(/["\\]/g, '\\$&') + '"]',
      )
    else fields.push((meta.side === 'w' ? tr('红方　', 'Red: ') : tr('黑方　', 'Black: ')) + name)
  }
  if (record.fen) fields.push('[FEN "' + g.fen() + '"]')
  for (const move of record.moves) g.move(move)
  // Legacy Xiangqi PGN readers expect a dot for horizontal moves, and put
  // disambiguation after the piece. Keep the on-screen convention for plain text.
  const labels = pgn && format === 'wxf' ? g.labels('zh').map(pgnMove) : g.labels(format)
  const body = scoreText(labels, black, number)
  return [
    ...fields,
    ...(pgn ? [''] : []),
    body,
    ...(!pgn && meta?.result ? [tr('结果　', 'Result: ') + meta.result] : []),
  ]
    .join('\n')
    .trim()
}
