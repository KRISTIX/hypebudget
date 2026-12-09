// Group Workspace: invitations, shared research cases, the Research Pool (consented reservations), the 8-phase decision flow,
// private first impressions, anonymous votes and the group report.
import { randomBytes } from 'node:crypto';
import { one, all, run, uid, iso, tx, notify } from './db.ts';
import { HttpError, reserve, settleReservations } from './credits.ts';
import { loadCase, startResearch, reportView } from './research.ts';
import { profileView, createCaseCheck } from './learning.ts';
import { DAY, analysisById } from './content/catalog.ts';

export const PHASES = ['Original TikTok', 'Independent first impression', 'Research selection', 'Evidence collection', 'Individual knowledge checks', 'Challenge the hypothesis', 'Final anonymous vote', 'Group report'];
export const IMPRESSIONS: Record<string, string> = { promising: 'Appears promising', concerns: 'Significant concerns', insufficient: 'Insufficient information', unsure: 'Unsure' };
export const VOTES: Record<string, string> = { support: 'Support the thesis for further consideration', oppose: 'Oppose the investment thesis', more_research: 'Request additional research', abstain: 'Abstain' };
export const CATEGORIES: Record<string, string> = {
  evidence: 'Evidence', contradiction: 'Contradiction', question: 'Question', interpretation: 'Interpretation', suggestion: 'Suggest more research',
  supports: 'Evidence that supports it', contradicts: 'Evidence that contradicts it', uncertainty: 'Biggest uncertainty', change_mind: 'What would change our minds', popularity: 'Popularity or evidence?',
};
const CONF = ['guessing', 'somewhat', 'confident', 'very'];
const INVITE_MS = 7 * DAY;
const newCode = () => randomBytes(4).toString('hex').toUpperCase();
const text = (s: any, max: number) => String(s ?? '').trim().slice(0, max);

const members = (groupId: string) => all(`SELECT u.id, u.name, u.is_simulated, gm.role FROM group_members gm JOIN users u ON u.id = gm.user_id
  WHERE gm.group_id = ? AND gm.membership_status = 'active' ORDER BY gm.joined_at, gm.rowid`, groupId);
const notifyGroup = (groupId: string, except: string | null, title: string, msg: string, link: string) =>
  members(groupId).filter(m => m.id !== except && !m.is_simulated).forEach(m => notify(m.id, 'group', title, msg, link));

function membership(user: any, groupId: string) {
  const g = one('SELECT * FROM groups WHERE id = ?', groupId);
  const m = g && one(`SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND membership_status = 'active'`, groupId, user.id);
  if (!g || !m) throw new HttpError(404, 'Group not found'); // 404, not 403: don't reveal private groups exist
  return { g, m };
}
function loadGc(user: any, gcId: string) {
  const gc = one('SELECT * FROM group_cases WHERE id = ?', gcId);
  if (!gc) throw new HttpError(404, 'Group research not found');
  const { g } = membership(user, gc.group_id);
  return { gc, g, pool: one('SELECT * FROM group_research_pools WHERE group_case_id = ?', gc.id) };
}
const facilitator = (user: any, g: any, gc: any) => g.owner_id === user.id || gc.created_by === user.id;
const needPhase = (gc: any, min: number, max: number, what: string) => {
  if (gc.phase < min || gc.phase > max) throw new HttpError(409, `${what} is available in phase${min === max ? '' : 's'} ${min}${min === max ? '' : `–${max}`} (now: phase ${gc.phase}, ${PHASES[gc.phase - 1]}).`);
};

// ---------- groups & invitations ----------
export function createGroup(user: any, b: any) {
  const name = text(b.name, 60);
  if (name.length < 2) throw new HttpError(400, 'Give the group a name (at least 2 characters).');
  const id = uid();
  tx(() => {
    run('INSERT INTO groups (id, name, owner_id, description, invitation_code, invite_expires_at, is_demo, created_at) VALUES (?,?,?,?,?,?,?,?)', id, name, user.id, text(b.description, 300) || null, newCode(), Date.now() + INVITE_MS, user.is_demo ? 1 : 0, iso());
    run('INSERT INTO group_members (id, group_id, user_id, role, joined_at) VALUES (?,?,?,?,?)', uid(), id, user.id, 'owner', iso());
  });
  return { groupId: id };
}

