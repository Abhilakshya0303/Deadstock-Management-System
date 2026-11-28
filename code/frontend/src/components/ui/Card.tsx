import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  subtitle?: string
  tag?: string
  children: ReactNode
  className?: string
  action?: ReactNode
}

export function Card({ title, subtitle, tag, children, className, action }: CardProps) {
  return (
    <div className={['relative rounded-sm border border-[#383E36] bg-[#1E211D] p-5 shadow-sm text-[#F3F1E9]', className].filter(Boolean).join(' ')}>
      {(title || tag || action) && (
        <div className="mb-4 flex items-start justify-between border-b border-[#2B3029] pb-3">
          <div>
            <div className="flex items-center gap-2">
              {tag && <span className="industrial-tag border-[#737B55] text-[#A4AE78]">{tag}</span>}
              {title && <h3 className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">{title}</h3>}
            </div>
            {subtitle && <p className="mt-1 text-xs text-[#8E9187] font-mono">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  )
}
