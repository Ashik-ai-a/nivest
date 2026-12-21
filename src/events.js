// "What if" life events: selling an asset, a windfall, a big purchase, job loss, a new child, marriage.
// Each event changes a copy of the profile, the whole plan is worked out again, and the app explains what to do.
import { emi } from "./tvm.js";
import { normalize } from "./profile.js";

const clone = (x) => JSON.parse(JSON.stringify(x));
const ASSET_FIELD = { "home you live in": "homeYouLiveIn", property: "otherRealEstate", shares: "stocks", "equity funds": "equityFunds", "debt funds": "debtFunds", gold: "gold", "fixed deposit": "fixedDeposits", vehicle: "vehicles", other: "other" };

export const EVENT_TYPES = ["sell an asset", "bonus / inheritance", "big purchase", "job loss", "new child", "marriage"];

// Use the money in the right order: emergency fund, costly debt, cover gaps are paid from income, then retirement gap, then goals.
function useOfMoney(amount, plan) {
  const steps = []; let left = amount;
  const take = (label, need, note) => { if (left <= 0 || need <= 0) return; const x = Math.min(left, need); steps.push({ label, amount: x, note }); left -= x; };
  take("Top up the emergency fund", plan.emergency.need - plan.emergency.have, "Keep it in a savings account or liquid fund.");
  take("Clear credit card dues", plan.debt.cardCost.length ? plan.netWorth.totalDebt - plan.debt.loans.reduce((s, l) => s + l.outstanding, 0) : 0, "Card interest is the costliest debt.");
  for (const l of plan.debt.loans) if (l.annualRate > 0.10) take(`Prepay the ${l.type} loan`, l.outstanding, `At ${(l.annualRate * 100).toFixed(1)}% it costs more than safe investments earn.`);
  take(plan.retirement.retired ? "Add to your retirement savings" : "Put towards the retirement gap", (plan.retirement.gap || 0) / (1 + 0.11) ** (plan.retirement.yearsToRetire || 0), "Today's value of the corpus still missing; invest as per your risk profile.");
  for (const g of plan.goals.goals) if (!g.fullyFunded) take(`Keep for goal: ${g.name}`, g.futureCost / (1 + g.returnUsed) ** g.years, `Park it in ${g.where.toLowerCase()}.`);
  if (left > 0) steps.push({ label: "Invest the rest", amount: left, note: "As per your risk profile, through SIP / STP over 6-12 months instead of all at once." });
  return steps;
}

export function applyEvent(profile, e) {
  const p = clone(normalize(profile).profile), notes = [];
  const amt = Number(e.amount) || 0;
  if (e.type === "sell an asset") {
    const field = ASSET_FIELD[e.asset] || "other";
    const before = p.assets[field] || 0;
    p.assets[field] = Math.max(0, before - (Number(e.bookValue) || amt));
    p.assets.savingsAccount += amt;
    if (e.loanToClose) { const i = p.loans.findIndex((l) => l.type === e.loanToClose); if (i >= 0) { p.assets.savingsAccount -= p.loans[i].outstanding; p.loans.splice(i, 1); notes.push(`The ${e.loanToClose} loan linked to this asset is closed from the sale money.`); } }
    notes.push("Capital gains tax applies on the profit (sale price minus purchase cost); the rate depends on the asset and how long you held it. Keep money aside for it and check current rules.");
    if (field === "homeYouLiveIn") notes.push("You will need a new place to live: add the rent to your monthly spending.");
    if (["stocks", "equityFunds"].includes(field)) notes.push("Selling investments only to spend breaks compounding. Sell to rebalance, for a goal that is near, or to clear costly debt.");
  } else if (e.type === "bonus / inheritance") {
    p.assets.savingsAccount += amt;
  } else if (e.type === "big purchase") {
    const down = Number(e.downPayment) || amt;
    p.assets.savingsAccount -= down;
    if (e.loanAmount) p.loans.push({ type: e.loanType || "other", outstanding: Number(e.loanAmount), annualRate: Number(e.loanRate) || 0.09, yearsLeft: Number(e.loanYears) || 5 });
    if (p.assets.savingsAccount < 0) notes.push("The down payment is more than your cash: you would have to sell investments or borrow more.");
    if (e.loanAmount) notes.push(`New EMI about Rs ${Math.round(emi(Number(e.loanAmount), Number(e.loanRate) || 0.09, Number(e.loanYears) || 5)).toLocaleString("en-IN")} a month.`);
  } else if (e.type === "job loss") {
    p.income.monthlyTakeHome = 0; p.income.yearlyBonus = 0; p.current.monthlySipNow = 0;
    notes.push("Pause SIPs (do not redeem them), keep paying EMIs and health insurance first, and cut lifestyle spending.");
  } else if (e.type === "new child") {
    p.children.push({ name: "New child", age: 0, education: [{ perYear: Number(e.educationPerYear) || 100000, fromYear: 4, toYear: 18 }, { perYear: (Number(e.educationPerYear) || 100000) * 3, fromYear: 19, toYear: 22 }], marriageCostToday: 0, marriageInYears: 0 });
    p.expenses.monthlyEssential += Number(e.extraMonthly) || 15000;
    notes.push("Raise your term cover, add the child to the family health policy, and start an education SIP early.");
  } else if (e.type === "marriage") {
    p.spouse.present = true; p.spouse.age = p.spouse.age || p.person.age;
    p.assets.savingsAccount -= amt;
    notes.push("Make each other nominees, plan both incomes together, and buy a family floater health policy.");
  }
  if (p.income.monthlyTakeHome === 0) p.income.monthlyTakeHome = 1;     // keep the plan computable
  return { profile: p, notes };
}

export function whatIf(profile, e, buildPlan) {
  const base = buildPlan(profile);
  const { profile: p2, notes } = applyEvent(profile, e);
  const after = buildPlan(p2);
  if (!base.ok || !after.ok) return { ok: false, notes };
  const out = { ok: true, event: e, notes, before: { score: base.score, netWorth: base.netWorth.netWorth, surplus: base.cashFlow.surplus, retirementGap: base.retirement.gap },
    after: { score: after.score, netWorth: after.netWorth.netWorth, surplus: after.cashFlow.surplus, retirementGap: after.retirement.gap } };
  const money = Number(e.amount) || 0;
  if (["sell an asset", "bonus / inheritance"].includes(e.type) && money > 0) out.useOfMoney = useOfMoney(money, base);
  if (e.type === "job loss") {
    const monthly = profile.expenses.monthlyEssential + base.cashFlow.monthlyEmi;
    out.monthsYouCanManage = base.netWorth.liquid / Math.max(1, monthly);
    out.notes.unshift(`Your cash and liquid funds cover about ${out.monthsYouCanManage.toFixed(1)} months of essentials and EMIs.`);
  }
  return out;
}
