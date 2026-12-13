export const inEnglish = () =>
  (globalThis as { document?: { documentElement: { lang: string } } }).document?.documentElement.lang ===
  'en'
export const tr = (zh: string, en: string) => (inEnglish() ? en : zh)
