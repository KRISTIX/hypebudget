// Public pages: landing, auth, legal.
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Brain, CalendarCheck, Check, Coins, Eye, FlaskConical, GraduationCap, Lightbulb, Lock, Megaphone, Play, ScanSearch,
  Sparkles, Target, TrendingDown, Users, Vote, Pause } from 'lucide-react';
import { api, post, eur } from '../api.ts';
import { useApp, Logo, Button, Card, Badge, HC, cx, Field, inputCls, ErrorBox, Progress, Disclaimer } from '../ui.tsx';

export function useStartDemo() {
  const { setMe, toast } = useApp();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  return { busy, start: async () => {
    setBusy(true);
    try { const m = await post('/auth/demo'); setMe(m); nav('/onboarding'); }
    catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  } };
}

function PublicNav() {
  const { me } = useApp();
  const [open, setOpen] = useState(false);
  const links = [['How it works', '/#how'], ['AI Research', '/#research'], ['Personalized Learning', '/#learning'], ['For Groups', '/#groups'], ['Pricing', '/#pricing']];
  return (
    <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur border-b border-line/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
        <Logo />
        <nav className="hidden lg:flex gap-6 text-sm text-ink2 flex-1" aria-label="Product">{links.map(([l, h]) => <a key={h} href={h} className="hover:text-ink">{l}</a>)}</nav>
        <div className="flex-1 lg:hidden" />
        {me?.user ? <Button size="sm" to="/app">Open app</Button> : <>
          <Link to="/login" className="text-sm text-ink2 hover:text-ink hidden sm:block">Log in</Link>
          <Button size="sm" to="/register">Get started</Button>
        </>}
        <button className="lg:hidden text-sm text-ink2" onClick={() => setOpen(o => !o)} aria-expanded={open}>Menu</button>
      </div>
      {open && <nav className="lg:hidden border-t border-line px-4 py-3 grid gap-2 text-sm">{links.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="py-1.5 text-ink2">{l}</a>)}<Link to="/login" className="py-1.5 text-ink2">Log in</Link></nav>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-4 text-sm">
        <div className="space-y-3"><Logo /><p className="text-ink2 max-w-xs">Evidence-based research and adaptive financial education for people who discover investments on social media.</p></div>
        <div className="space-y-2"><div className="font-semibold mb-3">Product</div><a href="/#how" className="block text-ink2 hover:text-ink">How it works</a><a href="/#pricing" className="block text-ink2 hover:text-ink">Pricing</a><a href="/#groups" className="block text-ink2 hover:text-ink">For groups</a></div>
        <div className="space-y-2"><div className="font-semibold mb-3">Learn more</div><Link to="/help" className="block text-ink2 hover:text-ink">Help center</Link><Link to="/help#methodology" className="block text-ink2 hover:text-ink">Methodology</Link><a href="mailto:hello@hypebudget.invalid" className="block text-ink2 hover:text-ink">Contact</a></div>
        <div className="space-y-2"><div className="font-semibold mb-3">Legal</div><Link to="/legal/privacy" className="block text-ink2 hover:text-ink">Privacy policy</Link><Link to="/legal/terms" className="block text-ink2 hover:text-ink">Terms of service</Link><Link to="/legal/disclaimer" className="block text-ink2 hover:text-ink">Financial education disclaimer</Link></div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-10"><Disclaimer /><p className="text-xs text-mute mt-3">HypeCredits are non-transferable in-app usage credits. They are not money, cryptocurrency, securities or a financial product, and cannot be withdrawn or sold. Hackathon prototype.</p></div>
    </footer>
  );
}

export const MaybeShell = ({ children }: { children: ReactNode }) => {
  const { me } = useApp();
  return <div className="min-h-screen"><PublicNav /><main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">{me?.user && <Link to="/app" className="text-sm text-teal hover:underline">← Back to the app</Link>}{children}</main><Footer /></div>;
};

