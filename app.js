(() => {
  const { toMinor, fromMinor, uid, load, save, computeShopSummary, computePersonSummary } = AKStorage;
  const icon = (n, boxed = false) => (typeof AKIcons !== "undefined" ? AKIcons.get(n, boxed) : "");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const todayISO = () => new Date().toISOString().slice(0, 10);

  let db = load();
  let activeTab = "home";
  let screenView = null; // { kind: "category" | "shop" | "person", id: string }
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

  /* Balance stays intact even if a row is hidden from History */
  function computeBalanceTotals() {
    let incomeMinor = 0;
    let expenseMinor = 0;
    let shopOut = 0;
    let peopleRec = 0;
    let peoplePay = 0;

    for (const t of db.transactions) {
      if (t.type === "income") incomeMinor += t.amountMinor;
      if (t.type === "expense") expenseMinor += t.amountMinor;
    }
    for (const s of db.shops) {
      const sum = computeShopSummary(db, s.id);
      shopOut += sum.outstandingMinor;
    }
    for (const p of db.people) {
      const sum = computePersonSummary(db, p.id);
      if (sum.netMinor >= 0) peopleRec += sum.netMinor;
      else peoplePay += Math.abs(sum.netMinor);
    }
    return {
      incomeMinor,
      expenseMinor,
      balanceMinor: incomeMinor - expenseMinor,
      shopOutstandingMinor: shopOut,
      peopleReceivableMinor: peopleRec,
      peoplePayableMinor: peoplePay
    };
  }

  function accountName(tx) {
    if (tx.accountType === "shop") return db.shops.find((s) => s.id === tx.accountId)?.name || "Shop";
    if (tx.accountType === "person") return db.people.find((p) => p.id === tx.accountId)?.name || "Person";
    return tx.category || tx.source || "General";
  }

  /* HOME */
  function renderHome() {
    const dash = computeBalanceTotals();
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
          <div style="font-weight:900;">Shop Udhaar</div>
        </button>
        <button class="strip-card" id="openPeopleTab" type="button">
          <div class="strip-top">${icon("people", true)}<span class="badge-pill badge-rec">+${fmtPKR(dash.peopleReceivableMinor)}</span></div>
          <div class="row-between"><span style="font-weight:900;">People Khata</span><span class="badge-pill badge-pay">-${fmtPKR(dash.peoplePayableMinor)}</span></div>
        </button>
      </section>

      <div class="section-head">
        <span class="section-title">Expense Categories</span>
        <button class="chip-btn" id="btnManageCats" type="button">Manage</button>
      </div>
      <section class="cat-grid">
        ${activeCats.map((c) => `
          <button class="cat-card" data-open-cat-screen="${esc(c.name)}" type="button">
            <div class="cat-row">
              ${icon(c.id, true)}
              <div>
                <div style="font-weight:800;font-size:0.86rem;">${esc(c.name)}</div>
                <div class="urdu-note">${esc(c.urdu || "")}</div>
              </div>
            </div>
          </button>
        `).join("")}
      </section>
    `;
  }

  /* DEDICATED SCREENS (Category / Shop / Person) */
  function renderCategoryScreen(catName) {
    const txs = db.transactions
      .filter((t) => t.type === "expense" && t.category === catName)
      .sort((a, b) => b.createdAt - a.createdAt);
    const total = txs.reduce((s, t) => s + t.amountMinor, 0);
    return `
      <div class="screen-bar">
        <button class="chip-btn" id="btnBackScreen" type="button">← Back</button>
        <strong>${esc(catName)}</strong>
        <span class="badge-pill badge-gold">${fmtPKR(total)}</span>
      </div>
      <button class="btn-primary" id="catScreenAddBtn" type="button">+ Add Expense</button>
      ${txs.length ? txs.map((t) => `
        <div class="list-card card-exp">
          <div class="row-between">
            <div>
              <div style="font-weight:800;">${esc(t.itemName || t.description || catName)}</div>
              <div class="urdu-note">${esc(t.place || "مقام درج نہیں")} • ${esc(t.date)}</div>
            </div>
            <span class="badge-pill badge-pay">${fmtPKR(t.amountMinor)}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn" data-edit-tx="${t.id}">Edit</button>
            <button class="chip-btn danger" data-del-tx="${t.id}">Delete</button>
          </div>
        </div>
      `).join("") : `<div class="list-card"><div class="urdu-note">اس کیٹگری میں ابھی کوئی خرچ نہیں۔</div></div>`}
    `;
  }

  function renderShopScreen(shopId) {
    const s = db.shops.find((x) => x.id === shopId);
    if (!s) { screenView = null; return renderUdhaar(); }
    const sum = computeShopSummary(db, s.id);
    return `
      <div class="screen-bar">
        <button class="chip-btn" id="btnBackScreen" type="button">← Back</button>
        <strong>${esc(s.name)}</strong>
        <span class="badge-pill badge-gold">${fmtPKR(sum.outstandingMinor)}</span>
      </div>
      <div class="row-actions">
        <button class="btn-gold" data-shop-tx="${s.id}" data-tx-mode="shop_udhaar">+ چیز لکھیں</button>
        <button class="btn-primary" style="flex:1;" data-shop-tx="${s.id}" data-tx-mode="shop_payment">بل دیا</button>
      </div>
      <div class="row-actions">
        <button class="chip-btn" id="editShopScreenBtn">Edit</button>
        <button class="chip-btn" id="archShopScreenBtn">Archive</button>
        <button class="chip-btn danger" id="delShopScreenBtn">Delete Shop</button>
      </div>
      ${sum.transactions.length ? sum.transactions.map((x) => `
        <div class="list-card card-udh">
          <div class="row-between">
            <div>
              <div style="font-weight:800;">${esc(x.description)}</div>
              <div class="urdu-note">${x.type === "shop_payment" ? "ادائیگی" : "ادھار چیز"} • ${esc(x.date)}</div>
            </div>
            <span class="badge-pill ${x.type === "shop_payment" ? "badge-rec" : "badge-pay"}">${fmtPKR(x.amountMinor)}</span>
          </div>
        </div>
      `).join("") : `<div class="list-card"><div class="urdu-note">کوئی ریکارڈ موجود نہیں۔</div></div>`}
    `;
  }

  function renderPersonScreen(personId) {
    const p = db.people.find((x) => x.id === personId);
    if (!p) { screenView = null; return renderUdhaar(); }
    const sum = computePersonSummary(db, p.id);
    const net = sum.netMinor;
    return `
      <div class="screen-bar">
        <button class="chip-btn" id="btnBackScreen" type="button">← Back</button>
        <strong>${esc(p.name)}</strong>
        <span class="badge-pill badge-gold">${fmtPKR(Math.abs(net))}</span>
      </div>
      <div class="row-actions">
        <button class="btn-gold" data-person-tx="${p.id}" data-tx-mode="person_gave">پیسے دیے</button>
        <button class="btn-primary" style="flex:1;" data-person-tx="${p.id}" data-tx-mode="person_took">پیسے لیے</button>
      </div>
      <div class="row-actions">
        <button class="chip-btn" id="editPersonScreenBtn">Edit</button>
        <button class="chip-btn" id="archPersonScreenBtn">Archive</button>
        <button class="chip-btn danger" id="delPersonScreenBtn">Delete Person</button>
      </div>
      ${sum.transactions.length ? sum.transactions.map((x) => `
        <div class="list-card ${x.type === "person_gave" ? "card-inc" : "card-exp"}">
          <div class="row-between">
            <div>
              <div style="font-weight:800;">${x.type === "person_gave" ? "پیسے دیے" : "پیسے لیے"}</div>
              <div class="urdu-note">${esc(x.date)} ${x.notes ? "• " + esc(x.notes) : ""}</div>
            </div>
            <span class="badge-pill ${x.type === "person_gave" ? "badge-rec" : "badge-pay"}">${fmtPKR(x.amountMinor)}</span>
          </div>
        </div>
      `).join("") : `<div class="list-card"><div class="urdu-note">کوئی ریکارڈ موجود نہیں۔</div></div>`}
    `;
  }

  /* UDHAAR — Strictly Separate, Name + Amount Only */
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
        return `
          <div class="list-card card-udh" data-open-shop-screen="${s.id}" style="cursor:pointer;">
            <div class="row-between">
              <div class="cat-row">${icon("shop", true)}<span style="font-weight:900;font-size:0.96rem;">${esc(s.name)}</span></div>
              <span class="badge-pill badge-pay">${fmtPKR(sum.outstandingMinor)}</span>
            </div>
          </div>
        `;
      }).join("") : `<div class="list-card"><div class="urdu-note">کوئی دکان شامل نہیں۔</div></div>`);
    }

    const people = db.people.filter((p) => !p.archived);
    return topBar + (people.length ? people.map((p) => {
      const sum = computePersonSummary(db, p.id);
      const net = sum.netMinor;
      return `
        <div class="list-card ${net >= 0 ? "card-inc" : "card-exp"}" data-open-person-screen="${p.id}" style="cursor:pointer;">
          <div class="row-between">
            <div class="cat-row">${icon("people", true)}<span style="font-weight:900;font-size:0.96rem;">${esc(p.name)}</span></div>
            <span class="badge-pill ${net >= 0 ? "badge-rec" : "badge-pay"}">${fmtPKR(Math.abs(net))}</span>
          </div>
        </div>
      `;
    }).join("") : `<div class="list-card"><div class="urdu-note">کوئی فرد شامل نہیں۔</div></div>`);
  }

  function openQuickAddAccount(type, existing = null) {
    openModal(`
      <h3 style="margin:0 0 10px;">${existing ? "Edit" : "New"} ${type === "shop" ? "Shop" : "Person"}</h3>
      <form id="quickAccForm">
        <div class="field"><label>Name *</label><input name="name" required value="${esc(existing?.name || "")}" /></div>
        <button class="btn-primary" type="submit">Save</button>
      </form>
    `);
    modalCard.querySelector("#quickAccForm").onsubmit = (e) => {
      e.preventDefault();
      const name = String(new FormData(e.target).get("name") || "").trim();
      if (!name) return toast("Name required");
      const list = type === "shop" ? db.shops : db.people;
      if (existing) existing.name = name;
      else list.push({ id: uid(type), type, name, createdAt: Date.now(), archived: false });
      closeModal(); commit(); toast("Saved");
    };
  }

  function openTxModal(mode, accountId = null, existingTx = null, presetCat = "") {
    const activeMode = existingTx ? existingTx.type : mode;
    const isExpense = activeMode === "expense";
    const isIncome = activeMode === "income";
    const isShopItem = activeMode === "shop_udhaar";
    const catOpts = db.categories.filter((c) => c.active !== false).map((c) => `<option value="${esc(c.name)}" ${(existingTx?.category || presetCat) === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    const srcOpts = db.incomeSources.map((s) => `<option value="${esc(s)}" ${existingTx?.source === s ? "selected" : ""}>${esc(s)}</option>`).join("");

    openModal(`
      <h3 style="margin:0 0 10px;">${existingTx ? "Edit" : "New"} ${esc(activeMode.replace("_", " "))}</h3>
      <form id="txForm">
        ${(isShopItem || isExpense) ? `<div class="field"><label>${isShopItem ? "چیز کا نام *" : "عنوان *"}</label><input name="itemName" required value="${esc(existingTx?.itemName || existingTx?.description || "")}" /></div>` : ""}
        <div class="field"><label>Amount (PKR) *</label><input name="amount" type="number" step="0.01" min="0.01" required value="${existingTx ? fromMinor(existingTx.amountMinor) : ""}" /></div>
        <div class="field"><label>Date *</label><input name="date" type="date" required value="${existingTx?.date || todayISO()}" /></div>
        ${isExpense ? `<div class="field"><label>Category</label><select name="category">${catOpts}</select></div>` : ""}
        ${isExpense ? `<div class="field"><label>کہاں خرچ ہوا</label><input name="place" value="${esc(existingTx?.place || "")}" /></div>` : ""}
        ${isIncome ? `<div class="field"><label>Source</label><select name="source">${srcOpts}</select></div>` : ""}
        <div class="field"><label>Notes</label><input name="notes" value="${esc(existingTx?.notes || "")}" /></div>
        <button class="btn-primary" type="submit">Save</button>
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
          itemName, place: String(fd.get("place") || ""),
          description: desc, notes: String(fd.get("notes") || ""), updatedAt: Date.now()
        });
      } else {
        db.transactions.push({
          id: uid("tx"), type: activeMode, accountId, accountType: accType, amountMinor: minor,
          category: fd.get("category") || presetCat || "Other", source: fd.get("source") || "Other",
          itemName, place: String(fd.get("place") || ""),
          date: String(fd.get("date")), description: desc, notes: String(fd.get("notes") || ""),
          historyHidden: false, createdAt: Date.now(), updatedAt: Date.now()
        });
      }
      closeModal(); commit(); toast("Saved");
    };
  }

  /* HISTORY — Deleting from History does NOT change Balance */
  function renderHistory() {
    const filters = [["all","All"],["income","Income"],["expense","Expenses"],["shop_udhaar","Shop Udhaar"],["shop_payment","Shop Paid"],["person_gave","Gave"],["person_took","Took"]];
    const q = historySearch.trim().toLowerCase();
    const rows = db.transactions
      .filter((t) => !t.historyHidden)
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((t) => {
        if (historyFilter !== "all" && t.type !== historyFilter) return false;
        if (!q) return true;
        return `${t.description} ${t.place || ""} ${t.notes} ${accountName(t)}`.toLowerCase().includes(q);
      });
    return `
      <div class="field"><input id="histSearchInput" placeholder="Search..." value="${esc(historySearch)}" /></div>
      <div class="chip-wrap">${filters.map(([k, l]) => `<button class="chip-btn ${historyFilter === k ? "active" : ""}" data-hfilter="${k}">${l}</button>`).join("")}</div>
      ${rows.length ? rows.map((t) => `
        <div class="list-card ${t.type === "income" ? "card-inc" : t.type === "expense" ? "card-exp" : "card-udh"}">
          <div class="row-between">
            <div><div style="font-weight:800;">${esc(t.description)}</div><div class="urdu-note">${esc(accountName(t))} • ${esc(t.date)}</div></div>
            <span class="badge-pill ${t.type === "income" || t.type === "person_gave" ? "badge-rec" : "badge-pay"}">${fmtPKR(t.amountMinor)}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn danger" data-hide-hist="${t.id}">Delete from History</button>
          </div>
        </div>
      `).join("") : `<div class="list-card">No transactions.</div>`}
    `;
  }

  function renderSettings() {
    const archived = [...db.shops.filter((s) => s.archived).map((s) => ({ ...s, type: "shop" })), ...db.people.filter((p) => p.archived).map((p) => ({ ...p, type: "person" }))];
    return `
      <div class="list-card"><div style="font-weight:800;">Backup &amp; Reports</div><div class="row-actions"><button class="chip-btn" id="btnExportJson">Export JSON</button><button class="chip-btn" id="btnExportCsv">Export CSV</button><label class="chip-btn">Import JSON <input id="importJsonInput" type="file" accept=".json" hidden /></label></div></div>
      <div class="list-card"><div style="font-weight:800;">Archived (${archived.length})</div>${archived.map((a) => `<div class="row-between"><span>${esc(a.name)}</span><button class="chip-btn" data-restore-acc="${a.type}:${a.id}">Restore</button></div>`).join("") || `<div class="urdu-note">کوئی آرکائیو نہیں</div>`}</div>
      <div class="list-card"><button class="chip-btn danger" id="btnSafeReset">Factory Reset</button></div>
    `;
  }

  function render() {
    document.querySelectorAll(".dock-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
    if (screenView) {
      if (screenView.kind === "category") mainContent.innerHTML = renderCategoryScreen(screenView.id);
      if (screenView.kind === "shop") mainContent.innerHTML = renderShopScreen(screenView.id);
      if (screenView.kind === "person") mainContent.innerHTML = renderPersonScreen(screenView.id);
      return;
    }
    if (activeTab === "home") mainContent.innerHTML = renderHome();
    if (activeTab === "udhaar") mainContent.innerHTML = renderUdhaar();
    if (activeTab === "history") mainContent.innerHTML = renderHistory();
    if (activeTab === "settings") mainContent.innerHTML = renderSettings();
  }

  function openReportsModal() {
    const d = computeBalanceTotals();
    openModal(`
      <h3 style="margin:0 0 10px;">Summary</h3>
      <div class="list-card">Income: <strong>${fmtPKR(d.incomeMinor)}</strong> • Expense: <strong>${fmtPKR(d.expenseMinor)}</strong> • Balance: <strong>${fmtPKR(d.balanceMinor)}</strong></div>
    `);
  }

  function openCalcModal() {
    const keys = ["7","8","9","/","4","5","6","*","1","2","3","-","C","⌫","%","=","0",".","(",")","+"];
    openModal(`<h3 style="margin:0 0 8px;">Calculator</h3><div class="calc-display" id="cDisp">${esc(calcExpr)}</div><div class="calc-grid">${keys.map((k) => `<button class="calc-key ${["/","*","-","+","%"].includes(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`).join("")}</div>`);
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
    const header = "id,type,account,desc,place,amount_pkr,date";
    const lines = db.transactions.map((t) => [t.id, t.type, accountName(t), t.description, t.place || "", fromMinor(t.amountMinor), t.date].map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[header, ...lines].join("\n")], { type: "text/csv" }));
    a.download = `ak_khata_v8_${todayISO()}.csv`; a.click(); toast("CSV Exported");
  }

  document.querySelectorAll(".dock-item").forEach((b) => (b.onclick = () => { screenView = null; activeTab = b.dataset.tab; render(); }));
  document.getElementById("btnFab").onclick = () => {
    openModal(`<h3 style="margin:0 0 10px;">Quick Actions</h3><div class="cat-grid"><button class="cat-card" id="qaInc"><strong>💵 + Income</strong></button><button class="cat-card" id="qaExp"><strong>🧾 - Expense</strong></button><button class="cat-card" id="qaShop"><strong>🏪 + Shop</strong></button><button class="cat-card" id="qaPerson"><strong>👥 + Person</strong></button></div>`);
    modalCard.querySelector("#qaInc").onclick = () => { closeModal(); openTxModal("income"); };
    modalCard.querySelector("#qaExp").onclick = () => { closeModal(); openTxModal("expense"); };
    modalCard.querySelector("#qaShop").onclick = () => { closeModal(); screenView = null; activeTab = "udhaar"; udhaarSub = "shops"; render(); openQuickAddAccount("shop"); };
    modalCard.querySelector("#qaPerson").onclick = () => { closeModal(); screenView = null; activeTab = "udhaar"; udhaarSub = "people"; render(); openQuickAddAccount("person"); };
  };
  document.getElementById("btnCalc").onclick = openCalcModal;
  document.getElementById("btnChart").onclick = openReportsModal;
  document.getElementById("btnMenu").onclick = () => toggleDrawer(true);
  drawerBackdrop.onclick = () => toggleDrawer(false);
  modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };
  drawer.querySelectorAll(".drawer-link").forEach((b) => (b.onclick = () => {
    toggleDrawer(false); screenView = null; const a = b.dataset.action;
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
    const t = e.target.closest("button,label");
    if (t && t.id === "btnBackScreen") { screenView = null; return render(); }
    if (t && t.id === "catScreenAddBtn" && screenView?.kind === "category") return openTxModal("expense", null, null, screenView.id);
    if (t && t.dataset.editTx) { const tx = db.transactions.find((x) => x.id === t.dataset.editTx); if (tx) return openTxModal(tx.type, tx.accountId, tx); }
    if (t && t.dataset.delTx) {
      if (db.settings.confirmDelete && !confirm("Delete expense?")) return;
      db.transactions = db.transactions.filter((x) => x.id !== t.dataset.delTx);
      return commit();
    }
    if (t && t.dataset.hideHist) {
      const tx = db.transactions.find((x) => x.id === t.dataset.hideHist);
      if (tx) { tx.historyHidden = true; commit(); toast("Removed from History (Balance kept)"); }
      return;
    }

    if (screenView?.kind === "shop" && t) {
      const s = db.shops.find((x) => x.id === screenView.id);
      if (!s) return;
      if (t.dataset.shopTx) return openTxModal(t.dataset.txMode, s.id);
      if (t.id === "editShopScreenBtn") return openQuickAddAccount("shop", s);
      if (t.id === "archShopScreenBtn") { s.archived = true; screenView = null; commit(); return toast("Archived"); }
      if (t.id === "delShopScreenBtn") {
        if (!confirm("Permanently delete this shop?")) return;
        db.shops = db.shops.filter((x) => x.id !== s.id);
        db.transactions = db.transactions.filter((x) => !(x.accountType === "shop" && x.accountId === s.id));
        screenView = null; commit(); return toast("Shop deleted");
      }
    }

    if (screenView?.kind === "person" && t) {
      const p = db.people.find((x) => x.id === screenView.id);
      if (!p) return;
      if (t.dataset.personTx) return openTxModal(t.dataset.txMode, p.id);
      if (t.id === "editPersonScreenBtn") return openQuickAddAccount("person", p);
      if (t.id === "archPersonScreenBtn") { p.archived = true; screenView = null; commit(); return toast("Archived"); }
      if (t.id === "delPersonScreenBtn") {
        if (!confirm("Permanently delete this person?")) return;
        db.people = db.people.filter((x) => x.id !== p.id);
        db.transactions = db.transactions.filter((x) => !(x.accountType === "person" && x.accountId === p.id));
        screenView = null; commit(); return toast("Person deleted");
      }
    }

    const catCard = e.target.closest("[data-open-cat-screen]");
    if (catCard) { screenView = { kind: "category", id: catCard.dataset.openCatScreen }; return render(); }
    const shopCard = e.target.closest("[data-open-shop-screen]");
    if (shopCard) { screenView = { kind: "shop", id: shopCard.dataset.openShopScreen }; return render(); }
    const personCard = e.target.closest("[data-open-person-screen]");
    if (personCard) { screenView = { kind: "person", id: personCard.dataset.openPersonScreen }; return render(); }

    if (!t) return;
    if (t.id === "btnQuickAddAcc") return openQuickAddAccount(udhaarSub === "shops" ? "shop" : "person");
    if (t.id === "heroAddIncome") return openTxModal("income");
    if (t.id === "heroAddExpense") return openTxModal("expense");
    if (t.id === "openShopsTab") { screenView = null; activeTab = "udhaar"; udhaarSub = "shops"; return render(); }
    if (t.id === "openPeopleTab") { screenView = null; activeTab = "udhaar"; udhaarSub = "people"; return render(); }
    if (t.dataset.usub) { udhaarSub = t.dataset.usub; return render(); }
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
