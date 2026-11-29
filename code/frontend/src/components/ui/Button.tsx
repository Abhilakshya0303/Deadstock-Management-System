import type { ButtonHTMLAttributes } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'accent'
  size?: 'sm' | 'md' | 'lg'
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-[#A4AE78] text-[#171916] hover:bg-[#BCC78E] border border-[#A4AE78] font-bold shadow-sm active:translate-y-px',
  secondary: 'border border-[#383E36] bg-[#1E211D] text-[#F3F1E9] hover:bg-[#282C26] hover:border-[#737B55]',
  danger: 'border border-[#B84A39]/60 bg-[#B84A39]/10 text-[#DE8C53] hover:bg-[#B84A39]/20 hover:border-[#B84A39]',
  outline: 'border border-[#383E36] bg-transparent text-[#D9D9D0] hover:border-[#A4AE78] hover:text-[#A4AE78]',
  accent: 'bg-[#C77A45] text-[#171916] hover:bg-[#DE8C53] border border-[#C77A45] font-bold shadow-sm'
}

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-2.5 py-1 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-2.5 text-base'
}

export function Button({ variant = 'primary', size = 'md', className, ...rest }: ButtonProps) {
  return (
    <button
      className={[
        'inline-flex items-center justify-center gap-2 rounded-sm font-sans tracking-wide uppercase font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-40 select-none focus:outline-none focus:ring-1 focus:ring-[#A4AE78]',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  )
}
