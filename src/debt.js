// Loans and credit cards: EMI, schedule, prepayment, card payoff, which debt to clear first.
import { emi, nper } from "./tvm.js";

export function loanSummary(l) {
  const e = l.emi || (l.outstanding && l.yearsLeft ? emi(l.outstanding, l.annualRate, l.yearsLeft) : 0);
  const months = l.outstanding && e ? nper(l.annualRate / 12, -e, l.outstanding) : 0;
  const totalPaid = e * months;
  return { ...l, emi: e, monthsLeft: months, totalInterestLeft: Math.max(0, totalPaid - l.outstanding) };
}

// Interest saved and months cut by a one-time prepayment (EMI kept the same).
export function prepayment(l, amount) {
  const s = loanSummary(l), m = l.annualRate / 12;
  const left = Math.max(0, l.outstanding - amount);
  const months = left ? nper(m, -s.emi, left) : 0;
  return { monthsSaved: s.monthsLeft - months, interestSaved: s.totalInterestLeft - Math.max(0, s.emi * months - left) };
}

// Paying only the minimum due on a card.
export function cardMinimumOnly({ balance, monthlyRate, minPaymentPct = 0.05, floor = 200 }) {
  let b = balance, months = 0, interest = 0;
  while (b > 0.5 && months < 1200) {
    const i = b * monthlyRate; interest += i; b += i;
    const pay = Math.min(b, Math.max(floor, b * minPaymentPct)); b -= pay; months++;
  }
  return { months, interest, totalPaid: balance + interest, yearlyRate: (1 + monthlyRate) ** 12 - 1 };
}

// Avalanche (highest rate first) payoff with a fixed monthly budget for all debts.
export function payoffPlan(debts, monthlyBudget, method = "avalanche") {
  let list = debts.filter((d) => d.balance > 0).map((d) => ({ ...d, left: d.balance, paidOffMonth: null, interest: 0 }));
  const minOf = (d) => d.minPayment ?? Math.max(200, d.left * 0.05);
  if (monthlyBudget < list.reduce((s, d) => s + Math.min(d.left, minOf(d)), 0)) return { possible: false };
  let month = 0;
  while (list.some((d) => d.left > 0.5) && month < 1200) {
    month++;
    for (const d of list) if (d.left > 0) { const i = d.left * d.monthlyRate; d.left += i; d.interest += i; }
    let budget = monthlyBudget;
    for (const d of list) if (d.left > 0) { const p = Math.min(d.left, minOf(d)); d.left -= p; budget -= p; }
    const order = list.filter((d) => d.left > 0).sort(method === "snowball" ? (a, b) => a.left - b.left : (a, b) => b.monthlyRate - a.monthlyRate);
    for (const d of order) { const p = Math.min(d.left, budget); d.left -= p; budget -= p; if (budget <= 0) break; }
    for (const d of list) if (d.left <= 0.5 && d.paidOffMonth === null) d.paidOffMonth = month;
  }
  return { possible: true, months: month, totalInterest: list.reduce((s, d) => s + d.interest, 0), order: list.map((d) => ({ name: d.name, paidOffMonth: d.paidOffMonth, interest: d.interest })) };
}

// Prepay the loan or invest? Compare the loan's after-tax cost with the investment's after-tax return.
export function prepayOrInvest({ loanRate, taxBenefitRate = 0, investReturn }) {
  const cost = loanRate * (1 - taxBenefitRate);
  return { loanCostAfterTax: cost, investReturn, advice: cost > investReturn ? "Prepay the loan" : "Keep the loan and invest; prepay only for peace of mind" };
}
