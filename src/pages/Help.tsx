// Help & Methodology: how credits, research verdicts and skill scoring work, and how features map to behavioral economics.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Brain, Coins, FlaskConical, GraduationCap, Scale, Users } from 'lucide-react';
import { Card, Badge } from '../ui.tsx';

const BEHAVIOR: { id: string; title: string; idea: string; features: string[] }[] = [
  { id: 'risk', title: 'Decisions under risk and uncertainty', idea: 'Investment outcomes are uncertain; good decisions weigh possible outcomes rather than one confident story.', features: ['Scenario analysis with severe, pessimistic, base and optimistic cases', 'Financial risk explanations', 'Research decisions made with limited information (a credit budget)', 'Missing-evidence indicators and “not assessed” dimensions', 'Verdicts that state uncertainty and never predict prices'] },
  { id: 'overconfidence', title: 'Overconfidence', idea: 'People tend to feel more certain than their accuracy justifies.', features: ['Confidence ratings on knowledge-check and lesson answers', 'Confidence calibration chart: how sure you felt vs. how often you were right', 'Feedback when several high-confidence answers were wrong', 'Independent transfer questions and the No-AI Challenge'] },
  { id: 'herding', title: 'Herding', idea: 'Following what many others do or say, instead of the evidence.', features: ['Independent first impressions before any group discussion', 'Hidden individual impressions and votes (only totals are shown)', 'Lessons separating popularity (likes, followers) from financial evidence', 'Source and claim evaluation'] },
  { id: 'confirmation', title: 'Confirmation bias', idea: 'Seeking and favoring information that confirms what we already believe.', features: ['Every report shows both a bull case and a bear case', 'Counterargument prompts in the group “challenge the hypothesis” phase', 'Questions about what evidence would change your mind', 'Rubric points for citing evidence on both sides'] },
  { id: 'groupthink', title: 'Groupthink', idea: 'Groups converge too early and suppress dissent to keep harmony.', features: ['Private initial opinions', 'Anonymous, final voting', 'A rotating skeptic role', 'Minority views preserved in the group report', 'Structured, categorized discussion'] },
  { id: 'hypotheses', title: 'Hypotheses and evidence', idea: 'Treat a recommendation as a claim to test, not a fact.', features: ['Automatic claim extraction (fact, opinion, prediction, persuasion)', 'Choosing research that can confirm or refute the claim', 'Source verification', 'Evidence-based verdict categories', 'Falsification prompts: “what would change our minds?”'] },
  { id: 'opportunity', title: 'Opportunity cost', idea: 'Every choice uses resources that could have gone elsewhere.', features: ['A limited HypeCredit budget', 'Choosing between analyses with different costs', 'Allocating a shared group Research Pool', 'Discussing which alternative information would be worth more'] },
  { id: 'voi', title: 'Value of information', idea: 'Information is worth paying for only if it can change the decision.', features: ['Recommended analyses explained in terms of the specific claim', 'Feedback on which information helped answer the investment question', 'Contrasting useful evidence with irrelevant social signals'] },
];

const VERDICTS = [
  ['A', 'Research thesis appears reasonably supported', 'Available evidence supports important elements of the thesis, although financial risk and uncertainty remain.', 'pos'],
  ['B', 'Promising business, uncertain investment attractiveness', 'The business shows potentially favorable characteristics, but valuation, risks, or expectations require further investigation.', 'teal'],
  ['C', 'Significant financial concerns', 'Available evidence identifies important weaknesses that challenge the investment thesis.', 'warn'],
  ['D', 'Social media claim is poorly supported', 'The original recommendation is not adequately justified by credible evidence.', 'neg'],
  ['E', 'Insufficient information', 'Not enough relevant research has been completed, or reliable underlying data is unavailable.', 'mute'],
];

