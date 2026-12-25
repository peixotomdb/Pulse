import { useEffect, useState } from 'react'

/**
 * `useState` backed by localStorage (JSON encoded). `validate` guards against
 * stale or foreign values so a bad entry falls back to `initial` instead of crashing.
 */
export function usePersistedState<T>(
  key: string,
  initial: T,
  validate: (value: unknown) => value is T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key)
      if (stored === null) return initial
      const parsed: unknown = JSON.parse(stored)
      return validate(parsed) ? parsed : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage can be unavailable (private mode, quota). The setting still works for this session.
    }
  }, [key, value])

  return [value, setValue]
}
