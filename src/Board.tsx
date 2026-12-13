import { tr } from './language.ts'
import { xiang } from './variant.ts'
import { XGame } from './xgame'
import { XBoard } from './XBoard'
import { useState, useRef } from 'react'
import type { Chess, Square, PieceSymbol } from 'chess.js'
import { Piece } from './Art'
import { FlipVertical2, RotateCcw, Lightbulb } from 'lucide-react'
export const palettes = () => [
  ['#f1f6de', '#72ae92', tr('薄荷森林', 'Mint Forest')],
  ['#f6e2bd', '#bb8964', tr('焦糖木纹', 'Caramel Wood')],
  ['#e5f0ff', '#83a6cb', tr('海盐蓝', 'Sea Blue')],
  ['#f7f1e9', '#a19abf', tr('暮光紫', 'Twilight')],
  ['#e6eceb', '#748391', tr('岩石灰', 'Slate')],
]
export const skins = () => [tr('棋芽', 'Sprout'), tr('经典', 'Classic'), tr('胡桃木', 'Walnut')]
export const names = () => ({
  k: tr('王', 'King'),
  q: tr('后', 'Queen'),
  r: tr('车', 'Rook'),
  b: tr('象', 'Bishop'),
  n: tr('马', 'Knight'),
  p: tr('兵', 'Pawn'),
})
export const color = (s: string) =>
  s === 'w' ? (xiang ? tr('红', 'Red') : tr('白', 'White')) : tr('黑', 'Black')