// ---------- animated product preview (fictional NovaTech demo) ----------
const STEPS = [
  { t: 'TikTok recommendation', icon: Megaphone }, { t: 'Choose research', icon: ScanSearch }, { t: 'Credit cost', icon: Coins },
  { t: 'Research results', icon: BadgeCheck }, { t: 'Knowledge check', icon: Target }, { t: 'Knowledge gap', icon: Brain }, { t: 'Study plan', icon: CalendarCheck },
];
function ProductPreview() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => { if (paused) return; const t = setInterval(() => setI(x => (x + 1) % STEPS.length), 2800); return () => clearInterval(t); }, [paused]);
  const mods = [['TikTok Claim Verification', 5, true], ['Company Financials', 15, true], ['Stock Valuation', 20, true], ['Debt & Financial Health', 15, false]] as const;
  return (
    <div className="relative">
      <div className="absolute -inset-6 bg-lime/10 blur-3xl rounded-full" aria-hidden />
      <Card className="relative p-0 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-side">
          <div className="flex gap-1.5" aria-hidden><span className="size-2.5 rounded-full bg-neg/70" /><span className="size-2.5 rounded-full bg-warn/70" /><span className="size-2.5 rounded-full bg-pos/70" /></div>
          <Badge tone="warn"><FlaskConical className="size-3" />Fictional demonstration data</Badge>
          <button onClick={() => setPaused(p => !p)} className="text-ink2 hover:text-ink" aria-label={paused ? 'Play preview' : 'Pause preview'}>{paused ? <Play className="size-4" /> : <Pause className="size-4" />}</button>
        </div>
        <div className="flex gap-1 px-4 pt-3 overflow-x-auto" role="tablist" aria-label="Preview steps">
          {STEPS.map((s, k) => <button key={k} role="tab" aria-selected={i === k} onClick={() => { setI(k); setPaused(true); }} className={cx('h-1.5 flex-1 min-w-6 rounded-full transition-colors', k <= i ? 'bg-lime' : 'bg-elev')} aria-label={s.t} />)}
        </div>
        <div className="p-5 min-h-[330px]" aria-live="polite">
          <div className="flex items-center gap-2 text-xs text-mute mb-4">{(() => { const I = STEPS[i].icon; return <I className="size-4 text-limeink" />; })()}Step {i + 1} of 7 · {STEPS[i].t}</div>
          <div key={i} className="rise">
            {i === 0 && <div className="rounded-2xl bg-gradient-to-b from-elev to-bg2 border border-line p-4 space-y-3">
              <div className="flex items-center gap-2"><div className="size-9 rounded-full bg-edu/30 grid place-items-center text-xs font-bold">FM</div><div><div className="text-sm font-semibold">@FutureMillionaire</div><div className="text-[11px] text-mute">Fictional creator · 1.2M views (fictional)</div></div></div>
              <p className="text-sm leading-relaxed">“NovaTech is the next major technology company. Its revenue has increased by 50%, everyone is talking about it, and I think this stock could go up by <b className="text-warn">300%</b>. You don't want to miss this opportunity.”</p>
              <div className="flex gap-2 flex-wrap"><Badge tone="warn">Prediction</Badge><Badge tone="neg">FOMO</Badge><Badge tone="teal">Checkable fact</Badge></div>
            </div>}
            {(i === 1 || i === 2) && <div className="space-y-2">
              {mods.map(([n, c, on]) => <div key={n} className={cx('flex items-center justify-between rounded-xl border px-3 py-2.5', on ? 'border-lime/50 bg-lime/8' : 'border-line')}><span className="flex items-center gap-2 text-sm">{on ? <Check className="size-4 text-limeink" /> : <span className="size-4 rounded border border-line" />}{n}</span><HC n={c} /></div>)}
              {i === 2 && <div className="rounded-xl bg-gold/10 border border-gold/30 p-3 text-sm flex justify-between"><span>Selected: 40 HC</span><span className="text-ink2">100 HC → <b className="text-gold">60 HC</b></span></div>}
            </div>}
            {i === 3 && <div className="space-y-2.5">
              {[['Business quality', 'Mixed', 'warn'], ['Profitability', 'Significant concerns', 'neg'], ['Valuation', 'Significant concerns', 'neg'], ['Evidence quality', 'Significant concerns', 'neg'], ['Financial health', 'Not assessed', 'mute']].map(([a, b, t]) => <div key={a} className="flex justify-between items-center text-sm border-b border-line/60 pb-2"><span>{a}</span><Badge tone={t}>{b}</Badge></div>)}
              <p className="text-xs text-ink2 pt-1">Revenue +50% but net profit −20%. P/E 65 vs peers ~25. The claimed +300% needs EPS of €6.40 vs €1.60 today.</p>
            </div>}
            {i === 4 && <div className="space-y-3">
              <p className="text-sm font-medium">NovaTech has a P/E of 65 while peers sit at 25. What is the most reasonable interpretation?</p>
              {['The stock is guaranteed to decline.', 'Investors may expect strong growth; the valuation needs investigation.', 'NovaTech must have more debt.'].map((o, k) => <div key={o} className={cx('rounded-xl border px-3 py-2 text-sm', k === 0 ? 'border-neg/50 bg-neg/8' : 'border-line')}>{o}</div>)}
              <p className="text-xs text-mute">Demo answer chosen: the first option (incorrect)</p>
            </div>}
            {i === 5 && <div className="space-y-3">
              {[['Valuation', 33, 'neg'], ['Revenue & profitability', 67, 'teal'], ['Source credibility', 100, 'pos']].map(([n, v, t]) => <div key={n as string}><div className="flex justify-between text-sm mb-1"><span>{n}</span><span className="tabular text-ink2">{v}%</span></div><Progress value={v as number} tone={t as string} /></div>)}
              <div className="rounded-xl border border-edu/40 bg-edu/10 p-3 text-sm">Identified gap: <b>company valuation</b> — high-confidence answers that were incorrect.</div>
            </div>}
            {i === 6 && <div className="space-y-2">
              {[['A good company is not always a good investment', 'Free first session', 'lime'], ['Understanding P/E and valuation multiples', '€2.49', 'gold'], ['Exploring downside scenarios', '€2.49', 'gold'], ['Independent TikTok challenge', 'No AI help', 'edu']].map(([n, b, t], k) => <div key={n} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm"><span className="flex items-center gap-2"><span className="size-6 rounded-full bg-elev grid place-items-center text-xs">{k + 1}</span>{n}</span><Badge tone={t}>{b}</Badge></div>)}
            </div>}
          </div>
        </div>
      </Card>
    </div>
  );
}

export function Landing() {
  const { me } = useApp();
  const demo = useStartDemo();
  const [cat, setCat] = useState<any>(null);
  useEffect(() => { api('/catalog').then(setCat).catch(() => {}); }, []);
  const price = (id: string) => cat ? eur(cat.products.find((p: any) => p.id === id)?.price_minor_units ?? 0) : '…';
  const packs = cat?.products.filter((p: any) => p.product_type === 'credit_pack') ?? [];
  return (
    <div className="min-h-screen overflow-x-hidden">
      <PublicNav />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 grid lg:grid-cols-2 gap-12 items-center">
        <div className="rise">
          <Badge tone="lime" className="mb-5"><Sparkles className="size-3" />AI research + personalized financial education</Badge>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.05]">Stop investing in hype. <span className="text-limeink">Start investing in knowledge.</span></h1>
          <p className="text-lg text-ink2 mt-6 max-w-xl">HypeBudget analyzes viral TikTok investment recommendations, helps you understand the financial evidence, tests what you learned, and creates a personalized study plan so you can become a more independent investor.</p>
          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button size="lg" to={me?.user ? '/app/analyze' : '/register'}>Analyze your first TikTok <ArrowRight className="size-4" /></Button>
            <Button size="lg" variant="secondary" onClick={demo.start} loading={demo.busy}><Play className="size-4" />Try the interactive demo</Button>
          </div>
          <p className="text-sm text-ink2 mt-5 flex items-center gap-2"><Coins className="size-4 text-gold" />100 free research credits every 14 days. No payment details required.</p>
        </div>
        <ProductPreview />
      </section>

      <section id="how" className="max-w-7xl mx-auto px-4 sm:px-6 mt-28 scroll-mt-20">
        <h2 className="text-3xl sm:text-4xl font-extrabold max-w-3xl">TikTok gives you investment ideas. But does it give you investment knowledge?</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {[[Megaphone, 'Viral recommendations without evidence', 'Short videos reward confident predictions. Sources, profit figures and risks rarely fit in 30 seconds.'],
            [TrendingDown, 'Emotional financial decisions', 'Urgency and excitement (“don’t miss this”) push people to act before they understand what they are buying.'],
            [Users, 'Group pressure and social influence', 'When friends and comment sections agree, popularity starts to feel like proof. It is not.'],
            [GraduationCap, 'Lack of practical financial understanding', 'Knowing what revenue, profit, P/E or cash flow mean is what turns a tip into a testable idea.']].map(([I, t, d]: any) => (
            <Card key={t}><I className="size-6 text-limeink mb-4" /><h3 className="font-bold">{t}</h3><p className="text-sm text-ink2 mt-2">{d}</p></Card>
          ))}
        </div>
      </section>

      <section id="research" className="max-w-7xl mx-auto px-4 sm:px-6 mt-28 scroll-mt-20">
        <h2 className="text-3xl sm:text-4xl font-extrabold">One platform. Three powerful steps.</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-10">
          {[['1', 'Research', 'Choose the financial information you want to investigate using HypeCredits. Pay only for the analyses that answer your questions.', 'text-gold', Coins],
            ['2', 'Understand', 'Receive explainable analyses — every number shows its source, method and meaning — and a free knowledge check generated from your research.', 'text-teal', BadgeCheck],
            ['3', 'Improve', 'Get a personalized financial study plan designed around the knowledge gaps your answers revealed. Your first session is free.', 'text-edu', Brain]].map(([n, t, d, color, I]: any) => (
            <Card key={n} className="p-6 relative overflow-hidden"><div className={cx('absolute -right-4 -top-6 text-8xl font-extrabold font-display opacity-10', color)} aria-hidden>{n}</div><I className={cx('size-7 mb-4', color)} /><h3 className="text-xl font-bold">Step {n}: {t}</h3><p className="text-ink2 mt-2 text-sm">{d}</p></Card>
          ))}
        </div>
      </section>

      <section id="learning" className="max-w-7xl mx-auto px-4 sm:px-6 mt-28 scroll-mt-20 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <h2 className="text-3xl sm:text-4xl font-extrabold">An investment assistant designed to become unnecessary.</h2>
          <p className="text-ink2 mt-5">Most AI tools want you to come back for every answer. HypeBudget measures whether you can reason <i>without</i> it. Assessments separate independent answers from AI-assisted ones, study plans skip what you already know, and the No-AI Challenge tests whether you can apply a lesson to a company you have never seen.</p>
          <ul className="mt-6 space-y-2 text-sm">{['Knowledge checks are free after every analysis', 'Plans target demonstrated gaps — untested skills are never labelled weaknesses', 'Progress is only shown when your answers actually show it'].map(x => <li key={x} className="flex gap-2"><Check className="size-4 text-limeink mt-0.5" />{x}</li>)}</ul>
        </div>
        <Card className="p-6">
          <div className="flex justify-between items-center mb-5"><h3 className="font-bold">Conceptual learning progression</h3><Badge tone="warn">Hypothetical illustration</Badge></div>
          {[['Stage 1', 'Relies on AI explanations', 85, 20], ['Stage 2', 'Asks the right questions', 55, 50], ['Stage 3', 'Checks evidence with some help', 30, 72], ['Stage 4', 'Researches independently', 10, 90]].map(([s, d, ai, ind]) => (
            <div key={s as string} className="mb-4"><div className="flex justify-between text-sm"><span className="font-medium">{s} · <span className="text-ink2">{d}</span></span></div>
              <div className="grid grid-cols-2 gap-3 mt-1.5"><div><div className="text-[11px] text-mute mb-1">AI assistance</div><Progress value={ai as number} tone="edu" /></div><div><div className="text-[11px] text-mute mb-1">Independent skill</div><Progress value={ind as number} /></div></div></div>
          ))}
          <p className="text-xs text-mute">Illustrative values, not measured user data.</p>
        </Card>
      </section>

      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 mt-28 scroll-mt-20">
        <h2 className="text-3xl sm:text-4xl font-extrabold">Transparent pricing</h2>
        <p className="text-ink2 mt-3">No dark patterns: you always see the exact price, what's included and when credits expire.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          <PriceCard name="Free" price="€0" per="forever" items={['100 HypeCredits every 14 days (reset, not accumulated)', 'Free preliminary claim check', 'Free knowledge checks after analyses', 'Free knowledge profile & study plan', 'First personalized learning session free']} />
          <PriceCard name="Pay as you go" price={cat ? `from ${price('credits_100')}` : '…'} per="one-time" items={[...packs.map((p: any) => `${p.credit_quantity} HC — ${eur(p.price_minor_units)}`), `Individual learning session — ${price('session_single')}`, 'Purchased credits never expire']} />
          <PriceCard name="Research Pro" price={price('plan_pro')} per="per month" items={['600 extra research HC each billing month', 'Subscription HC expire at the end of each cycle', 'Analysis access only', 'Cancel any time']} />
          <PriceCard name="Research + Learn" price={price('plan_learn')} per="per month" highlight items={['Everything in Research Pro', 'Your full active personalized study plan', 'Plan updates after every assessment', 'Contextual HypeCoach tutoring', 'Independent challenges']} />
        </div>
        <p className="text-xs text-mute mt-4">Prices in EUR. This prototype uses a simulated checkout — no real payment is ever collected.</p>
      </section>

      <section id="groups" className="max-w-7xl mx-auto px-4 sm:px-6 mt-28 scroll-mt-20">
        <h2 className="text-3xl sm:text-4xl font-extrabold">Think independently. Research together.</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {[[Coins, 'Shared research budget', 'Each member explicitly reserves some of their own credits for a Research Pool. One shared report, charged once.'],
            [Eye, 'Private first impressions', 'Everyone records their view before discussion, so the loudest voice doesn’t set the agenda.'],
            [Lightbulb, 'Group evidence board', 'Propose research, post evidence and contradictions, and answer “what would change our minds?” with a rotating skeptic.'],
            [Vote, 'Anonymous final vote', 'Results appear only after voting closes, as totals. Minority concerns stay in the group report.']].map(([I, t, d]: any) => (
            <Card key={t}><I className="size-6 text-teal mb-4" /><h3 className="font-bold">{t}</h3><p className="text-sm text-ink2 mt-2">{d}</p></Card>
          ))}
        </div>
        <p className="text-sm text-ink2 mt-5">Everyone gets their own private knowledge check and study plan — even when the group researched the same investment.</p>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 mt-28 text-center">
        <h2 className="text-3xl sm:text-5xl font-extrabold">Your next investment deserves more than a viral video.</h2>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
          <Button size="lg" to={me?.user ? '/app' : '/register'}>Start researching for free <ArrowRight className="size-4" /></Button>
          <Button size="lg" variant="secondary" onClick={demo.start} loading={demo.busy}>Try the demo</Button>
        </div>
      </section>
      <Footer />
    </div>
  );
}

