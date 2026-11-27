import * as React from "react"
import { cn } from "../../lib/utils"

type BadgeVariant = 'default' | 'outline' | 'success' | 'warning'

const variants: Record<BadgeVariant, string> = {
  default: 'bg-amber-500/10 text-amber-glow border-amber-500/20',
  outline: 'bg-transparent text-slate-300 border-border',
  success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  warning: 'bg-amber-orange/10 text-amber-orange border-amber-orange/20',
}

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  )
}

export { Badge }
