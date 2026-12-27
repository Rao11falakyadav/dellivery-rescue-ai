export type LanguageCode = 'en' | 'hi' | 'hinglish' | 'ta'

export type ShipmentStatus =
  | 'open'
  | 'in_progress'
  | 'rescheduled'
  | 'address_updated'
  | 'prepaid_requested'
  | 'rto_marked'
  | 'escalated'
  | 'opted_out'
  | 'closed'

export type TMSExecutionState = 'pending' | 'simulated' | 'submitted' | 'confirmed' | 'failed'

export type ConversationStatus =
  | 'active'
  | 'human_takeover'
  | 'escalated'
  | 'resolved'
  | 'opted_out'
  | 'closed'

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Shipment {
  id: number
  ndr_id: string
  awb: string
  brand: string
  reason_code: string
  courier_remark: string
  attempt_no: number
  attempted_at: string | null
  payment_mode: string
  cod_amount: string
  customer_name: string
  customer_phone: string
  preferred_language: LanguageCode | null
  address_line1: string
  address_landmark: string
  address_city: string
  address_pincode: string
  items: Array<{ sku?: string; name?: string; qty?: number }>
  status: ShipmentStatus
  opted_out: boolean
  tms_execution_state: TMSExecutionState
  tms_proposed_action: string
  source: string
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id: number
  sender: 'customer' | 'agent' | 'human_desk' | 'system'
  content: string
  is_reminder: boolean
  metadata: Record<string, unknown>
  created_at: string
}

export interface Conversation {
  id: number
  shipment: number
  awb: string
  ndr_id: string
  brand: string
  reason_code: string
  customer_name: string
  language: LanguageCode
  status: ConversationStatus
  reminders_sent: number
  opted_out: boolean
  escalated_reason: string
  total_ai_cost_inr: string
  started_at: string
  updated_at: string
  messages: ChatMessage[]
}

export interface AgentActivityLog {
  id: number
  conversation: number
  awb: string
  action: string
  language: LanguageCode
  confidence: number
  redacted_input: string
  reply_text: string
  tool_name: string
  tool_succeeded: boolean | null
  execution_state: TMSExecutionState
  tool_error: string
  cost_inr: string
  created_at: string
}

export interface AnalyticsSummary {
  total_ndrs: number
  rescued_shipments: number
  rto_shipments: number
  opted_out_customers: number
  escalated_conversations: number
  human_takeover_conversations: number
  rto_rate_pct: number
  rescue_rate_pct: number
  estimated_savings_min_inr: number
  estimated_savings_max_inr: number
  median_resolution_minutes: number | null
  total_ai_cost_inr: number
  cost_per_rescued_shipment_inr: number
  cost_target_inr: number
}

export interface TMSCallLog {
  id: number
  method: string
  path: string
  status_code: number | null
  idempotency_key: string
  attempt_count: number
  latency_ms: number | null
  succeeded: boolean
  error_message: string
  created_at: string
}

export interface AgentProcessResult {
  processed: boolean
  reason?: string
  action?: string
  language?: LanguageCode
  reply_text?: string
  tool_name?: string
  tool_succeeded?: boolean | null
  execution_state?: TMSExecutionState
  tool_error?: string
  activity_id?: number
}
