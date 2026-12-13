import { useState } from 'react'
import { XGame, chars } from './xgame'
import { parseUci, makeSquare } from 'elephantops/util'
import { palettes, type Props } from './Board'
export function Disc({ text, black, skin }: { text: string; black: boolean; skin: number }) {
  return <span className={'disc s' + skin + (black ? ' black' : '')}>{text}</span>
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
    <div className="xb" style={{ background: palettes[board][0], borderColor: palettes[board][1] }}>
      <svg viewBox="0 0 9 10" className="xlines" stroke="#715338" strokeWidth=".028" fill="none">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={'M.5 ' + (i + 0.5) + 'h8'} />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={'M' + (i + 0.5) + ' .5v4m0 1v4'} />
        ))}
        <path d="M.5 4.5v1M8.5 4.5v1M3.5 .5l2 2m-2 0l2 -2M3.5 7.5l2 2m-2 0l2 -2" />
        <g fontSize=".42" textAnchor="middle" fontFamily="serif" stroke="none" fill="#825c36">
          <text x="2.45" y="5.16">
            楚　河
          </text>
          <text x="6.55" y="5.16">
            汉　界
          </text>
        </g>
      </svg>
      {Array.from({ length: 90 }, (_, idx) => {
        const i = flipped ? 89 - idx : idx
        const s = makeSquare((i % 9) + 9 * (9 - Math.floor(i / 9)))
        const p = game.get(s)
        const label = p ? chars[p.role][+(p.color === 'black')] : ''
        return (
          <button
            key={s}
            aria-label={s + ' ' + label}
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
            {idx % 9 === 0 && <span className="rank">{s.slice(1)}</span>}
            {idx >= 81 && <span className="file">{s[0]}</span>}
            {p && <Disc text={label} black={p.color === 'black'} skin={pieces} />}
          </button>
        )
      })}
    </div>
  )
}
