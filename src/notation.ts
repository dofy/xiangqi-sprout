import { inEnglish } from './language.ts'

export type Notation = 'zh' | 'wxf'

export function currentNotation(): Notation {
  const root = (globalThis as { document?: { documentElement: { dataset?: { notation?: string } } } })
    .document?.documentElement
  const value = root?.dataset?.notation
  return value === 'zh' || value === 'wxf' ? value : inEnglish() ? 'wxf' : 'zh'
}

const symbols: Record<string, string> = {
  车: 'R',
  马: 'H',
  炮: 'C',
  帅: 'K',
  将: 'K',
  相: 'E',
  象: 'E',
  兵: 'P',
  卒: 'P',
  仕: 'A',
  士: 'A',
  前: '+',
  后: '-',
  进: '+',
  退: '-',
  平: '=',
}
const digits = '零一二三四五六七八九'
export function letters(label: string) {
  const text = Array.from(
    label,
    (ch) => symbols[ch] ?? (digits.includes(ch) ? String(digits.indexOf(ch)) : ch),
  ).join('')
  return /[1-9]$/.test(label) ? text.toLowerCase() : text
}

// Keep inline examples in the lesson copy consistent with the live move list.
export function moveText(text: string) {
  return currentNotation() === 'zh'
    ? text
    : text.replace(
        /(?:[车马炮帅将相象兵卒仕士][一二三四五六七八九1-9]|[前后][车马炮兵卒])[进退平][一二三四五六七八九1-9]/gu,
        letters,
      )
}
