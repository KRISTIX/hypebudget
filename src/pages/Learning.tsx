// My Financial Intelligence (profile), Study Plan, and the Learning Library.
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from 'recharts';
import { ArrowRight, Award, BookOpen, CalendarDays, CheckCircle2, Clock, GraduationCap, Lock, Map, PlayCircle, Sparkles, Target, TrendingUp, Trophy } from 'lucide-react';
import { post, useApi, eur, fmtDate } from '../api.ts';
import { useApp, Button, Card, Badge, ErrorBox, PageHeader, PageSkeleton, Empty, Label, Progress, Ring, cx, SKILL_STATUS, ACCESS_LABEL } from '../ui.tsx';
import { CheckoutModal } from './Money.tsx';

const tip = { contentStyle: { background: 'var(--elev)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)', fontSize: 12 }, labelStyle: { color: 'var(--ink2)' } };
const axis = { stroke: 'var(--mute)', fontSize: 11, tickLine: false, axisLine: false } as const;

// ===================== profile =====================
export function Profile() {
  const { data: p, error, reload } = useApi('/profile');
  const { data: plan } = useApi('/plan');
  const [skill, setSkill] = useState<string | null>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!p) return <PageSkeleton />;
  const assessed = p.skills.filter((s: any) => s.obs);
  if (!assessed.length) return (
    <div className="space-y-6">
      <PageHeader title="My Financial Intelligence" subtitle="Your skills, measured from your actual answers." />
      <Empty icon={GraduationCap} title="Your profile is empty for now" text="Complete your first analysis and knowledge check to discover your personalized learning profile." action={<Button to="/app/analyze">Analyze a TikTok</Button>} />
      <SkillGrid skills={p.skills} />
    </div>
  );
  const sel = skill ?? assessed[0].id;
  const radar = p.skills.map((s: any) => ({ skill: s.short, value: s.pct ?? 0, assessed: !!s.obs }));
  const hist = p.history.map((h: any, i: number) => ({ i: i + 1, label: h.label, type: h.type, score: h.score, at: fmtDate(h.at) }));
  const tl = (p.timeline[sel] ?? []).map((t: any, i: number) => ({ n: i + 1, pct: t.pct }));
  const selSkill = p.skills.find((s: any) => s.id === sel);
  return (
    <div className="space-y-6">
      <PageHeader title="My Financial Intelligence" eyebrow={<Badge tone="edu">Knowledge profile</Badge>} subtitle="Estimated from your actual answers — weighted by difficulty, with transfer questions counting most. Not a grade, and never inflated." />
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="flex items-center gap-5">
          <Ring value={p.overall} color="var(--edu)" size={96} stroke={9} sub="overall" />
          <div className="text-sm space-y-1"><div className="font-semibold">{p.assessedCount} of 12 skills assessed</div><div className="text-ink2">{p.observations} observations</div>
            {p.unassessed.length > 0 && <div className="text-xs text-mute">Unassessed skills are not treated as weaknesses.</div>}</div>
        </Card>
        <Card><Label className="mb-2">Needs practice</Label>{p.priorities.length ? <ul className="space-y-1.5 text-sm">{p.priorities.slice(0, 4).map((x: string) => <li key={x} className="flex gap-2"><Target className="size-4 text-warn shrink-0 mt-0.5" />{x}</li>)}</ul> : <p className="text-sm text-ink2">No assessed skill is below 65% right now.</p>}</Card>
        <Card><Label className="mb-2">Recent achievements</Label>{p.achievements.length ? <ul className="space-y-1.5 text-sm">{p.achievements.map((a: string) => <li key={a} className="flex gap-2"><Trophy className="size-4 text-gold shrink-0 mt-0.5" />{a}</li>)}</ul> : <p className="text-sm text-ink2">Achievements appear as you complete checks, sessions and challenges.</p>}</Card>
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-3">
          <h2 className="font-bold mb-1">Skill profile</h2><p className="text-xs text-mute mb-2">Unassessed skills sit at the centre — that means “no data yet”, not “weak”.</p>
          <div className="h-80" role="img" aria-label={`Radar chart of skill performance. ${assessed.map((s: any) => `${s.name} ${s.pct}%`).join(', ')}.`}>
            <ResponsiveContainer><RadarChart data={radar} outerRadius="72%"><PolarGrid stroke="var(--line)" /><PolarAngleAxis dataKey="skill" tick={{ fill: 'var(--ink2)', fontSize: 11 }} /><PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} /><Radar dataKey="value" stroke="var(--edu)" fill="var(--edu)" fillOpacity={0.3} /><Tooltip {...tip} formatter={(v: any, _n: any, x: any) => x.payload.assessed ? `${v}%` : 'Not assessed'} /></RadarChart></ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-2 space-y-4">
          <h2 className="font-bold">Independent vs assisted</h2>
          <p className="text-xs text-mute">“Assisted” means HypeCoach was used during that lesson. Independent performance is what counts toward proficiency.</p>
          {[['Independent', p.independentPct, p.independentObs, 'teal'], ['With HypeCoach', p.assistedPct, p.assistedObs, 'edu']].map(([l, v, n, t]: any) => (
            <div key={l}><div className="flex justify-between text-sm mb-1"><span>{l}</span><span className="tabular text-ink2">{v == null ? 'no data' : `${v}% · ${n} obs.`}</span></div><Progress value={v ?? 0} tone={t} /></div>))}
          <div className="pt-2 border-t border-line"><h3 className="font-semibold text-sm mb-1">Confidence calibration</h3>
            {p.calibration ? <div className="h-36"><ResponsiveContainer><BarChart data={p.calibration.map((c: any) => ({ ...c, level: c.level === 'very' ? 'Very sure' : c.level[0].toUpperCase() + c.level.slice(1) }))}><XAxis dataKey="level" {...axis} /><YAxis domain={[0, 100]} {...axis} width={28} /><Tooltip {...tip} formatter={(v: any, _n: any, x: any) => v == null ? 'no answers' : `${v}% correct (${x.payload.n} answers)`} /><Bar dataKey="accuracy" fill="var(--teal)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
              : <p className="text-xs text-ink2">Shown after at least 5 answers with a confidence rating. It compares how sure you felt with how often you were right.</p>}</div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-bold mb-3">Assessment score history</h2>
          {hist.length ? <div className="h-56"><ResponsiveContainer><LineChart data={hist}><CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="i" {...axis} /><YAxis domain={[0, 100]} {...axis} width={28} /><Tooltip {...tip} labelFormatter={(_l: any, x: any) => x?.[0] ? `${x[0].payload.type} · ${x[0].payload.at}` : ''} formatter={(v: any) => `${v}%`} /><Line dataKey="score" stroke="var(--lime)" strokeWidth={2.5} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-ink2">No completed assessments yet.</p>}
        </Card>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><h2 className="font-bold">Skill progress over time</h2>
            <select value={sel} onChange={e => setSkill(e.target.value)} className="rounded-lg border border-line bg-bg2 px-2 py-1 text-sm" aria-label="Choose skill">{assessed.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="h-48"><ResponsiveContainer><LineChart data={tl}><CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="n" {...axis} /><YAxis domain={[0, 100]} {...axis} width={28} /><Tooltip {...tip} labelFormatter={(l: any) => `After observation ${l}`} formatter={(v: any) => `${v}%`} /><Line dataKey="pct" stroke="var(--edu)" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div>
          <p className="text-xs text-mute mt-2">Running weighted performance for {selSkill?.name}. {tl.length < 3 ? 'Too few observations to show a trend.' : ''}</p>
        </Card>
      </div>

      {p.improved.length > 0 ? <Card className="border-pos/40"><h2 className="font-bold flex items-center gap-2 mb-2"><TrendingUp className="size-5 text-pos" />Measured improvement</h2>
        <ul className="text-sm space-y-1">{p.improved.map((x: any) => <li key={x.name}>{x.name}: <b>{x.from}%</b> on your first answers → <b>{x.to}%</b> on your most recent answers</li>)}</ul></Card>
        : <p className="text-sm text-ink2">No measurable improvement yet. Improvement is shown only when your recent answers on a skill are clearly better than your first ones (at least 3 observations).</p>}

      <SkillGrid skills={p.skills} />

      <Card><h2 className="font-bold mb-3">Completed assessments & sessions</h2>
        {p.history.length ? <ul className="divide-y divide-line">{[...p.history].reverse().map((h: any, i: number) => (
          <li key={i} className="py-2.5 flex flex-wrap items-center gap-2 justify-between text-sm"><div><Badge tone={h.type.includes('Challenge') ? 'gold' : h.type.includes('Lesson') ? 'edu' : 'teal'}>{h.type}</Badge> <span className="ml-1">{h.label}</span>{!h.independent && <Badge tone="edu" className="ml-2">with HypeCoach</Badge>}</div>
            <div className="flex items-center gap-3"><span className="tabular font-semibold">{h.score}%</span><span className="text-xs text-mute">{fmtDate(h.at)}</span>{h.link && <Link to={h.link} className="text-teal text-xs hover:underline">Open</Link>}</div></li>))}</ul> : <p className="text-sm text-ink2">Nothing yet.</p>}
      </Card>
      {plan?.plan && <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-edu/40"><div><Label>Current study plan</Label><div className="font-bold mt-1">{plan.plan.title}</div><div className="text-sm text-ink2">{plan.completedCount} of {plan.sessions.length} sessions completed</div></div><Button variant="edu" to="/app/plan">Open study plan <ArrowRight className="size-4" /></Button></Card>}
    </div>
  );
}

function SkillGrid({ skills }: { skills: any[] }) {
  return (
    <section><h2 className="text-xl font-bold mb-3">All 12 skills</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{skills.map(s => (
        <Card key={s.id} className="p-4">
          <div className="flex justify-between gap-2 items-start"><div className="font-semibold text-sm">{s.name}</div><Badge tone={SKILL_STATUS[s.status].tone}>{SKILL_STATUS[s.status].label}</Badge></div>
          <p className="text-xs text-ink2 mt-1 line-clamp-2">{s.description}</p>
          {s.obs ? <><Progress className="mt-3" value={s.pct} tone={s.pct >= 65 ? 'pos' : s.pct >= 40 ? 'warn' : 'neg'} /><div className="flex justify-between text-xs text-mute mt-1.5"><span className="tabular">{s.pct}% · {s.obs} obs.</span>{s.limited && <span className="text-warn">Limited evidence</span>}</div></>
            : <div className="text-xs text-mute mt-3">Not yet assessed — no data, not a weakness.</div>}
        </Card>))}</div>
      <p className="text-xs text-mute mt-3">Statuses: Foundation (&lt;40%), Developing (40–64%), Practicing (65–84%), Demonstrated proficiency (85%+, at least 4 observations and a correct transfer answer). <Link to="/help#methodology" className="text-teal hover:underline">How scoring works</Link></p>
    </section>
  );
}

// ===================== study plan =====================
const KIND: Record<string, [string, string]> = { targeted: ['Targeted', 'edu'], prerequisite: ['Prerequisite', 'warn'], exploration: ['Optional exploration', 'mute'], challenge: ['Independent challenge', 'gold'], skipped: ['Skipped', 'mute'] };
export function Plan() {
  const { toast } = useApp();
  const { data: d, error, reload, setData } = useApi('/plan');
  const [busy, setBusy] = useState<number | null>(null);
  const [buy, setBuy] = useState<any>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d) return <PageSkeleton />;
  const regen = async (duration: number) => { setBusy(duration); try { setData(await post('/plan', { duration })); toast('Study plan updated. Purchased sessions stay yours.'); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(null); } };
  if (!d.plan) return (
    <div className="space-y-6"><PageHeader title="Your Study Plan" />
      <Empty icon={Map} title="No study plan yet" text="Your plan is generated from your knowledge check answers. Complete a check (after an analysis, or the onboarding diagnostic) — or start with a plan based on your interests." action={<div className="flex flex-wrap gap-2 justify-center"><Button to="/app/analyze">Analyze a TikTok</Button><Button variant="secondary" onClick={() => regen(14)} loading={busy === 14}>Create a plan from my interests</Button></div>} />
    </div>);
  const learn = d.subscription === 'plan_learn';
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={<Badge tone="edu">Free study plan overview</Badge>} title={d.plan.title} subtitle={d.plan.reason}
        actions={<div className="flex gap-1 rounded-xl border border-line p-1" role="group" aria-label="Plan length">{[7, 14, 30].map(n => <button key={n} onClick={() => n !== d.plan.duration && regen(n)} disabled={busy != null} className={cx('px-3 py-1.5 rounded-lg text-sm', n === d.plan.duration ? 'bg-edu/20 text-ink font-semibold' : 'text-ink2 hover:text-ink')}>{busy === n ? '…' : `${n} days`}</button>)}</div>} />
      <div className="grid sm:grid-cols-4 gap-4">
        <Card><Label>Progress</Label><div className="text-2xl font-bold tabular mt-1">{d.progressPct}%</div><Progress className="mt-2" value={d.progressPct} tone="edu" /></Card>
        <Card><Label>Sessions</Label><div className="text-2xl font-bold tabular mt-1">{d.completedCount}/{d.sessions.length}</div></Card>
        <Card><Label>Total time</Label><div className="text-2xl font-bold tabular mt-1">{d.totalMinutes} min</div></Card>
        <Card><Label>Basis</Label><div className="text-sm font-semibold mt-2">{d.plan.basis === 'assessment' ? 'Your assessment answers' : 'Your stated interests'}</div><div className="text-xs text-mute">Created {fmtDate(d.plan.createdAt)}</div></Card>
      </div>
      {!learn && <Card className="border-edu/50 bg-gradient-to-r from-edu/10 to-transparent flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div><div className="font-bold flex items-center gap-2"><Sparkles className="size-4 text-edu" />Unlock your complete personalized study plan</div>
          <p className="text-sm text-ink2 mt-1">{d.introClaimed ? 'Your free first session is used.' : 'Your first session is free.'} Research + Learn ({eur(d.learnPrice)}/month) includes every session in your active plan, contextual HypeCoach tutoring and 600 HC monthly. Or buy single sessions for {eur(d.price)} — they stay yours permanently.</p></div>
        <Button variant="edu" to="/app/billing" className="shrink-0">See Research + Learn</Button></Card>}
      <ol className="space-y-3">
        {d.sessions.map((s: any, i: number) => {
          const acc = ACCESS_LABEL[s.access] ?? ACCESS_LABEL.locked; const k = KIND[s.planKind] ?? KIND.targeted;
          const href = s.kind === 'challenge' ? '/app/challenge' : `/app/lessons/${s.lessonId}`;
          return (
            <li key={s.id}><Card className={cx('p-4 sm:p-5', s.skipped && 'opacity-70', d.nextSession?.id === s.id && 'border-edu/60 ring-1 ring-edu/30')}>
              <div className="flex flex-col md:flex-row md:items-start gap-4">
                <div className={cx('size-10 rounded-xl grid place-items-center font-bold shrink-0', s.completed ? 'bg-pos/15 text-pos' : 'bg-elev text-ink2')}>{s.completed ? <CheckCircle2 className="size-5" /> : i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap gap-1.5 mb-1.5"><Badge tone="mute"><CalendarDays className="size-3" />Day {s.day}</Badge><Badge tone={k[1]}>{k[0]}</Badge><Badge tone={acc.tone}>{s.completed && !s.allowed ? 'Completed' : acc.label}</Badge><Badge tone="mute"><Clock className="size-3" />{s.minutes} min</Badge><Badge tone="mute">{s.difficulty}</Badge></div>
                  <h3 className="font-bold">{s.title}</h3>
                  <p className="text-sm text-ink2 mt-0.5">{s.objective}</p>
                  <p className="text-xs text-mute mt-2"><b className="text-ink2">Why this session:</b> {s.reason}</p>
                  <div className="text-xs text-mute mt-1">Skills: {s.skills.join(', ')}</div>
                  {s.started && !s.completed && <Progress className="mt-2 max-w-xs" value={s.completion} tone="edu" />}
                  {s.result?.score != null && <div className="text-xs mt-2 text-ink2">Session result: <b>{s.result.score}%</b></div>}
                </div>
                <div className="flex md:flex-col gap-2 shrink-0">
                  {s.allowed ? <Button variant={s.completed ? 'secondary' : 'edu'} to={href}>{s.completed ? 'Review' : s.started ? 'Continue' : s.access === 'free_eligible' ? 'Start free session' : 'Start'}<PlayCircle className="size-4" /></Button>
                    : <><Button variant="gold" onClick={() => setBuy(s)}><Lock className="size-4" />Buy {eur(d.price)}</Button><Button variant="ghost" size="sm" to={href}>Preview</Button></>}
                </div>
              </div>
            </Card></li>);
        })}
      </ol>
      <p className="text-xs text-mute">Your plan adapts after each session: strong results skip repetition; difficulty adds a prerequisite. Regenerating never removes sessions you own.</p>
      <CheckoutModal productId={buy ? 'session_single' : null} sessionId={buy?.lessonId} sessionTitle={buy?.title} onClose={() => { setBuy(null); reload(); }} />
    </div>
  );
}

