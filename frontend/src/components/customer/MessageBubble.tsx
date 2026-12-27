import { CheckCheck, Bot, Headset, ShieldAlert } from 'lucide-react'
import type { ChatMessage } from '../../types'
import { formatClock } from '../../utils/format'
import { StatusBadge } from '../common/StatusBadge'

interface MessageBubbleProps {
  message: ChatMessage
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isCustomer = message.sender === 'customer'
  const isDesk = message.sender === 'human_desk'
  const isSystem = message.sender === 'system'
  const executionState =
    typeof message.metadata?.execution_state === 'string'
      ? message.metadata.execution_state
      : null
  const action =
    typeof message.metadata?.action === 'string' && message.metadata.action !== 'greeting'
      ? message.metadata.action
      : null

  if (isSystem) {
    return (
      <div className="animate-fade-in flex justify-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-2xs">
          <ShieldAlert className="h-3 w-3 text-slate-400" />
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className={`animate-fade-in flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`relative max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-xs sm:max-w-[70%] ${
          isCustomer
            ? 'rounded-tr-sm bg-teal-700 text-white'
            : isDesk
              ? 'rounded-tl-sm border border-indigo-200 bg-indigo-50 text-slate-900'
              : 'rounded-tl-sm border border-slate-200/90 bg-white text-slate-900'
        }`}
      >
        <div
          className={`mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider ${
            isCustomer ? 'text-teal-100/90' : isDesk ? 'text-indigo-700' : 'text-teal-700'
          }`}
        >
          {isCustomer ? (
            <span>You (Customer)</span>
          ) : isDesk ? (
            <span className="inline-flex items-center gap-1">
              <Headset className="h-3 w-3" /> Gurugram NDR Desk
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Bot className="h-3 w-3" /> Dellivery AI
            </span>
          )}
          {message.is_reminder && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
              Reminder 1/1
            </span>
          )}
        </div>

        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{message.content}</p>

        {!isCustomer && (action || (executionState && executionState !== 'pending')) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-1.5">
            {action && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                {action.replace(/_/g, ' ')}
              </span>
            )}
            {executionState && executionState !== 'pending' && (
              <StatusBadge status={executionState} compact />
            )}
          </div>
        )}

        <div
          className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
            isCustomer ? 'text-teal-100/80' : 'text-slate-400'
          }`}
        >
          <span>{formatClock(message.created_at)}</span>
          {isCustomer && <CheckCheck className="h-3.5 w-3.5 text-teal-200" />}
        </div>
      </div>
    </div>
  )
}
