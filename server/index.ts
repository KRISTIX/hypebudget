// HypeBudget server: one Node process serves the JSON API (/api/*) and the React app.
//   npm run dev  -> Vite dev middleware (hot reload)      npm start -> serves the built app from dist/
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { scryptSync, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { db, one, all, run, uid, iso, tx, nowFor, flag, notify, J } from './db.ts';
import { HttpError, createWallet, walletView, syncAccount, transactions, productList, createCheckout, confirmCheckout, handleProviderEvent,
  setCancel, billingView, upgradeQuote, renewSubscription, activeSub } from './credits.ts';
import { createSubmission, addTranscript, refetchSubmission, submissionView, confirmAsset, caseView, loadCase, priceSelection, startResearch, jobView, reportView, listCases } from './research.ts';
import { createCaseCheck, createDiagnostic, checkView, answerCheck, completeCheck, checkResults, profileView, planView, generatePlan, lessonView, lessonAccess,
  startLesson, lessonStep, lessonAnswer, completeLesson, coach, challengeView, submitChallenge } from './learning.ts';
import * as G from './groups.ts';
import { LESSONS } from './content/lessons.ts';
import { LIBRARY } from './content/library.ts';
import { SKILLS, DAY, ANALYSES, BUNDLE_MODULES } from './content/catalog.ts';
import { aiEnabled } from './ai.ts';

const DEV = process.argv.includes('--dev');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').toLowerCase();
const SECURE_COOKIE = process.env.COOKIE_SECURE === '1';
const COOKIE = 'hb_session';

// ---------- passwords & sessions ----------
const hashPw = (pw: string) => { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`; };
const checkPw = (pw: string, stored: string | null) => {
  if (!stored) return false;
  const [salt, h] = stored.split(':');
  const a = Buffer.from(h, 'hex'), b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
};
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function startSession(res: ServerResponse, userId: string, days = 30) {
  const token = randomBytes(32).toString('base64url');
  run('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?,?,?,?)', sha(token), userId, Date.now() + days * DAY, iso());
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${days * 86400}${SECURE_COOKIE ? '; Secure' : ''}`);
}
const tokenOf = (req: IncomingMessage) => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
function currentUser(req: IncomingMessage) {
  const t = tokenOf(req); if (!t) return null;
  return one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', sha(t), Date.now()) ?? null;
}
const clearCookie = (res: ServerResponse) => res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);

// ---------- rate limiting (in memory) ----------
// ponytail: per-process memory; use a shared store (e.g. Redis) when running several server instances.
const hits = new Map<string, { n: number; reset: number }>();
function limit(key: string, max: number, windowMs: number) {
  const now = Date.now(); const h = hits.get(key);
  if (!h || now > h.reset) { hits.set(key, { n: 1, reset: now + windowMs }); return; }
  if (++h.n > max) throw new HttpError(429, 'Too many requests. Please wait a moment and try again.');
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, 60_000).unref();

// ---------- users ----------
const validEmail = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
function newUser(f: { name: string; email?: string | null; password?: string; isDemo?: boolean; simulated?: boolean; role?: string }) {
  const id = uid(); const now = iso();
  tx(() => {
    run('INSERT INTO users (id, email, name, password_hash, role, is_demo, is_simulated, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
      id, f.email ?? null, f.name, f.password ? hashPw(f.password) : null, f.role ?? 'user', f.isDemo ? 1 : 0, f.simulated ? 1 : 0, now, now);
    run('INSERT INTO user_preferences (user_id) VALUES (?)', id);
    createWallet(one('SELECT * FROM users WHERE id = ?', id));
  });
  return one('SELECT * FROM users WHERE id = ?', id);
}

async function createDemo() {
  const alex = newUser({ name: 'Alex', isDemo: true });
  const sims = ['Emma', 'Daniel', 'Sofia'].map(name => newUser({ name, isDemo: true, simulated: true }));
  const { groupId } = G.createGroup(alex, { name: 'University Investment Club', description: 'Demo research group with simulated members (Emma, Daniel, Sofia).' });
  for (const s of sims) run('INSERT INTO group_members (id, group_id, user_id, role, joined_at) VALUES (?,?,?,?,?)', uid(), groupId, s.id, 'member', iso());
  // Emma shares the NovaTech TikTok with the club so the group flow is ready to present
  const emma = sims[0];
  const sub = await createSubmission(emma, { type: 'sample', sampleId: 'novatech' });
  const { caseId } = confirmAsset(emma, sub.id, {});
  G.shareCase(emma, groupId, caseId);
  run(`UPDATE group_cases SET skeptic_user_id = ? WHERE research_case_id = ?`, sims[1].id, caseId); // Daniel starts as skeptic
  notify(alex.id, 'welcome', 'Welcome to the HypeBudget demo', 'Everything here uses fictional data and simulated payments. You have 100 free HypeCredits.', '/app');
  return alex;
}

