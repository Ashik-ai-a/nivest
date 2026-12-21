// Offline support: every file the app needs is stored on the phone after the first visit.
// Nothing is sent anywhere; this only reads the app's own files. Bump VERSION when files change.
const VERSION = "nv-v5";
const FILES = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "ui/app.css",
 "ui/app.js",
 "ui/journey.js",
 "ui/fonts/Sora.woff2",
 "sample-profile.json",
 "src/assumptions.js",
 "src/debt.js",
 "src/events.js",
 "src/goals.js",
 "src/insurance.js",
 "src/plan.js",
 "src/portfolio.js",
 "src/products.js",
 "src/profile.js",
 "src/retirement.js",
 "src/risk.js",
 "src/tax.js",
 "src/taxRules.js",
 "src/tvm.js",
 "data/credit-cards.json",
 "data/health-insurers.json",
 "data/life-insurers.json",
 "icons/apple-touch-icon.png",
 "icons/favicon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/maskable-512.png"
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Show the saved copy at once; quietly refresh it from the server when online.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit || c.match("index.html"));
    return hit || fresh;
  }));
});
