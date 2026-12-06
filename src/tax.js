// Income tax for a resident individual: old vs new regime, with HRA, deductions, capital gains, rebate, surcharge and cess.
// A planning estimate, not a tax return: it leaves out rare cases (agricultural income, losses carried forward, lottery income).
import { TAX_RULES, CURRENT_TAX_YEAR } from "./taxRules.js";

export function slabTax(income, slabs) {
  let tax = 0, prev = 0;
  for (const [upTo, rate] of slabs) { if (income <= prev) break; tax += (Math.min(income, upTo) - prev) * rate; prev = upTo; }
  return tax;
}

export function hraExemption({ basic = 0, hraReceived = 0, rentPaid = 0, metro = false }) {
  if (!hraReceived || !rentPaid) return 0;
  return Math.max(0, Math.min(hraReceived, rentPaid - 0.1 * basic, (metro ? 0.5 : 0.4) * basic));
}

const ageBand = (age) => (age >= 80 ? "above80" : age >= 60 ? "60to80" : "below60");

/** t: { age, grossSalary, basic, hraReceived, rentPaid, metro, otherIncome, savingsInterest, professionalTax,
 *       sec80C, sec80CCD1B, employerNps, healthSelf, healthParents, parentsSenior, homeLoanInterest, educationLoanInterest,
 *       equitySTCG, equityLTCG, otherLTCG } (all yearly rupees) */
export function computeTax(t, regime = "new", year = CURRENT_TAX_YEAR) {
  const R = TAX_RULES[year], rule = R[regime], age = t.age || 30, senior = age >= 60;
  const steps = [];
  const salary = t.grossSalary || 0;
  let salaryIncome = 0, deductions = 0;
  if (salary > 0) {
    let s = salary - Math.min(salary, rule.standardDeduction); steps.push(["Standard deduction", Math.min(salary, rule.standardDeduction)]);
    if (regime === "old") {
      const hra = hraExemption(t); s -= hra; if (hra) steps.push(["HRA exemption", hra]);
      const pt = Math.min(t.professionalTax || 0, rule.limits.professionalTax); s -= pt; if (pt) steps.push(["Professional tax", pt]);
    }
    salaryIncome = Math.max(0, s);
  }
  // Interest on a self-occupied home loan is allowed only in the old regime (loss up to 2 lakh set off).
  const homeLoss = regime === "old" ? Math.min(t.homeLoanInterest || 0, rule.limits.homeLoanInterestSelfOccupied) : 0;
  if (homeLoss) steps.push(["Home loan interest (self-occupied)", homeLoss]);
  const gross = Math.max(0, salaryIncome + (t.otherIncome || 0) + (t.savingsInterest || 0) - homeLoss);

  const nps2 = Math.min(t.employerNps || 0, rule.employerNpsPctOfBasic * (t.basic || 0));
  if (nps2) steps.push(["Employer NPS 80CCD(2)", nps2]);
  deductions += nps2;
  if (regime === "old") {
    const L = rule.limits;
    const parts = [
      ["80C (PF, PPF, ELSS, life premium, tuition, home loan principal)", Math.min(t.sec80C || 0, L.sec80C)],
      ["80CCD(1B) extra NPS", Math.min(t.sec80CCD1B || 0, L.sec80CCD1B)],
      ["80D health insurance (self and family)", Math.min(t.healthSelf || 0, senior ? L.sec80DSelfSenior : L.sec80DSelf)],
      ["80D health insurance (parents)", Math.min(t.healthParents || 0, t.parentsSenior ? L.sec80DParentsSenior : L.sec80DParents)],
      ["80E education loan interest", t.educationLoanInterest || 0],
      [senior ? "80TTB interest (senior)" : "80TTA savings interest", Math.min(t.savingsInterest || 0, senior ? L.sec80TTB : L.sec80TTA)],
    ];
    for (const [n, v] of parts) if (v) { steps.push([n, v]); deductions += v; }
  }
  const normal = Math.max(0, gross - deductions);

  // Special-rate capital gains (no deductions against them).
  const cg = R.capitalGains;
  let stcg = t.equitySTCG || 0, ltcgE = Math.max(0, (t.equityLTCG || 0) - cg.equityLTCGExempt), ltcgO = t.otherLTCG || 0;
  const totalIncome = normal + stcg + ltcgE + ltcgO + Math.min(t.equityLTCG || 0, cg.equityLTCGExempt);
  // A resident can use any unused basic exemption against these gains.
  const slabs = regime === "new" ? rule.slabs : rule.slabs[ageBand(age)];
  let unused = Math.max(0, slabs[0][0] - normal);
  for (const k of ["stcg", "ltcgO", "ltcgE"]) {
    const use = Math.min(unused, k === "stcg" ? stcg : k === "ltcgO" ? ltcgO : ltcgE); unused -= use;
    if (k === "stcg") stcg -= use; else if (k === "ltcgO") ltcgO -= use; else ltcgE -= use;
  }
  let normalTax = slabTax(normal, slabs);
  const specialTax = stcg * cg.equitySTCG + ltcgE * cg.equityLTCG + ltcgO * cg.otherLTCG;

  // Rebate (87A; section 156 in the new Act).
  let rebate = 0;
  const rb = rule.rebate;
  if (totalIncome <= rb.maxIncome) rebate = Math.min(rb.max, regime === "new" ? normalTax : normalTax + stcg * cg.equitySTCG);
  else if (rb.marginalRelief && normal > rb.maxIncome && normalTax > normal - rb.maxIncome && totalIncome - normal === 0)
    rebate = normalTax - (normal - rb.maxIncome);                      // pay no more than the income above 12 lakh
  const taxBeforeSurcharge = normalTax + specialTax - rebate;

  // Surcharge with marginal relief at each threshold.
  const band = [...rule.surcharge].reverse().find(([th]) => totalIncome > th);
  let surcharge = 0;
  if (band) {
    const [th, rate] = band;
    surcharge = (normalTax - rebate) * rate + specialTax * Math.min(rate, cg.specialSurchargeCap);
    const prevRate = ([...rule.surcharge].reverse().find(([x]) => th > x) || [0, 0])[1];
    const taxAtTh = slabTax(Math.min(normal, th), slabs);
    const limit = taxAtTh * (1 + prevRate) + (totalIncome - th);
    if (taxBeforeSurcharge + surcharge > limit && totalIncome - normal === 0) surcharge = Math.max(0, limit - taxBeforeSurcharge);
  }
  const cess = (taxBeforeSurcharge + surcharge) * R.cess;
  const total = Math.max(0, taxBeforeSurcharge + surcharge + cess);
  const income = salary + (t.otherIncome || 0) + (t.savingsInterest || 0) + (t.equitySTCG || 0) + (t.equityLTCG || 0) + (t.otherLTCG || 0);
  const marginal = (slabs.find(([upTo]) => normal < upTo) || slabs[slabs.length - 1])[1] * (1 + (band ? band[1] : 0)) * (1 + R.cess);
  return { regime, year, steps, income, grossTotalIncome: gross, deductions, taxableNormal: normal, totalIncome, normalTax, specialTax, rebate, surcharge, cess, total,
    effectiveRate: income ? total / income : 0, marginalRate: normal <= rb.maxIncome && regime === "new" ? 0 : marginal, monthly: total / 12 };
}