function deleteUser(userId: string) {
  // groups owned by the user disappear with them; shared research cases owned by them are removed by cascade
  tx(() => {
    const sims = all(`SELECT DISTINCT m.user_id id FROM groups g JOIN group_members m ON m.group_id = g.id JOIN users u ON u.id = m.user_id WHERE g.owner_id = ? AND u.is_simulated = 1`, userId);
    run('DELETE FROM users WHERE id = ?', userId);
    for (const s of sims) run('DELETE FROM users WHERE id = ?', s.id);
  });
}
// demo accounts are temporary: clean up those older than 3 days at startup
for (const u of all(`SELECT id FROM users WHERE is_demo = 1 AND is_simulated = 0 AND created_at < ?`, iso(Date.now() - 3 * DAY))) deleteUser(u.id);
db.exec(`DELETE FROM users WHERE is_simulated = 1 AND id NOT IN (SELECT user_id FROM group_members)`);

function meView(user: any) {
  syncAccount(user);
  const prefs = one('SELECT * FROM user_preferences WHERE user_id = ?', user.id);
  const sub = activeSub(user);
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role, isDemo: !!user.is_demo, onboardingCompleted: !!user.onboarding_completed, experience: user.experience_level, createdAt: user.created_at },
    prefs: { goals: J(prefs.learning_goals, []), topics: J(prefs.preferred_topics, []), sessionLength: prefs.preferred_session_length, planDuration: prefs.plan_duration, theme: prefs.theme },
    wallet: walletView(user), plan: sub?.plan_id ?? null, unread: one('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL', user.id).n,
    ai: aiEnabled() && flag('ai_tutor'), groupsEnabled: flag('group_research'),
  };
}

function overview(user: any) {
  const cases = listCases(user);
  const prof = profileView(user);
  const plan = planView(user);
  const openCheck = one(`SELECT k.id, k.research_case_id caseId FROM knowledge_checks k WHERE k.user_id = ? AND k.status != 'completed' ORDER BY k.created_at DESC LIMIT 1`, user.id);
  const reportNoCheck = cases.find(c => c.modules.length && c.checkStatus === 'not_started');
  const startedLesson = one(`SELECT learning_session_id id FROM learning_session_progress WHERE user_id = ? AND completed_at IS NULL AND learning_session_id != 'no-ai-challenge' ORDER BY started_at DESC LIMIT 1`, user.id);
  const needsMe = (g: any) => (g.phase <= 2 && !one('SELECT 1 FROM group_impressions WHERE group_case_id = ? AND user_id = ?', g.id, user.id)) || (g.phase === 7 && !one('SELECT 1 FROM group_votes WHERE group_case_id = ? AND voter_id = ?', g.id, user.id));
  const groupTodo = all(`SELECT gc.id, gc.group_id, gc.phase, a.asset_name FROM group_cases gc JOIN group_members m ON m.group_id = gc.group_id AND m.user_id = ? AND m.membership_status = 'active'
      JOIN research_cases rc ON rc.id = gc.research_case_id JOIN investment_assets a ON a.id = rc.asset_id WHERE gc.phase < 8`, user.id)
    .sort((a, b) => Number(needsMe(b)) - Number(needsMe(a)))[0];
  const lessonsDone = one(`SELECT COUNT(*) n FROM learning_session_progress WHERE user_id = ? AND completed_at IS NOT NULL AND learning_session_id != 'no-ai-challenge'`, user.id).n;
  const challengeDone = one('SELECT 1 FROM independent_challenges WHERE user_id = ? AND completed_at IS NOT NULL', user.id);
  const actions: any[] = [];
  if (openCheck) actions.push({ title: 'Finish your knowledge check', text: 'It is free and turns your research into a personalized study plan.', link: `/app/checks/${openCheck.id}`, kind: 'check' });
  else if (reportNoCheck) actions.push({ title: 'Take your free knowledge check', text: `Test what you learned from the ${reportNoCheck.asset} research.`, link: `/app/cases/${reportNoCheck.id}`, kind: 'check' });
  if (startedLesson) actions.push({ title: 'Continue your learning session', text: LESSONS.find(l => l.id === startedLesson.id)?.title, link: `/app/lessons/${startedLesson.id}`, kind: 'lesson' });
  else if (plan.nextSession && plan.nextSession.access === 'free_eligible') actions.push({ title: 'Start your free learning session', text: plan.nextSession.title, link: `/app/lessons/${plan.nextSession.lessonId}`, kind: 'lesson' });
  if (groupTodo) actions.push({ title: 'Resume your group research', text: `${groupTodo.asset_name}: phase ${groupTodo.phase} — ${G.PHASES[groupTodo.phase - 1]}`, link: `/app/groups/${groupTodo.group_id}/cases/${groupTodo.id}`, kind: 'group' });
  if (prof.priorities.length) actions.push({ title: 'Review your weakest financial topic', text: prof.priorities[0], link: '/app/plan', kind: 'review' });
  if (lessonsDone && !challengeDone) actions.push({ title: 'Complete an independent investment challenge', text: 'Apply what you learned without AI help.', link: '/app/challenge', kind: 'challenge' });
  if (!cases.length) actions.unshift({ title: 'Analyze your first TikTok recommendation', text: 'Start with the NovaTech demo video or paste your own.', link: '/app/analyze', kind: 'analyze' });
  return {
    wallet: walletView(user), cases: cases.slice(0, 8), totalCases: cases.length,
    profile: { overall: prof.overall, assessedCount: prof.assessedCount, observations: prof.observations, skills: prof.skills.map(s => ({ id: s.id, short: s.short, pct: s.pct, status: s.status })), priorities: prof.priorities, strengths: prof.skills.filter(s => s.obs && s.pct! >= 65).map(s => s.name) },
    plan: plan.plan ? { title: plan.plan.title, progressPct: plan.progressPct, next: plan.nextSession, completed: plan.completedCount, total: plan.sessions.length } : null,
    actions: actions.slice(0, 4), subscription: activeSub(user)?.plan_id ?? null,
  };
}

