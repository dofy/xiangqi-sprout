import { sound } from './audio'
import { tr } from './language.ts'
import { useState } from 'react'
import { XGame, chars, fileLabel, pointName } from './xgame'
import { Board as XiangqiBoard } from 'elephantops/board'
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

// Fixed ink on the board. On the two outer files only the inward corners are drawn.
const initial = XiangqiBoard.default()
const markedSquares = initial.cannon.union(initial.pawn)
const leftCorners = 'M-.24 -.075H-.075V-.24 M-.24 .075H-.075V.24'
const rightCorners = 'M.24 -.075H.075V-.24 M.24 .075H.075V.24'
const startingMarks = (
  <g className="starting-marks" strokeWidth=".023" pointerEvents="none">
    {Array.from(markedSquares, (square) => {
      const file = square % 9
      return (
        <path
          key={square}
          transform={`translate(${file + 0.5} ${9.5 - Math.floor(square / 9)})`}
          d={(file > 0 ? leftCorners : '') + (file < 8 ? rightCorners : '')}
        />
      )
    })}
  </g>
)

// Leave the files and ranks visible between the four corners, like the
// intersection marks on a wooden Xiangqi board. Open wider around a piece.
function Target({ occupied }: { occupied: boolean }) {
  const corners = occupied
    ? 'M25 6H13Q6 6 6 13V25 M75 6H87Q94 6 94 13V25 M6 75V87Q6 94 13 94H25 M75 94H87Q94 94 94 87V75'
    : 'M37 19H25Q19 19 19 25V37 M63 19H75Q81 19 81 25V37 M19 63V75Q19 81 25 81H37 M63 81H75Q81 81 81 75V63'
  return (
    <svg className="xmark xtarget" viewBox="0 0 100 100" aria-hidden="true" strokeLinecap="round">
      {!occupied && <circle cx="50" cy="50" r="38" fill="#34bc902e" />}
      <path d={corners} fill="none" stroke="#fffced" strokeWidth="13" />
      <path d={corners} fill="none" stroke="#05765e" strokeWidth="7.5" />
      {!occupied && (
        <g strokeLinejoin="round">
          <path d="M50 29 71 50 50 71 29 50Z" fill="#ffbc27" stroke="#fffced" strokeWidth="11" />
          <path d="M50 29 71 50 50 71 29 50Z" fill="#ffbc27" stroke="#80451e" strokeWidth="4.5" />
          <path d="M36 50 50 36 64 50 50 45Z" fill="#fff4a9" />
          <path d="M36 50 50 64 64 50 50 56Z" fill="#ed8316" />
        </g>
      )}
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
  // A board-location exercise has a target only. Move hints supply [from, to].
  const from = highlight.length === 2 ? highlight[0] : undefined
  const target = !sel || sel === from ? highlight.at(-1) : undefined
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
    if (game.get(s)?.color === game.pos.turn) {
      sound('select')
      return pick(s)
    }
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
          {startingMarks}
          <River />
        </svg>
        {Array.from({ length: 90 }, (_, idx) => {
          const i = flipped ? 89 - idx : idx
          const file = i % 9,
            redEnd = i >= 81
          const square = file + 9 * (9 - Math.floor(i / 9))
          const s = makeSquare(square)
          const p = game.get(s)
          const label = p ? chars[p.role][+(p.color === 'black')] : ''
          const origin = (sel || from) === s
          const goal = target === s
          const legal = destinations.some((m) => m.to === s)
          let cue = ''
          if (goal && onSquare) cue = tr('，目标交叉点', ', target intersection')
          else if (goal)
            cue = p
              ? tr('，建议吃子', ', suggested capture')
              : tr('，推荐落点', ', suggested destination')
          else if (origin)
            cue = sel ? tr('，已选中', ', selected') : tr('，建议移动', ', suggested piece')
          else if (legal) cue = p ? tr('，可吃', ', can capture') : tr('，可走', ', legal move')
          return (
            <button
              key={s}
              aria-label={
                pointName(s) +
                (p
                  ? (p.color === 'red' ? tr('，红', ', Red ') : tr('，黑', ', Black ')) +
                    tr(label, p.role === 'king' ? 'general' : p.role === 'pawn' ? 'soldier' : p.role)
                  : '') +
                cue
              }
              data-square={s}
              disabled={disabled}
              onClick={() => click(s)}
              className={[
                prev && (makeSquare(prev.from) === s || makeSquare(prev.to) === s) ? 'recent' : '',
                markedSquares.has(square) ? 'marked' : '',
                legal ? 'can' : '',
                origin ? 'origin' : '',
                goal ? 'focus' : '',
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
              {origin && (
                <svg className="xmark xorigin" viewBox="0 0 100 100" aria-hidden="true" fill="none">
                  <circle cx="50" cy="50" r="48" stroke="#71421e" strokeWidth="10" />
                  <circle cx="50" cy="50" r="48" stroke="#ffb716" strokeWidth="5.5" />
                  <path
                    d="M12 21A48 48 0 0 1 88 21"
                    stroke="#ffe794"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 3 21 12 12 21 3 12Z M88 3 97 12 88 21 79 12Z M12 79 21 88 12 97 3 88Z M88 79 97 88 88 97 79 88Z"
                    fill="#ffca3d"
                    stroke="#814712"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {goal && <Target occupied={!!p} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
