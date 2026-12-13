import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  CirclePlay,
  ExternalLink,
  FlipVertical2,
  GitBranch,
  Lightbulb,
  RotateCcw,
  Shield,
  Target,
  Trophy,
} from 'lucide-react'
import { tr } from './language'
import { Board, color } from './Board'
import { XGame } from './xgame'
import { edit, useStore } from './store'
import { computerGame, firstSide } from './computer'
import { replay } from './course'
import { levels, PlayFromHere } from './GameSetup'
import { sound } from './audio'
import { moveEffect } from './effects'
import type { Match } from './model'
import {
  decide,
  grade,
  initial,
  matches,
  results,
  attempt,
  type Decision,
  type Ending,
  type Copy,
} from './training'
import { decisions, endings } from './trainingData'
import './practice.css'

const say = (pair: Copy) => tr(...pair)
const listName = (end: boolean) =>
  end ? tr('残局对弈', 'Endgame challenges') : tr('开局应变', 'Opening decisions')
const goalName = (e: Ending) => (e.goal === 'hold' ? tr('守和或胜', 'Draw or win') : tr('取胜', 'Win'))
const url = (id: string) => '#train/' + id
const group = (end: boolean) => url(end ? 'endgames' : 'openings')
const seat = (s: string) => tr('执', 'Play as ') + color(s)
const labels = (g: ReturnType<typeof replay>) => (g instanceof XGame ? g.labels() : g.history())

function useScores() {
  const {
    profile: {
      data: { games, study },
    },
  } = useStore()
  const reports = useMemo(() => endings.map((e) => results(e, games)), [games])
  const complete = decisions.map((d) => !!study[d.id]?.done)
  return { reports, complete }
}

export function PracticeLinks({ chapter }: { chapter?: number }) {
  const { reports, complete } = useScores()
  return (
    <div className="practice-links">
      {[false, true].map((end) => {
        if (chapter !== undefined && chapter !== (end ? 7 : 3)) return null
        const done = end ? reports.filter((r) => r.passed).length : complete.filter(Boolean).length
        return (
          <a href={group(end)} className="panel" key={String(end)}>
            <span className="practice-icon">{end ? <Trophy /> : <GitBranch />}</span>
            <span>
              <b>
                {listName(end)}{' '}
                <small>
                  {done} / {end ? endings.length : decisions.length}
                </small>
              </b>
              <small>
                {end
                  ? tr('看示范，接手挑战电脑', 'Study a line, then face the computer')
                  : tr('换边练习，应对不同走法', 'Try both sides and compare replies')}
              </small>
            </span>
            <ChevronRight className="push" />
          </a>
        )
      })}
    </div>
  )
}

function Collection({ end }: { end: boolean }) {
  const { reports, complete } = useScores()
  const list = end ? endings : decisions
  return (
    <main className="wrap narrow">
      <div className="crumb">
        <a href="#train">
          <ArrowLeft />
          {tr('专项训练', 'Practice')}
        </a>
        <a href={group(!end)} className="push link">
          {listName(!end)}
          <ChevronRight />
        </a>
      </div>
      <section className="panel practice-list">
        <h1>{listName(end)}</h1>
        <p>
          {end
            ? tr(
                '任选一局，先看示范或直接挑战。按实际对弈结果判定，随时可以回来接着下。',
                'Pick a position to study or play. The result of the game counts, and you can resume later.',
              )
            : tr(
                '从关键局面开始，在棋盘上走出你的选择，再看对方可能怎样回应。',
                'Play a decision on the board, then step through a possible reply.',
              )}
        </p>
        {list.map((v, i) => {
          const done = end ? reports[i].passed : complete[i]
          const side = 'fen' in v ? firstSide(v.fen) : v.setup.split(' ').length % 2 ? 'b' : 'w'
          return (
            <a key={v.id} href={url(v.id)} className="item">
              <span className="num">
                {done ? (
                  <CheckCircle2 className="green" aria-label={tr('已完成', 'Completed')} />
                ) : (
                  i + 1
                )}
              </span>
              <div>
                <b>{say(v.title)}</b>
                <small>
                  {seat(side)}
                  {' · '}
                  {'fen' in v ? goalName(v) : tr('选一着', 'Choose a move')}
                  {end && reports[i].resume && tr(' · 可续下', ' · In progress')}
                </small>
              </div>
              <ChevronRight className="push" />
            </a>
          )
        })}
      </section>
    </main>
  )
}

function Steps({ index, line, go }: { index: number; line: string[]; go: (next: number) => void }) {
  return (
    <div className="practice-steps">
      <button disabled={!index} onClick={() => go(0)} aria-label={tr('回到起点', 'Reset position')}>
        <ChevronsLeft />
      </button>
      <button disabled={!index} onClick={() => go(index - 1)} aria-label={tr('上一步', 'Previous move')}>
        <ChevronLeft />
      </button>
      <span aria-live="polite">
        <b>{index ? line[index - 1] : tr('起点', 'Start')}</b>
        <small>
          {index} / {line.length}
        </small>
      </span>
      <button
        disabled={index >= line.length}
        onClick={() => go(index + 1)}
        aria-label={tr('下一步', 'Next move')}
      >
        <ChevronRight />
      </button>
    </div>
  )
}

