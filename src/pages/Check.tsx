// Knowledge checks: answer one question at a time (answers graded on the server), then a detailed results page.
import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowRight, Brain, Check, CheckCircle2, ChevronDown, Clock, Info, Lock, Sparkles, XCircle } from 'lucide-react';
import { api, post, useApi } from '../api.ts';
import { Button, Card, Badge, ErrorBox, PageHeader, PageSkeleton, Progress, Ring, ConfidencePicker, cx, useApp, Disclaimer, Label } from '../ui.tsx';

const LEVEL = { 1: { label: 'Understand', tone: 'teal' }, 2: { label: 'Apply', tone: 'gold' }, 3: { label: 'Transfer', tone: 'edu' } } as Record<number, { label: string; tone: string }>;

export function CheckRunner({ checkId, onDone }: { checkId: string; onDone: (r: any) => void }) {
  const [check, setCheck] = useState<any>(null);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [conf, setConf] = useState<string | null>(null);
  const [err, setErr] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [start] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    api(`/checks/${checkId}`).then(c => { const first = c.questions.findIndex((q: any) => !c.answers[q.id]); setCheck(c); setI(first === -1 ? c.questions.length : first); }).catch(setErr);
  }, [checkId]);
  if (err && !check) return <ErrorBox error={err} />;
  if (!check) return <PageSkeleton />;
  const qs = check.questions; const q = qs[i]; const done = i >= qs.length;
  const submit = async () => {
    if (!pick) return;
    setBusy(true); setErr(null);
    try { await post(`/checks/${checkId}/answer`, { questionId: q.id, answer: pick, confidence: conf }); setPick(null); setConf(null); setI(i + 1); }
    catch (e: any) { if (e.status === 409) { setPick(null); setI(i + 1); } else setErr(e); } finally { setBusy(false); }
  };
  const finish = async () => { setBusy(true); try { onDone(await post(`/checks/${checkId}/complete`)); } catch (e) { setErr(e); setBusy(false); } };
  const secs = Math.floor((now - start) / 1000);
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between text-sm text-ink2 mb-2">
        <span>{done ? 'All answered' : `Question ${i + 1} of ${qs.length}`}</span>
        <span className="flex items-center gap-1.5 tabular"><Clock className="size-3.5" />{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>
      </div>
      <Progress value={(i / qs.length) * 100} tone="edu" className="mb-6" />
      {!done ? (
        <Card className="p-6 rise" key={q.id}>
          <div className="flex flex-wrap gap-2 mb-4"><Badge tone={LEVEL[q.level].tone}>{LEVEL[q.level].label}</Badge>{q.skills.map((s: string) => <Badge key={s}>{s}</Badge>)}</div>
          <h2 className="text-lg font-semibold leading-snug">{q.text}</h2>
          <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Answer options">
            {q.options.map((o: any) => (
              <button key={o.id} role="radio" aria-checked={pick === o.id} onClick={() => setPick(o.id)}
                className={cx('w-full text-left flex gap-3 items-start rounded-xl border px-4 py-3 transition-colors', pick === o.id ? 'border-edu bg-edu/10' : 'border-line hover:border-mute')}>
                <span className={cx('size-6 shrink-0 rounded-lg grid place-items-center text-xs font-bold', pick === o.id ? 'bg-edu text-white' : 'bg-elev text-ink2')}>{o.id}</span>
                <span className="text-sm pt-0.5">{o.text}</span>
              </button>
            ))}
          </div>
          <div className="mt-6"><Label className="mb-2">How confident are you? <span className="normal-case font-normal">(optional)</span></Label><ConfidencePicker value={conf} onChange={setConf} /></div>
          <ErrorBox error={err} />
          <div className="flex justify-between items-center mt-6 gap-3">
            <span className="text-xs text-mute flex items-center gap-1.5"><Lock className="size-3.5" />HypeCoach is paused during independent assessments.</span>
            <Button onClick={submit} disabled={!pick} loading={busy}>{i === qs.length - 1 ? 'Submit last answer' : 'Submit answer'}<ArrowRight className="size-4" /></Button>
          </div>
        </Card>
      ) : (
        <Card className="p-8 text-center rise">
          <CheckCircle2 className="size-12 text-limeink mx-auto mb-4" />
          <h2 className="text-xl font-bold">All {qs.length} answers submitted</h2>
          <p className="text-ink2 mt-2 text-sm">Your answers are scored on the server. You'll see explanations for every question, and your knowledge profile and study plan will update.</p>
          <ErrorBox error={err} />
          <Button size="lg" className="mt-6" onClick={finish} loading={busy}>See my results</Button>
        </Card>
      )}
    </div>
  );
}

export function CheckPage() {
  const { id } = useParams(); const nav = useNavigate(); const { refresh } = useApp();
  const { data } = useApi(`/checks/${id}`);
  useEffect(() => { if (data?.status === 'completed') nav(`/app/checks/${id}/results`, { replace: true }); }, [data]);
  return (
    <div>
      <PageHeader eyebrow="Free knowledge check" title={data?.asset ? `What did you learn about ${data.asset}?` : data?.context === 'diagnostic' ? 'Initial knowledge assessment' : 'Knowledge check'}
        subtitle="Answer on your own — this measures your understanding, not the AI's. There's no penalty for being wrong: mistakes are how we find what to teach you next." />
      <CheckRunner checkId={id!} onDone={() => { refresh(); nav(`/app/checks/${id}/results`); }} />
    </div>
  );
}