function PriceCard({ name, price, per, items, highlight }: { name: string; price: string; per: string; items: string[]; highlight?: boolean }) {
  return (
    <Card className={cx('p-6 flex flex-col', highlight && 'border-edu/60 ring-1 ring-edu/30')}>
      {highlight && <Badge tone="edu" className="self-start mb-3">Learning included</Badge>}
      <h3 className="font-bold text-lg">{name}</h3>
      <div className="mt-2"><span className="text-3xl font-extrabold tabular">{price}</span> <span className="text-sm text-mute">{per}</span></div>
      <ul className="mt-5 space-y-2 text-sm flex-1">{items.map(i => <li key={i} className="flex gap-2"><Check className="size-4 text-limeink shrink-0 mt-0.5" /><span className="text-ink2">{i}</span></li>)}</ul>
    </Card>
  );
}

// ---------- auth ----------
function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const demo = useStartDemo();
  return (
    <div className="min-h-screen grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8"><Logo /></div>
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="text-ink2 text-sm mt-1.5">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </Card>
        <div className="text-center mt-5 text-sm text-ink2">Just exploring? <button onClick={demo.start} className="text-teal hover:underline font-medium">Try the interactive demo</button> — no account needed.</div>
      </div>
    </div>
  );
}

export function Login() {
  const { setMe } = useApp(); const nav = useNavigate(); const loc = useLocation() as any;
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState<any>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const m = await post('/auth/login', f); setMe(m); nav(m.user.onboardingCompleted ? (loc.state?.from || '/app') : '/onboarding'); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="Welcome back" subtitle="Log in to continue your research and learning.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input type="email" required autoComplete="email" className={inputCls} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" className={inputCls} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorBox error={err} />
        <Button className="w-full" size="lg" loading={busy}>Log in</Button>
        <div className="flex justify-between text-sm"><Link to="/forgot-password" className="text-ink2 hover:text-ink">Forgot password?</Link><Link to="/register" className="text-teal hover:underline">Create account</Link></div>
      </form>
    </AuthFrame>
  );
}

