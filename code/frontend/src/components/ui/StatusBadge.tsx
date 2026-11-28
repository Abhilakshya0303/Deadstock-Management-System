import type { InventoryStatus } from '../../types/inventory'

export type AnyStatus = InventoryStatus | 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'FULFILLED' | 'DRAFT' | 'PUBLISHED' | 'SOLD' | 'MANUAL_REVIEW' | 'VERIFIED' | 'REJECT' | 'RULE_CHECK' | 'INVALIDATED' | 'NEW' | 'GOOD' | 'DAMAGED'

const STATUS_CONFIG: Record<string, { label: string; border: string; bg: string; text: string; code: string }> = {
  ACTIVE: { label: 'ACTIVE', border: 'border-[#737B55]', bg: 'bg-[#737B55]/15', text: 'text-[#A4AE78]', code: 'ST-01' },
  AGING: { label: 'AGING [30D+]', border: 'border-[#C77A45]', bg: 'bg-[#C77A45]/15', text: 'text-[#DE8C53]', code: 'ST-02' },
  DEADSTOCK_FLAGGED: { label: 'DEADSTOCK', border: 'border-[#B84A39]', bg: 'bg-[#B84A39]/20', text: 'text-[#DE8C53]', code: 'ST-03' },
  SUBMITTED_FOR_VERIFICATION: { label: 'IN REVIEW', border: 'border-[#737B55]', bg: 'bg-[#737B55]/20', text: 'text-[#D9D9D0]', code: 'VR-01' },
  // Verification states
  PENDING: { label: 'PENDING', border: 'border-[#D4A343]', bg: 'bg-[#D4A343]/15', text: 'text-[#D4A343]', code: 'ORD-P' },
  CONFIRMED: { label: 'CONFIRMED', border: 'border-[#737B55]', bg: 'bg-[#737B55]/20', text: 'text-[#A4AE78]', code: 'ORD-C' },
  FULFILLED: { label: 'FULFILLED', border: 'border-[#A4AE78]', bg: 'bg-[#A4AE78]/20', text: 'text-[#A4AE78]', code: 'ORD-F' },
  CANCELLED: { label: 'CANCELLED', border: 'border-[#B84A39]', bg: 'bg-[#B84A39]/20', text: 'text-[#DE8C53]', code: 'ORD-X' },
  VERIFIED: { label: 'VERIFIED', border: 'border-[#A4AE78]', bg: 'bg-[#A4AE78]/20', text: 'text-[#A4AE78]', code: 'AUTH' },
  MANUAL_REVIEW: { label: 'MANUAL REVIEW', border: 'border-[#C77A45]', bg: 'bg-[#C77A45]/20', text: 'text-[#DE8C53]', code: 'REV' },
  REJECT: { label: 'REJECTED', border: 'border-[#B84A39]', bg: 'bg-[#B84A39]/20', text: 'text-[#DE8C53]', code: 'REJ' },
  RULE_CHECK: { label: 'RULE CHECK', border: 'border-[#737B55]', bg: 'bg-[#737B55]/20', text: 'text-[#D9D9D0]', code: 'CHK' },
  INVALIDATED: { label: 'INVALIDATED', border: 'border-[#8E9187]', bg: 'bg-[#8E9187]/20', text: 'text-[#8E9187]', code: 'INV' },
  // Listing states
  DRAFT: { label: 'DRAFT / PAUSED', border: 'border-[#8E9187]', bg: 'bg-[#8E9187]/15', text: 'text-[#D9D9D0]', code: 'LST-D' },
  PUBLISHED: { label: 'PUBLISHED', border: 'border-[#A4AE78]', bg: 'bg-[#A4AE78]/20', text: 'text-[#A4AE78]', code: 'LST-P' },
  SOLD: { label: 'SOLD OUT', border: 'border-[#737B55]', bg: 'bg-[#737B55]/20', text: 'text-[#8E9187]', code: 'LST-S' },
  // Conditions
  NEW: { label: 'NEW IN BOX', border: 'border-[#A4AE78]', bg: 'bg-[#A4AE78]/15', text: 'text-[#A4AE78]', code: 'CND-A' },
  GOOD: { label: 'GOOD CONDITION', border: 'border-[#737B55]', bg: 'bg-[#737B55]/15', text: 'text-[#D9D9D0]', code: 'CND-B' },
  DAMAGED: { label: 'DAMAGED / AS-IS', border: 'border-[#B84A39]', bg: 'bg-[#B84A39]/15', text: 'text-[#DE8C53]', code: 'CND-C' }
}

export function StatusBadge({ status }: { status: AnyStatus | string }) {
  const conf = STATUS_CONFIG[status] || {
    label: String(status),
    border: 'border-[#383E36]',
    bg: 'bg-[#282C26]',
    text: 'text-[#D9D9D0]',
    code: 'STAT'
  }

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-sm border ${conf.border} ${conf.bg} ${conf.text}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      <span>{conf.label}</span>
    </span>
  )
}
