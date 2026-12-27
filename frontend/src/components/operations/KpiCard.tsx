import type { LucideIcon } from 'lucide-react'

interface KpiCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  accent?: 'navy' | 'teal' | 'amber' | 'rose' | 'emerald'
  badge?: string
}

const ACCENT_MAP = {
  navy: {
    icon: 'bg-slate-900 text-white shadow-xs',
    ring: 'hover:border-slate-300',
    badge: 'bg-slate-100 text-slate-700',
  },
  teal: {
    icon: 'bg-teal-600 text-white shadow-xs',
    ring: 'hover:border-teal-200',
    badge: 'bg-teal-50 text-teal-700',
  },
  amber: {
    icon: 'bg-amber-500 text-white shadow-xs',
    ring: 'hover:border-amber-200',
    badge: 'bg-amber-50 text-amber-800',
  },
  rose: {
    icon: 'bg-rose-500 text-white shadow-xs',
    ring: 'hover:border-rose-200',
    badge: 'bg-rose-50 text-rose-700',
  },
  emerald: {
    icon: 'bg-emerald-600 text-white shadow-xs',
    ring: 'hover:border-emerald-200',
    badge: 'bg-emerald-50 text-emerald-700',
  },
}

export function KpiCard({ title, value, subtitle, icon: Icon, accent = 'navy', badge }: KpiCardProps) {
  const styles = ACCENT_MAP[accent]
  return (
    <div
      className={`group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition duration-150 hover:shadow-sm ${styles.ring}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          {badge && (
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles.badge}`}>
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
