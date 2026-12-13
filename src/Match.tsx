import { moveEffect } from './effects'
import { sound } from './audio'
import { ConfirmButton } from './ui/Actions'
import { useNotice } from './useNotice'
import { tr } from './language.ts'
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
import { XGame } from './xgame'
import { currentNotation } from './notation'
import { ScoreExport } from './ScoreControls'
import { startFen as DEFAULT_POSITION } from './course'
import { Board, Toolbar, color } from './Board'
import { download, edit, useStore } from './store'
import { uid, type Match } from './model'
import { replay } from './course'
import { Sticker } from './Art'
const levels = () => [
  tr('启蒙', 'Starter'),
  tr('简单', 'Easy'),
  tr('进阶', 'Medium'),
  tr('困难', 'Hard'),
  tr('大师', 'Master'),
]
export const stamp = (t: number) =>
  new Date(t).toLocaleString(tr('zh-CN', 'en-US'), {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function verdict(g: ReturnType<typeof replay>, m: Match) {
  if (m.winner)
    return m.winner === 'draw'
      ? tr('和棋', 'Draw')
      : m.winner === m.side
        ? tr('你赢了！', 'You won!')
        : tr('对方获胜', 'Opponent wins')
  if (m.resigned) return tr('已认输', 'Resigned')
  if (g.isCheckmate())
    return g.turn() === m.side ? tr('电脑获胜', 'Computer wins') : tr('你赢了！', 'You won!')
  if (g.isStalemate())
    return xiang
      ? g.turn() === m.side
        ? tr('困毙负', 'Loss by stalemate')
        : tr('困毙胜', 'Win by stalemate')
      : tr('逼和', 'Stalemate')
  if (g.isThreefoldRepetition()) return tr('三次重复和棋', 'Draw by repetition')
  if (g.isDrawByFiftyMoves()) return tr('50 回合和棋', '50-move draw')
  if (g.isDraw()) return tr('和棋', 'Draw')
  return ''
}
export function GameExport({
  m,
  name,
  className,
  position,
}: {
  position: string
  m: Match
  name: string
  className?: string
}) {
  const g = useMemo(() => replay(m.fen ?? DEFAULT_POSITION, m.moves), [m.fen, m.moves])
  if (g instanceof XGame)
    return (
      <ScoreExport
        className={className}
        record={m}
        position={position}
        meta={{ player: name, side: m.side, result: verdict(g, m) }}
      />
    )
  return (
    <button className={className} onClick={() => exportPGN(m, name)}>
      <Download />
      {tr('导出 PGN', 'Export PGN')}
    </button>
  )
}
function exportPGN(m: Match, name: string) {
  const g = replay(DEFAULT_POSITION, m.moves)
  if (g instanceof XGame) return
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
  const ai = m.room ? 'Friend' : 'Stockfish 19 Lite (' + levels()[m.level] + ')'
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
        <h1>{tr('对战大厅', 'Play')}</h1>
        <button className="secondary" onClick={() => (location.hash = 'room/' + uid())}>
          <Users />
          {tr('好友对战', 'Play a friend')}
        </button>
      </div>
      <div className="twocol">
        <section className="panel stack">
          <div className="row">
            <Sticker i={1} />
            <div>
              <h2>{tr('人机对战', 'Play the computer')}</h2>
              <p>
                {xiang ? tr('棋芽象棋引擎', 'Sprout Xiangqi engine') : 'Stockfish 19 Lite'}{' '}
                {tr('· 本机运行', '· On this device')}
              </p>
            </div>
          </div>
          <b>{tr('选择执子', 'Choose a side')}</b>
          <div className="row choices">
            {[
              xiang ? tr('执红', 'Red') : tr('执白', 'White'),
              tr('执黑', 'Black'),
              tr('随机', 'Random'),
            ].map((v, i) => (
              <button
                key={v}
                className={side === 'wb?'[i] ? 'selected' : ''}
                onClick={() => pick('wb?'[i])}
              >
                {v}
              </button>
            ))}
          </div>
          <b>{tr('对手难度', 'Difficulty')}</b>
          <div className="row choices">
            {levels().map((l, i) => (
              <button className={level === i ? 'selected' : ''} key={i} onClick={() => set(i)}>
                {l}
              </button>
            ))}
          </div>
          <button className="primary" onClick={start}>
            <Swords />
            {tr('开始对战', 'Start game')}
          </button>
          <small>
            {tr(
              '每步自动保存，新棋局不会覆盖旧棋局。启蒙对手偶尔会随机落子。',
              'Every move is saved. New games keep your past games intact. The starter level sometimes plays a random move.',
            )}
          </small>
        </section>
        <section className="panel">
          <h2>
            <History />
            {tr('我的棋局', 'My games')}
          </h2>
          {!games.length && (
            <p className="empty">
              {tr('你的第一盘棋会保存在这里。', 'Your first game will appear here.')}
            </p>
          )}
          {games.map(({ m, result }) => (
            <a key={m.id} className="item" href={(m.room ? '#room/' : '#play/') + m.id}>
              <Bot />
              <div>
                <b>
                  {m.room ? tr('好友', 'Friend') : levels()[m.level]} {tr('· 执', ' · ')}
                  {color(m.side)} · {m.moves.length} {tr('手', m.moves.length === 1 ? 'move' : 'moves')}
                </b>
                <small>
                  {stamp(m.time)}　{result || tr('进行中', 'In progress')}
                </small>
              </div>
              <span className="push link row game-action">
                {result ? tr('回放', 'Replay') : tr('续下', 'Resume')}
                <ChevronRight aria-hidden="true" />
              </span>
            </a>
          ))}
        </section>
      </div>
    </main>
  )
}
export function Game({ m }: { m: Match }) {
  const { profile, reverse } = useStore(),
    d = profile.data
  const [flipped, flip] = useState((m.side === 'b') !== reverse)
  const [at, seek] = useState<number | null>(null)
  const [msg, message] = useNotice()
  const [tip, hint] = useState<string[]>([])
  const [asking, ask] = useState(false)
  const [failure, fail] = useState(false)
  const index = at === null ? m.moves.length : Math.min(at, m.moves.length)
  const game = useMemo(() => replay(DEFAULT_POSITION, m.moves.slice(0, index)), [m.moves, index])
  const result = verdict(game, m)
  const format = currentNotation()
  const labels = useMemo(() => {
    const full = replay(DEFAULT_POSITION, m.moves)
    return full instanceof XGame ? full.labels(format) : m.moves
  }, [m.moves, format])
  const live = at === null
  const ai = game.turn() !== m.side
  const ready = !ai && !result && live
  const latest = useRef({ d })
  latest.current = { d }
  function save(moves: string[], resigned = false) {
    const games = latest.current.d.games.map((old) =>
      old.id === m.id ? { ...old, moves, time: Date.now(), resigned } : old,
    )
    edit({ games })
    message()
    hint([])
    ask(false)
    fail(false)
  }
  function play(san: string) {
    const moves = [...m.moves, san]
    sound(moveEffect(game, san, m.side, replay(DEFAULT_POSITION, moves)))
    save(moves)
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
          message(
            () =>
              tr('推荐走法　', 'Suggested move · ') +
              (game instanceof XGame ? game.describe(move.san) : move.san),
          )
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
    if (to !== index) sound(to < index ? 'undo' : 'move')
    seek(to >= m.moves.length ? null : Math.max(0, to))
    ask(false)
    hint([])
    message()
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
          {tr('我的棋局', 'My games')}
        </a>
        {m.moves.length > 0 && (
          <a className="push" href={'#book/' + m.id}>
            {tr('打谱猜招', 'Study game')}
          </a>
        )}
        <span className="push">
          {tr('自动保存 ·', 'Autosaved · ')} {m.moves.length}{' '}
          {tr('手', m.moves.length === 1 ? 'move' : 'moves')}
        </span>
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
            onInvalid={() => {
              sound('wrong')
              message(() =>
                xiang
                  ? tr(
                      '这步不能走，请检查落点和将帅是否安全。',
                      'Illegal move. Check the destination and your general’s safety.',
                    )
                  : tr(
                      '走法不合法，请检查落点或王是否安全。',
                      'Illegal move. Check the square and your king’s safety.',
                    ),
              )
            }}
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
            {xiang ? tr('棋芽', 'Sprout') : 'Stockfish'} · {levels()[m.level]}
          </h2>
          <p>
            {d.name} {tr('执', ' · ')}
            {color(m.side)}　{stamp(m.start)}
          </p>
          <div className="task" role="status">
            <b>
              {!live
                ? tr('回放 · 第 ', 'Replay · Move ') + index + tr(' 手', '')
                : result ||
                  (game.isCheck() ? tr('将军！', 'Check!') : '') +
                    (ai ? tr('电脑思考中…', 'Computer thinking…') : tr('轮到你走', 'Your turn'))}
            </b>
            {failure ? (
              <button
                onClick={() => {
                  fail(false)
                  if (!ai) ask(true)
                }}
              >
                {tr('引擎加载失败，点击重试', 'Engine failed to load. Retry')}
              </button>
            ) : asking ? (
              tr('正在计算提示…', 'Finding a hint…')
            ) : (
              msg || (index > 0 && tr('上一步　', 'Last move · ') + labels[index - 1])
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
            <button
              aria-label={tr('回到开局', 'First move')}
              disabled={!index}
              onClick={() => review(0)}
            >
              <ChevronsLeft />
            </button>
            <button
              aria-label={tr('上一步', 'Previous')}
              disabled={!index}
              onClick={() => review(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button aria-label={tr('下一步', 'Next')} disabled={live} onClick={() => review(index + 1)}>
              <ChevronRight />
            </button>
            <button
              aria-label={tr('最新局面', 'Latest position')}
              disabled={live}
              onClick={() => review(m.moves.length)}
            >
              <ChevronsRight />
            </button>
          </div>
          <div className="row navfoot">
            <GameExport position={game.fen()} className="secondary" m={m} name={d.name} />
            {!live ? (
              <button className="primary" onClick={() => review(m.moves.length)}>
                <Play />
                {tr('返回最新', 'Back to live game')}
              </button>
            ) : result ? (
              <a href="#play" className="primary">
                {tr('再来一局', 'Play again')}
              </a>
            ) : (
              <ConfirmButton
                className="secondary"
                label={tr('认输', 'Resign')}
                message={tr('确认认输并结束这盘棋？', 'Resign and end this game?')}
                onConfirm={() => {
                  sound('loss')
                  save(m.moves, true)
                }}
              >
                <Flag />
              </ConfirmButton>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
