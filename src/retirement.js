// Retirement corpus, saving needed, earliest retirement age, how long money lasts (I&R sheet, Rinson, Desai).
import { pvAnnuity, realRate, grow, savingFor, sipFor, stepUpFirst, nper } from "./tvm.js";

export function corpusNeeded({ yearlyExpenseToday, spendingRatio = 1, inflation, yearsToRetire, yearsInRetirement, postReturn, due = true, inheritance = 0 }) {
  const expenseAtRetirement = grow(yearlyExpenseToday * spendingRatio, inflation, yearsToRetire);          // I&R!C45
  const r = realRate(postReturn, inflation);
  const corpus = pvAnnuity(expenseAtRetirement, r, yearsInRetirement, due) + inheritance / (1 + postReturn) ** yearsInRetirement; // C46
  return { expenseAtRetirement, realRate: r, corpus };
}

// Value at retirement of money saved so far plus a monthly SIP that rises `stepUp` once a year.
export function projectSavings({ lumpSum = 0, monthlySip = 0, stepUp = 0, annualReturn, years }) {
  const m = annualReturn / 12; let bal = lumpSum, sip = monthlySip;
  for (let mo = 1; mo <= Math.round(years * 12); mo++) {
    bal = bal * (1 + m) + sip;
    if (mo % 12 === 0) sip *= 1 + stepUp;
  }
  return bal;
}

export function retirementPlan(o) {
  const yearsToRetire = o.retirementAge - o.age, yearsIn = o.lifeExpectancy - o.retirementAge;
  const need = corpusNeeded({ yearlyExpenseToday: o.yearlyExpenseToday, spendingRatio: o.spendingRatio, inflation: o.inflation,
    yearsToRetire, yearsInRetirement: yearsIn, postReturn: o.postReturn, due: o.due !== false, inheritance: o.inheritance || 0 });
  const onTrack = projectSavings({ lumpSum: o.existingCorpus, monthlySip: o.monthlySipNow, stepUp: o.stepUp, annualReturn: o.preReturn, years: yearsToRetire });
  const gap = Math.max(0, need.corpus - onTrack);
  const res = {
    yearsToRetire, yearsInRetirement: yearsIn, ...need, projectedSavings: onTrack, gap,
    extraMonthlySip: sipFor(gap, o.preReturn, yearsToRetire),
    extraYearlySaving: savingFor(gap, o.preReturn, yearsToRetire, o.due !== false),                       // I&R!C47
    extraFirstYearIfStepUp10: stepUpFirst(gap, o.preReturn, 0.10, yearsToRetire, o.due !== false),
    // first monthly SIP that, raised 10% every year, builds the gap (month-by-month, exact)
    extraMonthlySipStepUp10: yearsToRetire > 0 ? gap / projectSavings({ monthlySip: 1, stepUp: 0.10, annualReturn: o.preReturn, years: yearsToRetire }) : 0,
  };
  res.earliestRetirementAge = earliestRetirement(o);
  res.moneyLastsYears = yearsMoneyLasts({ corpus: onTrack, yearlyExpense: need.expenseAtRetirement, postReturn: o.postReturn, inflation: o.inflation });
  return res;
}

// Earliest age at which what you are already saving covers the corpus needed at that age.
export function earliestRetirement(o, limits = { earliest: 40, latest: 75 }) {
  for (let a = Math.max(o.age + 1, limits.earliest); a <= limits.latest; a++) {
    if (a >= o.lifeExpectancy) break;
    const need = corpusNeeded({ yearlyExpenseToday: o.yearlyExpenseToday, spendingRatio: o.spendingRatio, inflation: o.inflation,
      yearsToRetire: a - o.age, yearsInRetirement: o.lifeExpectancy - a, postReturn: o.postReturn, due: o.due !== false }).corpus;
    const have = projectSavings({ lumpSum: o.existingCorpus, monthlySip: o.monthlySipNow, stepUp: o.stepUp, annualReturn: o.preReturn, years: a - o.age });
    if (have >= need) return a;
  }
  return null;
}

// Years a corpus lasts if spending rises with inflation (withdrawn at the start of each year).
export function yearsMoneyLasts({ corpus, yearlyExpense, postReturn, inflation }) {
  if (!yearlyExpense) return Infinity;
  const r = realRate(postReturn, inflation);
  return nper(r, yearlyExpense, -corpus, 0, 1);
}

// Fixed yearly income a corpus can pay (Khare: PMT(8%, 30, -2 crore)).
export const incomeFromCorpus = (corpus, r, years, due = false) => (years <= 0 ? 0 : corpus * r / ((1 - (1 + r) ** -years) * (due ? 1 + r : 1)));
