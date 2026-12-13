import { tr } from './language.ts'
import { useSyncExternalStore } from 'react'
import { fresh, merge, valid, type Profile, type Save } from './model.ts'
import { lessons, replay } from './course.ts'
import { INITIAL_FEN } from './xgame.ts'
import { DEFAULT_POSITION } from 'chess.js'

type Settings = { volume: number; muted: boolean; reverse: boolean }
type Local = Settings & { profile: Profile }
type Account = {
  logged: true
  ref: string
  id?: string
  rev?: number
  name: string
  avatar: number
  initialized: boolean
  legacy?: boolean
  archives: { id: string; name: string }[]
}
type State = Local & { account?: Account; warning: string; status: string; syncing: boolean }
const previous = 'chess-sprout-v1'
const key = 'chess-sprout-v2'
const pending = (ref: string) => key + '-pending-' + ref
const playerName = () => tr('小棋手', 'Player')
function guest() {
  const profile = fresh(playerName())
  // Untouched defaults on a second device must not replace a customized profile.
  profile.data.edited = 0
  return profile
}
let state: State = {
  profile: guest(),
  volume: 0.65,
  muted: false,
  reverse: false,
  warning: '',
  status: '',
  syncing: false,
}
const listeners = new Set<() => void>()
function patch(change: Partial<State>) {
  state = { ...state, ...change }
  listeners.forEach((fn) => fn())
}
export function useStore() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => state,
  )
}
function persist() {
  if (state.warning) return
  try {
    const { profile, volume, muted, reverse } = state
    localStorage.setItem(key, JSON.stringify({ profile, volume, muted, reverse }))
  } catch {
    patch({
      warning: tr('无法保存到本机，请导出备份。', 'Local storage is unavailable. Export a backup.'),
    })
  }
}
export function setState(change: Partial<Settings>) {
  patch(change)
  persist()
}
function select(profile: Profile) {
  patch({ profile })
  persist()
}
function legacy() {
  const saved = localStorage.getItem(previous)
  if (!saved) return
  const old = JSON.parse(saved) as Settings & { slots: Profile[]; active: string }
  if (!old.slots.every((p) => valid(p.data))) throw Error()
  return old
}
function load() {
  try {
    const saved = localStorage.getItem(key)
    if (saved) {
      const { profile, volume, muted, reverse } = JSON.parse(saved) as Local
      if (!valid(profile.data)) throw Error()
      patch({ profile, volume, muted, reverse })
    } else {
      // Leave v1 intact as a rollback copy. Never fold other players into this guest.
      const old = legacy()
      if (old) {
        const { volume, muted, reverse } = old
        const current = old.slots.find((p) => p.id === old.active)
        patch({ volume, muted, reverse })
        if (current && !current.key) {
          const d = current.data
          if ((d.name === 'Player' || d.name === '小棋手') && !d.avatar && !d.board && !d.pieces)
            d.edited = 0
          patch({ profile: current })
        }
      }
      persist()
    }
  } catch {
    patch({
      warning: tr(
        '无法读取本机存档。为避免覆盖，请先导出备份。',
        'Cannot read local data. Export a backup before making changes.',
      ),
    })
  }
}
export function oldGuests() {
  try {
    const old = legacy()
    return old?.slots.filter((p) => !p.key && p.id !== old.active) ?? []
  } catch {
    return []
  }
}