const FAQ: [string, string][] = [
  ['What are HypeCredits (HC)?', 'App credits used to unlock research analyses. They are not money, cannot be withdrawn, sold or transferred, and have no cash value.'],
  ['How do free credits work?', 'Every account receives 100 free HC every 14 days. The free balance resets to 100 — unused free credits do not accumulate.'],
  ['Do purchased credits expire?', 'No. Credit packs (100 HC €1.99, 300 HC €4.99, 750 HC €9.99, 1,800 HC €19.99) never expire.'],
  ['What about subscription credits?', 'Research Pro (€6.99/month) and Research + Learn (€12.99/month) each add 600 HC per billing month. Those credits expire at the end of the billing month and are replaced at renewal.'],
  ['Which credits are spent first?', 'Free → subscription → purchased. Credits that expire soonest are used first, so you never lose purchased credits unnecessarily.'],
  ['What if a research run fails?', 'Credits are reserved before a run and only spent when it succeeds. If it fails, the reservation is released automatically and you are not charged.'],
  ['Do I pay twice for the same analysis?', 'No. Analyses you already unlocked for a case are free to reopen, and the full bundle price subtracts what you already paid.'],
  ['Are knowledge checks free?', 'Yes. Knowledge checks, feedback, your knowledge profile and the study plan overview are always free. Your first learning session is free once per account; more sessions cost €2.49 each or are included in Research + Learn.'],
  ['How do group Research Pools work?', 'Members voluntarily reserve some of their own credits for a group case. Group research is charged once to the pool. When the group finishes, unused reservations return to each member (free or subscription credits whose period already ended expire normally). Nobody can spend another member’s credits.'],
  ['Is this financial advice?', 'No. HypeBudget is an educational tool. It does not give personalized investment advice, does not predict prices, and does not determine whether an investment suits you.'],
];

