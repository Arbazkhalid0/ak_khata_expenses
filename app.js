(() => {
  const { toMinor, fromMinor, uid, load, save, computeShopSummary, computePersonSummary, computeDashboard } = AKStorage;
  const icon = (n) => (typeof AKIcons !== "undefined" ? AKIcons.get(n) : "");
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
    return "General";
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
          <div class="strip-top"><div class="cat-icon" style="background:rgba(233,190,85,0.2);color:#7a5607;">${icon("shop")}</div><span class="badge-pill badge-pay">${fmtPKR(dash.shopOutstandingMinor)}</span></div>
          <div style="font-weight:800;">Shop Udhaar</div>
        </button>
        <button class="strip-card" id="openPeopleTab" type="button">
          <div class="strip-top"><div class="cat-icon" style="background:var(--green-soft);color:var(--green);">${icon("people")}</div><span class="badge-pill badge-rec">+${fmtPKR(dash.peopleReceivableMinor)}</span></div>
          <div class="row-between"><span style="font-weight:800;">People Khata</span><span class="badge-pill badge-pay">-${fmtPKR(dash.peoplePayableMinor)}</span></div>
        </button>
      </section>

      <div class="section-head">
        <span class="section-title">Expense Categories</span>
        <button class="chip-btn" id="btnManageCats" type="button">Manage</button>
      </div>
      <section class="cat-grid">
        ${activeCats.map((c) => `
          <button class="cat-card" data-cat-expense="${esc(c.name)}" type="button">
            <div class="cat-icon" style="background:rgba(16,21,37,0.08);color:#101525;">${icon(c.id)}</div>
            <div><div style="font-weight:800;font-size:0.88rem;">${esc(c.name)}</div><div class="urdu-note">${esc(c.urdu || "")}</div></div>
          </button>
        `).join("")}
      </section>
    `;
  }

  /* UDHAAR */
  function renderUdhaar() {
    const tabs = `
      <div class="row-actions">
        <button class="chip-btn ${udhaarSub === "shops" ? "active" : ""}" data-usub="shops">Shops</button>
        <button class="chip-btn ${udhaarSub === "people" ? "active" : ""}" data-usub="people">People</button>
        <button class="chip-btn ${udhaarSub === "add-shop" ? "active" : ""}" data-usub="add-shop">+ Add Shop</button>
        <button class="chip-btn ${udhaarSub === "add-person" ? "active" : ""}" data-usub="add-person">+ Add Person</button>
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
              <div style="display:flex;gap:10px;align-items:center;">
                <div class="cat-icon" style="background:rgba(233,190,85,0.2);color:#7a5607;">${icon("shop")}</div>
                <div><div style="font-weight:800;">${esc(s.name)}</div><div style="font-size:0.76rem;color:var(--muted);">${esc(s.owner || "—")} ${s.phone ? "• " + esc(s.phone) : ""}</div></div>
              </div>
              <span class="badge-pill ${sum.creditMinor > 0 ? "badge-rec" : "badge-pay"}">${sum.creditMinor > 0 ? "Credit " + fmtPKR(sum.creditMinor) : fmtPKR(sum.outstandingMinor)}</span>
            </div>
            <div class="row-actions">
              <button class="chip-btn" data-shop-tx="${s.id}" data-tx-mode="shop_udhaar">+ Udhaar</button>
              <button class="chip-btn" data-shop-tx="${s.id}" data-tx-mode="shop_payment">Pay Bill</button>
              <button class="chip-btn" data-shop-details="${s.id}">Details</button>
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
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="cat-icon" style="background:var(--green-soft);color:var(--green);">${icon("people")}</div>
              <div><div style="font-weight:800;">${esc(p.name)}</div><div style="font-size:0.76rem;color:var(--muted);">Rec: ${fmtPKR(sum.receivableMinor)} • Pay: ${fmtPKR(sum.payableMinor)}</div></div>
            </div>
            <span class="badge-pill ${sum.netMinor >= 0 ? "badge-rec" : "badge-pay"}">${sum.netMinor >= 0 ? "Receivable" : "Payable"}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_gave">Gave</button>
            <button class="chip-btn" data-person-tx="${p.id}" data-tx-mode="person_took">Took</button>
            <button class="chip-btn" data-person-details="${p.id}">Details</button>
            <button class="chip-btn" data-edit-acc="person:${p.id}">Edit</button>
            <button class="chip-btn danger" data-archive-acc="person:${p.id}">Archive</button>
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
        <div class="field"><label>Phone (Optional)</label><input name="phone" value="${esc(existing?.phone || "")}" /></div>
        <div class="field"><label>Address (Optional)</label><input name="address" value="${esc(existing?.address || "")}" /></div>
        <div class="field"><label>Notes (Optional)</label><input name="notes" value="${esc(existing?.notes || "")}" /></div>
        <button class="btn-primary" type="submit">Save ${type === "shop" ? "Shop" : "Person"}</button>
      </form>`;
  }

  /* HISTORY */
  function renderHistory() {
    const filters = [
      ["all", "All"], ["income", "Income"], ["expense", "Expenses"],
      ["shop_udhaar", "Shop Udhaar"], ["shop_payment", "Shop Payments"],
      ["person_gave", "People Gave"], ["person_took", "People Took"], ["settlement", "Settlements"]
    ];
    const q = historySearch.trim().toLowerCase();
    const rows = db.transactions
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((t) => {
        if (historyFilter === "settlement") {
          if (!["person_received", "person_paid"].includes(t.type)) return false;
        } else if (historyFilter !== "all" && t.type !== historyFilter) return false;
        if (!q) return true;
        return `${t.description} ${t.notes} ${t.category || ""} ${t.source || ""} ${accountName(t)}`.toLowerCase().includes(q);
      });

    return `
      <div class="field"><input id="histSearchInput" placeholder="Search title, account, notes..." value="${esc(historySearch)}" /></div>
      <div class="chip-wrap">${filters.map(([k, l]) => `<button class="chip-btn ${historyFilter === k ? "active" : ""}" data-hfilter="${k}">${l}</button>`).join("")}</div>
      ${rows.length ? rows.map((t) => `
        <div class="list-card ${t.type === "income" ? "card-inc" : t.type === "expense" ? "card-exp" : "card-udh"}" data-tx-detail="${t.id}" style="cursor:pointer;">
          <div class="row-between">
            <div><div style="font-weight:800;">${esc(t.description || t.type)}</div><div style="font-size:0.74rem;color:var(--muted);">${esc(accountName(t))} • ${esc(t.type)} • ${esc(t.date)}</div></div>
            <span class="badge-pill ${t.type === "income" || t.type === "person_gave" ? "badge-rec" : "badge-pay"}">${fmtPKR(t.amountMinor)}</span>
          </div>
        </div>
      `).join("") : `<div class="list-card">No matching transactions.</div>`}
    `;
  }

  /* SETTINGS */
  function renderSettings() {
    const archived = [
      ...db.shops.filter((s) => s.archived).map((s) => ({ ...s, type: "shop" })),
      ...db.people.filter((p) => p.archived).map((p) => ({ ...p, type: "person" }))
    ];
    return `
      <div class="list-card">
        <div style="font-weight:800;">General &amp; Currency</div>
        <div style="font-size:0.82rem;color:var(--muted);">App: ${esc(db.settings.appName)} • Currency: PKR • Confirm Delete: ${db.settings.confirmDelete ? "ON" : "OFF"}</div>
        <button class="chip-btn" id="btnToggleConfirm">Toggle Delete Confirmation</button>
      </div>
      <div class="list-card">
        <div style="font-weight:800;">Data Backup &amp; Reports</div>
        <div class="row-actions">
          <button class="chip-btn" id="btnExportJson">Export JSON</button>
          <button class="chip-btn" id="btnExportCsv">Export CSV</button>
          <label class="chip-btn">Import JSON <input id="importJsonInput" type="file" accept=".json" hidden /></label>
        </div>
        <div style="font-size:0.75rem;color:var(--muted);">Last Backup: ${esc(db.settings.lastBackup || "Never")}</div>
      </div>
      <div class="list-card">
        <div style="font-weight:800;">Archived Accounts (${archived.length})</div>
        ${archived.length ? archived.map((a) => `<div class="row-between"><span>${esc(a.name)} (${a.type})</span><button class="chip-btn" data-restore-acc="${a.type}:${a.id}">Restore</button></div>`).join("") : `<div class="urdu-note">کوئی آرکائیو اکاؤنٹ نہیں</div>`}
      </div>
      <div class="list-card">
        <div style="font-weight:800;color:var(--red);">Safe Reset</div>
        <button class="chip-btn danger" id="btnSafeReset">Factory Reset (Backup Recommended)</button>
      </div>
    `;
  }

  function render() {
    document.querySelectorAll(".dock-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
    if (activeTab === "home") mainContent.innerHTML = renderHome();
    if (activeTab === "udhaar") mainContent.innerHTML = renderUdhaar();
    if (activeTab === "history") mainContent.innerHTML = renderHistory();
    if (activeTab === "settings") mainContent.innerHTML = renderSettings();
  }

  /* MODALS */
  function openTxModal(mode, accountId = null, existingTx = null) {
    const isIncome = mode === "income" || existingTx?.type === "income";
    const isExpense = mode === "expense" || existingTx?.type === "expense";
    const activeMode = existingTx ? existingTx.type : mode;
    const catOpts = db.categories.filter((c) => c.active !== false).map((c) => `<option value="${esc(c.name)}" ${existingTx?.category === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    const srcOpts = db.incomeSources.map((s) => `<option value="${esc(s)}" ${existingTx?.source === s ? "selected" : ""}>${esc(s)}</option>`).join("");

    openModal(`
      <h3 style="margin:0 0 10px;">${existingTx ? "Edit" : "New"} ${esc(activeMode.replace("_", " "))}</h3>
      <form id="txForm">
        <div class="field"><label>Amount (PKR) *</label><input name="amount" type="number" step="0.01" min="0.01" required value="${existingTx ? fromMinor(existingTx.amountMinor) : ""}" /></div>
        <div class="field"><label>Date *</label><input name="date" type="date" required value="${existingTx?.date || todayISO()}" /></div>
        ${isExpense ? `<div class="field"><label>Category</label><select name="category">${catOpts}</select></div>` : ""}
        ${isIncome ? `<div class="field"><label>Source</label><select name="source">${srcOpts}</select></div>` : ""}
        ${activeMode === "shop_payment" ? `<div class="field"><label>Payment Method</label><select name="paymentMethod"><option>Cash</option><option>Bank Transfer</option><option>JazzCash / Easypaisa</option></select></div>` : ""}
        <div class="field"><label>Description</label><input name="description" value="${esc(existingTx?.description || "")}" /></div>
        <div class="field"><label>Notes</label><input name="notes" value="${esc(existingTx?.notes || "")}" /></div>
        <button class="btn-primary" type="submit">Save Transaction</button>
      </form>
    `);

    modalCard.querySelector("#txForm").onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const minor = toMinor(fd.get("amount"));
      if (minor <= 0) return toast("Enter valid amount");
      const accType = activeMode.startsWith("shop_") ? "shop" : activeMode.startsWith("person_") ? "person" : "general";
      if (existingTx) {
        existingTx.amountMinor = minor;
        existingTx.date = String(fd.get("date"));
        existingTx.category = fd.get("category") || existingTx.category;
        existingTx.source = fd.get("source") || existingTx.source;
        existingTx.paymentMethod = fd.get("paymentMethod") || existingTx.paymentMethod;
        existingTx.description = String(fd.get("description") || activeMode);
        existingTx.notes = String(fd.get("notes") || "");
        existingTx.updatedAt = Date.now();
      } else {
        db.transactions.push({
          id: uid("tx"), type: activeMode, accountId, accountType: accType, amountMinor: minor,
          category: fd.get("category") || "Other", source: fd.get("source") || "Other",
          paymentMethod: fd.get("paymentMethod") || "Cash",
          date: String(fd.get("date")), description: String(fd.get("description") || activeMode),
          notes: String(fd.get("notes") || ""), createdAt: Date.now(), updatedAt: Date.now()
        });
      }
      closeModal(); commit(); toast("Saved");
    };
  }

  function openTxDetail(txId) {
    const t = db.transactions.find((x) => x.id === txId);
    if (!t) return;
    openModal(`
      <h3 style="margin:0 0 10px;">Transaction Details</h3>
      <div class="list-card">
        <div><strong>Amount:</strong> ${fmtPKR(t.amountMinor)}</div>
        <div><strong>Type:</strong> ${esc(t.type)} • <strong>Account:</strong> ${esc(accountName(t))}</div>
        <div><strong>Date:</strong> ${esc(t.date)} • <strong>ID:</strong> ${esc(t.id)}</div>
        <div><strong>Description:</strong> ${esc(t.description || "—")}</div>
        <div><strong>Notes:</strong> ${esc(t.notes || "—")}</div>
      </div>
      <div class="row-actions" style="margin-top:12px;">
        <button class="chip-btn" id="editTxBtn">Edit</button>
        <button class="chip-btn danger" id="delTxBtn">Delete</button>
      </div>
    `);
    modalCard.querySelector("#editTxBtn").onclick = () => { closeModal(); openTxModal(t.type, t.accountId, t); };
    modalCard.querySelector("#delTxBtn").onclick = () => {
      if (db.settings.confirmDelete && !confirm("Delete this transaction and recalculate balances?")) return;
      db.transactions = db.transactions.filter((x) => x.id !== t.id);
      closeModal(); commit(); toast("Deleted & recalculated");
    };
  }

  function openReportsModal() {
    const d = computeDashboard(db, rangeFilter);
    openModal(`
      <h3 style="margin:0 0 10px;">Analytics &amp; Reports</h3>
      <div class="chip-wrap">
        ${["all","today","week","month","year"].map((r) => `<button class="chip-btn ${rangeFilter === r ? "active" : ""}" data-range="${r}">${r.toUpperCase()}</button>`).join("")}
      </div>
      <div class="list-card" style="margin-bottom:10px;">
        <div>Income: <strong>${fmtPKR(d.incomeMinor)}</strong> • Expense: <strong>${fmtPKR(d.expenseMinor)}</strong></div>
        <div>Net Cash Flow: <strong>${fmtPKR(d.balanceMinor)}</strong> • Highest Expense: <strong>${fmtPKR(d.highestExpenseMinor)}</strong></div>
      </div>
      ${AKCharts.buildDualLineSVG(d.filtered)}
      <h4 style="margin:12px 0 6px;">Expense by Category</h4>
      ${AKCharts.buildBreakdownBars(d.byCategory, "badge-pay")}
      <h4 style="margin:12px 0 6px;">Income by Source</h4>
      ${AKCharts.buildBreakdownBars(d.bySource, "badge-rec")}
    `);
    modalCard.querySelectorAll("[data-range]").forEach((b) => { b.onclick = () => { rangeFilter = b.dataset.range; openReportsModal(); }; });
  }

  function openCalcModal() {
    const keys = ["7","8","9","/","4","5","6","*","1","2","3","-","C","⌫","%","=","0",".","(",")","+"];
    openModal(`
      <h3 style="margin:0 0 8px;">Safe Calculator</h3>
      <div class="calc-display" id="cDisp">${esc(calcExpr)}</div>
      <div class="calc-grid">${keys.map((k) => `<button class="calc-key ${["/","*","-","+","%"].includes(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`).join("")}</div>
      <div style="margin-top:10px;font-size:0.76rem;color:var(--muted);">${AKCalc.getHistory().slice(0, 4).map(esc).join(" • ") || "No history yet"}</div>
    `);
    modalCard.querySelectorAll(".calc-key").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k;
        if (k === "C") calcExpr = "0";
        else if (k === "⌫") calcExpr = calcExpr.length > 1 ? calcExpr.slice(0, -1) : "0";
        else if (k === "=") calcExpr = AKCalc.evaluate(calcExpr);
        else calcExpr = calcExpr === "0" && /[0-9(]/.test(k) ? k : calcExpr + k;
        modalCard.querySelector("#cDisp").textContent = calcExpr;
      };
    });
  }

  function exportJSON() {
    db.settings.lastBackup = new Date().toLocaleString();
    save(db);
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ak_khata_v8_${todayISO()}.json`; a.click();
    toast("JSON Backup Exported");
  }

  function exportCSV() {
    const header = "id,type,account,amount_pkr,date,category_or_source,description,notes";
    const lines = db.transactions.map((t) => [t.id, t.type, accountName(t), fromMinor(t.amountMinor), t.date, t.category || t.source || "", t.description, t.notes].map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ak_khata_v8_${todayISO()}.csv`; a.click();
    toast("CSV Exported");
  }

  /* EVENTS */
  document.querySelectorAll(".dock-item").forEach((b) => (b.onclick = () => { activeTab = b.dataset.tab; render(); }));
  document.getElementById("btnFab").onclick = () => openModal(`
    <h3 style="margin:0 0 10px;">Quick Actions</h3>
    <div class="cat-grid">
      <button class="cat-card" id="qaInc"><strong>+ Income</strong></button>
      <button class="cat-card" id="qaExp"><strong>- Expense</strong></button>
      <button class="cat-card" id="qaShop"><strong>Shop Udhaar</strong></button>
      <button class="cat-card" id="qaPerson"><strong>People Khata</strong></button>
    </div>
  `) || (
    modalCard.querySelector("#qaInc").onclick = () => { closeModal(); openTxModal("income"); },
    modalCard.querySelector("#qaExp").onclick = () => { closeModal(); openTxModal("expense"); },
    modalCard.querySelector("#qaShop").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "add-shop"; render(); },
    modalCard.querySelector("#qaPerson").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSub = "add-person"; render(); }
  );
  document.getElementById("btnCalc").onclick = openCalcModal;
  document.getElementById("btnChart").onclick = openReportsModal;
  document.getElementById("btnMenu").onclick = () => toggleDrawer(true);
  drawerBackdrop.onclick = () => toggleDrawer(false);
  modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };

  drawer.querySelectorAll(".drawer-link").forEach((b) => {
    b.onclick = () => {
      toggleDrawer(false);
      const a = b.dataset.action;
      if (a === "open-income") openTxModal("income");
      if (a === "open-expense") openTxModal("expense");
      if (a === "open-shop") { activeTab = "udhaar"; udhaarSub = "add-shop"; render(); }
      if (a === "open-person") { activeTab = "udhaar"; udhaarSub = "add-person"; render(); }
      if (a === "open-reports") openReportsModal();
      if (a === "export-json") exportJSON();
      if (a === "export-csv") exportCSV();
    };
  });

  mainContent.addEventListener("submit", (e) => {
    if (e.target.id === "accForm") {
      e.preventDefault();
      const fd = new FormData(e.target);
      const type = e.target.dataset.accType;
      const editId = e.target.dataset.accId;
      const list = type === "shop" ? db.shops : db.people;
      const payload = { name: String(fd.get("name")).trim(), owner: String(fd.get("owner") || "").trim(), phone: String(fd.get("phone") || "").trim(), address: String(fd.get("address") || "").trim(), notes: String(fd.get("notes") || "").trim() };
      if (!payload.name) return toast("Name required");
      if (editId) { const acc = list.find((x) => x.id === editId); if (acc) Object.assign(acc, payload); }
      else list.push({ id: uid(type), type, ...payload, createdAt: Date.now(), archived: false });
      udhaarSub = type === "shop" ? "shops" : "people";
      commit(); toast("Saved");
    }
  });

  mainContent.addEventListener("input", (e) => {
    if (e.target.id === "histSearchInput") { historySearch = e.target.value; render(); const el = document.getElementById("histSearchInput"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  });

  mainContent.addEventListener("click", (e) => {
    const detail = e.target.closest("[data-tx-detail]");
    if (detail && !e.target.closest("button")) return openTxDetail(detail.dataset.txDetail);
    const t = e.target.closest("button,label");
    if (!t) return;
    if (t.id === "heroAddIncome") return openTxModal("income");
    if (t.id === "heroAddExpense") return openTxModal("expense");
    if (t.id === "openShopsTab") { activeTab = "udhaar"; udhaarSub = "shops"; return render(); }
    if (t.id === "openPeopleTab") { activeTab = "udhaar"; udhaarSub = "people"; return render(); }
    if (t.dataset.usub) { udhaarSub = t.dataset.usub; return render(); }
    if (t.dataset.catExpense) { openTxModal("expense"); const sel = modalCard.querySelector('select[name="category"]'); if (sel) sel.value = t.dataset.catExpense; return; }
    if (t.dataset.shopTx) return openTxModal(t.dataset.txMode, t.dataset.shopTx);
    if (t.dataset.personTx) return openTxModal(t.dataset.txMode, t.dataset.personTx);
    if (t.dataset.shopDetails) {
      const s = db.shops.find((x) => x.id === t.dataset.shopDetails);
      const sum = computeShopSummary(db, s.id);
      return openModal(`<h3 style="margin:0 0 8px;">${esc(s.name)}</h3><div class="list-card"><div>Udhaar: ${fmtPKR(sum.totalUdhaarMinor)} • Paid: ${fmtPKR(sum.totalPaidMinor)} • Balance: ${fmtPKR(sum.outstandingMinor)}</div></div><div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.type)}</strong> — ${fmtPKR(x.amountMinor)} (${esc(x.date)})</div>`).join("") || "No transactions"}</div>`);
    }
    if (t.dataset.personDetails) {
      const p = db.people.find((x) => x.id === t.dataset.personDetails);
      const sum = computePersonSummary(db, p.id);
      return openModal(`<h3 style="margin:0 0 8px;">${esc(p.name)}</h3><div class="list-card"><div>Gave: ${fmtPKR(sum.gaveMinor)} • Took: ${fmtPKR(sum.tookMinor)} • Net: ${fmtPKR(sum.netMinor)}</div></div><div style="margin-top:10px;">${sum.transactions.map((x) => `<div class="list-card"><strong>${esc(x.type)}</strong> — ${fmtPKR(x.amountMinor)} (${esc(x.date)})</div>`).join("") || "No transactions"}</div>`);
    }
    if (t.dataset.editAcc) {
      const [type, id] = t.dataset.editAcc.split(":");
      const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id);
      if (acc) { activeTab = "udhaar"; udhaarSub = type === "shop" ? "shops" : "people"; mainContent.innerHTML = renderAccountForm(type, acc); }
    }
    if (t.dataset.archiveAcc) {
      const [type, id] = t.dataset.archiveAcc.split(":");
      if (db.settings.confirmDelete && !confirm("Archive this account? Past transactions remain safe and balances stay intact.")) return;
      const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id);
      if (acc) { acc.archived = true; commit(); toast("Archived"); }
    }
    if (t.dataset.restoreAcc) {
      const [type, id] = t.dataset.restoreAcc.split(":");
      const acc = (type === "shop" ? db.shops : db.people).find((x) => x.id === id);
      if (acc) { acc.archived = false; commit(); toast("Restored"); }
    }
    if (t.dataset.hfilter) { historyFilter = t.dataset.hfilter; return render(); }
    if (t.id === "btnToggleConfirm") { db.settings.confirmDelete = !db.settings.confirmDelete; commit(); return toast("Updated"); }
    if (t.id === "btnExportJson") return exportJSON();
    if (t.id === "btnExportCsv") return exportCSV();
    if (t.id === "btnSafeReset") {
      if (!confirm("Export JSON backup first? Click OK only to permanently reset AK Khata v8.0.")) return;
      localStorage.removeItem(AKStorage.KEY); db = load(); commit(); toast("Reset complete");
    }
    if (t.id === "btnManageCats") {
      const name = prompt("New Expense Category name:");
      if (!name) return;
      db.categories.push({ id: "other", name: name.trim(), urdu: "", active: true });
      commit(); toast("Category added");
    }
  });

  mainContent.addEventListener("change", (e) => {
    if (e.target.id === "importJsonInput" && e.target.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data || !Array.isArray(data.transactions)) return toast("Invalid backup JSON");
          db = { ...load(), ...data, version: 8 };
          commit(); toast("Backup restored");
        } catch { toast("Invalid JSON"); }
      };
      reader.readAsText(e.target.files[0]);
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
  }
  render();
})();
