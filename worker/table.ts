import { Chess } from 'chess.js'
import { chessPosition } from '../src/chessPosition.ts'
import { XGame } from '../src/xgame.ts'
import { xiang } from '../src/variant.ts'
import { validAvatar } from '../src/model.ts'
import {
  roomVersion,
  type Portrait,
  type RoomSetup,
  type RoomUpdate,
  type SeatedPlayer,
} from '../src/room.ts'

// The original seat proofs and move log remain valid for rooms created before v2.
export type Room = {
  // Seats, owners and socket attachments stay in join order even for a black host.
  seats: string[]
  host?: 'w' | 'b'
  fen?: string
  moves: string[]
  winner: string
  start: number
  owners?: (string | null)[]
  profiles?: SeatedPlayer['profile'][]
  offlineAt?: (number | null)[]
}
export type Member = { ref: string; key: string; profile: Portrait }
type Peer = {
  readyState: number
  send: (data: string) => void
  close: (code: number, reason: string) => void
  serializeAttachment: (value: unknown) => void
  deserializeAttachment: () => unknown
}
type Joined = { seat: number; control?: boolean; legacy?: boolean }
type Pending = { member: Member | null; watch?: boolean }
type Storage = {
  watchId: string
  read: () => Room | undefined
  save: (r: Room, renew: boolean) => void
  sockets: () => Peer[]
}
function portrait(p: Portrait | undefined, member: boolean) {
  if (
    !p ||
    typeof p.name !== 'string' ||
    !p.name.trim() ||
    p.name.length > 32 ||
    !validAvatar(p.avatar, p.avatarColor)
  )
    return undefined
  return { name: p.name.trim(), avatar: p.avatar, avatarColor: p.avatarColor ?? 0, member }
}

function sideFor(room: Room, seat: number) {
  return seat === (room.host === 'b' ? 1 : 0) ? 'w' : 'b'
}

function validSetup(setup: RoomSetup) {
  if (
    !setup ||
    (setup.side !== 'b' && setup.side !== 'w') ||
    typeof setup.fen !== 'string' ||
    setup.fen.length > 128
  )
    return false
  try {
    const board = xiang ? new XGame(setup.fen) : chessPosition(setup.fen)
    const fen = board instanceof XGame ? board.fen() : board.fen({ forceEnpassantSquare: true })
    return fen === setup.fen && !board.isGameOver()
  } catch {
    return false
  }
}

// The game cache can be discarded on hibernation. Roles live in socket attachments.
export class Table {
  private storage: Storage
  private game?: Chess | XGame
  constructor(storage: Storage) {
    this.storage = storage
  }

  private connections(skip?: Peer) {
    return this.storage.sockets().flatMap((ws) => {
      if (ws === skip || ws.readyState !== 1) return []
      const peer = ws.deserializeAttachment() as Joined | undefined
      return peer?.seat === undefined ? [] : [{ ws, ...peer }]
    })
  }

  private broadcast(room: Room, skip?: Peer) {
    const peers = this.connections(skip)
    const players = room.seats.map((_, seat) => {
      const online = peers.some((p) => p.seat === seat)
      const profile = room.profiles?.[seat]
      return {
        profile: profile ?? undefined,
        online,
        offlineAt: online ? undefined : (room.offlineAt?.[seat] ?? undefined),
      }
    })
    // The public roster is always White/Red, Black, including an open first seat.
    const roster = room.host === 'b' ? [players[1] ?? null, players[0]] : players
    const spectators = peers.filter((p) => p.seat === -1).length
    for (const { ws, seat, control } of peers) {
      const update: RoomUpdate = {
        side: seat === -1 ? null : sideFor(room, seat),
        fen: room.fen,
        control: seat >= 0 && control !== false,
        start: room.start,
        moves: room.moves,
        winner: room.winner,
        joined: players.length === 2,
        players: roster,
        spectators,
        watchId: this.storage.watchId,
      }
      // v1 clients use the online flag instead of the roster.
      ws.send(JSON.stringify({ ...update, online: !!players[1 - seat]?.online }))
    }
  }

