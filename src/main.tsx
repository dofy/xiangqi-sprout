import { Book } from './Book'
import { xiang } from './variant.ts'
import { Friend } from './Friend'
import { useState, useEffect, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  LibraryBig,
  Target,
  Swords,
  ChartNoAxesColumn,
  Palette,
  Volume2,
  VolumeX,
  ChevronDown,
  Play,
  Shuffle,
  ChevronRight,
  LayoutGrid,
  List,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Cloud,
  Star,
  Search,
  X,
  Flag,
  Compass,
  Circle,
  GraduationCap,
} from 'lucide-react'
import { HeroArt, Sticker, colors } from './Art'
import { init, useStore, setState } from './store'
import { sound } from './Board'
import { lessons, chapters, chapterOf, type Lesson } from './course'
import { LessonView, open } from './Lesson'
import { Avatar, Settings } from './Settings'
import { Matches, Game, stamp } from './Match'
import './style.css'
const nav = [
  ['home', '学习大厅', BookOpen],
  ['train', '专项训练', Target],
  ['book', '棋谱研习', LibraryBig],
  ['play', '对战大厅', Swords],
  ['stats', '学习记录', ChartNoAxesColumn],
] as const
const theme = (i: number) => ({ '--accent': colors[i] }) as CSSProperties
const tabName = () => location.hash.slice(1).split('/')[0]
const route = () => location.hash.slice(1) || 'home'
function App() {
  const [path, go] = useState(route)
  const { profile, volume, muted, warning, status } = useStore(),
    d = profile.data
  const [mode, page] = useState(
    ['account', 'auth-failed', 'auth-unavailable'].includes(tabName()) ? 'account' : '',
  )
  const [tab, param] = path.split('/')
  useEffect(() => {
    const on = () => {
      go(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const active = tab === 'room' ? 'play' : ['chapter', 'lesson'].includes(tab) ? 'home' : tab
  const l = lessons.find((l) => l.id === param)
  const game = d.games.find((g) => !!g.x === xiang && !g.room && !g.record && g.id === param)
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#home">
            <img src="/sprout.svg" alt="" />
            棋芽学园
          </a>
          <nav>
            {nav.map(([slug, name, I]) => (
              <a className={active === slug ? 'active' : ''} href={'#' + slug} key={slug}>
                <I />
                {name}
              </a>
            ))}
          </nav>
          <div className="row actions">
            <a
              className="switch"
              href={xiang ? 'https://chess.yahaha.net' : 'https://xiangqi.yahaha.net'}
            >
              <Shuffle />
              {xiang ? '国际象棋' : '中国象棋'}
            </a>
            <button
              title={muted ? '开启音效' : '关闭音效'}
              aria-label={muted ? '开启音效' : '关闭音效'}
              onClick={() => {
                if (muted) sound(volume || 0.65)
                setState({ muted: !muted, volume: volume || 0.65 })
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button title="外观与声音" aria-label="外观与声音" onClick={() => page('style')}>
              <Palette />
            </button>
            <button className="profile" aria-label="学习存档" onClick={() => page('users')}>
              <Avatar i={d.avatar} />
              <b>{d.name}</b>
              {profile.key && <Cloud size={16} />}
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      {warning && <div className="warn wrap">{warning}</div>}
      {status && status !== '同步中' && (
        <button className="warn wrap" onClick={() => page('cloud')}>
          {status} · 查看同步
        </button>
      )}
      <div key={profile.id + path}>
        {tab === 'book' ? (
          <Book id={param} />
        ) : tab === 'room' && /^[a-f0-9-]{36}$/.test(param) ? (
          <Friend id={param} />
        ) : tab === 'play' ? (
          game ? (
            <Game m={game} />
          ) : (
            <Matches />
          )
        ) : l && tab === 'lesson' ? (
          <LessonView l={l} />
        ) : tab === 'chapter' && chapters[+param] ? (
          <Chapter index={+param} />
        ) : tab === 'stats' ? (
          <Stats />
        ) : (
          <Home train={tab === 'train'} />
        )}
      </div>
      <footer className="wrap">
        <span>
          <img src="/sprout.svg" alt="" />
          棋芽学园
        </span>
        <a
          href={'https://github.com/dofy/' + (xiang ? 'xiangqi' : 'chess') + '-sprout'}
          target="_blank"
          rel="noreferrer"
        >
          GitHub 项目
        </a>
        <a href={xiang ? 'https://chess.yahaha.net' : 'https://xiangqi.yahaha.net'}>
          {xiang ? '国际象棋' : '中国象棋'}
        </a>
        <a
          href={
            xiang
              ? 'https://github.com/lucaferranti/elephantops'
              : 'https://github.com/nmrugg/stockfish.js/tree/v19.0.2'
          }
          target="_blank"
          rel="noreferrer"
        >
          {xiang ? 'Elephantops' : 'Stockfish 19 源码'}
        </a>
        <a href="/engine/Copying.txt">GPLv3</a>
      </footer>
      {mode && (
        <Settings
          type={mode}
          close={() => {
            page('')
            if (['account', 'auth-failed', 'auth-unavailable'].includes(tab)) location.hash = 'home'
          }}
        />
      )}
    </>
  )
}
function Progress({ list }: { list: Lesson[] }) {
  const { profile } = useStore()
  const done = list.filter((l) => profile.data.study[l.id]?.done).length
  return (
    <div className="row progress">
      <div className="track">
        <i style={{ width: (done / list.length) * 100 + '%' }} />
      </div>
      <span>
        {done} / {list.length} 课
      </span>
    </div>
  )
}
function Home({ train }: { train: boolean }) {
  const { profile } = useStore(),
    { study } = profile.data
  const [grid, layout] = useState(true)
  const [search, query] = useState('')
  const [show, expand] = useState(false)
  const recent = lessons
    .filter((l) => study[l.id])
    .sort((a, b) => study[b.id].time - study[a.id].time)[0]
  const current = recent
    ? study[recent.id].done &&
      study[recent.id].line.length >=
        (recent.line.length || recent.targets?.length || (recent.mate?.depth === 2 ? 3 : 1))
      ? lessons.slice(lessons.indexOf(recent) + 1).find((l) => !study[l.id]?.done) ||
        lessons.find((l) => !study[l.id]?.done) ||
        recent
      : recent
    : lessons[0]
  const t = chapters.slice(4, 8).flatMap((c) => c.lessons)
  const retry = lessons.filter((l) => study[l.id]?.errors)
  function random(list: Lesson[]) {
    const l = list[Math.floor(Math.random() * list.length)]
    open(l, { ...study, [l.id]: { ...study[l.id], line: l.side === 'b' ? [l.line[0]] : [] } })
  }
  return (
    <main className="wrap">
      {train ? (
        <div className="intro">
          <h1>专项训练</h1>
          <p>挑一个主题反复练习，或打乱顺序挑战自己。</p>
          <div className="row">
            <button className="primary" onClick={() => random(t)}>
              <Shuffle />
              混合练习
            </button>
            <button className="secondary" disabled={!retry.length} onClick={() => random(retry)}>
              <Flag />
              错题重练 ({retry.length})
            </button>
          </div>
        </div>
      ) : (
        <section className="hero">
          <HeroArt />
          <div className="heroText">
            <h1>
              {recent
                ? '欢迎回来，' + profile.data.name + '！'
                : xiang
                  ? '一起来下中国象棋！'
                  : '一起来下国际象棋！'}
            </h1>
            <p>
              {recent
                ? '第 ' + (chapterOf(current) + 1) + ' 章 · ' + current.title
                : '从认识棋盘到独立对弈，一步一步学会下棋。'}
            </p>
            <div className="row">
              <button className="primary" onClick={() => open(current, study)}>
                <Play fill="currentColor" />
                {recent ? '继续学习' : '开始学习'}
              </button>
              <button className="secondary" onClick={() => random(t)}>
                <Shuffle />
                随机练习
              </button>
            </div>
          </div>
        </section>
      )}
      <div className="sectionTitle row">
        <h2>
          <Compass />
          {train ? '选择主题' : '课程地图'}
        </h2>
        <Progress list={train ? t : lessons} />
        <div className="push row view">
          <button
            className={show ? 'selected' : ''}
            aria-label="搜索课程"
            title="搜索课程"
            onClick={() => {
              expand(!show)
              query('')
            }}
          >
            {show ? <X /> : <Search />}
          </button>
          <div className="toggle">
            <button
              className={grid ? 'selected' : ''}
              title="卡片视图"
              aria-label="卡片视图"
              onClick={() => layout(true)}
            >
              <LayoutGrid />
            </button>
            <button
              className={!grid ? 'selected' : ''}
              title="列表视图"
              aria-label="列表视图"
              onClick={() => layout(false)}
            >
              <List />
            </button>
          </div>
        </div>
      </div>
      {show && (
        <input
          className="search"
          autoFocus
          type="search"
          value={search}
          onChange={(e) => query(e.target.value)}
          placeholder={xiang ? '搜索课程，例如 中炮、马、过河' : '搜索课程，例如 意大利、双攻、升变'}
        />
      )}
      {search ? (
        <section className="panel">
          <LessonList
            list={(train ? t : lessons).filter((l) =>
              (l.title + chapters[chapterOf(l)].title + l.text).includes(search.trim()),
            )}
          />
        </section>
      ) : (
        <div className={grid ? 'grid' : 'list'}>
          {chapters.map((c, i) =>
            train && (i < 4 || i > 7) ? null : (
              <a href={'#chapter/' + i} className="chapter" key={i} style={theme(i)}>
                <div className="copy">
                  <span className="number">{train ? '专项 ' + (i - 3) : '第 ' + (i + 1) + ' 章'}</span>
                  <h3>{c.title}</h3>
                  <p>{c.desc}</p>
                </div>
                <Sticker i={i} />
                <Progress list={c.lessons} />
                <ChevronRight className="arr" />
              </a>
            ),
          )}
        </div>
      )}
      {train && !!retry.length && (
        <>
          <h2 className="sectionTitle">
            <Flag />
            练习中出错的课程
          </h2>
          <section className="panel">
            <LessonList list={retry} />
          </section>
        </>
      )}
    </main>
  )
}
function LessonList({ list }: { list: Lesson[] }) {
  const { profile } = useStore(),
    { study } = profile.data
  return list.length ? (
    <>
      {list.map((l, i) => {
        const p = study[l.id],
          c = chapters[chapterOf(l)]
        return (
          <button className="item" key={l.id} onClick={() => open(l, study)}>
            <span className="num">{String(i + 1).padStart(2, '0')}</span>
            <span>
              <b>{l.title}</b>
              <small>
                {c.title} ·{' '}
                {l.targets
                  ? '棋盘定位'
                  : l.quiz
                    ? '问答'
                    : l.notes
                      ? (l.side === 'b' ? '执黑' : xiang ? '执红' : '执白') + '跟练'
                      : l.mate
                        ? '独立挑战'
                        : '动手练习'}
              </small>
            </span>
            <span className="push row">
              {p?.done ? <CheckCircle2 className="green" /> : p ? <Clock3 /> : <Circle />}
              <ChevronRight />
            </span>
          </button>
        )
      })}
    </>
  ) : (
    <p className="empty">没有找到对应课程</p>
  )
}
function Chapter({ index }: { index: number }) {
  const { profile } = useStore(),
    { study } = profile.data
  const c = chapters[index],
    start = c.lessons.find((l) => !study[l.id]?.done) || c.lessons[0]
  return (
    <main className="wrap narrow">
      <div className="crumb">
        <a href="#home">
          <ArrowLeft />
          课程地图
        </a>
      </div>
      <section className="chapter heading" style={theme(index)}>
        <div>
          <span className="number">第 {index + 1} 章</span>
          <h1>{c.title}</h1>
          <p>{c.desc}</p>
          <Progress list={c.lessons} />
        </div>
        <Sticker i={index} />
        <button className="primary" onClick={() => open(start, study)}>
          <Play />
          {start === c.lessons[0] ? '从头学习' : '继续本章'}
        </button>
      </section>
      <section className="panel">
        <LessonList list={c.lessons} />
      </section>
      <div className="row spread crumb">
        {index > 0 && (
          <a href={'#chapter/' + (index - 1)}>
            <ArrowLeft />
            上一章
          </a>
        )}
        {index < chapters.length - 1 && (
          <a className="push" href={'#chapter/' + (index + 1)}>
            下一章
            <ChevronRight />
          </a>
        )}
      </div>
    </main>
  )
}
function Stats() {
  const {
    profile: {
      data: { study, games, name },
      key,
    },
  } = useStore()
  const visited = lessons.filter((l) => study[l.id]).sort((a, b) => study[b.id].time - study[a.id].time)
  return (
    <main className="wrap">
      <h1>学习记录</h1>
      <p>
        {name}　·　{key ? '云存档' : '本机存档'}　
        {visited.length ? stamp(study[visited[0].id].time) + ' 最近学习' : ''}
      </p>
      <div className="twocol">
        <section className="panel">
          <h2>
            <GraduationCap />
            章节进度
          </h2>
          {chapters.map((c, i) => (
            <a className="item" key={i} href={'#chapter/' + i} style={theme(i)}>
              <b>{c.title}</b>
              <Progress list={c.lessons} />
            </a>
          ))}
          <a href="#play" className="item">
            <Swords />
            我的棋局 ({games.filter((g) => !!g.x === xiang && !g.record).length})
            <ChevronRight className="push" />
          </a>
        </section>
        <section className="panel">
          <h2>
            <Star />
            最近学习
          </h2>
          {visited.length ? (
            <LessonList list={visited} />
          ) : (
            <a href="#home" className="item">
              开始第一课
              <ChevronRight />
            </a>
          )}
        </section>
      </div>
    </main>
  )
}
void init().then(() => createRoot(document.getElementById('root')!).render(<App />))
