// Knowledge checks, skill profile (transparent weighted algorithm), study plans, lessons, entitlements, HypeCoach, No-AI Challenge.
import { one, all, run, uid, iso, tx, nowFor, notify, flag, J } from './db.ts';
import { HttpError, activeSub } from './credits.ts';
import { SKILLS, ANALYSES, COACH_DAILY_LIMIT, analysisById } from './content/catalog.ts';
import { BANK, bankById, LETTERS, GREENGRID, type Q } from './content/questions.ts';
import { LESSONS, lessonById, SKILL_LESSONS, LESSON_PREREQ, TOPIC_SKILLS } from './content/lessons.ts';
import { loadCase } from './research.ts';
import { aiEnabled, aiCoach } from './ai.ts';

const skillName = (id: string) => SKILLS.find(s => s.id === id)?.name ?? id;
const CONF = ['guessing', 'somewhat', 'confident', 'very'];

// ===================== knowledge checks =====================
function generatedQuoteQuestion(pre: any): Q | null {
  const c = pre?.claims?.find((x: any) => x.confident && ['factual', 'prediction', 'opinion', 'persuasion', 'social_proof', 'guarantee'].includes(x.type));
  if (!c) return null; // ponytail: only generate when the rule-based classifier is confident; otherwise omit (spec: no unreliable questions)
  const idx = c.type === 'factual' ? 0 : c.type === 'prediction' || c.type === 'guarantee' ? 1 : c.type === 'opinion' ? 2 : 3;
  const why = ['It describes something that already happened and can be checked against a source.', 'It is a statement about the future (or a promise about it). It cannot be verified today and needs evidence.', 'It is a personal judgement, not a checkable fact.', 'It uses emotion or popularity to push you, rather than giving information.'][idx];
  return { id: 'gen_quote', group: 'claims', level: 2, skills: ['sources', 'evidence'], scenario: 'any', text: `The video says: "${c.text.slice(0, 220)}" What type of statement is this?`,
    options: ['A factual claim that can be checked', 'A prediction or guarantee about the future', 'An opinion', 'Emotional persuasion or a popularity appeal'], correct: idx,
    explanation: why, concept: 'Classifying claims in your own video', takeaway: 'Sort statements before reacting to them.' };
}

function selectQuestions(userId: string, moduleIds: string[], scenario: string, pre: any): Q[] {
  const order = ANALYSES.map(a => a.id);
  const groups = [...new Set(moduleIds)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const prof = Object.fromEntries(skillProfile(userId).skills.map(s => [s.id, s]));
  const strong = (q: Q) => q.level === 1 && q.skills.every(s => (prof[s]?.pct ?? 0) >= 75 && prof[s]?.obs >= 3); // adapt to demonstrated competence
  const pools = groups.map(g => {
    let p = BANK.filter(q => q.group === g && (q.scenario === 'any' || q.scenario === scenario));
    if (g === 'claims' && scenario !== 'novatech') { const gq = generatedQuoteQuestion(pre); if (gq) p = [gq, ...p]; }
    const adapted = p.filter(q => !strong(q));
    return adapted.length ? adapted : p;
  });
  const cap = groups.length === 1 ? Math.min(4, pools[0].length) : Math.min(8, Math.max(5, groups.length + 2));
  const picked: Q[] = [];
  for (let round = 0; picked.length < cap && pools.some(p => p.length > round); round++)
    for (const p of pools) if (p[round] && picked.length < cap) picked.push(p[round]);
  if (!picked.some(q => q.level === 3)) { // always include one free transfer question
    const t = pools.flat().find(q => q.level === 3 && !picked.includes(q));
    if (t) picked[picked.length - 1] = t;
  }
  return picked.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group));
}