export function renewInvite(user: any, groupId: string) {
  const { g } = membership(user, groupId);
  if (g.owner_id !== user.id) throw new HttpError(403, 'Only the group owner can create a new invitation code.');
  run('UPDATE groups SET invitation_code = ?, invite_expires_at = ? WHERE id = ?', newCode(), Date.now() + INVITE_MS, g.id);
  return groupView(user, groupId);
}

export function joinGroup(user: any, codeIn: string) {
  const g = one('SELECT * FROM groups WHERE invitation_code = ?', text(codeIn, 20).toUpperCase());
  if (!g) throw new HttpError(404, 'That invitation code was not found. Check the spelling or ask for a new link.');
  if (Date.now() > g.invite_expires_at) throw new HttpError(410, 'This invitation has expired. Ask the group owner for a new code.');
  if (!!g.is_demo !== !!user.is_demo) throw new HttpError(403, 'Demo groups and real accounts cannot be mixed.');
  const existing = one('SELECT * FROM group_members WHERE group_id = ? AND user_id = ?', g.id, user.id);
  if (existing?.membership_status === 'active') return { groupId: g.id, already: true };
  if (existing) run(`UPDATE group_members SET membership_status = 'active', joined_at = ? WHERE id = ?`, iso(), existing.id);
  else run('INSERT INTO group_members (id, group_id, user_id, role, joined_at) VALUES (?,?,?,?,?)', uid(), g.id, user.id, 'member', iso());
  notifyGroup(g.id, user.id, `${user.name} joined ${g.name}`, 'A new member joined your research group.', `/app/groups/${g.id}`);
  return { groupId: g.id };
}

export function leaveGroup(user: any, groupId: string) {
  const { g } = membership(user, groupId);
  if (g.owner_id === user.id) throw new HttpError(409, 'The owner cannot leave the group.'); // ponytail: no ownership transfer in the MVP
  run(`UPDATE group_members SET membership_status = 'left' WHERE group_id = ? AND user_id = ?`, groupId, user.id);
  return { ok: true };
}

export function listGroups(user: any) {
  return all(`SELECT g.id, g.name, g.description, g.is_demo, gm.role,
      (SELECT COUNT(*) FROM group_members x WHERE x.group_id = g.id AND x.membership_status = 'active') members,
      (SELECT COUNT(*) FROM group_cases c WHERE c.group_id = g.id) cases
    FROM groups g JOIN group_members gm ON gm.group_id = g.id WHERE gm.user_id = ? AND gm.membership_status = 'active' ORDER BY g.created_at DESC`, user.id)
    .map(r => ({ ...r, isDemo: !!r.is_demo }));
}

export function groupView(user: any, groupId: string) {
  const { g, m } = membership(user, groupId);
  const cases = all(`SELECT gc.*, a.asset_name, s.creator_name, u.name creator FROM group_cases gc JOIN research_cases rc ON rc.id = gc.research_case_id
      JOIN investment_assets a ON a.id = rc.asset_id JOIN tiktok_submissions s ON s.id = rc.submission_id JOIN users u ON u.id = gc.created_by
    WHERE gc.group_id = ? ORDER BY gc.created_at DESC`, g.id);
  return {
    id: g.id, name: g.name, description: g.description, isDemo: !!g.is_demo, role: m.role, isOwner: g.owner_id === user.id,
    invite: { code: g.invitation_code, expiresAt: g.invite_expires_at, expired: Date.now() > g.invite_expires_at },
    members: members(g.id).map(x => ({ id: x.id, name: x.name, role: x.role, simulated: !!x.is_simulated, you: x.id === user.id })),
    cases: cases.map(c => ({ id: c.id, asset: c.asset_name, tiktokCreator: c.creator_name, sharedBy: c.creator, phase: c.phase, phaseName: PHASES[c.phase - 1], createdAt: c.created_at })),
  };
}

