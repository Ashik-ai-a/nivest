// Audit: thousands of random people, every output checked for sense. Plus cross-checks between modules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan } from "../src/plan.js";
import { projectSavings } from "../src/retirement.js";
import * as T from "../src/tvm.js";

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const amt = (max, zeroChance = 0.3) => (rnd() < zeroChance ? undefined : Math.round(rnd() * max));
const STAGES = ["studying or first job", "single and working", "married, no children", "married with children", "single parent", "retired"];

function randomPerson() {
  const stage = pick(STAGES), age = stage === "retired" ? 58 + Math.floor(rnd() * 25) : 18 + Math.floor(rnd() * 45);
  const kids = stage.includes("children") || stage === "single parent" ? 1 + Math.floor(rnd() * 3) : 0;
  return {
    person: { age, lifeStage: stage, retirementAge: pick([undefined, 50, 55, 60, 65]), lifeExpectancy: age < 75 ? pick([undefined, 80, 85, 90]) : undefined, city: pick(["metro", "non-metro"]) },
    spouse: { present: stage.startsWith("married"), age: age - 2, working: rnd() < 0.4, monthlyIncome: amt(150000), yearlyNeedAfterYourRetirement: amt(1500000, 0.6) },
    children: Array.from({ length: kids }, () => ({ age: Math.floor(rnd() * 18), education: [{ perYear: amt(600000, 0.2), fromYear: 1, toYear: 1 + Math.floor(rnd() * 20) }], marriageCostToday: amt(3000000, 0.5), marriageInYears: 5 + Math.floor(rnd() * 25) })),
    parentsDependent: pick([0, 0, 1, 2]),
    income: { monthlyTakeHome: stage === "studying or first job" && rnd() < 0.3 ? 0 : 5000 + Math.round(rnd() * 600000), yearlyBonus: amt(2000000, 0.6), otherMonthly: amt(80000, 0.7) },
    expenses: { monthlyEssential: 3000 + Math.round(rnd() * 250000), monthlyLifestyle: amt(150000), expensesAtBeginning: rnd() < 0.5 },
    assets: { savingsAccount: amt(5e6), fixedDeposits: amt(2e7), equityFunds: amt(3e7), ppfEpfNps: amt(3e7), gold: amt(5e6), homeYouLiveIn: amt(5e7), otherRealEstate: amt(5e7) },
    loans: rnd() < 0.5 ? [{ type: pick(["home", "car", "personal", "education"]), outstanding: amt(8e6, 0), annualRate: 0.06 + rnd() * 0.12, yearsLeft: 1 + Math.floor(rnd() * 25) }] : [],
    creditCards: rnd() < 0.3 ? [{ name: "Card", balance: amt(500000, 0), paysFullEveryMonth: rnd() < 0.4 }] : [],
    insurance: { termCover: amt(3e7, 0.6), healthCover: amt(2e6, 0.5), traditionalPolicies: rnd() < 0.2 ? [{ name: "Policy", yearlyPremium: 50000, premiumYearsLeft: 10, maturityValue: 800000, yearsToMaturity: 15, sumAssured: 500000 }] : [] },
    goals: Array.from({ length: Math.floor(rnd() * 5) }, (_, i) => ({ name: "Goal " + i, costToday: amt(1e7, 0.1), years: Math.floor(rnd() * 30), kind: pick(["general", "education", "medical", "vehicle"]), priority: 1 + Math.floor(rnd() * 4), alreadySaved: amt(1e6, 0.7) })),
    current: { monthlySipNow: amt(100000, 0.5), sipStepUp: pick([0, 0.05, 0.1]) },
    tax: rnd() < 0.5 ? { grossSalary: amt(1e7, 0), sec80C: amt(150000), homeLoanInterest: amt(300000, 0.6), equityLTCG: amt(500000, 0.8) } : {},
    events: rnd() < 0.2 ? [{ type: pick(["sell an asset", "bonus / inheritance", "job loss", "new child", "marriage", "big purchase"]), amount: amt(5e6, 0) }] : [],
    risk: { answers: rnd() < 0.5 ? { goal: 2, knowledge: 1, choice: 3, fall: Math.floor(rnd() * 5), sleep: Math.floor(rnd() * 5) } : {} },
  };
}

