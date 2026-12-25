const on=id=>$('on-'+id).checked,sync=id=>$('b-'+id).classList.toggle('hidden',!on(id));
const nov=h=>`<div class="card text-center py-10"><div class="text-xl font-bold">No value</div><p class="text-sm mt-1" style="color:var(--muted)">${h}</p></div>`,HINT='Fill in the loan details in Normal Calculation first.';
const GO=(id,l)=>`<button type="button" class="lnk" data-go="${id}">${l}</button>`;
const rv=n=>document.querySelector(`input[name=${n}]:checked`).value,sy=()=>{$('yn-w').classList.toggle('hidden',rv('yf')!=='0')};
const kpi=(i,l,val,sub)=>`<div class="card kpi"><div class="lbl flex items-center gap-2" style="margin:0">${ic(i,'w-4 h-4')}<span>${l}</span></div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
const adv=(c,i,t,h,b,f,x='')=>`<div class="adv ${c}"><div class="flex items-center gap-2 font-semibold t">${ic(i)}<span>${t}</span></div><div class="text-xl font-bold mt-2 t">${h}</div><p class="text-sm mt-1">${b}</p>${x}<p class="text-xs mt-2" style="color:var(--muted)">${f}</p></div>`;

const head=(t,s)=>`<div><h3 class="font-semibold text-lg">${t}</h3><p class="text-xs" style="color:var(--muted)">${s}</p></div>`;
const g3=(...a)=>`<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${a.join('')}</div>`;
const msg=t=>`<p class="text-sm font-semibold" style="color:var(--r)">${t}</p>`;
const note=t=>`<div class="card flex items-center gap-2 text-sm">${ic('info')}<span>${t}</span></div>`;

/* ---- view 1: normal ---- */
function vNormal(){
  const {P,E,n,r,S,paid,int,base}=ST,rb=base>0?solve(base,E,n):NaN,ok=isFinite(rb)&&base>0,pi=int/paid*100;
  return `<div class="card"><div class="lbl" style="margin:0">You will pay in total</div><div class="text-3xl font-extrabold mt-1">${inr(paid)}</div>
    <div class="bar" role="img" aria-label="${(100-pi).toFixed(0)}% loan, ${pi.toFixed(0)}% interest"><i style="width:${100-pi}%"></i></div>
    <div class="flex flex-wrap gap-x-5 gap-y-1 text-sm"><span class="flex items-center gap-2"><svg class="w-3 h-3" viewBox="0 0 8 8" style="color:var(--acc)" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="currentColor"/></svg>Loan ${inr(P)}</span><span class="flex items-center gap-2"><svg class="w-3 h-3" viewBox="0 0 8 8" style="color:var(--a)" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="currentColor"/></svg>Interest ${inr(int)}</span></div></div>`+
    `<div class="grid grid-cols-2 lg:grid-cols-3 gap-3">`+
    kpi('rupee','Monthly EMI',inr(E),`for ${n} months`)+
    kpi('trend','Total interest',inr(int),`${pi.toFixed(1)}% of what you pay`)+
    kpi('pct','Yearly interest rate',(r*1200).toFixed(2)+'%','on the reducing balance')+`</div>`+
    (ok?note(`On the ${inr(base)} you actually received, the real cost is about ${(rb*1200).toFixed(1)}% a year`+(P>base?` because ${inr(P-base)} of charges were added to the loan.`:'.')):'')+
    head('Month-by-month schedule',`How each EMI is split between interest and principal. ${SET}`)+stable(S,'EMI')+durBox('normal',dRows(S));
}

function vPre(){
  const {n,S,paid}=ST,f=v('fc'),L=Math.round(v('lock'));
  if([f,L].some(x=>!isFinite(x)||x<0))return msg('Please enter valid, positive numbers.');
  const uM=$('pim').checked,uY=$('piy').checked,lk=uM||uY,wn=[];
  let rows,X=0,Q=null,pl=null;
  let chargePct=0;
  if(!lk)rows=preRows(S,paid,f,L);
  else{
    if(uM){
      X=v('extra');
      if(!isFinite(X)||X<0)return msg('Please enter a valid, positive extra amount in Partly Payment, or switch off the monthly option here.');
      if(!(X>0))wn.push('Monthly Partly Payment is switched on, but no extra amount is set. Enter one in Partly Payment.');
      chargePct=partChargeGetPercentForCalc();
      if(chargePct===null)return msg('Enter a valid Part-payment charge (%) in Partly Payment, or leave it empty.');
    }
    if(uY){
      Q=yrInputs();
      if(Q.err)return msg(`Yearly Part-Payment: ${Q.err} Fix it in Yearly Optimizer, or switch off the yearly option here.`);
      if(!Q.xs.some(r=>r.some(x=>x>0)))wn.push('Yearly Part-Payment is switched on, but no payment amounts are entered. Add them in Yearly Optimizer.');
    }
    const o=preRowsL(f,L,X,Q,Infinity,chargePct);rows=o.rows;pl=o.p;
    const h=Q&&Q.bad.find(b=>slotMo(b.y,b.j,Q.fq)<=pl.len);
    if(h)return msg(`Yearly Part-Payment: please enter a valid amount for Year ${h.y} - Payment ${h.j+1} in Yearly Optimizer.`);
  }
  const W=wn.map(t=>note(t)).join('');
  if(!rows.length)return W+note(lk?`You cannot pre-close: with your part-payments the loan ends in ${pl.len} months, before closing is allowed (after ${Math.max(1,L)} EMIs).`:'You cannot pre-close: the loan ends before closing is allowed.');
  const mx=Math.max(...rows.map(x=>x.net)),none=mx<.5;   /* none: no allowed month saves money */
  rows.forEach(x=>x.z=(none||x.net<=0||x.net<.1*mx)?'r':x.net>=.5*mx?'g':'a');
  const best=rows.find(x=>x.net===mx),G=rows.filter(x=>x.z=='g'),B=rows.filter(x=>x.z=='r'),be=rows.find(x=>x.net<=0),lab={g:'Recommended',a:'Fair',r:'Not worth it'};
  /* what is actually added on top of the EMIs (only options that have an amount) */
  const mOn=uM&&X>0,yOn=!!Q&&Q.xs.some(r=>r.some(x=>x>0)),inc=[mOn?`${inr(X)} extra every month`:'',yOn?`your year-wise part-payments (${Q.fq} time${s_(Q.fq)} a year)`:''].filter(Boolean),
    cx=inc.length>0,cc=cx&&rows.some(x=>x.cf>0);
  const kx=cx?g3(
      kpi('layers','Extra paid before closing',inr(best.ex),[mOn?`${inr(best.cm)} monthly`:'',yOn?`${inr(best.ce)} yearly`:''].filter(Boolean).join(' + ')),
      kpi('rupee','Total you pay in all',inr(best.total),`instead of ${inr(paid)} on the regular plan`),
      kpi('alert','Total charges',inr(Math.round(best.cf)+Math.round(best.fee)),`${inr(best.fee)} closing + ${inr(best.cf)} part-payment`)):'';
  const hd=['Month','Balance left','Settled amount'].concat(cx?['Part-payments paid']:[],cc?['Part-pay charge']:[],[`Closing charge (${f}%)`,'Pay to close','Interest saved (gross)','Net saving','Verdict']);
  const low=B.some(x=>x.net>0),tail=!!be&&rows.slice(rows.indexOf(be)).every(x=>x.net<=0);
  const bTxt=!B.length?'Closing early saves money in every allowed month.':[
    low?`${be?'Some of these months':'These months'} save less than 10% of the best saving (under ${inr(.1*mx)}).`:'',
    !be?'':tail?`From month ${be.m}, closing costs at least as much as it saves.`:'Months with a zero or negative net saving cost at least as much as they save.'
  ].filter(Boolean).join(' ');
  const top=none
    ?adv('r','alert','Not worth it','Closing early never saves money',`In every allowed month, closing costs at least as much as it saves. The smallest loss is in month ${best.m} (net saving ${sn(best.net)}).`,cx?'Do not pre-close on these terms.':'Keep paying your regular EMI.')
    :g3(kpi('cal','Best month to close','Month '+best.m,`after paying ${best.m} EMIs`),
      kpi('rupee','Closing payment',inr(best.lump),`${inr(best.b)} balance + ${inr(best.fee)} charge, on top of that month's EMI${cx?' and any extra':''}`),
      kpi('trend','Net saving',sn(best.net),lk?'after all charges':'after the closing charge'))+kx+
    `<div class="pc-preclose" data-part-charge-preclose hidden></div>`+
    `<div class="grid md:grid-cols-2 gap-3">`+
    adv('g','check','Good months to close',G.length?rng(G.map(x=>x.m)):'None',
      `Closing in month ${best.m} saves the most: ${sn(best.net)} compared with ${lk?`your regular loan (all ${n} EMIs, no part-payments)`:`paying all ${n} EMIs`}. These months save at least half of that.`,
      best===rows[0]?'The earlier you close, the more interest you avoid.':'The first allowed month is not the cheapest one here.')+
    adv('r','alert','Not worth it',B.length?rng(B.map(x=>x.m)):'None',bTxt,B.length?'In these months, keep paying without closing.':'')+`</div>`;
  const result=W+top+
    head('Pre-close schedule',`You can close after ${Math.max(1,L)} EMIs.${cx?` Your payments up to the closing month include ${lst(inc)}${mOn&&chargePct>0?' (the part-payment charge comes out of each extra)':''}.`:''} “Net saving” is the interest avoided${lk?' compared with your regular loan':''} minus ${cx?'all charges':'the closing charge'}. ${SET}`)+
    tbl(hd,
      rows.map(x=>`<tr class="${x===best&&!none?'best':''}">`+td([x.m,inr(x.b),inr(x.sp)].concat(cx?[inr(x.ex)]:[],cc?[inr(x.cf)]:[],[inr(x.fee),inr(x.lump),inr(x.gross),sn(x.net),`<span class="bdg ${x.z}">${DOT}${lab[x.z]}</span>`]),2)+`</tr>`).join(''),'',2)+
    durBox('pre',dRows(lk?pl.A:S),`Type a duration to see the interest and principal paid from month 1 of your payments before you close (EMIs${lk?' and your part-payments':''}). The closing payment itself is not counted. Days use a 30-day month.`);
  const preCloseResult={partCharge:partChargeSummarize(0,best.mcf||0,best.cm||0,chargePct)};
  setTimeout(function(){partChargeRenderPreClose(preCloseResult);},0);
  return result;
}

