// Shared UI building blocks and app-wide state (current user, wallet, toasts).
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Coins, Info, Loader2, X, XCircle,
  BadgeCheck, Boxes, Brain, Factory, FileStack, GitBranch, Landmark, Scale, ShieldAlert, UserSearch, Users, Waves, BarChart3 } from 'lucide-react';
import { api } from './api.ts';

export const cx = (...c: any[]) => c.filter(Boolean).join(' ');

// ---------------- app state ----------------
export type Me = { user: any; prefs?: any; wallet?: any; plan?: string | null; unread?: number; ai?: boolean; groupsEnabled?: boolean };
type Toast = { id: number; tone: 'ok' | 'err' | 'info'; text: string };
const Ctx = createContext<{ me: Me | null; refresh: () => Promise<Me | null>; setMe: (m: Me) => void; toast: (text: string, tone?: Toast['tone']) => void; theme: string; setTheme: (t: string) => void }>(null as any);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setThemeState] = useState(() => { try { return localStorage.getItem('hb-theme') || 'dark'; } catch { return 'dark'; } });
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('hb-theme', theme); } catch { /* private mode */ } }, [theme]);
  const refresh = async () => { try { const m = await api<Me>('/me'); setMe(m); return m; } catch { setMe({ user: null }); return null; } };
  useEffect(() => { refresh(); }, []);
  const toast = (text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, tone, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500);
  };
  const setTheme = (t: string) => { setThemeState(t); if (me?.user) api('/me', 'PATCH', { theme: t }).catch(() => {}); };
  return (
    <Ctx.Provider value={{ me, refresh, setMe, toast, theme, setTheme }}>
      {children}
      <div className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 items-end" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={cx('rise flex items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-xl max-w-sm bg-elev',
            t.tone === 'err' ? 'border-neg/50' : t.tone === 'info' ? 'border-teal/40' : 'border-lime/40')}>
            {t.tone === 'err' ? <XCircle className="size-4 mt-0.5 text-neg shrink-0" /> : t.tone === 'info' ? <Info className="size-4 mt-0.5 text-teal shrink-0" /> : <CheckCircle2 className="size-4 mt-0.5 text-limeink shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

// ---------------- brand ----------------
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-[#080B10]" stroke="var(--line)" strokeWidth="1" />
      <circle cx="14" cy="14" r="7.5" fill="none" stroke="#B9F568" strokeWidth="2.8" />
      <path d="M19.6 19.6 25 25" stroke="#B9F568" strokeWidth="3.2" strokeLinecap="round" />
      <path d="m10.6 14.2 2.4 2.4 4.2-4.8" fill="none" stroke="#38D9C5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export const Logo = ({ to = '/' }: { to?: string }) => (
  <Link to={to} className="flex items-center gap-2.5 font-display font-extrabold text-lg tracking-tight" aria-label="HypeBudget home">
    <LogoMark /> <span>Hype<span className="text-limeink">Budget</span></span>
  </Link>
);

// ---------------- primitives ----------------
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'edu'; size?: 'sm' | 'md' | 'lg'; loading?: boolean; to?: string };
export function Button({ variant = 'primary', size = 'md', loading, className, children, to, disabled, ...p }: BtnProps) {
  const cls = cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
    size === 'sm' ? 'h-8 px-3 text-sm' : size === 'lg' ? 'h-12 px-6 text-base' : 'h-10 px-4 text-sm',
    variant === 'primary' && 'bg-lime text-[#0B1405] hover:brightness-95',
    variant === 'secondary' && 'bg-elev text-ink border border-line hover:border-mute',
    variant === 'ghost' && 'text-ink2 hover:text-ink hover:bg-elev',
    variant === 'danger' && 'bg-neg/15 text-neg border border-neg/40 hover:bg-neg/25',
    variant === 'gold' && 'bg-gold text-[#1A1200] hover:brightness-95',
    variant === 'edu' && 'bg-edu text-white hover:brightness-110', className);
  if (to) return <Link to={to} className={cls}>{children}</Link>;
  return <button className={cls} disabled={disabled || loading} {...p}>{loading && <Loader2 className="size-4 animate-spin" />}{children}</button>;
}

