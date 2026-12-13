import { moveEffect, resultEffect } from './effects'
import { sound } from './audio'
import { ConfirmButton, ShareButton } from './ui/Actions'
import { useNotice } from './useNotice'
import { tr } from './language.ts'
import { useEffect, useState, useRef, useMemo } from 'react'
import {
  ArrowLeft,
  Copy,
  Flag,
  Users,
  RotateCcw,
  Eye,
  MonitorSmartphone,
  LogIn,
  UserRound,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  SkipForward,
} from 'lucide-react'
import { replay, startFen } from './course'
import { Board, color } from './Board'
import { edit, useStore } from './store'
import { xiang } from './variant'
import { XGame, moveNumber } from './xgame'
import { GameExport } from './Match'
import { Avatar } from './Settings'
import { pendingRoom, roomCreated } from './roomDraft'
import { roomVersion, type RoomUpdate, type SeatedPlayer } from './room'
import { PlayFromHere } from './GameSetup'
import './friend.css'

function Presence({ player }: { player: SeatedPlayer }) {
  const since = player.offlineAt
  const [, tick] = useState(0)
  useEffect(() => {
    if (!since) return
    const interval = window.setInterval(() => tick((n) => n + 1), 15000)
    return () => window.clearInterval(interval)
  }, [since])
  const minutes = Math.floor((Date.now() - (since || 0)) / 60000)
  const elapsed =
    minutes < 60
      ? tr(minutes + ' 分钟', minutes + 'm')
      : minutes < 1440
        ? tr(Math.floor(minutes / 60) + ' 小时', Math.floor(minutes / 60) + 'h')
        : tr(Math.floor(minutes / 1440) + ' 天', Math.floor(minutes / 1440) + 'd')
  return (
    <small className={'presence' + (player.online ? ' online' : '')}>
      {player.online
        ? tr('在线', 'Online')
        : !since
          ? tr('离线', 'Offline')
          : minutes < 1
            ? tr('刚刚离线', 'Just left')
            : tr('已离线 ' + elapsed, 'Offline ' + elapsed)}
    </small>
  )
}

function Roster({ room }: { room: RoomUpdate }) {
  return (
    <div className="room-roster">
      {(['w', 'b'] as const).map((side, i) => {
        const player = room.players[i]
        const p = player?.profile
        return (
          <div className="room-seat" key={side}>
            {p ? (
              <Avatar i={p.avatar} color={p.avatarColor} />
            ) : (
              <span className="seat-placeholder">
                <UserRound />
              </span>
            )}
            <div>
              <strong>
                <bdi>
                  {p?.name ||
                    (player ? color(side) + tr('方棋手', ' player') : tr('等待好友入座', 'Open seat'))}
                </bdi>
              </strong>
              <small>
                {color(side)}
                {tr('方', '')}
                {room.side === side && tr(' · 我', ' · You')}
                {p &&
                  (p.member ? (
                    <>
                      <CircleCheck />
                      {tr('已登录', 'Signed in')}
                    </>
                  ) : (
                    tr(' · 游客', ' · Guest')
                  ))}
              </small>
            </div>
            {player && <Presence player={player} />}
          </div>
        )
      })}
    </div>
  )
}

