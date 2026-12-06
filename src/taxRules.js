// Indian income tax rules for resident individuals, kept as data so a new budget means editing this file only.
// Checked 2026-12-06. Budget 2026 kept the FY 2025-26 rates for FY 2026-27 (tax year 2026-27 under the Income-tax Act, 2025,
// which renumbers sections: e.g. the 87A rebate is cited as section 156 in some guides). Section names below use the familiar old numbers.
export const TAX_RULES = {
  "2026-27": {
    checked: "2026-12-06",
    sources: [
      "https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1",
      "https://www.incometaxindia.gov.in/documents/20117/15766092/FAQs-Budget-2026.pdf",
      "https://www.indiabudget.gov.in/doc/memo.pdf",
    ],
    cess: 0.04,
    new: {
      slabs: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]],
      standardDeduction: 75000,
      rebate: { maxIncome: 1200000, max: 60000, marginalRelief: true },   // not usable against special-rate capital gains
      employerNpsPctOfBasic: 0.14,
      surcharge: [[5000000, 0.10], [10000000, 0.15], [20000000, 0.25]],  // highest rate in the new regime is 25%
    },
    old: {
      slabs: { below60: [[250000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],
        "60to80": [[300000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],
        above80: [[500000, 0], [1000000, 0.20], [Infinity, 0.30]] },
      standardDeduction: 50000,
      rebate: { maxIncome: 500000, max: 12500, marginalRelief: false },
      employerNpsPctOfBasic: 0.10,
      surcharge: [[5000000, 0.10], [10000000, 0.15], [20000000, 0.25], [50000000, 0.37]],
      limits: { sec80C: 150000, sec80CCD1B: 50000, sec80DSelf: 25000, sec80DSelfSenior: 50000, sec80DParents: 25000, sec80DParentsSenior: 50000,
        homeLoanInterestSelfOccupied: 200000, sec80TTA: 10000, sec80TTB: 50000, professionalTax: 2500 },
    },
    capitalGains: { equitySTCG: 0.20, equityLTCG: 0.125, equityLTCGExempt: 125000, otherLTCG: 0.125, specialSurchargeCap: 0.15 },
  },
};
export const CURRENT_TAX_YEAR = "2026-27";
