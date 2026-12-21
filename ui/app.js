import { FIELDS, normalize } from "../src/profile.js";
import { buildPlan, fmt } from "../src/plan.js";
import { QUESTIONS } from "../src/risk.js";
import { projectSavings } from "../src/retirement.js";
import { lifeInsurerTable, healthInsurerTable, cardValues } from "../src/products.js";
import { createAvatar, mountJourney, countTo, revealOnScroll, CHAPTERS } from "./journey.js";

// Split a heading into words that rise in one after another.
function kin(el) { if (!el) return; const t = el.textContent.trim(); el.innerHTML = t.split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(" "); }

const KEY = "moneycompass.profile.v1";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const short = (x) => { const a = Math.abs(x), s = x < 0 ? "-" : ""; return a >= 1e7 ? `${s}Rs ${(a / 1e7).toFixed(2)} Cr` : a >= 1e5 ? `${s}Rs ${(a / 1e5).toFixed(1)} L` : `${s}Rs ${fmt(a)}`; };
const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;

// ---------- state, saved only in this browser ----------
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { state = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ } };
const getAt = (o, path) => path.reduce((x, k) => (x == null ? undefined : x[k]), o);
function setAt(o, path, v) {
  let x = o;
  path.slice(0, -1).forEach((k, i) => { if (x[k] == null) x[k] = typeof path[i + 1] === "number" ? [] : {}; x = x[k]; });
  const last = path[path.length - 1];
  if (v === undefined) delete x[last]; else x[last] = v;
}

// ---------- product data (bundled files, nothing is sent out) ----------
const DATA = {};
Promise.all(["life-insurers", "health-insurers", "credit-cards"].map((f) => fetch(`data/${f}.json`).then((r) => r.json()).then((d) => (DATA[f] = d)).catch(() => null)))
  .then(() => { if (!$("#plan").hidden) renderPlan(); });

// ---------- screens ----------
function show(id) { for (const s of ["welcome", "onboard", "plan"]) $("#" + s).hidden = s !== id; window.scrollTo(0, 0); }
const onboarded = () => state._onboarded && state.person?.age;

// ---------- first questions ----------
const STAGES = [
  ["studying or first job", "Studying or just started working"], ["single and working", "Single, working"], ["married, no children", "Married, no children yet"],
  ["married with children", "Married with children"], ["single parent", "Single parent"], ["retired", "Retired"],
];
const stage = () => state.person?.lifeStage || "single and working";
const retired = () => stage() === "retired";
const STEPS = [
  { q: "How old are you?", hint: "This sets how long your money has to work.", fields: [["number", ["person", "age"], "years"]] },
  { q: "Which describes you best?", hint: "So we only ask what matters to you.", chips: true },
  { q: () => (retired() ? "How much comes in each month?" : "How much do you take home each month?"), hint: () => (retired() ? "Pension, rent, interest: everything that comes in." : "Your salary after tax and PF, as it lands in your bank. Add your partner's if you plan together."), fields: [["money", ["income", "monthlyTakeHome"]]] },
  { q: "What do you spend in a month?", hint: "A rough number is fine. Do not include loan EMIs.", fields: [["money", ["expenses", "monthlyEssential"], "Must-pay: rent, food, bills, school fees"], ["money", ["expenses", "monthlyLifestyle"], "Everything else: eating out, shopping, trips"]] },
  { q: "How much have you saved so far?", hint: "Leave a box empty if it is zero.", fields: [["money", ["assets", "savingsAccount"], "In bank accounts and FDs"], ["money", ["assets", "equityFunds"], "In mutual funds and shares"], ["money", ["assets", "ppfEpfNps"], "In PF, PPF and NPS"]] },
  { q: "Do you have any loans or unpaid card bills?", hint: "Home, car, personal or education loans, or a credit card you do not pay in full.", yesno: "_hasDebt" },
];
let obi = 0;
function moneyInput(path, label) {
  const v = getAt(state, path);
  const w = document.createElement("label"); w.className = "big-input";
  w.innerHTML = `${label ? `<span class="lab">${esc(label)}</span>` : ""}<span class="unit">Rs</span><input type="number" inputmode="numeric" min="0" step="any" value="${esc(v ?? "")}" placeholder="0"><span class="say"></span>`;
  const i = w.querySelector("input"), say = w.querySelector(".say");
  if (label) w.querySelector(".unit").style.top = "48px";
  const upd = () => { const n = Number(i.value); say.textContent = i.value && n >= 1000 ? short(n) : ""; };
  i.oninput = () => { setAt(state, path, i.value === "" ? undefined : Number(i.value)); upd(); save(); };
  i.onkeydown = (e) => { if (e.key === "Enter") next(); };
  upd(); return w;
}
let obAvatar = null;
function obAge() { const a = Number(state.person?.age); const ok = a >= 18 && a <= 100; if (obAvatar) obAvatar.setAge(ok ? a : 25); $("#obAge").textContent = ok ? `age ${a}` : "you"; }
function renderStep() {
  const s = STEPS[obi], val = (x) => (typeof x === "function" ? x() : x);
  if (!obAvatar) obAvatar = createAvatar($("#obWho"));
  obAge();
  $("#obBar").style.width = `${(obi + 1) / STEPS.length * 100}%`;
  $("#obStep").textContent = `Question ${obi + 1} of ${STEPS.length}`;
  $("#obQ").textContent = val(s.q); $("#obHint").textContent = val(s.hint) || "";
  const body = $("#obBody"); body.innerHTML = "";
  if (s.chips || s.yesno) {
    const c = document.createElement("div"); c.className = "chips";
    const opts = s.chips ? STAGES : [[true, "Yes"], [false, "No"]];
    for (const [v, t] of opts) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = t;
      const on = s.chips ? state.person?.lifeStage === v : state[s.yesno] === v;
      b.className = "chip" + (on ? " on" : "");
      b.onclick = () => { if (s.chips) { setAt(state, ["person", "lifeStage"], v); applyStage(); } else state[s.yesno] = v; save(); next(); };
      c.append(b);
    }
    body.append(c);
  } else for (const [type, path, label] of s.fields) {
    if (type === "money") body.append(moneyInput(path, label));
    else {
      const w = document.createElement("label"); w.className = "big-input noprefix";
      w.innerHTML = `<input type="number" inputmode="numeric" min="18" max="100" value="${esc(getAt(state, path) ?? "")}" placeholder="${esc(label)}">`;
      const i = w.querySelector("input"); i.oninput = () => { setAt(state, path, i.value === "" ? undefined : Number(i.value)); save(); obAge(); };
      i.onkeydown = (e) => { if (e.key === "Enter") next(); };
      body.append(w);
    }
  }
  $("#obBack").style.visibility = obi ? "visible" : "hidden";
  $("#obNext").textContent = obi === STEPS.length - 1 ? "See my plan" : "Next";
  const first = body.querySelector("input"); if (first) first.focus();
}
function applyStage() {
  const st = stage();
  setAt(state, ["spouse", "present"], st.startsWith("married"));
  if (st === "retired" && (state.person.retirementAge ?? 60) > state.person.age) setAt(state, ["person", "retirementAge"], state.person.age);
}
function next() {
  if (obi === 0 && !(state.person?.age >= 18 && state.person.age <= 100)) { $("#obHint").textContent = "Please type your age (18 to 100)."; return; }
  if (obi === 1 && !state.person?.lifeStage) { $("#obHint").textContent = "Pick the closest one."; return; }
  if (obi === 2 && !state.income?.monthlyTakeHome && !["retired", "studying or first job"].includes(stage())) { $("#obHint").textContent = "Please add what you take home each month."; return; }
  if (obi === 3 && !state.expenses?.monthlyEssential) { $("#obHint").textContent = "Please add your must-pay monthly spending."; return; }
  if (obi === 5 && state._hasDebt === undefined) { $("#obHint").textContent = "Pick Yes or No."; return; }
  if (obi < STEPS.length - 1) { obi++; renderStep(); return; }
  state._onboarded = true; save(); show("plan"); renderPlan();
  if (state._hasDebt) setTimeout(() => openSheet("debt"), 400);
}
$("#obNext").onclick = next;
$("#obBack").onclick = () => { if (obi > 0) { obi--; renderStep(); } };

