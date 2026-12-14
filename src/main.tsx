import { Recent } from './Recent'
import { recentItems } from './recentItems'
import { Practice, PracticeLinks } from './Practice'
import { tr } from './language.ts'
import { version } from '../package.json'
import { InstallApp } from './InstallApp'
import { Book } from './Book'
import { xiang } from './variant.ts'
import { Friend } from './Friend'
import { returnToRoom } from './roomReturn'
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
  Search,
  X,
  Flag,
  Compass,
  Circle,
  GraduationCap,
} from 'lucide-react'
import { HeroArt, Sticker, colors } from './Art'
import { init, useStore, setState } from './store'
import { sound, listenForAudio } from './audio'
import { lessons, chapters, chapterOf, type Lesson } from './course'
import { LessonView, open } from './Lesson'
import { Avatar, Settings } from './Settings'
import { Matches, Game, stamp } from './Match'
import './style.css'
import './appearance.css'
const nav = () =>
  [
    ['home', tr('学习大厅', 'Learn'), BookOpen],
    ['train', tr('专项训练', 'Practice'), Target],
    ['book', tr('棋谱研习', 'Study'), LibraryBig],
    ['play', tr('对战大厅', 'Play'), Swords],
    ['stats', tr('学习记录', 'Progress'), ChartNoAxesColumn],
  ] as const
