// Goal-based SIPs, feasibility and priority (ma'am's Goal-wise SIP sheet).
import { grow, sipFor, discount } from "./tvm.js";

export function goalPlan(goals, { inflation, educationInflation, medicalInflation, returnByYears, monthlySurplus, spareCash = 0 }) {
  const inf = (kind) => (kind === "education" ? educationInflation : kind === "medical" ? medicalInflation : inflation);
  const rows = goals.filter((g) => g.costToday > 0).map((g) => {
    const band = returnByYears.find((b) => g.years <= b.upTo) || returnByYears[returnByYears.length - 1];
    const r = g.rate ?? band.rate;
    const futureCost = g.alreadyFuture ? g.costToday : grow(g.costToday, inf(g.kind), g.years);
    const savedLater = grow(g.alreadySaved || 0, r, g.years);
    const target = Math.max(0, futureCost - savedLater);
    return { ...g, inflationUsed: g.alreadyFuture ? 0 : inf(g.kind), futureCost, returnUsed: r, where: g.mix || band.mix, target, monthlySip: sipFor(target, r, g.years), lumpSumToday: discount(target, r, g.years) };
  });
  // Spare cash (savings above the emergency fund) goes to goals by priority as a one-time amount; the SIP then covers the rest.
  let cash = spareCash;
  for (const g of [...rows].sort((a, b) => (a.priority - b.priority) || (a.years - b.years))) {
    g.lumpSumFromSavings = Math.min(cash, g.lumpSumToday); cash -= g.lumpSumFromSavings;
    g.sipAfterLumpSum = sipFor(Math.max(0, g.target - grow(g.lumpSumFromSavings, g.returnUsed, g.years)), g.returnUsed, g.years);
  }
  const total = rows.reduce((s, g) => s + g.monthlySip, 0);
  const totalAfterLumpSum = rows.reduce((s, g) => s + g.sipAfterLumpSum, 0);
  // Fund goals in priority order (then nearest first) until the surplus runs out.
  let left = monthlySurplus;
  const order = [...rows].sort((a, b) => (a.priority - b.priority) || (a.years - b.years));
  for (const g of order) { g.funded = Math.min(g.monthlySip, Math.max(0, left)); left -= g.funded; g.fullyFunded = g.funded >= g.monthlySip - 0.5; }
  return { goals: order, totalMonthlySip: total, totalAfterLumpSum, spareCash, spareCashUsed: spareCash - cash, monthlySurplus, shortfall: Math.max(0, total - monthlySurplus), feasible: total <= monthlySurplus };
}

// How many more years a goal needs if only `affordable` per month is available.
export function yearsNeeded(target, annualRate, affordable) {
  if (affordable <= 0) return Infinity;
  for (let m = 1; m <= 600; m++) if (sipFor(target, annualRate, m / 12) <= affordable) return m / 12;
  return Infinity;
}
