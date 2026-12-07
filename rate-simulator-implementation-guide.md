# Interactive Interest Rate & EMI Simulator — Implementation Guide (for GitHub Copilot)

> **Audience:** GitHub Copilot (Agent mode) in VS Code, working on the `EMI CALCULATOR` repo.
> **Goal:** add an interactive simulator inside the existing **Interest Rate Info (i) modal** without breaking classic-script load order or global bindings.

---

## 0. How to use this file

Paste this prompt into Copilot Chat (Agent mode) with this file attached:

```text
Read the whole attached guide first. Do NOT write code yet.
1. Execute "Phase 0 — Discovery" and show me the completed Binding Map.
2. After I confirm, implement Steps 1–9 in order, one file at a time.
3. After each step, stop and tell me what you changed and how to verify it.
Never use import/export. Never rename or rewrite existing functions. Only the places this guide names may be edited.
```

**Known unknown:** `README.md` describes the architecture but not the real function/variable names. This guide therefore concentrates every contact point with existing code in **one object, `rateSimAdapter`** (Step 5). Phase 0 fills it in. Everything else in the guide is self-contained and uses the `rateSim*` / `RATE_SIM_*` / `rs-*` prefixes so it cannot collide with existing names.

---

## 1. What is being built

Inside the existing (i) modal ("Interest rate worked out from your loan"), the two static rate cards become an interactive simulator:

| # | Capability | Summary |
|---|------------|---------|
| 1 | Editable rates, two-way sync | ✎ Edit button on **Monthly rate** and **Yearly rate**. Monthly edit → `Yearly = Monthly × 12`. Yearly edit → `Monthly = Yearly ÷ 12`. Live while typing. − / + steppers (step chips 0.05 / 0.10 / 0.25 / 1.00 %) and a slider. |
| 2 | Reverse calculation + global sync | Changing the rate recalculates **EMI, total payable, total interest** (loan amount and tenure fixed). Editing **EMI** reverse-solves the rate. **Apply to all tabs** writes the new EMI into the shared loan state and re-runs the Normal view plus Pre-Close, Partly Payment, Yearly Optimizer, Custom Year, Special. |
| 3 | History & safety | Undo / Redo stack in `state.js`. **Reset to original**. Orange dot on the (i) icon and an **Edited** chip while the applied rate differs from the original. |
| 4 | Comparison | Badge: `You save ₹721/month • Total savings: ₹25,956` (or `You pay ₹X/month more • Extra cost: ₹Y`). Pin up to 3 scenarios and compare them with the original in a compact table; each pinned row has **Apply**. |

### Design decisions (already made — do not change)

