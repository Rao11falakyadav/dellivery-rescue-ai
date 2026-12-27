import { CheckCircle2, MapPin, X } from 'lucide-react'

interface AddressCorrectionCardProps {
  line1: string
  landmark: string
  pincode: string
  onLine1Change: (val: string) => void
  onLandmarkChange: (val: string) => void
  onPincodeChange: (val: string) => void
  onSubmit: () => void
  onCancel: () => void
  disabled?: boolean
}

export function AddressCorrectionCard({
  line1,
  landmark,
  pincode,
  onLine1Change,
  onLandmarkChange,
  onPincodeChange,
  onSubmit,
  onCancel,
  disabled,
}: AddressCorrectionCardProps) {
  const pinValid = /^\d{6}$/.test(pincode.trim())
  const canSubmit = Boolean(line1.trim() && landmark.trim() && pinValid && !disabled)

  return (
    <div className="animate-fade-in border-t border-slate-200 bg-slate-50 px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-100 text-teal-700">
            <MapPin className="h-3.5 w-3.5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">Correct Delivery Address</p>
            <p className="text-[11px] text-slate-500">
              House number, landmark &amp; 6-digit pincode required (checked before TMS write)
            </p>
          </div>
        </div>
        <button
          onClick={onCancel}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          aria-label="Close address panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            House No / Street *
          </label>
          <input
            value={line1}
            onChange={(e) => onLine1Change(e.target.value)}
            placeholder="e.g. Flat 302, Shanti Apts"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Landmark *
          </label>
          <input
            value={landmark}
            onChange={(e) => onLandmarkChange(e.target.value)}
            placeholder="e.g. Near SBI ATM"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            <span>Pincode *</span>
            {pinValid && (
              <span className="inline-flex items-center gap-0.5 text-emerald-600">
                <CheckCircle2 className="h-3 w-3" /> 6 digits
              </span>
            )}
          </label>
          <input
            value={pincode}
            onChange={(e) => onPincodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="e.g. 560038"
            inputMode="numeric"
            maxLength={6}
            className={`tabular-nums w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none ${
              pincode.length > 0 && !pinValid
                ? 'border-amber-400 focus:border-amber-500'
                : 'border-slate-300 focus:border-teal-600'
            }`}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">Address is redacted before external AI logs.</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmit}
            className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Submit Address
          </button>
        </div>
      </div>
    </div>
  )
}
