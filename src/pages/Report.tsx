// Research report: verdict, dimensions, per-module explanations with charts, bull/bear cases, sources and the free knowledge check.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { AlertTriangle, ArrowRight, BookOpen, Check, ChevronDown, CircleHelp, FileText, Info, Plus, Printer, Scale, Sparkles, Table2, Target, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { post, useApi, fmtDate } from '../api.ts';
import { Button, Card, Badge, HC, ErrorBox, PageHeader, PageSkeleton, cx, DIM_TONE, Label, DemoTag, Disclaimer, useApp } from '../ui.tsx';
import Coach from '../Coach.tsx';

const VERDICT_TONE: Record<string, string> = { A: 'pos', B: 'teal', C: 'neg', D: 'neg', E: 'warn' };
const KIND: Record<string, [string, string]> = { fact: ['Fact', 'teal'], assumption: ['Assumption', 'edu'], unknown: ['Unknown', 'warn'], opinion: ['Opinion', 'edu'] };
const SERIES = ['var(--teal)', 'var(--edu)', 'var(--gold)', 'var(--warn)'];
const CLAIM_STATUS: Record<string, string> = { Verified: 'pos', 'Partially supported': 'warn', Unsupported: 'neg', Contradicted: 'neg', 'Not verifiable': 'warn', 'Persuasion technique': 'neg', 'Cannot be verified': 'warn', 'Needs evidence': 'warn', 'Not a factual claim': 'mute' };

