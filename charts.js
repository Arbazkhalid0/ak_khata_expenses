const AKCharts=(()=>{
 function buildDualLineSVG(history){
  const buckets=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));return{key:`${d.getFullYear()}-${d.getMonth()}`,label:d.toLocaleString("en",{month:"short"}),inc:0,exp:0}});
  const map=new Map(buckets.map(b=>[b.key,b]));
  (history||[]).forEach(h=>{const d=new Date(h.date||Date.now()),b=map.get(`${d.getFullYear()}-${d.getMonth()}`);if(!b)return;if(h.type==="income")b.inc+=Number(h.amount)||0;if(h.type==="expense"||h.type==="shop_payment"||h.type==="person_given"||h.type==="person_returned")b.exp+=Number(h.amount)||0});
  const max=Math.max(100,...buckets.flatMap(b=>[b.inc,b.exp])),W=340,H=190,p=28;
  const pts=buckets.map((b,i)=>({x:p+i*(W-2*p)/5,yi:H-p-b.inc/max*(H-2*p),ye:H-p-b.exp/max*(H-2*p),label:b.label}));
  const a=pts.map(x=>`${x.x},${x.yi}`).join(" "),e=pts.map(x=>`${x.x},${x.ye}`).join(" ");
  return `<div class="chart-legend"><span class="legend-income">● Income</span><span class="legend-expense">● Expense & payments</span></div><svg viewBox="0 0 ${W} ${H}" class="analytics-svg" role="img" aria-label="Income and expense trend"><path d="M${p} ${H-p}H${W-p}" stroke="#d8dce5"/><polyline points="${a}" fill="none" stroke="#20a77c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${e}" fill="none" stroke="#df6670" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${pts.map(x=>`<circle cx="${x.x}" cy="${x.yi}" r="3.5" fill="#20a77c"/><circle cx="${x.x}" cy="${x.ye}" r="3.5" fill="#df6670"/><text x="${x.x}" y="${H-5}" text-anchor="middle" font-size="10" fill="#7b8495">${x.label}</text>`).join("")}</svg>`;
 }
 return{buildDualLineSVG};
})();
