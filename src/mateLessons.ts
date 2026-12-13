import type { Lesson } from './course.ts'

type Coaching = Pick<Lesson, 'title' | 'text' | 'hint' | 'why'> & { finishHint?: string }

export type Mate = {
  slug: string
  depth: 1 | 2
  fen: string
  // Only set for diagrams simplified by removing bystanders from this source FEN.
  original?: string
  source: { label: string; en?: string; url: string }
  s: string
  answers: Record<string, string[]>
  zh: Coaching
  en: Coaching
}

export function mateLessons(catalog: Mate[], depth: number, prefix = ''): Lesson[] {
  return catalog
    .filter((m) => m.depth === depth)
    .map((mate, index) => ({
      // Numbered routes remain valid bookmarks, but saved lines belong to a specific diagram.
      id: prefix + 'mate' + depth + '-' + mate.slug,
      legacyId: prefix + 'mate' + depth + '-' + index,
      title: mate.zh.title,
      text: mate.zh.text,
      hint: mate.zh.hint,
      why: mate.zh.why,
      fen: mate.fen,
      line: [],
      mate,
    }))
}