/* ---- view 3: partly payment ---- */
function vPart(){
  const {P,E,n,r,int:si}=ST,X=v('extra');
  if(!isFinite(X)||X<0)return msg('Please enter a valid, positive amount.');
  const chargePct=partChargeGetPercentForCalc();
  if(chargePct===null)return msg('Enter a valid Part-payment charge (%) or leave it empty.');
  if(!(X>0))return note('Enter an extra monthly amount above to see how much sooner you finish.');
  const A=schedPartCharge(P,r,E,X,0,chargePct),nt=A.length,sv=n-nt,ia=sum(A,'i');
  /* cash paid = principal + interest + charges (same rule as comboRun), so net saving = old interest - new interest - charges */
  const fees=A.partCharge.totalCharges,net=si-ia-fees,split=partChargeSplit(X,chargePct);
  const result=g3(kpi('clock','New loan length',nt+' months',`instead of ${n} months`),
      kpi('cal','Time saved',sv+' months',`${(sv/12).toFixed(1)} years sooner`),
      kpi('trend','Net saving',sn(net),fees>0?`after ${inr(fees)} part-payment charges`:`${inr(si)} interest down to ${inr(ia)}`))+
    `<div class="pc-breakdown" data-part-charge-breakdown hidden></div>`+
    head('Your new schedule',`Every month you pay ${inr(E)} EMI + ${inr(X)} extra, starting from month 1.${split.fee>0?` Of each ${inr(X)}, ${inr(split.fee)} is the part-payment charge and ${inr(split.net)} reduces your loan, so “You pay” is more than Interest + Principal by the charge.`:''} The last month can be smaller. ${SET}`)+stable(A,'You pay')+durBox('part',dRows(A));
  setTimeout(function(){partChargeRenderBreakdown(A);},0);
  return result;
}

