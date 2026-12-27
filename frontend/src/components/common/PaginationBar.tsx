import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationBarProps {
  page: number
  totalCount: number
  pageSize?: number
  hasNext: boolean
  hasPrev: boolean
  onPageChange: (nextPage: number) => void
  loading?: boolean
}

export function PaginationBar({
  page,
  totalCount,
  pageSize = 25,
  hasNext,
  hasPrev,
  onPageChange,
  loading = false,
}: PaginationBarProps) {
  if (totalCount === 0) return null
  const start = (page - 1) * pageSize + 1
  const end = Math.min(totalCount, page * pageSize)
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
      <span className="tabular-nums">
        Showing <strong className="font-semibold text-slate-900">{start}–{end}</strong> of{' '}
        <strong className="font-semibold text-slate-900">{totalCount}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrev || loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <span className="tabular-nums px-1 text-slate-500">
          Page <strong className="text-slate-900">{page}</strong> / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNext || loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
