import { CreditCard, ShieldCheck, X } from 'lucide-react'
import { formatInr } from '../../utils/format'

interface PrepaidConfirmCardProps {
  codAmount: string | null
  awb: string
  executeLiveTms: boolean
  onConfirm: () => void
  onCancel: () => void
  disabled?: boolean
}

export function PrepaidConfirmCard({
  codAmount,
  awb,
  executeLiveTms,
  onConfirm,
  onCancel,
  disabled,
}: PrepaidConfirmCardProps) {
  return (
    <div className="animate-fade-in border-t border-slate-200 bg-slate-50 px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Switch COD to Prepaid Online Payment ({awb})
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Amount due:{' '}
              <strong className="tabular-nums font-semibold text-slate-900">
                {codAmount ? formatInr(codAmount) : 'Order total'}
              </strong>
              .{' '}
              {executeLiveTms
                ? 'A live TMS payment-mode request will be submitted.'
                : 'Simulation mode: request will be logged locally without claiming a live payment link.'}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
              <ShieldCheck className="h-3 w-3" />
              Policy check: no discounts, refunds, or free delivery promised.
            </p>
          </div>
        </div>
        <button
          onClick={onCancel}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          aria-label="Close prepaid panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onConfirm}
          className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-50"
        >
          Request Prepaid Link
        </button>
      </div>
    </div>
  )
}
