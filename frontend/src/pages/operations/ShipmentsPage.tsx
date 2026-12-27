import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageSquare, Package, Search, X } from 'lucide-react'
import { api } from '../../services/api'
import type { Shipment } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { LanguageBadge } from '../../components/common/LanguageBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { EmptyState } from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/LoadingSkeleton'
import { PaginationBar } from '../../components/common/PaginationBar'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { formatInr, formatReasonCode, formatTime } from '../../utils/format'

export function ShipmentsPage() {
  const navigate = useNavigate()
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrev, setHasPrev] = useState(false)
  const [page, setPage] = useState(1)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 280)
  const [statusFilter, setStatusFilter] = useState('')
  const [reasonFilter, setReasonFilter] = useState('')
  const [langFilter, setLangFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.getShipments({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        reason_code: reasonFilter || undefined,
        language: langFilter || undefined,
        page,
      })
      setShipments(res.results)
      setTotalCount(res.count)
      setHasNext(Boolean(res.next))
      setHasPrev(Boolean(res.previous))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shipments.')
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, statusFilter, reasonFilter, langFilter, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, reasonFilter, langFilter])

  const hasFilters = Boolean(search || statusFilter || reasonFilter || langFilter)

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setReasonFilter('')
    setLangFilter('')
    setPage(1)
  }

  const openChat = async (awb: string) => {
    try {
      const conv = await api.ensureConversation(awb)
      navigate(`/chat/${conv.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open chat.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Shipments &amp; NDR Management</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Search, filter by status/reason/language, inspect TMS execution state, or launch a live chat.
          </p>
        </div>
        <span className="tabular-nums rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
          {totalCount} record{totalCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search AWB, NDR ID, brand, customer, city..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="prepaid_requested">Prepaid Requested</option>
          <option value="address_updated">Address Updated</option>
          <option value="escalated">Escalated</option>
          <option value="rto_marked">RTO Marked</option>
          <option value="opted_out">Opted Out</option>
        </select>
        <select
          value={reasonFilter}
          onChange={(e) => setReasonFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">All reasons</option>
          <option value="CUSTOMER_NOT_REACHABLE">Customer Not Reachable</option>
          <option value="ADDRESS_ISSUE">Address Issue</option>
          <option value="FUTURE_DELIVERY_REQUESTED">Future Delivery Requested</option>
          <option value="COD_NOT_READY">COD Not Ready</option>
          <option value="CUSTOMER_REFUSED">Customer Refused</option>
        </select>
        <select
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">All languages</option>
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="hinglish">Hinglish</option>
          <option value="ta">Tamil</option>
        </select>
        {hasFilters && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        {loading && shipments.length === 0 ? (
          <TableSkeleton rows={8} cols={8} />
        ) : shipments.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Package}
              title="No matching shipments found"
              description="Try clearing your search or filters, or import pilot NDR events from the Overview page."
              action={
                hasFilters ? (
                  <button
                    onClick={clearFilters}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">AWB / NDR</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">City / Pin</th>
                    <th className="px-4 py-3">COD</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">TMS Sync</th>
                    <th className="px-4 py-3">Attempted</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shipments.map((s) => (
                    <tr key={s.id} className="transition hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <Link
                          to={`/ops/shipments/${s.awb}`}
                          className="tabular-nums font-semibold text-teal-700 hover:underline"
                        >
                          {s.awb}
                        </Link>
                        <div className="tabular-nums text-[11px] text-slate-400">{s.ndr_id}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-900">{s.customer_name || '—'}</span>
                          {s.preferred_language && <LanguageBadge lang={s.preferred_language} />}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.brand}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {s.address_city} <span className="tabular-nums text-slate-400">({s.address_pincode})</span>
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-800">
                        {formatInr(s.cod_amount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatReasonCode(s.reason_code)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.opted_out ? 'opted_out' : s.status} compact />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={s.tms_execution_state}
                          compact
                          title={s.tms_proposed_action ? `Proposed: ${s.tms_proposed_action}` : undefined}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatTime(s.attempted_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openChat(s.awb)}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-100"
                        >
                          <MessageSquare className="h-3 w-3" /> Chat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              totalCount={totalCount}
              hasNext={hasNext}
              hasPrev={hasPrev}
              onPageChange={setPage}
              loading={loading}
            />
          </>
        )}
      </div>
    </div>
  )
}