// ---------- detail panels ("make your plan sharper") ----------
const isList = (f) => Array.isArray(f) && f[0] === "list";
const EVENT_FIELDS = { "sell an asset": ["asset", "amount", "bookValue", "loanToClose"], "bonus / inheritance": ["amount"], "big purchase": ["amount", "downPayment", "loanAmount", "loanRate", "loanYears", "loanType"], "job loss": [], "new child": ["educationPerYear", "extraMonthly"], marriage: ["amount"] };
const HIDE = new Set(["person.lifeStage", "assets.earmarkedForRetirement", "expenses.expensesAtBeginning"]);
const SHEETS = {
  basics: { t: "Your basics", s: "Age, income, spending.", hint: "Change anything you told us at the start.", groups: ["person", "income", "expenses"] },
  family: { t: "Your family", s: "Partner, children, parents.", hint: "Who depends on you changes how much cover and saving you need.", groups: ["spouse", "children", "parentsDependent"] },
  goals: { t: "Your goals", s: "Car, home, travel, studies, wedding.", hint: "Big or small. Add what it costs today and when you need it.", groups: ["goals"] },
  protect: { t: "Insurance you have", s: "Life, health, accident cover.", hint: "Include what your employer gives you.", groups: ["insurance"] },
  debt: { t: "Loans and credit cards", s: "EMIs and card dues.", hint: "So we can tell you what to clear first.", groups: ["loans", "creditCards"] },
  money: { t: "Your savings in detail", s: "FDs, funds, gold, property, SIPs.", hint: "Split your savings for a sharper plan.", groups: ["assets", "investments", "current"] },
  tax: { t: "Income tax", s: "Old or new regime?", hint: "Use your Form 16 or payslip. Every box is optional.", groups: ["tax"] },
  cards: { t: "Where you spend", s: "To compare credit cards.", hint: "Rough monthly amounts are enough.", groups: ["cardSpend"] },
  risk: { t: "Your investing style", s: "5 quick questions.", hint: "How you feel about ups and downs.", groups: ["risk"] },
  whatif: { t: "What if...", s: "Sell a house, bonus, job loss, a baby.", hint: "Try a life event and see what changes.", groups: ["events"] },
  estate: { t: "Will and nominees", s: "Protect your family's access.", hint: "", groups: ["estate"] },
  advanced: { t: "Assumptions", s: "Inflation and returns.", hint: "Only change these if you know why.", groups: ["rates"] },
};
const GROUP_TITLES = { person: "About you", income: "Income", expenses: "Spending", spouse: "Partner", children: "Children", parentsDependent: "Parents", assets: "What you own", investments: "Investments", current: "Saving now", loans: "Loans", creditCards: "Credit cards" };

