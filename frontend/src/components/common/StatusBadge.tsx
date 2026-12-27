const STYLES: Record<string, string> = {
  open: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  in_progress: 'bg-sky-50 text-sky-700 ring-sky-200',
  active: 'bg-teal-50 text-teal-700 ring-teal-200',
  rescheduled: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  address_updated: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  prepaid_requested: 'bg-teal-50 text-teal-700 ring-teal-200',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  escalated: 'bg-amber-50 text-amber-800 ring-amber-200',
  human_takeover: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  rto_marked: 'bg-rose-50 text-rose-700 ring-rose-200',
  opted_out: 'bg-rose-50 text-rose-800 ring-rose-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  pending: 'bg-amber-50/80 text-amber-800 ring-amber-200/80',
  simulated: 'bg-violet-50 text-violet-700 ring-violet-200',
  submitted: 'bg-sky-50 text-sky-700 ring-sky-200',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  failed: 'bg-rose-50 text-rose-700 ring-rose-200',
}

const DOT_STYLES: Record<string, string> = {
  open: 'bg-slate-400',
  in_progress: 'bg-sky-500',
  active: 'bg-teal-500',
  rescheduled: 'bg-emerald-500',
  address_updated: 'bg-emerald-500',
  prepaid_requested: 'bg-teal-500',
  resolved: 'bg-emerald-500',
  escalated: 'bg-amber-500',
  human_takeover: 'bg-indigo-500',
  rto_marked: 'bg-rose-500',
  opted_out: 'bg-rose-600',
  closed: 'bg-slate-400',
  pending: 'bg-amber-500',
  simulated: 'bg-violet-500',
  submitted: 'bg-sky-500',
  confirmed: 'bg-emerald-500',
  failed: 'bg-rose-600',
}

const LABELS: Record<string, string> = {
  pending: 'TMS Pending',
  simulated: 'Simulated',
  submitted: 'TMS Submitted',
  confirmed: 'TMS Confirmed',
  failed: 'TMS Failed',
  rto_marked: 'RTO Marked',
  opted_out: 'Opted Out',
  human_takeover: 'Human Takeover',
  prepaid_requested: 'Prepaid Requested',
  address_updated: 'Address Updated',
  in_progress: 'In Progress',
}

interface StatusBadgeProps {
  status: string
  compact?: boolean
  title?: string
}

export function StatusBadge({ status, compact = false, title }: StatusBadgeProps) {
  const cls = STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
  const dotCls = DOT_STYLES[status] || 'bg-slate-400'
  const label = LABELS[status] || status.replace(/_/g, ' ')
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium capitalize ring-1 ring-inset ${cls} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotCls}`} />
      {label}
    </span>
  )
}
