import { useEffect, useState, useMemo, useRef } from 'react'
import {
  ArrowLeft,
  Bot,
  Download,
  Flag,
  ChevronsRight,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  History,
  Play,
  Swords,
  Users,
} from 'lucide-react'
import { xiang } from './variant.ts'
import { XGame, scoreText } from './xgame'
import { startFen as DEFAULT_POSITION } from './course'
import { Board, Toolbar, color, sound } from './Board'
import { download, edit, useStore } from './store'
import { uid, type Match } from './model'
import { replay } from './course'
import { Sticker } from './Art'
const levels = ['启蒙', '简单', '进阶', '困难', '大师']
export const stamp = (t: number) =>
  new Date(t).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function verdict(g: ReturnType<typeof replay>, m: Match) {
  if (m.winner) return m.winner === 'draw' ? '和棋' : m.winner === m.side ? '你赢了！' : '对方获胜'
  if (m.resigned) return '已认输'
  if (g.isCheckmate()) return g.turn() === m.side ? '电脑获胜' : '你赢了！'
  if (g.isStalemate()) return xiang ? (g.turn() === m.side ? '困毙负' : '困毙胜') : '逼和'
  if (g.isThreefoldRepetition()) return '三次重复和棋'
  if (g.isDrawByFiftyMoves()) return '50 回合和棋'
  if (g.isDraw()) return '和棋'
  return ''
}
export function exportPGN(m: Match, name: string) {
  const g = replay(DEFAULT_POSITION, m.moves)
  if (g instanceof XGame) {
    const player = color(m.side) + '方　' + name.replace(/[\r\n]/g, ' ')
    const result = verdict(g, m)
    const text = [player, scoreText(g.labels()), result && '结果　' + result].filter(Boolean).join('\n')
    return download('xiangqi-' + m.start + '.txt', text)
  }
  const white = m.side === 'w'
  const res = m.winner
    ? m.winner === 'draw'
      ? '1/2-1/2'
      : m.winner === 'w'
        ? '1-0'
        : '0-1'
    : m.resigned
      ? white
        ? '0-1'
        : '1-0'
      : g.isCheckmate()
        ? g.turn() === 'b'
          ? '1-0'
          : '0-1'
        : g.isDraw()
          ? '1/2-1/2'
          : '*'
  const ai = m.room ? 'Friend' : 'Stockfish 19 Lite (' + levels[m.level] + ')'
  const player = name.replace(/[\\"\n\r]/g, ' ')
  g.setHeader('White', white ? player : ai)
  g.setHeader('Black', white ? ai : player)
  g.setHeader('Event', 'Chess Sprout')
  g.setHeader('Date', new Date(m.start).toISOString().slice(0, 10).replaceAll('-', '.'))
  g.setHeader('Result', res)
  download('chess-sprout-' + m.start + '.pgn', g.pgn())
}
function engine(fen: string, level: number, onMove: (uci: string) => void, error: () => void) {
  if (xiang) {
    const x = new Worker(new URL('./xai.ts', import.meta.url), { type: 'module' })
    x.onmessage = (e) => {
      x.terminate()
      onMove(e.data)
    }
    x.onerror = () => {
      x.terminate()
      error()
    }
    x.postMessage({ fen, level })
    return () => x.terminate()
  }
  const w = new Worker('/engine/stockfish-19-lite-single.js')
  const t = window.setTimeout(fail, 20000)
  function stop() {
    clearTimeout(t)
    w.terminate()
  }
  function fail() {
    stop()
    error()
  }
  w.onerror = fail
  w.onmessage = ({ data }) => {
    if (typeof data !== 'string') return
    if (data === 'uciok') {
      w.postMessage('setoption name Skill Level value ' + [0, 2, 6, 12, 20][level])
      w.postMessage('isready')
    } else if (data === 'readyok') {
      w.postMessage('position fen ' + fen)
      w.postMessage(
        'go depth ' + [2, 4, 7, 10, 14][level] + ' movetime ' + [120, 200, 380, 600, 1250][level],
      )
    } else if (data.startsWith('bestmove ')) {
      stop()
      onMove(data.split(' ')[1])
    }
  }
  w.postMessage('uci')
  return stop
}
export function Matches() {
  const { profile } = useStore()
  const [side, pick] = useState('w')
  const [level, set] = useState(0)
  const games = useMemo(
    () =>
      profile.data.games
        .filter((g) => !!g.x === xiang && !g.record)
        .sort((a, b) => b.time - a.time)
        .map((m) => ({ m, result: verdict(replay(DEFAULT_POSITION, m.moves), m) })),
    [profile.data.games],
  )
  function start() {
    const id = uid(),
      start = Date.now()
    const m: Match = {
      id,
      x: xiang,
      side: side === '?' ? (Math.random() > 0.5 ? 'w' : 'b') : side === 'w' ? 'w' : 'b',
      level,
      start,
      time: start,
      moves: [],
      resigned: false,
    }
    edit({ games: [m, ...profile.data.games] })
    location.hash = 'play/' + id
  }
  return (
    <main className="wrap">
      <div className="row spread">
        <h1>对战大厅</h1>
        <button className="secondary" onClick={() => (location.hash = 'room/' + uid())}>
          <Users />
          好友对战
        </button>
      </div>
      <div className="twocol">
        <section className="panel stack">
          <div className="row">
            <Sticker i={1} />
            <div>
              <h2>人机对战</h2>
              <p>{xiang ? '棋芽象棋引擎' : 'Stockfish 19 Lite'} · 本机运行</p>
            </div>
          </div>
          <b>选择执子</b>
          <div className="row choices">
            {[xiang ? '执红' : '执白', '执黑', '随机'].map((v, i) => (
              <button
                key={v}
                className={side === 'wb?'[i] ? 'selected' : ''}
                onClick={() => pick('wb?'[i])}
              >
                {v}
              </button>
            ))}
          </div>
          <b>对手难度</b>
          <div className="row choices">
            {levels.map((l, i) => (
              <button className={level === i ? 'selected' : ''} key={i} onClick={() => set(i)}>
                {l}
              </button>
            ))}
          </div>
          <button className="primary" onClick={start}>
            <Swords />
            开始对战
          </button>
          <small>每步自动保存，新棋局不会覆盖旧棋局。启蒙对手偶尔会随机落子。</small>
        </section>
        <section className="panel">
          <h2>
            <History />
            我的棋局
          </h2>
          {!games.length && <p className="empty">你的第一盘棋会保存在这里。</p>}
          {games.map(({ m, result }) => (
            <a key={m.id} className="item" href={(m.room ? '#room/' : '#play/') + m.id}>
              <Bot />
              <div>
                <b>
                  {m.room ? '好友' : levels[m.level]} · 执{color(m.side)} · {m.moves.length} 手
                </b>
                <small>
                  {stamp(m.time)}　{result || '进行中'}
                </small>
              </div>
              <span className="push link">
                {result ? '回放' : '续下'}
                <ChevronRight />
              </span>
            </a>
          ))}
        </section>
      </div>
    </main>
  )
}
export function Game({ m }: { m: Match }) {
  const { profile, muted, volume, reverse } = useStore(),
    d = profile.data
  const [flipped, flip] = useState((m.side === 'b') !== reverse)
  const [at, seek] = useState<number | null>(null)
  const [msg, message] = useState('')
  const [tip, hint] = useState<string[]>([])
  const [asking, ask] = useState(false)
  const [failure, fail] = useState(false)
  const index = at === null ? m.moves.length : Math.min(at, m.moves.length)
  const game = useMemo(() => replay(DEFAULT_POSITION, m.moves.slice(0, index)), [m.moves, index])
  const result = verdict(game, m)
  const labels = useMemo(() => {
    const full = replay(DEFAULT_POSITION, m.moves)
    return full instanceof XGame ? full.labels() : m.moves
  }, [m.moves])
  const live = at === null
  const ai = game.turn() !== m.side
  const ready = !ai && !result && live
  const vol = muted ? 0 : volume
  const latest = useRef({ d, vol })
  latest.current = { d, vol }
  function save(moves: string[], resigned = false) {
    const games = latest.current.d.games.map((old) =>
      old.id === m.id ? { ...old, moves, time: Date.now(), resigned } : old,
    )
    edit({ games })
    message('')
    hint([])
    ask(false)
    fail(false)
  }
  function play(san: string) {
    save([...m.moves, san])
    sound(latest.current.vol)
  }
  const key = m.moves.join(' ')
  useEffect(() => {
    if (!live || result || failure || (!ai && !asking)) return
    let timer = 0
    const start = Date.now()
    const stop = engine(
      game.fen(),
      asking ? 3 : m.level,
      (uci) => {
        const moves = game.moves({ verbose: true })
        const move =
          ai && m.level === 0 && Math.random() < 0.42
            ? moves[Math.floor(Math.random() * moves.length)]
            : moves.find((v) => v.lan === uci)
        if (!move) return fail(true)
        if (asking) {
          hint([move.from, move.to])
          message('推荐走法　' + (game instanceof XGame ? game.describe(move.san) : move.san))
          ask(false)
        } else timer = window.setTimeout(() => play(move.san), Math.max(0, 480 - (Date.now() - start)))
      },
      () => {
        fail(true)
        ask(false)
      },
    )
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [key, live, result, ai, asking, failure])
  function review(to: number) {
    seek(to >= m.moves.length ? null : Math.max(0, to))
    ask(false)
    hint([])
    message('')
  }
  const undo =
    live && !result && m.moves.length > (m.side === 'b' ? 1 : 0)
      ? () => save(m.moves.slice(0, ai ? -1 : -2))
      : undefined
  return (
    <main className="wrap">
      <div className="crumb">
        <a href="#play">
          <ArrowLeft />
          我的棋局
        </a>
        {m.moves.length > 0 && (
          <a className="push" href={'#book/' + m.id}>
            打谱猜招
          </a>
        )}
        <span className="push">自动保存 · {m.moves.length} 手</span>
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={key + index + live}
            {...d}
            flipped={flipped}
            game={game}
            disabled={!ready}
            highlight={tip}
            onMove={play}
            onInvalid={() =>
              message(
                xiang
                  ? '这步不能走，请检查落点和将帅是否安全。'
                  : '走法不合法，请检查落点或王是否安全。',
              )
            }
          />
          <Toolbar
            flip={() => flip(!flipped)}
            undo={undo}
            hint={
              ready
                ? () => {
                    fail(false)
                    ask(true)
                  }
                : undefined
            }
          />
        </div>
        <section className="panel coach">
          <h2>
            <Bot />
            {xiang ? '棋芽' : 'Stockfish'} · {levels[m.level]}
          </h2>
          <p>
            {d.name} 执{color(m.side)}　{stamp(m.start)}
          </p>
          <div className="task" role="status">
            <b>
              {!live
                ? '回放 · 第 ' + index + ' 手'
                : result || (game.isCheck() ? '将军！' : '') + (ai ? '电脑思考中…' : '轮到你走')}
            </b>
            {failure ? (
              <button
                onClick={() => {
                  fail(false)
                  if (!ai) ask(true)
                }}
              >
                引擎加载失败，点击重试
              </button>
            ) : asking ? (
              '正在计算提示…'
            ) : (
              msg || (index > 0 && '上一步　' + labels[index - 1])
            )}
          </div>
          <div
            className="history scroll"
            ref={(el) => {
              if (el && live) el.scrollTop = el.scrollHeight
            }}
          >
            {labels.map((s, i) => (
              <button
                key={i}
                className={i === index - 1 ? 'selected' : ''}
                onClick={() => review(i + 1)}
              >
                {i % 2 === 0 ? i / 2 + 1 + '. ' : ''}
                {s}
              </button>
            ))}
          </div>
          <div className="row spread">
            <button aria-label="回到开局" disabled={!index} onClick={() => review(0)}>
              <ChevronsLeft />
            </button>
            <button aria-label="上一步" disabled={!index} onClick={() => review(index - 1)}>
              <ChevronLeft />
            </button>
            <button aria-label="下一步" disabled={live} onClick={() => review(index + 1)}>
              <ChevronRight />
            </button>
            <button aria-label="最新局面" disabled={live} onClick={() => review(m.moves.length)}>
              <ChevronsRight />
            </button>
          </div>
          <div className="row navfoot">
            <button className="secondary" onClick={() => exportPGN(m, d.name)}>
              <Download />
              {xiang ? '导出棋谱' : '导出 PGN'}
            </button>
            {!live ? (
              <button className="primary" onClick={() => review(m.moves.length)}>
                <Play />
                返回最新
              </button>
            ) : result ? (
              <a href="#play" className="primary">
                再来一局
              </a>
            ) : (
              <button
                className="secondary"
                onClick={() => {
                  if (confirm('确认认输并结束这盘棋？')) save(m.moves, true)
                }}
              >
                <Flag />
                认输
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
