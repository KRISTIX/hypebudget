# HypeBudget

Turn viral TikTok investment tips into evidence-based research and personalized financial learning.

**Journey:** TikTok recommendation → choose research with a limited credit budget → analysis and verdict → free knowledge check → knowledge gaps → personalized study plan → free first lesson → premium learning → independent competence.

> Educational prototype. Not financial advice. NovaTech, LunaCoin and GreenGrid are fictional companies with synthetic data. All payments are simulated.

---

## 1. What's included

**Research (FinTech)**
- Submit a TikTok as a link, a pasted transcript, a typed claim, a screenshot (read by AI, if AI is switched on) or a video file (metadata only). Ready-made samples: NovaTech (stock) and LunaCoin (crypto).
- A free preliminary check finds claims, forecasts and persuasion signals.
- A marketplace of 12 analysis modules, each with a credit cost, plus a discounted Full Research bundle (13 options in total). You see a live price and your wallet breakdown before confirming.
- Research runs with visible progress stages. Credits are reserved first and spent only when the run succeeds; a failed run is refunded automatically.
- Report: a verdict in categories A–E (always with reasons), six dimensions, per-module explanations with charts and data tables, bull and bear cases, missing information, sources and limitations. Print/export is supported.

**Credits & billing**
- 100 free HypeCredits every 14 days. These reset and do not accumulate.
- Credit packs: 100 / 300 / 750 / 1,800 HC for €1.99 / €4.99 / €9.99 / €19.99. They never expire.
- Research Pro (€6.99/month) and Research + Learn (€12.99/month) each add 600 HC per billing month. Those credits expire at the end of the month.
- Spending order: free → subscription → purchased.
- Prorated upgrade, cancellation at period end, resume, full transaction and purchase history.

**Learning (EdTech)**
- Free knowledge checks after each analysis (5–8 questions) with confidence ratings, feedback and a transfer question.
- 12-skill knowledge profile ("My Financial Intelligence"):
  - Radar chart, score history, per-skill progress and independent vs AI-assisted performance.
  - Confidence calibration, achievements and an honest "measured improvement" (never invented).
- Personalized study plan (7/14/30 days, 4–10 sessions) built from your actual wrong answers. It adapts after each session.
- The first session is free once per account. Further sessions cost €2.49 each or are included in Research + Learn.
- 8-part interactive lessons: hook, explanation (with a "simpler" version), visual, hands-on practice simulator, check, transfer, feedback, completion.
- HypeCoach tutor: uses live AI if configured, otherwise rule-based answers. It is paused during assessments.
- No-AI Challenge: a new fictional company (GreenGrid), graded on a transparent 100-point rubric.
- Learning Library: 31 topics, a skill prerequisite map and all sessions.

**Groups**
- Create a group or join one with an invitation code. Codes expire after 7 days and can be renewed.
- An 8-phase research flow:
  1. Original TikTok
  2. Private first impressions
  3. Research selection (proposal board)
  4. Evidence discussion
  5. Individual knowledge checks
  6. Challenge the hypothesis, with a rotating skeptic
  7. Anonymous final vote
  8. Group report
- The Research Pool is funded only by members' own consented reservations. Group research is charged once to the pool, and unused credits go back to members at the end.
- Individual votes and impressions are never shown. Only totals are shown, and only after the phase ends. Minority views are kept in the report.

**Everything else**
- Landing page, registration and login, password reset, and a 5-step onboarding with an optional diagnostic.
- Dashboard, search, notifications, settings (theme, password, data export, account deletion) and feedback.
- Help & Methodology page, which explains the scoring and the link to behavioral economics.
- Privacy, terms and disclaimer pages, and an admin panel (anonymized metrics, prices, feature flags, audit log).
- Dark theme by default with a light mode. Works on phones.

## 2. How to run it

You need **Node.js 24** (version 23.6 or newer works). No other software or database server is required.

```bash
cd "ISM Hackathon"
npm install          # first time only
npm run build        # builds the website
npm start            # opens on http://localhost:3000
```

While editing code, use `npm run dev` instead. Changes then appear without rebuilding.

Checks:
- `npm test` runs 38 automatic checks of credits, payments, learning and groups.
- `npm run typecheck` checks the code for type mistakes.

## 3. Settings (environment variables)

All settings are optional. Copy `.env.example` to `.env` and edit it; `npm start` and `npm run dev` read it automatically.

| Setting | What it does | Default |
|---|---|---|
| `PORT` | Port the website runs on | `3000` |
| `DB_FILE` | Where the database file is stored | `data/hypebudget.db` |
| `ADMIN_EMAIL` | The account registered with this email becomes an administrator | none |
| `COOKIE_SECURE` | Set to `1` when served over HTTPS | `0` |
| `ANTHROPIC_API_KEY` | Turns on live AI for HypeCoach and screenshot reading | off |
| `HYPEBUDGET_AI` | Set to `1` to use an `ant auth login` sign-in instead of a key | `0` |
| `STAGE_MS` | Length of each research progress stage (ms) | `650` |

