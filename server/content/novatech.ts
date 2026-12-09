// Demonstration scenarios. ALL companies, creators, figures and documents here are fictional/synthetic.
// Derived numbers are computed (not typed) so every screen stays mathematically consistent.
import { classify, splitSentences, CLAIM_LABEL, RX } from './textAnalysis.ts';

export const SAMPLES = {
  novatech: {
    id: 'novatech', assetName: 'NovaTech', ticker: 'NVTK (demo)', assetType: 'stock' as const, creator: '@FutureMillionaire',
    creatorNote: 'Fictional demonstration character',
    caption: 'This is the one 🚀 #stocks #investing #fyp',
    transcript: "NovaTech is the next major technology company. Its revenue has increased by 50%, everyone is talking about it, and I think this stock could go up by 300%. You don't want to miss this opportunity.",
    views: '1.2M (fictional)', likes: '94K (fictional)', posted: '2026-11-28 (fictional)',
  },
  lunacoin: {
    id: 'lunacoin', assetName: 'LunaCoin', ticker: 'LUNC-DEMO', assetType: 'crypto' as const, creator: '@CryptoKingJay',
    creatorNote: 'Fictional demonstration character',
    caption: 'Last chance before liftoff 🌕 #crypto #fyp',
    transcript: "LunaCoin is going to 50x by summer. The supply is limited and whales are buying right now. This is basically risk-free if you hold. If you're not in now you'll regret it forever. Link in bio for my exchange code. Not financial advice.",
    views: '860K (fictional)', likes: '71K (fictional)', posted: '2026-12-02 (fictional)',
  },
};

// ---------- NovaTech synthetic dataset (EUR millions unless stated) ----------
export const NOVA = {
  revenue: [100, 150], grossProfit: [55, 75], operatingProfit: [27.5, 24.5], interest: [2.5, 4.5], taxRate: 0.2, netProfit: [20, 16],
  debt: [50, 90], cash: [30, 35], equity: [120, 136], ocf: [18, -10], capex: [15, 25], financingCF: 40, dAndA: 4, receivablesUp: 22, inventoryUp: 8,
  shares: 10, price: 104, prevPrice: 60, sectorPE: 25, sectorPS: 3.0, dueWithin2y: 40, topCustomers: 55, industryGrowth: 12,
  streams: [['Software subscriptions', 93], ['Implementation services', 42], ['Hardware sensors', 15]] as [string, number][],
  peers: [
    { name: 'Helio Systems (synthetic)', growth: 18, margin: 14, pe: 22, de: 0.3 },
    { name: 'Quantix Labs (synthetic)', growth: 25, margin: 12, pe: 28, de: 0.5 },
    { name: 'Arcline Digital (synthetic)', growth: 15, margin: 16, pe: 25, de: 0.4 },
  ],
};
const N = NOVA, chg = (a: number, b: number) => (b - a) / a * 100, r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100;
export const M = {
  revGrowth: chg(N.revenue[0], N.revenue[1]), npChange: chg(N.netProfit[0], N.netProfit[1]),
  grossMargin: N.grossProfit.map((g, i) => g / N.revenue[i] * 100), opMargin: N.operatingProfit.map((g, i) => g / N.revenue[i] * 100),
  netMargin: N.netProfit.map((g, i) => g / N.revenue[i] * 100), debtGrowth: chg(N.debt[0], N.debt[1]),
  eps: N.netProfit[1] / N.shares, epsPrev: N.netProfit[0] / N.shares, mcap: N.price * N.shares,
  get pe() { return r2(N.price / this.eps); }, get pePrev() { return r2(N.prevPrice / this.epsPrev); }, get ps() { return this.mcap / N.revenue[1]; },
  psPrev: N.prevPrice * N.shares / N.revenue[0], de: N.debt.map((d, i) => d / N.equity[i]), coverage: N.operatingProfit.map((o, i) => o / N.interest[i]),
  fcf: N.ocf.map((o, i) => o - N.capex[i]), netDebt: N.debt.map((d, i) => d - N.cash[i]), priceChange: chg(N.prevPrice, N.price),
  claimPrice: N.price * 4, get epsAt65() { return this.claimPrice / this.pe; }, get epsAtSector() { return this.claimPrice / N.sectorPE; },
  get npAtSector() { return this.epsAtSector * N.shares; }, get epsForSectorToday() { return N.price / N.sectorPE; },
};

/** Validate the dataset's internal consistency (run at startup and in the self-test). */
export function validateNova() {
  const ok = (c: boolean, m: string) => { if (!c) throw new Error('NovaTech data inconsistent: ' + m); };
  ok(Math.abs(M.eps - 1.6) < 1e-9 && Math.abs(M.pe - 65) < 1e-9, 'EPS/PE');
  ok(Math.abs((N.operatingProfit[1] - N.interest[1]) * (1 - N.taxRate) - N.netProfit[1]) < 1e-9, 'net profit bridge FY26');
  ok(Math.abs((N.operatingProfit[0] - N.interest[0]) * (1 - N.taxRate) - N.netProfit[0]) < 1e-9, 'net profit bridge FY25');
  ok(N.netProfit[1] + N.dAndA - N.receivablesUp - N.inventoryUp === N.ocf[1], 'OCF bridge');
  ok(N.cash[0] + N.ocf[1] - N.capex[1] + N.financingCF === N.cash[1], 'cash bridge');
  ok(N.debt[1] - N.debt[0] === N.financingCF, 'financing = new debt');
  ok(N.equity[0] + N.netProfit[1] === N.equity[1], 'equity roll-forward');
  ok(N.streams.reduce((s, x) => s + x[1], 0) === N.revenue[1], 'revenue streams');
  ok([...N.peers.map(p => p.pe)].sort((a, b) => a - b)[1] === N.sectorPE, 'sector median P/E');
  ok(Math.abs(M.netMargin[1] - 10.6667) < 0.001 && M.revGrowth === 50 && M.npChange === -20 && M.debtGrowth === 80, 'headline figures');
  return true;
}
validateNova();