export function Register() {
  const { setMe } = useApp(); const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', agree: false }); const [err, setErr] = useState<any>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!f.agree) return setErr(new Error('Please accept the terms and the educational disclaimer.'));
    setBusy(true);
    try { setMe(await post('/auth/register', f)); nav('/onboarding'); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="Create your free account" subtitle="100 free HypeCredits every 14 days. No payment details required.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input required autoComplete="given-name" className={inputCls} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" required autoComplete="email" className={inputCls} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" hint="At least 8 characters."><input type="password" required minLength={8} autoComplete="new-password" className={inputCls} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></Field>
        <label className="flex gap-2.5 text-sm text-ink2"><input type="checkbox" checked={f.agree} onChange={e => setF({ ...f, agree: e.target.checked })} className="mt-1" />
          <span>I accept the <Link to="/legal/terms" className="text-teal hover:underline">terms</Link> and understand HypeBudget is <Link to="/legal/disclaimer" className="text-teal hover:underline">educational, not financial advice</Link>.</span></label>
        <ErrorBox error={err} />
        <Button className="w-full" size="lg" loading={busy}>Create account</Button>
        <p className="text-sm text-center text-ink2">Already have an account? <Link to="/login" className="text-teal hover:underline">Log in</Link></p>
      </form>
    </AuthFrame>
  );
}

