let cur='normal',ST=null;
const DUR={},DSCH={};
let YA={},YDEF=5000,yrSig='';
let SPW={src:'',d:'',m:''},SPC=null;

/* ===== RATE SIMULATOR STATE: BEGIN ===== */

const RATE_SIM_CONFIG = {
  CURRENCY: '\u20B9',
  MIN_MONTHLY_RATE: 0,
  MAX_MONTHLY_RATE: 20,
  STEP_OPTIONS: [0.05, 0.10, 0.25, 1.00],
  DEFAULT_STEP: 0.10,
  EMI_STEP: 10,
  SLIDER_STEP: 0.01,
  MAX_PINS: 3,
  PIN_LABELS: ['A', 'B', 'C'],
  MAX_HISTORY: 50,
  RATE_DECIMALS_MONTHLY: 3,
  RATE_DECIMALS_YEARLY: 2
};

/*
  Scenario shape (used by baseline, draft, applied, history entries and pins):
  {
    monthlyRate:   Number,
    emi:           Number,
    totalPayable:  Number,
    totalInterest: Number,
    source:        String,
    label:         String
  }
  Yearly rate is always derived: monthlyRate * 12.
*/
const rateSimState = {
  baseline: null,
  draft: null,
  applied: null,
  history: [],
  historyIndex: -1,
  pins: [],
  stepSize: RATE_SIM_CONFIG.DEFAULT_STEP
};

/* ===== RATE SIMULATOR STATE: END ===== */

/* ===== PART-PAYMENT CHARGE STATE: BEGIN ===== */

const PART_CHARGE_CONFIG = {
  MIN: 0,
  MAX: 99.99
};

const partPaymentChargeState = {
  percent: 0,
  raw: '',
  valid: true
};

/* ===== PART-PAYMENT CHARGE STATE: END ===== */