  private join(
    ws: Peer,
    { member, watch }: Pending,
    cmd: {
      v?: number
      create?: boolean
      setup?: RoomSetup
      seat?: string
      account?: string
      profile?: Portrait
      resume?: boolean
      start?: number
    },
  ) {
    const legacy = cmd.v !== 2 && cmd.v !== roomVersion
    if (!legacy && cmd.account !== member?.ref) return ws.close(4001, 'session changed')
    let r = this.storage.read()
    if (
      (!r && (watch || cmd.resume || (cmd.v === roomVersion && cmd.create !== true))) ||
      (cmd.start !== undefined && cmd.start !== r?.start)
    )
      return ws.close(4004, 'expired')
    // Older apps already handle 4003 by prompting for a refresh instead of retrying.
    if (r?.fen && cmd.v !== roomVersion) return ws.close(4003, 'update required')
    if (cmd.setup !== undefined) {
      if (cmd.v !== roomVersion || cmd.create !== true || watch || cmd.resume || !validSetup(cmd.setup))
        return ws.close(4005, 'invalid position')
      // A lost opening response can be retried, but an invite can never reset a room.
      if (r && (r.seats[0] !== cmd.seat || r.fen !== cmd.setup.fen || r.host !== cmd.setup.side))
        return ws.close(4005, 'room already exists')
    }
    if (!r) {
      r = { seats: [], moves: [], winner: '', start: Date.now() }
      if (cmd.setup) {
        r.fen = cmd.setup.fen
        r.host = cmd.setup.side
      }
      this.game = undefined
    }
    let seat = -1
    let renew = false
    if (!watch) {
      if (typeof cmd.seat !== 'string' || !/^[0-9a-f]{64}$/.test(cmd.seat))
        return ws.close(1008, 'invalid')
      const proof = r.seats.indexOf(cmd.seat)
      seat = member ? (r.owners?.indexOf(member.key) ?? -1) : -1
      if (seat < 0 && proof >= 0 && !r.owners?.[proof]) seat = proof
      if (seat < 0 && proof < 0 && !cmd.resume && r.seats.length < 2) {
        seat = r.seats.push(cmd.seat) - 1
        renew = true
      }
    }
    if (seat < 0) {
      if (legacy) return ws.close(4003, 'full')
      ws.serializeAttachment({ seat: -1, control: false })
    } else {
      const others = this.connections(ws).filter((p) => p.seat === seat)
      const binding = !!member && !r.owners?.[seat]
      if (binding) {
        r.owners ??= []
        r.owners[seat] = member.key
        // Once a guest seat is claimed, its guest connections must reauthenticate.
        for (const peer of others) peer.ws.close(4001, 'session changed')
      }
      const control = binding || !others.some((p) => p.control !== false)
      if (!control && legacy) return ws.close(4003, 'in use')
      const profile = portrait(member ? member.profile : cmd.profile, !!member)
      if (profile) {
        r.profiles ??= []
        r.profiles[seat] = profile
      }
      if (r.offlineAt) r.offlineAt[seat] = null
      ws.serializeAttachment({ seat, control, legacy })
      this.storage.save(r, renew)
    }
    this.broadcast(r)
  }

  message(ws: Peer, message: string | ArrayBuffer) {
    if (ws.readyState !== 1) return
    if (typeof message !== 'string' || message.length > 1024) return ws.close(1008, 'invalid')
    let cmd
    try {
      cmd = JSON.parse(message)
    } catch {
      return ws.close(1008, 'invalid')
    }
    if (!cmd || typeof cmd !== 'object') return ws.close(1008, 'invalid')
    const attached = ws.deserializeAttachment() as Pending | Joined | null
    if (!attached || 'member' in attached) return this.join(ws, attached ?? { member: null }, cmd)
    const { seat, control } = attached
    if (seat < 0) return
    const r = this.storage.read()
    if (!r || r.winner) return
    if (control === false) {
      if (cmd.takeover !== true) return
      for (const peer of this.connections(ws)) {
        if (peer.seat !== seat || peer.control === false) continue
        peer.ws.serializeAttachment({ seat, control: false })
        if (peer.legacy !== false) peer.ws.close(4003, 'in use')
      }
      ws.serializeAttachment({ seat, control: true, legacy: false })
      this.broadcast(r)
      return
    }
    if (r.seats.length < 2) return
    const side = sideFor(r, seat)
    if (cmd.resign === true) r.winner = side === 'w' ? 'b' : 'w'
    else {
      if (cmd.ply !== r.moves.length || typeof cmd.move !== 'string' || cmd.move.length > 12) return
      try {
        if (!this.game || this.game.history().length !== r.moves.length) {
          const g = xiang ? new XGame(r.fen) : new Chess(r.fen)
          for (const s of r.moves) g.move(s)
          this.game = g
        }
        const board = this.game
        if (board.turn() !== side) return
        if (!board.moves({ verbose: true }).some((m) => typeof m !== 'string' && m.san === cmd.move))
          return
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
    this.storage.save(r, true)
    this.broadcast(r)
  }

  disconnect(ws: Peer) {
    const seat = (ws.deserializeAttachment() as Joined | null)?.seat
    if (seat === undefined) return
    const r = this.storage.read()
    if (!r) return
    if (seat >= 0 && !r.offlineAt?.[seat] && !this.connections(ws).some((p) => p.seat === seat)) {
      r.offlineAt ??= []
      r.offlineAt[seat] = Date.now()
      this.storage.save(r, false)
    }
    this.broadcast(r, ws)
  }
}
