// TikTok submissions, research cases, the analysis pipeline and report assembly.
import { readTikTok } from './tiktok.ts';
import { one, all, run, uid, iso, tx, nowFor, notify, flag, J } from './db.ts';
import { HttpError, reserve, spendReservations, settleReservations, walletView } from './credits.ts';
import { ANALYSES, BUNDLE_MODULES, DIMENSIONS, DIMENSION_LABELS, analysisById } from './content/catalog.ts';
import { SAMPLES, novaModule, textClaimsModule, textInfluencerModule, biasModule, SOURCES, M, NOVA, validateNova } from './content/novatech.ts';
import { preliminary } from './content/textAnalysis.ts';
import { extractTextFromImage, aiEnabled } from './ai.ts';

const STAGE_MS = Number(process.env.STAGE_MS ?? (process.env.VERCEL ? 150 : 650));
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const costOf = (id: string) => one('SELECT credit_cost FROM analysis_definitions WHERE id = ? AND active = 1', id)?.credit_cost;

// ---------- submissions ----------
export async function createSubmission(user: any, b: any) {
  const id = uid(); const now = iso(nowFor(user));
  const ins = (f: any) => run(`INSERT INTO tiktok_submissions (id, user_id, source_url, submitted_transcript, extracted_transcript, caption, creator_name, source_type, content_access_status, preliminary, is_demo, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, id, user.id, f.url ?? null, f.submitted ?? null, f.extracted ?? null, f.caption ?? null, f.creator ?? null, b.type, f.status, f.text ? JSON.stringify(preliminary(f.text)) : null, f.demo ? 1 : 0, now);
  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 5000) : '';
  switch (b.type) {
    case 'sample': {
      const s = (SAMPLES as any)[b.sampleId];
      if (!s) throw new HttpError(400, 'Unknown sample');
      ins({ submitted: s.transcript, caption: s.caption, creator: s.creator, status: 'demo', text: s.transcript, demo: true });
      const assetId = uid();
      run('INSERT INTO investment_assets (id, asset_type, asset_name, ticker, currency, is_demo, scenario_id) VALUES (?,?,?,?,?,1,?)', assetId, s.assetType, s.assetName, s.ticker, 'EUR', s.id);
      run('UPDATE tiktok_submissions SET identified_asset_id = ? WHERE id = ?', assetId, id);
      break;
    }
    case 'url': {
      let u: URL;
      try { u = new URL(String(b.url || '').trim()); } catch { throw new HttpError(400, 'That does not look like a valid link. Paste the full TikTok URL (https://www.tiktok.com/...).'); }
      if (u.protocol !== 'https:' || !/(^|\.)tiktok\.com$/i.test(u.hostname)) throw new HttpError(400, 'Only TikTok links (tiktok.com) are supported. You can also paste a transcript or type the claim.');
      // Only TikTok's own hosts are ever contacted (no arbitrary URL fetching => no SSRF).
      const v = flag('tiktok_oembed') ? await readTikTok(u.toString()) : null;
      const text = [v?.transcript, v?.caption].filter(Boolean).join('\n');
      ins({ url: u.toString(), caption: v?.caption ?? null, creator: v?.creator ?? null, extracted: v?.transcript ?? null,
        status: v?.transcript ? 'transcript_retrieved' : v?.caption ? 'caption_retrieved' : 'unavailable', text: text.length > 20 ? text : null });
      if (v) run('UPDATE tiktok_submissions SET video_meta = ? WHERE id = ?', JSON.stringify({ stats: v.stats, durationSec: v.durationSec, hashtags: v.hashtags, transcriptLang: v.transcriptLang, cover: v.cover }), id);
      break;
    }
    case 'transcript': case 'claim': {
      if (text.length < 15) throw new HttpError(400, 'Please enter at least one full sentence (15+ characters).');
      ins({ submitted: text, creator: b.creator ? String(b.creator).slice(0, 60) : null, status: 'user_provided', text });
      break;
    }
    case 'screenshot': {
      const data = String(b.imageBase64 || ''); const mt = String(b.mediaType || '');
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(mt)) throw new HttpError(400, 'Screenshots must be PNG, JPEG or WebP.');
      if (data.length * 0.75 > 5 * 1024 * 1024) throw new HttpError(413, 'Screenshot too large (max 5 MB).');
      let extracted: string | null = null;
      if (aiEnabled()) { try { extracted = await extractTextFromImage(data, mt); } catch { extracted = null; } }
      ins({ extracted, status: extracted ? 'ai_extracted' : 'unavailable', text: extracted && extracted.length > 15 ? extracted : null });
      break;
    }
    case 'video': {
      if (!b.permission) throw new HttpError(400, 'Please confirm you have permission to upload this video.');
      if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(String(b.mediaType))) throw new HttpError(400, 'Supported formats: MP4, MOV, WebM.');
      if (Number(b.size) > 50 * 1024 * 1024) throw new HttpError(413, 'Video too large (max 50 MB).');
      ins({ status: 'unavailable' }); // ponytail: no transcription service configured; we never fabricate a transcript
      break;
    }
    default: throw new HttpError(400, 'Unknown input type');
  }
  return submissionView(user, id);
}

export function addTranscript(user: any, id: string, text: string) {
  const s = one('SELECT * FROM tiktok_submissions WHERE id = ? AND user_id = ?', id, user.id);
  if (!s) throw new HttpError(404, 'Submission not found');
  text = String(text || '').trim().slice(0, 5000);
  if (text.length < 15) throw new HttpError(400, 'Please enter at least one full sentence.');
  run(`UPDATE tiktok_submissions SET submitted_transcript = ?, preliminary = ?, content_access_status = CASE WHEN content_access_status = 'unavailable' THEN 'user_provided' ELSE content_access_status END WHERE id = ?`,
    text, JSON.stringify(preliminary(text)), id);
  return submissionView(user, id);
}

/** Retry reading a TikTok link that failed the first time (TikTok sometimes blocks a request). */
export async function refetchSubmission(user: any, id: string) {
  const s = one('SELECT * FROM tiktok_submissions WHERE id = ? AND user_id = ?', id, user.id);
  if (!s) throw new HttpError(404, 'Submission not found');
  if (s.source_type !== 'url' || !s.source_url || s.preliminary) return submissionView(user, id);
  const v = await readTikTok(s.source_url);
  const text = [v?.transcript, v?.caption].filter(Boolean).join('\n');
  run(`UPDATE tiktok_submissions SET caption = ?, creator_name = ?, extracted_transcript = ?, content_access_status = ?, preliminary = ?, video_meta = ? WHERE id = ?`,
    v?.caption ?? null, v?.creator ?? null, v?.transcript ?? null, v?.transcript ? 'transcript_retrieved' : v?.caption ? 'caption_retrieved' : 'unavailable',
    text.length > 20 ? JSON.stringify(preliminary(text)) : null, v ? JSON.stringify({ stats: v.stats, durationSec: v.durationSec, hashtags: v.hashtags, transcriptLang: v.transcriptLang, cover: v.cover }) : null, id);
  return submissionView(user, id);
}

export function submissionView(user: any, id: string) {
  const s = one('SELECT * FROM tiktok_submissions WHERE id = ? AND user_id = ?', id, user.id);
  if (!s) throw new HttpError(404, 'Submission not found');
  const asset = s.identified_asset_id ? one('SELECT * FROM investment_assets WHERE id = ?', s.identified_asset_id) : null;
  const sample = asset?.scenario_id ? (SAMPLES as any)[asset.scenario_id] : null;
  const caseRow = one('SELECT id FROM research_cases WHERE submission_id = ?', id);
  return {
    id: s.id, type: s.source_type, url: s.source_url, caption: s.caption, creator: s.creator_name, accessStatus: s.content_access_status,
    providedText: s.submitted_transcript, extractedText: s.extracted_transcript, video: J(s.video_meta), isDemo: !!s.is_demo, preliminary: J(s.preliminary),
    needsText: !s.preliminary, sample: sample ? { id: sample.id, creatorNote: sample.creatorNote, views: sample.views, likes: sample.likes, posted: sample.posted } : null,
    asset: asset ? { id: asset.id, name: asset.asset_name, ticker: asset.ticker, type: asset.asset_type, isDemo: !!asset.is_demo } : null,
    caseId: caseRow?.id ?? null, aiConfigured: aiEnabled(),
  };
}

export function confirmAsset(user: any, id: string, b: any) {
  const s = one('SELECT * FROM tiktok_submissions WHERE id = ? AND user_id = ?', id, user.id);
  if (!s) throw new HttpError(404, 'Submission not found');
  if (!s.preliminary) throw new HttpError(400, 'Add a transcript or claim first.');
  const existing = one('SELECT id FROM research_cases WHERE submission_id = ?', id);
  if (existing) return { caseId: existing.id };
  let assetId = s.identified_asset_id;
  if (!assetId) {
    const name = String(b.assetName || '').trim().slice(0, 80); const type = ['stock', 'etf', 'crypto'].includes(b.assetType) ? b.assetType : null;
    if (!name || !type) throw new HttpError(400, 'Please confirm the investment name and type.');
    assetId = uid();
    run('INSERT INTO investment_assets (id, asset_type, asset_name, ticker, is_demo) VALUES (?,?,?,?,0)', assetId, type, name, b.ticker ? String(b.ticker).slice(0, 12).toUpperCase() : null);
    run('UPDATE tiktok_submissions SET identified_asset_id = ? WHERE id = ?', assetId, id);
  }
  const caseId = uid();
  run('INSERT INTO research_cases (id, user_id, group_id, submission_id, asset_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', caseId, user.id, null, id, assetId, 'selecting', iso(nowFor(user)), iso());
  return { caseId };
}

// ---------- case access & availability ----------
export function loadCase(user: any, caseId: string) {
  const c = one('SELECT * FROM research_cases WHERE id = ?', caseId);
  if (!c) throw new HttpError(404, 'Analysis not found');
  const member = c.group_id && one(`SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ? AND membership_status = 'active'`, c.group_id, user.id);
  if (c.user_id !== user.id && !member) throw new HttpError(403, 'You do not have access to this research.');
  const sub = one('SELECT * FROM tiktok_submissions WHERE id = ?', c.submission_id);
  const asset = one('SELECT * FROM investment_assets WHERE id = ?', c.asset_id);
  return { c, sub, asset };
}

function availability(def: any, asset: any) {
  if (!def.assetTypes.includes(asset.asset_type)) return { available: false, applicable: false, reason: `Not applicable to ${asset.asset_type === 'crypto' ? 'cryptocurrencies' : asset.asset_type.toUpperCase() + 's'}: company financial metrics do not describe this asset.` };
  if (def.source === 'financial' && asset.scenario_id !== 'novatech') return { available: false, applicable: true, reason: 'Financial data is currently unavailable: no financial data provider is configured in this build. Try the NovaTech demonstration scenario.' };
  return { available: true, applicable: true, reason: null };
}

const unlockedIds = (caseId: string) => all(`SELECT analysis_definition_id FROM analysis_reports WHERE research_case_id = ? AND status = 'completed'`, caseId).map(r => r.analysis_definition_id);

/** Server-side price for a selection: already-unlocked modules are free; the bundle is priced on what remains. */
export function priceSelection(caseId: string, selected: string[]) {
  const have = new Set(unlockedIds(caseId));
  const bundle = selected.includes('full') ? BUNDLE_MODULES.filter(m => !have.has(m)) : [];
  const singles = [...new Set(selected)].filter(m => m !== 'full' && !have.has(m) && !bundle.includes(m));
  const paidIncluded = BUNDLE_MODULES.filter(m => have.has(m)).reduce((s, m) => s + costOf(m), 0);
  const bundlePrice = bundle.length ? Math.max(0, Math.min(costOf('full') - paidIncluded, bundle.reduce((s, m) => s + costOf(m), 0))) : 0;
  return { cost: bundlePrice + singles.reduce((s, m) => s + costOf(m), 0), bundlePrice, modules: [...bundle, ...singles], alreadyUnlocked: [...have] };
}

function recommendations(asset: any, pre: any) {
  const recs: { id: string; reason: string }[] = [];
  if (asset.scenario_id === 'novatech') return [
    { id: 'financials', reason: 'The creator\'s main evidence is revenue growth. Company Financials checks whether profit grew too.' },
    { id: 'valuation', reason: 'A 300% prediction depends on what the current price already assumes. Valuation tests that.' },
    { id: 'risk', reason: 'The video mentions no downside at all. Risk Analysis covers what could go wrong.' },
  ];
  if (pre?.hasForecast || pre?.hasGuarantee) recs.push({ id: 'claims', reason: 'The content makes a prediction or guarantee. Claim Verification separates it from checkable facts.' });
  if (pre?.signals?.some((s: any) => ['urgency', 'popularity'].includes(s.type))) recs.push({ id: 'bias', reason: 'The content uses urgency or popularity. Bias Analysis shows how that pressure works.' });
  if (pre?.signals?.some((s: any) => s.type === 'disclosure')) recs.push({ id: 'influencer', reason: 'The content contains referral or sponsorship wording, a possible incentive.' });
  if (!recs.length) recs.push({ id: 'claims', reason: 'Start by separating facts from opinions and predictions.' });
  return recs.filter(r => availability(analysisById(r.id), asset).available);
}

export function caseView(user: any, caseId: string) {
  const { c, sub, asset } = loadCase(user, caseId);
  const have = unlockedIds(caseId);
  const pre = J(sub.preliminary);
  const analyses = ANALYSES.map(a => {
    const av = availability(a, asset); const cost = costOf(a.id);
    return { ...a, cost, ...av, unlocked: a.id === 'full' ? BUNDLE_MODULES.every(m => have.includes(m)) : have.includes(a.id), bundleRemaining: a.id === 'full' ? priceSelection(caseId, ['full']).bundlePrice : undefined };
  });
  const job = one(`SELECT id, status, stage FROM research_jobs WHERE case_id = ? ORDER BY created_at DESC LIMIT 1`, caseId);
  const check = one(`SELECT id, status FROM knowledge_checks WHERE research_case_id = ? AND user_id = ? AND context = 'analysis' ORDER BY created_at DESC LIMIT 1`, caseId, user.id);
  return {
    id: c.id, status: c.status, groupId: c.group_id, createdAt: c.created_at, submission: submissionView({ id: sub.user_id }, sub.id),
    asset: { id: asset.id, name: asset.asset_name, ticker: asset.ticker, type: asset.asset_type, isDemo: !!asset.is_demo, scenario: asset.scenario_id },
    preliminary: pre, analyses, recommended: recommendations(asset, pre), unlocked: have, latestJob: job ?? null, check: check ?? null, wallet: walletView(user),
  };
}

// ---------- the pipeline ----------
export const STAGES = [
  ['identifying', 'Identifying investment'], ['evidence', 'Checking available evidence'], ['collecting', 'Collecting financial information'],
  ['calculating', 'Calculating financial indicators'], ['explaining', 'Preparing explanations'], ['quiz', 'Creating your knowledge check'],
] as const;

export function startResearch(user: any, caseId: string, b: { modules: string[]; idempotencyKey: string; simulateFailure?: boolean }, pool?: { poolId: string }) {
  const { c, asset } = loadCase(user, caseId);
  if (!Array.isArray(b.modules) || !b.modules.length) throw new HttpError(400, 'Select at least one analysis.');
  if (!b.idempotencyKey) throw new HttpError(400, 'Missing idempotency key');
  const prior = one('SELECT * FROM research_jobs WHERE idempotency_key = ?', `${user.id}:${b.idempotencyKey}`);
  if (prior) return { jobId: prior.id, duplicate: true };
  for (const m of b.modules) {
    const def = analysisById(m);
    if (!def || costOf(m) == null) throw new HttpError(400, `Unknown analysis: ${m}`);
    const av = availability(def, asset);
    if (!av.available) throw new HttpError(422, `${def.name}: ${av.reason}`);
  }
  if (!pool && c.group_id && c.user_id !== user.id) throw new HttpError(403, 'Group research is funded from the Research Pool.');
  const price = priceSelection(caseId, b.modules);
  if (!price.modules.length) throw new HttpError(409, 'You already unlocked these analyses. Reopening them is free.');
  const jobId = uid();
  return tx(() => {
    run(`INSERT INTO research_jobs (id, case_id, user_id, modules, cost, status, stage, idempotency_key, funding, pool_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      jobId, caseId, user.id, JSON.stringify(price.modules), price.cost, 'reserved', 'identifying', `${user.id}:${b.idempotencyKey}`, pool ? 'pool' : 'personal', pool?.poolId ?? null, iso());
    if (pool) {
      const p = one('SELECT * FROM group_research_pools WHERE id = ?', pool.poolId);
      if (p.allocated_credits - p.spent_credits < price.cost) throw new HttpError(402, `The Research Pool is ${price.cost - (p.allocated_credits - p.spent_credits)} HC short for this selection.`, { shortfall: price.cost - (p.allocated_credits - p.spent_credits) });
      run('UPDATE group_research_pools SET spent_credits = spent_credits + ? WHERE id = ?', price.cost, pool.poolId);
    } else if (price.cost > 0) reserve(user, price.cost, 'research_job', jobId, `job:${jobId}`);
    run(`UPDATE research_cases SET status = 'researching', updated_at = ? WHERE id = ?`, iso(), caseId);
    queueMicrotask(() => pipeline(user, jobId, !!(b.simulateFailure && user.is_demo)));
    return { jobId, cost: price.cost, modules: price.modules };
  });
}

