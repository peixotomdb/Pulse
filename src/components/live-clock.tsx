import { useEffect, useState } from 'react'

const pad = (n: number) => n.toString().padStart(2, '0')

/** HH:MM with dimmed seconds, ticking once per second. */
export function LiveClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex items-baseline gap-0.5 font-mono text-[11px] tabular-nums text-white/60">
      <span>{pad(now.getHours())}:{pad(now.getMinutes())}</span>
      <span className="text-[9px] text-white/30">:{pad(now.getSeconds())}</span>
    </div>
  )
}
