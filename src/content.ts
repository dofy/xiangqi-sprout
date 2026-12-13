import { translations } from './translations.ts'
import { inEnglish } from './language.ts'
export function translate(text: string) {
  if (!inEnglish()) return text
  return translations[text] ?? text
}
