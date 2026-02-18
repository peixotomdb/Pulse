import { CSSProperties } from "react";
import { twMerge } from "tailwind-merge";

export interface ProgressBarProps {
  progress: number
  className?: string
  colorClass?: string
  colorStyle?: CSSProperties
}

export function ProgressBar({ progress, className, colorClass = 'bg-violet-400', colorStyle }: ProgressBarProps) {
  const clampedProgress = Math.min(100, Math.max(0, progress))

  return (
    <div
      role="progressbar"
      aria-valuemax={100}
      aria-valuenow={clampedProgress}
      className={twMerge("h-1.5 rounded-full bg-white/8 w-40", className)}
    >
      <div
        className={twMerge("h-full rounded-full transition-all duration-500", colorStyle ? '' : colorClass)}
        style={{ width: `${clampedProgress}%`, ...colorStyle }}
      />
    </div>
  )
}
