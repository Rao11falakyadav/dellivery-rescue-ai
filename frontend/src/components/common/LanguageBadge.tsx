import { LANGUAGE_LABELS, LANGUAGE_SHORT } from '../../utils/format'

const LANG_COLORS: Record<string, string> = {
  en: 'bg-slate-100 text-slate-700 ring-slate-200',
  hi: 'bg-orange-50 text-orange-800 ring-orange-200',
  hinglish: 'bg-sky-50 text-sky-800 ring-sky-200',
  ta: 'bg-purple-50 text-purple-800 ring-purple-200',
}

export function LanguageBadge({ lang, full = false }: { lang: string | null; full?: boolean }) {
  if (!lang) return <span className="text-xs text-slate-400">—</span>
  const cls = LANG_COLORS[lang] || 'bg-slate-100 text-slate-700 ring-slate-200'
  return (
    <span
      title={LANGUAGE_LABELS[lang] || lang}
      className={`inline-flex items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ring-1 ring-inset ${cls}`}
    >
      {full ? LANGUAGE_LABELS[lang] || lang : LANGUAGE_SHORT[lang] || lang.toUpperCase()}
    </span>
  )
}
