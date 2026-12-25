/* ONE RULE for every pre-close row: total = all monthly cash paid (cum) + the closing payment (lump), and
   net = regular-loan total - total. Charges are already inside cum and lump, so never add them again. */
function preRows(S,stdPaid,f,L){const o=[];let cum=0,ci=0;S.forEach(x=>{cum+=x.paid;ci+=x.i;if(x.m>=Math.max(1,L)&&x.c>.5){const fee=x.c*f/100,lump=x.c+fee,total=cum+lump;o.push({m:x.m,b:x.c,sp:x.sp,fee,lump,total,gross:stdPaid-cum-x.c,net:stdPaid-total,cum,ci})}});return o}
function comboRun(X,Q,dMax,chargePct=0){
  const fq=Q?Q.fq:1,ch=Q?Q.ch:0,xs=Q?Q.xs:Array.from({length:yrN()},()=>[0]),p=yrSim(xs,fq,ch,X,dMax,chargePct),o=[];
  let cm=0,ce=0,cf=0,mcf=0,ci=0;
  /* cp = cash actually paid in months 1..m = principal repaid + interest + charges (each EMI, extra and fee once).
     It is read from the balance, so it cannot double-count whatever x.pay holds. cm, ce, cf, mcf only break cp down. */
  p.A.forEach(x=>{cm+=x.mx;ce+=x.ex;cf+=x.fee+(x.mfee||0);mcf+=x.mfee||0;ci+=x.i;o.push({m:x.m,b:x.c,sp:x.sp,cp:ST.P-x.c+ci+cf,cm,ce,cf,mcf,ci})});
  return{recs:o,p};
}
/* what closing in the month of record x costs: balance + closing charge, and the net saving against the standard loan */
function comboClose(x,f){
  const fee=x.b*f/100,lump=x.b+fee,total=x.cp+lump;
  return{m:x.m,b:x.b,sp:x.sp,fee,lump,total,gross:ST.int-x.ci,net:ST.paid-total,cum:x.cp,ci:x.ci,cm:x.cm,ce:x.ce,cf:x.cf,mcf:x.mcf,ex:x.cm+x.ce};
}
/* pre-close rows when the monthly extra (X) and / or the yearly part-payments (Q) are paid from month 1 up to the closing month
   (or only up to month dMax when given) */
function preRowsL(f,L,X,Q,dMax=Infinity,chargePct=0){
  const {recs,p}=comboRun(X,Q,dMax,chargePct),o=[];
  recs.forEach(x=>{if(x.m>=Math.max(1,L)&&x.b>.5)o.push(comboClose(x,f))});
  return{rows:o,p};
}
/* Combined search: for every kind of part-payment that is available (monthly, yearly, both) try every duration d (extras in months 1..d)
   and every closing month m >= d. byD keeps the best closing month for each d; best is the best of all. */
function comboSearch(f,L,X,Q,chargePct=partChargeGetPercentForCalc()||0){
  const fams=[];
  if(X>0)fams.push({k:'m',X,Q:null,nm:'Monthly part-payment, then pre-close',pick:'Monthly extra'});
  if(Q)fams.push({k:'y',X:0,Q,nm:'Yearly part-payment, then pre-close',pick:'Yearly plan'});
  if(X>0&&Q)fams.push({k:'my',X,Q,nm:'Monthly + yearly part-payment, then pre-close',pick:'Monthly + yearly'});
  fams.forEach(F=>{
    F.byD=[];F.best=null;
    for(let d=1;d<=ST.n;d++){
      const {rows,p}=preRowsL(f,L,F.X,F.Q,d,chargePct);let bd=null;
      rows.forEach(x=>{if(x.m>=d&&(!bd||x.net>bd.net+1e-9))bd=x});
      if(bd){bd.d=d;bd.fam=F;F.byD.push(bd);if(!F.best||bd.net>F.best.net+1e-9)F.best=bd}
      if(d>=p.len)break;      /* a longer duration pays exactly the same payments */
    }
  });
  return fams.filter(F=>F.best);
}

/* ===== PART-PAYMENT CHARGE HELPERS: BEGIN ===== */

function partChargeSanitize(pct) {
  const n = typeof pct === 'number' ? pct : Number(pct);
  if (!isFinite(n) || n <= 0) return 0;
  return Math.min(n, PART_CHARGE_CONFIG.MAX);
}

function partChargeParseInput(text) {
  const raw = String(text == null ? '' : text).replace(/[%\s]/g, '');
  if (raw === '' || raw === '.') return { ok: true, value: 0, message: '' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) return { ok: false, value: 0, message: 'Enter a number like 4.7' };
  const n = Number(raw);
  if (n > PART_CHARGE_CONFIG.MAX) return { ok: false, value: 0, message: 'Must be ' + PART_CHARGE_CONFIG.MAX + '% or less.' };
  return { ok: true, value: n, message: '' };
}

function partChargeFee(extra, chargePct) {
  const pct = partChargeSanitize(chargePct);
  if (!(extra > 0) || pct === 0) return 0;
  return Math.round(extra * pct) / 100;
}

function partChargeSplit(extra, chargePct) {
  const fee = partChargeFee(extra, chargePct);
  return { gross: extra, fee: fee, net: extra - fee };
}

