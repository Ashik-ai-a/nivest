// Portfolio maths from ma'am's portfolio sheets (Portfolio Analysis, Efficient Frontier, 3, 4, 7, 14, 15, 19, 20).
export const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
export const variance = (x) => { const m = mean(x); return x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1); };
export const sd = (x) => Math.sqrt(variance(x));
export const covariance = (x, y) => { const a = mean(x), b = mean(y); return x.reduce((s, v, i) => s + (v - a) * (y[i] - b), 0) / (x.length - 1); };
export const correlation = (x, y) => covariance(x, y) / (sd(x) * sd(y));
export const returnsFromPrices = (p) => p.slice(1).map((v, i) => (v - p[i]) / p[i] * 100);
export const beta = (x, m) => correlation(x, m) * sd(x) / sd(m);
export const capm = (rf, b, rm) => rf + b * (rm - rf);
export const alpha = (actual, rf, b, rm) => actual - capm(rf, b, rm);
export const valuation = (a) => (Math.abs(a) < 1e-9 ? "Correctly valued: hold" : a > 0 ? "Undervalued: buy" : "Overvalued: sell");

export const twoAsset = (w1, r1, r2, s1, s2, rho) => {
  const w2 = 1 - w1;
  return { ret: w1 * r1 + w2 * r2, risk: Math.sqrt(Math.max(0, w1 ** 2 * s1 ** 2 + w2 ** 2 * s2 ** 2 + 2 * w1 * w2 * s1 * s2 * rho)) };
};
export const gmvpWeight = (s1, s2, cov) => (s2 ** 2 - cov) / (s1 ** 2 + s2 ** 2 - 2 * cov);
export const tangencyWeight = (r1, r2, s1, s2, cov, rf) => {
  const a = r1 - rf, b = r2 - rf;
  return (a * s2 ** 2 - b * cov) / (a * s2 ** 2 + b * s1 ** 2 - (a + b) * cov);
};
export function portfolioRisk(w, cov) {
  let v = 0;
  for (let i = 0; i < w.length; i++) for (let j = 0; j < w.length; j++) v += w[i] * w[j] * cov[i][j];
  return Math.sqrt(v);
}
// CML: risk-free + market portfolio M.
export const cmlReturn = (rf, rm, sm, sp) => rf + sp * (rm - rf) / sm;
export const cmlWeightsForRisk = (sm, sp) => ({ market: sp / sm, riskFree: 1 - sp / sm });
export const cmlWeightsForReturn = (rf, rm, rp) => ({ riskFree: (rm - rp) / (rm - rf), market: 1 - (rm - rp) / (rm - rf) });
export const systematicShare = (b, sm, sp) => (b ** 2 * sm ** 2) / sp ** 2;

// Fund performance (sheets 19 and 20).
export const sharpe = (r, rf, s) => (r - rf) / s;
export const treynor = (r, rf, b) => (r - rf) / b;
export const sortino = (r, rf, down) => (r - rf) / down;
export const informationRatio = (r, rm, te) => (r - rm) / te;
export const mSquare = (r, rf, s, sm) => rf + (r - rf) / s * sm;
export const netSelectivity = (r, rf, s, rm, sm) => r - (rf + s / sm * (rm - rf));
export function downsideRisk(x) { const m = mean(x); return Math.sqrt(x.filter((v) => v < m).reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1)); }
export const trackingError = (x, m) => sd(x.map((v, i) => v - m[i]));

// Rebalancing check: how far each asset has drifted from target.
export function rebalance(values, targets, band = 0.05) {
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.keys(targets).map((k) => {
    const w = (values[k] || 0) / total, diff = w - targets[k];
    return { asset: k, now: w, target: targets[k], move: -diff * total, action: Math.abs(diff) > band ? (diff > 0 ? "Sell / stop buying" : "Buy more") : "Within band" };
  });
}
