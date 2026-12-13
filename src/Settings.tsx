import { useState, useEffect, useRef } from 'react'
import {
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
    if (!r.ok) throw Error('账号暂不可用，仍可使用本地存档')
    setAccount(await r.json())
  }
  useEffect(() => {
    if (mode === 'account') void task(load)
  }, [mode])
  async function action(path: string, headers: Record<string, string> = {}) {
    const r = await fetch('/api/account/' + path, { method: 'POST', headers })
    if (!r.ok)
      throw Error(
        r.status === 409 ? '该存档已绑定或账号已达到上限' : '操作未完成，请确认登录状态和同步码',
      )
    await load()
  }
  const [name, setName] = useState('')
  const [emoji, choose] = useState(0)
  const chosen = slots.find((s) => s.id === selected && !s.key?.startsWith('@'))
  const [secret, input] = useState('')
  const [busy, wait] = useState(false)
  const [error, alert] = useState('')
  const [shown, show] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  function back() {
    page('users')
    alert('')
    input('')
    show(false)
  }
  async function task(f: () => Promise<void>) {
    wait(true)
    alert('')
    try {
      await f()
    } catch (e) {
      alert(e instanceof Error && e.message.length < 65 ? e.message : '操作未完成，请检查文件或网络')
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
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal stack">
        <div className="row spread">
          <h2>
            {
              {
                style: '外观与声音',
                users: '学习存档',
                edit: '编辑棋手',
                new: '新建存档',
                account: 'Yahaha 账号',
                recover: '恢复云存档',
                cloud: '云端同步',
              }[mode]
            }
          </h2>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {mode === 'account' ? (
          <>
            {account?.logged ? (
              <>
                <b>{account.name} · 已登录</b>
                <small>
                  两个棋站共用已绑定的档案。打开档案会在本设备保存本地副本。退出本站后，凭同步码保存的档案仍可使用。公用设备还需退出账号中心。
                </small>
                <a className="link" href="https://auth.yahaha.net/" target="_blank" rel="noreferrer">
                  打开 Yahaha 账号中心 <ChevronRight />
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
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (slots.some((p) => p.key === '@' + a.id && p.dirty)) {
                          alert('有改动尚未同步，请同步后再解绑')
                          return
                        }
                        if (confirm('解除此档案与账号的关联？请确认已备份同步码。'))
                          void task(async () => {
                            await action('unbind', { 'X-Profile': a.id })
                            dropLinked(a.id)
                          })
                      }}
                    >
                      解绑
                    </button>
                  </div>
                ))}
                <b>绑定棋手档案</b>
                <small>选择要绑定的档案。本机档案需先开通云同步，再输入该档案的同步码确认。</small>
                <select
                  aria-label="待绑定档案"
                  value={selected}
                  onChange={(e) => {
                    pick(e.target.value)
                    input('')
                    show(false)
                    alert('')
                  }}
                >
                  <option value="">选择要绑定的棋手</option>
                  {slots
                    .filter((s) => !s.key?.startsWith('@'))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.data.name} · {s.key ? '云存档' : '仅本机'}
                      </option>
                    ))}
                </select>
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
                    为「{chosen.data.name}」开通云存档
                  </button>
                )}
                {chosen?.key && (
                  <>
                    {shown && (
                      <>
                        <small>请保存同步码，持码者可访问这份档案。开通云存档后仍需确认绑定。</small>
                        <code>{chosen.key.match(/.{4}/g)?.join('-')}</code>
                      </>
                    )}
                    {!shown && (
                      <button className="link" onClick={() => show(true)}>
                        查看所选档案的同步码
                      </button>
                    )}
                    <input
                      placeholder="重新输入所选棋手的同步码"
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
                          if (code !== chosen.key) throw Error('同步码与所选棋手不匹配')
                          await action('bind', {
                            Authorization: 'Bearer ' + code,
                            'X-Player': chosen.data.player,
                          })
                          show(false)
                          pick('')
                          input('')
                          alert('已绑定')
                        })
                      }
                    >
                      确认绑定
                    </button>
                  </>
                )}
                <button
                  disabled={busy}
                  onClick={() =>
                    void task(async () => {
                      if (slots.some((p) => p.key?.startsWith('@') && p.dirty))
                        throw Error('有档案还没同步，请同步完成后再退出')
                      await action('logout')
                      dropLinked()
                      location.hash = 'home'
                      back()
                    })
                  }
                >
                  退出本站账号
                </button>
              </>
            ) : (
              <>
                <p>两站共用一个 Yahaha 账号。登录后可以逐个关联棋手，游客和同步码仍可独立使用。</p>
                {location.hash === '#auth-unavailable' && (
                  <small>暂时无法连接账号中心，请稍后再试。</small>
                )}
                {location.hash === '#auth-failed' && <small>登录已取消或验证未通过，请重试。</small>}
                <a href="/auth/login" className="primary">
                  使用 Yahaha 登录或注册
                </a>
              </>
            )}
          </>
        ) : mode === 'style' ? (
          <>
            <b>棋盘皮肤</b>
            <div className="row choices">
              {palettes.map(([light, dark, n], i) => (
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
            <b>棋子皮肤</b>
            <div className="row choices">
              {skins.map((s, i) => (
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
              音效
              <input
                type="range"
                aria-label="音量"
                min={0}
                max={100}
                value={muted ? 0 : volume * 100}
                onChange={(e) => {
                  const volume = +e.target.value / 100
                  setState({ volume, muted: volume === 0 })
                  sound(volume)
                }}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={reverse}
                onChange={() => setState({ reverse: !reverse })}
              />
              默认从对手视角看棋盘
            </label>
            <small>皮肤跟随存档。音量与默认视角仅保存在本机，视角在下次进入棋盘时生效。</small>
          </>
        ) : mode === 'users' ? (
          <>
            <button className="secondary" onClick={() => page('account')}>
              Yahaha 账号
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
                      {lessons.filter((l) => p.data.study[l.id]?.done).length} 课 ·{' '}
                      {p.data.games.filter((g) => !!g.x === xiang && !g.record).length} 盘 ·{' '}
                      {p.key?.startsWith('@') ? '账号档案' : p.key ? '云存档' : '仅本机'}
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
                新建存档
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
                编辑当前
              </button>
            </div>
            <button className="item" onClick={() => page('cloud')}>
              <Cloud />
              <span>
                云端同步
                <small>
                  {profile.key
                    ? status || (profile.dirty ? '等待上传' : '已同步')
                    : '一键开通，无需邮箱'}
                </small>
              </span>
              <ChevronRight className="push" />
            </button>
            <button className="item" onClick={() => page('recover')}>
              <RefreshCw />
              输入同步码恢复
            </button>
            <div className="row spread">
              <button onClick={() => download('chess-sprout.json', JSON.stringify(d))}>
                <Download />
                导出备份
              </button>
              <label className="row upload">
                <FileUp />
                导入备份
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f)
                      void task(async () => {
                        if (f.size > 3000000) throw Error('文件过大')
                        importData(JSON.parse(await f.text()))
                        location.hash = 'home'
                        close()
                      })
                  }}
                />
              </label>
            </div>
            <small>备份包含当前棋手和棋局，不含同步码。导入会新建独立的本地存档。</small>
          </>
        ) : mode === 'cloud' ? (
          <>
            <p>
              将「{d.name}」的昵称、头像、皮肤、课程进度和棋局保存到云端。换设备时选择“输入同步码恢复”。
            </p>
            {viaSession ? (
              <small>通过 Yahaha 账号访问，原同步码仅能在持有码的设备查看。</small>
            ) : (
              <div className="callout">
                持码者可以读取、修改或删除云存档。请私下保管，丢失后无法通过邮箱找回。公用设备用完请移除本机存档。
              </div>
            )}
            {profile.key ? (
              <>
                {!viaSession && (
                  <>
                    <div className="row spread">
                      <button className="secondary" onClick={() => show(!shown)}>
                        {shown ? '隐藏' : '查看'}同步码
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          void task(async () => {
                            await navigator.clipboard.writeText(profile.key!)
                            alert('同步码已复制')
                          })
                        }
                      >
                        <Copy />
                        复制
                      </button>
                    </div>
                    {shown && <code>{profile.key.match(/.{4}/g)?.join('-')}</code>}
                  </>
                )}
                <small>{status || (profile.dirty ? '等待上传' : '已同步')}</small>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void task(() => sync(profile.id))}
                >
                  <RefreshCw />
                  立即同步
                </button>
                {!viaSession && (
                  <>
                    <button
                      onClick={() => {
                        if (confirm('停止此设备的同步？请先保存同步码。本地与云端数据都会保留。'))
                          void task(async () => {
                            await disconnect(false)
                            back()
                          })
                      }}
                    >
                      <CloudOff />
                      停止同步
                    </button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (confirm('永久删除这份云端存档？本地副本会保留，旧同步码将失效。'))
                          void task(async () => {
                            await disconnect(true)
                            back()
                          })
                      }}
                    >
                      <Trash2 />
                      删除云端副本
                    </button>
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
                开通云存档
              </button>
            )}
          </>
        ) : mode === 'recover' ? (
          <>
            <input
              type="password"
              placeholder="输入 32 位同步码"
              autoComplete="off"
              value={secret}
              onChange={(e) => input(e.target.value)}
            />
            <small>已有本地存档会保留。同步码可在原设备的“云端同步”中找到。</small>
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
              恢复存档
            </button>
          </>
        ) : (
          <>
            <input
              value={name}
              placeholder="棋手昵称"
              maxLength={20}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="row spread">
              {Array.from({ length: 6 }, (_, i) => (
                <button
                  aria-label={'头像 ' + (i + 1)}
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
              保存
            </button>
            {mode === 'edit' && (
              <button
                className="danger"
                onClick={() => {
                  if (confirm('移除本机存档及其中的所有棋局？仅本机的进度将丢失。云端副本不受影响。')) {
                    const rest = slots.filter((s) => s.id !== profile.id)
                    if (!rest.length) rest.push(fresh('小棋手'))
                    setState({ slots: rest, active: rest[0].id })
                    location.hash = 'home'
                    close()
                  }
                }}
              >
                <Trash2 />
                移除本机存档
              </button>
            )}
          </>
        )}
        {error && <span role="status">{error}</span>}
        {mode !== 'style' && mode !== 'users' && (
          <button className="link" onClick={back}>
            返回存档列表
          </button>
        )}
      </div>
    </dialog>
  )
}