async function pipeline(user: any, jobId: string, fail: boolean) {
  const job = one('SELECT * FROM research_jobs WHERE id = ?', jobId);
  const { c, sub, asset } = loadCase(user, job.case_id);
  const modules: string[] = J(job.modules, []);
  const stage = (s: string) => run(`UPDATE research_jobs SET stage = ?, status = 'running' WHERE id = ?`, s, jobId);
  try {
    stage('identifying'); await sleep(STAGE_MS);
    if (!asset?.asset_name) throw new Error('Investment could not be identified');
    stage('evidence'); await sleep(STAGE_MS);
    const text = sub.submitted_transcript || sub.extracted_transcript || sub.caption || '';
    if (!text) throw new Error('No content to analyse');
    if (modules.some(m => analysisById(m)!.source === 'financial')) { stage('collecting'); await sleep(STAGE_MS); }
    stage('calculating'); await sleep(STAGE_MS);
    if (asset.scenario_id === 'novatech') validateNova();
    if (fail) throw new Error('Simulated failure (demo control): the analysis could not be generated.');
    stage('explaining'); await sleep(STAGE_MS);
    const reports = modules.map(m => {
      const r = asset.scenario_id === 'novatech' ? novaModule(m)
        : m === 'claims' ? textClaimsModule(text, asset.asset_name) : m === 'influencer' ? textInfluencerModule(text, sub.creator_name) : m === 'bias' ? biasModule(text) : null;
      if (!r || !r.title || !r.summary || !r.status || !Array.isArray(r.sources)) throw new Error(`Report for ${m} failed validation`);
      return { m, r };
    });
    stage('quiz'); await sleep(STAGE_MS);
    tx(() => {
      const now = iso(nowFor(user));
      const perModule = Math.floor(job.cost / modules.length); let rem = job.cost - perModule * modules.length;
      for (const { m, r } of reports) {
        const charged = perModule + (rem-- > 0 ? 1 : 0);
        run(`INSERT OR IGNORE INTO analysis_reports (id, research_case_id, analysis_definition_id, user_id, job_id, status, credits_charged, report_data, source_data_timestamp, generated_at, is_demo) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          uid(), c.id, m, user.id, jobId, 'completed', charged, JSON.stringify(r), asset.is_demo ? 'Synthetic demo dataset (static)' : 'Submitted content only', now, asset.is_demo ? 1 : 0);
      }
      if (job.funding === 'pool') spendReservations('group_pool', job.pool_id, job.cost);
      else { if (job.cost > 0) { spendReservations('research_job', jobId, job.cost); settleReservations('research_job', jobId); } }
      run(`UPDATE research_jobs SET status = 'completed', stage = 'done', finished_at = ? WHERE id = ?`, iso(), jobId);
      run(`UPDATE research_cases SET status = 'completed', updated_at = ? WHERE id = ?`, iso(), c.id);
      // a fresh check covering everything unlocked so far
      run(`DELETE FROM knowledge_checks WHERE research_case_id = ? AND context = 'analysis' AND status = 'pending'`, c.id);
      const who = job.funding === 'pool' ? all(`SELECT u.id FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.membership_status = 'active' AND u.is_simulated = 0`, c.group_id).map(r => r.id) : [user.id];
      for (const u of who) notify(u, 'report', job.funding === 'pool' ? 'Your group has completed an analysis' : 'Your research report is ready', `${asset.asset_name}: ${reports.map(x => x.r.title).join(', ')}. A free knowledge check is waiting.`, `/app/cases/${c.id}`);
    });
  } catch (e: any) {
    tx(() => {
      run(`UPDATE research_jobs SET status = 'failed', error = ?, finished_at = ? WHERE id = ?`, String(e.message || e).slice(0, 300), iso(), jobId);
      if (job.funding === 'pool') run('UPDATE group_research_pools SET spent_credits = spent_credits - ? WHERE id = ?', job.cost, job.pool_id);
      else if (job.cost > 0) settleReservations('research_job', jobId); // nothing spent -> everything released back
      const hasReports = one('SELECT 1 FROM analysis_reports WHERE research_case_id = ?', c.id);
      run(`UPDATE research_cases SET status = ? WHERE id = ?`, hasReports ? 'completed' : 'selecting', c.id);
      notify(user.id, 'report_failed', 'Your analysis could not be completed', `No credits were charged: ${job.cost} HC were released back to ${job.funding === 'pool' ? 'the Research Pool' : 'your wallet'}.`, `/app/cases/${c.id}/research`);
    });
  }
}

export function jobView(user: any, jobId: string) {
  const j = one('SELECT * FROM research_jobs WHERE id = ?', jobId);
  if (!j) throw new HttpError(404, 'Job not found');
  loadCase(user, j.case_id);
  return { id: j.id, caseId: j.case_id, status: j.status, stage: j.stage, error: j.error, cost: j.cost, modules: J(j.modules, []), stages: STAGES.filter(([id]) => id !== 'collecting' || J(j.modules, []).some((m: string) => analysisById(m)?.source === 'financial')).map(([id, label]) => ({ id, label })), funding: j.funding };
}

// ---------- report assembly ----------
const RANK: Record<string, number> = { concerns: 4, mixed: 3, insufficient: 2, favorable: 1 };
const STATUS_LABEL: Record<string, string> = { favorable: 'Favorable based on available evidence', mixed: 'Mixed', concerns: 'Significant concerns', insufficient: 'Insufficient information', not_assessed: 'Not assessed', not_applicable: 'Not applicable' };

export function reportView(user: any, caseId: string) {
  const { c, sub, asset } = loadCase(user, caseId);
  const rows = all(`SELECT * FROM analysis_reports WHERE research_case_id = ? AND status = 'completed' ORDER BY generated_at`, caseId);
  const modules = rows.map(r => ({ id: r.analysis_definition_id, name: analysisById(r.analysis_definition_id)!.name, credits: r.credits_charged, generatedAt: r.generated_at, dataTimestamp: r.source_data_timestamp, report: J(r.report_data) }));
  const ids = modules.map(m => m.id);
  const dims = DIMENSIONS.map(d => {
    const informed = modules.filter(m => m.report.status?.[d]);
    const anyApplicable = ANALYSES.some(a => a.dims.includes(d) && a.assetTypes.includes(asset.asset_type));
    const worst = informed.map(m => m.report.status[d]).sort((a: string, b: string) => RANK[b] - RANK[a])[0];
    const status = worst ?? (anyApplicable ? 'not_assessed' : 'not_applicable');
    return { id: d, label: DIMENSION_LABELS[d], status, statusLabel: STATUS_LABEL[status], informedBy: informed.map(m => m.name) };
  });
  const pre = J(sub.preliminary);
  const verdict = verdictFor(dims, ids, pre, asset);
  const pick = (k: string) => modules.flatMap(m => (m.report[k] || []).map((x: any) => typeof x === 'string' ? { text: x, module: m.name } : { ...x, module: m.name }));
  const srcIds = [...new Set(modules.flatMap(m => m.report.sources))] as string[];
  const sources = srcIds.map(id => id === 'video' ? { id, ...SOURCES.video, published: sub.source_type === 'sample' ? (SAMPLES as any)[asset.scenario_id]?.posted : 'Not available', retrieved: c.created_at, synthetic: !!asset.is_demo }
    : { id, ...SOURCES[id], retrieved: c.created_at, synthetic: true });
  const notAssessed = ANALYSES.filter(a => a.id !== 'full' && !ids.includes(a.id)).map(a => ({ id: a.id, name: a.name, ...availability(a, asset) }));
  const check = one(`SELECT id, status, score FROM knowledge_checks WHERE research_case_id = ? AND user_id = ? AND context = 'analysis' ORDER BY created_at DESC LIMIT 1`, caseId, user.id);
  const coveredByCheck = check && check.status === 'completed' ? J(one('SELECT related_report_ids FROM knowledge_checks WHERE id = ?', check.id).related_report_ids, []) : [];
  const newSinceCheck = ids.filter(id => !coveredByCheck.includes(id));
  return {
    id: c.id, groupId: c.group_id, createdAt: c.created_at, asset: { name: asset.asset_name, ticker: asset.ticker, type: asset.asset_type, isDemo: !!asset.is_demo, scenario: asset.scenario_id },
    submission: submissionView({ id: sub.user_id }, sub.id), preliminary: pre, modules, notAssessed, dims, verdict,
    summary: summaryFor(asset, ids, pre), bull: pick('bull'), bear: pick('bear'), missing: pick('missing'),
    takeaways: modules.map(m => ({ module: m.name, text: m.report.takeaway })), sources, creditsSpent: modules.reduce((s, m) => s + m.credits, 0),
    check: check ? { ...check, newModulesSinceCheck: newSinceCheck } : null,
    checkPreview: { questions: Math.min(8, Math.max(3, ids.length === 1 ? 3 : Math.min(8, ids.length + 2))), minutes: Math.max(2, Math.ceil(ids.length * 1.2)), topics: [...new Set(modules.flatMap(m => m.report.skillTags))] },
    exportAllowed: true,
  };
}

function verdictFor(dims: any[], ids: string[], pre: any, asset: any) {
  const st = Object.fromEntries(dims.map(d => [d.id, d.status]));
  const dataModules = ids.filter(id => analysisById(id)!.source === 'financial');
  const bigForecast = !!(pre?.hasForecast || pre?.hasGuarantee);
  const concerns = ['profitability', 'valuation', 'health', 'risk'].filter(k => st[k] === 'concerns');
  const reasons: string[] = [];
  let cat: 'A' | 'B' | 'C' | 'D' | 'E';
  if (!ids.length) { cat = 'E'; reasons.push('No research modules have been unlocked yet.'); }
  else if (!dataModules.length) {
    if (st.evidence === 'concerns' && bigForecast) { cat = 'D'; reasons.push('The content makes a prediction or guarantee without offering evidence.'); }
    else { cat = 'E'; reasons.push('Only content-based modules were run; no financial evidence was assessed.'); }
    if (asset.scenario_id !== 'novatech') reasons.push('No financial data source is configured for this asset, so the business itself has not been evaluated.');
  } else if (concerns.length && bigForecast) {
    cat = 'D'; reasons.push(`The TikTok claim includes a strong forecast, but the research you unlocked found significant concerns in: ${concerns.map(k => DIMENSION_LABELS[k].toLowerCase()).join(', ')}.`);
    if (asset.scenario_id === 'novatech') reasons.push(`A +300% move would require EPS of €${M.epsAt65.toFixed(2)} even at today's P/E of ${M.pe}, versus €${M.eps.toFixed(2)} today.`);
  } else if (concerns.length) { cat = 'C'; reasons.push(`Significant concerns in: ${concerns.map(k => DIMENSION_LABELS[k].toLowerCase()).join(', ')}.`); }
  else if (st.business === 'favorable' && ['mixed', 'not_assessed'].includes(st.valuation)) { cat = 'B'; reasons.push('Business characteristics look favorable, but valuation and risks need more research.'); }
  else if (dims.filter(d => d.status === 'not_assessed').length >= 3) { cat = 'E'; reasons.push('Too few relevant dimensions have been researched to support a conclusion.'); }
  else { cat = 'A'; reasons.push('Available evidence supports key elements of the thesis; risks and uncertainty remain.'); }
  const notAssessed = dims.filter(d => d.status === 'not_assessed').map(d => d.label);
  if (notAssessed.length && cat !== 'E') reasons.push(`Not yet researched: ${notAssessed.join(', ')}. These are not counted as positive.`);
  const TITLES = { A: 'Research thesis appears reasonably supported', B: 'Promising business, uncertain investment attractiveness', C: 'Significant financial concerns', D: 'Social media claim is poorly supported', E: 'Insufficient information' };
  return {
    category: cat, title: TITLES[cat], reasons,
    distinctions: [
      { label: 'Quality of the business', value: st.business === 'not_assessed' ? 'Not assessed' : STATUS_LABEL[st.business] },
      { label: 'Attractiveness of the current valuation', value: STATUS_LABEL[st.valuation] },
      { label: "Reliability of the influencer's claim", value: st.evidence === 'not_assessed' ? (bigForecast ? 'Not assessed (free check flagged a forecast)' : 'Not assessed') : STATUS_LABEL[st.evidence] },
      { label: 'Financial risk', value: STATUS_LABEL[st.risk === 'not_assessed' ? st.health : st.risk] },
      { label: 'Suitability for you personally', value: 'Not determined: HypeBudget does not give personal investment advice' },
    ],
  };
}

function summaryFor(asset: any, ids: string[], pre: any) {
  if (!ids.length) return 'No analyses unlocked yet. Choose research modules to build your report.';
  if (asset.scenario_id !== 'novatech') {
    return `You researched the content of this ${asset.asset_type === 'crypto' ? 'crypto' : asset.asset_type} recommendation about ${asset.asset_name}. ${pre?.hasForecast || pre?.hasGuarantee ? 'Its central claim is a prediction or guarantee that comes without evidence.' : 'It contains no strong forecast.'} Because no financial data provider is configured, the asset itself was not evaluated — this is a judgement about the claim, not about the investment.`;
  }
  const parts: string[] = [];
  if (ids.includes('financials')) parts.push(`NovaTech's revenue grew ${M.revGrowth}% but net profit fell ${-M.npChange}% and margins roughly halved`);
  if (ids.includes('valuation') || ids.includes('competitors')) parts.push(`the shares trade at a P/E of ${M.pe} versus a sector median of ${NOVA.sectorPE}`);
  if (ids.includes('debt') || ids.includes('cashflow')) parts.push(`debt rose ${M.debtGrowth}% while operating cash flow was −€${-NOVA.ocf[1]}M`);
  if (ids.includes('risk')) parts.push('several important risks (valuation, liquidity, customer concentration) reinforce each other');
  if (ids.includes('business') || ids.includes('industry')) parts.push('growth relies on a few large customers in a competitive industry');
  if (ids.includes('scenarios')) parts.push('even an optimistic hypothetical scenario stays below the price the claim implies');
  const supported = parts.length ? `The available evidence indicates that ${parts.join('; ')}.` : 'You researched the claim itself.';
  const claim = ids.some(id => analysisById(id)!.source === 'financial') || ids.includes('claims')
    ? ' The TikTok claim that the stock could rise 300% is not supported by the available evidence. This conclusion does not establish that the stock will necessarily decline.'
    : ' Further research is needed to evaluate the claim.';
  return supported + claim;
}

export function listCases(user: any) {
  return all(`SELECT rc.id, rc.status, rc.created_at, rc.group_id, a.asset_name, a.asset_type, a.is_demo, s.submitted_transcript, s.caption,
      (SELECT COALESCE(SUM(credits_charged),0) FROM analysis_reports r WHERE r.research_case_id = rc.id) AS credits,
      (SELECT GROUP_CONCAT(analysis_definition_id) FROM analysis_reports r WHERE r.research_case_id = rc.id) AS modules,
      (SELECT status FROM knowledge_checks k WHERE k.research_case_id = rc.id AND k.user_id = ? AND k.context = 'analysis' ORDER BY k.created_at DESC LIMIT 1) AS check_status
    FROM research_cases rc JOIN investment_assets a ON a.id = rc.asset_id JOIN tiktok_submissions s ON s.id = rc.submission_id
    WHERE rc.user_id = ? OR rc.group_id IN (SELECT group_id FROM group_members WHERE user_id = ? AND membership_status = 'active')
    ORDER BY rc.created_at DESC`, user.id, user.id, user.id).map(r => ({
    id: r.id, status: r.status, createdAt: r.created_at, group: !!r.group_id, asset: r.asset_name, assetType: r.asset_type, isDemo: !!r.is_demo,
    claim: (r.submitted_transcript || r.caption || '').slice(0, 160), credits: r.credits, modules: r.modules ? r.modules.split(',').map((m: string) => analysisById(m)?.name) : [],
    checkStatus: r.check_status ?? (r.modules ? 'not_started' : 'n/a'),
  }));
}
