import { useState } from 'react'
import { Globe, Search, PlusCircle, X } from 'lucide-react'
import type { Conversation, LanguageCode, Shipment } from '../../types'
import {
  formatReasonCode,
  formatRelativeTime,
  getInitials,
  LANGUAGE_LABELS,
} from '../../utils/format'
import { StatusBadge } from '../common/StatusBadge'
import { LanguageBadge } from '../common/LanguageBadge'

interface ChatSidebarProps {
  conversations: Conversation[]
  shipments: Shipment[]
  activeId: number | null
  selectedLang: LanguageCode
  onLangChange: (lang: LanguageCode) => void
  onSelectConversation: (id: number) => void
  onStartFromShipment: (awb: string) => void
  onCloseMobile?: () => void
  busy?: boolean
}

export function ChatSidebar({
  conversations,
  shipments,
  activeId,
  selectedLang,
  onLangChange,
  onSelectConversation,
  onStartFromShipment,
  onCloseMobile,
  busy,
}: ChatSidebarProps) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()

  const filteredConvs = conversations.filter(
    (c) =>
      !q ||
      c.customer_name.toLowerCase().includes(q) ||
      c.awb.toLowerCase().includes(q) ||
      c.brand.toLowerCase().includes(q) ||
      c.reason_code.toLowerCase().includes(q),
  )

  const unstartedShipments = shipments
    .filter((s) => !conversations.some((c) => c.awb === s.awb))
    .filter(
      (s) =>
        !q ||
        s.customer_name.toLowerCase().includes(q) ||
        s.awb.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.address_city.toLowerCase().includes(q),
    )

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="space-y-3 border-b border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Customer Chats</h2>
            <p className="text-[11px] text-slate-500">
              {conversations.length} thread{conversations.length === 1 ? '' : 's'} • {shipments.length} loaded NDRs
            </p>
          </div>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
              aria-label="Close chat list"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, AWB, brand..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
          <Globe className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span className="text-[11px] font-medium text-slate-500">New chat:</span>
          <select
            value={selectedLang}
            onChange={(e) => onLangChange(e.target.value as LanguageCode)}
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
          >
            {Object.entries(LANGUAGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="slim-scroll flex-1 overflow-y-auto divide-y divide-slate-100">
        {filteredConvs.length === 0 && unstartedShipments.length === 0 && (
          <p className="px-4 py-8 text-center text-xs text-slate-500">
            No matching conversations or shipments.
          </p>
        )}

        {filteredConvs.map((c) => {
          const isSelected = activeId === c.id
          const lastMsg = c.messages[c.messages.length - 1]
          return (
            <button
              key={c.id}
              onClick={() => {
                onSelectConversation(c.id)
                onCloseMobile?.()
              }}
              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                isSelected
                  ? 'border-l-2 border-teal-600 bg-teal-50/60'
                  : 'border-l-2 border-transparent hover:bg-slate-50'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  isSelected ? 'bg-teal-600 text-white' : 'bg-slate-900 text-white'
                }`}
              >
                {getInitials(c.customer_name || c.awb)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-900">
                    {c.customer_name || c.awb}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {formatRelativeTime(lastMsg?.created_at || c.updated_at)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {lastMsg ? lastMsg.content : `${c.awb} • ${c.brand}`}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <StatusBadge status={c.opted_out ? 'opted_out' : c.status} compact />
                  <LanguageBadge lang={c.language} />
                </div>
              </div>
            </button>
          )
        })}

        {unstartedShipments.length > 0 && (
          <>
            <div className="sticky top-0 bg-slate-50/95 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur-xs">
              Start Chat From Shipment ({unstartedShipments.length})
            </div>
            {unstartedShipments.slice(0, 15).map((s) => (
              <button
                key={s.id}
                disabled={busy}
                onClick={() => {
                  onStartFromShipment(s.awb)
                  onCloseMobile?.()
                }}
                className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-slate-50 disabled:opacity-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-800">
                    {s.customer_name || s.awb}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {s.awb} • {formatReasonCode(s.reason_code)}
                  </p>
                </div>
                <PlusCircle className="h-4 w-4 shrink-0 text-teal-600" />
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
