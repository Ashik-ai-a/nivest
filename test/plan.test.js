// Checks the app's own logic with numbers worked out by hand, plus edge cases.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../src/tvm.js";
import { buildPlan } from "../src/plan.js";
import { cardMinimumOnly, payoffPlan, loanSummary, prepayment } from "../src/debt.js";
import { yearsMoneyLasts, earliestRetirement, projectSavings } from "../src/retirement.js";
import { policyReturn } from "../src/insurance.js";
import { goalPlan } from "../src/goals.js";
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

test("TVM matches a hand loop", () => {
  close(T.sipFor(1000000, 0.12, 5, 100000), -T.pmt(0.01, 60, -100000, 1000000));
  let bal = 0; for (let m = 0; m < 120; m++) bal = bal * 1.01 + 1000;   // end-of-month SIP
  close(T.fv(0.01, 120, -1000), bal);
  close(T.nper(0.01, -1000, 0, bal), 120); close(T.rate(120, -1000, 0, bal), 0.01);
  close(T.pvBlock(100, 0, 3, 5), 300);
  // step-up first payment rebuilds the target
  const first = T.stepUpFirst(1000000, 0.1, 0.05, 10, false); let s = 0; for (let y = 0; y < 10; y++) s += first * 1.05 ** y * 1.1 ** (9 - y);
  close(s, 1000000);
});

test("Debt helpers", () => {
  const c = cardMinimumOnly({ balance: 100000, monthlyRate: 0.0375 });
  assert.ok(c.months > 60 && c.interest > 50000);
  const p = payoffPlan([{ name: "A", balance: 50000, monthlyRate: 0.04 }, { name: "B", balance: 30000, monthlyRate: 0.02 }], 10000);
  assert.ok(p.possible && p.order.find((x) => x.name === "A").paidOffMonth < p.order.find((x) => x.name === "B").paidOffMonth);
  const l = loanSummary({ outstanding: 100000, annualRate: 0.1, yearsLeft: 5 }); close(l.monthsLeft, 60); close(l.emi, 2124.704, 1e-5);
  assert.ok(prepayment({ outstanding: 1000000, annualRate: 0.09, yearsLeft: 10 }, 200000).interestSaved > 0);
});

test("Retirement helpers", () => {
  close(yearsMoneyLasts({ corpus: 1000000, yearlyExpense: 100000, postReturn: 0.06, inflation: 0.06 }), 10);
  close(projectSavings({ lumpSum: 0, monthlySip: 1000, annualReturn: 0.12, years: 10 }), T.fv(0.01, 120, -1000));
  assert.equal(earliestRetirement({ age: 30, lifeExpectancy: 85, yearlyExpenseToday: 1, inflation: 0.06, postReturn: 0.07, existingCorpus: 1e9, monthlySipNow: 0, stepUp: 0, preReturn: 0.1 }), 40);
});

test("Policy return and goal priority", () => {
  close(policyReturn({ yearlyPremium: 100000, premiumYears: 10, maturityValue: T.fv(0.05, 10, -100000, 0, 1), yearsToMaturity: 10 }), 0.05, 1e-6);
  const g = goalPlan([{ name: "Trip", costToday: 300000, years: 2, priority: 4 }, { name: "Emergency", costToday: 300000, years: 1, priority: 1 }],
    { inflation: 0.06, educationInflation: 0.1, medicalInflation: 0.1, returnByYears: [{ upTo: 100, rate: 0.065 }], monthlySurplus: 26000 });
  assert.equal(g.goals[0].name, "Emergency"); assert.ok(g.goals[0].fullyFunded && !g.goals[1].fullyFunded && !g.feasible);
});

