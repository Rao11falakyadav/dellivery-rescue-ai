import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  CloudDownload,
  IndianRupee,
  Server,
  TrendingDown,
  Wallet,
} from 'lucide-react'
import { api } from '../../services/api'
import type { AnalyticsSummary, TMSCallLog } from '../../types'
import { KpiCard } from '../../components/operations/KpiCard'
import { MetricBar } from '../../components/operations/MetricBar'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { EmptyState } from '../../components/common/EmptyState'
import { PaginationBar } from '../../components/common/PaginationBar'
import { formatInr, formatTime } from '../../utils/format'

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [tmsLogs, setTmsLogs] = useState<TMSCallLog[]>([])
  const [logCount, setLogCount] = useState(0)
  const [logHasNext, setLogHasNext] = useState(false)
  const [logHasPrev, setLogHasPrev] = useState(false)
  const [logPage, setLogPage] = useState(1)
  const [polling, setPolling] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [s, logs] = await Promise.all([api.getAnalyticsSummary(), api.getTmsLogs(logPage)])
      setSummary(s)
      setTmsLogs(logs.results)
      setLogCount(logs.count)
      setLogHasNext(Boolean(logs.next))
      setLogHasPrev(Boolean(logs.previous))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.')
    }
  }, [logPage])

  useEffect(() => {
    load()
  }, [load])

  const handlePoll = async () => {
    setPolling(true)
    setError('')
    setNotice('')
    try {
      const res = await api.pollTms(1)
      setNotice(
        `TMS poll finished: fetched ${res.fetched}, created ${res.created}, skipped ${res.skipped_existing}.`,
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TMS poll failed.')
    } finally {
      setPolling(false)
    }
  }

  const rescuePct = summary?.rescue_rate_pct ?? 0
  const rtoPct = summary?.rto_rate_pct ?? 0
  const costVal = summary?.cost_per_rescued_shipment_inr ?? 0
  const costBarPct = Math.min(100, (costVal / 15) * 100)
  const medianMin = summary?.median_resolution_minutes

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Recovery Analytics &amp; TMS Audit
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Live database KPIs measured against Dellivery brief targets and real TMS HTTP call logs.
          </p>
        </div>
        <button
          onClick={handlePoll}
          disabled={polling}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 transition hover:bg-teal-100 disabled:opacity-60"
        >
          <CloudDownload className="h-3.5 w-3.5" />
          {polling ? 'Polling TMS...' : 'Poll TMS Sandbox'}
        </button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {notice && (
        <div className="animate-fade-in rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Rescued Shipments"
          value={summary?.rescued_shipments ?? 0}
          subtitle={`${rescuePct}% rescue rate`}
          badge="Target >70%"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="RTO Rate"
          value={`${rtoPct}%`}
          subtitle="Baseline 31% → Target <24%"
          icon={TrendingDown}
          accent="rose"
        />
        <KpiCard
          title="Est. RTO Savings"
          value={summary ? formatInr(summary.estimated_savings_min_inr) : '₹0'}
          subtitle={summary ? `Up to ${formatInr(summary.estimated_savings_max_inr)}` : undefined}
          badge="₹150–200/RTO"
          icon={IndianRupee}
          accent="teal"
        />
        <KpiCard
          title="Cost / Rescued"
          value={`₹${costVal}`}
          subtitle={summary ? `Total AI spend: ₹${summary.total_ai_cost_inr}` : undefined}
          badge="≤ ₹10 Target"
          icon={Wallet}
          accent="navy"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Pilot Target Progress</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Dark vertical marker indicates the 4-week target from <code>client_brief.md</code>
            </p>
          </div>
          <MetricBar
            label="Rescue / Re-attempt Success"
            valuePct={rescuePct}
            displayValue={`${rescuePct}%`}
            targetPct={70}
            targetLabel="Goal >70%"
            colorClass="bg-teal-600"
          />
          <MetricBar
            label="RTO Rate (lower is better)"
            valuePct={rtoPct}
            displayValue={`${rtoPct}%`}
            targetPct={24}
            targetLabel="Goal <24%"
            colorClass="bg-rose-500"
            hint="Pilot baseline is 31% on COD shipments."
          />
          <MetricBar
            label="AI Cost per Rescued Shipment"
            valuePct={costBarPct}
            displayValue={`₹${costVal}`}
            targetPct={(10 / 15) * 100}
            targetLabel="Budget ≤₹10"
            colorClass={costVal <= 10 ? 'bg-emerald-600' : 'bg-amber-500'}
          />
          <MetricBar
            label="Median Resolution Time"
            valuePct={medianMin != null ? Math.min(100, (medianMin / 180) * 100) : 0}
            displayValue={medianMin != null ? `${medianMin} min` : '—'}
            targetPct={(120 / 180) * 100}
            targetLabel="Goal <120m"
            colorClass={medianMin != null && medianMin <= 120 ? 'bg-emerald-600' : 'bg-sky-500'}
          />
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">Unit Economics &amp; Counts</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Per <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">pilot-pack/client_brief.md</code>,
            each avoided Return-to-Origin (RTO) saves the brand <strong>₹150 to ₹200</strong> in two-way
            freight, while rescue inference costs must remain <strong>≤ ₹10/rescued shipment</strong>.
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-slate-500">Total NDRs</p>
              <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                {summary?.total_ndrs ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-slate-500">RTO Marked</p>
              <p className="tabular-nums mt-1 text-lg font-bold text-rose-700">
                {summary?.rto_shipments ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-slate-500">Opt-outs (STOP)</p>
              <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                {summary?.opted_out_customers ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-slate-500">Escalated / Takeover</p>
              <p className="tabular-nums mt-1 text-lg font-bold text-amber-700">
                {summary ? summary.escalated_conversations + summary.human_takeover_conversations : 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* TMS API Call Audit Log */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">TMS API Call Audit Log</h2>
            <p className="text-[11px] text-slate-500">
              Real outbound requests with retry counts, latency, and deterministic Idempotency-Key (no secrets or PII)
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {logCount} call{logCount === 1 ? '' : 's'}
          </span>
        </div>

        {tmsLogs.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Server}
              title="No external TMS calls logged yet"
              description="Configure TMS_API_KEY in backend/.env and click Poll TMS Sandbox (or enable Live TMS Write in Customer Chat) to audit real HTTP calls and idempotency keys."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Method &amp; Path</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Idempotency-Key</th>
                    <th className="px-4 py-3">Attempts</th>
                    <th className="px-4 py-3">Latency</th>
                    <th className="px-4 py-3">Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tmsLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        {formatTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-900">
                        <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-semibold">
                          {log.method}
                        </span>
                        {log.path}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            log.succeeded
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {log.status_code ?? 'ERR'}
                        </span>
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3 font-mono text-[11px] text-slate-600">
                        {log.idempotency_key || '—'}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-slate-700">{log.attempt_count}</td>
                      <td className="tabular-nums px-4 py-3 text-slate-700">
                        {log.latency_ms != null ? `${log.latency_ms} ms` : '—'}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-rose-700">
                        {log.error_message || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={logPage}
              totalCount={logCount}
              hasNext={logHasNext}
              hasPrev={logHasPrev}
              onPageChange={setLogPage}
            />
          </>
        )}
      </div>
    </div>
  )
}