export function scenarios() {
  const base = N.revenue[1];
  const mk = (name: string, growth: number, margin: number, pe: number | null, note: string, ps?: number) => {
    const rev = base * (1 + growth / 100) ** 3, np = rev * margin / 100, eps = np / N.shares;
    const price = pe != null && np > 0 ? eps * pe : (ps! * rev) / N.shares;
    return { name, growth, margin, pe, ps: ps ?? null, revenue: r1(rev), netProfit: r1(np), eps: r2(eps), price: r1(price), change: r1(chg(N.price, price)), note };
  };
  return [
    mk('Optimistic', 40, 20, 40, 'Growth stays very high for 3 years, margins recover to last year\'s 20%, investors still pay a premium (P/E 40).'),
    mk('Base', 25, 12, 30, 'Growth slows to 25% a year, margins stabilise around today\'s level, P/E moves toward peers (30).'),
    mk('Pessimistic', 10, 6, 20, 'Growth slows sharply, margins keep falling, P/E drops below the sector median (20).'),
    mk('Severe downside', 0, -5, null, 'No growth, the company makes losses and has to refinance. P/E is meaningless with losses, so we value it at 1× sales.', 1.0),
  ];
}

// ---------- sources (synthetic, no fake URLs) ----------
export const SOURCES: Record<string, any> = {
  'nt-ar': { title: 'NovaTech Demo Annual Report FY2026', publisher: 'HypeBudget demonstration dataset', published: '31 Mar 2026 (fictional)', type: 'Synthetic annual report', url: null, relevance: 'Income statement and balance sheet: revenue, profit, debt, equity.', limitations: 'Fictional, created for education. Not audited. Only two years of figures.' },
  'nt-cf': { title: 'NovaTech Demo Cash Flow Statement FY2026', publisher: 'HypeBudget demonstration dataset', published: '31 Mar 2026 (fictional)', type: 'Synthetic cash flow statement', url: null, relevance: 'Operating, investing and financing cash flows.', limitations: 'Fictional. Simplified (working-capital items summarised).' },
  'nt-mkt': { title: 'NovaTech Demo Market Snapshot', publisher: 'HypeBudget demonstration dataset', published: 'Demo date (fictional)', type: 'Synthetic market data', url: null, relevance: 'Share price €104 (one year earlier €60), 10M shares outstanding.', limitations: 'Fictional, static snapshot. Not live market data.' },
  'sector': { title: 'Synthetic Technology Sector Comparison', publisher: 'HypeBudget demonstration dataset', published: 'Demo date (fictional)', type: 'Synthetic peer comparison', url: null, relevance: 'Peer growth, margins, leverage and P/E (median 25).', limitations: 'Three fictional peers only. Real sector comparisons need a careful peer selection.' },
  'industry': { title: 'Synthetic Logistics Software Industry Brief', publisher: 'HypeBudget demonstration dataset', published: 'Demo date (fictional)', type: 'Synthetic industry brief', url: null, relevance: 'Industry growth (~12% a year, synthetic), competition, economic sensitivities.', limitations: 'Fictional. General principles are educational, not market statistics.' },
  'video': { title: 'Submitted TikTok transcript', publisher: 'Content provided to HypeBudget', published: 'See submission', type: 'Social media content (unverified)', url: null, relevance: 'The investment claims being researched.', limitations: 'A video is a claim, not evidence. Demo videos are fictional.' },
};

type Item = { text: string; kind: 'fact' | 'assumption' | 'unknown' };
const F = (text: string): Item => ({ text, kind: 'fact' }), A = (text: string): Item => ({ text, kind: 'assumption' }), U = (text: string): Item => ({ text, kind: 'unknown' });
const eur = (n: number) => `€${r1(n)}M`;
const pc = (n: number) => `${r1(n)}%`;

function metric(name: string, value: number | null, unit: string, period: string, source: string, o: { method?: string; meaning: string; why: string; claim: string; can: string; cannot: string }) {
  return { name, value: value == null ? null : r2(value), unit, period, source, ...o };
}

