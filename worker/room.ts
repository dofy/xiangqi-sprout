import { DurableObject } from 'cloudflare:workers'
import { Chess } from 'chess.js'
import { XGame } from '../src/xgame'
import { xiang } from '../src/variant'
type Room = { seats: string[]; moves: string[]; winner: string; start: number }
export class ChessRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, game TEXT NOT NULL)')
  }
  fetch() {
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    return new Response(null, { status: 101, webSocket: pair[0] })
  }
  read() {
    const row = this.ctx.storage.sql
      .exec<{ game: string }>('SELECT game FROM state WHERE id=1')
      .toArray()[0]
    return row ? (JSON.parse(row.game) as Room) : undefined
  }
  save(room: Room) {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO state VALUES (1,?)', JSON.stringify(room))
    this.ctx.waitUntil(this.ctx.storage.setAlarm(Date.now() + 30 * 86400000))
  }
  broadcast(room: Room, skip?: WebSocket) {
    const sockets = this.ctx.getWebSockets().filter((w) => w !== skip && w.readyState === 1)
    for (const w of sockets) {
      const seat = w.deserializeAttachment()?.seat
      if (seat === undefined) continue
      w.send(
        JSON.stringify({
          side: seat === 0 ? 'w' : 'b',
          start: room.start,
          moves: room.moves,
          winner: room.winner,
          joined: room.seats.length === 2,
          online: sockets.some((t) => t.deserializeAttachment()?.seat === 1 - seat),
        }),
      )
    }
  }
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 256) return ws.close(1008, 'invalid')
    let cmd
    try {
      cmd = JSON.parse(message)
    } catch {
      return ws.close(1008, 'invalid')
    }
    const attached = ws.deserializeAttachment()
    let r = this.read()
    if (!attached) {
      if (typeof cmd?.seat !== 'string' || !/^[0-9a-f]{64}$/.test(cmd.seat))
        return ws.close(1008, 'invalid')
      r ??= { seats: [], moves: [], winner: '', start: Date.now() }
      let seat = r.seats.indexOf(cmd.seat)
      if (seat === -1) {
        if (r.seats.length >= 2) return ws.close(4003, 'full')
        seat = r.seats.push(cmd.seat) - 1
        this.save(r)
      }
      ws.serializeAttachment({ seat })
      this.broadcast(r)
      return
    }
    if (!r || r.winner || r.seats.length < 2) return
    if (cmd?.resign === true) r.winner = attached.seat ? 'w' : 'b'
    else {
      if (
        r.moves.length % 2 !== attached.seat ||
        cmd?.ply !== r.moves.length ||
        typeof cmd?.move !== 'string' ||
        cmd.move.length > 12
      )
        return
      try {
        const g = xiang ? new XGame() : new Chess()
        // Load the latest verified state once; subsequent messages advance it incrementally.
        if (!this.game || this.game.history().length !== r.moves.length) {
          for (const s of r.moves) g.move(s)
          this.game = g
        }
        const board = this.game
        if (!board.moves({ verbose: true }).some((m) => m.san === cmd.move)) return
        board.move(cmd.move)
        r.moves.push(cmd.move)
        if (board.isCheckmate() || (xiang && board.isStalemate()))
          r.winner = board.turn() === 'w' ? 'b' : 'w'
        else if (board.isDraw() || r.moves.length >= 3000) r.winner = 'draw'
      } catch {
        this.game = undefined
        return
      }
    }
    this.save(r)
    this.broadcast(r)
  }
  private game?: Chess | XGame
  webSocketClose(ws: WebSocket) {
    const r = this.read()
    if (r) this.broadcast(r, ws)
  }
  async alarm() {
    for (const s of this.ctx.getWebSockets()) s.close(4004, 'expired')
    await this.ctx.storage.deleteAll()
  }
}
