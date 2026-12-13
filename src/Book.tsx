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
import { eastern, western, readScore, type Score } from './scores'
import { xiang } from './variant'
import { chapters, replay, startFen } from './course'
import { XGame } from './xgame'
import { Board, sound, color } from './Board'
import { uid } from './model'
import { stamp } from './Match'
const books = xiang ? eastern : western
const slug = (id: string) => (xiang ? 'xb-' : 'cb-') + id.replaceAll('-', '')
export function Book({ id }: { id?: string }) {
  const {
    profile: { data: d },
  } = useStore()
  const [input, show] = useState(false)
  const [text, type] = useState('')
  const [error, say] = useState('')
  const own = d.games
    .filter((m) => !!m.x === xiang && m.moves.length)
    .map((m): Score => ({
      id: m.id,
      title: (m.record ? '导入棋谱' : m.room ? '好友棋局' : '人机棋局') + ' · ' + stamp(m.start),
      intro: '选一个转折点，试着从当时的局面猜出下一手。',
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
      if (moves.length > 500) throw Error('最多可导入 500 手')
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
        e instanceof Error && /^请|^最多/.test(e.message)
          ? e.message
          : '无法读取，请检查初始局面和着法格式。',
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
              {progress?.ply || 0} / {b.moves.length} 手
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
        <h1>棋谱研习</h1>
        <p>
          先看几步，停在关键局面，猜猜接下来会怎么走。{' '}
          <a className="link" href={xiang ? '#lesson/x-read' : '#lesson/notation'}>
            先学读谱 →
          </a>
        </p>
        <button className="secondary" onClick={() => show(!input)}>
          <Download />
          {input ? '收起' : xiang ? '粘贴中文棋谱' : '导入 PGN'}
        </button>
        {input && (
          <div className="stack import">
            <small>
              从标准初始局面开始，只导入主线，最多 500 手。
              {xiang
                ? '使用中文纵线记谱，红方用一至九，黑方用 1 至 9。可直接粘贴本站导出的棋谱。外部棋谱请去掉评注与分支。'
                : '可粘贴 PGN 或英文代数记谱。'}
            </small>
            <textarea
              aria-label="棋谱内容"
              maxLength={32000}
              placeholder={
                xiang ? '1. 炮二平五 马8进7  2. 马二进三 马2进3' : '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'
              }
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            {error && <span className="danger">{error}</span>}
            <button disabled={!text.trim()} className="primary" onClick={load}>
              保存到我的棋谱
            </button>
          </div>
        )}
      </div>
      <div className="twocol">
        <div className="stack">
          <section className="panel">
            <h2>{xiang ? '古谱选读' : '经典名局'}</h2>
            {list(books)}
          </section>
          <section className="panel">
            <h2>我的棋谱</h2>
            {own.length ? list(own) : <small>你的人机对战、好友对战和导入棋谱都会出现在这里。</small>}
          </section>
        </div>
        <section className="panel">
          <h2>开局示范谱</h2>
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
    [msg, tell] = useState('')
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
    tell('')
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
          棋谱研习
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
            onInvalid={() => tell('这一步不符合走棋规则。')}
            onMove={(san) => {
              if (s.moves[i] === san) {
                step(i + 1)
                tell('猜中了！')
              } else {
                tell('这步合法，原谱另有选择。可以再试一次或揭晓答案。')
                sound(muted ? 0 : volume, 'wrong')
              }
            }}
          />
          <div className="tools row">
            <button aria-label="开局" disabled={!i} onClick={() => step(0)}>
              <ChevronsLeft />
            </button>
            <button aria-label="上一手" disabled={!i} onClick={() => step(i - 1)}>
              <ChevronLeft />
            </button>
            <button
              aria-label={auto ? '暂停' : '自动播放'}
              onClick={() => {
                setGuess(false)
                if (i === n) step(0)
                setAuto(!auto)
              }}
            >
              {auto ? <Pause /> : <Play />}
            </button>
            <button aria-label="下一手" disabled={i === n} onClick={() => step(i + 1)}>
              <ChevronRight />
            </button>
            <button aria-label="终局" disabled={i === n} onClick={() => step(n)}>
              <ChevronsRight />
            </button>
            <button aria-label="翻转" onClick={() => setFlip(!flip)}>
              <FlipVertical2 />
            </button>
          </div>
        </div>
        <section className="panel coach score">
          <h2>{s.title}</h2>
          <p>{s.intro}</p>
          <input
            aria-label="棋谱进度"
            type="range"
            min={0}
            max={n}
            value={i}
            onChange={(e) => step(+e.target.value)}
          />
          <div className="row spread">
            <b>
              第 {i} / {n} 手
            </b>
            <button
              className={guess ? 'selected' : 'secondary'}
              onClick={() => {
                if (i === n && !guess) step(0)
                setAuto(false)
                setGuess(!guess)
                tell('')
              }}
            >
              <EyeOff />
              {guess ? '显示棋谱' : '猜下一手'}
            </button>
          </div>
          <div className="task" role="status">
            <b>
              {i ? labels[i - 1] + '　' : ''}
              {i === n ? '全谱结束' : color(game.turn()) + '方走棋'}
            </b>
            {s.notes[i] ||
              (i === n
                ? '回到前面的局面，试试遮谱猜招。'
                : guess
                  ? '直接在棋盘上走出你猜的一步。'
                  : '看看这一步产生了什么威胁。')}
            {msg && <p>{msg}</p>}
            {guess && i < n && (
              <button className="link" onClick={() => step(i + 1)}>
                揭晓下一手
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
              查看棋谱出处
            </a>
          )}
        </section>
      </div>
    </main>
  )
}