export function Forgot() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState<any>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { setMsg((await post('/auth/forgot', { email })).message); } catch (x) { setErr(x); } finally { setBusy(false); } };
  return (
    <AuthFrame title="Reset your password" subtitle="We'll send a reset link if the account exists.">
      {msg ? <p className="text-sm text-ink2">{msg}</p> : <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input type="email" required className={inputCls} value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <ErrorBox error={err} /><Button className="w-full" loading={busy}>Send reset link</Button>
      </form>}
      <Link to="/login" className="block text-center text-sm text-teal hover:underline mt-4">Back to log in</Link>
    </AuthFrame>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams(); const nav = useNavigate();
  const [pw, setPw] = useState(''); const [err, setErr] = useState<any>(null); const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); try { await post('/auth/reset', { token: sp.get('token'), password: pw }); setDone(true); setTimeout(() => nav('/login'), 1500); } catch (x) { setErr(x); } };
  return (
    <AuthFrame title="Choose a new password">
      {done ? <p className="text-sm">Password updated. Redirecting to log in…</p> : <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint="At least 8 characters."><input type="password" minLength={8} required className={inputCls} value={pw} onChange={e => setPw(e.target.value)} /></Field>
        <ErrorBox error={err} /><Button className="w-full">Update password</Button>
      </form>}
    </AuthFrame>
  );
}