// ---------- shared research cases ----------
export function shareCase(user: any, groupId: string, caseId: string) {
  const { g } = membership(user, groupId);
  const { c } = loadCase(user, caseId);
  if (c.user_id !== user.id) throw new HttpError(403, 'You can only share your own research.');
  if (c.group_id) throw new HttpError(409, 'This research is already shared with a group.');
  const ms = members(g.id);
  const n = one('SELECT COUNT(*) n FROM group_cases WHERE group_id = ?', g.id).n;
  const gcId = uid();
  tx(() => {
    run('UPDATE research_cases SET group_id = ?, updated_at = ? WHERE id = ?', g.id, iso(), c.id);
    run('INSERT INTO group_cases (id, group_id, research_case_id, phase, skeptic_user_id, created_by, created_at) VALUES (?,?,?,?,?,?,?)', gcId, g.id, c.id, 1, ms[n % ms.length].id, user.id, iso());
    run('INSERT INTO group_research_pools (id, group_case_id, created_at) VALUES (?,?,?)', uid(), gcId, iso());
  });
  notifyGroup(g.id, user.id, 'New TikTok to research together', `${user.name} shared a recommendation with ${g.name}. Record your first impression before discussing it.`, `/app/groups/${g.id}/cases/${gcId}`);
  return { groupCaseId: gcId };
}

export function rotateSkeptic(user: any, gcId: string, off = false) {
  const { gc, g } = loadGc(user, gcId);
  if (!facilitator(user, g, gc)) throw new HttpError(403, 'Only the facilitator can change the skeptic role.');
  const ms = members(g.id);
  const i = ms.findIndex(m => m.id === gc.skeptic_user_id);
  run('UPDATE group_cases SET skeptic_user_id = ? WHERE id = ?', off ? null : ms[(i + 1) % ms.length].id, gc.id);
  return groupCaseView(user, gcId);
}

export function advancePhase(user: any, gcId: string) {
  const { gc, g, pool } = loadGc(user, gcId);
  if (!facilitator(user, g, gc)) throw new HttpError(403, 'Only the group owner or the member who shared this TikTok can move the group to the next phase.');
  if (gc.phase >= 8) throw new HttpError(409, 'This group research is already complete.');
  const next = gc.phase + 1;
  if (next === 8 && one(`SELECT 1 FROM research_jobs WHERE pool_id = ? AND status IN ('reserved','running')`, pool.id)) throw new HttpError(409, 'Wait for the running analysis to finish before closing the vote.');
  tx(() => {
    run('UPDATE group_cases SET phase = ? WHERE id = ?', next, gc.id);
    if (next === 7) run(`UPDATE group_cases SET vote_status = 'open' WHERE id = ?`, gc.id);
    if (next === 8) { // close the vote and the pool: unspent reservations go back to their original buckets (or expire if their period ended)
      run(`UPDATE group_cases SET vote_status = 'closed' WHERE id = ?`, gc.id);
      settleReservations('group_pool', pool.id);
      run(`UPDATE group_research_pools SET status = 'closed' WHERE id = ?`, pool.id);
    }
  });
  if (g.is_demo) simulateMembers(gc.id, next);
  const link = `/app/groups/${g.id}/cases/${gc.id}`;
  if (next === 8) notifyGroup(g.id, null, 'Your group voting period has ended', 'Aggregated results and the group report are ready. Unused pool credits were released.', link);
  else notifyGroup(g.id, user.id, `Group research: phase ${next}`, PHASES[next - 1], link);
  return groupCaseView(user, gcId);
}

// ---------- phase actions ----------
export function submitImpression(user: any, gcId: string, b: any) {
  const { gc } = loadGc(user, gcId);
  needPhase(gc, 1, 2, 'Recording a first impression');
  if (!IMPRESSIONS[b.assessment]) throw new HttpError(400, 'Choose an initial assessment.');
  run(`INSERT INTO group_impressions (id, group_case_id, user_id, assessment, confidence, reason, unknowns, created_at) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(group_case_id, user_id) DO UPDATE SET assessment = excluded.assessment, confidence = excluded.confidence, reason = excluded.reason, unknowns = excluded.unknowns`,
    uid(), gc.id, user.id, b.assessment, CONF.includes(b.confidence) ? b.confidence : null, text(b.reason, 500), text(b.unknowns, 500), iso());
  return groupCaseView(user, gcId);
}