// ===================== library =====================
export function Learn() {
  const { data: d, error, reload } = useApi('/library');
  const loc = useLocation();
  const [area, setArea] = useState('All');
  useEffect(() => { if (d && loc.hash) setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150); }, [d, loc.hash]);
  const areas = useMemo(() => d ? ['All', ...new Set<string>(d.topics.map((t: any) => t.area))] : [], [d]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d) return <PageSkeleton />;
  const skillName = (id: string) => d.skills.find((s: any) => s.id === id)?.name ?? id;
  const topics = d.topics.filter((t: any) => area === 'All' || t.area === area);
  return (
    <div className="space-y-8">
      <PageHeader title="Learning Library" subtitle="Every topic HypeBudget teaches, how the skills build on each other, and all interactive sessions." actions={<Button variant="edu" to="/app/plan">My study plan</Button>} />
      <section><h2 className="text-xl font-bold mb-3 flex items-center gap-2"><Map className="size-5 text-edu" />Skill map</h2>
        <p className="text-sm text-ink2 mb-3">Arrows show prerequisites: weaker results in a prerequisite are addressed first.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{d.skills.map((s: any) => (
          <Card key={s.id} className="p-4"><div className="flex justify-between gap-2"><span className="font-semibold text-sm">{s.name}</span>{s.pct != null && <span className="text-xs tabular text-ink2">{s.pct}%</span>}</div>
            <Badge tone={SKILL_STATUS[s.status].tone} className="mt-2">{SKILL_STATUS[s.status].label}</Badge>
            {s.prereqs.length > 0 && <div className="text-xs text-mute mt-2">Builds on: {s.prereqs.map(skillName).join(', ')}</div>}</Card>))}</div>
      </section>
      <section><h2 className="text-xl font-bold mb-3 flex items-center gap-2"><PlayCircle className="size-5 text-edu" />Interactive sessions</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">{d.sessions.map((s: any) => { const acc = ACCESS_LABEL[s.access] ?? ACCESS_LABEL.locked; return (
          <Card key={s.id} className="flex flex-col p-5">
            <div className="flex flex-wrap gap-1.5 mb-2"><Badge tone={s.kind === 'challenge' ? 'gold' : 'edu'}>{s.kind === 'challenge' ? 'No-AI Challenge' : s.difficulty}</Badge><Badge tone={acc.tone}>{s.completed && !s.allowed ? 'Completed' : acc.label}</Badge></div>
            <h3 className="font-bold">{s.title}</h3><p className="text-sm text-ink2 mt-1 flex-1">{s.description}</p>
            <div className="flex items-center justify-between mt-4"><span className="text-xs text-mute flex items-center gap-1"><Clock className="size-3.5" />{s.minutes} min{s.completed && ' · done'}</span>
              <Button size="sm" variant={s.allowed ? 'edu' : 'secondary'} to={s.kind === 'challenge' ? '/app/challenge' : `/app/lessons/${s.id}`}>{s.allowed ? (s.completed ? 'Review' : 'Open') : 'Preview'}</Button></div>
          </Card>); })}</div>
      </section>
      <section><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3"><h2 className="text-xl font-bold flex items-center gap-2"><BookOpen className="size-5 text-teal" />Topics</h2>
        <div className="flex flex-wrap gap-1.5">{areas.map(a => <button key={a} onClick={() => setArea(a)} className={cx('px-3 py-1 rounded-full text-xs border', area === a ? 'border-teal bg-teal/10 text-ink' : 'border-line text-ink2')}>{a}</button>)}</div></div>
        <div className="grid md:grid-cols-2 gap-3">{topics.map((t: any) => (
          <Card key={t.id} id={t.id} className={cx('p-5 scroll-mt-24', loc.hash === `#${t.id}` && 'ring-2 ring-teal/50')}>
            <div className="flex flex-wrap gap-1.5 mb-2"><Badge tone="teal">{t.area}</Badge><Badge tone="mute">{skillName(t.skill)}</Badge></div>
            <h3 className="font-bold">{t.title}</h3><p className="text-sm text-ink2 mt-1">{t.summary}</p>
            {t.example && <p className="text-xs text-mute mt-2 border-l-2 border-line pl-3">{t.example}</p>}
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
              {t.prereqs?.length > 0 && <span className="text-mute">Learn first: {t.prereqs.map((p: string) => <a key={p} href={`#${p}`} className="text-teal hover:underline mr-1">{d.topics.find((x: any) => x.id === p)?.title ?? p}</a>)}</span>}
              {t.session && <Link to={`/app/lessons/${t.session}`} className="text-edu hover:underline inline-flex items-center gap-1"><GraduationCap className="size-3.5" />Interactive session</Link>}
            </div>
          </Card>))}</div>
      </section>
      <p className="text-xs text-mute flex gap-1.5"><Award className="size-3.5 shrink-0 mt-0.5" />Educational content only — not financial advice.</p>
    </div>
  );
}