test("Full plan for a sample family runs and orders actions", () => {
  const r = buildPlan({
    person: { age: 32, retirementAge: 60, lifeExpectancy: 85 }, spouse: { present: true, age: 30, yearlyNeedAfterYourRetirement: 600000 },
    children: [{ name: "Ira", age: 3, education: [{ perYear: 150000, fromYear: 1, toYear: 15 }, { perYear: 500000, fromYear: 16, toYear: 19 }], marriageCostToday: 1500000, marriageInYears: 22 }],
    income: { monthlyTakeHome: 150000 }, expenses: { monthlyEssential: 60000, monthlyLifestyle: 20000 },
    assets: { savingsAccount: 100000, fixedDeposits: 200000, equityFunds: 300000, ppfEpfNps: 400000, homeYouLiveIn: 6000000 },
    loans: [{ type: "home", outstanding: 4000000, annualRate: 0.085, yearsLeft: 18 }], creditCards: [{ name: "Card", balance: 40000, paysFullEveryMonth: false }],
    insurance: { employerHealthCover: 300000 }, goals: [{ name: "Car", costToday: 800000, years: 4, kind: "vehicle", priority: 3 }], current: { monthlySipNow: 10000 },
  });
  assert.ok(r.ok, JSON.stringify(r.errors));
  const steps = r.actions.map((a) => a.step); assert.deepEqual(steps, [...steps].sort((a, b) => a - b));
  assert.ok(r.actions.some((a) => a.title.includes("term life")) && r.actions.some((a) => a.title.includes("credit card")));
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.ok(r.insurance.life.totalNeed > 0 && r.retirement.corpus > 0);
  for (const v of [r.retirement.corpus, r.insurance.life.totalNeed, r.goals.totalMonthlySip, r.cashFlow.surplus]) assert.ok(Number.isFinite(v));
});

test("Bad input is refused", () => {
  assert.equal(buildPlan({}).ok, false);
  assert.equal(buildPlan({ person: { age: 90, lifeExpectancy: 85 }, income: { monthlyTakeHome: 1 }, expenses: { monthlyEssential: 1 } }).ok, false);
});

test("Life events: selling property is re-planned and the money is used in order", async () => {
  const { whatIf } = await import("../src/events.js");
  const base = { person: { age: 40 }, income: { monthlyTakeHome: 100000 }, expenses: { monthlyEssential: 50000 },
    assets: { savingsAccount: 50000, otherRealEstate: 3000000 }, creditCards: [{ name: "C", balance: 60000, paysFullEveryMonth: false }] };
  const r = whatIf(base, { type: "sell an asset", asset: "property", amount: 3000000 }, buildPlan);
  assert.ok(r.ok && r.useOfMoney[0].label.startsWith("Top up the emergency") && r.useOfMoney[1].label.startsWith("Clear credit"));
  assert.ok(Math.abs(r.useOfMoney.reduce((s, x) => s + x.amount, 0) - 3000000) < 1);
  const j = whatIf(base, { type: "job loss" }, buildPlan); assert.ok(j.monthsYouCanManage < 2);
  const full = buildPlan({ ...base, events: [{ type: "bonus / inheritance", amount: 500000 }] });
  assert.equal(full.events.length, 1); assert.ok(full.events[0].after.score >= full.events[0].before.score);
});

test("Every life stage gets a plan: student, single, retired", () => {
  const student = buildPlan({ person: { age: 21, lifeStage: "studying or first job" }, income: { monthlyTakeHome: 0 }, expenses: { monthlyEssential: 8000 } });
  assert.ok(student.ok, JSON.stringify(student.errors));
  const single = buildPlan({ person: { age: 26, lifeStage: "single and working" }, income: { monthlyTakeHome: 60000 }, expenses: { monthlyEssential: 25000 } });
  assert.ok(single.ok && single.actions.some((a) => a.title === "Life insurance can wait") && !single.actions.some((a) => a.title.includes("term life")));
  const ret = buildPlan({ person: { age: 66, lifeStage: "retired", lifeExpectancy: 85 }, income: { monthlyTakeHome: 20000 }, expenses: { monthlyEssential: 50000 },
    assets: { fixedDeposits: 4000000, debtFunds: 2000000 } });
  assert.ok(ret.ok, JSON.stringify(ret.errors)); assert.ok(ret.retirement.retired && Number.isFinite(ret.retirement.safeMonthly) && ret.retirement.safeMonthly > 0);
  assert.ok(ret.score >= 0 && ret.score <= 100);
});

test("Retired people are not told to cut spending for drawing on savings", () => {
  const r = buildPlan({ person: { age: 67, lifeStage: "retired", lifeExpectancy: 88 }, income: { monthlyTakeHome: 25000 }, expenses: { monthlyEssential: 40000, monthlyLifestyle: 10000 }, assets: { fixedDeposits: 5000000 } });
  assert.ok(r.ok && !r.actions.some((a) => a.step === 0));
});