// Compare both regimes, show the saving, and the extra old-regime deductions needed to make it win.
export function compareRegimes(t, year = CURRENT_TAX_YEAR) {
  const n = computeTax(t, "new", year), o = computeTax(t, "old", year);
  const better = o.total < n.total ? "old" : "new";
  let breakEven = null;
  if (better === "new") {
    let lo = 0, hi = 5000000;
    const extra = (x) => computeTax({ ...t, educationLoanInterest: (t.educationLoanInterest || 0) + x }, "old", year).total; // any fully deductible amount
    if (extra(hi) < n.total) { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; extra(m) < n.total ? (hi = m) : (lo = m); } breakEven = hi; }
  }
  const L = TAX_RULES[year].old.limits, tips = [];
  if (better === "old" || breakEven !== null && breakEven < 100000) {
    const room80C = L.sec80C - Math.min(t.sec80C || 0, L.sec80C), roomNps = L.sec80CCD1B - Math.min(t.sec80CCD1B || 0, L.sec80CCD1B);
    if (room80C > 0) tips.push(`Unused 80C room: Rs ${Math.round(room80C).toLocaleString("en-IN")} (PPF, ELSS, EPF, tuition fees).`);
    if (roomNps > 0) tips.push(`Extra NPS under 80CCD(1B): up to Rs ${roomNps.toLocaleString("en-IN")} more.`);
  }
  if (!t.healthSelf) tips.push("Health insurance premium is deductible in the old regime (80D) and protects you in both.");
  if (t.basic && !t.employerNps) tips.push("Ask your employer about NPS through salary (80CCD(2)): it reduces tax in both regimes.");
  return { new: n, old: o, better, saving: Math.abs(n.total - o.total), breakEvenExtraDeductions: breakEven, tips, sources: TAX_RULES[year].sources, checked: TAX_RULES[year].checked };
}
