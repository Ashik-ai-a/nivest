// Worked by hand from the FY 2026-27 slabs (same as FY 2025-26).
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTax, compareRegimes, hraExemption, slabTax } from "../src/tax.js";
const close = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("New regime: salary up to 12.75 lakh pays nothing", () => {
  close(computeTax({ grossSalary: 1275000 }, "new").total, 0);
});

test("New regime: marginal relief just above 12 lakh", () => {
  // salary 13 lakh -> taxable 12.25 lakh; slab tax 63,750 but capped at 25,000 above 12 lakh; + 4% cess
  const r = computeTax({ grossSalary: 1300000 }, "new"); close(r.normalTax, 63750); close(r.total, 26000);
  // FAQ example from the department: income 12,10,000 pays 10,000 (before cess)
  close(computeTax({ otherIncome: 1210000 }, "new").total, 10400);
});

test("New regime: 20 lakh salary", () => {
  close(computeTax({ grossSalary: 2000000 }, "new").total, 192400);   // 1,85,000 + 4%
});

test("New regime: surcharge and its marginal relief", () => {
  close(computeTax({ grossSalary: 6000000 }, "new").total, 1552980);    // 13,57,500 + 10% + 4%
  close(computeTax({ otherIncome: 5010000 }, "new").total, 1090000 * 1.04); // capped at tax on 50 lakh + 10,000
});

test("Old regime with deductions", () => {
  // 10 lakh salary - 50,000 std - 1.5 lakh 80C - 25,000 80D = 7.75 lakh; tax 12,500 + 55,000 = 67,500 + 4%
  close(computeTax({ grossSalary: 1000000, sec80C: 150000, healthSelf: 25000 }, "old").total, 70200);
  // rebate up to 5 lakh taxable
  close(computeTax({ grossSalary: 700000, sec80C: 150000 }, "old").total, 0);
  // senior gets 3 lakh exempt
  close(computeTax({ age: 65, otherIncome: 600000 }, "old").total, (10000 + 20000) * 1.04);
});

test("HRA exemption is the least of the three", () => {
  close(hraExemption({ basic: 600000, hraReceived: 240000, rentPaid: 300000, metro: true }), 240000);
  close(hraExemption({ basic: 600000, hraReceived: 300000, rentPaid: 200000, metro: false }), 140000);
});

test("Capital gains: 1.25 lakh equity LTCG exempt, 12.5% above, no rebate on it in the new regime", () => {
  const r = computeTax({ grossSalary: 1275000, equityLTCG: 225000 }, "new");
  close(r.specialTax, 12500); assert.equal(r.rebate, 0);
});

test("Comparison picks the cheaper regime and finds the break-even", () => {
  const c = compareRegimes({ grossSalary: 1500000, sec80C: 150000 });
  assert.equal(c.better, "new"); assert.ok(c.breakEvenExtraDeductions > 0);
  const n = c.new.total, o = (x) => computeTax({ grossSalary: 1500000, sec80C: 150000, educationLoanInterest: x }, "old").total;
  close(o(c.breakEvenExtraDeductions), n, 2);
  const big = compareRegimes({ grossSalary: 1500000, sec80C: 150000, homeLoanInterest: 200000, healthSelf: 25000, healthParents: 50000, parentsSenior: true, sec80CCD1B: 50000, basic: 750000, hraReceived: 300000, rentPaid: 360000, metro: true });
  assert.equal(big.better, "old");
  close(slabTax(1000000, [[250000, 0], [500000, 0.05], [1000000, 0.2], [Infinity, 0.3]]), 112500);
});
