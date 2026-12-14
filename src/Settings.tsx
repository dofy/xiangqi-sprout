import { sound } from './audio'
import { NotationPicker } from './ScoreControls'
import { rememberRoom } from './roomReturn'
import { ConfirmButton } from './ui/Actions'
import { Picker } from './ui/SelectField'
import { Slider } from './ui/Slider'
import { inEnglish, tr } from './language.ts'
import { nickname } from './names.ts'
import { useState, useEffect, useRef } from 'react'
import {
  Check,
  Dice5,
  Globe,
  Languages,
  Monitor,
  Sun,
  Moon,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  HardDrive,
  ArrowLeft,
  LogIn,
  LogOut,
  ExternalLink,
  RefreshCw,
  X,
  Pencil,
  Trash2,
  Volume2,
} from 'lucide-react'
import { useStore, edit, setState, flushLocal, sync, logout, resetGuest } from './store'
import { palettes, skins } from './Board'
import { xiang } from './variant'
import { Disc } from './XBoard'
import { Piece, ProfileArt } from './Art'
import type { Save } from './model'
import { lessons } from './course'
import { avatars, avatarOptions, avatarColors, portrait } from './avatars.ts'
import './profile.css'

const svgUrl = (svg: string) => 'data:image/svg+xml,' + encodeURIComponent(svg)
const image = (i: number, color = 0) => svgUrl(portrait(i, color) ?? portrait()!)

export function Avatar({ i, color }: { i: number; color?: number }) {
  return <img className="avatar" alt="" src={image(i, color)} />
}

function PlayerSummary({ data, onEdit }: { data: Save; onEdit?: () => void }) {
  const completed = lessons.filter((lesson) => data.study[lesson.id]?.done).length
  const games = data.games.filter((game) => !!game.x === xiang).length
  const className = xiang ? 'player-card xiangqi' : 'player-card'
  const card = (
    <>
      <Avatar i={data.avatar} color={data.avatarColor} />
      <span className="player-identity">
        <strong title={data.name}>{data.name}</strong>
        <span className="player-edit">
          {tr('编辑昵称和头像', 'Edit profile')}
          {onEdit ? <Pencil aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}
        </span>
      </span>
      <ProfileArt />
    </>
  )
  return (
    <div>
      {onEdit ? (
        <button className={className} onClick={onEdit}>
          {card}
        </button>
      ) : (
        <a
          className={className}
          href="https://auth.yahaha.net/"
          target="_blank"
          rel="noreferrer"
          aria-label={tr('在 Yahaha 账号中心编辑昵称和头像', 'Edit profile in Yahaha Accounts')}
        >
          {card}
        </a>
      )}
      <dl className="profile-stats">
        <div>
          <dt>{tr('课程进度', 'Lessons')}</dt>
          <dd>
            <span className="track" aria-hidden="true">
              <i style={{ width: (completed / lessons.length) * 100 + '%' }} />
            </span>
            <b>{completed}</b>
            <span>/</span>
            <span>{lessons.length}</span>
            {!inEnglish() && <span>课</span>}
          </dd>
        </div>
        <div>
          <dt>
            {inEnglish() ? (
              'Games'
            ) : (
              <>
                <span>累计</span>对局
              </>
            )}
          </dt>
          <dd>
            <b>{games}</b>
            {!inEnglish() && <span>局</span>}
          </dd>
        </div>
      </dl>
    </div>
  )
}

