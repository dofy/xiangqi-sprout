import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, merge, uid, valid, type Profile, type Save } from '../src/model.ts'

const v1 = 'chess-sprout-v1',
  v2 = 'chess-sprout-v2'
const lesson = { time: 1, errors: 0, done: 1, line: [] }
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
  const active = fresh('Mira', 3),
    other = fresh('Do not merge')
  active.data.study.board = lesson
  other.data.study.center = lesson
  values.set(
    v1,
    JSON.stringify({
      active: active.id,
      slots: [other, active],
      volume: 0.8,
      muted: true,
      reverse: false,
    }),
  )
  const current = (): Profile => JSON.parse(values.get(v2)!).profile
  const cloud = new Map<string, { id: string; data: Save; rev: number }>()
  let display = { name: 'Mira renamed', avatar: 3 }
  let user = '',
    writes = 0,
    offline = false
  globalThis.fetch = async (url, options) => {
    if (offline) throw Error('offline')
    const save = cloud.get(user)
    if (url === '/api/account')
      return Response.json(
        user
          ? {
              logged: true,
              ref: user,
              name: 'Yahaha ' + user,
              avatar: 0,
              initialized: !!save,
              ...(user === 'A' && save ? display : {}),
              id: save?.id,
              rev: save?.rev,
              archives: [],
            }
          : { logged: false },
      )
    if (url === '/api/account/logout') {
      user = ''
      return Response.json({ ok: true })
    }
    assert.equal(url, '/api/save')
    const headers = new Headers(options?.headers)
    if (!user || headers.get('X-Account') !== user) return Response.json({}, { status: 401 })
    if (options?.method === 'GET') return Response.json(save)
    if (save && (save.rev !== Number(headers.get('If-Match')) || save.id !== headers.get('X-Profile')))
      return Response.json({}, { status: 409 })
    const data = JSON.parse(String(options?.body))
    assert.ok(valid(data))
    const entry = { id: save?.id ?? uid(), data, rev: (save?.rev ?? 0) + 1 }
    cloud.set(user, entry)
    writes++
    return Response.json({ id: entry.id, rev: entry.rev })
  }
  const { init, sync, edit, logout, oldGuests, importData } = await import('../src/store.ts')
  await init()
  assert.equal(current().id, active.id)
  assert.equal(JSON.parse(values.get(v2)!).slots, undefined)
  assert.deepEqual(
    oldGuests().map((p) => p.id),
    [other.id],
  )
  edit({ name: 'Mira renamed' })
  await sync()
  assert.equal(writes, 0)
  user = 'A'
  await sync()
  const a = cloud.get('A')!
  assert.equal(a.data.name, 'Mira renamed')
  assert.equal(a.data.avatar, 3)
  assert.ok(a.data.study.board)
  assert.ok(!a.data.study.center)
  assert.equal(writes, 1)
  await sync()
  assert.equal(writes, 1)
  display = { name: 'New nickname', avatar: 5 }
  await sync()
  assert.equal(current().data.name, display.name)
  assert.equal(current().data.avatar, 5)
  assert.equal(writes, 1)
  a.rev++
  a.data.study['x-board'] = lesson
  edit({ study: { ...current().data.study, center: lesson } })
  await sync(false)
  assert.equal(writes, 2)
  assert.deepEqual(Object.keys(cloud.get('A')!.data.study).sort(), ['board', 'center', 'x-board'])
  offline = true
  edit({ board: 4, edited: Date.now() + 100 })
  await assert.rejects(logout())
  assert.ok(current().dirty)
  offline = false
  user = 'B'
  await sync()
  assert.equal(current().key, 'B')
  assert.deepEqual(current().data.study, {})
  assert.equal(cloud.get('B')!.data.name, 'Yahaha B')
  await logout()
  assert.ok(!current().key)
  assert.equal(current().data.name, '小棋手')
  edit({ study: { river: lesson } })
  user = 'A'
  await sync()
  assert.equal(current().data.name, display.name)
  assert.equal(current().data.board, 4)
  assert.equal(current().data.player, a.data.player)
  assert.deepEqual(Object.keys(cloud.get('A')!.data.study).sort(), [
    'board',
    'center',
    'river',
    'x-board',
  ])
  const id = current().id
  const backup = fresh('Backup')
  backup.data.study.more = lesson
  importData(backup.data, id)
  assert.equal(current().id, id)
  assert.ok(current().data.study.board && current().data.study.more)
  await logout()
  assert.deepEqual(current().data.study, {})
  user = 'B'
  await sync()
  assert.equal(current().data.name, 'Yahaha B')
  assert.equal(cloud.size, 2)
  user = ''
  await sync()
  assert.ok(!current().key)
})