export function CheckResults() {
  const { id } = useParams();
  const { data: r, error, reload } = useApi(`/checks/${id}/results`);
  const [open, setOpen] = useState<string | null>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!r) return <PageSkeleton />;
  const mins = r.timeSpentMs != null ? Math.max(1, Math.round(r.timeSpentMs / 60000)) : null;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Knowledge check results" title={r.score >= 80 ? 'Strong work.' : r.score >= 50 ? 'Good foundation — and a clear next step.' : 'Now we know exactly what to learn next.'} subtitle={r.encouragement} />
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="flex items-center gap-5"><Ring value={r.score} size={92} color="var(--edu)" sub="score" /><div><div className="text-2xl font-bold tabular">{r.correct} / {r.total}</div><div className="text-sm text-ink2">correct answers</div>{mins && <div className="text-xs text-mute mt-1">≈ {mins} min</div>}</div></Card>
        <Card><Label className="mb-3">Skills you demonstrated</Label>{r.strong.length ? <div className="flex flex-wrap gap-2">{r.strong.map((s: string) => <Badge key={s} tone="pos"><Check className="size-3" />{s}</Badge>)}</div> : <p className="text-sm text-ink2">Not yet — that's what the plan is for.</p>}</Card>
        <Card><Label className="mb-3">Skills to improve</Label>{r.improve.length ? <div className="flex flex-wrap gap-2">{r.improve.map((s: string) => <Badge key={s} tone="warn">{s}</Badge>)}</div> : <p className="text-sm text-ink2">Nothing flagged in this check.</p>}</Card>
      </div>
      {r.confidence.note && <div className="rounded-2xl border border-edu/40 bg-edu/10 p-4 text-sm flex gap-3"><Brain className="size-5 text-edu shrink-0" /><div><b>Confidence check.</b> {r.confidence.note}</div></div>}
      {r.nextActivity && (
        <Card className="border-lime/40 bg-gradient-to-br from-lime/8 to-transparent flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex gap-3"><Sparkles className="size-6 text-limeink shrink-0" /><div><div className="font-bold">Your personalized study plan is ready</div><div className="text-sm text-ink2">Recommended first session: <b className="text-ink">{r.nextActivity.title}</b>{r.nextActivity.access === 'free_eligible' && ' — free'}</div></div></div>
          <div className="flex gap-2"><Button variant="secondary" to="/app/plan">View study plan</Button><Button to={`/app/lessons/${r.nextActivity.lessonId}`}>{r.nextActivity.access === 'free_eligible' ? 'Start free session' : 'Open session'}</Button></div>
        </Card>
      )}
      <div>
        <h2 className="text-lg font-bold mb-3">Question review</h2>
        <div className="space-y-2.5">
          {r.items.map((it: any, k: number) => (
            <Card key={it.id} className="p-0 overflow-hidden">
              <button onClick={() => setOpen(open === it.id ? null : it.id)} className="w-full flex items-start gap-3 p-4 text-left" aria-expanded={open === it.id}>
                {it.correct ? <CheckCircle2 className="size-5 text-pos shrink-0" /> : <XCircle className="size-5 text-neg shrink-0" />}
                <div className="flex-1"><div className="text-sm font-medium">{k + 1}. {it.text}</div><div className="text-xs text-mute mt-1">{it.concept} · {LEVEL[it.level].label}{it.confidence && ` · you felt: ${it.confidence}`}</div></div>
                <ChevronDown className={cx('size-4 text-mute transition-transform', open === it.id && 'rotate-180')} />
              </button>
              {open === it.id && (
                <div className="px-4 pb-4 space-y-3 border-t border-line pt-4">
                  {it.options.map((o: any) => <div key={o.id} className={cx('text-sm rounded-lg px-3 py-2 border', o.id === it.correctAnswer ? 'border-pos/50 bg-pos/10' : o.id === it.yourAnswer ? 'border-neg/50 bg-neg/10' : 'border-transparent text-ink2')}>
                    <b className="mr-2">{o.id}</b>{o.text}{o.id === it.yourAnswer && <span className="text-xs ml-2 text-mute">(your answer)</span>}</div>)}
                  <p className="text-sm"><b>Why: </b>{it.explanation}</p>
                  <p className="text-sm text-limeink flex gap-2"><Info className="size-4 shrink-0 mt-0.5" />{it.takeaway}</p>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {r.caseId && <Button variant="secondary" to={`/app/cases/${r.caseId}`}>Back to research report</Button>}
        <Button variant="secondary" to="/app/profile">See my knowledge profile</Button>
      </div>
      <p className="text-xs text-mute">One knowledge check is limited evidence. Your profile becomes more reliable across several checks, sessions and transfer questions. <Link to="/help#methodology" className="text-teal hover:underline">How scoring works</Link></p>
      <Disclaimer />
    </div>
  );
}
