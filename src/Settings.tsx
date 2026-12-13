import { ConfirmButton } from './ui/Actions'
import { Picker } from './ui/SelectField'
import { Slider } from './ui/Slider'
import { tr } from './language.ts'
import { useState, useEffect, useRef } from 'react'
import {
  Globe,
  Languages,
  Monitor,
  Sun,
  Moon,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileUp,
  RefreshCw,
  UserPlus,
  X,
  Pencil,
  Trash2,
  ChevronRight,
  Volume2,
} from 'lucide-react'
import {
  dropLinked,
  useStore,
  edit,
  setState,
  activate,
  connect,
  disconnect,
  add,
  recover,
  importData,
  sync,
  download,
} from './store'
import { fresh } from './model'
import { palettes, skins, sound } from './Board'
import { xiang } from './variant'
import { Disc } from './XBoard'
import { Piece } from './Art'
import { lessons } from './course'
export function Avatar({ i }: { i: number }) {
  return (
    <span
      className="avatar"
      style={{ background: ['#ffe5ac', '#ccedd6', '#d8e9fa', '#f6d6c0', '#ffe6ab', '#d2eced'][i] }}
    >
      {['🦊', '🐸', '🐧', '🐻', '🐯', '🐼'][i]}
    </span>
  )
}
export function Settings({ type, close }: { type: string; close: () => void }) {
  const { slots, profile, volume, muted, reverse, status } = useStore(),
    d = profile.data
  const [mode, page] = useState(type)
  const [account, setAccount] = useState<{
    logged: boolean
    name?: string
    links?: { id: string; name: string }[]
  }>()
  const viaSession = profile.key?.startsWith('@')
  const [selected, pick] = useState('')
  async function load() {
    const r = await fetch('/api/account', { cache: 'no-store' })
    if (!r.ok)
      throw Error(
        tr('账号暂不可用，仍可使用本地存档', 'Accounts unavailable. You can still play locally.'),
      )
    setAccount(await r.json())
  }
  useEffect(() => {
    if (mode === 'account') void task(load)
  }, [mode])
  async function action(path: string, headers: Record<string, string> = {}) {
    const r = await fetch('/api/account/' + path, { method: 'POST', headers })
    if (!r.ok)
      throw Error(
        r.status === 409
          ? tr('该存档已绑定或账号已达到上限', 'This save is already linked or the account is full.')
          : tr('操作未完成，请确认登录状态和同步码', 'Check your sign-in and sync code.'),
      )
    await load()
  }
  const [name, setName] = useState('')
  const [emoji, choose] = useState(0)
  const chosen = slots.find((s) => s.id === selected && !s.key?.startsWith('@'))
  const [secret, input] = useState('')
  const [busy, wait] = useState(false)
  const [error, feedback] = useState('')
  const [shown, show] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  function back() {
    page('users')
    feedback('')
    input('')
    show(false)
  }
  async function task(f: () => Promise<void>) {
    wait(true)
    feedback('')
    try {
      await f()
    } catch (e) {
      feedback(
        e instanceof Error && e.message.length < 65
          ? e.message
          : tr('操作未完成，请检查文件或网络', 'Check the file or your connection.'),
      )
    } finally {
      wait(false)
    }
  }
  function change(id: string) {
    location.hash = 'home'
    activate(id)
    close()
  }
  function style(p: Partial<typeof d>) {
    edit({ ...p, edited: Date.now() })
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="settings-heading"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal stack">
        <div className="row spread">
          <h2 id="settings-heading">
            {
              {
                style: tr('外观与声音', 'Appearance & sound'),
                users: tr('学习存档', 'Player profiles'),
                edit: tr('编辑棋手', 'Edit player'),
                new: tr('新建存档', 'New profile'),
                account: tr('Yahaha 账号', 'Yahaha account'),
                recover: tr('恢复云存档', 'Restore a cloud save'),
                cloud: tr('云端同步', 'Cloud sync'),
              }[mode]
            }
          </h2>
          <button aria-label={tr('关闭', 'Close')} onClick={close}>
            <X />
          </button>
        </div>
        {mode === 'account' ? (
          <>
            {account?.logged ? (
              <>
                <b>
                  {account.name} {tr('· 已登录', '· Signed in')}
                </b>
                <small>
                  {tr(
                    '两个棋站共用已绑定的档案。打开档案会在本设备保存本地副本。退出本站后，凭同步码保存的档案仍可使用。公用设备还需退出账号中心。',
                    'Both sites share linked profiles. Opening one saves a local copy. Profiles restored by sync code remain after sign-out. On shared devices, sign out of Yahaha Accounts too.',
                  )}
                </small>
                <a className="link" href="https://auth.yahaha.net/" target="_blank" rel="noreferrer">
                  {tr('打开 Yahaha 账号中心', 'Open Yahaha Accounts')} <ChevronRight />
                </a>
                {account.links?.map((a) => (
                  <div key={a.id} className="row spread">
                    <button
                      onClick={() =>
                        void task(async () => {
                          await recover('@' + a.id)
                          location.hash = 'home'
                          close()
                        })
                      }
                    >
                      {a.name}
                      <ChevronRight />
                    </button>
                    <ConfirmButton
                      disabled={busy}
                      label={tr('解绑', 'Unlink')}
                      message={tr(
                        '解除此档案与账号的关联？请确认已备份同步码。',
                        'Unlink this profile? Make sure you have a copy of its sync code.',
                      )}
                      onConfirm={() => {
                        if (slots.some((p) => p.key === '@' + a.id && p.dirty)) {
                          feedback(
                            tr(
                              '有改动尚未同步，请同步后再解绑',
                              'Sync pending changes before unlinking.',
                            ),
                          )
                          return
                        }
                        void task(async () => {
                          await action('unbind', { 'X-Profile': a.id })
                          dropLinked(a.id)
                        })
                      }}
                    ></ConfirmButton>
                  </div>
                ))}
                <b>{tr('绑定棋手档案', 'Link a player profile')}</b>
                <small>
                  {tr(
                    '选择要绑定的档案。本机档案需先开通云同步，再输入该档案的同步码确认。',
                    'Select a profile. For a local player, turn on cloud sync first. Enter its sync code to confirm.',
                  )}
                </small>
                <Picker
                  label={tr('待绑定档案', 'Profile to link')}
                  value={selected}
                  disabled={busy}
                  onPick={(id) => {
                    pick(id)
                    input('')
                    show(false)
                    feedback('')
                  }}
                  options={[
                    {
                      value: '',
                      label: tr('选择要绑定的棋手', 'Select a player'),
                      icon: <UserPlus aria-hidden="true" />,
                    },
                    ...slots
                      .filter((s) => !s.key?.startsWith('@'))
                      .map((s) => ({
                        value: s.id,
                        label: s.data.name,
                        icon: (
                          <span aria-hidden="true">
                            <Avatar i={s.data.avatar} />
                          </span>
                        ),
                        detail: s.key ? tr('云存档', 'Cloud save') : tr('仅本机', 'Local only'),
                      })),
                  ]}
                />
                {chosen && !chosen.key && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      void task(async () => {
                        await connect(chosen.id)
                        show(true)
                      })
                    }
                  >
                    {tr('为「', 'Enable cloud sync for “')}
                    {chosen.data.name}
                    {tr('」开通云存档', '”')}
                  </button>
                )}
                {chosen?.key && (
                  <>
                    {shown && (
                      <>
                        <small>
                          {tr(
                            '请保存同步码，持码者可访问这份档案。开通云存档后仍需确认绑定。',
                            'Save this code privately. Anyone with it can access this profile. Confirm below to link it.',
                          )}
                        </small>
                        <code>{chosen.key.match(/.{4}/g)?.join('-')}</code>
                      </>
                    )}
                    {!shown && (
                      <button className="link" onClick={() => show(true)}>
                        {tr('查看所选档案的同步码', 'Show this profile’s sync code')}
                      </button>
                    )}
                    <input
                      placeholder={tr('重新输入所选棋手的同步码', 'Enter this player’s sync code again')}
                      type="password"
                      autoComplete="off"
                      value={secret}
                      onChange={(e) => input(e.target.value)}
                    />
                    <button
                      className="primary"
                      disabled={busy || !secret}
                      onClick={() =>
                        void task(async () => {
                          const code = secret.toLowerCase().replace(/[\s-]/g, '')
                          if (code !== chosen.key)
                            throw Error(
                              tr('同步码与所选棋手不匹配', 'That code does not match this player.'),
                            )
                          await action('bind', {
                            Authorization: 'Bearer ' + code,
                            'X-Player': chosen.data.player,
                          })
                          show(false)
                          pick('')
                          input('')
                          feedback(tr('已绑定', 'Linked'))
                        })
                      }
                    >
                      {tr('确认绑定', 'Confirm link')}
                    </button>
                  </>
                )}
                <button
                  disabled={busy}
                  onClick={() =>
                    void task(async () => {
                      if (slots.some((p) => p.key?.startsWith('@') && p.dirty))
                        throw Error(
                          tr(
                            '有档案还没同步，请同步完成后再退出',
                            'Sync pending changes before signing out.',
                          ),
                        )
                      await action('logout')
                      dropLinked()
                      location.hash = 'home'
                      back()
                    })
                  }
                >
                  {tr('退出本站账号', 'Sign out of this site')}
                </button>
              </>
            ) : (
              <>
                <p>
                  {tr(
                    '两站共用一个 Yahaha 账号。登录后可以逐个关联棋手，游客和同步码仍可独立使用。',
                    'Use one Yahaha account on both sites. Link individual players after signing in. Guest profiles and sync codes also work on their own.',
                  )}
                </p>
                {location.hash === '#auth-unavailable' && (
                  <small>
                    {tr(
                      '暂时无法连接账号中心，请稍后再试。',
                      'Cannot reach Yahaha Accounts. Try again later.',
                    )}
                  </small>
                )}
                {location.hash === '#auth-failed' && (
                  <small>
                    {tr(
                      '登录已取消或验证未通过，请重试。',
                      'Sign-in was canceled or could not be verified. Please try again.',
                    )}
                  </small>
                )}
                <a href="/auth/login" className="primary">
                  {tr('使用 Yahaha 登录或注册', 'Sign in or register with Yahaha')}
                </a>
              </>
            )}
          </>
        ) : mode === 'style' ? (
          <>
            <div className="preferences">
              <div>
                <b>
                  <Languages aria-hidden="true" />
                  {tr('语言', 'Language')}
                </b>
                <Picker
                  label={tr('语言', 'Language')}
                  preference="language"
                  options={[
                    {
                      value: 'auto',
                      label: tr('跟随浏览器', 'Browser default'),
                      icon: <Globe aria-hidden="true" />,
                    },
                    { value: 'zh', label: '中文' },
                    { value: 'en', label: 'English' },
                  ]}
                />
              </div>
              <div>
                <b>
                  <Monitor aria-hidden="true" />
                  {tr('外观', 'Theme')}
                </b>
                <Picker
                  label={tr('外观', 'Theme')}
                  preference="theme"
                  options={[
                    {
                      value: 'auto',
                      label: tr('跟随系统', 'System'),
                      icon: <Monitor aria-hidden="true" />,
                    },
                    { value: 'light', label: tr('浅色', 'Light'), icon: <Sun aria-hidden="true" /> },
                    { value: 'dark', label: tr('深色', 'Dark'), icon: <Moon aria-hidden="true" /> },
                  ]}
                />
              </div>
            </div>
            <b>{tr('棋盘皮肤', 'Board themes')}</b>
            <div className="row choices">
              {palettes().map(([light, dark, n], i) => (
                <button
                  key={n}
                  className={'sample ' + (d.board === i ? 'selected' : '')}
                  onClick={() => style({ board: i })}
                >
                  <span
                    style={{
                      background:
                        'conic-gradient(' +
                        light +
                        ' 25%,' +
                        dark +
                        ' 25% 50%,' +
                        light +
                        ' 50% 75%,' +
                        dark +
                        ' 75%)',
                    }}
                  />
                  {n}
                </button>
              ))}
            </div>
            <b>{tr('棋子皮肤', 'Piece styles')}</b>
            <div className="row choices">
              {skins().map((s, i) => (
                <button
                  key={s}
                  className={'skin ' + (d.pieces === i ? 'selected' : '')}
                  onClick={() => style({ pieces: i })}
                >
                  {xiang ? (
                    <span className="xsample">
                      <Disc text="帅" black={false} skin={i} />
                      <Disc text="将" black skin={i} />
                    </span>
                  ) : (
                    <span>
                      <Piece kind="n" black={false} skin={i} />
                      <Piece kind="q" black skin={i} />
                    </span>
                  )}
                  {s}
                </button>
              ))}
            </div>
            <label className="row">
              <Volume2 />
              {tr('音效', 'Sound')}
              <Slider
                label={tr('音量', 'Volume')}
                max={100}
                value={muted ? 0 : volume * 100}
                onChange={(next) => {
                  const volume = next / 100
                  setState({ volume, muted: volume === 0 })
                  sound(volume)
                }}
              />
            </label>
            <label className="row reverse-control">
              <input
                type="checkbox"
                role="switch"
                checked={reverse}
                onChange={() => setState({ reverse: !reverse })}
              />
              <span aria-hidden="true" className="reverse-track" />
              {tr('默认从对手视角看棋盘', 'Start from the opponent’s side')}
            </label>
            <small>
              {tr(
                '皮肤跟随存档。音量与默认视角仅保存在本机，视角在下次进入棋盘时生效。',
                'Themes follow your profile. Volume and orientation stay on this device. Orientation applies next time you open a board.',
              )}
            </small>
          </>
        ) : mode === 'users' ? (
          <>
            <button className="secondary" onClick={() => page('account')}>
              {tr('Yahaha 账号', 'Yahaha account')}
              <ChevronRight />
            </button>
            <div>
              {slots.map((p) => (
                <button
                  className={'item ' + (profile.id === p.id ? 'selected' : '')}
                  key={p.id}
                  onClick={() => change(p.id)}
                >
                  <Avatar i={p.data.avatar} />
                  <span>
                    <b>{p.data.name}</b>
                    <small>
                      {lessons.filter((l) => p.data.study[l.id]?.done).length} {tr('课 ·', ' lessons ·')}{' '}
                      {p.data.games.filter((g) => !!g.x === xiang && !g.record).length}{' '}
                      {tr('盘 ·', ' games ·')}{' '}
                      {p.key?.startsWith('@')
                        ? tr('账号档案', 'Account profile')
                        : p.key
                          ? tr('云存档', 'Cloud save')
                          : tr('仅本机', 'Local only')}
                    </small>
                  </span>
                  {p.id === profile.id && <Check className="push" />}
                </button>
              ))}
            </div>
            <div className="row choices">
              <button
                className="primary"
                onClick={() => {
                  page('new')
                  choose(slots.length % 6)
                  setName('')
                }}
              >
                <UserPlus />
                {tr('新建存档', 'New profile')}
              </button>
              <button
                className="secondary"
                onClick={() => {
                  page('edit')
                  setName(d.name)
                  choose(d.avatar)
                }}
              >
                <Pencil />
                {tr('编辑当前', 'Edit player')}
              </button>
            </div>
            <button className="item" onClick={() => page('cloud')}>
              <Cloud />
              <span>
                {tr('云端同步', 'Cloud sync')}
                <small>
                  {profile.key
                    ? status ||
                      (profile.dirty ? tr('等待上传', 'Waiting to upload') : tr('已同步', 'Synced'))
                    : tr('一键开通，无需邮箱', 'Get started without email')}
                </small>
              </span>
              <ChevronRight className="push" />
            </button>
            <button className="item" onClick={() => page('recover')}>
              <RefreshCw />
              {tr('输入同步码恢复', 'Restore with a sync code')}
            </button>
            <div className="row spread">
              <button onClick={() => download('chess-sprout.json', JSON.stringify(d))}>
                <Download />
                {tr('导出备份', 'Export backup')}
              </button>
              <label className="row upload">
                <FileUp />
                {tr('导入备份', 'Import backup')}
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f)
                      void task(async () => {
                        if (f.size > 3000000) throw Error(tr('文件过大', 'File too large'))
                        importData(JSON.parse(await f.text()))
                        location.hash = 'home'
                        close()
                      })
                  }}
                />
              </label>
            </div>
            <small>
              {tr(
                '备份包含当前棋手和棋局，不含同步码。导入会新建独立的本地存档。',
                'Backups include this player and their games, without the sync code. Import creates a separate profile.',
              )}
            </small>
          </>
        ) : mode === 'cloud' ? (
          <>
            <p>
              {tr('将「', 'Save “')}
              {d.name}
              {tr(
                '」的昵称、头像、皮肤、课程进度和棋局保存到云端。换设备时选择“输入同步码恢复”。',
                '” to the cloud, including name, avatar, themes, lessons and games. Use the sync code to restore on another device.',
              )}
            </p>
            {viaSession ? (
              <small>
                {tr(
                  '通过 Yahaha 账号访问，原同步码仅能在持有码的设备查看。',
                  'Accessed through Yahaha. Only devices holding the original code can show it.',
                )}
              </small>
            ) : (
              <div className="callout">
                {tr(
                  '持码者可以读取、修改或删除云存档。请私下保管，丢失后无法通过邮箱找回。公用设备用完请移除本机存档。',
                  'Anyone with the code can read, change or delete this save. There is no email recovery. Remove local copies from shared devices.',
                )}
              </div>
            )}
            {profile.key ? (
              <>
                {!viaSession && (
                  <>
                    <div className="row spread">
                      <button className="secondary" onClick={() => show(!shown)}>
                        {shown ? tr('隐藏', 'Hide ') : tr('查看', 'Show ')}
                        {tr('同步码', 'sync code')}
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          void task(async () => {
                            await navigator.clipboard.writeText(profile.key!)
                            feedback(tr('同步码已复制', 'Sync code copied'))
                          })
                        }
                      >
                        <Copy />
                        {tr('复制', 'Copy')}
                      </button>
                    </div>
                    {shown && <code>{profile.key.match(/.{4}/g)?.join('-')}</code>}
                  </>
                )}
                <small>
                  {status ||
                    (profile.dirty ? tr('等待上传', 'Waiting to upload') : tr('已同步', 'Synced'))}
                </small>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void task(() => sync(profile.id))}
                >
                  <RefreshCw />
                  {tr('立即同步', 'Sync now')}
                </button>
                {!viaSession && (
                  <>
                    <ConfirmButton
                      disabled={busy}
                      label={tr('停止同步', 'Stop syncing')}
                      message={tr(
                        '停止此设备的同步？请先保存同步码。本地与云端数据都会保留。',
                        'Stop syncing on this device? Save your code first. Both local and cloud copies will remain.',
                      )}
                      onConfirm={() => {
                        void task(async () => {
                          await disconnect(false)
                          back()
                        })
                      }}
                    >
                      <CloudOff />
                    </ConfirmButton>
                    <ConfirmButton
                      className="danger"
                      disabled={busy}
                      label={tr('删除云端副本', 'Delete cloud copy')}
                      message={tr(
                        '永久删除这份云端存档？本地副本会保留，旧同步码将失效。',
                        'Delete this cloud save permanently? The local copy stays, but the code will stop working.',
                      )}
                      onConfirm={() => {
                        void task(async () => {
                          await disconnect(true)
                          back()
                        })
                      }}
                    >
                      <Trash2 />
                    </ConfirmButton>
                  </>
                )}
              </>
            ) : (
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void task(async () => {
                    await connect()
                    show(true)
                  })
                }
              >
                <Cloud />
                {tr('开通云存档', 'Enable cloud sync')}
              </button>
            )}
          </>
        ) : mode === 'recover' ? (
          <>
            <input
              type="password"
              placeholder={tr('输入 32 位同步码', 'Enter the 32-character sync code')}
              autoComplete="off"
              value={secret}
              onChange={(e) => input(e.target.value)}
            />
            <small>
              {tr(
                '已有本地存档会保留。同步码可在原设备的“云端同步”中找到。',
                'Local profiles will stay. Find your code in Cloud sync on the original device.',
              )}
            </small>
            <button
              className="primary"
              disabled={busy || !secret}
              onClick={() =>
                void task(async () => {
                  await recover(secret)
                  location.hash = 'home'
                  close()
                })
              }
            >
              {tr('恢复存档', 'Restore')}
            </button>
          </>
        ) : (
          <>
            <input
              value={name}
              placeholder={tr('棋手昵称', 'Player name')}
              maxLength={20}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="row spread">
              {Array.from({ length: 6 }, (_, i) => (
                <button
                  aria-label={tr('头像 ', 'Avatar ') + (i + 1)}
                  className={emoji === i ? 'selected' : ''}
                  onClick={() => choose(i)}
                  key={i}
                >
                  <Avatar i={i} />
                </button>
              ))}
            </div>
            <button
              className="primary"
              disabled={!name.trim()}
              onClick={() => {
                if (mode === 'edit') style({ name: name.trim(), avatar: emoji })
                else {
                  add(fresh(name.trim(), emoji))
                  location.hash = 'home'
                }
                back()
              }}
            >
              {tr('保存', 'Save')}
            </button>
            {mode === 'edit' && (
              <ConfirmButton
                className="danger"
                label={tr('移除本机存档', 'Remove local copy')}
                message={tr(
                  '移除本机存档及其中的所有棋局？仅本机的进度将丢失。云端副本不受影响。',
                  'Remove this profile and all its local games? Unsynced progress will be lost. The cloud copy will remain.',
                )}
                onConfirm={() => {
                  const rest = slots.filter((s) => s.id !== profile.id)
                  if (!rest.length) rest.push(fresh(tr('小棋手', 'Player')))
                  setState({ slots: rest, active: rest[0].id })
                  location.hash = 'home'
                  close()
                }}
              >
                <Trash2 />
              </ConfirmButton>
            )}
          </>
        )}
        {error && <span role="status">{error}</span>}
        {mode !== 'style' && mode !== 'users' && (
          <button className="link" onClick={back}>
            {tr('返回存档列表', 'Back to profiles')}
          </button>
        )}
      </div>
    </dialog>
  )
}