1. **Draft vs Applied.** Everything in the modal edits a *draft* (live preview, no side effects). Only **Apply to all tabs** (or a pinned row's **Apply**, or **Reset**) touches the app.
2. **EMI is the single source of truth for the app.** The existing app derives the monthly rate from *(agreement amount, EMI, tenure)* — the modal text says so. So "applying a rate" means: compute the whole-rupee EMI for that rate, write it into the shared EMI value, and run the app's normal recalculation. The app then derives the matching rate itself. **No change to the existing rate-derivation or amortization algorithms.** (Whole-rupee rounding means the app-derived rate can differ from the typed rate by ≲ 0.001 % per month. That is expected.)
3. **Principal = "Loan amount in agreement"** (e.g. ₹96,839), never "Loan amount you received" (₹88,000). Totals follow the app's rule: `Total payable = EMI × tenure`, `Total interest = Total payable − principal`.
4. **No persistence.** State lives in memory only (like the rest of the app). No `localStorage`.
5. **The modal currently auto-closes** (there is a cyan countdown bar along its bottom edge). An interactive tool cannot vanish while the user types, so auto-close is **disabled for this modal** (Step 6).

---

## 2. Hard constraints (checklist for every edit)

- [ ] **Classic scripts only.** No `import`, no `export`, no `type="module"`, no `require`.
- [ ] **No top-level statements except declarations** in new files (`const`, `let`, `function`). Nothing may execute at load time and read another file's variables.
- [ ] **Never redeclare an existing top-level name.** A duplicate `const`/`let` across classic scripts throws a `SyntaxError` and the *whole* script silently fails. All new names are prefixed `rateSim`, `RATE_SIM_`, `rs-`, `data-rs-`.
- [ ] Avoid generic top-level names (`state`, `history`, `config`, `name`, `top`, …).
- [ ] **Load order:** both new scripts go **immediately before `navigation.js`**, calculation file first, UI file second (Step 3).
- [ ] No inline `onclick=""`. Use event delegation.
- [ ] No `alert()`, `confirm()`, `prompt()`.
- [ ] Don't change existing ids/classes. Only *add* the three hooks listed in Steps 6–7.
- [ ] Use `'\u20B9'` (₹), `'\u2212'` (−), `'\u2013'` (–), `'\u2022'` (•), `'\u2713'` (✓) escapes in JS strings so encoding can never corrupt them.
- [ ] Mobile first: every tap target ≥ 40 px, inputs ≥ 16 px font (prevents zoom), modal body scrolls.

---

## 3. File change map

| File | Action | What |
|------|--------|------|
| `assets/js/state.js` | **Edit (append)** | `RATE_SIM_CONFIG`, `rateSimState` (Step 1) |
| `assets/js/calculations/rate-simulator.js` | **New** | Pure math, validation, history, pins, self-test (Step 2) |
| `index.html` | **Edit** | 2 `<script>` tags before `navigation.js`; `rate-sim-info-btn` class on the (i) button if its markup lives here (Steps 3, 7) |
| `assets/css/components.css` | **Edit (append)** | All `rs-*` styles + orange dot (Step 4) |
| `assets/js/ui/rate-simulator.js` | **New** | Adapter, markup, events, apply/reset glue (Step 5) |
| `assets/js/ui/modals.js` | **Edit (small)** | Mount point, mount call, disable auto-close (Step 6) |
| `assets/js/app.js` *(only if it builds the (i) button)* | **Edit (1 class)** | `rate-sim-info-btn` (Step 7) |
| Normal-view Calculate/Reset handler (file found in Phase 0) | **Edit (1 line)** | Hook B: `rateSimOnLoanRecalculated()` (Step 7) |
| `README.md` | **Edit (optional)** | Document new files (Step 9) |

Not touched: `assets/js/calculations/emi.js`, `amortization.js`, `prepayment.js`, `yearly-optimizer.js`, `special-calculation.js`, `date-calculator.js`, `validation.js`, `navigation.js`, `index.backup.html`, `.github/workflows/static.yml`.

---

## 4. Phase 0 — Discovery (do this before writing code)

Search the repo and fill the **Binding Map** below. Report it back before coding.

Useful search anchors (exact strings from the live UI):

- `Interest rate worked out from your loan`  → finds the modal markup/builder
- `Yearly rate = monthly rate`              → same modal, explanatory text
- `Calculated from your agreement amount`   → same modal
- `Loan amount in agreement`, `Monthly EMI`, `Tenure (months)` → loan input markup/ids
- `Normal Calculation`, `Calculate`, `Reset` → Normal view and its handlers

| ID | What to find | How | Record here |
|----|--------------|-----|-------------|
| B1 | Shared loan state: names holding **agreement amount**, **EMI**, **tenure** (and whether they are numbers or strings) | Read `assets/js/state.js` | |
| B2 | Function that **derives the monthly rate** from agreement/EMI/tenure, and whether the result is **cached** in state or recomputed each time | Search `assets/js/calculations/emi.js` for rate/bisection/Newton | |
| B3 | The function(s) run by the Normal view's **Calculate** and **Reset** buttons | Search `Calculate`/`calculate`/`reset` in `app.js`, `navigation.js`, `ui/renderers.js` | |
| B4 | How **Pre-Close, Partly Payment, Yearly Optimizer, Custom Year, Special** get their inputs: read shared state at render time, or hold cached results? Which refresh function(s) exist? Do tabs recompute when activated? | Read `navigation.js`, `ui/renderers.js` | |
| B5 | The (i) modal: opener function, whether markup is a **template string** or **static HTML**, modal root element, close handler, **auto-close timer** (`setTimeout`/`setInterval`) and the **progress bar** element/class | Search anchor strings above in `ui/modals.js`, `app.js`, `index.html` | |
| B6 | EMI input element **id** and how its value is formatted (commas) / synced to state | Search `Monthly EMI` in `app.js`; read `utils.js` input helpers | |
| B7 | Existing currency formatter in `utils.js` (optional reuse) | Search `en-IN`, `toLocaleString`, `Intl.NumberFormat`, `₹` | |
| B8 | **Name-collision check**: search the repo for `rateSim`, `RATE_SIM`, `rs-`, `data-rs` | Must return nothing | |
| B9 | Exact order and attribute style of `<script>` tags at the end of `index.html` (any `?v=` cache-busting?) | Read bottom of `index.html` | |
| B10 | CSS tokens for card background, border, text, muted text, accent (cyan), success, warning; whether themes.css overrides them for dark mode | Read `variables.css`, `themes.css` | |
| B11 | The (i) header button: where its markup is created and its selector | Search the header markup near `Loan Calculator` | |

**Phase 0 output:** paste the filled table as a comment block at the top of `assets/js/ui/rate-simulator.js` (Step 5).

---

## 5. Math & domain rules (verified against the live screenshots)

Let `P` = agreement amount (principal), `n` = tenure in months, `r` = monthly rate as a decimal (`pct / 100`).

```text
EMI_exact(P, r, n) = P · r · (1 + r)^n / ((1 + r)^n − 1)        (r = 0  →  P / n)
EMI                = round(EMI_exact)                            (whole rupees)
Total payable      = EMI × n
Total interest     = Total payable − P
Yearly rate        = Monthly rate × 12
Monthly rate       = Yearly rate ÷ 12
```

**Reverse (EMI → rate):** `EMI_exact` is strictly increasing in `r`, so solve by **bisection** on `[0, maxRate]`, 100 iterations. Return `null` if `EMI < P / n` or `EMI > EMI_exact(maxRate)`.

**Bounds**

- Monthly rate: `0 … max(20, ceil(originalMonthly))` %  (yearly: ×12).
- EMI: `ceil(P / n) … floor(EMI_exact(maxRate))`.

**Display precision:** monthly rate 3 decimals (`2.650%`), yearly rate 2 decimals (`31.80%`), money with Indian grouping (`₹1,51,452`). Store rates at full precision (rounded to 6 decimals), format only when rendering.

### Reference data (use as test oracle)

Sample loan: received ₹88,000 (ignored), **agreement ₹96,839**, **EMI ₹4,207**, **tenure 36**.

| Input | Monthly | Yearly | EMI | Total payable | Total interest | vs original |
|-------|---------|--------|-----|---------------|----------------|-------------|
| Original | 2.650 % | 31.80 % | ₹4,207 | ₹1,51,452 | ₹54,613 | — |
| Monthly = 2.000 | 2.000 % | 24.00 % | ₹3,799 | ₹1,36,764 | ₹39,925 | save ₹408/mo · ₹14,688 |
| Monthly = 1.500 | 1.500 % | 18.00 % | ₹3,501 | ₹1,26,036 | ₹29,197 | save ₹706/mo · ₹25,416 |
| Yearly = 30 | 2.500 % | 30.00 % | ₹4,111 | ₹1,47,996 | ₹51,157 | save ₹96/mo · ₹3,456 |
| Monthly = 3.000 | 3.000 % | 36.00 % | ₹4,436 | ₹1,59,696 | ₹62,857 | extra ₹229/mo · ₹8,244 |
| **EMI = 3,486** (reverse) | **1.474 %** | **17.69 %** | ₹3,486 | ₹1,25,496 | ₹28,657 | **save ₹721/mo · ₹25,956** |

EMI bounds for this loan: min **₹2,690**, max **₹19,395**.

---

## Step 1 — `assets/js/state.js` (append at the END of the file)

Append exactly this block. Do not modify anything above it. The BEGIN/END comment markers are used by the Node test harness in Step 8.

```js
/* ===== RATE SIMULATOR STATE: BEGIN ===== */

const RATE_SIM_CONFIG = {
  CURRENCY: '\u20B9',
  MIN_MONTHLY_RATE: 0,
  MAX_MONTHLY_RATE: 20,                 // % per month (= 240 % per year); raised automatically if the original is higher
  STEP_OPTIONS: [0.05, 0.10, 0.25, 1.00], // % — quick stepper sizes
  DEFAULT_STEP: 0.10,
  EMI_STEP: 10,                         // rupees per EMI stepper tap
  SLIDER_STEP: 0.01,                    // % per month
  MAX_PINS: 3,
  PIN_LABELS: ['A', 'B', 'C'],
  MAX_HISTORY: 50,
  RATE_DECIMALS_MONTHLY: 3,
  RATE_DECIMALS_YEARLY: 2
};

/*
  Scenario shape (used by baseline, draft, applied, history entries and pins):
  {
    monthlyRate:   Number,   // percent per month, full precision (6 dp)
    emi:           Number,   // whole rupees
    totalPayable:  Number,   // emi * tenure
    totalInterest: Number,   // totalPayable - principal
    source:        String,   // 'original' | 'monthly' | 'yearly' | 'emi' | 'stepper' | 'slider' | 'pin' | 'reset'
    label:         String    // pins only: 'A' | 'B' | 'C'
  }
  Yearly rate is always derived: monthlyRate * 12.
*/
const rateSimState = {
  baseline: null,    // original scenario + { principal, tenure } of the loan it was derived from
  draft: null,       // what the modal currently shows (live preview)
  applied: null,     // scenario currently written into the app; null => original is in force
  history: [],       // undo/redo stack of scenario snapshots; history[0] is always the original
  historyIndex: -1,  // pointer into history
  pins: [],          // up to RATE_SIM_CONFIG.MAX_PINS scenarios
  stepSize: RATE_SIM_CONFIG.DEFAULT_STEP
};

/* ===== RATE SIMULATOR STATE: END ===== */
```

---

## Step 2 — `assets/js/calculations/rate-simulator.js` (new file)

Pure logic. **No DOM access. No calls into other app files.** Depends only on `state.js`.

```js
/* ==========================================================================
   assets/js/calculations/rate-simulator.js
   Classic script. Pure math + rateSimState mutations. No DOM.
   Depends on: state.js (RATE_SIM_CONFIG, rateSimState)
   ========================================================================== */

/* ---------- number & text helpers ---------- */

function rateSimRound(value, decimals) {
  const f = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * f) / f;
}

function rateSimClamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Accepts "4,207", "₹ 4207", "2.65%", 2.65. Returns NaN for anything else (negatives, "1e3", "0x10", "").
function rateSimParseNumber(text) {
  if (typeof text === 'number') return text;
  const cleaned = String(text == null ? '' : text).replace(/[\u20B9%,\s]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

function rateSimFormatNumber(n) {
  return Math.round(n).toLocaleString('en-IN');
}

function rateSimFormatINR(n) {
  const sign = n < 0 ? '\u2212' : '';
  return sign + RATE_SIM_CONFIG.CURRENCY + Math.abs(Math.round(n)).toLocaleString('en-IN');
}

function rateSimClone(scenario) {
  return scenario ? Object.assign({}, scenario) : null;
}

/* ---------- limits ---------- */

function rateSimMaxRate() {
  const b = rateSimState.baseline;
  return Math.max(RATE_SIM_CONFIG.MAX_MONTHLY_RATE, b ? Math.ceil(b.monthlyRate) : 0);
}

function rateSimSliderMax() {
  const b = rateSimState.baseline;
  const wanted = Math.max(6, b ? Math.ceil(b.monthlyRate * 2) : 6);
  return Math.min(rateSimMaxRate(), wanted);
}

/* ---------- core math ---------- */

// r is a PERCENT per month here (2.65), not a decimal.
function rateSimEmiExact(principal, monthlyRatePct, tenure) {
  const r = monthlyRatePct / 100;
  if (Math.abs(r) < 1e-12) return principal / tenure;
  const f = Math.pow(1 + r, tenure);
  return (principal * r * f) / (f - 1);
}

// Returns monthly rate in PERCENT, or null if no rate in [0, maxRate] produces this EMI.
function rateSimSolveMonthlyRate(principal, emi, tenure, maxRate) {
  const hiLimit = typeof maxRate === 'number' ? maxRate : rateSimMaxRate();
  if (!(emi >= principal / tenure - 1e-9)) return null;
  if (emi > rateSimEmiExact(principal, hiLimit, tenure)) return null;
  let lo = 0;
  let hi = hiLimit;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (rateSimEmiExact(principal, mid, tenure) < emi) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

function rateSimFinishScenario(loan, monthlyRate, emi, source) {
  const totalPayable = emi * loan.tenure;
  return {
    monthlyRate: rateSimRound(monthlyRate, 6),
    emi: emi,
    totalPayable: totalPayable,
    totalInterest: totalPayable - loan.principal,
    source: source
  };
}

// loan = { principal, tenure }  (the baseline object satisfies this)
function rateSimScenarioFromRate(loan, monthlyRatePct, source) {
  const m = rateSimClamp(monthlyRatePct, RATE_SIM_CONFIG.MIN_MONTHLY_RATE, rateSimMaxRate());
  const emi = Math.round(rateSimEmiExact(loan.principal, m, loan.tenure));
  return rateSimFinishScenario(loan, m, emi, source);
}

function rateSimScenarioFromEmi(loan, emi, source) {
  const whole = Math.round(emi);
  const m = rateSimSolveMonthlyRate(loan.principal, whole, loan.tenure, rateSimMaxRate());
  if (m === null) return null;
  return rateSimFinishScenario(loan, m, whole, source);
}

/* ---------- validation (return { ok, message }) ---------- */

function rateSimValidateRate(value, isYearly) {
  if (!isFinite(value)) return { ok: false, message: 'Enter a positive number.' };
  const max = rateSimMaxRate() * (isYearly ? 12 : 1);
  if (value < 0 || value > max) {
    return {
      ok: false,
      message: 'Allowed range: 0% \u2013 ' + String(rateSimRound(max, 2)) + '% per ' + (isYearly ? 'year' : 'month') + '.'
    };
  }
  return { ok: true, message: '' };
}

function rateSimValidateEmi(loan, emi) {
  if (!isFinite(emi)) return { ok: false, message: 'Enter a positive number.' };
  const min = Math.ceil(loan.principal / loan.tenure);
  const max = Math.floor(rateSimEmiExact(loan.principal, rateSimMaxRate(), loan.tenure));
  if (emi < min || emi > max) {
    return {
      ok: false,
      message: 'Allowed EMI: ' + rateSimFormatINR(min) + ' \u2013 ' + rateSimFormatINR(max) + '.'
    };
  }
  return { ok: true, message: '' };
}

/* ---------- baseline (original) ---------- */

function rateSimClearAll() {
  const st = rateSimState;
  st.baseline = null;
  st.draft = null;
  st.applied = null;
  st.history = [];
  st.historyIndex = -1;
  st.pins = [];
}

// loan = { principal, emi, tenure } (plain finite numbers) or null.
// Call whenever the loan inputs may have changed. Returns true when the simulator can run.
function rateSimEnsureBaseline(loan) {
  const st = rateSimState;
  const valid = !!loan && [loan.principal, loan.emi, loan.tenure].every(function (n) {
    return typeof n === 'number' && isFinite(n) && n > 0;
  });
  if (!valid) { rateSimClearAll(); return false; }

  const prev = st.baseline;
  const sameLoan = !!prev && prev.principal === loan.principal && prev.tenure === loan.tenure;
  const emiInForce = st.applied ? st.applied.emi : (prev ? prev.emi : null);
  if (sameLoan && loan.emi === emiInForce) return true;   // nothing changed (also true right after our own Apply)

  // Loan changed (or user typed a different EMI in the Normal view) => new "original".
  const monthlyRate = rateSimSolveMonthlyRate(loan.principal, loan.emi, loan.tenure, 100);
  if (monthlyRate === null) { rateSimClearAll(); return false; }

  const totalPayable = loan.emi * loan.tenure;
  const baseline = {
    principal: loan.principal,
    tenure: loan.tenure,
    emi: loan.emi,
    monthlyRate: monthlyRate,
    totalPayable: totalPayable,
    totalInterest: totalPayable - loan.principal,
    source: 'original'
  };
  st.baseline = baseline;
  st.draft = rateSimClone(baseline);
  st.applied = null;
  st.history = [rateSimClone(baseline)];
  st.historyIndex = 0;
  if (!sameLoan) st.pins = [];   // pins are only meaningful for the same principal + tenure
  return true;
}

/* ---------- derived flags ---------- */

function rateSimScenarioEquals(a, b) {
  return !!a && !!b && a.emi === b.emi && Math.abs(a.monthlyRate - b.monthlyRate) < 1e-6;
}

// True when the APPLIED EMI differs from the original (drives the orange dot + "Edited" chip).
function rateSimIsModified() {
  const st = rateSimState;
  return !!(st.applied && st.baseline && st.applied.emi !== st.baseline.emi);
}

// True when the draft differs from what the app currently uses (drives "Not applied yet" + Apply button).
function rateSimIsDirty() {
  const st = rateSimState;
  const inForce = st.applied || st.baseline;
  return !!(st.draft && inForce && st.draft.emi !== inForce.emi);
}

function rateSimCompare(scenario) {
  const base = rateSimState.baseline;
  const monthlyDiff = base.emi - scenario.emi;                 // + = cheaper per month
  const totalDiff = base.totalPayable - scenario.totalPayable; // + = cheaper overall
  return {
    monthlyDiff: monthlyDiff,
    totalDiff: totalDiff,
    direction: totalDiff > 0 ? 'save' : (totalDiff < 0 ? 'extra' : 'same')
  };
}

/* ---------- draft & history ---------- */

function rateSimHistoryPush(scenario) {
  const st = rateSimState;
  if (rateSimScenarioEquals(st.history[st.historyIndex], scenario)) return false;
  st.history = st.history.slice(0, st.historyIndex + 1);   // drop redo tail
  st.history.push(rateSimClone(scenario));
  if (st.history.length > RATE_SIM_CONFIG.MAX_HISTORY) st.history.shift();
  st.historyIndex = st.history.length - 1;
  return true;
}

// commit = true  -> also records a history entry (stepper click, slider release, field blur, load pin, reset)
// commit = false -> live preview only (typing, slider dragging)
function rateSimSetDraft(scenario, commit) {
  if (!scenario) return false;
  rateSimState.draft = rateSimClone(scenario);
  if (commit) rateSimHistoryPush(scenario);
  return true;
}

function rateSimCanUndo() { return rateSimState.historyIndex > 0; }
function rateSimCanRedo() { return rateSimState.historyIndex < rateSimState.history.length - 1; }

function rateSimUndo() {
  const st = rateSimState;
  if (!rateSimCanUndo()) return false;
  st.historyIndex -= 1;
  st.draft = rateSimClone(st.history[st.historyIndex]);
  return true;
}

function rateSimRedo() {
  const st = rateSimState;
  if (!rateSimCanRedo()) return false;
  st.historyIndex += 1;
  st.draft = rateSimClone(st.history[st.historyIndex]);
  return true;
}

/* ---------- pins ---------- */

// Returns { ok:true, label } or { ok:false, reason:'unavailable'|'original'|'duplicate'|'max' }
function rateSimPinDraft() {
  const st = rateSimState;
  if (!st.draft || !st.baseline) return { ok: false, reason: 'unavailable' };
  if (st.draft.emi === st.baseline.emi) return { ok: false, reason: 'original' };
  if (st.pins.some(function (p) { return p.emi === st.draft.emi; })) return { ok: false, reason: 'duplicate' };
  if (st.pins.length >= RATE_SIM_CONFIG.MAX_PINS) return { ok: false, reason: 'max' };

  const used = st.pins.map(function (p) { return p.label; });
  const label = RATE_SIM_CONFIG.PIN_LABELS.find(function (l) { return used.indexOf(l) === -1; });
  const pin = rateSimClone(st.draft);
  pin.label = label;
  pin.source = 'pin';
  st.pins.push(pin);
  st.pins.sort(function (a, b) {
    return RATE_SIM_CONFIG.PIN_LABELS.indexOf(a.label) - RATE_SIM_CONFIG.PIN_LABELS.indexOf(b.label);
  });
  return { ok: true, label: label };
}

function rateSimUnpin(label) {
  const st = rateSimState;
  st.pins = st.pins.filter(function (p) { return p.label !== label; });
}

function rateSimFindPin(label) {
  return rateSimState.pins.find(function (p) { return p.label === label; }) || null;
}

/* ---------- self-test (run in DevTools: rateSimSelfTest()) ---------- */

function rateSimSelfTest() {
  const loan = { principal: 96839, tenure: 36 };
  const rows = [];
  function check(name, actual, expected) {
    rows.push({ name: name, ok: actual === expected, actual: actual, expected: expected });
  }
  const base = rateSimSolveMonthlyRate(96839, 4207, 36, 100);
  check('baseline monthly %', rateSimRound(base, 3), 2.65);
  check('baseline yearly %', rateSimRound(base * 12, 2), 31.8);

  const a = rateSimScenarioFromRate(loan, 2.0, 'monthly');
  check('2.0% EMI', a.emi, 3799);
  check('2.0% total payable', a.totalPayable, 136764);
  check('2.0% total interest', a.totalInterest, 39925);

  const b = rateSimScenarioFromRate(loan, 30 / 12, 'yearly');
  check('yearly 30 EMI', b.emi, 4111);
  check('yearly 30 interest', b.totalInterest, 51157);

  const c = rateSimScenarioFromEmi(loan, 3486, 'emi');
  check('EMI 3486 -> monthly %', rateSimRound(c.monthlyRate, 3), 1.474);
  check('EMI 3486 -> yearly %', rateSimRound(c.monthlyRate * 12, 2), 17.69);
  check('EMI 3486 interest', c.totalInterest, 28657);
  check('monthly saving', 4207 - c.emi, 721);
  check('total saving', 151452 - c.totalPayable, 25956);

  check('3.0% EMI', rateSimScenarioFromRate(loan, 3.0, 'monthly').emi, 4436);
  check('EMI below principal/tenure rejected', rateSimSolveMonthlyRate(96839, 2600, 36, 20), null);
  check('EMI above max rejected', rateSimSolveMonthlyRate(96839, 25000, 36, 20), null);
  check('min EMI bound', Math.ceil(96839 / 36), 2690);
  check('max EMI bound', Math.floor(rateSimEmiExact(96839, 20, 36)), 19395);

  if (typeof console !== 'undefined' && console.table) console.table(rows);
  return rows.every(function (r) { return r.ok; });
}
```

**Checkpoint:** reload, open DevTools, run `rateSimSelfTest()` → must print a table of all `ok: true` and return `true`. (Step 3 must be done first so the file loads.)

---

## Step 3 — `index.html` script tags

Open the `<script>` block at the end of `index.html` (Phase 0 → B9). Insert **two tags immediately before the `navigation.js` tag**, in this order, copying the exact attribute/cache-busting style of the neighbouring tags (no `type="module"`, no `async`, no `defer` unless the neighbours already use it):

```html
  <!-- ...all existing scripts stay exactly as they are... -->
  <script src="assets/js/calculations/rate-simulator.js"></script>   <!-- NEW 1: pure logic (depends on state.js) -->
  <script src="assets/js/ui/rate-simulator.js"></script>             <!-- NEW 2: UI (depends on NEW 1 + existing files, called at runtime only) -->
  <script src="assets/js/navigation.js"></script>                    <!-- existing: MUST stay last -->
```

Rules:

- `state.js` must already be loaded before both (it is the first shared script).
- Neither new file executes anything at load time, so the position only has to be "after dependencies, before `navigation.js`".
- The site is served from GitHub Pages (`.github/workflows/static.yml`): mobile Chrome may cache old JS. If existing tags use `?v=…`, bump/add it on the new tags; otherwise hard-refresh when testing.

---

## Step 4 — `assets/css/components.css` (append at the END)

`main.css` already imports `components.css`, so no other CSS file needs changing.

**Before pasting:** use Phase 0 → B10 to **re-map the first argument of each `var()` in the `:root` block** to the project's real tokens (card background, border, text, muted, accent, success, warning). The hex fallbacks match the dark theme in the screenshots, but if the project has a light theme, the real tokens are required so colors switch correctly. Also replace `.modal-progress` in the last block with the real auto-close bar selector (Phase 0 → B5).

```css
/* ==========================================================================
   Rate Simulator (inside the Interest Rate Info modal)
   Additive block. Prefix: rs-
   ========================================================================== */

:root {
  --rs-surface:   var(--card-bg, #10222b);          /* REMAP */
  --rs-surface-2: var(--card-bg-2, #0b1820);        /* REMAP */
  --rs-border:    var(--border-color, #1f4f5f);     /* REMAP */
  --rs-text:      var(--text-primary, #e6f1f5);     /* REMAP */
  --rs-muted:     var(--text-muted, #8aa0ab);       /* REMAP */
  --rs-accent:    var(--accent, #22d3ee);           /* REMAP */
  --rs-on-accent: var(--accent-contrast, #06232b);  /* REMAP */
  --rs-good:      var(--success, #34d399);          /* REMAP */
  --rs-warn:      var(--warning, #fbbf24);          /* REMAP */
  --rs-orange:    #f59e0b;
  --rs-radius:    14px;
}

/* [hidden] must win over display:grid/flex set below */
.rs-panel [hidden],
[data-rate-sim-original-cards][hidden] { display: none !important; }

.rs-panel { color: var(--rs-text); margin: 4px 0 12px; }
.rs-body  { display: grid; gap: 12px; }
.rs-muted { color: var(--rs-muted); }
.rs-empty { margin: 0; color: var(--rs-muted); font-size: .9rem; }

/* chips */
.rs-topline { display: flex; flex-wrap: wrap; gap: 6px; }
.rs-chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 3px 10px; border-radius: 999px;
  font-size: .75rem; font-weight: 600; border: 1px solid transparent;
}
.rs-chip--edited  { background: rgba(245,158,11,.16); color: var(--rs-orange); border-color: rgba(245,158,11,.4); }
.rs-chip--edited::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--rs-orange); }
.rs-chip--preview { background: rgba(34,211,238,.10); color: var(--rs-accent); border-color: rgba(34,211,238,.3); }

/* rate cards */
.rs-rate-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.rs-card {
  display: grid; gap: 4px 12px; min-width: 0;
  grid-template-areas: "head" "value" "stepper";
  padding: 10px 12px;
  background: var(--rs-surface-2);
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius);
}
.rs-card.is-editing { border-color: var(--rs-accent); box-shadow: 0 0 0 2px rgba(34,211,238,.2); }
.rs-card.is-invalid { border-color: #f87171; }
.rs-card--wide { grid-template-columns: 1fr 140px; grid-template-areas: "head head" "value stepper"; align-items: center; }
.rs-card__head  { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.rs-card__label { font-size: .85rem; color: var(--rs-muted); }
.rs-card__value { grid-area: value; display: flex; align-items: baseline; gap: 4px; min-width: 0; }
.rs-stepper     { grid-area: stepper; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }

.rs-input {
  width: 100%; min-width: 0; padding: 0; margin: 0;
  background: transparent; border: 0; outline: 0;
  color: inherit; font: inherit; font-size: 1.5rem; font-weight: 700;
}
.rs-input[readonly] { cursor: default; }
.rs-card.is-invalid .rs-input { color: #f87171; }
.rs-unit { font-size: 1.1rem; font-weight: 600; color: var(--rs-muted); }

.rs-icon-btn, .rs-step-btn, .rs-chip-btn, .rs-btn, .rs-mini-btn {
  font: inherit; cursor: pointer; touch-action: manipulation;
  color: var(--rs-text); background: transparent; border: 1px solid var(--rs-border);
}
.rs-icon-btn {
  display: grid; place-items: center; width: 36px; height: 36px;
  border-radius: 10px; color: var(--rs-accent);
}
.rs-step-btn {
  display: grid; place-items: center; min-height: 40px;
  border-radius: 10px; font-weight: 700;
}
.rs-icon-btn:active, .rs-step-btn:active, .rs-btn:active, .rs-mini-btn:active { background: rgba(34,211,238,.15); }
.rs-icon-btn svg, .rs-step-btn svg { width: 18px; height: 18px; }

/* slider + step chips */
.rs-slider-block { display: grid; gap: 6px; }
.rs-slider-head  { display: flex; justify-content: space-between; font-size: .8rem; color: var(--rs-muted); }
.rs-slider       { width: 100%; height: 32px; margin: 0; accent-color: var(--rs-accent); }
.rs-steps        { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: .8rem; color: var(--rs-muted); }
.rs-chip-btn     { min-height: 32px; padding: 0 10px; border-radius: 999px; font-size: .8rem; color: var(--rs-muted); }
.rs-chip-btn.is-active { background: var(--rs-accent); color: var(--rs-on-accent); border-color: transparent; font-weight: 700; }

/* results + badge + hint */
.rs-results { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.rs-stat    { display: grid; gap: 2px; font-size: .8rem; color: var(--rs-muted); }
.rs-stat strong { font-size: 1.05rem; color: var(--rs-text); }
.rs-badge {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px;
  padding: 10px 12px; border-radius: 12px; font-size: .9rem; border: 1px solid transparent;
}
.rs-badge[data-state="save"]  { background: rgba(52,211,153,.12); border-color: rgba(52,211,153,.35); color: var(--rs-good); }
.rs-badge[data-state="extra"] { background: rgba(251,191,36,.12); border-color: rgba(251,191,36,.35); color: var(--rs-warn); }
.rs-hint { margin: 0; font-size: .8rem; color: var(--rs-warn); }
.rs-hint:empty { display: none; }

/* actions */
.rs-actions { display: grid; gap: 8px; }
.rs-actions__row { display: grid; gap: 8px; grid-auto-flow: column; grid-auto-columns: 1fr; }
.rs-actions__row--history { grid-template-columns: 1fr 1fr 1.7fr; grid-auto-flow: row; }
.rs-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 44px; padding: 0 10px; border-radius: 12px;
  font-size: .85rem; font-weight: 600; line-height: 1.15; text-align: center;
}
.rs-btn svg { width: 16px; height: 16px; flex: none; }
.rs-btn:disabled { opacity: .4; cursor: not-allowed; }
.rs-btn--primary { background: var(--rs-accent); color: var(--rs-on-accent); border-color: transparent; }
.rs-btn--primary:active { filter: brightness(.92); background: var(--rs-accent); }

/* compare table */
.rs-compare { display: grid; gap: 6px; }
.rs-compare__title { font-size: .85rem; font-weight: 600; }
.rs-table-wrap { overflow-x: auto; }
.rs-table { width: 100%; border-collapse: collapse; font-size: .78rem; }
.rs-table th { text-align: left; padding: 4px 6px; font-weight: 600; color: var(--rs-muted); white-space: nowrap; }
.rs-table td { padding: 8px 6px; border-top: 1px solid var(--rs-border); vertical-align: top; }
.rs-table small { display: block; font-size: .7rem; color: var(--rs-muted); }
.rs-table .rs-delta--save  { color: var(--rs-good); }
.rs-table .rs-delta--extra { color: var(--rs-warn); }
.rs-row[data-rs-action] { cursor: pointer; }
.rs-row.is-best td:nth-child(4) { color: var(--rs-good); font-weight: 700; }
.rs-row--empty td { color: var(--rs-muted); text-align: center; padding: 12px 6px; }
.rs-tag {
  display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 6px;
  border-radius: 8px; border: 1px solid var(--rs-border); background: var(--rs-surface); font-weight: 700;
}
.rs-row__actions { display: flex; justify-content: flex-end; gap: 4px; }
.rs-mini-btn { min-height: 32px; padding: 0 8px; border-radius: 8px; font-size: .75rem; font-weight: 600; }
.rs-mini-btn svg { width: 14px; height: 14px; }

/* (i) button "modified" dot — works even if the header is re-rendered */
.rate-sim-info-btn { position: relative; }
.rate-sim-info-btn.is-rate-modified::after {
  content: ""; position: absolute; top: 4px; right: 4px;
  width: 10px; height: 10px; border-radius: 50%;
  background: var(--rs-orange); box-shadow: 0 0 0 2px var(--rs-surface);
}

/* modal: scrollable body + no auto-close bar (add .rs-modal-scroll / .rs-no-autoclose in Step 6) */
.rs-modal-scroll {
  max-height: calc(100vh - 32px);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.rs-no-autoclose .modal-progress { display: none; }   /* REPLACE .modal-progress with the real progress-bar selector (B5) */

@media (max-width: 360px) {
  .rs-input { font-size: 1.3rem; }
  .rs-card--wide { grid-template-columns: 1fr 120px; }
  .rs-btn { font-size: .8rem; }
}
```

---

## Step 5 — `assets/js/ui/rate-simulator.js` (new file)

First paste the **Phase 0 Binding Map** into the header comment. Then implement `rateSimAdapter` using the real names. **This is the only place that may reference existing app variables/functions.**

```js
/* ==========================================================================
   assets/js/ui/rate-simulator.js
   Classic script. Depends on: state.js, calculations/rate-simulator.js.
   Touches the existing app ONLY through rateSimAdapter.
   Load position: immediately before navigation.js.
   No top-level statements other than declarations.

   PHASE 0 BINDING MAP (Copilot: paste the filled table here)
   B1 loan state: ...
   B2 rate derivation: ...
   B3 calculate/reset handlers: ...
   B4 dependent tab refresh: ...
   B5 info modal opener / auto-close / progress bar: ...
   B6 EMI input id + formatter: ...
   ========================================================================== */

const RATE_SIM_SELECTORS = {
  mount: '[data-rate-sim-mount]',                    // placeholder added in Step 6
  originalCards: '[data-rate-sim-original-cards]',   // wrapper added in Step 6
  infoButton: '.rate-sim-info-btn'                   // class added in Step 7
};

const RATE_SIM_ICONS = {
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  undo:   '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo:   '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  reset:  '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  pin:    '<line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
  check:  '<path d="M20 6 9 17l-5-5"/>',
  x:      '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  minus:  '<path d="M5 12h14"/>',
  plus:   '<path d="M5 12h14"/><path d="M12 5v14"/>'
};

// Transient UI-only state (not shared with other modules).
const rateSimUi = {
  editStart: null,    // draft snapshot taken when an edit began (for Escape / invalid revert)
  cancelEdit: false,
  invalid: false,     // last keystroke in the active field was invalid
  compareSig: null    // cache key so the compare table only re-renders when needed
};

/* ==========================================================================
   ADAPTER — the ONLY place that knows existing app names. Bind in Phase 0.
   ========================================================================== */
const rateSimAdapter = {
  // Return the CURRENT loan inputs as plain finite numbers, or null if not valid yet.
  // principal MUST be "Loan amount in agreement" (not "Loan amount you received").
  readLoan() {
    // BIND (B1). Example shape — replace names with the real ones; strip commas if values are strings:
    //   return {
    //     principal: rateSimParseNumber(<agreementAmount>),
    //     emi:       rateSimParseNumber(<emi>),
    //     tenure:    rateSimParseNumber(<tenureMonths>)
    //   };
    throw new Error('rateSimAdapter.readLoan is not bound (Phase 0 / B1)');
  },

  // Write the new EMI into the shared loan state AND (if the app reads inputs on Calculate)
  // into the Normal-view EMI input, so both agree.
  writeEmi(emi) {
    // BIND (B1, B6). Example shape:
    //   <sharedLoanState>.emi = emi;
    //   const el = document.getElementById('<emiInputId>');
    //   if (el) { el.value = String(emi); el.dispatchEvent(new Event('input', { bubbles: true })); }
    //   // dispatching 'input' lets the app's own comma-formatter / state-sync run. Confirm it does not
    //   // trigger a validation toast or a second full recalculation.
    throw new Error('rateSimAdapter.writeEmi is not bound (Phase 0 / B1, B6)');
  },

  // Run exactly what the Normal view's Calculate button runs (B3), then refresh every dependent
  // tab (B4): Pre-Close, Partly Payment, Yearly Optimizer, Custom Year, Special.
  // If tabs recompute from shared state when activated, Calculate alone is enough; otherwise call each
  // tab's refresh function. Do not run the same heavy routine twice.
  recalculateAll() {
    // BIND (B3, B4).
    throw new Error('rateSimAdapter.recalculateAll is not bound (Phase 0 / B3, B4)');
  }
};

/* ---------- tiny DOM helpers ---------- */

function rateSimIcon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + RATE_SIM_ICONS[name] + '</svg>';
}
function rateSimRoot() { return document.querySelector('[data-rs-root]'); }
function rateSimQ(root, name) { return root.querySelector('[data-rs="' + name + '"]'); }
function rateSimInput(root, field) { return root.querySelector('[data-rs-input="' + field + '"]'); }

function rateSimSetHint(message) {
  const root = rateSimRoot();
  if (!root) return;
  const el = rateSimQ(root, 'hint');
  if (el) el.textContent = message || '';
}

function rateSimBlurActive() {
  const root = rateSimRoot();
  const a = document.activeElement;
  if (root && a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
}

/* ---------- markup ---------- */

function rateSimRateCardHtml(field, label) {
  const lower = label.toLowerCase();
  return `
    <div class="rs-card" data-rs-card="${field}">
      <div class="rs-card__head">
        <span class="rs-card__label">${label}</span>
        <button type="button" class="rs-icon-btn" data-rs-action="edit" data-rs-field="${field}" aria-label="Edit ${lower}">${rateSimIcon('pencil')}</button>
      </div>
      <div class="rs-card__value">
        <input class="rs-input" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" spellcheck="false" readonly data-rs-input="${field}" aria-label="${label} in percent">
        <span class="rs-unit" aria-hidden="true">%</span>
      </div>
      <div class="rs-stepper" role="group" aria-label="Adjust ${lower}">
        <button type="button" class="rs-step-btn" data-rs-action="step" data-rs-field="${field}" data-rs-dir="-1" aria-label="Decrease ${lower}">${rateSimIcon('minus')}</button>
        <button type="button" class="rs-step-btn" data-rs-action="step" data-rs-field="${field}" data-rs-dir="1" aria-label="Increase ${lower}">${rateSimIcon('plus')}</button>
      </div>
    </div>`;
}

function rateSimEmiCardHtml() {
  return `
    <div class="rs-card rs-card--wide" data-rs-card="emi">
      <div class="rs-card__head">
        <span class="rs-card__label">Monthly EMI</span>
        <button type="button" class="rs-icon-btn" data-rs-action="edit" data-rs-field="emi" aria-label="Edit monthly EMI">${rateSimIcon('pencil')}</button>
      </div>
      <div class="rs-card__value">
        <span class="rs-unit" aria-hidden="true">${RATE_SIM_CONFIG.CURRENCY}</span>
        <input class="rs-input" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" spellcheck="false" readonly data-rs-input="emi" aria-label="Monthly EMI in rupees">
      </div>
      <div class="rs-stepper" role="group" aria-label="Adjust monthly EMI">
        <button type="button" class="rs-step-btn" data-rs-action="step" data-rs-field="emi" data-rs-dir="-1" aria-label="Decrease EMI">${rateSimIcon('minus')}</button>
        <button type="button" class="rs-step-btn" data-rs-action="step" data-rs-field="emi" data-rs-dir="1" aria-label="Increase EMI">${rateSimIcon('plus')}</button>
      </div>
    </div>`;
}

function rateSimBuildPanelHtml() {
  const stepChips = RATE_SIM_CONFIG.STEP_OPTIONS.map(function (s) {
    return '<button type="button" class="rs-chip-btn" data-rs-action="set-step" data-rs-step="' + s + '" aria-pressed="false">' + s.toFixed(2) + '%</button>';
  }).join('');

  return `
  <section class="rs-panel" data-rs-root aria-label="Interest rate simulator">
    <p class="rs-empty" data-rs="empty" hidden>Enter your loan details and press Calculate to use the simulator.</p>
    <div class="rs-body" data-rs="body">
      <div class="rs-topline" data-rs="topline" hidden>
        <span class="rs-chip rs-chip--edited" data-rs="chip-edited" hidden>Edited</span>
        <span class="rs-chip rs-chip--preview" data-rs="chip-preview" hidden>Not applied yet</span>
      </div>

      <div class="rs-rate-grid">
        ${rateSimRateCardHtml('monthly', 'Monthly rate')}
        ${rateSimRateCardHtml('yearly', 'Yearly rate')}
      </div>

      <div class="rs-slider-block">
        <div class="rs-slider-head"><span>Drag to fine-tune monthly rate</span><span data-rs="slider-range"></span></div>
        <input class="rs-slider" type="range" min="0" max="6" step="0.01" data-rs-input="slider" aria-label="Monthly interest rate slider">
        <div class="rs-steps" role="group" aria-label="Stepper size"><span>Step:</span>${stepChips}</div>
      </div>

      ${rateSimEmiCardHtml()}

      <div class="rs-results">
        <div class="rs-stat"><span>Total payable</span><strong data-rs="total-payable"></strong></div>
        <div class="rs-stat"><span>Total interest</span><strong data-rs="total-interest"></strong></div>
      </div>

      <div class="rs-badge" data-rs="badge" data-state="same" role="status" aria-live="polite" hidden>
        <strong data-rs="badge-main"></strong><span aria-hidden="true">\u2022</span><span data-rs="badge-total"></span>
      </div>
      <p class="rs-hint" data-rs="hint" role="status"></p>

      <div class="rs-actions">
        <div class="rs-actions__row rs-actions__row--history">
          <button type="button" class="rs-btn" data-rs-action="undo">${rateSimIcon('undo')}<span>Undo</span></button>
          <button type="button" class="rs-btn" data-rs-action="redo">${rateSimIcon('redo')}<span>Redo</span></button>
          <button type="button" class="rs-btn" data-rs-action="reset">${rateSimIcon('reset')}<span>Reset to original</span></button>
        </div>
        <div class="rs-actions__row">
          <button type="button" class="rs-btn" data-rs-action="pin">${rateSimIcon('pin')}<span>Pin scenario</span></button>
          <button type="button" class="rs-btn rs-btn--primary" data-rs-action="apply">${rateSimIcon('check')}<span data-rs="apply-label">Apply to all tabs</span></button>
        </div>
      </div>

      <div class="rs-compare">
        <div class="rs-compare__title">Compare scenarios <span class="rs-muted">(pin up to ${RATE_SIM_CONFIG.MAX_PINS})</span></div>
        <div class="rs-table-wrap">
          <table class="rs-table">
            <thead><tr><th></th><th>Rate / mo</th><th>EMI</th><th>Total interest</th><th></th></tr></thead>
            <tbody data-rs="compare-body"></tbody>
          </table>
        </div>
      </div>
    </div>
  </section>`;
}

function rateSimBuildCompareRows() {
  const st = rateSimState;
  const base = st.baseline;
  const all = [base].concat(st.pins);
  const minInterest = Math.min.apply(null, all.map(function (s) { return s.totalInterest; }));
  const bestIsUnique = st.pins.length > 0 && all.filter(function (s) { return s.totalInterest === minInterest; }).length === 1;

  function rateCell(s) {
    return '<strong>' + s.monthlyRate.toFixed(RATE_SIM_CONFIG.RATE_DECIMALS_MONTHLY) + '%</strong>' +
           '<small>' + (s.monthlyRate * 12).toFixed(RATE_SIM_CONFIG.RATE_DECIMALS_YEARLY) + '%/yr</small>';
  }
  function interestCell(s, isBase) {
    let delta = '';
    if (!isBase) {
      const diff = base.totalInterest - s.totalInterest;
      if (diff !== 0) {
        delta = '<small class="rs-delta rs-delta--' + (diff > 0 ? 'save' : 'extra') + '">' +
                (diff > 0 ? '\u2212' : '+') + rateSimFormatINR(Math.abs(diff)) + '</small>';
      }
    }
    return rateSimFormatINR(s.totalInterest) + delta;
  }
  function bestClass(s) { return bestIsUnique && s.totalInterest === minInterest ? ' is-best' : ''; }

  let html = '<tr class="rs-row rs-row--base' + bestClass(base) + '">' +
    '<td><span class="rs-tag">Orig</span></td><td>' + rateCell(base) + '</td><td>' + rateSimFormatINR(base.emi) +
    '</td><td>' + interestCell(base, true) + '</td><td></td></tr>';

  if (!st.pins.length) {
    html += '<tr class="rs-row--empty"><td colspan="5">Pin a scenario to compare it with your original.</td></tr>';
  }
  st.pins.forEach(function (p) {
    html += '<tr class="rs-row' + bestClass(p) + '" data-rs-action="load-pin" data-rs-pin="' + p.label + '" tabindex="0">' +
      '<td><span class="rs-tag">' + p.label + '</span></td><td>' + rateCell(p) + '</td><td>' + rateSimFormatINR(p.emi) +
      '</td><td>' + interestCell(p, false) + '</td>' +
      '<td><div class="rs-row__actions">' +
        '<button type="button" class="rs-mini-btn" data-rs-action="apply-pin" data-rs-pin="' + p.label + '" aria-label="Apply scenario ' + p.label + '">Apply</button>' +
        '<button type="button" class="rs-mini-btn" data-rs-action="unpin" data-rs-pin="' + p.label + '" aria-label="Remove scenario ' + p.label + '">' + rateSimIcon('x') + '</button>' +
      '</div></td></tr>';
  });
  return html;
}

/* ---------- patch the panel from state (never rebuilds the inputs) ---------- */

function rateSimSetField(root, field, text) {
  const el = rateSimInput(root, field);
  if (el && el !== document.activeElement) el.value = text;   // never overwrite the field being typed in
}
function rateSimSetDisabled(root, action, disabled) {
  const btn = root.querySelector('[data-rs-action="' + action + '"]');
  if (btn) btn.disabled = !!disabled;
}

function rateSimSyncPanel() {
  const root = rateSimRoot();
  if (!root) return;
  const st = rateSimState;
  const ready = !!(st.baseline && st.draft);
  rateSimQ(root, 'body').hidden = !ready;
  rateSimQ(root, 'empty').hidden = ready;
  if (!ready) return;

  const d = st.draft;
  const b = st.baseline;

  rateSimSetField(root, 'monthly', d.monthlyRate.toFixed(RATE_SIM_CONFIG.RATE_DECIMALS_MONTHLY));
  rateSimSetField(root, 'yearly', (d.monthlyRate * 12).toFixed(RATE_SIM_CONFIG.RATE_DECIMALS_YEARLY));
  rateSimSetField(root, 'emi', rateSimFormatNumber(d.emi));

  const slider = rateSimInput(root, 'slider');
  const sMax = rateSimSliderMax();
  slider.min = '0';
  slider.max = String(sMax);
  slider.step = String(RATE_SIM_CONFIG.SLIDER_STEP);
  if (slider !== document.activeElement) slider.value = String(Math.min(d.monthlyRate, sMax));
  rateSimQ(root, 'slider-range').textContent = '0% \u2013 ' + sMax + '%';

  rateSimQ(root, 'total-payable').textContent = rateSimFormatINR(d.totalPayable);
  rateSimQ(root, 'total-interest').textContent = rateSimFormatINR(d.totalInterest);

  // savings / extra-cost badge
  const cmp = rateSimCompare(d);
  const badge = rateSimQ(root, 'badge');
  if (cmp.direction === 'same') {
    badge.hidden = true;
  } else {
    badge.hidden = false;
    badge.setAttribute('data-state', cmp.direction);
    if (cmp.direction === 'save') {
      rateSimQ(root, 'badge-main').textContent = 'You save ' + rateSimFormatINR(cmp.monthlyDiff) + '/month';
      rateSimQ(root, 'badge-total').textContent = 'Total savings: ' + rateSimFormatINR(cmp.totalDiff);
    } else {
      rateSimQ(root, 'badge-main').textContent = 'You pay ' + rateSimFormatINR(-cmp.monthlyDiff) + '/month more';
      rateSimQ(root, 'badge-total').textContent = 'Extra cost: ' + rateSimFormatINR(-cmp.totalDiff);
    }
  }

  // chips
  const modified = rateSimIsModified();
  const dirty = rateSimIsDirty();
  rateSimQ(root, 'chip-edited').hidden = !modified;
  rateSimQ(root, 'chip-preview').hidden = !dirty;
  rateSimQ(root, 'topline').hidden = !modified && !dirty;

  // buttons
  rateSimSetDisabled(root, 'undo', !rateSimCanUndo());
  rateSimSetDisabled(root, 'redo', !rateSimCanRedo());
  rateSimSetDisabled(root, 'reset', !st.applied && rateSimScenarioEquals(d, b));
  rateSimSetDisabled(root, 'apply', !dirty);
  rateSimQ(root, 'apply-label').textContent = (!dirty && modified) ? 'Applied \u2713' : 'Apply to all tabs';

  root.querySelectorAll('[data-rs-step]').forEach(function (btn) {
    const on = Number(btn.getAttribute('data-rs-step')) === st.stepSize;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });

  // compare table (re-render only when its inputs changed)
  const sig = JSON.stringify([b.emi, b.totalInterest, st.pins.map(function (p) { return [p.label, p.emi]; })]);
  if (rateSimUi.compareSig !== sig) {
    rateSimQ(root, 'compare-body').innerHTML = rateSimBuildCompareRows();
    rateSimUi.compareSig = sig;
  }
}

/* ---------- (i) icon "modified" dot ---------- */

function rateSimUpdateModifiedIndicator() {
  const on = rateSimIsModified();
  document.documentElement.setAttribute('data-rate-modified', on ? 'true' : 'false');
  document.querySelectorAll(RATE_SIM_SELECTORS.infoButton).forEach(function (btn) {
    btn.classList.toggle('is-rate-modified', on);
    if (on) btn.setAttribute('title', 'Interest rate edited'); else btn.removeAttribute('title');
  });
}

/* ---------- apply / reset (the ONLY code paths that touch the app) ---------- */

function rateSimCommitToApp(scenario) {
  const st = rateSimState;
  if (!st.baseline || !scenario) return false;
  const prevApplied = st.applied;
  const toOriginal = scenario.emi === st.baseline.emi;

  // IMPORTANT: set `applied` BEFORE writing/recalculating, so Hook B sees "EMI in force === loan EMI".
  st.applied = toOriginal ? null : rateSimClone(scenario);
  try {
    rateSimAdapter.writeEmi(scenario.emi);
    rateSimAdapter.recalculateAll();
  } catch (err) {
    console.error('[rateSim] apply failed', err);
    st.applied = prevApplied;
    try { rateSimAdapter.writeEmi(prevApplied ? prevApplied.emi : st.baseline.emi); } catch (e2) { /* best effort */ }
    rateSimUpdateModifiedIndicator();
    rateSimSyncPanel();
    rateSimSetHint('Could not update the app. Nothing was changed.');
    return false;
  }
  rateSimUpdateModifiedIndicator();
  rateSimSyncPanel();
  document.dispatchEvent(new CustomEvent('ratesim:applied', {
    detail: { emi: scenario.emi, monthlyRate: scenario.monthlyRate, modified: !toOriginal }
  }));
  return true;
}

function rateSimResetToOriginal() {
  const st = rateSimState;
  if (!st.baseline) return;
  const base = rateSimClone(st.baseline);
  base.source = 'reset';
  rateSimSetDraft(base, true);                 // recorded in history, so it can be undone
  if (st.applied) rateSimCommitToApp(base); else rateSimSyncPanel();
}

/* ---------- baseline refresh + Hook B target ---------- */

function rateSimRefreshBaseline() {
  let loan = null;
  try { loan = rateSimAdapter.readLoan(); } catch (err) { console.error('[rateSim] readLoan failed', err); }
  rateSimEnsureBaseline(loan);
  rateSimUpdateModifiedIndicator();
}

// Call this at the end of the Normal view's Calculate/Reset (Step 7, Hook B). Safe to call any time.
function rateSimOnLoanRecalculated() {
  try {
    rateSimRefreshBaseline();
    const mount = document.querySelector(RATE_SIM_SELECTORS.mount);
    if (mount && !mount.querySelector('[data-rs-root]')) rateSimMountPanel(mount);   // modal body was re-rendered by the app
    rateSimSyncPanel();
  } catch (err) {
    console.error('[rateSim]', err);
  }
}

/* ---------- steppers ---------- */

function rateSimStep(field, dir) {
  const st = rateSimState;
  if (!st.draft || !st.baseline) return;
  let next = null;

  if (field === 'emi') {
    const target = st.draft.emi + dir * RATE_SIM_CONFIG.EMI_STEP;
    const v = rateSimValidateEmi(st.baseline, target);
    if (!v.ok) { rateSimSetHint(v.message); return; }
    next = rateSimScenarioFromEmi(st.baseline, target, 'stepper');
  } else {
    const isYearly = field === 'yearly';
    const current = isYearly ? st.draft.monthlyRate * 12 : st.draft.monthlyRate;
    const target = current + dir * st.stepSize;
    const v = rateSimValidateRate(target, isYearly);
    if (!v.ok) { rateSimSetHint(v.message); return; }
    next = rateSimScenarioFromRate(st.baseline, isYearly ? target / 12 : target, 'stepper');
  }
  if (!next) return;
  rateSimSetDraft(next, true);
  rateSimSyncPanel();
}

/* ---------- edit mode ---------- */

function rateSimBeginEdit(field) {
  const root = rateSimRoot();
  if (!root || !rateSimState.draft) return;
  const input = rateSimInput(root, field);
  if (!input) return;
  rateSimUi.editStart = rateSimClone(rateSimState.draft);
  rateSimUi.cancelEdit = false;
  rateSimUi.invalid = false;
  input.removeAttribute('readonly');
  const card = input.closest('.rs-card');
  if (card) card.classList.add('is-editing');
  input.focus();
  input.setSelectionRange(0, input.value.length);
}

function rateSimSetInvalid(input, isInvalid, message) {
  const card = input.closest('.rs-card');
  if (card) card.classList.toggle('is-invalid', isInvalid);
  rateSimUi.invalid = isInvalid;
  rateSimSetHint(isInvalid ? message : '');
}

/* ---------- event handlers (delegated on the panel root) ---------- */

function rateSimOnClick(e) {
  const el = e.target.closest('[data-rs-action]');
  if (!el || !e.currentTarget.contains(el)) return;

  // Stop here: handlers below may replace table rows, which would leave e.target detached and make an
  // existing "click outside the modal closes it" listener treat this click as an outside click.
  e.stopPropagation();

  rateSimBlurActive();
  rateSimSetHint('');

  const st = rateSimState;
  const action = el.getAttribute('data-rs-action');
  const field = el.getAttribute('data-rs-field');
  const pinLabel = el.getAttribute('data-rs-pin');

  switch (action) {
    case 'edit':
      rateSimBeginEdit(field);
      break;
    case 'step':
      rateSimStep(field, Number(el.getAttribute('data-rs-dir')));
      break;
    case 'set-step':
      st.stepSize = Number(el.getAttribute('data-rs-step'));
      rateSimSyncPanel();
      break;
    case 'undo':
      if (rateSimUndo()) rateSimSyncPanel();
      break;
    case 'redo':
      if (rateSimRedo()) rateSimSyncPanel();
      break;
    case 'reset':
      rateSimResetToOriginal();
      break;
    case 'pin': {
      const r = rateSimPinDraft();
      if (!r.ok) {
        const msg = {
          original: 'This matches your original EMI. Change the rate first.',
          duplicate: 'That scenario is already pinned.',
          max: 'You can pin up to ' + RATE_SIM_CONFIG.MAX_PINS + ' scenarios. Remove one first.',
          unavailable: 'Nothing to pin yet.'
        }[r.reason];
        rateSimSetHint(msg);
      }
      rateSimSyncPanel();
      break;
    }
    case 'unpin':
      rateSimUnpin(pinLabel);
      rateSimSyncPanel();
      break;
    case 'load-pin': {
      const p = rateSimFindPin(pinLabel);
      if (p) { rateSimSetDraft(p, true); rateSimSyncPanel(); }
      break;
    }
    case 'apply-pin': {
      const p = rateSimFindPin(pinLabel);
      if (p) { rateSimSetDraft(p, true); rateSimCommitToApp(p); }
      break;
    }
    case 'apply':
      rateSimCommitToApp(st.draft);
      break;
  }
}

function rateSimOnInput(e) {
  const t = e.target;
  const field = t.getAttribute ? t.getAttribute('data-rs-input') : null;
  const st = rateSimState;
  if (!field || !st.baseline) return;

  if (field === 'slider') {                                  // live preview while dragging
    rateSimSetDraft(rateSimScenarioFromRate(st.baseline, Number(t.value), 'slider'), false);
    rateSimSyncPanel();
    return;
  }

  const num = rateSimParseNumber(t.value);
  let next = null;
  if (field === 'monthly' || field === 'yearly') {
    const isYearly = field === 'yearly';
    const v = rateSimValidateRate(num, isYearly);
    if (!v.ok) { rateSimSetInvalid(t, true, v.message); return; }
    next = rateSimScenarioFromRate(st.baseline, isYearly ? num / 12 : num, field);   // Yearly = Monthly*12 both ways
  } else if (field === 'emi') {
    const emi = Math.round(num);
    const v = rateSimValidateEmi(st.baseline, emi);
    if (!v.ok) { rateSimSetInvalid(t, true, v.message); return; }
    next = rateSimScenarioFromEmi(st.baseline, emi, 'emi');                          // reverse calculation
  }
  if (!next) return;
  rateSimSetInvalid(t, false, '');
  rateSimSetDraft(next, false);
  rateSimSyncPanel();                                         // updates the twin fields; skips the focused one
}

function rateSimOnChange(e) {                                 // fires when the slider is released
  const t = e.target;
  if (t.getAttribute && t.getAttribute('data-rs-input') === 'slider' && rateSimState.draft) {
    rateSimHistoryPush(rateSimState.draft);
    rateSimSyncPanel();
  }
}

function rateSimOnFocusOut(e) {
  const t = e.target;
  const field = t.getAttribute ? t.getAttribute('data-rs-input') : null;
  if (!field || field === 'slider') return;
  const st = rateSimState;

  t.setAttribute('readonly', '');
  const card = t.closest('.rs-card');
  if (card) card.classList.remove('is-editing', 'is-invalid');

  if ((rateSimUi.cancelEdit || rateSimUi.invalid) && rateSimUi.editStart) {
    st.draft = rateSimClone(rateSimUi.editStart);             // Escape or invalid text => revert
  } else if (st.draft) {
    rateSimHistoryPush(st.draft);                             // commit whatever the live preview produced
  }
  rateSimUi.cancelEdit = false;
  rateSimUi.invalid = false;
  rateSimUi.editStart = null;
  rateSimSyncPanel();
}

function rateSimOnKeyDown(e) {
  const t = e.target;
  if (t.matches && t.matches('input[data-rs-input][type="text"]')) {
    if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
    else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();                                    // don't let the modal's own Esc handler close the modal
      rateSimUi.cancelEdit = true;
      t.blur();
    }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('tr[data-rs-action]')) {
    e.preventDefault();
    t.click();
  }
}

function rateSimBindEvents(root) {
  root.addEventListener('click', rateSimOnClick);
  root.addEventListener('input', rateSimOnInput);
  root.addEventListener('change', rateSimOnChange);
  root.addEventListener('focusout', rateSimOnFocusOut);
  root.addEventListener('keydown', rateSimOnKeyDown);
}

/* ---------- mounting (called from modals.js, Step 6) ---------- */

function rateSimMountPanel(mount) {
  mount.innerHTML = rateSimBuildPanelHtml();                  // build first ...
  rateSimBindEvents(mount.querySelector('[data-rs-root]'));
  const originals = document.querySelector(RATE_SIM_SELECTORS.originalCards);
  if (originals) originals.hidden = true;                     // ... hide the static cards only after success
  rateSimUi.compareSig = null;
  rateSimUi.editStart = null;
  rateSimUi.cancelEdit = false;
  rateSimUi.invalid = false;
}

function rateSimMountIntoInfoModal(modalRoot) {
  const scope = modalRoot || document;
  const mount = scope.querySelector(RATE_SIM_SELECTORS.mount);
  if (!mount) throw new Error('rateSim: [data-rate-sim-mount] not found in the info modal');
  rateSimRefreshBaseline();                                   // re-read loan inputs every time the modal opens
  if (!mount.querySelector('[data-rs-root]')) rateSimMountPanel(mount);
  rateSimSyncPanel();
}
```

### Behaviour reference (what the code above guarantees)

| User action | Result |
|-------------|--------|
| Tap ✎ on a card | Field becomes editable, focused, text selected; card gets accent border. |
| Type in Monthly | Every keystroke: draft updates, **Yearly = Monthly × 12**, EMI/totals/badge update. Invalid text → red border + range hint, draft unchanged. |
| Type in Yearly | Same, **Monthly = Yearly ÷ 12**. |
| Type in EMI | Rate is reverse-solved; Monthly + Yearly update. Out-of-range EMI → hint with allowed range. |
| Enter / blur | Commits one history entry (if changed). |
| Escape / invalid text then blur | Reverts to the value from before the edit. |
| − / + | One history entry per tap. Rate steppers use the selected step chip (% in that field's own unit); EMI stepper = ₹10. |
| Slider | Live preview while dragging; one history entry on release. |
| Undo / Redo | Walks the history (draft only; the app is untouched until Apply). |
| Pin scenario | Adds A/B/C (max 3; duplicates and "same as original" are refused with a hint). |
| Pinned row tap | Loads it into the draft. Row **Apply** loads + applies. ✕ removes. |
| **Apply to all tabs** | `applied` set → EMI written → app recalculated → dot + chip update. |
| **Reset to original** | Draft = original (undoable); if something was applied, original EMI is written back and the app recalculated. |

---

## Step 6 — `assets/js/ui/modals.js` (small, targeted edits)

Use Phase 0 → B5. Three edits, nothing else:

### 6a. Add the mount point and wrap the original cards

In the info-modal markup (template string or static HTML), keep the title, close button and the two explanatory paragraphs **unchanged**. Put a mount `div` **before** the two static rate cards and wrap those cards:

```html
<!-- NEW: simulator mounts here -->
<div data-rate-sim-mount></div>

<!-- WRAP the existing Monthly rate / Yearly rate cards (content unchanged). They are hidden when the simulator mounts,
     and remain visible as a fallback if the simulator fails to mount. -->
<div data-rate-sim-original-cards>
  <!-- ...existing "Monthly rate 2.650%" and "Yearly rate 31.80%" cards, exactly as they are now... -->
</div>

<!-- existing paragraphs stay below, unchanged:
     "Yearly rate = monthly rate × 12, charged on the reducing balance."
     "Calculated from your agreement amount, EMI and tenure. ..." -->
```

Also add the class `rs-modal-scroll` to the modal's main panel element (the rounded card with the cyan top border) so tall content scrolls on phones.

### 6b. Mount the simulator after the modal is in the DOM

At the end of the function that opens/renders the info modal (name from Phase 0):

```js
// after the modal markup exists in the document:
try {
  rateSimMountIntoInfoModal(modalRootElement);   // use the real modal root variable; may be omitted (defaults to document)
} catch (err) {
  console.error('[rateSim] simulator unavailable, showing read-only rates', err);
}
```

If the modal markup is **static HTML** and only its values are updated by JS, still call `rateSimMountIntoInfoModal` on every open — it is idempotent.

### 6c. Disable auto-close for this modal

The live modal shows a cyan countdown bar along its bottom edge, so something closes it on a timer. Locate that logic (`setTimeout`/`setInterval`/`requestAnimationFrame` plus the progress element, Phase 0 → B5) and **do not start it for this modal**:

```js
// existing (illustrative):
//   autoCloseTimer = setTimeout(closeInfoModal, AUTO_CLOSE_MS);
// change to: skip scheduling for the rate-info modal
//   if (!isRateInfoModal) { autoCloseTimer = setTimeout(closeInfoModal, AUTO_CLOSE_MS); }
```

Then add the class `rs-no-autoclose` to the modal root so the CSS in Step 4 hides the leftover progress bar. If the same helper opens other modals, pass a flag (e.g. `autoClose: false`) instead of changing the shared default. Closing must remain possible via ✕, backdrop tap and (if it exists today) Esc.

---

## Step 7 — (i) icon class and Hook B

### 7a. Modified-dot hook (1 class)

Add the class `rate-sim-info-btn` to the round **(i) button** in the header next to "Loan Calculator" (Phase 0 → B11; the markup is in `index.html` or built in `app.js`). Do not remove existing classes:

```html
<button class="...existing classes... rate-sim-info-btn" ...>...</button>
```

### 7b. Hook B — keep the simulator in sync when the user recalculates manually

At the very **end** of the function(s) run by the Normal view's **Calculate** and **Reset** (Phase 0 → B3), after results are rendered, add one guarded line:

```js
if (typeof rateSimOnLoanRecalculated === 'function') { rateSimOnLoanRecalculated(); }
```

Why: if the user types a different EMI, tenure or amount and presses Calculate (or presses Reset), the simulator re-captures the original, clears history, clears the Edited dot, and clears pins when principal/tenure changed. It also re-mounts the panel if the app re-renders the modal body during a recalculation. The `typeof` guard keeps the app working if the scripts load in a different order. Our own **Apply** goes through the same path safely, because `applied` is set before the recalculation runs.

---

## Step 8 — Verification

### 8a. Pure-logic test (Node, no browser)

Create a **temporary** file `rate-sim-selftest.node.js` in the project root (delete it afterwards, or keep it under `tools/`). It loads only the Step 1 block (via the BEGIN/END markers) and the Step 2 file, so it works even if the rest of `state.js` touches the DOM:

```js
const fs = require('fs');
const vm = require('vm');

const stateSrc = fs.readFileSync('assets/js/state.js', 'utf8');
const m = stateSrc.match(/\/\* ===== RATE SIMULATOR STATE: BEGIN ===== \*\/([\s\S]*?)\/\* ===== RATE SIMULATOR STATE: END ===== \*\//);
if (!m) throw new Error('Rate simulator state block markers not found in state.js');

const ctx = vm.createContext({ console });
vm.runInContext(m[1], ctx, { filename: 'state.js (rate sim block)' });
vm.runInContext(fs.readFileSync('assets/js/calculations/rate-simulator.js', 'utf8'), ctx, { filename: 'rate-simulator.js' });
const ok = vm.runInContext('rateSimSelfTest()', ctx);
console.log(ok ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(ok ? 0 : 1);
```

Run `node rate-sim-selftest.node.js` (works in PowerShell/cmd on Windows). Expect **ALL PASS**.

### 8b. Static checks (run these searches; each must behave as stated)

| Search | Expected |
|--------|----------|
| `import ` / `export ` / `type="module"` in the two new JS files and `index.html` | none |
| `rateSim` / `RATE_SIM` defined anywhere other than the 3 JS files in this guide | none |
| Duplicate top-level `const rateSim…` / `function rateSim…` names | none |
| Script order in `index.html` | `…existing… → calculations/rate-simulator.js → ui/rate-simulator.js → navigation.js` |
| Browser console on load | no errors, no "has already been declared" |
| `rateSimSelfTest()` in console | table all `ok`, returns `true` |

### 8c. Manual test script (use a phone-width viewport, ~390 px; sample loan 88,000 / 96,839 / 4,207 / 36)

1. **Open (i):** panel shows `2.650` / `31.80` / ₹4,207. No Edited chip, no badge. Undo, Redo, Reset, Apply are disabled. Modal does **not** auto-close; no countdown bar.
2. **✎ Monthly → type `2`:** Yearly updates live to `24.00`; EMI `3,799`; Total payable ₹1,36,764; Total interest ₹39,925; badge **"You save ₹408/month • Total savings: ₹14,688"**; chip "Not applied yet".
3. **✎ Yearly → type `30`:** Monthly `2.500`; EMI `4,111`; badge save ₹96/month • ₹3,456.
4. **✎ EMI → type `3486`:** Monthly `1.474`, Yearly `17.69`, interest ₹28,657, badge **"You save ₹721/month • Total savings: ₹25,956"**.
5. **EMI `2000`, then blur:** hint shows allowed range (₹2,690 – ₹19,395); value reverts. **Monthly `25`:** range hint; reverts. Escape mid-edit reverts.
6. **Steppers (step 0.10), Monthly +:** from `2.650` → `2.750`, EMI ₹4,272, badge amber **"You pay ₹65/month more • Extra cost: ₹2,340"**. Change the step chip to 0.25 and press −: moves by 0.25. Yearly − uses the same chip in yearly %.
7. **Slider:** dragging updates everything live; releasing adds one history entry.
8. **Undo ×N / Redo ×N:** step-by-step through every committed change; buttons disable at the ends. Making a new change after Undo drops the redo tail.
9. **Pin:** set Monthly `2` → Pin (A). Set `1.5` → Pin (B). Set `3` → Pin (C). A 4th pin shows the max hint. Pinning the same EMI twice shows the duplicate hint. Table shows Orig, A, B, C with green/amber deltas under Total interest; the lowest-interest row is highlighted. ✕ removes; the freed label is reused.
10. **Apply (pinned A):** go to Normal view: EMI field shows ₹3,799, "You will pay in total" ₹1,36,764, interest ₹39,925. Pre-Close, Partly Payment, Yearly Optimizer, Custom Year and Special all use the new EMI/rate. Reopen (i): derived rate ≈ `2.000` (±0.001), Edited chip visible, **orange dot on the (i) icon**.
11. **Reset to original:** EMI back to ₹4,207, total ₹1,51,452, dot and chip disappear, all tabs back to the original; the reset itself can be undone (draft only; press Apply again to re-apply).
12. **Close (✕ / backdrop) and reopen:** draft, history and pins are preserved (until the loan inputs change).
13. **Change tenure to 24 in Normal view and press Calculate:** simulator re-baselines, pins and history cleared, no dot.
14. **Clear a loan field and press Calculate:** panel shows the "Enter your loan details…" message, no errors.
15. **Re-render case:** with the modal open, Apply a scenario; if the app re-renders the modal body, the panel must reappear (Hook B re-mount).
16. **Keyboard/a11y:** all controls reachable by Tab; ✎ buttons and steppers have `aria-label`s; the badge is announced (`aria-live="polite"`).

---

## Step 9 — `README.md` (optional, recommended)

Add under "Project structure" and "JavaScript dependencies and maintenance":

```markdown
- `assets/js/calculations/rate-simulator.js` holds the pure interest-rate/EMI simulator logic (rate ↔ EMI, history, pinned scenarios). `assets/js/ui/rate-simulator.js` renders the simulator inside the Interest Rate Info modal and applies a chosen EMI to the shared loan state. Both are classic scripts loaded immediately before `navigation.js`; simulator state (`rateSimState`, `RATE_SIM_CONFIG`) lives in `state.js`.
```

---

## 10. Pitfalls & troubleshooting (read before debugging)

| Symptom | Cause | Fix |
|---------|-------|-----|
| Whole new script silently does nothing; console says `Identifier '…' has already been declared` | A top-level `const`/`let` name already exists in another classic script | Rename with the `rateSim` prefix; re-run Phase 0 → B8 |
| `ReferenceError: rateSimXxx is not defined` at runtime | New script tag missing, wrong path, or placed after `navigation.js` | Fix Step 3; hard-refresh (GitHub Pages cache) |
| Panel appears but Apply throws "not bound" | `rateSimAdapter` placeholder not replaced | Complete Phase 0 → B1/B3/B4/B6 |
| Apply changes the Normal view but other tabs keep old numbers | Tabs cache results instead of reading state | In `recalculateAll()` call each tab's refresh (B4), or have the tab listen for `ratesim:applied` |
| After Apply, Normal view EMI field shows the old value | `writeEmi` updated state but not the input the app reads on Calculate (or vice versa) | Write **both**; dispatch `input` on the element |
| Modal closes while typing or after a few seconds | Auto-close not disabled | Step 6c |
| Tapping ✕/row in the compare table closes the modal | Outside-click handler sees a detached target | Keep `e.stopPropagation()` in `rateSimOnClick` |
| Keyboard pushes the modal off-screen | Modal not scrollable | `.rs-modal-scroll` on the modal panel (Step 6a) |
| Colors look wrong in light theme | `--rs-*` still point to fallbacks | Re-map to real tokens (Step 4, B10) |
| Rate in the app differs from typed rate in the 3rd decimal | Whole-rupee EMI rounding (by design, ≲ 0.001 %) | None needed |
| `Total interest` shows ₹1 at 0 % | `ceil(P/n)·n` exceeds `P` by rounding | Expected; ignore |

### Do-not list

- Do **not** edit `emi.js`, `amortization.js`, `prepayment.js`, `yearly-optimizer.js`, `special-calculation.js`, `date-calculator.js` or `validation.js`.
- Do **not** call `rateSimAdapter.recalculateAll()` from input/slider/stepper handlers — only from Apply / Apply-pin / Reset.
- Do **not** add a rate "override" variable that the existing rate-derivation function consults. The EMI is the single source of truth.
- Do **not** use `localStorage`, `sessionStorage`, `alert`, `confirm`, `prompt`, inline `onclick`, or `innerHTML` with user text (all dynamic text here is numeric or `textContent`).
- Do **not** reorder or remove existing `<script>` tags.

### Definition of done

- [ ] Phase 0 Binding Map delivered and pasted into the UI file header.
- [ ] `ALL PASS` from the Node self-test and `rateSimSelfTest()` in the browser.
- [ ] Manual tests 1–16 pass at 390 px width and at desktop width.
- [ ] No console errors on load or during any interaction.
- [ ] Only the files in the **File change map** were modified.
