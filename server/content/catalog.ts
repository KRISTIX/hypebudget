// Central product catalog: skills, research analyses, credit packages and plans.
// Prices are seeded into the database from here; the running app reads them from the DB (admin-editable).

export const SKILLS = [
  { id: 'statements', name: 'Financial statement understanding', short: 'Statements', prereqs: [] as string[], description: 'Reading income statements, balance sheets and cash flow statements.' },
  { id: 'profitability', name: 'Revenue and profitability', short: 'Profitability', prereqs: [], description: 'Telling sales apart from profit, and reading profit margins.' },
  { id: 'valuation', name: 'Company valuation', short: 'Valuation', prereqs: ['profitability'], description: 'Price versus value: P/E, P/S and what a multiple implies.' },
  { id: 'cashflow', name: 'Cash flow interpretation', short: 'Cash flow', prereqs: ['statements'], description: 'Why accounting profit and cash generation differ.' },
  { id: 'debt', name: 'Debt and financial stability', short: 'Debt', prereqs: ['statements'], description: 'Leverage, interest costs, maturities and liquidity.' },
  { id: 'risk', name: 'Risk and uncertainty', short: 'Risk', prereqs: [], description: 'Downside, scenarios and the limits of forecasts.' },
  { id: 'diversification', name: 'Diversification', short: 'Diversification', prereqs: ['risk'], description: 'Concentration and spreading risk across holdings.' },
  { id: 'sources', name: 'Source credibility', short: 'Sources', prereqs: [], description: 'Facts versus opinions, incentives and evidence quality.' },
  { id: 'psychology', name: 'Investment psychology', short: 'Psychology', prereqs: [], description: 'FOMO, herding, overconfidence and other biases.' },
  { id: 'market', name: 'Market and industry understanding', short: 'Market', prereqs: [], description: 'Industry growth versus individual company success.' },
  { id: 'hypothesis', name: 'Investment hypothesis development', short: 'Hypothesis', prereqs: ['evidence'], description: 'Stating a thesis and what would disprove it.' },
  { id: 'evidence', name: 'Evidence-based decision-making', short: 'Evidence', prereqs: [], description: 'Weighing supporting and contradicting evidence.' },
];
export const SKILL_IDS = SKILLS.map(s => s.id);

export type AssetType = 'stock' | 'etf' | 'crypto';
export const DIMENSIONS = ['business', 'health', 'profitability', 'valuation', 'risk', 'evidence'] as const;
export const DIMENSION_LABELS: Record<string, string> = {
  business: 'Business quality', health: 'Financial health', profitability: 'Profitability',
  valuation: 'Valuation', risk: 'Risk exposure', evidence: 'Evidence quality',
};