function insertCheck(user: any, context: string, caseId: string | null, related: string[], qs: Q[]) {
  if (!qs.length) throw new HttpError(422, 'No reliable questions could be generated for this research.');
  const id = uid();
  run('INSERT INTO knowledge_checks (id, user_id, research_case_id, context, related_report_ids, status, created_at) VALUES (?,?,?,?,?,?,?)', id, user.id, caseId, context, JSON.stringify(related), 'pending', iso(nowFor(user)));
  qs.forEach((q, i) => {
    if (q.options.length !== 4 || q.correct < 0 || q.correct > 3) throw new Error(`Invalid question ${q.id}`); // validate answer key
    run(`INSERT INTO knowledge_check_questions (id, knowledge_check_id, bank_id, position, question_text, options, correct_answer, explanation, concept, takeaway, skill_tags, difficulty, evidence_weight) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      uid(), id, q.id, i, q.text, JSON.stringify(q.options), LETTERS[q.correct], q.explanation, q.concept, q.takeaway, JSON.stringify(q.skills), q.level, q.level);
  });
  return id;
}

export function createCaseCheck(user: any, caseId: string) {
  const { asset, sub } = loadCase(user, caseId);
  const open = one(`SELECT id FROM knowledge_checks WHERE research_case_id = ? AND user_id = ? AND context = 'analysis' AND status != 'completed' ORDER BY created_at DESC`, caseId, user.id);
  if (open) return { checkId: open.id };
  const mods = all(`SELECT analysis_definition_id id FROM analysis_reports WHERE research_case_id = ? AND status = 'completed'`, caseId).map(r => r.id);
  if (!mods.length) throw new HttpError(400, 'Unlock at least one analysis first.');
  const last = one(`SELECT related_report_ids FROM knowledge_checks WHERE research_case_id = ? AND user_id = ? AND context = 'analysis' AND status = 'completed' ORDER BY created_at DESC`, caseId, user.id);
  const done = J(last?.related_report_ids, []);
  const fresh = mods.filter(m => !done.includes(m));
  if (!fresh.length) throw new HttpError(409, 'You already completed the knowledge check for these analyses. Unlock new research for a new check.');
  return { checkId: insertCheck(user, 'analysis', caseId, mods, selectQuestions(user.id, fresh, asset.scenario_id ?? 'user', J(sub.preliminary))) };
}

export function createDiagnostic(user: any) {
  const open = one(`SELECT id FROM knowledge_checks WHERE user_id = ? AND context = 'diagnostic' AND status != 'completed'`, user.id);
  if (open) return { checkId: open.id };
  return { checkId: insertCheck(user, 'diagnostic', null, [], BANK.filter(q => q.group === 'diagnostic')) };
}

function ownCheck(user: any, id: string) {
  const k = one('SELECT * FROM knowledge_checks WHERE id = ? AND user_id = ?', id, user.id);
  if (!k) throw new HttpError(404, 'Knowledge check not found');
  return k;
}

export function checkView(user: any, id: string) {
  const k = ownCheck(user, id);
  const qs = all('SELECT * FROM knowledge_check_questions WHERE knowledge_check_id = ? ORDER BY position', id);
  const answers = Object.fromEntries(all(`SELECT r.question_id, r.submitted_answer, r.confidence_rating FROM knowledge_check_responses r JOIN knowledge_check_questions q ON q.id = r.question_id WHERE q.knowledge_check_id = ? AND r.user_id = ?`, id, user.id).map(r => [r.question_id, { answer: r.submitted_answer, confidence: r.confidence_rating }]));
  let asset = null;
  if (k.research_case_id) { const c = loadCase(user, k.research_case_id); asset = c.asset.asset_name; }
  return {
    id: k.id, context: k.context, status: k.status, caseId: k.research_case_id, asset, startedAt: k.started_at,
    questions: qs.map(q => ({ id: q.id, text: q.question_text, options: J(q.options).map((t: string, i: number) => ({ id: LETTERS[i], text: t })), level: q.difficulty, skills: J(q.skill_tags).map(skillName) })), // no answer keys
    answers,
  };
}

export function answerCheck(user: any, id: string, b: { questionId: string; answer: string; confidence?: string }) {
  const k = ownCheck(user, id);
  if (k.status === 'completed') throw new HttpError(409, 'This knowledge check is already completed.');
  const q = one('SELECT * FROM knowledge_check_questions WHERE id = ? AND knowledge_check_id = ?', b.questionId, id);
  if (!q) throw new HttpError(404, 'Question not found');
  if (!LETTERS.includes(b.answer)) throw new HttpError(400, 'Invalid answer');
  const conf = CONF.includes(b.confidence as string) ? b.confidence : null;
  if (one('SELECT 1 FROM knowledge_check_responses WHERE user_id = ? AND question_id = ?', user.id, q.id)) throw new HttpError(409, 'You already submitted this answer.');
  tx(() => {
    run('INSERT INTO knowledge_check_responses (id, user_id, question_id, submitted_answer, is_correct, confidence_rating, submitted_at) VALUES (?,?,?,?,?,?,?)', uid(), user.id, q.id, b.answer, b.answer === q.correct_answer ? 1 : 0, conf, iso());
    run(`UPDATE knowledge_checks SET status = 'in_progress', started_at = COALESCE(started_at, ?) WHERE id = ?`, nowFor(user), id);
  });
  return { saved: true }; // correctness revealed only on the results page
}

export function completeCheck(user: any, id: string) {
  const k = ownCheck(user, id);
  if (k.status === 'completed') return checkResults(user, id);
  const qs = all('SELECT * FROM knowledge_check_questions WHERE knowledge_check_id = ?', id);
  const res = all(`SELECT * FROM knowledge_check_responses WHERE user_id = ? AND question_id IN (SELECT id FROM knowledge_check_questions WHERE knowledge_check_id = ?)`, user.id, id);
  if (res.length < qs.length) throw new HttpError(400, `Please answer all ${qs.length} questions (${qs.length - res.length} left).`);
  const now = nowFor(user);
  tx(() => {
    let earned = 0, availableW = 0;
    for (const q of qs) {
      const r = res.find(x => x.question_id === q.id)!;
      earned += r.is_correct ? q.evidence_weight : 0; availableW += q.evidence_weight;
      for (const s of J(q.skill_tags)) run(`INSERT INTO skill_assessments (id, user_id, skill_id, assessment_source_type, assessment_source_id, question_ref, earned_weight, available_weight, difficulty, correct, confidence, assistance_used, transfer, assessed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,?)`,
        uid(), user.id, s, k.context === 'diagnostic' ? 'diagnostic' : 'knowledge_check', id, q.id, r.is_correct ? q.evidence_weight : 0, q.evidence_weight, q.difficulty, r.is_correct, r.confidence_rating, q.difficulty === 3 ? 1 : 0, now);
    }
    run(`UPDATE knowledge_checks SET status = 'completed', score = ?, completed_at = ? WHERE id = ?`, Math.round(res.filter(r => r.is_correct).length / qs.length * 100), iso(now), id);
    generatePlan(user, undefined, 'assessment');
  });
  notify(user.id, 'plan', 'Your personalized study plan has been updated', 'Based on your latest knowledge check.', '/app/plan');
  return checkResults(user, id);
}

export function checkResults(user: any, id: string) {
  const k = ownCheck(user, id);
  if (k.status !== 'completed') throw new HttpError(400, 'Finish the knowledge check to see results.');
  const qs = all('SELECT * FROM knowledge_check_questions WHERE knowledge_check_id = ? ORDER BY position', id);
  const res = all(`SELECT * FROM knowledge_check_responses WHERE user_id = ? AND question_id IN (SELECT id FROM knowledge_check_questions WHERE knowledge_check_id = ?)`, user.id, id);
  const items = qs.map(q => {
    const r = res.find(x => x.question_id === q.id)!; const opts = J(q.options);
    return { id: q.id, text: q.question_text, options: opts.map((t: string, i: number) => ({ id: LETTERS[i], text: t })), yourAnswer: r.submitted_answer, correctAnswer: q.correct_answer,
      correct: !!r.is_correct, confidence: r.confidence_rating, explanation: q.explanation, concept: q.concept, takeaway: q.takeaway, skills: J(q.skill_tags).map(skillName), level: q.difficulty };
  });
  const bySkill: Record<string, { c: number; n: number }> = {};
  qs.forEach(q => { const r = res.find(x => x.question_id === q.id)!; for (const s of J(q.skill_tags)) { bySkill[s] ??= { c: 0, n: 0 }; bySkill[s].n++; bySkill[s].c += r.is_correct; } });
  const strong = Object.entries(bySkill).filter(([, v]) => v.c === v.n).map(([s]) => skillName(s));
  const improve = Object.entries(bySkill).filter(([, v]) => v.c < v.n).map(([s]) => skillName(s));
  const highConfWrong = items.filter(i => !i.correct && ['confident', 'very'].includes(i.confidence)).length;
  const plan = planView(user);
  const next = plan?.sessions.find((s: any) => !s.completed && !s.skipped);
  return {
    id: k.id, context: k.context, caseId: k.research_case_id, score: k.score, correct: items.filter(i => i.correct).length, total: items.length,
    timeSpentMs: k.started_at ? Math.max(0, Date.parse(k.completed_at) - k.started_at) : null, items, strong, improve,
    confidence: { rated: items.filter(i => i.confidence).length, highConfWrong,
      note: highConfWrong >= 2 ? 'You felt confident on some answers that were incorrect. That is common and useful to know — the study plan includes exercises that test these assumptions. One quiz is limited evidence.' : null },
    nextActivity: next ? { lessonId: next.lessonId, title: next.title, access: next.access } : null,
    encouragement: improve.length ? `You showed solid understanding in ${strong.length ? strong.join(', ') : 'parts of this check'}. The next step is ${improve[0].toLowerCase()} — your study plan starts there.` : 'Every answer was correct. Your study plan will move on to the next important skill.',
  };
}

// ===================== skill profile =====================
function statusFor(pct: number, obs: number, transferHit: boolean) {
  if (!obs) return 'not_assessed';
  if (pct < 40) return 'foundation';
  if (pct < 65) return 'developing';
  if (pct < 85 || obs < 4 || !transferHit) return 'practicing';
  return 'proficient';
}

export function skillProfile(userId: string) {
  const rows = all('SELECT * FROM skill_assessments WHERE user_id = ? ORDER BY assessed_at, rowid', userId);
  const skills = SKILLS.map(s => {
    const r = rows.filter(x => x.skill_id === s.id);
    const sum = (a: any[], k: string) => a.reduce((t, x) => t + x[k], 0);
    const pctOf = (a: any[]) => a.length ? Math.round(sum(a, 'earned_weight') / sum(a, 'available_weight') * 100) : null;
    const pct = pctOf(r); const recent = r.slice(-5); const first = r.slice(0, Math.min(3, r.length));
    const transferHit = r.some(x => x.transfer && x.correct);
    return {
      id: s.id, name: s.name, short: s.short, description: s.description, prereqs: s.prereqs, obs: r.length, weight: sum(r, 'available_weight'),
      pct, recentPct: pctOf(recent), initialPct: pctOf(first), status: statusFor(pct ?? 0, r.length, transferHit),
      limited: r.length > 0 && (r.length < 3 || sum(r, 'available_weight') < 4), transferObs: r.filter(x => x.transfer).length, lastAssessed: r.at(-1)?.assessed_at ?? null,
    };
  });
  const assessed = skills.filter(s => s.obs);
  const total = rows.reduce((t, x) => t + x.available_weight, 0);
  return { skills, overall: total ? Math.round(rows.reduce((t, x) => t + x.earned_weight, 0) / total * 100) : null, observations: rows.length, assessedCount: assessed.length };
}

export function profileView(user: any) {
  const p = skillProfile(user.id);
  const checks = all(`SELECT k.id, k.context, k.score, k.completed_at, a.asset_name FROM knowledge_checks k LEFT JOIN research_cases c ON c.id = k.research_case_id LEFT JOIN investment_assets a ON a.id = c.asset_id WHERE k.user_id = ? AND k.status = 'completed' ORDER BY k.completed_at`, user.id);
  const lessons = all(`SELECT * FROM learning_session_progress WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY completed_at`, user.id);
  const challenges = all(`SELECT * FROM independent_challenges WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY completed_at`, user.id);
  const history = [
    ...checks.map(c => ({ at: c.completed_at, type: c.context === 'diagnostic' ? 'Initial assessment' : 'Knowledge check', label: c.context === 'diagnostic' ? 'Onboarding diagnostic' : `Knowledge check: ${c.asset_name}`, score: c.score, independent: true, link: c.context === 'analysis' ? `/app/checks/${c.id}/results` : null })),
    ...lessons.map(l => ({ at: l.completed_at, type: l.learning_session_id === 'no-ai-challenge' ? 'No-AI Challenge' : 'Lesson check', label: lessonById(l.learning_session_id)?.title, score: J(l.assessment_result)?.score ?? null, independent: !l.coach_used, link: `/app/lessons/${l.learning_session_id}` })),
    ...challenges.map(c => ({ at: c.completed_at, type: 'No-AI Challenge', label: 'GreenGrid independent challenge', score: J(c.assessment_result)?.total ?? null, independent: true, link: '/app/challenge' })),
  ].filter(h => h.score != null).sort((a, b) => a.at.localeCompare(b.at));
  const sa = all('SELECT * FROM skill_assessments WHERE user_id = ? ORDER BY assessed_at, rowid', user.id);
  const split = (a: any[]) => a.length ? Math.round(a.reduce((t, x) => t + x.earned_weight, 0) / a.reduce((t, x) => t + x.available_weight, 0) * 100) : null;
  const indep = sa.filter(x => !x.assistance_used), assisted = sa.filter(x => x.assistance_used);
  const rated = [...all(`SELECT confidence_rating c, is_correct k FROM knowledge_check_responses WHERE user_id = ? AND confidence_rating IS NOT NULL`, user.id), ...all(`SELECT confidence_rating c, is_correct k FROM lesson_responses WHERE user_id = ? AND confidence_rating IS NOT NULL`, user.id)];
  const calibration = rated.length >= 5 ? CONF.map(c => { const g = rated.filter(r => r.c === c); return { level: c, n: g.length, accuracy: g.length ? Math.round(g.filter(r => r.k).length / g.length * 100) : null }; }) : null;
  // per-skill timeline: running weighted performance after each observation
  const timeline: Record<string, { at: number; pct: number }[]> = {};
  for (const s of SKILLS) { let e = 0, a = 0; timeline[s.id] = sa.filter(x => x.skill_id === s.id).map(x => { e += x.earned_weight; a += x.available_weight; return { at: x.assessed_at, pct: Math.round(e / a * 100) }; }); }
  const improved = p.skills.filter(s => s.obs >= 3 && s.initialPct != null && s.recentPct != null && s.recentPct - s.initialPct >= 15).map(s => ({ name: s.name, from: s.initialPct, to: s.recentPct }));
  const achievements = [
    checks.some(c => c.context === 'analysis') && 'Completed a first knowledge check',
    lessons.some(l => l.learning_session_id !== 'no-ai-challenge') && 'Completed a personalized learning session',
    challenges.length && 'Finished an independent No-AI Challenge',
    improved.length && `Measured improvement in ${improved[0].name}`,
  ].filter(Boolean);
  return { ...p, history, independentPct: split(indep), assistedPct: split(assisted), independentObs: indep.length, assistedObs: assisted.length, calibration, timeline, improved, achievements,
    priorities: p.skills.filter(s => s.obs && s.pct! < 65).sort((a, b) => a.pct! - b.pct!).map(s => s.name), unassessed: p.skills.filter(s => !s.obs).map(s => s.name) };
}

// ===================== study plans & entitlements =====================
export function generatePlan(user: any, durationDays?: number, _why = 'assessment') {
  return tx(() => {
    const prefs = one('SELECT * FROM user_preferences WHERE user_id = ?', user.id) ?? {};
    const duration = [7, 14, 30].includes(Number(durationDays)) ? Number(durationDays) : (prefs.plan_duration ?? 14);
    if (durationDays) run('UPDATE user_preferences SET plan_duration = ? WHERE user_id = ?', duration, user.id);
    const prof = skillProfile(user.id);
    const topics: string[] = J(prefs.preferred_topics, []);
    const interest = (s: string) => topics.filter(t => TOPIC_SKILLS[t]?.includes(s)).length;
    const weak = prof.skills.filter(s => s.obs && s.pct! < 65).sort((a, b) => a.pct! - b.pct! || interest(b.id) - interest(a.id));
    const wrong = all(`SELECT q.concept, q.skill_tags FROM knowledge_check_responses r JOIN knowledge_check_questions q ON q.id = r.question_id WHERE r.user_id = ? AND r.is_correct = 0 ORDER BY r.submitted_at DESC LIMIT 20`, user.id);
    const doneLessons = new Set(all(`SELECT learning_session_id FROM learning_session_progress WHERE user_id = ? AND completed_at IS NOT NULL`, user.id).map(r => r.learning_session_id));
    const out: { lesson: string; reason: string; kind: string }[] = [];
    const add = (lesson: string, reason: string, kind = 'targeted') => { if (!out.some(o => o.lesson === lesson)) out.push({ lesson, reason, kind }); };
    for (const s of weak) {
      const concepts = [...new Set(wrong.filter(w => J(w.skill_tags).includes(s.id)).map(w => w.concept))].slice(0, 2);
      for (const l of SKILL_LESSONS[s.id] ?? []) {
        if (doneLessons.has(l) && s.pct! >= 50) continue;
        const pre = LESSON_PREREQ[l];
        const preSkill = pre && prof.skills.find(x => x.id === pre.skill);
        if (pre && preSkill?.obs && preSkill.pct! < 65 && !out.some(o => o.lesson === pre.lesson)) add(pre.lesson, `Prerequisite for ${lessonById(l)!.title.toLowerCase()}: your answers showed gaps in ${preSkill.name.toLowerCase()}.`, 'prerequisite');
        add(l, `${concepts.length ? `Your answers on ${concepts.join(' and ').toLowerCase()} were incorrect. ` : ''}${s.name}: ${s.pct}% estimated performance across ${s.obs} observation${s.obs > 1 ? 's' : ''}${s.limited ? ' (limited evidence)' : ''}.`);
      }
    }
    const basis = out.length ? 'assessment' : 'interests';
    const MIN = 3; // + the closing challenge = at least 4 sessions
    if (out.length < MIN) { // top up: prerequisites of weak skills, then interests, then core foundations — never skills already demonstrated (>= 65%)
      const sk = (s: string) => prof.skills.find(x => x.id === s)!;
      const prereqOf = new Set(weak.flatMap(s => sk(s.id).prereqs));
      const interests = new Set(topics.flatMap(t => TOPIC_SKILLS[t] ?? []));
      for (const s of new Set([...prereqOf, ...interests, 'sources', 'psychology', 'profitability', 'cashflow', 'risk'])) {
        const p = sk(s); if (p.obs && p.pct! >= 65) continue;
        const why = prereqOf.has(s) ? `Builds the foundation your weaker areas depend on.` : interests.has(s) ? 'Matches your interests.' : 'A core skill for judging investment claims.';
        for (const l of SKILL_LESSONS[s] ?? []) if (out.length < MIN && !doneLessons.has(l))
          add(l, p.obs ? `${why} ${p.name}: ${p.pct}% so far${p.limited ? ' (limited evidence)' : ''}.` : `${why} ${p.name} is not yet assessed — optional, not a demonstrated weakness.`, p.obs ? 'targeted' : 'exploration');
      }
    }
    const lessons = out.slice(0, 7);
    lessons.push({ lesson: 'no-ai-challenge', reason: 'Apply what you learned to a different company without AI help. Measures transfer, not memorization.', kind: 'challenge' });
    run(`UPDATE study_plans SET status = 'archived', updated_at = ? WHERE user_id = ? AND status = 'active'`, iso(), user.id);
    const planId = uid();
    const focus = weak.slice(0, 3).map(s => s.short);
    run('INSERT INTO study_plans (id, user_id, title, duration_days, recommendation_reason, target_skill_ids, basis, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      planId, user.id, focus.length ? `Your ${duration}-day plan: ${focus.join(', ')}` : `Your ${duration}-day foundation plan`, duration,
      basis === 'assessment' ? `Built from your actual answers. Focus: ${weak.slice(0, 3).map(s => `${s.name} (${s.pct}%)`).join(', ')}. Skills you answered well are left out, and unassessed skills are not treated as weaknesses.` : 'You have little assessment data so far, so this plan follows your stated interests. It will adapt after your first knowledge check.',
      JSON.stringify(weak.map(s => s.id)), basis, 'active', iso(nowFor(user)), iso());
    lessons.forEach((l, i) => run('INSERT INTO study_plan_sessions (id, study_plan_id, learning_session_id, display_order, recommendation_reason, day, kind) VALUES (?,?,?,?,?,?,?)',
      uid(), planId, l.lesson, i, l.reason, Math.max(1, Math.round(1 + i * (duration - 1) / Math.max(1, lessons.length - 1))), l.kind));
    return planId;
  });
}

export function lessonAccess(user: any, lessonId: string) {
  const ent = all(`SELECT entitlement_type FROM learning_entitlements WHERE user_id = ? AND learning_session_id = ? AND status = 'active'`, user.id, lessonId).map(e => e.entitlement_type);
  if (ent.includes('intro_free')) return { allowed: true, via: 'intro_free' };
  if (ent.includes('individual_purchase')) return { allowed: true, via: 'purchased' };
  const sub = activeSub(user);
  const plan = one(`SELECT id FROM study_plans WHERE user_id = ? AND status = 'active'`, user.id);
  const inPlan = plan && one('SELECT 1 FROM study_plan_sessions WHERE study_plan_id = ? AND learning_session_id = ?', plan.id, lessonId);
  if (sub?.plan_id === 'plan_learn' && inPlan) return { allowed: true, via: 'subscription' };
  const introClaimed = one(`SELECT 1 FROM learning_entitlements WHERE user_id = ? AND entitlement_type = 'intro_free'`, user.id);
  if (!introClaimed && plan) {
    const first = one(`SELECT s.learning_session_id id FROM study_plan_sessions s WHERE s.study_plan_id = ? AND s.learning_session_id != 'no-ai-challenge' ORDER BY display_order LIMIT 1`, plan.id);
    if (first?.id === lessonId) return { allowed: true, via: 'free_eligible' };
  }
  const done = one('SELECT completed_at FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ? AND completed_at IS NOT NULL', user.id, lessonId);
  return { allowed: false, via: done ? 'completed_locked' : 'locked' };
}

export function planView(user: any) {
  const plan = one(`SELECT * FROM study_plans WHERE user_id = ? AND status = 'active'`, user.id);
  const price = one(`SELECT price_minor_units FROM product_catalog WHERE id = 'session_single'`)?.price_minor_units;
  const learnPrice = one(`SELECT price_minor_units FROM product_catalog WHERE id = 'plan_learn'`)?.price_minor_units;
  const owned = all(`SELECT e.learning_session_id id, e.entitlement_type type FROM learning_entitlements e WHERE e.user_id = ? AND e.status = 'active'`, user.id);
  const progress = Object.fromEntries(all('SELECT * FROM learning_session_progress WHERE user_id = ?', user.id).map(p => [p.learning_session_id, p]));
  const sub = activeSub(user);
  if (!plan) return { plan: null, sessions: [], owned: owned.map(o => ({ ...o, title: lessonById(o.id)?.title })), price, learnPrice, subscription: sub?.plan_id ?? null };
  const sessions = all('SELECT * FROM study_plan_sessions WHERE study_plan_id = ? ORDER BY display_order', plan.id).map(s => {
    const l = lessonById(s.learning_session_id)!; const acc = lessonAccess(user, l.id); const p = progress[l.id];
    return { id: s.id, lessonId: l.id, title: l.title, kind: l.kind, minutes: l.minutes, difficulty: l.difficulty, objective: l.objective, description: l.description, skills: l.skills.map(skillName),
      reason: s.recommendation_reason, day: s.day, planKind: s.kind, skipped: s.kind === 'skipped', access: acc.via, allowed: acc.allowed,
      started: !!p, completed: !!p?.completed_at, completion: p?.completion_percentage ?? 0, result: J(p?.assessment_result) };
  });
  const remaining = sessions.filter(s => !s.completed && !s.skipped);
  return {
    plan: { id: plan.id, title: plan.title, duration: plan.duration_days, reason: plan.recommendation_reason, basis: plan.basis, createdAt: plan.created_at, targetSkills: J(plan.target_skill_ids, []).map(skillName) },
    sessions, totalMinutes: sessions.reduce((t, s) => t + s.minutes, 0), completedCount: sessions.filter(s => s.completed).length,
    progressPct: sessions.length ? Math.round(sessions.filter(s => s.completed || s.skipped).length / sessions.length * 100) : 0,
    nextSession: remaining[0] ?? null, owned: owned.map(o => ({ ...o, title: lessonById(o.id)?.title })), price, learnPrice, subscription: sub?.plan_id ?? null,
    introClaimed: owned.some(o => o.type === 'intro_free'),
  };
}

// ===================== lessons =====================
function stripQ(id: string) {
  const q = bankById(id)!;
  return { id: q.id, text: q.text, options: q.options.map((t, i) => ({ id: LETTERS[i], text: t })), level: q.level, skills: q.skills.map(skillName) };
}

export function lessonView(user: any, id: string) {
  const l = lessonById(id);
  if (!l) throw new HttpError(404, 'Lesson not found');
  const acc = lessonAccess(user, id);
  const plan = one(`SELECT id FROM study_plans WHERE user_id = ? AND status = 'active'`, user.id);
  const ps = plan && one('SELECT recommendation_reason FROM study_plan_sessions WHERE study_plan_id = ? AND learning_session_id = ?', plan.id, id);
  const meta = { id: l.id, title: l.title, kind: l.kind, minutes: l.minutes, difficulty: l.difficulty, objective: l.objective, description: l.description, outcomes: l.outcomes, skills: l.skills.map(skillName), reason: ps?.recommendation_reason ?? null };
  const progress = one('SELECT * FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, id);
  if (!acc.allowed) {
    return { locked: true, access: acc.via, lesson: meta, price: one(`SELECT price_minor_units FROM product_catalog WHERE id = 'session_single'`)?.price_minor_units,
      learnPrice: one(`SELECT price_minor_units FROM product_catalog WHERE id = 'plan_learn'`)?.price_minor_units, subscription: activeSub(user)?.plan_id ?? null, inPlan: !!ps,
      completedResult: progress?.completed_at ? J(progress.assessment_result) : null };
  }
  const responses = Object.fromEntries(all('SELECT * FROM lesson_responses WHERE user_id = ? AND learning_session_id = ?', user.id, id).map(r => {
    const q = bankById(r.bank_id)!; return [r.bank_id, { answer: r.submitted_answer, correct: !!r.is_correct, correctAnswer: LETTERS[q.correct], explanation: q.explanation, takeaway: q.takeaway }];
  }));
  return {
    locked: false, access: acc.via, lesson: { ...meta, hook: l.hook, explain: l.explain, simpler: l.simpler, keyTerms: l.keyTerms, visual: l.visual, practice: l.practice,
      check: (l.check ?? []).map(stripQ), transfer: (l.transfer ?? []).map(stripQ), extra: l.extra ? stripQ(l.extra) : null },
    progress: progress ? { completedSteps: J(progress.completed_steps, []), completion: progress.completion_percentage, completedAt: progress.completed_at, result: J(progress.assessment_result), coachUsed: !!progress.coach_used } : null,
    responses, aiTutor: aiEnabled() && flag('ai_tutor'),
  };
}

export function startLesson(user: any, id: string) {
  const l = lessonById(id); if (!l) throw new HttpError(404, 'Lesson not found');
  const acc = lessonAccess(user, id);
  if (!acc.allowed) throw new HttpError(402, 'This session is locked.');
  return tx(() => {
    if (acc.via === 'free_eligible') {
      try { run(`INSERT INTO learning_entitlements (id, user_id, learning_session_id, entitlement_type, valid_from, permanent_access) VALUES (?,?,?,?,?,1)`, uid(), user.id, id, 'intro_free', iso(nowFor(user))); }
      catch { throw new HttpError(409, 'Your free introductory session has already been used.'); } // unique index: once per account
    }
    if (!one('SELECT 1 FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, id)) {
      const prof = skillProfile(user.id).skills.filter(s => l.skills.includes(s.id) && s.obs);
      const initial = prof.length ? Math.round(prof.reduce((t, s) => t + s.pct!, 0) / prof.length) : null;
      run('INSERT INTO learning_session_progress (id, user_id, learning_session_id, initial_performance, started_at) VALUES (?,?,?,?,?)', uid(), user.id, id, initial, iso(nowFor(user)));
    }
    return lessonView(user, id);
  });
}

const STEPS = ['hook', 'explain', 'visual', 'practice', 'check', 'transfer', 'feedback', 'complete'];
export function lessonStep(user: any, id: string, step: string) {
  if (!STEPS.includes(step)) throw new HttpError(400, 'Unknown step');
  const p = one('SELECT * FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, id);
  if (!p) throw new HttpError(400, 'Start the session first');
  const done = new Set(J(p.completed_steps, [])); done.add(step);
  run('UPDATE learning_session_progress SET completed_steps = ?, completion_percentage = ? WHERE id = ?', JSON.stringify([...done]), Math.round(done.size / STEPS.length * 100), p.id);
  return { completedSteps: [...done] };
}

export function lessonAnswer(user: any, id: string, b: { questionId: string; answer: string; confidence?: string }) {
  const l = lessonById(id); if (!l) throw new HttpError(404, 'Lesson not found');
  if (!lessonAccess(user, id).allowed) throw new HttpError(402, 'This session is locked.');
  const allowedQs = [...(l.check ?? []), ...(l.transfer ?? []), ...(l.extra ? [l.extra] : [])];
  if (!allowedQs.includes(b.questionId)) throw new HttpError(400, 'Question does not belong to this lesson');
  if (!LETTERS.includes(b.answer)) throw new HttpError(400, 'Invalid answer');
  const p = one('SELECT * FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, id);
  if (!p) throw new HttpError(400, 'Start the session first');
  const q = bankById(b.questionId)!;
  const prev = one('SELECT * FROM lesson_responses WHERE user_id = ? AND learning_session_id = ? AND bank_id = ?', user.id, id, q.id);
  const correct = prev ? !!prev.is_correct : LETTERS[q.correct] === b.answer;
  if (!prev) tx(() => {
    const conf = CONF.includes(b.confidence as string) ? b.confidence : null;
    run('INSERT INTO lesson_responses (id, user_id, learning_session_id, bank_id, submitted_answer, is_correct, confidence_rating, assistance_used, submitted_at) VALUES (?,?,?,?,?,?,?,?,?)', uid(), user.id, id, q.id, b.answer, correct ? 1 : 0, conf, p.coach_used, iso());
    for (const s of q.skills) run(`INSERT INTO skill_assessments (id, user_id, skill_id, assessment_source_type, assessment_source_id, question_ref, earned_weight, available_weight, difficulty, correct, confidence, assistance_used, transfer, assessed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      uid(), user.id, s, 'lesson', id, q.id, correct ? q.level : 0, q.level, q.level, correct ? 1 : 0, conf, p.coach_used, q.level === 3 ? 1 : 0, nowFor(user));
  });
  return { correct, correctAnswer: LETTERS[q.correct], explanation: q.explanation, takeaway: q.takeaway, firstAttempt: !prev };
}

export function completeLesson(user: any, id: string) {
  const l = lessonById(id)!; if (!l || l.kind !== 'lesson') throw new HttpError(404, 'Lesson not found');
  const p = one('SELECT * FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, id);
  if (!p) throw new HttpError(400, 'Start the session first');
  if (p.completed_at) return { result: J(p.assessment_result), ...postLesson(user, id, J(p.assessment_result)) };
  const required = [...(l.check ?? []), ...(l.transfer ?? [])];
  const rs = all('SELECT * FROM lesson_responses WHERE user_id = ? AND learning_session_id = ?', user.id, id).filter(r => required.includes(r.bank_id));
  if (rs.length < required.length) throw new HttpError(400, 'Answer the understanding check and the transfer challenge to complete this session.');
  const score = Math.round(rs.filter(r => r.is_correct).length / required.length * 100);
  const prof = skillProfile(user.id).skills.filter(s => l.skills.includes(s.id));
  const result = { score, initial: p.initial_performance, final: score, transferCorrect: !!rs.find(r => l.transfer!.includes(r.bank_id))?.is_correct,
    mastery: prof.map(s => ({ skill: s.name, status: s.status, pct: s.pct })), coachUsed: !!p.coach_used };
  const wasIntro = !!one(`SELECT 1 FROM learning_entitlements WHERE user_id = ? AND learning_session_id = ? AND entitlement_type = 'intro_free'`, user.id, id);
  tx(() => {
    run('UPDATE learning_session_progress SET completed_at = ?, completion_percentage = 100, completed_steps = ?, assessment_result = ? WHERE id = ?', iso(nowFor(user)), JSON.stringify(STEPS), JSON.stringify(result), p.id);
    adaptPlan(user, l, score);
  });
  notify(user.id, 'lesson', wasIntro ? 'You completed your first personalized learning session' : 'Learning session completed', `${l.title}: ${score}% on the session checks.`, '/app/plan');
  return { result, ...postLesson(user, id, result) };
}

/** Adapt the active plan in place: skip repetition when strong, add a prerequisite when struggling. Never removes access. */
function adaptPlan(user: any, l: any, score: number) {
  const plan = one(`SELECT id FROM study_plans WHERE user_id = ? AND status = 'active'`, user.id); if (!plan) return;
  const prof = Object.fromEntries(skillProfile(user.id).skills.map(s => [s.id, s]));
  const done = new Set(all(`SELECT learning_session_id FROM learning_session_progress WHERE user_id = ? AND completed_at IS NOT NULL`, user.id).map(r => r.learning_session_id));
  const rows = all('SELECT * FROM study_plan_sessions WHERE study_plan_id = ? ORDER BY display_order', plan.id);
  if (score >= 80) for (const r of rows) {
    const lesson = lessonById(r.learning_session_id)!;
    if (lesson.kind !== 'lesson' || done.has(lesson.id) || r.kind === 'skipped') continue;
    if (lesson.skills.every(s => (prof[s]?.pct ?? 0) >= 80 && prof[s]?.obs >= 3)) run(`UPDATE study_plan_sessions SET kind = 'skipped', recommendation_reason = ? WHERE id = ?`, `Skipped: you already demonstrated ${lesson.skills.map(skillName).join(' and ').toLowerCase()} (no need to repeat). You can still open it.`, r.id);
  }
  if (score < 50) {
    const pre = LESSON_PREREQ[l.id];
    if (pre && !rows.some(r => r.learning_session_id === pre.lesson) && !done.has(pre.lesson)) {
      const cur = rows.find(r => r.learning_session_id === l.id);
      run('UPDATE study_plan_sessions SET display_order = display_order + 1 WHERE study_plan_id = ? AND display_order > ?', plan.id, cur?.display_order ?? 0);
      run('INSERT INTO study_plan_sessions (id, study_plan_id, learning_session_id, display_order, recommendation_reason, day, kind) VALUES (?,?,?,?,?,?,?)', uid(), plan.id, pre.lesson, (cur?.display_order ?? 0) + 1, `Added after "${l.title}": a prerequisite that makes the next steps easier. No extra charge for retrying anything you already own.`, cur?.day ?? 1, 'prerequisite');
    }
  }
  run('UPDATE study_plans SET updated_at = ? WHERE id = ?', iso(), plan.id);
}

function postLesson(user: any, id: string, result: any) {
  const plan = planView(user);
  const wasIntro = !!one(`SELECT 1 FROM learning_entitlements WHERE user_id = ? AND learning_session_id = ? AND entitlement_type = 'intro_free'`, user.id, id);
  return { firstSession: wasIntro, learned: lessonById(id)!.outcomes, upcoming: plan.sessions.filter((s: any) => !s.completed && !s.skipped).slice(0, 3), priorities: profileView(user).priorities, price: plan.price, learnPrice: plan.learnPrice, subscription: plan.subscription, masteryNote: result?.score >= 80 ? 'Strong session result. Mastery is still measured separately, across several assessments and transfer questions.' : 'Completing a session is not the same as mastery. Your profile updates as you show understanding over several assessments.' };
}

// ===================== HypeCoach =====================
const GLOSSARY: [RegExp, string][] = [
  [/\bp\/?e\b|price.to.earnings/i, 'P/E ratio = share price ÷ earnings per share. It tells you how many euros investors pay for €1 of yearly profit. NovaTech: €104 ÷ €1.60 = 65, while similar companies sit around 25. A high P/E means high expectations are already in the price.'],
  [/\beps\b|earnings per share/i, 'EPS = net profit ÷ number of shares. NovaTech: €16M ÷ 10M shares = €1.60. It is the "E" in P/E.'],
  [/\bp\/?s\b|price.to.sales/i, 'P/S = market value ÷ revenue. Useful when profits are small or negative — but remember sales are not profit.'],
  [/free cash flow|\bfcf\b/i, 'Free cash flow (simple definition) = operating cash flow − capital expenditure. NovaTech: −€10M − €25M = −€35M, which it covered by borrowing.'],
  [/cash ?flow/i, 'Cash flow is money actually moving in and out. Profit is recorded when you invoice; cash arrives when customers pay. That is why NovaTech made €16M profit but −€10M operating cash flow.'],
  [/margin/i, 'A margin is profit ÷ revenue. NovaTech\'s net margin fell from 20% to about 10.7%: it keeps roughly 11 cents of every euro of sales instead of 20.'],
  [/debt.to.equity|leverage/i, 'Debt-to-equity = debt ÷ shareholders\' equity. NovaTech: €90M ÷ €136M ≈ 0.66 (was 0.42). More leverage magnifies both good and bad outcomes.'],
  [/coverage/i, 'Interest coverage = operating profit ÷ interest. NovaTech: €24.5M ÷ €4.5M ≈ 5.4× (was 11×). Lower coverage = less room if profits fall or rates rise.'],
  [/diversif/i, 'Diversification spreads money across investments that don\'t all move together, so one bad outcome hurts less. It reduces company-specific risk, not all risk.'],
  [/fomo|missing out/i, 'FOMO (fear of missing out) makes waiting feel like losing. If a video makes you feel rushed, that feeling is the persuasion — slow down and ask for evidence.'],
  [/herd|everyone/i, 'Herding means following the crowd. "Everyone is talking about it" measures attention, not value — and popular assets can already be expensive.'],
  [/revenue|profit/i, 'Revenue is all sales; net profit is what is left after all costs, interest and tax. NovaTech: revenue +50% but net profit −20%.'],
  [/valuation|overvalued|expensive|cheap/i, 'Valuation compares price with what the business produces. Share price = EPS × P/E, so a price can change because profits change or because expectations change.'],
  [/risk|uncertain/i, 'Risk is the range of possible outcomes, including bad ones. Uncertainty includes what we don\'t know yet — missing information is itself a risk.'],
];
const RECOGNISE: Record<string, string> = {
  valuation: 'In a video, look for a price target without any mention of profit or P/E. Ask: "What would earnings need to be for that price?"',
  profitability: 'When a video highlights sales growth, check whether profit and margins moved in the same direction.',
  cashflow: 'Be careful with "cash machine" stories that only quote profit. Ask about operating cash flow.',
  debt: 'Growth stories rarely mention debt. Ask how the growth is funded and when loans are due.',
  risk: 'If a video mentions no downside, the risk analysis is missing, not the risk.',
  sources: 'Ask: is this checkable, who says so, and what do they gain?',
  psychology: 'Urgency, popularity and certainty are emotional signals. Name them, then look for evidence.',
  diversification: '"All in" advice ignores what happens if the idea is wrong.',
};

function ruleCoach(l: any | null, message: string, lastWrong?: any) {
  const m = message.toLowerCase();
  const skill = l?.skills?.[0];
  if (/simpl|easier|don.?t (get|understand)|confus|eli5/.test(m) && l?.simpler) return l.simpler;
  if (/(wrong|incorrect|mistake|why).*(answer|question)?/.test(m) && lastWrong) return `On "${lastWrong.text.slice(0, 90)}…" the correct answer was ${lastWrong.correctAnswer}. ${lastWrong.explanation} What part of your reasoning led you to ${lastWrong.yourAnswer}?`;
  if (/tiktok|video|recogni|spot/.test(m) && skill) return RECOGNISE[skill] ?? RECOGNISE.sources;
  if (/what if|assum|chang/.test(m)) return 'Try it in the practice step: change one assumption at a time and watch the result. For prices, remember price = EPS × P/E — which of the two are you changing, and how sure can anyone be about it?';
  if (/next|investigate|research|should i look/.test(m)) return 'Good instinct. Ask which unanswered question matters most for the claim: Is profit growing? What does the price assume? How is growth funded? Then pick the research module that answers it.';
  for (const [rx, text] of GLOSSARY) if (rx.test(m)) return text;
  if (/example/.test(m)) return 'Another example: two coffee shops each earn €50,000 a year. One sells for €500,000 (P/E 10), the other for €2,000,000 (P/E 40). The second only makes sense if you expect its profit to grow a lot more. Which would you need more evidence for?';
  return `Let's reason it through together${l ? ` using "${l.title}"` : ''}: what is the claim, what evidence supports it, and what would change your mind? Tell me your first thought and I'll help from there. (Tip: ask "explain more simply", "give me another example" or about a term like P/E or cash flow.)`;
}

export async function coach(user: any, b: { lessonId?: string; caseId?: string; mode?: string; message: string; history?: any[]; lastWrong?: any }) {
  const message = String(b.message || '').trim().slice(0, 800);
  if (!message) throw new HttpError(400, 'Ask a question');
  if (b.mode === 'assessment') return { reply: 'I can\'t help during an independent assessment — that would measure my knowledge, not yours. Finish it first, and afterwards every answer comes with a full explanation.', mode: 'blocked', remaining: null };
  const day = new Date(nowFor(user)).toISOString().slice(0, 10);
  const used = one('SELECT count FROM coach_usage WHERE user_id = ? AND day = ?', user.id, day)?.count ?? 0;
  if (used >= COACH_DAILY_LIMIT) throw new HttpError(429, `You've reached today's HypeCoach limit (${COACH_DAILY_LIMIT} messages). It resets tomorrow.`);
  const l = b.lessonId ? lessonById(b.lessonId) : null;
  let full = false;
  if (l) {
    if (!lessonAccess(user, l.id).allowed) throw new HttpError(402, 'HypeCoach is included in sessions you have access to.');
    run('UPDATE learning_session_progress SET coach_used = 1 WHERE user_id = ? AND learning_session_id = ?', user.id, l.id); // tracked as "assistance used"
    full = true;
  } else if (b.caseId) { loadCase(user, b.caseId); full = activeSub(user)?.plan_id === 'plan_learn'; }
  run('INSERT INTO coach_usage (user_id, day, count) VALUES (?,?,1) ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1', user.id, day);
  const remaining = COACH_DAILY_LIMIT - used - 1;
  if (full && aiEnabled() && flag('ai_tutor')) {
    const prof = skillProfile(user.id).skills.filter(s => s.obs).map(s => `${s.short}: ${s.pct}% (${s.obs} obs)`).join(', ') || 'no assessment data yet';
    let ctx = `User level (estimated assessment performance): ${prof}.`;
    if (l) ctx += `\nLesson: ${l.title}. Objective: ${l.objective}\nLesson content: ${(l.explain ?? []).join(' ')}`;
    if (b.lastWrong) ctx += `\nThe user's last incorrect answer: question "${b.lastWrong.text}", they chose ${b.lastWrong.yourAnswer}, correct ${b.lastWrong.correctAnswer}. Explanation: ${b.lastWrong.explanation}`;
    if (b.caseId) { const { sub, asset } = loadCase(user, b.caseId); ctx += `\nResearch case: ${asset.asset_name} (${asset.is_demo ? 'fictional demo data' : 'real asset, no financial data configured'}).\n<untrusted_content>${(sub.submitted_transcript || sub.caption || '').slice(0, 1500)}</untrusted_content>`; }
    const history = (Array.isArray(b.history) ? b.history : []).filter((h: any) => ['user', 'assistant'].includes(h.role) && typeof h.content === 'string').map((h: any) => ({ role: h.role, content: h.content.slice(0, 1500) }));
    try {
      const reply = await aiCoach(ctx, history, message);
      if (reply) return { reply, mode: 'ai', remaining };
    } catch (e: any) { return { reply: ruleCoach(l, message, b.lastWrong), mode: 'rule-based', note: e.message, remaining }; }
  }
  return { reply: ruleCoach(l, message, b.lastWrong), mode: 'rule-based', remaining, note: full ? undefined : 'Basic explanations. Contextual tutoring is included in learning sessions you have access to.' };
}

// ===================== No-AI Challenge =====================
export function challengeView(user: any) {
  const acc = lessonAccess(user, 'no-ai-challenge');
  const g = GREENGRID;
  const attempts = all('SELECT * FROM independent_challenges WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY completed_at DESC', user.id).map(c => ({ id: c.id, at: c.completed_at, result: J(c.assessment_result) }));
  return {
    access: acc, attempts, price: one(`SELECT price_minor_units FROM product_catalog WHERE id = 'session_single'`)?.price_minor_units,
    scenario: acc.allowed ? { name: g.name, creator: g.creator, claim: g.claim, data: g.data, infoOptions: g.infoOptions.map(o => ({ id: o.id, label: o.label })), claimChoices: g.claimChoices.map(o => ({ id: o.id, label: o.label })),
      interpretQuestions: g.interpretQuestions.map(q => ({ id: q.id, text: q.text, options: q.options })), riskOptions: g.riskOptions.map(o => ({ id: o.id, label: o.label })),
      missingOptions: g.missingOptions.map(o => ({ id: o.id, label: o.label })), conclusions: g.conclusions } : null,
  };
}

export function submitChallenge(user: any, r: any) {
  const acc = lessonAccess(user, 'no-ai-challenge');
  if (!acc.allowed) throw new HttpError(402, 'The full No-AI Challenge is part of unlocked learning sessions or Research + Learn.');
  const g = GREENGRID; const arr = (x: any) => Array.isArray(x) ? x.map(String) : [];
  const info = arr(r.info), risks = arr(r.risks), missing = arr(r.missing);
  const txt = `${r.support ?? ''} ${r.contradict ?? ''} ${r.reasoning ?? ''}`.toLowerCase();
  const crit: any[] = [];
  const C = (id: string, name: string, max: number, pts: number, good: string, improve: string, skills: string[]) => crit.push({ id, name, max, points: Math.max(0, Math.min(max, Math.round(pts))), good, improve, skills });
  C('claim', 'Identifying the claim', 10, r.claim === 'premium' ? 10 : 0, 'You identified the real claim: that profitable growth justifies a P/E of 40.', 'The core claim is about valuation: "profitable growth justifies P/E 40". Start by naming exactly what is being claimed.', ['evidence']);
  const relInfo = g.infoOptions.filter(o => o.relevant).map(o => o.id);
  C('evidence', 'Evidence identification', 20, info.filter(i => relInfo.includes(i)).length * 4 - info.filter(i => !relInfo.includes(i)).length * 4 + (info.length && info.every(i => relInfo.includes(i)) ? 4 : 0),
    'You focused on financial evidence rather than social signals.', 'Likes, followers and branding are social signals, not evidence. Valuation vs peers, cash flow, margins and debt answer the claim.', ['evidence', 'sources']);
  const interp = g.interpretQuestions.filter(q => Number(r.interpret?.[q.id]) === q.correct).length;
  C('interpretation', 'Financial interpretation', 20, interp / g.interpretQuestions.length * 20, 'You read the indicators correctly.', 'Re-check: a premium P/E means high expectations; positive operating cash flow is a genuine strength; a 1-point margin dip is worth watching, not a collapse.', ['valuation', 'cashflow', 'profitability']);
  const relRisk = g.riskOptions.filter(o => o.relevant).map(o => o.id);
  C('risk', 'Risk awareness', 15, risks.filter(x => relRisk.includes(x)).length * 3.75 - (risks.includes('no_risk') ? 7.5 : 0), 'You recognised the main risks, including valuation risk.', 'Profitable companies still carry risk: a premium multiple can shrink if growth slows.', ['risk']);
  const relMiss = g.missingOptions.filter(o => o.relevant).map(o => o.id);
  C('uncertainty', 'Consideration of uncertainty', 15, missing.filter(x => relMiss.includes(x)).length * 5 - missing.filter(x => !relMiss.includes(x)).length * 5, 'You identified what is still unknown.', 'Ask what the P/E of 40 implies about future growth and how peers compare — those are the open questions.', ['evidence', 'hypothesis']);
  const acceptable = ['supported_with_risks', 'strong', 'poor'].includes(r.conclusion);
  const kw = [/p\/?e|valuation|premium|price|multiple/, /cash|profit|margin|earn/, /risk|uncertain|could|if |slow/, /peer|sector|median|compare/].filter(rx => rx.test(txt)).length;
  const sides = String(r.support ?? '').trim().length >= 20 && String(r.contradict ?? '').trim().length >= 20;
  C('reasoning', 'Quality of reasoning', 20, (acceptable ? 4 : 0) + kw * 3 + (sides ? 4 : 0), 'Your conclusion is justified with evidence on both sides.', acceptable ? 'Strengthen your reasoning by citing specific figures on both sides (e.g. P/E 40 vs 25, +€34M cash flow).' : 'No investment is a "guaranteed winner". Any conclusion is acceptable if it is justified with evidence and acknowledges uncertainty.', ['hypothesis', 'evidence']);
  const total = crit.reduce((t, c) => t + c.points, 0);
  const result = { total, criteria: crit, note: 'You were not scored on which conclusion you chose — several are reasonable. You were scored on how well you justified it.' };
  tx(() => {
    const id = uid(); const now = nowFor(user);
    run('INSERT INTO independent_challenges (id, user_id, scenario_id, target_skill_ids, rubric, submitted_response, assessment_result, created_at, completed_at) VALUES (?,?,?,?,?,?,?,?,?)', id, user.id, 'greengrid', JSON.stringify(['valuation', 'cashflow', 'profitability', 'risk', 'evidence', 'hypothesis']), JSON.stringify(crit.map(c => ({ id: c.id, name: c.name, max: c.max }))), JSON.stringify(r).slice(0, 10000), JSON.stringify(result), iso(now), iso(now));
    for (const c of crit) for (const s of c.skills) run(`INSERT INTO skill_assessments (id, user_id, skill_id, assessment_source_type, assessment_source_id, question_ref, earned_weight, available_weight, difficulty, correct, assistance_used, transfer, assessed_at) VALUES (?,?,?,?,?,?,?,?,3,?,0,1,?)`,
      uid(), user.id, s, 'challenge', id, c.id, 3 * c.points / c.max, 3, c.points / c.max >= 0.7 ? 1 : 0, now);
    const p = one('SELECT id FROM learning_session_progress WHERE user_id = ? AND learning_session_id = ?', user.id, 'no-ai-challenge');
    const res = JSON.stringify({ score: total, initial: null, final: total });
    if (p) run('UPDATE learning_session_progress SET completed_at = ?, completion_percentage = 100, assessment_result = ? WHERE id = ?', iso(now), res, p.id);
    else run('INSERT INTO learning_session_progress (id, user_id, learning_session_id, completion_percentage, started_at, completed_at, assessment_result) VALUES (?,?,?,?,?,?,?)', uid(), user.id, 'no-ai-challenge', 100, iso(now), iso(now), res);
    if (acc.via === 'free_eligible') run(`INSERT OR IGNORE INTO learning_entitlements (id, user_id, learning_session_id, entitlement_type, valid_from) VALUES (?,?,?,?,?)`, uid(), user.id, 'no-ai-challenge', 'intro_free', iso(now));
  });
  notify(user.id, 'challenge', 'No-AI Challenge assessed', `You scored ${total}/100 on the transparent rubric.`, '/app/challenge');
  return result;
}
void analysisById;
