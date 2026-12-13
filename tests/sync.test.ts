import { avatars, avatarOptions, avatarColors, portrait } from '../src/avatars.ts'
import { database } from './database.ts'
import { account } from '../worker/account.ts'
import { client, hash, issuer, origin } from '../worker/auth.ts'
import { push } from '../worker/records.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, merge, uid, valid, type Profile } from '../src/model.ts'

const key = 'chess-sprout-v3'
const lesson = { time: 1, errors: 0, done: 1, line: [] }
test('saved players accept every Yahaha avatar and reject unknown IDs', () => {
  assert.equal(avatars.length, 36)
  assert.deepEqual(
    avatarOptions.map(([id]) => id),
    [...Array.from({ length: 24 }, (_, i) => i), 30, 31, 32, 33, 34, 35, 24, 25, 26, 27, 28, 29],
  )
  const { data } = fresh('Guest')
  assert.equal(avatarColors.length, 12)
  for (const avatar of avatars.keys()) {
    assert.ok(valid({ ...data, avatar }))
    const designs = new Set()
    for (const avatarColor of avatarColors.keys()) {
      assert.ok(valid({ ...data, avatar, avatarColor }))
      designs.add(portrait(avatar, avatarColor))
    }
    assert.equal(designs.size, avatarColors.length)
  }
  for (const avatarColor of [-1, 0.5, avatarColors.length, '2', null])
    assert.ok(!valid({ ...data, avatarColor }))
  for (const avatar of [-1, 0.5, avatars.length, '1', null]) assert.ok(!valid({ ...data, avatar }))
})

test('guest room seats survive a merge into an existing account', () => {
  const guest = fresh('Guest').data
  const account = fresh('Account').data
  guest.games.push({
    room: true,
    side: 'b',
    moves: [],
    level: 0,
    id: uid(),
    start: 2,
    time: 2,
    resigned: false,
  })
  const result = merge(guest, account)
  assert.equal(result.player, account.player)
  assert.equal(result.games[0].roomPlayer, guest.player)
  assert.equal(merge(result, account).games[0].roomPlayer, guest.player)
  assert.ok(valid(result))
})