// ---------- NovaTech modules ----------
export function novaModule(id: string): any {
  const s = SAMPLES.novatech;
  switch (id) {
    case 'claims': {
      const rows = [
        { text: 'NovaTech is the next major technology company.', type: 'prediction', status: 'Unsupported', note: 'A statement about the future with no evidence offered in the video.' },
        { text: 'Its revenue has increased by 50%.', type: 'factual', status: 'Consistent with source', note: `The demo annual report shows revenue rising from ${eur(N.revenue[0])} to ${eur(N.revenue[1])} (+${pc(M.revGrowth)}).` },
        { text: 'Everyone is talking about it.', type: 'social_proof', status: 'Not evidence', note: 'Popularity cannot be verified and says nothing about the business.' },
        { text: 'I think this stock could go up by 300%.', type: 'prediction', status: 'Not supported', note: `A 300% rise means €${M.claimPrice}/share. At today's P/E of ${M.pe} that needs EPS of €${r2(M.epsAt65)} (${r1(M.epsAt65 / M.eps)}× today). At the sector P/E of ${N.sectorPE} it needs EPS of €${r2(M.epsAtSector)}, i.e. net profit of about ${eur(M.npAtSector)} — more than the company's entire current revenue.` },
        { text: "You don't want to miss this opportunity.", type: 'persuasion', status: 'Not evidence', note: 'Urgency language (fear of missing out). It pushes for a fast decision instead of offering information.' },
      ];
      return {
        title: 'TikTok Claim Verification', summary: 'One of the five statements is a checkable fact, and it is accurate (revenue +50%). The 300% prediction is not supported, and the video leaves out that profit fell, debt rose and the shares already trade at a high valuation.',
        status: { evidence: 'concerns' }, metrics: [], charts: [],
        claims: rows.map(r => ({ ...r, typeLabel: CLAIM_LABEL[r.type as keyof typeof CLAIM_LABEL] })),
        findings: [{ title: 'Important context the video leaves out', items: [F(`Net profit fell ${pc(-M.npChange)} (from ${eur(N.netProfit[0])} to ${eur(N.netProfit[1])}).`), F(`Debt rose ${pc(M.debtGrowth)} (${eur(N.debt[0])} → ${eur(N.debt[1])}).`), F(`Operating cash flow was ${eur(N.ocf[1])}.`), F(`The P/E ratio is ${M.pe} versus a sector median of ${N.sectorPE}.`)] }],
        bull: [F('The one checkable number in the video (revenue +50%) is accurate.')],
        bear: [F('The headline prediction (+300%) comes with no evidence or reasoning.'), F('The video presents only the positive figure and omits falling profit and rising debt.')],
        risks: [], missing: ['What evidence would the creator offer for a 300% rise?', 'Why does the video leave out profitability and debt?'],
        reasoning: 'Evidence quality is marked "Significant concerns": the core recommendation rests on a forecast, popularity and urgency rather than evidence.',
        takeaway: 'A true fact (revenue grew) can be used to support a conclusion it does not prove (the stock will triple). Always separate the facts in a video from the predictions built on them.',
        limitations: ['Checks are against the synthetic demo dataset only.'], sources: ['video', 'nt-ar', 'nt-mkt'], skillTags: ['sources', 'evidence'],
      };
    }
    case 'influencer': return {
      title: 'Influencer Credibility & Incentives', summary: `${s.creator} is a fictional demo creator. The video cites no sources, states no qualifications and contains no sponsorship disclosure. Whether the creator has any financial incentive is unknown — HypeBudget does not guess.`,
      status: { evidence: 'concerns' }, metrics: [], charts: [],
      findings: [{ title: 'What we can and cannot tell', items: [F('No sources or documents are cited in the video.'), F('No sponsorship, affiliate or paid-partnership disclosure appears in the transcript or caption.'), U('Whether the creator owns NovaTech shares or is paid to promote it: unknown.'), U('Track record of past recommendations: not available.'), F('Engagement (1.2M views, fictional) measures popularity, not accuracy.')] }],
      bull: [], bear: [F('The creator provides no verifiable basis for the 300% claim.')], risks: [],
      missing: ['Does the creator hold the stock?', 'Has the creator been paid or rewarded for this content?', 'How did the creator\'s past predictions turn out?'],
      reasoning: 'Marked "Significant concerns" for transparency (no sources). Incentives are "Insufficient information" — absence of a disclosure is not proof of no incentive.',
      takeaway: 'Popularity is not expertise. Ask who is talking, what they gain, and what evidence they show.',
      limitations: ['Only the provided content was reviewed. No external lookup of the creator was performed.'], sources: ['video'], skillTags: ['sources', 'psychology'],
    };
    case 'financials': return {
      title: 'Company Financials',
      summary: `Revenue grew ${pc(M.revGrowth)} (${eur(N.revenue[0])} → ${eur(N.revenue[1])}), but net profit fell ${pc(-M.npChange)} (${eur(N.netProfit[0])} → ${eur(N.netProfit[1])}). Net profit margin roughly halved, from ${pc(M.netMargin[0])} to about ${pc(M.netMargin[1])}. NovaTech is selling much more but keeping less of each euro of sales.`,
      status: { profitability: 'concerns' },
      metrics: [
        metric('Revenue', N.revenue[1], '€M', 'FY2026 vs FY2025', 'nt-ar', { method: `Total sales. Growth = (${N.revenue[1]} − ${N.revenue[0]}) ÷ ${N.revenue[0]} = ${pc(M.revGrowth)}.`, meaning: 'Everything customers paid for, before any costs.', why: 'Shows demand for the product.', claim: 'Confirms the "revenue +50%" part of the TikTok claim.', can: 'Sales grew strongly in one year.', cannot: 'Whether that growth is profitable or will continue.' }),
        metric('Gross profit', N.grossProfit[1], '€M', 'FY2026', 'nt-ar', { method: `Revenue − cost of sales. Gross margin ${pc(M.grossMargin[1])} (was ${pc(M.grossMargin[0])}).`, meaning: 'What is left after the direct cost of delivering the product.', why: 'A falling gross margin often means a cheaper product mix or price pressure.', claim: 'The video does not mention it.', can: 'Each euro of sales now carries less gross profit.', cannot: 'The exact cause (see Business Model analysis).' }),
        metric('Operating profit', N.operatingProfit[1], '€M', 'FY2026', 'nt-ar', { method: `Gross profit − operating expenses. Operating margin ${pc(M.opMargin[1])} (was ${pc(M.opMargin[0])}).`, meaning: 'Profit from running the business, before interest and tax.', why: 'Shows whether the core business is becoming more or less efficient.', claim: 'Fell while revenue rose — the claim ignores this.', can: 'Costs grew faster than sales.', cannot: 'Whether costs were one-off investments.' }),
        metric('Net profit', N.netProfit[1], '€M', 'FY2026', 'nt-ar', { method: `Operating profit ${N.operatingProfit[1]} − interest ${N.interest[1]} = ${N.operatingProfit[1] - N.interest[1]}, minus 20% tax = ${N.netProfit[1]}.`, meaning: 'What is left for shareholders after all costs, interest and taxes.', why: 'Share prices are ultimately linked to profits the company can generate.', claim: `Fell ${pc(-M.npChange)} — the opposite direction of the hype.`, can: 'The company is still profitable, but less so.', cannot: 'Future profit levels.' }),
        metric('Net profit margin', M.netMargin[1], '%', 'FY2026 vs FY2025', 'nt-ar', { method: `Net profit ÷ revenue = ${N.netProfit[1]} ÷ ${N.revenue[1]}.`, meaning: 'Cents of profit kept from each euro of sales.', why: 'Growth with shrinking margins can mean the business is buying growth.', claim: `Margin fell from ${pc(M.netMargin[0])} to ${pc(M.netMargin[1])}.`, can: 'Profitability weakened significantly.', cannot: 'Whether margins will recover.' }),
      ],
      charts: [
        { type: 'bar', title: 'Revenue vs net profit (€M)', xKey: 'year', unit: '€M', data: [{ year: 'FY2025', Revenue: N.revenue[0], 'Net profit': N.netProfit[0] }, { year: 'FY2026', Revenue: N.revenue[1], 'Net profit': N.netProfit[1] }], series: ['Revenue', 'Net profit'], alt: 'Revenue rose from 100 to 150 million euros while net profit fell from 20 to 16 million euros.' },
        { type: 'line', title: 'Profit margins (%)', xKey: 'year', unit: '%', data: [{ year: 'FY2025', Gross: r1(M.grossMargin[0]), Operating: r1(M.opMargin[0]), Net: r1(M.netMargin[0]) }, { year: 'FY2026', Gross: r1(M.grossMargin[1]), Operating: r1(M.opMargin[1]), Net: r1(M.netMargin[1]) }], series: ['Gross', 'Operating', 'Net'], alt: 'All three margins fell: gross 55 to 50 percent, operating 27.5 to 16.3 percent, net 20 to 10.7 percent.' },
      ],
      bull: [F(`Revenue grew ${pc(M.revGrowth)} in one year.`), F(`The company remains profitable (${eur(N.netProfit[1])} net profit).`), A('If growth came from long-term customers, margins could recover as the business scales.')],
      bear: [F(`Net profit fell ${pc(-M.npChange)} while revenue rose ${pc(M.revGrowth)}.`), F('Margins fell at every level: gross, operating and net.'), A('If margins keep falling, further growth may not turn into profit.')],
      risks: [], missing: ['Why did margins fall — pricing, product mix or one-off costs?', 'Is this growth repeatable, or driven by a few large contracts?', 'Only two years of data are available.'],
      reasoning: 'Profitability is marked "Significant concerns" because profit declined while sales rose and margins fell at every level. The company is still profitable.',
      takeaway: 'A company can grow sales quickly while becoming less profitable. Checking whether sales are increasing is not enough.',
      limitations: ['Synthetic data, two fiscal years only.'], sources: ['nt-ar'], skillTags: ['profitability', 'statements'],
    };
    case 'business': return {
      title: 'Business Model Analysis',
      summary: `NovaTech (fictional) sells route-optimisation software to logistics and retail companies. Most revenue is recurring subscriptions, but this year's growth leaned on lower-margin implementation services and hardware, and three customers account for ${N.topCustomers}% of revenue.`,
      status: { business: 'mixed' }, metrics: [], charts: [{ type: 'pie', title: 'Revenue by stream, FY2026 (€M)', data: N.streams.map(([name, value]) => ({ name, value })), alt: 'Subscriptions 93, services 42, hardware 15 million euros.' }],
      findings: [
        { title: 'How NovaTech earns money', items: N.streams.map(([n, v]) => F(`${n}: ${eur(v)} (${r1(v / N.revenue[1] * 100)}% of revenue)`)) },
        { title: 'Customers and dependencies', items: [F('Customer segments: logistics firms (~70%) and retail chains (~30%).'), F(`The three largest customers make up ${N.topCustomers}% of revenue.`), F('Runs on a single third-party cloud hosting provider.'), U('Claimed advantage: proprietary routing algorithms. Not independently verified.')] },
      ],
      bull: [F('About 62% of revenue is recurring subscriptions, which tends to be more predictable.'), A('Proprietary software could create switching costs for customers — not verified.')],
      bear: [F(`${N.topCustomers}% of revenue depends on three customers; losing one could hurt materially.`), F('Growth shifted toward lower-margin services and hardware, consistent with the falling gross margin.')],
      risks: [], missing: ['Contract lengths and renewal rates', 'Customer churn', 'Independent evidence of a competitive advantage'],
      reasoning: 'Business quality is "Mixed": real recurring revenue, but high customer concentration and an unverified competitive advantage.',
      takeaway: 'Understanding how a company makes money shows which assumptions an investment depends on — here, keeping a few very large customers.',
      limitations: ['Synthetic business description.'], sources: ['nt-ar'], skillTags: ['market', 'hypothesis'],
    };
    case 'debt': return {
      title: 'Debt & Financial Health',
      summary: `Debt rose ${pc(M.debtGrowth)} to ${eur(N.debt[1])}. Cash rose only slightly (${eur(N.cash[0])} → ${eur(N.cash[1])}) and only because new borrowing covered negative operating cash flow. ${eur(N.dueWithin2y)} of debt is due within two years.`,
      status: { health: 'concerns', risk: 'concerns' },
      metrics: [
        metric('Total debt', N.debt[1], '€M', 'FY2026', 'nt-ar', { method: `Growth ${pc(M.debtGrowth)} from ${eur(N.debt[0])}.`, meaning: 'Money the company has borrowed and must repay with interest.', why: 'Debt adds fixed obligations that must be paid in good and bad years.', claim: 'Not mentioned in the video.', can: 'The company relies much more on borrowing than a year ago.', cannot: 'Whether the debt terms are favourable.' }),
        metric('Net debt', M.netDebt[1], '€M', 'FY2026', 'nt-ar', { method: `Debt ${N.debt[1]} − cash ${N.cash[1]}. Was ${eur(M.netDebt[0])}.`, meaning: 'Debt left over if all cash were used to repay it.', why: 'A quick picture of the real borrowing burden.', claim: 'Almost tripled.', can: 'Financial cushion shrank.', cannot: 'Future cash generation.' }),
        metric('Debt-to-equity', M.de[1], '×', 'FY2026', 'nt-ar', { method: `Debt ÷ shareholders' equity = ${N.debt[1]} ÷ ${N.equity[1]}. Was ${r2(M.de[0])}.`, meaning: 'How much the company borrowed per euro of owners\' capital.', why: 'Higher leverage magnifies both gains and losses.', claim: 'Rising leverage contradicts a "safe" growth story.', can: 'Leverage increased meaningfully.', cannot: 'Whether this level is dangerous on its own — it is still below 1.' }),
        metric('Interest coverage', M.coverage[1], '×', 'FY2026', 'nt-ar', { method: `Operating profit ÷ interest = ${N.operatingProfit[1]} ÷ ${N.interest[1]}. Was ${r1(M.coverage[0])}×.`, meaning: 'How many times operating profit covers interest costs.', why: 'Lower coverage leaves less room if profits fall or rates rise.', claim: 'Halved in one year.', can: 'Interest is still covered several times.', cannot: 'What happens when the debt is refinanced.' }),
        metric('Debt due within 2 years', N.dueWithin2y, '€M', 'FY2026', 'nt-ar', { meaning: 'Borrowing that must be repaid or refinanced soon.', why: `Compared with ${eur(N.cash[1])} cash and negative operating cash flow, refinancing is likely needed.`, claim: 'Not mentioned.', can: 'There is a near-term funding need.', cannot: 'Whether lenders will refinance and at what rate.' }),
      ],
      charts: [{ type: 'bar', title: 'Debt, cash and net debt (€M)', xKey: 'year', unit: '€M', data: [{ year: 'FY2025', Debt: N.debt[0], Cash: N.cash[0], 'Net debt': M.netDebt[0] }, { year: 'FY2026', Debt: N.debt[1], Cash: N.cash[1], 'Net debt': M.netDebt[1] }], series: ['Debt', 'Cash', 'Net debt'], alt: 'Debt rose from 50 to 90, cash from 30 to 35, net debt from 20 to 55 million euros.' }],
      bull: [F(`Interest coverage of ${r1(M.coverage[1])}× means operating profit still covers interest several times.`), F(`Cash of ${eur(N.cash[1])} provides some buffer.`)],
      bear: [F(`Debt rose ${pc(M.debtGrowth)} in one year.`), F(`${eur(N.dueWithin2y)} is due within two years while operating cash flow is negative.`), A('If interest rates rise, refinancing could become more expensive.')],
      risks: [], missing: ['Interest rates and covenants on the loans', 'Refinancing plans', 'Undrawn credit lines'],
      reasoning: 'Financial health is "Significant concerns": leverage rose quickly, coverage halved and near-term maturities exceed available cash while operating cash flow is negative.',
      takeaway: 'Debt can fund growth, but rising debt combined with negative cash flow makes a company more fragile — especially when interest rates rise.',
      limitations: ['Synthetic data; loan terms not included.'], sources: ['nt-ar', 'nt-cf'], skillTags: ['debt', 'statements'],
    };
    case 'valuation': return {
      title: 'Stock Valuation',
      summary: `At €${N.price} per share NovaTech trades at a P/E of ${M.pe} — investors pay €${M.pe} for every €1 of yearly profit, versus a sector median of ${N.sectorPE}. A year ago the P/E was ${M.pePrev}. The share price rose ${pc(M.priceChange)} while earnings per share fell ${pc(-M.npChange)}: the whole rise came from investors paying a higher multiple.`,
      status: { valuation: 'concerns' },
      metrics: [
        metric('Earnings per share (EPS)', M.eps, '€', 'FY2026', 'nt-ar', { method: `Net profit ÷ shares = ${N.netProfit[1]}M ÷ ${N.shares}M. Was €${r2(M.epsPrev)}.`, meaning: 'Profit attributable to one share.', why: 'The "E" in P/E.', claim: 'EPS fell while the price soared.', can: 'Each share earns less than a year ago.', cannot: 'Future earnings.' }),
        metric('P/E ratio', M.pe, '×', 'Current', 'nt-mkt', { method: `Share price ÷ EPS = €${N.price} ÷ €${M.eps}.`, meaning: 'How many euros investors pay per euro of current yearly profit.', why: 'A high P/E means high expectations are already built into the price.', claim: `For +300% (€${M.claimPrice}) at this P/E, EPS would need to reach €${r2(M.epsAt65)} — ${r1(M.epsAt65 / M.eps)}× today.`, can: `The market already expects strong growth (P/E ${M.pe} vs ${N.sectorPE}).`, cannot: 'That the stock will fall — high valuations can persist or be justified by growth.' }),
        metric('Sector median P/E', N.sectorPE, '×', 'Current', 'sector', { meaning: 'Typical P/E of comparable companies.', why: 'Context: a P/E means more next to similar companies.', claim: `NovaTech is at ${r1(M.pe / N.sectorPE)}× the sector median.`, can: 'NovaTech is priced far above peers.', cannot: 'That peers are "correctly" priced.' }),
        metric('Price-to-sales (P/S)', M.ps, '×', 'Current', 'nt-mkt', { method: `Market value ÷ revenue = ${eur(M.mcap)} ÷ ${eur(N.revenue[1])}. Sector ${N.sectorPS}×.`, meaning: 'Price paid per euro of sales. Useful when profits are small or volatile.', why: 'Confirms the premium is not just about temporarily low profit.', claim: 'Also well above the sector.', can: 'Premium valuation on sales too.', cannot: 'Future margins.' }),
        metric('Market capitalisation', M.mcap, '€M', 'Current', 'nt-mkt', { method: `€${N.price} × ${N.shares}M shares.`, meaning: 'Total market value of all shares.', why: `Compare with ${eur(N.netProfit[1])} profit and ${eur(N.revenue[1])} sales.`, claim: `A 300% rise would mean a ${eur(M.claimPrice * N.shares)} company.`, can: 'Gives scale to the claim.', cannot: 'Intrinsic value.' }),
      ],
      charts: [
        { type: 'bar', title: 'P/E vs synthetic peers', xKey: 'name', unit: '×', data: [{ name: 'NovaTech', 'P/E': M.pe }, ...N.peers.map(p => ({ name: p.name.replace(' (synthetic)', ''), 'P/E': p.pe }))], series: ['P/E'], alt: 'NovaTech P/E 65 versus peers at 22, 28 and 25.' },
        { type: 'line', title: 'Share price vs EPS over one year', xKey: 'point', unit: '', data: [{ point: 'One year ago', 'Share price (€)': N.prevPrice, 'EPS (€) ×20': M.epsPrev * 20 }, { point: 'Today', 'Share price (€)': N.price, 'EPS (€) ×20': M.eps * 20 }], series: ['Share price (€)', 'EPS (€) ×20'], note: 'EPS is scaled ×20 so both fit on one chart.', alt: 'Share price rose from 60 to 104 euros while EPS fell from 2.00 to 1.60 euros.' },
      ],
      findings: [{ title: 'What the price already assumes', items: [F(`To trade at the sector-median P/E at today's price, EPS would need to be €${r2(M.epsForSectorToday)} (${r1(M.epsForSectorToday / M.eps)}× today).`), F(`For the claimed +300% (€${M.claimPrice}) at the sector P/E, net profit would need to be about ${eur(M.npAtSector)} — more than total current revenue (${eur(N.revenue[1])}).`)] }],
      bull: [A('A high P/E can reflect expectations of strong future growth; 50% revenue growth is consistent with optimism.'), A('Some fast-growing companies do grow into high valuations.')],
      bear: [F(`P/E of ${M.pe} is ${r1(M.pe / N.sectorPE)}× the sector median despite falling earnings.`), F(`The price rose ${pc(M.priceChange)} while EPS fell — the rise came from a higher multiple, not higher profit.`), A('If growth slows, the multiple could shrink, pulling the price down even if the company keeps growing.')],
      risks: [], missing: ['Forward earnings expectations (not in the demo dataset)', 'Whether margins can recover', 'What growth rate the current price implies over 5–10 years'],
      reasoning: 'Valuation is "Significant concerns": the price embeds very high expectations relative to peers while current earnings are falling.',
      takeaway: 'A good company is not always a good investment at every price. Share price = EPS × P/E, so a price can rise or fall because expectations change, not only because profits do.',
      limitations: ['Static synthetic market snapshot. No forward estimates.'], sources: ['nt-mkt', 'nt-ar', 'sector'], skillTags: ['valuation'],
    };
    case 'cashflow': return {
      title: 'Cash Flow Analysis',
      summary: `NovaTech reported ${eur(N.netProfit[1])} profit but its operations consumed ${eur(-N.ocf[1])} of cash, mainly because customers have not yet paid ${eur(N.receivablesUp)} of invoices. After ${eur(N.capex[1])} of investment, free cash flow was ${eur(M.fcf[1])}, funded by ${eur(N.financingCF)} of new debt.`,
      status: { health: 'concerns' },
      metrics: [
        metric('Operating cash flow', N.ocf[1], '€M', 'FY2026', 'nt-cf', { method: `Net profit ${N.netProfit[1]} + depreciation ${N.dAndA} − increase in receivables ${N.receivablesUp} − increase in inventory ${N.inventoryUp} = ${N.ocf[1]}. Was +${eur(N.ocf[0])}.`, meaning: 'Cash actually generated (or used) by day-to-day business.', why: 'Bills, salaries and interest are paid with cash, not accounting profit.', claim: 'Negative cash flow is absent from the video.', can: 'Profit is not converting into cash right now.', cannot: 'Whether customers will pay later.' }),
        metric('Capital expenditure', N.capex[1], '€M', 'FY2026', 'nt-cf', { meaning: 'Spending on equipment, software and other long-term assets.', why: 'Investment can fuel growth but consumes cash today.', claim: '—', can: 'The company is investing heavily.', cannot: 'Whether the investment will pay off.' }),
        metric('Free cash flow', M.fcf[1], '€M', 'FY2026', 'nt-cf', { method: `Methodology: operating cash flow − capital expenditure = ${N.ocf[1]} − ${N.capex[1]}. Was ${eur(M.fcf[0])}.`, meaning: 'Cash left after running and investing in the business.', why: 'Shows whether the company can fund itself without borrowing.', claim: 'Strongly negative.', can: 'The company needs outside money to fund itself today.', cannot: 'Long-term cash generation.' }),
        metric('Financing cash flow', N.financingCF, '€M', 'FY2026', 'nt-cf', { method: `New borrowing (${eur(N.debt[0])} → ${eur(N.debt[1])}); no dividends or share issues.`, meaning: 'Cash from lenders or shareholders.', why: 'Shows how a cash gap was filled.', claim: '—', can: 'Growth is debt-funded.', cannot: 'Future access to funding.' }),
      ],
      charts: [{ type: 'bar', title: 'Where the cash came from (FY2026, €M)', xKey: 'item', unit: '€M', data: [{ item: 'Operating', Cash: N.ocf[1] }, { item: 'Investing', Cash: -N.capex[1] }, { item: 'Financing', Cash: N.financingCF }, { item: 'Net change', Cash: N.ocf[1] - N.capex[1] + N.financingCF }], series: ['Cash'], alt: 'Operating minus 10, investing minus 25, financing plus 40, net change plus 5 million euros.' }],
      bull: [F(`${eur(N.capex[1])} of investment could support future growth.`), A('If customers pay their growing invoices, receivables could turn into cash later.')],
      bear: [F(`Profit of ${eur(N.netProfit[1])} but operating cash flow of ${eur(N.ocf[1])}.`), F(`Free cash flow of ${eur(M.fcf[1])} was covered by borrowing.`), A('If this continues, more debt or new shares (dilution) may be needed.')],
      risks: [], missing: ['Customer payment terms and the quality of receivables', 'Planned capital expenditure'],
      reasoning: 'Financial health is "Significant concerns": the business currently consumes cash and depends on borrowing.',
      takeaway: 'Profit is an accounting measure; cash is what pays the bills. A profitable company can still run out of cash.',
      limitations: ['Simplified synthetic cash flow statement.'], sources: ['nt-cf', 'nt-ar'], skillTags: ['cashflow', 'statements'],
    };
    case 'competitors': return {
      title: 'Competitor Analysis',
      summary: 'Against three synthetic peers, NovaTech grows 2–3× faster but has the lowest net margin, the highest leverage and by far the highest P/E.',
      status: { valuation: 'concerns', business: 'mixed' }, metrics: [],
      table: { title: 'Synthetic peer comparison', columns: ['Company', 'Revenue growth', 'Net margin', 'P/E', 'Debt-to-equity'], rows: [['NovaTech (demo)', pc(M.revGrowth), pc(M.netMargin[1]), `${M.pe}×`, r2(M.de[1])], ...N.peers.map(p => [p.name, `${p.growth}%`, `${p.margin}%`, `${p.pe}×`, p.de])] },
      charts: [{ type: 'bar', title: 'Growth vs margin (%)', xKey: 'name', unit: '%', data: [{ name: 'NovaTech', Growth: M.revGrowth, 'Net margin': r1(M.netMargin[1]) }, ...N.peers.map(p => ({ name: p.name.replace(' (synthetic)', ''), Growth: p.growth, 'Net margin': p.margin }))], series: ['Growth', 'Net margin'], alt: 'NovaTech grows 50 percent with a 10.7 percent margin; peers grow 15 to 25 percent with 12 to 16 percent margins.' }],
      bull: [F('NovaTech is growing much faster than every peer.')], bear: [F('NovaTech has the lowest margin and the highest leverage of the group.'), F(`Its P/E (${M.pe}) is more than double every peer's.`)],
      risks: [], missing: ['Market share data', 'Whether peers serve the same customer segments'],
      reasoning: 'Valuation "Significant concerns" in context; business "Mixed": faster growth but weaker profitability.',
      takeaway: 'Numbers mean more in context. A P/E or a margin only becomes meaningful next to similar companies.',
      limitations: ['Only three fictional peers.'], sources: ['sector', 'nt-ar'], skillTags: ['market', 'valuation'],
    };
    case 'risk': return {
      title: 'Investment Risk Analysis',
      summary: 'The main risks are valuation (high expectations already in the price), liquidity (negative cash flow with debt due soon) and customer concentration. Several important facts are unknown.',
      status: { risk: 'concerns', health: 'concerns' }, metrics: [], charts: [],
      riskList: [
        { name: 'Valuation risk', level: 'high', text: `P/E ${M.pe} vs sector ${N.sectorPE}. If expectations fall, the price can fall even if the company keeps growing.` },
        { name: 'Liquidity risk', level: 'high', text: `Operating cash flow ${eur(N.ocf[1])}; ${eur(N.dueWithin2y)} of debt due within two years vs ${eur(N.cash[1])} cash.` },
        { name: 'Financial leverage', level: 'medium', text: `Debt-to-equity rose from ${r2(M.de[0])} to ${r2(M.de[1])}; interest coverage fell from ${r1(M.coverage[0])}× to ${r1(M.coverage[1])}×.` },
        { name: 'Business risk', level: 'medium', text: `${N.topCustomers}% of revenue from three customers.` },
        { name: 'Market risk', level: 'medium', text: 'Highly valued shares tend to react strongly when expectations or interest rates change. (General principle, not a statistic.)' },
        { name: 'Concentration risk (for you)', level: 'depends', text: 'Putting a large share of savings into one stock ties your outcome to one company. HypeBudget does not assess your personal situation.' },
        { name: 'Regulatory uncertainty', level: 'unknown', text: 'Rules on logistics and location data could change. No specific information in the dataset.' },
        { name: 'Information uncertainty', level: 'high', text: 'Two years of synthetic data, no forward guidance, and the video offers no evidence.' },
      ],
      bull: [F('The company is profitable and still covers interest several times.')],
      bear: [F('High valuation and negative cash flow combine: little room for disappointment.'), F('Near-term debt maturities exceed cash on hand.')],
      risks: [], missing: ['How would the company fund itself if lenders tighten?', 'How sensitive is demand to the economy?', 'What would make the current valuation reasonable?'],
      reasoning: 'Risk exposure is "Significant concerns": several high risks reinforce each other.',
      takeaway: 'Risk is about what could go wrong and how badly — including what we do not know yet. Missing information is itself a risk.',
      limitations: ['Qualitative assessment on synthetic data.'], sources: ['nt-ar', 'nt-cf', 'nt-mkt', 'video'], skillTags: ['risk', 'debt'],
    };
    case 'bias': return biasModule(SAMPLES.novatech.transcript, [
      { name: 'Anchoring', quote: 'I think this stock could go up by 300%.', text: 'A big number sets a mental anchor; later information gets judged against it.' },
      { name: 'Confirmation bias (in the content)', quote: 'Its revenue has increased by 50%', text: 'Only the positive figure is presented; falling profit and rising debt are left out.' },
      { name: 'Authority framing', quote: 'NovaTech is the next major technology company.', text: 'A confident label and a success-themed creator name ("FutureMillionaire") can feel like authority without any evidence.' },
    ]);
    case 'industry': return {
      title: 'Market & Industry Analysis',
      summary: `NovaTech operates in logistics software, which the synthetic industry brief describes as growing about ${N.industryGrowth}% a year with many competitors. NovaTech is growing much faster than its industry, which may mean it is winning share — or buying growth with lower margins.`,
      status: { business: 'mixed' }, metrics: [], charts: [],
      findings: [{ title: 'Industry conditions (synthetic brief)', items: [F(`Industry growth: ~${N.industryGrowth}% a year (synthetic).`), F('Competitive: large incumbents and many start-ups.'), A('Freight volumes move with the economy, so customer budgets can be cyclical.'), A('Higher interest rates raise borrowing costs and tend to weigh on highly valued shares (general principle).')] }],
      bull: [F('Demand for logistics automation is growing in the synthetic brief.')], bear: [F('A fragmented, competitive market can pressure prices and margins.'), A('A slowdown in freight volumes could reduce customer spending.')],
      risks: [], missing: ['NovaTech\'s market share', 'Pricing trends in the industry'],
      reasoning: 'Business quality "Mixed": a growing industry, but crowded and cyclical.',
      takeaway: 'A growing industry does not guarantee that a particular company will succeed in it.',
      limitations: ['Synthetic industry brief.'], sources: ['industry'], skillTags: ['market'],
    };
    case 'scenarios': {
      const sc = scenarios();
      return {
        title: 'Scenario Simulation',
        summary: `Four clearly hypothetical 3-year scenarios give share prices from €${sc[3].price} to €${sc[0].price} (today €${N.price}). Even the optimistic scenario stays below the €${M.claimPrice} implied by the TikTok claim.`,
        status: { valuation: 'concerns', risk: 'concerns' }, metrics: [], scenarios: sc,
        charts: [{ type: 'bar', title: 'Hypothetical price in 3 years (€)', xKey: 'name', unit: '€', data: [...sc.map(x => ({ name: x.name, Price: x.price })), { name: 'TikTok claim', Price: M.claimPrice }], series: ['Price'], refLine: N.price, note: `Dashed line: today's price €${N.price}. All scenarios are hypothetical.`, alt: `Severe ${sc[3].price}, pessimistic ${sc[2].price}, base ${sc[1].price}, optimistic ${sc[0].price} euros versus the claim of ${M.claimPrice} euros.` }],
        bull: [A(`If growth stays near 40% and margins recover, a price near €${sc[0].price} is possible in this model.`)],
        bear: [A(`If growth slows and margins keep falling, the model gives €${sc[2].price} (${pc(sc[2].change)}).`)],
        risks: [], missing: ['Which assumptions are most realistic is uncertain — that is the point of scenarios.'],
        reasoning: 'Valuation and risk: "Significant concerns" — the outcome is very sensitive to assumptions, and the claim exceeds even the optimistic case.',
        takeaway: 'Scenarios show a range of outcomes under different assumptions. None of them is a prediction.',
        limitations: ['Hypothetical model: price = EPS × P/E (or sales × P/S for losses). Ignores dilution, buybacks and dividends.'], sources: ['nt-ar', 'nt-mkt'], skillTags: ['risk', 'valuation'],
      };
    }
  }
  return null;
}

