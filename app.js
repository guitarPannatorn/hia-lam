(() => {
'use strict';
const {groups,amount,percent,calculate,fmt,thaiAmount}=window.Ledger;
const $=id=>document.getElementById(id);
const key='hia-lam-ledger-v1', maxRecords=10000, maxRows=10000;
const names={buy:'ยอดซื้อ',sales:'ยอดขาย',deduct:'หักจากยอดขาย',expense:'ค่าใช้จ่าย'};
const defaultLabels={buy:'รายการซื้อ',sales:'รายการขาย',deduct:'รายการหัก',expense:'ค่าใช้จ่าย'};
const keys=['date','billNo','bookNo','recipient','address','prepared','checked','collector','note'];
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const copy=o=>JSON.parse(JSON.stringify(o));
function roundNo(history){let n=1;const pre=today().replace(/-/g,'')+'-';while(history.some(x=>x.billNo===pre+String(n).padStart(3,'0')))n++;return pre+String(n).padStart(3,'0')}
function fresh(history=[],pct=50){return {id:uid(),date:today(),billNo:roundNo(history),bookNo:'',recipient:'',address:'',prepared:'',checked:'',collector:'',note:'',percent:pct,rows:{buy:[],sales:[],deduct:[],expense:[]}}}
function stateBlank(){return {v:1,draft:fresh(),history:[]}}
const safeStr=(s,lim)=>typeof s==='string'?s.slice(0,lim):'';
function validateRound(r){
 if(!r||typeof r!=='object'||!r.rows||typeof r.id!=='string'||!r.id||!groups.every(g=>Array.isArray(r.rows[g])&&r.rows[g].length<=maxRows))throw Error('รูปแบบรอบไม่ถูกต้อง');
 const d={id:safeStr(r.id,100),percent:percent(r.percent)};
 for(const k of keys)d[k]=safeStr(r[k],k==='address'||k==='note'?300:100);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))d.date=today();
 d.hide={};for(const k of ["pct","split","refund","pay"])d.hide[k]=!!r.hide?.[k];
 d.rows={};
 for(const g of groups)d.rows[g]=r.rows[g].map(x=>{if(!x||typeof x!=='object')throw Error('ข้อมูลรายการไม่ถูกต้อง');return {id:uid(),label:safeStr(x.label,120),amount:safeStr(String(x.amount??''),30),qty:safeStr(String(x.qty??''),30),unit:safeStr(String(x.unit??''),30),hidden:!!x.hidden,byQty:!!x.byQty,reimburse:g!=='sales'&&!!x.reimburse}});
 return d;
}
function validateState(x){if(!x||x.v!==1||!Array.isArray(x.history)||x.history.length>maxRecords)throw Error('รูปแบบข้อมูลสำรองไม่ถูกต้อง');const h=x.history.map(validateRound);if(new Set(h.map(r=>r.id)).size!==h.length)throw Error('รหัสบิลซ้ำในไฟล์');return {v:1,draft:validateRound(x.draft),history:h}}
let state=stateBlank(),storageError=false,initialBad=false;
try{const saved=localStorage.getItem(key);if(saved)state=validateState(JSON.parse(saved))}catch(e){storageError=true;initialBad=true}
function notify(msg,err=false){$('status').textContent=msg;$('status').classList.toggle('error',err)}
function persist(message='บันทึกร่างในเครื่องแล้ว'){
 if(initialBad){notify('ไฟล์ข้อมูลเดิมอ่านไม่ได้ กรุณากู้คืนจากไฟล์สำรองก่อนบันทึกเพื่อไม่เขียนทับข้อมูลเดิม',true);return false;}
 try{localStorage.setItem(key,JSON.stringify(state));storageError=false;notify(message);return true}
 catch(e){storageError=true;notify('บันทึกในเครื่องไม่สำเร็จ กรุณาส่งออกไฟล์สำรองก่อนปิดแอป',true);return false;}
}
let screen='overview';
function go(s){screen=s;document.querySelectorAll('.screen').forEach(el=>el.hidden=el.id!=='screen-'+s);document.querySelectorAll('.bottom button').forEach(b=>b.classList.toggle('active',b.dataset.go===s));if(s==='entry')renderRows();if(s==='history')renderHistory();if(s==='bill')fillFields();window.scrollTo({top:0,behavior:'instant'})}
function update(){
 const c=calculate(state.draft);
 $('profit').innerHTML=esc(fmt(c.profit))+' <small>฿</small>';
 $('buyTotal').textContent=fmt(c.buy);$('saleNet').textContent=fmt(c.netSales);
 $('percentNumber').value=c.pct;$('percentRange').value=c.pct;
 $('ourLabel').textContent='ส่วนของเรา '+c.pct+'%';$('theirLabel').textContent='อีกฝ่าย '+Number((100-c.pct).toFixed(1))+'%';
 $('splitExample').textContent=(c.profit<0?'ขาดทุน':'กำไร')+'สุทธิ '+fmt(Math.abs(c.profit))+' บาท × '+c.pct+'% = คุณ'+(c.profit<0?'รับขาดทุน ':'ได้ ')+fmt(Math.abs(c.own))+' บาท';
 $('ourShare').textContent=fmt(c.own);$('theirShare').textContent=fmt(c.other);
 $('buyCount').textContent=state.draft.rows.buy.length+' รายการ';$('buySummary').textContent=fmt(c.buy);$('salesSummary').textContent=fmt(c.sales);$('deductSummary').textContent=fmt(c.deduct);$('expenseSummary').textContent=fmt(c.expense);$('payoutTotal').textContent=fmt(c.payout);
 $('payoutExplain').textContent=fmt(c.reimburse)+' (เงินที่เลือกจ่ายคืน) + '+fmt(c.own)+' (ส่วนแบ่งเรา)';$('roundTitle').textContent=state.draft.billNo?'รอบ '+state.draft.billNo:'รอบยังไม่ระบุเลขที่';$('headDate').textContent=state.draft.date||'';
}
function changed(){persist();update()}
function rowHTML(g,r,i){
 const re=g!=='sales'?'<label class="refund"><input type="checkbox" data-f="reimburse" '+(r.reimburse?'checked':'')+'> จ่ายคืนเรา</label>':'';
 return '<div class="entry-row" data-id="'+esc(r.id)+'" data-group="'+g+'">'+(g==='sales'?saleSelect(false,r.label):'')+'<div class="modes"><button data-mode="flat" aria-pressed="'+(!r.byQty)+'">ยอดเดียว</button><button data-mode="qty" aria-pressed="'+r.byQty+'">จำนวน × ราคา</button></div><div class="entry-main"><input class="field" type="text" maxlength="120" data-f="label" aria-label="ชื่อรายการ '+(i+1)+'" placeholder="'+defaultLabels[g]+' '+(i+1)+'" value="'+esc(r.label)+'"><input class="field amount" inputmode="decimal" type="text" data-f="amount" aria-label="จำนวนเงิน" placeholder="ยอดบาท" value="'+esc(r.byQty?fmt(amount(r)):r.amount)+'" '+(r.byQty?'readonly':'')+'><button class="iconbtn remove" data-remove aria-label="ลบรายการ">×</button></div><div class="entry-detail">'+re+'</div><div class="qty-grid" '+(!r.byQty?'hidden':'')+'><label>จำนวน (เช่น กก.)<input inputmode="decimal" type="text" data-f="qty" placeholder="0" value="'+esc(r.qty)+'"></label><label>ราคาต่อหน่วย<input inputmode="decimal" type="text" data-f="unit" placeholder="0.00" value="'+esc(r.unit)+'"></label></div></div>';
}
function saleOptions(){
 return '<option value="">เลือกสินค้าจากยอดซื้อ</option>'+state.draft.rows.buy.map((b,i)=>
 '<option value="'+i+'">'+esc(b.label.trim()||'รายการซื้อ '+(i+1))+(b.byQty?' · '+esc(b.qty)+' หน่วย':'')+'</option>').join('');
}
function saleSelect(newRow,label){
 return '<select class="salePick" aria-label="'+(newRow?'เพิ่มยอดขายจากยอดซื้อ':'เลือกสินค้าสำหรับแถวนี้')+'">'+saleOptions().replace('เลือกสินค้าจากยอดซื้อ',()=>label?'เปลี่ยนสินค้า · '+esc(label):'เลือกสินค้าจากยอดซื้อ')+'</select>';
}
$('entryGroups').addEventListener('change',e=>{
 if(!e.target.matches('.salePick')||e.target.value==='')return;
 const i=Number(e.target.value),b=state.draft.rows.buy[i],info=locate(e.target);
 const sales=state.draft.rows.sales;
 const r=info?info.r:{id:uid(),reimburse:false};
 r.label=b.label.trim()||'รายการซื้อ '+(i+1);
 if(!r.amount&&!r.unit)Object.assign(r,{byQty:b.byQty,qty:b.byQty?b.qty:'',unit:'',amount:''});
 if(!info)sales.push(r);
 renderRows();changed();
 const row=document.querySelectorAll('#group-sales .entry-row')[sales.indexOf(r)];
 row.querySelector(r.byQty?'[data-f=unit]':'[data-f=amount]').focus();
});
function purchaseChoices(){
 const buys=state.draft.rows.buy;
 return buys.length?buys.map((r,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(r.label.trim()||'รายการซื้อ '+(i+1))+(r.byQty?' · จำนวน '+esc(r.qty):'')+'</label>').join(''):'<p class="hint">เพิ่มรายการซื้อในรอบนี้ก่อน</p>';
}
function picker(){
 return (state.draft.rows.sales.length?'':saleSelect(true))+'<details class="choices"  id="fromBuy"><summary>เลือกหลายรายการพร้อมกัน</summary><p class="hint">เลือกได้หลายรายการ ใส่ราคาขายเองหลังเพิ่ม</p><div id="buyOptions">'+purchaseChoices()+'</div><button class="secondary block" id="copyBuy">เพิ่มในยอดขาย</button></details>';
}
function addPurchases(){
 const sales=state.draft.rows.sales, start=sales.length;
 for(const box of document.querySelectorAll('#buyOptions input:checked')){
  const i=Number(box.value), b=state.draft.rows.buy[i];
  sales.push({id:uid(),label:b.label.trim()||'รายการซื้อ '+(i+1),amount:'',qty:b.byQty?b.qty:'',unit:'',byQty:b.byQty,reimburse:false});
 }
 if(start===sales.length)return notify('เลือกรายการซื้อก่อน',true);
 renderRows();changed();
 document.querySelectorAll('#group-sales .entry-row')[start].querySelector('[data-f=amount]:not([readonly]),[data-f=unit]').focus();
}
const hideLabels={pct:'เปอร์เซ็นต์ที่แบ่งกัน',split:'ยอดส่วนแบ่งทั้งสองฝ่ายและเปอร์เซ็นต์',refund:'เครื่องหมายและยอดรวมเงินสำรองจ่าย',pay:'ยอดจ่ายคืนท้ายบิลและจำนวนเงินตัวอักษร'};
function visibility(){
 const d=state.draft;
 $('hideOptions').innerHTML=Object.entries(hideLabels).map(([k,v])=>'<label><input type="checkbox" data-hide="'+k+'" '+(d.hide?.[k]?'checked':'')+'>'+v+'</label>').join('')+
 groups.map(g=>d.rows[g].length?'<details><summary>'+names[g]+' · '+d.rows[g].length+' รายการ</summary>'+d.rows[g].map((r,i)=>'<label><input type="checkbox" data-kind="'+g+'" value="'+i+'" '+(r.hidden?'checked':'')+'>'+esc(r.label||defaultLabels[g]+' '+(i+1))+' · '+fmt(amount(r))+'</label>').join('')+'</details>':'').join('');
}
$('hideOptions').onchange=e=>{
 const box=e.target,d=state.draft;
 if(box.dataset.hide)(d.hide??={})[box.dataset.hide]=box.checked;
 else d.rows[box.dataset.kind][box.value].hidden=box.checked;
 changed();
};
function renderRows(){
 $('entryGroups').innerHTML=groups.map(g=>'<article class="card entry-card" id="group-'+g+'"><div class="entry-head"><h3>'+names[g]+'</h3><button class="add" data-add="'+g+'">+ เพิ่มรายการ</button></div>'+(g==='sales'?picker():'')+'<div class="group-list">'+(state.draft.rows[g].length?state.draft.rows[g].map((r,i)=>rowHTML(g,r,i)).join(''):'<p class="entry-empty">ยังไม่มีรายการ กดเพิ่มรายการเพื่อเริ่มต้น</p>')+'</div><div class="row hint"><span>รวม'+names[g]+'</span><strong id="subtotal-'+g+'">'+fmt(state.draft.rows[g].reduce((s,r)=>s+amount(r),0))+'</strong></div></article>').join('');
}
function locate(el){const row=el.closest('.entry-row');if(!row)return null;const g=row.dataset.group;const index=state.draft.rows[g].findIndex(r=>r.id===row.dataset.id);return index<0?null:{row,g,index,r:state.draft.rows[g][index]}}
function rowSubtotal(g){const v=$('subtotal-'+g);if(v)v.textContent=fmt(state.draft.rows[g].reduce((s,r)=>s+amount(r),0))}
$('entryGroups').addEventListener('input',e=>{
 const info=locate(e.target);const f=e.target.dataset.f;if(!info||!f)return;
 if(f==='amount'&&!info.r.byQty){info.r.qty='';info.r.unit=''}
 info.r[f]=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(info.r.byQty&&(f==='qty'||f==='unit'))info.row.querySelector('[data-f="amount"]').value=fmt(amount(info.r));
 if(info.g==='buy'){
 if(f==='label'||f==='qty')for(const select of document.querySelectorAll('.salePick'))select.innerHTML=saleOptions();
 const selected=[...document.querySelectorAll('#buyOptions :checked')].map(b=>b.value);
 $('buyOptions').innerHTML=purchaseChoices();
 for(const b of $('buyOptions').querySelectorAll('input'))b.checked=selected.includes(b.value);
 }
 rowSubtotal(info.g);changed()
});
$('entryGroups').addEventListener('click',e=>{
 if(e.target.id==='copyBuy')return addPurchases();
 const add=e.target.closest('[data-add]');if(add){const g=add.dataset.add;state.draft.rows[g].push({id:uid(),label:'',amount:'',qty:'',unit:'',byQty:false,reimburse:false});renderRows();changed();const last=document.querySelector('#group-'+g+' .entry-row:last-of-type [data-f="label"]');if(g==='sales')last?.closest('.entry-row').querySelector('.salePick').focus();else last?.focus();return}
 const info=locate(e.target);if(!info)return;
 if(e.target.closest('[data-remove]')){state.draft.rows[info.g].splice(info.index,1);renderRows();changed()}
 else if(e.target.closest('[data-mode]')){const r=info.r;
 if(r.byQty===(e.target.dataset.mode==='qty'))return;
 if(r.byQty){r.amount=(amount(r)/100).toFixed(2);r.byQty=false}else{r.qty=r.qty||'1';r.unit=r.unit||r.amount;r.byQty=true}renderRows();changed()}
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){go(b.dataset.go);return}const g=e.target.closest('[data-group]');if(g&&!g.classList.contains('entry-row')&&g.classList.contains('summary-row')){go('entry');$('group-'+g.dataset.group)?.scrollIntoView({block:'start',behavior:'smooth'})}});
$('percentRange').addEventListener('input',e=>{state.draft.percent=percent(e.target.value);changed()});
$('percentNumber').addEventListener('change',e=>{state.draft.percent=percent(e.target.value);changed()});
function fillFields(){visibility();for(const k of keys)$(k).value=state.draft[k]||''}
$('billFields').addEventListener('input',e=>{if(keys.includes(e.target.id)){state.draft[e.target.id]=e.target.value;changed()}});
$('openBill').onclick=()=>go('bill');
function hasRows(){return groups.some(g=>state.draft.rows[g].some(r=>amount(r)!==0||r.label.trim()))}
function inputValid(){if(!state.draft.date){go('bill');notify('กรุณากรอกวันที่',true);return false}if(!hasRows()){notify('กรุณาเพิ่มรายการอย่างน้อย 1 รายการ',true);go('entry');return false}for(const g of groups)for(const r of state.draft.rows[g]){let vals=r.byQty?[r.qty,r.unit]:[r.amount];if(vals.some(v=>String(v).trim()&&( !/^\d+(\.\d+)?$/.test(String(v).replace(/,/g,'').trim()) || Number(String(v).replace(/,/g,''))<0 || !Number.isFinite(Number(String(v).replace(/,/g,'')))))){notify('จำนวนเงินหรือจำนวนสินค้าไม่ถูกต้อง กรุณาตรวจสอบ',true);go('entry');return false}}return true;}
function saveRound(){if(!inputValid())return false;const old=copy(state.history);const i=state.history.findIndex(r=>r.id===state.draft.id);if(i<0)state.history.push(copy(state.draft));else state.history[i]=copy(state.draft);if(!persist('บันทึกรอบในประวัติแล้ว')){state.history=old;return false}return true;}
$('saveRound').onclick=()=>{if(saveRound())go('history')};
$('saveRoundBill').onclick=()=>{if(saveRound())notify('บันทึกบิลในประวัติแล้ว')};
function newRound(){if(hasRows()){
 const prior=state.history.find(r=>r.id===state.draft.id);
 // Row ids can differ after re-open; compare payload sans row ids.
 const fingerprint=r=>JSON.stringify({...r,rows:Object.fromEntries(groups.map(g=>[g,r.rows[g].map(({id,...rest})=>rest)]))});
 if(!prior||fingerprint(prior)!==fingerprint(state.draft)){if(!confirm('รอบนี้ยังมีการเปลี่ยนแปลงที่ไม่ได้บันทึกในประวัติ ต้องการบันทึกรอบนี้ก่อนเริ่มรอบใหม่หรือไม่?'))return;if(!saveRound())return}
 }state.draft=fresh(state.history,state.draft.percent);persist('เริ่มรอบใหม่แล้ว');fillFields();update();go('entry');}
