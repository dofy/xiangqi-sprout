import { tr } from './language.ts'
import { maxPlies, readXiangqi, ScoreError } from './xiangqiScore.ts'

// XQStudio stores each square as file * 10 + rank, with 00 at Red's left.
// The main line is the first chain of children. Skip notes and never execute file contents.
export function readXqf(bytes: Uint8Array) {
  const invalid = () =>
    new ScoreError(() =>
      tr(
        'XQF 文件不完整或版本不支持。请尝试导出 FEN 或 PGN。',
        'Incomplete or unsupported XQF. Try exporting as FEN or PGN.',
      ),
    )
  const version = bytes[2]
  if (bytes.length < 1024 || bytes[0] !== 88 || bytes[1] !== 81 || version < 10 || version > 18)
    throw invalid()
  const modern = version >= 11
  const mix = (x: number) => (54 * x * x + 221) & 255
  const offset = modern ? (bytes[13] * mix(bytes[13])) & 255 : 0
  const fromKey = (offset * mix(bytes[14])) & 255
  const toKey = (fromKey * mix(bytes[15])) & 255
  const noteKey = modern ? ((256 * bytes[12] + bytes[13]) % 32000) + 767 : 0
  const mask = Array.from(
    '[(C) Copyright Mr. Dong Shiwei.]',
    (ch, i) => ch.charCodeAt(0) & ((bytes[12 + (i % 4)] & bytes[3]) | bytes[8 + (i % 4)]),
  )
  const order = 'RNBAKABNRCCPPPPPrnbakabnrccppppp'
  const cells = Array<string>(90).fill(' ')
  for (let i = 0; i < 32; i++) {
    const square = (bytes[16 + i] - offset) & 255
    if (square >= 90) continue
    if (cells[square] !== ' ') throw invalid()
    cells[square] = order[version >= 12 ? (i + offset + 1) % 32 : i]
  }
  const board = Array.from({ length: 10 }, (_, y) =>
    Array.from({ length: 9 }, (_, x) => cells[x * 10 + 9 - y])
      .join('')
      .replace(/ +/g, (m) => String(m.length)),
  ).join('/')
  let cursor = 1024
  function byte() {
    if (cursor >= bytes.length) throw invalid()
    const i = cursor++
    return (bytes[i] - (modern ? mask[i % 32] : 0)) & 255
  }
  function point(square: number) {
    if (square >= 90) throw invalid()
    return 'abcdefghi'[Math.floor(square / 10)] + (square % 10)
  }
  let turn = bytes[50] === 1 ? 'b' : 'w'
  const moves: string[] = []
  while (cursor < bytes.length) {
    const root = cursor === 1024
    const from = (byte() - 24 - fromKey) & 255,
      to = (byte() - 32 - toKey) & 255
    const flags = byte()
    byte()
    if (!root) {
      if (!moves.length) turn = /[a-z]/.test(cells[from]) ? 'b' : 'w'
      moves.push(point(from) + point(to))
      if (moves.length > maxPlies)
        throw new ScoreError(() => tr('最多可导入 500 手', 'Import up to 500 moves.'))
    }
    if (!modern || flags & 32) {
      const length = byte() + 256 * byte() + 65536 * byte() + 16777216 * byte() - noteKey
      if (length < 0 || length > bytes.length - cursor) throw invalid()
      cursor += length
    }
    if (!(flags & (modern ? 128 : 240))) break
    if (cursor === bytes.length) throw invalid()
  }
  return readXiangqi(board + ' ' + turn + ' - - 0 1' + (moves.length ? ' moves ' + moves.join(' ') : ''))
}
