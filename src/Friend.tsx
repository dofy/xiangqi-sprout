import { useNotice } from './useNotice'
import { tr } from './language.ts'
import { useEffect, useState, useRef } from 'react'
import { ArrowLeft, Copy, Flag, Users, RotateCcw } from 'lucide-react'
import { replay, startFen } from './course'
import { Board, color, sound } from './Board'
import { edit, useStore } from './store'
import { xiang } from './variant'
import { XGame } from './xgame'
import { exportPGN } from './Match'
type Update = {
  side: 'w' | 'b'
  moves: string[]
  winner: string
  joined: boolean
  online: boolean
  start: number
}
export function Friend({ id }: { id: string }) {
  const { profile, reverse, volume, muted } = useStore()
  const d = profile.data
  const latest = useRef({ d, volume, muted })
  latest.current = { d, volume, muted }
  const saved = d.games.find((g) => g.id === id && g.room)
  const [room, set] = useState<Update>()
  const [flip, toggle] = useState(reverse)
  const [info, say] = useNotice(() => tr('正在连接房间…', 'Connecting…'))
  const [text, notice] = useNotice()
  const [copied, copy] = useState(false)
  const client = useRef<WebSocket | null>(null)
  const [cursor, seek] = useState<number | null>(null)
  useEffect(() => {
    let alive = true,
      timer = 0
    async function connect() {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(d.player + id))
      if (!alive) return
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/room/' + id,
      )
      client.current = ws
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            seat: Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join(''),
          }),
        )
      ws.onmessage = (e) => {
        if (!alive) return
        const r = JSON.parse(e.data) as Update
        const { d, volume, muted } = latest.current
        const old = d.games.find((m) => m.id === id)
        if (old && old.start !== r.start) {
          say(() =>
            tr('原房间已过期，旧棋谱保留在本机', 'Room expired. The record is saved on this device.'),
          )
          ws.close(4004)
          return
        }
        set(r)
        say()
        if (old && r.moves.length > old.moves.length)
          sound(muted ? 0 : volume, r.winner ? 'win' : 'move')
        if (old && r.moves.length === old.moves.length && r.winner === old.winner) return
        const match = {
          id,
          room: true,
          x: xiang,
          side: r.side,
          level: 0,
          moves: r.moves,
          start: r.start,
          winner: r.winner,
          resigned: false,
          time: Date.now(),
        }
        edit({ games: [match, ...d.games.filter((m) => m.id !== id)] })
      }
      ws.onclose = (e) => {
        if (!alive) return
        if (e.code === 4003) return say(() => tr('两位棋手都已入座，房间已满', 'Both seats are taken.'))
        if (e.code === 4004) return say(() => tr('房间已过期', 'Room expired.'))
        say(() => tr('连接中断，正在重连…', 'Disconnected. Reconnecting…'))
        timer = window.setTimeout(connect, 2800)
      }
    }
    void connect()
    return () => {
      alive = false
      window.clearTimeout(timer)
      client.current?.close()
    }
  }, [id, d.player])
  const moves = room?.moves || saved?.moves || []
  const game = replay(startFen, moves.slice(0, cursor ?? moves.length))
  const live = cursor === null
  const myTurn = room?.side === game.turn()
  const ready = live && !info && room?.joined && myTurn && !room.winner
  const link = location.origin + '/#room/' + id
  const line = game instanceof XGame ? game.labels() : game.history()
  const send = (cmd: object) => {
    if (client.current?.readyState === 1) client.current.send(JSON.stringify(cmd))
  }
  return (
    <main className="wrap">
      <div className="crumb">
        <a href="#play">
          <ArrowLeft />
          {tr('我的棋局', 'My games')}
        </a>
        <span className="push">{tr('好友对战', 'Play a friend')}</span>
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={moves.length + ':' + cursor}
            game={game}
            {...d}
            flipped={(room?.side === 'b') !== flip}
            disabled={!ready}
            onMove={(move) => {
              send({ move, ply: moves.length })
              notice()
            }}
            onInvalid={() =>
              notice(() =>
                tr('这一步不合法，请重新选点。', 'Illegal move. Choose a different destination.'),
              )
            }
          />
          <div className="tools">
            <button onClick={() => toggle(!flip)}>
              <RotateCcw />
              {tr('翻转', 'Flip')}
            </button>
            {saved && (
              <button onClick={() => exportPGN(saved, d.name)}>{tr('导出棋谱', 'Export game')}</button>
            )}
          </div>
        </div>
        <div className="panel stack">
          <h2>
            <Users />
            {tr('好友对战', 'Play a friend')}
          </h2>
          <p>
            {room
              ? tr('你执', 'You play ') +
                color(room.side) +
                '　·　' +
                (room.online
                  ? tr('好友在线', 'Friend online')
                  : room.joined
                    ? tr('好友暂时离线', 'Friend offline')
                    : tr('等待好友加入', 'Waiting for a friend'))
              : ''}
          </p>
          <b role="status">
            {info ||
              (!live
                ? tr('回放中', 'Replaying')
                : room?.winner
                  ? room.winner === 'draw'
                    ? tr('和棋', 'Draw')
                    : color(room.winner) + tr('方获胜', ' wins')
                  : room?.joined
                    ? myTurn
                      ? tr('轮到你走', 'Your turn')
                      : tr('等待对方落子', 'Waiting for opponent')
                    : tr('请把邀请链接发给好友', 'Send the invite link to a friend.'))}
          </b>
          {!info && !room?.winner && (
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  copy(true)
                } catch {
                  prompt(tr('邀请链接', 'Invite link'), link)
                }
              }}
            >
              <Copy />
              {copied ? tr('已复制邀请链接', 'Invite copied') : tr('复制邀请链接', 'Copy invite')}
            </button>
          )}
          <small>
            {tr(
              '第一个打开邀请链接的好友会入座。对局自动保存，房间在最后一次更新 30\n            天后过期。请勿公开邀请链接。',
              'The first friend to open the link takes the other seat. Games save automatically. Rooms expire after 30 days without an update. Keep the link private.',
            )}
          </small>
          {text && <small>{text}</small>}
          <div className="history scroll">
            {line.map((m, i) => (
              <span key={i}>
                {xiang && i % 2 === 0 ? i / 2 + 1 + '. ' : ''}
                {m}
              </span>
            ))}
          </div>
          <div className="row spread">
            <button disabled={line.length === 0} onClick={() => seek(line.length - 1)}>
              {tr('上一步', 'Previous')}
            </button>
            <button
              disabled={live}
              onClick={() => seek(cursor! + 1 >= moves.length ? null : cursor! + 1)}
            >
              {tr('下一步', 'Next')}
            </button>
            <button disabled={live} onClick={() => seek(null)}>
              {tr('最新', 'Latest')}
            </button>
          </div>
          {room?.joined && !room.winner && (
            <button
              disabled={!live || !!info}
              onClick={() => {
                if (confirm(tr('确认认输？', 'Resign this game?'))) send({ resign: true })
              }}
            >
              <Flag />
              {tr('认输', 'Resign')}
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