export function propose(user: any, gcId: string, b: any) {
  const { gc } = loadGc(user, gcId);
  needPhase(gc, 3, 6, 'Proposing research');
  if (!analysisById(b.moduleId) || b.moduleId === 'full') throw new HttpError(400, 'Choose an analysis to propose.');
  run(`INSERT INTO group_proposals (id, group_case_id, user_id, module_id, reason, created_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(group_case_id, user_id, module_id) DO UPDATE SET reason = excluded.reason`, uid(), gc.id, user.id, b.moduleId, text(b.reason, 400), iso());
  return groupCaseView(user, gcId);
}

/** A member explicitly reserves some of their OWN credits for this pool. Nobody can spend another member's credits. */
export function contribute(user: any, gcId: string, b: any) {
  const { gc, pool } = loadGc(user, gcId);
  needPhase(gc, 1, 6, 'Contributing to the Research Pool');
  if (pool.status !== 'open') throw new HttpError(409, 'This Research Pool is closed.');
  if (b.consent !== true) throw new HttpError(400, 'Please confirm that you authorize this contribution.');
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < 1 || amount > 1000) throw new HttpError(400, 'Choose a whole number of HypeCredits (1–1000).');
  const key = text(b.idempotencyKey, 80);
  if (!key) throw new HttpError(400, 'Missing idempotency key');
  const base = `pool:${pool.id}:${user.id}:${key}`;
  // reserve() skips a bucket whose ledger key already exists, so check the whole contribution once up front
  if (one('SELECT 1 FROM credit_transactions WHERE idempotency_key LIKE ?', `${base}:%`)) return { duplicate: true, ...groupCaseView(user, gcId) };
  tx(() => {
    reserve(user, amount, 'group_pool', pool.id, base);
    run('UPDATE group_research_pools SET allocated_credits = allocated_credits + ? WHERE id = ?', amount, pool.id);
  });
  return groupCaseView(user, gcId);
}

export function fund(user: any, gcId: string, b: any) {
  const { gc, pool } = loadGc(user, gcId);
  needPhase(gc, 3, 6, 'Funding research');
  if (pool.status !== 'open') throw new HttpError(409, 'This Research Pool is closed.');
  const r = startResearch(user, gc.research_case_id, { modules: b.modules, idempotencyKey: b.idempotencyKey }, { poolId: pool.id });
  if (gc.phase === 3) run('UPDATE group_cases SET phase = 4 WHERE id = ?', gc.id);
  return r;
}

export function post(user: any, gcId: string, b: any) {
  const { gc } = loadGc(user, gcId);
  needPhase(gc, 4, 8, 'Discussion');
  if (!CATEGORIES[b.category]) throw new HttpError(400, 'Choose a category for your post.');
  const content = text(b.content, 1000);
  if (content.length < 2) throw new HttpError(400, 'Write something first.');
  run('INSERT INTO group_discussions (id, group_case_id, author_id, discussion_category, content, created_at) VALUES (?,?,?,?,?,?)', uid(), gc.id, user.id, b.category, content, iso());
  return groupCaseView(user, gcId);
}

/** Optional: share your study focus (never your individual answers) with the group. */
export function shareFocus(user: any, gcId: string, share: boolean) {
  const { gc } = loadGc(user, gcId);
  if (!share) run('DELETE FROM group_shares WHERE group_case_id = ? AND user_id = ?', gc.id, user.id);
  else {
    const p = profileView(user);
    const focus = p.priorities.length ? `Working on: ${p.priorities.slice(0, 3).join(', ')}` : 'No weak areas identified yet';
    run('INSERT INTO group_shares (group_case_id, user_id, shared_focus) VALUES (?,?,?) ON CONFLICT DO UPDATE SET shared_focus = excluded.shared_focus', gc.id, user.id, focus);
  }
  return groupCaseView(user, gcId);
}

