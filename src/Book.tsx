import { moveEffect } from './effects'
import { sound } from './audio'
import { Slider } from './ui/Slider'
import { useNotice } from './useNotice'
import { translate } from './content.ts'
import { tr } from './language.ts'
import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowLeft,
  FlipVertical2,
  EyeOff,
  Play,
  Pause,
  BookOpen,
  Undo2,
  Swords,
  Save,
  CheckCircle2,
} from 'lucide-react'
import { useStore, edit } from './store'
import { eastern, western, type Score } from './scores'
import { ImportRecord, ScoreExport, NotationPicker } from './ScoreControls'
import { currentNotation, moveText } from './notation'
import { maxPlies, type RecordLine } from './xiangqiScore'
import { xiang } from './variant'
import { chapters, replay, startFen } from './course'
import { XGame, moveNumber } from './xgame'
import { Board, color } from './Board'
import { uid } from './model'
import { PlayFromHere } from './GameSetup'
import { stamp } from './Match'

const slug = (id: string) => (xiang ? 'xb-' : 'cb-') + id.replaceAll('-', '')
export function Book({ id }: { id?: string }) {
  const {
    profile: { data: d },
  } = useStore()
  const books = (xiang ? eastern : western).map((b) => ({
    ...b,
    title: translate(b.title),
    intro: translate(b.intro),
    notes: Object.fromEntries(Object.entries(b.notes).map(([k, n]) => [k, translate(n)])),
  }))
  const own = d.games
    .filter((m) => !!m.x === xiang && (m.moves.length || m.fen))
    .map((m): Score => ({
      id: m.id,
      title:
        (m.record
          ? m.fen
            ? tr('导入局面', 'Imported position')
            : tr('导入棋谱', 'Imported game')
          : m.room
            ? tr('好友棋局', 'Friend game')
            : tr('人机棋局', 'Computer game')) +
        ' · ' +
        stamp(m.start),
      intro: m.fen
        ? tr(
            '逐手复盘，或选一个局面与电脑、好友续弈。',
            'Review the moves or play the computer or a friend from any position.',
          )
        : tr(
            '选一个转折点，试着从当时的局面猜出下一手。',
            'Find a turning point and guess the next move.',
          ),
      moves: m.moves,
      fen: m.fen,
      notes: {},
    }))
  const opening = chapters[3].lessons.map((l): Score => ({
    id: l.id,
    title: l.title,
    intro: l.text,
    moves: l.line,
    notes: Object.fromEntries(l.notes!.map((n, i) => [Math.min(2 * i + 2, l.line.length), n])),
  }))
  const selected = [...books, ...own, ...opening].find((b) => b.id === id)
  function save({ fen, moves }: RecordLine) {
    const id = uid(),
      t = Date.now()
    const side = fen ? new XGame(fen).turn() : 'w'
    edit({
      games: [
        {
          record: true,
          x: xiang,
          id,
          ...(fen ? { fen } : {}),
          start: t,
          time: t,
          moves,
          level: 0,
          side,
          resigned: false,
        },
        ...d.games,
      ],
    })
    location.hash = 'book/' + id
  }
  if (selected) return <Viewer key={selected.id} score={selected} save={save} />
  function list(items: Score[]) {
    return items.map((b) => {
      const progress = d.study[slug(b.id)]
      return (
        <a key={b.id} className="item" href={'#book/' + b.id}>
          <BookOpen />
          <div>
            <b>{b.title}</b>
            <small>
              {b.moves.length
                ? (progress?.ply || 0) +
                  ' / ' +
                  b.moves.length +
                  tr(' 手', b.moves.length === 1 ? ' move' : ' moves')
                : tr('自由试走', 'Explore freely')}
              {b.fen &&
                ' · ' + (b.fen.includes(' b ') ? tr('黑先', 'Black first') : tr('红先', 'Red first'))}
            </small>
          </div>
          <span className="push row">
            {!!progress?.done && <CheckCircle2 className="green" />}
            <ChevronRight />
          </span>
        </a>
      )
    })
  }
  return (
    <main className="wrap">
      <div className="intro">
        <h1>{tr('棋谱研习', 'Game library')}</h1>
        <p>
          {tr(
            '停在关键局面，猜下一手，或与电脑、好友继续下。',
            'Pause at any move to guess what comes next or play on against the computer or a friend.',
          )}{' '}
          <a className="link" href={xiang ? '#lesson/x-read' : '#lesson/notation'}>
            {tr('先学读谱 →', 'Learn notation →')}
          </a>
        </p>
        <ImportRecord save={save} />
      </div>
      <div className="twocol">
        <div className="stack">
          <section className="panel">
            <h2>{xiang ? tr('古谱选读', 'Classic manuals') : tr('经典名局', 'Famous games')}</h2>
            {list(books)}
          </section>
          <section className="panel">
            <h2>{tr('我的棋谱', 'My library')}</h2>
            {own.length ? (
              list(own)
            ) : (
              <small>
                {tr(
                  '你的人机对战、好友对战和导入棋谱都会出现在这里。',
                  'Games against friends and the computer appear here alongside imported games.',
                )}
              </small>
            )}
          </section>
        </div>
        <section className="panel">
          <h2>{tr('开局示范谱', 'Opening lines')}</h2>
          {list(opening)}
        </section>
      </div>
    </main>
  )
}
type SaveLine = (line: RecordLine) => void
function Viewer({ score: s, save }: { score: Score; save: SaveLine }) {
  const [study, explore] = useState(s.moves.length ? undefined : s.fen)
  if (study)
    return (
      <Explore fen={study} save={save} back={s.moves.length ? () => explore(undefined) : undefined} />
    )
  return <Replay score={s} explore={explore} />
}