function walk(o, path, out) {
  if (typeof o === "number") { if (!Number.isFinite(o) && !(o === Infinity && /moneyLasts|yearsMoneyLasts|monthsLeft/.test(path))) out.push(`${path} = ${o}`); }
  else if (typeof o === "string") { if (/NaN|undefined|Infinity/.test(o)) out.push(`${path}: "${o.slice(0, 80)}"`); }
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`, out);
}

test("3,000 random people: no NaN, no 'undefined' in text, sensible ranges", () => {
  const problems = [];
  for (let n = 0; n < 3000; n++) {
    const input = randomPerson(), r = buildPlan(input);
    if (!r.ok) { problems.push(`#${n} refused: ${r.errors.join(" ")}`); continue; }
    const bad = []; walk(r, "plan", bad);
    if (r.score < 0 || r.score > 100) bad.push(`score ${r.score}`);
    for (let i = 1; i < r.actions.length; i++) if (r.actions[i].step < r.actions[i - 1].step) bad.push("actions out of order");
    for (const a of r.actions) if (a.amount < 0) bad.push(`negative amount in "${a.title}"`);
    if (r.insurance.life.totalNeed < 0 || r.insurance.life.suggestedCover < r.insurance.life.gap) bad.push("life cover below gap");
    if (r.goals.goals.some((g) => g.monthlySip < 0 || g.futureCost < 0)) bad.push("negative goal");
    if (r.tax && (r.tax.new.total < 0 || r.tax.old.total < 0)) bad.push("negative tax");
    if (!r.retirement.retired && Math.abs(r.retirement.gap - Math.max(0, r.retirement.corpus - r.retirement.projectedSavings)) > 1) bad.push("retirement gap mismatch");
    const li = r.insurance.life, sumParts = li.pvHousehold + li.pvEducation + li.pvOneTime + li.pvSpouse;
    if (Math.abs(sumParts - li.needs) > 1) bad.push("life cover parts do not add up");
    if (bad.length) problems.push(`#${n} (${input.person.lifeStage}, ${input.person.age}): ${bad.slice(0, 3).join("; ")}`);
  }
  assert.deepEqual(problems.slice(0, 10), []);
});

test("Retirement chart value at retirement equals the engine's projected savings", () => {
  for (let n = 0; n < 300; n++) {
    const input = randomPerson(); if (input.person.lifeStage === "retired") continue;
    const r = buildPlan(input); if (!r.ok || r.retirement.retired) continue;
    const p = input; const years = r.retirement.yearsToRetire;
    const chartAtRetirement = projectSavings({ lumpSum: (p.assets.ppfEpfNps || 0), monthlySip: p.current.monthlySipNow || 0, stepUp: p.current.sipStepUp || 0, annualReturn: 0.11, years });
    assert.ok(Math.abs(chartAtRetirement - r.retirement.projectedSavings) < 1, `${chartAtRetirement} vs ${r.retirement.projectedSavings}`);
  }
});

test("Saving needed really builds the corpus (independent month-by-month check)", () => {
  const target = 5e7, r = 0.11, yrs = 25;
  const sip = T.sipFor(target, r, yrs); let bal = 0; for (let m = 0; m < yrs * 12; m++) bal = bal * (1 + r / 12) + sip;
  assert.ok(Math.abs(bal - target) < 1);
  const yearly = T.savingFor(target, r, yrs, true); bal = 0; for (let y = 0; y < yrs; y++) bal = (bal + yearly) * (1 + r);
  assert.ok(Math.abs(bal - target) < 1);
  // corpus lasts exactly the planned years when spending rises with inflation (paid at start of each year)
  const spend = 1e6, inf = 0.06, post = 0.07, n = 25, corpus = T.pvAnnuity(spend, T.realRate(post, inf), n, true);
  bal = corpus; for (let y = 0; y < n; y++) bal = (bal - spend * (1 + inf) ** y) * (1 + post);
  assert.ok(Math.abs(bal) < 1, `left ${bal}`);
});

test("Very old users get a valid plan by default", () => {
  const r = buildPlan({ person: { age: 88, lifeStage: "retired" }, income: { monthlyTakeHome: 20000 }, expenses: { monthlyEssential: 30000 }, assets: { fixedDeposits: 2e6 } });
  assert.ok(r.ok, JSON.stringify(r.errors));
});

test("Step-up SIP suggestion really builds the retirement gap", async () => {
  const { retirementPlan, projectSavings: ps } = await import("../src/retirement.js");
  const r = retirementPlan({ age: 30, retirementAge: 60, lifeExpectancy: 85, yearlyExpenseToday: 900000, inflation: 0.06, preReturn: 0.11, postReturn: 0.07, existingCorpus: 0, monthlySipNow: 0, stepUp: 0 });
  assert.ok(Math.abs(ps({ monthlySip: r.extraMonthlySipStepUp10, stepUp: 0.1, annualReturn: 0.11, years: 30 }) - r.gap) < 1);
  assert.ok(Math.abs(ps({ monthlySip: r.extraMonthlySip, annualReturn: 0.11, years: 30 }) - r.gap) < 1);
});