let timer: number
function queue() {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void sync(false), 650)
}
export function edit(change: Partial<Save>) {
  const { profile } = state
  select({ ...profile, data: { ...profile.data, ...change }, dirty: true })
  if (profile.key) queue()
}
function validate(data: unknown) {
  if (!valid(data)) throw Error(tr('存档格式不正确', 'Invalid save format.'))
  for (const g of data.games) replay(g.x ? INITIAL_FEN : DEFAULT_POSITION, g.moves)
  for (const l of lessons) {
    const progress = data.study[l.id]
    if (!progress || l.targets || l.quiz) continue
    replay(l.fen, progress.line)
  }
  return data
}
export function resetGuest() {
  if (!state.profile.key) select(guest())
}
export function importData(data: unknown, id: string) {
  if (state.profile.id !== id)
    throw Error(tr('棋手已更改，请重新导入。', 'Profile changed. Import again.'))
  const imported = validate(data)
  const current = state.profile.data
  edit(merge({ ...imported, edited: 0 }, current))
}
class SaveError extends Error {
  readonly statusCode: number
  constructor(statusCode: number) {
    super(String(statusCode))
    this.statusCode = statusCode
  }
}
async function api<T>(path: string, method = 'GET', headers: Record<string, string> = {}, data?: Save) {
  if (data) headers['Content-Type'] = 'application/json'
  const r = await fetch('/api/' + path, {
    method,
    headers,
    body: data && JSON.stringify(data),
    cache: 'no-store',
    signal: AbortSignal.timeout(method === 'GET' ? 6000 : 12000),
  })
  if (!r.ok) throw new SaveError(r.status)
  return (await r.json()) as T
}
async function readSave(account: Account, id: string) {
  const result = await api<{ rev: number; data: Partial<Save> }>('save', 'GET', {
    'X-Account': account.ref,
    'X-Profile': id,
  })
  return {
    rev: result.rev,
    data: validate({ name: account.name, avatar: account.avatar, ...result.data }),
  }
}

function detach() {
  window.clearTimeout(timer)
  const { profile } = state
  if (profile.key && profile.dirty) {
    // Only the same verified account may resume these writes.
    try {
      localStorage.setItem(pending(profile.key), JSON.stringify(profile.data))
    } catch {
      patch({
        warning: tr(
          '本机空间不足，未同步的修改已保留在旧存档中。',
          'Storage full. Pending edits remain in the previous save.',
        ),
      })
    }
  }
  patch({ account: undefined, status: '' })
  if (profile.key) select(guest())
}
function legacyEdits(id: string, remote: Save) {
  const marker = key + '-migrated-' + id
  if (localStorage.getItem(marker)) return
  const cached = localStorage.getItem(previous + '-pending-@' + id)
  let data = cached ? validate(JSON.parse(cached)) : undefined
  for (const p of legacy()?.slots ?? []) {
    if (!p.dirty || !p.key) continue
    if (p.key === '@' + id || (!p.key.startsWith('@') && p.data.player === remote.player))
      data = data ? merge(p.data, data) : p.data
  }
  return data
}
function withIdentity(data: Save, profile: Pick<Account, 'name' | 'avatar'>) {
  return { ...data, name: profile.name, avatar: profile.avatar }
}
async function reconcile() {
  const before = state.profile
  const user = await api<Account | { logged: false }>('account')
  if (state.profile.id !== before.id || state.profile.key !== before.key) return
  if (!user.logged) {
    detach()
    return
  }
  if (!user.ref) throw Error()
  if (state.profile.key && state.profile.key !== user.ref) detach()
  const local = state.profile
  patch({ account: user })
  if (!local.key) {
    const data = { ...local.data }
    if (!user.id && (data.name === '小棋手' || data.name === 'Player'))
      data.name = user.name.slice(0, 32).trim() || playerName()
    const hasLocalWork = data.edited > 0 || data.games.length > 0 || Object.keys(data.study).length > 0
    select({ ...local, key: user.ref, dirty: !user.id || hasLocalWork, data })
  }
  if (user.id && state.profile.link === user.id && state.profile.rev === user.rev && !user.legacy) {
    const p = state.profile
    if (p.data.name !== user.name || p.data.avatar !== user.avatar)
      select({ ...p, data: withIdentity(p.data, user) })
    return
  }

  const cloud = user.id ? await readSave(user, user.id) : undefined
  const current = state.profile
  if (current.id !== local.id || current.key !== user.ref) return
  let data = current.data
  const resume = !state.warning && localStorage.getItem(pending(user.ref))
  if (resume) data = merge(data, validate(JSON.parse(resume)))
  let dirty = true
  if (cloud && user.id) {
    const old = !state.warning && legacyEdits(user.id, cloud.data)
    const remote = old ? merge(old, cloud.data) : cloud.data
    data = current.dirty || resume ? merge(data, remote) : remote
    data = withIdentity(data, user)
    dirty = !!user.legacy || JSON.stringify(data) !== JSON.stringify(withIdentity(cloud.data, user))
  }
  if (!cloud && user.initialized) data = withIdentity(data, user)
  select({ ...current, link: user.id, rev: cloud?.rev, data, dirty })
  if (!state.warning) {
    if (resume) localStorage.removeItem(pending(user.ref))
    if (user.id && localStorage.getItem(previous))
      localStorage.setItem(key + '-migrated-' + user.id, '1')
  }
}

