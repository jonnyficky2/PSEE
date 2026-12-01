import * as React from "react"
import { cn } from "../../lib/utils"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline'
  size?: 'sm' | 'md' | 'lg'
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = "button", ...props }, ref) => {
    const variants = {
      primary: 'bg-amber-glow text-black hover:bg-amber-yellow shadow-[0_0_15px_rgba(245,158,11,0.3)]',
      secondary: 'bg-surface text-slate-100 hover:bg-[#2d333b] border border-border',
      ghost: 'bg-transparent text-slate-400 hover:text-white hover:bg-slate-800/50',
      outline: 'bg-transparent border border-amber-glow/50 text-amber-glow hover:bg-amber-glow/10'
    }

    const sizes = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 py-2 text-sm',
      lg: 'h-12 px-6 text-base'
    }

    return (
      <button
        type={type}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-glow disabled:opacity-50 disabled:pointer-events-none",
          variants[variant],
          sizes[size],
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
