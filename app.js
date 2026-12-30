(() => {
  const { toMinor, fromMinor, uid, load, save, computeShopSummary, computePersonSummary, computeDashboard } = AKStorage;
  const icon = (n, boxed = false) => (typeof AKIcons !== "undefined" ? AKIcons.get(n, boxed) : "");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const todayISO = () => new Date().toISOString().slice(0, 10);

  let db = load();
  let activeTab = "home";
  let udhaarSub = "shops";
  let historyFilter = "all";
  let historySearch = "";
  let rangeFilter = "all";
  let calcExpr = "0";

  const mainContent = document.getElementById("mainContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalCard = document.getElementById("modalCard");
  const drawer = document.getElementById("sideDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const toastEl = document.getElementById("toast");

  const fmtPKR = (minor) => `PKR ${fromMinor(minor).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
  }
  function commit() { save(db); render(); }
  function openModal(html) { modalCard.innerHTML = html; modalBackdrop.classList.remove("hidden"); }
  function closeModal() { modalBackdrop.classList.add("hidden"); modalCard.innerHTML = ""; }
  function toggleDrawer(open) { drawer.classList.toggle("open", open); drawerBackdrop.classList.toggle("hidden", !open); }

  function accountName(tx) {
    if (tx.accountType === "shop") return db.shops.find((s) => s.id === tx.accountId)?.name || "Shop";
    if (tx.accountType === "person") return db.people.find((p) => p.id === tx.accountId)?.name || "Person";
    return tx.category || tx.source || "General";
  }

  /* HOME */
  function renderHome() {
    const dash = computeDashboard(db, "all");
    const activeCats = db.categories.filter((c) => c.active !== false).slice(0, 6);
    return `
      <section class="editorial-hero">
        <div class="hero-top">
          <span class="hero-label">Available Balance</span>
          <span class="badge-pill badge-gold">${icon("wallet")} PKR</span>
        </div>
        <div class="hero-balance">${fmtPKR(dash.balanceMinor)}</div>
        <div class="hero-pills">
          <div class="hero-pill"><span>Total Income</span><strong>${fmtPKR(dash.incomeMinor)}</strong></div>
          <div class="hero-pill"><span>Total Expense</span><strong>${fmtPKR(dash.expenseMinor)}</strong></div>
        </div>
        <div class="hero-actions">
          <button class="btn-gold" id="heroAddIncome" type="button">+ Add Income</button>
          <button class="btn-ghost" id="heroAddExpense" type="button">- Add Expense</button>
        </div>
      </section>

      <section class="ledger-strip">
        <button class="strip-card" id="openShopsTab" type="button">
          <div class="strip-top">${icon("shop", true)}<span class="badge-pill badge-pay">${fmtPKR(dash.shopOutstandingMinor)}</span></div>
          <div style="font-weight:800;">Shop Udhaar</div>
        </button>
        <button class="strip-card" id="openPeopleTab" type="button">
          <div class="strip-top">${icon("people", true)}<span class="badge-pill badge-rec">+${fmtPKR(dash.peopleReceivableMinor)}</span></div>
          <div class="row-between"><span style="font-weight:800;">People Khata</span><span class="badge-pill badge-pay">-${fmtPKR(dash.peoplePayableMinor)}</span></div>
        </button>
      </section>

      <div class="section-head">
        <span class="section-title">Expense Categories</span>
        <button class="chip-btn" id="btnManageCats" type="button">Manage</button>
      </div>
      <section class="cat-grid">
        ${activeCats.map((c) => {
          const catTotal = db.transactions.filter((t) => t.type === "expense" && t.category === c.name).reduce((s, t) => s + t.amountMinor, 0);
          return `
            <button class="cat-card" data-open-cat="${esc(c.name)}" type="button">
              <div class="cat-row">
                ${icon(c.id, true)}
                <div>
                  <div style="font-weight:800;font-size:0.86rem;">${esc(c.name)}</div>
                  <div class="urdu-note">${esc(c.urdu || "")}</div>
                </div>
              </div>
              <span class="badge-pill badge-gold">${fmtPKR(catTotal)}</span>
            </button>
          `;
        }).join("")}
      </section>
    `;
  }

  /* UDHAAR — Simple, Separate & Clean */
  function renderUdhaar() {
    const topBar = `
      <div class="row-between" style="margin-bottom:4px;">
        <div class="row-actions">
          <button class="chip-btn ${udhaarSub === "shops" ? "active" : ""}" data-usub="shops">🏪 Shops</button>
          <button class="chip-btn ${udhaarSub === "people" ? "active" : ""}" data-usub="people">👥 People</button>
        </div>
        <button class="chip-btn active" id="btnQuickAddAcc">${udhaarSub === "shops" ? "+ Shop" : "+ Person"}</button>
      </div>
    `;

    if (udhaarSub === "shops") {
      const shops = db.shops.filter((s) => !s.archived);
      return topBar + (shops.length ? shops.map((s) => {
        const sum = computeShopSummary(db, s.id);
        const balText = sum.creditMinor > 0 ? `Advance ${fmtPKR(sum.creditMinor)}` : `Due ${fmtPKR(sum.outstandingMinor)}`;
        const balClass = sum.creditMinor > 0 ? "badge-rec" : "badge-pay";
        return `
          <div class="list-card card-udh" data-open-shop-sheet="${s.id}" style="cursor:pointer;">
            <div class="row-between">
              <div class="cat-row">
                ${icon("shop", true)}
                <div>
                  <div style="font-weight:900;font-size:0.95rem;">${esc(s.name)}</div>
                  <div class="urdu-note">${esc(s.owner || "دکان کھاتہ")} • ${sum.count} اندراج</div>
                </div>
              </div>
              <span class="badge-pill ${balClass}">${balText}</span>
            </div>
            <div class="row-actions" style="margin-top:4px;">
              <button class="chip-btn active" data-shop-tx="${s.id}" data-tx-mode="shop_udhaar">+ چیز لکھیں</button>
              <button class="chip-btn" data-shop-tx="${s.id}" data-tx-mode="shop_payment">بل دیا</button>
            </div>
          </div>
        `;
      }).join("") : `<div class="list-card"><div class="urdu-note">ابھی کوئی دکان شامل نہیں۔ اوپر "+ Shop" دبائیں۔</div></div>`);
    }

    const people = db.people.filter((p) => !p.archived);
    return topBar + (people.length ? people.map((p) => {
      const sum = computePersonSummary(db, p.id);
      const net = sum.netMinor;
      const netText = net >= 0 ? `لینے ہیں ${fmtPKR(net)}` : `دینے ہیں ${fmtPKR(Math.abs(net))}`;
      const netClass = net >= 0 ? "badge-rec" : "badge-pay";
      return `
        <div class="list-card ${net >= 0 ? "card-inc" : "card-exp"}" data-open-person-sheet="${p.id}" style="cursor:pointer;">
          <div class="row-between">
            <div class="cat-row">
              ${icon("people", true)}
              <div>
                <div style="font-weight:900;font-size:0.95rem;">${esc(p.name)}</div>
                <div class="urdu-note">دیے ${fmtPKR(sum.gaveMinor)} • لیے ${fmtPKR(sum.tookMinor)}</div>
              </div>
            </div>
            <span class="badge-pill ${netClass}">${netText}</span>
          </div>
          <div class="row-actions" style="margin-top:4px;">
            <button class="chip-btn active" data-person-tx="${p.id}" data-tx-mode="person_gave">پیسے دیے</button>
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_took">پیسے لیے</button>
          </div>
        </div>
      `;
    }).join("") : `<div class="list-card"><div class="urdu-note">ابھی کوئی فرد شامل نہیں۔ اوپر "+ Person" دبائیں۔</div></div>`);
  }

  function openQuickAddAccount(type, existing = null) {
    openModal(`
      <h3 style="margin:0 0 10px;">${existing ? "Edit" : "New"} ${type === "shop" ? "Shop" : "Person"}</h3>
      <form id="quickAccForm">
        <div class="field"><label>Name *</label><input name="name" required value="${esc(existing?.name || "")}" /></div>
        ${type === "shop" ? `<div class="field"><label>Owner / Notes</label><input name="owner" value="${esc(existing?.owner || "")}" /></div>` : `<div class="field"><label>Phone / Notes</label><input name="phone" value="${esc(existing?.phone || "")}" /></div>`}
        <button class="btn-primary" type="submit">Save</button>
      </form>
    `);
    modalCard.querySelector("#quickAccForm").onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = String(fd.get("name") || "").trim();
      if (!name) return toast("Name required");
      const list = type === "shop" ? db.shops : db.people;
      const payload = {
        name,
        owner: String(fd.get("owner") || existing?.owner || "").trim(),
        phone: String(fd.get("phone") || existing?.phone || "").trim(),
        address: existing?.address || "",
        notes: existing?.notes || ""
      };
      if (existing) Object.assign(existing, payload);
      else list.push({ id: uid(type), type, ...payload, createdAt: Date.now(), archived: false });
      closeModal(); commit(); toast("Saved");
    };
  }

  /* CATEGORY LEDGER */
  function openCategoryLedger(catName) {
    const txs = db.transactions.filter((t) => t.type === "expense" && t.category === catName).sort((a, b) => b.createdAt - a.createdAt);
    const total = txs.reduce((s, t) => s + t.amountMinor, 0);
    openModal(`
      <div class="row-between" style="margin-bottom:10px;">
        <h3 style="margin:0;">${esc(catName)}</h3>
        <span class="badge-pill badge-pay">${fmtPKR(total)}</span>
      </div>
      <button class="btn-primary" id="catAddExpBtn" style="margin-bottom:10px;">+ Add Expense in ${esc(catName)}</button>
      ${txs.length ? txs.map((t) => `
        <div class="list-card card-exp" style="margin-bottom:8px;">
          <div class="row-between">
            <div>
              <div style="font-weight:800;">${esc(t.itemName || t.description || catName)}</div>
              <div style="font-size:0.74rem;color:var(--muted);">${esc(t.place || "—")} • ${esc(t.date)}</div>
            </div>
            <span class="badge-pill badge-pay">${fmtPKR(t.amountMinor)}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn" data-edit-tx="${t.id}">Edit</button>
            <button class="chip-btn danger" data-del-tx="${t.id}">Delete</button>
          </div>
        </div>
      `).join("") : `<div class="list-card">No expenses recorded in this category yet.</div>`}
    `);
    modalCard.querySelector("#catAddExpBtn").onclick = () => { closeModal(); openTxModal("expense", null, null, catName); };
    modalCard.querySelectorAll("[data-edit-tx]").forEach((b) => (b.onclick = () => {
      const tx = db.transactions.find((x) => x.id === b.dataset.editTx);
      closeModal(); if (tx) openTxModal(tx.type, tx.accountId, tx);
    }));
    modalCard.querySelectorAll("[data-del-tx]").forEach((b) => (b.onclick = () => {
      if (db.settings.confirmDelete && !confirm("Delete this expense?")) return;
      db.transactions = db.transactions.filter((x) => x.id !== b.dataset.delTx);
      save(db); openCategoryLedger(catName); render(); toast("Deleted");
    }));
  }

  /* TRANSACTION MODAL */
  function openTxModal(mode, accountId = null, existingTx = null, presetCat = "") {
    const activeMode = existingTx ? existingTx.type : mode;
    const isExpense = activeMode === "expense";
    const isIncome = activeMode === "income";
    const isShopItem = activeMode === "shop_udhaar" || activeMode === "shop_purchase";
    const catOpts = db.categories.filter((c) => c.active !== false).map((c) => `<option value="${esc(c.name)}" ${(existingTx?.category || presetCat) === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    const srcOpts = db.incomeSources.map((s) => `<option value="${esc(s)}" ${existingTx?.source === s ? "selected" : ""}>${esc(s)}</option>`).join("");

    openModal(`
      <h3 style="margin:0 0 10px;">${existingTx ? "Edit" : "New"} ${esc(activeMode.replace("_", " "))}</h3>
      <form id="txForm">
        ${(isShopItem || isExpense) ? `<div class="field"><label>${isShopItem ? "Items Bought (کیا چیز لی) *" : "Item / Expense Title *"}</label><input name="itemName" required placeholder="${isShopItem ? "e.g. Sugar 2kg, Tea, Oil" : "e.g. Electricity Bill"}" value="${esc(existingTx?.itemName || existingTx?.description || "")}" /></div>` : ""}
        <div class="field"><label>Amount (PKR) *</label><input name="amount" type="number" step="0.01" min="0.01" required value="${existingTx ? fromMinor(existingTx.amountMinor) : ""}" /></div>
        <div class="field"><label>Date *</label><input name="date" type="date" required value="${existingTx?.date || todayISO()}" /></div>
        ${isExpense ? `<div class="field"><label>Category</label><select name="category">${catOpts}</select></div>` : ""}
        ${isExpense ? `<div class="field"><label>Where Spent (کہاں خرچ ہوا)</label><input name="place" placeholder="e.g. Jhelum Market" value="${esc(existingTx?.place || "")}" /></div>` : ""}
        ${isIncome ? `<div class="field"><label>Source</label><select name="source">${srcOpts}</select></div>` : ""}
        ${activeMode === "shop_payment" ? `<div class="field"><label>Payment Method</label><select name="paymentMethod"><option>Cash</option><option>Bank Transfer</option><option>JazzCash / Easypaisa</option></select></div>` : ""}
        <div class="field"><label>Notes</label><input name="notes" value="${esc(existingTx?.notes || "")}" /></div>
        <button class="btn-primary" type="submit">Save Record</button>
      </form>
    `);

    modalCard.querySelector("#txForm").onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const minor = toMinor(fd.get("amount"));
      if (minor <= 0) return toast("Enter valid amount");
      const accType = activeMode.startsWith("shop_") ? "shop" : activeMode.startsWith("person_") ? "person" : "general";
      const itemName = String(fd.get("itemName") || "").trim();
      const desc = itemName || activeMode.replace("_", " ");
      if (existingTx) {
        Object.assign(existingTx, {
          amountMinor: minor, date: String(fd.get("date")),
          category: fd.get("category") || existingTx.category,
          source: fd.get("source") || existingTx.source,
          paymentMethod: fd.get("paymentMethod") || existingTx.paymentMethod,
          itemName, place: String(fd.get("place") || ""),
          description: desc, notes: String(fd.get("notes") || ""), updatedAt: Date.now()
        });
      } else {
        db.transactions.push({
          id: uid("tx"), type: activeMode, accountId, accountType: accType, amountMinor: minor,
          category: fd.get("category") || presetCat || "Other", source: fd.get("source") || "Other",
          paymentMethod: fd.get("paymentMethod") || "Cash", itemName, place: String(fd.get("place") || ""),
          date: String(fd.get("date")), description: desc, notes: String(fd.get("notes") || ""),
          createdAt: Date.now(), updatedAt: Date.now()
        });
      }
      closeModal(); commit(); toast("Saved");
    };
  }

  /* HISTORY & SETTINGS */
  function renderHistory() {
    const filters = [["all","All"],["income","Income"],["expense","Expenses"],["shop_udhaar","Shop Udhaar"],["shop_payment","Shop Paid"],["person_gave","Gave"],["person_took","Took"],["settlement","Settled"]];
    const q = historySearch.trim().toLowerCase();
    const rows = db.transactions.slice().sort((a, b) => b.createdAt - a.createdAt).filter((t) => {
      if (historyFilter === "settlement" && !["person_received","person_paid"].includes(t.type)) return false;
      if (!["all","settlement"].includes(historyFilter) && t.type !== historyFilter) return false;
      if (!q) return true;
      return `${t.description} ${t.itemName || ""} ${t.place || ""} ${t.notes} ${accountName(t)}`.toLowerCase().includes(q);
    });
    return `
      <div class="field"><input id="histSearchInput" placeholder="Search item, place, account, notes..." value="${esc(historySearch)}" /></div>
      <div class="chip-wrap">${filters.map(([k, l]) => `<button class="chip-btn ${historyFilter === k ? "active" : ""}" data-hfilter="${k}">${l}</button>`).join("")}</div>
      ${rows.length ? rows.map((t) => `
        <div class="list-card ${t.type === "income" ? "card-inc" : t.type === "expense" ? "card-exp" : "card-udh"}" data-tx-detail="${t.id}" style="cursor:pointer;">
          <div class="row-between">
            <div><div style="font-weight:800;">${esc(t.description)}</div><div style="font-size:0.74rem;color:var(--muted);">${esc(accountName(t))} • ${esc(t.date)}</div></div>
            <span class="badge-pill ${t.type === "income" || t.type === "person_gave" ? "badge-rec" : "badge-pay"}">${fmtPKR(t.amountMinor)}</span>
          </div>
        </div>
      `).join("") : `<div class="list-card">No transactions found.</div>`}
    `;
  }

  function renderSettings() {
    const archived = [...db.shops.filter((s) => s.archived).map((s) => ({ ...s, type: "shop" })), ...db.people.filter((p) => p.archived).map((p) => ({ ...p, type: "person" }))];
    return `
      <div class="list-card"><div style="font-weight:800;">Backup &amp; Reports</div><div class="row-actions"><button class="chip-btn" id="btnExportJson">Export JSON</button><button class="chip-btn" id="btnExportCsv">Export CSV</button><label class="chip-btn">Import JSON <input id="importJsonInput" type="file" accept=".json" hidden /></label></div></div>
      <div class="list-card"><div style="font-weight:800;">Archived (${archived.length})</div>${archived.map((a) => `<div class="row-between"><span>${esc(a.name)}</span><button class="chip-btn" data-restore-acc="${a.type}:${a.id}">Restore</button></div>`).join("") || `<div class="urdu-note">کوئی آرکائیو اکاؤنٹ نہیں</div>`}</div>
      <div class="list-card"><button class="chip-btn danger" id="btnSafeReset">Factory Reset</button></div>
    `;
  }

  function render() {
    document.querySelectorAll(".dock-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
    if (activeTab === "home") mainContent.innerHTML = renderHome();
    if (activeTab === "udhaar") mainContent.innerHTML = renderUdhaar();
    if (activeTab === "history") mainContent.innerHTML = renderHistory();
    if (activeTab === "settings") mainContent.innerHTML = renderSettings();
  }

  function openReportsModal() {
    const d = computeDashboard(db, rangeFilter);
    openModal(`
      <h3 style="margin:0 0 10px;">Analytics &amp; Reports</h3>
      <div class="chip-wrap">${["all","today","week","month","year"].map((r) => `<button class="chip-btn ${rangeFilter === r ? "active" : ""}" data-range="${r}">${r.toUpperCase()}</button>`).join("")}</div>
      ${AKCharts.buildDualLineSVG(d.filtered)}
      <h4 style="margin:12px 0 6px;">Expenses by Category</h4>
      ${AKCharts.buildBreakdownBars(d.byCategory, "badge-pay")}
    `);
    modalCard.querySelectorAll("[data-range]").forEach((b) => (b.onclick = () => { rangeFilter = b.dataset.range; openReportsModal(); }));
  }

  function openCalcModal() {
    const keys = ["7","8","9","/","4","5","6","*","1","2","3","-","C","⌫","%","=","0",".","(",")","+"];
    openModal(`<h3 style="margin:0 0 8px;">Safe Calculator</h3><div class="calc-display" id="cDisp">${esc(calcExpr)}</div><div class="calc-grid">${keys.map((k) => `<button class="calc-key ${["/","*","-","+","%"].includes(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`).join("")}</div>`);
    modalCard.querySelectorAll(".calc-key").forEach((b) => (b.onclick = () => {
      const k = b.dataset.k;
      if (k === "C") calcExpr = "0";
      else if (k === "⌫") calcExpr = calcExpr.length > 1 ? calcExpr.slice(0, -1) : "0";
      else if (k === "=") calcExpr = AKCalc.evaluate(calcExpr);
      else calcExpr = calcExpr === "0" && /[0-9(]/.test(k) ? k : calcExpr + k;
      modalCard.querySelector("#cDisp").textContent = calcExpr;
    }));
  }

  function exportJSON() {
    db.settings.lastBackup = new Date().toLocaleString(); save(db);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }));
    a.download = `ak_khata_v8_${todayISO()}.json`; a.click(); toast("JSON Exported");
  }
  function exportCSV() {
    const header = "id,type,account,item_or_desc,place,amount_pkr,date,notes";
    const lines = db.transactions.map((t) => [t.id, t.type, accountName(t), t.description, t.place || "", fromMinor(t.amountMinor), t.date, t.notes].map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[header, ...lines].join("\n")], { type: "text/csv" }));
    a.download = `ak_khata_v8_${todayISO()}.csv`; a.click(); toast("CSV Exported");
  }

  document.querySelectorAll(".dock-item").forEach((b) => (b.onclick = () => { activeTab = b.dataset.tab; render(); }));
  document.getElementById("btnFab").onclick = () => {
    openModal(`<h3 style="margin:0 0 10px;">Quick Actions</h3><div class="cat-grid"><button class="cat-card" id="qaInc"><strong>💵 + Income</strong></button><button class="cat-card" id="qaExp"><strong>🧾 - Expense</strong></button><button class="cat-card" id="qaShop"><strong>🏪 Shop Udhaar</strong></button><button class="cat-card" id="qaPerson"><strong>👥 People Khata</strong></button></div>`);
    modalCard.querySelector("#qaInc").onclick = () => { closeModal(); openTxModal("income"); };
    modalCard.querySelector("#qaExp").onclick = () => { closeModal(); openTxModal("expense"); };
    modalCard.querySelector("#qaShop").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "shops"; render(); openQuickAddAccount("shop"); };
    modalCard.querySelector("#qaPerson").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "people"; render(); openQuickAddAccount("person"); };
  };
  document.getElementById("btnCalc").onclick = openCalcModal;
  document.getElementById("btnChart").onclick = openReportsModal;
  document.getElementById("btnMenu").onclick = () => toggleDrawer(true);
  drawerBackdrop.onclick = () => toggleDrawer(false);
  modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };
  drawer.querySelectorAll(".drawer-link").forEach((b) => (b.onclick = () => {
    toggleDrawer(false); const a = b.dataset.action;
    if (a === "open-income") openTxModal("income");
    if (a === "open-expense") openTxModal("expense");
    if (a === "open-shop") { activeTab = "udhaar"; udhaarSub = "shops"; render(); openQuickAddAccount("shop"); }
    if (a === "open-person") { activeTab = "udhaar"; udhaarSub = "people"; render(); openQuickAddAccount("person"); }
    if (a === "open-reports") openReportsModal();
    if (a === "export-json") exportJSON();
    if (a === "export-csv") exportCSV();
  }));

  mainContent.addEventListener("input", (e) => { if (e.target.id === "histSearchInput") { historySearch = e.target.value; render(); const el = document.getElementById("histSearchInput"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } });

  mainContent.addEventListener("click", (e) => {
    const detail = e.target.closest("[data-tx-detail]");
    if (detail && !e.target.closest("button")) {
      const t = db.transactions.find((x) => x.id === detail.dataset.txDetail);
      if (t) {
        openModal(`<h3 style="margin:0 0 8px;">Details</h3><div class="list-card"><div><strong>Item/Desc:</strong> ${esc(t.description)}</div><div><strong>Account:</strong> ${esc(accountName(t))}</div><div><strong>Amount:</strong> ${fmtPKR(t.amountMinor)}</div><div><strong>Date:</strong> ${esc(t.date)}</div><div><strong>Place:</strong> ${esc(t.place || "—")}</div><div><strong>Notes:</strong> ${esc(t.notes || "—")}</div></div><div class="row-actions" style="margin-top:10px;"><button class="chip-btn" id="edT">Edit</button><button class="chip-btn danger" id="dlT">Delete</button></div>`);
        modalCard.querySelector("#edT").onclick = () => { closeModal(); openTxModal(t.type, t.accountId, t); };
        modalCard.querySelector("#dlT").onclick = () => { if (db.settings.confirmDelete && !confirm("Delete transaction?")) return; db.transactions = db.transactions.filter((x) => x.id !== t.id); closeModal(); commit(); toast("Deleted"); };
      }
      return;
    }

    const t = e.target.closest("button,label"); if (!t) return;
    if (t.id === "btnQuickAddAcc") return openQuickAddAccount(udhaarSub === "shops" ? "shop" : "person");
    if (t.id === "heroAddIncome") return openTxModal("income");
    if (t.id === "heroAddExpense") return openTxModal("expense");
    if (t.id === "openShopsTab") { activeTab = "udhaar"; udhaarSub = "shops"; return render(); }
    if (t.id === "openPeopleTab") { activeTab = "udhaar"; udhaarSub = "people"; return render(); }
    if (t.dataset.usub) { udhaarSub = t.dataset.usub; return render(); }
    if (t.dataset.openCat) return openCategoryLedger(t.dataset.openCat);
    if (t.dataset.shopTx) { e.stopPropagation(); return openTxModal(t.dataset.txMode, t.dataset.shopTx); }
    if (t.dataset.personTx) { e.stopPropagation(); return openTxModal(t.dataset.txMode, t.dataset.personTx); }

    const shopCard = e.target.closest("[data-open-shop-sheet]");
    if (shopCard) {
      const s = db.shops.find((x) => x.id === shopCard.dataset.openShopSheet);
      if (!s) return;
      const sum = computeShopSummary(db, s.id);
      openModal(`
        <div class="row-between" style="margin-bottom:8px;">
          <h3 style="margin:0;">${esc(s.name)}</h3>
          <div class="row-actions">
            <button class="chip-btn" id="editShopBtn">Edit</button>
            <button class="chip-btn danger" id="archShopBtn">Archive</button>
          </div>
        </div>
        <div class="list-card">Due: <strong>${fmtPKR(sum.outstandingMinor)}</strong> • Paid: <strong>${fmtPKR(sum.totalPaidMinor)}</strong></div>
        <div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.description)}</strong> — ${fmtPKR(x.amountMinor)} <span class="urdu-note">${esc(x.type)} • ${esc(x.date)}</span></div>`).join("") || "No records"}</div>
      `);
      modalCard.querySelector("#editShopBtn").onclick = () => { closeModal(); openQuickAddAccount("shop", s); };
      modalCard.querySelector("#archShopBtn").onclick = () => { if (db.settings.confirmDelete && !confirm("Archive shop?")) return; s.archived = true; closeModal(); commit(); toast("Archived"); };
      return;
    }

    const personCard = e.target.closest("[data-open-person-sheet]");
    if (personCard) {
      const p = db.people.find((x) => x.id === personCard.dataset.openPersonSheet);
      if (!p) return;
      const sum = computePersonSummary(db, p.id);
      openModal(`
        <div class="row-between" style="margin-bottom:8px;">
          <h3 style="margin:0;">${esc(p.name)}</h3>
          <div class="row-actions">
            <button class="chip-btn" id="editPersonBtn">Edit</button>
            <button class="chip-btn danger" id="archPersonBtn">Archive</button>
          </div>
        </div>
        <div class="list-card">Gave: <strong>${fmtPKR(sum.gaveMinor)}</strong> • Took: <strong>${fmtPKR(sum.tookMinor)}</strong></div>
        <div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.type)}</strong> — ${fmtPKR(x.amountMinor)} <span class="urdu-note">${esc(x.date)}</span></div>`).join("") || "No records"}</div>
      `);
      modalCard.querySelector("#editPersonBtn").onclick = () => { closeModal(); openQuickAddAccount("person", p); };
      modalCard.querySelector("#archPersonBtn").onclick = () => { if (db.settings.confirmDelete && !confirm("Archive person?")) return; p.archived = true; closeModal(); commit(); toast("Archived"); };
      return;
    }

    if (t.dataset.restoreAcc) { const [type, id] = t.dataset.restoreAcc.split(":"); const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id); if (acc) { acc.archived = false; commit(); toast("Restored"); } }
    if (t.dataset.hfilter) { historyFilter = t.dataset.hfilter; return render(); }
    if (t.id === "btnExportJson") return exportJSON();
    if (t.id === "btnExportCsv") return exportCSV();
    if (t.id === "btnSafeReset" && confirm("Reset AK Khata v8.0?")) { localStorage.removeItem(AKStorage.KEY); db = load(); commit(); toast("Reset complete"); }
    if (t.id === "btnManageCats") { const name = prompt("New Category name:"); if (!name) return; db.categories.push({ id: "other", name: name.trim(), urdu: "", active: true }); commit(); toast("Added"); }
  });

  mainContent.addEventListener("change", (e) => {
    if (e.target.id === "importJsonInput" && e.target.files?.[0]) {
      const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!Array.isArray(d.transactions)) return toast("Invalid JSON"); db = { ...load(), ...d, version: 8 }; commit(); toast("Restored"); } catch { toast("Invalid JSON"); } }; r.readAsText(e.target.files[0]);
    }
  });

  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
  render();
})();