// ---------- text-only modules for any content (real or LunaCoin demo) ----------
export function biasModule(text: string, extra: any[] = []) {
  const sentences = splitSentences(text);
  const q = (rx: RegExp) => sentences.find(s => rx.test(s));
  const signals = [
    q(RX.urgency) && { name: 'FOMO (fear of missing out)', quote: q(RX.urgency), text: 'Urgency pushes viewers to act before thinking.' },
    q(RX.popularity) && { name: 'Herding / social proof', quote: q(RX.popularity), text: 'Popularity is presented as if it were evidence.' },
    (q(RX.guaranteed) || q(RX.forecast)) && { name: 'Overconfidence', quote: q(RX.guaranteed) || q(RX.forecast), text: 'A confident prediction or guarantee with no range of outcomes and no downside.' },
    q(RX.authority) && { name: 'Authority bias', quote: q(RX.authority), text: 'Unnamed "experts" or "whales" lend authority without evidence.' },
    ...extra,
  ].filter(Boolean) as any[];
  signals.push({ name: 'Groupthink (watch for it)', quote: null, text: 'If this video is shared in a group chat, early enthusiasm can silence doubts. Record your own view before discussing.' });
  return {
    title: 'Behavioral Bias Analysis',
    summary: `The content contains ${signals.length - 1} persuasion pattern${signals.length === 2 ? '' : 's'} associated with known biases. This describes the content, not you — HypeBudget does not diagnose anyone's psychology.`,
    status: { evidence: 'concerns' }, metrics: [], charts: [], biasSignals: signals,
    bull: [], bear: [F('The content relies on emotional and social pressure rather than financial evidence.')], risks: [],
    missing: ['What financial evidence would remain if the emotional language were removed?'],
    reasoning: 'Evidence quality "Significant concerns": persuasion techniques stand in for evidence.',
    takeaway: 'FOMO and popularity are feelings, not data. When a video makes you feel rushed, slow down and ask for evidence.',
    limitations: ['Pattern detection on the provided text only.'], sources: ['video'], skillTags: ['psychology'],
  };
}

