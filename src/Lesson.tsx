import { moveEffect } from './effects'
import { sound } from './audio'
import { ShareButton } from './ui/Actions'
import { useNotice } from './useNotice'
import { tr, inEnglish } from './language.ts'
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
  ExternalLink,
  BookOpenCheck,
} from 'lucide-react'
import { Board, Toolbar, color, names } from './Board'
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
  const { profile, reverse } = useStore(),
    data = profile.data
  const ci = chapterOf(l),
    c = chapters[ci],
    i = c.lessons.indexOf(l),
    idx = lessons.indexOf(l)
  const progress = data.study[l.id]
  const first = startLine(l)
  const line = progress?.line ?? first
  const [msg, message] = useNotice()
  const [wrong, setWrong] = useState(-1)
  const [level, setLevel] = useState(0)
  const [showOriginal, setShowOriginal] = useState(false)
  const [free, setFree] = useState(false)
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
      ? inEnglish()
        ? {
            chariot: 'chariot',
            advisor: 'advisor',
            king: 'general',
            horse: 'horse',
            elephant: 'elephant',
            cannon: 'cannon',
            pawn: 'soldier',
          }[game.get(mv.from)!.role]
        : chars[game.get(mv.from)!.role][+(game.turn() === 'b')]
      : names()[mv.piece as keyof ReturnType<typeof names>]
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
  function bad(text: () => string) {
    message(text)
    update(line, false, true)
    sound('wrong')
  }
  function reset(next = first) {
    update(next)
    message()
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
    message()
    setLevel(0)
    setWrong(-1)
    sound(final ? 'win' : l.quiz || l.targets ? 'move' : moveEffect(game, s))
  }
  function move(s: string) {
    if (!suggested.includes(s)) {
      if (l.mate) {
        const trial = replay(l.fen, [...line, s])
        bad(() =>
          trial.isStalemate() && !xiang
            ? tr(
                '这一步造成了逼和。对方没有合法着法，但王也没被将军。',
                'This is stalemate. Your opponent has no legal move but is not in check.',
              )
            : step === 0 && total === 2
              ? tr(
                  '这步无法保证下一手将死。再试一种进攻路线。',
                  'This move cannot force mate on your next turn. Try a different attack.',
                )
              : tr(
                  '还没有将死。检查能否逃跑、垫子或吃掉将军的棋子。',
                  'No mate yet. Can your opponent escape, block or take the attacker?',
                ),
        )
      } else
        bad(() =>
          l.notes
            ? tr(
                '这是合法走法。本课练的是另一条示范路线，再想想这一回合的目标。',
                'A legal move, but this lesson follows another line. Think about the aim of this turn.',
              )
            : tr(
                '这步符合走棋规则，试试更符合本课目标的走法。',
                'That move is legal. Find one that meets the goal of this lesson.',
              ),
        )
      return
    }
    advance(s)
  }
  const next = lessons[idx + 1]
  const history = game instanceof XGame ? game.labels() : game.history()
  const point = (sq: string) => (xiang ? pointName(sq) : sq)
  const last = history.at(-1)
  const mate = l.mate
  const replies = mate ? Object.keys(mate.answers) : []
  const source = mate?.source
  return (
    <main className="wrap">
      <div className="crumb">
        <a href={'#chapter/' + ci}>
          <ArrowLeft />
          {c.title}
        </a>
        <ChevronRight />
        <span>
          {tr('第', 'Lesson ')} {i + 1} / {c.lessons.length} {tr('课', '')}
        </span>
        <button className="push" onClick={() => (location.hash = 'chapter/' + ci)}>
          <BookOpen />
          {tr('选课', 'Lessons')}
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
                      : bad(
                          () =>
                            tr('这里是', 'This is ') +
                            point(sq) +
                            tr('，再找找', '. Look for ') +
                            point(target) +
                            tr('。', '.'),
                        )
                : undefined
            }
            onMove={move}
            onInvalid={() =>
              bad(() =>
                game.isCheck()
                  ? xiang
                    ? tr('你正被将军，必须先应将。', 'You are in check. Respond to the check first.')
                    : tr(
                        '你的王正在被将军，必须先解除威胁。',
                        'Your king is in check. Escape the check first.',
                      )
                  : tr(
                      '这里不能落子。点棋子后，圆点和圆环表示合法位置。',
                      'You cannot move there. Select a piece to see legal destinations marked with dots or rings.',
                    ),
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
                ? tr('想一想', 'Quick quiz')
                : l.targets
                  ? tr('找一找', 'Find it')
                  : (black
                      ? tr('执黑', 'Play Black')
                      : xiang
                        ? tr('执红', 'Play Red')
                        : tr('执白', 'Play White')) + tr('练习', '')}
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
                {free ? tr('跟练模式', 'Guided') : tr('无提示重练', 'Try without hints')}
              </button>
            ) : (
              <span className="muted">
                {step} / {total} {tr('步', total === 1 ? 'move' : 'moves')}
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
                {tr('本课完成', 'Lesson complete')}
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
                          bad(() =>
                            tr(
                              '再想一想。也可以点提示看看原因。',
                              'Try again or open a hint to see why.',
                            ),
                          )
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
                      {tr('对方刚走了', 'Last move ')} {last}
                      {tr('，轮到', '. Next: ')}
                      {color(game.turn())}
                      {tr('方', '')}
                    </small>
                  )}
                  <b>
                    {target
                      ? xiang
                        ? tr('请点选', 'Select ') + point(target)
                        : tr('请点选 ', 'Select ') + target + tr(' 格', '')
                      : guide && mv
                        ? tr('第 ', 'Step ') +
                          (step + 1) +
                          tr(' 步　', ' · ') +
                          describe(mv.san) +
                          (xiang ? '' : '　' + label + ' ' + mv.from + ' → ' + mv.to)
                        : l.mate
                          ? tr('还剩 ', '') +
                            (total - step) +
                            tr(
                              ' 步，轮到你走',
                              total - step === 1 ? ' move left. Your turn.' : ' moves left. Your turn.',
                            )
                          : free
                            ? tr('第 ', 'Step ') +
                              (step + 1) +
                              tr(' 步，你会怎么走？', ' · What would you play?')
                            : step
                              ? tr('继续完成战术', 'Complete the tactic')
                              : tr('轮到你走', 'Your turn')}
                  </b>
                  {guide
                    ? note
                    : !l.notes && step && !l.mate
                      ? tr(
                          '观察刚才的应手，完成本课目标。',
                          'Study the reply, then finish the exercise.',
                        )
                      : xiang
                        ? tr('先点棋子，再点目标交叉点。', 'Choose a piece, then its destination.')
                        : tr('点击起点和终点，或直接拖动棋子。', 'Select two squares or drag a piece.')}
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
                    {tr('提示', 'Hint')}
                  </b>
                  {level === 1
                    ? step && l.mate
                      ? (inEnglish() ? l.mate.en : l.mate.zh).finishHint
                      : note || l.hint
                    : mv
                      ? xiang
                        ? tr('试着走「', 'Try “') + describe(mv.san) + tr('」。', '”.')
                        : label + ' ' + mv.from + ' → ' + mv.to + ' (' + mv.san + ')'
                      : l.hint}
                  {level === 1 && !l.quiz && (
                    <button className="link" onClick={() => setLevel(2)}>
                      {tr('显示落点', 'Show destination')}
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
          {finished && mate && replies.length > 1 && (
            <div className="defenses">
              <strong>{tr('换一种应手再练', 'Try another defense')}</strong>
              {replies
                .filter((reply) => reply !== line[1])
                .map((reply) => {
                  const branch = [mate.s, reply]
                  const position = replay(l.fen, branch)
                  return (
                    <button className="link" key={reply} onClick={() => reset(branch)}>
                      <RotateCcw />
                      {position instanceof XGame ? position.labels()[1] : reply}
                    </button>
                  )
                })}
            </div>
          )}
          {mate && source && (
            <div className="mate-source">
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                <BookOpenCheck />
                <span>{inEnglish() ? (source.en ?? source.label) : source.label}</span>
                <ExternalLink />
              </a>
              {mate.original ? (
                <details onToggle={(event) => setShowOriginal(event.currentTarget.open)}>
                  <summary>{tr('精简局面 · 对照原图', 'Simplified · View original position')}</summary>
                  {showOriginal && (
                    <>
                      <small>
                        {tr(
                          '练习只移除了无关棋子，保留原位和杀法。',
                          'The exercise removes bystanders while preserving the mating line.',
                        )}
                      </small>
                      <Board
                        {...data}
                        game={replay(mate.original, [])}
                        flipped={flip}
                        disabled
                        onMove={() => {}}
                        onInvalid={() => {}}
                      />
                    </>
                  )}
                </details>
              ) : (
                <small>{tr('原图练习', 'Original diagram')}</small>
              )}
            </div>
          )}
          <ShareButton
            className="link lesson-share"
            link={location.origin + '/#lesson/' + l.id}
            label={tr('分享本课', 'Share lesson')}
            copied={tr('课程链接已复制', 'Link copied')}
            title={tr('复制这条课程链接', 'Copy this lesson link')}
          >
            <Share2 />
          </ShareButton>
          <div className="row navfoot">
            <button
              className="secondary"
              onClick={() => {
                sound('undo')
                reset()
              }}
            >
              <RotateCcw />
              {tr('重来', 'Restart')}
            </button>
            {next ? (
              <button
                className={finished ? 'primary' : 'secondary'}
                onClick={() => open(next, data.study)}
              >
                {finished ? tr('下一课', 'Next lesson') : tr('跳过本课', 'Skip lesson')}
                {finished ? <ArrowRight /> : <SkipForward />}
              </button>
            ) : (
              <a className="primary" href="#home">
                {tr('课程地图', 'Course map')}
              </a>
            )}
          </div>
          {idx > 0 && (
            <button className="link" onClick={() => open(lessons[idx - 1], data.study)}>
              <ArrowLeft />
              {tr('上一课', 'Previous lesson')}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