function fieldEl(path, spec) {
  const [type, label, opt = {}] = spec, v = getAt(state, path);
  const box = document.createElement("div"); box.className = "field";
  if (type === "bool") {
    box.innerHTML = `<label class="toggle"><input type="checkbox"> ${esc(label)}</label>`;
    const i = box.querySelector("input"); i.checked = v ?? opt.default ?? false;
    i.onchange = () => { setAt(state, path, i.checked); changed(); if (path.join(".") === "spouse.present") refreshSheet(); };
    return box;
  }
  if (type === "choice") {
    box.innerHTML = `<label>${esc(label)}</label><select>${opt.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
    const s = box.querySelector("select"); s.value = v ?? opt.default ?? opt.options[0];
    if (v === undefined) setAt(state, path, s.value);
    s.onchange = () => { setAt(state, path, s.value); changed(); if (path[0] === "events") refreshSheet(); };
    return box;
  }
  const unit = type === "money" ? ["pre", "Rs"] : type === "rate" ? ["post", "%"] : null;
  const shown = v === undefined || v === "" ? "" : type === "rate" ? +(v * 100).toFixed(4) : v;
  const ph = opt.default !== undefined ? (type === "rate" ? +(opt.default * 100).toFixed(2) : opt.default) : "";
  box.innerHTML = `<label>${esc(label)}</label><div class="wrap ${unit ? unit[0] : ""}">${unit ? `<span class="unit">${unit[1]}</span>` : ""}<input ${type === "text" ? 'type="text"' : 'type="number" inputmode="decimal" step="any"'} value="${esc(shown)}" placeholder="${esc(ph)}"></div>${type === "money" ? '<span class="hint"></span>' : ""}`;
  const i = box.querySelector("input"), hint = box.querySelector(".hint");
  const showHint = () => { if (hint) { const n = Number(i.value); hint.textContent = i.value && n >= 1000 ? short(n) : ""; } };
  showHint();
  i.oninput = () => {
    showHint(); const raw = i.value.trim();
    if (raw === "") setAt(state, path, undefined); else if (type === "text") setAt(state, path, raw); else { const n = Number(raw); if (Number.isFinite(n)) setAt(state, path, type === "rate" ? n / 100 : n); }
    changed();
  };
  return box;
}
function listEl(path, spec) {
  const [, label, { item }] = spec;
  const wrap = document.createElement("div"); wrap.className = "list";
  const arr = getAt(state, path) || [];
  arr.forEach((_, idx) => {
    const it = document.createElement("div"); it.className = "item";
    let keys = Object.keys(item);
    if (path[0] === "events") { const t = getAt(state, [...path, idx, "type"]) || "sell an asset"; keys = ["type", ...EVENT_FIELDS[t]]; }
    for (const k of keys) it.append(isList(item[k]) ? listEl([...path, idx, k], item[k]) : fieldEl([...path, idx, k], item[k]));
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "btn ghost small remove"; rm.textContent = "Remove";
    rm.onclick = () => { arr.splice(idx, 1); setAt(state, path, arr); refreshSheet(); changed(); };
    it.append(rm); wrap.append(it);
  });
  const add = document.createElement("button"); add.type = "button"; add.className = "btn ghost small"; add.style.justifySelf = "start";
  add.textContent = "+ Add " + label.toLowerCase().replace(/ \(.*\)/, "").replace(/ren$/, "").replace(/ies$/, "y").replace(/s$/, "");
  add.onclick = () => { arr.push({}); setAt(state, path, arr); refreshSheet(); changed(); };
  wrap.append(add); return wrap;
}
function riskEl() {
  const box = document.createElement("div"); box.className = "list";
  for (const q of [...QUESTIONS.appetite, ...QUESTIONS.tolerance]) {
    const f = document.createElement("div"); f.className = "field";
    const v = getAt(state, ["risk", "answers", q.id]);
    f.innerHTML = `<label>${esc(q.q)}</label><select><option value="">Choose</option>${q.a.map((a, i) => `<option value="${i}">${esc(a)}</option>`).join("")}</select>`;
    const s = f.querySelector("select"); s.value = v ?? "";
    s.onchange = () => { setAt(state, ["risk", "answers", q.id], s.value === "" ? undefined : Number(s.value)); changed(); };
    box.append(f);
  }
  return box;
}
let openKey = null;
function openSheet(key) {
  openKey = key; const S = SHEETS[key];
  $("#sheetTitle").textContent = S.t; $("#sheetHint").textContent = S.hint || "";
  refreshSheet(); const d = $("#sheet"); if (!d.open) d.showModal();
}
function refreshSheet() {
  if (!openKey) return;
  const S = SHEETS[openKey], body = $("#sheetBody"), top = $("#sheet").scrollTop; body.innerHTML = "";
  for (const g of S.groups) {
    const spec = FIELDS[g];
    if (S.groups.length > 1 && GROUP_TITLES[g]) { const h = document.createElement("div"); h.className = "sub-h"; h.textContent = GROUP_TITLES[g]; body.append(h); }
    if (g === "risk") body.append(riskEl());
    else if (isList(spec)) body.append(listEl([g], spec));
    else if (Array.isArray(spec)) body.append(fieldEl([g], spec));
    else for (const f of Object.keys(spec)) {
      if (HIDE.has(`${g}.${f}`)) continue;
      if (g === "spouse" && f !== "present" && !state.spouse?.present) continue;
      body.append(isList(spec[f]) ? listEl([g, f], spec[f]) : fieldEl([g, f], spec[f]));
    }
  }
  $("#sheet").scrollTop = top;
}
$("#sheet").addEventListener("close", () => { openKey = null; save(); renderPlan(); });

let timer;
function changed() { clearTimeout(timer); timer = setTimeout(() => { save(); renderPlan(); }, 250); }

// ---------- the plan ----------
const STEP = { 0: "Spending", 1: "Safety", 2: "Debt", 3: "Protection", 4: "Retirement", 5: "Goals", 6: "Investing", 7: "Family" };
function sharpenCards() {
  const filled = (g) => { const v = state[g]; if (g === "spouse") return !!v?.present && Object.keys(v).length > 1; if (g === "parentsDependent") return v > 0; return Array.isArray(v) ? v.length > 0 : v && typeof v === "object" ? Object.keys(v).length > 0 : !!v; };
  const st = stage(), suggest = new Set(["protect"]);
  if (st.includes("children") || st === "single parent" || st.startsWith("married")) suggest.add("family");
  if (state._hasDebt) suggest.add("debt");
  if (!retired()) suggest.add("goals");
  return Object.entries(SHEETS).map(([k, S]) => {
    const done = k === "basics" || S.groups.some(filled);
    return `<button class="sh rv ${done ? "done" : suggest.has(k) ? "suggested" : ""}" data-k="${k}" type="button"><i>${done ? "Added" : suggest.has(k) ? "Suggested" : "Optional"}</i><b>${esc(S.t)}</b><span>${esc(S.s)}</span></button>`;
  }).join("");
}

function hero(r, p) {
  const s = r.score;
  $("#scoreArc").setAttribute("stroke-dasharray", `${s} 100`); countTo($("#scoreNum"), s, (v) => Math.round(v), 1200);
  const w = s >= 80 ? ["Strong", "var(--good)"] : s >= 60 ? ["Good, a few gaps", "var(--good)"] : s >= 40 ? ["Fair, needs work", "var(--warn)"] : ["Needs attention", "var(--bad)"];
  $("#scoreWord").textContent = w[0]; $("#scoreWord").style.fill = w[1];
  countTo($("#fNet"), r.netWorth.netWorth, short); countTo($("#fSurplus"), r.cashFlow.surplus, short);
  $("#fSurplusNote").textContent = r.cashFlow.surplus < 0 ? (p.person.retired ? "taken from savings" : "spending more than comes in") : "after spending and EMIs";
  $("#fEmer").textContent = `${r.ratios.emergencyMonths.toFixed(1)} of 6 months`;
  $("#fEmerBar").style.width = `${Math.min(100, r.ratios.emergencyMonths / 6 * 100)}%`;
  const pts = [];
  for (let y = 0; y <= 10; y++) pts.push(r.netWorth.netWorth + projectSavings({ lumpSum: 0, monthlySip: Math.max(0, r.cashFlow.surplus) + p.current.monthlySipNow, annualReturn: p.rates.preRetirementReturn, years: y }));
  const mx = Math.max(...pts), mn = Math.min(...pts), sc = (v) => 16 - (mx === mn ? 8 : (v - mn) / (mx - mn) * 14);
  $("#sparkNet").setAttribute("d", pts.map((v, i) => `${i ? "L" : "M"}${i * 8},${sc(v).toFixed(1)}`).join(""));
  const hl = p.person.name ? `${p.person.name}, here is where you stand.` : "Here is where you stand.";
  if ($("#headline").dataset.t !== hl) { $("#headline").dataset.t = hl; $("#headline").textContent = hl; kin($("#headline")); }
  $("#subline").textContent = s >= 60 ? "You are doing well. A few steps will make your money safer." : "A few simple steps, in the right order, will make a big difference.";
  const a = r.actions[0];
  $("#next").innerHTML = a ? `<span>Do this first</span><b>${esc(a.title)}</b><p>${esc(a.detail)}</p>` : "";
}

const card = (cls, title, html) => `<article class="card rv ${cls}"><h3>${esc(title)}</h3>${html}</article>`;
const stat = (label, value, cls = "") => `<div><span>${esc(label)}</span><b class="${cls}">${value}</b></div>`;

function retirementChart(r, p) {
  const W = 640, H = 210, pad = 40, age0 = p.person.age, ra = p.person.retirementAge, le = p.person.lifeExpectancy;
  const pts = []; let bal = 0;
  for (let a = age0; a <= le; a++) {
    if (a <= ra) bal = projectSavings({ lumpSum: p.assets.ppfEpfNps + p.assets.earmarkedForRetirement, monthlySip: p.current.monthlySipNow, stepUp: p.current.sipStepUp, annualReturn: p.rates.preRetirementReturn, years: a - age0 });
    else { const spend = r.retirement.expenseAtRetirement * (1 + p.rates.inflation) ** (a - ra - 1), g = 1 + p.rates.postRetirementReturn; bal = Math.max(0, p.expenses.expensesAtBeginning ? (bal - spend) * g : bal * g - spend); }
    pts.push([a, bal]);
  }
  const maxY = Math.max(r.retirement.corpus, ...pts.map((x) => x[1])) * 1.08 || 1;
  const X = (a) => pad + (a - age0) / Math.max(1, le - age0) * (W - pad - 10), Y = (v) => H - 24 - v / maxY * (H - 40);
  const line = pts.map(([a, v], i) => `${i ? "L" : "M"}${X(a).toFixed(1)},${Y(v).toFixed(1)}`).join("");
  const grid = [0, .5, 1].map((f) => `<line x1="${pad}" x2="${W - 10}" y1="${Y(maxY * f)}" y2="${Y(maxY * f)}"/><text x="2" y="${Y(maxY * f) + 3}">${short(maxY * f).replace("Rs ", "")}</text>`).join("");
  const xs = [[age0, `Age ${age0}`], [ra, String(ra)], [le, String(le)]].map(([a, t]) => `<text x="${X(a)}" y="${H - 6}" text-anchor="middle">${t}</text>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your savings path against what you need">
    <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8db4ff" stop-opacity=".28"/><stop offset="1" stop-color="#8db4ff" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${grid}</g>${xs}
    <path class="haveFill" d="${line}L${X(le)},${Y(0)}L${X(age0)},${Y(0)}Z"/><path class="have" pathLength="1" d="${line}"/>
    ${pts.filter(([a]) => (a - age0) % 5 === 0 || a === ra).map(([a, v], i) => `<circle class="pt" style="--i:${i}" cx="${X(a).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.5"><title>Age ${a}: ${short(v)}</title></circle>`).join("")}
    <line class="need" pathLength="1" x1="${X(ra)}" x2="${X(ra)}" y1="${Y(0)}" y2="${Y(r.retirement.corpus)}"/><circle class="needDot" cx="${X(ra)}" cy="${Y(r.retirement.corpus)}" r="5"/></svg>
    <div class="legend"><span style="--c:var(--accent)">Your savings if nothing changes</span><span style="--c:var(--warn)">What you need at ${ra}</span></div>`;
}
function donut(parts) {
  let a = 0; const R = 60, C = 2 * Math.PI * R;
  const segs = parts.map(([, v, c]) => { const s = `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${c}" stroke-width="18" stroke-dasharray="${v * C} ${C}" stroke-dashoffset="${-a * C}" transform="rotate(-90 75 75)"/>`; a += v; return s; }).join("");
  return `<div class="donutwrap"><svg class="donut" viewBox="0 0 150 150">${segs}</svg><div class="legend" style="flex-direction:column">${parts.map(([n, v, c]) => `<span style="--c:${c}">${esc(n)} ${pct(v)}</span>`).join("")}</div></div>`;
}
function labelTables(root) {
  root.querySelectorAll("table").forEach((t) => {
    t.classList.add("rtable");
    const head = [...t.rows].find((r) => r.querySelector("th")); if (!head) return;
    head.classList.add("head"); const names = [...head.cells].map((c) => c.textContent.trim());
    [...t.rows].forEach((r) => { if (r !== head) [...r.cells].forEach((c, i) => { c.dataset.l = names[i] || ""; if (!c.textContent.trim()) c.style.display = "none"; }); });
  });
}

function renderPlan() {
  if (!onboarded()) return;
  const r = buildPlan(state);
  if (!r.ok) {
    $("#headline").textContent = "Almost there."; $("#subline").textContent = "A detail is missing before we can build your plan.";
    $("#next").innerHTML = `<span>Add this</span><b>${esc(r.errors[0])}</b><p><button class="btn primary small" type="button" id="fixBasics">Add it now</button></p>`;
    $("#fixBasics").onclick = () => openSheet("basics");
    for (const id of ["#actions", "#cards", "#products"]) $(id).innerHTML = "";
    $("#sharpen").innerHTML = sharpenCards(); $("#sharpen").querySelectorAll(".sh").forEach((b) => (b.onclick = () => openSheet(b.dataset.k)));
    return;
  }
  const p = normalize(state).profile;
  hero(r, p);
  $("#actions").innerHTML = r.actions.map((a) => `<li class="rv"><div><span class="tag">${esc(a.tag || STEP[a.step])}</span><h4>${esc(a.title)}</h4><p>${esc(a.detail)}</p></div><div class="amt">${a.amount ? short(a.amount) : ""}</div></li>`).join("");
  $("#sharpen").innerHTML = sharpenCards();
  $("#sharpen").querySelectorAll(".sh").forEach((b) => (b.onclick = () => openSheet(b.dataset.k)));

  const cf = r.cashFlow, ra = r.ratios, li = r.insurance.life, re = r.retirement, g = r.goals, bg = r.budget, inc = Math.max(1, cf.monthlyIncome);
  const C = [];
  C.push(card("wide", "Your month",
    `<div class="bar">${[[bg.needs, "#8db4ff"], [bg.wants, "#c8a6ff"], [Math.max(0, bg.savings), "#7fd3ab"]].map(([v, c]) => `<i style="width:${Math.max(0, v) / inc * 100}%;background:${c}"></i>`).join("")}</div>
     <div class="legend"><span style="--c:#8db4ff">Needs and EMIs ${short(bg.needs)}</span><span style="--c:#c8a6ff">Wants ${short(bg.wants)}</span><span style="--c:#7fd3ab">Saved ${short(Math.max(0, bg.savings))}</span></div>
     <div class="stats">${stat("You save", cf.monthlyIncome ? pct(Math.max(0, ra.savingsRatio)) + " of income" : "-", ra.savingsRatio >= 0.2 ? "ok" : "warn")}${stat("Safety money lasts", ra.emergencyMonths.toFixed(1) + " months", ra.emergencyMonths >= 6 ? "ok" : "warn")}${stat("EMIs take", cf.monthlyIncome ? pct(ra.debtServiceRatio) + " of income" : "-", ra.debtServiceRatio <= 0.4 ? "ok" : "bad")}${stat("You own, minus loans", short(ra.netWorth))}</div>
     <p class="sub" style="margin-top:12px">A good habit: about half on needs, up to a third on wants, at least a fifth saved.</p>`));

  C.push(card("wide", "How your money grows", `<div id="grow"></div>`));

  const dependents = p.children.length + (p.spouse.present && !p.spouse.working ? 1 : 0) + p.parentsDependent;
  C.push(card("", "Life cover",
    dependents && li.gap > 0 ? `<div class="big">${short(li.suggestedCover)}</div><p class="sub">A pure term plan of about this much, till age ${p.person.retirementAge}, keeps your family's life running if something happens to you. You have ${short(li.existingCover)} now.</p>`
      : `<div class="big">${dependents ? "Covered" : "Not needed yet"}</div><p class="sub">${dependents ? "Your current cover is enough for your family's needs." : "No one depends on your income. Buy a term plan when you marry, have children or take a home loan."}</p>`));
  const h = r.insurance.health;
  C.push(card("", "Health cover", `<div class="big">${short(h.suggestedFamilyCover)}</div><p class="sub">Your own health policy${p.spouse.present || p.children.length ? " for the family" : ""}${h.suggestedParentsCover ? `, plus ${short(h.suggestedParentsCover)} separately for parents` : ""}. ${p.insurance.healthCover ? `You have ${short(p.insurance.healthCover)}.` : "You have none of your own yet."}</p><ul class="notes">${h.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`));

  if (re.retired) {
    C.push(card("wide", "Your retirement money", `<div class="stats">${stat("You can spend from savings", short(re.safeMonthly) + " a month")}${stat("Savings last", isFinite(re.moneyLastsYears) ? Math.floor(re.moneyLastsYears) + " years" : "for life", re.gap > 0 ? "warn" : "ok")}${stat("Plan till age", p.person.lifeExpectancy)}</div><p class="sub" style="margin-top:12px">Keep 2-3 years of spending in safe deposits, and the rest in a balanced mix so it keeps up with prices.</p>`));
  } else {
    C.push(card("wide", `Retirement at ${p.person.retirementAge}`, `${retirementChart(r, p)}<div class="stats">${stat("You will need", short(re.corpus))}${stat("On track to have", short(re.projectedSavings))}${stat("Save extra each month", re.gap > 0 ? short(re.extraMonthlySip) : "Nothing", re.gap > 0 ? "warn" : "ok")}${stat("You could retire at", re.earliestRetirementAge ? re.earliestRetirementAge : "after 75")}</div>`));
  }

  C.push(card("wide", "Fast-forward your life", `<div class="ff"><div class="ffwho" id="ffWho"></div><div><div class="ffstage" id="ffStage"></div><div class="ffage" id="ffAge"></div><p class="ffline" id="ffLine"></p><input type="range" id="ffRange" min="${p.person.age}" max="${p.person.lifeExpectancy}" value="${p.person.age}" aria-label="Age"><div class="stats">${stat("Savings at this age", '<span id="ffMoney">-</span>')}${stat("Saving each month now", short(Math.max(0, cf.surplus) + p.current.monthlySipNow))}</div><p class="sub" style="margin-top:10px">Drag to see yourself, and your savings, at any age, if you keep saving what is left each month.</p></div></div>`));

  C.push(card("wide", "Your goals", g.goals.length ? `<div class="tablewrap"><table><tr><th>Goal</th><th class="n">In</th><th class="n">Will cost</th><th class="n">Save each month</th><th>Where to keep it</th><th>Status</th></tr>
      ${g.goals.map((x) => `<tr><td>${esc(x.name || "Goal")}</td><td class="n">${x.years} yrs</td><td class="n">${short(x.futureCost)}</td><td class="n">${short(x.monthlySip)}</td><td>${esc(x.where)}</td><td class="${x.fullyFunded ? "ok" : "warn"}">${x.fullyFunded ? "On track" : x.funded > 0 ? "Partly" : "Not yet"}</td></tr>`).join("")}</table></div>
      ${g.spareCashUsed > 0 ? `<p class="sub">Or put ${short(g.spareCashUsed)} from your spare savings in today, and save only ${short(g.totalAfterLumpSum)} a month.</p>` : ""}
      <p class="sub">${g.feasible ? "All your goals fit your budget." : `After your retirement saving, ${short(g.monthlySurplus)} a month is left for goals, so you need ${short(g.shortfall)} more a month. ${g.spareCashUsed > 0 && g.totalAfterLumpSum <= g.monthlySurplus + 0.5 ? "Using your spare savings as above closes this gap." : "Push the least important goals later, or make them smaller."}`}</p>`
    : `<p class="sub">Add a goal, big or small, and we will tell you how much to save each month and where to keep the money.</p><p><button class="btn ghost small" data-open="goals" type="button">+ Add a goal</button></p>`));

  const loans = r.debt.loans;
  if (loans.length || r.debt.cardCost.length) C.push(card("", "Loans and cards",
    `${loans.length ? `<table><tr><th>Loan</th><th class="n">Left to pay</th><th class="n">EMI</th></tr>${loans.map((l) => `<tr><td>${esc(l.type || "loan")} at ${pct(l.annualRate, 1)}</td><td class="n">${short(l.outstanding)}</td><td class="n">${short(l.emi)}</td></tr>`).join("")}</table>` : ""}
     ${r.debt.cardCost.map((c) => `<p class="sub" style="margin-top:14px"><b class="bad">${esc(c.name || "Card")}</b>: paying only the minimum takes about ${Math.round(c.months / 12)} years and costs ${short(c.interest)} extra.</p>`).join("")}`));

  const al = r.risk.allocation;
  C.push(card("", "Your investing style: " + r.risk.profile,
    `${donut([["Shares and equity funds", al.equity, "#8db4ff"], ["Safer: debt funds, FDs, PPF", al.debt, "#7fd3ab"], ["Gold", al.gold, "#e8bd70"]])}
     <p class="sub">${esc(r.risk.note || (p.risk.answers && Object.keys(p.risk.answers).length ? "Based on your answers and your situation." : "Answer 5 quick questions to fine-tune this."))} Check the mix once a year.</p>`));

  if (r.tax) C.push(card("", "Income tax", `<div class="big">${short(Math.min(r.tax.new.total, r.tax.old.total))} a year</div><p class="sub">The <b>${r.tax.better}</b> regime is cheaper for you by ${short(r.tax.saving)} a year (new: ${short(r.tax.new.total)}, old: ${short(r.tax.old.total)}).</p><ul class="notes">${r.tax.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`));

  if (r.events.length) C.push(card("wide", "What if", r.events.map((e) => !e.ok ? `<div class="event"><p class="sub">Could not work this one out. Check its numbers.</p></div>` :
    `<div class="event"><h3>${esc(e.event.type[0].toUpperCase() + e.event.type.slice(1))}${e.event.amount ? " of " + short(e.event.amount) : ""}</h3>
      <div class="ba">${[["Money health", e.before.score, e.after.score, (x) => x], ["You own, minus loans", e.before.netWorth, e.after.netWorth, short], ["Left each month", e.before.surplus, e.after.surplus, short]].map(([n, b, a, f]) => `<div>${n}<b>${f(b)} &rarr; ${f(a)}</b></div>`).join("")}</div>
      ${e.useOfMoney ? `<table><tr><th>Use the money in this order</th><th class="n">Amount</th></tr>${e.useOfMoney.map((u) => `<tr><td>${esc(u.label)}<div class="muted" style="font-size:13px">${esc(u.note)}</div></td><td class="n">${short(u.amount)}</td></tr>`).join("")}</table>` : ""}
      <ul class="notes">${e.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>`).join("")));

  $("#cards").innerHTML = C.join("");
  mountFastForward(r, p);
  mountGrowth(r, p);
  renderProducts(dependents);
  for (const root of [$("#cards"), $("#products")]) { labelTables(root); root.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openSheet(b.dataset.open))); }
  revealOnScroll(document);
  $("#disclaimer").textContent = "General guidance based on what you typed. Not advice to buy any product. For big decisions, talk to a SEBI-registered investment adviser or an IRDAI-licensed adviser.";
}