const theme = (i: number) => ({ '--accent': colors[i] }) as CSSProperties
const tabName = () => location.hash.slice(1).split('/')[0]
const route = () => location.hash.slice(1) || 'home'
function App() {
  useEffect(listenForAudio, [])
  const [, refresh] = useState(0)
  useEffect(() => {
    const update = () => {
      document.title = tr(
        xiang ? '棋芽学园 · 中国象棋互动课堂' : '棋芽学园 · 国际象棋互动课堂',
        xiang ? 'Xiangqi Sprout · Learn Xiangqi' : 'Chess Sprout · Learn Chess',
      )
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute(
          'content',
          document.documentElement.dataset.color === 'dark' ? '#10221e' : '#f7faf8',
        )
      refresh((n) => n + 1)
    }
    update()
    window.addEventListener('yahaha-preferences', update)
    return () => window.removeEventListener('yahaha-preferences', update)
  }, [])
  const [path, go] = useState(route)
  const { profile, volume, muted, warning, status, syncing } = useStore(),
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
  const isRoom = tab === 'room' || tab === 'resume' || tab === 'watch'
  const active = isRoom ? 'play' : ['chapter', 'lesson'].includes(tab) ? 'home' : tab
  const l = lessons.find((l) => l.id === param || (l.legacyId && l.legacyId === param))
  const game = d.games.find((g) => !!g.x === xiang && !g.room && !g.record && g.id === param)
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#home">
            <img src="/sprout.svg" alt="" />
            {tr('棋芽学园', 'Sprout')}
          </a>
          <nav>
            {nav().map(([slug, name, I]) => (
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
              {xiang ? tr('国际象棋', 'Chess') : tr('中国象棋', 'Xiangqi')}
            </a>
            <button
              title={muted ? tr('开启音效', 'Sound on') : tr('关闭音效', 'Sound off')}
              aria-label={muted ? tr('开启音效', 'Sound on') : tr('关闭音效', 'Sound off')}
              onClick={() => {
                setState({ muted: !muted, volume: volume || 0.65 })
                if (muted) sound('select')
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              title={tr('外观与声音', 'Appearance & sound')}
              aria-label={tr('外观与声音', 'Appearance & sound')}
              onClick={() => page('style')}
            >
              <Palette />
            </button>
            <button
              className="profile"
              aria-label={tr('我的棋手', 'My profile')}
              onClick={() => page('users')}
            >
              <Avatar i={d.avatar} color={d.avatarColor} />
              <b>{d.name}</b>
              {profile.key && <Cloud size={16} />}
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      {warning && <div className="warn wrap">{warning}</div>}
      {status && !syncing && (
        <button className="warn wrap" onClick={() => page('users')}>
          {status.title}
          {tr('，', '. ')}
          {status.detail} {tr('· 查看同步', '· View sync')}
        </button>
      )}
      <div key={profile.id + path}>
        {tab === 'train' && param ? (
          <Practice id={param} />
        ) : tab === 'book' ? (
          <Book id={param} />
        ) : isRoom && (tab === 'watch' ? /^[a-f0-9]{64}$/ : /^[a-f0-9-]{36}$/).test(param) ? (
          <Friend id={param} mode={tab} showAccount={() => page('users')} />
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
          {tr('棋芽学园', 'Sprout')}
        </span>
        <a
          href={'https://github.com/dofy/' + (xiang ? 'xiangqi' : 'chess') + '-sprout'}
          target="_blank"
          rel="noreferrer"
        >
          {tr('GitHub 项目', 'GitHub')}
        </a>
        <a href={xiang ? 'https://chess.yahaha.net' : 'https://xiangqi.yahaha.net'}>
          {xiang ? tr('国际象棋', 'Chess') : tr('中国象棋', 'Xiangqi')}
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
          {xiang ? 'Elephantops' : tr('Stockfish 19 源码', 'Stockfish source')}
        </a>
        <a href="/engine/Copying.txt">GPLv3</a>
        <div className="credits">
          <div>© {new Date().getFullYear()} Seven</div>
          <div>
            Powered by <a href="https://yahaha.net/" target="_blank" rel="noreferrer">yahaha.net</a>
          </div>
          <samp>v{version}</samp>
          <InstallApp />
        </div>
      </footer>
      {mode && (
        <Settings
          key={profile.id}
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
        {done} / {list.length} {tr('课', ' lessons')}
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
          <h1>{tr('专项训练', 'Practice')}</h1>
          <p>
            {tr(
              '挑一个主题反复练习，或打乱顺序挑战自己。',
              'Repeat a topic or shuffle exercises for a challenge.',
            )}
          </p>
          <div className="row">
            <button className="primary" onClick={() => random(t)}>
              <Shuffle />
              {tr('混合练习', 'Mixed practice')}
            </button>
            <button className="secondary" disabled={!retry.length} onClick={() => random(retry)}>
              <Flag />
              {tr('错题重练 (', 'Review mistakes (')}
              {retry.length})
            </button>
          </div>
        </div>
      ) : (
        <section className="hero">
          <HeroArt />
          <div className="heroText">
            <h1>
              {recent
                ? tr('欢迎回来，', 'Welcome back, ') + profile.data.name + tr('！', '!')
                : xiang
                  ? tr('一起来下中国象棋！', 'Let’s play Xiangqi!')
                  : tr('一起来下国际象棋！', 'Let’s play chess!')}
            </h1>
            <p>
              {recent
                ? tr('第 ', 'Chapter ') + (chapterOf(current) + 1) + tr(' 章 · ', ' · ') + current.title
                : tr(
                    '从认识棋盘到独立对弈，一步一步学会下棋。',
                    'From your first move to a full game, one lesson at a time.',
                  )}
            </p>
            <div className="row">
              <button className="primary" onClick={() => open(current, study)}>
                <Play fill="currentColor" />
                {recent ? tr('继续学习', 'Continue') : tr('开始学习', 'Start learning')}
              </button>
              <button className="secondary" onClick={() => random(t)}>
                <Shuffle />
                {tr('随机练习', 'Shuffle')}
              </button>
            </div>
          </div>
        </section>
      )}
      <PracticeLinks />
      <div className="sectionTitle row">
        <h2>
          <Compass />
          {train ? tr('选择主题', 'Choose a topic') : tr('课程地图', 'Course map')}
        </h2>
        <Progress list={train ? t : lessons} />
        <div className="push row view">
          <button
            className={show ? 'selected' : ''}
            aria-label={tr('搜索课程', 'Search lessons')}
            title={tr('搜索课程', 'Search lessons')}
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
              title={tr('卡片视图', 'Card view')}
              aria-label={tr('卡片视图', 'Card view')}
              onClick={() => layout(true)}
            >
              <LayoutGrid />
            </button>
            <button
              className={!grid ? 'selected' : ''}
              title={tr('列表视图', 'List view')}
              aria-label={tr('列表视图', 'List view')}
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
          placeholder={
            xiang
              ? tr('搜索课程，例如 中炮、马、过河', 'Search cannon, horse, river…')
              : tr('搜索课程，例如 意大利、双攻、升变', 'Search Italian, fork, promotion…')
          }
        />
      )}
      {search ? (
        <section className="panel">
          <LessonList
            list={(train ? t : lessons).filter((l) =>
              (l.title + chapters[chapterOf(l)].title + l.text)
                .toLowerCase()
                .includes(search.trim().toLowerCase()),
            )}
          />
        </section>
      ) : (
        <div className={grid ? 'grid' : 'list'}>
          {chapters.map((c, i) =>
            train && (i < 4 || i > 7) ? null : (
              <a href={'#chapter/' + i} className="chapter" key={i} style={theme(i)}>
                <div className="copy">
                  <span className="number">
                    {train
                      ? tr('专项 ', 'Practice ') + (i - 3)
                      : tr('第 ', 'Chapter ') + (i + 1) + tr(' 章', '')}
                  </span>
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
            {tr('练习中出错的课程', 'Lessons with mistakes')}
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
                  ? tr('棋盘定位', 'Find a square')
                  : l.quiz
                    ? tr('问答', 'Quiz')
                    : l.notes
                      ? (l.side === 'b'
                          ? tr('执黑', 'Play Black')
                          : xiang
                            ? tr('执红', 'Play Red')
                            : tr('执白', 'Play White')) + tr('跟练', ' · Guided')
                      : l.mate
                        ? tr('独立挑战', 'Challenge')
                        : tr('动手练习', 'Play a move')}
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
    <p className="empty">{tr('没有找到对应课程', 'No matching lessons')}</p>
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
          {tr('课程地图', 'Course map')}
        </a>
      </div>
      <section className="chapter heading" style={theme(index)}>
        <div>
          <span className="number">
            {tr('第', 'Chapter ')} {index + 1} {tr('章', '')}
          </span>
          <h1>{c.title}</h1>
          <p>{c.desc}</p>
          <Progress list={c.lessons} />
        </div>
        <Sticker i={index} />
        <button className="primary" onClick={() => open(start, study)}>
          <Play />
          {start === c.lessons[0] ? tr('从头学习', 'Start over') : tr('继续本章', 'Resume chapter')}
        </button>
      </section>
      {(index === 3 || index === 7) && <PracticeLinks chapter={index} />}
      <section className="panel">
        <LessonList list={c.lessons} />
      </section>
      <div className="row spread crumb">
        {index > 0 && (
          <a href={'#chapter/' + (index - 1)}>
            <ArrowLeft />
            {tr('上一章', 'Previous chapter')}
          </a>
        )}
        {index < chapters.length - 1 && (
          <a className="push" href={'#chapter/' + (index + 1)}>
            {tr('下一章', 'Next chapter')}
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
  const visited = recentItems({ study, games })
  return (
    <main className="wrap stats">
      <h1>{tr('学习记录', 'Progress')}</h1>
      <p className="stats-info">
        <span>{name} · {key ? tr('云存档', 'Cloud save') : tr('本机存档', 'Local save')}</span>
        {visited.length > 0 && (
          <span>
            <Clock3 />
            {tr('最近学习', 'Last activity')} {stamp(visited[0].time)}
          </span>
        )}
      </p>
      <div className="twocol">
        <section className="panel">
          <h2>
            <GraduationCap />
            {tr('章节进度', 'Chapter progress')}
          </h2>
          {chapters.map((c, i) => (
            <a className="item" key={i} href={'#chapter/' + i} style={theme(i)}>
              <b>{c.title}</b>
              <Progress list={c.lessons} />
            </a>
          ))}
          <a href="#play" className="item">
            <Swords />
            {tr('我的棋局 (', 'My games (')}
            {games.filter((g) => !!g.x === xiang && !g.record).length})
            <ChevronRight className="push" />
          </a>
        </section>
        <Recent rows={visited} />
      </div>
    </main>
  )
}
void init().then(() => {
  returnToRoom()
  createRoot(document.getElementById('root')!).render(<App />)
})
