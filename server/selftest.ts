// Acceptance self-test: runs the core credit, payment, learning and group rules against a throwaway in-memory database.
//   npm test
import assert from 'node:assert/strict';
process.env.DB_FILE = ':memory:';
process.env.STAGE_MS = '1';

const { one, run, uid, iso } = await import('./db.ts');
const C = await import('./credits.ts');
const R = await import('./research.ts');
const L = await import('./learning.ts');
const G = await import('./groups.ts');
const { DAY } = await import('./content/catalog.ts');

let passed = 0;
const ok = (name: string) => { passed++; console.log('  ✓', name); };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const reload = (u: any) => one('SELECT * FROM users WHERE id = ?', u.id);
const total = (u: any) => C.walletView(reload(u)).total;
function mkUser(name: string) {
  const id = uid();
  run('INSERT INTO users (id, email, name, is_demo, created_at, updated_at) VALUES (?,?,?,1,?,?)', id, `${id}@test.local`, name, iso(), iso());
  run('INSERT INTO user_preferences (user_id) VALUES (?)', id);
  C.createWallet(reload({ id }));
  return reload({ id });
}
async function rejects(fn: () => any, status: number) {
  try { await fn(); } catch (e: any) { assert.equal(e.status, status, `expected HTTP ${status}, got ${e.status}: ${e.message}`); return e; }
  assert.fail(`expected HTTP ${status}`);
}
async function waitJob(u: any, jobId: string) {
  for (let i = 0; i < 400; i++) { const j = R.jobView(u, jobId); if (j.status === 'completed' || j.status === 'failed') return j; await sleep(5); }
  throw new Error('job timeout');
}
async function novaCase(u: any) {
  const s = await R.createSubmission(u, { type: 'sample', sampleId: 'novatech' });
  return R.confirmAsset(u, s.id, {}).caseId;
}
const k = () => uid();

console.log('Credits');
const a = mkUser('Alex');
assert.equal(total(a), 100); ok('new user receives 100 free HC');

const case1 = await novaCase(a);
let r: any = R.startResearch(a, case1, { modules: ['claims', 'financials', 'valuation', 'debt'], idempotencyKey: 'k1' });
assert.equal(r.cost, 55);
assert.equal(C.walletView(a).reserved, 55); ok('credits are reserved while research runs');
const dup = R.startResearch(a, case1, { modules: ['claims'], idempotencyKey: 'k1' });
assert.equal((dup as any).duplicate, true); ok('repeated request with the same idempotency key is not charged twice');
assert.equal((await waitJob(a, r.jobId)).status, 'completed');
assert.equal(total(a), 45); assert.equal(C.walletView(a).reserved, 0); ok('100 HC − 55 HC = 45 HC after completion');
await rejects(() => R.startResearch(a, case1, { modules: ['valuation'], idempotencyKey: k() }), 409); ok('reopening an unlocked analysis is free (no second charge)');
const p = R.priceSelection(case1, ['full']);
assert.equal(p.cost, 20); ok('full bundle (75 HC) costs only the 20 HC not yet paid');

const e = await rejects(() => R.startResearch(a, case1, { modules: ['scenarios', 'industry', 'competitors'], idempotencyKey: k() }), 402);
assert.equal(e.data.shortfall, 5); ok('insufficient balance (45 HC for a 50 HC selection) → "you need 5 more HC"');

r = R.startResearch(a, case1, { modules: ['risk'], idempotencyKey: k(), simulateFailure: true });
assert.equal((await waitJob(a, r.jobId)).status, 'failed');
assert.equal(total(a), 45); ok('failed analysis refunds the reserved credits');

// free refill: no accumulation, uses server clock
run('UPDATE users SET clock_offset_ms = ? WHERE id = ?', 14 * DAY + 1000, a.id);
assert.equal(C.walletView(reload(a)).free, 100); ok('after 14 days the free balance resets to 100 (does not accumulate)');
C.syncAccount(reload(a)); C.syncAccount(reload(a));
assert.equal(C.walletView(reload(a)).free, 100); ok('refill runs once per period even if triggered repeatedly');