function exportData(user: any) {
  const q = (sql: string) => all(sql, user.id);
  return {
    exportedAt: iso(), account: { id: user.id, name: user.name, email: user.email, createdAt: user.created_at, isDemo: !!user.is_demo },
    preferences: one('SELECT * FROM user_preferences WHERE user_id = ?', user.id), wallet: walletView(user),
    creditTransactions: transactions(user.id), purchases: q('SELECT id, product_id, amount_minor_units, currency, payment_status, created_at FROM purchases WHERE user_id = ?'),
    subscriptions: q('SELECT id, plan_id, status, billing_period_start, billing_period_end, cancel_at_period_end FROM subscriptions WHERE user_id = ?'),
    submissions: q('SELECT id, source_url, submitted_transcript, caption, creator_name, source_type, created_at FROM tiktok_submissions WHERE user_id = ?'),
    research: listCases(user), knowledgeChecks: q('SELECT id, context, status, score, completed_at FROM knowledge_checks WHERE user_id = ?'),
    skillProfile: profileView(user).skills, studyPlans: q('SELECT * FROM study_plans WHERE user_id = ?'),
    learningProgress: q('SELECT * FROM learning_session_progress WHERE user_id = ?'), challenges: q('SELECT id, scenario_id, assessment_result, completed_at FROM independent_challenges WHERE user_id = ?'),
    notifications: q('SELECT title, message, created_at FROM notifications WHERE user_id = ?'),
  };
}

