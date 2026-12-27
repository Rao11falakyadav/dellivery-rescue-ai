import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Package,
  ShieldCheck,
  X,
} from 'lucide-react'
import { api } from '../services/api'

const NAV_ITEMS = [
  { to: '/ops', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/ops/shipments', label: 'Shipments & NDR', icon: Package },
  { to: '/ops/conversations', label: 'Conversations', icon: MessageSquare },
  { to: '/ops/escalations', label: 'Escalations', icon: AlertTriangle, showBadge: true },
  { to: '/ops/agent-activity', label: 'AI Agent Activity', icon: Activity },
  { to: '/ops/analytics', label: 'Analytics & TMS', icon: BarChart3 },
]

export function OperationsLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)
  const [escalationCount, setEscalationCount] = useState<number>(0)
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    let mounted = true
    const check = async () => {
      try {
        await api.health()
        const s = await api.getAnalyticsSummary()
        if (mounted) {
          setApiOnline(true)
          setEscalationCount(s.escalated_conversations + s.human_takeover_conversations)
        }
      } catch {
        if (mounted) setApiOnline(false)
      }
    }
    check()
    const id = window.setInterval(check, 20000)
    return () => {
      mounted = false
      window.clearInterval(id)
    }
  }, [location.pathname])

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight tracking-tight text-white">
              Dellivery Rescue AI
            </p>
            <p className="text-[11px] text-slate-400">Operations Console</p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-5 pt-4 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Rescue Workspace
        </p>
      </div>

      <nav className="flex-1 space-y-1 px-3 pb-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end, showBadge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </span>
            {showBadge && escalationCount > 0 && (
              <span className="tabular-nums rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                {escalationCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2.5 border-t border-slate-800 p-4">
        <div className="rounded-lg bg-slate-800/60 px-3 py-2 text-[11px] text-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Backend API</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiOnline === true
                    ? 'bg-emerald-400'
                    : apiOnline === false
                      ? 'bg-rose-400'
                      : 'bg-slate-500'
                }`}
              />
              {apiOnline === true ? 'Online' : apiOnline === false ? 'Offline' : 'Checking'}
            </span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">Rate cap: 30/min • Idempotent writes</p>
        </div>

        <Link
          to="/chat"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-teal-700/60 bg-teal-950/50 px-3 py-2 text-xs font-medium text-teal-200 transition hover:bg-teal-900/60"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Open Customer Chat
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 md:sticky md:top-0 md:block md:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">{SidebarContent}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-2 w-2 rounded-full ${
                  apiOnline === false ? 'bg-rose-500' : 'bg-teal-500'
                }`}
              />
              <span className="text-sm font-semibold text-slate-800">Gurugram NDR Rescue Desk</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/70 sm:inline-flex">
              PII-Safe • Idempotent
            </span>
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
            >
              <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
              <span className="hidden sm:inline">Customer Portal</span>
              <span className="sm:hidden">Chat</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <div className="mx-auto max-w-7xl animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
