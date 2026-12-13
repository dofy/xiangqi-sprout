import assert from 'node:assert/strict'
import test from 'node:test'
import { Table, type Member, type Room } from '../worker/table.ts'
import { roomMember } from '../worker/account.ts'
import { client, hash, issuer, origin } from '../worker/auth.ts'
import type { RoomUpdate } from '../src/room.ts'
import { xiang } from '../src/variant.ts'
import { database } from './database.ts'

const first = xiang ? 'h3e3' : 'e4'
const second = xiang ? 'h10g8' : 'e5'
const alice = { name: 'Alice', avatar: 1, avatarColor: 3 }
const bob = { name: 'Bob', avatar: 8, avatarColor: 2 }
const seatA = 'a'.repeat(64),
  seatB = 'b'.repeat(64),
  seatC = 'c'.repeat(64)
class Socket {
  readyState = 1
  data: unknown
  view!: RoomUpdate
  code?: number
  serializeAttachment(value: unknown) {
    this.data = structuredClone(value)
  }
  deserializeAttachment() {
    return structuredClone(this.data)
  }
  send(data: string) {
    this.view = JSON.parse(data)
  }
  close(code: number) {
    this.readyState = 3
    this.code = code
  }
}
function fixture(room?: Room) {
  const sockets: Socket[] = []
  let renewals = 0
  const storage = {
    sockets: () => sockets,
    read: () => structuredClone(room),
    watchId: 'd'.repeat(64),
    save: (data: Room, renew: boolean) => {
      room = JSON.parse(JSON.stringify(data))
      if (renew) renewals++
    },
  }
  let table = new Table(storage)
  const message = (ws: Socket, cmd: object) => table.message(ws, JSON.stringify(cmd))
  return {
    join(seat: string, options: object = {}, member: Member | null = null, watch = false) {
      const ws = new Socket()
      sockets.push(ws)
      ws.serializeAttachment({ member, watch })
      message(ws, { seat, v: 2, account: member?.ref, ...options })
      return ws
    },
    message,
    sleep: () => {
      table = new Table(storage)
    },
    leave(ws: Socket) {
      ws.close(1000)
      table.disconnect(ws)
    },
    room: storage.read,
    renewals: () => renewals,
  }
}

test('watch-only route never occupies a seat, even with a valid seat proof, and never leaks secrets', () => {
  const f = fixture()
  const a = f.join(seatA, { profile: { ...alice, member: true, extra: 'private' } })
  const watch = f.join(seatA, { watch: false }, null, true)
  assert.equal(watch.view.side, null)
  assert.equal(a.view.joined, false)
  assert.equal(a.view.spectators, 1)
  assert.deepEqual(watch.view.players[0].profile, { ...alice, member: false })
  const b = f.join(seatB, { profile: bob })
  const third = f.join(seatC)
  assert.equal(b.view.side, 'b')
  assert.equal(third.view.side, null)
  assert.equal(watch.view.spectators, 2)
  assert.equal(f.renewals(), 2)
  assert.doesNotMatch(JSON.stringify(watch.view), /aaaaaaa|bbbbbbb|private|owners|seats/)
  for (const ws of [watch, third]) {
    f.message(ws, { seat: seatA, takeover: true })
    f.message(ws, { ply: 0, move: first })
    f.message(ws, { resign: true })
  }
  assert.equal(f.room()?.winner, '')
  assert.deepEqual(f.room()?.moves, [])
  f.message(a, { ply: 0, move: first })
  assert.deepEqual(watch.view.moves, [first])
  f.sleep()
  f.message(b, { ply: 1, move: second })
  assert.deepEqual(third.view.moves, [first, second])
  f.leave(third)
  assert.equal(a.view.spectators, 1)
  f.message(b, { resign: true })
  assert.equal(watch.view.winner, 'w')
  assert.equal(f.renewals(), 5)
})

test('guest reconnect, server offline timestamp and expiry follow the last connection and last actual play', () => {
  const f = fixture()
  const a = f.join(seatA)
  const b = f.join(seatB)
  const tab = f.join(seatB)
  assert.equal(tab.view.control, false)
  f.leave(tab)
  assert.equal(a.view.players[1].online, true)
  assert.equal(f.room()?.offlineAt?.[1], undefined)
  f.leave(b)
  const since = a.view.players[1].offlineAt
  assert.ok(since && since <= Date.now())
  f.sleep()
  const other = f.join(seatC, { resume: true })
  assert.equal(other.view.side, null)
  assert.equal(other.view.players[1].offlineAt, since)
  const back = f.join(seatB, { resume: true, start: a.view.start })
  assert.equal(back.view.side, 'b')
  assert.equal(back.view.control, true)
  assert.equal(a.view.players[1].offlineAt, undefined)
  assert.equal(f.renewals(), 2)
  assert.equal(f.join(seatB, { start: 1 }).code, 4004)
  const empty = fixture()
  assert.equal(empty.join(seatC, { resume: true }).code, 4004)
  assert.equal(empty.join(seatC, {}, null, true).code, 4004)
  assert.equal(empty.join(seatA, { start: a.view.start }).code, 4004)
  assert.equal(empty.room(), undefined)
})