export function startGroupCheck(user: any, gcId: string) {
  const { gc } = loadGc(user, gcId);
  needPhase(gc, 5, 8, 'The individual knowledge check');
  return createCaseCheck(user, gc.research_case_id);
}

export function vote(user: any, gcId: string, b: any) {
  const { gc } = loadGc(user, gcId);
  if (gc.phase !== 7 || gc.vote_status !== 'open') throw new HttpError(409, 'Voting is not open.');
  if (!VOTES[b.choice]) throw new HttpError(400, 'Choose an option.');
  try {
    run('INSERT INTO group_votes (id, group_case_id, voter_id, voting_phase, choice, confidence, submitted_at) VALUES (?,?,?,?,?,?,?)', uid(), gc.id, user.id, 'final', b.choice, CONF.includes(b.confidence) ? b.confidence : null, iso());
  } catch { throw new HttpError(409, 'You already voted. Votes are final and anonymous.'); }
  return groupCaseView(user, gcId);
}

export function recordConclusion(user: any, gcId: string, conclusion: string) {
  const { gc, g } = loadGc(user, gcId);
  if (!facilitator(user, g, gc)) throw new HttpError(403, 'Only the facilitator can record the group conclusion.');
  needPhase(gc, 8, 8, 'Recording the conclusion');
  run('UPDATE group_cases SET conclusion = ? WHERE id = ?', text(conclusion, 2000), gc.id);
  return groupCaseView(user, gcId);
}

// ---------- view ----------
const tally = (rows: any[], key: string, labels: Record<string, string>) => Object.entries(labels).map(([id, label]) => ({ id, label, n: rows.filter(r => r[key] === id).length }));