$('newRound').onclick=newRound;$('newRoundHistory').onclick=newRound;
function report(month){
 const totals={income:0,out:0}, months=new Map();
 for(const bill of state.history){
  const key=bill.date.slice(0,7), c=calculate(bill);
  if(!months.has(key))months.set(key,{income:0,out:0});
  for(const t of [totals,months.get(key)]){
   t.income+=c.sales;
   t.out+=c.buy+c.deduct+c.expense;
  }
 }
 const period=new Intl.DateTimeFormat('th-TH',{month:'long',year:'numeric'});
 function card(title,t,all=false){
  const metric=(label,k)=>{
   const pct=totals[k]?100*t[k]/totals[k]:0;
   return '<div><span>'+label+'</span><b>'+fmt(t[k])+'</b>'+
    (all?'':'<progress max="100" value="'+pct+'"></progress><small>'+(totals[k]?pct.toFixed(1)+'% ของ'+label+'ทั้งหมด':'—')+'</small>')+'</div>';
  };
  return '<article class="flow '+(all?'overall':'')+'"><strong>'+esc(title)+'</strong><div class="pair">'+metric('รายรับ','income')+metric('รายจ่าย','out')+'</div><div class="row"><span>สุทธิ</span><b>'+fmt(t.income-t.out)+'</b></div></article>';
 }
 const keys=month?[month]:[...months.keys()].sort().reverse();
 const peak=Math.max(1,...Array.from(months.values(),t=>Math.max(t.income,t.out)));
 function bars(k){
  const t=months.get(k)||{income:0,out:0};
  const date=new Date(k+'-01T00:00:00');
  const title=isNaN(date)?'ไม่ระบุเดือน':period.format(date);
  const bar=(label,value,cls)=>'<div class="barline '+cls+'"><span>'+label+'</span><div><i style="width:'+100*value/peak+'%"></i></div><b>'+fmt(value)+'</b></div>';
  return '<button class="barMonth" data-period="'+esc(k)+'"><div class="row"><strong>'+esc(title)+'</strong><span>สุทธิ '+fmt(t.income-t.out)+' ›</span></div>'+bar('รายรับ',t.income,'inflow')+bar('รายจ่าย',t.out,'outflow')+'</button>';
 }
 const chart='<article class="flow"><strong>รายรับเทียบรายจ่าย · บาท</strong><div class="hint">'+
 (keys.length?(month?'กดทั้งหมดเพื่อเทียบเดือนอื่น':'แตะเดือนเพื่อดูเฉพาะบิลเดือนนั้น'):'บันทึกรอบแรกเพื่อเริ่มดูกราฟ')+
 '</div><div class="barlist">'+keys.map(bars).join('')+'</div></article>';
 $('report').innerHTML=card('รวมทุกเดือน · บาท',totals,true)+chart+keys.map(k=>{
  const date=new Date(k+'-01T00:00:00');
  return card(isNaN(date)?'ไม่ระบุเดือน':period.format(date),months.get(k)||{income:0,out:0});
 }).join('');
}
$('report').onclick=e=>{
 const button=e.target.closest('[data-period]');
 if(button){$('historyMonth').value=button.dataset.period;renderHistory()}
};
function renderHistory(){const month=$('historyMonth').value;report(month);let h=state.history.filter(x=>!month||x.date.startsWith(month)).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.billNo.localeCompare(a.billNo));const c=h.map(calculate);$('historyProfit').textContent=fmt(c.reduce((s,x)=>s+x.profit,0));$('historyShare').textContent=fmt(c.reduce((s,x)=>s+x.own,0));$('historyCount').textContent=h.length;
 $('historyList').innerHTML=h.length?h.map((r,i)=>'<article class="history-card" data-history="'+esc(r.id)+'"><div class="row"><div><b>'+esc(r.billNo||'ไม่ระบุเลขที่')+'</b><div class="desc">'+esc(r.date)+' · '+esc(r.recipient||'ไม่ระบุผู้รับบิล')+'</div></div><div class="profit">'+fmt(c[i].profit)+'</div></div><div class="desc">ส่วนของเรา '+c[i].pct+'% = '+fmt(c[i].own)+' · จ่ายคืน '+fmt(c[i].payout)+'</div><div class="actions"><button class="secondary" data-edit>เปิด / แก้ไข</button><button class="secondary" data-print>ดูบิล</button><button class="secondary danger" data-delete>ลบ</button></div></article>').join(''):'<article class="card hint">ยังไม่มีบิลในช่วงนี้ เมื่อบันทึกรอบแล้วจะปรากฏที่นี่</article>';
}
$('historyMonth').onchange=renderHistory;$('clearFilter').onclick=()=>{$('historyMonth').value='';renderHistory()};
$('historyList').addEventListener('click',async e=>{const wrap=e.target.closest('[data-history]');if(!wrap)return;const r=state.history.find(x=>x.id===wrap.dataset.history);if(!r)return;
 if(e.target.closest('[data-edit]')){if(hasRows()&&state.draft.id!==r.id){const p=state.history.find(x=>x.id===state.draft.id);if(!p){if(!confirm('บันทึกร่างปัจจุบันในประวัติก่อนเปิดบิลนี้หรือไม่?')||!saveRound())return}else {const strip=x=>JSON.stringify({...x,rows:Object.fromEntries(groups.map(g=>[g,x.rows[g].map(({id,...a})=>a)]))});if(strip(p)!==strip(state.draft)&&(!confirm('บันทึกการเปลี่ยนแปลงร่างปัจจุบันก่อนเปิดบิลนี้หรือไม่?')||!saveRound()))return}}
 state.draft=copy(r);changed();fillFields();go('overview')
 }else if(e.target.closest('[data-delete]')){if(confirm('ลบบิลนี้ออกจากประวัติ? การลบไม่สามารถยกเลิกได้')){const old=state.history;state.history=state.history.filter(x=>x.id!==r.id);if(!persist('ลบบิลจากประวัติแล้ว'))state.history=old;renderHistory()}}
 else if(e.target.closest('[data-print]')){await showBill(r)}
});
// Bill rendering: fixed A4-proportioned 1240 x 1754 canvas. Wrap and paginate without clipping.
const BC='#244A83', BD='#193D78', BL='#EAF0FA', BI='#203957', BW='#FFFFFF', BM='#60728B';
const PW=1240,PH=1754,L=62,R=1178,cols=[L,144,708,836,995,R],rowH=46,headerY=455,bottom=1430;
const groupRow=text=>({kind:'group',text});
const plain=(label,v,qty='',unit='',num='')=>({kind:'normal',label,amt:fmt(v),qty,unit,num});
const sub=(label,v)=>({kind:'subtotal',label,amt:fmt(v),qty:'',unit:'',num:''});
function billRows(d){const c=calculate(d);const h=d.hide||{},r=[];function actual(g,n){
 let masked=0,count=0;
 d.rows[g].forEach((a,i)=>{if(a.hidden){masked+=amount(a)*n;count++;return}const label=(a.label.trim()||defaultLabels[g]+' '+(i+1))+(a.reimburse&&!h.refund?' [จ่ายคืน]':'');r.push(plain(label,amount(a)*n,a.byQty?a.qty:'',a.byQty?Number(String(a.unit).replace(/,/g,'')||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'',String(i+1)))});
 if(count)r.push(plain(names[g]+' (รวมรายการที่ซ่อน)',masked));
 }
 r.push(groupRow('1. ยอดซื้อ / PURCHASES'));actual('buy',1);r.push(sub('รวมยอดซื้อ',c.buy));
 r.push(groupRow('2. ยอดขาย / SALES'));actual('sales',1);r.push(sub('ยอดขายก่อนหัก',c.sales));actual('deduct',-1);r.push(sub('ยอดขายสุทธิ',c.netSales));
 r.push(groupRow('3. กำไรและค่าใช้จ่าย / PROFIT & EXPENSES'));r.push(plain('กำไรก่อนหักค่าใช้จ่าย',c.gross));actual('expense',-1);r.push(sub('กำไรสุทธิ',c.profit));
 if(!h.split)r.push(plain('ส่วนของเรา'+(h.pct?'':' '+c.pct+'%'),c.own),plain('ส่วนอีกฝ่าย'+(h.pct?'':' '+Number((100-c.pct).toFixed(1))+'%'),c.other));
 if(!h.refund)r.push(plain('รวมรายการที่เลือกจ่ายคืน',c.reimburse));
 return r;
}
function setFont(ctx,size=25,bold=false){ctx.font=(bold?'700 ':'400 ')+size+'px Bill, sans-serif';ctx.textBaseline='middle';}
function textFit(ctx,txt,x,y,w,size=24,bold=false,color=BI,align='left'){const s=String(txt??'');ctx.textAlign=align;ctx.fillStyle=color;setFont(ctx,size,bold);while(ctx.measureText(s).width>w&&size>12){size-=1;setFont(ctx,size,bold)}ctx.fillText(s,x,y,w)}
function wrapText(ctx,s,max,size=24,bold=false){setFont(ctx,size,bold);s=String(s??'');if(!s)return [''];const segs=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('th',{granularity:'grapheme'}).segment(s),x=>x.segment):Array.from(s);const lines=[];let cur='';for(const ch of segs){if(ch==='\n'){lines.push(cur);cur='';continue}if(cur&&ctx.measureText(cur+ch).width>max){lines.push(cur);cur=ch}else cur+=ch}if(cur||!lines.length)lines.push(cur);return lines}
function rect(ctx,x,y,w,h,fill,stroke=BC,width=2){if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h)}}
function line(ctx,x,y,x2,y2,col=BC,w=2){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}
function drawHead(ctx,d,page,pages){rect(ctx,0,0,PW,PH,BW,null);rect(ctx,L,60,R-L,1634,null,BC,3);line(ctx,L+286,60,L+286,197);line(ctx,L,128,L+286,128);
 textFit(ctx,'เล่มที่ / BOOK NO.',L+16,84,245,22,true,BC);textFit(ctx,d.bookNo,L+16,109,245,24);
 textFit(ctx,'เลขที่ / BILL NO.',L+16,151,245,22,true,BC);textFit(ctx,d.billNo,L+16,178,245,24,true);
 textFit(ctx,'เหียหลำ',(L+286+R)/2,107,785,53,true,BD,'center');textFit(ctx,'เอกสารสรุปบัญชีซื้อขาย',(L+286+R)/2,162,785,25,false,BM,'center');
 rect(ctx,L,197,R-L,86,BD,null);textFit(ctx,'บิลสรุปยอดซื้อ–ขาย',PW/2,227,1070,39,true,BW,'center');textFit(ctx,'TRADE SETTLEMENT BILL',PW/2,266,1070,22,true,BW,'center');
 const date=d.date?d.date.split('-').reverse().join('/'):'';
 const fields=[['ชื่อผู้รับบิล / NAME',d.recipient,300,287,792],['วันที่ / DATE',date,300,947,1156],['ที่อยู่ / ADDRESS',d.address,350,287,1156],['หมายเหตุ / NOTE',d.note,400,287,1156]];
 for(const [lab,value,y,x1,x2] of fields){const lx=lab.startsWith('วันที่')?804:L+17;textFit(ctx,lab,lx,y,lab.startsWith('วันที่')?143:212,23,true,BC);textFit(ctx,value,x1+4,y,x2-x1-8,23);line(ctx,x1,y+18,x2,y+18)}
 if(pages>1)textFit(ctx,'หน้า '+page+' / '+pages,R-18,440,180,18,true,BM,'right');
 const hy=headerY;rect(ctx,L,hy,R-L,rowH,BL);for(const x of cols.slice(1,-1))line(ctx,x,hy,x,hy+rowH);
 ['ลำดับ','รายการ / DESCRIPTION','จำนวน','หน่วยละ','จำนวนเงิน (บาท)'].forEach((s,i)=>textFit(ctx,s,(cols[i]+cols[i+1])/2,hy+rowH/2,cols[i+1]-cols[i]-10,22,true,BD,'center'));
}
function drawRow(ctx,r,y,lines){const h=Math.max(rowH,lines.length*32+14);rect(ctx,L,y,R-L,h,r.kind==='group'?BL:r.kind==='subtotal'?'#F6F8FC':BW);
 if(r.kind==='group'){textFit(ctx,r.text,L+14,y+h/2,R-L-28,25,true,BC);return h}
 for(const x of cols.slice(1,-1))line(ctx,x,y,x,y+h);const bold=r.kind==='subtotal';textFit(ctx,r.num||'',(cols[0]+cols[1])/2,y+h/2,cols[1]-cols[0]-10,23,bold,BI,'center');
 lines.forEach((s,i)=>textFit(ctx,s,cols[1]+12,y+17+32*i,cols[2]-cols[1]-24,24,bold));
 textFit(ctx,r.qty||'',(cols[2]+cols[3])/2,y+h/2,cols[3]-cols[2]-10,23,bold,BI,'center');textFit(ctx,r.unit||'',cols[4]-10,y+h/2,cols[4]-cols[3]-20,23,bold,BI,'right');textFit(ctx,r.amt||'',R-11,y+h/2,R-cols[4]-22,24,bold,BI,'right');return h;
}
function drawFoot(ctx,d,c,y,last){if(last){if(!d.hide?.pay){rect(ctx,L,y,R-L,57,BL);textFit(ctx,d.hide?.split||d.hide?.refund?'ยอดจ่ายคืนเรา':'ยอดจ่ายคืนเรา (เงินที่เลือกจ่ายคืน + ส่วนแบ่งเรา)',L+14,y+28,760,26,true,BC);textFit(ctx,fmt(c.payout),R-15,y+28,300,34,true,BD,'right');y+=57;rect(ctx,L,y,R-L,52,BW);textFit(ctx,'จำนวนเงินตัวอักษร: '+thaiAmount(c.payout),L+15,y+26,R-L-30,24,true);y+=67;}
 const sign=[['ผู้จัดทำ / PREPARED BY',d.prepared],['ผู้ตรวจสอบ / CHECKED BY',d.checked],['ผู้รับเงิน / COLLECTOR',d.collector]];
 for(let i=0;i<3;i++){const sx=L+18+i*366,end=sx+334;textFit(ctx,sign[i][0],sx,y+10,334,20,true,BC);textFit(ctx,sign[i][1],sx+167,y+48,325,23,false,BI,'center');line(ctx,sx,y+64,end,y+64)}
 textFit(ctx,'เอกสารสรุปภายใน • ไม่ใช่ใบกำกับภาษีหรือหลักฐานการรับเงิน',L+18,1671,R-L-35,20,false,BM);
 }else {rect(ctx,L,y,R-L,53,BL);textFit(ctx,'มีรายการต่อในหน้าถัดไป',PW/2,y+26,1000,25,true,BD,'center')}}
