const AKStorage = (() => {
  const KEYS = { stats:"ak_v6_stats", history:"ak_v6_history", shops:"ak_v6_shops", people:"ak_v6_people", categories:"ak_v6_categories", opening:"ak_v7_opening", openingIncome:"ak_v7_opening_income", openingExpense:"ak_v7_opening_expense" };
  const defaults = {
    stats:{balance:0,totalIncome:0,totalExpense:0}, history:[], shops:[], people:[],
    categories:[
      {id:"bills",name:"Bills & Utilities",urdu:"بلوں کی ادائیگی",color:"#168fc0",icon:"bills"},
      {id:"grocery",name:"Grocery / Ration",urdu:"راشن و شاپنگ",color:"#159b78",icon:"grocery"},
      {id:"travel",name:"Travel & Fuel",urdu:"سفر اور پٹرول",color:"#c38a22",icon:"travel"},
      {id:"meals",name:"Tea & Meals",urdu:"چائے اور کھانا",color:"#a45b40",icon:"meals"}
    ]
  };
  const safeNum = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  const clone = v => JSON.parse(JSON.stringify(v));
  function read(key,fallback){try{const raw=localStorage.getItem(key);return raw===null?clone(fallback):JSON.parse(raw)??clone(fallback)}catch{return clone(fallback)}}
  function write(key,value){localStorage.setItem(key,JSON.stringify(value))}
  function loadAll(){
    const oldStats=read(KEYS.stats,defaults.stats);
    const state={
      stats:{balance:safeNum(oldStats.balance),totalIncome:safeNum(oldStats.totalIncome),totalExpense:safeNum(oldStats.totalExpense)},
      history:read(KEYS.history,defaults.history),shops:read(KEYS.shops,defaults.shops),people:read(KEYS.people,defaults.people),categories:read(KEYS.categories,defaults.categories),
      openingBalance:safeNum(read(KEYS.opening,0)), openingIncome:0, openingExpense:0
    };
    state.history=Array.isArray(state.history)?state.history:[];
    state.shops=Array.isArray(state.shops)?state.shops:[];
    state.people=Array.isArray(state.people)?state.people:[];
    state.categories=Array.isArray(state.categories)?state.categories:clone(defaults.categories);
    // Upgrade older records without discarding the user's existing data.
    state.history=state.history.map((h,i)=>{
      const x={...h,id:h.id??`legacy-${i}`,date:Number(h.date)||Date.now(),amount:safeNum(h.amount),note:h.note??""};
      if(x.type==="udhaar"){
        const isShop=String(x.tag||"").toLowerCase().includes("shop");
        x.type=isShop?"shop_due":(/\(Took\)\s*$/i.test(String(x.title||""))?"person_taken":"person_given");
        x.cashDelta=0; // Legacy people-ledger entries did not change the cash balance.
        x.entityType=isShop?"shop":"person";
        const title=String(x.title||"");
        const clean=title.replace(/\s*\((?:Udhaar|Paid|Gave|Took)\)\s*$/i,"");
        const list=isShop?state.shops:state.people;
        const found=list.find(e=>e.name===clean);
        x.entityId=found?.id??null;x.entityName=clean;x.note=x.note||title;
      } else if(x.type==="expense" && String(x.tag)==="Shop"){
        x.type="shop_payment";x.cashDelta=-x.amount;x.entityType="shop";
        const clean=String(x.title||"").replace(/\s*\(Paid\)\s*$/i,"");
        const found=state.shops.find(e=>e.name===clean);x.entityId=found?.id??null;x.entityName=clean;
      }
      return x;
    });
    // Preserve balances that may have survived an older "clear history" action.
    state.shops.forEach(shop=>{
      if(shop.openingBalance===undefined){
        const movement=state.history.filter(h=>h.entityType==="shop"&&String(h.entityId)===String(shop.id)).reduce((v,h)=>v+(h.type==="shop_due"?h.amount:h.type==="shop_payment"?-h.amount:0),0);
        shop.openingBalance=safeNum(shop.balance)-movement;
      }
    });
    state.people.forEach(person=>{
      if(person.openingBalance===undefined){
        const movement=state.history.filter(h=>h.entityType==="person"&&String(h.entityId)===String(person.id)).reduce((v,h)=>v+(["person_given","person_returned"].includes(h.type)?h.amount:["person_taken","person_received"].includes(h.type)?-h.amount:0),0);
        person.openingBalance=safeNum(person.balance)-movement;
      }
    });
    if(!localStorage.getItem(KEYS.opening)){
      const net=state.history.reduce((sum,h)=>sum+safeNum(h.cashDelta??(h.type==="income"?h.amount:h.type==="expense"?-h.amount:0)),0);
      state.openingBalance=state.stats.balance-net;
    }
    const incomeInHistory=state.history.filter(h=>h.type==="income").reduce((v,h)=>v+safeNum(h.amount),0);
    const expenseInHistory=state.history.filter(h=>["expense","shop_payment","person_given","person_returned"].includes(h.type)).reduce((v,h)=>v+safeNum(h.amount),0);
    state.openingIncome=safeNum(read(KEYS.openingIncome,state.stats.totalIncome-incomeInHistory));
    state.openingExpense=safeNum(read(KEYS.openingExpense,state.stats.totalExpense-expenseInHistory));
    return state;
  }
  function saveAll(s){
    write(KEYS.stats,s.stats);write(KEYS.history,s.history);write(KEYS.shops,s.shops);write(KEYS.people,s.people);write(KEYS.categories,s.categories);write(KEYS.opening,s.openingBalance);write(KEYS.openingIncome,s.openingIncome);write(KEYS.openingExpense,s.openingExpense);
  }
  return {KEYS,defaults,safeNum,loadAll,saveAll};
})();
