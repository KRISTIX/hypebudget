// Group Workspace: groups, invitations, and the 8-phase collaborative research flow with a consent-based Research Pool.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BarChart3, CheckCircle2, Copy, Eye, EyeOff, FileText, Flag, Lock, MessageSquare, Plus, RefreshCw, Share2, ShieldQuestion, UserPlus, Users, Vote } from 'lucide-react';
import { post, useApi, newKey, fmtDate } from '../api.ts';
import { useApp, Button, Card, Badge, HC, ErrorBox, PageHeader, PageSkeleton, Empty, Label, Modal, Progress, ConfidencePicker, Field, inputCls, cx, Disclaimer, DemoTag } from '../ui.tsx';

// ===================== list =====================
export function Groups() {
  const nav = useNavigate(); const { toast } = useApp();
  const { data: groups, error, reload } = useApi<any[]>('/groups');
  const [create, setCreate] = useState(false);
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [code, setCode] = useState('');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState<any>(null); const [joinErr, setJoinErr] = useState<any>(null);
  const doCreate = async () => { setBusy('c'); setErr(null); try { const r = await post('/groups', { name, description: desc }); nav(`/app/groups/${r.groupId}`); } catch (e) { setErr(e); } finally { setBusy(''); } };
  const join = async () => { setBusy('j'); setJoinErr(null); try { const r = await post('/groups/join', { code }); toast(r.already ? 'You are already a member.' : 'Joined the group.'); nav(`/app/groups/${r.groupId}`); } catch (e) { setJoinErr(e); } finally { setBusy(''); } };
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <div className="space-y-6">
      <PageHeader title="Group Workspace" subtitle="Research a TikTok recommendation together — with private first impressions, a shared Research Pool, structured debate and an anonymous vote." actions={<Button onClick={() => setCreate(true)}><Plus className="size-4" />Create group</Button>} />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          {!groups ? <PageSkeleton /> : !groups.length ? <Empty icon={Users} title="No groups yet" text="Create a group for your class or investment club, or join one with an invitation code." /> :
            groups.map(g => (
              <Link key={g.id} to={`/app/groups/${g.id}`} className="block"><Card className="p-5 hover:border-teal/50 transition-colors flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-teal/15 text-teal grid place-items-center shrink-0"><Users className="size-6" /></div>
                <div className="flex-1 min-w-0"><div className="font-bold flex flex-wrap items-center gap-2">{g.name}{g.isDemo && <DemoTag>Demo group</DemoTag>}{g.role === 'owner' && <Badge tone="lime">Owner</Badge>}</div>
                  <div className="text-sm text-ink2 truncate">{g.description || 'No description'}</div><div className="text-xs text-mute mt-1">{g.members} members · {g.cases} shared {g.cases === 1 ? 'TikTok' : 'TikToks'}</div></div>
                <ArrowRight className="size-5 text-mute" /></Card></Link>))}
        </div>
        <Card className="space-y-3 h-fit"><h2 className="font-bold flex items-center gap-2"><UserPlus className="size-5 text-teal" />Join with a code</h2>
          <input className={inputCls} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="e.g. 3FA9C21B" maxLength={20} aria-label="Invitation code" />
          <ErrorBox error={joinErr} /><Button className="w-full" variant="secondary" onClick={join} loading={busy === 'j'} disabled={code.trim().length < 4}>Join group</Button>
          <p className="text-xs text-mute">Invitation codes expire after 7 days. Demo groups and real accounts can't be mixed.</p></Card>
      </div>
      <Modal open={create} onClose={() => setCreate(false)} title="Create a research group">
        <div className="space-y-4">
          <Field label="Group name"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="e.g. Finance 101 study group" /></Field>
          <Field label="Description (optional)"><textarea className={cx(inputCls, 'h-20')} value={desc} onChange={e => setDesc(e.target.value)} maxLength={300} /></Field>
          <ErrorBox error={err} />
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setCreate(false)}>Cancel</Button><Button onClick={doCreate} loading={busy === 'c'} disabled={name.trim().length < 2}>Create</Button></div>
        </div>
      </Modal>
    </div>
  );
}