export function groupCaseView(user: any, gcId: string) {
  const { gc, g, pool } = loadGc(user, gcId);
  const ms = members(g.id); const name = (id: string) => ms.find(m => m.id === id)?.name ?? 'Former member';
  const { c, sub, asset } = loadCase(user, gc.research_case_id);
  const imps = all('SELECT * FROM group_impressions WHERE group_case_id = ?', gc.id);
  const mineImp = imps.find(i => i.user_id === user.id);
  const props = all('SELECT * FROM group_proposals WHERE group_case_id = ? ORDER BY created_at', gc.id);
  const unlocked = all(`SELECT analysis_definition_id id FROM analysis_reports WHERE research_case_id = ? AND status = 'completed'`, c.id).map(r => r.id);
  const resv = all(`SELECT * FROM credit_reservations WHERE reference_type = 'group_pool' AND reference_id = ?`, pool.id);
  const contributions = ms.map(m => ({ name: m.name, you: m.id === user.id, reserved: resv.filter(r => r.user_id === m.id).reduce((s, r) => s + r.amount_reserved, 0), spent: resv.filter(r => r.user_id === m.id).reduce((s, r) => s + r.amount_spent, 0) })).filter(x => x.reserved);
  const votes = all('SELECT choice FROM group_votes WHERE group_case_id = ?', gc.id); // never select voter_id for display
  const myVote = one('SELECT choice, confidence FROM group_votes WHERE group_case_id = ? AND voter_id = ?', gc.id, user.id);
  const myCheck = one(`SELECT id, status, score FROM knowledge_checks WHERE research_case_id = ? AND user_id = ? AND context = 'analysis' ORDER BY created_at DESC LIMIT 1`, c.id, user.id);
  const checksDone = one(`SELECT COUNT(DISTINCT user_id) n FROM knowledge_checks WHERE research_case_id = ? AND context = 'analysis' AND status = 'completed'`, c.id).n;
  const posts = all('SELECT * FROM group_discussions WHERE group_case_id = ? ORDER BY created_at', gc.id)
    .map(p => ({ id: p.id, author: name(p.author_id), you: p.author_id === user.id, skeptic: p.author_id === gc.skeptic_user_id, category: p.discussion_category, categoryLabel: CATEGORIES[p.discussion_category], content: p.content, at: p.created_at }));
  const closed = gc.vote_status === 'closed';
  const view: any = {
    id: gc.id, groupId: g.id, groupName: g.name, caseId: c.id, phase: gc.phase, phases: PHASES, isFacilitator: facilitator(user, g, gc), isDemo: !!g.is_demo,
    skeptic: gc.skeptic_user_id ? { name: name(gc.skeptic_user_id), you: gc.skeptic_user_id === user.id } : null,
    members: ms.map(m => ({ name: m.name, simulated: !!m.is_simulated, you: m.id === user.id })),
    tiktok: { creator: sub.creator_name, transcript: sub.submitted_transcript || sub.extracted_transcript, caption: sub.caption, asset: asset.asset_name, ticker: asset.ticker, isDemo: !!asset.is_demo, sharedBy: name(gc.created_by) },
    impressions: { submitted: imps.length, total: ms.length, mine: mineImp ? { assessment: mineImp.assessment, confidence: mineImp.confidence, reason: mineImp.reason, unknowns: mineImp.unknowns } : null,
      aggregate: gc.phase > 2 ? tally(imps, 'assessment', IMPRESSIONS) : null, labels: IMPRESSIONS },
    board: [...new Set(props.map(p => p.module_id))].map(id => ({ id, name: analysisById(id)!.name, cost: one('SELECT credit_cost FROM analysis_definitions WHERE id = ?', id)?.credit_cost, unlocked: unlocked.includes(id),
      supporters: props.filter(p => p.module_id === id).map(p => ({ name: name(p.user_id), you: p.user_id === user.id, reason: p.reason })) })).sort((a, b) => b.supporters.length - a.supporters.length),
    pool: { id: pool.id, status: pool.status, allocated: pool.allocated_credits, spent: pool.spent_credits, remaining: pool.allocated_credits - pool.spent_credits, contributions,
      myBuckets: resv.filter(r => r.user_id === user.id).map(r => ({ bucket: r.bucket, reserved: r.amount_reserved, spent: r.amount_spent, status: r.status })) },
    jobs: all('SELECT id, status, stage, cost, modules, created_at FROM research_jobs WHERE pool_id = ? ORDER BY created_at DESC LIMIT 5', pool.id).map(j => ({ ...j, modules: JSON.parse(j.modules) })),
    unlocked: unlocked.map(id => ({ id, name: analysisById(id)!.name })),
    discussion: posts, categories: CATEGORIES,
    check: { mine: myCheck ?? null, completedMembers: checksDone },
    shares: all('SELECT * FROM group_shares WHERE group_case_id = ?', gc.id).map(s => ({ name: name(s.user_id), you: s.user_id === user.id, focus: s.shared_focus })),
    vote: { status: gc.vote_status, voted: votes.length, total: ms.length, mine: myVote ?? null, labels: VOTES, results: closed ? tally(votes, 'choice', VOTES) : null },
    conclusion: gc.conclusion,
  };
  if (gc.phase === 8) {
    const rep = unlocked.length ? reportView(user, c.id) : null;
    const byCat = (cat: string) => posts.filter(p => p.category === cat).map(p => ({ text: p.content, by: p.author }));
    view.report = {
      initial: tally(imps, 'assessment', IMPRESSIONS), final: tally(votes, 'choice', VOTES), creditsSpent: pool.spent_credits,
      released: pool.allocated_credits - pool.spent_credits, modules: rep?.modules.map((m: any) => m.name) ?? [],
      supporting: [...(rep?.bull ?? []).slice(0, 6), ...byCat('supports')], concerns: [...(rep?.bear ?? []).slice(0, 6), ...byCat('contradicts'), ...byCat('contradiction')],
      uncertainties: [...(rep?.missing ?? []).slice(0, 6), ...byCat('uncertainty'), ...byCat('change_mind')], verdict: rep?.verdict ?? null,
      limitations: ['Based only on the analyses the group unlocked', asset.is_demo ? 'Uses fictional demonstration data (NovaTech is not a real company)' : 'No verified financial data was available for this asset', 'Votes and impressions are opinions, not evidence', 'Not personalized financial advice'],
      minority: (() => { const t = tally(votes, 'choice', VOTES).filter(x => x.n); const min = t.length > 1 ? Math.min(...t.map(x => x.n)) : null; return min == null ? [] : t.filter(x => x.n === min).map(x => `${x.n} member${x.n > 1 ? 's' : ''} chose "${x.label}" — minority views are preserved, not overruled.`); })(),
      note: 'A change between first impressions and final votes is not automatic proof of a better decision. Judge the group by the quality of its evidence and reasoning.',
    };
  }
  return view;
}

