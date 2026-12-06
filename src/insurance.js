// Life, health and other cover. Life cover uses ma'am's needs-based method (I&R sheet).
import { pvAnnuity, pvBlock, pv, realRate, rate, discount } from "./tvm.js";

/**
 * Needs-based life cover.
 * opts.real          real rate for living expenses
 * opts.eduReal       real rate for education (default = real)
 * opts.nominal       normal return (used for amounts already in future rupees)
 * opts.futureAtReal  ma'am's class sheet discounts even future-rupee amounts at the real rate; true copies that
 */
export function lifeCoverNeed(o) {
  const due = o.due !== false, real = o.real, eduReal = o.eduReal ?? real, nominal = o.nominal ?? real;
  const years = Math.max(0, o.years);
  const household = (o.householdYearly || 0) * (1 - (o.dropShare || 0));
  const pvHousehold = pvAnnuity(household, real, years, due);                                     // I&R!C37
  const pvEducation = (o.education || []).reduce((s, e) => s + pvBlock(e.perYear, eduReal, e.fromYear, e.toYear, due), 0); // C38
  const oneTime = (o.oneTime || []).map((g) => {
    const r = g.future && !o.futureAtReal ? nominal : real;
    return { ...g, pv: g.amount ? discount(g.amount, r, g.years) : 0 };                           // C39
  });
  const pvOneTime = oneTime.reduce((s, g) => s + g.pv, 0);
  let spouseAtRet = 0, pvSpouse = 0;
  if (o.spouse && o.spouse.yearly) {
    const r = o.spouse.future && !o.futureAtReal ? nominal : real;
    spouseAtRet = pvAnnuity(o.spouse.yearly, r, o.spouse.yearsAfter, due);                       // C40
    pvSpouse = discount(spouseAtRet, r, o.spouse.yearsToRetirement ?? years);                       // C41
  }
  const needs = pvHousehold + pvEducation + pvOneTime + pvSpouse;
  const total = needs + (o.loans || 0) - (o.assets || 0);                                           // C42
  const gap = total - (o.existingCover || 0);
  return { householdAfterDeath: household, pvHousehold, pvEducation, oneTime, pvOneTime, spouseAtRet, pvSpouse, needs,
    loans: o.loans || 0, assets: o.assets || 0, totalNeed: Math.max(0, total), existingCover: o.existingCover || 0,
    gap: Math.max(0, gap), suggestedCover: roundUp(Math.max(0, gap), 2500000) };
}

// Human life value: today's value of the income the family would lose (after the person's own spending).
export function humanLifeValue({ yearlyIncome, ownShare = 0.25, raise = 0.05, discountRate = 0.08, years }) {
  if (years <= 0) return 0;
  const net = yearlyIncome * (1 - ownShare), g = raise, r = discountRate;
  return Math.abs(r - g) < 1e-12 ? net * years / (1 + r) : net * (1 - ((1 + g) / (1 + r)) ** years) / (r - g);
}

export function healthCoverNeed({ city = "metro", familySize = 1, parents = 0, own = 0, employer = 0, hasSuperTopUp = false }, rules) {
  const base = familySize > 1 ? (city === "metro" ? rules.metroFamilyFloater : rules.familyFloater) : rules.individual;
  const parentsCover = parents > 0 ? rules.seniorParent : 0;
  const notes = [];
  if (employer && !own) notes.push("Employer cover ends when you leave the job. Buy your own family floater too.");
  if (!hasSuperTopUp) notes.push("A super top-up adds large cover at a low premium above your base policy.");
  if (parents > 0) notes.push("Keep a separate policy for parents, so their claims do not use up the family's cover.");
  return { suggestedFamilyCover: base, gap: Math.max(0, base - own), suggestedParentsCover: parentsCover, notes };
}

// Yearly return (IRR) of an endowment / money-back style policy: premiums at the start of each year, maturity at the end.
export function policyReturn({ yearlyPremium, premiumYears, maturityValue, yearsToMaturity }) {
  if (!yearlyPremium || !maturityValue) return null;
  const f = (r) => pv(r, premiumYears, -yearlyPremium, 0, 1) - discount(maturityValue, r, yearsToMaturity); // > 0 when r is too high
  let lo = -0.5, hi = 1;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; (f(m) > 0 ? (hi = m) : (lo = m)); }
  return (lo + hi) / 2;
}

const roundUp = (x, step) => Math.ceil(x / step) * step;
export { rate };