// ===================== group =====================
export function GroupPage() {
  const { id } = useParams(); const nav = useNavigate(); const { toast } = useApp();
  const { data: g, error, reload, setData } = useApi(`/groups/${id}`);
  const { data: cases } = useApi<any[]>('/cases');
  const [share, setShare] = useState(false); const [busy, setBusy] = useState(''); const [err, setErr] = useState<any>(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!g) return <PageSkeleton />;
  const mine = (cases ?? []).filter(c => !c.group);
  const act = async (k: string, fn: () => Promise<any>) => { setBusy(k); setErr(null); try { await fn(); } catch (e: any) { setErr(e); toast(e.message, 'err'); } finally { setBusy(''); } };
  const copy = () => { navigator.clipboard?.writeText(g.invite.code).then(() => toast('Invitation code copied.')); };
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" to="/app/groups"><ArrowLeft className="size-4" />All groups</Button>
      <PageHeader title={<span className="flex flex-wrap items-center gap-2">{g.name}{g.isDemo && <DemoTag>Demo group</DemoTag>}</span>} subtitle={g.description}
        actions={<Button onClick={() => setShare(true)}><Share2 className="size-4" />Share a TikTok analysis</Button>} />
      {g.isDemo && <div className="rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-warn">Emma, Daniel and Sofia are simulated demo members. They act automatically when the facilitator moves the group to the next phase.</div>}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3"><h2 className="font-bold">Shared research</h2>
          {!g.cases.length ? <Empty icon={FileText} title="Nothing shared yet" text="Share one of your analyzed TikToks to start a group research session." /> :
            g.cases.map((c: any) => (
              <Link key={c.id} to={`/app/groups/${g.id}/cases/${c.id}`} className="block"><Card className="p-4 hover:border-teal/50 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="font-bold">{c.asset}</div><div className="text-xs text-mute">TikTok by {c.tiktokCreator} · shared by {c.sharedBy} · {fmtDate(c.createdAt)}</div></div>
                  <Badge tone={c.phase === 8 ? 'pos' : 'teal'}>Phase {c.phase}/8 · {c.phaseName}</Badge></div>
                <Progress className="mt-3" value={c.phase / 8 * 100} tone="teal" /></Card></Link>))}
        </div>
        <div className="space-y-4">
          <Card><h2 className="font-bold mb-3">Members ({g.members.length})</h2><ul className="space-y-2">{g.members.map((m: any) => (
            <li key={m.id} className="flex items-center gap-2 text-sm"><div className="size-8 rounded-full bg-elev grid place-items-center font-semibold">{m.name[0]}</div><span className="flex-1">{m.name}{m.you && ' (you)'}</span>{m.role === 'owner' && <Badge tone="lime">Owner</Badge>}{m.simulated && <Badge tone="warn">simulated</Badge>}</li>))}</ul></Card>
          <Card className="space-y-3"><h2 className="font-bold">Invitation</h2>
            <div className="flex items-center gap-2"><code className="flex-1 rounded-lg bg-bg2 border border-line px-3 py-2 font-mono tracking-widest text-center">{g.invite.code}</code><Button size="sm" variant="secondary" onClick={copy} aria-label="Copy code"><Copy className="size-4" /></Button></div>
            <div className={cx('text-xs', g.invite.expired ? 'text-neg' : 'text-mute')}>{g.invite.expired ? 'Expired' : 'Expires'} {fmtDate(g.invite.expiresAt, true)}</div>
            {g.isOwner && <Button size="sm" variant="secondary" loading={busy === 'inv'} onClick={() => act('inv', async () => { setData(await post(`/groups/${g.id}/invite`)); toast('New invitation code created. The old one no longer works.'); })}><RefreshCw className="size-4" />New code</Button>}
            {!g.isOwner && <Button size="sm" variant="danger" loading={busy === 'leave'} onClick={() => act('leave', async () => { if (!confirm('Leave this group?')) return; await post(`/groups/${g.id}/leave`); nav('/app/groups'); })}>Leave group</Button>}
          </Card>
        </div>
      </div>
      <Modal open={share} onClose={() => setShare(false)} title="Share a TikTok analysis with the group">
        <div className="space-y-3">
          {!cases ? <PageSkeleton /> : !mine.length ? <p className="text-sm text-ink2">You have no unshared analyses. <Link to="/app/analyze" className="text-teal hover:underline">Analyze a TikTok first.</Link></p> :
            mine.map(c => <button key={c.id} onClick={() => act('s' + c.id, async () => { const r = await post(`/groups/${g.id}/cases`, { caseId: c.id }); nav(`/app/groups/${g.id}/cases/${r.groupCaseId}`); })}
              className="w-full text-left rounded-xl border border-line p-3 hover:border-teal/60 flex items-center justify-between gap-2"><span><span className="font-semibold">{c.asset}</span><span className="block text-xs text-mute">{fmtDate(c.createdAt)}</span></span>{busy === 's' + c.id ? '…' : <ArrowRight className="size-4 text-mute" />}</button>)}
          <ErrorBox error={err} />
          <p className="text-xs text-mute">Members see the TikTok and the research the group funds. Your private wallet and individual answers stay private.</p>
        </div>
      </Modal>
    </div>
  );
}

