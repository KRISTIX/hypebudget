// Credit wallet, credit store, simulated checkout, plans & billing.
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, CalendarCheck, Check, CheckCircle2, Clock, Coins, CreditCard, FlaskConical, Info, Lock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { api, post, useApi, newKey, eur, fmtDate, daysUntil } from '../api.ts';
import { useApp, Button, Card, Badge, HC, ErrorBox, PageHeader, PageSkeleton, Modal, cx, Label, Progress } from '../ui.tsx';

// ---------- checkout ----------
export function CheckoutModal({ productId, sessionId, sessionTitle, upgrade, onClose, onDone }: { productId: string | null; sessionId?: string; sessionTitle?: string; upgrade?: boolean; onClose: () => void; onDone?: () => void }) {
  const { refresh, toast } = useApp();
  const [product, setProduct] = useState<any>(null);
  const [quote, setQuote] = useState<any>(null);
  const [agree, setAgree] = useState(false);
  const [co, setCo] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>(null);
  const [key] = useState(newKey);
  useEffect(() => {
    setCo(null); setResult(null); setErr(null); setAgree(false);
    if (!productId) return;
    api('/catalog').then(c => setProduct(c.products.find((p: any) => p.id === productId)));
    if (upgrade) api('/billing/upgrade-quote').then(setQuote).catch(setErr);
  }, [productId]);
  if (!productId) return null;
  const sub = product?.product_type === 'subscription';
  const create = async () => { setBusy(true); setErr(null); try { setCo(await post('/checkout', { productId, idempotencyKey: key, sessionId, agreeRecurring: agree, upgrade })); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const pay = async (outcome: 'success' | 'fail') => {
    setBusy(true); setErr(null);
    try { const r = await post(`/checkout/${co.id}/confirm`, { outcome }); setResult(r); await refresh(); if (r.ok) { toast('Purchase confirmed (simulated).'); onDone?.(); } }
    catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const amount = co?.amount ?? (upgrade ? quote?.amount : product?.price_minor_units);
  return (
    <Modal open onClose={onClose} title={result ? (result.ok ? 'Payment confirmed' : 'Payment failed') : co ? 'Checkout' : 'Review your purchase'}>
      {!product ? <p className="text-sm text-ink2">Loading…</p> : result ? (
        <div className="text-center space-y-3 py-2">
          {result.ok ? <CheckCircle2 className="size-12 text-pos mx-auto" /> : <XCircle className="size-12 text-neg mx-auto" />}
          <p className="text-sm text-ink2">{result.ok ? (product.product_type === 'credit_pack' ? `${product.credit_quantity} HypeCredits were added to your purchased balance. They never expire.` : product.product_type === 'learning_session' ? 'The learning session is unlocked permanently.' : upgrade ? 'You are now on Research + Learn. Your full study plan is unlocked. Your credit allowance stays the same this cycle.' : `${product.name} is active. ${product.credit_quantity} subscription HC were added for this billing month.`) : 'No charge was made and nothing was granted. You can try again.'}</p>
          <Button onClick={onClose}>Done</Button>
        </div>
      ) : !co ? (
        <div className="space-y-4 text-sm">
          <div className="rounded-xl bg-bg2 border border-line p-4 space-y-2">
            <div className="flex justify-between font-semibold"><span>{upgrade ? 'Upgrade to Research + Learn' : product.name}</span><span className="tabular">{amount != null ? eur(amount) : '…'}</span></div>
            {sessionTitle && <div className="text-ink2">Session: {sessionTitle}</div>}
            <div className="text-ink2">{product.description}</div>
            <div className="flex justify-between text-xs text-mute pt-2 border-t border-line"><span>Payment type</span><span>{sub && !upgrade ? 'Recurring monthly subscription' : 'One-time payment'}</span></div>
            {product.credit_quantity > 0 && !upgrade && <div className="flex justify-between text-xs text-mute"><span>Credits</span><span>{product.credit_quantity} HC{sub ? ' per billing month' : ''}</span></div>}
            <div className="flex justify-between text-xs text-mute"><span>Validity</span><span>{product.product_type === 'credit_pack' ? 'Never expire' : sub ? 'Expire at the end of each billing month' : 'Permanent access'}</span></div>
            {upgrade && quote && <div className="text-xs text-mute">Prorated for the {Math.round(quote.fraction * 100)}% of your current billing period that remains (until {fmtDate(quote.periodEnd)}). No second credit allocation this cycle.</div>}
          </div>
          {sub && <label className="flex gap-2 text-ink2"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-1" /><span>I agree to {upgrade ? 'switch my subscription to Research + Learn, billed monthly' : `recurring monthly billing of ${eur(product.price_minor_units)}`} until I cancel. I can cancel any time and keep benefits until the end of the paid period.</span></label>}
          <ErrorBox error={err} />
          <div className="flex gap-2 justify-end"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={create} loading={busy} disabled={sub && !agree}>Continue to checkout</Button></div>
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-warn/40 bg-warn/10 p-3 flex gap-2 text-warn"><FlaskConical className="size-4 shrink-0 mt-0.5" /><span><b>Demo checkout. No real payment will be collected.</b> This simulates the payment provider's confirmation.</span></div>
          <div className="rounded-xl bg-bg2 border border-line p-4">
            <div className="flex justify-between font-semibold"><span>{co.name}</span><span className="tabular">{eur(co.amount)}</span></div>
            <div className="text-xs text-mute mt-1">{co.paymentType} · {co.validity}</div>
          </div>
          <div className="rounded-xl border border-line p-4 space-y-2 opacity-70" aria-hidden><div className="flex items-center gap-2 text-ink2"><CreditCard className="size-4" />Card details are not collected in this prototype</div><div className="h-9 rounded-lg bg-elev" /><div className="grid grid-cols-2 gap-2"><div className="h-9 rounded-lg bg-elev" /><div className="h-9 rounded-lg bg-elev" /></div></div>
          <ErrorBox error={err} />
          <div className="flex flex-col sm:flex-row gap-2 justify-end"><Button variant="danger" onClick={() => pay('fail')} disabled={busy}>Simulate declined payment</Button><Button onClick={() => pay('success')} loading={busy}><Lock className="size-4" />Pay {eur(co.amount)} (simulated)</Button></div>
          <p className="text-xs text-mute flex gap-1.5"><ShieldCheck className="size-3.5 shrink-0 mt-0.5" />Credits and access are granted only after the provider confirms payment — never from the browser alone. Duplicate confirmations are ignored.</p>
        </div>
      )}
    </Modal>
  );
}

// ---------- wallet ----------
const TX: Record<string, [string, string]> = {
  initial_free_allocation: ['Welcome allocation', 'lime'], free_refill: ['Free credit refill', 'lime'], free_expiration: ['Free credits reset', 'mute'],
  credit_purchase: ['Credit purchase', 'gold'], subscription_allocation: ['Subscription allocation', 'edu'], subscription_expiration: ['Subscription credits expired', 'mute'],
  research_deduction: ['Research', 'teal'], research_refund: ['Research refund', 'pos'], group_research_allocation: ['Group Research Pool', 'teal'], group_research_refund: ['Group pool release', 'pos'],
  credit_expiration: ['Reserved credits expired', 'mute'], admin_adjustment: ['Administrative adjustment', 'warn'],
};
export function WalletPage() {
  const { me } = useApp(); const loc = useLocation();
  const { data: w } = useApi('/wallet');
  const { data: txs, reload } = useApi<any[]>('/wallet/transactions');
  const { data: cat } = useApi('/catalog');
  const [buy, setBuy] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  useEffect(() => { if (loc.hash === '#store') setTimeout(() => document.getElementById('store')?.scrollIntoView({ behavior: 'smooth' }), 200); }, [loc.hash, cat]);
  const rows = useMemo(() => (txs ?? []).filter(t => filter === 'all' || (filter === 'in' ? t.amount > 0 : filter === 'out' ? t.amount < 0 : t.credit_bucket === filter)), [txs, filter]);
  if (!w) return <PageSkeleton />;
  const live = me?.wallet ?? w;
  return (
    <div className="space-y-6">
      <PageHeader title="Credit Wallet" subtitle="HypeCredits are non-transferable app credits used to unlock research. They are not money and can’t be withdrawn or sold." />
      <div className="grid md:grid-cols-4 gap-4">
        <Card className="md:col-span-1 border-gold/40 bg-gradient-to-br from-gold/10 to-transparent"><Label className="mb-2">Available</Label><HC n={live.total} size="lg" />{live.reserved > 0 && <div className="text-xs text-mute mt-1">{live.reserved} HC reserved for running research</div>}</Card>
        <Card><div className="flex justify-between"><Label>Free</Label><RefreshCw className="size-4 text-limeink" /></div><div className="text-2xl font-bold tabular mt-1">{live.free}</div><div className="text-xs text-ink2 mt-1">Resets to 100 in {daysUntil(live.nextFreeRefillAt, live.serverNow)} days · {fmtDate(live.nextFreeRefillAt)}</div><Progress className="mt-2" value={100 - (daysUntil(live.nextFreeRefillAt, live.serverNow) / 14) * 100} /></Card>
        <Card><div className="flex justify-between"><Label>Subscription</Label><CalendarCheck className="size-4 text-edu" /></div><div className="text-2xl font-bold tabular mt-1">{live.subscription}</div><div className="text-xs text-ink2 mt-1">{live.subscriptionPeriodEnd ? `Expire & renew on ${fmtDate(live.subscriptionPeriodEnd)}` : 'No active subscription'}</div></Card>
        <Card><div className="flex justify-between"><Label>Purchased</Label><Coins className="size-4 text-gold" /></div><div className="text-2xl font-bold tabular mt-1">{live.purchased}</div><div className="text-xs text-ink2 mt-1">Never expire</div></Card>
      </div>
      <div className="rounded-xl border border-line bg-card p-4 text-sm text-ink2 flex gap-2"><Info className="size-4 shrink-0 mt-0.5 text-teal" />Credits are always spent in this order: <b className="text-ink">free → subscription → purchased</b>, so the ones that expire first are used first.</div>

      <section id="store" className="scroll-mt-24">
        <h2 className="text-xl font-bold mb-3">Credit Store</h2>
        {!cat ? <PageSkeleton /> : <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cat.products.filter((p: any) => p.product_type === 'credit_pack').map((p: any, i: number) => (
            <Card key={p.id} className={cx('p-5 flex flex-col gap-3', i === 1 && 'border-gold/50')}>
              <div className="flex justify-between items-start"><div className="font-bold">{p.name}</div>{i === 1 && <Badge tone="gold">Popular</Badge>}</div>
              <HC n={p.credit_quantity.toLocaleString()} size="lg" />
              <div className="text-2xl font-extrabold tabular">{eur(p.price_minor_units)}</div>
              <div className="text-xs text-mute">{(p.price_minor_units / p.credit_quantity).toFixed(2)} cents per HC · one-time · never expire</div>
              <Button variant="gold" onClick={() => setBuy(p.id)}>Buy</Button>
            </Card>))}
        </div>}
        <p className="text-xs text-mute mt-3">Prefer monthly credits? <Link to="/app/billing" className="text-teal hover:underline">Compare subscription plans</Link>.</p>
      </section>

      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3"><h2 className="text-xl font-bold">Transaction history</h2>
          <div className="flex gap-1.5 flex-wrap">{[['all', 'All'], ['in', 'Added'], ['out', 'Spent'], ['free', 'Free'], ['subscription', 'Subscription'], ['purchased', 'Purchased']].map(([id, l]) => <button key={id} onClick={() => setFilter(id)} className={cx('px-3 py-1 rounded-full text-xs border', filter === id ? 'border-lime bg-lime/10 text-ink' : 'border-line text-ink2')}>{l}</button>)}</div></div>
        <Card className="p-0 overflow-x-auto">
          {!txs ? <PageSkeleton /> : <table className="w-full text-sm min-w-[640px]">
            <thead><tr className="text-left text-xs text-mute uppercase tracking-wider border-b border-line"><th className="px-4 py-3">Date</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Bucket</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3 text-right">Balance after</th><th className="px-4 py-3">Note</th></tr></thead>
            <tbody>{rows.map(t => (
              <tr key={t.id} className="border-b border-line/50 last:border-0">
                <td className="px-4 py-2.5 text-ink2 whitespace-nowrap">{fmtDate(t.created_at, true)}</td>
                <td className="px-4 py-2.5"><Badge tone={TX[t.transaction_type]?.[1]}>{TX[t.transaction_type]?.[0] ?? t.transaction_type}</Badge>{t.status === 'pending' && <Badge tone="warn" className="ml-1">reserved</Badge>}</td>
                <td className="px-4 py-2.5 text-ink2 capitalize">{t.credit_bucket}</td>
                <td className={cx('px-4 py-2.5 text-right tabular font-semibold', t.amount > 0 ? 'text-pos' : t.amount < 0 ? 'text-ink' : 'text-mute')}><span className="inline-flex items-center gap-1">{t.amount > 0 ? <ArrowUpRight className="size-3.5" /> : t.amount < 0 ? <ArrowDownRight className="size-3.5" /> : null}{t.amount > 0 ? '+' : ''}{t.amount}</span></td>
                <td className="px-4 py-2.5 text-right tabular text-ink2">{t.balance_after}</td>
                <td className="px-4 py-2.5 text-xs text-mute max-w-[240px]">{t.note}</td>
              </tr>))}</tbody>
          </table>}
          {txs && !rows.length && <p className="p-6 text-center text-sm text-ink2">No transactions match this filter.</p>}
        </Card>
      </section>
      <CheckoutModal productId={buy} onClose={() => { setBuy(null); reload(); }} />
    </div>
  );
}

// ---------- billing ----------
export function Billing() {
  const { me, refresh, toast } = useApp();
  const { data: b, reload, error } = useApi('/billing');
  const { data: plan } = useApi('/plan');
  const [buy, setBuy] = useState<{ id: string; upgrade?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!b) return <PageSkeleton />;
  const sub = b.subscription; const active = sub?.active;
  const price = (id: string) => b.products.find((p: any) => p.id === id)?.price_minor_units ?? 0;
  const setCancel = async (cancel: boolean) => { setBusy(true); try { await post(`/subscription/${cancel ? 'cancel' : 'resume'}`); toast(cancel ? 'Cancellation scheduled. You keep your benefits until the period ends.' : 'Subscription resumed.'); reload(); refresh(); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); } };
  const PLANS = [
    { id: 'free', name: 'Free', price: 0, items: ['100 HC every 14 days (reset)', 'Free knowledge checks', 'Free profile & study plan', 'First learning session free'] },
    { id: 'plan_pro', name: 'Research Pro', price: price('plan_pro'), items: ['600 extra research HC per billing month', 'Subscription HC expire each cycle', 'Analysis access only'] },
    { id: 'plan_learn', name: 'Research + Learn', price: price('plan_learn'), items: ['Everything in Research Pro', 'Full active personalized study plan', 'Contextual HypeCoach tutoring', 'Independent challenges'] },
  ];
  const current = active ? sub.plan_id : 'free';
  return (
    <div className="space-y-6">
      <PageHeader title="Plans & Billing" subtitle="Transparent prices, cancel any time. Cancelling keeps your purchased credits, purchased sessions, completed research and learning history." />
      {sub && <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><Label>Current subscription</Label><div className="text-xl font-bold mt-1">{sub.plan_id === 'plan_learn' ? 'Research + Learn' : 'Research Pro'} <Badge tone={sub.status === 'active' && active ? (sub.cancel_at_period_end ? 'warn' : 'pos') : 'neg'}>{!active ? sub.status === 'past_due' ? 'Payment failed' : 'Ended' : sub.cancel_at_period_end ? 'Cancels at period end' : 'Active'}</Badge></div>
          <div className="text-sm text-ink2 mt-1">{active ? `Current period: ${fmtDate(sub.billing_period_start)} – ${fmtDate(sub.billing_period_end)}. ${sub.cancel_at_period_end ? 'Benefits end on' : 'Renews on'} ${fmtDate(sub.billing_period_end)}.` : sub.status === 'past_due' ? 'Your renewal payment failed. No new credits were granted.' : 'Your subscription has ended.'}</div></div>
        {active && <div className="flex gap-2">{sub.cancel_at_period_end ? <Button variant="secondary" onClick={() => setCancel(false)} loading={busy}>Resume subscription</Button> : <Button variant="danger" onClick={() => setCancel(true)} loading={busy}>Cancel subscription</Button>}</div>}
      </Card>}
      <div className="grid md:grid-cols-3 gap-4">
        {PLANS.map(p => (
          <Card key={p.id} className={cx('p-6 flex flex-col', current === p.id && 'border-lime/60 ring-1 ring-lime/30', p.id === 'plan_learn' && current !== p.id && 'border-edu/50')}>
            <div className="flex justify-between items-start"><h3 className="font-bold text-lg">{p.name}</h3>{current === p.id && <Badge tone="lime">Current</Badge>}</div>
            <div className="mt-2"><span className="text-3xl font-extrabold tabular">{eur(p.price)}</span><span className="text-sm text-mute"> /month</span></div>
            <ul className="mt-4 space-y-2 text-sm flex-1">{p.items.map(i => <li key={i} className="flex gap-2"><Check className="size-4 text-limeink shrink-0 mt-0.5" /><span className="text-ink2">{i}</span></li>)}</ul>
            <div className="mt-5">{p.id === 'free' ? null : current === p.id ? <span className="text-sm text-ink2">Your current plan</span>
              : p.id === 'plan_learn' && current === 'plan_pro' ? <Button className="w-full" variant="edu" onClick={() => setBuy({ id: 'plan_learn', upgrade: true })}>Upgrade (prorated)</Button>
              : current === 'free' ? <Button className="w-full" variant={p.id === 'plan_learn' ? 'edu' : 'primary'} onClick={() => setBuy({ id: p.id })}>Subscribe</Button>
              : <span className="text-xs text-mute">To switch down, cancel and resubscribe after the period ends.</span>}</div>
          </Card>))}
      </div>
      <Card className="text-sm space-y-2"><Label>Pay as you go</Label><p className="text-ink2">Individual learning sessions cost {eur(price('session_single'))} each and stay yours permanently. Credit packs never expire. <Link to="/app/wallet#store" className="text-teal hover:underline">Open the Credit Store</Link></p>
        {plan?.owned?.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{plan.owned.map((o: any) => <Badge key={o.id + o.type} tone={o.type === 'intro_free' ? 'lime' : 'gold'}>{o.title} · {o.type === 'intro_free' ? 'free intro' : 'purchased'}</Badge>)}</div>}</Card>
      <section><h2 className="text-xl font-bold mb-3">Purchase history</h2>
        <Card className="p-0 overflow-x-auto">{!b.purchases.length ? <p className="p-6 text-sm text-ink2 text-center">No purchases yet.</p> :
          <table className="w-full text-sm min-w-[560px]"><thead><tr className="text-left text-xs text-mute uppercase tracking-wider border-b border-line"><th className="px-4 py-3">Date</th><th className="px-4 py-3">Item</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Reference</th></tr></thead>
            <tbody>{b.purchases.map((p: any) => <tr key={p.id} className="border-b border-line/50 last:border-0"><td className="px-4 py-2.5 text-ink2">{fmtDate(p.createdAt, true)}</td><td className="px-4 py-2.5">{p.name}</td><td className="px-4 py-2.5 text-right tabular">{eur(p.amount)}</td>
              <td className="px-4 py-2.5"><Badge tone={p.status === 'succeeded' ? 'pos' : 'neg'}>{p.status}</Badge> <Badge tone="warn">simulated</Badge></td><td className="px-4 py-2.5 text-xs text-mute font-mono">{p.providerPaymentId ?? '—'}</td></tr>)}</tbody></table>}</Card></section>
      <p className="text-xs text-mute flex gap-1.5"><Clock className="size-3.5 shrink-0 mt-0.5" />Billing periods follow calendar months (e.g. 15 Jan → 15 Feb). {me?.user?.isDemo && 'Demo controls for renewals and cancellations are in Settings → Demo control panel.'}</p>
      <CheckoutModal productId={buy?.id ?? null} upgrade={buy?.upgrade} onClose={() => { setBuy(null); reload(); }} />
    </div>
  );
}