export function Practice({ id }: { id: string }) {
  const exercise = decisions.find((d) => d.id === id) ?? endings.find((e) => e.id === id)
  if (!exercise) return <Collection end={id === 'endgames'} />
  return <Station item={exercise} />
}

function Station({ item }: { item: Decision | Ending }) {
  const {
    profile: { data: d },
    reverse,
  } = useStore()
  const end = 'fen' in item
  const list = end ? endings : decisions
  const order = list.findIndex((i) => i.id === item.id)
  const next = list[order + 1]
  const base = useMemo(() => initial(item), [item])
  const [flipped, flip] = useState((base.turn() === 'b') !== reverse)
  const [picked, pick] = useState('')
  const [index, setIndex] = useState(0)
  const [help, setHelp] = useState(0)
  const [invalid, reject] = useState(false)
  const decision = end ? undefined : decide(item, picked)
  const line = end ? item.demo : (decision?.option?.line ?? picked)
  const moves = line ? line.split(' ') : []
  const game = index ? replay(base.fen(), moves.slice(0, index)) : base
  const sample = line ? labels(replay(base.fen(), moves)) : []
  const highlighted =
    !end && !picked && help === 2
      ? base.moves({ verbose: true }).find((m) => m.san === item.options[0].line.split(' ')[0])
      : undefined
  function choose(move: string) {
    if (end || picked) return
    const { solved, option } = decide(item, move)
    sound(option?.caution ? 'wrong' : moveEffect(base, move))
    pick(move)
    reject(false)
    setIndex(1)
    setHelp(0)
    edit({ study: { ...d.study, [item.id]: attempt(d.study[item.id], option && solved, Date.now()) } })
  }
  function reset() {
    sound('undo')
    setIndex(0)
    setHelp(0)
    pick('')
    reject(false)
  }
  function go(n: number) {
    sound(n > index ? 'move' : 'undo')
    setIndex(n)
  }
  const note = end
    ? Object.entries(item.notes)
        .reverse()
        .find(([ply]) => +ply <= index)?.[1]
    : undefined
  return (
    <main className="wrap">
      <div className="crumb">
        <a href={group(end)}>
          <ArrowLeft />
          {listName(end)}
        </a>
        <span>
          {order + 1} / {list.length}
        </span>
        {next && (
          <a className="push link" href={url(next.id)}>
            {tr('下一题', 'Next exercise')}
            <ChevronRight />
          </a>
        )}
      </div>
      <div className="stage">
        <div className="playfield">
          <Board
            {...d}
            key={picked + index + help}
            game={game}
            flipped={flipped}
            disabled={end || !!picked}
            highlight={highlighted ? [highlighted.from, highlighted.to] : []}
            onMove={choose}
            onInvalid={() => {
              sound('wrong')
              reject(true)
            }}
          />
          <div className="tools row drill-tools">
            <button
              aria-label={tr('翻转', 'Flip board')}
              onClick={() => {
                sound('flip')
                flip(!flipped)
              }}
            >
              <FlipVertical2 />
            </button>
            {end || picked ? (
              <Steps line={sample} index={index} go={go} />
            ) : (
              <>
                <b>{seat(base.turn())}</b>
                <button
                  disabled={help >= 2}
                  onClick={() => {
                    reject(false)
                    sound('hint')
                    setHelp(help + 1)
                  }}
                >
                  <Lightbulb />
                  {help ? tr('看落点', 'Show move') : tr('提示', 'Hint')}
                </button>
              </>
            )}
          </div>
        </div>
        <section className="panel coach practice-coach">
          <b className="green row">
            {end ? item.goal === 'hold' ? <Shield /> : <Trophy /> : <GitBranch />}
            {seat(base.turn())} · {end ? goalName(item) : tr('开局应变', 'Opening decision')}
          </b>
          <h1>{say(item.title)}</h1>
          {end ? (
            <>
              <p>{say(item.plan)}</p>
              {index > 0 ? (
                <div className="task" role="status">
                  <b>
                    {tr('示范 · ', 'Example · ')}
                    {sample[index - 1]}
                  </b>
                  {say(note ?? item.plan)}
                </div>
              ) : (
                <div className="callout">
                  <b>
                    <Lightbulb />
                    {tr('留意', 'Watch out')}
                  </b>
                  {say(item.trap)}
                </div>
              )}
              <Challenge item={item} index={index} go={go} />
              {index > 0 && !game.isGameOver() && <PlayFromHere game={game} />}
            </>
          ) : (
            <>
              <p>{say(item.question)}</p>
              <details className="practice-history">
                <summary>
                  {tr('前序走法', 'Moves so far')} · {labels(base).slice(-2).join(' ')}
                </summary>
                <p>{labels(base).join('　')}</p>
              </details>
              {picked ? (
                <>
                  <div className={'task' + (decision?.solved ? ' success' : '')} role="status">
                    <b>
                      {decision?.solved
                        ? tr('达成目标', 'Goal reached')
                        : decision?.option
                          ? tr('看看对方的机会', 'Watch the reply')
                          : tr('这一步合法', 'A legal move')}{' '}
                      · {sample[0]}
                    </b>
                    {decision?.option
                      ? say(decision.option.why)
                      : tr(
                          '这步没有收录在本题的示范里。可以重新试试题目中的思路，也可以从这一步开始对弈，检验你的想法。',
                          'This move is outside the examples. Try the stated idea again or play on from here to test your move.',
                        )}
                  </div>
                  <div className="practice-row">
                    <button className="secondary" onClick={reset}>
                      <RotateCcw />
                      {tr('再试一次', 'Try again')}
                    </button>
                    {index < moves.length ? (
                      <button className="primary" onClick={() => go(index + 1)}>
                        <CirclePlay />
                        {tr('看后续', 'Show reply')}
                      </button>
                    ) : (
                      <a className="primary" href={next ? url(next.id) : group(false)}>
                        {next ? tr('下一题', 'Next exercise') : tr('回到列表', 'Back to list')}
                        <ChevronRight />
                      </a>
                    )}
                  </div>
                  <PlayFromHere game={game} />
                </>
              ) : (
                <div className="task" role="status">
                  <b>
                    {invalid
                      ? tr('走法不合法，请重试', 'Illegal move. Try again.')
                      : help
                        ? tr('观察提示', 'Hint')
                        : tr('轮到你走', 'Your move')}
                  </b>
                  {help
                    ? say(item.hint)
                    : tr(
                        '直接在棋盘上走一步。需要帮助时，可先看提示，再看落点。',
                        'Make a move on the board. You can ask for a clue, then reveal a move.',
                      )}
                </div>
              )}
            </>
          )}
          <a
            className="link practice-source"
            href={item.source.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink />
            {say(item.source.name)}
          </a>
        </section>
      </div>
    </main>
  )
}

function Challenge({ item, index, go }: { item: Ending; index: number; go: (n: number) => void }) {
  const {
    profile: {
      data: { games },
    },
  } = useStore()
  const { passed, resume } = useMemo(() => results(item, games), [item, games])
  const [level, setLevel] = useState(2)
  function start() {
    const g = computerGame(firstSide(item.fen), level, item.fen)
    edit({ games: [g, ...games] })
    location.hash = 'play/' + g.id
  }
  return (
    <div className="challenge">
      {passed && (
        <b className="green row">
          <CheckCircle2 />
          {tr('已达标', 'Goal reached')}
        </b>
      )}
      {resume && (
        <a className="secondary" href={'#play/' + resume.id}>
          <CirclePlay />
          {tr('继续挑战', 'Resume challenge')} · {resume.moves.length} {tr('手', 'plies')}
        </a>
      )}
      {index === 0 ? (
        <>
          <b>{tr('对手难度', 'Difficulty')}</b>
          <div className="row choices game-levels">
            {levels().map((label, i) => (
              <button
                key={i}
                aria-pressed={i === level}
                className={i === level ? 'selected' : ''}
                onClick={() => setLevel(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="practice-row">
            <button className="secondary" onClick={() => go(1)}>
              <CirclePlay />
              {tr('看示范', 'Study line')}
            </button>
            <button className="primary" onClick={start}>
              <Bot />
              {resume || passed ? tr('新挑战', 'New challenge') : tr('开始挑战', 'Start challenge')}
            </button>
          </div>
          <small>
            {tr(
              '示范只展示一种走法。用指定一方从起点对弈，到终局按胜负判定。',
              'The demo is one possible line. Play the given side from the start to score a result.',
            )}
          </small>
        </>
      ) : (
        <button className="secondary" onClick={() => go(0)}>
          <RotateCcw />
          {tr('回到起点挑战', 'Return to the challenge')}
        </button>
      )}
    </div>
  )
}

export function TrainingGoal({ m, live }: { m: Match; live: boolean }) {
  const item = endings.find((e) => matches(e, m))
  const state = useMemo(() => (item && live ? grade(item, m) : undefined), [item, m, live])
  if (!item) return null
  const passed = state === 'passed'
  return (
    <aside className="training-goal">
      <a className="link" href={url(item.id)}>
        <Target />
        {say(item.title)}
        <ChevronRight className="push" />
      </a>
      {state && (
        <div role="status">
          <b>
            {passed
              ? tr('挑战成功', 'Challenge complete')
              : state === 'retry'
                ? tr('未达标', 'Try again')
                : tr('挑战目标', 'Challenge goal')}{' '}
            · {goalName(item)}
          </b>
          {state === 'active' ? (
            <details>
              <summary>{tr('查看要领', 'See plan')}</summary>
              {say(item.plan)}
            </details>
          ) : (
            <p>{say(passed ? item.plan : item.trap)}</p>
          )}
        </div>
      )}
    </aside>
  )
}
