import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle, ExternalLink, Hand, MessageSquare } from 'lucide-react'
import { api } from '../../services/api'
import type { Conversation } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { LanguageBadge } from '../../components/common/LanguageBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { EmptyState } from '../../components/common/EmptyState'
import { PaginationBar } from '../../components/common/PaginationBar'
import { formatTime } from '../../utils/format'

type TabKey = 'all' | 'escalated' | 'human_takeover'

export function EscalationsPage() {
  const [items, setItems] = useState<Conversation[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [hasPrev, setHasPrev] = useState(false)
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState<TabKey>('all')
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.getEscalations(page)
      setItems(res.results)
      setTotalCount(res.count)
      setHasNext(Boolean(res.next))
      setHasPrev(Boolean(res.previous))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load escalations.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const act = async (fn: () => Promise<unknown>, successText: string) => {
    setError('')
    setNotice('')
    try {
      await fn()
      setNotice(successText)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    }
  }

  const visible = items.filter((c) => (tab === 'all' ? true : c.status === tab))
  const escalatedCount = items.filter((c) => c.status === 'escalated').length
  const takeoverCount = items.filter((c) => c.status === 'human_takeover').length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Human Escalations Queue</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Unresolved, abusive, post-1-reminder, and human-takeover cases awaiting NDR desk action.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium shadow-xs">
          {(
            [
              { id: 'all', label: `All (${items.length})` },
              { id: 'escalated', label: `Escalated (${escalatedCount})` },
              { id: 'human_takeover', label: `Takeover (${takeoverCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 transition ${
                tab === t.id ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {notice && (
        <div className="animate-fade-in rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title={loading ? 'Loading escalations...' : 'No active escalations'}
          description="When a customer is abusive, hits the 1-reminder cap, or sends an unclassified request, the case appears here for desk takeover."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="divide-y divide-slate-100">
            {visible.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-3 p-5 transition hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/ops/shipments/${c.awb}`}
                      className="tabular-nums text-sm font-bold text-slate-900 hover:text-teal-700"
                    >
                      {c.awb}
                    </Link>
                    <StatusBadge status={c.status} compact />
                    <LanguageBadge lang={c.language} />
                    <span className="text-xs text-slate-500">
                      {c.customer_name || 'Customer'} • {c.brand}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-amber-900">
                    {c.escalated_reason || 'Needs NDR desk review'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Updated {formatTime(c.updated_at)} • {c.messages.length} messages • Reminders:{' '}
                    {c.reminders_sent}/1
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={notes[c.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="Audit note..."
                    className="w-40 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                  <Link
                    to={`/chat/${c.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
                    Chat
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </Link>
                  {c.status !== 'human_takeover' && (
                    <button
                      onClick={() =>
                        act(
                          () => api.takeoverConversation(c.id, notes[c.id] || 'Claimed from queue'),
                          `${c.awb} claimed for human takeover.`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      <Hand className="h-3.5 w-3.5" /> Take Over
                    </button>
                  )}
                  <button
                    onClick={() =>
                      act(
                        () => api.resolveConversation(c.id, notes[c.id] || 'Resolved from queue'),
                        `${c.awb} resolved.`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
          <PaginationBar
            page={page}
            totalCount={totalCount}
            hasNext={hasNext}
            hasPrev={hasPrev}
            onPageChange={setPage}
            loading={loading}
          />
        </div>
      )}
    </div>
  )
}
