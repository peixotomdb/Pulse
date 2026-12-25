import { useCallback, useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/tauri'

/** Reads and toggles the macOS login item through the Rust `autostart` commands. */
export function useLaunchAtLogin() {
  const [enabled, setEnabled] = useState<boolean | null>(null)

  useEffect(() => {
    invoke<boolean>('get_launch_at_login')
      .then(setEnabled)
      .catch(err => {
        console.error(err)
        setEnabled(false)
      })
  }, [])

  const update = useCallback(async (next: boolean) => {
    setEnabled(next)
    try {
      await invoke('set_launch_at_login', { enabled: next })
    } catch (err) {
      console.error(err)
      setEnabled(!next)
    }
  }, [])

  return [enabled, update] as const
}
