import test from 'node:test'
import assert from 'node:assert/strict'
import { xiang } from '../src/variant.ts'

test('switching languages preserves lesson order, quiz answers, targets and legal moves', async () => {
  const events = new EventTarget()
  const root = { lang: 'zh-CN' }
  Object.assign(globalThis, { window: events, document: { documentElement: root } })
  const course = await import('../src/course.ts')
  const { readScore, ScoreError } = await import('../src/scores.ts')
  let describe: (() => string) | undefined
  assert.throws(
    () => readScore('炮二平五 马二进九', true),
    (e) => {
      if (!(e instanceof ScoreError)) return false
      describe = e.describe
      return e.message === '请检查第 2 手'
    },
  )
  const original = course.lessons
  const exercise = ({ title, text, quiz, why, notes, hint, ...rest }: (typeof original)[number]) => ({
    ...rest,
    answers: quiz?.length,
  })
  assert.equal(original.length, xiang ? 58 : 72)
  root.lang = 'en'
  assert.equal(describe?.(), 'Check move 2')
  events.dispatchEvent(new Event('yahaha-preferences'))
  assert.deepEqual(course.lessons.map(exercise), original.map(exercise))
  for (const [i, lesson] of course.lessons.entries()) {
    assert.match(lesson.title, /[a-z]/i, lesson.id)
    assert.notEqual(lesson.text, original[i].text, lesson.id)
    assert.ok(course.chapterOf(lesson) >= 0)
  }
  root.lang = 'zh-CN'
  events.dispatchEvent(new Event('yahaha-preferences'))
  assert.deepEqual(course.lessons, original)
})