// ===================== group research case (8 phases) =====================
export function GroupCase() {
  const { gid, id } = useParams(); const { refresh, toast } = useApp();
  const [poll, setPoll] = useState<number | undefined>();
  const { data: v, error, reload, setData } = useApi(`/group-cases/${id}`, poll);
  const { data: cat } = useApi('/catalog');
  const [busy, setBusy] = useState('');
  const running = v?.jobs.some((j: any) => ['reserved', 'running'].includes(j.status));
  useEffect(() => { setPoll(running ? 1500 : undefined); if (!running && v) refresh(); }, [running]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!v) return <PageSkeleton />;
  const act = async (k: string, path: string, body?: any, after?: (r: any) => void) => {
    setBusy(k);
    try { const r = await post(`/group-cases/${id}/${path}`, body); if (r && r.phase) setData(r); else reload(); after?.(r); refresh(); return r; }
    catch (e: any) { toast(e.message, 'err'); throw e; } finally { setBusy(''); }
  };
  const P = v.phase;
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" to={`/app/groups/${gid}`}><ArrowLeft className="size-4" />{v.groupName}</Button>
      <PageHeader title={<span className="flex flex-wrap items-center gap-2">{v.tiktok.asset}{v.tiktok.isDemo && <DemoTag />}</span>} subtitle={`Group research · shared by ${v.tiktok.sharedBy}`}
        actions={v.isFacilitator && P < 8 && <Button onClick={() => { if (P === 7 && !confirm('Close the vote and finish? Unused pool credits will be released back to members.')) return; act('adv', 'advance').catch(() => {}); }} loading={busy === 'adv'}>Next phase: {v.phases[P]}<ArrowRight className="size-4" /></Button>} />
      {/* stepper */}
      <ol className="grid grid-cols-4 lg:grid-cols-8 gap-1.5" aria-label="Research phases">{v.phases.map((name: string, i: number) => (
        <li key={name} aria-current={i + 1 === P ? 'step' : undefined} className={cx('rounded-lg border px-2 py-2 text-[11px] leading-tight', i + 1 === P ? 'border-teal bg-teal/15 text-ink font-semibold' : i + 1 < P ? 'border-line text-ink2' : 'border-line/50 text-mute')}>
          <div className={cx('h-1 rounded-full mb-1.5', i + 1 <= P ? 'bg-teal' : 'bg-line')} />{i + 1}. {name}</li>))}</ol>
      {v.isDemo && <p className="text-xs text-warn">Demo: Emma, Daniel and Sofia are simulated members who respond when the phase advances. {v.isFacilitator ? 'You are the facilitator.' : ''}</p>}
      {!v.isFacilitator && P < 8 && <p className="text-xs text-mute">The group owner or the member who shared this TikTok moves the group between phases.</p>}

      <div className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-5 min-w-0">
          <Card className="space-y-3"><Label>Phase 1 · The original TikTok</Label>
            <div className="rounded-2xl bg-gradient-to-br from-[#1b1530] to-[#0d1a22] border border-line p-5 text-white"><div className="text-sm text-white/70">{v.tiktok.creator}</div>{v.tiktok.caption && <div className="text-sm text-white/80 mt-1">{v.tiktok.caption}</div>}<p className="mt-3 whitespace-pre-line">{v.tiktok.transcript}</p></div>
          </Card>
          <Impressions v={v} act={act} busy={busy} />
          {P >= 3 && <Research v={v} act={act} busy={busy} analyses={cat?.analyses ?? []} />}
          {P >= 5 && <GroupCheck v={v} act={act} busy={busy} />}
          {P >= 4 && <Discussion v={v} act={act} busy={busy} />}
          {P >= 7 && <VotePanel v={v} act={act} busy={busy} />}
          {P === 8 && <Report v={v} act={act} busy={busy} />}
          <Disclaimer />
        </div>
        <aside className="space-y-4 xl:sticky xl:top-20">
          <Pool v={v} act={act} busy={busy} />
          <Card><h2 className="font-bold mb-2 text-sm">Members</h2><ul className="space-y-1.5 text-sm">{v.members.map((m: any) => <li key={m.name} className="flex items-center gap-2"><span className="flex-1">{m.name}{m.you && ' (you)'}</span>{v.skeptic?.name === m.name && <Badge tone="warn"><ShieldQuestion className="size-3" />Skeptic</Badge>}{m.simulated && <Badge tone="mute">sim</Badge>}</li>)}</ul>
            {v.skeptic?.you && <p className="text-xs text-warn mt-2">You are the designated skeptic: your job is to challenge the thesis respectfully, whatever you personally think.</p>}
            {v.isFacilitator && P < 8 && <div className="flex gap-2 mt-3"><Button size="sm" variant="secondary" onClick={() => act('sk', 'skeptic', {}).catch(() => {})} loading={busy === 'sk'}>Rotate skeptic</Button>{v.skeptic && <Button size="sm" variant="ghost" onClick={() => act('sk0', 'skeptic', { off: true }).catch(() => {})}>Turn off</Button>}</div>}
          </Card>
        </aside>
      </div>
    </div>
  );
}

