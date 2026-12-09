// Rule-based reading of TikTok text (transcript, caption or typed claim). Deterministic and explainable:
// it only labels what is literally in the text and never invents facts about the creator or the asset.

export const RX = {
  forecast: /(\b\d+(\.\d+)?\s?(%|x\b|times\b))|\b(double|triple|10x|50x|100x|to the moon|moon|skyrocket|explode|go(ing)? up|will (rise|grow|hit|reach|pump)|price target|next (big|major))\b/i,
  guaranteed: /\b(guarantee[sd]?|can'?t lose|cannot lose|risk[- ]free|no risk|sure thing|easy money|free money|100% safe|can'?t go wrong|zero risk)\b/i,
  urgency: /\b(don'?t (want to )?miss|before it'?s too late|last chance|now or never|regret|fomo|act now|get in now|right now|you'?ll regret)\b/i,
  popularity: /\b(everyone|everybody|all over (tiktok|the internet)|viral|trending|whales? (are )?buying|the crowd|talking about it)\b/i,
  opinion: /\b(i think|i believe|in my opinion|i feel|imo|my take|i reckon)\b/i,
  factual: /\b(has (increased|grown|risen|fallen|decreased|doubled)|increased by|reported|revenue|earnings|profit|grew|rose|fell|was up|was down|supply is)\b/i,
  disclosure: /(#ad\b|#sponsored|\bsponsored\b|paid partnership|\baffiliate\b|link in (my )?bio|use my code|promo code)/i,
  nfa: /not financial advice|\bnfa\b/i,
  authority: /\b(experts?|insiders?|analysts? (say|agree)|wall street|billionaires?|smart money)\b/i,
  recommendation: /\b(buy|get in|load up|all in|grab some|invest in|you need to own)\b/i,
};

export const splitSentences = (text: string) =>
  text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+|\s+[-–]\s+/).map(s => s.trim()).filter(s => s.length > 3);

export type ClaimType = 'factual' | 'prediction' | 'opinion' | 'persuasion' | 'social_proof' | 'recommendation' | 'guarantee';
export const CLAIM_LABEL: Record<ClaimType, string> = {
  factual: 'Factual claim (checkable)', prediction: 'Prediction / forecast', opinion: 'Opinion', persuasion: 'Emotional persuasion',
  social_proof: 'Popularity appeal', recommendation: 'Recommendation', guarantee: 'Guaranteed-return language',
};

/** Classify a sentence. `confident` is true only when a strong, unambiguous marker is present. */
export function classify(s: string): { type: ClaimType; confident: boolean } {
  if (RX.guaranteed.test(s)) return { type: 'guarantee', confident: true };
  if (RX.forecast.test(s) && /\b(could|will|going to|gonna|might|should|next)\b/i.test(s)) return { type: 'prediction', confident: true };
  if (RX.urgency.test(s)) return { type: 'persuasion', confident: true };
  if (RX.popularity.test(s)) return { type: 'social_proof', confident: true };
  if (RX.factual.test(s) && /\d/.test(s)) return { type: 'factual', confident: true };
  if (RX.opinion.test(s)) return { type: 'opinion', confident: true };
  if (RX.recommendation.test(s)) return { type: 'recommendation', confident: false };
  if (RX.forecast.test(s)) return { type: 'prediction', confident: false };
  return { type: 'opinion', confident: false };
}

export function detectAssetType(text: string): 'stock' | 'etf' | 'crypto' {
  if (/\b(coin|token|crypto|bitcoin|btc|eth|ethereum|blockchain|memecoin|altcoin|solana|defi)\b/i.test(text)) return 'crypto';
  if (/\b(etf|index fund|tracker fund)\b/i.test(text)) return 'etf';
  return 'stock';
}

/** Candidate asset names: $TICKERS and "Name stock/coin/token/ETF/shares". Low confidence by design: the user confirms. */
export function detectAssets(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\$([A-Z]{1,6})\b/g)) out.add(m[1]);
  for (const m of text.matchAll(/\b([A-Z][A-Za-z0-9]+(?:\s[A-Z][A-Za-z0-9]+)?)\s+(stock|shares|coin|token|ETF)\b/g)) out.add(m[1]);
  for (const m of text.matchAll(/\b(?:buy|about|in|on)\s+([A-Z][A-Za-z0-9]{2,})\b/g)) if (!/^(The|This|That|It|I|My|You)$/.test(m[1])) out.add(m[1]);
  // Hashtags like #nvidia often name the asset when the speech never does. ponytail: stoplist of generic finance tags, grow it as needed.
  for (const m of text.matchAll(/#([A-Za-z][A-Za-z0-9]{2,20})\b/g))
    if (!GENERIC_TAGS.test(m[1])) out.add(m[1][0].toUpperCase() + m[1].slice(1));
  return [...out].slice(0, 4);
}
const GENERIC_TAGS = /^(fyp|foryou|foryoupage|viral|trending|xyzbca|stock|stocks|stockmarket|investing|investment|investor|invest|finance|money|crypto|trading|trader|daytrading|wallstreet|wealth|rich|financialfreedom|personalfinance|ad|sponsored|nfa|tech|ai|news|economy|market|markets|options|bullish|bearish|fy|parati|edutok|learnontiktok|moneytok|fintok|stocktok)$/i;

export function preliminary(text: string) {
  const sentences = splitSentences(text);
  const find = (rx: RegExp) => sentences.find(s => rx.test(s)) ?? null;
  const assetType = detectAssetType(text);
  const candidates = detectAssets(text);
  const forecast = find(RX.forecast);
  const mainClaim = sentences.find(s => RX.forecast.test(s) || RX.recommendation.test(s)) ?? sentences[0] ?? '';
  const signals = [
    find(RX.guaranteed) && { type: 'guarantee', label: 'Guaranteed-return language', quote: find(RX.guaranteed) },
    find(RX.urgency) && { type: 'urgency', label: 'Urgency / fear of missing out', quote: find(RX.urgency) },
    find(RX.popularity) && { type: 'popularity', label: 'Popularity used as evidence', quote: find(RX.popularity) },
    find(RX.authority) && { type: 'authority', label: 'Appeal to unnamed authority', quote: find(RX.authority) },
    find(RX.disclosure) && { type: 'disclosure', label: 'Possible sponsorship / affiliate wording', quote: find(RX.disclosure) },
  ].filter(Boolean) as any[];
  const limitations = [
    'This free check reads only the text provided. It has not verified any number or fact yet.',
    forecast ? 'The content includes an explicit price forecast. Forecasts are opinions about the future, not evidence.' : null,
    !RX.disclosure.test(text) ? 'No sponsorship or affiliate disclosure appears in the text. That is unknown, not proof either way.' : null,
    sentences.length < 2 ? 'Very little content was provided. A fuller transcript gives better research.' : null,
  ].filter(Boolean);
  return {
    assetType, candidates, mainClaim, hasForecast: !!forecast, forecastText: forecast,
    hasGuarantee: RX.guaranteed.test(text), guaranteeText: find(RX.guaranteed), signals, limitations,
    sufficient: text.trim().length >= 20 && !!mainClaim,
    claims: sentences.slice(0, 12).map(s => ({ text: s, ...classify(s) })),
  };
}
