/* Pure arithmetic. Monetary values are handled as integer satang; no remote services. */
(function(root){
const groups=['buy','sales','deduct','expense'];
const maxCents=999999999999; // individual line, under 10 billion baht
function cleanNumber(v){const n=Number(String(v??'').replace(/,/g,'').trim());return Number.isFinite(n)&&n>=0?n:0}
function cents(v){return Math.min(maxCents,Math.round((cleanNumber(v)+Number.EPSILON)*100))}
function amount(row){if(row.byQty){return Math.min(maxCents,Math.round(cleanNumber(row.qty)*cleanNumber(row.unit)*100+1e-7))}return cents(row.amount)}
function percent(v){return Math.min(100,Math.round(cleanNumber(v)*10)/10)}
function calculate(d){const sum=g=>(d.rows[g]||[]).reduce((n,r)=>n+amount(r),0);const buy=sum('buy'),sales=sum('sales'),deduct=sum('deduct'),expense=sum('expense'),netSales=sales-deduct,gross=netSales-buy,profit=gross-expense,pct=percent(d.percent),own=Math.round(profit*Math.round(pct*10)/1000),other=profit-own,reimburse=['buy','expense','deduct'].reduce((n,g)=>n+(d.rows[g]||[]).filter(r=>r.reimburse).reduce((s,r)=>s+amount(r),0),0);return {buy,sales,deduct,expense,netSales,gross,profit,pct,own,other,reimburse,payout:reimburse+own};}
function fmt(c){return (c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function thaiAmount(c){
 function words(n){const nums=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'], pos=['','สิบ','ร้อย','พัน','หมื่น','แสน'];
  if(n===0)return 'ศูนย์';if(n>=1e6){const a=Math.floor(n/1e6),b=n%1e6;return words(a)+'ล้าน'+(b?words(b):'')}
  const s=String(n);let out='';for(let i=0;i<s.length;i++){const v=+s[i],p=s.length-i-1;if(!v)continue;if(p===1&&v===1)out+='สิบ';else if(p===1&&v===2)out+='ยี่สิบ';else if(p===0&&v===1&&s.length>1)out+='เอ็ด';else out+=nums[v]+pos[p]}return out;}
 const n=Math.abs(c),b=Math.floor(n/100),s=n%100;return (c<0?'ลบ':'')+words(b)+'บาท'+(s?words(s)+'สตางค์':'ถ้วน');
}
const api={groups,amount,cents,percent,calculate,fmt,thaiAmount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Ledger=api;
})(typeof window!=='undefined'?window:globalThis);
