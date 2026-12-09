// Five-step onboarding: goals, experience, topics, optional diagnostic, wallet introduction.
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Coins, FlaskConical, RefreshCw, GraduationCap, Target, CalendarCheck, CreditCard } from 'lucide-react';
import { post } from '../api.ts';
import { useApp, Button, Card, Logo, cx, ErrorBox, Spinner, Badge, HC, Progress } from '../ui.tsx';
import { CheckRunner } from './Check.tsx';

const GOALS = ['Understand TikTok investment recommendations', 'Learn how to analyze stocks', 'Improve financial knowledge', 'Make better-informed investment decisions', 'Avoid emotional decisions', 'Research investments with friends', 'Understand financial risk'];
const LEVELS = [['beginner', 'Complete beginner', 'Words like “P/E” or “cash flow” are new to me.'], ['basic', 'Basic financial knowledge', 'I know what stocks are and roughly how markets work.'], ['intermediate', 'Intermediate', 'I can read some company figures and ratios.'], ['advanced', 'Advanced', 'I regularly analyze companies and valuations.']];
const TOPICS = ['Stocks', 'ETFs', 'Cryptocurrencies', 'Long-term investing', 'Company analysis', 'Financial markets', 'Behavioral economics', 'Risk management'];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={on} className={cx('flex items-center gap-2 text-left rounded-xl border px-4 py-3 text-sm transition-colors', on ? 'border-lime bg-lime/10 text-ink' : 'border-line text-ink2 hover:border-mute')}>
    <span className={cx('size-5 shrink-0 rounded-md border grid place-items-center', on ? 'bg-lime border-lime' : 'border-line')}>{on && <Check className="size-3.5 text-black" />}</span>{children}</button>;
}

