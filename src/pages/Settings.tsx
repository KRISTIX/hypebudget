// Account settings (with the demo control panel), feedback form, and the admin panel.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Download, FlaskConical, Moon, RefreshCcw, Repeat, RotateCcw, Send, ShieldCheck, Sun, Trash2, XCircle } from 'lucide-react';
import { api, patch, post, useApi, eur, fmtDate } from '../api.ts';
import { useApp, Button, Card, Badge, ErrorBox, PageHeader, PageSkeleton, Label, Modal, Field, inputCls, cx } from '../ui.tsx';

// ===================== settings =====================
export function Settings() {
  const { me, setMe, toast, theme, setTheme } = useApp();
  const nav = useNavigate();
  const [name, setName] = useState(me?.user?.name ?? '');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [del, setDel] = useState(false); const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState<any>(null);
  if (!me?.user) return <PageSkeleton />;
  const run = async (k: string, fn: () => Promise<any>) => { setBusy(k); setErr(null); try { await fn(); } catch (e: any) { setErr(e); toast(e.message, 'err'); } finally { setBusy(''); } };
  const exportData = async () => run('exp', async () => {
    const data = await api('/me/export');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'hypebudget-export.json'; a.click(); URL.revokeObjectURL(a.href);
  });
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle={me.user.isDemo ? 'You are using a temporary demo account. It is deleted automatically after 3 days.' : `Signed in as ${me.user.email}`} />
      {me.user.isDemo && <DemoPanel />}
      <Card className="space-y-4"><h2 className="font-bold">Profile</h2>
        <Field label="Display name"><div className="flex gap-2"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} maxLength={60} /><Button variant="secondary" loading={busy === 'name'} disabled={name.trim().length < 1 || name === me.user.name} onClick={() => run('name', async () => { setMe(await patch('/me', { name })); toast('Name updated.'); })}>Save</Button></div></Field>
        <div><Label className="mb-2">Appearance</Label><div className="flex gap-2">{[['dark', 'Dark', Moon], ['light', 'Light', Sun]].map(([k, l, I]: any) => <button key={k} onClick={() => setTheme(k)} className={cx('flex items-center gap-2 rounded-xl border px-4 py-2 text-sm', theme === k ? 'border-lime bg-lime/10' : 'border-line text-ink2')}><I className="size-4" />{l}</button>)}</div></div>
      </Card>
      {!me.user.isDemo && <Card className="space-y-3"><h2 className="font-bold">Change password</h2>
        <div className="grid sm:grid-cols-2 gap-3"><Field label="Current password"><input type="password" autoComplete="current-password" className={inputCls} value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password" hint="At least 8 characters"><input type="password" autoComplete="new-password" className={inputCls} value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></Field></div>
        <Button variant="secondary" disabled={!pw.current || pw.next.length < 8} loading={busy === 'pw'} onClick={() => run('pw', async () => { await post('/me/password', pw); setPw({ current: '', next: '' }); toast('Password changed.'); })}>Update password</Button>
      </Card>}
      <Card className="space-y-3"><h2 className="font-bold flex items-center gap-2"><ShieldCheck className="size-5 text-teal" />Your data</h2>
        <p className="text-sm text-ink2">Download everything HypeBudget stores about you: profile, wallet and transactions, research, answers, learning progress and group activity.</p>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={exportData} loading={busy === 'exp'}><Download className="size-4" />Export my data (JSON)</Button><Button variant="danger" onClick={() => setDel(true)}><Trash2 className="size-4" />Delete account</Button></div>
      </Card>
      <ErrorBox error={err} />
      <Modal open={del} onClose={() => setDel(false)} title="Delete your account?">
        <div className="space-y-3 text-sm">
          <p className="text-ink2">This permanently deletes your account, wallet, research, answers, learning progress and group memberships. Purchased credits can't be recovered. Groups you own are deleted too.</p>
          <Field label="Type DELETE to confirm"><input className={inputCls} value={confirmText} onChange={e => setConfirmText(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDel(false)}>Cancel</Button>
            <Button variant="danger" disabled={confirmText !== 'DELETE'} loading={busy === 'del'} onClick={() => run('del', async () => { await api('/me', 'DELETE', { confirm: 'DELETE' }); setMe({ user: null }); nav('/'); })}>Delete permanently</Button></div>
        </div>
      </Modal>
    </div>
  );
}

