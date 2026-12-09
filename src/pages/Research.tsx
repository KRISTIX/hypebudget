// Research flow: submit TikTok content → free preliminary check → confirm asset → choose analyses → processing. Plus My Analyses.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, ChevronDown, Circle, FileText, Image, Info, Link2, Loader2, MessageSquareQuote,
  Play, Search, ShieldCheck, Sparkles, Upload, Video, XCircle, ArrowUpDown, Users } from 'lucide-react';
import { post, useApi, newKey, fmtDate } from '../api.ts';
import { useApp, Button, Card, Badge, HC, ErrorBox, PageHeader, PageSkeleton, cx, inputCls, Field, Modal, ShortfallBox, AnalysisIcon, Empty, Label, DemoTag, Disclaimer } from '../ui.tsx';

const CLAIM_LABEL: Record<string, [string, string]> = {
  factual: ['Factual claim (checkable)', 'teal'], prediction: ['Prediction / forecast', 'warn'], guarantee: ['Guarantee', 'neg'], opinion: ['Opinion', 'edu'],
  persuasion: ['Emotional persuasion', 'neg'], social_proof: ['Popularity appeal', 'neg'], recommendation: ['Recommendation', 'warn'], disclosure: ['Disclosure / incentive', 'gold'], other: ['Other statement', 'mute'],
};