export const Card = ({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) =>
  <div className={cx('rounded-2xl border border-line bg-card', className ?? 'p-5')} {...p}>{children}</div>;

const TONES: Record<string, string> = {
  lime: 'bg-lime/12 text-limeink border-lime/30', teal: 'bg-teal/12 text-teal border-teal/30', gold: 'bg-gold/12 text-gold border-gold/30',
  edu: 'bg-edu/12 text-edu border-edu/30', pos: 'bg-pos/12 text-pos border-pos/30', warn: 'bg-warn/12 text-warn border-warn/30',
  neg: 'bg-neg/12 text-neg border-neg/30', mute: 'bg-elev text-ink2 border-line',
};
export const Badge = ({ tone = 'mute', children, className }: { tone?: string; children: ReactNode; className?: string }) =>
  <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', TONES[tone], className)}>{children}</span>;

export const HC = ({ n, className, size = 'md' }: { n: number | string; className?: string; size?: 'sm' | 'md' | 'lg' }) =>
  <span className={cx('inline-flex items-center gap-1 font-semibold text-gold tabular', size === 'lg' && 'text-2xl', className)}>
    <Coins className={size === 'lg' ? 'size-5' : 'size-3.5'} aria-hidden />{n}<span className="text-[0.8em] font-medium opacity-80">HC</span>
  </span>;

export const Spinner = ({ label = 'Loading' }: { label?: string }) =>
  <div className="flex items-center gap-2 text-ink2 text-sm py-8 justify-center"><Loader2 className="size-4 animate-spin" />{label}…</div>;

export const Skeleton = ({ className = 'h-24' }: { className?: string }) => <div className={cx('skeleton', className)} aria-hidden />;
export const PageSkeleton = () => <div className="space-y-4" aria-busy="true"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-36" /><div className="grid md:grid-cols-3 gap-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div></div>;

export function ErrorBox({ error, onRetry }: { error: any; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-xl border border-neg/40 bg-neg/10 p-4 text-sm flex items-start gap-3">
      <AlertTriangle className="size-4 text-neg mt-0.5 shrink-0" />
      <div className="flex-1">{error.message || String(error)}</div>
      {onRetry && <button onClick={onRetry} className="text-ink underline underline-offset-2">Try again</button>}
    </div>
  );
}

export function Empty({ icon: Icon = Info, title, text, action }: { icon?: any; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4 gap-3">
      <div className="size-12 rounded-2xl bg-elev grid place-items-center"><Icon className="size-6 text-ink2" /></div>
      <h3 className="font-semibold text-lg">{title}</h3>
      {text && <p className="text-ink2 text-sm max-w-md">{text}</p>}
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, input, select, textarea, a')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} className={cx('rise relative w-full rounded-t-2xl sm:rounded-2xl border border-line bg-card shadow-2xl max-h-[92vh] overflow-y-auto', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-elev text-ink2" aria-label="Close"><X className="size-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Progress({ value, tone = 'lime', className }: { value: number; tone?: string; className?: string }) {
  const bg: Record<string, string> = { lime: 'bg-lime', edu: 'bg-edu', gold: 'bg-gold', teal: 'bg-teal', warn: 'bg-warn', neg: 'bg-neg', pos: 'bg-pos' };
  return <div className={cx('h-2 rounded-full bg-elev overflow-hidden', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div className={cx('h-full rounded-full transition-all duration-500', bg[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
  </div>;
}

export function Ring({ value, size = 72, stroke = 7, color = 'var(--lime)', label, sub }: { value: number | null; size?: number; stroke?: number; color?: string; label?: ReactNode; sub?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = value ?? 0;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--elev)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <div className="absolute text-center leading-tight"><div className="font-bold tabular">{label ?? (value == null ? '—' : `${value}%`)}</div>{sub && <div className="text-[10px] text-mute">{sub}</div>}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow, actions }: { title: ReactNode; subtitle?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && <div className="text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl sm:text-3xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-ink2 mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export const Label = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('text-xs font-semibold uppercase tracking-wider text-mute', className)}>{children}</div>;

export const Disclaimer = ({ className }: { className?: string }) => (
  <p className={cx('text-xs text-mute flex gap-2 items-start', className)}>
    <Info className="size-3.5 mt-0.5 shrink-0" />
    HypeBudget is an educational research tool. It does not provide personalized investment advice and does not tell you to buy, sell or hold any investment. Past performance and scenarios do not guarantee future results.
  </p>
);

export const DemoTag = ({ children = 'Fictional demo data' }: { children?: ReactNode }) => <Badge tone="warn">{children}</Badge>;

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-mute">{hint}</span>}
      {error && <span className="block text-xs text-neg">{error}</span>}
    </label>
  );
}
export const inputCls = 'w-full rounded-xl border border-line bg-bg2 px-3.5 py-2.5 text-sm text-ink placeholder:text-mute focus:border-teal outline-none transition-colors';

export const CONFIDENCE = [{ id: 'guessing', label: 'Guessing' }, { id: 'somewhat', label: 'Somewhat sure' }, { id: 'confident', label: 'Confident' }, { id: 'very', label: 'Very confident' }];
export function ConfidencePicker({ value, onChange }: { value: string | null; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How confident are you? (optional)">
      {CONFIDENCE.map(c => (
        <button key={c.id} type="button" role="radio" aria-checked={value === c.id} onClick={() => onChange(c.id)}
          className={cx('px-3 py-1.5 rounded-full text-xs border transition-colors', value === c.id ? 'bg-edu/20 border-edu text-ink' : 'border-line text-ink2 hover:border-mute')}>{c.label}</button>
      ))}
    </div>
  );
}

// ---------------- domain helpers ----------------
export const ANALYSIS_ICONS: Record<string, any> = { BadgeCheck, Boxes, Brain, Factory, FileStack, GitBranch, Landmark, Scale, ShieldAlert, UserSearch, Users, Waves, BarChart3 };
export const AnalysisIcon = ({ name, className = 'size-5' }: { name: string; className?: string }) => { const I = ANALYSIS_ICONS[name] ?? BarChart3; return <I className={className} aria-hidden />; };

export const DIM_TONE: Record<string, string> = { favorable: 'pos', mixed: 'warn', concerns: 'neg', insufficient: 'warn', not_assessed: 'mute', not_applicable: 'mute' };
export const SKILL_STATUS: Record<string, { label: string; tone: string }> = {
  not_assessed: { label: 'Not assessed', tone: 'mute' }, foundation: { label: 'Foundation', tone: 'neg' }, developing: { label: 'Developing', tone: 'warn' },
  practicing: { label: 'Practicing', tone: 'teal' }, proficient: { label: 'Demonstrated proficiency', tone: 'pos' },
};
export const ACCESS_LABEL: Record<string, { label: string; tone: string }> = {
  free_eligible: { label: 'Free first session', tone: 'lime' }, intro_free: { label: 'Free session', tone: 'lime' }, purchased: { label: 'Purchased', tone: 'gold' },
  subscription: { label: 'Included in Research + Learn', tone: 'edu' }, locked: { label: 'Locked', tone: 'mute' }, completed_locked: { label: 'Completed', tone: 'mute' },
};

/** Show a 402 "not enough credits" error with options, anywhere. */
export function ShortfallBox({ error, onClose }: { error: any; onClose?: () => void }) {
  if (!error || error.status !== 402 || error.data?.shortfall == null) return <ErrorBox error={error} />;
  return (
    <div role="alert" className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm space-y-3">
      <div className="font-semibold">You need {error.data.shortfall} more HypeCredits to complete this research.</div>
      <div className="text-ink2">Balance: {error.data.balance ?? '—'} HC · Cost: {error.data.cost ?? '—'} HC</div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="gold" to="/app/wallet">Buy credits</Button>
        <Button size="sm" variant="secondary" to="/app/billing">Upgrade plan</Button>
        {onClose && <Button size="sm" variant="ghost" onClick={onClose}>Choose fewer analyses</Button>}
      </div>
      <div className="text-xs text-mute">Or wait for your free credits to refresh.</div>
    </div>
  );
}