function Replay({ score: s, explore }: { score: Score; explore: (fen: string) => void }) {
  const {
    profile: { data: d },
    reverse,
  } = useStore()
  const key = slug(s.id),
    progress = d.study[key]
  const n = s.moves.length,
    i = Math.min(n, progress?.ply || 0)
  const [flip, setFlip] = useState(reverse),
    [auto, setAuto] = useState(false),
    [guess, setGuess] = useState(false),
    [msg, tell] = useNotice()
  const fen = s.fen ?? startFen
  const format = currentNotation()
  const game = useMemo(() => replay(fen, s.moves.slice(0, i)), [fen, s.moves, i])
  const labels = useMemo(() => {
    const full = replay(fen, s.moves)
    return full instanceof XGame ? full.labels(format) : s.moves
  }, [fen, s.moves, format])
  const blackFirst = fen.includes(' b ')
  const fullmove = Number(fen.split(' ')[5]) || 1
  function step(ply: number, manual = true) {
    if (manual) setAuto(false)
    const now = Date.now()
    const study = {
      ...d.study,
      [key]: { time: now, line: [], errors: 0, done: ply === n ? now : progress?.done || 0, ply },
    }
    edit({ study })
    tell()
    if (ply === n) setAuto(false)
    if (ply !== i) sound(ply < i ? 'undo' : guess && ply === n ? 'win' : 'move')
  }
  useEffect(() => {
    if (!auto || i === n) return
    const timer = window.setTimeout(() => step(i + 1, false), s.notes[i] ? 3500 : 1500)
    return () => clearTimeout(timer)
  })
  const shown = guess ? labels.slice(0, i) : labels
  return (
    <main className="wrap">
      <div className="crumb">
        <a href="#book">
          <ArrowLeft />
          {tr('棋谱研习', 'Game library')}
        </a>
        <ChevronRight />
        {s.title}
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={i + '-' + guess}
            {...d}
            flipped={flip}
            game={game}
            disabled={!guess || i === n}
            onInvalid={() => {
              sound('wrong')
              tell(() => tr('这一步不符合走棋规则。', 'That move is illegal.'))
            }}
            onMove={(san) => {
              if (s.moves[i] === san) {
                step(i + 1)
                tell(() => tr('猜中了！', 'You got it!'))
              } else {
                tell(() =>
                  tr(
                    '这步合法，原谱另有选择。可以再试一次或揭晓答案。',
                    'That is legal, but the player chose another move. Try again or reveal it.',
                  ),
                )
                sound('wrong')
              }
            }}
          />
          <div className="tools row">
            <button aria-label={tr('开局', 'Start')} disabled={!i} onClick={() => step(0)}>
              <ChevronsLeft />
            </button>
            <button aria-label={tr('上一手', 'Previous move')} disabled={!i} onClick={() => step(i - 1)}>
              <ChevronLeft />
            </button>
            <button
              aria-label={auto ? tr('暂停', 'Pause') : tr('自动播放', 'Autoplay')}
              onClick={() => {
                setGuess(false)
                if (i === n) step(0)
                setAuto(!auto)
              }}
            >
              {auto ? <Pause /> : <Play />}
            </button>
            <button
              aria-label={tr('下一手', 'Next move')}
              disabled={i === n}
              onClick={() => step(i + 1)}
            >
              <ChevronRight />
            </button>
            <button aria-label={tr('终局', 'End')} disabled={i === n} onClick={() => step(n)}>
              <ChevronsRight />
            </button>
            <button
              aria-label={tr('翻转', 'Flip')}
              onClick={() => {
                sound('flip')
                setFlip(!flip)
              }}
            >
              <FlipVertical2 />
            </button>
          </div>
        </div>
        <section className="panel coach score">
          <h2>{s.title}</h2>
          <p>{moveText(s.intro)}</p>
          <NotationPicker />
          <Slider label={tr('棋谱进度', 'Replay progress')} max={n} value={i} onChange={step} />
          <div className="row spread">
            <b>
              {tr('第', 'Move ')} {i} / {n} {tr('手', '')}
            </b>
            <button
              className={guess ? 'selected' : 'secondary'}
              onClick={() => {
                if (i === n && !guess) step(0)
                setAuto(false)
                setGuess(!guess)
                tell()
              }}
            >
              <EyeOff />
              {guess ? tr('显示棋谱', 'Show moves') : tr('猜下一手', 'Guess the move')}
            </button>
          </div>
          <div className="task" role="status">
            <b>
              {i ? labels[i - 1] + '　' : ''}
              {i === n ? tr('全谱结束', 'End of game') : color(game.turn()) + tr('方走棋', ' to move')}
            </b>
            {(s.notes[i] && moveText(s.notes[i])) ||
              (i === n
                ? tr('回到前面的局面，试试遮谱猜招。', 'Rewind and try guessing the moves.')
                : guess
                  ? tr('直接在棋盘上走出你猜的一步。', 'Play your prediction on the board.')
                  : tr('看看这一步产生了什么威胁。', 'What threat does this move create?'))}
            {msg && <p>{msg}</p>}
            {guess && i < n && (
              <button className="link" onClick={() => step(i + 1)}>
                {tr('揭晓下一手', 'Reveal next move')}
              </button>
            )}
          </div>
          <div
            className={'history scroll' + (blackFirst ? ' black-first' : '')}
            ref={(el) => {
              if (el) {
                const a = el.querySelector<HTMLElement>('.selected')
                if (a) el.scrollTop = a.offsetTop - el.offsetTop - 60
              }
            }}
          >
            {shown.map((label, j) => (
              <button key={j} onClick={() => step(j + 1)} className={j === i - 1 ? 'selected' : ''}>
                {moveNumber(j, blackFirst, fullmove)}
                {label}
              </button>
            ))}
          </div>
          <div className="score-actions">
            <PlayFromHere game={game} pause={() => setAuto(false)} />
            <button className="secondary" onClick={() => explore(game.fen())}>
              <Swords />
              {tr('从此处试走', 'Explore here')}
            </button>
            <ScoreExport className="secondary" record={s} position={game.fen()} />
          </div>
          {s.source && (
            <a className="link" target="_blank" rel="noreferrer" href={s.source}>
              {tr('查看棋谱出处', 'View source')}
            </a>
          )}
        </section>
      </div>
    </main>
  )
}