/* ---- view 4: custom year ---- */
function vCust(){
  const {P,E,n,r,int:si}=ST,cy=v('cy'),cm=v('cm');
  if([cy,cm].some(x=>!isFinite(x)||x<0))return msg('Please enter valid, positive numbers.');
  const tm=cy*12+cm,T=Math.round(tm);
  if(!(tm>0))return note('Enter years and months above (for example 1 year and 6 months).');
  if(T<1)return msg('The target must be at least 1 month.');
  if(T>=n)return adv('a','info','No extra payment needed',`${dur(T)} is not shorter than ${dur(n)}`,`Your regular EMI already ends the loan in ${n} months.`,'Enter a shorter target to see the extra amount you need.');
  const chargePct=partChargeGetPercentForCalc();
  if(chargePct===null)return msg('Enter a valid Part-payment charge (%) in Partly Payment, or leave it empty.');
  /* x must reach the loan each month. With a charge you pay gx: the smallest amount (in paise) that still leaves x after
     the fee. The schedule comes from the same engine as Partly Payment, so the two views agree. */
  const M=r>1e-12?P*r/(1-Math.pow(1+r,-T)):P/T,x=M-E,short=g=>g-partChargeFee(g,chargePct)<x-1e-6;
  let gx=Math.ceil(x*100/(1-partChargeSanitize(chargePct)/100)-1e-6)/100;
  while(short(gx))gx=Math.round(gx*100+1)/100;
  const up=Math.ceil(gx)+(short(Math.ceil(gx))?1:0),fee=partChargeFee(gx,chargePct);
  const A=schedPartCharge(P,r,E,gx,T,chargePct),ia=sum(A,'i'),fees=A.partCharge.totalCharges,net=si-ia-fees;
  return g3(kpi('rupee','Extra needed every month',inr2(gx),`${inr2(E+gx)} in total (${inr(E)} EMI + extra)${fee>0?`; ${inr2(fee)} is the charge`:''}`),
      kpi('clock','Loan ends in',dur(T),`${n-T} months sooner than ${n}`),
      kpi('trend','Net saving',sn(net),fees>0?`after ${inr(fees)} part-payment charges`:`${inr(si)} interest down to ${inr(ia)}`))+
    head(`Schedule to finish in ${dur(T)}`,`Pay ${inr2(gx)} extra with every EMI from month 1${fee>0?` (includes the ${partChargeFormatPct(chargePct)}% part-payment charge set in Partly Payment, so “You pay” is more than Interest + Principal)`:''}. Rounding up to ${inr(up)} also finishes on time. ${SET}`)+stable(A,'You pay')+durBox('cust',dRows(A));
}

