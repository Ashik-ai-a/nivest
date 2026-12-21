// Every input the app needs. One profile in, the whole plan out.
// Amounts are in rupees, rates as decimals (0.06 = 6%). Empty fields fall back to the defaults below.
import { ASSUMPTIONS as A } from "./assumptions.js";

export const FIELDS = {
  person: {
    name: ["text", "Your name (optional)"],
    lifeStage: ["choice", "Which describes you best?", { options: ["studying or first job", "single and working", "married, no children", "married with children", "single parent", "retired"], default: "single and working" }],
    age: ["number", "Your age", { required: true, min: 18, max: 90 }],
    retirementAge: ["number", "Age you want to retire", { default: 60 }],
    lifeExpectancy: ["number", "Plan money till this age", { default: 85 }],
    city: ["choice", "City type", { options: ["metro", "non-metro"], default: "metro" }],
    incomeStability: ["choice", "How stable is your income?", { options: ["very stable", "stable", "variable"], default: "stable" }],
    smoker: ["bool", "Do you smoke or chew tobacco?", { default: false }],
  },
  spouse: {
    present: ["bool", "Married / partner depends on you", { default: false }],
    age: ["number", "Spouse's age"],
    working: ["bool", "Spouse earns", { default: false }],
    monthlyIncome: ["money", "Spouse's monthly take-home"],
    lifeExpectancy: ["number", "Spouse's life expectancy", { default: 85 }],
    yearlyNeedAfterYourRetirement: ["money", "Spouse's yearly need after your retirement age (if you die early)"],
    needIsFutureValue: ["bool", "Is that amount already in future rupees?", { default: false }],
  },
  children: ["list", "Children", { item: {
    name: ["text", "Name"], age: ["number", "Age"],
    education: ["list", "Education costs (today's rupees)", { item: { perYear: ["money", "Rs per year"], fromYear: ["number", "From year (1 = this year)"], toYear: ["number", "To year"] } }],
    marriageCostToday: ["money", "Marriage cost in today's rupees"], marriageInYears: ["number", "Marriage after how many years"],
  } }],
  parentsDependent: ["number", "Parents who depend on you", { default: 0 }],
  income: {
    monthlyTakeHome: ["money", "Your monthly take-home pay", { required: true }],
    otherMonthly: ["money", "Other monthly income (rent, interest)"],
    yearlyBonus: ["money", "Yearly bonus after tax"],
    expectedRaise: ["rate", "Expected yearly salary rise", { default: 0.05 }],
  },
  expenses: {
    monthlyEssential: ["money", "Essential monthly spending (food, rent, bills, school fees)", { required: true }],
    monthlyLifestyle: ["money", "Other monthly spending (eating out, shopping, trips)"],
    yourShareOfSpending: ["rate", "Share of household spending that is only yours", { default: 0.25 }],
    retirementSpendingRatio: ["rate", "Spending after retirement as % of today's", { default: 1.0 }],
    expensesAtBeginning: ["bool", "Treat yearly expenses as paid at the start of the year", { default: true }],
  },
  assets: {
    savingsAccount: ["money", "Savings account + cash"], fixedDeposits: ["money", "FDs / RDs"],
    debtFunds: ["money", "Debt funds / bonds"], equityFunds: ["money", "Equity mutual funds"], stocks: ["money", "Shares"],
    ppfEpfNps: ["money", "PPF / EPF / NPS (retirement money)"], gold: ["money", "Gold"],
    homeYouLiveIn: ["money", "Home you live in (not counted for goals)"], otherRealEstate: ["money", "Other property"],
    vehicles: ["money", "Vehicles (not counted for goals)"], other: ["money", "Other assets"],
    earmarkedForRetirement: ["money", "Of the above, already kept only for retirement"],
  },
  loans: ["list", "Loans", { item: {
    type: ["choice", "Type", { options: ["home", "car", "personal", "education", "gold", "other"] }],
    outstanding: ["money", "Amount still to repay"], annualRate: ["rate", "Interest rate"], yearsLeft: ["number", "Years left"], emi: ["money", "Monthly EMI (empty = calculate)"],
  } }],
  creditCards: ["list", "Credit cards", { item: {
    name: ["text", "Card"], balance: ["money", "Unpaid balance"], monthlyRate: ["rate", "Interest per month", { default: A.creditCard.typicalMonthlyRate }],
    minPaymentPct: ["rate", "Minimum due %", { default: A.creditCard.minPaymentPct }], paysFullEveryMonth: ["bool", "You pay the full bill every month", { default: true }],
  } }],
  insurance: {
    termCover: ["money", "Term life cover you already have"], employerLifeCover: ["money", "Life cover from employer"],
    traditionalPolicies: ["list", "Endowment / money-back / ULIP policies", { item: {
      name: ["text", "Policy"], yearlyPremium: ["money", "Yearly premium"], premiumYearsLeft: ["number", "Premium years left"],
      maturityValue: ["money", "Promised maturity amount"], yearsToMaturity: ["number", "Years to maturity"], sumAssured: ["money", "Life cover"],
    } }],
    healthCover: ["money", "Own health insurance cover"], employerHealthCover: ["money", "Health cover from employer"],
    hasSuperTopUp: ["bool", "Has a super top-up", { default: false }],
    hasCriticalIllness: ["bool", "Has critical illness cover", { default: false }],
    hasDisabilityCover: ["bool", "Has accident / disability cover", { default: false }],
  },
  goals: ["list", "Goals", { item: {
    name: ["text", "Goal"], costToday: ["money", "Cost in today's rupees"], years: ["number", "After how many years"],
    kind: ["choice", "Kind", { options: ["general", "education", "medical", "home", "vehicle", "travel", "emergency", "other"], default: "general" }],
    alreadyFuture: ["bool", "Cost is already the future price (no inflation)", { default: false }],
    alreadySaved: ["money", "Money already kept for this goal"],
    priority: ["number", "Priority (1 = must have, 4 = nice to have)", { default: 2 }],
  } }],
  cardSpend: {
    amazon: ["money", "Amazon"], flipkart: ["money", "Flipkart"], myntra: ["money", "Myntra"], foodDelivery: ["money", "Swiggy / Zomato"], bills: ["money", "Electricity, phone and other bills"],
    onlineOther: ["money", "Other online shopping"], offline: ["money", "Shops, groceries, restaurants (in person)"], international: ["money", "Spending abroad / in foreign currency"], fuel: ["money", "Fuel"],
    amazonPrime: ["bool", "You have Amazon Prime", { default: false }],
  },
  current: {
    monthlySipNow: ["money", "SIPs you already run each month"],
    sipStepUp: ["rate", "Yearly rise in SIP you can manage", { default: 0.0 }],
  },
  rates: {
    inflation: ["rate", "Inflation", { default: A.inflation.value }],
    preRetirementReturn: ["rate", "Expected return before retirement", { default: A.returns.equityFund }],
    postRetirementReturn: ["rate", "Expected return after retirement", { default: A.postRetirementReturn.value }],
    insuranceProceedsReturn: ["rate", "Return on insurance claim money", { default: A.insuranceProceedsReturn.value }],
  },
  risk: {
    answers: ["object", "Answers to the risk questions (see risk.js QUESTIONS)"],
  },
  investments: ["list", "Investments you hold (optional detail)", { item: {
    name: ["text", "Name (fund, share, FD, policy)"], kind: ["choice", "Kind", { options: ["equity fund", "debt fund", "hybrid fund", "shares", "FD / RD", "PPF / EPF / NPS", "gold", "property", "other"] }],
    value: ["money", "Value today"], monthlySip: ["money", "Monthly SIP into it"], forGoal: ["text", "Kept for which goal (optional)"],
  } }],
  events: ["list", "Life events to test (what if...)", { item: {
    type: ["choice", "What happens", { options: ["sell an asset", "bonus / inheritance", "big purchase", "job loss", "new child", "marriage"], default: "sell an asset" }],
    asset: ["choice", "Asset sold", { options: ["property", "shares", "equity funds", "debt funds", "gold", "fixed deposit", "vehicle", "home you live in", "other"], default: "property" }],
    amount: ["money", "Money received / spent"], bookValue: ["money", "Value of that asset in your list (if different)"],
    loanToClose: ["text", "Loan type it closes (e.g. home), if any"],
    downPayment: ["money", "Down payment (big purchase)"], loanAmount: ["money", "Loan taken (big purchase)"], loanRate: ["rate", "Loan rate", { default: 0.09 }], loanYears: ["number", "Loan years", { default: 5 }], loanType: ["text", "Loan type", { default: "other" }],
    educationPerYear: ["money", "School fees per year (new child)", { default: 100000 }], extraMonthly: ["money", "Extra monthly spending (new child)", { default: 15000 }],
  } }],
  tax: {
    regimeNow: ["choice", "Regime you use now", { options: ["not sure", "new", "old"], default: "not sure" }],
    grossSalary: ["money", "Yearly gross salary (CTC minus employer PF), from Form 16 / payslips"],
    basic: ["money", "Yearly basic salary (+ DA)"], hraReceived: ["money", "Yearly HRA received"], rentPaid: ["money", "Yearly rent you pay"],
    otherIncome: ["money", "Other yearly income (FD interest, rent received, freelance)"], savingsInterest: ["money", "Savings account interest per year"],
    sec80C: ["money", "80C: PF + PPF + ELSS + life premium + tuition + home loan principal"], sec80CCD1B: ["money", "Your extra NPS (80CCD(1B))"],
    employerNps: ["money", "Employer's NPS contribution per year"], healthSelf: ["money", "Health insurance premium: self and family"],
    healthParents: ["money", "Health insurance premium: parents"], parentsSenior: ["bool", "Parents are 60 or older", { default: false }],
    homeLoanInterest: ["money", "Home loan interest per year (home you live in)"], educationLoanInterest: ["money", "Education loan interest per year"],
    professionalTax: ["money", "Professional tax per year"],
    equitySTCG: ["money", "Short-term gains on shares / equity funds (held up to 1 year)"], equityLTCG: ["money", "Long-term gains on shares / equity funds"], otherLTCG: ["money", "Long-term gains on property, gold, etc."],
  },
  estate: {
    hasWill: ["bool", "Has a written will", { default: false }],
    nomineesUpdated: ["bool", "Nominees updated on all accounts and policies", { default: false }],
  },
};

