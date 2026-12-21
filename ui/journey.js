// The Nivest character: one person who ages from 20s to retirement.
// Pure SVG + CSS, no images. setAge() smoothly changes hair, clothes, posture, accessories and walking speed.

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const mix = (c1, c2, t) => {
  const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = h(c1), b = h(c2);
  return "#" + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, "0")).join("");
};
const band = (age, stops) => { // stops: [[age, value], ...] -> value at age, eased between stops
  if (age <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (age <= stops[i][0]) {
    const [a0, v0] = stops[i - 1], [a1, v1] = stops[i], t = (age - a0) / (a1 - a0);
    return typeof v0 === "string" ? mix(v0, v1, t) : lerp(v0, v1, t);
  }
  return stops[stops.length - 1][1];
};

const SVG = `
<svg viewBox="0 0 200 300" class="who" aria-hidden="true">
  <ellipse class="shadow" cx="100" cy="286" rx="46" ry="7"/>
  <g class="body">
    <g class="backpack"><rect x="58" y="112" width="30" height="58" rx="10"/><rect x="62" y="122" width="22" height="16" rx="5" class="pocket"/></g>
    <g class="leg back"><path d="M96 190 L92 258"/><path class="shoe" d="M84 262 h20 a5 5 0 0 0 -5 -6 h-13z"/></g>
    <g class="arm back"><path d="M100 124 L96 186"/><circle class="hand" cx="96" cy="189" r="6"/></g>
    <path class="torso" d="M78 120 q22 -14 44 0 l4 72 q-26 8 -52 0z"/>
    <path class="collar" d="M90 112 l10 14 l10 -14"/>
    <g class="leg front"><path d="M104 190 L108 258"/><path class="shoe" d="M100 262 h20 a5 5 0 0 0 -5 -6 h-13z"/></g>
    <g class="arm front">
      <path d="M102 124 L108 186"/>
      <circle class="hand" cx="108" cy="189" r="6"/>
      <g class="bag"><path class="strap" d="M108 186 l-2 10 M108 186 l10 10"/><rect x="96" y="194" width="34" height="26" rx="4"/></g>
      <g class="cane"><path d="M110 186 L124 280"/><path d="M110 186 q-2 -8 6 -8"/></g>
    </g>
    <g class="head">
      <path class="neck" d="M96 98 h12 v16 h-12z"/>
      <circle class="face" cx="104" cy="80" r="26"/>
      <circle class="ear" cx="90" cy="82" r="5"/>
      <path class="hair" d="M78 82 q-2 -32 28 -32 q24 0 26 22 q-14 -6 -26 -2 q-10 4 -14 14 q-6 -4 -14 -2z"/>
      <path class="beard" d="M88 92 q16 22 40 0 q-2 14 -20 16 q-16 -2 -20 -16z"/>
      <circle class="eye" cx="116" cy="78" r="2.6"/>
      <g class="specs"><circle cx="116" cy="78" r="7"/><path d="M109 78 h-12"/></g>
      <path class="smile" d="M112 92 q6 4 12 -1"/>
    </g>
  </g>
</svg>`;

export function createAvatar(host, { walking = true } = {}) {
  host.insertAdjacentHTML("beforeend", SVG);
  const svg = host.lastElementChild;
  svg.classList.toggle("walking", walking);
  // Pause the walk while the character is off screen, so phones do not redraw it for nothing.
  if ("IntersectionObserver" in window) (svg._io = new IntersectionObserver((es) => svg.classList.toggle("offscreen", !es[es.length - 1].isIntersecting))).observe(svg);
  function setAge(age) {
    const s = svg.style;
    s.setProperty("--hair", band(age, [[22, "#22170f"], [42, "#2b2018"], [55, "#8a8e94"], [68, "#dfe3e8"]]));
    s.setProperty("--beard-o", band(age, [[26, 0], [32, 0.55], [50, 0.85], [60, 0.9]]));
    s.setProperty("--beard", band(age, [[40, "#2b2018"], [55, "#8a8e94"], [68, "#e6e9ee"]]));
    s.setProperty("--specs-o", age >= 42 ? 1 : 0);
    s.setProperty("--outfit", band(age, [[24, "#4f7cff"], [32, "#8db4ff"], [42, "#33415f"], [58, "#33415f"], [64, "#b98a5e"]]));
    s.setProperty("--collar-o", age >= 30 && age < 62 ? 1 : 0);
    s.setProperty("--pants", band(age, [[24, "#1d2433"], [42, "#262f45"], [64, "#4b5163"]]));
    s.setProperty("--lean", `${band(age, [[55, 0], [75, 9]])}deg`);
    s.setProperty("--drop", `${band(age, [[58, 0], [78, 6]])}px`);
    s.setProperty("--hairY", band(age, [[50, 1], [70, 0.82]]));
    s.setProperty("--pack-o", age < 29 ? 1 : 0);
    s.setProperty("--bag-o", age >= 29 && age < 60 ? 1 : 0);
    s.setProperty("--cane-o", age >= 62 ? 1 : 0);
    s.setProperty("--pace", `${band(age, [[25, 0.85], [55, 1.05], [75, 1.6]]).toFixed(2)}s`);
    s.setProperty("--swing", `${band(age, [[30, 24], [75, 12]])}deg`);
  }
  setAge(25);
  return { el: svg, setAge };
}

// What life usually looks like at each age, and the money move that matters then.
export const CHAPTERS = [
  { age: 22, title: "First salary", line: "Start a small SIP. Time is your biggest asset.", icon: "spark" },
  { age: 28, title: "Safety first", line: "Six months of expenses, set aside before anything else.", icon: "shield" },
  { age: 32, title: "Marriage", line: "Term cover and health cover for two.", icon: "rings" },
  { age: 38, title: "A home", line: "Keep EMIs under 40% of what you take home.", icon: "home" },
  { age: 46, title: "Children's college", line: "An education fund, started early, grows quietly.", icon: "cap" },
  { age: 52, title: "The last stretch", line: "Clear your loans and top up retirement savings.", icon: "flag" },
  { age: 60, title: "Retirement", line: "Savings that pay you every month, rising with prices.", icon: "sun" },
  { age: 72, title: "Your time", line: "Health cover, a will, and nothing to worry about.", icon: "leaf" },
];

export const ICONS = {
  spark: '<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  rings: '<circle cx="9" cy="13" r="5"/><circle cx="15" cy="13" r="5"/>',
  home: '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 3 9 3 12 0v-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-3 4 3 4H5"/>',
  leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
};

// Scroll-driven story on the welcome screen: as you scroll, the character walks from 22 to 72.
export function mountJourney(section, { money, format }) {
  let peak = 1; for (let a = 22; a <= 72; a++) peak = Math.max(peak, money(a));
  const stage = section.querySelector(".jr-stage");
  const who = createAvatar(stage.querySelector(".jr-who"));
  const ageEl = section.querySelector(".jr-age"), titleEl = section.querySelector(".jr-title"), lineEl = section.querySelector(".jr-line");
  const coins = section.querySelector(".jr-coins"), sumEl = section.querySelector(".jr-sum"), bar = section.querySelector(".jr-bar i");
  const track = section.querySelector(".jr-track");
  track.innerHTML = CHAPTERS.map((c, i) => `<li style="--x:${(c.age - 22) / 50}"><svg viewBox="0 0 24 24">${ICONS[c.icon]}</svg><span>${c.age}</span></li>`).join("");
  const dots = [...track.children];
  let last = -1, raf = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame() {
    raf = 0;
    const r = section.getBoundingClientRect(), total = r.height - innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, total)));
    const age = Math.round(22 + p * 50);
    stage.style.setProperty("--p", p.toFixed(4));
    who.setAge(age);
    ageEl.textContent = age;
    bar.style.width = `${p * 100}%`;
    const ch = CHAPTERS.reduce((a, c) => (age >= c.age ? c : a), CHAPTERS[0]);
    if (ch !== last) {
      last = ch;
      titleEl.classList.remove("in"); lineEl.classList.remove("in");
      void titleEl.offsetWidth;
      titleEl.textContent = ch.title; lineEl.textContent = ch.line;
      titleEl.classList.add("in"); lineEl.classList.add("in");
    }
    dots.forEach((d, i) => d.classList.toggle("on", age >= CHAPTERS[i].age));
    const v = money(age);
    sumEl.textContent = format(v);
    const n = Math.round(14 * Math.sqrt(v / peak));   // coin pile follows the real amount (square root so early years still show)
    if (coins.childElementCount !== n) coins.innerHTML = Array.from({ length: Math.max(0, n) }, (_, i) => `<i style="--i:${i}"></i>`).join("");
  }
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  frame();
  if (reduce) who.el.classList.remove("walking");
  return { refresh: frame };
}

// Count a number up from its old value to a new one.
export function countTo(el, to, format, ms = 900) {
  const from = Number(el.dataset.v || 0);
  el.dataset.v = to;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) { el.textContent = format(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = format(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Fade and lift elements in as they scroll into view, one after another.
export function revealOnScroll(root = document) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  root.querySelectorAll(".rv:not(.in)").forEach((el, i) => { el.style.setProperty("--d", `${(i % 6) * 70}ms`); io.observe(el); });
}
