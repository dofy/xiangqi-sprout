import { translations } from './translations.ts'
import { inEnglish } from './language.ts'
export function translate(text: string) {
  if (!inEnglish()) return text
  const parts = text.split(' · 杀局 ')
  const label = translations[parts[0]] ?? parts[0]
  return parts.length === 2 ? label + ' · Puzzle ' + parts[1] : label
}