function Explore({ fen, save, back }: { fen: string; save: SaveLine; back?: () => void }) {
  const { profile, reverse } = useStore()
  const [flip, setFlip] = useState(reverse)
  const [moves, setMoves] = useState<string[]>([])
  const [message, tell] = useNotice()
  const game = useMemo(() => {
    const g = new XGame(fen)
    for (const m of moves) g.move(m)
    return g
  }, [fen, moves])
  const blackFirst = fen.includes(' b ')
  const fullmove = Number(fen.split(' ')[5]) || 1
  const stop = game.isCheckmate() || game.isStalemate() || moves.length >= maxPlies
  function undo(n: number) {
    sound('undo')
    setMoves(moves.slice(0, n))
    tell()
  }
  return (
    <main className="wrap">
      <div className="crumb">
        <a href="#book">
          <ArrowLeft />
          {tr('棋谱研习', 'Game library')}
        </a>
        <ChevronRight />
        {tr('局面试走', 'Explore position')}
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={moves.length}
            game={game}
            {...profile.data}
            flipped={flip}
            disabled={stop}
            onInvalid={() => {
              sound('wrong')
              tell(() => tr('请按规则走棋。', 'Choose a legal move.'))
            }}
            onMove={(move) => {
              setMoves([...moves, move])
              tell()
              sound(moveEffect(game, move))
            }}
          />
          <div className="tools">
            <button
              onClick={() => {
                sound('flip')
                setFlip(!flip)
              }}
            >
              <FlipVertical2 />
              {tr('翻转', 'Flip')}
            </button>
            <button disabled={!moves.length} onClick={() => undo(-1)}>
              <Undo2 />
              {tr('悔棋', 'Undo')}
            </button>
            <button disabled={!moves.length} onClick={() => undo(0)}>
              <ChevronsLeft />
              {tr('重置', 'Reset')}
            </button>
          </div>
        </div>
        <section className="panel coach score">
          <h2>
            <Swords />
            {tr('局面试走', 'Explore position')}
          </h2>
          <p>
            {tr(
              '可以直接邀请好友或挑战电脑，也可以先替双方试走几步。原谱会保留。',
              'Invite a friend, play the computer or try moves for both sides. Your original record stays intact.',
            )}
          </p>
          <NotationPicker />
          <div className="task" role="status">
            <b>
              {game.isCheckmate()
                ? tr('将死', 'Checkmate')
                : game.isStalemate()
                  ? tr('困毙', 'Stalemate')
                  : stop
                    ? tr('已达 500 手', '500 moves reached')
                    : color(game.turn()) + tr('方走棋', ' to move')}
            </b>
            {message ||
              (game.isCheck() && !stop
                ? tr('正在被将军，请先应将。', 'You are in check.')
                : tr('已试走 ', 'Moves played · ') + moves.length + tr(' 手', ''))}
          </div>
          <div className={'history scroll' + (blackFirst ? ' black-first' : '')}>
            {game.labels().map((m, i) => (
              <span key={i}>
                {moveNumber(i, blackFirst, fullmove)}
                {m}
              </span>
            ))}
          </div>
          <div className="score-actions">
            <PlayFromHere game={game} />
            <button className="secondary" disabled={!moves.length} onClick={() => save({ fen, moves })}>
              <Save />
              {tr('另存变化', 'Save line')}
            </button>
            <ScoreExport className="secondary" record={{ fen, moves }} position={game.fen()} />
          </div>
          {back && (
            <button className="link" onClick={back}>
              <ArrowLeft />
              {tr('返回原谱', 'Back to game')}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