// ---------- demo: simulated club members act when the presenter advances phases ----------
const SIM: Record<string, any> = {
  Emma: { imp: ['promising', 'confident', 'Revenue grew 50% and everyone is talking about it.', 'Whether the growth will continue.'], prop: ['claims', 'Check whether the 50% revenue claim is even accurate.'], vote: 'more_research',
    post4: ['interpretation', 'Revenue really did grow 50% — that part of the video checks out.'], post6: ['supports', 'Strong revenue growth and a growing market (+12% a year).'] },
  Daniel: { imp: ['concerns', 'somewhat', 'A 300% rise sounds unrealistic.', 'What the current price already assumes.'], prop: ['valuation', 'What would profits need to be to justify a 300% rise?'], vote: 'oppose',
    post4: ['contradiction', 'Net profit FELL 20% while revenue grew. The video never mentions that.'], post6: ['contradicts', 'P/E of 65 vs ~25 for peers — a lot of optimism is already priced in.'] },
  Sofia: { imp: ['insufficient', 'confident', 'We know nothing about profit, debt or valuation yet.', 'Debt, cash flow and how growth is funded.'], prop: ['debt', 'How is this growth funded? Debt can turn a slowdown into a crisis.'], vote: 'more_research',
    post4: ['question', 'Operating cash flow is negative — how long can they keep borrowing?'], post6: ['change_mind', 'Positive operating cash flow and stable margins would change my mind.'] },
};

export function simulateMembers(gcId: string, phase: number) {
  const gc = one('SELECT * FROM group_cases WHERE id = ?', gcId);
  const pool = one('SELECT * FROM group_research_pools WHERE group_case_id = ?', gcId);
  for (const m of members(gc.group_id).filter(x => x.is_simulated)) {
    const s = SIM[m.name]; if (!s) continue;
    const u = one('SELECT * FROM users WHERE id = ?', m.id);
    try {
      if (phase === 2) run('INSERT OR IGNORE INTO group_impressions (id, group_case_id, user_id, assessment, confidence, reason, unknowns, created_at) VALUES (?,?,?,?,?,?,?,?)', uid(), gc.id, u.id, ...s.imp, iso());
      if (phase === 3) {
        run('INSERT OR IGNORE INTO group_proposals (id, group_case_id, user_id, module_id, reason, created_at) VALUES (?,?,?,?,?,?)', uid(), gc.id, u.id, ...s.prop, iso());
        const base = `pool:${pool.id}:${u.id}:sim`;
        if (!one('SELECT 1 FROM credit_transactions WHERE idempotency_key LIKE ?', `${base}:%`)) tx(() => { reserve(u, 25, 'group_pool', pool.id, base); run('UPDATE group_research_pools SET allocated_credits = allocated_credits + 25 WHERE id = ?', pool.id); });
      }
      if (phase === 4 || phase === 6) { const [cat, content] = s[`post${phase}`]; run('INSERT INTO group_discussions (id, group_case_id, author_id, discussion_category, content, created_at) VALUES (?,?,?,?,?,?)', uid(), gc.id, u.id, cat, content, iso()); }
      if (phase === 7) run(`INSERT OR IGNORE INTO group_votes (id, group_case_id, voter_id, voting_phase, choice, confidence, submitted_at) VALUES (?,?,?,'final',?,?,?)`, uid(), gc.id, u.id, s.vote, 'somewhat', iso());
    } catch (e) { console.warn('simulated member action skipped:', (e as Error).message); }
  }
}
