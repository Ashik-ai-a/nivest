// Puts every module together: one profile in, one full plan out.
import { ASSUMPTIONS as A } from "./assumptions.js";
import { normalize } from "./profile.js";
import { realRate, grow, pvAnnuity } from "./tvm.js";
import { lifeCoverNeed, humanLifeValue, healthCoverNeed, policyReturn } from "./insurance.js";
import { retirementPlan, yearsMoneyLasts } from "./retirement.js";
import { goalPlan } from "./goals.js";
import { loanSummary, cardMinimumOnly, payoffPlan } from "./debt.js";
import { riskProfile } from "./risk.js";
import { whatIf } from "./events.js";
import { compareRegimes } from "./tax.js";

const sum = (a) => a.reduce((s, x) => s + (Number(x) || 0), 0);

export function buildPlan(input, assumptions = A) {
  const { profile: p, errors } = normalize(input);
  if (errors.length) return { ok: false, errors };
  const R = p.rates, a = p.assets;

  // 1. Cash flow
  const loans = p.loans.map(loanSummary);
  const cards = p.creditCards.filter((c) => c.balance > 0);
  const monthlyIncome = p.income.monthlyTakeHome + p.income.otherMonthly + p.income.yearlyBonus / 12 + (p.spouse.working ? p.spouse.monthlyIncome : 0);
  const monthlySpend = p.expenses.monthlyEssential + p.expenses.monthlyLifestyle;
  const monthlyEmi = sum(loans.map((l) => l.emi));
  const surplus = monthlyIncome - monthlySpend - monthlyEmi - p.current.monthlySipNow;

  // 2. Net worth and ratios
  const liquid = a.savingsAccount + a.fixedDeposits + a.debtFunds;
  const financial = liquid + a.equityFunds + a.stocks + a.ppfEpfNps + a.gold + a.other;
  const totalAssets = financial + a.homeYouLiveIn + a.otherRealEstate + a.vehicles;
  const totalDebt = sum(p.loans.map((l) => l.outstanding)) + sum(cards.map((c) => c.balance));
  const emergencyNeed = (p.expenses.monthlyEssential + monthlyEmi) * assumptions.emergencyFundMonths.value;
  const emergencyMonths = liquid / Math.max(1, p.expenses.monthlyEssential + monthlyEmi);
  const ratios = {
    savingsRatio: monthlyIncome > 0 ? (monthlyIncome - monthlySpend - monthlyEmi) / monthlyIncome : 0,
    debtServiceRatio: monthlyIncome > 0 ? monthlyEmi / monthlyIncome : (monthlyEmi > 0 ? 1 : 0),
    emergencyMonths,
    netWorth: totalAssets - totalDebt,
    solvencyRatio: totalAssets ? (totalAssets - totalDebt) / totalAssets : 0,
    financialAssetsToNetWorth: totalAssets - totalDebt ? financial / (totalAssets - totalDebt) : 0,
  };

  // 3. Life insurance (ma'am's needs method)
  const years = p.person.retirementAge - p.person.age;
  const lifeNeed = lifeCoverNeed({
    years, due: p.expenses.expensesAtBeginning,
    real: realRate(R.insuranceProceedsReturn, R.inflation), eduReal: realRate(R.insuranceProceedsReturn, A.educationInflation.value), nominal: R.insuranceProceedsReturn,
    householdYearly: monthlySpend * 12, dropShare: p.expenses.yourShareOfSpending,
    education: p.children.flatMap((c) => c.education),
    oneTime: p.children.filter((c) => c.marriageCostToday).map((c) => ({ name: `${c.name || "Child"}'s marriage`, amount: c.marriageCostToday, years: c.marriageInYears, future: false })),
    spouse: p.spouse.present && p.spouse.yearlyNeedAfterYourRetirement ? { yearly: p.spouse.yearlyNeedAfterYourRetirement, future: p.spouse.needIsFutureValue,
      yearsAfter: Math.max(0, (p.spouse.lifeExpectancy - p.person.retirementAge) + (p.person.age - p.spouse.age)), yearsToRetirement: years } : null,
    loans: totalDebt, assets: financial, existingCover: p.insurance.termCover + sum(p.insurance.traditionalPolicies.map((x) => x.sumAssured)),
  });
  const dependents = p.children.length + (p.spouse.present && !p.spouse.working ? 1 : 0) + p.parentsDependent;
  const hlv = humanLifeValue({ yearlyIncome: p.income.monthlyTakeHome * 12, ownShare: p.expenses.yourShareOfSpending, raise: p.income.expectedRaise, discountRate: R.insuranceProceedsReturn, years });
  const health = healthCoverNeed({ city: p.person.city, familySize: 1 + (p.spouse.present ? 1 : 0) + p.children.length, parents: p.parentsDependent,
    own: p.insurance.healthCover, employer: p.insurance.employerHealthCover, hasSuperTopUp: p.insurance.hasSuperTopUp }, assumptions.healthCover);
  const policies = p.insurance.traditionalPolicies.map((x) => ({ name: x.name, yearlyReturn: policyReturn({ yearlyPremium: x.yearlyPremium, premiumYears: x.premiumYearsLeft, maturityValue: x.maturityValue, yearsToMaturity: x.yearsToMaturity }) }));

  // 4. Retirement (or, if already retired, how long savings last)
  const retired = p.person.retired;
  const retirement = retired ? retiredView(p, financial, monthlySpend, monthlyIncome, R) : retirementPlan({ age: p.person.age, retirementAge: p.person.retirementAge, lifeExpectancy: p.person.lifeExpectancy,
    yearlyExpenseToday: monthlySpend * 12, spendingRatio: p.expenses.retirementSpendingRatio, inflation: R.inflation,
    preReturn: R.preRetirementReturn, postReturn: R.postRetirementReturn, existingCorpus: a.ppfEpfNps + a.earmarkedForRetirement,
    monthlySipNow: p.current.monthlySipNow, stepUp: p.current.sipStepUp, due: p.expenses.expensesAtBeginning });

  // 5. Goals (what is left after the retirement SIP)
  const forGoals = Math.max(0, surplus - (retirement.extraMonthlySip || 0));
  const goals = goalPlan(p.goals, { inflation: R.inflation, educationInflation: A.educationInflation.value, medicalInflation: A.medicalInflation.value, returnByYears: assumptions.goalReturnByYears, monthlySurplus: forGoals, spareCash: Math.max(0, liquid - emergencyNeed) });

  // 6. Debt
  const unpaidCards = cards.filter((c) => !c.paysFullEveryMonth);
  const cardCost = unpaidCards.map((c) => ({ name: c.name, ...cardMinimumOnly({ balance: c.balance, monthlyRate: c.monthlyRate, minPaymentPct: c.minPaymentPct, floor: A.creditCard.minPaymentFloor }) }));
  const payoff = unpaidCards.length ? payoffPlan(unpaidCards.map((c) => ({ name: c.name, balance: c.balance, monthlyRate: c.monthlyRate })), Math.max(surplus, 0)) : null;

  // 7. Risk profile and asset mix
  const risk = riskProfile(p, emergencyMonths, assumptions.equityByRisk);

  // 8. Action list, most urgent first
  const actions = [];
  const add = (step, title, detail, amount, tag) => actions.push({ step, title, detail, amount, tag });
  if (surplus < 0 && !p.person.retired) add(0, "Spending is more than income", `You are short by Rs ${fmt(-surplus)} a month. Cut lifestyle spending before anything else.`, -surplus);
  if (liquid < emergencyNeed) add(1, "Build your safety money", `Keep ${assumptions.emergencyFundMonths.value} months of must-pay spending and EMIs where you can take it out any day (savings account or a liquid fund). You need Rs ${fmt(emergencyNeed - liquid)} more.`, emergencyNeed - liquid);
  if (unpaidCards.length) add(2, "Clear credit card dues", `Card interest is ${(unpaidCards[0].monthlyRate * 100).toFixed(2)}% a month (about ${(unpaidCards[0].monthlyRate * 1200).toFixed(0)}% a year, ${(cardCost[0].yearlyRate * 100).toFixed(0)}% with compounding). Paying only the minimum costs Rs ${fmt(sum(cardCost.map((c) => c.interest)))} in interest. Pay the highest-rate card first.`, sum(unpaidCards.map((c) => c.balance)));
  for (const l of loans) if (["personal", "other"].includes(l.type) && l.annualRate > 0.12) add(2, `Prepay the ${l.type} loan`, `At ${(l.annualRate * 100).toFixed(1)}% it costs more than most investments earn.`, l.outstanding);
  if (dependents > 0 && lifeNeed.gap > 0) add(3, "Buy term life insurance", `Needed cover about Rs ${fmt(lifeNeed.suggestedCover)} till age ${p.person.retirementAge}. Pure term plan only; do not mix insurance and investment.${p.insurance.employerLifeCover ? " Employer cover is not counted: it stops when you leave the job." : ""}`, lifeNeed.suggestedCover);
  if (health.gap > 0) add(3, "Buy your own health insurance", `Suggested cover Rs ${fmt(health.suggestedFamilyCover)}. ${health.notes.join(" ")}`, health.gap);
  if (!p.insurance.hasDisabilityCover) add(3, "Add accident cover", "A personal accident policy pays you if an accident stops you from working. It costs little.", 0);
  for (const x of policies) if (x.yearlyReturn !== null && x.yearlyReturn < 0.06) add(3, `Review policy: ${x.name}`, `It returns about ${(x.yearlyReturn * 100).toFixed(1)}% a year, less than a bank FD. Check its surrender value with the insurer, and buy term cover BEFORE stopping any policy.`, 0);
  if (retired) {
    if (retirement.gap > 0) add(4, "Make your savings last longer", `At today's spending your savings last about ${Math.floor(retirement.moneyLastsYears)} years, not till ${p.person.lifeExpectancy}. Spend about Rs ${fmt(retirement.safeMonthly)} a month from savings, keep 2-3 years of spending in safe deposits and the rest in a balanced mix.`, 0);
    else add(4, "Your savings can last your lifetime", `You can take about Rs ${fmt(retirement.safeMonthly)} a month from savings, rising with prices, till age ${p.person.lifeExpectancy}.`, 0);
  } else if (retirement.gap > 0) add(4, "Save more for retirement", `You will need about Rs ${fmt(retirement.corpus)} by age ${p.person.retirementAge}. Start a monthly SIP of Rs ${fmt(retirement.extraMonthlySip)} more (or Rs ${fmt(retirement.extraMonthlySipStepUp10)} now, raised 10% every year).`, retirement.extraMonthlySip);
  if (!retired && dependents === 0 && p.person.age < 35) add(3, "Life insurance can wait", "No one depends on your income yet. Buy a term plan when you marry, have children or take a home loan; it is cheaper the younger you are.", 0);
  if (goals.goals.length) add(5, goals.feasible ? "Fund your goals" : "Goals need more money than you have", goals.feasible ? `Total goal SIP Rs ${fmt(goals.totalMonthlySip)} a month fits your surplus.` : `Goal SIPs need Rs ${fmt(goals.totalMonthlySip)} but Rs ${fmt(forGoals)} is free. Delay or reduce the low-priority goals.`, goals.totalMonthlySip);
  add(6, "Invest in the right mix", `For you: about ${Math.round(risk.allocation.equity * 100)}% in equity mutual funds, ${Math.round(risk.allocation.debt * 100)}% in safer options (PPF, FDs, debt funds) and 10% in gold. Check the mix once a year.`, 0);
  if (!p.estate.hasWill && (dependents > 0 || p.person.age >= 35)) add(7, "Write a will", "A simple registered will avoids family disputes and delays.", 0);
  if (!p.estate.nomineesUpdated) add(7, "Update nominees", "Check nominees on bank accounts, demat, mutual funds, EPF/PPF/NPS and insurance.", 0);

  // 9. Simple health score out of 100
  const score = Math.round(
    20 * Math.min(1, emergencyMonths / assumptions.emergencyFundMonths.value) +
    20 * (dependents === 0 ? 1 : Math.min(1, (lifeNeed.existingCover) / Math.max(1, lifeNeed.totalNeed))) +
    15 * Math.min(1, (p.insurance.healthCover) / health.suggestedFamilyCover) +
    15 * (unpaidCards.length ? 0 : ratios.debtServiceRatio <= assumptions.debtServiceMax ? 1 : 0.5) +
    15 * Math.min(1, Math.max(0, ratios.savingsRatio) / assumptions.savingsRatioTarget) +
    15 * (retired ? Math.min(1, retirement.moneyLastsYears / Math.max(1, p.person.lifeExpectancy - p.person.age)) : retirement.corpus ? Math.min(1, retirement.projectedSavings / retirement.corpus) : 1));

  // Salary split: needs (essentials + EMIs), wants (lifestyle), savings, against the 50 / 30 / 20 guide.
  const budget = { needs: p.expenses.monthlyEssential + monthlyEmi, wants: p.expenses.monthlyLifestyle, savings: monthlyIncome - monthlySpend - monthlyEmi,
    guide: { needs: 0.5 * monthlyIncome, wants: 0.3 * monthlyIncome, savings: 0.2 * monthlyIncome } };
  if (!p.person.retired && budget.wants > budget.guide.wants && budget.savings < budget.guide.savings) add(0, "Trim lifestyle spending", `Wants take Rs ${fmt(budget.wants)} a month against a guide of Rs ${fmt(budget.guide.wants)} (30% of income). Moving the difference to SIPs speeds up every goal.`, budget.wants - budget.guide.wants);

  // Income tax: both regimes
  const T = p.tax;
  let tax = null;
  if (T.grossSalary || T.otherIncome || T.equitySTCG || T.equityLTCG || T.otherLTCG) {
    tax = compareRegimes({ ...T, age: p.person.age, metro: p.person.city === "metro" });
    const cur = T.regimeNow;
    if (cur !== "not sure" && cur !== tax.better) add(6, `Switch to the ${tax.better} tax regime`, `It saves about Rs ${fmt(tax.saving)} a year on what you typed. Salaried people choose the regime each year when filing the return.`, tax.saving, "Tax");
    else if (cur === "not sure") add(6, `Use the ${tax.better} tax regime`, `Tax: Rs ${fmt(tax[tax.better].total)} a year, Rs ${fmt(tax.saving)} less than the other regime.`, tax.saving, "Tax");
  }

  // 10. Investments held: split by kind, and see whether they match the risk profile
  const held = p.investments.filter((x) => x.value > 0);
  const byKind = {}; for (const x of held) byKind[x.kind] = (byKind[x.kind] || 0) + x.value;
  const eqKinds = ["equity fund", "shares"], heldTotal = held.reduce((s, x) => s + x.value, 0);
  const heldEquity = held.filter((x) => eqKinds.includes(x.kind)).reduce((s, x) => s + x.value, 0) + held.filter((x) => x.kind === "hybrid fund").reduce((s, x) => s + x.value * 0.5, 0);
  const investments = { list: held, byKind, total: heldTotal, equityShare: heldTotal ? heldEquity / heldTotal : null };
  if (heldTotal && Math.abs(investments.equityShare - risk.allocation.equity) > 0.10)
    add(6, "Rebalance your investments", `Equity is ${Math.round(investments.equityShare * 100)}% of what you hold; your profile suggests about ${Math.round(risk.allocation.equity * 100)}%. Move new SIPs first, then shift slowly.`, 0);
  actions.sort((x, y) => x.step - y.step);

  // 11. Life events (each one re-runs the plan on a copy)
  const events = input && input.events && input.events.length && !input._noEvents
    ? p.events.map((e) => whatIf({ ...input, events: [], _noEvents: true }, e, buildPlan)) : [];

  return { ok: true, score, actions, investments, events, budget, tax, cashFlow: { monthlyIncome, monthlySpend, monthlyEmi, currentSip: p.current.monthlySipNow, surplus },
    netWorth: { liquid, financial, totalAssets, totalDebt, netWorth: ratios.netWorth }, ratios, emergency: { need: emergencyNeed, have: liquid },
    insurance: { life: lifeNeed, humanLifeValue: hlv, incomeMultipleCheck: p.income.monthlyTakeHome * 12 * assumptions.lifeCoverIncomeMultiple, health, policies },
    retirement, goals, debt: { loans, cardCost, payoff }, risk, assumptionsReviewed: assumptions.reviewed,
    disclaimer: "General guidance from your own inputs and stated assumptions. Not a recommendation of any product. Check with a SEBI-registered investment adviser or IRDAI-licensed adviser before big decisions." };
}

function retiredView(p, financial, monthlySpend, monthlyIncome, R) {
  const years = p.person.lifeExpectancy - p.person.age, real = realRate(R.postRetirementReturn, R.inflation);
  const netYearly = Math.max(0, monthlySpend - monthlyIncome) * 12;
  const corpus = netYearly ? pvAnnuity(netYearly, real, years, true) : 0;
  const lasts = netYearly ? yearsMoneyLasts({ corpus: financial, yearlyExpense: netYearly, postReturn: R.postRetirementReturn, inflation: R.inflation }) : Infinity;
  const safeMonthly = years > 0 ? financial * real / ((1 - (1 + real) ** -years) * (1 + real)) / 12 : 0;
  return { retired: true, yearsToRetire: 0, yearsInRetirement: years, corpus, projectedSavings: financial, gap: Math.max(0, corpus - financial), moneyLastsYears: lasts, safeMonthly, expenseAtRetirement: netYearly, extraMonthlySip: 0, earliestRetirementAge: p.person.age };
}

export const fmt = (x) => Math.round(x).toLocaleString("en-IN");
export { grow };
