import { useCallback, useState } from 'react'

// Translate again at render time without resetting the board or replaying an action.
export type Notice = () => string
export function useNotice(initial?: Notice) {
  const [read, store] = useState<Notice | undefined>(() => initial)
  const set = useCallback((next?: Notice) => store(() => next), [])
  return [read?.() ?? '', set] as const
}
