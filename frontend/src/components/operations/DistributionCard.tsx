export interface DistributionItem {
  label: string
  count: number
  colorClass: string
}

interface DistributionCardProps {
  title: string
  subtitle?: string
  items: DistributionItem[]
}

export function DistributionCard({ title, subtitle, items }: DistributionCardProps) {
  const total = items.reduce((acc, it) => acc + it.count, 0)

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
      </div>
      {total === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">No records to visualize yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = Math.round((item.count / total) * 100)
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2 font-medium text-slate-700">{item.label}</span>
                  <span className="tabular-nums shrink-0 text-slate-500">
                    <strong className="font-semibold text-slate-900">{item.count}</strong> ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${item.colorClass}`}
                    style={{ width: `${Math.max(item.count > 0 ? 3 : 0, pct)}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
