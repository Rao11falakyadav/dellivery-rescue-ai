import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  Ban,
  Bell,
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  Info,
  MapPin,
  Menu,
  MessageSquare,
  Send,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { api } from '../../services/api'
import type { Conversation, LanguageCode, Shipment } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { LanguageBadge } from '../../components/common/LanguageBadge'
import { ErrorBanner } from '../../components/common/ErrorBanner'
import { ChatSidebar } from '../../components/customer/ChatSidebar'
import { MessageBubble } from '../../components/customer/MessageBubble'
import { RescheduleCard } from '../../components/customer/RescheduleCard'
import { AddressCorrectionCard } from '../../components/customer/AddressCorrectionCard'
import { PrepaidConfirmCard } from '../../components/customer/PrepaidConfirmCard'
import {
  formatInr,
  formatReasonCode,
  getInitials,
  getNextValidDates,
  LANGUAGE_LABELS,
  MULTILINGUAL_QUICK_REPLIES,
} from '../../utils/format'

export function CustomerChatPage() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const bottomRef = useRef<HTMLDivElement>(null)

  const [shipments, setShipments] = useState<Shipment[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [active, setActive] = useState<Conversation | null>(null)
  const [activeShipment, setActiveShipment] = useState<Shipment | null>(null)

  const [input, setInput] = useState('')
  const [selectedLang, setSelectedLang] = useState<LanguageCode>('en')
  const [executeLiveTms, setExecuteLiveTms] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [showOrderInfo, setShowOrderInfo] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)

  const [busy, setBusy] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<{ tone: 'amber' | 'teal' | 'violet'; text: string } | null>(null)

  const [panel, setPanel] = useState<'none' | 'reschedule' | 'address' | 'prepaid'>('none')
  const [slot, setSlot] = useState<'morning' | 'afternoon' | 'evening'>('morning')
  const [dateChoice, setDateChoice] = useState('')
  const [addrLine1, setAddrLine1] = useState('')
  const [addrLandmark, setAddrLandmark] = useState('')
  const [addrPincode, setAddrPincode] = useState('')

  const validDates = useMemo(() => getNextValidDates(), [])

  const loadSidebar = async () => {
    try {
      const [convRes, shipRes] = await Promise.all([
        api.getConversations(),
        api.getShipments(),
      ])
      setConversations(convRes.results)
      setShipments(shipRes.results)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations.')
    }
  }

  const loadConversation = async (id: number) => {
    try {
      setError('')
      const conv = await api.getConversation(id)
      setActive(conv)
      setSelectedLang(conv.language)
      api
        .getShipment(conv.awb)
        .then(setActiveShipment)
        .catch(() => setActiveShipment(null))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation.')
    }
  }

  useEffect(() => {
    loadSidebar()
    const firstValid = validDates.find((d) => !d.disabled)
    if (firstValid) setDateChoice(firstValid.value)
  }, [validDates])

  useEffect(() => {
    if (conversationId) {
      loadConversation(Number(conversationId))
      setConfirmStop(false)
      setPanel('none')
    } else if (conversations.length > 0 && !active) {
      const first = conversations[0]
      setActive(first)
      setSelectedLang(first.language)
      api
        .getShipment(first.awb)
        .then(setActiveShipment)
        .catch(() => setActiveShipment(null))
    }
  }, [conversationId, conversations.length])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [active?.messages.length, thinking])

  const openForAwb = async (awb: string) => {
    setBusy(true)
    setError('')
    setNotice(null)
    try {
      const conv = await api.ensureConversation(awb, selectedLang)
      setActive(conv)
      await loadSidebar()
      navigate(`/chat/${conv.id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open conversation.')
    } finally {
      setBusy(false)
    }
  }

  const sendCustomerText = async (text: string) => {
    if (!active || !text.trim()) return
    setBusy(true)
    setThinking(true)
    setError('')
    setNotice(null)
    setConfirmStop(false)
    try {
      await api.sendMessage(active.id, 'customer', text.trim())
      setInput('')
      // Refresh immediately to show the customer bubble while AI responds
      await loadConversation(active.id)
      const result = await api.processAgentTurn(active.id, executeLiveTms)
      if (!result.processed && result.reason) {
        setNotice({ tone: 'amber', text: result.reason })
      } else if (result.execution_state === 'failed') {
        setNotice({
          tone: 'amber',
          text: `TMS write failed: ${result.tool_error || 'Verify TMS_API_KEY and retry.'}`,
        })
      } else if (result.execution_state === 'simulated') {
        setNotice({
          tone: 'violet',
          text: `Local simulation only (${result.action}). No live TMS write was sent.`,
        })
      } else if (result.execution_state === 'confirmed') {
        setNotice({
          tone: 'teal',
          text: `Verified TMS write completed (${result.tool_name || result.action}).`,
        })
      }
      await loadConversation(active.id)
      await loadSidebar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.')
    } finally {
      setBusy(false)
      setThinking(false)
    }
  }

  const handleReminder = async () => {
    if (!active) return
    setBusy(true)
    setError('')
    setNotice(null)
    try {
      const res = await api.sendReminder(active.id)
      if (res.escalated) {
        setNotice({
          tone: 'amber',
          text: res.reason || 'Reminder cap (1) reached. Escalated to Gurugram NDR desk.',
        })
      } else {
        setNotice({ tone: 'teal', text: 'Single allowed reminder sent (1/1).' })
      }
      await loadConversation(active.id)
      await loadSidebar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reminder.')
    } finally {
      setBusy(false)
    }
  }

  const submitReschedule = async () => {
    const label = validDates.find((d) => d.value === dateChoice)?.label || dateChoice
    setPanel('none')
    await sendCustomerText(`Please reschedule my delivery for ${label} (${dateChoice}) in the ${slot} slot.`)
  }

  const submitAddress = async () => {
    if (!addrLine1.trim() || !addrLandmark.trim() || !/^\d{6}$/.test(addrPincode.trim())) {
      setError('House number/line1, landmark, and a valid 6-digit pincode are all required.')
      return
    }
    setPanel('none')
    await sendCustomerText(
      `Please update my address to: ${addrLine1.trim()}, near ${addrLandmark.trim()}, pincode ${addrPincode.trim()}.`,
    )
    setAddrLine1('')
    setAddrLandmark('')
    setAddrPincode('')
  }

  const submitPrepaid = async () => {
    setPanel('none')
    await sendCustomerText('Please send an online prepaid payment link instead of COD.')
  }

  const noticeClass =
    notice?.tone === 'teal'
      ? 'border-teal-200 bg-teal-50 text-teal-900'
      : notice?.tone === 'violet'
        ? 'border-violet-200 bg-violet-50 text-violet-900'
        : 'border-amber-200 bg-amber-50 text-amber-900'

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden w-80 shrink-0 border-r border-slate-200 bg-white lg:block">
        <ChatSidebar
          conversations={conversations}
          shipments={shipments}
          activeId={active?.id ?? null}
          selectedLang={selectedLang}
          onLangChange={setSelectedLang}
          onSelectConversation={(id) => navigate(`/chat/${id}`)}
          onStartFromShipment={openForAwb}
          busy={busy}
        />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] shadow-xl">
            <ChatSidebar
              conversations={conversations}
              shipments={shipments}
              activeId={active?.id ?? null}
              selectedLang={selectedLang}
              onLangChange={setSelectedLang}
              onSelectConversation={(id) => navigate(`/chat/${id}`)}
              onStartFromShipment={openForAwb}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              busy={busy}
            />
          </div>
        </div>
      )}

      {/* Main chat pane */}
      <section className="flex min-w-0 flex-1 flex-col bg-white">
        {!active ? (
          <div className="chat-wallpaper flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <MessageSquare className="h-7 w-7" />
              </div>
              <h1 className="mt-4 text-base font-semibold text-slate-900">
                Select or start a delivery chat
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Choose an active thread or start a conversation from any NDR shipment to test the
                multilingual WhatsApp rescue flow.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setMobileDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 lg:hidden"
                >
                  <Menu className="h-4 w-4" /> Browse Chats
                </button>
                <Link
                  to="/ops"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Import NDRs in Operations
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  onClick={() => setMobileDrawerOpen(true)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
                  aria-label="Open chat list"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white shadow-xs">
                  {getInitials(active.customer_name || active.awb)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="truncate text-sm font-semibold text-slate-900">
                      {active.customer_name || 'Customer'}
                    </h1>
                    <StatusBadge status={active.opted_out ? 'opted_out' : active.status} compact />
                    <LanguageBadge lang={active.language} />
                  </div>
                  <p className="truncate text-[11px] text-slate-500">
                    {active.awb} • {active.brand} • {formatReasonCode(active.reason_code)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <label
                  title="Off (default): simulates AI rescue locally with honest 'Simulated' badges. On: sends real HTTP writes to the configured TMS sandbox."
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                    executeLiveTms
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-violet-200 bg-violet-50 text-violet-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={executeLiveTms}
                    onChange={(e) => setExecuteLiveTms(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-teal-600"
                  />
                  <Zap className="h-3 w-3" />
                  <span className="hidden sm:inline">
                    {executeLiveTms ? 'Live TMS Write' : 'Simulation Mode'}
                  </span>
                </label>

                <button
                  onClick={() => setShowOrderInfo((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Info className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Order</span>
                  {showOrderInfo ? (
                    <ChevronUp className="h-3 w-3 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3 w-3 text-slate-400" />
                  )}
                </button>

                <button
                  onClick={handleReminder}
                  disabled={busy || active.opted_out}
                  title="Pilot policy: max 1 reminder before escalating to the Gurugram NDR desk"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Bell className="h-3.5 w-3.5 text-amber-600" />
                  <span className="tabular-nums">{active.reminders_sent}/1</span>
                </button>
              </div>
            </div>

            {/* Collapsible Order Context Bar */}
            {showOrderInfo && activeShipment && (
              <div className="animate-fade-in grid gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Shipment &amp; NDR
                  </span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    <Link
                      to={`/ops/shipments/${activeShipment.awb}`}
                      className="text-teal-700 hover:underline"
                    >
                      {activeShipment.awb}
                    </Link>
                  </p>
                  <p className="text-[11px] text-slate-500">Attempt #{activeShipment.attempt_no}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Payment
                  </span>
                  <p className="tabular-nums mt-0.5 font-semibold text-slate-900">
                    {activeShipment.payment_mode} • {formatInr(activeShipment.cod_amount)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Address (PII masked in AI)
                  </span>
                  <p className="mt-0.5 truncate text-slate-700">
                    {activeShipment.address_line1}, {activeShipment.address_city} —{' '}
                    {activeShipment.address_pincode}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    TMS Sync State
                  </span>
                  <div className="mt-1">
                    <StatusBadge status={activeShipment.tms_execution_state} compact />
                  </div>
                </div>
              </div>
            )}

            {/* Inline alerts */}
            {(error || notice) && (
              <div className="space-y-2 border-b border-slate-200 bg-white px-4 py-2">
                {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
                {notice && (
                  <div className={`animate-fade-in flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${noticeClass}`}>
                    <span>{notice.text}</span>
                    <button
                      onClick={() => setNotice(null)}
                      className="text-[11px] underline opacity-75 hover:opacity-100"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Messages canvas */}
            <div className="chat-wallpaper slim-scroll flex-1 overflow-y-auto px-3 py-5 sm:px-6">
              <div className="mx-auto max-w-3xl space-y-3">
                <div className="flex justify-center">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-[11px] text-slate-600 shadow-2xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                    Phone &amp; address redacted from external AI logs • {LANGUAGE_LABELS[active.language] || active.language}
                  </div>
                </div>

                {active.messages.map((m) => (
                  <MessageBubble key={m.id} message={m} />
                ))}

                {thinking && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs">
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-teal-600" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-teal-600" />
                      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-teal-600" />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Interactive Panels */}
            {panel === 'reschedule' && (
              <RescheduleCard
                dates={validDates}
                dateChoice={dateChoice}
                slot={slot}
                onDateChange={setDateChoice}
                onSlotChange={setSlot}
                onSubmit={submitReschedule}
                onCancel={() => setPanel('none')}
                disabled={busy}
              />
            )}

            {panel === 'address' && (
              <AddressCorrectionCard
                line1={addrLine1}
                landmark={addrLandmark}
                pincode={addrPincode}
                onLine1Change={setAddrLine1}
                onLandmarkChange={setAddrLandmark}
                onPincodeChange={setAddrPincode}
                onSubmit={submitAddress}
                onCancel={() => setPanel('none')}
                disabled={busy}
              />
            )}

            {panel === 'prepaid' && (
              <PrepaidConfirmCard
                codAmount={activeShipment?.cod_amount ?? null}
                awb={active.awb}
                executeLiveTms={executeLiveTms}
                onConfirm={submitPrepaid}
                onCancel={() => setPanel('none')}
                disabled={busy}
              />
            )}

            {/* Inline STOP confirmation */}
            {confirmStop && !active.opted_out && (
              <div className="animate-fade-in flex flex-wrap items-center justify-between gap-2 border-t border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
                <span>
                  <strong>Confirm opt-out (STOP)?</strong> No further outbound messages will be
                  allowed on this conversation.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setConfirmStop(false)}
                    className="rounded-md px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => sendCustomerText('STOP')}
                    disabled={busy}
                    className="rounded-md bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Send STOP
                  </button>
                </div>
              </div>
            )}

            {/* Footer actions & composer */}
            <div className="border-t border-slate-200 bg-white px-3 py-3 sm:px-4">
              {active.opted_out ? (
                <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                  <Ban className="h-4 w-4 shrink-0" />
                  Customer opted out via STOP — outbound messaging is permanently blocked.
                </div>
              ) : (
                <div className="mx-auto max-w-3xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => setPanel(panel === 'reschedule' ? 'none' : 'reschedule')}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          panel === 'reschedule'
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                        }`}
                      >
                        <Calendar className="h-3 w-3" /> Reschedule
                      </button>
                      <button
                        onClick={() => setPanel(panel === 'address' ? 'none' : 'address')}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          panel === 'address'
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                        }`}
                      >
                        <MapPin className="h-3 w-3" /> Fix Address
                      </button>
                      <button
                        onClick={() => setPanel(panel === 'prepaid' ? 'none' : 'prepaid')}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          panel === 'prepaid'
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                        }`}
                      >
                        <CreditCard className="h-3 w-3" /> Pay Online
                      </button>
                      <button
                        onClick={() => setConfirmStop((v) => !v)}
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100"
                      >
                        <Ban className="h-3 w-3" /> STOP
                      </button>
                    </div>

                    <div className="hidden flex-wrap gap-1 xl:flex">
                      {MULTILINGUAL_QUICK_REPLIES.map((qr) => (
                        <button
                          key={qr.lang}
                          disabled={busy}
                          onClick={() => setInput(qr.text)}
                          title={`Prefill sample: ${qr.text}`}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      sendCustomerText(input)
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Reply in English, हिन्दी, Hinglish, or தமிழ்..."
                      disabled={busy}
                      className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={busy || !input.trim()}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
