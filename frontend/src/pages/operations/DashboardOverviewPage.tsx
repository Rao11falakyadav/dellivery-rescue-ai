import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudDownload,
  Download,
  IndianRupee,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { api } from '../../services/api'
import type { AnalyticsSummary, Shipment } from '../../types'
import { KpiCard } from '../../components/operations/KpiCard'
import { DistributionCard } from '../../components/operations/DistributionCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { CardGridSkeleton, TableSkeleton } from '../../components/common/LoadingSkeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { useAutoRefresh } from '../../hooks/useAutoRefresh'
import { formatClock, formatInr, formatReasonCode, formatTime } from '../../utils/format'

export function DashboardOverviewPage() {
  const navigate = useNavigate()
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [recent, setRecent] = useState<Shipment[]>([])
  const [totalReturned, setTotalReturned] = useState(0)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [polling, setPolling] = useState(false)
  const [importLimit, setImportLimit] = useState(25)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const [s, sh] = await Promise.all([api.getAnalyticsSummary(), api.getShipments()])
      setSummary(s)
      setRecent(sh.results)
      setTotalReturned(sh.count)
      setLastUpdated(new Date().toISOString())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useAutoRefresh(() => load(true), autoRefresh, 10000)

  const handleImport = async () => {
    setImporting(true)
    setError('')
    setNotice('')
    try {
      const res = await api.importPilotPack(importLimit)
      setNotice(
        `Imported ${res.created} new NDR events from pilot-pack/ndr_events.jsonl (${res.skipped_existing} already present).`,
      )
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.')
    } finally {
      setImporting(false)
    }
  }

  const handlePoll = async () => {
    setPolling(true)
    setError('')
    setNotice('')
    try {
      const res = await api.pollTms(1)
      setNotice(
        `TMS poll succeeded: fetched ${res.fetched}, created ${res.created}, skipped ${res.skipped_existing} existing.`,
      )
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TMS poll failed.')
    } finally {
      setPolling(false)
    }
  }

  const openChat = async (awb: string) => {
    try {
      const conv = await api.ensureConversation(awb)
      navigate(`/chat/${conv.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open chat.')
    }
  }

  const reasonItems = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of recent) {
      counts.set(s.reason_code, (counts.get(s.reason_code) || 0) + 1)
    }
    const palette = ['bg-slate-800', 'bg-teal-600', 'bg-sky-500', 'bg-amber-500', 'bg-rose-500']
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([code, count], idx) => ({
        label: formatReasonCode(code),
        count,
        colorClass: palette[idx % palette.length],
      }))
  }, [recent])

  const statusItems = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of recent) {
      const key = s.opted_out ? 'opted_out' : s.status
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    const colorMap: Record<string, string> = {
      open: 'bg-slate-400',
      rescheduled: 'bg-emerald-500',
      address_updated: 'bg-emerald-600',
      prepaid_requested: 'bg-teal-600',
      escalated: 'bg-amber-500',
      rto_marked: 'bg-rose-500',
      opted_out: 'bg-rose-700',
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([st, count]) => ({
        label: st.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        count,
        colorClass: colorMap[st] || 'bg-slate-500',
      }))
  }, [recent])

  const pendingCount = summary
    ? Math.max(0, summary.total_ndrs - summary.rescued_shipments - summary.rto_shipments - summary.opted_out_customers)
    : '—'

  return (
    <div className="space-y-6">
      {/* Header & actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">NDR Rescue Overview</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Real-time operational snapshot backed by the Django REST API.
            {lastUpdated && (
              <span className="ml-2 text-xs text-slate-400">Updated {formatClock(lastUpdated)}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-teal-600"
            />
            Auto (10s)
          </label>

          <button
            onClick={() => load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={handlePoll}
            disabled={polling}
            title="Polls GET /v1/ndr from the configured TMS sandbox (requires TMS_API_KEY)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 transition hover:bg-teal-100 disabled:opacity-60"
          >
            <CloudDownload className="h-3.5 w-3.5" />
            {polling ? 'Polling...' : 'Poll TMS'}
          </button>

          <div className="inline-flex overflow-hidden rounded-lg border border-slate-900 bg-slate-900 shadow-xs">
            <select
              value={importLimit}
              onChange={(e) => setImportLimit(Number(e.target.value))}
              aria-label="Number of pilot NDRs to import"
              className="border-r border-slate-700 bg-slate-800 px-2 py-2 text-xs font-medium text-slate-100 focus:outline-none"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <button
              onClick={handleImport}
              disabled={importing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {importing ? 'Importing...' : 'Import Pilot NDRs'}
            </button>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {notice && (
        <div className="animate-fade-in flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-xs font-medium underline opacity-75 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Row */}
      {loading && !summary ? (
        <CardGridSkeleton count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Total NDR Events"
            value={summary?.total_ndrs ?? 0}
            subtitle={`${pendingCount} pending action`}
            icon={Package}
            accent="navy"
          />
          <KpiCard
            title="Rescued Shipments"
            value={summary?.rescued_shipments ?? 0}
            subtitle={summary ? `${summary.rescue_rate_pct}% rescue rate` : undefined}
            badge="Target >70%"
            icon={CheckCircle2}
            accent="emerald"
          />
          <KpiCard
            title="Escalated / Takeover"
            value={summary ? summary.escalated_conversations + summary.human_takeover_conversations : 0}
            subtitle={summary ? `${summary.opted_out_customers} opted out (STOP)` : undefined}
            icon={AlertTriangle}
            accent="amber"
          />
          <KpiCard
            title="Est. RTO Savings"
            value={summary ? formatInr(summary.estimated_savings_min_inr) : '₹0'}
            subtitle={summary ? `Up to ${formatInr(summary.estimated_savings_max_inr)}` : undefined}
            badge="₹150–200/RTO"
            icon={IndianRupee}
            accent="teal"
          />
        </div>
      )}

      {/* Main grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Recent table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent NDR Events</h2>
              <p className="text-[11px] text-slate-500">Latest failed attempts with shipment &amp; TMS execution status</p>
            </div>
            <Link
              to="/ops/shipments"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-50"
            >
              View all ({totalReturned}) <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {loading && recent.length === 0 ? (
            <TableSkeleton rows={6} cols={5} />
          ) : recent.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No NDR events ingested yet"
                description="Click Import Pilot NDRs above to load real records from pilot-pack/ndr_events.jsonl, or Poll TMS once TMS_API_KEY is configured."
                action={
                  <button
                    onClick={handleImport}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" /> Import {importLimit} Pilot NDRs
                  </button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">AWB / Brand</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">COD</th>
                    <th className="px-3 py-2.5">Status &amp; TMS</th>
                    <th className="px-3 py-2.5">Attempted</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.slice(0, 8).map((s) => (
                    <tr key={s.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-3">
                        <Link
                          to={`/ops/shipments/${s.awb}`}
                          className="tabular-nums font-semibold text-teal-700 hover:underline"
                        >
                          {s.awb}
                        </Link>
                        <p className="text-[11px] text-slate-500">{s.brand}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700">{formatReasonCode(s.reason_code)}</td>
                      <td className="tabular-nums px-3 py-3 text-xs font-medium text-slate-800">
                        {formatInr(s.cod_amount)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <StatusBadge status={s.opted_out ? 'opted_out' : s.status} compact />
                          <StatusBadge status={s.tms_execution_state} compact />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                        {formatTime(s.attempted_at)}
                      </td>
                      <td className="px-5 py-3 text-right">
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
          )}
        </div>

        {/* Right rail: Guardrails Scorecard */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Pilot Guardrails</h2>
                <p className="text-[11px] text-slate-500">4-week brief targets</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-teal-600" /> Median Resolution
                </span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {summary?.median_resolution_minutes != null
                    ? `${summary.median_resolution_minutes}m`
                    : '—'}{' '}
                  <span className="font-normal text-slate-400">&lt;120m</span>
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-slate-600">RTO Rate</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {summary?.rto_rate_pct ?? 0}% <span className="font-normal text-slate-400">&lt;24%</span>
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Wallet className="h-3.5 w-3.5 text-teal-600" /> AI Cost / Rescued
                </span>
                <span className="tabular-nums font-semibold text-slate-900">
                  ₹{summary?.cost_per_rescued_shipment_inr ?? 0}{' '}
                  <span className="font-normal text-slate-400">≤₹10</span>
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200/70">
                <span className="font-medium text-emerald-900">STOP / PII / Promises</span>
                <span className="font-semibold text-emerald-700">Enforced</span>
              </div>
            </div>

            <Link
              to="/chat"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Launch Customer WhatsApp Chat
            </Link>
          </div>
        </div>
      </div>

      {/* Live breakdown cards */}
      {recent.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          <DistributionCard
            title="NDR Reason Breakdown"
            subtitle={`Sample of latest ${recent.length} of ${totalReturned} ingested shipments`}
            items={reasonItems}
          />
          <DistributionCard
            title="Shipment Status Distribution"
            subtitle={`Sample of latest ${recent.length} of ${totalReturned} ingested shipments`}
            items={statusItems}
          />
        </div>
      )}
    </div>
  )
}