export default function Help() {
  const loc = useLocation();
  useEffect(() => { if (loc.hash) setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 100); }, [loc.hash]);
  const nav = [['credits', 'Credits & billing'], ['verdicts', 'Research verdicts'], ['methodology', 'Skill scoring'], ['behavioral', 'Behavioral economics'], ['limitations', 'Limitations']];
  return (
    <div className="space-y-10 py-2">
      <header className="space-y-3"><Badge tone="teal">Help & Methodology</Badge><h1 className="text-3xl sm:text-4xl font-extrabold font-display">How HypeBudget works</h1>
        <p className="text-ink2 max-w-2xl">How credits are counted, how research verdicts and skill estimates are produced, and how each feature connects to behavioral economics. Written to be honest about what the product can and cannot do.</p>
        <nav className="flex flex-wrap gap-2 pt-1" aria-label="On this page">{nav.map(([id, l]) => <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1 text-sm text-ink2 hover:text-ink hover:border-teal">{l}</a>)}</nav></header>

      <section id="credits" className="scroll-mt-24 space-y-3"><h2 className="text-2xl font-bold flex items-center gap-2"><Coins className="size-6 text-gold" />Credits & billing</h2>
        <div className="space-y-2">{FAQ.map(([q, a]) => <details key={q} className="group rounded-xl border border-line bg-card p-4"><summary className="font-semibold cursor-pointer list-none flex justify-between gap-2">{q}<span className="text-mute group-open:rotate-45 transition-transform">+</span></summary><p className="text-sm text-ink2 mt-2">{a}</p></details>)}</div></section>

      <section id="verdicts" className="scroll-mt-24 space-y-3"><h2 className="text-2xl font-bold flex items-center gap-2"><Scale className="size-6 text-teal" />Research verdicts</h2>
        <p className="text-sm text-ink2">Every report places the TikTok claim in one of five categories and always explains why. The verdict depends only on the analyses you unlocked — fewer analyses mean more “not assessed” areas, never a guess.</p>
        <div className="space-y-2">{VERDICTS.map(([c, t, d, tone]) => <Card key={c} className="p-4 flex gap-4"><div className="size-10 rounded-xl bg-elev grid place-items-center text-xl font-extrabold shrink-0">{c}</div><div><div className="font-semibold flex items-center gap-2">{t}<Badge tone={tone}>Category {c}</Badge></div><p className="text-sm text-ink2 mt-1">{d}</p></div></Card>)}</div>
        <p className="text-sm text-ink2">Reports rate six dimensions — business quality, financial health, profitability, valuation, risk exposure and evidence quality — and keep four questions apart: the quality of the business, the attractiveness of the current valuation, the reliability of the influencer’s claim, and financial risk. Suitability for you personally is never determined.</p></section>

      <section id="methodology" className="scroll-mt-24 space-y-3"><h2 className="text-2xl font-bold flex items-center gap-2"><GraduationCap className="size-6 text-edu" />How skill scoring works</h2>
        <Card className="space-y-3 text-sm">
          <p><b>Weighted by difficulty.</b> Every answer is an observation for one or more of 12 skills. Concept questions weigh 1, application questions 2, and transfer questions (a new situation) weigh 3. A skill’s estimate is earned weight ÷ available weight.</p>
          <p><b>Statuses.</b> <Badge tone="neg">Foundation</Badge> below 40% · <Badge tone="warn">Developing</Badge> 40–64% · <Badge tone="teal">Practicing</Badge> 65–84% · <Badge tone="pos">Demonstrated proficiency</Badge> 85%+ with at least 4 observations and at least one correct transfer answer.</p>
          <p><b>Not assessed ≠ weak.</b> Skills without answers are labelled “not assessed” and are never treated as weaknesses or added to your plan as gaps.</p>
          <p><b>Limited evidence.</b> Estimates based on fewer than 3 observations (or very little weight) are flagged.</p>
          <p><b>Independent vs assisted.</b> Answers given after using HypeCoach in a lesson count as assisted and are reported separately.</p>
          <p><b>Improvement.</b> Shown only when your most recent answers on a skill are at least 15 points better than your first answers, with at least 3 observations. If the data doesn’t show improvement, none is shown — curves are never invented.</p>
          <p><b>Confidence calibration.</b> Shown after at least 5 answers with a confidence rating.</p>
          <p><b>Study plans</b> target skills below 65%, add prerequisites first when they are also weak, end with an independent challenge, and adapt after each session (skipping what you already master, adding a prerequisite when a session goes poorly).</p>
        </Card></section>

      <section id="behavioral" className="scroll-mt-24 space-y-3"><h2 className="text-2xl font-bold flex items-center gap-2"><Brain className="size-6 text-lime" />Behavioral economics in the product</h2>
        <p className="text-sm text-ink2">These features are educational mechanisms intended to improve awareness and decision processes. They do not eliminate cognitive biases.</p>
        <div className="grid md:grid-cols-2 gap-3">{BEHAVIOR.map(b => <Card key={b.id} id={b.id} className="p-5 scroll-mt-24"><h3 className="font-bold">{b.title}</h3><p className="text-sm text-ink2 mt-1">{b.idea}</p>
          <ul className="mt-3 space-y-1 text-sm list-disc pl-5">{b.features.map(f => <li key={f}>{f}</li>)}</ul></Card>)}</div>
        <Card className="p-5 flex gap-3"><Users className="size-5 text-teal shrink-0 mt-0.5" /><p className="text-sm text-ink2">The Group Workspace follows an 8-phase flow — original TikTok, private first impression, research selection, evidence collection, individual knowledge checks, challenging the hypothesis, anonymous vote, group report — so independent thinking comes before social influence.</p></Card></section>

      <section id="limitations" className="scroll-mt-24 space-y-3"><h2 className="text-2xl font-bold flex items-center gap-2"><FlaskConical className="size-6 text-warn" />Limitations</h2>
        <Card className="text-sm"><ul className="space-y-1.5 list-disc pl-5 text-ink2">
          <li>NovaTech, LunaCoin and GreenGrid are fictional companies with synthetic data, clearly labelled. They are not real securities.</li>
          <li>For real assets, no verified live financial data feed is connected in this prototype. Analyses that need financial statements are marked as limited or not assessed instead of being invented.</li>
          <li>TikTok videos are never downloaded. For a link, at most the public caption is read through TikTok’s public embed service (if that option is switched on); otherwise analysis uses the transcript, caption or claim you provide.</li>
          <li>AI explanations are optional. Without an AI key, HypeCoach and text analysis use transparent rule-based logic.</li>
          <li>Payments are simulated in this prototype. No real card details are collected and no real money moves.</li>
          <li>Skill estimates are based on a limited number of questions and are not a formal qualification.</li>
          <li>HypeBudget is educational and never gives personal financial advice or price predictions.</li>
        </ul></Card></section>
    </div>
  );
}
