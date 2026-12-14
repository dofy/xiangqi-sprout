import { setSoundLevel } from './audio.ts'
import { openVault, type Vault } from './vault.ts'
import { inEnglish, tr } from './language.ts'
import { avatars, avatarColors } from './avatars.ts'
import { nickname } from './names.ts'
import { useSyncExternalStore } from 'react'
import { fresh, merge, valid, type Profile, type Save } from './model.ts'
import { type Change, acknowledge, applyPage, modified, nextBatch, validChange } from './changes.ts'
import { lessons, replay } from './course.ts'
import { INITIAL_FEN } from './xgame.ts'
import { DEFAULT_POSITION } from 'chess.js'

type Settings = { volume: number; muted: boolean; reverse: boolean }
type Local = Settings & { profile: Profile; parked: Record<string, Profile> }
type Account = {
  logged: true
  ref: string
  player?: string
  rev?: number
  name: string
  avatar: number
  avatarColor?: number
}
type SyncNotice = { title: string; detail: string }
type State = Local & { account?: Account; warning: string; status: SyncNotice | null; syncing: boolean }
let vault: Vault | undefined
let lastWrite = Promise.resolve()
export async function flushLocal() {
  await lastWrite
}
function randomIdentity() {
  const avatar = Math.floor(Math.random() * avatars.length)
  const avatarColor = 1 + Math.floor(Math.random() * (avatarColors.length - 1))
  const name = nickname(tr(avatars[avatar].zh, avatars[avatar].en), inEnglish())
  return { name, avatar, avatarColor, profileMode: 'default' as const }
}
function guest() {
  const identity = randomIdentity()
  const profile = fresh(identity.name, identity.avatar)
  // Untouched defaults on a second device must not replace a customized profile.
  Object.assign(profile.data, identity, { edited: 0 })
  return profile
}
let state: State = {
  profile: guest(),
  parked: {},
  volume: 0.65,
  muted: false,
  reverse: false,
  warning: '',
  status: null,
  syncing: false,
}
setSoundLevel(state.volume)
const listeners = new Set<() => void>()
function patch(change: Partial<State>) {
  state = { ...state, ...change }
  if ('muted' in change || 'volume' in change) setSoundLevel(state.muted ? 0 : state.volume)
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
function localFailure() {
  patch({
    warning: tr(
      '本机加密存储不可用。未同步的修改可能在关闭页面后丢失。',
      'Encrypted storage unavailable. Unsynced changes may be lost when you leave.',
    ),
  })
}
function persist() {
  if (!vault) return
  const { profile, volume, muted, reverse, parked } = state
  lastWrite = vault
    .write(JSON.stringify({ profile, volume, muted, reverse, parked }))
    .catch(localFailure)
}
export function setState(change: Partial<Settings>) {
  patch(change)
  persist()
}
function select(profile: Profile) {
  patch({ profile })
  persist()
}
function decoded(text: string): Local {
  const { profile, volume, muted, reverse, parked } = JSON.parse(text) as Local
  if (
    !valid(profile.data) ||
    !parked ||
    !Object.entries(parked).every(([k, p]) => p.key === k && valid(p.data))
  )
    throw Error()
  return { profile, volume, muted, reverse, parked }
}
async function load(open: () => Promise<Vault>) {
  try {
    // Discard pre-release plaintext data without touching other site preferences.
    for (const k of Object.keys(localStorage))
      if (/^chess-sprout-v[12]($|-)/.test(k)) localStorage.removeItem(k)
  } catch {
    /* Storage policies can block localStorage independently. */
  }
  try {
    const v = await open()
    const saved = await v.read()
    if (saved) patch(decoded(saved))
    vault = v
    const { data, key } = state.profile
    // Upgrade only the old, untouched guest placeholder. Preserve the player ID and all activity.
    if (
      !key &&
      !data.profileMode &&
      data.avatar === 0 &&
      data.avatarColor === undefined &&
      (data.name === '小棋手' || data.name === 'Player')
    ) {
      select({ ...state.profile, data: { ...data, ...randomIdentity() } })
    } else if (!saved) persist()
  } catch {
    localFailure()
  }
}
let timer: number
function queue() {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void sync(false), 650)
}
export function edit(change: Partial<Save>) {
  const { profile } = state
  const data = { ...profile.data, ...change }
  select({ ...profile, data, pending: modified(profile.data, data, profile.pending) })
  if (profile.key) queue()
}
export function resetGuest() {
  if (!state.profile.key) select(guest())
}
class SaveError extends Error {
  readonly statusCode: number
  constructor(statusCode: number) {
    super(String(statusCode))
    this.statusCode = statusCode
  }
}
async function api<T>(
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
  data?: unknown,
) {
  if (data) headers['Content-Type'] = 'application/json'
  const r = await fetch('/api/' + path, {
    method,
    headers,
    body: JSON.stringify(data),
    cache: 'no-store',
    signal: AbortSignal.timeout(method === 'GET' ? 6000 : 12000),
  })
  if (!r.ok) throw new SaveError(r.status)
  return (await r.json()) as T
}
function detach() {
  window.clearTimeout(timer)
  const { profile } = state
  if (profile.key && profile.pending?.length) {
    // Park the queue with the local snapshot in one encrypted write.
    patch({ parked: { ...state.parked, [profile.key]: profile } })
  }
  patch({ account: undefined, status: null })
  if (profile.key) select(guest())
}
function samePlayer(p: Profile) {
  return state.profile.id === p.id && state.profile.key === p.key
}
function attach(user: Account) {
  const local = state.profile
  if (local.key) return
  const prior = state.parked[user.ref]
  let p = local
  if (prior) {
    if (prior.key !== user.ref || !valid(prior.data)) throw Error()
    const data = merge(local.data, prior.data)
    p = { ...prior, data, pending: modified(prior.data, data, prior.pending) }
    const parked = { ...state.parked }
    delete parked[user.ref]
    patch({ parked })
  }
  select({ ...p, key: user.ref, rev: p.rev ?? 0 })
}

