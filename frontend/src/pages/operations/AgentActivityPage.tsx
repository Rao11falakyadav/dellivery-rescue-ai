import { useCallback, useEffect, useState } from 'react'
import { Activity, Eye, Shield, X } from 'lucide-react'
import { api } from '../../services/api'
import type { AgentActivityLog } from '../../types'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { EmptyState } from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/LoadingSkeleton'
import { PaginationBar } from '../../components/common/PaginationBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import { LanguageBadge } from '../../components/common/LanguageBadge'
import { formatTime } from '../../utils/format'

export function AgentActivityPage() {
  const [logs, setLogs] = useState<AgentActivityLog[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrev, setHasPrev] = useState(false)
  const [page, setPage] = useState(1)
  const [actionFilter, setActionFilter] = useState('')
  const [inspecting, setInspecting] = useState<AgentActivityLog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.getAgentActivity(page)
      setLogs(res.results)
      setTotalCount(res.count)
      setHasNext(Boolean(res.next))
      setHasPrev(Boolean(res.previous))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action))).sort()
  const visible = logs.filter((l) => (!actionFilter ? true : l.action === actionFilter))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">AI Agent Activity Log</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Structured decisions, confidence, TMS execution state, INR cost, and PII-redacted inputs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {uniqueActions.length > 0 && (
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="">All actions (this page)</option>
              {uniqueActions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70">
            <Shield className="h-3.5 w-3.5" /> PII Redacted
          </span>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        {loading && logs.length === 0 ? (
          <TableSkeleton rows={6} cols={8} />
        ) : visible.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Activity}
              title="No AI activity logged yet"
              description="Send a message in the Customer WhatsApp Portal to see live redacted agent decisions and tool states here."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">AWB</th>
                    <th className="px-4 py-3">Lang</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Confidence</th>
                    <th className="px-4 py-3">Redacted Input</th>
                    <th className="px-4 py-3">TMS Execution</th>
                    <th className="px-4 py-3">Cost</th>
                    <th className="px-4 py-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((l) => (
                    <tr key={l.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatTime(l.created_at)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-xs font-semibold text-slate-900">
                        {l.awb}
                      </td>
                      <td className="px-4 py-3">
                        <LanguageBadge lang={l.language} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700 ring-1 ring-teal-200/70">
                          {l.action}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{ width: `${Math.round((l.confidence || 0) * 100)}%` }}
                            />
                          </div>
                          <span className="tabular-nums text-[11px] text-slate-500">
                            {Math.round((l.confidence || 0) * 100)}%
                          </span>
                        </div>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-xs text-slate-700">
                        {l.redacted_input}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.execution_state} compact />
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        ₹{l.cost_inr}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setInspecting(l)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" /> View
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

      {/* Detail Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setInspecting(null)}
          />
          <div className="animate-fade-in relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Agent Decision #{inspecting.id} ({inspecting.awb})
                </h2>
                <p className="text-xs text-slate-500">{formatTime(inspecting.created_at)}</p>
              </div>
              <button
                onClick={() => setInspecting(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-800">
                  {inspecting.action}
                </span>
                <LanguageBadge lang={inspecting.language} full />
                <StatusBadge status={inspecting.execution_state} compact />
                <span className="tabular-nums rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                  Confidence: {Math.round((inspecting.confidence || 0) * 100)}%
                </span>
                <span className="tabular-nums rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                  Cost: ₹{inspecting.cost_inr}
                </span>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  PII-Redacted Customer Input
                </p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-800">
                  {inspecting.redacted_input || '—'}
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Agent Reply
                </p>
                <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-slate-800">
                  {inspecting.reply_text || '—'}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Tool Invoked
                  </p>
                  <p className="mt-0.5 font-mono text-slate-800">
                    {inspecting.tool_name || 'local_only'}
                  </p>
                </div>
                {inspecting.tool_error && (
                  <div className="sm:col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-500">
                      Tool Error
                    </p>
                    <p className="mt-0.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-800">
                      {inspecting.tool_error}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
