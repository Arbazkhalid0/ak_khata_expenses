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

  /* HOME — Exact Layout Preserved */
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

  /* UDHAAR — Strictly Isolated Shops & People */
  function renderUdhaar() {
    const tabs = `
      <div class="row-actions">
        <button class="chip-btn ${udhaarSub === "shops" ? "active" : ""}" data-usub="shops">🏪 Shops</button>
        <button class="chip-btn ${udhaarSub === "people" ? "active" : ""}" data-usub="people">👥 People</button>
        <button class="chip-btn ${udhaarSub === "add-shop" ? "active" : ""}" data-usub="add-shop">+ Shop</button>
        <button class="chip-btn ${udhaarSub === "add-person" ? "active" : ""}" data-usub="add-person">+ Person</button>
      </div>`;

    if (udhaarSub === "add-shop") return tabs + renderAccountForm("shop");
    if (udhaarSub === "add-person") return tabs + renderAccountForm("person");

    if (udhaarSub === "shops") {
      const list = db.shops.filter((s) => !s.archived);
      return tabs + (list.length ? list.map((s) => {
        const sum = computeShopSummary(db, s.id);
        return `
          <div class="list-card card-udh">
            <div class="row-between">
              <div class="cat-row">
                ${icon("shop", true)}
                <div><div style="font-weight:800;">${esc(s.name)}</div><div style="font-size:0.75rem;color:var(--muted);">${esc(s.owner || "—")} • ${sum.count} entries</div></div>
              </div>
              <span class="badge-pill ${sum.creditMinor > 0 ? "badge-rec" : "badge-pay"}">${sum.creditMinor > 0 ? "Credit " + fmtPKR(sum.creditMinor) : fmtPKR(sum.outstandingMinor)}</span>
            </div>
            <div class="row-actions">
              <button class="chip-btn" data-shop-tx="${s.id}" data-tx-mode="shop_udhaar">+ Udhaar Item</button>
              <button class="chip-btn" data-shop-tx="${s.id}" data-tx-mode="shop_payment">Pay Bill</button>
              <button class="chip-btn" data-shop-details="${s.id}">Item Ledger</button>
              <button class="chip-btn" data-edit-acc="shop:${s.id}">Edit</button>
              <button class="chip-btn danger" data-archive-acc="shop:${s.id}">Archive</button>
            </div>
          </div>`;
      }).join("") : `<div class="list-card">No active shops.</div>`);
    }

    const list = db.people.filter((p) => !p.archived);
    return tabs + (list.length ? list.map((p) => {
      const sum = computePersonSummary(db, p.id);
      return `
        <div class="list-card ${sum.netMinor >= 0 ? "card-inc" : "card-exp"}">
          <div class="row-between">
            <div class="cat-row">
              ${icon("people", true)}
              <div><div style="font-weight:800;">${esc(p.name)}</div><div style="font-size:0.75rem;color:var(--muted);">Gave: ${fmtPKR(sum.gaveMinor)} • Took: ${fmtPKR(sum.tookMinor)}</div></div>
            </div>
            <span class="badge-pill ${sum.netMinor >= 0 ? "badge-rec" : "badge-pay"}">${sum.netMinor >= 0 ? "Rec " + fmtPKR(sum.receivableMinor) : "Pay " + fmtPKR(sum.payableMinor)}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_gave">Gave</button>
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_took">Took</button>
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_received">Got Back</button>
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_paid">Paid Back</button>
            <button class="chip-btn" data-person-details="${p.id}">Ledger</button>
          </div>
        </div>`;
    }).join("") : `<div class="list-card">No active people.</div>`);
  }

  function renderAccountForm(type, existing = null) {
    return `
      <form class="list-card" id="accForm" data-acc-type="${type}" data-acc-id="${existing ? esc(existing.id) : ""}">
        <div style="font-weight:800;">${existing ? "Edit" : "Add"} ${type === "shop" ? "Shop" : "Person"}</div>
        <div class="field"><label>Name *</label><input name="name" required value="${esc(existing?.name || "")}" /></div>
        ${type === "shop" ? `<div class="field"><label>Owner Name</label><input name="owner" value="${esc(existing?.owner || "")}" /></div>` : ""}
        <div class="field"><label>Phone</label><input name="phone" value="${esc(existing?.phone || "")}" /></div>
        <div class="field"><label>Address</label><input name="address" value="${esc(existing?.address || "")}" /></div>
        <div class="field"><label>Notes</label><input name="notes" value="${esc(existing?.notes || "")}" /></div>
        <button class="btn-primary" type="submit">Save ${type === "shop" ? "Shop" : "Person"}</button>
      </form>`;
  }

  /* CATEGORY LEDGER MODAL — Inside Category Expenses */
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

  /* TRANSACTION MODAL (Includes Item Name & Place for Shop / Category) */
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

  /* HISTORY, SETTINGS, REPORTS, CALCULATOR */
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
    modalCard.querySelector("#qaShop").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "add-shop"; render(); };
    modalCard.querySelector("#qaPerson").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "add-person"; render(); };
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
    if (a === "open-shop") { activeTab = "udhaar"; udhaarSub = "add-shop"; render(); }
    if (a === "open-person") { activeTab = "udhaar"; udhaarSub = "add-person"; render(); }
    if (a === "open-reports") openReportsModal();
    if (a === "export-json") exportJSON();
    if (a === "export-csv") exportCSV();
  }));

  mainContent.addEventListener("submit", (e) => {
    if (e.target.id === "accForm") {
      e.preventDefault(); const fd = new FormData(e.target); const type = e.target.dataset.accType; const editId = e.target.dataset.accId;
      const list = type === "shop" ? db.shops : db.people;
      const payload = { name: String(fd.get("name")).trim(), owner: String(fd.get("owner") || "").trim(), phone: String(fd.get("phone") || "").trim(), address: String(fd.get("address") || "").trim(), notes: String(fd.get("notes") || "").trim() };
      if (!payload.name) return toast("Name required");
      if (editId) { const acc = list.find((x) => x.id === editId); if (acc) Object.assign(acc, payload); }
      else list.push({ id: uid(type), type, ...payload, createdAt: Date.now(), archived: false });
      udhaarSub = type === "shop" ? "shops" : "people"; commit(); toast("Saved");
    }
  });
  mainContent.addEventListener("input", (e) => { if (e.target.id === "histSearchInput") { historySearch = e.target.value; render(); const el = document.getElementById("histSearchInput"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } });
  mainContent.addEventListener("click", (e) => {
    const detail = e.target.closest("[data-tx-detail]");
    if (detail && !e.target.closest("button")) {
      const t = db.transactions.find((x) => x.id === detail.dataset.txDetail);
      if (t) openModal(`<h3 style="margin:0 0 8px;">Details</h3><div class="list-card"><div><strong>Item/Desc:</strong> ${esc(t.description)}</div><div><strong>Account:</strong> ${esc(accountName(t))}</div><div><strong>Amount:</strong> ${fmtPKR(t.amountMinor)}</div><div><strong>Date:</strong> ${esc(t.date)}</div><div><strong>Place:</strong> ${esc(t.place || "—")}</div><div><strong>Notes:</strong> ${esc(t.notes || "—")}</div></div><div class="row-actions" style="margin-top:10px;"><button class="chip-btn" id="edT">Edit</button><button class="chip-btn danger" id="dlT">Delete</button></div>`),
      modalCard.querySelector("#edT").onclick = () => { closeModal(); openTxModal(t.type, t.accountId, t); },
      modalCard.querySelector("#dlT").onclick = () => { if (db.settings.confirmDelete && !confirm("Delete transaction?")) return; db.transactions = db.transactions.filter((x) => x.id !== t.id); closeModal(); commit(); toast("Deleted"); };
      return;
    }
    const t = e.target.closest("button,label"); if (!t) return;
    if (t.id === "heroAddIncome") return openTxModal("income");
    if (t.id === "heroAddExpense") return openTxModal("expense");
    if (t.id === "openShopsTab") { activeTab = "udhaar"; udhaarSub = "shops"; return render(); }
    if (t.id === "openPeopleTab") { activeTab = "udhaar"; udhaarSub = "people"; return render(); }
    if (t.dataset.usub) { udhaarSub = t.dataset.usub; return render(); }
    if (t.dataset.openCat) return openCategoryLedger(t.dataset.openCat);
    if (t.dataset.shopTx) return openTxModal(t.dataset.txMode, t.dataset.shopTx);
    if (t.dataset.personTx) return openTxModal(t.dataset.txMode, t.dataset.personTx);
    if (t.dataset.shopDetails) {
      const s = db.shops.find((x) => x.id === t.dataset.shopDetails); const sum = computeShopSummary(db, s.id);
      return openModal(`<h3 style="margin:0 0 8px;">${esc(s.name)} — Item Ledger</h3><div class="list-card">Udhaar: ${fmtPKR(sum.totalUdhaarMinor)} • Paid: ${fmtPKR(sum.totalPaidMinor)} • Balance: ${fmtPKR(sum.outstandingMinor)}</div><div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.description)}</strong> — ${fmtPKR(x.amountMinor)} <span class="urdu-note">${esc(x.type)} • ${esc(x.date)}</span></div>`).join("") || "No records"}</div>`);
    }
    if (t.dataset.personDetails) {
      const p = db.people.find((x) => x.id === t.dataset.personDetails); const sum = computePersonSummary(db, p.id);
      return openModal(`<h3 style="margin:0 0 8px;">${esc(p.name)} — Ledger</h3><div class="list-card">Gave: ${fmtPKR(sum.gaveMinor)} • Took: ${fmtPKR(sum.tookMinor)} • Got: ${fmtPKR(sum.recvMinor)} • Paid: ${fmtPKR(sum.paidMinor)}</div><div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.type)}</strong> — ${fmtPKR(x.amountMinor)} <span class="urdu-note">${esc(x.date)}</span></div>`).join("") || "No records"}</div>`);
    }
    if (t.dataset.editAcc) { const [type, id] = t.dataset.editAcc.split(":"); const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id); if (acc) { activeTab = "udhaar"; udhaarSub = type === "shop" ? "shops" : "people"; mainContent.innerHTML = renderAccountForm(type, acc); } }
    if (t.dataset.archiveAcc) { const [type, id] = t.dataset.archiveAcc.split(":"); if (db.settings.confirmDelete && !confirm("Archive account? Past transactions stay safe.")) return; const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id); if (acc) { acc.archived = true; commit(); toast("Archived"); } }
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
