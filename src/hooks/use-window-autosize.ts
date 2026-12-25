import { RefObject, useEffect, useRef } from 'react'
import { appWindow, LogicalSize } from '@tauri-apps/api/window'

/**
 * Keeps the native window exactly as tall and wide as the rendered content,
 * so opening Settings or an error banner grows the popover instead of clipping it.
 */
export function useWindowAutosize(ref: RefObject<HTMLElement>) {
  const last = useRef({ width: 0, height: 0 })

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      const target = entry.target as HTMLElement
      const rect = target.getBoundingClientRect()
      const styles = window.getComputedStyle(target)
      const width = Math.ceil(rect.width + parseFloat(styles.marginLeft) + parseFloat(styles.marginRight))
      const height = Math.ceil(rect.height + parseFloat(styles.marginTop) + parseFloat(styles.marginBottom))

      if (!width || !height) return
      if (width === last.current.width && height === last.current.height) return
      last.current = { width, height }
      appWindow.setSize(new LogicalSize(width, height)).catch(console.error)
    })

    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
}