function AvatarChoices({
  name,
  value,
  onChange,
  color,
}: {
  name: 'avatar' | 'avatarColor'
  value: number
  onChange: (value: number) => void
  color?: number
}) {
  const swatches = name === 'avatarColor'
  const options = swatches ? avatarColors : avatars
  const entries = swatches ? [...avatarColors.entries()] : avatarOptions
  const shuffle = () => {
    const offset = 1 + Math.floor(Math.random() * (options.length - 1))
    onChange((value + offset) % options.length)
  }
  return (
    <fieldset className={swatches ? 'portraits swatches' : 'portraits'}>
      <legend>
        <span>
          <span>{swatches ? tr('背景色', 'Background') : tr('头像', 'Avatar')}</span>
          <small aria-live="polite">{tr(options[value].zh, options[value].en)}</small>
          <button
            type="button"
            className="shuffle"
            aria-label={
              swatches ? tr('随机背景色', 'Shuffle background') : tr('随机头像', 'Shuffle avatar')
            }
            onClick={shuffle}
          >
            <Dice5 aria-hidden="true" />
            {tr('随机', 'Shuffle')}
          </button>
        </span>
      </legend>
      <div>
        {entries.map(([i, { zh, en }]) => (
          <label key={i} title={tr(zh, en)}>
            <input
              type="radio"
              name={name}
              value={i}
              aria-label={tr(zh, en)}
              checked={value === i}
              onChange={() => onChange(i)}
            />
            <img
              alt=""
              src={swatches ? svgUrl(avatarColors[i].svg) : image(i, value === i ? color : 0)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Settings({ type, close }: { type: string; close: () => void }) {
  const { profile, volume, muted, reverse, status, syncing, account, warning } = useStore()
  const d = profile.data
  const [mode, page] = useState(type)
  const SyncIcon = status ? CloudAlert : syncing || profile.pending?.length ? CloudUpload : CloudCheck
  const showProfile = mode !== 'style' && (mode !== 'edit' || !!account)
  const [name, setName] = useState(d.name)
  const [linked, setLinked] = useState(false)
  const [avatar, choose] = useState(d.avatar)
  const [avatarColor, setAvatarColor] = useState(d.avatarColor ?? 0)
  function generateName(id: number, keepAdjective = false) {
    setName(nickname(tr(avatars[id].zh, avatars[id].en), inEnglish(), name, keepAdjective))
    setLinked(true)
  }
  const [busy, wait] = useState(false)
  const [error, feedback] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  function editGuest() {
    setName(d.name)
    setLinked(d.profileMode === 'linked' || d.profileMode === 'default')
    choose(d.avatar)
    setAvatarColor(d.avatarColor ?? 0)
    page('edit')
    feedback('')
  }
  function back() {
    page('users')
    feedback('')
  }
  async function task(f: () => Promise<void>) {
    wait(true)
    feedback('')
    try {
      await f()
    } catch (e) {
      feedback(
        e instanceof Error && e.message.length < 100
          ? e.message
          : tr('操作未完成，请检查文件或网络', 'Check the file or your connection.'),
      )
    } finally {
      wait(false)
    }
  }
  function style(p: Partial<typeof d>) {
    edit({ ...p, edited: Date.now() })
  }
  return (
    <dialog
      className={showProfile ? 'profile-dialog' : undefined}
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
            {mode === 'style'
              ? tr('外观与声音', 'Appearance & sound')
              : !showProfile
                ? tr('编辑棋手', 'Edit player')
                : tr('我的棋手', 'My profile')}
          </h2>
          <button className="settings-close" aria-label={tr('关闭', 'Close')} onClick={close}>
            <X />
          </button>
        </div>
        {mode === 'style' ? (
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
              <NotationPicker />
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
                  sound('select')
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
                '登录后两站共用棋盘和棋子皮肤。语言、深浅色、音量和视角由本浏览器为本站单独保存。',
                'Board and piece styles sync across both sites after sign-in. Language, appearance, sound and orientation stay in this browser for this site.',
              )}
            </small>
          </>
        ) : showProfile ? (
          <>
            <PlayerSummary data={d} onEdit={account ? undefined : editGuest} />
            {account ? (
              <>
                <div className="row spread profile-account">
                  <div>
                    <strong>{tr('Yahaha 账号', 'Yahaha account')}</strong>
                    <span role="status" className={status ? 'sync-error' : undefined}>
                      <SyncIcon aria-hidden="true" />
                      {status?.title ||
                        (syncing
                          ? tr('正在同步…', 'Syncing…')
                          : profile.pending?.length
                            ? tr('等待上传', 'Waiting to upload')
                            : tr('已自动同步', 'Auto-synced'))}
                    </span>
                  </div>
                  <button
                    className="profile-logout"
                    aria-label={tr('退出本站账号', 'Sign out of this site')}
                    disabled={busy || syncing}
                    onClick={() =>
                      void task(async () => {
                        await logout()
                        location.hash = 'home'
                        close()
                      })
                    }
                  >
                    <LogOut aria-hidden="true" />
                    {tr('退出本站账号', 'Sign out')}
                  </button>
                </div>
                {status && (
                  <div className="row spread profile-retry">
                    <span>{status.detail}</span>
                    <button disabled={busy || syncing} onClick={() => void sync()}>
                      <RefreshCw aria-hidden="true" />
                      {tr('重试', 'Retry')}
                    </button>
                  </div>
                )}
                <small className="profile-note">
                  {tr('退出后，本机将切换到空白游客档案。', 'Signing out starts a fresh guest profile.')}
                  <span>
                    {tr(
                      '使用公共设备时，请同时退出账号中心。',
                      'On a shared device, also sign out of Yahaha Accounts.',
                    )}
                  </span>
                </small>
              </>
            ) : (
              <>
                <p className="local-note">
                  <HardDrive aria-hidden="true" />
                  {warning ||
                    tr(
                      '游客进度和棋局仅在本机加密保存。登录后自动合并到你的 Yahaha 账号。',
                      'Guest progress and games are encrypted on this device. Sign in to merge them into your Yahaha account.',
                    )}
                </p>
                {location.hash === '#auth-unavailable' && (
                  <small>
                    {tr(
                      '暂时无法连接账号中心，请稍后再试。',
                      'Cannot reach Yahaha Accounts. Please try again.',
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
                {status && (
                  <button className="link" onClick={() => void sync()}>
                    <RefreshCw />
                    {tr('重试', 'Retry')}
                  </button>
                )}
                <a
                  className="primary sign-in"
                  href="/auth/login"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                    e.preventDefault()
                    void task(async () => {
                      await flushLocal()
                      rememberRoom()
                      location.assign('/auth/login')
                    })
                  }}
                >
                  <LogIn />
                  {tr('使用 Yahaha 登录或注册', 'Sign in with Yahaha')}
                </a>
                <ConfirmButton
                  className="danger"
                  label={tr('清空本机进度', 'Clear local progress')}
                  message={tr(
                    '清空本机棋手、进度和棋局？此操作无法撤销。',
                    'Clear your local player, progress and games? This cannot be undone.',
                  )}
                  onConfirm={() => {
                    resetGuest()
                    location.hash = 'home'
                    close()
                  }}
                >
                  <Trash2 />
                </ConfirmButton>
              </>
            )}
          </>
        ) : (
          <>
            <div className="row avatar-preview">
              <Avatar i={avatar} color={avatarColor} />
              <input
                value={name}
                aria-label={tr('棋手昵称', 'Player name')}
                placeholder={tr('棋手昵称', 'Player name')}
                maxLength={32}
                onChange={(e) => {
                  setName(e.target.value)
                  setLinked(false)
                }}
              />
              <button
                type="button"
                className="shuffle-name"
                aria-label={tr('随机昵称', 'Shuffle display name')}
                title={tr('随机昵称', 'Shuffle display name')}
                onClick={() => generateName(avatar)}
              >
                <Dice5 aria-hidden="true" />
              </button>
            </div>
            <AvatarChoices
              name="avatar"
              value={avatar}
              onChange={(id) => {
                choose(id)
                if (linked) generateName(id, true)
              }}
              color={avatarColor}
            />
            <AvatarChoices name="avatarColor" value={avatarColor} onChange={setAvatarColor} />
            <div className="row avatar-actions">
              <button className="link" onClick={back}>
                <ArrowLeft />
                {tr('返回', 'Back')}
              </button>
              <button
                className="primary"
                disabled={!name.trim()}
                onClick={() => {
                  edit({
                    name: name.trim(),
                    avatar,
                    avatarColor,
                    profileMode: linked ? 'linked' : 'custom',
                  })
                  back()
                }}
              >
                <Check aria-hidden="true" />
                {tr('保存', 'Save')}
              </button>
            </div>
          </>
        )}
        {error && <span role="status">{error}</span>}
      </div>
    </dialog>
  )
}
