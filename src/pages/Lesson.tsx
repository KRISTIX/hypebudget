// The 8-part interactive learning session player: hook, explanation, visual, practice, check, transfer, feedback, completion.
import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine } from 'recharts';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, GraduationCap, Lightbulb, Lock, MessageCircle, PartyPopper, Sparkles, XCircle } from 'lucide-react';
import { post, useApi, eur } from '../api.ts';
import { useApp, Button, Card, Badge, ErrorBox, PageSkeleton, Label, Progress, ConfidencePicker, cx, Disclaimer } from '../ui.tsx';
import Coach from '../Coach.tsx';
import { CheckoutModal } from './Money.tsx';

const STEPS = [['hook', 'Hook'], ['explain', 'Explanation'], ['visual', 'Visual'], ['practice', 'Practice'], ['check', 'Check'], ['transfer', 'Transfer'], ['feedback', 'Feedback'], ['complete', 'Complete']] as const;
type StepId = typeof STEPS[number][0];

export default function Lesson() {
  const { id } = useParams();
  const { refresh } = useApp();
  const { data: d, error, reload, setData } = useApi(`/lessons/${id}`);
  const [buy, setBuy] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d) return <PageSkeleton />;
  if (d.lesson.kind === 'challenge') return <Navigate to="/app/challenge" replace />;
  const L = d.lesson;
  const header = (
    <div className="space-y-3">
      <Button variant="ghost" size="sm" to="/app/plan"><ArrowLeft className="size-4" />Study plan</Button>
      <div className="flex flex-wrap gap-1.5"><Badge tone="edu">{L.difficulty}</Badge><Badge tone="mute"><Clock className="size-3" />{L.minutes} min</Badge>{L.skills.map((s: string) => <Badge key={s} tone="mute">{s}</Badge>)}</div>
      <h1 className="text-2xl sm:text-3xl font-extrabold font-display">{L.title}</h1>
      <p className="text-ink2">{L.objective}</p>
    </div>
  );
  if (d.locked) return (
    <div className="max-w-3xl space-y-6">{header}
      <Card className="space-y-4 border-edu/40">
        <div className="flex items-center gap-2 font-bold"><Lock className="size-5 text-edu" />This session is locked</div>
        {d.completedResult && <p className="text-sm text-ink2">You completed this session earlier ({d.completedResult.score}%). Your result stays in your profile.</p>}
        <p className="text-sm text-ink2">{L.description}</p>
        {L.reason && <p className="text-xs text-mute"><b className="text-ink2">Why it's in your plan:</b> {L.reason}</p>}
        <div><Label className="mb-1.5">You will learn to</Label><ul className="text-sm space-y-1">{L.outcomes.map((o: string) => <li key={o} className="flex gap-2"><CheckCircle2 className="size-4 text-edu shrink-0 mt-0.5" />{o}</li>)}</ul></div>
        <div className="grid sm:grid-cols-2 gap-3 pt-2">
          <div className="rounded-xl border border-line p-4"><div className="font-semibold">Buy this session</div><div className="text-2xl font-extrabold tabular my-1">{eur(d.price)}</div><div className="text-xs text-mute mb-3">One-time · yours permanently</div><Button variant="gold" className="w-full" onClick={() => setBuy(true)}>Buy session</Button></div>
          <div className="rounded-xl border border-edu/50 bg-edu/5 p-4"><div className="font-semibold">Research + Learn</div><div className="text-2xl font-extrabold tabular my-1">{eur(d.learnPrice)}<span className="text-sm text-mute font-normal">/month</span></div><div className="text-xs text-mute mb-3">{d.inPlan ? 'Includes this and every session in your plan' : 'Includes every session in your active plan'} + 600 HC</div><Button variant="edu" className="w-full" to="/app/billing">See plan</Button></div>
        </div>
        {!d.inPlan && d.subscription === 'plan_learn' && <p className="text-xs text-warn">This session is not in your active study plan, so it isn't included in your subscription. You can buy it individually.</p>}
      </Card>
      <CheckoutModal productId={buy ? 'session_single' : null} sessionId={L.id} sessionTitle={L.title} onClose={() => { setBuy(false); reload(); }} onDone={() => { refresh(); }} />
    </div>
  );
  if (!d.progress) {
    const start = async () => { setBusy(true); setErr(null); try { setData(await post(`/lessons/${id}/start`)); refresh(); } catch (e) { setErr(e); } finally { setBusy(false); } };
    return (
      <div className="max-w-3xl space-y-6">{header}
        <Card className="space-y-4">
          {d.access === 'free_eligible' && <div className="rounded-xl border border-lime/40 bg-lime/10 p-3 text-sm flex gap-2"><Sparkles className="size-4 text-limeink shrink-0 mt-0.5" /><span><b>Your free first learning session.</b> One free session per account. Starting it uses your free introduction.</span></div>}
          <p className="text-sm text-ink2">{L.description}</p>
          {L.reason && <p className="text-xs text-mute"><b className="text-ink2">Why this session:</b> {L.reason}</p>}
          <div><Label className="mb-1.5">Learning outcomes</Label><ul className="text-sm space-y-1">{L.outcomes.map((o: string) => <li key={o} className="flex gap-2"><CheckCircle2 className="size-4 text-edu shrink-0 mt-0.5" />{o}</li>)}</ul></div>
          <p className="text-xs text-mute">8 short parts: a TikTok hook, explanation, visual, hands-on practice, an understanding check, a transfer challenge, feedback, and your result.</p>
          <ErrorBox error={err} />
          <Button variant="edu" onClick={start} loading={busy}>Start session <ArrowRight className="size-4" /></Button>
        </Card>
      </div>);
  }
  return <Player d={d} />;
}

function Player({ d }: { d: any }) {
  const L = d.lesson; const { refresh } = useApp();
  const [done, setDone] = useState<string[]>(d.progress.completedSteps);
  const firstOpen = d.progress.completedAt ? 'complete' : (STEPS.find(([s]) => !done.includes(s))?.[0] ?? 'complete');
  const [step, setStep] = useState<StepId>(firstOpen as StepId);
  const [responses, setResponses] = useState<Record<string, any>>(d.responses);
  const [lastWrong, setLastWrong] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  const idx = STEPS.findIndex(([s]) => s === step);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);
  const required = [...L.check, ...L.transfer].map((q: any) => q.id);
  const blocked = (step === 'check' && L.check.some((q: any) => !responses[q.id])) || (step === 'transfer' && L.transfer.some((q: any) => !responses[q.id]));
  const next = async () => {
    setErr(null);
    try {
      const r = await post(`/lessons/${L.id}/step`, { step }); setDone(r.completedSteps);
      const nxt = STEPS[idx + 1]?.[0];
      if (nxt === 'complete') {
        setBusy(true); const r = await post(`/lessons/${L.id}/complete`); setResult(r); refresh();
      }
      if (nxt) setStep(nxt);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const onAnswer = (q: any, r: any) => { setResponses(x => ({ ...x, [q.id]: { ...r, answer: r.answer } })); setLastWrong(r.correct ? null : { question: q.text, chosen: q.options.find((o: any) => o.id === r.answer)?.text, correct: q.options.find((o: any) => o.id === r.correctAnswer)?.text, explanation: r.explanation }); };
  useEffect(() => { if (step === 'complete' && !result && d.progress.completedAt) post(`/lessons/${L.id}/complete`).then(setResult).catch(setErr); }, [step]);
  return (
    <div className="grid xl:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="space-y-5 min-w-0">
        <div className="flex items-center justify-between gap-3"><Button variant="ghost" size="sm" to="/app/plan"><ArrowLeft className="size-4" />Study plan</Button><Badge tone="edu">{L.difficulty} · {L.minutes} min</Badge></div>
        <h1 className="text-xl sm:text-2xl font-extrabold font-display">{L.title}</h1>
        <nav aria-label="Session parts" className="flex gap-1 overflow-x-auto pb-1">{STEPS.map(([s, label], i) => {
          const reachable = done.includes(s) || i <= idx || STEPS.findIndex(([x]) => !done.includes(x)) >= i;
          return <button key={s} disabled={!reachable} onClick={() => setStep(s)} aria-current={s === step ? 'step' : undefined}
            className={cx('flex-1 min-w-[72px] text-left rounded-lg px-2 py-1.5 border text-[11px] transition', s === step ? 'border-edu bg-edu/15 text-ink' : done.includes(s) ? 'border-line text-ink2' : 'border-line/50 text-mute', !reachable && 'opacity-50 cursor-not-allowed')}>
            <div className={cx('h-1 rounded-full mb-1.5', done.includes(s) || s === step ? 'bg-edu' : 'bg-line')} />{i + 1}. {label}</button>;
        })}</nav>
        <Card key={step} className="rise space-y-4 p-5 sm:p-6">
          {step === 'hook' && L.hook && <>
            <Label>Part 1 · The TikTok hook</Label>
            <div className="rounded-2xl bg-gradient-to-br from-[#1b1530] to-[#0d1a22] border border-line p-5 text-white">
              <div className="flex items-center gap-2 text-sm text-white/70"><div className="size-8 rounded-full bg-gradient-to-br from-pink-500 to-cyan-400" />{L.hook.creator}</div>
              <p className="text-lg font-semibold mt-3">“{L.hook.claim}”</p>
            </div>
            <p className="font-semibold text-lg">{L.hook.question}</p>
            <p className="text-sm text-ink2">Keep your first instinct in mind — you'll test it in this session.</p>
          </>}
          {step === 'explain' && <Explain L={L} />}
          {step === 'visual' && <><Label>Part 3 · See it</Label><Visual v={L.visual} /></>}
          {step === 'practice' && <><Label>Part 4 · Practice (not graded)</Label><Practice p={L.practice} /></>}
          {step === 'check' && <><Label>Part 5 · Understanding check</Label><p className="text-sm text-ink2">Answer on your own first. You see the correct answer and why after each question.</p>
            {L.check.map((q: any) => <QuestionBlock key={q.id} q={q} lessonId={L.id} prior={responses[q.id]} onAnswer={r => onAnswer(q, r)} />)}</>}
          {step === 'transfer' && <><Label>Part 6 · Transfer challenge</Label><p className="text-sm text-ink2">A different situation, same idea. This shows whether you can apply it — not just remember it.</p>
            {L.transfer.map((q: any) => <QuestionBlock key={q.id} q={q} lessonId={L.id} prior={responses[q.id]} onAnswer={r => onAnswer(q, r)} />)}</>}
          {step === 'feedback' && <Feedback L={L} responses={responses} required={required} onAnswer={onAnswer} coachUsed={d.progress.coachUsed} />}
          {step === 'complete' && <Complete result={result} err={err} />}
          {step !== 'complete' && <>
            <ErrorBox error={err} />
            <div className="flex items-center justify-between pt-2 border-t border-line">
              <Button variant="ghost" disabled={idx === 0} onClick={() => setStep(STEPS[idx - 1][0])}><ArrowLeft className="size-4" />Back</Button>
              <Button variant="edu" onClick={next} disabled={blocked} loading={busy}>{STEPS[idx + 1]?.[0] === 'complete' ? 'Finish session' : 'Continue'}<ArrowRight className="size-4" /></Button>
            </div>
            {blocked && <p className="text-xs text-mute text-right">Answer every question to continue.</p>}
          </>}
        </Card>
        <Disclaimer />
      </div>
      <aside className="xl:sticky xl:top-20 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold"><MessageCircle className="size-4 text-edu" />HypeCoach</div>
        <Coach lessonId={L.id} lastWrong={lastWrong} />
        <p className="text-xs text-mute">Using HypeCoach marks later answers in this session as “assisted”. That's fine — your profile just tracks independent performance separately.</p>
      </aside>
    </div>
  );
}

function Explain({ L }: { L: any }) {
  const [simple, setSimple] = useState(false);
  return <>
    <Label>Part 2 · Explanation</Label>
    <div className="space-y-3 text-[15px] leading-relaxed">{L.explain?.map((p: string, i: number) => <p key={i}>{p}</p>)}</div>
    {L.simpler && <div><Button size="sm" variant="secondary" onClick={() => setSimple(s => !s)}><Lightbulb className="size-4" />{simple ? 'Hide simpler version' : 'Explain it more simply'}</Button>
      {simple && <div className="mt-3 rounded-xl border border-edu/40 bg-edu/10 p-4 text-sm">{L.simpler}</div>}</div>}
    {L.keyTerms?.length > 0 && <div className="grid sm:grid-cols-3 gap-2">{L.keyTerms.map((k: any) => <div key={k.term} className="rounded-xl bg-bg2 border border-line p-3"><div className="font-semibold text-sm">{k.term}</div><div className="text-xs text-ink2 mt-1">{k.def}</div></div>)}</div>}
  </>;
}

function Visual({ v }: { v: any }) {
  if (!v) return null;
  return <div className="space-y-3">
    <h3 className="font-bold">{v.title}</h3>
    {v.kind === 'compare' && <div className="grid sm:grid-cols-2 gap-3">{v.items.map((x: any) => (
      <div key={x.name} className="rounded-xl border border-line bg-bg2 p-4"><div className="font-semibold">{x.name}</div>
        <dl className="grid grid-cols-3 gap-2 mt-3 text-center">{[['EPS', `€${x.eps}`], ['Price', `€${x.price}`], ['P/E', `${x.pe}×`]].map(([k, val]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="text-xl font-bold tabular">{val}</dd></div>)}</dl>
        <div className="mt-3 h-2 rounded-full bg-elev overflow-hidden"><div className="h-full bg-edu" style={{ width: `${Math.min(100, x.pe)}%` }} /></div></div>))}</div>}
    {v.kind === 'bars' && <div className="h-64" role="img" aria-label={`${v.title}: ${v.data.map((x: any) => `${x.name} ${x.value}${v.unit}`).join(', ')}`}>
      <ResponsiveContainer><BarChart data={v.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}><XAxis dataKey="name" stroke="var(--mute)" fontSize={11} tickLine={false} axisLine={false} interval={0} /><YAxis stroke="var(--mute)" fontSize={11} tickLine={false} axisLine={false} width={40} />
        <Tooltip contentStyle={{ background: 'var(--elev)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12 }} formatter={(x: any) => `${x} ${v.unit}`} /><ReferenceLine y={0} stroke="var(--line)" />
        <Bar dataKey="value" radius={[6, 6, 0, 0]}>{v.data.map((x: any, i: number) => <Cell key={i} fill={x.value < 0 ? 'var(--neg)' : i === 0 ? 'var(--edu)' : 'var(--teal)'} />)}</Bar></BarChart></ResponsiveContainer></div>}
    {v.kind === 'statement' && <table className="w-full text-sm"><tbody>{v.rows.map(([k, val]: any) => <tr key={k} className={cx('border-b border-line/60', k.startsWith('=') && 'font-semibold')}><td className="py-2">{k}</td><td className={cx('py-2 text-right tabular', val < 0 ? 'text-neg' : '')}>{val}</td></tr>)}</tbody></table>}
    {v.kind === 'claims' && <div className="space-y-2">{v.rows.map(([a, b]: any) => <div key={a} className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-line bg-bg2 p-3"><span className="flex-1 font-medium text-sm">{a}</span><ArrowRight className="size-4 text-mute hidden sm:block" /><Badge tone="edu">{b}</Badge></div>)}</div>}
    {v.caption && <p className="text-sm text-ink2">{v.caption}</p>}
    <p className="text-xs text-mute">Synthetic, fictional figures for education.</p>
  </div>;
}

const Slider = ({ label, value, min, max, step = 1, onChange, fmt = (x: number) => String(x) }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (x: number) => string }) => (
  <label className="block"><div className="flex justify-between text-sm mb-1"><span className="text-ink2">{label}</span><span className="font-semibold tabular">{fmt(value)}</span></div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-[var(--edu)]" /></label>
);
const Out = ({ label, value, tone }: { label: string; value: string; tone?: string }) => <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-xs text-mute">{label}</div><div className={cx('text-xl font-bold tabular', tone === 'neg' ? 'text-neg' : tone === 'pos' ? 'text-pos' : tone === 'warn' ? 'text-warn' : '')}>{value}</div></div>;

function Practice({ p }: { p: any }) {
  if (!p) return null;
  return <div className="space-y-4"><h3 className="font-bold">{p.title}</h3><PracticeBody p={p} /></div>;
}
function PracticeBody({ p }: { p: any }) {
  const [a, setA] = useState<any>({});
  const s = (k: string, d: number) => a[k] ?? d; const set = (k: string) => (v: number) => setA((x: any) => ({ ...x, [k]: v }));
  switch (p.kind) {
    case 'pe-slider': { const eps = s('eps', p.eps), pe = s('pe', p.startPe); return <>
      <Slider label="Hypothetical EPS" value={eps} min={0.5} max={5} step={0.1} onChange={set('eps')} fmt={x => `€${x.toFixed(1)}`} />
      <Slider label="Hypothetical P/E" value={pe} min={5} max={80} onChange={set('pe')} fmt={x => `${x}×`} />
      <div className="grid grid-cols-2 gap-3"><Out label="Hypothetical share price" value={`€${(eps * pe).toFixed(2)}`} /><Out label="Price driven by" value={pe > 30 ? 'High expectations' : pe < 15 ? 'Low expectations' : 'Moderate expectations'} tone={pe > 30 ? 'warn' : undefined} /></div>
      <p className="text-xs text-mute">{p.note}</p></>; }
    case 'multiple-calc': { const price = s('price', p.price), eps = s('eps', p.eps), rps = s('rps', p.revenuePerShare); const pe = price / eps, ps = price / rps; return <>
      <Slider label="Share price" value={price} min={10} max={200} onChange={set('price')} fmt={x => `€${x}`} />
      <Slider label="EPS" value={eps} min={-1} max={6} step={0.1} onChange={set('eps')} fmt={x => `€${x.toFixed(1)}`} />
      <Slider label="Revenue per share" value={rps} min={2} max={40} onChange={set('rps')} fmt={x => `€${x}`} />
      <div className="grid sm:grid-cols-2 gap-3"><Out label={`P/E (peers ${p.peerPe}×)`} value={eps <= 0 ? 'Not meaningful' : `${pe.toFixed(1)}×`} tone={eps <= 0 ? 'warn' : pe > p.peerPe * 1.5 ? 'neg' : 'pos'} /><Out label={`P/S (peers ${p.peerPs}×)`} value={`${ps.toFixed(1)}×`} tone={ps > p.peerPs * 1.5 ? 'neg' : 'pos'} /></div>
      <p className="text-xs text-mute">{eps <= 0 ? 'With zero or negative earnings, P/E can\'t be used — analysts switch to P/S or cash-flow measures.' : `This price is ${(pe / p.peerPe).toFixed(1)}× the peer P/E. A multiple only means something compared with similar companies.`}</p></>; }
    case 'income-walk': { const rev = s('rev', p.revenue), cogs = s('cogs', p.cogsPct), opex = s('opex', p.opex); const gross = rev * (1 - cogs / 100), op = gross - opex, pre = op - p.interest, tax = Math.max(0, pre * p.tax / 100), net = pre - tax; return <>
      <Slider label="Revenue (€M)" value={rev} min={50} max={300} onChange={set('rev')} fmt={x => `€${x}M`} />
      <Slider label="Cost of sales (% of revenue)" value={cogs} min={20} max={80} onChange={set('cogs')} fmt={x => `${x}%`} />
      <Slider label="Operating expenses (€M)" value={opex} min={10} max={150} step={0.5} onChange={set('opex')} fmt={x => `€${x}M`} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><Out label="Gross profit" value={`€${gross.toFixed(1)}M`} /><Out label="Operating profit" value={`€${op.toFixed(1)}M`} tone={op < 0 ? 'neg' : undefined} /><Out label="Net profit" value={`€${net.toFixed(1)}M`} tone={net < 0 ? 'neg' : 'pos'} /><Out label="Net margin" value={`${(net / rev * 100).toFixed(1)}%`} /></div>
      <p className="text-xs text-mute">Try raising revenue while costs grow faster: sales go up, but profit can fall.</p></>; }
    case 'sort': return <SortGame p={p} />;
    case 'rate-slider': { const r = s('rate', p.startRate); const interest = p.debt * r / 100, cov = p.operatingProfit / interest; return <>
      <Slider label="Interest rate on debt" value={r} min={1} max={15} step={0.5} onChange={set('rate')} fmt={x => `${x}%`} />
      <div className="grid grid-cols-2 gap-3"><Out label={`Yearly interest on €${p.debt}M`} value={`€${interest.toFixed(1)}M`} /><Out label="Interest coverage (op. profit ÷ interest)" value={`${cov.toFixed(1)}×`} tone={cov < 2 ? 'neg' : cov < 4 ? 'warn' : 'pos'} /></div>
      <p className="text-xs text-mute">Below about 2× coverage, a small drop in profit can make interest hard to pay.</p></>; }
    case 'scenario-builder': { const g = s('g', 20), m = s('m', 8), pe = s('pe', 25); const rev3 = p.revenue * (1 + g / 100) ** 3, eps3 = rev3 * m / 100 / p.shares, price3 = eps3 * pe; return <>
      <Slider label="Revenue growth per year" value={g} min={-20} max={60} onChange={set('g')} fmt={x => `${x}%`} />
      <Slider label="Net margin in year 3" value={m} min={-10} max={30} onChange={set('m')} fmt={x => `${x}%`} />
      <Slider label="P/E investors pay in year 3" value={pe} min={5} max={80} onChange={set('pe')} fmt={x => `${x}×`} />
      <div className="grid grid-cols-3 gap-3"><Out label="Revenue yr 3" value={`€${rev3.toFixed(0)}M`} /><Out label="Hypothetical price" value={eps3 <= 0 ? 'n/a (loss)' : `€${price3.toFixed(0)}`} tone={price3 >= p.claim ? 'pos' : price3 < p.price ? 'neg' : 'warn'} /><Out label="TikTok claim" value={`€${p.claim}`} /></div>
      <p className="text-xs text-mute">Today's price €{p.price}. What would have to be true for €{p.claim}? Hypothetical arithmetic, not a forecast.</p></>; }
    case 'portfolio': { const n = s('n', 5), drop = s('drop', 50); return <>
      <Slider label="Number of equal-weight holdings" value={n} min={1} max={30} onChange={set('n')} />
      <Slider label="One holding falls by" value={drop} min={10} max={100} step={5} onChange={set('drop')} fmt={x => `${x}%`} />
      <div className="grid grid-cols-2 gap-3"><Out label="Portfolio loss" value={`−${(drop / n).toFixed(1)}%`} tone={drop / n > 20 ? 'neg' : drop / n > 5 ? 'warn' : 'pos'} /><Out label="Weight per holding" value={`${(100 / n).toFixed(1)}%`} /></div>
      <p className="text-xs text-mute">Diversification limits the damage from any single mistake. It does not protect against a whole-market fall.</p></>; }
    default: return null;
  }
}

function SortGame({ p }: { p: any }) {
  const [pick, setPick] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const right = p.items.filter((x: any, i: number) => pick[i] === x.answer).length;
  return <div className="space-y-2">
    {p.items.map((it: any, i: number) => (
      <div key={i} className={cx('flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border p-3', checked ? (pick[i] === it.answer ? 'border-pos/50 bg-pos/5' : 'border-neg/50 bg-neg/5') : 'border-line bg-bg2')}>
        <span className="flex-1 text-sm">{it.text}</span>
        <div className="flex flex-wrap gap-1">{p.categories.map((c: string) => <button key={c} onClick={() => { setPick(x => ({ ...x, [i]: c })); setChecked(false); }} className={cx('px-2.5 py-1 rounded-lg text-xs border', pick[i] === c ? 'border-edu bg-edu/15 text-ink' : 'border-line text-ink2')}>{c}</button>)}</div>
        {checked && pick[i] !== it.answer && <span className="text-xs text-neg">→ {it.answer}</span>}
      </div>))}
    <div className="flex items-center gap-3"><Button size="sm" variant="secondary" disabled={Object.keys(pick).length < p.items.length} onClick={() => setChecked(true)}>Check my sorting</Button>{checked && <span className="text-sm font-semibold">{right}/{p.items.length} correct</span>}</div>
  </div>;
}

function QuestionBlock({ q, lessonId, prior, onAnswer }: { q: any; lessonId: string; prior?: any; onAnswer: (r: any) => void }) {
  const [sel, setSel] = useState<string | null>(prior?.answer ?? null);
  const [conf, setConf] = useState<string | null>(null);
  const [res, setRes] = useState<any>(prior ?? null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  const submit = async () => { setBusy(true); setErr(null); try { const r = await post(`/lessons/${lessonId}/answer`, { questionId: q.id, answer: sel, confidence: conf }); const full = { ...r, answer: sel }; setRes(full); onAnswer(full); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return (
    <fieldset className="rounded-xl border border-line p-4 space-y-3">
      <legend className="sr-only">{q.text}</legend>
      <div className="flex flex-wrap gap-1.5"><Badge tone={q.level === 3 ? 'gold' : q.level === 2 ? 'teal' : 'mute'}>{q.level === 3 ? 'Transfer' : q.level === 2 ? 'Application' : 'Concept'}</Badge></div>
      <p className="font-semibold">{q.text}</p>
      <div className="space-y-2">{q.options.map((o: any) => {
        const isCorrect = res && o.id === res.correctAnswer, isWrongPick = res && o.id === res.answer && !res.correct;
        return <label key={o.id} className={cx('flex gap-3 items-start rounded-xl border p-3 text-sm cursor-pointer', isCorrect ? 'border-pos/60 bg-pos/10' : isWrongPick ? 'border-neg/60 bg-neg/10' : sel === o.id ? 'border-edu bg-edu/10' : 'border-line hover:border-ink2/40', res && 'cursor-default')}>
          <input type="radio" name={q.id} className="mt-0.5 accent-[var(--edu)]" disabled={!!res} checked={sel === o.id} onChange={() => setSel(o.id)} /><span className="flex-1">{o.text}</span>
          {isCorrect && <CheckCircle2 className="size-4 text-pos shrink-0" />}{isWrongPick && <XCircle className="size-4 text-neg shrink-0" />}</label>;
      })}</div>
      {!res ? <><div><div className="text-xs text-mute mb-1.5">How confident are you? (optional)</div><ConfidencePicker value={conf} onChange={setConf} /></div><ErrorBox error={err} /><Button size="sm" variant="edu" disabled={!sel} loading={busy} onClick={submit}>Submit answer</Button></>
        : <div className={cx('rounded-xl p-3 text-sm', res.correct ? 'bg-pos/10' : 'bg-neg/10')}><div className="font-semibold mb-1">{res.correct ? 'Correct' : 'Not quite'}</div><p className="text-ink2">{res.explanation}</p>{res.takeaway && <p className="mt-2 text-ink"><b>Takeaway:</b> {res.takeaway}</p>}</div>}
    </fieldset>
  );
}

function Feedback({ L, responses, required, onAnswer, coachUsed }: { L: any; responses: any; required: string[]; onAnswer: (q: any, r: any) => void; coachUsed: boolean }) {
  const right = required.filter(id => responses[id]?.correct).length;
  const missed = [...L.check, ...L.transfer].filter((q: any) => responses[q.id] && !responses[q.id].correct);
  return <>
    <Label>Part 7 · Feedback</Label>
    <div className="flex items-center gap-4"><div className="text-4xl font-extrabold tabular">{right}/{required.length}</div><div className="text-sm text-ink2">correct on the check and transfer questions{coachUsed && <div className="text-xs text-edu">HypeCoach was used in this session — these answers count as assisted.</div>}</div></div>
    {missed.length ? <div className="space-y-2"><div className="font-semibold text-sm">Review what you missed</div>{missed.map((q: any) => <div key={q.id} className="rounded-xl border border-line p-3 text-sm"><div className="font-medium">{q.text}</div><div className="text-ink2 mt-1">{responses[q.id].explanation}</div></div>)}</div>
      : <p className="text-sm text-pos">Every answer was correct — including the transfer question.</p>}
    {L.extra && <div className="pt-2"><div className="font-semibold text-sm mb-2">Extra practice (optional)</div><QuestionBlock q={L.extra} lessonId={L.id} prior={responses[L.extra.id]} onAnswer={r => onAnswer(L.extra, r)} /></div>}
  </>;
}

function Complete({ result, err }: { result: any; err: any }) {
  if (err) return <ErrorBox error={err} />;
  if (!result) return <PageSkeleton />;
  const r = result.result;
  return <div className="space-y-5">
    <div className="text-center space-y-2"><PartyPopper className="size-10 text-edu mx-auto" /><h2 className="text-2xl font-extrabold">{result.firstSession ? 'You completed your first personalized learning session' : 'Session complete'}</h2></div>
    <div className="grid grid-cols-3 gap-3 text-center">
      <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-xs text-mute">Before (skill estimate)</div><div className="text-2xl font-bold tabular">{r.initial != null ? `${r.initial}%` : '—'}</div></div>
      <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-xs text-mute">Session result</div><div className="text-2xl font-bold tabular text-edu">{r.score}%</div></div>
      <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-xs text-mute">Transfer question</div><div className={cx('text-2xl font-bold', r.transferCorrect ? 'text-pos' : 'text-neg')}>{r.transferCorrect ? 'Correct' : 'Missed'}</div></div>
    </div>
    <p className="text-xs text-mute text-center">{result.masteryNote}</p>
    <div className="grid sm:grid-cols-2 gap-4">
      <div><Label className="mb-1.5">What you learned</Label><ul className="text-sm space-y-1">{result.learned.map((x: string) => <li key={x} className="flex gap-2"><CheckCircle2 className="size-4 text-edu shrink-0 mt-0.5" />{x}</li>)}</ul></div>
      <div><Label className="mb-1.5">Skill status now</Label><ul className="text-sm space-y-1.5">{r.mastery.map((m: any) => <li key={m.skill} className="flex justify-between gap-2"><span>{m.skill}</span><span className="text-ink2 tabular">{m.pct ?? '—'}%</span></li>)}</ul>
        {result.priorities.length > 0 && <div className="text-xs text-mute mt-2">Still needs practice: {result.priorities.slice(0, 3).join(', ')}</div>}</div>
    </div>
    {result.upcoming.length > 0 && <div><Label className="mb-2">Next in your plan</Label><div className="space-y-2">{result.upcoming.map((u: any) => <div key={u.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm"><span>{u.title}</span>{u.allowed ? <Badge tone="edu">Unlocked</Badge> : <Badge tone="mute"><Lock className="size-3" />{eur(result.price)}</Badge>}</div>)}</div></div>}
    {result.subscription !== 'plan_learn' && result.upcoming.some((u: any) => !u.allowed) && <div className="rounded-xl border border-edu/50 bg-edu/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div className="text-sm"><b>Continue your plan.</b> Research + Learn ({eur(result.learnPrice)}/month) unlocks every remaining session, or buy sessions individually for {eur(result.price)}.</div><Button variant="edu" to="/app/billing" className="shrink-0">See options</Button></div>}
    <div className="flex flex-wrap gap-2 justify-center"><Button variant="edu" to="/app/plan"><GraduationCap className="size-4" />Back to study plan</Button><Button variant="secondary" to="/app/profile">See my profile</Button></div>
  </div>;
}