async function reconcile() {
  const before = state.profile
  const user = await api<Account | { logged: false }>('account')
  if (!samePlayer(before)) return
  if (!user.logged) return detach()
  if (!user.ref) throw Error()
  if (state.profile.key && state.profile.key !== user.ref) detach()
  patch({ account: user })
  attach(user)
  const initial = state.profile
  const headers = { 'X-Account': user.ref }
  if (!user.player) {
    const { player, name, avatar, avatarColor, profileMode } = initial.data
    const created = await api<Pick<Account, 'name' | 'avatar' | 'avatarColor' | 'player' | 'rev'>>(
      'save',
      'POST',
      headers,
      {
        player,
        name,
        avatar,
        avatarColor,
        profileMode,
      },
    )
    if (!samePlayer(initial)) return
    Object.assign(user, created)
    patch({ account: { ...user } })
  }
  if (!user.player || user.rev === undefined) throw Error()
  const p = state.profile
  const data = {
    ...p.data,
    name: user.name,
    avatar: user.avatar,
    avatarColor: user.avatarColor ?? 0,
    player: user.player,
  }
  // Preserve the original seat identity of any guest games before adopting the cloud player.
  if (p.data.player !== user.player)
    data.games = p.data.games.map((g) =>
      g.room && !g.roomPlayer ? { ...g, roomPlayer: p.data.player } : g,
    )
  if (
    p.data.player !== user.player ||
    p.data.name !== user.name ||
    p.data.avatar !== user.avatar ||
    (p.data.avatarColor ?? 0) !== data.avatarColor
  )
    select({ ...p, data })
  while ((state.profile.rev ?? 0) < user.rev) {
    const prev = state.profile
    const page = await api<{ rev: number; changes: Change[] }>(
      'save?since=' + (prev.rev ?? 0),
      'GET',
      headers,
    )
    if (!samePlayer(prev) || state.profile.rev !== prev.rev) return
    if (!(page.rev > (prev.rev ?? 0)) || !page.changes.every(validChange)) throw Error()
    for (const c of page.changes) {
      if (c.kind === 'game')
        replay(c.value.fen ?? (c.value.x ? INITIAL_FEN : DEFAULT_POSITION), c.value.moves)
      if (c.kind === 'study') {
        const lesson = lessons.find((l) => l.id === c.id)
        if (lesson && !lesson.quiz && !lesson.targets) replay(lesson.fen, c.value.line)
      }
    }
    select(applyPage(state.profile, page.changes, page.rev))
  }
}

async function upload() {
  while (state.profile.pending?.length) {
    const p = state.profile
    if (!p.key || p.key !== state.account?.ref || !state.account.player) return
    const changes = nextBatch(p)
    const result = await api<{ rev: number }>(
      'save',
      'PATCH',
      {
        'X-Account': p.key,
        'If-Match': String(p.rev ?? 0),
      },
      changes,
    )
    if (!samePlayer(p) || p.rev !== state.profile.rev) return
    select(acknowledge(state.profile, changes, result.rev))
  }
}

let running: Promise<void> | undefined
async function run(check: boolean) {
  patch({ syncing: true, status: null })
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (check || attempt || !state.account?.player) await reconcile()
        await upload()
        break
      } catch (error) {
        if (!(error instanceof SaveError && error.statusCode === 409) || attempt === 2) throw error
      }
    }
  } catch (error) {
    const code = error instanceof SaveError ? error.statusCode : 0
    if (code === 401 || (state.profile.key && !state.account)) detach()
    if (state.profile.key || code === 401 || location.hash === '#account')
      patch({
        status:
          code === 401
            ? {
                title: tr('登录已过期', 'Session expired'),
                detail: tr('请重新登录。', 'Please sign in again.'),
              }
            : {
                title: tr('同步未完成', 'Sync incomplete'),
                detail:
                  code === 413
                    ? tr('本次同步内容过大，上传未完成。', 'Sync batch too large. Upload incomplete.')
                    : state.warning || tr('进度已保存在本机', 'Progress saved on this device'),
              },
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
  if (state.profile.pending?.length) await sync()
  if (state.profile.pending?.length || state.syncing)
    throw Error(tr('还有进度未同步，完成同步后再退出。', 'Sync pending changes before signing out.'))
  await api('account/logout', 'POST')
  detach()
  await flushLocal()
}
export async function init(open: () => Promise<Vault> = openVault) {
  await load(open)
  await sync()
  window.addEventListener('focus', () => void sync())
  window.addEventListener('online', () => void sync())
  vault?.subscribe(async () => {
    const before = state.profile
    try {
      const text = await vault!.read()
      if (!text || before !== state.profile) return
      const next = decoded(text)
      if (next.profile.key && next.profile.key !== state.account?.ref) {
        if (running) await running
        await sync()
        return
      }
      if (!next.profile.key) patch({ account: undefined })
      if (
        next.profile.key &&
        next.profile.key === before.key &&
        (next.profile.rev ?? 0) < (before.rev ?? 0)
      )
        return
      patch(next)
    } catch {
      localFailure()
    }
  })
  await flushLocal()
}
export function download(filename: string, body: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([body], { type: 'application/octet-stream' }))
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