// ---------- input ----------
const MODES = [
  { id: 'url', label: 'TikTok link', icon: Link2 }, { id: 'transcript', label: 'Paste transcript', icon: FileText }, { id: 'claim', label: 'Type the claim', icon: MessageSquareQuote },
  { id: 'screenshot', label: 'Screenshot', icon: Image }, { id: 'video', label: 'Video file', icon: Video },
];
export function TikTokInput({ big }: { big?: boolean }) {
  const nav = useNavigate();
  const [mode, setMode] = useState('url');
  const [url, setUrl] = useState(''); const [text, setText] = useState(''); const [creator, setCreator] = useState('');
  const [file, setFile] = useState<File | null>(null); const [permission, setPermission] = useState(false);
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<any>(null);
  const submit = async (body: any, tag = 'main') => {
    setBusy(tag); setErr(null);
    try { const s = await post('/submissions', body); nav(`/app/analyze/${s.id}`); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const go = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mode === 'url') return submit({ type: 'url', url });
    if (mode === 'transcript' || mode === 'claim') return submit({ type: mode, text, creator: creator || undefined });
    if (!file) return setErr(new Error('Choose a file first.'));
    if (mode === 'screenshot') {
      if (file.size > 5 * 1024 * 1024) return setErr(new Error('Screenshot too large (max 5 MB).'));
      const b64 = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); });
      return submit({ type: 'screenshot', imageBase64: b64, mediaType: file.type });
    }
    return submit({ type: 'video', permission, mediaType: file.type, size: file.size });
  };
  return (
    <Card className={cx('p-5 sm:p-6', big && 'border-lime/30')}>
      <h2 className={cx('font-extrabold', big ? 'text-2xl' : 'text-xl')}>What investment did TikTok recommend today?</h2>
      <div className="flex gap-1.5 mt-4 overflow-x-auto pb-1" role="tablist" aria-label="Input type">
        {MODES.map(m => <button key={m.id} role="tab" aria-selected={mode === m.id} onClick={() => { setMode(m.id); setErr(null); }}
          className={cx('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap border', mode === m.id ? 'bg-elev border-line text-ink' : 'border-transparent text-ink2 hover:text-ink')}><m.icon className="size-4" />{m.label}</button>)}
      </div>
      <form onSubmit={go} className="mt-4 space-y-3">
        {mode === 'url' && <div className="flex flex-col sm:flex-row gap-2">
          <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Paste a TikTok video link here..." className={cx(inputCls, 'h-12 text-base')} aria-label="TikTok link" />
          <Button size="lg" loading={busy === 'main'} disabled={!url.trim()}>Analyze TikTok</Button>
        </div>}
        {(mode === 'transcript' || mode === 'claim') && <>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={mode === 'claim' ? 2 : 5} className={inputCls} aria-label={mode === 'claim' ? 'Investment claim' : 'Transcript'}
            placeholder={mode === 'claim' ? 'e.g. “XYZ stock will double this year because everyone is buying it.”' : 'Paste what the creator says in the video…'} />
          <div className="flex flex-col sm:flex-row gap-2"><input value={creator} onChange={e => setCreator(e.target.value)} placeholder="Creator handle (optional), e.g. @name" className={inputCls} aria-label="Creator" />
            <Button size="lg" loading={busy === 'main'} disabled={text.trim().length < 15}>Analyze</Button></div>
        </>}
        {(mode === 'screenshot' || mode === 'video') && <>
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-bg2 p-6 text-sm text-ink2 cursor-pointer hover:border-mute">
            <Upload className="size-6" />{file ? file.name : mode === 'screenshot' ? 'Choose a PNG, JPEG or WebP screenshot (max 5 MB)' : 'Choose an MP4, MOV or WebM file (max 50 MB)'}
            <input type="file" className="sr-only" accept={mode === 'screenshot' ? 'image/png,image/jpeg,image/webp' : 'video/mp4,video/quicktime,video/webm'} onChange={e => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {mode === 'video' && <>
            <label className="flex gap-2 text-sm text-ink2"><input type="checkbox" checked={permission} onChange={e => setPermission(e.target.checked)} className="mt-1" />I created this video or have permission to upload it.</label>
            <p className="text-xs text-mute flex gap-1.5"><Info className="size-3.5 shrink-0 mt-0.5" />No transcription service is configured in this build, so video content isn't processed. You'll be asked to paste the transcript — we never invent one.</p>
          </>}
          {mode === 'screenshot' && <p className="text-xs text-mute flex gap-1.5"><Info className="size-3.5 shrink-0 mt-0.5" />Text is read from the image only when the optional AI is configured; otherwise you'll type the claim.</p>}
          <Button loading={busy === 'main'} disabled={!file || (mode === 'video' && !permission)}>Continue</Button>
        </>}
        <ErrorBox error={err} />
      </form>
      <div className="mt-5 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <span className="text-sm text-ink2">No video handy? Try the full demo workflow.</span>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" loading={busy === 'nova'} onClick={() => submit({ type: 'sample', sampleId: 'novatech' }, 'nova')}><Play className="size-3.5" />Sample: NovaTech stock</Button>
          <Button variant="ghost" size="sm" loading={busy === 'luna'} onClick={() => submit({ type: 'sample', sampleId: 'lunacoin' }, 'luna')}>Sample: LunaCoin crypto</Button>
        </div>
      </div>
    </Card>
  );
}

export function Analyze() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Step 1 · Research" title="Analyze a TikTok recommendation" subtitle="Paste a link, transcript or claim. You'll get a free preliminary check first — you only spend HypeCredits on the analyses you choose." />
      <TikTokInput big />
      <div className="grid md:grid-cols-3 gap-4">
        {[[ShieldCheck, 'Free preliminary check', 'We identify the investment, the main claim, forecasts and persuasion signals — free.'], [Sparkles, 'You choose the research', 'Pick analyses from the marketplace. Credits are reserved and only charged when the report is ready.'], [CheckCircle2, 'Free knowledge check', 'Afterwards, test what you learned. Your answers build your personal study plan.']].map(([I, t, d]: any) => (
          <Card key={t}><I className="size-5 text-limeink mb-3" /><div className="font-semibold">{t}</div><p className="text-sm text-ink2 mt-1">{d}</p></Card>))}
      </div>
    </div>
  );
}