console.log('Payments');
const b = mkUser('Emma');
let co: any = C.createCheckout(b, { productId: 'credits_300', idempotencyKey: 'c1' });
assert.equal(co.amount, 499); assert.equal(C.createCheckout(b, { productId: 'credits_300', idempotencyKey: 'c1' }).id, co.id); ok('checkout is idempotent and priced on the server (€4.99)');
C.confirmCheckout(b, co.id, 'success');
assert.equal(C.walletView(b).purchased, 300);
const replay = C.handleProviderEvent(b, `sim_evt_${co.id}_success`, 'checkout.session.completed', co.id);
assert.equal(replay.duplicate, true); assert.equal(C.walletView(b).purchased, 300); ok('purchase grants 300 HC exactly once; replayed event ignored');
co = C.createCheckout(b, { productId: 'credits_100', idempotencyKey: 'c2' }); C.confirmCheckout(b, co.id, 'fail');
assert.equal(C.walletView(b).purchased, 300); ok('failed payment grants nothing');
await rejects(() => C.createCheckout(b, { productId: 'plan_pro', idempotencyKey: 'c3' }), 400); ok('subscription requires explicit recurring-billing consent');
co = C.createCheckout(b, { productId: 'plan_pro', idempotencyKey: 'c4', agreeRecurring: true }); C.confirmCheckout(b, co.id, 'success');
assert.equal(C.walletView(b).subscription, 600); ok('Research Pro grants 600 subscription HC');
const caseB = await novaCase(b);
r = R.startResearch(b, caseB, { modules: ['valuation'], idempotencyKey: k() }); await waitJob(b, r.jobId);
let w = C.walletView(b); assert.deepEqual([w.free, w.subscription, w.purchased], [80, 600, 300]); ok('free credits are spent first');
r = R.startResearch(b, caseB, { modules: ['scenarios', 'financials', 'debt', 'cashflow', 'risk'], idempotencyKey: k() }); await waitJob(b, r.jobId); // 80 HC
w = C.walletView(b); assert.deepEqual([w.free, w.subscription, w.purchased], [0, 600, 300]);
r = R.startResearch(b, caseB, { modules: ['claims'], idempotencyKey: k() }); await waitJob(b, r.jobId);
w = C.walletView(b); assert.deepEqual([w.free, w.subscription, w.purchased], [0, 595, 300]); ok('then subscription credits, purchased credits last');
co = C.createCheckout(b, { productId: 'plan_learn', idempotencyKey: 'c5', agreeRecurring: true, upgrade: true });
assert.ok(co.amount > 0 && co.amount <= 600); C.confirmCheckout(b, co.id, 'success');
assert.equal(C.walletView(b).subscription, 595); assert.equal(C.activeSub(b).plan_id, 'plan_learn'); ok(`upgrade charges a prorated €${(co.amount / 100).toFixed(2)} and grants no second allocation`);
const sub = C.activeSub(b);
run('UPDATE users SET clock_offset_ms = ? WHERE id = ?', sub.billing_period_end - Date.now() + 1000, b.id);
C.syncAccount(reload(b));
w = C.walletView(reload(b)); assert.equal(w.subscription, 600); assert.equal(w.purchased, 300); ok('renewal resets subscription HC to 600 (unused 595 expire); purchased HC untouched');
C.setCancel(reload(b), true);
run('UPDATE users SET clock_offset_ms = clock_offset_ms + ? WHERE id = ?', 32 * DAY, b.id);
w = C.walletView(reload(b)); assert.equal(w.subscription, 0); assert.equal(w.purchased, 300); assert.equal(C.activeSub(reload(b)), null); ok('cancellation: subscription ends at period end, purchased credits kept');

