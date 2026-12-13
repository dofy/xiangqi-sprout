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
  const [info, say] = useState('正在连接房间…')
  const [text, notice] = useState('')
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
          say('原房间已过期，旧棋谱保留在本机')
          ws.close(4004)
          return
        }
        set(r)
        say('')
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
        if (e.code === 4003) return say('两位棋手都已入座，房间已满')
        if (e.code === 4004) return say('房间已过期')
        say('连接中断，正在重连…')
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
          我的棋局
        </a>
        <span className="push">好友对战</span>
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
              notice('')
            }}
            onInvalid={() => notice('这一步不合法，请重新选点。')}
          />
          <div className="tools">
            <button onClick={() => toggle(!flip)}>
              <RotateCcw />
              翻转
            </button>
            {saved && <button onClick={() => exportPGN(saved, d.name)}>导出棋谱</button>}
          </div>
        </div>
        <div className="panel stack">
          <h2>
            <Users />
            好友对战
          </h2>
          <p>
            {room
              ? '你执' +
                color(room.side) +
                '　·　' +
                (room.online ? '好友在线' : room.joined ? '好友暂时离线' : '等待好友加入')
              : ''}
          </p>
          <b role="status">
            {info ||
              (!live
                ? '回放中'
                : room?.winner
                  ? room.winner === 'draw'
                    ? '和棋'
                    : color(room.winner) + '方获胜'
                  : room?.joined
                    ? myTurn
                      ? '轮到你走'
                      : '等待对方落子'
                    : '请把邀请链接发给好友')}
          </b>
          {!info && !room?.winner && (
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  copy(true)
                } catch {
                  prompt('邀请链接', link)
                }
              }}
            >
              <Copy />
              {copied ? '已复制邀请链接' : '复制邀请链接'}
            </button>
          )}
          <small>
            第一个打开邀请链接的好友会入座。对局自动保存，房间在最后一次更新 30
            天后过期。请勿公开邀请链接。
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
              上一步
            </button>
            <button
              disabled={live}
              onClick={() => seek(cursor! + 1 >= moves.length ? null : cursor! + 1)}
            >
              下一步
            </button>
            <button disabled={live} onClick={() => seek(null)}>
              最新
            </button>
          </div>
          {room?.joined && !room.winner && (
            <button
              disabled={!live || !!info}
              onClick={() => {
                if (confirm('确认认输？')) send({ resign: true })
              }}
            >
              <Flag />
              认输
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