// ---------- submission: preliminary check + asset confirmation ----------
export function SubmissionPage() {
  const { id } = useParams(); const nav = useNavigate();
  const { data: s, error, reload, setData } = useApi(`/submissions/${id}`);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  const [asset, setAsset] = useState({ assetName: '', assetType: 'stock', ticker: '' });
  useEffect(() => { if (s?.preliminary) setAsset(a => ({ ...a, assetName: a.assetName || s.preliminary.candidates?.[0] || '', assetType: s.preliminary.assetType || 'stock' })); }, [s?.preliminary]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!s) return <PageSkeleton />;
  const p = s.preliminary;
  const [retrying, setRetrying] = useState(false);
  const retry = async () => { setRetrying(true); setErr(null); try { setData(await post(`/submissions/${id}/refetch`)); } catch (e) { setErr(e); } finally { setRetrying(false); } };
  const addText = async () => { setBusy(true); setErr(null); try { setData(await post(`/submissions/${id}/transcript`, { text })); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const confirm = async () => { setBusy(true); setErr(null); try { const r = await post(`/submissions/${id}/confirm`, asset); nav(`/app/cases/${r.caseId}/research`); } catch (e) { setErr(e); setBusy(false); } };
  const status: Record<string, [string, string]> = {
    demo: ['Demo TikTok (fictional)', 'warn'], caption_retrieved: ['Caption retrieved from TikTok', 'teal'], transcript_retrieved: ['Spoken words read from the video (TikTok captions)', 'pos'], unavailable: ['Content not available automatically', 'warn'],
    user_provided: ['Text you provided', 'teal'], ai_extracted: ['Text read from your screenshot (AI) — please check it', 'edu'],
  };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Free preliminary check" title={s.asset ? `${s.asset.name}` : 'Your TikTok recommendation'} subtitle="Nothing has been charged. Review what we found, confirm the investment, then choose which research to unlock." />
      <div className="grid lg:grid-cols-5 gap-5">
        <Card className="lg:col-span-2 space-y-4 self-start">
          <div className="flex justify-between items-start gap-2"><Label>Original content</Label><Badge tone={status[s.accessStatus]?.[1]}>{status[s.accessStatus]?.[0] ?? s.accessStatus}</Badge></div>
          <div className="rounded-2xl bg-gradient-to-b from-elev to-bg2 border border-line p-4">
            <div className="flex items-center gap-2 mb-3"><div className="size-9 rounded-full bg-edu/30 grid place-items-center text-xs font-bold">{(s.creator || '?').replace('@', '').slice(0, 2).toUpperCase()}</div>
              <div><div className="text-sm font-semibold">{s.creator || 'Unknown creator'}</div>{s.sample && <div className="text-[11px] text-mute">{s.sample.creatorNote} · {s.sample.views} views · {s.sample.posted}</div>}
                {s.video?.stats && <div className="text-[11px] text-mute">{s.video.stats.plays.toLocaleString()} views · {s.video.stats.likes.toLocaleString()} likes · {s.video.stats.shares.toLocaleString()} shares{s.video.durationSec ? ` · ${s.video.durationSec}s` : ''}</div>}</div></div>
            {s.caption && <p className="text-sm text-ink2 mb-2">{s.caption}</p>}
            {(s.providedText || s.extractedText) && <>{s.accessStatus === 'transcript_retrieved' && <div className="text-[11px] text-mute mb-1">What is said in the video{s.video?.transcriptLang ? ` (${s.video.transcriptLang})` : ''}:</div>}<p className="text-sm leading-relaxed max-h-60 overflow-y-auto">“{s.providedText || s.extractedText}”</p></>}
            {s.video?.stats && <p className="text-[11px] text-mute mt-2">Popularity is not evidence: views and likes say nothing about whether the claim is true.</p>}
            {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-teal hover:underline break-all mt-2 block">{s.url}</a>}
          </div>
          {s.isDemo && <DemoTag>Fictional demonstration TikTok</DemoTag>}
          {s.needsText && <div className="space-y-2">
            <p className="text-sm text-ink2">{s.type === 'url' ? 'We could not read what is said in this video (it may have no captions, or TikTok blocked the request).' : s.type === 'video' ? 'Video files are not transcribed in this build.' : 'We could not read text from this screenshot.'} Paste the transcript or type the main claim to continue.</p>
            {s.type === 'url' && <Button variant="secondary" size="sm" onClick={retry} loading={retrying}>Try reading the video again</Button>}
            <textarea rows={4} value={text} onChange={e => setText(e.target.value)} className={inputCls} placeholder="What does the creator say?" aria-label="Transcript" />
            <Button onClick={addText} loading={busy} disabled={text.trim().length < 15}>Run the free check</Button>
            <ErrorBox error={err} />
          </div>}
        </Card>

        {p && <div className="lg:col-span-3 space-y-5">
          <Card className="space-y-4">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-limeink" /><h2 className="font-bold text-lg">Preliminary assessment</h2><Badge tone="lime">Free</Badge></div>
            <div><Label className="mb-1">Main claim</Label><p className="font-medium">“{p.mainClaim}”</p></div>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-mute text-xs">Explicit price forecast</div><div className="font-semibold mt-0.5">{p.hasForecast ? <span className="text-warn">Yes — “{p.forecastText}”</span> : 'None found'}</div></div>
              <div className="rounded-xl bg-bg2 border border-line p-3"><div className="text-mute text-xs">Guaranteed-return language</div><div className="font-semibold mt-0.5">{p.hasGuarantee ? <span className="text-neg">Yes — “{p.guaranteeText}”</span> : 'None found'}</div></div>
            </div>
            {p.signals.length > 0 && <div><Label className="mb-2">Persuasion signals</Label><div className="space-y-2">{p.signals.map((x: any) => <div key={x.type} className="flex gap-2 text-sm"><AlertTriangle className="size-4 text-warn shrink-0 mt-0.5" /><div><b>{x.label}:</b> <span className="text-ink2">“{x.quote}”</span></div></div>)}</div></div>}
            <details className="group"><summary className="text-sm text-teal cursor-pointer flex items-center gap-1">Statement-by-statement breakdown<ChevronDown className="size-4 group-open:rotate-180 transition-transform" /></summary>
              <div className="mt-3 space-y-2">{p.claims.map((c: any, k: number) => <div key={k} className="flex flex-col sm:flex-row sm:items-start gap-2 text-sm"><Badge tone={CLAIM_LABEL[c.type]?.[1] ?? 'mute'} className="shrink-0">{CLAIM_LABEL[c.type]?.[0] ?? c.type}{!c.confident && ' ?'}</Badge><span className="text-ink2">{c.text}</span></div>)}</div>
            </details>
            <div className="rounded-xl bg-warn/8 border border-warn/30 p-3 text-xs text-ink2 space-y-1">{p.limitations.map((l: string) => <div key={l} className="flex gap-2"><Info className="size-3.5 text-warn shrink-0 mt-0.5" />{l}</div>)}</div>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-bold text-lg">Confirm the investment</h2>
            {s.caseId ? <Button to={`/app/cases/${s.caseId}/research`}>Continue to research selection <ArrowRight className="size-4" /></Button> : s.asset ? <>
              <div className="flex items-center gap-3"><div className="text-xl font-bold">{s.asset.name}</div><Badge>{s.asset.ticker}</Badge><Badge tone="teal">{s.asset.type}</Badge>{s.asset.isDemo && <DemoTag />}</div>
              <ErrorBox error={err} />
              <Button size="lg" onClick={confirm} loading={busy}>Yes, research {s.asset.name} <ArrowRight className="size-4" /></Button>
            </> : <>
              <p className="text-sm text-ink2">We detected these possible names: {p.candidates.length ? p.candidates.join(', ') : 'none'}. Please confirm or correct — automatic detection is not always right.</p>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label="Investment name"><input className={inputCls} value={asset.assetName} onChange={e => setAsset({ ...asset, assetName: e.target.value })} /></Field>
                <Field label="Type"><select className={inputCls} value={asset.assetType} onChange={e => setAsset({ ...asset, assetType: e.target.value })}><option value="stock">Stock</option><option value="etf">ETF</option><option value="crypto">Crypto</option></select></Field>
                <Field label="Ticker (optional)"><input className={inputCls} value={asset.ticker} onChange={e => setAsset({ ...asset, ticker: e.target.value })} /></Field>
              </div>
              <ErrorBox error={err} />
              <Button size="lg" onClick={confirm} loading={busy} disabled={!asset.assetName.trim()}>Confirm and choose research <ArrowRight className="size-4" /></Button>
            </>}
          </Card>
        </div>}
      </div>
    </div>
  );
}

// ---------- marketplace ----------
function AnalysisCard({ a, selected, onToggle, disabledReason, recommended }: { a: any; selected?: boolean; onToggle?: () => void; disabledReason?: string | null; recommended?: string }) {
  const [more, setMore] = useState(false);
  const unlocked = a.unlocked;
  return (
    <div className={cx('rounded-2xl border p-4 transition-colors flex flex-col gap-3', selected ? 'border-lime bg-lime/6' : unlocked ? 'border-pos/40 bg-pos/5' : disabledReason ? 'border-line opacity-60' : 'border-line bg-card hover:border-mute')}>
      <div className="flex items-start gap-3">
        <div className={cx('size-10 rounded-xl grid place-items-center shrink-0', a.id === 'full' ? 'bg-gold/15 text-gold' : 'bg-elev text-teal')}><AnalysisIcon name={a.icon} /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2"><h3 className="font-semibold leading-tight">{a.name}</h3>{unlocked ? <Badge tone="pos"><Check className="size-3" />Unlocked</Badge> : <HC n={a.bundleRemaining ?? a.cost} />}</div>
          <div className="flex flex-wrap gap-1.5 mt-1.5"><Badge>{a.complexity}</Badge><Badge tone={a.source === 'text' ? 'teal' : 'mute'}>{a.source === 'text' ? 'Analyses the content' : 'Needs financial data'}</Badge>{recommended && <Badge tone="lime"><Sparkles className="size-3" />Recommended</Badge>}</div>
        </div>
      </div>
      <p className="text-sm text-ink2">{a.short}</p>
      {recommended && <p className="text-xs text-limeink">{recommended}</p>}
      {disabledReason && <p className="text-xs text-warn flex gap-1.5"><Info className="size-3.5 shrink-0 mt-0.5" />{disabledReason}</p>}
      <button onClick={() => setMore(m => !m)} className="text-xs text-teal self-start hover:underline" aria-expanded={more}>{more ? 'Less detail' : 'What it investigates & what you learn'}</button>
      {more && <div className="grid sm:grid-cols-2 gap-3 text-xs">
        <div><Label className="mb-1">Investigates</Label><ul className="space-y-0.5 text-ink2">{a.investigates.map((x: string) => <li key={x}>• {x}</li>)}</ul></div>
        <div><Label className="mb-1">You will learn</Label><ul className="space-y-0.5 text-ink2">{a.learns.map((x: string) => <li key={x}>• {x}</li>)}</ul></div>
        <div className="sm:col-span-2 text-mute">Supported: {a.assetTypes.join(', ')}</div>
      </div>}
      {onToggle && !unlocked && !disabledReason && <Button variant={selected ? 'primary' : 'secondary'} size="sm" onClick={onToggle} aria-pressed={selected}>{selected ? <><Check className="size-4" />Selected</> : 'Select'}</Button>}
      {unlocked && <span className="text-xs text-pos">Reopening an unlocked analysis is free.</span>}
    </div>
  );
}

export function Marketplace() {
  const { data: cat } = useApi('/catalog');
  const { data: cases } = useApi<any[]>('/cases');
  const open = cases?.filter(c => !c.group && c.status !== 'researching').slice(0, 4) ?? [];
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Research Marketplace" title="Choose the evidence you need" subtitle="Each analysis answers a different question. Prices are in HypeCredits and shown before anything is charged." actions={<Button to="/app/analyze">Analyze a new TikTok</Button>} />
      {open.length > 0 && <Card><Label className="mb-3">Continue researching</Label><div className="grid sm:grid-cols-2 gap-2">{open.map(c => <Link key={c.id} to={`/app/cases/${c.id}/research`} className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:border-mute"><div><div className="font-semibold">{c.asset}</div><div className="text-xs text-ink2 truncate max-w-xs">{c.claim}</div></div><ArrowRight className="size-4 text-mute" /></Link>)}</div></Card>}
      {!cat ? <PageSkeleton /> : <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{cat.analyses.map((a: any) => <AnalysisCard key={a.id} a={a} />)}</div>}
      <p className="text-sm text-ink2">To buy research, start from a TikTok so we know which investment to analyze. Content analyses (claims, influencer, bias) work for any asset; financial analyses need a configured data source — in this build, only the fictional NovaTech demo has one.</p>
    </div>
  );
}

const BUCKET_ORDER: [string, string][] = [['free', 'Free'], ['subscription', 'Subscription'], ['purchased', 'Purchased']];
export function CaseResearch() {
  const { id } = useParams(); const nav = useNavigate(); const { me, refresh, toast } = useApp();
  const { data: c, error, reload } = useApi(`/cases/${id}`);
  const [sel, setSel] = useState<string[]>([]);
  const [price, setPrice] = useState<any>(null);
  const [confirm, setConfirm] = useState(false);
  const [fail, setFail] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  const [key] = useState(newKey);
  useEffect(() => { if (!sel.length) return setPrice(null); post(`/cases/${id}/price`, { modules: sel }).then(setPrice).catch(() => {}); }, [sel.join()]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!c) return <PageSkeleton />;
  const w = c.wallet; const cost = price?.cost ?? 0; const after = w.total - cost;
  const toggle = (m: string) => setSel(s => s.includes(m) ? s.filter(x => x !== m) : [...s, m]);
  const recs = Object.fromEntries(c.recommended.map((r: any) => [r.id, r.reason]));
  const breakdown = (() => { let left = cost; return BUCKET_ORDER.map(([b, l]) => { const take = Math.min(left, w[b]); left -= take; return { b, l, take }; }).filter(x => x.take > 0); })();
  const start = async () => {
    setBusy(true); setErr(null);
    try { const r = await post(`/cases/${id}/research`, { modules: sel, idempotencyKey: key, simulateFailure: fail }); refresh(); nav(`/app/jobs/${r.jobId}`); }
    catch (e: any) { setErr(e); setBusy(false); if (e.status !== 402) toast(e.message, 'err'); }
  };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Research selection" title={<span className="flex items-center gap-3 flex-wrap">{c.asset.name}{c.asset.isDemo && <DemoTag />}</span>}
        subtitle={c.preliminary?.mainClaim ? `Claim: “${c.preliminary.mainClaim}”` : undefined}
        actions={c.unlocked.length > 0 && <Button variant="secondary" to={`/app/cases/${id}`}>View report ({c.unlocked.length} unlocked)</Button>} />
      {c.groupId && <div className="rounded-xl border border-teal/40 bg-teal/10 p-4 text-sm flex gap-3"><Users className="size-5 text-teal shrink-0" />This research is shared with a group. Group members fund new analyses from the Research Pool in the Group Workspace.</div>}
      {c.latestJob && ['reserved', 'running'].includes(c.latestJob.status) && <div className="rounded-xl border border-lime/40 bg-lime/8 p-4 text-sm flex justify-between items-center gap-3"><span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" />An analysis is being generated.</span><Button size="sm" to={`/app/jobs/${c.latestJob.id}`}>Watch progress</Button></div>}
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
          {[...c.analyses].sort((a: any, b: any) => (recs[b.id] ? 1 : 0) - (recs[a.id] ? 1 : 0) || (a.id === 'full' ? 1 : 0) - (b.id === 'full' ? 1 : 0)).map((a: any) => (
            <AnalysisCard key={a.id} a={a} selected={sel.includes(a.id)} onToggle={() => toggle(a.id)} disabledReason={a.available ? null : a.reason} recommended={recs[a.id]} />))}
        </div>
        <div className="lg:sticky lg:top-24 space-y-4">
          <Card className="space-y-4">
            <h2 className="font-bold">Your selection</h2>
            {!sel.length ? <p className="text-sm text-ink2">Select one or more analyses. Recommended ones are marked.</p> :
              <ul className="space-y-1.5 text-sm">{price?.modules.map((m: string) => { const a = c.analyses.find((x: any) => x.id === m); return <li key={m} className="flex justify-between"><span>{a?.name}</span>{sel.includes('full') && price.bundlePrice && !sel.includes(m) ? <span className="text-xs text-mute">in bundle</span> : <HC n={a?.cost} />}</li>; })}</ul>}
            {sel.includes('full') && price && <p className="text-xs text-ink2">Bundle price {price.bundlePrice} HC{c.unlocked.length ? ' (modules you already own are deducted)' : ''}.</p>}
            <div className="border-t border-line pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-ink2">Total cost</span><HC n={cost} /></div>
              <div className="flex justify-between"><span className="text-ink2">Balance before</span><span className="tabular">{w.total} HC</span></div>
              <div className="flex justify-between font-semibold"><span>Balance after</span><span className={cx('tabular', after < 0 ? 'text-neg' : 'text-gold')}>{after} HC</span></div>
            </div>
            {after < 0 && sel.length > 0 && <ShortfallBox error={{ status: 402, data: { shortfall: -after, balance: w.total, cost } }} />}
            <Button className="w-full" size="lg" disabled={!sel.length || after < 0 || !!c.groupId} onClick={() => setConfirm(true)}>Review & confirm</Button>
            <p className="text-xs text-mute">Credits are reserved first and charged only when the report is ready. If it fails, they're released automatically.</p>
          </Card>
          <Card className="text-sm space-y-1"><Label className="mb-2">Your wallet</Label>{BUCKET_ORDER.map(([b, l]) => <div key={b} className="flex justify-between"><span className="text-ink2">{l}</span><span className="tabular">{w[b]} HC</span></div>)}<p className="text-xs text-mute pt-2">Spent in this order: free → subscription → purchased.</p></Card>
        </div>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirm research">
        <div className="space-y-4 text-sm">
          <ul className="space-y-1">{price?.modules.map((m: string) => <li key={m} className="flex gap-2"><Check className="size-4 text-limeink" />{c.analyses.find((x: any) => x.id === m)?.name}</li>)}</ul>
          <div className="rounded-xl bg-bg2 border border-line p-3 space-y-1.5">
            <div className="flex justify-between"><span>Cost</span><HC n={cost} /></div>
            {breakdown.map(x => <div key={x.b} className="flex justify-between text-ink2 text-xs"><span>from {x.l.toLowerCase()} credits</span><span className="tabular">{x.take} HC</span></div>)}
            <div className="flex justify-between"><span>Balance after</span><span className="tabular font-semibold">{after} HC</span></div>
          </div>
          <p className="text-xs text-ink2">A free knowledge check will be generated afterwards. Analyses are educational, not investment advice.</p>
          {me?.user?.isDemo && <label className="flex gap-2 text-xs text-warn"><input type="checkbox" checked={fail} onChange={e => setFail(e.target.checked)} />Demo: simulate a failed analysis (to show automatic refunds)</label>}
          {err && <ShortfallBox error={err} onClose={() => setConfirm(false)} />}
          <div className="flex gap-2 justify-end"><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button onClick={start} loading={busy}>Reserve {cost} HC & start</Button></div>
        </div>
      </Modal>
    </div>
  );
}

// ---------- processing ----------
export function Processing() {
  const { id } = useParams(); const nav = useNavigate(); const { refresh } = useApp();
  const { data: j, error } = useApi(`/jobs/${id}`, 700);
  useEffect(() => { if (j?.status === 'completed') { refresh(); const t = setTimeout(() => nav(`/app/cases/${j.caseId}`), 900); return () => clearTimeout(t); } if (j?.status === 'failed') refresh(); }, [j?.status]);
  if (error) return <ErrorBox error={error} />;
  if (!j) return <PageSkeleton />;
  const idx = j.stages.findIndex((s: any) => s.id === j.stage);
  const done = j.status === 'completed';
  return (
    <div className="max-w-xl mx-auto py-6">
      <Card className="p-6 sm:p-8">
        {j.status === 'failed' ? <div className="text-center space-y-3">
          <XCircle className="size-12 text-neg mx-auto" />
          <h1 className="text-xl font-bold">Your analysis could not be completed</h1>
          <p className="text-sm text-ink2">No credits were charged. The {j.cost} HC reserved for it were released back {j.funding === 'pool' ? 'to the Research Pool' : 'to your wallet'}.</p>
          <p className="text-xs text-mute">{j.error}</p>
          <Button to={`/app/cases/${j.caseId}/research`}>Try again</Button>
        </div> : <>
          <h1 className="text-xl font-bold mb-1">{done ? 'Your report is ready' : 'Generating your research…'}</h1>
          <p className="text-sm text-ink2 mb-6">{j.modules.length} analys{j.modules.length > 1 ? 'es' : 'is'} · <HC n={j.cost} /> reserved</p>
          <ol className="space-y-3">{j.stages.map((s: any, k: number) => {
            const st = done || k < idx ? 'done' : k === idx ? 'now' : 'todo';
            return <li key={s.id} className="flex items-center gap-3 text-sm">
              {st === 'done' ? <CheckCircle2 className="size-5 text-limeink" /> : st === 'now' ? <Loader2 className="size-5 text-teal animate-spin" /> : <Circle className="size-5 text-line" />}
              <span className={st === 'todo' ? 'text-mute' : ''}>{s.label}</span></li>;
          })}</ol>
          {done && <Button className="mt-6 w-full" to={`/app/cases/${j.caseId}`}>Open report</Button>}
        </>}
      </Card>
    </div>
  );
}

// ---------- my analyses ----------
const CHECK_LABEL: Record<string, [string, string]> = { completed: ['Completed', 'pos'], in_progress: ['In progress', 'warn'], pending: ['Ready', 'lime'], not_started: ['Ready', 'lime'], 'n/a': ['—', 'mute'] };
const RES_LABEL: Record<string, [string, string]> = { selecting: ['Choosing research', 'mute'], researching: ['Generating', 'teal'], completed: ['Report ready', 'pos'] };
export function Analyses() {
  const { data, error, reload } = useApi<any[]>('/cases');
  const [q, setQ] = useState(''); const [f, setF] = useState('all'); const [sort, setSort] = useState<'date' | 'credits' | 'name'>('date');
  const rows = useMemo(() => (data ?? []).filter(r => (!q || (r.asset + r.claim).toLowerCase().includes(q.toLowerCase())) && (f === 'all' || (f === 'group' ? r.group : f === 'check' ? ['not_started', 'pending', 'in_progress'].includes(r.checkStatus) : r.status === f)))
    .sort((a, b) => sort === 'credits' ? b.credits - a.credits : sort === 'name' ? a.asset.localeCompare(b.asset) : b.createdAt.localeCompare(a.createdAt)), [data, q, f, sort]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <div className="space-y-5">
      <PageHeader title="My Analyses" subtitle="Every TikTok you've researched, alone or with a group." actions={<Button to="/app/analyze">New analysis</Button>} />
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1"><Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by investment or claim" className={cx(inputCls, 'pl-9')} aria-label="Search analyses" /></div>
        <select value={f} onChange={e => setF(e.target.value)} className={cx(inputCls, 'sm:w-48')} aria-label="Filter"><option value="all">All</option><option value="completed">Report ready</option><option value="selecting">Choosing research</option><option value="check">Knowledge check open</option><option value="group">Group research</option></select>
        <button onClick={() => setSort(s => s === 'date' ? 'credits' : s === 'credits' ? 'name' : 'date')} className={cx(inputCls, 'sm:w-44 flex items-center gap-2')}><ArrowUpDown className="size-4" />Sort: {sort}</button>
      </div>
      {!data ? <PageSkeleton /> : !data.length ? <Card><Empty icon={Search} title="No analyses yet" text="Analyze your first TikTok recommendation — the NovaTech sample shows the full workflow." action={<Button to="/app/analyze">Analyze a TikTok</Button>} /></Card> :
        <Card className="p-0 overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-xs text-mute uppercase tracking-wider border-b border-line"><th className="px-4 py-3 font-semibold">Investment</th><th className="px-4 py-3 font-semibold">Original claim</th><th className="px-4 py-3 font-semibold">Analyses</th><th className="px-4 py-3 font-semibold text-right">Credits</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Knowledge check</th><th /></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-elev/50">
                <td className="px-4 py-3"><div className="font-semibold flex items-center gap-2">{r.asset}{r.group && <Users className="size-3.5 text-teal" aria-label="Group research" />}</div><div className="text-xs text-mute">{r.assetType}{r.isDemo && ' · demo'}</div></td>
                <td className="px-4 py-3 text-ink2 max-w-[220px]"><div className="line-clamp-2">{r.claim}</div></td>
                <td className="px-4 py-3 text-xs text-ink2 max-w-[180px]">{r.modules.length ? r.modules.join(', ') : '—'}</td>
                <td className="px-4 py-3 text-right"><HC n={r.credits} /></td>
                <td className="px-4 py-3 text-ink2 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                <td className="px-4 py-3"><Badge tone={RES_LABEL[r.status]?.[1]}>{RES_LABEL[r.status]?.[0] ?? r.status}</Badge></td>
                <td className="px-4 py-3"><Badge tone={CHECK_LABEL[r.checkStatus]?.[1]}>{CHECK_LABEL[r.checkStatus]?.[0]}</Badge></td>
                <td className="px-4 py-3"><Button size="sm" variant="secondary" to={r.modules.length ? `/app/cases/${r.id}` : `/app/cases/${r.id}/research`}>Open</Button></td>
              </tr>))}</tbody>
          </table>
          {!rows.length && <p className="p-6 text-center text-sm text-ink2">No analyses match these filters.</p>}
        </Card>}
      <Disclaimer />
    </div>
  );
}