let audio: AudioContext | undefined
export function sound(v: number, kind: 'move' | 'win' | 'wrong' = 'move') {
  if (!v || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
    const ctx = audio
    const notes = kind === 'win' ? [523, 659, 784, 1046] : kind === 'wrong' ? [230, 164] : [490]
    notes.forEach((n, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + i * 0.09
      o.type = kind === 'move' ? 'triangle' : 'sine'
      o.frequency.setValueAtTime(n, t)
      if (kind === 'move') o.frequency.exponentialRampToValueAtTime(160, t + 0.065)
      g.gain.setValueAtTime(0.001, t)
      g.gain.exponentialRampToValueAtTime(0.14 * v, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'move' ? 0.09 : 0.32))
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t + 0.35)
    })
  } catch {
    /* Audio can be unavailable in embedded browsers. */
  }
}
export type BoardStyle = { board: number; pieces: number }
export type Props = BoardStyle & {
  game: Chess | XGame
  flipped: boolean
  disabled?: boolean
  highlight?: string[]
  onMove: (san: string) => void
  onSquare?: (sq: string) => void
  onInvalid: () => void
}
export function Board(p: Props) {
  return p.game instanceof XGame ? <XBoard {...p} /> : <Western {...p} game={p.game} />
}
function Western({
  game,
  flipped,
  disabled,
  highlight = [],
  onMove,
  onSquare,
  onInvalid,
  pieces,
  board,
}: Props & { game: Chess }) {
  const [chosen, select] = useState<Square>()
  const [promotion, setPromotion] = useState<Square>()
  const pointer = useRef<{ square: Square; x: number; y: number; wasSelected: boolean } | null>(null)
  const [drag, setDrag] = useState<{ x: number; y: number }>()
  const rows = game.board().flat()
  const order = flipped ? [...rows].reverse() : rows
  const last = game.history({ verbose: true }).at(-1)
  const options = chosen ? game.moves({ square: chosen, verbose: true }) : []
  function play(square: Square, promote?: PieceSymbol) {
    if (disabled) return
    if (onSquare) return onSquare(square)
    if (square === chosen) {
      select(undefined)
      return
    }
    if (game.get(square)?.color === game.turn()) {
      select(square)
      return
    }
    if (!chosen) return
    const choice = options.find((m) => m.to === square && (!promote || m.promotion === promote))
    if (!choice) {
      onInvalid()
      select(undefined)
      return
    }
    if (choice.promotion && !promote) {
      setPromotion(square)
      return
    }
    select(undefined)
    setPromotion(undefined)
    onMove(choice.san)
  }
  const ghost = chosen && game.get(chosen)
  return (
    <div
      className={'board ' + (onSquare ? 'locate' : '')}
      aria-label={tr('国际象棋棋盘', 'Chessboard')}
      onPointerMove={(e) => {
        if (
          pointer.current &&
          Math.hypot(e.clientX - pointer.current.x, e.clientY - pointer.current.y) > 6
        )
          setDrag({ x: e.clientX, y: e.clientY })
      }}
      onPointerCancel={() => {
        pointer.current = null
        setDrag(undefined)
      }}
      onPointerUp={(e) => {
        if (!pointer.current) return
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')?.dataset.square
        const { square: start, wasSelected } = pointer.current
        pointer.current = null
        setDrag(undefined)
        if (target && start !== target) play(target as Square)
        else if (wasSelected) select(undefined)
      }}
    >
      {order.map((p, i) => {
        const j = flipped ? 63 - i : i
        const sq = ('abcdefgh'[j % 8] + (8 - Math.floor(j / 8))) as Square
        const dark = ((i % 8) + Math.floor(i / 8)) % 2
        const legal = options.some((m) => m.to === sq)
        const isLast = last && (last.to === sq || last.from === sq)
        const check = p?.type === 'k' && game.isCheck() && p.color === game.turn()
        return (
          <button
            key={sq}
            data-square={sq}
            aria-label={sq + (p ? ' ' + color(p.color) + tr('', ' ') + names()[p.type] : '')}
            disabled={disabled}
            style={{ background: palettes()[board][dark], color: dark ? '#fff' : '#34545b' }}
            className={[
              'cell',
              isLast ? 'last' : '',
              chosen === sq ? 'chosen' : '',
              highlight.includes(sq) ? 'hint' : '',
              check ? 'check' : '',
            ].join(' ')}
            onPointerDown={(e) => {
              if (disabled || onSquare || e.button !== 0 || p?.color !== game.turn()) return
              e.currentTarget.setPointerCapture(e.pointerId)
              pointer.current = { square: sq, x: e.clientX, y: e.clientY, wasSelected: chosen === sq }
              if (sq !== chosen) select(sq)
            }}
            onClick={(e) => {
              if (e.detail === 0 || onSquare || p?.color !== game.turn()) play(sq)
            }}
          >
            {i % 8 === 0 && <span className="rank">{sq[1]}</span>}
            {i >= 56 && <span className="file">{sq[0]}</span>}
            {p && !(drag && chosen === sq) && (
              <Piece kind={p.type} black={p.color === 'b'} skin={pieces} />
            )}
            {legal && <i className={p ? 'capture' : 'dot'} />}
          </button>
        )
      })}
      {drag && ghost && (
        <div className="ghost" style={{ left: drag.x, top: drag.y }}>
          <Piece kind={ghost.type} black={ghost.color === 'b'} skin={pieces} />
        </div>
      )}
      {promotion && (
        <div className="promote">
          <div className="panel">
            <b>{tr('选择升变棋子', 'Choose a promotion')}</b>
            <div className="row">
              {(['q', 'r', 'b', 'n'] as const).map((k) => (
                <button
                  key={k}
                  aria-label={tr('升变为', 'Promote to ') + names()[k]}
                  onClick={() => play(promotion, k)}
                >
                  <Piece kind={k} black={game.turn() === 'b'} skin={pieces} />
                </button>
              ))}
            </div>
            <button onClick={() => setPromotion(undefined)}>{tr('取消', 'Cancel')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
export function Toolbar({
  flip,
  undo,
  hint,
}: {
  flip: () => void
  undo?: () => void
  hint?: () => void
}) {
  return (
    <div className="tools row">
      <button onClick={flip}>
        <FlipVertical2 />
        {tr('翻转', 'Flip')}
      </button>
      <button disabled={!undo} onClick={undo}>
        <RotateCcw />
        {tr('悔棋', 'Undo')}
      </button>
      <button disabled={!hint} onClick={hint}>
        <Lightbulb />
        {tr('提示', 'Hint')}
      </button>
    </div>
  )
}