function DemoPanel() {
  const { me, setMe, refresh, toast } = useApp(); const nav = useNavigate();
  const [busy, setBusy] = useState(''); const [log, setLog] = useState<string[]>([]);
  const say = (m: string) => { setLog(l => [`${new Date().toLocaleTimeString()} — ${m}`, ...l].slice(0, 6)); toast(m); };
  const run = async (k: string, fn: () => Promise<string>) => { setBusy(k); try { say(await fn()); await refresh(); } catch (e: any) { say(e.message); } finally { setBusy(''); } };
  const w = me?.wallet;
  const actions = [
    { k: 'adv', icon: CalendarClock, label: 'Simulate 14 days passing', text: 'Moves your account clock forward: free credits reset to 100 (no accumulation); cancelled subscriptions end at period end.', fn: async () => { const r = await post('/demo/advance', { days: 14 }); setMe(r); return `14 days later. Free balance: ${r.wallet.free} HC, total ${r.wallet.total} HC.`; } },
    { k: 'ren', icon: Repeat, label: 'Simulate successful renewal', text: 'Jumps to the end of the billing month. Unused subscription credits expire and a fresh 600 HC is granted.', fn: async () => { const r = await post('/demo/renew', { outcome: 'success' }); setMe(r.me); return `Renewal succeeded. Subscription balance: ${r.me.wallet.subscription} HC.`; } },
    { k: 'fail', icon: XCircle, label: 'Simulate failed renewal', text: 'The renewal payment is declined: no new credits, subscription marked as payment failed.', fn: async () => { const r = await post('/demo/renew', { outcome: 'fail' }); setMe(r.me); return 'Renewal payment failed. No new subscription credits were granted.'; } },
    { k: 'can', icon: RotateCcw, label: 'Simulate cancellation', text: 'Cancels at period end. Benefits continue until then; purchased credits are never affected.', fn: async () => { await post('/demo/cancel'); return 'Cancellation scheduled for the end of the billing period.'; } },
    { k: 'dup', icon: RefreshCcw, label: 'Replay last payment confirmation', text: 'Sends the same provider event again to prove credits are granted only once.', fn: async () => { const r = await post('/demo/replay-payment'); return r.duplicate ? `Duplicate ignored. Balance stayed ${r.before} → ${r.after} HC.` : `Balance ${r.before} → ${r.after} HC.`; } },
  ];
  return (
    <Card className="space-y-4 border-warn/50 bg-warn/5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold flex items-center gap-2"><FlaskConical className="size-5 text-warn" />Demo control panel</h2><Badge tone="warn">Demo only · simulated</Badge></div>
      <p className="text-sm text-ink2">For presentations: simulate time and payment events on this demo account. Nothing here touches real money or real accounts.</p>
      {w && <div className="grid grid-cols-4 gap-2 text-center text-xs">{[['Free', w.free], ['Subscription', w.subscription], ['Purchased', w.purchased], ['Next free reset', fmtDate(w.nextFreeRefillAt)]].map(([l, v]) => <div key={l} className="rounded-xl bg-bg2 border border-line p-2"><div className="text-mute">{l}</div><div className="font-bold tabular text-sm">{v}</div></div>)}</div>}
      <div className="grid sm:grid-cols-2 gap-2">{actions.map(a => <button key={a.k} disabled={!!busy} onClick={() => run(a.k, a.fn)} className="text-left rounded-xl border border-line bg-card p-3 hover:border-warn/60 disabled:opacity-60">
        <div className="font-semibold text-sm flex items-center gap-2"><a.icon className="size-4 text-warn" />{a.label}{busy === a.k && '…'}</div><div className="text-xs text-ink2 mt-1">{a.text}</div></button>)}</div>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" to="/app/billing">Start a simulated subscription</Button>
        <Button size="sm" variant="danger" loading={busy === 'reset'} onClick={() => { if (confirm('Reset the demo? All demo progress is replaced with a fresh demo account.')) run('reset', async () => { setMe(await post('/demo/reset')); nav('/onboarding'); return 'Demo reset.'; }); }}><AlertTriangle className="size-4" />Reset demo account</Button></div>
      {log.length > 0 && <ul className="text-xs font-mono text-ink2 space-y-0.5 border-t border-line pt-3" aria-live="polite">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    </Card>
  );
}

// ===================== feedback =====================
export function Feedback() {
  const { toast } = useApp();
  const [category, setCategory] = useState('general'); const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false); const [err, setErr] = useState<any>(null);
  const send = async () => { setBusy(true); setErr(null); try { await post('/feedback', { category, message }); setSent(true); setMessage(''); toast('Thanks — feedback sent.'); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Send feedback" subtitle="Tell us what's confusing, broken or missing. Please don't include personal financial details." />
      <Card className="space-y-4">
        <Field label="Topic"><select className={inputCls} value={category} onChange={e => setCategory(e.target.value)}>{[['general', 'General'], ['bug', 'Something is broken'], ['research', 'Research & reports'], ['learning', 'Learning & study plan'], ['billing', 'Credits & billing'], ['groups', 'Groups']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Message"><textarea className={cx(inputCls, 'h-36')} value={message} onChange={e => { setMessage(e.target.value); setSent(false); }} maxLength={3000} /></Field>
        <ErrorBox error={err} />
        <div className="flex items-center gap-3"><Button onClick={send} loading={busy} disabled={message.trim().length < 3}><Send className="size-4" />Send</Button>{sent && <span className="text-sm text-pos">Received. Thank you!</span>}</div>
      </Card>
    </div>
  );
}

// ===================== admin =====================
export function Admin() {
  const { me, toast } = useApp();
  const { data: a, error, reload, setData } = useApi(me?.user?.role === 'admin' ? '/admin' : null);
  const [edit, setEdit] = useState<Record<string, any>>({});
  if (me?.user?.role !== 'admin') return <ErrorBox error={{ message: 'Administrator access required.' }} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!a) return <PageSkeleton />;
  const save = async (path: string, body: any) => { try { setData(await patch(path, body)); setEdit({}); toast('Saved and recorded in the audit log.'); } catch (e: any) { toast(e.message, 'err'); } };
  const m = a.metrics;
  const METRICS: [string, any][] = [['Registered users', m.registeredUsers], ['Demo sessions', m.demoSessions], ['Active users (30 days)', m.activeUsers30d], ['Completed analyses', m.completedAnalyses], ['Avg. HC per research run', m.avgCreditsPerJob], ['Credit pack purchases', m.creditPackPurchases], ['Session purchases', m.sessionPurchases], ['Active subscriptions', m.activeSubscriptions], ['Knowledge checks completed', m.knowledgeChecksCompleted], ['Free intro sessions claimed', m.introSessionsClaimed], ['Lessons completed', m.lessonsCompleted], ['No-AI challenges', m.challengesCompleted], ['Groups (real)', m.groups], ['Revenue (real accounts, simulated payments)', eur(m.revenueMinor)]];
  const th = 'px-3 py-2 text-left text-xs text-mute uppercase tracking-wider'; const td = 'px-3 py-2';
  return (
    <div className="space-y-6">
      <PageHeader title="Admin panel" subtitle="Anonymized aggregates only. Individual answers, votes and wallets are never shown here. Every change is written to the audit log." actions={<Badge tone={a.aiConfigured ? 'pos' : 'mute'}>AI {a.aiConfigured ? 'configured' : 'not configured (rule-based mode)'}</Badge>} />
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">{METRICS.map(([l, v]) => <Card key={l} className="p-3"><div className="text-[11px] text-mute leading-tight">{l}</div><div className="text-xl font-bold tabular mt-1">{v}</div></Card>)}</div>

      <Card className="p-0 overflow-x-auto"><h2 className="font-bold p-4 pb-2">Product catalog</h2>
        <table className="w-full text-sm min-w-[640px]"><thead><tr className="border-b border-line"><th className={th}>Product</th><th className={th}>Type</th><th className={th}>Price (cents)</th><th className={th}>Credits</th><th className={th}>Active</th><th className={th}></th></tr></thead>
          <tbody>{a.products.map((p: any) => { const e = edit[p.id] ?? { price: p.price_minor_units, credits: p.credit_quantity }; return (
            <tr key={p.id} className="border-b border-line/50"><td className={td}>{p.name}</td><td className={cx(td, 'text-ink2')}>{p.product_type}</td>
              <td className={td}><input type="number" className={cx(inputCls, 'w-24 py-1')} value={e.price} onChange={x => setEdit({ ...edit, [p.id]: { ...e, price: x.target.value } })} aria-label={`${p.name} price`} /></td>
              <td className={td}><input type="number" className={cx(inputCls, 'w-24 py-1')} value={e.credits} onChange={x => setEdit({ ...edit, [p.id]: { ...e, credits: x.target.value } })} aria-label={`${p.name} credits`} /></td>
              <td className={td}><input type="checkbox" checked={!!p.active} onChange={x => save(`/admin/products/${p.id}`, { active: x.target.checked })} aria-label={`${p.name} active`} /></td>
              <td className={td}>{edit[p.id] && <Button size="sm" onClick={() => save(`/admin/products/${p.id}`, { price: Number(e.price), credits: Number(e.credits) })}>Save</Button>}</td></tr>); })}</tbody></table></Card>

      <Card className="p-0 overflow-x-auto"><h2 className="font-bold p-4 pb-2">Analysis modules</h2>
        <table className="w-full text-sm min-w-[560px]"><thead><tr className="border-b border-line"><th className={th}>Analysis</th><th className={th}>Type</th><th className={th}>Cost (HC)</th><th className={th}>Active</th><th className={th}></th></tr></thead>
          <tbody>{a.analyses.map((x: any) => { const k = 'a:' + x.id; const cost = edit[k] ?? x.credit_cost; return (
            <tr key={x.id} className="border-b border-line/50"><td className={td}>{x.name}</td><td className={cx(td, 'text-ink2')}>{x.analysis_type}</td>
              <td className={td}><input type="number" className={cx(inputCls, 'w-20 py-1')} value={cost} onChange={e => setEdit({ ...edit, [k]: e.target.value })} aria-label={`${x.name} cost`} /></td>
              <td className={td}><input type="checkbox" checked={!!x.active} onChange={e => save(`/admin/analyses/${x.id}`, { active: e.target.checked })} aria-label={`${x.name} active`} /></td>
              <td className={td}>{edit[k] != null && <Button size="sm" onClick={() => save(`/admin/analyses/${x.id}`, { cost: Number(cost) })}>Save</Button>}</td></tr>); })}</tbody></table></Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card><h2 className="font-bold mb-3">Feature flags</h2><ul className="space-y-2">{a.flags.map((f: any) => <li key={f.key} className="flex items-center justify-between gap-3 text-sm"><div><div className="font-mono text-xs">{f.key}</div><div className="text-ink2 text-xs">{f.description}</div></div><input type="checkbox" checked={!!f.enabled} onChange={e => save(`/admin/flags/${f.key}`, { enabled: e.target.checked })} aria-label={f.key} /></li>)}</ul></Card>
        <Card><h2 className="font-bold mb-3">Content</h2><Label className="mb-1">Learning sessions ({a.lessons.length})</Label><ul className="text-sm space-y-1 mb-3">{a.lessons.map((l: any) => <li key={l.id} className="flex justify-between gap-2"><span>{l.title}</span><span className="text-xs text-mute">{l.difficulty} · {l.minutes} min</span></li>)}</ul>
          <Label className="mb-1">Demo scenarios</Label><ul className="text-sm text-ink2">{a.scenarios.map((s: string) => <li key={s}>{s}</li>)}</ul></Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card><h2 className="font-bold mb-3">Failed research runs</h2>{a.failedJobs.length ? <ul className="text-sm space-y-1.5">{a.failedJobs.map((j: any) => <li key={j.id} className="flex justify-between gap-2"><span className="text-ink2 truncate">{j.error || 'Unknown error'}</span><span className="text-xs text-mute shrink-0">{j.cost} HC refunded · {fmtDate(j.created_at, true)}</span></li>)}</ul> : <p className="text-sm text-ink2">None.</p>}</Card>
        <Card><h2 className="font-bold mb-3">Failed payments</h2>{a.failedPayments.length ? <ul className="text-sm space-y-1.5">{a.failedPayments.map((p: any) => <li key={p.id} className="flex justify-between gap-2"><span>{p.product_id}</span><span className="text-xs text-mute">{eur(p.amount_minor_units)} · {fmtDate(p.created_at, true)}</span></li>)}</ul> : <p className="text-sm text-ink2">None.</p>}</Card>
      </div>
      <Card className="p-0 overflow-x-auto"><h2 className="font-bold p-4 pb-2">Payment provider events (simulated)</h2>
        <table className="w-full text-sm min-w-[560px]"><thead><tr className="border-b border-line"><th className={th}>Event</th><th className={th}>Type</th><th className={th}>Status</th><th className={th}>Processed</th></tr></thead>
          <tbody>{a.paymentEvents.map((e: any) => <tr key={e.provider_event_id} className="border-b border-line/50"><td className={cx(td, 'font-mono text-xs')}>{e.provider_event_id}</td><td className={td}>{e.event_type}</td><td className={td}><Badge tone={e.processing_status === 'processed' ? 'pos' : 'mute'}>{e.processing_status}</Badge></td><td className={cx(td, 'text-xs text-mute')}>{fmtDate(e.processed_at, true)}</td></tr>)}</tbody></table></Card>
      <Card className="p-0 overflow-x-auto"><h2 className="font-bold p-4 pb-2">Audit log</h2>
        {a.audit.length ? <table className="w-full text-sm min-w-[560px]"><thead><tr className="border-b border-line"><th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Details</th></tr></thead>
          <tbody>{a.audit.map((x: any, i: number) => <tr key={i} className="border-b border-line/50"><td className={cx(td, 'text-xs text-mute whitespace-nowrap')}>{fmtDate(x.created_at, true)}</td><td className={td}>{x.actor ?? '—'}</td><td className={cx(td, 'font-mono text-xs')}>{x.action}</td><td className={cx(td, 'font-mono text-[11px] text-ink2 max-w-[320px] break-all')}>{x.details}</td></tr>)}</tbody></table> : <p className="p-4 text-sm text-ink2">No admin changes yet.</p>}</Card>
    </div>
  );
}
