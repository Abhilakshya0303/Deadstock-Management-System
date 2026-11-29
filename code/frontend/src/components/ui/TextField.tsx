import type { InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
}

export function TextField({ label, id, hint, className, ...rest }: TextFieldProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <label className="flex flex-col gap-1 text-sm font-sans" htmlFor={inputId}>
      <div className="flex items-center justify-between">
        <span className="font-semibold text-xs tracking-wider uppercase text-[#D9D9D0] font-mono">{label}</span>
        {hint && <span className="text-[11px] text-[#8E9187] font-mono">{hint}</span>}
      </div>
      <input
        id={inputId}
        className={[
          'rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-sm text-[#F3F1E9] outline-none transition placeholder:text-[#8E9187]/60 focus:border-[#A4AE78] focus:ring-1 focus:ring-[#A4AE78]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
    </label>
  )
}
