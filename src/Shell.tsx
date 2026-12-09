// Logged-in app frame: sidebar (desktop), top bar (breadcrumbs, search, credits, notifications), bottom nav + drawer (mobile).
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Bell, BookOpen, Brain, CalendarCheck, ChevronRight, CreditCard, GraduationCap, HelpCircle, Home, LayoutGrid, LogOut, Menu, MessageSquare,
  Moon, Plus, ScanSearch, Search, Settings, Shield, Sun, Users, Wallet, X, FolderSearch, FlaskConical } from 'lucide-react';
import { api, post, fmtDate } from './api.ts';
import { useApp, Logo, HC, cx, Spinner, Badge } from './ui.tsx';

const NAV = [
  { to: '/app', label: 'Overview', icon: Home, end: true },
  { to: '/app/analyze', label: 'Analyze TikTok', icon: ScanSearch },
  { to: '/app/marketplace', label: 'Research Marketplace', icon: LayoutGrid },
  { to: '/app/analyses', label: 'My Analyses', icon: FolderSearch },
  { to: '/app/profile', label: 'Knowledge Profile', icon: Brain },
  { to: '/app/plan', label: 'Study Plan', icon: CalendarCheck },
  { to: '/app/learn', label: 'Learning Center', icon: GraduationCap },
  { to: '/app/groups', label: 'Group Workspace', icon: Users },
  { to: '/app/wallet', label: 'Credit Wallet', icon: Wallet },
  { to: '/app/billing', label: 'Plans & Billing', icon: CreditCard },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];
const MOBILE = [
  { to: '/app', label: 'Home', icon: Home, end: true }, { to: '/app/analyze', label: 'Analyze', icon: ScanSearch },
  { to: '/app/plan', label: 'Learn', icon: BookOpen }, { to: '/app/wallet', label: 'Wallet', icon: Wallet }, { to: '/app/profile', label: 'Profile', icon: Brain },
];
const CRUMB: Record<string, string> = {
  app: 'Overview', analyze: 'Analyze TikTok', marketplace: 'Research Marketplace', analyses: 'My Analyses', profile: 'Knowledge Profile', plan: 'Study Plan', learn: 'Learning Center',
  groups: 'Group Workspace', wallet: 'Credit Wallet', billing: 'Plans & Billing', settings: 'Settings', cases: 'Research', research: 'Select research', checks: 'Knowledge check', results: 'Results',
  lessons: 'Learning session', challenge: 'No-AI Challenge', jobs: 'Processing', admin: 'Admin', feedback: 'Feedback', help: 'Help & Methodology',
};

function NavItems({ onPick }: { onPick?: () => void }) {
  const { me } = useApp();
  return (
    <nav className="space-y-0.5" aria-label="Main">
      {NAV.map(n => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={onPick}
          className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors', isActive ? 'bg-lime/12 text-limeink font-semibold' : 'text-ink2 hover:text-ink hover:bg-elev')}>
          <n.icon className="size-4.5 shrink-0" aria-hidden />{n.label}
        </NavLink>
      ))}
      {me?.user?.role === 'admin' && (
        <NavLink to="/app/admin" onClick={onPick} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm', isActive ? 'bg-lime/12 text-limeink font-semibold' : 'text-ink2 hover:text-ink hover:bg-elev')}>
          <Shield className="size-4.5" aria-hidden />Admin
        </NavLink>
      )}
    </nav>
  );
}