function renderProducts(dependents) {
  const P = [];
  const lifeRow = (x, i) => `<div><em>${i}</em><span><b>${esc(x.insurer)}</b><small>${fmt(x.claims)} claims</small></span><strong>${x.paidPctNo.toFixed(1)}%<small>${x.paidPctAmt.toFixed(1)}% of amount</small></strong></div>`;
  if (DATA["life-insurers"]) {
    const t = lifeInsurerTable(DATA["life-insurers"]);
    P.push(card("", "Life insurers: claims paid", `<p class="sub">Out of every 100 death claims in 2024-25, how many each insurer paid. Ranked by claims paid by number and by amount together. Insurers with fewer than 1,000 claims are left out.</p>
      <div class="rank">${t.rows.slice(0, 8).map((x, i) => lifeRow(x, i + 1)).join("")}</div>
      <details><summary class="link" style="margin-top:10px">See all ${t.rows.length}</summary><div class="rank">${t.rows.slice(8).map((x, i) => lifeRow(x, i + 9)).join("")}</div></details>
      <p class="sub">Also compare the premium for your age, and always tell the insurer the truth about your health and habits.${dependents ? "" : " You may not need life cover yet."}</p>
      <p class="src">Source: <a href="${t.url}" target="_blank" rel="noopener">IRDAI Handbook 2024-25, Table 15</a>. Checked ${t.checked}.</p>`));
  }
  if (DATA["health-insurers"]) {
    const t = healthInsurerTable(DATA["health-insurers"]), ok = t.rows.filter((x) => x.band === "Balanced");
    const nm = (s) => s.replace(/\s+(General|Health|and Allied|Insurance|Co\.|Company|Ltd\.?|Limited|\(India\)).*$/i, "");
    P.push(card("", "Health insurers: claims ratio", `<p class="sub">Of every Rs 100 of premium, how much went back as claims in 2024-25. Around 60 to 90 is balanced; very low can mean strict claims, over 100 means losses and likely price rises. Shown: balanced insurers, closest to 75 first.</p>
      <div class="rank">${ok.slice(0, 8).map((x, i) => `<div><em>${i + 1}</em><span><b>${esc(nm(x.insurer))}</b><small>${esc(x.type)}</small></span><strong>${x.icr2425.toFixed(0)}</strong></div>`).join("")}</div>
      <details><summary class="link" style="margin-top:10px">See all ${t.rows.length}</summary><div class="rank">${t.rows.map((x) => `<div><em></em><span><b>${esc(x.insurer)}</b><small>${esc(x.band)}</small></span><strong>${x.icr2425.toFixed(1)}</strong></div>`).join("")}</div></details>
      <p class="sub">Also check hospitals near you in their network, room-rent limits and waiting periods.</p>
      <p class="src">Source: <a href="${t.url}" target="_blank" rel="noopener">IRDAI Annual Report 2024-25, Statement 10</a>. Checked ${t.checked}.</p>`));
  }
  if (DATA["credit-cards"]) {
    const spend = state.cardSpend || {}, has = Object.entries(spend).some(([k, v]) => k !== "amazonPrime" && Number(v) > 0);
    const carries = (state.creditCards || []).some((c) => c.balance > 0 && c.paysFullEveryMonth === false);
    if (!has) P.push(card("wide", "Credit cards for how you spend", `<p class="sub">Tell us roughly where you spend each month, and we will estimate how much each card gives back to you in a year, after fees.</p><p><button class="btn ghost small" data-open="cards" type="button">Tell us where you spend</button></p>`));
    else {
      const v = cardValues(DATA["credit-cards"], spend, { amazonPrime: !!spend.amazonPrime, carriesBalance: carries });
      const banks = [...new Map(v.ranked.map((c) => [c.bank, c.url])).entries()];
      P.push(card("wide", "Credit cards for how you spend", `${v.warnings.map((w, i) => `<p class="sub ${i === 0 && carries ? "bad" : ""}">${esc(w)}</p>`).join("")}
        <div class="rank">${v.ranked.map((c, i) => `<div><em>${i + 1}</em><span><b>${esc(c.name)}</b><small>${esc(c.bank)} &middot; fee ${c.annualFee ? "Rs " + fmt(c.annualFee) + " + GST" + (c.waiverSpend ? `, free if you spend ${short(c.waiverSpend)} a year` : "") : "nil"}</small><small>${esc(c.highlights[0])}</small></span><strong>${short(c.value)}<small>back a year</small></strong></div>`).join("")}</div>
        ${v.notEstimated.length ? `<p class="sub">Not estimated (points cards): ${v.notEstimated.map((c) => esc(c.name)).join(", ")}.</p>` : ""}
        <p class="src">From each bank's own card page, checked ${v.checked}. Fees are plus 18% GST. ${banks.map(([b, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(b)}</a>`).join(" &middot; ")}</p>`));
    }
  }
  $("#products").innerHTML = P.join("");
}

// ---------- install as an app ----------
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1"))
  navigator.serviceWorker.register("sw.js").catch(() => {});
let deferred = null;
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone || /; wv\)/.test(navigator.userAgent);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; if (!standalone) $("#install").hidden = false; });
$("#install").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#install").hidden = true; };
addEventListener("appinstalled", () => { $("#install").hidden = true; });
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (standalone) $("#installHow").textContent = "You are using the installed app. It works without internet.";
else if (ios) $("#installHow").textContent = "On iPhone: tap the Share button in Safari, then 'Add to Home Screen'. It then works without internet.";
else $("#installHow").textContent = "Tap 'Install app' at the top (or your browser menu, then 'Install app' / 'Add to Home screen'). It then works without internet.";

// Savings at each age if the person keeps saving what is left each month (then spends it down after retiring).
function savingsPath(r, p) {
  const out = {}; let bal = r.netWorth.financial; const m = p.rates.preRetirementReturn / 12;
  let sip = Math.max(0, r.cashFlow.surplus) + p.current.monthlySipNow;
  for (let a = p.person.age; a <= p.person.lifeExpectancy; a++) {
    out[a] = bal;
    if (a < p.person.retirementAge) { for (let k = 0; k < 12; k++) bal = bal * (1 + m) + sip; sip *= 1 + (p.current.sipStepUp || 0); }
    else { const spend = Math.max(0, r.cashFlow.monthlySpend - (p.person.retired ? r.cashFlow.monthlyIncome : 0)) * 12 * (1 + p.rates.inflation) ** (a - p.person.age); bal = Math.max(0, (bal - spend) * (1 + p.rates.postRetirementReturn)); }
  }
  return out;
}
// "How your money grows": a simple what-if. Monthly saving, years, and a return; bars show what you put in vs what it earned.
const RATES = [["Safe", 0.07, "FDs, PPF, debt funds"], ["Balanced", 0.09, "a mix of equity and debt funds"], ["Growth", 0.11, "equity mutual funds"]];
const growState = {};
function mountGrowth(r, p) {
  const host = $("#grow"); if (!host) return;
  if (growState.amt == null) {
    growState.amt = Math.min(200000, Math.max(1000, Math.round((r.cashFlow.surplus > 0 ? r.cashFlow.surplus : 5000) / 500) * 500));
    growState.yrs = p.person.retired ? 10 : Math.min(30, Math.max(5, p.person.retirementAge - p.person.age));
    growState.rate = r.risk.allocation.equity >= 0.6 ? 0.11 : r.risk.allocation.equity >= 0.4 ? 0.09 : 0.07;
  }
  host.innerHTML = `<div class="gw-controls">
      <label><span>Save each month</span><b id="gwAmtL"></b><input type="range" id="gwAmt" min="500" max="200000" step="500" value="${growState.amt}"></label>
      <label><span>For</span><b id="gwYrsL"></b><input type="range" id="gwYrs" min="1" max="40" value="${growState.yrs}"></label>
      <div class="gw-chips">${RATES.map(([n, v, w]) => `<button type="button" class="chip${v === growState.rate ? " on" : ""}" data-r="${v}">${n} ${Math.round(v * 100)}%<small>${w}</small></button>`).join("")}</div>
    </div>
    <svg class="chart gw" viewBox="0 0 640 230" id="gwSvg" role="img" aria-label="Yearly growth of your savings"></svg>
    <div class="legend"><span style="--c:#8db4ff">What you put in</span><span style="--c:#7fd3ab">What it earned</span></div>
    <div class="stats"><div><span>You put in</span><b id="gwIn"></b></div><div><span>It can grow to</span><b id="gwOut" class="ok"></b></div><div><span>Earned on top</span><b id="gwGain"></b></div></div>
    <p class="sub" id="gwNote" style="margin-top:12px"></p>`;
  const draw = (animate) => {
    const { amt, yrs, rate } = growState, m = rate / 12, rows = [];
    let bal = 0;
    for (let y = 1; y <= yrs; y++) { for (let k = 0; k < 12; k++) bal = bal * (1 + m) + amt; rows.push([y, amt * 12 * y, bal]); }
    const W = 640, H = 230, padL = 46, padB = 24, top = 12, max = rows[rows.length - 1][2] * 1.05;
    const bw = (W - padL - 8) / yrs, Y = (v) => H - padB - v / max * (H - padB - top);
    const grid = [0, .5, 1].map((f) => `<line x1="${padL}" x2="${W - 4}" y1="${Y(max * f)}" y2="${Y(max * f)}"/><text x="0" y="${Y(max * f) + 3}">${short(max * f).replace("Rs ", "")}</text>`).join("");
    const step = yrs > 20 ? 5 : yrs > 10 ? 2 : 1;
    const bars = rows.map(([y, inv, val], i) => { const x = padL + (y - 1) * bw + bw * 0.15, w = bw * 0.7;
      return `<g class="gb" style="--i:${i}"><rect class="inv" x="${x.toFixed(1)}" y="${Y(inv).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(0) - Y(inv)).toFixed(1)}" rx="2"/><rect class="gain" x="${x.toFixed(1)}" y="${Y(val).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(inv) - Y(val)).toFixed(1)}" rx="2"/><title>Year ${y}: put in ${short(inv)}, worth ${short(val)}</title></g>${y % step === 0 || y === 1 ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${y}y</text>` : ""}`; }).join("");
    const svg = $("#gwSvg"); svg.classList.toggle("anim", animate); svg.innerHTML = `<g class="grid">${grid}</g>${bars}`;
    const [, inv, val] = rows[rows.length - 1];
    $("#gwAmtL").textContent = short(amt) + " a month"; $("#gwYrsL").textContent = yrs + (yrs === 1 ? " year" : " years");
    countTo($("#gwIn"), inv, short, animate ? 900 : 200); countTo($("#gwOut"), val, short, animate ? 900 : 200); countTo($("#gwGain"), val - inv, short, animate ? 900 : 200);
    const earn = (i) => rows[i][2] - (i ? rows[i - 1][2] : 0) - amt * 12, last = earn(rows.length - 1), first = earn(0);
    $("#gwNote").textContent = `At ${Math.round(rate * 100)}% a year, money roughly doubles every ${(72 / (rate * 100)).toFixed(1)} years. ${yrs > 1 ? `In year ${yrs} alone it earns ${short(last)}, against ${short(first)} in year 1: that is compounding. ` : ""}These are examples; real returns go up and down.`;
  };
  let raf = 0;
  const live = (animate) => { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(animate)); };
  $("#gwAmt").oninput = (e) => { growState.amt = Number(e.target.value); live(false); };
  $("#gwYrs").oninput = (e) => { growState.yrs = Number(e.target.value); live(false); };
  $("#gwAmt").onchange = $("#gwYrs").onchange = () => live(true);
  host.querySelectorAll(".gw-chips .chip").forEach((b) => (b.onclick = () => { growState.rate = Number(b.dataset.r); host.querySelectorAll(".gw-chips .chip").forEach((c) => c.classList.toggle("on", c === b)); live(true); }));
  draw(true);
}
let ff = null;
function mountFastForward(r, p) {
  const host = $("#ffWho"); if (!host) return;
  ff = createAvatar(host);
  const path = savingsPath(r, p), range = $("#ffRange");
  const show = () => {
    const a = Number(range.value); ff.setAge(a);
    $("#ffAge").textContent = a;
    const ch = a >= p.person.retirementAge ? { title: "Retired", line: "Your savings now pay your bills, rising with prices." } : CHAPTERS.reduce((x, c) => (a >= c.age && c.age < 60 ? c : x), CHAPTERS[0]);
    $("#ffStage").textContent = ch.title; $("#ffLine").textContent = ch.line;
    countTo($("#ffMoney"), path[a] ?? 0, short, 350);
  };
  range.oninput = show; show();
}
// Soft light that follows the pointer on cards.
document.addEventListener("pointermove", (e) => { const c = e.target.closest?.(".card"); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty("--mx", `${e.clientX - b.left}px`); c.style.setProperty("--my", `${e.clientY - b.top}px`); }, { passive: true });

