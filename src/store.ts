import { useSyncExternalStore } from 'react'
import { fresh, merge, valid, uid, type Profile, type Save } from './model.ts'
import { lessons, replay } from './course'
import { INITIAL_FEN } from './xgame'
import { DEFAULT_POSITION } from 'chess.js'
type State = { slots: Profile[]; active: string; volume: number; muted: boolean; reverse: boolean }
const key = 'chess-sprout-v1'
const initial = fresh('小棋手')
let state: State = { slots: [initial], active: initial.id, volume: 0.65, muted: false, reverse: false }
let warning = ''
try {
  const saved = localStorage.getItem(key)
  if (saved) {
    const parsed: State = JSON.parse(saved)
    if (!parsed.slots.some((p) => p.id === parsed.active) || !parsed.slots.every((p) => valid(p.data)))
      throw Error()
    state = parsed
  }
} catch {
  warning = '无法读取本地存档。为避免覆盖，当前仅在内存中运行，请先导出。'
}
const listeners = new Set<() => void>()
const sub = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
export function useStore() {
  const s = useSyncExternalStore(sub, () => state)
  return {
    ...s,
    profile: s.slots.find((p) => p.id === s.active)!,
    warning,
    status: statuses.get(s.active) || '',
  }
}
export function setState(patch: Partial<State>) {
  state = { ...state, ...patch }
  try {
    if (!warning) localStorage.setItem(key, JSON.stringify(state))
  } catch {
    warning = '本地空间不足或不可用。请先导出存档。'
  }
  listeners.forEach((fn) => fn())
}
// Require a current session before exposing any cached account-only profile.
export async function checkSession() {
  const linked = state.slots.filter((p) => p.key?.startsWith('@'))
  if (!linked.length) return
  try {
    const r = await fetch('/api/account', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw Error()
    const a = (await r.json()) as { links?: { id: string }[] }
    for (const p of linked) if (!a.links?.some((l) => '@' + l.id === p.key)) lockProfile(p)
  } catch {
    // Leave local / sync-code profiles available while the network is down.
    for (const p of linked) lockProfile(p)
  }
}
function lockProfile(p: Profile) {
  // Pending writes stay private until a later authorized read of this binding.
  if (p.dirty) {
    try {
      localStorage.setItem(key + '-pending-' + p.key, JSON.stringify(p.data))
    } catch {
      warning = '请先导出未同步的修改'
      return
    }
  }
  dropLinked(p.key!.slice(1))
}
const timers = new Map<string, number>()
const statuses = new Map<string, string>()
const busy = new Set<string>()
const find = (id: string) => state.slots.find((p) => p.id === id)
function replace(id: string, p: Partial<Profile>) {
  setState({ slots: state.slots.map((s) => (s.id === id ? { ...s, ...p } : s)) })
}
export function edit(change: Partial<Save>) {
  const id = state.active,
    p = find(id)!
  replace(id, { data: { ...p.data, ...change }, dirty: true })
  if (p.key) queue(id)
}
function queue(id: string, ms = 650) {
  window.clearTimeout(timers.get(id))
  timers.set(
    id,
    window.setTimeout(() => void sync(id), ms),
  )
}
export function activate(id: string) {
  if (find(id)) {
    setState({ active: id })
    void sync(id)
  }
}
export function add(p: Profile) {
  setState({ slots: [...state.slots, p], active: p.id })
}
function validate(data: unknown) {
  if (!valid(data)) throw Error('存档格式不正确')
  for (const g of data.games) replay(g.x ? INITIAL_FEN : DEFAULT_POSITION, g.moves)
  for (const l of lessons) {
    const progress = data.study[l.id]
    if (!progress || l.targets || l.quiz) continue
    replay(l.fen, progress.line)
  }
  return data
}
export function importData(data: unknown) {
  add({ id: uid(), data: validate(data) })
}
async function api(method: string, token?: string, data?: Save, rev?: number) {
  const headers: Record<string, string> = {}
  if (token?.startsWith('@')) headers['X-Profile'] = token.slice(1)
  else if (token) headers.Authorization = 'Bearer ' + token
  if (data) headers['Content-Type'] = 'application/json'
  if (rev) headers['If-Match'] = String(rev)
  const res = await fetch('/api/save', {
    method,
    headers,
    body: data && JSON.stringify(data),
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok)
    throw Error(
      (
        {
          401: '请重新登录 Yahaha，检查档案是否仍已绑定',
          404: '未找到存档，请核对同步码',
          429: '操作过于频繁，请稍后再试',
          409: '版本冲突',
          413: '存档超出 256 KB，请导出备份并新建存档',
        } as Record<number, string>
      )[res.status] || '云端不可用，请稍后重试',
    )
  return (await res.json()) as { key: string; rev: number; data: Save }
}
export async function recover(text: string) {
  const code = text.startsWith('@') ? text : text.toLowerCase().replace(/[\s-]/g, '')
  if (!/^[0-9a-f]{32}$/.test(code) && !/^@[0-9a-f-]{36}$/.test(code))
    throw Error('请输入完整的 32 位同步码')
  const old = state.slots.find((p) => p.key === code)
  if (old && !code.startsWith('@')) return activate(old.id)
  const r = await api('GET', code)
  if (old) {
    activate(old.id)
    return
  }
  const data = validate(r.data)
  let pending: Save | undefined
  if (code.startsWith('@')) {
    const cache = localStorage.getItem(key + '-pending-' + code)
    if (cache) pending = validate(JSON.parse(cache))
  }
  const id = uid()
  add({ id, data: pending ? merge(pending, data) : data, rev: r.rev, key: code, dirty: !!pending })
  if (pending) {
    if (!warning) localStorage.removeItem(key + '-pending-' + code)
    queue(id)
  }
}
export async function connect(id = state.active) {
  const p = find(id)!
  if (p.key || busy.has(p.id)) return
  const r = await api('POST', undefined, p.data)
  if (!r.key || !r.rev) throw Error('云端服务未启用')
  replace(p.id, { key: r.key, rev: r.rev, dirty: find(p.id)?.data !== p.data })
  if (find(p.id)?.dirty) queue(p.id)
}
export function dropLinked(link?: string) {
  const slots = state.slots.filter((p) => !p.key?.startsWith('@') || (link && p.key !== '@' + link))
  if (!slots.length) slots.push(fresh('小棋手'))
  setState({ slots, active: slots.some((p) => p.id === state.active) ? state.active : slots[0].id })
}
export async function disconnect(remove: boolean) {
  const p = find(state.active)!
  if (!p.key || busy.has(p.id)) throw Error('同步中，请稍后再试')
  if (remove) await api('DELETE', p.key, undefined, p.rev)
  statuses.delete(p.id)
  replace(p.id, { key: undefined, rev: undefined, dirty: false })
}
export async function sync(id: string) {
  const p = find(id)
  if (!p?.key || busy.has(id)) return
  busy.add(id)
  statuses.set(id, '同步中')
  setState({})
  try {
    if (p.dirty) {
      try {
        const r = await api('PUT', p.key, p.data, p.rev)
        replace(id, { rev: r.rev, dirty: find(id)?.data !== p.data })
      } catch (e) {
        if (!(e instanceof Error && e.message === '版本冲突')) throw e
        const r = await api('GET', p.key)
        replace(id, { data: merge(find(id)!.data, validate(r.data)), rev: r.rev, dirty: true })
      }
    } else {
      const r = await api('GET', p.key)
      const current = find(id)!
      if (r.rev >= (current.rev || 0) && r.rev !== current.rev) {
        const data = validate(r.data)
        replace(id, { rev: r.rev, data: current.dirty ? merge(current.data, data) : data })
      }
    }
    statuses.delete(id)
    if (find(id)?.dirty) queue(id)
  } catch (e) {
    statuses.set(
      id,
      e instanceof Error && e.message.includes('存档') ? e.message : '同步失败，进度已留在本机',
    )
  } finally {
    busy.delete(id)
    setState({})
  }
}
window.addEventListener('focus', () => void checkSession().then(() => sync(state.active)))
window.addEventListener('online', () =>
  state.slots.forEach((p) => {
    if (p.dirty || p.id === state.active) void sync(p.id)
  }),
)
window.addEventListener('storage', (event) => {
  if (event.key !== key || !event.newValue) return
  const next = JSON.parse(event.newValue) as State
  if (next.slots.every((p) => valid(p.data))) {
    state = {
      ...next,
      active: next.slots.some((p) => p.id === state.active) ? state.active : next.active,
    }
    listeners.forEach((f) => f())
  }
})
export async function init() {
  await checkSession()
  state.slots.forEach((p) => {
    if (p.dirty || p.id === state.active) void sync(p.id)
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