type PanelProps = { v: any; act: (k: string, path: string, body?: any, after?: (r: any) => void) => Promise<any>; busy: string };

function Bars({ rows, total, tone = 'teal' }: { rows: any[]; total?: number; tone?: string }) {
  const max = total ?? Math.max(1, ...rows.map(r => r.n));
  return <div className="space-y-2">{rows.map(r => <div key={r.id}><div className="flex justify-between text-sm mb-1"><span>{r.label}</span><span className="tabular text-ink2">{r.n}</span></div><Progress value={r.n / Math.max(1, max) * 100} tone={tone} /></div>)}</div>;
}

function Impressions({ v, act, busy }: PanelProps) {
  const mine = v.impressions.mine;
  const [f, setF] = useState<any>({ assessment: mine?.assessment ?? null, confidence: mine?.confidence ?? null, reason: mine?.reason ?? '', unknowns: mine?.unknowns ?? '' });
  const open = v.phase <= 2;
  return (
    <Card className="space-y-4"><div className="flex flex-wrap justify-between gap-2"><Label>Phase 2 · Independent first impression</Label><Badge tone="mute">{v.impressions.submitted} of {v.impressions.total} recorded</Badge></div>
      {open ? <>
        <p className="text-sm text-ink2 flex gap-2"><EyeOff className="size-4 shrink-0 mt-0.5 text-teal" />Private until the phase ends. Nobody sees individual answers — only totals, after everyone had a chance to think independently. This reduces groupthink.</p>
        <div className="grid sm:grid-cols-2 gap-2">{Object.entries(v.impressions.labels).map(([k, l]: any) => <label key={k} className={cx('flex gap-2 rounded-xl border p-3 text-sm cursor-pointer', f.assessment === k ? 'border-teal bg-teal/10' : 'border-line')}><input type="radio" name="imp" className="accent-[var(--teal)]" checked={f.assessment === k} onChange={() => setF({ ...f, assessment: k })} />{l}</label>)}</div>
        <div><div className="text-xs text-mute mb-1.5">Confidence</div><ConfidencePicker value={f.confidence} onChange={c => setF({ ...f, confidence: c })} /></div>
        <div className="grid sm:grid-cols-2 gap-3"><Field label="Why? (one or two sentences)"><textarea className={cx(inputCls, 'h-20')} value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} maxLength={500} /></Field>
          <Field label="What would you need to know?"><textarea className={cx(inputCls, 'h-20')} value={f.unknowns} onChange={e => setF({ ...f, unknowns: e.target.value })} maxLength={500} /></Field></div>
        <Button variant="secondary" disabled={!f.assessment} loading={busy === 'imp'} onClick={() => act('imp', 'impression', f).catch(() => {})}>{mine ? 'Update my impression' : 'Record my impression'}</Button>
        {mine && <p className="text-xs text-pos">Your impression is recorded privately.</p>}
      </> : v.impressions.aggregate ? <><p className="text-sm text-ink2">Aggregated first impressions (anonymous):</p><Bars rows={v.impressions.aggregate} total={v.impressions.submitted} /></> : null}
    </Card>
  );
}