function vYr(){
  const p=yrPlan(),{n}=ST;
  if(p.err)return msg(p.err);if(p.none)return note(p.none);
  const {len,ia,fees,exs,cnt,gross,net,fq,ch,si}=p,pl=yrWhat(p);
  return (net>0?adv('g','check','Worth it',`You save ${inr(net)}`,`Paying ${pl}, in ${yrMo(fq)}, ends the loan ${n-len} months sooner.`,`Net saving is after ${inr(fees)} of charges.`)
    :adv('r','alert','Not worth it','Charges cost more than they save',`The ${ch}% charge adds up to ${inr(fees)}, which is not less than the ${inr(gross)} of interest avoided.`,'Keep paying your regular EMI, or check whether the charge can be waived.'))+
    `<div class="grid grid-cols-2 lg:grid-cols-3 gap-3">`+
    kpi('clock','New loan duration',len+' months',`instead of ${n} months`)+
    kpi('cal','Time saved',(n-len)+' months',`${((n-len)/12).toFixed(1)} years sooner`)+
    kpi('alert','Total charges paid',inr(fees),`${ch}% on ${inr(exs)} prepaid`)+
    kpi('trend','Gross interest saved',inr(gross),`${inr(si)} down to ${inr(ia)}`)+
    kpi('check','Net saving',sn(net),'after all charges')+
    kpi('layers','Part-payments made',cnt+(cnt===1?' time':' times'),`${inr(exs)} extra in total`)+`</div>`+
    head('Year-wise plan',`Each of the ${fq} payment${s_(fq)} a year uses its own amount. Years with extra payments are highlighted.`)+yrYearTbl(p)+
    head('Month-by-month schedule',`Months with an extra part-payment are highlighted. The ${fq} payment${s_(fq)} a year are spread evenly, starting early in each loan year so the savings last longer. ${SET}`)+yrTable(p)+durBox('yr',dRows(p.A));
}
const R={normal:vNormal,pre:vPre,part:vPart,yr:vYr,cust:vCust,
  spec:()=>partChargeGetPercentForCalc()===null?msg('Enter a valid Part-payment charge (%) in Partly Payment, or leave it empty.'):vSpec()};

