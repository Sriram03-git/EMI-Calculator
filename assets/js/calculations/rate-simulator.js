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

function rateSimEmiExact(principal, monthlyRatePct, tenure) {
  const r = monthlyRatePct / 100;
  if (Math.abs(r) < 1e-12) return principal / tenure;
  const f = Math.pow(1 + r, tenure);
  return (principal * r * f) / (f - 1);
}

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

/* ---------- validation ---------- */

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

function rateSimEnsureBaseline(loan) {
  const st = rateSimState;
  const valid = !!loan && [loan.principal, loan.emi, loan.tenure].every(function (n) {
    return typeof n === 'number' && isFinite(n) && n > 0;
  });
  if (!valid) { rateSimClearAll(); return false; }

  const prev = st.baseline;
  const sameLoan = !!prev && prev.principal === loan.principal && prev.tenure === loan.tenure;
  const emiInForce = st.applied ? st.applied.emi : (prev ? prev.emi : null);
  if (sameLoan && loan.emi === emiInForce) return true;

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
  if (!sameLoan) st.pins = [];
  return true;
}

/* ---------- derived flags ---------- */

function rateSimScenarioEquals(a, b) {
  return !!a && !!b && a.emi === b.emi && Math.abs(a.monthlyRate - b.monthlyRate) < 1e-6;
}

function rateSimIsModified() {
  const st = rateSimState;
  return !!(st.applied && st.baseline && st.applied.emi !== st.baseline.emi);
}

function rateSimIsDirty() {
  const st = rateSimState;
  const inForce = st.applied || st.baseline;
  return !!(st.draft && inForce && st.draft.emi !== inForce.emi);
}

function rateSimCompare(scenario) {
  const base = rateSimState.baseline;
  const monthlyDiff = base.emi - scenario.emi;
  const totalDiff = base.totalPayable - scenario.totalPayable;
  return { monthlyDiff: monthlyDiff, totalDiff: totalDiff,
    direction: totalDiff > 0 ? 'save' : (totalDiff < 0 ? 'extra' : 'same') };
}

/* ---------- draft & history ---------- */

function rateSimHistoryPush(scenario) {
  const st = rateSimState;
  if (rateSimScenarioEquals(st.history[st.historyIndex], scenario)) return false;
  st.history = st.history.slice(0, st.historyIndex + 1);
  st.history.push(rateSimClone(scenario));
  if (st.history.length > RATE_SIM_CONFIG.MAX_HISTORY) st.history.shift();
  st.historyIndex = st.history.length - 1;
  return true;
}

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

/* ---------- self-test ---------- */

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
