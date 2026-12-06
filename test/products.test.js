import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lifeInsurerTable, healthInsurerTable, cardValues } from "../src/products.js";
const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const close = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("Life data matches the IRDAI handbook figures", () => {
  const d = load("life-insurers.json"), by = (n) => d.insurers.find((x) => x.insurer === n);
  assert.equal(by("LIC").claims, 869086); close(by("LIC").paidPctNo, 97.59);
  close(by("HDFC Life").paidPctNo, 99.68); close(by("Axis Max Life").paidPctNo, 99.7); close(by("SBI Life").paidPctAmt, 95.26);
  close(d.industry.paidPctNo, 97.82);
  const t = lifeInsurerTable(d);
  assert.ok(t.rows.every((r) => r.claims >= 1000)); assert.ok(t.smallSample.includes("Bandhan"));
  for (let i = 1; i < t.rows.length; i++) assert.ok(t.rows[i - 1].score >= t.rows[i].score);
});

test("Health data matches IRDAI Statement 10", () => {
  const d = load("health-insurers.json"), by = (n) => d.insurers.find((x) => x.insurer.startsWith(n));
  close(by("Star Health").icr2425, 70.3); close(by("Niva Bupa").icr2425, 61.22); close(by("ICICI Lombard").icr2425, 82.24); close(by("The New India").icr2425, 100.98);
  const t = healthInsurerTable(d); assert.equal(t.rows.find((r) => r.insurer.startsWith("The New India")).band, "Over 100%: loss-making on health");
});

test("Card value: rewards minus fee with GST, waiver and forex", () => {
  const d = load("credit-cards.json");
  const spend = { amazon: 5000, flipkart: 0, myntra: 0, foodDelivery: 2000, bills: 3000, onlineOther: 2000, offline: 8000, international: 0, fuel: 0 };
  const r = cardValues(d, spend);
  const sbi = r.ranked.find((c) => c.id === "sbi-cashback");
  // rewards: (5000+2000+2000)*12*5% + 8000*12*1% = 5,400 + 960 = 6,360; yearly spend 2.4 lakh >= 2 lakh, so renewal fee waived
  close(sbi.rewards, 6360); close(sbi.feeLater, 0); close(sbi.feeYear1, 999 * 1.18);
  const amz = r.ranked.find((c) => c.id === "icici-amazon-pay"); close(amz.rewards, 5000 * 12 * 0.05 + 15000 * 12 * 0.01);
  const np = cardValues(d, spend, { amazonPrime: false }).ranked.find((c) => c.id === "icici-amazon-pay"); close(np.rewards, 5000 * 12 * 0.03 + 15000 * 12 * 0.01);
  for (let i = 1; i < r.ranked.length; i++) assert.ok(r.ranked[i - 1].value >= r.ranked[i].value);
  assert.ok(r.notEstimated.some((c) => c.id === "hdfc-regalia-gold"));
  assert.match(cardValues(d, spend, { carriesBalance: true }).warnings[0], /carry a card balance/);
});
