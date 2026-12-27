import { Calendar, Sun, Sunset, Moon, X } from 'lucide-react'
import type { ValidDateOption } from '../../utils/format'

interface RescheduleCardProps {
  dates: ValidDateOption[]
  dateChoice: string
  slot: 'morning' | 'afternoon' | 'evening'
  onDateChange: (val: string) => void
  onSlotChange: (val: 'morning' | 'afternoon' | 'evening') => void
  onSubmit: () => void
  onCancel: () => void
  disabled?: boolean
}

const SLOTS: Array<{ id: 'morning' | 'afternoon' | 'evening'; label: string; window: string; icon: typeof Sun }> = [
  { id: 'morning', label: 'Morning', window: '9 AM – 1 PM', icon: Sun },
  { id: 'afternoon', label: 'Afternoon', window: '1 PM – 5 PM', icon: Sunset },
  { id: 'evening', label: 'Evening', window: '5 PM – 9 PM', icon: Moon },
]

export function RescheduleCard({
  dates,
  dateChoice,
  slot,
  onDateChange,
  onSlotChange,
  onSubmit,
  onCancel,
  disabled,
}: RescheduleCardProps) {
  return (
    <div className="animate-fade-in border-t border-slate-200 bg-slate-50 px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-100 text-teal-700">
            <Calendar className="h-3.5 w-3.5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">Reschedule Delivery Slot</p>
            <p className="text-[11px] text-slate-500">IST today to +3 days • Sundays excluded</p>
          </div>
        </div>
        <button
          onClick={onCancel}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          aria-label="Close reschedule panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {dates.map((d) => {
          const active = dateChoice === d.value
          return (
            <button
              key={d.value}
              type="button"
              disabled={d.disabled || disabled}
              onClick={() => onDateChange(d.value)}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                d.disabled
                  ? 'cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400 line-through'
                  : active
                    ? 'border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-600/30'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-teal-300'
              }`}
            >
              <p className="text-xs font-semibold">{d.dayLabel}</p>
              <p className="text-[11px] opacity-80">{d.disabled ? 'No Sunday' : d.dateLabel}</p>
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {SLOTS.map(({ id, label, window, icon: Icon }) => {
          const active = slot === id
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => onSlotChange(id)}
              className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </span>
              <span className={`mt-0.5 text-[10px] ${active ? 'text-teal-100' : 'text-slate-400'}`}>
                {window}
              </span>
            </button>
          )
        })}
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
          disabled={disabled || !dateChoice}
          onClick={onSubmit}
          className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-50"
        >
          Confirm Delivery Slot
        </button>
      </div>
    </div>
  )
}