async function canvases(d){await Promise.all([document.fonts.load('24px Bill','เหียหลำ 012345'),document.fonts.load('700 24px Bill','เหียหลำ 012345')]);await document.fonts.ready;
 const measure=document.createElement('canvas').getContext('2d'),rows=billRows(d),pages=[];let page=[],y=headerY+rowH;
 const getLines=r=>r.kind==='group'?['']:wrapText(measure,r.label,cols[2]-cols[1]-24,24,r.kind==='subtotal');
 for(let i=0;i<rows.length;i++){const r=rows[i],ls=getLines(r),h=Math.max(rowH,ls.length*32+14),next=rows[i+1];const nxtHeight=r.kind==='group'&&next?Math.max(rowH,getLines(next).length*32+14):0; if(page.length&&(y+h+nxtHeight>bottom)){pages.push(page);page=[];y=headerY+rowH;}page.push({r,ls});y+=h;}pages.push(page);
 const c=calculate(d);return pages.map((p,i)=>{const ca=document.createElement('canvas');ca.width=PW;ca.height=PH;const ctx=ca.getContext('2d');drawHead(ctx,d,i+1,pages.length);let yy=headerY+rowH;for(const a of p)yy+=drawRow(ctx,a.r,yy,a.ls);drawFoot(ctx,d,c,yy,i===pages.length-1);return ca;});
}
let previewDraft=null,previewPages=[];
async function showBill(d){try{previewDraft=copy(d);previewPages=await canvases(previewDraft);const root=$('billPages');root.replaceChildren(...previewPages);$('billDialog').showModal();}catch(err){notify('สร้างตัวอย่างบิลไม่สำเร็จ: '+err.message,true);}}
$('closeBill').onclick=()=> $('billDialog').close();
$('previewBill').onclick=()=>{if(inputValid())showBill(state.draft)};
function blobCanvas(c,type='image/png',q){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('สร้างรูปไม่สำเร็จ')),type,q))}
function pdfBlob(pages){
 // A4 page dimensions exactly in PDF points, JPEG image per page, xref byte offsets.
 const enc=new TextEncoder(),parts=[],offsets=[0],add=s=>{const b=typeof s==='string'?enc.encode(s):s;parts.push(b);size+=b.length},obj=(id,data)=>{offsets[id]=size;add(id+' 0 obj\n');if(Array.isArray(data))data.forEach(add);else add(data);add('\nendobj\n')};let size=0;
 add('%PDF-1.4\n% HiaLam\n');const ids=pages.map((_,i)=>3+3*i);obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+ids.map(x=>x+' 0 R').join(' ')+'] >>');
 pages.forEach((ca,i)=>{const page=3+3*i,img=page+1,content=page+2;const bytes=Uint8Array.from(atob(ca.toDataURL('image/jpeg',.96).split(',')[1]),ch=>ch.charCodeAt(0));const stream='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
 obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+img+' 0 R >> >> /Contents '+content+' 0 R >>');
 obj(img,['<< /Type /XObject /Subtype /Image /Width '+ca.width+' /Height '+ca.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
 obj(content,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream');});
 const start=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
}
function filename(d){return 'HiaLam-'+(d.billNo||d.date||'bill').replace(/[^a-z0-9ก-๙-]/gi,'_')}
async function downloadOrShare(files){
 if(navigator.canShare&&navigator.share&&navigator.canShare({files})){try{await navigator.share({files,title:'เหียหลำ'});return 'แชร์ไฟล์แล้ว'}catch(e){if(e.name==='AbortError')return 'ยกเลิกการแชร์'}}
 for(const f of files){const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
 return 'สร้างไฟล์แล้ว';
}
async function doExport(format,d,ps){const btns=['exportPDF','exportPNG','dialogPDF','dialogPNG'].map($);btns.forEach(b=>b.disabled=true);try{const p=ps&&ps.length?ps:await canvases(d);let files=[];if(format==='pdf')files=[new File([pdfBlob(p)],filename(d)+'.pdf',{type:'application/pdf'})];else {for(let i=0;i<p.length;i++)files.push(new File([await blobCanvas(p[i])],filename(d)+(p.length>1?'-'+(i+1):'')+'.png',{type:'image/png'}))}
 const m=await downloadOrShare(files);notify(m+(p.length>1?' ('+p.length+' หน้า)':''));}catch(e){notify('ส่งออกบิลไม่สำเร็จ: '+e.message,true)}finally{btns.forEach(b=>b.disabled=false)}}
$('dialogPDF').onclick=()=>doExport('pdf',previewDraft,previewPages);$('dialogPNG').onclick=()=>doExport('png',previewDraft,previewPages);
$('exportPDF').onclick=()=>{if(inputValid())doExport('pdf',copy(state.draft))};$('exportPNG').onclick=()=>{if(inputValid())doExport('png',copy(state.draft))};
// encrypted backup, local only
const bytesFromB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function b64(arr){let s='';for(let i=0;i<arr.length;i+=8192)s+=String.fromCharCode(...arr.subarray(i,i+8192));return btoa(s)}
async function makeKey(pass,salt){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
$('backup').onclick=async()=>{const pass=$('backupPass').value;if(pass.length<8){notify('ตั้งรหัสผ่านสำรองอย่างน้อย 8 ตัว',true);return}try{const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await makeKey(pass,salt),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(state)));const data=JSON.stringify({type:'hia-lam-backup',version:1,salt:b64(salt),iv:b64(iv),cipher:b64(new Uint8Array(cipher))});const m=await downloadOrShare([new File([data],'HiaLam-backup-'+today()+'.json',{type:'application/json'})]);notify(m);$('backupPass').value=''}catch(e){notify('สำรองไม่สำเร็จ: '+e.message,true)}};
$('restore').onclick=async()=>{const f=$('restoreFile').files[0],pass=$('restorePass').value;if(!f||!pass){notify('เลือกไฟล์และกรอกรหัสผ่านก่อน',true);return}if(f.size>20*1024*1024){notify('ไฟล์สำรองมีขนาดใหญ่เกินไป',true);return}
 try{const data=JSON.parse(await f.text());if(data.type!=='hia-lam-backup'||data.version!==1)throw Error('ไม่ใช่ไฟล์สำรองเหียหลำ');const salt=bytesFromB64(data.salt),iv=bytesFromB64(data.iv);if(salt.length!==16||iv.length!==12)throw Error('ไฟล์ไม่ถูกต้อง');const k=await makeKey(pass,salt),clear=await crypto.subtle.decrypt({name:'AES-GCM',iv},k,bytesFromB64(data.cipher));const incoming=validateState(JSON.parse(new TextDecoder().decode(clear)));
 if(!confirm('ไฟล์นี้มี '+incoming.history.length+' บิล ต้องการเขียนทับข้อมูลในเครื่องนี้ทั้งหมดหรือไม่? กรุณาสำรองข้อมูลเดิมก่อน'))return;
 const old=state,oldBad=initialBad;state=incoming;initialBad=false;if(!persist('กู้คืนข้อมูลสำเร็จ')){state=old;initialBad=oldBad;return}fillFields();update();$('restorePass').value='';$('restoreFile').value='';go('overview')
 }catch(e){notify('กู้คืนไม่สำเร็จ ตรวจสอบไฟล์และรหัสผ่าน ข้อมูลเดิมไม่ได้ถูกแก้ไข',true)}};
fillFields();update();if(initialBad)notify('ข้อมูลเดิมอ่านไม่ได้ กรุณากู้คืนจากไฟล์สำรองก่อนบันทึก',true);
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
})();
