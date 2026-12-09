// No-AI Challenge: a new fictional company (GreenGrid), no AI conclusion, graded against a transparent rubric.
import { useState } from 'react';
import { BrainCircuit, CheckCircle2, Lock, ShieldOff, Target } from 'lucide-react';
import { post, useApi, eur, fmtDate } from '../api.ts';
import { useApp, Button, Card, Badge, ErrorBox, PageHeader, PageSkeleton, Label, Progress, cx, inputCls, Disclaimer } from '../ui.tsx';
import { CheckoutModal } from './Money.tsx';

export default function Challenge() {
  const { refresh } = useApp();
  const { data: d, error, reload } = useApi('/challenge');
  const [buy, setBuy] = useState(false);
  const [f, setF] = useState<any>({ info: [], risks: [], missing: [], interpret: {} });
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d) return <PageSkeleton />;
  const g = d.scenario;
  const toggle = (k: string, id: string) => setF((x: any) => ({ ...x, [k]: x[k].includes(id) ? x[k].filter((y: string) => y !== id) : [...x[k], id] }));
  const ready = g && f.claim && f.info.length && Object.keys(f.interpret).length === g.interpretQuestions.length && f.conclusion && (f.reasoning ?? '').trim().length >= 20;
  const submit = async () => { setBusy(true); setErr(null); try { setResult(await post('/challenge', f)); refresh(); reload(); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const Check = ({ k, opts }: { k: string; opts: any[] }) => <div className="grid sm:grid-cols-2 gap-2">{opts.map(o => <label key={o.id} className={cx('flex gap-2 items-start rounded-xl border p-3 text-sm cursor-pointer', f[k].includes(o.id) ? 'border-gold bg-gold/10' : 'border-line')}><input type="checkbox" className="mt-0.5 accent-[var(--gold)]" checked={f[k].includes(o.id)} onChange={() => toggle(k, o.id)} />{o.label}</label>)}</div>;
  const Radio = ({ name, opts, value, onChange }: { name: string; opts: any[]; value: any; onChange: (v: any) => void }) => <div className="space-y-2">{opts.map((o: any) => <label key={o.id} className={cx('flex gap-2 items-start rounded-xl border p-3 text-sm cursor-pointer', value === o.id ? 'border-gold bg-gold/10' : 'border-line')}><input type="radio" name={name} className="mt-0.5 accent-[var(--gold)]" checked={value === o.id} onChange={() => onChange(o.id)} />{o.label}</label>)}</div>;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader eyebrow={<Badge tone="gold"><ShieldOff className="size-3" />No-AI Challenge</Badge>} title="Independent TikTok investment challenge"
        subtitle="A different fictional company, new data and no AI conclusion. You decide what matters. You're graded on how well you justify your view — not on which view you pick." />
      {result && <Results r={result} />}
      {d.attempts.length > 0 && !result && <Card><Label className="mb-2">Previous attempts</Label><ul className="text-sm space-y-1">{d.attempts.map((a: any) => <li key={a.id} className="flex justify-between"><span>{fmtDate(a.at, true)}</span><b className="tabular">{a.result.total}/100</b></li>)}</ul></Card>}
      {!d.access.allowed ? (
        <Card className="space-y-4 border-gold/40">
          <div className="flex items-center gap-2 font-bold"><Lock className="size-5 text-gold" />The full challenge is locked</div>
          <p className="text-sm text-ink2">Ordinary knowledge checks already include a short transfer question for free. The full structured No-AI Challenge — with a rubric across six criteria — is part of unlocked learning sessions or Research + Learn.</p>
          <div className="flex flex-wrap gap-2"><Button variant="gold" onClick={() => setBuy(true)}>Unlock for {eur(d.price)}</Button><Button variant="edu" to="/app/billing">See Research + Learn</Button></div>
          <CheckoutModal productId={buy ? 'session_single' : null} sessionId="no-ai-challenge" sessionTitle="Independent TikTok investment challenge" onClose={() => { setBuy(false); reload(); }} />
        </Card>
      ) : !result && <>
        <Card className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#1b1530] to-[#0d1a22] border border-line p-5 text-white"><div className="text-sm text-white/70">{g.creator}</div><p className="text-lg font-semibold mt-2">“{g.claim}”</p></div>
          <div><Label className="mb-2">{g.name} — synthetic data</Label>
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">{g.data.map(([k, v]: any) => <div key={k} className="flex justify-between gap-3 border-b border-line/50 py-1.5"><dt className="text-ink2">{k}</dt><dd className="font-medium text-right">{v}</dd></div>)}</dl></div>
          <p className="text-xs text-mute flex gap-1.5"><BrainCircuit className="size-3.5 shrink-0 mt-0.5" />HypeCoach is not available here. Fictional company for education only.</p>
        </Card>
        <Card className="space-y-6">
          <section><h2 className="font-bold mb-2">1. What exactly is being claimed?</h2><Radio name="claim" opts={g.claimChoices} value={f.claim} onChange={v => setF({ ...f, claim: v })} /></section>
          <section><h2 className="font-bold mb-2">2. Which information is relevant to the claim?</h2><Check k="info" opts={g.infoOptions} /></section>
          <section><h2 className="font-bold mb-2">3. Interpret the data</h2><div className="space-y-4">{g.interpretQuestions.map((q: any) => <div key={q.id}><p className="text-sm font-medium mb-2">{q.text}</p>
            <Radio name={q.id} opts={q.options.map((t: string, i: number) => ({ id: i, label: t }))} value={f.interpret[q.id]} onChange={v => setF({ ...f, interpret: { ...f.interpret, [q.id]: v } })} /></div>)}</div></section>
          <section><h2 className="font-bold mb-2">4. Which risks apply?</h2><Check k="risks" opts={g.riskOptions} /></section>
          <section><h2 className="font-bold mb-2">5. What important information is still missing?</h2><Check k="missing" opts={g.missingOptions} /></section>
          <section><h2 className="font-bold mb-2">6. Your conclusion</h2><Radio name="conclusion" opts={g.conclusions} value={f.conclusion} onChange={v => setF({ ...f, conclusion: v })} /></section>
          <section className="grid sm:grid-cols-2 gap-3">
            <label className="block"><span className="text-sm font-medium">Evidence that supports the claim</span><textarea className={cx(inputCls, 'mt-1 h-24')} value={f.support ?? ''} onChange={e => setF({ ...f, support: e.target.value })} maxLength={1500} /></label>
            <label className="block"><span className="text-sm font-medium">Evidence that contradicts it</span><textarea className={cx(inputCls, 'mt-1 h-24')} value={f.contradict ?? ''} onChange={e => setF({ ...f, contradict: e.target.value })} maxLength={1500} /></label>
            <label className="block sm:col-span-2"><span className="text-sm font-medium">Your reasoning (cite specific figures)</span><textarea className={cx(inputCls, 'mt-1 h-28')} value={f.reasoning ?? ''} onChange={e => setF({ ...f, reasoning: e.target.value })} maxLength={3000} placeholder="e.g. The P/E of 40 vs a sector median of 25 means…" /></label>
          </section>
          <ErrorBox error={err} />
          <div className="flex items-center justify-between gap-3"><span className="text-xs text-mute">{ready ? 'Ready to submit.' : 'Answer every section; write at least a sentence of reasoning.'}</span><Button variant="gold" disabled={!ready} loading={busy} onClick={submit}><Target className="size-4" />Submit for assessment</Button></div>
        </Card>
      </>}
      <Disclaimer />
    </div>
  );
}

function Results({ r }: { r: any }) {
  return (
    <Card className="space-y-4 border-gold/50 rise">
      <div className="flex items-center gap-4"><div className="text-5xl font-extrabold tabular">{r.total}<span className="text-xl text-mute">/100</span></div><div className="text-sm text-ink2">{r.note}</div></div>
      <div className="space-y-3">{r.criteria.map((c: any) => { const good = c.points / c.max >= 0.7; return (
        <div key={c.id} className="rounded-xl border border-line p-3">
          <div className="flex justify-between text-sm font-semibold"><span className="flex items-center gap-1.5">{good && <CheckCircle2 className="size-4 text-pos" />}{c.name}</span><span className="tabular">{c.points}/{c.max}</span></div>
          <Progress className="my-2" value={c.points / c.max * 100} tone={good ? 'pos' : c.points / c.max >= 0.4 ? 'warn' : 'neg'} />
          <p className="text-xs text-ink2">{good ? c.good : c.improve}</p>
        </div>); })}</div>
      <div className="flex flex-wrap gap-2"><Button variant="edu" to="/app/profile">See my profile</Button><Button variant="secondary" to="/app/plan">Study plan</Button></div>
    </Card>
  );
}
