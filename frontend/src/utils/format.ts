export function formatInr(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount
  if (Number.isNaN(num)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num)
}

export function formatTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatClock(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return '—'
  const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (diffSec < 60) return 'just now'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  const days = Math.floor(diffSec / 86400)
  if (days < 30) return `${days}d ago`
  return formatTime(iso)
}

export function formatReasonCode(code: string): string {
  return code
    .toLowerCase()
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')
}

export function getInitials(name: string, fallback = 'CU'): string {
  const cleaned = (name || '').trim()
  if (!cleaned) return fallback
  const parts = cleaned.split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export interface ValidDateOption {
  value: string
  dayLabel: string
  dateLabel: string
  label: string
  disabled: boolean
}

export function getNextValidDates(): ValidDateOption[] {
  const results: ValidDateOption[] = []
  // Compute using IST (Asia/Kolkata) calendar dates so Sunday rule matches backend policies
  const nowIst = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }),
  )
  for (let offset = 0; offset <= 3; offset++) {
    const d = new Date(nowIst)
    d.setDate(nowIst.getDate() + offset)
    const isSunday = d.getDay() === 0
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const iso = `${y}-${m}-${day}`
    const dayLabel =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short' })
    const dateLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    results.push({
      value: iso,
      dayLabel,
      dateLabel,
      label: `${dayLabel}, ${dateLabel}${isSunday ? ' (No Sunday)' : ''}`,
      disabled: isSunday,
    })
  }
  return results
}

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  hinglish: 'Hinglish',
  ta: 'தமிழ் (Tamil)',
}

export const LANGUAGE_SHORT: Record<string, string> = {
  en: 'EN',
  hi: 'HI',
  hinglish: 'HG',
  ta: 'TA',
}

export const MULTILINGUAL_QUICK_REPLIES: Array<{
  lang: 'en' | 'hi' | 'hinglish' | 'ta'
  label: string
  text: string
}> = [
  { lang: 'en', label: 'EN • Reschedule', text: 'Please deliver tomorrow morning.' },
  { lang: 'hi', label: 'हिन्दी • कल शाम', text: 'माफ़ कीजिए, फ़ोन बंद था। कल शाम को भेज दीजिए।' },
  { lang: 'hinglish', label: 'Hinglish • Parso', text: 'Main ghar pe nahi tha, parso subah theek hai.' },
  { lang: 'ta', label: 'தமிழ் • ஆன்லைன்', text: 'பணம் இல்லை. ஆன்லைனில் செலுத்தலாமா?' },
]