/* ==========================================================================
   Part-payment charge (UI). Declarations only.
   ========================================================================== */

const PART_CHARGE_BINDINGS = {
  extraInputSelector: '#extra',
  invalidClass: '',
  readExtra() {
    const el = document.getElementById('extra');
    if (!el) return 0;
    const n = Number(String(el.value).replace(/,/g,'').trim());
    return isFinite(n) && n >= 0 ? n : 0;
  },
  onChargeChanged() {
    if (typeof render === 'function') render();
  }
};

const partChargeUi = { bound: false };

function partChargeMoney(n) {
  return '\u20B9' + Math.round(n).toLocaleString('en-IN');
}

function partChargeFormatPct(p) {
  return String(+Number(p).toFixed(4));
}

function partChargeUpdateHint() {
  const el = document.querySelector('[data-part-charge-hint]');
  if (!el) return;
  let extra = 0;
  try { extra = PART_CHARGE_BINDINGS.readExtra(); } catch (err) { extra = 0; }
  const pct = partPaymentChargeState.valid ? partPaymentChargeState.percent : 0;
  if (!(extra > 0) || !(pct > 0)) { el.textContent = ''; return; }
  const s = partChargeSplit(extra, pct);
  el.textContent = 'Fee ' + partChargeMoney(s.fee) + ' per payment \u2022 ' + partChargeMoney(s.net) + ' reduces your loan';
}

function partChargeOnInput(input) {
  const parsed = partChargeParseInput(input.value);
  const st = partPaymentChargeState;
  const before = st.valid ? st.percent : null;
  st.raw = input.value;
  st.valid = parsed.ok;
  if (parsed.ok) st.percent = parsed.value;
  if (before !== (st.valid ? st.percent : null)) SPC = null; // drop any Special-view result made with the old charge
  const err = document.querySelector('[data-part-charge-error]');
  if (err) { err.textContent = parsed.ok ? '' : parsed.message; err.hidden = parsed.ok; }
  if (PART_CHARGE_BINDINGS.invalidClass) input.classList.toggle(PART_CHARGE_BINDINGS.invalidClass, !parsed.ok);
  partChargeUpdateHint();
  try { PART_CHARGE_BINDINGS.onChargeChanged(); } catch (e) { console.error('[partCharge] onChargeChanged failed', e); }
}

