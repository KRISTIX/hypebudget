// Learning sessions: short, interactive, 8 parts (hook, explanation, visual, practice, check, transfer, feedback, completion).
// Practice widgets run in the browser (ungraded). Check + transfer answers are graded on the server.

export type Lesson = {
  id: string; title: string; kind: 'lesson' | 'challenge'; skills: string[]; minutes: number; difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  objective: string; description: string; outcomes: string[];
  hook?: { creator: string; claim: string; question: string };
  explain?: string[]; simpler?: string; keyTerms?: { term: string; def: string }[];
  visual?: any; practice?: any; check?: string[]; transfer?: string[]; extra?: string;
};

export const LESSONS: Lesson[] = [
  {
    id: 'price-value', kind: 'lesson', title: 'A good company is not always a good investment', skills: ['valuation'], minutes: 8, difficulty: 'Foundation',
    objective: 'Understand why a good company is not necessarily a good investment at every price.',
    description: 'Price versus value: what the share price already assumes, and how EPS and the P/E multiple combine.',
    outcomes: ['Explain the difference between price and value', 'Use price = EPS × P/E', 'Recognise when expectations drive a price'],
    hook: { creator: '@GrowthGuru (fictional)', claim: 'This company is growing rapidly, so its stock must be a great investment.', question: 'Does a higher share price necessarily mean a better business or a better investment?' },
    explain: [
      'A share price tells you what investors are paying today. It does not tell you whether that price is a good deal.',
      'Earnings per share (EPS) is the profit attributable to one share. The P/E ratio is the price divided by EPS: how many euros investors pay for each euro of yearly profit.',
      'So: share price = EPS × P/E. A price can rise because profits grow (EPS up) or because investors become more optimistic (P/E up). The second kind of rise can reverse if optimism fades.',
      'A great company bought at a price that already assumes years of perfect growth can still be a disappointing investment. A good investment needs a good business AND a sensible price.',
    ],
    simpler: 'Think of two identical lemonade stands that each earn €2 a year. Someone sells one for €40 and the other for €100. The stands are the same — only the price differs. Paying €100 only makes sense if you believe that stand will earn much more in the future.',
    keyTerms: [{ term: 'EPS', def: 'Earnings per share: net profit ÷ number of shares.' }, { term: 'P/E ratio', def: 'Price ÷ EPS: euros paid per euro of yearly profit.' }, { term: 'Valuation', def: 'What a business is worth compared with what it costs to buy.' }],
    visual: { kind: 'compare', title: 'Same profit, different prices (fictional)', items: [{ name: 'Company A', eps: 2, price: 100, pe: 50 }, { name: 'Company B', eps: 2, price: 40, pe: 20 }], caption: 'Both earn €2 per share. Investors pay €50 per euro of profit for A but only €20 for B. The difference is expectations: about future growth, risks and sustainability.' },
    practice: { kind: 'pe-slider', title: 'Build a hypothetical share price', eps: 2, startPe: 50, note: 'Hypothetical share price = hypothetical EPS × hypothetical P/E. Assumptions only — not a forecast.' },
    check: ['l_pv1', 'l_pv2'], transfer: ['l_pv3'], extra: 'l_pv4',
  },
  {
    id: 'pe-multiples', kind: 'lesson', title: 'Understanding P/E and valuation multiples', skills: ['valuation'], minutes: 10, difficulty: 'Intermediate',
    objective: 'Interpret valuation multiples and understand their limitations.',
    description: 'Calculate P/E and P/S, compare with peers, and learn when a multiple stops being meaningful.',
    outcomes: ['Calculate P/E and P/S', 'Compare multiples with peers', 'Know when P/E is not meaningful'],
    hook: { creator: '@ValueVince (fictional)', claim: 'Its P/E is only 12 — that means it\'s cheap. Easy buy.', question: 'Is a low P/E always cheap, and a high P/E always expensive?' },
    explain: [
      'P/E = share price ÷ EPS. P/S (price-to-sales) = market value ÷ revenue. Both compare price with something the business produces.',
      'A multiple only becomes meaningful in context: against the company\'s own history and against similar companies. A P/E of 25 may be normal for software and high for a utility.',
      'Low multiples can be low for a reason (shrinking business, high risk). High multiples can be justified by strong, durable growth — or can be pure optimism.',
      'When a company makes losses, P/E is meaningless (dividing by a negative number). Analysts then use P/S or cash-flow-based measures, keeping in mind that sales are not profit.',
    ],
    simpler: 'A multiple is like a "price per kilo". It helps compare things, but only if you compare similar things, and a cheap price per kilo doesn\'t help if the fruit is rotten.',
    keyTerms: [{ term: 'P/S ratio', def: 'Market value ÷ revenue.' }, { term: 'Peer median', def: 'The middle value among comparable companies.' }, { term: 'Multiple expansion', def: 'Price rising because investors pay a higher multiple, not because profit grew.' }],
    visual: { kind: 'bars', title: 'NovaTech P/E vs synthetic peers', unit: '×', data: [{ name: 'NovaTech', value: 65 }, { name: 'Helio', value: 22 }, { name: 'Quantix', value: 28 }, { name: 'Arcline', value: 25 }], caption: 'NovaTech\'s P/E is 2.6× the peer median of 25 — while its profit fell 20%.' },
    practice: { kind: 'multiple-calc', title: 'Multiple calculator', price: 104, eps: 1.6, revenuePerShare: 15, peerPe: 25, peerPs: 3 },
    check: ['l_pe1', 'l_pe2'], transfer: ['l_pe3'], extra: 'val1',
  },
  {
    id: 'revenue-profit', kind: 'lesson', title: 'Revenue, profit and margins', skills: ['profitability', 'statements'], minutes: 8, difficulty: 'Foundation',
    objective: 'Distinguish revenue from profit and read profit margins.',
    description: 'Walk down an income statement from sales to net profit, and see why growth without margins can mislead.',
    outcomes: ['Walk from revenue to net profit', 'Calculate a margin', 'Spot growth that is not profitable'],
    hook: { creator: '@FutureMillionaire (fictional)', claim: 'Its revenue has increased by 50%! This company is crushing it.', question: 'If sales rise 50%, does profit rise too?' },
    explain: [
      'Revenue (sales) is every euro customers paid. It is the top line of the income statement.',
      'From revenue you subtract the direct cost of products (giving gross profit), then running costs like salaries and marketing (operating profit), then interest and taxes (net profit).',
      'A margin is a profit line divided by revenue. NovaTech\'s net margin fell from 20% to 10.7%: from every €1 of sales it now keeps about 11 cents instead of 20.',
      'Growth is only valuable if it eventually produces profit and cash. Fast growth with shrinking margins can mean the company is buying growth with discounts or expensive services.',
    ],
    simpler: 'Selling more lemonade is great — unless each cup now costs more to make than before. Revenue is the money in the till; profit is what\'s left after paying for lemons, cups and the stand.',
    keyTerms: [{ term: 'Gross profit', def: 'Revenue − cost of goods sold.' }, { term: 'Operating profit', def: 'Gross profit − operating expenses.' }, { term: 'Net margin', def: 'Net profit ÷ revenue.' }],
    visual: { kind: 'statement', title: 'NovaTech FY2026 (synthetic, €M)', rows: [['Revenue', 150], ['− Cost of sales', -75], ['= Gross profit', 75], ['− Operating expenses', -50.5], ['= Operating profit', 24.5], ['− Interest', -4.5], ['− Tax (20%)', -4], ['= Net profit', 16]] },
    practice: { kind: 'income-walk', title: 'Income statement simulator', revenue: 150, cogsPct: 50, opex: 50.5, interest: 4.5, tax: 20 },
    check: ['l_rp1', 'l_rp2'], transfer: ['l_rp3'], extra: 'dia2',
  },
  {
    id: 'cashflow', kind: 'lesson', title: 'Profit versus cash flow', skills: ['cashflow', 'statements'], minutes: 10, difficulty: 'Intermediate',
    objective: 'Understand why accounting profit and cash generation are different.',
    description: 'Operating, investing and financing cash flow — and how a profitable company can burn cash.',
    outcomes: ['Sort items into the three cash flow categories', 'Explain how profit and cash diverge', 'Calculate free cash flow'],
    hook: { creator: '@CashKingCarl (fictional)', claim: 'They made €16 million profit — this company is a cash machine!', question: 'Can a company report a profit and still run short of cash?' },
    explain: [
      'Profit is recorded when a sale is made, even if the customer pays months later. Cash is recorded when money actually moves.',
      'The cash flow statement has three parts: operating (day-to-day business), investing (buying equipment, software, buildings) and financing (borrowing, repaying, issuing shares, dividends).',
      'NovaTech made €16M profit, but its unpaid invoices grew by €22M and inventory by €8M. Result: operating cash flow of −€10M.',
      'Free cash flow = operating cash flow − capital expenditure. NovaTech: −10 − 25 = −€35M, which it covered by borrowing €40M.',
    ],
    simpler: 'If you sell your bike to a friend who promises to pay next month, you "made" money — but your wallet is still empty today. Companies work the same way.',
    keyTerms: [{ term: 'Operating cash flow', def: 'Cash from running the business.' }, { term: 'Capital expenditure (capex)', def: 'Cash spent on long-term assets.' }, { term: 'Free cash flow', def: 'Operating cash flow − capex (simple definition).' }],
    visual: { kind: 'bars', title: 'NovaTech cash flows FY2026 (synthetic, €M)', unit: '€M', data: [{ name: 'Net profit', value: 16 }, { name: 'Operating CF', value: -10 }, { name: 'Investing CF', value: -25 }, { name: 'Financing CF', value: 40 }], caption: 'Profit was positive, but the business consumed cash. Borrowing filled the gap.' },
    practice: { kind: 'sort', title: 'Sort each item into its cash flow category', categories: ['Operating', 'Investing', 'Financing'], items: [
      { text: 'Customers pay invoices', answer: 'Operating' }, { text: 'Buy new servers', answer: 'Investing' }, { text: 'Take out a bank loan', answer: 'Financing' },
      { text: 'Pay employee salaries', answer: 'Operating' }, { text: 'Pay a dividend to shareholders', answer: 'Financing' }, { text: 'Acquire a small competitor', answer: 'Investing' }] },
    check: ['l_cf1', 'l_cf2'], transfer: ['l_cf3'], extra: 'cf2',
  },
  {
    id: 'debt', kind: 'lesson', title: 'Financial debt and risk', skills: ['debt', 'risk'], minutes: 8, difficulty: 'Intermediate',
    objective: 'Identify financial vulnerabilities associated with debt and declining cash generation.',
    description: 'Leverage, interest coverage, maturities, and what rising interest rates do to a borrower.',
    outcomes: ['Calculate interest coverage', 'Compare maturities with cash', 'Explain interest-rate sensitivity'],
    hook: { creator: '@BullRunBen (fictional)', claim: 'Debt doesn\'t matter when a company is growing this fast.', question: 'When does debt become dangerous?' },
    explain: [
      'Debt is borrowed money that must be repaid with interest, in good years and bad. It can fund growth, but it adds fixed obligations.',
      'Interest coverage = operating profit ÷ interest expense. NovaTech\'s fell from 11× to 5.4×: still covered, but the safety margin halved.',
      'Maturity matters: €40M of NovaTech\'s debt is due within two years, while it holds €35M cash and burns cash from operations. It will likely need to refinance — at whatever interest rate applies then.',
      'Debt becomes dangerous when cash generation weakens at the same time as debt rises and repayments approach.',
    ],
    simpler: 'Borrowing to buy a delivery van is fine if the van earns more than the loan costs. It becomes a problem if deliveries slow down and the bank wants its money back.',
    keyTerms: [{ term: 'Leverage', def: 'Using borrowed money; measured e.g. by debt-to-equity.' }, { term: 'Interest coverage', def: 'Operating profit ÷ interest expense.' }, { term: 'Refinancing', def: 'Replacing maturing debt with new debt.' }],
    visual: { kind: 'bars', title: 'NovaTech debt vs cash (synthetic, €M)', unit: '€M', data: [{ name: 'Debt FY25', value: 50 }, { name: 'Debt FY26', value: 90 }, { name: 'Cash FY26', value: 35 }, { name: 'Due ≤ 2 years', value: 40 }], caption: 'Debt rose 80% in one year, and the amount due soon exceeds the cash on hand.' },
    practice: { kind: 'rate-slider', title: 'What if interest rates change?', debt: 90, operatingProfit: 24.5, startRate: 5 },
    check: ['l_db1', 'l_db2'], transfer: ['l_db3'], extra: 'debt1',
  },
  {
    id: 'scenarios', kind: 'lesson', title: 'Exploring downside scenarios', skills: ['risk', 'valuation'], minutes: 12, difficulty: 'Advanced',
    objective: 'Evaluate possible investment outcomes under different assumptions.',
    description: 'Build optimistic, base and pessimistic cases and see how sensitive a price is to assumptions.',
    outcomes: ['Build a simple scenario', 'Identify the assumptions that matter most', 'Treat outcomes as ranges, not predictions'],
    hook: { creator: '@FutureMillionaire (fictional)', claim: 'I think this stock could go up by 300%.', question: 'What would have to be true for that to happen — and what if it isn\'t?' },
    explain: [
      'A scenario is a story about the future written as assumptions: how fast the company grows, what margin it earns and what multiple investors pay.',
      'Change the assumptions and the outcome changes — often dramatically for highly valued companies.',
      'Scenario thinking includes the downside: a bad-but-plausible case tells you how much you could lose and whether you could accept it.',
      'None of the scenarios is a prediction. The value is in understanding which assumptions drive the result and how uncertain they are.',
    ],
    simpler: 'Planning a trip, you check the weather for sun, clouds and storms. You don\'t know which will happen — but you pack for all three.',
    keyTerms: [{ term: 'Scenario', def: 'A set of assumptions and the outcome they produce.' }, { term: 'Sensitivity', def: 'How much the result changes when one assumption changes.' }, { term: 'Downside', def: 'The plausible bad outcome.' }],
    visual: { kind: 'bars', title: 'NovaTech hypothetical 3-year prices (€)', unit: '€', data: [{ name: 'Severe', value: 15 }, { name: 'Pessimistic', value: 24 }, { name: 'Base', value: 105.5 }, { name: 'Optimistic', value: 329.3 }, { name: 'TikTok claim', value: 416 }], caption: 'Hypothetical only. Even the optimistic case stays below the price the claim implies. Today: €104.' },
    practice: { kind: 'scenario-builder', title: 'Build your own NovaTech scenario', revenue: 150, shares: 10, price: 104, claim: 416 },
    check: ['l_sc1', 'l_sc2'], transfer: ['l_sc3'], extra: 'risk3',
  },
  {
    id: 'sources', kind: 'lesson', title: 'Who is talking and why? Source credibility', skills: ['sources', 'evidence'], minutes: 8, difficulty: 'Foundation',
    objective: 'Separate facts, opinions and predictions, and judge the quality of a source.',
    description: 'Classify statements, trace numbers to primary sources and spot incentives.',
    outcomes: ['Classify statements as fact, opinion, prediction or persuasion', 'Prefer primary sources', 'Ask who benefits'],
    hook: { creator: '@CryptoKingJay (fictional)', claim: 'LunaCoin is going to 50x by summer. Whales are buying. Link in bio for my exchange code.', question: 'Which parts of that are facts?' },
    explain: [
      'A fact describes something that happened and can be checked ("revenue rose 50% last year"). An opinion is a judgement ("great company"). A prediction is about the future ("will 50x"). Persuasion pushes you to act ("don\'t miss out").',
      'Facts still need a source. The best sources are primary: official filings, audited reports, the company\'s own disclosures. Screenshots and reposts can be wrong or outdated.',
      'Incentives matter. Referral codes, sponsorships or holding the asset mean a creator may benefit if you act. That doesn\'t make them wrong — it means you weigh their claims more carefully.',
      'Popularity is not expertise. Views measure attention, not accuracy.',
    ],
    simpler: 'Ask three questions about every statement: Is it checkable? Who says so? What do they gain?',
    keyTerms: [{ term: 'Primary source', def: 'The original origin of information, e.g. an annual report.' }, { term: 'Conflict of interest', def: 'When someone benefits from your decision.' }],
    visual: { kind: 'claims', title: 'Anatomy of a viral claim', rows: [['"Revenue increased by 50%"', 'Fact (checkable)'], ['"I think it could go up 300%"', 'Prediction + opinion'], ['"Everyone is talking about it"', 'Popularity appeal'], ['"Don\'t miss this"', 'Persuasion (FOMO)']] },
    practice: { kind: 'sort', title: 'Classify each statement', categories: ['Fact', 'Opinion', 'Prediction', 'Persuasion'], items: [
      { text: '"The company reported €2B revenue last year."', answer: 'Fact' }, { text: '"This is the best team in the industry."', answer: 'Opinion' },
      { text: '"It will triple by Christmas."', answer: 'Prediction' }, { text: '"Last chance — get in now!"', answer: 'Persuasion' },
      { text: '"The CEO bought €1M of shares in March."', answer: 'Fact' }, { text: '"Next year will be huge for this coin."', answer: 'Prediction' }] },
    check: ['l_src1', 'l_src2'], transfer: ['l_src3'], extra: 'clm1',
  },
  {
    id: 'biases', kind: 'lesson', title: 'FOMO, herding and the group chat', skills: ['psychology'], minutes: 8, difficulty: 'Foundation',
    objective: 'Recognise emotional persuasion and common biases in investment decisions.',
    description: 'FOMO, herding, confirmation bias, overconfidence and groupthink — and simple habits that counter them.',
    outcomes: ['Name common biases', 'Spot them in real messages', 'Use a habit that counters each'],
    hook: { creator: 'Your group chat (fictional)', claim: '🚀🚀🚀 Everyone\'s already up 40% on this, why aren\'t you in yet??', question: 'What is this message really asking you to feel?' },
    explain: [
      'FOMO (fear of missing out) makes waiting feel like losing. Herding makes the crowd\'s behaviour feel like evidence.',
      'Confirmation bias: we search for information that agrees with what we already want to believe. Overconfidence: our certainty runs ahead of our knowledge.',
      'Groupthink: in groups, early enthusiasm can silence doubts. People stay quiet to keep the mood.',
      'Counter-habits: write down your own view before discussing, look for the strongest argument against your idea, and compare your confidence with your actual results. These reduce the influence of biases — they don\'t eliminate them.',
    ],
    simpler: 'If a message makes you feel rushed or left out, that feeling is the message. Slow down and ask for evidence.',
    keyTerms: [{ term: 'Herding', def: 'Following others\' actions instead of your own analysis.' }, { term: 'Calibration', def: 'How well your confidence matches your accuracy.' }],
    visual: { kind: 'claims', title: 'Bias → counter-habit', rows: [['FOMO', 'Wait 24 hours before acting'], ['Herding', 'Ask: what evidence, apart from popularity?'], ['Confirmation bias', 'Write the bear case first'], ['Groupthink', 'Record private views before discussing']] },
    practice: { kind: 'sort', title: 'Which bias does each message show?', categories: ['FOMO', 'Herding', 'Confirmation bias', 'Overconfidence'], items: [
      { text: '"Last chance before it moons!"', answer: 'FOMO' }, { text: '"Everyone in the club already bought."', answer: 'Herding' },
      { text: '"I only follow accounts that are bullish on it."', answer: 'Confirmation bias' }, { text: '"I\'m 100% sure this can\'t go down."', answer: 'Overconfidence' }] },
    check: ['l_bi1', 'l_bi2'], transfer: ['l_bi3'], extra: 'bia1',
  },
  {
    id: 'diversification', kind: 'lesson', title: 'Diversification and concentration', skills: ['diversification', 'risk'], minutes: 8, difficulty: 'Foundation',
    objective: 'Understand how spreading investments changes the impact of a single loss.',
    description: 'Position sizing, hidden concentration and why one viral idea shouldn\'t decide everything.',
    outcomes: ['Calculate the portfolio impact of one loss', 'Spot hidden concentration', 'Explain what diversification can and cannot do'],
    hook: { creator: '@AllInAndy (fictional)', claim: 'Diversification is for people who don\'t know what they\'re doing. Go all in on your best idea.', question: 'What happens to you if your "best idea" is wrong?' },
    explain: [
      'Diversification means spreading money across investments that don\'t all move together, so one bad outcome hurts less.',
      'If you own one stock and it falls 50%, you lose 50%. If it is one of ten equal positions, the same fall costs you 5%.',
      'Owning many tickers is not the same as being diversified: five AI chip stocks can fall together. Diversify across sources of risk.',
      'Diversification reduces company-specific risk; it cannot remove market-wide risk. And it does not guarantee profits.',
    ],
    simpler: 'Don\'t carry all your eggs in one basket — and make sure your baskets aren\'t all tied to the same rope.',
    keyTerms: [{ term: 'Concentration', def: 'A large share of money in one investment or theme.' }, { term: 'Correlation', def: 'How much two investments tend to move together.' }],
    visual: { kind: 'bars', title: 'Portfolio loss if one holding falls 50%', unit: '%', data: [{ name: '1 holding', value: -50 }, { name: '5 holdings', value: -10 }, { name: '10 holdings', value: -5 }, { name: '20 holdings', value: -2.5 }], caption: 'Equal-weight positions, only one holding falls. Illustrative arithmetic.' },
    practice: { kind: 'portfolio', title: 'Concentration simulator' },
    check: ['l_dv1', 'l_dv2'], transfer: ['l_dv3'], extra: 'dia3',
  },
  {
    id: 'no-ai-challenge', kind: 'challenge', title: 'Independent TikTok investment challenge', skills: ['hypothesis', 'evidence', 'valuation', 'risk'], minutes: 15, difficulty: 'Advanced',
    objective: 'Apply newly developed financial knowledge to a different investment recommendation without AI assistance.',
    description: 'The No-AI Challenge: a new fictional company (GreenGrid), new data, no AI conclusion. Graded against a transparent rubric.',
    outcomes: ['Identify the claim', 'Choose relevant evidence', 'Interpret data independently', 'Reach a reasoned conclusion'],
  },
];