## 4. Database

There is nothing to install. The app uses SQLite, which is built into Node.js and stores everything in one file. The file and all its tables are created automatically on first start in `data/hypebudget.db`.

To start completely fresh, stop the app and delete the `data` folder.

## 5. Optional: live AI

Without AI, everything still works: HypeCoach gives rule-based explanations, and screenshots ask you to type the claim. To switch AI on, do either of these:
- Sign in once with `ant auth login`, then set `HYPEBUDGET_AI=1`.
- Or put an Anthropic API key in `ANTHROPIC_API_KEY`.

The app uses the model `claude-opus-5-5`. To switch AI off again, use the **Admin panel → Feature flags → ai_tutor** setting.

## 6. Optional: real financial data

No live financial data provider is connected in this prototype. Only the fictional **NovaTech** scenario has full financial data.

For a real company, analyses that need financial statements are marked "Financial data is currently unavailable". The app does not invent numbers for them.

To connect a provider later, the place to plug it in is the `def.source === 'financial'` check in `server/research.ts`.

## 7. Payments (test mode)

Payments are **simulated**. The checkout screen says "Demo checkout. No real payment will be collected." It has two buttons: one approves the payment and one declines it. No card details are collected.

The simulation behaves like a real payment provider:
- Credits and access are granted only after the "provider" confirms the payment.
- Each confirmation is processed once, so replaying it does nothing.
- Prices are always taken from the server, never from the browser.

To use real Stripe payments, `createCheckout` / `confirmCheckout` in `server/credits.ts` would need to be replaced:
- Create a Stripe Checkout session in test mode.
- Call the existing `handleProviderEvent` from a signature-verified webhook.

This is not implemented.

## 8. Demo account

On the landing page, click **Try the demo**. No signup is needed. You get:
- A temporary account with 100 HC.
- The fictional NovaTech TikTok.
- A "University Investment Club" group with three simulated members (Emma, Daniel, Sofia). They act automatically when you move the group to the next phase.

**Settings → Demo control panel** lets you:
- Jump 14 days ahead, which shows the free credit reset.
- Simulate a successful or failed subscription renewal, or a cancellation.
- Replay a payment, which shows that duplicates are ignored.
- Reset the demo.

Demo accounts are deleted automatically after 3 days.

## 9. Known limitations

- TikTok videos are not downloaded or transcribed. A link gives at most the public caption, through TikTok's embed service. For full analysis, paste the transcript or type the claim.
- Full financial analysis exists only for the fictional NovaTech scenario (see section 6).
- Payments are simulated (see section 7).
- Password reset links are printed in the server console. No email service is connected.
- Skill estimates are based on a limited number of questions and are not a qualification.
- Login rate limits are kept in memory and reset when the server restarts.
- The app runs as a single server. That is fine for a demo, but large-scale use would need a hosted database.
- How much has been tested:
  - Automatic checks: 38 server checks, plus a 66-step script that walked the full journey through the running app's interface for programs (its API).
  - Screens: the screens compile and build, but they have not been clicked through in a browser by an automated test.

## 10. Hackathon presentation guide (about 6 minutes)

1. **Problem (30 s).** Young people get investment tips from TikTok. Those tips mix facts, opinions and hype, and nothing teaches viewers to tell them apart.
2. **Start the demo (15 s).** Click **Try the demo**, complete onboarding (skip the diagnostic) and finish on the wallet introduction.
3. **Analyze (60 s).** Choose the **NovaTech** sample and show the free preliminary check, which flags the forecast and the persuasion signals.
   - Pick Company Financials + Valuation + Risk.
   - Point out the live price and the wallet breakdown: *opportunity cost*.
4. **Report (60 s).** Show verdict **D – Social media claim is poorly supported** with its reasons:
   - Revenue +50%, but profit −20%.
   - A P/E of 65 vs peers at about 25.
   - Bull and bear cases (*confirmation bias*).
5. **Knowledge check → plan (60 s).** Take the free check and rate your confidence. Show the results, then **My Financial Intelligence** (radar, calibration), then the generated **study plan** and the reason behind each session.
6. **Lesson (45 s).** Open the free first session and show the P/E slider, the check and the transfer question. Ask HypeCoach something.
7. **Groups (60 s).** Open the University Investment Club:
   - Record a private impression, then advance.
   - Show the hidden-then-aggregated impressions (*herding*).
   - Contribute to the Research Pool with consent and fund an analysis.
   - Advance to the vote, vote anonymously and show the group report with minority views (*groupthink*).
8. **Business model (30 s).** On **Plans & Billing**, show the free tier, credit packs and the two subscriptions. In the demo control panel, show the 14-day reset and a replayed payment being ignored.
9. **Close (15 s).** Open **Help & Methodology → Behavioral economics** to show how each feature maps to course concepts.
