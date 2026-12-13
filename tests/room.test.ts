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

const blackStart = xiang ? '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1' : '7k/8/8/8/8/8/4K3/6R1 b - - 0 17'
const blackMove = xiang ? 'i1i2' : 'Kh7'
const reply = xiang ? 'e2e1' : 'Kf3'
const mateStart = xiang ? '3k5/9/9/4R4/9/9/9/9/9/4K4 w - - 2 4' : '7k/5K2/8/6Q1/8/8/8/8 w - - 0 1'
const mateMove = xiang ? 'e7d7' : 'Qg7#'
const finished = xiang ? '3k5/9/9/3R5/9/9/9/9/9/4K4 b - - 3 4' : '7k/5KQ1/8/8/8/8/8/8 b - - 1 1'
const create = (fen: string, side: string) => ({ v: 3, create: true, setup: { fen, side } })

test('either seat can host a black-first position, watch it and resume it after hibernation', () => {
  for (const side of ['w', 'b']) {
    const f = fixture()
    const host = f.join(seatA, { ...create(blackStart, side), profile: alice })
    assert.equal(host.view.side, side)
    assert.equal(host.view.fen, blackStart)
    assert.equal(host.view.joined, false)
    const index = side === 'w' ? 0 : 1
    const viewer = f.join(seatC, { v: 3 }, null, true)
    assert.equal(viewer.view.side, null)
    assert.equal(viewer.view.players[index]?.profile?.name, alice.name)
    assert.ok(!viewer.view.players[1 - index])
    f.message(host, { ply: 0, move: blackMove })
    assert.deepEqual(f.room()?.moves, [])
    const guest = f.join(seatB, { v: 3, profile: bob })
    const [white, black] = side === 'w' ? [host, guest] : [guest, host]
    assert.equal(white.view.side, 'w')
    assert.equal(black.view.side, 'b')
    assert.equal(white.view.players[1 - index]?.profile?.name, bob.name)
    assert.equal(guest.view.joined, true)
    for (const ws of [white, viewer]) f.message(ws, { ply: 0, move: blackMove })
    f.message(black, { ply: 0, move: first })
    assert.deepEqual(f.room()?.moves, [])
    f.sleep()
    f.message(black, { ply: 0, move: blackMove })
    assert.deepEqual(viewer.view.moves, [blackMove])
    f.leave(black)
    assert.equal(white.view.players[1]?.online, false)
    assert.ok(white.view.players[1]?.offlineAt)
    f.sleep()
    const back = f.join(side === 'b' ? seatA : seatB, { v: 3, resume: true, start: guest.view.start })
    assert.equal(back.view.side, 'b')
    assert.equal(back.view.fen, blackStart)
    assert.equal(f.join(seatC, { v: 3 }).view.side, null)
    f.message(back, { ply: 1, move: reply })
    assert.equal(f.room()?.moves.length, 1)
    f.message(white, { ply: 1, move: reply })
    assert.deepEqual(back.view.moves, [blackMove, reply])
    f.message(back, { resign: true })
    assert.equal(viewer.view.winner, 'w')
    assert.equal(viewer.view.fen, blackStart)
    assert.doesNotMatch(JSON.stringify(viewer.view), /aaaaaaa|bbbbbbb|owners|seats/)
  }
})

test('position creation is explicit, validated, retryable and cannot replace an existing room', () => {
  const other = xiang ? '7k/8/8/8/8/8/4K3/6R1 b - - 0 17' : '9/9/3k5/9/9/9/4R4/3A5/4K4/8r b - - 0 1'
  const f = fixture()
  for (const bad of ['', 'invalid', other, finished, blackStart + ' ', 'a'.repeat(129)]) {
    assert.equal(f.join(seatA, create(bad, 'b')).code, 4005)
  }
  assert.equal(f.join(seatA, create(blackStart, 'other')).code, 4005)
  assert.equal(f.join(seatA, { v: 3 }).code, 4004)
  assert.equal(f.join(seatA, { ...create(blackStart, 'b'), resume: true }).code, 4004)
  assert.equal(f.join(seatA, create(blackStart, 'b'), null, true).code, 4004)
  assert.equal(f.room(), undefined)
  const start = create(blackStart, 'b')
  f.leave(f.join(seatA, start))
  const retry = f.join(seatA, start)
  assert.equal(retry.view.control, true)
  assert.equal(f.join(seatB).code, 4003)
  assert.equal(f.join(seatC, {}, null, true).code, 4003)
  assert.equal(f.join(seatB, start).code, 4005)
  assert.equal(f.join(seatA, create(blackStart, 'w')).code, 4005)
  assert.equal(f.join(seatA, create(mateStart, 'b')).code, 4005)
  assert.equal(f.room()?.seats.length, 1)
  const guest = f.join(seatB, { v: 3 })
  f.message(guest, create(mateStart, 'w'))
  assert.equal(f.room()?.fen, blackStart)
  assert.equal(guest.view.side, 'w')
  assert.equal(f.renewals(), 2)
  const standard = fixture()
  const host = standard.join(seatA, { v: 3, create: true })
  assert.equal(host.view.side, 'w')
  assert.equal(standard.join(seatB, start).code, 4005)
  assert.equal(standard.join(seatB).view.side, 'b')
  assert.equal(standard.room()?.fen, undefined)
})

test('a friend can deliver mate against a black host from the selected position', () => {
  const f = fixture()
  const host = f.join(seatA, create(mateStart, 'b'))
  const guest = f.join(seatB, { v: 3 })
  f.message(guest, { ply: 0, move: mateMove })
  assert.equal(host.view.winner, 'w')
  f.message(guest, { resign: true })
  assert.equal(host.view.winner, 'w')
  f.sleep()
  assert.deepEqual(f.join(seatC, { v: 3 }).view.moves, [mateMove])
})

test('account takeover preserves the host color and position', () => {
  const f = fixture()
  const member = { key: 'single', ref: 'session', profile: alice }
  const host = f.join(seatA, create(blackStart, 'b'), member)
  const friend = f.join(seatB, { v: 3 })
  f.sleep()
  const next = f.join(seatC, { v: 3, resume: true }, member)
  assert.equal(next.view.side, 'b')
  assert.equal(next.view.control, false)
  f.message(next, { takeover: true })
  f.message(host, { ply: 0, move: blackMove })
  assert.equal(friend.view.moves.length, 0)
  f.message(next, { ply: 0, move: blackMove })
  assert.deepEqual(friend.view.moves, [blackMove])
  assert.equal(next.view.fen, blackStart)
})

test('custom room draws carry over the quiet move counter', () => {
  const f = fixture()
  const before = blackStart.replace(' - - 0 ', ' - - 99 ')
  const host = f.join(seatA, create(before, 'w'))
  const friend = f.join(seatB, { v: 3 })
  f.sleep()
  f.message(friend, { ply: 0, move: blackMove })
  assert.equal(host.view.winner, 'draw')
  assert.equal(host.view.fen, before)
  assert.deepEqual(host.view.moves, [blackMove])
  assert.equal(fixture().join(seatA, create(before.replace(' 99 ', ' 100 '), 'b')).code, 4005)
})
