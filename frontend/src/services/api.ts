import type {
  AgentActivityLog,
  AgentProcessResult,
  AnalyticsSummary,
  Conversation,
  LanguageCode,
  PaginatedResponse,
  Shipment,
  TMSCallLog,
} from '../types'

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || ''

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  })
  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`)
      throw new Error('Server returned an unexpected non-JSON response.')
    }
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && ('error' in data || 'detail' in data)
        ? String((data as Record<string, unknown>).error || (data as Record<string, unknown>).detail)
        : `HTTP ${res.status}`
    throw new Error(message)
  }
  return data as T
}

export const api = {
  health: () => apiFetch<{ status: string; service: string }>('/api/v1/health/'),

  getAnalyticsSummary: () => apiFetch<AnalyticsSummary>('/api/v1/analytics/summary/'),

  getShipments: (params?: {
    status?: string
    reason_code?: string
    language?: string
    search?: string
    page?: number
  }) => {
    const q = new URLSearchParams()
    if (params?.status) q.set('status', params.status)
    if (params?.reason_code) q.set('reason_code', params.reason_code)
    if (params?.language) q.set('language', params.language)
    if (params?.search) q.set('search', params.search)
    if (params?.page && params.page > 1) q.set('page', String(params.page))
    const qs = q.toString()
    return apiFetch<PaginatedResponse<Shipment>>(`/api/v1/shipments/${qs ? `?${qs}` : ''}`)
  },

  getShipment: (awb: string) => apiFetch<Shipment>(`/api/v1/shipments/${encodeURIComponent(awb)}/`),

  importPilotPack: (limit = 25) =>
    apiFetch<{ processed: number; created: number; skipped_existing: number }>(
      `/api/v1/shipments/import-local/?limit=${limit}`,
      { method: 'POST' },
    ),

  pollTms: (maxPages = 1) =>
    apiFetch<{ fetched: number; created: number; skipped_existing: number }>('/api/v1/tms/poll/', {
      method: 'POST',
      body: JSON.stringify({ max_pages: maxPages }),
    }),

  getTmsLogs: (page = 1) =>
    apiFetch<PaginatedResponse<TMSCallLog>>(`/api/v1/tms/logs/${page > 1 ? `?page=${page}` : ''}`),

  getConversations: (params?: {
    status?: string
    language?: string
    escalated?: boolean
    opted_out?: boolean
    page?: number
  }) => {
    const q = new URLSearchParams()
    if (params?.status) q.set('status', params.status)
    if (params?.language) q.set('language', params.language)
    if (params?.escalated) q.set('escalated', 'true')
    if (typeof params?.opted_out === 'boolean') q.set('opted_out', String(params.opted_out))
    if (params?.page && params.page > 1) q.set('page', String(params.page))
    const qs = q.toString()
    return apiFetch<PaginatedResponse<Conversation>>(`/api/v1/conversations/${qs ? `?${qs}` : ''}`)
  },

  getConversation: (id: number) => apiFetch<Conversation>(`/api/v1/conversations/${id}/`),

  ensureConversation: (awb: string, language?: LanguageCode) =>
    apiFetch<Conversation>('/api/v1/conversations/ensure/', {
      method: 'POST',
      body: JSON.stringify({ awb, language }),
    }),

  sendMessage: (conversationId: number, sender: 'customer' | 'human_desk', content: string) =>
    apiFetch(`/api/v1/conversations/${conversationId}/messages/`, {
      method: 'POST',
      body: JSON.stringify({ sender, content }),
    }),

  sendReminder: (conversationId: number) =>
    apiFetch<{ sent: boolean; escalated?: boolean; reason?: string; reminders_sent?: number }>(
      `/api/v1/conversations/${conversationId}/reminder/`,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  processAgentTurn: (conversationId: number, executeTms = false) =>
    apiFetch<AgentProcessResult>(`/api/v1/agent/process/${conversationId}/`, {
      method: 'POST',
      body: JSON.stringify({ execute_tms: executeTms }),
    }),

  getAgentActivity: (page = 1) =>
    apiFetch<PaginatedResponse<AgentActivityLog>>(
      `/api/v1/agent/activity/${page > 1 ? `?page=${page}` : ''}`,
    ),

  getEscalations: (page = 1) =>
    apiFetch<PaginatedResponse<Conversation>>(
      `/api/v1/operations/escalations/${page > 1 ? `?page=${page}` : ''}`,
    ),

  takeoverConversation: (id: number, note = '') =>
    apiFetch(`/api/v1/operations/conversations/${id}/takeover/`, {
      method: 'POST',
      body: JSON.stringify({ actor: 'ndr_desk', note }),
    }),

  releaseConversation: (id: number, note = '') =>
    apiFetch(`/api/v1/operations/conversations/${id}/release/`, {
      method: 'POST',
      body: JSON.stringify({ actor: 'ndr_desk', note }),
    }),

  resolveConversation: (id: number, note = '') =>
    apiFetch(`/api/v1/operations/conversations/${id}/resolve/`, {
      method: 'POST',
      body: JSON.stringify({ actor: 'ndr_desk', note }),
    }),
}