function Pool({ v, act, busy }: PanelProps) {
  const { me } = useApp();
  const [amount, setAmount] = useState(25); const [consent, setConsent] = useState(false); const [key, setKey] = useState(newKey);
  const p = v.pool; const canContribute = p.status === 'open' && v.phase <= 6;
  return (
    <Card className="space-y-3 border-gold/30"><h2 className="font-bold flex items-center gap-2"><BarChart3 className="size-4 text-gold" />Research Pool</h2>
      <div className="grid grid-cols-3 gap-2 text-center">{[['Reserved', p.allocated], ['Spent', p.spent], ['Remaining', p.remaining]].map(([l, n]: any) => <div key={l} className="rounded-xl bg-bg2 p-2"><div className="text-[11px] text-mute">{l}</div><div className="font-bold tabular">{n}</div></div>)}</div>
      {p.contributions.length > 0 && <ul className="text-xs space-y-1">{p.contributions.map((c: any) => <li key={c.name} className="flex justify-between"><span>{c.name}{c.you && ' (you)'}</span><span className="tabular text-ink2">{c.reserved} reserved · {c.spent} spent</span></li>)}</ul>}
      {p.status !== 'open' ? <p className="text-xs text-mute">The pool is closed. Unused reservations went back to each member's own wallet (free or subscription credits whose period already ended expire normally).</p>
        : canContribute && <div className="space-y-2 pt-2 border-t border-line">
          <label className="flex items-center gap-2 text-sm"><span className="text-ink2">Reserve</span><input type="number" min={1} max={1000} value={amount} onChange={e => setAmount(Math.max(1, Math.min(1000, Math.floor(Number(e.target.value) || 1))))} className={cx(inputCls, 'w-24 py-1.5')} /><span className="text-ink2">HC</span></label>
          <div className="text-xs text-mute">Your available balance: {me?.wallet?.total ?? '—'} HC</div>
          <label className="flex gap-2 text-xs text-ink2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5" />I authorize reserving {amount} of my own HypeCredits for this group's research. Unused credits are released back to me when the pool closes.</label>
          <Button size="sm" variant="gold" className="w-full" disabled={!consent} loading={busy === 'con'} onClick={() => act('con', 'contribute', { amount, consent, idempotencyKey: key }, () => { setConsent(false); setKey(newKey()); }).catch(() => {})}>Contribute {amount} HC</Button>
        </div>}
      <p className="text-[11px] text-mute">Nobody can spend another member's credits. Group research is charged once to the pool, not to each member.</p>
    </Card>
  );
}

