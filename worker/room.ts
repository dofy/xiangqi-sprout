import { DurableObject } from 'cloudflare:workers'
import { Table, type Room } from './table.ts'

export class ChessRoom extends DurableObject<Env> {
  private table = new Table({
    watchId: this.ctx.id.toString(),
    sockets: () => this.ctx.getWebSockets(),
    read: () => {
      const row = this.ctx.storage.sql
        .exec<{ game: string }>('SELECT game FROM state WHERE id=1')
        .toArray()[0]
      return row ? (JSON.parse(row.game) as Room) : undefined
    },
    save: (room, renew) => {
      this.ctx.storage.sql.exec('INSERT OR REPLACE INTO state VALUES (1,?)', JSON.stringify(room))
      if (renew) this.ctx.waitUntil(this.ctx.storage.setAlarm(Date.now() + 30 * 86400000))
    },
  })
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, game TEXT NOT NULL)')
  }
  fetch(req: Request) {
    const member = JSON.parse(decodeURIComponent(req.headers.get('X-Room-Member') || 'null'))
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    pair[1].serializeAttachment({ member, watch: req.headers.has('X-Watch') })
    return new Response(null, { status: 101, webSocket: pair[0] })
  }
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    this.table.message(ws, message)
  }
  webSocketClose(ws: WebSocket) {
    this.table.disconnect(ws)
    ws.close()
  }
  webSocketError(ws: WebSocket) {
    this.table.disconnect(ws)
  }
  async alarm() {
    for (const s of this.ctx.getWebSockets()) s.close(4004, 'expired')
    await this.ctx.storage.deleteAll()
  }
}
