import { ComponentProps, ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

/** Frosted panel used for every block of the popover. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={twMerge('mx-2 mb-2.5 rounded-xl border border-white/8 bg-white/[0.04]', className)}
      {...props}
    />
  )
}

type CardTitleProps = {
  icon: ReactNode
  children: ReactNode
  /** Optional element aligned to the right of the title (a unit toggle, a value, a hint). */
  aside?: ReactNode
  className?: string
}

/** Small uppercase heading with an icon, used at the top of a `Card`. */
export function CardTitle({ icon, children, aside, className }: CardTitleProps) {
  return (
    <div className={twMerge('flex items-center justify-between', className)}>
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
        {icon}
        {children}
      </p>
      {aside}
    </div>
  )
}
