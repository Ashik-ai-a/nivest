# Nivest

*invest. grow. prosper.*  (formerly MoneyCompass; the Android package id stays `com.moneycompass.app` so updates install over the old app)

A personal financial planner for anyone. A person types their own details once, and the app works out
an emergency fund, life and health cover, a retirement corpus and the saving it needs, monthly SIPs for
goals, a debt and credit-card plan, a risk profile with an asset mix, and an ordered to-do list.

The engine is tested against ma'am's Excel. The first screens (dark style) are in `index.html` + `ui/`; the plain engine page is `test.html`.

## Run it

```
node --test test/*.test.js     # 28 checks, including ma'am's own Excel answers
node serve.js                  # then open http://127.0.0.1:5173
```

No packages to install. Needs Node 18 or newer.

## Install on a phone

Nivest is an installable web app (PWA): `manifest.webmanifest`, icons in `icons/`, and `sw.js` which stores all 28 app files on the phone so it opens and works with no internet. It makes no outside requests (system fonts, no trackers, no server).

To install it on a real phone it must be served over **HTTPS** (for example GitHub Pages, Netlify or Cloudflare Pages; any static host works, there is no backend). Then:
- **Android (Chrome):** open the link, tap **Install app** at the top, or menu > Install app.
- **iPhone (Safari):** open the link, tap Share > **Add to Home Screen**.

When you change any file, bump `VERSION` in `sw.js` so phones pick up the new version.

## How it works for the user

1. Welcome screen, with a clear promise: everything stays on the phone (browser storage only; no account, no server).
2. Six simple questions, one at a time: age, life stage, take-home pay, spending, savings, any loans.
3. The plan appears straight away: a money health score, "do this first", the full ordered list.
4. "Make your plan sharper" panels collect everything else whenever the person wants: family, goals, insurance, loans and cards, savings detail, tax, card spending, investing style, life events, will, assumptions.
5. "Compare real products": life insurers by death claims paid, health insurers by claims ratio, credit cards by yearly value for the person's own spending. All from official figures with the date checked.

Works for every stage: students, young singles, couples, families, single parents and retired people (who see how long their savings last and a safe monthly amount to spend).

## What is inside

| File | What it does | Where the method comes from |
|---|---|---|
| `src/profile.js` | Every input the app needs (all variables), with defaults and checks | Client details in ma'am's caselets and the role-play brief |
| `src/assumptions.js` | All rules of thumb and default rates in one dated place | Class sheets + common planner practice |
| `src/tvm.js` | PV, FV, PMT, NPER, RATE (same as Excel), real rate, SIP, EMI, step-up saving, PV of education in stages | Compounding, Rule 843, debt vs invst sheets |
| `src/insurance.js` | Needs-based life cover, human life value, health cover, return of endowment/ULIP-type policies | I&R sheet; Sagar, Himalay, Vivek, Sankaran caselets |
| `src/retirement.js` | Corpus, gap, extra SIP, earliest retirement age, how long money lasts, income from a corpus | I&R, Rinson, Khare, Desai (Mycasestudy) |
| `src/goals.js` | SIP for every goal (with the right inflation and return for its horizon), priority, feasibility | Goal-wise SIP sheet |
| `src/debt.js` | EMI, months left, prepayment savings, cost of paying only the card minimum, avalanche / snowball payoff, prepay or invest | debt vs invst sheet |
| `src/risk.js` | Risk capacity, appetite and tolerance, final profile, asset mix, 100-minus-age check | Risk Profiling sheet and scan case |
| `src/portfolio.js` | Mean, SD, covariance, correlation, beta, CAPM, alpha, two-asset frontier, GMVP, tangency, CML, systematic risk, Sharpe, Treynor, Sortino, Information ratio, M-square, net selectivity, rebalancing | Portfolio Analysis, Efficient Frontier, sheets 3, 4, 7, 14, 15, 19, 20 |
| `src/plan.js` | Joins everything into one plan, a money health score and an ordered action list | Financial planning process (lifecycle framework) |
| `src/tax.js`, `src/taxRules.js` | Income tax for FY 2026-27, old vs new regime: HRA, 80C, 80CCD(1B), 80CCD(2), 80D, 80E, 80TTA/TTB, home loan interest, capital gains, rebate with marginal relief, surcharge with marginal relief, cess, break-even deductions, tips. Rules are dated data with official sources | incometax.gov.in, Budget 2026 FAQs |
| `src/products.js`, `data/*.json` | Real products: IRDAI Handbook 2024-25 Table 15 (life death claims), IRDAI Annual Report 2024-25 Statement 10 (health claims ratio), 8 credit cards from the banks' own pages. Each file has its source and date | irdai.gov.in, bank sites |
| `src/events.js` | Life events: sell an asset, bonus / inheritance, big purchase, job loss, new child, marriage. Re-plans and says how to use the money | - |
| `index.html`, `ui/` | The app: form built from every profile field, plan, charts, saved only on the device | - |
| `test.html` | Plain page to try the engine with raw JSON | - |
| `test/` | Checks against ma'am's Excel numbers and hand calculations | `maam.json` was read from her Excel |

## Order of advice (the plan follows this)

0. Spend less than you earn
1. Emergency fund (6 months of essentials + EMIs)
2. Clear credit cards and costly loans
3. Term life cover, own health cover, accident / disability cover; review endowment-type policies
4. Retirement
5. Other goals, by priority
6. Invest by risk profile; rebalance yearly
7. Will and nominees

## Not built yet, on purpose

- **Premiums by age** for term and health plans (needs insurer quote data), and more credit cards. Product data must be re-checked yearly (IRDAI publishes once a year; card terms change often). Recommending specific products for money needs SEBI / IRDAI registration, so the app only compares published facts.
- **Real-time market data** (NAVs, index levels, FD rates) through an official or licensed feed.

## Ideas to help more people

- Simple lessons beside every number ("why real rate?"), in Hindi, Marathi, Tamil and other languages
- Scam and mis-selling alerts (guaranteed-return schemes, insurance sold as investment, loan apps)
- "What if" sliders: job loss, a medical emergency, retiring 5 years early
- Works offline and keeps data only on the phone, so no personal data leaves the device
- Yearly check-up reminder and goal tracking
- A printable one-page plan to take to a registered adviser

## Security and accuracy checks

- `test/audit.test.js`: 3,000 random people of every life stage; no NaN / Infinity / "undefined" anywhere, parts add up, every suggested SIP and corpus re-checked month by month. Life insurer data cross-checked: the 23 insurers add up exactly to IRDAI's industry total of 10,34,455 claims.
- No permissions in the APK (not even internet); content is served only from inside the APK; WebView debugging, file access, geolocation and extra windows are switched off; `allowBackup` is off.
- Content-Security-Policy: only the app's own files can load; no outside scripts, fonts or trackers. Everything the user types is escaped before display (tested with script injection).
- Signing password lives only in `android/.keystore-pass` (not published, not in the APK). **Back up `android/moneycompass.keystore` and `android/.keystore-pass`**: without them future updates cannot install over the app.
- Honest limit: code that runs on a phone can always be read by a determined person (every app, even banking apps). Nivest contains no secrets, keys or server addresses to steal, and user data never leaves the phone.
