// Time value of money. Same sign rules and arguments as Excel's PV, FV, PMT, NPER, RATE,
// so every answer can be checked against an Excel sheet.
// type 0 = end of period, 1 = beginning of period.

export function pv(rate, nper, pmt, fv = 0, type = 0) {
  if (rate === 0) return -(fv + pmt * nper);
  const g = (1 + rate) ** nper;
  return -(fv + pmt * (1 + rate * type) * (g - 1) / rate) / g;
}

export function fv(rate, nper, pmt, pv0 = 0, type = 0) {
  if (rate === 0) return -(pv0 + pmt * nper);
  const g = (1 + rate) ** nper;
  return -(pv0 * g + pmt * (1 + rate * type) * (g - 1) / rate);
}

export function pmt(rate, nper, pv0, fv0 = 0, type = 0) {
  if (nper <= 0) return 0;
  if (rate === 0) return -(pv0 + fv0) / nper;
  const g = (1 + rate) ** nper;
  return -(pv0 * g + fv0) * rate / ((1 + rate * type) * (g - 1));
}

export function nper(rate, pmt0, pv0, fv0 = 0, type = 0) {
  if (rate === 0) return -(pv0 + fv0) / pmt0;
  const a = pmt0 * (1 + rate * type);
  const x = (a - fv0 * rate) / (a + pv0 * rate);
  return x > 0 ? Math.log(x) / Math.log(1 + rate) : Infinity;
}

export function rate(nper0, pmt0, pv0, fv0 = 0, type = 0, guess = 0.1) {
  let r = guess;
  for (let i = 0; i < 200; i++) {
    const f = (x) => (x === 0 ? pv0 + pmt0 * nper0 + fv0 : pv0 * (1 + x) ** nper0 + pmt0 * (1 + x * type) * ((1 + x) ** nper0 - 1) / x + fv0);
    const h = 1e-7, y = f(r), d = (f(r + h) - y) / h;
    if (!isFinite(d) || d === 0) break;
    const n = r - y / d;
    if (Math.abs(n - r) < 1e-12) return n;
    r = n;
  }
  return r;
}

// Friendly wrappers that return positive rupee amounts.
export const realRate = (ret, inf) => (1 + ret) / (1 + inf) - 1;                 // I&R!C28
export const grow = (amount, r, years) => amount * (1 + r) ** years;              // FV of one amount
export const discount = (amount, r, years) => amount / (1 + r) ** years;          // PV of one amount
export const pvAnnuity = (amount, r, years, due = true) => pv(r, years, -amount, 0, due ? 1 : 0);
export const sipFor = (target, annualRate, years, already = 0) =>             // monthly SIP, end of month (Goal-wise SIP!I3)
  years <= 0 ? Math.max(0, target - already) : Math.max(0, -pmt(annualRate / 12, years * 12, -already, target));
export const savingFor = (target, r, years, due = true, already = 0) =>
  years <= 0 ? Math.max(0, target - already) : Math.max(0, -pmt(r, years, -already, target, due ? 1 : 0));
export const emi = (loan, annualRate, years, due = false) => -pmt(annualRate / 12, years * 12, loan, 0, due ? 1 : 0);

// First payment of a saving that rises by `step` every year and reaches `target` after `years`.
export function stepUpFirst(target, r, step, years, due = true) {
  if (years <= 0) return target;
  const k = due ? 1 + r : 1;
  if (Math.abs(r - step) < 1e-12) return target / (years * (1 + r) ** (years - 1) * k);
  return target * (r - step) / (((1 + r) ** years - (1 + step) ** years) * k);
}

// PV today of a block of yearly payments from year `from` to year `to` (year 1 = this year).
export function pvBlock(amount, r, from, to, due = true) {
  const n = to - from + 1;
  if (!amount || n <= 0) return 0;
  return pvAnnuity(amount, r, n, due) / (1 + r) ** (from - 1);
}

export const round = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d;
