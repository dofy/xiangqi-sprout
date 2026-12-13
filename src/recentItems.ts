import { chapters, type Lesson } from './course.ts'
import { tr } from './language.ts'
import type { Save } from './model.ts'
import { decisions, endings } from './trainingData.ts'
import { results } from './training.ts'

export type RecentItem = {
  id: string
  title: string
  category: string
  time: number
  done: boolean
  lesson?: Lesson
  href?: string
}
export type Filter = 'all' | 'active' | 'done'

export function recentItems({ study, games }: Pick<Save, 'study' | 'games'>) {
  const rows: RecentItem[] = []
  for (const c of chapters) {
    for (const lesson of c.lessons) {
      const p = study[lesson.id]
      if (p)
        rows.push({
          id: lesson.id,
          title: lesson.title,
          category: c.title,
          time: p.time,
          done: !!p.done,
          lesson,
        })
    }
  }
  for (const d of decisions) {
    const p = study[d.id]
    if (p)
      rows.push({
        id: d.id,
        title: tr(...d.title),
        category: tr('开局应变', 'Opening decisions'),
        time: p.time,
        done: !!p.done,
        href: '#train/' + d.id,
      })
  }
  for (const e of endings) {
    const { latest, passed } = results(e, games)
    if (!latest) continue
    rows.push({
      id: e.id,
      title: tr(...e.title),
      category: tr('残局对弈', 'Endgame challenges'),
      time: latest.time,
      done: passed,
      href: '#train/' + e.id,
    })
  }
  return rows.sort((a, b) => b.time - a.time)
}

export function recentPage(rows: RecentItem[], query: string, filter: Filter, page: number) {
  const term = query.trim().toLowerCase()
  const items = rows.filter(
    (row) =>
      (filter === 'all' || row.done === (filter === 'done')) &&
      (row.title + ' ' + row.category).toLowerCase().includes(term),
  )
  const total = items.length
  const size = 6
  const pages = Math.ceil(total / size)
  const current = Math.max(0, Math.min(page, pages - 1))
  const start = current * size
  return { current, pages, total, start, items: items.slice(start, start + size) }
}