test('one guest, automatic cloud adoption, conflict recovery and account isolation', async (t) => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => values.set(k, v),
    removeItem: (k: string) => values.delete(k),
  }
  const events = new EventTarget()
  const win = Object.assign(events, { setTimeout: () => 0, clearTimeout: () => {} })
  const original = globalThis.fetch
  Object.assign(globalThis, { window: win, location: { hash: '' } })
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  t.after(() => {
    globalThis.fetch = original
  })
  const { db, binding } = database()
  t.after(() => db.close())
  const profiles = new Map()
  const env = {
    DB: binding,
    CREATE_LIMIT: { limit: () => ({ success: true }) },
    PROFILES: {
      fetch(url: string, init: RequestInit) {
        if (new URL(url).pathname === '/session') return new Response(null, { status: 204 })
        const { subject, initial } = JSON.parse(String(init.body))
        if (initial && initial.profileMode !== 'default' && !profiles.has(subject))
          profiles.set(subject, initial)
        return Response.json({ name: 'Yahaha ' + subject, avatar: 0, ...profiles.get(subject) })
      },
    },
  }
  let user = '',
    offline = false
  async function login(sub: string) {
    user = sub
    db.prepare('INSERT OR REPLACE INTO sessions VALUES(?,?,?,?,?)').run(
      await hash(user),
      client,
      issuer,
      sub,
      Date.now() + 3600000,
    )
  }
  const current = (): Profile => JSON.parse(values.get(key)!).profile
  const requests: { url: string; method: string; body: any; status: number }[] = []
  let duringWrite: (() => void) | undefined
  globalThis.fetch = async (url, init) => {
    if (offline) throw Error('offline')
    const headers = new Headers(init?.headers)
    headers.set('origin', origin)
    if (user) headers.set('cookie', '__Host-sprout-session=' + user)
    const req = new Request(origin + url, { ...init, headers })
    const res = await account(req, env as never)
    requests.push({
      url: String(url),
      method: req.method,
      body: init?.body ? JSON.parse(String(init.body)) : null,
      status: res.status,
    })
    if (req.method === 'PATCH' && duringWrite) {
      const next = duringWrite
      duringWrite = undefined
      next()
    }
    return res
  }
  const { init, sync, edit, logout } = await import('../src/store.ts')
  await init(async () => ({
    read: async () => storage.getItem(key) ?? undefined,
    write: async (text) => storage.setItem(key, text),
    subscribe: () => {},
  }))
  const guest = current().data
  assert.equal(guest.profileMode, 'default')
  assert.ok(guest.name.endsWith('的' + avatars[guest.avatar].zh))
  assert.ok(guest.avatarColor && avatarColors[guest.avatarColor])
  edit({ name: 'Mira', avatar: 35, avatarColor: 11, profileMode: 'custom', study: { board: lesson } })
  await sync()
  assert.ok(!current().key)
  assert.equal(requests.filter((r) => r.method !== 'GET').length, 0)
  await login('A')
  await sync()
  const a = current()
  assert.equal(a.rev, 1)
  assert.equal(a.data.name, 'Mira')
  assert.equal(profiles.get('A').profileMode, 'custom')
  assert.equal(a.data.avatar, 35)
  assert.equal(a.data.avatarColor, 11)
  assert.deepEqual(requests.at(-1)!.body, [{ kind: 'study', id: 'board', value: lesson }])
  profiles.set('A', { name: 'Mira', avatar: 35, avatarColor: 4 })
  requests.length = 0
  await sync()
  assert.equal(current().data.avatar, 35)
  assert.equal(current().data.avatarColor, 4)
  assert.equal(current().rev, a.rev)
  assert.deepEqual(
    requests.map((r) => r.url),
    ['/api/account'],
  )
  profiles.set('A', { name: 'New nickname', avatar: 24 })
  requests.length = 0
  await sync()
  assert.equal(current().data.name, 'New nickname')
  assert.equal(current().data.avatar, 24)
  assert.equal(current().data.avatarColor, 0)
  assert.deepEqual(
    requests.map((r) => r.url),
    ['/api/account'],
  )
  await push(binding as never, a.key!, 1, [{ kind: 'study', id: 'x-board', value: lesson }])
  edit({ study: { ...current().data.study, center: lesson } })
  await sync(false)
  assert.ok(requests.some((r) => r.status === 409))
  assert.ok(requests.some((r) => r.url === '/api/save?since=1'))
  assert.deepEqual(Object.keys(current().data.study).sort(), ['board', 'center', 'x-board'])
  assert.deepEqual(requests.at(-1)!.body, [{ kind: 'study', id: 'center', value: lesson }])
  const m = {
    id: uid(),
    moves: ['e4'],
    start: 2,
    time: 2,
    level: 0,
    side: 'w' as const,
    resigned: false,
  }
  edit({ games: [m] })
  duringWrite = () => edit({ games: [{ ...m, time: 3, moves: ['e4', 'e5'] }] })
  await sync(false)
  assert.equal(current().pending?.length, 0)
  assert.equal(requests.at(-1)!.body.length, 1)
  assert.deepEqual(requests.at(-1)!.body[0].value.moves, ['e4', 'e5'])
  assert.equal(db.prepare('SELECT moves FROM games').get()!.moves, '["e4","e5"]')
  offline = true
  edit({ board: 4, edited: 10 })
  await assert.rejects(logout())
  assert.deepEqual(current().pending, ['settings'])
  offline = false
  await login('B')
  await sync()
  assert.notEqual(current().key, a.key)
  assert.deepEqual(current().data.study, {})
  assert.equal(current().data.name, 'Yahaha B')
  await logout()
  assert.ok(!current().key)
  edit({ study: { river: lesson } })
  await login('A')
  await sync()
  assert.equal(current().data.name, 'New nickname')
  assert.equal(current().data.avatar, 24)
  assert.equal(current().data.avatarColor, 0)
  assert.equal(current().data.board, 4)
  assert.equal(current().data.player, a.data.player)
  assert.deepEqual(Object.keys(current().data.study).sort(), ['board', 'center', 'river', 'x-board'])
  await logout()
  assert.deepEqual(current().data.study, {})
  edit({ name: 'Second guest', avatar: 31, profileMode: 'custom' })
  await login('B')
  await sync()
  assert.equal(current().data.name, 'Yahaha B')
  assert.equal(current().data.games.length, 0)
  user = ''
  await sync()
  assert.ok(!current().key)
})