// ---------- legal ----------
const DOCS: Record<string, { title: string; body: string[] }> = {
  privacy: { title: 'Privacy policy', body: [
    'This is a hackathon prototype. We store only what the app needs: your name, email, a securely hashed password, the content you submit for research, your research reports, your answers to knowledge checks, your learning progress and your credit and purchase history.',
    'Your knowledge-check answers and skill profile are private. In groups, other members see only aggregated impressions and votes; individual votes are never shown, and your study focus is shared only if you choose to share it.',
    'If you enable the optional AI tutor, the question you ask and the relevant lesson or research context are sent to the AI provider to generate an answer. Content from social media is treated as untrusted research material.',
    'You can export all your data (Settings → Export my data) and permanently delete your account at any time (Settings → Delete account). Demo accounts are deleted automatically after a few days.',
    'Payments in this prototype are simulated. No card details are collected.'] },
  terms: { title: 'Terms of service', body: [
    'HypeBudget is an educational research tool. It does not provide personalized investment advice, and nothing in the app is a recommendation to buy, sell or hold any investment.',
    'HypeCredits (HC) are non-transferable in-app usage credits. They are not money, cryptocurrency, securities or a financial product. They cannot be sold, withdrawn, exchanged for cash or transferred between accounts. Group Research Pools use reservations of each member’s own credits, never transfers.',
    'Free credits reset to 100 HC every 14 days and do not accumulate. Purchased credits do not expire. Subscription credits expire at the end of each billing month. Credits are spent in this order: free, then subscription, then purchased.',
    'If an analysis fails, reserved credits are released automatically. Purchased learning sessions remain accessible permanently. Cancelling a subscription keeps benefits until the end of the paid period.',
    'Demonstration data (NovaTech, LunaCoin, GreenGrid and their creators) is fictional and created for education.'] },
  disclaimer: { title: 'Financial education disclaimer', body: [
    'HypeBudget is an educational research tool. It does not provide personalized investment advice, financial planning, tax advice or legal advice.',
    'Analyses explain financial information and evidence; they do not determine whether any investment is suitable for you. Scenarios are hypothetical illustrations, not forecasts. Past performance does not guarantee future results.',
    'Any investment can lose value. Consider your own situation and, where appropriate, consult a qualified, regulated professional before making investment decisions.'] },
};
export function Legal() {
  const { doc = 'terms' } = useParams(); const d = DOCS[doc] ?? DOCS.terms;
  return <article className="mt-6"><h1 className="text-3xl font-extrabold mb-6">{d.title}</h1><div className="space-y-4 text-ink2 leading-relaxed">{d.body.map((p, i) => <p key={i}>{p}</p>)}</div><p className="text-xs text-mute mt-8 flex items-center gap-2"><Lock className="size-3.5" />Prototype policy text written for a hackathon; not reviewed by a lawyer.</p></article>;
}