// source: 'text' = works on the submitted content itself; 'financial' = needs a financial data source.
export const ANALYSES = [
  { id: 'claims', name: 'TikTok Claim Verification', icon: 'BadgeCheck', cost: 5, source: 'text', complexity: 'Beginner', assetTypes: ['stock', 'etf', 'crypto'],
    short: 'Separates facts, predictions and opinions in the video and checks what evidence exists.',
    investigates: ['Factual claims', 'Predictions', 'Opinions', 'Unsupported statements', 'Contradictions', 'Available evidence'],
    learns: ['Distinguish facts from forecasts', 'Understand verification', 'Recognize unsupported claims'], skills: ['sources', 'evidence'], dims: ['evidence'] },
  { id: 'influencer', name: 'Influencer Credibility & Incentives', icon: 'UserSearch', cost: 5, source: 'text', complexity: 'Beginner', assetTypes: ['stock', 'etf', 'crypto'],
    short: 'Looks for sponsorship disclosures, incentives and transparency. Unknowns stay labeled unknown.',
    investigates: ['Sponsorship disclosures', 'Affiliate relationships', 'Financial incentives', 'Source transparency', 'Conflicts of interest'],
    learns: ['Understand conflicts of interest', 'Evaluate source credibility', 'Popularity is not expertise'], skills: ['sources', 'psychology'], dims: ['evidence'] },
  { id: 'financials', name: 'Company Financials', icon: 'BarChart3', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock'],
    short: 'Revenue, gross, operating and net profit, margins and how they changed.',
    investigates: ['Revenue', 'Gross profit', 'Operating profit', 'Net profit', 'Profit margins', 'Historical growth'],
    learns: ['Revenue versus profit', 'Interpret profitability', 'Why growth alone is insufficient'], skills: ['profitability', 'statements'], dims: ['profitability'] },
  { id: 'business', name: 'Business Model Analysis', icon: 'Boxes', cost: 10, source: 'financial', complexity: 'Beginner', assetTypes: ['stock'],
    short: 'How the company earns money, who pays it, and what it depends on.',
    investigates: ['How the company earns money', 'Main products', 'Revenue streams', 'Customer segments', 'Dependencies', 'Competitive advantages'],
    learns: ['Understand business models', 'Identify key assumptions', 'Evaluate sustainability'], skills: ['market', 'hypothesis'], dims: ['business'] },
  { id: 'debt', name: 'Debt & Financial Health', icon: 'Landmark', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock'],
    short: 'Debt, cash, interest costs, maturities and liquidity.',
    investigates: ['Total debt', 'Cash reserves', 'Debt-to-equity', 'Interest expenses', 'Debt maturity', 'Liquidity'],
    learns: ['Understand debt', 'Recognize financial fragility', 'Impact of interest rates'], skills: ['debt', 'statements'], dims: ['health', 'risk'] },
  { id: 'valuation', name: 'Stock Valuation', icon: 'Scale', cost: 20, source: 'financial', complexity: 'Advanced', assetTypes: ['stock'],
    short: 'P/E, P/S, history and peers: what the current price already assumes.',
    investigates: ['P/E ratio', 'P/S ratio', 'Historical valuation', 'Comparable companies', 'Growth expectations', 'Valuation assumptions'],
    learns: ['Understand valuation', 'Price versus value', 'Good company, unattractive price'], skills: ['valuation'], dims: ['valuation'] },
  { id: 'cashflow', name: 'Cash Flow Analysis', icon: 'Waves', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock'],
    short: 'Operating, investing and financing cash flow, and free cash flow with methodology.',
    investigates: ['Operating cash flow', 'Investing cash flow', 'Financing cash flow', 'Free cash flow', 'Capital expenditures'],
    learns: ['Profit versus cash flow', 'Cash generation and sustainability'], skills: ['cashflow', 'statements'], dims: ['health'] },
  { id: 'competitors', name: 'Competitor Analysis', icon: 'Users', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock'],
    short: 'Comparable companies: growth, margins, leverage and valuation side by side.',
    investigates: ['Comparable companies', 'Market position', 'Profitability differences', 'Valuation differences', 'Sector risks'],
    learns: ['Relative performance', 'Context matters'], skills: ['market', 'valuation'], dims: ['business', 'valuation'] },
  { id: 'risk', name: 'Investment Risk Analysis', icon: 'ShieldAlert', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock', 'etf', 'crypto'],
    short: 'Market, business, liquidity, valuation, leverage and information risks.',
    investigates: ['Market risk', 'Business risk', 'Liquidity risk', 'Valuation risk', 'Concentration risk', 'Leverage', 'Regulatory uncertainty', 'Information uncertainty'],
    learns: ['Risk and uncertainty', 'Downside exposure', 'Recognize missing information'], skills: ['risk', 'debt'], dims: ['risk', 'health'] },
  { id: 'bias', name: 'Behavioral Bias Analysis', icon: 'Brain', cost: 5, source: 'text', complexity: 'Beginner', assetTypes: ['stock', 'etf', 'crypto'],
    short: 'Spots persuasion patterns in the content: FOMO, herding, anchoring and more.',
    investigates: ['FOMO', 'Herding', 'Confirmation bias', 'Overconfidence', 'Anchoring', 'Authority bias', 'Groupthink'],
    learns: ['Recognize emotional persuasion', 'Understand cognitive biases', 'Separate social influence from evidence'], skills: ['psychology'], dims: ['evidence'] },
  { id: 'industry', name: 'Market & Industry Analysis', icon: 'Factory', cost: 15, source: 'financial', complexity: 'Intermediate', assetTypes: ['stock'],
    short: 'Industry conditions, competition and economic factors.',
    investigates: ['Industry conditions', 'Competitive environment', 'Economic factors', 'Market trends', 'Sector risks'],
    learns: ['Industry and macro influences', 'Industry growth is not company success'], skills: ['market'], dims: ['business'] },
  { id: 'scenarios', name: 'Scenario Simulation', icon: 'GitBranch', cost: 20, source: 'financial', complexity: 'Advanced', assetTypes: ['stock'],
    short: 'Clearly labeled hypothetical optimistic, base, pessimistic and severe scenarios.',
    investigates: ['Optimistic scenario', 'Base scenario', 'Pessimistic scenario', 'Severe downside scenario'],
    learns: ['Financial uncertainty', 'Explore assumptions', 'Forecasts are not guarantees'], skills: ['risk', 'valuation'], dims: ['valuation', 'risk'] },
  { id: 'full', name: 'Full Investment Research Report', icon: 'FileStack', cost: 75, source: 'financial', complexity: 'Advanced', assetTypes: ['stock'],
    short: 'Bundle: claim verification, business model, financials, debt, valuation, cash flow and risk.',
    investigates: ['Claim verification', 'Business model', 'Financial performance', 'Financial health', 'Valuation', 'Cash flow', 'Major risks', 'Evidence quality', 'Balanced conclusion'],
    learns: ['Everything in the included modules'], skills: ['valuation', 'profitability', 'cashflow', 'debt', 'risk', 'sources'], dims: [] as string[] },
];
export const BUNDLE_MODULES = ['claims', 'business', 'financials', 'debt', 'valuation', 'cashflow', 'risk'];
export const analysisById = (id: string) => ANALYSES.find(a => a.id === id);

export const PRODUCTS = [
  { id: 'credits_100', type: 'credit_pack', name: 'Starter Pack', description: '100 HypeCredits. One-time purchase, never expire.', price: 199, credits: 100 },
  { id: 'credits_300', type: 'credit_pack', name: 'Research Pack', description: '300 HypeCredits. One-time purchase, never expire.', price: 499, credits: 300 },
  { id: 'credits_750', type: 'credit_pack', name: 'Advanced Pack', description: '750 HypeCredits. One-time purchase, never expire.', price: 999, credits: 750 },
  { id: 'credits_1800', type: 'credit_pack', name: 'Expert Pack', description: '1,800 HypeCredits. One-time purchase, never expire.', price: 1999, credits: 1800 },
  { id: 'session_single', type: 'learning_session', name: 'Individual learning session', description: 'Permanent access to one personalized learning session.', price: 249, credits: 0 },
  { id: 'plan_pro', type: 'subscription', name: 'Research Pro', description: '600 extra research HC every billing month. Analysis access only.', price: 699, credits: 600, interval: 'month' },
  { id: 'plan_learn', type: 'subscription', name: 'Research + Learn', description: 'Everything in Research Pro plus the full active personalized study plan.', price: 1299, credits: 600, interval: 'month' },
];

export const FREE_CREDITS = 100;
export const REFILL_DAYS = 14;
export const DAY = 86_400_000;
export const COACH_DAILY_LIMIT = 40;