type Props = { id: string; mode: 'room' | 'watch' | 'resume'; showAccount: () => void }
export function Friend({ id, mode, showAccount }: Props) {
  const { profile, reverse, account } = useStore()
  const d = profile.data
  const latest = useRef({ d })
  latest.current = { d }
  const saved = d.games.find((g) => g.id === id && g.room)
  const roomPlayer = saved?.roomPlayer ?? d.player
  const [room, setRoom] = useState<RoomUpdate>()
  const [flip, toggle] = useState(reverse)
  const [info, say] = useNotice(() => tr('正在连接房间…', 'Connecting…'))
  const [text, notice] = useNotice()
  const client = useRef<WebSocket | null>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  function seek(to: number | null) {
    if (to !== cursor) sound((to ?? moves.length) < (cursor ?? moves.length) ? 'undo' : 'move')
    setCursor(to)
  }
  const watching = mode === 'watch'
  const accountRef = account?.ref ?? profile.key
  useEffect(() => {
    let alive = true,
      timer = 0,
      retry = 2800
    const expired = () =>
      tr(
        '房间已过期，已保存的棋谱仍可回看。',
        'Room expired. Saved games are still available for study.',
      )
    say(() => tr('正在连接房间…', 'Connecting…'))
    async function connect() {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(roomPlayer + id))
      if (!alive) return
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') +
          location.host +
          (watching ? '/api/watch/' : '/api/room/') +
          id,
      )
      client.current = ws
      ws.onopen = () => {
        if (!alive) return
        const { name, avatar, avatarColor, games } = latest.current.d
        const draft = mode === 'room' ? pendingRoom(id) : undefined
        ws.send(
          JSON.stringify(
            watching
              ? { v: roomVersion }
              : {
                  v: roomVersion,
                  create: !!draft,
                  setup: draft?.setup,
                  seat: Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join(
                    '',
                  ),
                  account: accountRef,
                  profile: accountRef ? undefined : { name, avatar, avatarColor },
                  resume: mode === 'resume',
                  start: games.find((g) => g.room && g.id === id)?.start,
                },
          ),
        )
      }
      ws.onmessage = (e) => {
        if (!alive) return
        const r = JSON.parse(e.data) as RoomUpdate
        const { d } = latest.current
        const old = d.games.find((m) => m.id === id)
        const setup = pendingRoom(id)?.setup
        if (setup && (r.fen !== setup.fen || r.side !== setup.side)) {
          ws.close(4006)
          return
        }
        roomCreated(id)
        if (old && (old.start !== r.start || old.fen !== r.fen)) {
          say(expired)
          ws.close(4004)
          return
        }
        retry = 2800
        setRoom(r)
        say()
        if (!r.side) return
        if (old && r.winner && !old.winner) sound(resultEffect(r.winner, r.side))
        else if (old && r.moves.length === old.moves.length + 1) {
          const before = replay(r.fen ?? startFen, r.moves.slice(0, -1))
          sound(moveEffect(before, r.moves[old.moves.length], r.side))
        }
        if (old && r.moves.length === old.moves.length && r.winner === (old.winner ?? '')) return
        const match = {
          id,
          room: true,
          ...(r.fen ? { fen: r.fen } : {}),
          roomPlayer,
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
        if (e.code === 4001)
          return say(() => tr('登录状态已变，请刷新后重新进入。', 'Session changed. Refresh to rejoin.'))
        if (e.code === 4003 || e.code === 1008)
          return say(() => tr('请刷新页面后重试。', 'Refresh to try again.'))
        if (e.code === 4004) return say(expired)
        if (e.code === 4005)
          return say(() =>
            tr(
              '这个局面无法创建房间，请回到棋谱重新选择。',
              'This position cannot start a room. Go back and choose another move.',
            ),
          )
        if (e.code === 4006)
          return say(() =>
            tr('请刷新页面后重新打开邀请链接。', 'Refresh this page and reopen the invite.'),
          )
        say(() => tr('连接中断，正在重连…', 'Disconnected. Reconnecting…'))
        timer = window.setTimeout(connect, retry)
        retry = Math.min(retry * 2, 30000)
      }
    }
    void connect()
    return () => {
      alive = false
      window.clearTimeout(timer)
      client.current?.close()
    }
  }, [id, roomPlayer, mode, watching, accountRef, d.name, d.avatar, d.avatarColor, say])
  const moves = room?.moves || saved?.moves || []
  const draft = pendingRoom(id)?.setup
  const initial = room?.fen ?? saved?.fen ?? draft?.fen
  const perspective = room ? room.side : (saved?.side ?? draft?.side)
  const fen = initial ?? startFen
  const blackFirst = fen.includes(' b ')
  const fullmove = Number(fen.split(' ')[5]) || 1
  const game = useMemo(() => replay(fen, moves.slice(0, cursor ?? moves.length)), [fen, moves, cursor])
  const live = cursor === null
  const myTurn = room?.side === game.turn()
  const ready = live && !info && room?.joined && room.control && myTurn && !room.winner
  const spectator = watching || room?.side === null
  const secondary = room?.side && !room.control && !room.winner
  const opponent = room?.players[room.side === 'w' ? 1 : 0]
  const resume = room?.joined && !opponent?.online
  const line = game instanceof XGame ? game.labels() : game.history()
  const send = (cmd: object) => {
    if (!info && room?.side && client.current?.readyState === 1) client.current.send(JSON.stringify(cmd))
  }
  const status =
    info ||
    (!live
      ? tr('回放中', 'Replaying') + ' · ' + cursor + ' / ' + moves.length
      : room?.winner
        ? room.winner === 'draw'
          ? tr('和棋', 'Draw')
          : color(room.winner) + tr('方获胜', ' wins')
        : secondary
          ? tr('当前设备只读', 'This device is read-only')
          : !room?.joined
            ? tr('等待好友加入', 'Waiting for a friend')
            : spectator
              ? tr('轮到' + color(game.turn()) + '方走', color(game.turn()) + ' to move')
              : myTurn
                ? tr('轮到你走', 'Your turn')
                : tr('等待对方落子', 'Waiting for opponent'))
  return (
    <main className="wrap">
      <div className="crumb">
        <a href="#play">
          <ArrowLeft />
          {tr('我的棋局', 'My games')}
        </a>
        <span className="push">
          {spectator ? tr('观战', 'Spectating') : tr('好友对战', 'Play a friend')}
        </span>
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={moves.length + ':' + cursor + ':' + room?.control}
            game={game}
            {...d}
            flipped={(perspective === 'b') !== flip}
            disabled={!ready}
            onMove={(move) => {
              if (ready) send({ move, ply: moves.length })
              notice()
            }}
            onInvalid={() => {
              sound('wrong')
              notice(() =>
                tr('这一步不合法，请重新选点。', 'Illegal move. Choose a different destination.'),
              )
            }}
          />
          <div className="tools">
            <button
              onClick={() => {
                sound('flip')
                toggle(!flip)
              }}
            >
              <RotateCcw />
              {tr('翻转', 'Flip')}
            </button>
            {saved && !spectator && <GameExport position={game.fen()} m={saved} name={d.name} />}
          </div>
        </div>
        <div className="panel stack room-panel">
          <div className="row spread">
            <h2>
              {spectator ? (
                <>
                  <Eye />
                  {tr('观战模式', 'Spectating')}
                </>
              ) : (
                <>
                  <Users />
                  {tr('好友对战', 'Play a friend')}
                </>
              )}
            </h2>
            {room && (
              <small className="room-count">
                <Eye />
                {tr(
                  room.spectators + ' 人观战',
                  room.spectators + (room.spectators === 1 ? ' viewer' : ' viewers'),
                )}
              </small>
            )}
          </div>
          {initial && (
            <small>
              {tr('局面续弈 · 第 ', 'From position · Move ')}
              {fullmove}
              {tr(' 回合 · ', ' · ')}
              {color(blackFirst ? 'b' : 'w')}
              {tr('方先走', ' first')}
            </small>
          )}
          {room && <Roster room={room} />}
          <b role="status" className="room-status">
            {status}
          </b>
          {text && ready && <small>{text}</small>}
          {room && !info && (
            <>
              {secondary && (
                <ConfirmButton
                  className="primary"
                  label={tr('在此设备接管', 'Take control here')}
                  message={tr(
                    '接管后，其他设备只能观看和回放这盘棋。',
                    'Other devices will switch to read-only mode for this game.',
                  )}
                  onConfirm={() => {
                    send({ takeover: true })
                    seek(null)
                  }}
                >
                  <MonitorSmartphone />
                </ConfirmButton>
              )}
              {spectator && (
                <small>
                  {mode === 'resume'
                    ? tr(
                        '双方座位已保留。请用原浏览器或登录原账号续局。',
                        'Seats are reserved. Use your original browser or sign in to the same account.',
                      )
                    : tr(
                        '可实时观看和回放。观战不会占用棋手座位。',
                        'Watch live or replay moves without taking a seat.',
                      )}
                </small>
              )}
              {spectator && !watching && !account && !room.winner && (
                <button className="link" onClick={showAccount}>
                  <LogIn />
                  {tr('登录原账号续局', 'Sign in to resume')}
                </button>
              )}
              <div className="room-links">
                {!spectator && !room.winner && (!room.joined || resume) && (
                  <ShareButton
                    key={resume ? 'resume' : 'invite'}
                    className="primary"
                    link={location.origin + (resume ? '/#resume/' : '/#room/') + id}
                    label={
                      resume ? tr('复制续局链接', 'Copy resume link') : tr('复制邀请链接', 'Copy invite')
                    }
                    copied={
                      resume
                        ? tr('已复制续局链接', 'Resume link copied')
                        : tr('已复制邀请链接', 'Invite copied')
                    }
                    title={resume ? tr('续局链接', 'Resume link') : tr('邀请链接', 'Invite link')}
                  >
                    <Copy />
                  </ShareButton>
                )}
                <ShareButton
                  className="secondary"
                  link={location.origin + '/#watch/' + room.watchId}
                  label={tr('复制观战链接', 'Copy viewer link')}
                  copied={tr('已复制观战链接', 'Viewer link copied')}
                  title={tr('观战链接', 'Viewer link')}
                >
                  <Eye />
                </ShareButton>
              </div>
              {!spectator && !room.winner && !room.joined && (
                <small>
                  {tr(
                    '邀请链接只发给对手，先打开的好友会入座。旁观请发观战链接。',
                    'Keep the invite private. The first friend to open it takes the seat. Send viewers the separate link.',
                  )}
                </small>
              )}
              {!spectator && !room.winner && resume && (
                <small>
                  {opponent?.profile?.member
                    ? tr(
                        '把续局链接发给好友。登录原 Yahaha 账号后，换设备也能继续。',
                        'Send this to your friend. They can resume on any device with the same Yahaha account.',
                      )
                    : tr(
                        '把续局链接发给好友。游客需用原设备的原浏览器打开。',
                        'Send this to your friend. Guests need the same browser on the original device.',
                      )}
                </small>
              )}
              {!spectator && !account && !room.winner && (
                <div className="room-guest">
                  <small>
                    {tr(
                      '游客座位保存在此浏览器，清除数据后会丢失。登录并同步后可跨设备续局。',
                      'Clearing this browser’s data loses your guest seat. Sign in and sync to resume on other devices.',
                    )}
                  </small>
                  <button className="link" onClick={showAccount}>
                    <LogIn />
                    {tr('登录', 'Sign in')}
                  </button>
                </div>
              )}
            </>
          )}
          {moves.length > 0 && (
            <>
              {line.length > 0 && (
                <div className="history scroll">
                  {line.map((m, i) => (
                    <button key={i} onClick={() => seek(i + 1 === moves.length ? null : i + 1)}>
                      {moveNumber(i, blackFirst, fullmove)}
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <div className="row spread room-replay">
                <button disabled={line.length === 0} onClick={() => seek(line.length - 1)}>
                  <ChevronLeft />
                  {tr('上一步', 'Previous')}
                </button>
                <button
                  disabled={live}
                  onClick={() => seek(cursor! + 1 >= moves.length ? null : cursor! + 1)}
                >
                  {tr('下一步', 'Next')}
                  <ChevronRight />
                </button>
                <button disabled={live} onClick={() => seek(null)}>
                  <SkipForward />
                  {tr('最新', 'Latest')}
                </button>
              </div>
            </>
          )}
          {room && !spectator && (!live || room.winner) && <PlayFromHere game={game} friendOnly />}
          {room?.joined && room.control && !room.winner && (
            <ConfirmButton
              disabled={!live || !!info}
              label={tr('认输', 'Resign')}
              message={tr('确认认输？', 'Resign this game?')}
              onConfirm={() => send({ resign: true })}
            >
              <Flag />
            </ConfirmButton>
          )}
          <small className="room-expiry">
            {tr(
              '连续 30 天无人入座、走棋或认输，房间将过期。',
              'New seats, moves and resignations reset the 30-day room timer.',
            )}
          </small>
        </div>
      </div>
    </main>
  )
}
