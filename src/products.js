// Real products, compared on published facts only. The data files in /data carry their source and the date checked.
// This ranks by numbers the user can verify; it does not say a product is right for anyone.

// Life insurers: share of individual death claims paid (by number and by amount), with how many claims that is based on.
export function lifeInsurerTable(data, { minClaims = 1000 } = {}) {
  const rows = data.insurers.filter((x) => x.claims >= minClaims && x.paidPctNo != null)
    .map((x) => ({ ...x, score: (x.paidPctNo + x.paidPctAmt) / 2 }))
    .sort((a, b) => b.score - a.score);
  const small = data.insurers.filter((x) => x.claims > 0 && x.claims < minClaims).map((x) => x.insurer);
  return { rows, smallSample: small, industry: data.industry, source: data.source, url: data.url, checked: data.checked,
    howToRead: "Look at both: claims paid by NUMBER shows how often families get paid; by AMOUNT shows whether big claims are paid too. Also check the premium, the policy wording and that you disclose your health and habits honestly." };
}

// Health insurers: incurred claims ratio. Too low can mean strict claims or costly premiums; above 100% means losses and likely price rises.
export function healthInsurerTable(data) {
  const band = (v) => (v < 50 ? "Low: check claim rejections and premium" : v <= 90 ? "Balanced" : v <= 100 ? "High: premium rises likely" : "Over 100%: loss-making on health");
  const rows = data.insurers.map((x) => ({ ...x, band: band(x.icr2425) })).sort((a, b) => Math.abs(a.icr2425 - 75) - Math.abs(b.icr2425 - 75));
  return { rows, source: data.source, url: data.url, checked: data.checked,
    howToRead: "Incurred claims ratio = claims paid / premium earned. Around 60-90% is usually healthy. Compare network hospitals in your city, room-rent limits, waiting periods and co-pay too." };
}

// Credit cards: yearly value for a person's own monthly spending, after fees (with 18% GST).
export function cardValues(data, spend, { amazonPrime = true, carriesBalance = false } = {}) {
  const yearly = Object.fromEntries(data.categories.map((c) => [c, (spend[c] || 0) * 12]));
  const totalYear = Object.values(yearly).reduce((a, b) => a + b, 0);
  const rows = data.cards.map((c) => {
    if (!c.rates) return { ...c, value: null, reason: "Points value depends on how you redeem, so it is not estimated" };
    const rate = (k) => (k === "amazon" && !amazonPrime && c.amazonNonPrime != null ? c.amazonNonPrime : c.rates[k] || 0);
    const rewards = data.categories.reduce((s, k) => s + yearly[k] * rate(k), 0);
    const waived = c.waiverSpend != null && c.waiverSpend > 0 && totalYear >= c.waiverSpend;
    const feeLater = (c.annualFee === 0 || waived ? 0 : c.annualFee) * 1.18;
    const feeYear1 = (c.joiningFee || 0) * 1.18;
    const forexCost = yearly.international * (c.forexMarkup ?? 0.035);
    return { ...c, rewards, feeYear1, feeLater, forexCost, valueYear1: rewards - feeYear1 - forexCost, value: rewards - feeLater - forexCost, waiverUnknown: c.waiverSpend == null };
  });
  const ranked = rows.filter((r) => r.value != null).sort((a, b) => b.value - a.value);
  const warnings = [];
  if (carriesBalance) warnings.unshift("You carry a card balance. Interest of about 3.75% a month (45% a year) wipes out every reward. Clear the dues before choosing a new card.");
  if (totalYear < 60000) warnings.push("You spend little on cards: a lifetime-free card is usually enough.");
  warnings.push("Monthly cashback caps and excluded categories are not counted, so real value can be lower. Read the bank's MITC before applying.");
  return { ranked, notEstimated: rows.filter((r) => r.value == null), totalYearSpend: totalYear, warnings, checked: data.checked, note: data.note };
}
