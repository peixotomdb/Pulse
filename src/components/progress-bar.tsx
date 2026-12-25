import { CSSProperties } from 'react'
import { twMerge } from 'tailwind-merge'
import { clampPercent } from '../lib/format'

export interface ProgressBarProps {
  /** 0 to 100 */
  progress: number
  className?: string
  /** Tailwind background class for the fill. Ignored when `colorStyle` is given. */
  colorClass?: string
  /** Inline style for the fill, for colours computed at runtime. */
  colorStyle?: CSSProperties
}

export function ProgressBar({ progress, className, colorClass = 'bg-violet-400', colorStyle }: ProgressBarProps) {
  const value = clampPercent(progress)

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={twMerge('h-1.5 w-40 rounded-full bg-white/8', className)}
    >
      <div
        className={twMerge('h-full rounded-full transition-all duration-500', colorStyle ? '' : colorClass)}
        style={{ width: `${value}%`, ...colorStyle }}
      />
    </div>
  )
}
