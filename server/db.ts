// SQLite database (built into Node 24, no extra install). One file: data/hypebudget.db
// ponytail: SQLite instead of Supabase/Postgres so the hackathon demo runs offline with zero setup.
// The schema maps 1:1 to the spec's entities; moving to Postgres means porting this DDL.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ANALYSES, PRODUCTS } from './content/catalog.ts';

// ponytail: on Vercel only /tmp is writable, so data lives per server instance and resets on cold starts. Hosted DB if it must persist.
const file = process.env.DB_FILE || (process.env.VERCEL ? '/tmp/hypebudget.db' : 'data/hypebudget.db');
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
export const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT NOT NULL, password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'user', is_demo INTEGER NOT NULL DEFAULT 0, is_simulated INTEGER NOT NULL DEFAULT 0,
  avatar_url TEXT, experience_level TEXT, onboarding_completed INTEGER NOT NULL DEFAULT 0,
  preferred_currency TEXT NOT NULL DEFAULT 'EUR', email_verified INTEGER NOT NULL DEFAULT 0,
  clock_offset_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, learning_goals TEXT DEFAULT '[]', preferred_topics TEXT DEFAULT '[]',
  preferred_session_length INTEGER DEFAULT 10, plan_duration INTEGER DEFAULT 14, theme TEXT DEFAULT 'dark',
  notification_settings TEXT DEFAULT '{}', accessibility_preferences TEXT DEFAULT '{}');
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS credit_wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  free_balance INTEGER NOT NULL DEFAULT 0 CHECK (free_balance >= 0),
  purchased_balance INTEGER NOT NULL DEFAULT 0 CHECK (purchased_balance >= 0),
  subscription_balance INTEGER NOT NULL DEFAULT 0 CHECK (subscription_balance >= 0),
  reserved_balance INTEGER NOT NULL DEFAULT 0 CHECK (reserved_balance >= 0),
  next_free_refill_at INTEGER NOT NULL, current_subscription_period_end INTEGER, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS credit_transactions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, transaction_type TEXT NOT NULL,
  credit_bucket TEXT NOT NULL, amount INTEGER NOT NULL, balance_before INTEGER NOT NULL, balance_after INTEGER NOT NULL,
  reference_id TEXT, idempotency_key TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'completed', note TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS tx_user ON credit_transactions(user_id, created_at);