function libraryView(user: any) {
  const prof = Object.fromEntries(profileView(user).skills.map(s => [s.id, s]));
  return {
    skills: SKILLS.map(s => ({ id: s.id, name: s.name, prereqs: s.prereqs, status: prof[s.id].status, pct: prof[s.id].pct })),
    topics: LIBRARY,
    sessions: LESSONS.map(l => { const a = lessonAccess(user, l.id); const p = one('SELECT completed_at, completion_percentage FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, l.id);
      return { id: l.id, title: l.title, kind: l.kind, minutes: l.minutes, difficulty: l.difficulty, description: l.description, skills: l.skills, access: a.via, allowed: a.allowed, completed: !!p?.completed_at, completion: p?.completion_percentage ?? 0 }; }),
  };
}

// ---------- admin ----------
function requireAdmin(user: any) { if (user.role !== 'admin') throw new HttpError(403, 'Administrator access required.'); }
const audit = (actor: string, action: string, details: any) => run('INSERT INTO audit_log (id, actor_id, action, details, created_at) VALUES (?,?,?,?,?)', uid(), actor, action, JSON.stringify(details), iso());
function adminView() {
  const n = (sql: string, ...p: any[]) => one(sql, ...p)?.n ?? 0;
  const since = iso(Date.now() - 30 * DAY);
  return {
    products: all('SELECT * FROM product_catalog ORDER BY product_type, price_minor_units'),
    analyses: all('SELECT id, name, analysis_type, credit_cost, supported_asset_types, active FROM analysis_definitions'),
    flags: all('SELECT * FROM feature_flags'), aiConfigured: aiEnabled(),
    metrics: { // anonymized aggregates only — never individual answers or votes
      registeredUsers: n('SELECT COUNT(*) n FROM users WHERE is_demo = 0'), demoSessions: n('SELECT COUNT(*) n FROM users WHERE is_demo = 1 AND is_simulated = 0'),
      activeUsers30d: n('SELECT COUNT(DISTINCT user_id) n FROM sessions WHERE created_at > ?', since),
      completedAnalyses: n(`SELECT COUNT(*) n FROM analysis_reports`), avgCreditsPerJob: Math.round(one(`SELECT AVG(cost) n FROM research_jobs WHERE status = 'completed'`)?.n ?? 0),
      creditPackPurchases: n(`SELECT COUNT(*) n FROM purchases p JOIN product_catalog c ON c.id = p.product_id WHERE c.product_type = 'credit_pack' AND p.payment_status = 'succeeded'`),
      sessionPurchases: n(`SELECT COUNT(*) n FROM purchases p JOIN product_catalog c ON c.id = p.product_id WHERE c.product_type = 'learning_session' AND p.payment_status = 'succeeded'`),
      activeSubscriptions: n(`SELECT COUNT(*) n FROM subscriptions WHERE status = 'active'`),
      knowledgeChecksCompleted: n(`SELECT COUNT(*) n FROM knowledge_checks WHERE status = 'completed'`), introSessionsClaimed: n(`SELECT COUNT(*) n FROM learning_entitlements WHERE entitlement_type = 'intro_free'`),
      lessonsCompleted: n(`SELECT COUNT(*) n FROM learning_session_progress WHERE completed_at IS NOT NULL`), challengesCompleted: n(`SELECT COUNT(*) n FROM independent_challenges WHERE completed_at IS NOT NULL`),
      groups: n('SELECT COUNT(*) n FROM groups WHERE is_demo = 0'),
      revenueMinor: n(`SELECT COALESCE(SUM(amount_minor_units),0) n FROM purchases WHERE payment_status = 'succeeded' AND user_id IN (SELECT id FROM users WHERE is_demo = 0)`),
    },
    failedJobs: all(`SELECT j.id, j.error, j.cost, j.modules, j.created_at FROM research_jobs j WHERE j.status = 'failed' ORDER BY j.created_at DESC LIMIT 20`),
    failedPayments: all(`SELECT p.id, p.product_id, p.amount_minor_units, p.created_at FROM purchases p WHERE p.payment_status = 'failed' ORDER BY p.created_at DESC LIMIT 20`),
    paymentEvents: all('SELECT provider_event_id, event_type, processing_status, processed_at FROM payment_events ORDER BY processed_at DESC LIMIT 20'),
    audit: all('SELECT a.action, a.details, a.created_at, u.name actor FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 30'),
    lessons: LESSONS.map(l => ({ id: l.id, title: l.title, kind: l.kind, minutes: l.minutes, difficulty: l.difficulty })),
    scenarios: ['novatech (stock, fictional)', 'lunacoin (crypto, fictional)', 'greengrid (No-AI Challenge, fictional)'],
  };
}

// ---------- routing ----------
type Ctx = { req: IncomingMessage; res: ServerResponse; user: any; body: any; params: Record<string, string>; query: URLSearchParams };
type Handler = (c: Ctx) => any;
const routes: { method: string; rx: RegExp; keys: string[]; auth: boolean; h: Handler }[] = [];
const route = (method: string, path: string, h: Handler, auth = true) => {
  const keys: string[] = [];
  const rx = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, rx, keys, auth, h });
};
const demoOnly = (u: any) => { if (!u.is_demo) throw new HttpError(403, 'Demo controls only work in demo mode. They never affect real accounts.'); };
const reload = (u: any) => one('SELECT * FROM users WHERE id = ?', u.id);