export function textClaimsModule(text: string, name: string) {
  const sentences = splitSentences(text);
  const rows = sentences.slice(0, 12).map(s => {
    const c = classify(s);
    const status = c.type === 'factual' ? 'Not verified' : c.type === 'prediction' || c.type === 'guarantee' ? 'Not supported' : c.type === 'opinion' || c.type === 'recommendation' ? 'Opinion' : 'Not evidence';
    const note = c.type === 'factual' ? 'Checkable in principle, but no financial data source is configured in this build, so HypeBudget will not guess.'
      : c.type === 'prediction' ? 'A statement about the future. No evidence is offered in the content.'
      : c.type === 'guarantee' ? 'No investment is risk-free. Guarantee language is a serious warning sign.'
      : c.type === 'persuasion' ? 'Emotional pressure, not information.' : c.type === 'social_proof' ? 'Popularity cannot establish value.' : 'A personal view or call to action.';
    return { text: s, type: c.type, typeLabel: CLAIM_LABEL[c.type], status, note, confident: c.confident };
  });
  const preds = rows.filter(r => r.type === 'prediction' || r.type === 'guarantee').length;
  return {
    title: 'TikTok Claim Verification',
    summary: `We found ${rows.length} statements about ${name}: ${rows.filter(r => r.type === 'factual').length} checkable fact(s), ${preds} prediction(s)/guarantee(s) and ${rows.length - preds - rows.filter(r => r.type === 'factual').length} opinion or persuasion statement(s). No financial data source is configured, so factual numbers are marked "Not verified" rather than guessed.`,
    status: { evidence: preds ? 'concerns' : 'insufficient' }, metrics: [], charts: [], claims: rows,
    bull: [], bear: preds ? [F('The main claim is a prediction offered without evidence.')] : [], risks: [],
    missing: ['Independent financial data for this asset', 'Any evidence for the predictions made'],
    reasoning: preds ? 'Evidence quality "Significant concerns": predictions without evidence.' : 'Evidence quality "Insufficient information".',
    takeaway: 'Sort every statement into fact, opinion or prediction before reacting to it. Only facts can be checked — and they still need a source.',
    limitations: ['Rule-based classification of the provided text. Classifications can be imperfect; check them yourself.'], sources: ['video'], skillTags: ['sources', 'evidence'],
  };
}

