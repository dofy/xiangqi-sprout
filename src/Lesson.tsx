import { xiang } from './variant.ts'
import { XGame, chars, pointName } from './xgame'
import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  SkipForward,
  Eye,
  EyeOff,
  BookOpen,
  Lightbulb,
  Share2,
} from 'lucide-react'
import { Board, Toolbar, color, sound, names } from './Board'
import { chapterOf, chapters, choices, lessons, replay, type Lesson } from './course'
import { edit, useStore } from './store'
import type { Progress } from './model'
export const startLine = (l: Lesson) => (l.side === 'b' ? [l.line[0]] : [])
export function open(l: Lesson, study: Record<string, Progress>) {
  const old = study[l.id]
  edit({
    study: {
      ...study,
      [l.id]: {
        done: old?.done || 0,
        errors: old?.errors || 0,
        time: Date.now(),
        line: old?.line ?? startLine(l),
      },
    },
  })
  location.hash = 'lesson/' + l.id
}
export function LessonView({ l }: { l: Lesson }) {
  const { profile, reverse, muted, volume } = useStore(),
    data = profile.data
  const ci = chapterOf(l),
    c = chapters[ci],
    i = c.lessons.indexOf(l),
    idx = lessons.indexOf(l)
  const progress = data.study[l.id]
  const first = startLine(l)
  const line = progress?.line ?? first
  const [shared, mark] = useState(false)
  const [msg, message] = useState('')
  const [wrong, setWrong] = useState(-1)
  const [level, setLevel] = useState(0)
  const [free, setFree] = useState(false)
  const vol = muted ? 0 : volume
  const game = replay(l.fen, l.quiz || l.targets ? [] : line)
  const describe = (m: string) => (game instanceof XGame ? game.describe(m) : m)
  const black = (l.side || l.fen.split(' ')[1]) === 'b'
  const [flip, setFlip] = useState(black !== reverse)
  const total = l.targets?.length || l.mate?.depth || Math.ceil(l.line.length / 2) || 1
  const step = l.targets || l.quiz ? line.length : Math.ceil((line.length - first.length) / 2)
  const finished = step >= total
  const note = l.notes?.[Math.min(step, total - 1)]
  const suggested = choices(l, line)
  const mv = finished ? undefined : game.moves({ verbose: true }).find((m) => m.san === suggested[0])
  const label = mv
    ? game instanceof XGame
      ? chars[game.get(mv.from)!.role][+(game.turn() === 'b')]
      : names[mv.piece as keyof typeof names]
    : ''
  const target = l.targets?.[step]
  const guide = l.notes && !free
  const highlights = finished
    ? []
    : level > 1 && target
      ? [target]
      : (level > 1 || guide) && mv
        ? [mv.from, mv.to]
        : []
  function update(newLine: string[], done = false, error = false) {
    const time = Date.now()
    edit({
      study: {
        ...data.study,
        [l.id]: {
          time,
          done: done ? time : progress?.done || 0,
          errors: (progress?.errors || 0) + Number(error),
          line: newLine,
        },
      },
    })
  }
  function bad(text: string) {
    message(text)
    update(line, false, true)
    sound(vol, 'wrong')
  }
  function reset(next = first) {
    update(next)
    message('')
    setWrong(-1)
    setLevel(0)
  }
  function advance(s: string) {
    const next = [...line, s]
    const final = step + 1 === total
    if (l.mate && !final) {
      const replies = Object.keys(l.mate.answers)
      next.push(replies[Math.floor(Math.random() * replies.length)])
    } else if (!l.targets && !l.quiz && l.line[next.length]) next.push(l.line[next.length])
    update(next, final)
    message('')
    setLevel(0)
    setWrong(-1)
    sound(vol, final ? 'win' : 'move')
  }
  function move(s: string) {
    if (!suggested.includes(s)) {
      if (l.mate) {
        const trial = replay(l.fen, [...line, s])
        bad(
          trial.isStalemate() && !xiang
            ? '这一步造成了逼和。对方没有合法着法，但王也没被将军。'
            : step === 0 && total === 2
              ? '这步无法保证下一手将死。再试一种进攻路线。'
              : '还没有将死。检查能否逃跑、垫子或吃掉将军的棋子。',
        )
      } else
        bad(
          l.notes
            ? '这是合法走法。本课练的是另一条示范路线，再想想这一回合的目标。'
            : '这步符合走棋规则，试试更符合本课目标的走法。',
        )
      return
    }
    advance(s)
  }
  const next = lessons[idx + 1]
  const history = game instanceof XGame ? game.labels() : game.history()
  const point = (sq: string) => (xiang ? pointName(sq) : sq)
  const last = history.at(-1)
  return (
    <main className="wrap">
      <div className="crumb">
        <a href={'#chapter/' + ci}>
          <ArrowLeft />
          {c.title}
        </a>
        <ChevronRight />
        <span>
          第 {i + 1} / {c.lessons.length} 课
        </span>
        <button className="push" onClick={() => (location.hash = 'chapter/' + ci)}>
          <BookOpen />
          选课
        </button>
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            key={line.join(',')}
            game={game}
            {...data}
            flipped={flip}
            disabled={finished || !!l.quiz}
            highlight={highlights}
            onSquare={
              target
                ? (sq) =>
                    sq === target
                      ? advance(sq)
                      : bad('这里是' + point(sq) + '，再找找' + point(target) + '。')
                : undefined
            }
            onMove={move}
            onInvalid={() =>
              bad(
                game.isCheck()
                  ? xiang
                    ? '你正被将军，必须先应将。'
                    : '你的王正在被将军，必须先解除威胁。'
                  : '这里不能落子。点棋子后，圆点和圆环表示合法位置。',
              )
            }
          />
          <Toolbar
            flip={() => setFlip(!flip)}
            undo={
              step
                ? () => reset(line.slice(0, first.length + (step - 1) * (l.targets || l.quiz ? 1 : 2)))
                : undefined
            }
            hint={!finished ? () => setLevel(Math.min(2, level + 1)) : undefined}
          />
        </div>
        <section className="panel coach">
          <div className="row spread">
            <span className="badge">
              {l.quiz
                ? '想一想'
                : l.targets
                  ? '找一找'
                  : (black ? '执黑' : xiang ? '执红' : '执白') + '练习'}
            </span>
            {l.notes ? (
              <button
                className="link"
                onClick={() => {
                  setFree(!free)
                  reset()
                }}
              >
                {free ? <Eye /> : <EyeOff />}
                {free ? '跟练模式' : '无提示重练'}
              </button>
            ) : (
              <span className="muted">
                {step} / {total} 步
              </span>
            )}
          </div>
          <h1>{l.title}</h1>
          <p>{l.text}</p>
          {l.notes && (
            <div className="track">
              <i style={{ width: (step / total) * 100 + '%' }} />
            </div>
          )}
          {finished ? (
            <div className="callout success" role="status">
              <b>
                <CheckCircle2 />
                本课完成
              </b>
              {l.why}
            </div>
          ) : (
            <>
              {l.quiz ? (
                <div className="stack">
                  {l.quiz.map((q, n) => (
                    <button
                      className={'answer ' + (wrong === n ? 'miss' : '')}
                      key={q}
                      onClick={() => {
                        if (n === l.correct) advance('a1')
                        else {
                          setWrong(n)
                          bad('再想一想。也可以点提示看看原因。')
                        }
                      }}
                    >
                      {'ABC'[n]}. {q}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="task">
                  {last && (
                    <small>
                      对方刚走了 {last}，轮到{color(game.turn())}方
                    </small>
                  )}
                  <b>
                    {target
                      ? xiang
                        ? '请点选' + point(target)
                        : '请点选 ' + target + ' 格'
                      : guide && mv
                        ? '第 ' +
                          (step + 1) +
                          ' 步　' +
                          describe(mv.san) +
                          (xiang ? '' : '　' + label + ' ' + mv.from + ' → ' + mv.to)
                        : l.mate
                          ? '还剩 ' + (total - step) + ' 步，轮到你走'
                          : free
                            ? '第 ' + (step + 1) + ' 步，你会怎么走？'
                            : step
                              ? '继续完成战术'
                              : '轮到你走'}
                  </b>
                  {guide
                    ? note
                    : !l.notes && step && !l.mate
                      ? '观察刚才的应手，完成本课目标。'
                      : xiang
                        ? '先点棋子，再点目标交叉点。'
                        : '点击起点和终点，或直接拖动棋子。'}
                </div>
              )}
              {msg && (
                <p role="alert" className="warn">
                  {msg}
                </p>
              )}
              {level > 0 && (
                <div className="callout">
                  <b>
                    <Lightbulb />
                    提示
                  </b>
                  {level === 1
                    ? l.mate && mv
                      ? '试试用' +
                        label +
                        '来' +
                        (xiang
                          ? step + 1 === total
                            ? '完成将死。'
                            : '将军。'
                          : mv.san.endsWith('#')
                            ? '完成将死。'
                            : mv.san.endsWith('+')
                              ? '将军。'
                              : '限制对手。')
                      : note || l.hint
                    : mv
                      ? xiang
                        ? '试着走「' + describe(mv.san) + '」。'
                        : label + ' ' + mv.from + ' → ' + mv.to + ' (' + mv.san + ')'
                      : l.hint}
                  {level === 1 && !l.quiz && (
                    <button className="link" onClick={() => setLevel(2)}>
                      显示落点
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {history.length > 0 && (
            <div className="history">
              {history.map((m, j) => (
                <span key={j}>
                  {(j % 2 === 0 && l.fen.includes(' w ')
                    ? Math.floor(j / 2) + Number(l.fen.split(' ')[5]) + '. '
                    : '') + m}
                </span>
              ))}
            </div>
          )}
          <button
            className="link lesson-share"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + '/#lesson/' + l.id)
                mark(true)
              } catch {
                prompt('复制这条课程链接', location.origin + '/#lesson/' + l.id)
              }
            }}
          >
            <Share2 />
            {shared ? '课程链接已复制' : '分享本课'}
          </button>
          <div className="row navfoot">
            <button className="secondary" onClick={() => reset()}>
              <RotateCcw />
              重来
            </button>
            {next ? (
              <button
                className={finished ? 'primary' : 'secondary'}
                onClick={() => open(next, data.study)}
              >
                {finished ? '下一课' : '跳过本课'}
                {finished ? <ArrowRight /> : <SkipForward />}
              </button>
            ) : (
              <a className="primary" href="#home">
                课程地图
              </a>
            )}
          </div>
          {idx > 0 && (
            <button className="link" onClick={() => open(lessons[idx - 1], data.study)}>
              <ArrowLeft />
              上一课
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