test('verified accounts can resume a merged guest seat across devices, with one controller', async (t) => {
  const { db, binding } = database()
  t.after(() => db.close())
  const session = crypto.randomUUID()
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?)').run(
    await hash(session),
    client,
    issuer,
    'sample',
    Date.now() + 3600000,
  )
  const env = {
    DB: binding,
    PROFILES: {
      fetch(url: string) {
        return new URL(url).pathname === '/session'
          ? new Response(null, { status: 204 })
          : Response.json({ ...alice, initialized: true, profileMode: 'custom' })
      },
    },
  } as never
  const req = new Request(origin, { headers: { cookie: '__Host-sprout-session=' + session } })
  assert.equal(await roomMember(new Request(origin), env, 'r'), null)
  const member = await roomMember(req, env, 'r')
  assert.ok(member)
  assert.notEqual(member.key, (await roomMember(req, env, 'other'))?.key)
  const f = fixture()
  const guest = f.join(seatA)
  const b = f.join(seatB)
  const a = f.join(seatA, { profile: bob }, member)
  assert.equal(guest.code, 4001)
  assert.equal(a.view.side, 'w')
  assert.deepEqual(b.view.players[0].profile, { ...alice, member: true })
  for (const secret of [member.key, member.ref, session, 'sample'])
    assert.ok(!JSON.stringify(b.view).includes(secret))
  assert.equal(f.join(seatA).view.side, null)
  assert.equal(f.join(seatA, { account: member.ref }).code, 4001)
  assert.equal(f.join(seatA, {}, { ...member, key: 'another' }).view.side, null)
  const device = f.join(seatC, { resume: true }, member)
  assert.equal(device.view.side, 'w')
  assert.equal(device.view.control, false)
  f.message(device, { resign: true })
  f.message(device, { ply: 0, move: first })
  assert.equal(f.room()?.winner, '')
  assert.deepEqual(f.room()?.moves, [])
  f.sleep()
  f.message(device, { takeover: true })
  assert.equal(a.view.control, false)
  assert.equal(device.view.control, true)
  f.message(a, { resign: true })
  f.message(a, { ply: 0, move: first })
  f.message(device, { ply: 1, move: first })
  f.message(device, { ply: 0, move: 'invalid' })
  assert.deepEqual(f.room()?.moves, [])
  f.message(device, { ply: 0, move: first })
  assert.deepEqual(b.view.moves, [first])
  f.leave(device)
  f.message(a, { takeover: true })
  assert.equal(a.view.control, true)
  f.leave(a)
  const back = f.join(seatC, { resume: true }, member)
  assert.equal(back.view.control, true)
  assert.equal(back.view.side, 'w')
  assert.deepEqual(back.view.moves, [first])
})

test('old rooms and connections survive upgrade, and stale clients never gain spectator control', () => {
  const f = fixture({ seats: [seatA, seatB], start: 1, moves: [first], winner: '' })
  const b = f.join(seatB, { v: undefined })
  b.serializeAttachment({ seat: 1 })
  const a = f.join(seatA, { profile: { avatar: 100, name: 'invalid' } })
  assert.equal(a.view.players[0].profile, undefined)
  assert.equal(f.join(seatC, { v: undefined }).code, 4003)
  const next = f.join(seatB)
  assert.equal(next.view.control, false)
  f.message(next, { takeover: true })
  assert.equal(b.code, 4003)
  f.message(next, { ply: 1, move: second })
  assert.deepEqual(a.view.moves, [first, second])
})

test('resume links cannot fill an empty seat or reopen a finished game for play', () => {
  const f = fixture()
  const host = f.join(seatA)
  const spectator = f.join(seatB, { resume: true })
  assert.equal(spectator.view.side, null)
  assert.equal(host.view.joined, false)
  const opponent = f.join(seatB)
  f.message(opponent, { resign: true })
  const device = f.join(seatA)
  f.message(device, { takeover: true })
  f.message(host, { ply: 0, move: first })
  assert.equal(device.view.control, false)
  assert.equal(host.view.winner, 'w')
  assert.deepEqual(f.room()?.moves, [])
})
