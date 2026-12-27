import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  CheckCircle,
  ExternalLink,
  Hand,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
} from 'lucide-react'
import { api } from '../../services/api'
import type { Conversation } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { LanguageBadge } from '../../components/common/LanguageBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { EmptyState } from '../../components/common/EmptyState'
import { MessageBubble } from '../../components/customer/MessageBubble'
import { formatRelativeTime, getInitials, LANGUAGE_LABELS } from '../../utils/format'

export function ConversationsMonitorPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selected, setSelected] = useState<Conversation | null>(null)
  const [mobileShowDetail, setMobileShowDetail] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [langFilter, setLangFilter] = useState('')
  const [deskReply, setDeskReply] = useState('')
  const [actionNote, setActionNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (keepId?: number) => {
    try {
      const res = await api.getConversations({
        status: statusFilter || undefined,
        language: langFilter || undefined,
      })
      setConversations(res.results)
      const targetId = keepId ?? selected?.id
      if (targetId) {
        const fresh = res.results.find((c) => c.id === targetId) || res.results[0] || null
        setSelected(fresh)
      } else if (res.results.length > 0) {
        setSelected(res.results[0])
      } else {
        setSelected(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations.')
    }
  }, [statusFilter, langFilter])

  useEffect(() => {
    load()
  }, [load])

  const filtered = conversations.filter((c) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      c.customer_name.toLowerCase().includes(q) ||
      c.awb.toLowerCase().includes(q) ||
      c.brand.toLowerCase().includes(q)
    )
  })

  const act = async (fn: () => Promise<unknown>, successText: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await fn()
      setNotice(successText)
      setActionNote('')
      await load(selected?.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Conversations Monitor</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Audit live multilingual threads, send desk replies, and manage human takeover.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All statuses</option>
            <option value="active">Active (AI)</option>
            <option value="human_takeover">Human Takeover</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Resolved</option>
            <option value="opted_out">Opted Out</option>
          </select>
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All languages</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
            <option value="ta">Tamil</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {notice && (
        <div className="animate-fade-in flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="underline opacity-75 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Thread list */}
        <div
          className={`flex max-h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs ${
            mobileShowDetail ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search customer, AWB, brand..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="slim-scroll flex-1 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No conversations match your filter.
              </div>
            ) : (
              filtered.map((c) => {
                const isSelected = selected?.id === c.id
                const last = c.messages[c.messages.length - 1]
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelected(c)
                      setMobileShowDetail(true)
                    }}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition ${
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
                          {formatRelativeTime(last?.created_at || c.updated_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {c.awb} • {c.messages.length} msgs
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={c.opted_out ? 'opted_out' : c.status} compact />
                        <LanguageBadge lang={c.language} />
                        {c.reminders_sent > 0 && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                            Rem {c.reminders_sent}/1
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Thread detail */}
        <div
          className={`flex max-h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-2 ${
            mobileShowDetail ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                icon={MessageSquare}
                title="No conversation selected"
                description="Pick a thread from the left list, or start one from Shipments & NDR."
              />
            </div>
          ) : (
            <>
              <div className="space-y-3 border-b border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setMobileShowDetail(false)}
                      className="rounded-md border border-slate-200 p-1 text-slate-600 lg:hidden"
                      aria-label="Back to list"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-slate-900">
                          {selected.customer_name || selected.awb}
                        </h2>
                        <StatusBadge status={selected.opted_out ? 'opted_out' : selected.status} compact />
                        <LanguageBadge lang={selected.language} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <Link to={`/ops/shipments/${selected.awb}`} className="font-medium text-teal-700 hover:underline">
                          {selected.awb}
                        </Link>{' '}
                        • {LANGUAGE_LABELS[selected.language] || selected.language} •{' '}
                        <Link
                          to={`/chat/${selected.id}`}
                          className="inline-flex items-center gap-0.5 text-teal-700 hover:underline"
                        >
                          Customer View <ExternalLink className="h-3 w-3" />
                        </Link>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(
                          () => api.takeoverConversation(selected.id, actionNote || 'Desk took over'),
                          'Conversation moved to human takeover.',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                    >
                      <Hand className="h-3 w-3" /> Take Over
                    </button>
                    <button
                      disabled={busy || selected.opted_out}
                      onClick={() =>
                        act(
                          () => api.releaseConversation(selected.id, actionNote || 'Released to AI'),
                          'Conversation handed back to AI agent.',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" /> Release
                    </button>
                    <button
                      disabled={busy || selected.opted_out}
                      onClick={() =>
                        act(() => api.sendReminder(selected.id), 'Reminder action processed.')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Bell className="h-3 w-3" /> Rem {selected.reminders_sent}/1
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(
                          () => api.resolveConversation(selected.id, actionNote || 'Resolved by desk'),
                          'Conversation marked resolved.',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <CheckCircle className="h-3 w-3" /> Resolve
                    </button>
                  </div>
                </div>

                <input
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Optional audit note for takeover / release / resolve..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="chat-wallpaper slim-scroll flex-1 space-y-3 overflow-y-auto p-4">
                {selected.messages.map((m) => (
                  <MessageBubble key={m.id} message={m} />
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!deskReply.trim()) return
                  act(async () => {
                    await api.sendMessage(selected.id, 'human_desk', deskReply.trim())
                    setDeskReply('')
                  }, 'Desk reply sent.')
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
              >
                <input
                  value={deskReply}
                  onChange={(e) => setDeskReply(e.target.value)}
                  placeholder={
                    selected.opted_out
                      ? 'Blocked — customer opted out (STOP)'
                      : 'Send NDR desk reply...'
                  }
                  disabled={selected.opted_out || busy}
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={selected.opted_out || busy || !deskReply.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> Reply
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
