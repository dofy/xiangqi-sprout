import { tr } from './language.ts'
import { useState } from 'react'
import { XGame, chars, fileLabel, pointName } from './xgame'
import { parseUci, makeSquare } from 'elephantops/util'
import { palettes, type Props } from './Board'
import { pieceGlyphs } from './pieceGlyphs.ts'
import { River } from './River'

export function Disc({ text, black, skin }: { text: string; black: boolean; skin: number }) {
  return (
    <svg
      className={'disc s' + skin + (black ? ' black' : '')}
      viewBox="0 0 1000 1000"
      aria-hidden="true"
    >
      <title>{text}</title>
      <path
        d={pieceGlyphs[text]}
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function XBoard({
  game: g,
  flipped,
  disabled,
  highlight = [],
  onMove,
  onSquare,
  onInvalid,
  pieces,
  board,
}: Props) {
  const game = g as XGame
  const [sel, pick] = useState('')
  const destinations = sel ? game.moves({ square: sel }) : []
  const prev = parseUci(game.line.at(-1) || '')
  function click(s: string) {
    if (onSquare) return onSquare(s)
    if (sel === s) return pick('')
    const move = destinations.find((m) => m.to === s)
    if (move) {
      pick('')
      onMove(move.san)
      return
    }
    if (game.get(s)?.color === game.pos.turn) return pick(s)
    if (sel) onInvalid()
    pick('')
  }
  return (
    <div
      className="xb"
      role="group"
      aria-label={tr('中国象棋棋盘', 'Xiangqi board')}
      style={{ background: palettes()[board][0], borderColor: palettes()[board][1] }}
    >
      <div className="xgrid">
        <svg
          aria-hidden="true"
          viewBox="0 0 9 10"
          className="xlines"
          stroke="#715338"
          strokeWidth=".028"
          fill="none"
        >
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={'M.5 ' + (i + 0.5) + 'h8'} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={'M' + (i + 0.5) + ' .5v4m0 1v4'} />
          ))}
          <path d="M.5 4.5v1M8.5 4.5v1M3.5 .5l2 2m-2 0l2 -2M3.5 7.5l2 2m-2 0l2 -2" />
          <River />
        </svg>
        {Array.from({ length: 90 }, (_, idx) => {
          const i = flipped ? 89 - idx : idx
          const file = i % 9,
            redEnd = i >= 81
          const s = makeSquare(file + 9 * (9 - Math.floor(i / 9)))
          const p = game.get(s)
          const label = p ? chars[p.role][+(p.color === 'black')] : ''
          return (
            <button
              key={s}
              aria-label={
                pointName(s) +
                (p
                  ? (p.color === 'red' ? tr('，红', ', Red ') : tr('，黑', ', Black ')) +
                    tr(label, p.role === 'king' ? 'general' : p.role === 'pawn' ? 'soldier' : p.role)
                  : '')
              }
              data-square={s}
              disabled={disabled}
              onClick={() => click(s)}
              className={[
                prev && (makeSquare(prev.from) === s || makeSquare(prev.to) === s) ? 'recent' : '',
                destinations.some((m) => m.to === s) ? 'can' : '',
                sel === s || highlight.includes(s) ? 'focus' : '',
                p?.role === 'king' && game.pos.turn === p.color && game.isCheck() ? 'incheck' : '',
              ].join(' ')}
            >
              {(idx < 9 || idx >= 81) && (
                <span
                  aria-hidden="true"
                  className={'xfile ' + (idx < 9 ? 'top' : 'bottom') + (redEnd ? ' red' : '')}
                >
                  {fileLabel(file, redEnd)}
                </span>
              )}
              {p && <Disc text={label} black={p.color === 'black'} skin={pieces} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
