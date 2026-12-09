// HypeCredits ledger, reservations, simulated payments and subscriptions.
// Every balance change happens here, server-side, inside a transaction, with an idempotency key.
import { db, one, all, run, uid, iso, tx, nowFor, notify } from './db.ts';
import { FREE_CREDITS, REFILL_DAYS, DAY } from './content/catalog.ts';

export class HttpError extends Error {
  status: number; data?: any;
  constructor(status: number, message: string, data?: any) { super(message); this.status = status; this.data = data; }
}

const BUCKET_COL: Record<string, string> = { free: 'free_balance', subscription: 'subscription_balance', purchased: 'purchased_balance' };
export const PRIORITY = ['free', 'subscription', 'purchased'] as const; // expiring credits are used first

const wallet = (userId: string) => one('SELECT * FROM credit_wallets WHERE user_id = ?', userId);
const available = (w: any) => w.free_balance + w.subscription_balance + w.purchased_balance;

function ledger(userId: string, type: string, bucket: string, amount: number, before: number, after: number, key: string, ref?: string | null, status = 'completed', note?: string) {
  run(`INSERT INTO credit_transactions (id, user_id, transaction_type, credit_bucket, amount, balance_before, balance_after, reference_id, idempotency_key, status, note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, uid(), userId, type, bucket, amount, before, after, ref ?? null, key, status, note ?? null, iso());
}
const seen = (key: string) => !!one('SELECT 1 FROM credit_transactions WHERE idempotency_key = ?', key);

/** Change one bucket by `delta` and write the ledger row. Refuses to go negative (DB CHECK also guards). */
function move(userId: string, bucket: string, delta: number, type: string, key: string, ref?: string | null, status = 'completed', note?: string) {
  if (seen(key)) return false;
  const w = wallet(userId); const before = available(w);
  if (w[BUCKET_COL[bucket]] + delta < 0) throw new HttpError(409, 'Balance would go negative');
  run(`UPDATE credit_wallets SET ${BUCKET_COL[bucket]} = ${BUCKET_COL[bucket]} + ?, updated_at = ? WHERE user_id = ?`, delta, iso(), userId);
  ledger(userId, type, bucket, delta, before, before + delta, key, ref, status, note);
  return true;
}

export function createWallet(user: any) {
  const now = nowFor(user);
  run('INSERT INTO credit_wallets (user_id, free_balance, next_free_refill_at, updated_at) VALUES (?,?,?,?)', user.id, 0, now + REFILL_DAYS * DAY, iso());
  move(user.id, 'free', FREE_CREDITS, 'initial_free_allocation', `init:${user.id}`, null, 'completed', 'Welcome allocation');
}

export const addMonths = (ms: number, n: number) => {
  const d = new Date(ms); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last)); return d.getTime();
};

export const activeSub = (user: any) => {
  const s = one(`SELECT * FROM subscriptions WHERE user_id = ? AND status IN ('active','past_due') ORDER BY created_at DESC LIMIT 1`, user.id);
  return s && s.status === 'active' && nowFor(user) < s.billing_period_end ? s : null;
};

function expireSubscriptionCredits(userId: string, periodEnd: number, why: string) {
  const w = wallet(userId);
  if (w.subscription_balance > 0) move(userId, 'subscription', -w.subscription_balance, 'subscription_expiration', `subexp:${userId}:${periodEnd}`, null, 'completed', why);
}

/** Lazy time-based processing: free refills and subscription period changes, using the server clock (never the browser). */
export function syncAccount(user: any) {
  tx(() => {
    const now = nowFor(user);
    let w = wallet(user.id);
    if (!w) return;
    while (now >= w.next_free_refill_at) {
      const period = w.next_free_refill_at;
      if (w.free_balance > 0) move(user.id, 'free', -w.free_balance, 'free_expiration', `freeexp:${user.id}:${period}`, null, 'completed', 'Unused free credits do not accumulate');
      move(user.id, 'free', FREE_CREDITS, 'free_refill', `refill:${user.id}:${period}`, null, 'completed', `Free balance reset to ${FREE_CREDITS} HC`);
      run('UPDATE credit_wallets SET next_free_refill_at = ? WHERE user_id = ?', period + REFILL_DAYS * DAY, user.id);
      notify(user.id, 'refill', 'Your free HypeCredits have been refreshed', `Your free balance is back to ${FREE_CREDITS} HC.`, '/app/wallet');
      w = wallet(user.id);
    }
    let sub = one(`SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1`, user.id);
    while (sub && now >= sub.billing_period_end) {
      if (sub.cancel_at_period_end) { endSubscription(user, sub, 'Subscription ended after cancellation'); break; }
      renewSubscription(user, sub, 'success');
      sub = one('SELECT * FROM subscriptions WHERE id = ?', sub.id);
      if (sub.status !== 'active') break;
    }
  });
}

function endSubscription(user: any, sub: any, why: string) {
  expireSubscriptionCredits(user.id, sub.billing_period_end, why);
  run(`UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE id = ?`, iso(), sub.id);
  run('UPDATE credit_wallets SET current_subscription_period_end = NULL WHERE user_id = ?', user.id);
  notify(user.id, 'subscription', 'Your subscription has ended', 'Purchased credits, purchased lessons, completed research and your learning history are all kept.', '/app/billing');
}

/** A confirmed renewal from the (simulated) billing provider. Idempotent per period. */
export function renewSubscription(user: any, sub: any, outcome: 'success' | 'fail') {
  return tx(() => {
    const evt = processEvent(`sim_renewal_${sub.id}_${sub.billing_period_end}_${outcome}`, outcome === 'success' ? 'invoice.paid' : 'invoice.payment_failed', null);
    if (!evt) return { duplicate: true };
    if (outcome === 'fail') {
      run(`UPDATE subscriptions SET status = 'past_due', updated_at = ? WHERE id = ?`, iso(), sub.id);
      expireSubscriptionCredits(user.id, sub.billing_period_end, 'Billing period ended; renewal payment failed');
      notify(user.id, 'payment_failed', 'Your payment could not be completed', 'Your subscription renewal failed. No new credits were granted. Update your payment method in Plans & Billing.', '/app/billing');
      return { ok: false };
    }
    const start = sub.billing_period_end, end = addMonths(start, 1); // provider's period, not "30 days"
    expireSubscriptionCredits(user.id, start, 'Previous billing period ended');
    move(user.id, 'subscription', 600, 'subscription_allocation', `subgrant:${sub.id}:${start}`, sub.id, 'completed', 'Monthly allocation');
    run(`UPDATE subscriptions SET billing_period_start = ?, billing_period_end = ?, status = 'active', updated_at = ? WHERE id = ?`, start, end, iso(), sub.id);
    run('UPDATE credit_wallets SET current_subscription_period_end = ? WHERE user_id = ?', end, user.id);
    notify(user.id, 'subscription', 'Subscription renewed', '600 research HC were added for the new billing period.', '/app/wallet');
    return { ok: true };
  });
}

export function walletView(user: any) {
  syncAccount(user);
  const w = wallet(user.id);
  const sub = activeSub(user);
  return {
    free: w.free_balance, subscription: w.subscription_balance, purchased: w.purchased_balance, reserved: w.reserved_balance,
    total: available(w), nextFreeRefillAt: w.next_free_refill_at, serverNow: nowFor(user),
    subscriptionPeriodEnd: sub ? sub.billing_period_end : null,
  };
}

// ---------- reservations (reserve -> finalize or release) ----------
/** Reserve `amount` across buckets in priority order. Throws 402 with the shortfall if the balance is insufficient. */
export function reserve(user: any, amount: number, refType: string, refId: string, keyBase: string) {
  return tx(() => {
    syncAccount(user);
    const w = wallet(user.id);
    if (available(w) < amount) throw new HttpError(402, `You need ${amount - available(w)} more HypeCredits to complete this.`, { shortfall: amount - available(w), balance: available(w), cost: amount });
    let left = amount; const rows: any[] = [];
    for (const b of PRIORITY) {
      const take = Math.min(left, w[BUCKET_COL[b]]);
      if (take <= 0) continue;
      const key = `${keyBase}:${b}`;
      if (!move(user.id, b, -take, refType === 'group_pool' ? 'group_research_allocation' : 'research_deduction', key, refId, 'pending', 'Reserved')) continue;
      const marker = b === 'free' ? w.next_free_refill_at : b === 'subscription' ? w.current_subscription_period_end : null;
      const id = uid();
      run(`INSERT INTO credit_reservations (id, user_id, reference_type, reference_id, bucket, amount_reserved, bucket_period_marker, created_at) VALUES (?,?,?,?,?,?,?,?)`,
        id, user.id, refType, refId, b, take, marker, iso());
      run('UPDATE credit_wallets SET reserved_balance = reserved_balance + ? WHERE user_id = ?', take, user.id);
      rows.push({ id, bucket: b, amount: take }); left -= take;
      if (!left) break;
    }
    return rows;
  });
}

/** Mark `amount` of the reservations for a reference as spent (oldest first). */
export function spendReservations(refType: string, refId: string, amount: number) {
  return tx(() => {
    const rows = all(`SELECT * FROM credit_reservations WHERE reference_type = ? AND reference_id = ? AND status = 'reserved' ORDER BY created_at`, refType, refId);
    const pool = rows.reduce((s, r) => s + r.amount_reserved - r.amount_spent, 0);
    if (pool < amount) throw new HttpError(402, `The research budget is ${amount - pool} HC short.`, { shortfall: amount - pool });
    // spread the cost across contributors in proportion to what they still have reserved
    let left = amount; const shares = rows.map(r => ({ r, free: r.amount_reserved - r.amount_spent, take: 0 }));
    shares.forEach(s => { s.take = Math.floor(amount * s.free / pool); left -= s.take; });
    for (const s of shares) { const extra = Math.min(left, s.free - s.take); s.take += extra; left -= extra; }
    for (const s of shares) if (s.take) run('UPDATE credit_reservations SET amount_spent = amount_spent + ? WHERE id = ?', s.take, s.r.id);
    return shares.map(s => ({ userId: s.r.user_id, bucket: s.r.bucket, spent: s.take }));
  });
}

/** Close reservations: spent part becomes final, unspent part goes back to its original bucket (or expires if that bucket's period ended). */
export function settleReservations(refType: string, refId: string) {
  return tx(() => {
    const rows = all(`SELECT * FROM credit_reservations WHERE reference_type = ? AND reference_id = ? AND status = 'reserved'`, refType, refId);
    for (const r of rows) {
      const w = wallet(r.user_id);
      run('UPDATE credit_wallets SET reserved_balance = reserved_balance - ? WHERE user_id = ?', r.amount_reserved, r.user_id);
      const unspent = r.amount_reserved - r.amount_spent;
      if (unspent > 0) {
        const periodMoved = (r.bucket === 'free' && r.bucket_period_marker !== w.next_free_refill_at) ||
          (r.bucket === 'subscription' && r.bucket_period_marker !== w.current_subscription_period_end);
        if (periodMoved) ledger(r.user_id, 'credit_expiration', r.bucket, 0, available(w), available(w), `resexp:${r.id}`, refId, 'completed', `${unspent} reserved ${r.bucket} HC expired (their period ended); not converted to permanent credits`);
        else move(r.user_id, r.bucket, unspent, refType === 'group_pool' ? 'group_research_refund' : 'research_refund', `release:${r.id}`, refId, 'completed', 'Unused reservation released');
      }
      run(`UPDATE credit_reservations SET status = ? WHERE id = ?`, r.amount_spent ? 'spent' : 'released', r.id);
    }
    // pending ledger rows for this reference are now final
    run(`UPDATE credit_transactions SET status = 'completed' WHERE reference_id = ? AND status = 'pending'`, refId);
  });
}

// ---------- simulated payment provider ----------
// ponytail: no Stripe keys in the hackathon build, so checkout is a clearly labeled simulation. The event handler below is
// shaped like a verified webhook (unique provider event id, idempotent, server-side price) so swapping in Stripe is local.
function processEvent(eventId: string, type: string, purchaseId: string | null) {
  const exists = one('SELECT * FROM payment_events WHERE provider_event_id = ?', eventId);
  if (exists) return null;
  run('INSERT INTO payment_events (id, provider_event_id, event_type, purchase_id, processing_status, processed_at) VALUES (?,?,?,?,?,?)', uid(), eventId, type, purchaseId, 'processed', iso());
  return true;
}

const product = (id: string) => one('SELECT * FROM product_catalog WHERE id = ? AND active = 1', id);
export const productList = () => all('SELECT * FROM product_catalog WHERE active = 1 ORDER BY price_minor_units');

export function upgradeQuote(user: any) {
  const sub = activeSub(user);
  if (!sub || sub.plan_id !== 'plan_pro') throw new HttpError(400, 'Upgrades are available from an active Research Pro subscription.');
  const now = nowFor(user);
  const fraction = Math.max(0, (sub.billing_period_end - now) / (sub.billing_period_end - sub.billing_period_start));
  const diff = product('plan_learn').price_minor_units - product('plan_pro').price_minor_units;
  return { amount: Math.round(diff * fraction), fraction, periodEnd: sub.billing_period_end, subId: sub.id };
}

export function createCheckout(user: any, b: { productId: string; idempotencyKey: string; sessionId?: string; agreeRecurring?: boolean; upgrade?: boolean }) {
  if (!b.idempotencyKey || typeof b.idempotencyKey !== 'string') throw new HttpError(400, 'Missing idempotency key');
  const existing = one('SELECT * FROM purchases WHERE checkout_idempotency_key = ? AND user_id = ?', b.idempotencyKey, user.id);
  if (existing) return checkoutView(existing);
  const p = product(b.productId);
  if (!p) throw new HttpError(404, 'This product is not available.');
  let amount = p.price_minor_units; const meta: any = {};
  if (p.product_type === 'subscription') {
    if (!b.agreeRecurring) throw new HttpError(400, 'Please confirm that you agree to recurring monthly billing.');
    const cur = activeSub(user);
    if (b.upgrade) { const q = upgradeQuote(user); amount = q.amount; meta.upgrade = true; meta.subId = q.subId; }
    else if (cur) throw new HttpError(409, `You already have ${cur.plan_id === 'plan_pro' ? 'Research Pro' : 'Research + Learn'}. Use upgrade or cancel instead.`);
  }
  if (p.product_type === 'learning_session') {
    if (!b.sessionId) throw new HttpError(400, 'Missing learning session');
    if (one(`SELECT 1 FROM learning_entitlements WHERE user_id = ? AND learning_session_id = ? AND entitlement_type IN ('individual_purchase','intro_free') AND status = 'active'`, user.id, b.sessionId))
      throw new HttpError(409, 'You already own this learning session.');
    meta.sessionId = b.sessionId;
  }
  const id = uid();
  run(`INSERT INTO purchases (id, user_id, product_id, amount_minor_units, currency, payment_status, checkout_idempotency_key, metadata, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
    id, user.id, p.id, amount, p.currency, 'pending', b.idempotencyKey, JSON.stringify(meta), iso());
  return checkoutView(one('SELECT * FROM purchases WHERE id = ?', id));
}

function checkoutView(pu: any) {
  const p = one('SELECT * FROM product_catalog WHERE id = ?', pu.product_id);
  const meta = JSON.parse(pu.metadata || '{}');
  return {
    id: pu.id, status: pu.payment_status, amount: pu.amount_minor_units, currency: pu.currency, productId: p.id, name: meta.upgrade ? 'Upgrade to Research + Learn' : p.name,
    type: p.product_type, credits: p.credit_quantity, interval: p.billing_interval, upgrade: !!meta.upgrade, sessionId: meta.sessionId ?? null,
    paymentType: p.product_type === 'subscription' && !meta.upgrade ? 'Recurring monthly subscription' : 'One-time payment',
    validity: p.product_type === 'credit_pack' ? 'Purchased credits never expire' : p.product_type === 'subscription' ? 'Subscription credits expire at the end of each billing month' : 'Permanent access to this session',
    simulated: true,
  };
}

/** The (simulated) provider confirms or declines the payment. Benefits are granted exactly once, only on success. */
export function confirmCheckout(user: any, purchaseId: string, outcome: 'success' | 'fail') {
  const pu = one('SELECT * FROM purchases WHERE id = ? AND user_id = ?', purchaseId, user.id);
  if (!pu) throw new HttpError(404, 'Checkout not found');
  return handleProviderEvent(user, `sim_evt_${pu.id}_${outcome}`, outcome === 'success' ? 'checkout.session.completed' : 'payment_intent.payment_failed', pu.id);
}

export function handleProviderEvent(user: any, eventId: string, type: string, purchaseId: string) {
  return tx(() => {
    const pu = one('SELECT * FROM purchases WHERE id = ?', purchaseId);
    if (!pu) throw new HttpError(404, 'Unknown purchase');
    if (!processEvent(eventId, type, purchaseId)) return { duplicate: true, checkout: checkoutView(pu) };
    if (pu.payment_status !== 'pending') return { duplicate: true, checkout: checkoutView(pu) };
    if (type !== 'checkout.session.completed') {
      run(`UPDATE purchases SET payment_status = 'failed' WHERE id = ?`, pu.id);
      notify(user.id, 'payment_failed', 'Your payment could not be completed', 'No charge was made and nothing was granted. You can try again.', '/app/billing');
      return { ok: false, checkout: checkoutView(one('SELECT * FROM purchases WHERE id = ?', pu.id)) };
    }
    const p = one('SELECT * FROM product_catalog WHERE id = ?', pu.product_id);
    const meta = JSON.parse(pu.metadata || '{}');
    const now = nowFor(user);
    if (p.product_type === 'credit_pack') {
      move(user.id, 'purchased', p.credit_quantity, 'credit_purchase', `purchase:${pu.id}`, pu.id, 'completed', p.name);
    } else if (p.product_type === 'learning_session') {
      run(`INSERT OR IGNORE INTO learning_entitlements (id, user_id, learning_session_id, entitlement_type, purchase_id, valid_from, permanent_access) VALUES (?,?,?,?,?,?,1)`,
        uid(), user.id, meta.sessionId, 'individual_purchase', pu.id, iso(now));
    } else if (p.product_type === 'subscription' && meta.upgrade) {
      // same 600 HC allowance on both plans -> no second allocation this cycle
      run(`UPDATE subscriptions SET plan_id = 'plan_learn', updated_at = ? WHERE id = ?`, iso(), meta.subId);
    } else if (p.product_type === 'subscription') {
      const end = addMonths(now, 1); const sid = uid();
      run(`INSERT INTO subscriptions (id, user_id, plan_id, provider_customer_id, provider_subscription_id, status, billing_period_start, billing_period_end, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)`, sid, user.id, p.id, `sim_cus_${user.id.slice(0, 8)}`, `sim_sub_${sid.slice(0, 8)}`, 'active', now, end, iso(), iso());
      move(user.id, 'subscription', p.credit_quantity, 'subscription_allocation', `subgrant:${sid}:${now}`, sid, 'completed', 'First monthly allocation');
      run('UPDATE credit_wallets SET current_subscription_period_end = ? WHERE user_id = ?', end, user.id);
    }
    run(`UPDATE purchases SET payment_status = 'succeeded', provider_payment_id = ?, completed_at = ? WHERE id = ?`, `sim_pi_${pu.id.slice(0, 12)}`, iso(), pu.id);
    notify(user.id, 'purchase', 'Purchase confirmed', `${checkoutView(pu).name}: ${(pu.amount_minor_units / 100).toFixed(2)} EUR (demo checkout, no real payment).`, '/app/billing');
    return { ok: true, checkout: checkoutView(one('SELECT * FROM purchases WHERE id = ?', pu.id)) };
  });
}

export function setCancel(user: any, cancel: boolean) {
  const sub = activeSub(user);
  if (!sub) throw new HttpError(400, 'No active subscription');
  run('UPDATE subscriptions SET cancel_at_period_end = ?, updated_at = ? WHERE id = ?', cancel ? 1 : 0, iso(), sub.id);
  if (cancel) notify(user.id, 'subscription', 'Cancellation scheduled', 'You keep your benefits until the end of the paid period.', '/app/billing');
}

export function billingView(user: any) {
  syncAccount(user);
  const sub = one(`SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`, user.id);
  const purchases = all(`SELECT p.*, c.name, c.product_type FROM purchases p JOIN product_catalog c ON c.id = p.product_id WHERE p.user_id = ? AND p.payment_status != 'pending' ORDER BY p.created_at DESC`, user.id)
    .map(p => ({ id: p.id, name: JSON.parse(p.metadata || '{}').upgrade ? 'Upgrade to Research + Learn' : p.name, type: p.product_type, amount: p.amount_minor_units, currency: p.currency, status: p.payment_status, providerPaymentId: p.provider_payment_id, createdAt: p.created_at, completedAt: p.completed_at, simulated: true }));
  return { subscription: sub ? { ...sub, active: !!activeSub(user) } : null, purchases, products: productList(), serverNow: nowFor(user) };
}

export const transactions = (userId: string) => all('SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 200', userId);
export { available, wallet, move };
void db;