CREATE TABLE IF NOT EXISTS credit_reservations (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, reference_type TEXT NOT NULL, reference_id TEXT NOT NULL,
  bucket TEXT NOT NULL, amount_reserved INTEGER NOT NULL CHECK (amount_reserved > 0), amount_spent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'reserved', bucket_period_marker INTEGER, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS res_ref ON credit_reservations(reference_type, reference_id);

CREATE TABLE IF NOT EXISTS product_catalog (
  id TEXT PRIMARY KEY, product_type TEXT NOT NULL, name TEXT NOT NULL, description TEXT, price_minor_units INTEGER NOT NULL CHECK (price_minor_units >= 0),
  currency TEXT NOT NULL DEFAULT 'EUR', credit_quantity INTEGER NOT NULL DEFAULT 0, billing_interval TEXT, payment_provider_price_id TEXT, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS analysis_definitions (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, analysis_type TEXT NOT NULL, description TEXT, credit_cost INTEGER NOT NULL CHECK (credit_cost >= 0),
  supported_asset_types TEXT NOT NULL, learning_objectives TEXT, skill_tags TEXT, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, plan_id TEXT NOT NULL, provider_customer_id TEXT, provider_subscription_id TEXT,
  status TEXT NOT NULL, billing_period_start INTEGER NOT NULL, billing_period_end INTEGER NOT NULL, cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, product_id TEXT NOT NULL, amount_minor_units INTEGER NOT NULL,
  currency TEXT NOT NULL, provider_payment_id TEXT UNIQUE, payment_status TEXT NOT NULL, checkout_idempotency_key TEXT UNIQUE, metadata TEXT DEFAULT '{}',
  created_at TEXT NOT NULL, completed_at TEXT);
CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY, provider_event_id TEXT NOT NULL UNIQUE, event_type TEXT NOT NULL, purchase_id TEXT, processing_status TEXT NOT NULL, detail TEXT, processed_at TEXT);

CREATE TABLE IF NOT EXISTS investment_assets (
  id TEXT PRIMARY KEY, asset_type TEXT NOT NULL, asset_name TEXT NOT NULL, ticker TEXT, exchange TEXT, external_identifier TEXT,
  currency TEXT, is_demo INTEGER NOT NULL DEFAULT 0, scenario_id TEXT);
CREATE TABLE IF NOT EXISTS tiktok_submissions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, source_url TEXT, submitted_transcript TEXT, extracted_transcript TEXT,
  caption TEXT, creator_name TEXT, source_type TEXT NOT NULL, content_access_status TEXT NOT NULL, identified_asset_id TEXT, preliminary TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS research_cases (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, group_id TEXT, submission_id TEXT NOT NULL REFERENCES tiktok_submissions(id) ON DELETE CASCADE,
  asset_id TEXT REFERENCES investment_assets(id), status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS research_jobs (
  id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES research_cases(id) ON DELETE CASCADE, user_id TEXT NOT NULL, modules TEXT NOT NULL, cost INTEGER NOT NULL,
  status TEXT NOT NULL, stage TEXT, error TEXT, idempotency_key TEXT NOT NULL UNIQUE, funding TEXT NOT NULL DEFAULT 'personal', pool_id TEXT,
  created_at TEXT NOT NULL, finished_at TEXT);
CREATE TABLE IF NOT EXISTS analysis_reports (
  id TEXT PRIMARY KEY, research_case_id TEXT NOT NULL REFERENCES research_cases(id) ON DELETE CASCADE, analysis_definition_id TEXT NOT NULL, user_id TEXT NOT NULL,
  job_id TEXT, status TEXT NOT NULL, credits_charged INTEGER NOT NULL, report_data TEXT NOT NULL, source_data_timestamp TEXT, generated_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0, UNIQUE(research_case_id, analysis_definition_id));

CREATE TABLE IF NOT EXISTS knowledge_checks (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, research_case_id TEXT, context TEXT NOT NULL,
  related_report_ids TEXT DEFAULT '[]', status TEXT NOT NULL, score REAL, started_at INTEGER, created_at TEXT NOT NULL, completed_at TEXT);
CREATE TABLE IF NOT EXISTS knowledge_check_questions (
  id TEXT PRIMARY KEY, knowledge_check_id TEXT NOT NULL REFERENCES knowledge_checks(id) ON DELETE CASCADE, bank_id TEXT, position INTEGER NOT NULL,
  question_text TEXT NOT NULL, question_type TEXT NOT NULL DEFAULT 'single_choice', options TEXT NOT NULL, correct_answer TEXT NOT NULL,
  explanation TEXT NOT NULL, concept TEXT, takeaway TEXT, skill_tags TEXT NOT NULL, difficulty INTEGER NOT NULL, evidence_weight INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS knowledge_check_responses (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, question_id TEXT NOT NULL REFERENCES knowledge_check_questions(id) ON DELETE CASCADE,
  submitted_answer TEXT NOT NULL, is_correct INTEGER, confidence_rating TEXT, assistance_used INTEGER NOT NULL DEFAULT 0, submitted_at TEXT NOT NULL,
  UNIQUE(user_id, question_id));
CREATE TABLE IF NOT EXISTS skill_assessments (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, skill_id TEXT NOT NULL, assessment_source_type TEXT NOT NULL,
  assessment_source_id TEXT, question_ref TEXT, earned_weight REAL NOT NULL, available_weight REAL NOT NULL, difficulty INTEGER NOT NULL,
  correct INTEGER NOT NULL, confidence TEXT, assistance_used INTEGER NOT NULL DEFAULT 0, transfer INTEGER NOT NULL DEFAULT 0, assessed_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sa_user ON skill_assessments(user_id, skill_id, assessed_at);

CREATE TABLE IF NOT EXISTS study_plans (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, duration_days INTEGER NOT NULL,
  recommendation_reason TEXT, target_skill_ids TEXT, basis TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS study_plan_sessions (
  id TEXT PRIMARY KEY, study_plan_id TEXT NOT NULL REFERENCES study_plans(id) ON DELETE CASCADE, learning_session_id TEXT NOT NULL,
  display_order INTEGER NOT NULL, recommendation_reason TEXT, day INTEGER, kind TEXT DEFAULT 'targeted');
CREATE TABLE IF NOT EXISTS learning_entitlements (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, learning_session_id TEXT NOT NULL, entitlement_type TEXT NOT NULL,
  purchase_id TEXT, subscription_id TEXT, valid_from TEXT NOT NULL, valid_until TEXT, permanent_access INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'active',
  UNIQUE(user_id, learning_session_id, entitlement_type));
CREATE UNIQUE INDEX IF NOT EXISTS one_intro_per_user ON learning_entitlements(user_id) WHERE entitlement_type = 'intro_free';
CREATE TABLE IF NOT EXISTS learning_session_progress (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, learning_session_id TEXT NOT NULL, completed_steps TEXT NOT NULL DEFAULT '[]',
  completion_percentage INTEGER NOT NULL DEFAULT 0, coach_used INTEGER NOT NULL DEFAULT 0, initial_performance REAL, started_at TEXT NOT NULL, completed_at TEXT,
  assessment_result TEXT, UNIQUE(user_id, learning_session_id));
CREATE TABLE IF NOT EXISTS lesson_responses (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, learning_session_id TEXT NOT NULL, bank_id TEXT NOT NULL,
  submitted_answer TEXT NOT NULL, is_correct INTEGER NOT NULL, confidence_rating TEXT, assistance_used INTEGER NOT NULL DEFAULT 0, submitted_at TEXT NOT NULL,
  UNIQUE(user_id, learning_session_id, bank_id));
CREATE TABLE IF NOT EXISTS independent_challenges (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, scenario_id TEXT NOT NULL, target_skill_ids TEXT, rubric TEXT,
  submitted_response TEXT, assessment_result TEXT, created_at TEXT NOT NULL, completed_at TEXT);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, description TEXT, invitation_code TEXT NOT NULL UNIQUE,
  invite_expires_at INTEGER NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS group_members (
  id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL, membership_status TEXT NOT NULL DEFAULT 'active', joined_at TEXT NOT NULL, UNIQUE(group_id, user_id));
CREATE TABLE IF NOT EXISTS group_cases (
  id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE, research_case_id TEXT NOT NULL REFERENCES research_cases(id) ON DELETE CASCADE,
  phase INTEGER NOT NULL DEFAULT 1, skeptic_user_id TEXT, vote_status TEXT NOT NULL DEFAULT 'not_started', conclusion TEXT, created_by TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS group_research_pools (
  id TEXT PRIMARY KEY, group_case_id TEXT NOT NULL UNIQUE REFERENCES group_cases(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'open',
  allocated_credits INTEGER NOT NULL DEFAULT 0, spent_credits INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS group_impressions (
  id TEXT PRIMARY KEY, group_case_id TEXT NOT NULL REFERENCES group_cases(id) ON DELETE CASCADE, user_id TEXT NOT NULL, assessment TEXT NOT NULL,
  confidence TEXT, reason TEXT, unknowns TEXT, created_at TEXT NOT NULL, UNIQUE(group_case_id, user_id));
CREATE TABLE IF NOT EXISTS group_proposals (
  id TEXT PRIMARY KEY, group_case_id TEXT NOT NULL REFERENCES group_cases(id) ON DELETE CASCADE, user_id TEXT NOT NULL, module_id TEXT NOT NULL,
  reason TEXT, created_at TEXT NOT NULL, UNIQUE(group_case_id, user_id, module_id));
CREATE TABLE IF NOT EXISTS group_votes (
  id TEXT PRIMARY KEY, group_case_id TEXT NOT NULL REFERENCES group_cases(id) ON DELETE CASCADE, voter_id TEXT NOT NULL, voting_phase TEXT NOT NULL,
  choice TEXT NOT NULL, confidence TEXT, submitted_at TEXT NOT NULL, UNIQUE(group_case_id, voter_id, voting_phase));
CREATE TABLE IF NOT EXISTS group_discussions (
  id TEXT PRIMARY KEY, group_case_id TEXT NOT NULL REFERENCES group_cases(id) ON DELETE CASCADE, author_id TEXT NOT NULL, discussion_category TEXT NOT NULL,
  content TEXT NOT NULL, source_id TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS group_shares (
  group_case_id TEXT NOT NULL REFERENCES group_cases(id) ON DELETE CASCADE, user_id TEXT NOT NULL, shared_focus TEXT NOT NULL, PRIMARY KEY (group_case_id, user_id));

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, notification_type TEXT NOT NULL, title TEXT NOT NULL, message TEXT,
  link TEXT, related_entity_id TEXT, read_at TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, user_id TEXT, category TEXT, message TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS feature_flags (key TEXT PRIMARY KEY, enabled INTEGER NOT NULL, description TEXT);
CREATE TABLE IF NOT EXISTS coach_usage (user_id TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day));
CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor_id TEXT, action TEXT NOT NULL, details TEXT, created_at TEXT NOT NULL);
`);

// Seed the central product catalog once; admins edit prices in the DB afterwards (never hardcoded in the UI).
try { db.exec('ALTER TABLE tiktok_submissions ADD COLUMN video_meta TEXT'); } catch { /* already added */ }
const insP = db.prepare(`INSERT OR IGNORE INTO product_catalog (id, product_type, name, description, price_minor_units, currency, credit_quantity, billing_interval) VALUES (?,?,?,?,?,?,?,?)`);
for (const p of PRODUCTS) insP.run(p.id, p.type, p.name, p.description, p.price, 'EUR', p.credits, p.interval ?? null);
const insA = db.prepare(`INSERT OR IGNORE INTO analysis_definitions (id, name, analysis_type, description, credit_cost, supported_asset_types, learning_objectives, skill_tags) VALUES (?,?,?,?,?,?,?,?)`);
for (const a of ANALYSES) insA.run(a.id, a.name, a.source, a.short, a.cost, JSON.stringify(a.assetTypes), JSON.stringify(a.learns), JSON.stringify(a.skills));
const insF = db.prepare(`INSERT OR IGNORE INTO feature_flags (key, enabled, description) VALUES (?,?,?)`);
insF.run('tiktok_oembed', 1, 'Try TikTok oEmbed (caption + creator) for submitted TikTok links');
insF.run('ai_tutor', 1, 'Use the live AI model for HypeCoach when an API key is configured');
insF.run('group_research', 1, 'Group Workspace and Research Pool');

// ---------- tiny helpers ----------
export const uid = () => randomUUID();
export const iso = (ms = Date.now()) => new Date(ms).toISOString();
export const J = <T = any>(s: any, fallback: any = null): T => { try { return s == null ? fallback : JSON.parse(s); } catch { return fallback; } };
export const one = (sql: string, ...p: any[]): any => db.prepare(sql).get(...p);
export const all = (sql: string, ...p: any[]): any[] => db.prepare(sql).all(...p) as any[];
export const run = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);

let depth = 0;
/** Atomic block: everything inside commits together or not at all. Nested calls join the outer transaction. */
export function tx<T>(fn: () => T): T {
  if (depth > 0) return fn();
  db.exec('BEGIN IMMEDIATE');
  depth++;
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
  finally { depth--; }
}

/** Server clock per user. Demo accounts may fast-forward time ("simulate 14 days"); real accounts never do. */
export const nowFor = (user: any) => Date.now() + (user?.is_demo ? Number(user.clock_offset_ms || 0) : 0);
export const flag = (key: string) => !!one('SELECT enabled FROM feature_flags WHERE key = ?', key)?.enabled;
export function notify(userId: string, type: string, title: string, message: string, link?: string) {
  run('INSERT INTO notifications (id, user_id, notification_type, title, message, link, created_at) VALUES (?,?,?,?,?,?,?)', uid(), userId, type, title, message, link ?? null, iso());
}
