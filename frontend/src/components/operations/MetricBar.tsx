interface MetricBarProps {
  label: string
  valuePct: number
  displayValue: string
  targetPct?: number
  targetLabel?: string
  colorClass?: string
  hint?: string
}

export function MetricBar({
  label,
  valuePct,
  displayValue,
  targetPct,
  targetLabel,
  colorClass = 'bg-teal-600',
  hint,
}: MetricBarProps) {
  const clamped = Math.max(0, Math.min(100, valuePct))
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        <div className="flex items-center gap-2">
          {targetLabel && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
              {targetLabel}
            </span>
          )}
          <span className="tabular-nums text-xs font-bold text-slate-900">{displayValue}</span>
        </div>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${clamped}%` }}
        />
        {typeof targetPct === 'number' && (
          <div
            title={`Target: ${targetLabel || `${targetPct}%`}`}
            className="absolute top-0 h-full w-0.5 bg-slate-900/70"
            style={{ left: `${Math.max(0, Math.min(100, targetPct))}%` }}
          />
        )}
      </div>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  )
}
