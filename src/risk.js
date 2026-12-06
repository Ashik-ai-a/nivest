// Risk profile = capacity (can you afford a loss?), appetite (do you want risk?), tolerance (how you react to a fall).
// Final profile = the lower of capacity and tolerance; appetite alone never raises it. (Ma'am's Risk Profiling sheet.)
export const LEVELS = ["Conservative", "Moderately Conservative", "Moderate", "Moderately Aggressive", "Aggressive"];

export const QUESTIONS = {
  appetite: [
    { id: "goal", q: "What do you want most from investing?", a: ["Keep my money safe", "Beat FD returns a little", "Balanced growth", "High growth", "Maximum growth, I accept big swings"] },
    { id: "knowledge", q: "How well do you know shares and mutual funds?", a: ["Not at all", "A little", "Average", "Good", "Expert"] },
    { id: "choice", q: "Which would you pick for Rs 1 lakh for one year?", a: ["Sure Rs 1.06 lakh", "Rs 1.03-1.10 lakh", "Rs 0.98-1.15 lakh", "Rs 0.90-1.25 lakh", "Rs 0.75-1.45 lakh"] },
  ],
  tolerance: [
    { id: "fall", q: "Your investment falls 20% in a month. You:", a: ["Sell everything", "Sell some", "Wait and do nothing", "Buy a little more", "Buy a lot more"] },
    { id: "sleep", q: "How do market falls affect you?", a: ["I lose sleep", "I worry a lot", "I feel uneasy but stay", "I hardly notice", "I see a chance"] },
  ],
};

export function capacityScore(p, emergencyMonths) {
  let s = 0;
  const yrs = p.person.retirementAge - p.person.age;
  s += yrs >= 25 ? 4 : yrs >= 15 ? 3 : yrs >= 8 ? 2 : yrs >= 3 ? 1 : 0;
  const dependents = p.children.length + (p.spouse.present && !p.spouse.working ? 1 : 0) + p.parentsDependent;
  s += dependents === 0 ? 4 : dependents <= 2 ? 3 : dependents <= 3 ? 2 : 1;
  s += { "very stable": 4, stable: 3, variable: 1 }[p.person.incomeStability] ?? 2;
  s += emergencyMonths >= 6 ? 4 : emergencyMonths >= 3 ? 2 : 0;
  return Math.min(4, Math.round(s / 4));          // 0..4
}

const avg = (ids, answers) => {
  const v = ids.map((q) => answers[q.id]).filter((x) => x !== undefined && x !== null && x !== "");
  return v.length ? Math.round(v.reduce((a, b) => a + Number(b), 0) / v.length) : null;
};

export function riskProfile(p, emergencyMonths, equityByRisk) {
  const capacity = capacityScore(p, emergencyMonths);
  const appetite = avg(QUESTIONS.appetite, p.risk.answers);
  const tolerance = avg(QUESTIONS.tolerance, p.risk.answers);
  const final = Math.min(capacity, tolerance ?? capacity);
  const level = LEVELS[final];
  const equity = equityByRisk[level];
  const ageRule = Math.max(0.1, Math.min(0.9, (100 - p.person.age) / 100));
  return { capacity: LEVELS[capacity], appetite: appetite === null ? "not answered" : LEVELS[appetite], tolerance: tolerance === null ? "not answered (capacity used)" : LEVELS[tolerance],
    profile: level, allocation: { equity, debt: +(1 - equity - 0.1).toFixed(2), gold: 0.1 }, hundredMinusAge: ageRule,
    note: appetite !== null && appetite > final ? "You want more risk than you can afford or handle. The plan uses the lower level." : "" };
}