export default function Onboarding() {
  const { me, setMe, refresh } = useApp(); const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<string[]>([]);
  const [level, setLevel] = useState('beginner');
  const [topics, setTopics] = useState<string[]>([]);
  const [checkId, setCheckId] = useState<string | null>(null);
  const [diag, setDiag] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<any>(null);
  if (!me) return <Spinner />;
  if (!me.user) return <Navigate to="/login" replace />;
  const toggle = (arr: string[], set: (x: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
  const save = async () => setMe(await post('/onboarding', { goals, experience: level, topics, planDuration: 14 }));
  const takeDiagnostic = async () => { setBusy(true); setErr(null); try { await save(); setCheckId((await post('/diagnostic')).checkId); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const skip = async () => { setBusy(true); try { await save(); setStep(4); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const titles = ["Let's build your financial intelligence.", 'Where are you starting from?', 'What would you like to explore?', 'A quick starting assessment (optional)', 'Your first 100 HypeCredits are ready.'];

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-8"><Logo to="/" />{me.user.isDemo && <Badge tone="warn"><FlaskConical className="size-3" />Demo mode</Badge>}</div>
        <div className="flex items-center gap-3 mb-2 text-sm text-ink2"><span>Step {step + 1} of 5</span></div>
        <Progress value={((step + 1) / 5) * 100} className="mb-8" />
        <h1 className="text-3xl sm:text-4xl font-extrabold mb-2 rise" key={step}>{titles[step]}</h1>

        {step === 0 && <div className="rise">
          <p className="text-ink2 mb-6">What do you want to achieve? Choose as many as you like.</p>
          <div className="grid sm:grid-cols-2 gap-2.5">{GOALS.map(g => <Chip key={g} on={goals.includes(g)} onClick={() => toggle(goals, setGoals, g)}>{g}</Chip>)}</div>
        </div>}

        {step === 1 && <div className="rise">
          <p className="text-ink2 mb-6">This is a self-reported starting point, not a test. Your profile will be based on what you actually demonstrate.</p>
          <div className="grid gap-2.5">{LEVELS.map(([id, t, d]) => (
            <button key={id} onClick={() => setLevel(id)} aria-pressed={level === id} className={cx('text-left rounded-xl border px-4 py-3.5 transition-colors', level === id ? 'border-lime bg-lime/10' : 'border-line hover:border-mute')}>
              <div className="font-semibold">{t}</div><div className="text-sm text-ink2">{d}</div></button>))}</div>
        </div>}

        {step === 2 && <div className="rise">
          <p className="text-ink2 mb-6">Your interests shape suggestions where we don't yet have assessment data.</p>
          <div className="grid sm:grid-cols-2 gap-2.5">{TOPICS.map(t => <Chip key={t} on={topics.includes(t)} onClick={() => toggle(topics, setTopics, t)}>{t}</Chip>)}</div>
        </div>}

        {step === 3 && <div className="rise">
          {!checkId && !diag && <>
            <p className="text-ink2 mb-6">Six short questions on risk and return, revenue versus profit, diversification, source credibility, valuation and uncertainty. If you skip, those skills simply stay “not yet assessed” — we never assume you lack knowledge.</p>
            <ErrorBox error={err} />
            <div className="flex flex-col sm:flex-row gap-3"><Button size="lg" onClick={takeDiagnostic} loading={busy}><Target className="size-4" />Take the 2-minute assessment</Button><Button size="lg" variant="secondary" onClick={skip} disabled={busy}>Skip for now</Button></div>
          </>}
          {checkId && !diag && <div className="mt-6"><CheckRunner checkId={checkId} onDone={r => { setDiag(r); refresh(); }} /></div>}
          {diag && <Card className="mt-6 p-6">
            <div className="text-lg font-bold">You answered {diag.correct} of {diag.total} correctly.</div>
            <p className="text-ink2 text-sm mt-2">{diag.encouragement} You can review every answer later in your knowledge profile.</p>
            {diag.improve.length > 0 && <div className="flex flex-wrap gap-2 mt-4">{diag.improve.map((s: string) => <Badge key={s} tone="warn">{s}</Badge>)}</div>}
            <Button className="mt-6" onClick={() => setStep(4)}>Continue <ArrowRight className="size-4" /></Button>
          </Card>}
        </div>}

        {step === 4 && <div className="rise">
          <Card className="p-6 mt-4 border-gold/40 bg-gradient-to-br from-gold/10 to-transparent flex items-center gap-5"><div className="size-14 rounded-2xl bg-gold/15 grid place-items-center"><Coins className="size-7 text-gold" /></div><div><HC n={me.wallet?.total ?? 100} size="lg" /><div className="text-sm text-ink2">free HypeCredits in your wallet</div></div></Card>
          <div className="grid sm:grid-cols-2 gap-3 mt-4">
            {[[RefreshCw, 'Free credits refresh every 14 days', 'Your free balance resets to 100 HC — unused free credits don’t pile up.'], [Target, 'You choose what to research', 'Pick only the analyses that answer your questions.'],
              [GraduationCap, 'Knowledge checks are free', 'After every analysis, test what you learned at no cost.'], [CalendarCheck, 'Study plan recommendations are free', 'And your first personalized learning session is free too.'],
              [CreditCard, 'No payment details required', 'Upgrade only if and when you want more.']].map(([I, t, d]: any) => (
              <div key={t} className="flex gap-3 rounded-xl border border-line p-4"><I className="size-5 text-limeink shrink-0 mt-0.5" /><div><div className="font-semibold text-sm">{t}</div><div className="text-sm text-ink2">{d}</div></div></div>))}
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-8"><Button size="lg" onClick={() => nav('/app/analyze')}>Analyze my first TikTok <ArrowRight className="size-4" /></Button><Button size="lg" variant="ghost" onClick={() => nav('/app')}>Go to my dashboard</Button></div>
        </div>}

        {step < 3 && <div className="flex justify-between mt-10">
          <Button variant="ghost" onClick={() => setStep(s => s - 1)} disabled={step === 0}><ArrowLeft className="size-4" />Back</Button>
          <Button onClick={() => setStep(s => s + 1)}>Continue <ArrowRight className="size-4" /></Button>
        </div>}
      </div>
    </div>
  );
}