async function upload() {
  const p = state.profile
  if (!p.key || !p.dirty || p.key !== state.account?.ref) return
  const headers: Record<string, string> = { 'X-Account': p.key }
  if (p.link) {
    headers['X-Profile'] = p.link
    headers['If-Match'] = String(p.rev)
  }
  const result = await api<{
    id: string
    rev: number
    profile?: Pick<Account, 'name' | 'avatar' | 'initialized'>
  }>('save', p.link ? 'PUT' : 'POST', headers, p.data)
  const current = state.profile
  if (current.id !== p.id || current.key !== p.key) return
  if (result.profile && state.account)
    patch({ account: { ...state.account, ...result.profile, legacy: false } })
  select({
    ...current,
    data: result.profile ? withIdentity(current.data, result.profile) : current.data,
    link: result.id,
    rev: result.rev,
    dirty: current.data !== p.data,
  })
  if (state.profile.dirty) queue()
}

let running: Promise<void> | undefined
async function run(check: boolean) {
  patch({ syncing: true, status: '' })
  try {
    if (check) await reconcile()
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await upload()
        break
      } catch (error) {
        if (!(error instanceof SaveError && error.statusCode === 409) || attempt === 2) throw error
        await reconcile()
      }
    }
  } catch (error) {
    const code = error instanceof SaveError ? error.statusCode : 0
    if (code === 401 || (state.profile.key && !state.account)) detach()
    if (state.profile.key || code === 401 || location.hash === '#account')
      patch({
        status:
          code === 413
            ? tr('存档超过 256 KB，请导出备份。', 'Save exceeds 256 KiB. Export a backup.')
            : code === 401
              ? tr('登录已过期，请重新登录。', 'Session expired. Please sign in again.')
              : tr('同步未完成，进度已留在本机。', 'Sync pending. Progress stays on this device.'),
      })
  } finally {
    patch({ syncing: false })
  }
}
export function sync(check = true): Promise<void> {
  if (running) return running
  running = run(check).finally(() => {
    running = undefined
  })
  return running
}
export async function logout() {
  if (running) await running
  if (state.profile.dirty) await sync()
  if (state.profile.dirty || state.syncing)
    throw Error(tr('还有进度未同步，完成同步后再退出。', 'Sync pending changes before signing out.'))
  await api('account/logout', 'POST')
  detach()
}
export async function exportArchive(id: string) {
  const account = state.account
  if (!account) return
  const { data } = await readSave(account, id)
  if (account.ref === state.account?.ref) {
    const pending = legacyEdits(id, data)
    download('sprout-archive.json', JSON.stringify(pending ? merge(pending, data) : data))
  }
}

export async function init() {
  load()
  await sync()
  window.addEventListener('focus', () => void sync())
  window.addEventListener('online', () => void sync())
  window.addEventListener('storage', (event) => {
    if (event.key !== key || !event.newValue) return
    let next: Local
    try {
      if (localStorage.getItem(key) !== event.newValue) return
      next = JSON.parse(event.newValue)
      if (!valid(next.profile.data)) return
    } catch {
      return
    }
    if (next.profile.key && next.profile.key !== state.account?.ref) {
      // A different tab signed in. Verify the shared cookie before showing its save.
      if (running) void running.then(() => sync())
      else void sync()
      return
    }
    if (!next.profile.key) patch({ account: undefined })
    patch(next)
  })
}
export function download(filename: string, body: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([body], { type: 'application/octet-stream' }))
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
