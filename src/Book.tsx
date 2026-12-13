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
  Download,
  CheckCircle2,
} from 'lucide-react'
import { useStore, edit } from './store'
import { eastern, western, readScore, ScoreError, type Score } from './scores'
import { xiang } from './variant'
import { chapters, replay, startFen } from './course'
import { XGame } from './xgame'
import { Board, sound, color } from './Board'
import { uid } from './model'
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
  const [input, show] = useState(false)
  const [text, type] = useState('')
  const [error, say] = useNotice()
  const own = d.games
    .filter((m) => !!m.x === xiang && m.moves.length)
    .map((m): Score => ({
      id: m.id,
      title:
        (m.record
          ? tr('导入棋谱', 'Import game')
          : m.room
            ? tr('好友棋局', 'Friend game')
            : tr('人机棋局', 'Computer game')) +
        ' · ' +
        stamp(m.start),
      intro: tr(
        '选一个转折点，试着从当时的局面猜出下一手。',
        'Find a turning point and guess the next move.',
      ),
      moves: m.moves,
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
  function load() {
    try {
      const moves = readScore(text.trim(), xiang)
      if (moves.length > 500)
        throw new ScoreError(() => tr('最多可导入 500 手', 'Import up to 500 moves.'))
      const id = uid(),
        t = Date.now()
      edit({
        games: [
          { record: true, x: xiang, id, start: t, time: t, moves, level: 0, side: 'w', resigned: false },
          ...d.games,
        ],
      })
      location.hash = 'book/' + id
    } catch (e) {
      say(
        e instanceof ScoreError
          ? e.describe
          : () =>
              tr('无法读取，请检查初始局面和着法格式。', 'Check the starting position and move format.'),
      )
    }
  }
  if (selected) return <Viewer score={selected} />
  function list(items: Score[]) {
    return items.map((b) => {
      const progress = d.study[slug(b.id)]
      return (
        <a key={b.id} className="item" href={'#book/' + b.id}>
          <BookOpen />
          <div>
            <b>{b.title}</b>
            <small>
              {progress?.ply || 0} / {b.moves.length} {tr('手', b.moves.length === 1 ? 'move' : 'moves')}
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
            '先看几步，停在关键局面，猜猜接下来会怎么走。',
            'Replay a few moves, pause at a turning point and predict the next move.',
          )}{' '}
          <a className="link" href={xiang ? '#lesson/x-read' : '#lesson/notation'}>
            {tr('先学读谱 →', 'Learn notation →')}
          </a>
        </p>
        <button className="secondary" onClick={() => show(!input)}>
          <Download />
          {input
            ? tr('收起', 'Close')
            : xiang
              ? tr('粘贴中文棋谱', 'Paste Chinese notation')
              : tr('导入 PGN', 'Import PGN')}
        </button>
        {input && (
          <div className="stack import">
            <small>
              {tr(
                '从标准初始局面开始，只导入主线，最多 500 手。',
                'Start from the standard position. Only the main line is saved, up to 500 moves.',
              )}
              {xiang
                ? tr(
                    '使用中文纵线记谱，红方用一至九，黑方用 1 至 9。可直接粘贴本站导出的棋谱。外部棋谱请去掉评注与分支。',
                    'Use traditional Chinese file notation, 一 to 九 for Red and 1 to 9 for Black. You can paste an export from this site. Remove annotations and variations from other games.',
                  )
                : tr('可粘贴 PGN 或英文代数记谱。', 'Paste PGN or algebraic notation.')}
            </small>
            <textarea
              aria-label={tr('棋谱内容', 'Game record')}
              maxLength={32000}
              placeholder={
                xiang ? '1. 炮二平五 马8进7  2. 马二进三 马2进3' : '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'
              }
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            {error && <span className="danger">{error}</span>}
            <button disabled={!text.trim()} className="primary" onClick={load}>
              {tr('保存到我的棋谱', 'Add to my library')}
            </button>
          </div>
        )}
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
function Viewer({ score: s }: { score: Score }) {
  const {
    profile: { data: d },
    reverse,
    volume,
    muted,
  } = useStore()
  const key = slug(s.id),
    progress = d.study[key]
  const n = s.moves.length,
    i = Math.min(n, progress?.ply || 0)
  const [flip, setFlip] = useState(reverse),
    [auto, setAuto] = useState(false),
    [guess, setGuess] = useState(false),
    [msg, tell] = useNotice()
  const game = useMemo(() => replay(startFen, s.moves.slice(0, i)), [s.moves, i])
  const labels = useMemo(() => {
    const full = replay(startFen, s.moves)
    return full instanceof XGame ? full.labels() : s.moves
  }, [s.moves])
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
    sound(muted ? 0 : volume, ply === n ? 'win' : 'move')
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
            onInvalid={() => tell(() => tr('这一步不符合走棋规则。', 'That move is illegal.'))}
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
                sound(muted ? 0 : volume, 'wrong')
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
            <button aria-label={tr('翻转', 'Flip')} onClick={() => setFlip(!flip)}>
              <FlipVertical2 />
            </button>
          </div>
        </div>
        <section className="panel coach score">
          <h2>{s.title}</h2>
          <p>{s.intro}</p>
          <input
            aria-label={tr('棋谱进度', 'Replay progress')}
            type="range"
            min={0}
            max={n}
            value={i}
            onChange={(e) => step(+e.target.value)}
          />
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
            {s.notes[i] ||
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
            className="history scroll"
            ref={(el) => {
              if (el) {
                const a = el.querySelector<HTMLElement>('.selected')
                if (a) el.scrollTop = a.offsetTop - el.offsetTop - 60
              }
            }}
          >
            {shown.map((label, j) => (
              <button key={j} onClick={() => step(j + 1)} className={j === i - 1 ? 'selected' : ''}>
                {j % 2 === 0 ? j / 2 + 1 + '. ' : ''}
                {label}
              </button>
            ))}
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
