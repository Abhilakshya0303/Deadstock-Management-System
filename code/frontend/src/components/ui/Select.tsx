import type { SelectHTMLAttributes } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  hint?: string
}

export function Select({ label, id, hint, className, children, ...rest }: SelectProps) {
  const selectId = id ?? `field-${label.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <label className="flex flex-col gap-1 text-sm font-sans" htmlFor={selectId}>
      <div className="flex items-center justify-between">
        <span className="font-semibold text-xs tracking-wider uppercase text-[#D9D9D0] font-mono">{label}</span>
        {hint && <span className="text-[11px] text-[#8E9187] font-mono">{hint}</span>}
      </div>
      <select
        id={selectId}
        className={[
          'rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-sm text-[#F3F1E9] outline-none transition focus:border-[#A4AE78] focus:ring-1 focus:ring-[#A4AE78]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {children}
      </select>
    </label>
  )
}
