(() => {
"use strict";
const {safeNum,loadAll,saveAll}=AKStorage, icon=n=>AKIcons.get(n);
let state=loadAll(),activeTab="home",udhaarSubTab="shops",calcExpr="0",historyFilter="all",historySearch="",historyFrom="",historyTo="";
const $=s=>document.querySelector(s),main=$("#mainContent"),modalBackdrop=$("#modalBackdrop"),modalCard=$("#modalCard"),drawer=$("#sideDrawer"),drawerBackdrop=$("#drawerBackdrop"),toastEl=$("#toast");
const fmt=n=>`Rs. ${safeNum(n).toLocaleString("en-PK",{maximumFractionDigits:2})}`;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>`${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const dateText=d=>new Date(Number(d)||Date.now()).toLocaleDateString("en-PK",{day:"numeric",month:"short",year:"numeric"});
const cashDelta=h=>safeNum(h.cashDelta??(h.type==="income"?h.amount:h.type==="expense"||h.type==="shop_payment"||h.type==="person_given"||h.type==="person_returned"?-h.amount:h.type==="person_taken"||h.type==="person_received"?h.amount:0));
function toast(m){toastEl.textContent=m;toastEl.classList.remove("hidden");clearTimeout(toast._t);toast._t=setTimeout(()=>toastEl.classList.add("hidden"),2300)}
function persist(){recalculate();saveAll(state);render()}
function recalculate(){
 let inc=0,exp=0,net=0;
 state.history.forEach(h=>{if(h.type==="income")inc+=safeNum(h.amount);if(["expense","shop_payment","person_given","person_returned"].includes(h.type))exp+=safeNum(h.amount);net+=cashDelta(h)});
 state.stats={balance:safeNum(state.openingBalance)+net,totalIncome:safeNum(state.openingIncome)+inc,totalExpense:safeNum(state.openingExpense)+exp};
 state.shops.forEach(s=>s.balance=safeNum(s.openingBalance)+state.history.filter(h=>h.entityType==="shop"&&String(h.entityId)===String(s.id)).reduce((v,h)=>v+(h.type==="shop_due"?safeNum(h.amount):h.type==="shop_payment"?-safeNum(h.amount):0),0));
 state.people.forEach(p=>p.balance=safeNum(p.openingBalance)+state.history.filter(h=>h.entityType==="person"&&String(h.entityId)===String(p.id)).reduce((v,h)=>v+(["person_given","person_returned"].includes(h.type)?safeNum(h.amount):["person_taken","person_received"].includes(h.type)?-safeNum(h.amount):0),0));
}
function addTx(data){state.history.unshift({id:uid(),date:Date.now(),note:"",...data});persist()}
function modal(html){modalCard.innerHTML=html;modalBackdrop.classList.remove("hidden")}
function closeModal(){modalBackdrop.classList.add("hidden");modalCard.innerHTML=""}
function closeDrawer(){drawer.classList.remove("open");drawerBackdrop.classList.add("hidden")}
function empty(title,desc,button=""){return `<div class="empty-state"><div class="empty-icon">${icon("ledger")}</div><strong>${esc(title)}</strong><p>${esc(desc)}</p>${button}</div>`}
function renderHome(){
 const shopDue=state.shops.reduce((v,s)=>v+Math.max(0,safeNum(s.balance)),0);
 const peopleRec=state.people.reduce((v,p)=>v+Math.max(0,safeNum(p.balance)),0);
 const peoplePay=state.people.reduce((v,p)=>v+Math.max(0,-safeNum(p.balance)),0);
 const cats=state.categories.map(c=>`<button class="cat-card" data-cat-expense="${esc(c.id)}" type="button"><div class="cat-icon" style="background:${esc(c.color||"#d9ad4f")}18;color:${esc(c.color||"#a47720")}">${icon(c.icon||c.id)}</div><div><strong>${esc(c.name)}</strong><div class="urdu-note">${esc(c.urdu||"")}</div></div></button>`).join("");
 return `<section class="editorial-hero"><div class="hero-top"><span class="hero-label">Available Balance</span><span class="badge-pill badge-gold">${icon("wallet")} Editorial</span></div><div class="hero-balance">${fmt(state.stats.balance)}</div><div class="hero-pills"><div class="hero-pill"><span>Total Income</span><strong>${fmt(state.stats.totalIncome)}</strong></div><div class="hero-pill"><span>Total Expense</span><strong>${fmt(state.stats.totalExpense)}</strong></div></div><div class="hero-actions"><button class="btn-gold" id="heroAddIncome" type="button">＋ Add Income</button><button class="btn-ghost" id="heroAddExpense" type="button">－ Add Expense</button></div></section>
 <section class="ledger-strip"><button class="strip-card" id="openShopsTab" type="button"><div class="strip-top"><div class="cat-icon" style="background:#fff2cb;color:#986516">${icon("shop")}</div><span class="badge-pill badge-pay">${fmt(shopDue)}</span></div><strong>Shop Udhaar</strong></button><button class="strip-card" id="openPeopleTab" type="button"><div class="strip-top"><div class="cat-icon" style="background:#dcf5eb;color:#117456">${icon("people")}</div><span class="badge-pill badge-rec">+${fmt(peopleRec)}</span></div><div class="row-between"><strong>People Khata</strong><span class="badge-pill badge-pay">-${fmt(peoplePay)}</span></div></button></section>
 <div class="section-head"><span class="section-title">Expense Categories</span><button class="chip-btn" id="btnAddCategory" type="button">＋ Category</button></div><section class="cat-grid">${cats}</section>`;
}
function entityCard(e,type){
 const shop=type==="shop",bal=safeNum(e.balance),positive=shop?bal>=0:bal>=0;
 const amountLabel=shop?(bal>=0?"Payable":"Credit"):(bal>=0?"Receivable":"Payable");
 const color=shop?(positive?"badge-pay":"badge-rec"):(positive?"badge-rec":"badge-pay");
 const tx=state.history.filter(h=>h.entityType===type&&String(h.entityId)===String(e.id));
 return `<article class="list-card ${shop?"entity-shop":"entity-person"}"><div class="row-between"><div class="entity-head"><div class="cat-icon" style="background:${shop?"#fff1c9":"#dcf5eb"};color:${shop?"#936018":"#137657"}">${icon(shop?"shop":"people")}</div><div><div class="entity-name">${esc(e.name)}</div><div class="entity-meta">${esc(shop?(e.owner||"Shop ledger"):(e.phone||"Personal ledger"))}${shop&&e.phone?" • "+esc(e.phone):""}</div></div></div><span class="badge-pill ${color}">${amountLabel} ${fmt(Math.abs(bal))}</span></div><div class="entity-actions"><button class="chip-btn" data-ledger-detail="${esc(e.id)}" data-ledger-type="${type}">${icon("eye")} Details</button>${shop?`<button class="chip-btn" data-shop-due="${esc(e.id)}">＋ Udhaar</button><button class="chip-btn" data-shop-pay="${esc(e.id)}">Pay Bill</button>`:`<button class="chip-btn" data-person-give="${esc(e.id)}">Gave</button><button class="chip-btn" data-person-take="${esc(e.id)}">Took</button><button class="chip-btn" data-person-received="${esc(e.id)}">Received</button><button class="chip-btn" data-person-returned="${esc(e.id)}">Paid Back</button>`}<button class="chip-btn" data-entity-edit="${esc(e.id)}" data-entity-type="${type}">${icon("edit")} Edit</button><button class="chip-btn danger" data-entity-delete="${esc(e.id)}" data-entity-type="${type}">${icon("trash")} Remove</button></div></article>`;
}
function renderUdhaar(){
 const shop=udhaarSubTab==="shops",items=shop?state.shops:state.people;
 return `<div class="page-heading"><div><h2>Udhaar Khata</h2><div class="page-subtitle">Manage shop and personal ledgers separately</div></div><div class="cat-icon" style="background:#f6edd8;color:#98701f">${icon("ledger")}</div></div><div class="tab-row"><button class="chip-btn ${shop?"active":""}" id="subShops">${icon("shop")} Shops (${state.shops.length})</button><button class="chip-btn ${!shop?"active":""}" id="subPeople">${icon("people")} People (${state.people.length})</button><button class="btn-gold" id="btnNewLedger">＋ ${shop?"Shop":"Person"}</button></div>${items.length?items.map(e=>entityCard(e,shop?"shop":"person")).join(""):empty(shop?"No shops added":"No people added",shop?"Add a shop to start tracking its balance.":"Add a person to start a separate personal khata.",`<button class="btn-primary gold" id="btnNewLedger">＋ Add ${shop?"Shop":"Person"}</button>`)}`;
}
function txLabel(h){return ({income:"Income",expense:"Expense",shop_due:"Shop Udhaar",shop_payment:"Shop Payment",person_given:"Amount Given",person_taken:"Amount Taken",person_received:"Received Back",person_returned:"Paid Back"})[h.type]||h.type}
function txAmountClass(h){return cashDelta(h)>=0?"positive":"negative"}
function transactionRow(h,withDelete=false){
 const title=h.title||h.entityName||h.tag||txLabel(h),amount=cashDelta(h),isPlus=amount>=0;
 return `<div class="transaction-row"><div class="transaction-icon" style="background:${isPlus?"#e0f4eb":"#fae9ea"};color:${isPlus?"#148765":"#c94c5b"}">${icon(isPlus?"arrowUp":"arrowDown")}</div><div class="transaction-copy"><strong>${esc(title)}</strong><small>${esc(txLabel(h))} · ${dateText(h.date)}${h.category?" · "+esc(h.category):""}</small></div><span class="transaction-amount ${txAmountClass(h)}">${isPlus?"+":"−"}${fmt(h.amount)}</span>${withDelete?`<button class="chip-btn danger" data-tx-detail="${esc(h.id)}" aria-label="View transaction">View</button>`:""}</div>`;
}
function renderHistory(){
 const q=historySearch.toLowerCase(),items=state.history.filter(h=>{
 const day=new Date(Number(h.date)||Date.now()).toISOString().slice(0,10);
 const typeOk=historyFilter==="all"||(historyFilter==="ledger"?["shop_due","shop_payment","person_given","person_taken","person_received","person_returned"].includes(h.type):h.type===historyFilter);
 return typeOk&&(!historyFrom||day>=historyFrom)&&(!historyTo||day<=historyTo)&&[h.title,h.note,h.tag,h.category,h.entityName,txLabel(h)].join(" ").toLowerCase().includes(q);
});
 return `<div class="page-heading"><div><h2>Activity History</h2><div class="page-subtitle">Every income, expense and ledger movement</div></div><button class="icon-btn" id="btnChart" aria-label="Analytics">${icon("chart")}</button></div><div class="field search-field"><input id="historySearch" value="${esc(historySearch)}" placeholder="Search transactions..."></div><div class="filter-row"><div class="field"><label>From date</label><input id="historyFrom" type="date" value="${esc(historyFrom)}"></div><div class="field"><label>To date</label><input id="historyTo" type="date" value="${esc(historyTo)}"></div></div><div class="tab-row"><button class="chip-btn ${historyFilter==="all"?"active":""}" data-history-filter="all">All</button><button class="chip-btn ${historyFilter==="expense"?"active":""}" data-history-filter="expense">Expenses</button><button class="chip-btn ${historyFilter==="income"?"active":""}" data-history-filter="income">Income</button><button class="chip-btn ${historyFilter==="ledger"?"active":""}" data-history-filter="ledger">Udhaar</button></div>${items.length?`<section class="list-card">${items.map(h=>transactionRow(h,true)).join("")}</section>`:empty("No transactions found","Try another search or filter.")}`;
}
function renderSettings(){
 return `<div class="page-heading"><div><h2>Settings</h2><div class="page-subtitle">Manage your records and app data</div></div><div class="cat-icon" style="background:#e9eaf2;color:#33415f">${icon("settings")}</div></div>
 <section class="list-card"><div class="setting-row"><div><strong>Backup & Restore</strong><p>Save or restore all your ledger records.</p></div><div class="cat-icon" style="background:#e5f1ed;color:#148765">${icon("wallet")}</div></div><div class="row-actions"><button class="chip-btn" id="btnExportJson">⇩ Export Backup</button><label class="chip-btn">⇧ Restore Backup<input id="importJsonFile" type="file" accept=".json,application/json" hidden></label></div></section>
 <section class="list-card"><div class="setting-row"><div><strong>Expense Categories</strong><p>Add, rename or remove spending categories.</p></div><div class="cat-icon" style="background:#f8efd9;color:#98701f">${icon("bills")}</div></div><div class="row-actions"><button class="chip-btn" id="manageCategories">Manage Categories</button></div></section>
 <section class="list-card"><div class="setting-row"><div><strong>Data Overview</strong><p>${state.history.length} transactions · ${state.shops.length} shops · ${state.people.length} people</p></div><span class="badge-pill badge-rec">Saved on device</span></div></section>
 <section class="list-card"><div style="font-weight:800;color:#b53d49">Danger Zone</div><p class="page-subtitle">This permanently clears all records stored on this device.</p><button class="chip-btn danger" id="btnResetAll">${icon("trash")} Factory Reset</button></section>`;
}
function render(){document.querySelectorAll(".dock-item").forEach(b=>b.classList.toggle("active",b.dataset.tab===activeTab));main.innerHTML=activeTab==="home"?renderHome():activeTab==="udhaar"?renderUdhaar():activeTab==="history"?renderHistory():renderSettings()}
function modalHead(title,sub=""){return `<button class="modal-close" id="modalClose" type="button" aria-label="Close">${icon("close")}</button><h3 class="modal-title">${esc(title)}</h3>${sub?`<p class="modal-sub">${esc(sub)}</p>`:""}`}
function openIncome(){modal(`${modalHead("Add Income","Record money received.")}<div class="field"><label>Amount (Rs.)</label><input id="incAmt" type="number" min="0.01" step="0.01" placeholder="0.00"></div><div class="field"><label>Source</label><select id="incSource">${["Salary","Business","Freelance","Gift","Loan Return","Other"].map(x=>`<option>${x}</option>`).join("")}</select></div><div class="field"><label>Note (optional)</label><input id="incNote" placeholder="Add a short detail"></div><button class="btn-primary gold" id="saveIncome">Save Income</button>`)}
function openExpense(defaultCat=""){
 const opts=state.categories.map(c=>`<option value="${esc(c.id)}" ${c.id===defaultCat?"selected":""}>${esc(c.name)}</option>`).join("");
 modal(`${modalHead("Add Expense","Record where your money was spent.")}<div class="field"><label>Amount (Rs.)</label><input id="expAmt" type="number" min="0.01" step="0.01" placeholder="0.00"></div><div class="field"><label>Category</label><select id="expCat">${opts}</select></div><div class="field"><label>Date</label><input id="expDate" type="date" value="${new Date().toISOString().slice(0,10)}"></div><div class="field"><label>Description / Note</label><textarea id="expNote" placeholder="What was this expense for?"></textarea></div><button class="btn-primary gold" id="saveExpense">Save Expense</button>`);
}
function openEntity(type,existing=null){
 const shop=type==="shop",e=existing||{},title=existing?(shop?"Edit Shop":"Edit Person"):(shop?"Add Shop":"Add Person");
 modal(`${modalHead(title,shop?"Keep shop details in the shop ledger.":"Keep personal details in the people ledger.")}<div class="field"><label>${shop?"Shop name":"Person name"}</label><input id="entityName" maxlength="80" value="${esc(e.name||"")}" placeholder="${shop?"Enter shop name":"Enter person's name"}"></div>${shop?`<div class="field"><label>Shopkeeper (optional)</label><input id="entityOwner" value="${esc(e.owner||"")}"></div>`:""}<div class="field"><label>Phone (optional)</label><input id="entityPhone" type="tel" value="${esc(e.phone||"")}"></div><button class="btn-primary gold" id="saveEntity">${existing?"Save Changes":"Add "+(shop?"Shop":"Person")}</button>`);
 if(existing)modalCard.dataset.editId=String(existing.id);else delete modalCard.dataset.editId;
}
function ledgerEntry(type,id,kind){
 const e=(type==="shop"?state.shops:state.people).find(x=>String(x.id)===String(id));if(!e)return;
 const labels={shop_due:["Add Shop Udhaar","Amount added to shop payable"],shop_payment:["Pay Shop Bill","Record a payment to this shop"],person_given:["Amount Given","Record money given to this person"],person_taken:["Amount Taken","Record money taken from this person"],person_received:["Received Back","Record money received back from this person"],person_returned:["Paid Back","Record money paid back to this person"]};
 const [title,sub]=labels[kind];
 modal(`${modalHead(title,`${e.name} · ${sub}`)}<div class="field"><label>Amount (Rs.)</label><input id="ledgerAmt" type="number" min="0.01" step="0.01" placeholder="0.00"></div><div class="field"><label>Date</label><input id="ledgerDate" type="date" value="${new Date().toISOString().slice(0,10)}"></div><div class="field"><label>Note (optional)</label><textarea id="ledgerNote" placeholder="Bill number, item or details"></textarea></div><button class="btn-primary gold" id="saveLedger">Save Transaction</button>`);
 $("#saveLedger").onclick=()=>{const amount=safeNum($("#ledgerAmt").value);if(amount<=0)return toast("Enter a valid amount");const dt=$("#ledgerDate").value?new Date($("#ledgerDate").value+"T12:00:00").getTime():Date.now();addTx({type:kind,entityType:type,entityId:e.id,entityName:e.name,title:e.name,amount,date:dt,note:$("#ledgerNote").value.trim(),cashDelta:undefined});closeModal();toast("Ledger transaction saved")};
}
function openEntityDetails(type,id){
 const e=(type==="shop"?state.shops:state.people).find(x=>String(x.id)===String(id));if(!e)return;
 const tx=state.history.filter(h=>h.entityType===type&&String(h.entityId)===String(id));
 const due=type==="shop"?safeNum(e.balance):Math.max(0,safeNum(e.balance)),pay=type==="person"?Math.max(0,-safeNum(e.balance)):0;
 modal(`${modalHead(e.name,type==="shop"?"Shop account statement":"People account statement")}<div class="detail-grid"><div class="detail-cell"><span>${type==="shop"?"Current payable":"Receivable"}</span><strong>${fmt(due)}</strong></div><div class="detail-cell"><span>${type==="shop"?"Total entries":"Payable"}</span><strong>${type==="shop"?tx.length:fmt(pay)}</strong></div></div><div class="section-head" style="margin:18px 0 8px"><strong>Account Transactions</strong><span class="badge-pill badge-gold">${tx.length} entries</span></div>${tx.length?tx.map(h=>transactionRow(h,true)).join(""):empty("No account activity","Transactions for this account will appear here.")}<div class="row-actions"><button class="chip-btn" id="detailEdit">${icon("edit")} Edit</button><button class="chip-btn danger" id="detailRemove">${icon("trash")} Remove</button></div>`);
 $("#detailEdit").onclick=()=>openEntity(type,e);$("#detailRemove").onclick=()=>removeEntity(type,e.id);
 modalCard.querySelectorAll("[data-tx-detail]").forEach(b=>b.onclick=()=>openTransactionDetails(b.dataset.txDetail));
}
function openTransactionDetails(id){
 const h=state.history.find(x=>String(x.id)===String(id));if(!h)return;
 modal(`${modalHead("Transaction Details",txLabel(h))}<div class="detail-grid"><div class="detail-cell"><span>Amount</span><strong>${fmt(h.amount)}</strong></div><div class="detail-cell"><span>Date</span><strong>${dateText(h.date)}</strong></div><div class="detail-cell"><span>Type</span><strong>${esc(txLabel(h))}</strong></div><div class="detail-cell"><span>Category / Account</span><strong>${esc(h.category||h.entityName||h.tag||"—")}</strong></div></div><div class="field" style="margin-top:14px"><label>Description</label><div class="panel-card">${esc(h.note||h.title||"No additional note")}</div></div><div class="row-actions"><button class="chip-btn danger" id="deleteTransaction">${icon("trash")} Delete Transaction</button></div>`);
 $("#deleteTransaction").onclick=()=>{if(!confirm("Delete this transaction? The related balances and totals will be recalculated."))return;state.history=state.history.filter(x=>String(x.id)!==String(id));closeModal();persist();toast("Transaction deleted and balances updated")};
}
function removeEntity(type,id){
 const list=type==="shop"?state.shops:state.people,e=list.find(x=>String(x.id)===String(id));if(!e)return;
 const linked=state.history.filter(h=>h.entityType===type&&String(h.entityId)===String(id)).length;
 if(!confirm(`Remove "${e.name}" from ${type==="shop"?"Shops":"People"}? ${linked?`${linked} past transaction(s) will remain in History as records.`:""}`))return;
 if(type==="shop")state.shops=list.filter(x=>String(x.id)!==String(id));else state.people=list.filter(x=>String(x.id)!==String(id));
 closeModal();persist();toast("Account removed; transaction history preserved");
}
function openCategories(){
 modal(`${modalHead("Manage Categories","Create and maintain your expense categories.")}<div class="row-actions" style="margin-bottom:12px"><button class="btn-primary gold" id="newCategory">＋ Add Category</button></div>${state.categories.map(c=>`<div class="transaction-row"><div class="cat-icon" style="background:${esc(c.color)}18;color:${esc(c.color)}">${icon(c.icon||"wallet")}</div><div class="transaction-copy"><strong>${esc(c.name)}</strong><small>${esc(c.urdu||"")}</small></div><button class="chip-btn" data-cat-edit="${esc(c.id)}">Edit</button><button class="chip-btn danger" data-cat-delete="${esc(c.id)}">×</button></div>`).join("")}`);
}
function editCategory(id=null){
 const c=state.categories.find(x=>String(x.id)===String(id))||{};
 modal(`${modalHead(id?"Edit Category":"New Category")}<div class="field"><label>Category name</label><input id="catName" value="${esc(c.name||"")}"></div><div class="field"><label>Urdu label (optional)</label><input id="catUrdu" value="${esc(c.urdu||"")}"></div><div class="field"><label>Icon</label><select id="catIcon">${["bills","grocery","travel","meals","wallet","shop","people"].map(x=>`<option value="${x}" ${c.icon===x||(!c.icon&&c.id===x)?"selected":""}>${x}</option>`).join("")}</select></div><button class="btn-primary gold" id="saveCategory">Save Category</button>`);
 $("#saveCategory").onclick=()=>{const name=$("#catName").value.trim();if(!name)return toast("Category name required");if(state.categories.some(x=>x.name.toLowerCase()===name.toLowerCase()&&String(x.id)!==String(id)))return toast("Category already exists");if(id)Object.assign(c,{name,urdu:$("#catUrdu").value.trim(),icon:$("#catIcon").value});else state.categories.push({id:uid(),name,urdu:$("#catUrdu").value.trim(),icon:$("#catIcon").value,color:"#98701f"});persist();openCategories();toast("Category saved")};
}
function openQuick(){modal(`${modalHead("Quick Actions","Choose what you want to record.")}<div class="cat-grid"><button class="cat-card" id="qaIncome"><div class="cat-icon" style="background:#e1f4ed;color:#148765">${icon("arrowUp")}</div><strong>Add Income</strong></button><button class="cat-card" id="qaExpense"><div class="cat-icon" style="background:#fae8e9;color:#c94c5b">${icon("arrowDown")}</div><strong>Add Expense</strong></button><button class="cat-card" id="qaShop"><div class="cat-icon" style="background:#fff1c9;color:#986516">${icon("shop")}</div><strong>Shop Udhaar</strong></button><button class="cat-card" id="qaPerson"><div class="cat-icon" style="background:#dcf5eb;color:#137657">${icon("people")}</div><strong>People Khata</strong></button></div>`);$("#qaIncome").onclick=()=>openIncome();$("#qaExpense").onclick=()=>openExpense();$("#qaShop").onclick=()=>{closeModal();activeTab="udhaar";udhaarSubTab="shops";render();openEntity("shop")};$("#qaPerson").onclick=()=>{closeModal();activeTab="udhaar";udhaarSubTab="people";render();openEntity("person")}}
function openCalculator(){
 const keys=["7","8","9","÷","4","5","6","×","1","2","3","−","C","0","=","+"];
 modal(`${modalHead("Calculator","Simple calculator")}<div class="calc-display" id="calcDisp">0</div><div class="calc-grid">${keys.map(k=>`<button class="calc-key ${["÷","×","−","+"].includes(k)?"op":k==="="?"eq":""}" data-key="${k}">${k}</button>`).join("")}</div>`);
}
function calculate(s){
 const t=s.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-");
 if(!/^[0-9+\-*/().\s]+$/.test(t))throw Error("Invalid");
 const tokens=t.match(/\d*\.?\d+|[()+\-*/]/g)||[];let pos=0;
 function expr(){let v=term();while(tokens[pos]==="+"||tokens[pos]==="-"){const op=tokens[pos++],r=term();v=op==="+"?v+r:v-r}return v}
 function term(){let v=factor();while(tokens[pos]==="*"||tokens[pos]==="/"){const op=tokens[pos++],r=factor();if(op==="/"&&r===0)throw Error("Divide by zero");v=op==="*"?v*r:v/r}return v}
 function factor(){if(tokens[pos]==="-"){pos++;return-factor()}if(tokens[pos]==="+"){pos++;return factor()}if(tokens[pos]==="("){pos++;const v=expr();if(tokens[pos++]!==")")throw Error("Bracket");return v}const n=Number(tokens[pos++]);if(!Number.isFinite(n))throw Error("Number");return n}
 const v=expr();if(pos!==tokens.length||!Number.isFinite(v))throw Error("Invalid");return String(Number(v.toFixed(8)));
}
function openChart(){modal(`${modalHead("Financial Overview","Monthly income and outflow trend.")}${AKCharts.buildDualLineSVG(state.history)}`)}
function exportBackup(){const blob=new Blob([JSON.stringify({...state,backupVersion:2,exportedAt:new Date().toISOString()},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`ak-khata-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Backup exported")}
function restoreBackup(file){const reader=new FileReader();reader.onload=()=>{try{const d=JSON.parse(reader.result);if(!d||!Array.isArray(d.history)||!Array.isArray(d.shops)||!Array.isArray(d.people))throw Error("Invalid backup");if(!confirm("Restore this backup and replace current app data?"))return;state={stats:d.stats||{balance:0,totalIncome:0,totalExpense:0},history:d.history,shops:d.shops,people:d.people,categories:Array.isArray(d.categories)?d.categories:AKStorage.defaults.categories,openingBalance:d.openingBalance!==undefined?safeNum(d.openingBalance):safeNum(d.stats?.balance)-(d.history||[]).reduce((sum,h)=>sum+cashDelta(h),0),openingIncome:d.openingIncome!==undefined?safeNum(d.openingIncome):safeNum(d.stats?.totalIncome)-(d.history||[]).filter(h=>h.type==="income").reduce((v,h)=>v+safeNum(h.amount),0),openingExpense:d.openingExpense!==undefined?safeNum(d.openingExpense):safeNum(d.stats?.totalExpense)-(d.history||[]).filter(h=>["expense","shop_payment","person_given","person_returned"].includes(h.type)).reduce((v,h)=>v+safeNum(h.amount),0)};persist();toast("Backup restored")}catch{toast("Backup file is invalid or unsupported")}};reader.readAsText(file)}
main.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.id==="heroAddIncome")return openIncome();if(b.id==="heroAddExpense")return openExpense();
 if(b.id==="openShopsTab"){activeTab="udhaar";udhaarSubTab="shops";return render()}if(b.id==="openPeopleTab"){activeTab="udhaar";udhaarSubTab="people";return render()}
 if(b.id==="subShops"||b.id==="subPeople"){udhaarSubTab=b.id==="subShops"?"shops":"people";return render()}
 if(b.id==="btnNewLedger")return openEntity(udhaarSubTab==="shops"?"shop":"person");
 if(b.dataset.catExpense)return openExpense(b.dataset.catExpense);
 if(b.dataset.ledgerDetail)return openEntityDetails(b.dataset.ledgerType,b.dataset.ledgerDetail);
 if(b.dataset.entityEdit)return openEntity(b.dataset.entityType,(b.dataset.entityType==="shop"?state.shops:state.people).find(x=>String(x.id)===String(b.dataset.entityEdit)));
 if(b.dataset.entityDelete)return removeEntity(b.dataset.entityType,b.dataset.entityDelete);
 if(b.dataset.shopDue)return ledgerEntry("shop",b.dataset.shopDue,"shop_due");
 if(b.dataset.shopPay)return ledgerEntry("shop",b.dataset.shopPay,"shop_payment");
 if(b.dataset.personGive)return ledgerEntry("person",b.dataset.personGive,"person_given");
 if(b.dataset.personTake)return ledgerEntry("person",b.dataset.personTake,"person_taken");
 if(b.dataset.personReceived)return ledgerEntry("person",b.dataset.personReceived,"person_received");
 if(b.dataset.personReturned)return ledgerEntry("person",b.dataset.personReturned,"person_returned");
 if(b.dataset.txDetail)return openTransactionDetails(b.dataset.txDetail);
 if(b.dataset.historyFilter){historyFilter=b.dataset.historyFilter;render();return} if(b.id==="btnChart")return openChart();
 if(b.id==="btnAddCategory")return editCategory();
 if(b.id==="manageCategories")return openCategories();
 if(b.dataset.catEdit)return editCategory(b.dataset.catEdit);
 if(b.dataset.catDelete){const c=state.categories.find(x=>String(x.id)===String(b.dataset.catDelete));if(!c)return;if(!confirm(`Remove category "${c.name}"? Existing expense records will be kept.`))return;state.categories=state.categories.filter(x=>String(x.id)!==String(c.id));persist();openCategories();return}
 if(b.id==="btnExportJson")return exportBackup();
 if(b.id==="btnResetAll"){if(!confirm("Permanently delete ALL shops, people, transactions and settings on this device? Export a backup first if needed."))return;Object.values(AKStorage.KEYS).forEach(k=>localStorage.removeItem(k));state=loadAll();activeTab="home";persist();toast("All app data reset");return}
});
main.addEventListener("input",e=>{if(e.target.id==="historySearch"){const pos=e.target.selectionStart;historySearch=e.target.value;render();const f=$("#historySearch");f.focus();f.setSelectionRange(pos,pos)}});
main.addEventListener("change",e=>{if(e.target.id==="historyFrom"){historyFrom=e.target.value;render()}if(e.target.id==="historyTo"){historyTo=e.target.value;render()}});
main.addEventListener("change",e=>{if(e.target.id==="importJsonFile"&&e.target.files?.[0])restoreBackup(e.target.files[0])});
$("#btnFab").onclick=openQuick;$("#btnCalc").onclick=openCalculator;$("#btnChart").onclick=openChart;$("#btnMenu").onclick=()=>{drawer.classList.add("open");drawerBackdrop.classList.remove("hidden")};drawerBackdrop.onclick=closeDrawer;
modalBackdrop.addEventListener("click",e=>{if(e.target===modalBackdrop)closeModal()});
modalCard.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;if(b.id==="modalClose")return closeModal();
 if(b.id==="saveIncome"){const amount=safeNum($("#incAmt").value);if(amount<=0)return toast("Enter a valid amount");addTx({type:"income",amount,title:$("#incSource").value,tag:$("#incSource").value,note:$("#incNote").value.trim(),cashDelta:amount});closeModal();toast("Income saved")}
 if(b.id==="saveExpense"){const amount=safeNum($("#expAmt").value);if(amount<=0)return toast("Enter a valid amount");const c=state.categories.find(x=>String(x.id)===$("#expCat").value);const date=$("#expDate").value?new Date($("#expDate").value+"T12:00:00").getTime():Date.now();addTx({type:"expense",amount,title:c?.name||"Expense",category:c?.name||"Other",tag:c?.name||"Other",note:$("#expNote").value.trim(),date,cashDelta:-amount});closeModal();toast("Expense saved")}
 if(b.id==="saveEntity"){const name=$("#entityName").value.trim();if(!name)return toast("Name is required");const type=modalCard.querySelector("#entityOwner")?"shop":"person",list=type==="shop"?state.shops:state.people;const owner=$("#entityOwner")?.value.trim()||"",phone=$("#entityPhone").value.trim();const isEdit=Boolean(b.textContent.includes("Save Changes"));const current=modalCard.dataset.editId?list.find(x=>String(x.id)===modalCard.dataset.editId):null;if(current){const oldName=current.name;current.name=name;current.phone=phone;if(type==="shop")current.owner=owner;state.history.forEach(h=>{if(h.entityType===type&&String(h.entityId)===String(current.id)){h.entityName=name;if(h.title===oldName)h.title=name}})}else list.push({id:uid(),name,owner,phone,balance:0});persist();closeModal();toast(isEdit?"Account updated":"Account added")}
 if(b.id==="saveLedger"){} 
 if(b.id==="newCategory")return editCategory();
 if(b.dataset.key){const k=b.dataset.key;if(k==="C")calcExpr="0";else if(k==="="){try{calcExpr=calculate(calcExpr)}catch{calcExpr="Error"}}else calcExpr=calcExpr==="0"||calcExpr==="Error"?k:calcExpr+k;$("#calcDisp").textContent=calcExpr}
});
document.querySelectorAll(".dock-item").forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;render()});
drawer.querySelectorAll(".drawer-link").forEach(b=>b.onclick=()=>{const a=b.dataset.action;closeDrawer();if(a==="open-income")openIncome();if(a==="open-expense")openExpense();if(a==="open-shop"){activeTab="udhaar";udhaarSubTab="shops";render();openEntity("shop")}if(a==="open-person"){activeTab="udhaar";udhaarSubTab="people";render();openEntity("person")}if(a==="open-chart")openChart();if(a==="export-json")exportBackup()});
modalCard.addEventListener("submit",e=>e.preventDefault());
if("serviceWorker"in navigator&&location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
render();
})();
