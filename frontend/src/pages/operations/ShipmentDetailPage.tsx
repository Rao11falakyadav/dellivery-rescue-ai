import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { api } from '../../services/api'
import type { Shipment } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { formatInr, formatReasonCode, formatTime } from '../../utils/format'

export function ShipmentDetailPage() {
  const { awb } = useParams()
  const navigate = useNavigate()
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!awb) return
    setLoading(true)
    api
      .getShipment(awb)
      .then(setShipment)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load shipment.'))
      .finally(() => setLoading(false))
  }, [awb])

  const openChat = async () => {
    if (!shipment) return
    try {
      const conv = await api.ensureConversation(shipment.awb)
      navigate(`/chat/${conv.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open chat.')
    }
  }

  const lifecycleSteps = shipment
    ? [
        { label: 'NDR Logged', done: Boolean(shipment.attempted_at || shipment.created_at) },
        { label: 'Action Proposed', done: Boolean(shipment.tms_proposed_action || shipment.status !== 'open') },
        {
          label: 'TMS Verified',
          done: shipment.tms_execution_state === 'confirmed',
          sub: shipment.tms_execution_state,
        },
        { label: 'Resolved', done: Boolean(shipment.resolved_at) },
      ]
    : []

  return (
    <div className="space-y-5">
      <Link
        to="/ops/shipments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Shipments
      </Link>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {loading && !shipment && (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      )}

      {shipment && (
        <>
          {/* Lifecycle Stepper */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {lifecycleSteps.map((step, idx) => (
                <div key={step.label} className="flex items-start gap-2.5">
                  <div className="mt-0.5 shrink-0">
                    {step.done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-300" />
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Step {idx + 1}
                    </p>
                    <p className={`text-xs font-semibold ${step.done ? 'text-slate-900' : 'text-slate-400'}`}>
                      {step.label}
                    </p>
                    {step.sub && (
                      <div className="mt-1">
                        <StatusBadge status={step.sub} compact />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
                    {shipment.awb}
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {shipment.ndr_id} • {shipment.brand} • Attempt #{shipment.attempt_no}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={shipment.opted_out ? 'opted_out' : shipment.status} />
                  <StatusBadge status={shipment.tms_execution_state} />
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <Truck className="h-3.5 w-3.5 text-teal-600" /> NDR Failure Reason
                  </p>
                  <p className="mt-1.5 font-semibold text-slate-900">
                    {formatReasonCode(shipment.reason_code)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {shipment.courier_remark || 'No courier remark recorded.'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Payment &amp; Timing
                  </p>
                  <p className="tabular-nums mt-1.5 font-semibold text-slate-900">
                    {shipment.payment_mode} • {formatInr(shipment.cod_amount)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Attempted: {formatTime(shipment.attempted_at)}
                  </p>
                  {shipment.resolved_at && (
                    <p className="mt-0.5 text-xs text-emerald-700">
                      Resolved: {formatTime(shipment.resolved_at)}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-teal-600" /> Delivery Address
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-800">
                  {shipment.address_line1}
                  {shipment.address_landmark ? `, near ${shipment.address_landmark}` : ''},{' '}
                  {shipment.address_city} — <span className="tabular-nums font-medium">{shipment.address_pincode}</span>
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-700">
                  <ShieldCheck className="h-3 w-3" /> Redacted before any external LLM prompt or activity log
                </p>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Package className="h-3.5 w-3.5 text-teal-600" /> Order Items ({shipment.items.length})
                </p>
                <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {shipment.items.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-500">No item breakdown available.</p>
                  ) : (
                    shipment.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-slate-900">{item.name || item.sku || 'Item'}</p>
                          {item.sku && <p className="text-[11px] text-slate-400">SKU: {item.sku}</p>}
                        </div>
                        <span className="tabular-nums rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          × {item.qty || 1}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
                <h2 className="text-sm font-semibold text-slate-900">Customer &amp; Controls</h2>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer</span>
                    <span className="font-semibold text-slate-900">{shipment.customer_name || 'Customer'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phone privacy</span>
                    <span className="font-medium text-emerald-700">Masked in AI logs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ingestion source</span>
                    <span className="font-medium text-slate-700">{shipment.source}</span>
                  </div>
                  {shipment.tms_proposed_action && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Proposed action</span>
                      <span className="font-medium text-slate-900">{shipment.tms_proposed_action}</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={openChat}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
                >
                  <MessageSquare className="h-4 w-4" />
                  Open Customer Chat
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
