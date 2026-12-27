import { Outlet, Link } from 'react-router-dom'
import { LayoutDashboard, MessageCircle, ShieldCheck } from 'lucide-react'

export function CustomerLayout() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 shadow-xs">
            <MessageCircle className="h-4 w-4 text-white" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight">Dellivery Support</span>
              <span className="hidden rounded-full bg-teal-900/70 px-2 py-0.5 text-[10px] font-medium text-teal-200 ring-1 ring-teal-700/50 sm:inline">
                WhatsApp Portal
              </span>
            </div>
            <p className="hidden items-center gap-1 text-[10px] text-slate-400 sm:flex">
              <ShieldCheck className="h-3 w-3 text-teal-400" />
              PII-protected multilingual rescue chat
            </p>
          </div>
        </div>
        <Link
          to="/ops"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-teal-600/60 hover:bg-slate-700"
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-teal-400" />
          <span>Operations Console</span>
        </Link>
      </header>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </div>
    </div>
  )
}