function partChargeSyncInput() {
  const input = document.querySelector('[data-part-charge-input]');
  const st = partPaymentChargeState;
  if (input && document.activeElement !== input) input.value = st.raw !== '' ? st.raw : String(st.percent);
  partChargeUpdateHint();
}

function partChargeReset() {
  const st = partPaymentChargeState;
  st.percent = 0;
  st.raw = '';
  st.valid = true;
  SPC = null;
  const err = document.querySelector('[data-part-charge-error]');
  if (err) { err.textContent = ''; err.hidden = true; }
  const input = document.querySelector('[data-part-charge-input]');
  if (input && PART_CHARGE_BINDINGS.invalidClass) input.classList.remove(PART_CHARGE_BINDINGS.invalidClass);
  partChargeSyncInput();
  partChargeRenderBreakdown(null);
  partChargeRenderPreClose(null);
}

function partChargeRenderBreakdown(result) {
  const el = document.querySelector('[data-part-charge-breakdown]');
  if (!el) return;
  const pc = result && result.partCharge;
  if (!pc || !(pc.chargePct > 0) || !(pc.totalCharges > 0)) { el.hidden = true; el.innerHTML = ''; return; }
  const net = pc.netSavings;
  const shownGross = Math.sign(net) * Math.round(Math.abs(net)) + Math.round(pc.totalCharges); // the three rows always add up on screen
  const netText = (net < 0 ? '\u2212' : '') + partChargeMoney(Math.abs(net));
  el.innerHTML =
    '<div class="pc-row"><span>Interest saved (gross)</span><strong>' + partChargeMoney(shownGross) + '</strong></div>' +
    '<div class="pc-row"><span>Part-payment charges (' + partChargeFormatPct(pc.chargePct) + '%)</span>' +
      '<strong class="pc-neg">\u2212' + partChargeMoney(pc.totalCharges) + '</strong></div>' +
    '<div class="pc-row pc-row--net"><span>Net saving after charges</span>' +
      '<strong class="' + (net < 0 ? 'pc-neg' : 'pc-pos') + '">' + netText + '</strong></div>' +
    (pc.chargesExceedSavings ? '<p class="pc-warn">These charges are more than the interest you save.</p>' : '') +
    '<p class="pc-note">Each extra payment is reduced by the charge before it reduces your loan.</p>';
  el.hidden = false;
}

function partChargeRenderPreClose(result) {
  const el = document.querySelector('[data-part-charge-preclose]');
  if (!el) return;
  const pc = result && result.partCharge;
  if (!pc || !(pc.chargePct > 0) || !(pc.totalCharges > 0)) { el.hidden = true; el.innerHTML = ''; return; }
  el.innerHTML =
    '<div class="pc-row"><span>Part-payment charges paid (' + partChargeFormatPct(pc.chargePct) + '%)</span>' +
    '<strong>' + partChargeMoney(pc.totalCharges) + '</strong></div>' +
    '<p class="pc-note">Already counted in your extra payments, total paid and net saving.</p>';
  el.hidden = false;
}

function partChargeInit() {
  if (partChargeUi.bound) return;
  partChargeUi.bound = true;
  document.addEventListener('input', function (e) {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-part-charge-input]')) { partChargeOnInput(t); return; }
    if (PART_CHARGE_BINDINGS.extraInputSelector && t.matches(PART_CHARGE_BINDINGS.extraInputSelector)) partChargeUpdateHint();
  });
  // Reload or Back can restore the typed charge after state.js has reset to 0: make the state follow the screen.
  window.addEventListener('pageshow', function () {
    const input = document.querySelector('[data-part-charge-input]');
    const st = partPaymentChargeState;
    if (input && input.value.trim() !== '' && input.value !== (st.raw !== '' ? st.raw : String(st.percent))) partChargeOnInput(input);
  });
  partChargeSyncInput();
}
