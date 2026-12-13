import type { Match, Progress } from './model.ts'
import { replay, startFen } from './course.ts'
import { xiang } from './variant.ts'

export type Copy = [string, string]
export type Reference = { name: Copy; url: string }
export type Decision = {
  id: string
  title: Copy
  source: Reference
  setup: string
  question: Copy
  hint: Copy
  // The first move of each line is the learner's choice. The rest are illustrative.
  options: { line: string; why: Copy; caution?: boolean }[]
}
export type Ending = {
  id: string
  title: Copy
  source: Reference
  fen: string
  goal: 'win' | 'hold'
  plan: Copy
  trap: Copy
  demo: string
  notes: Record<number, Copy>
}

export function initial(d: Decision | Ending) {
  return 'fen' in d ? replay(d.fen, []) : replay(startFen, d.setup.split(' '))
}
export function decide(d: Decision, move: string) {
  const option = d.options.find((o) => o.line.split(' ')[0] === move)
  return { option, solved: !!option && !option.caution }
}
export function attempt(
  before: Progress | undefined,
  solved: boolean | undefined,
  time: number,
): Progress {
  return {
    done: solved ? time : (before?.done ?? 0),
    time,
    line: [],
    errors: (before?.errors ?? 0) + (solved === false ? 1 : 0),
  }
}

// Give credit for the exact starting position and seat, even after importing the
// diagram independently. Never count a record, a room, a replay or a side swap.
export function matches(e: Ending, m: Match) {
  return !m.room && !m.record && !!m.x === xiang && m.fen === e.fen && m.side === e.fen.split(' ')[1]
}
export function grade(e: Ending, m: Match) {
  if (!matches(e, m)) return
  if (m.resigned) return 'retry'
  const g = replay(e.fen, m.moves)
  if (g.isCheckmate() || (xiang && g.isStalemate())) return g.turn() !== m.side ? 'passed' : 'retry'
  if (g.isDraw() || g.isStalemate()) return e.goal === 'hold' ? 'passed' : 'retry'
  return 'active'
}
export function results(e: Ending, games: Match[]) {
  let passed = false
  let latest: Match | undefined
  let resume: Match | undefined
  for (const m of games) {
    const state = grade(e, m)
    if (state && (!latest || m.time > latest.time)) latest = m
    if (state === 'passed') passed = true
    if (state === 'active' && (!resume || m.time > resume.time)) resume = m
  }
  return { passed, resume, latest }
}