// ---------- welcome: character + scroll story ----------
const heroAv = createAvatar($("#heroWho"));
heroAv.setAge(25);
const demoSavings = (age) => { let bal = 0, sip = 5000; for (let a = 22; a < Math.min(age, 60); a++) { for (let k = 0; k < 12; k++) bal = bal * (1 + 0.11 / 12) + sip; sip *= 1.10; }
  for (let a = 60; a < age; a++) bal = Math.max(0, (bal - 1800000 * 1.06 ** (a - 60)) * 1.07); return bal; };
mountJourney($("#journey"), { money: demoSavings, format: short });
document.querySelectorAll("[data-kin]").forEach(kin);
document.querySelectorAll(".trust div").forEach((d) => d.classList.add("rv"));
revealOnScroll(document);

// ---------- start ----------
const ticks = $(".dial .ticks");
for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * Math.PI, r1 = 140, r2 = i % 5 ? 146 : 152; ticks.insertAdjacentHTML("beforeend", `<line x1="${160 + r1 * Math.sin(a)}" y1="${160 - r1 * Math.cos(a)}" x2="${160 + r2 * Math.sin(a)}" y2="${160 - r2 * Math.cos(a)}"/>`); }
$("#start").onclick = () => { obi = 0; show("onboard"); renderStep(); };
$("#start2").onclick = () => $("#start").onclick();
$("#sample").onclick = async () => { state = await (await fetch("sample-profile.json")).json(); state._onboarded = true; save(); show("plan"); renderPlan(); };
$("#home").onclick = (e) => { e.preventDefault(); show(onboarded() ? "plan" : "welcome"); if (onboarded()) renderPlan(); };
$("#restart").onclick = () => { obi = 0; show("onboard"); renderStep(); };
$("#wipe").onclick = () => { if (confirm("Delete everything you typed from this phone? This cannot be undone.")) { state = {}; try { localStorage.removeItem(KEY); } catch { /* ignore */ } show("welcome"); } };
if (onboarded()) { show("plan"); renderPlan(); } else show("welcome");