function Chart({ c }: { c: any }) {
  const [table, setTable] = useState(false);
  const axis = { stroke: 'var(--mute)', fontSize: 12, tickLine: false, axisLine: false };
  const tip = { contentStyle: { background: 'var(--elev)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }, cursor: { fill: 'var(--elev)', opacity: 0.4 } };
  const keys: string[] = c.series ?? ['value'];
  return (
    <figure className="rounded-xl border border-line bg-bg2 p-4">
      <div className="flex justify-between items-start gap-2 mb-3"><figcaption className="text-sm font-semibold">{c.title}</figcaption>
        <button onClick={() => setTable(t => !t)} className="text-xs text-teal flex items-center gap-1 shrink-0" aria-pressed={table}><Table2 className="size-3.5" />{table ? 'Chart' : 'Data table'}</button></div>
      {table ? <table className="w-full text-sm"><tbody>{c.data.map((d: any, i: number) => <tr key={i} className="border-b border-line/50"><td className="py-1.5">{d[c.xKey ?? 'name']}</td>{keys.map(k => <td key={k} className="py-1.5 text-right tabular">{d[k]}{c.unit && c.unit !== '€' ? c.unit : ''}</td>)}</tr>)}</tbody></table> :
        <div className="h-56" role="img" aria-label={c.alt}>
          <ResponsiveContainer width="100%" height="100%">
            {c.type === 'pie' ? (
              <PieChart><Pie data={c.data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>{c.data.map((_: any, i: number) => <Cell key={i} fill={SERIES[i % SERIES.length]} stroke="none" />)}</Pie><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart>
            ) : c.type === 'line' ? (
              <LineChart data={c.data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey={c.xKey} {...axis} /><YAxis {...axis} width={40} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
                {keys.map((k, i) => <Line key={k} type="monotone" dataKey={k} stroke={SERIES[i]} strokeWidth={2.5} dot={{ r: 4 }} />)}</LineChart>
            ) : (
              <BarChart data={c.data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey={c.xKey} {...axis} interval={0} tick={{ fontSize: 11 }} /><YAxis {...axis} width={40} /><Tooltip {...tip} />{keys.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
                {c.refLine != null && <ReferenceLine y={c.refLine} stroke="var(--gold)" strokeDasharray="5 4" />}
                {keys.map((k, i) => <Bar key={k} dataKey={k} fill={SERIES[i]} radius={[6, 6, 0, 0]} maxBarSize={48} />)}</BarChart>
            )}
          </ResponsiveContainer>
        </div>}
      {c.note && <p className="text-xs text-mute mt-2">{c.note}</p>}
    </figure>
  );
}

function Metric({ m }: { m: any }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-bg2">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between gap-3 p-3 text-left" aria-expanded={open}>
        <div><div className="text-xs text-mute">{m.name} · {m.period}</div><div className="text-lg font-bold tabular">{m.unit === '€' || m.unit === '€M' ? `€${m.value}${m.unit === '€M' ? 'M' : ''}` : `${m.value}${m.unit ?? ''}`}</div></div>
        <ChevronDown className={cx('size-4 text-mute transition-transform', open && 'rotate-180')} />
      </button>
      {open && <dl className="px-3 pb-3 space-y-1.5 text-xs border-t border-line pt-3">
        {[['How it was calculated', m.method], ['What it means', m.meaning], ['Why it matters', m.why], ['How it relates to the claim', m.claim], ['What it can tell you', m.can], ['What it cannot tell you', m.cannot]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-mute">{k}</dt><dd className="text-ink2">{v}</dd></div>)}
        <div className="text-mute pt-1">Source: {m.source}</div>
      </dl>}
    </div>
  );
}

function ModuleSection({ m, sources }: { m: any; sources: any[] }) {
  const r = m.report;
  const [open, setOpen] = useState(true);
  return (
    <Card className="p-0 overflow-hidden" id={`m-${m.id}`}>
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-start justify-between gap-3 p-5 text-left" aria-expanded={open}>
        <div><div className="flex items-center gap-2 flex-wrap"><h3 className="text-lg font-bold">{r.title}</h3>{Object.entries(r.status).map(([d, s]: any) => <Badge key={d} tone={DIM_TONE[s]}>{s.replace('_', ' ')}</Badge>)}</div>
          <p className="text-sm text-ink2 mt-1.5">{r.summary}</p></div>
        <ChevronDown className={cx('size-5 text-mute shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="px-5 pb-5 space-y-5">
        {r.metrics?.length > 0 && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">{r.metrics.map((x: any) => <Metric key={x.name} m={x} />)}</div>}
        {r.charts?.length > 0 && <div className="grid lg:grid-cols-2 gap-3">{r.charts.map((c: any) => <Chart key={c.title} c={c} />)}</div>}
        {r.claims?.length > 0 && <div className="space-y-2"><Label>Claims in the video</Label>{r.claims.map((c: any, i: number) => (
          <div key={i} className="rounded-xl border border-line p-3 text-sm"><div className="flex flex-wrap gap-2 mb-1.5">{c.typeLabel && <Badge>{c.typeLabel}</Badge>}{c.status && <Badge tone={CLAIM_STATUS[c.status] ?? 'warn'}>{c.status}</Badge>}</div><p className="font-medium">“{c.text}”</p>{c.note && <p className="text-ink2 text-xs mt-1">{c.note}</p>}</div>))}</div>}
        {r.findings?.map((f: any) => <div key={f.title}><Label className="mb-2">{f.title}</Label><ul className="space-y-1.5">{f.items.map((it: any, i: number) => <li key={i} className="flex gap-2 text-sm"><Badge tone={KIND[it.kind]?.[1]} className="shrink-0 h-fit">{KIND[it.kind]?.[0] ?? it.kind}</Badge><span className="text-ink2">{it.text}</span></li>)}</ul></div>)}
        {r.table && <div className="overflow-x-auto"><Label className="mb-2">{r.table.title}</Label><table className="w-full text-sm min-w-[520px]"><thead><tr className="text-left text-xs text-mute border-b border-line">{r.table.columns.map((c: string) => <th key={c} className="py-2 pr-3 font-semibold">{c}</th>)}</tr></thead>
          <tbody>{r.table.rows.map((row: any[], i: number) => <tr key={i} className={cx('border-b border-line/50', i === 0 && 'font-semibold')}>{row.map((v, j) => <td key={j} className="py-2 pr-3 tabular">{v}</td>)}</tr>)}</tbody></table></div>}
        {r.riskList?.length > 0 && <div><Label className="mb-2">Risks</Label><div className="grid sm:grid-cols-2 gap-2">{r.riskList.map((x: any) => <div key={x.name} className="rounded-xl border border-line p-3 text-sm"><div className="flex justify-between gap-2"><b>{x.name}</b><Badge tone={x.level === 'high' ? 'neg' : x.level === 'medium' ? 'warn' : 'mute'}>{x.level}</Badge></div><p className="text-ink2 text-xs mt-1">{x.text}</p></div>)}</div></div>}
        {r.biasSignals?.length > 0 && <div><Label className="mb-2">Persuasion & bias signals</Label><div className="space-y-2">{r.biasSignals.map((x: any) => <div key={x.name} className="rounded-xl border border-line p-3 text-sm"><b>{x.name}</b>{x.quote && <p className="text-ink2 text-xs mt-1">“{x.quote}”</p>}<p className="text-xs mt-1">{x.text}</p></div>)}</div></div>}
        {r.scenarios?.length > 0 && <div className="overflow-x-auto"><div className="flex items-center gap-2 mb-2"><Label>Scenarios</Label><Badge tone="warn">Hypothetical — not forecasts</Badge></div>
          <table className="w-full text-sm min-w-[620px]"><thead><tr className="text-left text-xs text-mute border-b border-line"><th className="py-2 pr-3">Scenario</th><th className="py-2 pr-3">Growth / yr</th><th className="py-2 pr-3">Net margin</th><th className="py-2 pr-3">Multiple</th><th className="py-2 pr-3">Net profit (€M)</th><th className="py-2 pr-3">Price (€)</th><th className="py-2">vs today</th></tr></thead>
            <tbody>{r.scenarios.map((s: any) => <tr key={s.name} className="border-b border-line/50"><td className="py-2 pr-3 font-semibold">{s.name}</td><td className="py-2 pr-3 tabular">{s.growth}%</td><td className="py-2 pr-3 tabular">{s.margin}%</td><td className="py-2 pr-3 tabular">{s.pe ? `P/E ${s.pe}` : `P/S ${s.ps}`}</td><td className="py-2 pr-3 tabular">{s.netProfit}</td><td className="py-2 pr-3 tabular">{s.price}</td><td className={cx('py-2 tabular', s.change < 0 ? 'text-neg' : 'text-ink')}>{s.change > 0 ? '+' : ''}{s.change}%</td></tr>)}</tbody></table>
          <div className="text-xs text-mute mt-2 space-y-1">{r.scenarios.map((s: any) => <p key={s.name}><b>{s.name}:</b> {s.note}</p>)}</div></div>}
        {r.reasoning && <div className="rounded-xl bg-elev p-3 text-sm"><b>Why this rating: </b><span className="text-ink2">{r.reasoning}</span></div>}
        {r.takeaway && <p className="text-sm text-limeink flex gap-2"><Sparkles className="size-4 shrink-0 mt-0.5" />{r.takeaway}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
          <span>Generated {fmtDate(m.generatedAt, true)}</span><span>Data: {m.dataTimestamp}</span><span>{m.credits} HC</span>
          <span>Sources: {r.sources.map((s: string) => sources.find(x => x.id === s)?.title ?? s).join('; ')}</span>
        </div>
        {r.limitations?.length > 0 && <p className="text-xs text-warn flex gap-1.5"><Info className="size-3.5 shrink-0 mt-0.5" />{r.limitations.join(' ')}</p>}
      </div>}
    </Card>
  );
}

export default function Report() {
  const { id } = useParams(); const nav = useNavigate(); const { toast } = useApp();
  const { data: r, error, reload } = useApi(`/cases/${id}/report`);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!r) return <PageSkeleton />;
  if (!r.modules.length) return <Card><div className="text-center py-10 space-y-3"><h1 className="text-xl font-bold">No analyses unlocked yet</h1><p className="text-ink2 text-sm">Choose research modules to build your report.</p><Button to={`/app/cases/${id}/research`}>Choose research</Button></div></Card>;
  const v = r.verdict;
  const startCheck = async () => { setBusy(true); try { const c = await post(`/cases/${id}/check`); nav(`/app/checks/${c.checkId}`); } catch (e: any) { toast(e.message, 'err'); setBusy(false); } };
  const checkDone = r.check?.status === 'completed' && !r.check.newModulesSinceCheck.length;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={<span className="flex items-center gap-2">Research report · {fmtDate(r.createdAt)} {r.groupId && <Badge tone="teal"><Users className="size-3" />Group research</Badge>}</span>}
        title={<span className="flex items-center gap-3 flex-wrap">{r.asset.name}{r.asset.ticker && <span className="text-lg text-mute font-semibold">{r.asset.ticker}</span>}{r.asset.isDemo && <DemoTag />}</span>}
        actions={<div className="flex gap-2" data-print-hide><Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />Export</Button><Button variant="secondary" to={`/app/cases/${id}/research`}><Plus className="size-4" />Add research</Button></div>} />

      {/* knowledge check CTA */}
      <Card className={cx('flex flex-col sm:flex-row sm:items-center justify-between gap-4', checkDone ? '' : 'border-edu/50 bg-gradient-to-br from-edu/12 to-transparent')} data-print-hide>
        <div className="flex gap-3"><Target className="size-6 text-edu shrink-0" />
          {checkDone ? <div><div className="font-bold">Knowledge check completed</div><div className="text-sm text-ink2">Score {Math.round(r.check.score)}%. Unlock more research to get a new check.</div></div> :
            <div><div className="font-bold">Test what you learned — free</div><div className="text-sm text-ink2">{r.checkPreview.questions}–{Math.min(8, r.checkPreview.questions + 1)} questions · about {r.checkPreview.minutes} minutes · covers {r.checkPreview.topics.length} skill{r.checkPreview.topics.length !== 1 && 's'}. Your answers build your personal study plan.</div></div>}
        </div>
        {checkDone ? <Button variant="secondary" to={`/app/checks/${r.check.id}/results`}>View results</Button> : <Button variant="edu" size="lg" onClick={startCheck} loading={busy}>{r.check?.status === 'in_progress' ? 'Continue knowledge check' : 'Start knowledge check'}<ArrowRight className="size-4" /></Button>}
      </Card>

      <div className="grid lg:grid-cols-5 gap-5">
        <Card className="lg:col-span-2 space-y-3">
          <Label>Original TikTok claim</Label>
          <div className="text-sm"><b>{r.submission.creator || 'Unknown creator'}</b>{r.submission.sample && <span className="text-mute text-xs"> · {r.submission.sample.creatorNote}</span>}</div>
          <p className="text-sm leading-relaxed">“{r.submission.providedText || r.submission.extractedText || r.submission.caption}”</p>
          {r.preliminary?.signals?.length > 0 && <div className="flex flex-wrap gap-1.5">{r.preliminary.signals.map((s: any) => <Badge key={s.type} tone="warn">{s.label}</Badge>)}</div>}
        </Card>
        <Card className={cx('lg:col-span-3 space-y-4', { pos: 'border-pos/50', teal: 'border-teal/50', neg: 'border-neg/50', warn: 'border-warn/50' }[VERDICT_TONE[v.category]])}>
          <div className="flex items-start gap-4">
            <div className={cx('size-14 rounded-2xl grid place-items-center text-2xl font-extrabold shrink-0', { pos: 'bg-pos/15 text-pos', teal: 'bg-teal/15 text-teal', neg: 'bg-neg/15 text-neg', warn: 'bg-warn/15 text-warn' }[VERDICT_TONE[v.category]])} aria-label={`Category ${v.category}`}>{v.category}</div>
            <div><Label>Research conclusion</Label><h2 className="text-xl font-bold mt-0.5">{v.title}</h2></div>
          </div>
          <ul className="space-y-1.5 text-sm">{v.reasons.map((x: string) => <li key={x} className="flex gap-2"><ArrowRight className="size-4 text-mute shrink-0 mt-0.5" /><span className="text-ink2">{x}</span></li>)}</ul>
          <div className="grid sm:grid-cols-2 gap-2">{v.distinctions.map((d: any) => <div key={d.label} className="rounded-xl bg-bg2 border border-line px-3 py-2"><div className="text-[11px] text-mute">{d.label}</div><div className="text-sm font-medium">{d.value}</div></div>)}</div>
        </Card>
      </div>

      <Card><Label className="mb-2">Summary</Label><p className="leading-relaxed">{r.summary}</p></Card>

      <div><h2 className="text-lg font-bold mb-3">Six dimensions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{r.dims.map((d: any) => (
          <div key={d.id} className="rounded-2xl border border-line bg-card p-4"><div className="flex justify-between items-start gap-2"><span className="font-semibold">{d.label}</span><Badge tone={DIM_TONE[d.status]}>{d.statusLabel}</Badge></div>
            <p className="text-xs text-mute mt-2">{d.informedBy.length ? `Based on: ${d.informedBy.join(', ')}` : d.status === 'not_applicable' ? 'Not applicable to this asset type.' : 'Not researched yet — not counted as positive.'}</p></div>))}</div>
        <p className="text-xs text-mute mt-2">Statuses describe the evidence you unlocked, never a buy/sell recommendation. Green means “favorable based on available evidence”, not “guaranteed”.</p>
      </div>

      <div className="space-y-4"><h2 className="text-lg font-bold">Your analyses</h2>{r.modules.map((m: any) => <ModuleSection key={m.id} m={m} sources={r.sources} />)}</div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card><div className="flex items-center gap-2 mb-3"><TrendingUp className="size-5 text-teal" /><h2 className="font-bold">Bull case — what supports the idea</h2></div>
          <ul className="space-y-2">{r.bull.map((b: any, i: number) => <li key={i} className="text-sm flex gap-2"><Badge tone={KIND[b.kind]?.[1] ?? 'mute'} className="shrink-0 h-fit">{KIND[b.kind]?.[0] ?? 'Point'}</Badge><span className="text-ink2">{b.text} <span className="text-mute text-xs">({b.module})</span></span></li>)}</ul></Card>
        <Card><div className="flex items-center gap-2 mb-3"><TrendingDown className="size-5 text-neg" /><h2 className="font-bold">Bear case — what contradicts it</h2></div>
          <ul className="space-y-2">{r.bear.map((b: any, i: number) => <li key={i} className="text-sm flex gap-2"><Badge tone={KIND[b.kind]?.[1] ?? 'mute'} className="shrink-0 h-fit">{KIND[b.kind]?.[0] ?? 'Point'}</Badge><span className="text-ink2">{b.text} <span className="text-mute text-xs">({b.module})</span></span></li>)}</ul></Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card><div className="flex items-center gap-2 mb-3"><CircleHelp className="size-5 text-warn" /><h2 className="font-bold">Missing information</h2></div><ul className="space-y-1.5 text-sm">{r.missing.map((m: any, i: number) => <li key={i} className="flex gap-2 text-ink2"><AlertTriangle className="size-4 text-warn shrink-0 mt-0.5" />{m.text}</li>)}</ul></Card>
        <Card><div className="flex items-center gap-2 mb-3"><BookOpen className="size-5 text-edu" /><h2 className="font-bold">Key takeaways</h2></div><ul className="space-y-1.5 text-sm">{r.takeaways.map((t: any) => <li key={t.module} className="flex gap-2"><Check className="size-4 text-limeink shrink-0 mt-0.5" /><span><span className="text-ink2">{t.text}</span> <span className="text-mute text-xs">({t.module})</span></span></li>)}</ul></Card>
      </div>

      {r.notAssessed.length > 0 && <Card data-print-hide><div className="flex items-center justify-between gap-3 mb-3"><div className="flex items-center gap-2"><Scale className="size-5 text-mute" /><h2 className="font-bold">Not yet researched</h2></div><Button size="sm" variant="secondary" to={`/app/cases/${id}/research`}>Add research</Button></div>
        <div className="flex flex-wrap gap-2">{r.notAssessed.map((n: any) => <Badge key={n.id} tone={n.available ? 'mute' : 'warn'}>{n.name}{!n.available && ' · unavailable'}</Badge>)}</div></Card>}

      <Card><div className="flex items-center gap-2 mb-3"><FileText className="size-5 text-ink2" /><h2 className="font-bold">Sources</h2></div>
        <div className="space-y-3">{r.sources.map((s: any) => <div key={s.id} className="text-sm border-b border-line/60 pb-3 last:border-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2"><b>{s.title}</b>{s.synthetic && <Badge tone="warn">Synthetic</Badge>}<Badge>{s.type}</Badge></div>
          <div className="text-xs text-mute mt-1">{s.publisher} · Published: {s.published} · Retrieved: {fmtDate(s.retrieved)}</div>
          <div className="text-xs text-ink2 mt-1">{s.relevance} <span className="text-mute">Limitations: {s.limitations}</span></div></div>)}</div></Card>

      <div className="grid lg:grid-cols-2 gap-4" data-print-hide>
        <Coach caseId={id} compact />
        <Card className="space-y-2 text-sm"><Label>Credits spent on this report</Label><HC n={r.creditsSpent} size="lg" /><p className="text-ink2">Reopening this report is always free. Analyses are generated once and stored.</p></Card>
      </div>
      <Disclaimer />
    </div>
  );
}