function Research({ v, act, busy, analyses }: PanelProps & { analyses: any[] }) {
  const nav = useNavigate();
  const [mod, setMod] = useState(''); const [reason, setReason] = useState('');
  const unlockedIds = v.unlocked.map((u: any) => u.id);
  const [sel, setSel] = useState<string[]>([]);
  const [price, setPrice] = useState<any>(null); const [key, setKey] = useState(newKey); const [err, setErr] = useState<any>(null);
  useEffect(() => { if (!sel.length) return setPrice(null); post(`/cases/${v.caseId}/price`, { modules: sel }).then(setPrice).catch(() => {}); }, [sel.join()]);
  const candidates = useMemo(() => analyses.filter((a: any) => a.id !== 'full' && !unlockedIds.includes(a.id)), [analyses, v.unlocked.length]);
  const open = v.phase >= 3 && v.phase <= 6 && v.pool.status === 'open';
  const fund = async () => { setErr(null); try { await act('fund', 'fund', { modules: sel, idempotencyKey: key }); setSel([]); setKey(newKey()); } catch (e) { setErr(e); } };
  return (
    <Card className="space-y-4"><Label>Phase 3–4 · Research selection & evidence</Label>
      <div><h3 className="font-semibold mb-2">Proposal board</h3>
        {!v.board.length ? <p className="text-sm text-ink2">No proposals yet.</p> : <ul className="space-y-2">{v.board.map((b: any) => (
          <li key={b.id} className={cx('rounded-xl border p-3', b.unlocked ? 'border-pos/40 bg-pos/5' : 'border-line')}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-semibold text-sm">{b.name} <HC n={b.cost} className="ml-1 text-xs" /></div><div className="flex items-center gap-2">{b.unlocked ? <Badge tone="pos">Unlocked</Badge> : open && <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={sel.includes(b.id)} onChange={() => setSel(s => s.includes(b.id) ? s.filter(x => x !== b.id) : [...s, b.id])} />Fund</label>}<Badge tone="teal">{b.supporters.length} supporting</Badge></div></div>
            <ul className="mt-1.5 space-y-0.5">{b.supporters.map((s: any, i: number) => <li key={i} className="text-xs text-ink2">{s.name}{s.you && ' (you)'}: {s.reason || '—'}</li>)}</ul>
          </li>))}</ul>}
      </div>
      {open && <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
        <Field label="Propose an analysis"><select className={inputCls} value={mod} onChange={e => setMod(e.target.value)}><option value="">Choose…</option>{candidates.map((a: any) => <option key={a.id} value={a.id}>{a.name} ({a.cost} HC)</option>)}</select></Field>
        <Field label="Why does the group need it?"><input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} maxLength={400} /></Field>
        <Button variant="secondary" disabled={!mod} loading={busy === 'prop'} onClick={() => act('prop', 'propose', { moduleId: mod, reason }, () => { setMod(''); setReason(''); }).catch(() => {})}>Propose</Button>
      </div>}
      {open && sel.length > 0 && <div className="rounded-xl border border-gold/40 bg-gold/5 p-3 space-y-2">
        <div className="flex justify-between text-sm"><span>Selected: {sel.length} · cost from the pool</span><HC n={price?.cost ?? '…'} /></div>
        {price && price.cost > v.pool.remaining && <p className="text-xs text-neg">The pool has {v.pool.remaining} HC. Members need to contribute {price.cost - v.pool.remaining} HC more.</p>}
        <ErrorBox error={err} />
        <Button size="sm" variant="gold" onClick={fund} loading={busy === 'fund'} disabled={!price || price.cost > v.pool.remaining}>Fund from Research Pool</Button>
      </div>}
      {v.jobs.length > 0 && <div><h3 className="font-semibold mb-2">Research runs</h3><ul className="space-y-1.5 text-sm">{v.jobs.map((j: any) => <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg2 px-3 py-2"><span>{j.modules.length} analyses · <HC n={j.cost} /></span><span className="flex items-center gap-2"><Badge tone={j.status === 'completed' ? 'pos' : j.status === 'failed' ? 'neg' : 'warn'}>{j.status === 'completed' ? 'Completed' : j.status === 'failed' ? 'Failed — credits returned to pool' : j.stage || 'Running'}</Badge>{['reserved', 'running'].includes(j.status) && <Link to={`/app/jobs/${j.id}`} className="text-xs text-teal hover:underline">Watch</Link>}</span></li>)}</ul></div>}
      {v.unlocked.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pos/40 bg-pos/5 p-3"><div className="text-sm"><b>{v.unlocked.length} analyses unlocked for the group:</b> <span className="text-ink2">{v.unlocked.map((u: any) => u.name).join(', ')}</span></div><Button size="sm" variant="secondary" onClick={() => nav(`/app/cases/${v.caseId}`)}><Eye className="size-4" />Open shared report</Button></div>}
    </Card>
  );
}

function GroupCheck({ v, act, busy }: PanelProps) {
  const nav = useNavigate();
  const mine = v.check.mine; const myShare = v.shares.find((s: any) => s.you);
  return (
    <Card className="space-y-3"><Label>Phase 5 · Individual knowledge checks</Label>
      <p className="text-sm text-ink2">Everyone takes their own check on the research the group unlocked. Results are private; you can choose to share only your study focus.</p>
      <div className="flex flex-wrap items-center gap-3">
        {mine?.status === 'completed' ? <Button variant="secondary" to={`/app/checks/${mine.id}/results`}><CheckCircle2 className="size-4" />My results ({mine.score}%)</Button>
          : mine ? <Button variant="edu" to={`/app/checks/${mine.id}`}>Continue my check</Button>
          : <Button variant="edu" disabled={!v.unlocked.length} loading={busy === 'chk'} onClick={() => act('chk', 'check', {}, r => nav(`/app/checks/${r.checkId}`)).catch(() => {})}>Take my knowledge check</Button>}
        <span className="text-xs text-mute">{v.check.completedMembers} member{v.check.completedMembers === 1 ? '' : 's'} completed a check</span>
      </div>
      <div className="pt-2 border-t border-line space-y-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!myShare} onChange={e => act('share', 'share', { share: e.target.checked }).catch(() => {})} />Share my study focus with the group (never my answers or scores)</label>
        {v.shares.length > 0 && <ul className="text-xs space-y-1">{v.shares.map((s: any) => <li key={s.name}><b>{s.name}{s.you && ' (you)'}:</b> <span className="text-ink2">{s.focus}</span></li>)}</ul>}
      </div>
    </Card>
  );
}

const CHALLENGE_CATS = ['supports', 'contradicts', 'uncertainty', 'change_mind', 'popularity'];
function Discussion({ v, act, busy }: PanelProps) {
  const cats = Object.keys(v.categories).filter(c => v.phase >= 6 ? true : !CHALLENGE_CATS.includes(c));
  const [cat, setCat] = useState(v.phase === 6 ? 'contradicts' : 'evidence'); const [text, setText] = useState('');
  const open = v.phase >= 4 && v.phase <= 8;
  const tone = (c: string) => ['contradiction', 'contradicts'].includes(c) ? 'neg' : ['supports', 'evidence'].includes(c) ? 'pos' : ['uncertainty', 'question', 'change_mind'].includes(c) ? 'warn' : 'teal';
  return (
    <Card className="space-y-4"><Label>{v.phase >= 6 ? 'Phase 6 · Challenge the hypothesis' : 'Phase 4 · Evidence discussion'}</Label>
      {v.phase === 6 && <div className="grid sm:grid-cols-2 gap-2 text-xs">{['What supports the claim?', 'What contradicts it?', 'What is the biggest uncertainty?', 'What would change our minds?', 'Are we reacting to popularity or to evidence?'].map(q => <div key={q} className="rounded-lg bg-bg2 border border-line px-3 py-2">{q}</div>)}</div>}
      {!v.discussion.length ? <p className="text-sm text-ink2">No posts yet. Start with a piece of evidence or a question.</p> :
        <ul className="space-y-2">{v.discussion.map((p: any) => <li key={p.id} className="rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs mb-1"><b className="text-sm">{p.author}{p.you && ' (you)'}</b>{p.skeptic && <Badge tone="warn"><ShieldQuestion className="size-3" />Skeptic</Badge>}<Badge tone={tone(p.category)}>{p.categoryLabel}</Badge><span className="text-mute">{fmtDate(p.at, true)}</span></div>
          <p className="text-sm">{p.content}</p></li>)}</ul>}
      {open && <div className="space-y-2 pt-2 border-t border-line">
        <div className="flex flex-wrap gap-1.5">{cats.map(c => <button key={c} onClick={() => setCat(c)} className={cx('px-2.5 py-1 rounded-full text-xs border', cat === c ? 'border-teal bg-teal/10 text-ink' : 'border-line text-ink2')}>{v.categories[c]}</button>)}</div>
        <textarea className={cx(inputCls, 'h-20')} value={text} onChange={e => setText(e.target.value)} maxLength={1000} placeholder="Point to evidence from the report, not to popularity." aria-label="Your post" />
        <Button size="sm" variant="secondary" disabled={text.trim().length < 2} loading={busy === 'post'} onClick={() => act('post', 'post', { category: cat, content: text }, () => setText('')).catch(() => {})}><MessageSquare className="size-4" />Post</Button>
      </div>}
    </Card>
  );
}

function VotePanel({ v, act, busy }: PanelProps) {
  const [choice, setChoice] = useState<string | null>(null); const [conf, setConf] = useState<string | null>(null);
  const vt = v.vote;
  return (
    <Card className="space-y-4"><div className="flex flex-wrap justify-between gap-2"><Label>Phase 7 · Final anonymous vote</Label><Badge tone="mute">{vt.voted} of {vt.total} voted</Badge></div>
      {vt.status === 'open' && !vt.mine && <>
        <p className="text-sm text-ink2 flex gap-2"><Lock className="size-4 shrink-0 mt-0.5 text-teal" />Anonymous and final. Results stay hidden until the vote closes, and nobody — including the facilitator — can see who voted what.</p>
        <div className="space-y-2">{Object.entries(vt.labels).map(([k, l]: any) => <label key={k} className={cx('flex gap-2 rounded-xl border p-3 text-sm cursor-pointer', choice === k ? 'border-teal bg-teal/10' : 'border-line')}><input type="radio" name="vote" className="accent-[var(--teal)]" checked={choice === k} onChange={() => setChoice(k)} />{l}</label>)}</div>
        <div><div className="text-xs text-mute mb-1.5">Confidence</div><ConfidencePicker value={conf} onChange={setConf} /></div>
        <Button disabled={!choice} loading={busy === 'vote'} onClick={() => act('vote', 'vote', { choice, confidence: conf }).catch(() => {})}><Vote className="size-4" />Submit anonymous vote</Button>
      </>}
      {vt.mine && <p className="text-sm text-pos">Your vote is recorded: “{vt.labels[vt.mine.choice]}”. Only you can see this.</p>}
      {vt.results ? <Bars rows={vt.results} total={vt.voted} /> : vt.status !== 'open' && !vt.results && <p className="text-sm text-ink2">Results appear when the vote closes.</p>}
    </Card>
  );
}

function Report({ v, act, busy }: PanelProps) {
  const r = v.report; const [c, setC] = useState(v.conclusion ?? '');
  const List = ({ title, items, tone }: { title: string; items: any[]; tone: string }) => <div><h3 className={cx('font-semibold text-sm mb-1.5', tone)}>{title}</h3>{items.length ? <ul className="space-y-1 text-sm list-disc pl-5">{items.map((x: any, i: number) => <li key={i}>{typeof x === 'string' ? x : <>{x.text} <span className="text-mute text-xs">— {x.by ?? x.module}</span></>}</li>)}</ul> : <p className="text-xs text-mute">None recorded.</p>}</div>;
  return (
    <Card className="space-y-5 border-pos/40"><div className="flex items-center justify-between gap-2"><Label>Phase 8 · Group report</Label><Button size="sm" variant="ghost" onClick={() => window.print()}><FileText className="size-4" />Print</Button></div>
      <div className="grid sm:grid-cols-2 gap-5"><div><h3 className="font-semibold text-sm mb-2">First impressions</h3><Bars rows={r.initial} /></div><div><h3 className="font-semibold text-sm mb-2">Final vote</h3><Bars rows={r.final} tone="edu" /></div></div>
      <p className="text-xs text-mute">{r.note}</p>
      <div className="grid sm:grid-cols-3 gap-3 text-center"><div className="rounded-xl bg-bg2 p-3"><div className="text-xs text-mute">Credits spent</div><HC n={r.creditsSpent} /></div><div className="rounded-xl bg-bg2 p-3"><div className="text-xs text-mute">Released to members</div><HC n={r.released} /></div><div className="rounded-xl bg-bg2 p-3"><div className="text-xs text-mute">Verdict</div><div className="font-bold">{r.verdict ? `${r.verdict.category} · ${r.verdict.title}` : '—'}</div></div></div>
      {r.modules.length > 0 && <div className="text-sm"><b>Research the group unlocked:</b> <span className="text-ink2">{r.modules.join(', ')}</span></div>}
      <div className="grid md:grid-cols-3 gap-4"><List title="Supporting evidence" items={r.supporting} tone="text-pos" /><List title="Concerns" items={r.concerns} tone="text-neg" /><List title="Open uncertainties" items={r.uncertainties} tone="text-warn" /></div>
      {r.minority.length > 0 && <div className="rounded-xl border border-line p-3 text-sm"><b className="flex items-center gap-1.5"><Flag className="size-4" />Minority views</b>{r.minority.map((m: string) => <p key={m} className="text-ink2 mt-1">{m}</p>)}</div>}
      <div><h3 className="font-semibold text-sm mb-1.5">Limitations</h3><ul className="text-sm text-ink2 list-disc pl-5 space-y-0.5">{r.limitations.map((l: string) => <li key={l}>{l}</li>)}</ul></div>
      <div className="pt-3 border-t border-line"><h3 className="font-semibold text-sm mb-2">Group conclusion</h3>
        {v.isFacilitator ? <><textarea className={cx(inputCls, 'h-24')} value={c} onChange={e => setC(e.target.value)} maxLength={2000} placeholder="Summarize what the group concluded and why — including disagreements." /><Button size="sm" className="mt-2" variant="secondary" loading={busy === 'concl'} onClick={() => act('concl', 'conclusion', { conclusion: c }).catch(() => {})}>Save conclusion</Button></>
          : <p className="text-sm">{v.conclusion || <span className="text-mute">The facilitator hasn't recorded a conclusion yet.</span>}</p>}
      </div>
    </Card>
  );
}