console.log('Learning');
const chk = L.createCaseCheck(a, case1);
const view = L.checkView(a, chk.checkId);
assert.ok(view.questions.length >= 5 && view.questions.length <= 8, `got ${view.questions.length} questions`);
assert.ok(!JSON.stringify(view).includes('correct_answer') && !view.questions.some((q: any) => 'correct' in q)); ok(`knowledge check has ${view.questions.length} questions and no answer keys`);
for (const q of view.questions) {
  const key = one('SELECT correct_answer FROM knowledge_check_questions WHERE id = ?', q.id).correct_answer;
  const wrong = q.skills.includes('Company valuation') ? ['A', 'B', 'C', 'D'].find(x => x !== key)! : key; // miss valuation, get the rest right
  L.answerCheck(a, chk.checkId, { questionId: q.id, answer: wrong, confidence: 'very' });
}
const res = L.completeCheck(a, chk.checkId);
assert.ok(res.improve.includes('Company valuation')); ok('scoring happens on the server and identifies the valuation gap');
const prof = L.skillProfile(a.id).skills.find(s => s.id === 'valuation')!;
assert.ok(prof.pct! < 40 && prof.status === 'foundation'); ok(`valuation estimated at ${prof.pct}% (Foundation)`);
const untested = L.skillProfile(a.id).skills.find(s => s.id === 'diversification')!;
assert.equal(untested.status, 'not_assessed'); ok('untested skills stay "Not assessed", not weaknesses');
const plan = L.planView(a);
assert.ok(plan.sessions.length >= 4 && plan.sessions.length <= 10); assert.ok(plan.sessions.some((s: any) => s.lessonId === 'price-value')); ok(`study plan has ${plan.sessions.length} sessions and targets valuation`);
const first = plan.sessions[0];
assert.equal(first.access, 'free_eligible'); L.startLesson(a, first.lessonId);
const second = L.planView(a).sessions.find((s: any) => s.lessonId !== first.lessonId && s.lessonId !== 'no-ai-challenge')!;
assert.equal(second.allowed, false); ok(`first session "${first.title}" is free, the rest are locked`);
await rejects(() => L.startLesson(a, second.lessonId), 402); ok('locked session cannot be opened through the API');
run(`UPDATE study_plans SET status = 'archived' WHERE user_id = ?`, a.id); L.generatePlan(a);
assert.ok(!L.planView(a).sessions.some((s: any) => s.access === 'free_eligible')); ok('introductory free session can be claimed only once per account');
co = C.createCheckout(a, { productId: 'session_single', idempotencyKey: 's1', sessionId: second.lessonId }); C.confirmCheckout(a, co.id, 'success');
assert.equal(L.lessonAccess(a, second.lessonId).via, 'purchased'); ok('buying one session (€2.49) unlocks exactly that session');
await rejects(() => C.createCheckout(a, { productId: 'session_single', idempotencyKey: 's2', sessionId: second.lessonId }), 409); ok('cannot buy a session already owned');

console.log('Groups');
const [g1, g2, g3] = [mkUser('Daniel'), mkUser('Sofia'), mkUser('Mia')];
const { groupId } = G.createGroup(g1, { name: 'Test Club' });
const code = G.groupView(g1, groupId).invite.code;
G.joinGroup(g2, code);
run('UPDATE groups SET invite_expires_at = ? WHERE id = ?', Date.now() - 1, groupId);
await rejects(() => G.joinGroup(g3, code), 410); ok('expired invitation is rejected');
await rejects(() => G.groupView(g3, groupId), 404); ok('non-members cannot see the group');
const gCase = await novaCase(g1);
const { groupCaseId } = G.shareCase(g1, groupId, gCase);
G.submitImpression(g1, groupCaseId, { assessment: 'promising', confidence: 'very' });
const gv = G.groupCaseView(g2, groupCaseId);
assert.equal(gv.impressions.aggregate, null); assert.equal(gv.impressions.mine, null); ok('first impressions stay hidden from other members');
await rejects(() => G.contribute(g1, groupCaseId, { amount: 25, idempotencyKey: 'x' }), 400); ok('pool contributions need explicit consent');
G.contribute(g1, groupCaseId, { amount: 25, idempotencyKey: 'p1', consent: true });
G.contribute(g1, groupCaseId, { amount: 25, idempotencyKey: 'p1', consent: true });
G.contribute(g2, groupCaseId, { amount: 25, idempotencyKey: 'p2', consent: true });
assert.equal(G.groupCaseView(g1, groupCaseId).pool.allocated, 50); assert.equal(total(g1), 75); ok('each member reserves their own 25 HC (duplicate contribution ignored)');
G.advancePhase(g1, groupCaseId); G.advancePhase(g1, groupCaseId);
r = G.fund(g2, groupCaseId, { modules: ['financials', 'claims'], idempotencyKey: k() });
await waitJob(g2, r.jobId);
assert.equal(R.reportView(g2, gCase).modules.length, 2); assert.equal(R.reportView(g1, gCase).modules.length, 2); ok('one shared report: every member gets access, charged once (20 HC from the pool)');
for (let i = 0; i < 3; i++) G.advancePhase(g1, groupCaseId); // -> phase 7
G.vote(g1, groupCaseId, { choice: 'oppose' }); G.vote(g2, groupCaseId, { choice: 'support' });
await rejects(() => G.vote(g2, groupCaseId, { choice: 'abstain' }), 409);
const v7 = G.groupCaseView(g1, groupCaseId);
assert.equal(v7.vote.results, null); assert.ok(!JSON.stringify(v7).includes(g2.id)); ok('votes are anonymous and hidden until voting closes');
G.advancePhase(g1, groupCaseId);
const v8 = G.groupCaseView(g2, groupCaseId);
assert.equal(v8.vote.results.find((x: any) => x.id === 'oppose').n, 1); assert.ok(v8.report);
assert.equal(total(g1), 90); assert.equal(total(g2), 90); ok('closing releases the 30 unused pool HC back to the members (100 − 10 each)');

console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