export function textInfluencerModule(text: string, creator: string | null) {
  const disclosed = RX.disclosure.test(text), nfa = RX.nfa.test(text);
  return {
    title: 'Influencer Credibility & Incentives',
    summary: `${creator ? creator + ': ' : ''}${disclosed ? 'The content contains wording that suggests a commercial relationship (e.g. a referral code or link). That is a possible incentive.' : 'No sponsorship or affiliate disclosure appears in the content.'} Compensation and holdings are unknown — HypeBudget never invents them.`,
    status: { evidence: disclosed ? 'concerns' : 'insufficient' }, metrics: [], charts: [],
    findings: [{ title: 'What we can and cannot tell', items: [
      disclosed ? F('Commercial wording found (referral code / link in bio / sponsorship wording). The creator may earn money if viewers act.') : F('No disclosure wording found in the provided content.'),
      nfa ? F('"Not financial advice" appears. This phrase does not make a recommendation more reliable.') : U('No disclaimer present.'),
      U('Whether the creator holds this asset: unknown.'), U('Past track record: not available.'),
    ] }],
    bull: [], bear: disclosed ? [F('A possible financial incentive is present.')] : [], risks: [],
    missing: ['Does the creator hold the asset?', 'Is the creator paid per sign-up or trade?'],
    reasoning: disclosed ? 'Possible conflict of interest identified.' : 'Incentives cannot be assessed from the content: insufficient information.',
    takeaway: 'Ask who benefits if you act. A referral link or code means the creator may profit from your decision.',
    limitations: ['Only the provided content was reviewed.'], sources: ['video'], skillTags: ['sources', 'psychology'],
  };
}