function partChargeApplyExtra(balance, extra, chargePct) {
  const pct = partChargeSanitize(chargePct);
  if (!(balance > 0) || !(extra > 0)) return { gross: 0, fee: 0, net: 0 };
  const fee = partChargeFee(extra, pct);
  const net = extra - fee;
  if (balance <= net) {
    const gross = balance / (1 - pct / 100);
    return { gross: gross, fee: gross - balance, net: balance };
  }
  return { gross: extra, fee: fee, net: net };
}

function partChargeSummarize(grossInterestSaved, totalCharges, totalExtraPaid, chargePct) {
  const charges = totalCharges > 0 ? totalCharges : 0;
  return {
    chargePct: partChargeSanitize(chargePct),
    totalCharges: charges,
    totalExtraPaid: totalExtraPaid > 0 ? totalExtraPaid : 0,
    grossInterestSaved: grossInterestSaved,
    netSavings: grossInterestSaved - charges,
    chargesExceedSavings: charges > grossInterestSaved
  };
}

function partChargeGetPercentForCalc() {
  return partPaymentChargeState.valid ? partPaymentChargeState.percent : null;
}

function schedPartCharge(P, r, emi, extra, n, chargePct) {
  const pct = partChargeSanitize(chargePct);
  if (pct === 0) {
    const result = sched(P, r, emi + extra, n);
    result.partCharge = partChargeSummarize(ST.int - sum(result, 'i'), 0, 0, 0);
    return result;
  }

  const R = [];
  let balance = P;
  let totalPartCharges = 0;
  let totalExtraPaidGross = 0;
  for (let m = 1; balance > 0.005 && m <= 1200; m++) {
    const interest = balance * r;
    const regularPrincipal = emi - interest;
    const extraPayment = partChargeApplyExtra(Math.max(0, balance - Math.max(0, regularPrincipal)), extra, pct);
    const regularPayment = Math.min(emi, balance + interest);
    let principalPaid = regularPayment - interest;
    let paid = regularPayment;

    if (extraPayment.gross > 0) {
      paid += extraPayment.gross;
      principalPaid += extraPayment.net;
      totalPartCharges += extraPayment.fee;
      totalExtraPaidGross += extraPayment.gross;
    }
    balance = Math.max(0, balance - principalPaid);
    R.push({ m: m, paid: paid, i: interest, p: principalPaid, c: balance, sp: P - balance });
  }
  R.partCharge = partChargeSummarize(ST.int - sum(R, 'i'), totalPartCharges, totalExtraPaidGross, pct);
  return R;
}

function partChargeSelfTest() {
  const rows = [];
  function check(name, actual, expected) { rows.push({ name: name, ok: actual === expected, actual: actual, expected: expected }); }
  function near(name, actual, expected, tol) { rows.push({ name: name, ok: Math.abs(actual - expected) <= tol, actual: actual, expected: expected }); }

  check('fee 5000 @4.7', partChargeFee(5000, 4.7), 235);
  check('net 5000 @4.7', partChargeSplit(5000, 4.7).net, 4765);
  check('fee 3333 @4.7 (paisa rounding)', partChargeFee(3333, 4.7), 156.65);
  check('fee at 0%', partChargeFee(5000, 0), 0);
  check('sanitize text', partChargeSanitize('abc'), 0);
  check('sanitize negative', partChargeSanitize(-3), 0);
  check('sanitize 150', partChargeSanitize(150), 99.99);
  const full = partChargeApplyExtra(100000, 5000, 4.7);
  check('full payment gross', full.gross, 5000);
  check('full payment fee', full.fee, 235);
  check('full payment net', full.net, 4765);
  const last = partChargeApplyExtra(1000, 5000, 4.7);
  check('final payment net == balance', last.net, 1000);
  near('final payment gross*(1-c) == balance', last.gross * (1 - 0.047), 1000, 1e-9);
  near('final payment fee == gross - balance', last.fee, last.gross - 1000, 1e-9);
  const zero = partChargeApplyExtra(1000, 5000, 0);
  check('0% final payment gross', zero.gross, 1000);
  check('0% final payment fee', zero.fee, 0);
  check('no balance', partChargeApplyExtra(0, 5000, 4.7).gross, 0);
  check('parse empty', partChargeParseInput('').value, 0);
  check('parse 4.7', partChargeParseInput('4.7').value, 4.7);
  check('parse "4."', partChargeParseInput('4.').ok, true);
  check('parse ".5"', partChargeParseInput('.5').value, 0.5);
  check('parse negative', partChargeParseInput('-1').ok, false);
  check('parse text', partChargeParseInput('abc').ok, false);
  check('parse 1e3', partChargeParseInput('1e3').ok, false);
  check('parse 100', partChargeParseInput('100').ok, false);
  check('parse 99.99', partChargeParseInput('99.99').ok, true);
  const s = partChargeSummarize(35869, 3003, 63895, 4.7);
  check('net savings', s.netSavings, 32866);
  check('exceeds flag false', s.chargesExceedSavings, false);
  check('exceeds flag true', partChargeSummarize(100, 500, 1000, 50).chargesExceedSavings, true);
  if (typeof console !== 'undefined' && console.table) console.table(rows);
  return rows.every(function (r) { return r.ok; });
}

/* ===== PART-PAYMENT CHARGE HELPERS: END ===== */