export const lessonById = (id: string) => LESSONS.find(l => l.id === id);

// Which lessons address which skill (used by the rule-based planner).
export const SKILL_LESSONS: Record<string, string[]> = {
  valuation: ['price-value', 'pe-multiples'], profitability: ['revenue-profit'], statements: ['revenue-profit'], cashflow: ['cashflow'],
  debt: ['debt'], risk: ['scenarios', 'debt'], sources: ['sources'], evidence: ['sources'], psychology: ['biases'], diversification: ['diversification'],
  market: [], hypothesis: [],
};
// Lesson prerequisites: added only if the prerequisite skill was demonstrated weak.
export const LESSON_PREREQ: Record<string, { lesson: string; skill: string }> = {
  'price-value': { lesson: 'revenue-profit', skill: 'profitability' },
  'pe-multiples': { lesson: 'price-value', skill: 'valuation' },
  'scenarios': { lesson: 'price-value', skill: 'valuation' },
};
// Interests from onboarding -> skills, used when no assessment evidence exists.
export const TOPIC_SKILLS: Record<string, string[]> = {
  'Stocks': ['valuation', 'profitability'], 'ETFs': ['diversification'], 'Cryptocurrencies': ['sources', 'psychology'], 'Long-term investing': ['diversification', 'valuation'],
  'Company analysis': ['profitability', 'cashflow'], 'Financial markets': ['risk'], 'Behavioral economics': ['psychology'], 'Risk management': ['risk', 'debt'],
};