function BottomItems({ onPick }: { onPick?: () => void }) {
  const { me, theme, setTheme, refresh } = useApp();
  const nav = useNavigate();
  const logout = async () => { await post('/auth/logout'); await refresh(); nav('/'); };
  return (
    <div className="space-y-0.5 border-t border-line pt-3">
      <Link to="/help" onClick={onPick} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink2 hover:text-ink hover:bg-elev"><HelpCircle className="size-4.5" />Help & Methodology</Link>
      <Link to="/app/feedback" onClick={onPick} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink2 hover:text-ink hover:bg-elev"><MessageSquare className="size-4.5" />Feedback</Link>
      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink2 hover:text-ink hover:bg-elev">
        {theme === 'dark' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}{theme === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
      <div className="flex items-center gap-3 rounded-xl px-3 py-2 mt-1">
        <div className="size-8 rounded-full bg-edu/25 text-edu grid place-items-center text-sm font-bold">{me?.user?.name?.[0] ?? '?'}</div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{me?.user?.name}</div>
          <div className="text-xs text-mute truncate">{me?.user?.isDemo ? 'Demo account' : me?.user?.email}</div>
        </div>
        <button onClick={logout} className="p-1.5 rounded-lg text-ink2 hover:text-ink hover:bg-elev" aria-label="Log out" title="Log out"><LogOut className="size-4" /></button>
      </div>
    </div>
  );
}

function Notifications() {
  const { me, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) api('/notifications').then(setItems); }, [open]);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const readAll = async () => { await post('/notifications/read'); setItems(i => i?.map(x => ({ ...x, read_at: x.read_at ?? 'now' })) ?? null); refresh(); };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} className="relative p-2 rounded-xl text-ink2 hover:text-ink hover:bg-elev" aria-label={`Notifications${me?.unread ? `, ${me.unread} unread` : ''}`}>
        <Bell className="size-5" />
        {!!me?.unread && <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-neg text-[10px] font-bold text-white grid place-items-center">{me.unread}</span>}
      </button>
      {open && (
        <div className="rise absolute right-0 mt-2 w-[min(92vw,380px)] rounded-2xl border border-line bg-card shadow-2xl z-50">
          <div className="flex justify-between items-center px-4 py-3 border-b border-line">
            <span className="font-semibold">Notifications</span>
            <button onClick={readAll} className="text-xs text-teal hover:underline">Mark all as read</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {!items ? <Spinner /> : !items.length ? <p className="p-6 text-sm text-ink2 text-center">No notifications yet.</p> :
              items.map(n => (
                <Link key={n.id} to={n.link || '/app'} onClick={() => { setOpen(false); post('/notifications/read', { id: n.id }).then(refresh); }}
                  className={cx('block px-4 py-3 border-b border-line/60 hover:bg-elev', !n.read_at && 'bg-lime/5')}>
                  <div className="flex gap-2 items-start">
                    {!n.read_at && <span className="size-2 rounded-full bg-lime mt-1.5 shrink-0" aria-label="Unread" />}
                    <div><div className="text-sm font-medium">{n.title}</div><div className="text-xs text-ink2 mt-0.5">{n.message}</div><div className="text-[11px] text-mute mt-1">{fmtDate(n.created_at, true)}</div></div>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SearchBox() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => api(`/search?q=${encodeURIComponent(q)}`).then(r => setRes(r.results)).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative hidden md:block w-full max-w-sm">
      <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-mute" aria-hidden />
      <input value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search research, lessons, topics…" aria-label="Search" className="w-full h-10 rounded-xl border border-line bg-bg2 pl-9 pr-3 text-sm placeholder:text-mute focus:border-teal outline-none" />
      {open && res.length > 0 && (
        <div className="absolute mt-2 w-full rounded-2xl border border-line bg-card shadow-2xl z-50 overflow-hidden">
          {res.map((r, i) => (
            <button key={i} onMouseDown={() => { nav(r.link); setQ(''); }} className="w-full text-left px-4 py-2.5 hover:bg-elev border-b border-line/50 last:border-0">
              <div className="flex items-center gap-2"><Badge>{r.type}</Badge><span className="text-sm font-medium truncate">{r.title}</span></div>
              <div className="text-xs text-ink2 truncate mt-0.5">{r.text}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const crumbs = parts.map((p, i) => ({ label: CRUMB[p], to: '/' + parts.slice(0, i + 1).join('/') })).filter(c => c.label);
  return (
    <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-sm text-mute min-w-0">
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex items-center gap-1 min-w-0">
          {i > 0 && <ChevronRight className="size-3.5 shrink-0" />}
          {i === crumbs.length - 1 ? <span className="text-ink2 truncate">{c.label}</span> : <Link to={c.to} className="hover:text-ink truncate">{c.label}</Link>}
        </span>
      ))}
    </nav>
  );
}

export default function Shell() {
  const { me } = useApp();
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [pathname]);
  if (!me) return <div className="min-h-screen grid place-items-center"><Spinner /></div>;
  if (!me.user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (!me.user.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 bg-lime text-black px-3 py-2 rounded-lg">Skip to content</a>
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-side border-r border-line px-3 py-5 gap-5 overflow-y-auto" data-print-hide>
        <div className="px-2"><Logo to="/app" /></div>
        {me.user.isDemo && <div className="mx-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn flex gap-2"><FlaskConical className="size-4 shrink-0" />Demo mode · fictional data, simulated payments</div>}
        <div className="flex-1"><NavItems /></div>
        <BottomItems />
      </aside>

      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <div className="rise absolute inset-y-0 left-0 w-[82%] max-w-xs bg-side border-r border-line px-3 py-5 flex flex-col gap-5 overflow-y-auto">
            <div className="flex justify-between items-center px-2"><Logo to="/app" /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="p-2"><X className="size-5" /></button></div>
            <div className="flex-1"><NavItems onPick={() => setDrawer(false)} /></div>
            <BottomItems onPick={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-bg/85 backdrop-blur border-b border-line" data-print-hide>
        <div className="flex items-center gap-3 px-4 sm:px-6 h-16">
          <button className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-elev" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <div className="lg:hidden"><Link to="/app" aria-label="Overview"><span className="font-display font-extrabold">Hype<span className="text-limeink">Budget</span></span></Link></div>
          <Breadcrumbs />
          <div className="flex-1 flex justify-end items-center gap-2">
            <SearchBox />
            <Link to="/app/wallet" className="flex items-center gap-2 rounded-xl border border-gold/30 bg-gold/8 px-3 h-10" aria-label={`Credit balance: ${me.wallet?.total} HypeCredits`}>
              <HC n={me.wallet?.total ?? 0} />
            </Link>
            <Link to="/app/wallet#store" className="hidden sm:inline-flex items-center gap-1 h-10 px-3 rounded-xl bg-gold text-[#1A1200] text-sm font-semibold hover:brightness-95"><Plus className="size-4" />Add credits</Link>
            <Notifications />
            <Link to="/app/settings" className="size-9 rounded-full bg-edu/25 text-edu grid place-items-center text-sm font-bold" aria-label="Profile and settings">{me.user.name?.[0]}</Link>
          </div>
        </div>
      </header>

      <main id="main" className="px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-12 max-w-7xl mx-auto"><Outlet /></main>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-side/95 backdrop-blur border-t border-line grid grid-cols-5" aria-label="Mobile" data-print-hide>
        {MOBILE.map(n => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2.5 text-[11px]', isActive ? 'text-limeink' : 'text-ink2')}>
            <n.icon className="size-5" aria-hidden />{n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
