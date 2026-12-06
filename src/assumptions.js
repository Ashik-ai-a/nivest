// Every rule of thumb and default the app uses, in one place, so it can be changed and dated.
// "source" says where the number came from. Review these at least once a year.
export const ASSUMPTIONS = {
  reviewed: "2026-12-06",
  inflation: { value: 0.06, source: "Long-run Indian CPI is about 5-6%; ma'am's caselets use 5-6%" },
  educationInflation: { value: 0.10, source: "Education costs usually rise faster than CPI" },
  medicalInflation: { value: 0.10, source: "Health costs usually rise faster than CPI" },
  // Expected post-tax returns used for planning (not a promise of any product).
  returns: {
    savingsAccount: 0.03, fixedDeposit: 0.065, debtFund: 0.065, hybridFund: 0.09, equityFund: 0.11,
    source: "Conservative long-run averages; ma'am's Desai case (case% sheet) shows FD 6.13%, equity funds 13-20% over 2019-24",
  },
  // Which return to use for a goal, by years left (safer money for near goals).
  goalReturnByYears: [
    { upTo: 3, rate: 0.065, mix: "Debt fund / FD / RD" },
    { upTo: 7, rate: 0.09, mix: "Hybrid fund (equity + debt)" },
    { upTo: 100, rate: 0.11, mix: "Equity funds (index / large cap)" },
  ],
  insuranceProceedsReturn: { value: 0.08, source: "Safe return on the claim money the family invests" },
  postRetirementReturn: { value: 0.07, source: "Mostly debt after retirement; ma'am's Desai case uses FD 6.13%" },
  emergencyFundMonths: { value: 6, source: "3-6 months of essential expenses; 6 if one earner" },
  savingsRatioTarget: 0.20,
  debtServiceMax: 0.40,          // EMIs / take-home income
  houseEmiMax: 0.30,
  lifeCoverIncomeMultiple: 10,   // quick check only; needs-based number is the real answer
  healthCover: { individual: 500000, familyFloater: 1000000, metroFamilyFloater: 1500000, seniorParent: 1000000,
    source: "Common planner rule of thumb; check hospital costs in your city" },
  creditCard: { minPaymentPct: 0.05, minPaymentFloor: 200, typicalMonthlyRate: 0.0375,
    source: "Card statements in India typically show 5% minimum due and about 3.5-3.75% interest a month" },
  equityByRisk: { Conservative: 0.20, "Moderately Conservative": 0.35, Moderate: 0.50, "Moderately Aggressive": 0.65, Aggressive: 0.80 },
  retireAgeLimits: { earliest: 40, latest: 75 },
};