const isList = (f) => Array.isArray(f) && f[0] === "list";

function fill(spec, value) {
  if (isList(spec)) return (value || []).map((v) => fill(spec[2].item, v));
  if (Array.isArray(spec)) {
    const opt = spec[2] || {};
    if (value === undefined || value === null || value === "") return opt.default !== undefined ? opt.default : (["money", "number", "rate"].includes(spec[0]) ? 0 : spec[0] === "bool" ? false : spec[0] === "object" ? {} : "");
    return value;
  }
  const out = {};
  for (const k of Object.keys(spec)) out[k] = fill(spec[k], value ? value[k] : undefined);
  return out;
}

export function normalize(input) {
  const p = fill(FIELDS, input || {});
  // Older users: if no plan-till age was given, plan at least 10 more years.
  if (!(input?.person?.lifeExpectancy) && p.person.age >= p.person.lifeExpectancy - 5) p.person.lifeExpectancy = p.person.age + 10;
  const errors = [];
  if (!p.person.age) errors.push("Your age.");
  if (!p.income.monthlyTakeHome && p.person.lifeStage !== "retired" && p.person.lifeStage !== "studying or first job") errors.push("Your monthly take-home pay.");
  if (!p.expenses.monthlyEssential) errors.push("Your must-pay monthly spending.");
  p.person.retired = p.person.lifeStage === "retired" || p.person.retirementAge <= p.person.age;
  if (p.person.retired) p.person.retirementAge = Math.min(p.person.retirementAge, p.person.age);
  if (p.person.lifeExpectancy <= p.person.age) errors.push("Plan-till age must be more than your age.");
  else if (!p.person.retired && p.person.lifeExpectancy <= p.person.retirementAge) errors.push("Plan-till age must be more than retirement age.");
  for (const [k, v] of Object.entries(p.rates)) if (v < -0.5 || v > 1) errors.push(`${k} looks wrong: type 0.06 for 6%.`);
  return { profile: p, errors };
}