// auth
route('POST', '/api/auth/register', ({ req, res, body }) => {
  limit('auth:' + req.socket.remoteAddress, 20, 10 * 60_000);
  const name = String(body.name || '').trim().slice(0, 60), email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '');
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (!validEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (pw.length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  if (one('SELECT 1 FROM users WHERE email = ?', email)) throw new HttpError(409, 'An account with this email already exists. Try logging in.');
  const u = newUser({ name, email, password: pw, role: ADMIN_EMAIL && email === ADMIN_EMAIL ? 'admin' : 'user' });
  startSession(res, u.id);
  return meView(u);
}, false);
route('POST', '/api/auth/login', ({ req, res, body }) => {
  limit('auth:' + req.socket.remoteAddress, 20, 10 * 60_000);
  const u = one('SELECT * FROM users WHERE email = ?', String(body.email || '').trim().toLowerCase());
  if (!u || !checkPw(String(body.password || ''), u.password_hash)) throw new HttpError(401, 'Email or password is incorrect.');
  startSession(res, u.id);
  return meView(u);
}, false);
route('POST', '/api/auth/logout', ({ req, res }) => { const t = tokenOf(req); if (t) run('DELETE FROM sessions WHERE token_hash = ?', sha(t)); clearCookie(res); return { ok: true }; }, false);
route('POST', '/api/auth/demo', async ({ req, res }) => {
  limit('demo:' + req.socket.remoteAddress, 15, 10 * 60_000);
  const u = await createDemo(); startSession(res, u.id, 3); return meView(u);
}, false);
route('POST', '/api/auth/forgot', ({ req, body }) => {
  limit('auth:' + req.socket.remoteAddress, 20, 10 * 60_000);
  const u = one('SELECT * FROM users WHERE email = ? AND is_demo = 0', String(body.email || '').trim().toLowerCase());
  if (u) {
    const t = randomBytes(24).toString('base64url');
    run('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?,?,?)', sha(t), u.id, Date.now() + 60 * 60_000);
    // ponytail: no email service configured; the reset link is printed in the server console instead.
    console.log(`[password reset] link for a registered account: http://localhost:${PORT}/reset-password?token=${t}`);
  }
  return { ok: true, message: 'If an account exists for this email, a reset link has been sent. (Local build: the link appears in the server console.)' };
}, false);
route('POST', '/api/auth/reset', ({ body }) => {
  const r = one('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > ?', sha(String(body.token || '')), Date.now());
  if (!r) throw new HttpError(400, 'This reset link is invalid or has expired. Request a new one.');
  if (String(body.password || '').length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  tx(() => { run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', hashPw(body.password), iso(), r.user_id); run('UPDATE password_resets SET used = 1 WHERE token_hash = ?', r.token_hash); run('DELETE FROM sessions WHERE user_id = ?', r.user_id); });
  return { ok: true };
}, false);
route('GET', '/api/me', ({ req }) => { const u = currentUser(req); return u ? meView(u) : { user: null }; }, false);
route('PATCH', '/api/me', ({ user, body }) => {
  if (body.name) run('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', String(body.name).trim().slice(0, 60), iso(), user.id);
  if (['dark', 'light'].includes(body.theme)) run('UPDATE user_preferences SET theme = ? WHERE user_id = ?', body.theme, user.id);
  return meView(reload(user));
});
route('POST', '/api/me/password', ({ user, body }) => {
  if (user.is_demo) throw new HttpError(400, 'Demo accounts have no password.');
  if (!checkPw(String(body.current || ''), user.password_hash)) throw new HttpError(400, 'Your current password is incorrect.');
  if (String(body.next || '').length < 8) throw new HttpError(400, 'Use at least 8 characters.');
  run('UPDATE users SET password_hash = ? WHERE id = ?', hashPw(body.next), user.id); return { ok: true };
});
route('GET', '/api/me/export', ({ user, res }) => { res.setHeader('Content-Disposition', 'attachment; filename="hypebudget-export.json"'); return exportData(user); });
route('DELETE', '/api/me', ({ user, res, body }) => {
  if (body.confirm !== 'DELETE') throw new HttpError(400, 'Type DELETE to confirm.');
  deleteUser(user.id); clearCookie(res); return { ok: true };
});

// onboarding
route('POST', '/api/onboarding', ({ user, body }) => {
  const arr = (x: any) => Array.isArray(x) ? x.map(String).slice(0, 12) : [];
  tx(() => {
    run(`UPDATE users SET experience_level = ?, onboarding_completed = 1, updated_at = ? WHERE id = ?`, String(body.experience || 'beginner').slice(0, 30), iso(), user.id);
    run('UPDATE user_preferences SET learning_goals = ?, preferred_topics = ?, preferred_session_length = ?, plan_duration = ? WHERE user_id = ?',
      JSON.stringify(arr(body.goals)), JSON.stringify(arr(body.topics)), [5, 10, 15].includes(Number(body.sessionLength)) ? Number(body.sessionLength) : 10, [7, 14, 30].includes(Number(body.planDuration)) ? Number(body.planDuration) : 14, user.id);
    generatePlan(user, undefined, 'interests');
  });
  return meView(reload(user));
});
route('POST', '/api/diagnostic', ({ user }) => createDiagnostic(user));
route('GET', '/api/overview', ({ user }) => overview(user));
route('GET', '/api/search', ({ user, query }) => {
  const s = (query.get('q') || '').toLowerCase().trim(); if (s.length < 2) return { results: [] };
  const hit = (t: any) => String(t || '').toLowerCase().includes(s);
  return { results: [
    ...listCases(user).filter(c => hit(c.asset) || hit(c.claim)).slice(0, 5).map(c => ({ type: 'Research', title: c.asset, text: c.claim, link: `/app/cases/${c.id}` })),
    ...LESSONS.filter(l => hit(l.title) || hit(l.description)).slice(0, 5).map(l => ({ type: 'Lesson', title: l.title, text: l.description, link: `/app/lessons/${l.id}` })),
    ...LIBRARY.filter(t => hit(t.title) || hit(t.summary)).slice(0, 6).map(t => ({ type: 'Library', title: t.title, text: t.summary, link: `/app/learn#${t.id}` })),
  ] };
});

// credits & billing
route('GET', '/api/wallet', ({ user }) => walletView(user));
route('GET', '/api/wallet/transactions', ({ user }) => { syncAccount(user); return transactions(user.id); });
route('GET', '/api/catalog', () => {
  const costs = Object.fromEntries(all('SELECT id, credit_cost, active FROM analysis_definitions').map(r => [r.id, r]));
  return { products: productList(), analyses: ANALYSES.filter(a => costs[a.id]?.active).map(a => ({ ...a, cost: costs[a.id].credit_cost })), bundle: BUNDLE_MODULES };
}, false);
route('POST', '/api/checkout', ({ user, body }) => createCheckout(user, body));
route('POST', '/api/checkout/:id/confirm', ({ user, params, body }) => confirmCheckout(user, params.id, body.outcome === 'fail' ? 'fail' : 'success'));
route('GET', '/api/billing', ({ user }) => billingView(user));
route('GET', '/api/billing/upgrade-quote', ({ user }) => upgradeQuote(user));
route('POST', '/api/subscription/cancel', ({ user }) => { setCancel(user, true); return billingView(user); });
route('POST', '/api/subscription/resume', ({ user }) => { setCancel(user, false); return billingView(user); });

// research
route('POST', '/api/submissions', ({ user, req, body }) => { limit('sub:' + user.id, 30, 60 * 60_000); return createSubmission(user, body); });
route('GET', '/api/submissions/:id', ({ user, params }) => submissionView(user, params.id));
route('POST', '/api/submissions/:id/refetch', async ({ user, params }) => { limit('refetch:' + user.id, 10, 60_000); return refetchSubmission(user, params.id); });
route('POST', '/api/submissions/:id/transcript', ({ user, params, body }) => addTranscript(user, params.id, body.text));
route('POST', '/api/submissions/:id/confirm', ({ user, params, body }) => confirmAsset(user, params.id, body));
route('GET', '/api/cases', ({ user }) => listCases(user));
route('GET', '/api/cases/:id', ({ user, params }) => caseView(user, params.id));
route('POST', '/api/cases/:id/price', ({ user, params, body }) => { loadCase(user, params.id); return priceSelection(params.id, Array.isArray(body.modules) ? body.modules.map(String) : []); });
route('POST', '/api/cases/:id/research', ({ user, params, body }) => startResearch(user, params.id, { modules: body.modules, idempotencyKey: String(body.idempotencyKey || ''), simulateFailure: !!body.simulateFailure }));
route('GET', '/api/jobs/:id', ({ user, params }) => jobView(user, params.id));
route('GET', '/api/cases/:id/report', ({ user, params }) => reportView(user, params.id));
route('POST', '/api/cases/:id/check', ({ user, params }) => createCaseCheck(user, params.id));

// knowledge checks & learning
route('GET', '/api/checks/:id', ({ user, params }) => checkView(user, params.id));
route('POST', '/api/checks/:id/answer', ({ user, params, body }) => answerCheck(user, params.id, body));
route('POST', '/api/checks/:id/complete', ({ user, params }) => completeCheck(user, params.id));
route('GET', '/api/checks/:id/results', ({ user, params }) => checkResults(user, params.id));
route('GET', '/api/profile', ({ user }) => profileView(user));
route('GET', '/api/plan', ({ user }) => planView(user));
route('POST', '/api/plan', ({ user, body }) => { generatePlan(user, Number(body.duration) || undefined, 'manual'); return planView(user); });
route('GET', '/api/library', ({ user }) => libraryView(user));
route('GET', '/api/lessons/:id', ({ user, params }) => lessonView(user, params.id));
route('POST', '/api/lessons/:id/start', ({ user, params }) => startLesson(user, params.id));
route('POST', '/api/lessons/:id/step', ({ user, params, body }) => lessonStep(user, params.id, String(body.step)));
route('POST', '/api/lessons/:id/answer', ({ user, params, body }) => lessonAnswer(user, params.id, body));
route('POST', '/api/lessons/:id/complete', ({ user, params }) => completeLesson(user, params.id));
route('POST', '/api/coach', ({ user, body }) => { limit('coach:' + user.id, 10, 60_000); return coach(user, body); });
route('GET', '/api/challenge', ({ user }) => challengeView(user));
route('POST', '/api/challenge', ({ user, body }) => submitChallenge(user, body));

// groups
const groupsOn = () => { if (!flag('group_research')) throw new HttpError(503, 'Group research is temporarily disabled.'); };
route('GET', '/api/groups', ({ user }) => G.listGroups(user));
route('POST', '/api/groups', ({ user, body }) => { groupsOn(); return G.createGroup(user, body); });
route('POST', '/api/groups/join', ({ user, req, body }) => { groupsOn(); limit('join:' + user.id, 20, 10 * 60_000); return G.joinGroup(user, body.code); });
route('GET', '/api/groups/:id', ({ user, params }) => G.groupView(user, params.id));
route('POST', '/api/groups/:id/invite', ({ user, params }) => G.renewInvite(user, params.id));
route('POST', '/api/groups/:id/leave', ({ user, params }) => G.leaveGroup(user, params.id));
route('POST', '/api/groups/:id/cases', ({ user, params, body }) => { groupsOn(); return G.shareCase(user, params.id, String(body.caseId)); });
route('GET', '/api/group-cases/:id', ({ user, params }) => G.groupCaseView(user, params.id));
const gcActions: Record<string, (u: any, id: string, b: any) => any> = {
  advance: (u, id) => G.advancePhase(u, id), impression: G.submitImpression, propose: G.propose, contribute: G.contribute, fund: G.fund, post: G.post,
  share: (u, id, b) => G.shareFocus(u, id, !!b.share), check: (u, id) => G.startGroupCheck(u, id), vote: G.vote,
  conclusion: (u, id, b) => G.recordConclusion(u, id, b.conclusion), skeptic: (u, id, b) => G.rotateSkeptic(u, id, !!b.off),
};
route('POST', '/api/group-cases/:id/:action', ({ user, params, body }) => {
  groupsOn(); const fn = gcActions[params.action]; if (!fn) throw new HttpError(404, 'Unknown action'); return fn(user, params.id, body);
});

// notifications & feedback
route('GET', '/api/notifications', ({ user }) => all('SELECT id, notification_type type, title, message, link, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50', user.id));
route('POST', '/api/notifications/read', ({ user, body }) => {
  if (body.id) run('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?', iso(), String(body.id), user.id);
  else run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', iso(), user.id);
  return { ok: true };
});
route('POST', '/api/feedback', ({ req, body }) => {
  limit('fb:' + req.socket.remoteAddress, 10, 60 * 60_000);
  const msg = String(body.message || '').trim().slice(0, 3000); if (msg.length < 3) throw new HttpError(400, 'Please write a short message.');
  run('INSERT INTO feedback (id, user_id, category, message, created_at) VALUES (?,?,?,?,?)', uid(), currentUser(req)?.id ?? null, String(body.category || 'general').slice(0, 30), msg, iso());
  return { ok: true };
}, false);

// demo control panel (demo accounts only)
route('POST', '/api/demo/advance', ({ user, body }) => {
  demoOnly(user); const days = Math.max(1, Math.min(60, Number(body.days) || 14));
  run('UPDATE users SET clock_offset_ms = clock_offset_ms + ? WHERE id = ?', days * DAY, user.id);
  const u = reload(user); syncAccount(u); return meView(u);
});
route('POST', '/api/demo/renew', ({ user, body }) => {
  demoOnly(user);
  const sub = one(`SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1`, user.id);
  if (!sub) throw new HttpError(400, 'Activate a subscription first (simulated checkout).');
  if (sub.cancel_at_period_end) throw new HttpError(400, 'This subscription is set to cancel. Use "Simulate 14 days" or resume it first.');
  run('UPDATE users SET clock_offset_ms = clock_offset_ms + ? WHERE id = ?', Math.max(0, sub.billing_period_end - nowFor(user)) + 1000, user.id); // jump to the end of the billing month
  const u = reload(user);
  const r = renewSubscription(u, sub, body.outcome === 'fail' ? 'fail' : 'success');
  return { result: r, me: meView(u) };
});
route('POST', '/api/demo/cancel', ({ user }) => { demoOnly(user); setCancel(user, true); return billingView(user); });
route('POST', '/api/demo/replay-payment', ({ user }) => {
  demoOnly(user);
  const pu = one(`SELECT * FROM purchases WHERE user_id = ? AND payment_status = 'succeeded' ORDER BY completed_at DESC LIMIT 1`, user.id);
  if (!pu) throw new HttpError(400, 'Make a simulated purchase first.');
  const before = walletView(user).total;
  const r = handleProviderEvent(user, `sim_evt_${pu.id}_success`, 'checkout.session.completed', pu.id);
  return { duplicate: !!r.duplicate, before, after: walletView(user).total };
});
route('POST', '/api/demo/reset', async ({ user, res, req }) => {
  demoOnly(user); const t = tokenOf(req); if (t) run('DELETE FROM sessions WHERE token_hash = ?', sha(t));
  deleteUser(user.id); const u = await createDemo(); startSession(res, u.id, 3); return meView(u);
});

// admin
route('GET', '/api/admin', ({ user }) => { requireAdmin(user); return adminView(); });
route('PATCH', '/api/admin/products/:id', ({ user, params, body }) => {
  requireAdmin(user); const p = one('SELECT * FROM product_catalog WHERE id = ?', params.id); if (!p) throw new HttpError(404, 'Unknown product');
  const price = body.price != null ? Math.round(Number(body.price)) : p.price_minor_units;
  if (!Number.isInteger(price) || price < 0 || price > 100000) throw new HttpError(400, 'Invalid price');
  const credits = body.credits != null ? Math.round(Number(body.credits)) : p.credit_quantity;
  if (!Number.isInteger(credits) || credits < 0 || credits > 100000) throw new HttpError(400, 'Invalid credit quantity');
  const active = body.active != null ? (body.active ? 1 : 0) : p.active;
  run('UPDATE product_catalog SET price_minor_units = ?, credit_quantity = ?, active = ? WHERE id = ?', price, credits, active, p.id);
  audit(user.id, 'product.update', { id: p.id, from: { price: p.price_minor_units, credits: p.credit_quantity, active: p.active }, to: { price, credits, active } });
  return adminView();
});
route('PATCH', '/api/admin/analyses/:id', ({ user, params, body }) => {
  requireAdmin(user); const a = one('SELECT * FROM analysis_definitions WHERE id = ?', params.id); if (!a) throw new HttpError(404, 'Unknown analysis');
  const cost = body.cost != null ? Math.round(Number(body.cost)) : a.credit_cost;
  if (!Number.isInteger(cost) || cost < 0 || cost > 1000) throw new HttpError(400, 'Invalid cost');
  const active = body.active != null ? (body.active ? 1 : 0) : a.active;
  run('UPDATE analysis_definitions SET credit_cost = ?, active = ? WHERE id = ?', cost, active, a.id);
  audit(user.id, 'analysis.update', { id: a.id, from: { cost: a.credit_cost, active: a.active }, to: { cost, active } });
  return adminView();
});
route('PATCH', '/api/admin/flags/:key', ({ user, params, body }) => {
  requireAdmin(user); if (!one('SELECT 1 FROM feature_flags WHERE key = ?', params.key)) throw new HttpError(404, 'Unknown flag');
  run('UPDATE feature_flags SET enabled = ? WHERE key = ?', body.enabled ? 1 : 0, params.key);
  audit(user.id, 'flag.update', { key: params.key, enabled: !!body.enabled });
  return adminView();
});

// ---------- HTTP plumbing ----------
const MAX_BODY = 8 * 1024 * 1024; // screenshots up to 5 MB arrive base64-encoded
function readBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new HttpError(413, 'Request too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'Invalid JSON')); } });
    req.on('error', reject);
  });
}
const send = (res: ServerResponse, status: number, data: any) => {
  if (res.headersSent) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data ?? null));
};

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  try {
    const method = req.method || 'GET';
    if (method !== 'GET') {
      // CSRF defense: state-changing calls must be JSON (cross-site forms can't send that without a CORS preflight) and same-origin
      if (!String(req.headers['content-type'] || '').includes('application/json')) throw new HttpError(415, 'Expected JSON');
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== String(req.headers['x-forwarded-host'] || req.headers.host).split(',')[0].trim()) throw new HttpError(403, 'Cross-site request blocked');
    }
    limit('api:' + req.socket.remoteAddress, 600, 60_000);
    const r = routes.find(x => x.method === method && x.rx.test(url.pathname));
    if (!r) throw new HttpError(404, 'Not found');
    const m = url.pathname.match(r.rx)!;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const user = currentUser(req);
    if (r.auth && !user) throw new HttpError(401, 'Please log in.');
    const body = method === 'GET' ? {} : await readBody(req);
    send(res, 200, await r.h({ req, res, user, body, params, query: url.searchParams }));
  } catch (e: any) {
    if (e instanceof HttpError) send(res, e.status, { error: e.message, ...(e.data ?? {}) });
    else { console.error(e); send(res, 500, { error: 'Something went wrong on our side. Nothing was charged. Please try again.' }); }
  }
}

const SEC_HEADERS: Record<string, string> = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'";
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };

let vite: any = null;
if (DEV) {
  const { createServer: createVite } = await import('vite');
  vite = await createVite({ server: { middlewareMode: true }, appType: 'spa' });
}
const DIST = join(process.cwd(), 'dist');

export async function handler(req: IncomingMessage, res: ServerResponse) {
  for (const [k, v] of Object.entries(SEC_HEADERS)) res.setHeader(k, v);
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  if (vite) return vite.middlewares(req, res, () => { res.statusCode = 404; res.end(); });
  res.setHeader('Content-Security-Policy', CSP);
  let file = normalize(join(DIST, decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html'); // SPA fallback (and no path traversal)
  if (!existsSync(file)) { res.writeHead(500, { 'Content-Type': 'text/plain' }); return res.end('App not built yet. Run: npm run build'); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  res.end(readFileSync(file));
}
// ponytail: on Vercel the same handler runs as one serverless function; static files come from Vercel's CDN
if (!process.env.VERCEL) createServer(handler).listen(PORT, () => {
  console.log(`HypeBudget running at http://localhost:${PORT}  (${DEV ? 'development' : 'production'} mode, AI ${aiEnabled() ? 'enabled' : 'off — rule-based fallback'})`);
});
