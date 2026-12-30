(() => {
  const { safeNum, loadAll, saveAll } = AKStorage;
  const icon = (name) => (typeof AKIcons !== "undefined" ? AKIcons.get(name) : "");

  let state = loadAll();
  let activeTab = "home";
  let udhaarSubTab = "shops";
  let calcExpr = "0";

  const mainContent = document.getElementById("mainContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalCard = document.getElementById("modalCard");
  const drawer = document.getElementById("sideDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const toastEl = document.getElementById("toast");

  const fmt = (n) => `Rs. ${safeNum(n).toLocaleString("en-PK")}`;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.add("hidden"), 2200);
  }

  function persistAndRender() {
    saveAll(state);
    render();
  }

  function openModal(html) {
    modalCard.innerHTML = html;
    modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("hidden");
    modalCard.innerHTML = "";
  }

  function toggleDrawer(open) {
    drawer.classList.toggle("open", open);
    drawerBackdrop.classList.toggle("hidden", !open);
  }

  function renderHome() {
    const shopDue = state.shops.reduce((s, x) => s + safeNum(x.balance), 0);
    const peopleRec = state.people.filter(p => safeNum(p.balance) >= 0).reduce((s, p) => s + safeNum(p.balance), 0);
    const peoplePay = state.people.filter(p => safeNum(p.balance) < 0).reduce((s, p) => s + Math.abs(safeNum(p.balance)), 0);

    const catCards = state.categories.map(c => `
      <button class="cat-card" data-cat-expense="${c.id}" type="button">
        <div class="cat-icon" style="background:${c.color}18;color:${c.color};">${icon(c.id) || c.name[0]}</div>
        <div>
          <div style="font-weight:700;font-size:0.9rem;">${c.name}</div>
          <div class="urdu-note">${c.urdu || ""}</div>
        </div>
      </button>
    `).join("");

    return `
      <section class="bento-hero">
        <div class="hero-top">
          <span class="hero-label">Available Balance</span>
          <span class="badge-pill badge-gold">${icon("wallet")} AK V6</span>
        </div>
        <div class="hero-balance">${fmt(state.stats.balance)}</div>
        <div class="hero-actions">
          <button class="btn-gold" id="heroAddIncome" type="button">+ Add Income</button>
          <button class="btn-ghost" id="heroAddExpense" type="button">- Add Expense</button>
        </div>
      </section>

      <section class="bento-row">
        <div class="mini-card">
          <div class="mini-label">${icon("income")} Total Income</div>
          <div class="mini-val val-inc">${fmt(state.stats.totalIncome)}</div>
        </div>
        <div class="mini-card">
          <div class="mini-label">${icon("expense")} Total Expense</div>
          <div class="mini-val val-exp">${fmt(state.stats.totalExpense)}</div>
        </div>
      </section>

      <section class="cat-grid">
        <button class="cat-card" id="openShopsTab" type="button">
          <div class="cat-icon" style="background:#fef3c7;color:#92400e;">${icon("shop")}</div>
          <div style="font-weight:800;">Shop Udhaar</div>
          <span class="badge-pill badge-pay">${fmt(shopDue)}</span>
        </button>
        <button class="cat-card" id="openPeopleTab" type="button">
          <div class="cat-icon" style="background:#d1fae5;color:#065f46;">${icon("people")}</div>
          <div style="font-weight:800;">People Khata</div>
          <div class="row-actions" style="margin:0;">
            <span class="badge-pill badge-rec">+${fmt(peopleRec)}</span>
            <span class="badge-pill badge-pay">-${fmt(peoplePay)}</span>
          </div>
        </button>
      </section>

      <div class="section-head">
        <span class="section-title">Expense Categories</span>
        <button class="chip-btn" id="btnAddCategory" type="button">+ Category</button>
      </div>
      <section class="cat-grid">${catCards}</section>
    `;
  }

  function renderUdhaar() {
    const shopRows = state.shops.length ? state.shops.map(s => `
      <div class="list-card">
        <div class="row-between">
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="cat-icon" style="background:#fef3c7;color:#92400e;">${icon("shop")}</div>
            <div>
              <div style="font-weight:800;">${s.name}</div>
              <div style="font-size:0.78rem;color:var(--muted);">${s.owner || ""} • ${s.phone || ""}</div>
            </div>
          </div>
          <span class="badge-pill badge-pay">${fmt(s.balance)}</span>
        </div>
        <div class="row-actions">
          <button class="chip-btn" data-shop-udhaar="${s.id}">+ Udhaar</button>
          <button class="chip-btn" data-shop-pay="${s.id}">Pay Bill</button>
          <button class="chip-btn" data-shop-edit="${s.id}">Edit</button>
          ${s.phone ? `<a class="chip-btn" href="tel:${s.phone}">Call</a><a class="chip-btn" target="_blank" rel="noopener" href="https://wa.me/${s.phone.replace(/\D/g, "")}">WhatsApp</a>` : ""}
        </div>
      </div>
    `).join("") : `<div class="list-card">No shops added yet.</div>`;

    const peopleRows = state.people.length ? state.people.map(p => {
      const bal = safeNum(p.balance);
      const isRec = bal >= 0;
      return `
        <div class="list-card">
          <div class="row-between">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="cat-icon" style="background:#d1fae5;color:#065f46;">${icon("people")}</div>
              <div>
                <div style="font-weight:800;">${p.name}</div>
                <div style="font-size:0.78rem;color:var(--muted);">${p.phone || ""}</div>
              </div>
            </div>
            <span class="badge-pill ${isRec ? "badge-rec" : "badge-pay"}">${isRec ? "Receivable" : "Payable"} ${fmt(Math.abs(bal))}</span>
          </div>
          <div class="row-actions">
            <button class="chip-btn" data-person-give="${p.id}">Gave (لینے ہیں)</button>
            <button class="chip-btn" data-person-take="${p.id}">Took (دینے ہیں)</button>
            ${p.phone ? `<a class="chip-btn" href="tel:${p.phone}">Call</a><a class="chip-btn" target="_blank" rel="noopener" href="https://wa.me/${p.phone.replace(/\D/g, "")}">WhatsApp</a>` : ""}
          </div>
        </div>
      `;
    }).join("") : `<div class="list-card">No people added yet.</div>`;

    return `
      <div class="row-actions">
        <button class="chip-btn ${udhaarSubTab === "shops" ? "active" : ""}" id="subShops">Shops (${state.shops.length})</button>
        <button class="chip-btn ${udhaarSubTab === "people" ? "active" : ""}" id="subPeople">People (${state.people.length})</button>
        <button class="btn-gold" style="margin-left:auto;" id="btnNewLedger">+ Add ${udhaarSubTab === "shops" ? "Shop" : "Person"}</button>
      </div>
      ${udhaarSubTab === "shops" ? shopRows : peopleRows}
    `;
  }

  function renderHistory() {
    const rows = state.history.length ? state.history.map(h => `
      <div class="list-card">
        <div class="row-between">
          <div>
            <div style="font-weight:700;">${h.title}</div>
            <div style="font-size:0.74rem;color:var(--muted);">${h.tag || h.type} • ${new Date(h.date).toLocaleDateString()}</div>
          </div>
          <div class="row-actions" style="margin:0;">
            <span class="badge-pill ${h.type === "income" ? "badge-rec" : "badge-pay"}">${h.type === "income" ? "+" : "-"}${fmt(h.amount)}</span>
            <button class="chip-btn danger" data-del-hist="${h.id}">✕</button>
          </div>
        </div>
      </div>
    `).join("") : `<div class="list-card">History is empty. Balances remain untouched.</div>`;

    return `
      <div class="section-head">
        <span class="section-title">Activity History (Safe Clear)</span>
        <button class="chip-btn danger" id="btnClearHistory">Clear History</button>
      </div>
      ${rows}
    `;
  }

  function renderSettings() {
    return `
      <div class="list-card">
        <div style="font-weight:800;">Backup &amp; Restore (JSON)</div>
        <div class="row-actions">
          <button class="chip-btn" id="btnExportJson">Export JSON</button>
          <label class="chip-btn" style="cursor:pointer;">
            Import JSON <input id="importJsonFile" type="file" accept=".json" hidden />
          </label>
        </div>
      </div>
      <div class="list-card">
        <div style="font-weight:800;color:#dc2626;">Reset All Data</div>
        <button class="chip-btn danger" id="btnResetAll">Factory Reset</button>
      </div>
    `;
  }

  function render() {
    document.querySelectorAll(".dock-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === activeTab);
    });
    if (activeTab === "home") mainContent.innerHTML = renderHome();
    if (activeTab === "udhaar") mainContent.innerHTML = renderUdhaar();
    if (activeTab === "history") mainContent.innerHTML = renderHistory();
    if (activeTab === "settings") mainContent.innerHTML = renderSettings();
  }

  function openIncomeModal() {
    const sources = ["Salary", "Business", "Freelance", "Gift", "Loan Return", "Other"];
    openModal(`
      <h3 style="margin:0 0 12px;">Add Income <span class="urdu-note">آمدنی شامل کریں</span></h3>
      <div class="field"><label>Amount (Rs.)</label><input id="incAmt" type="number" min="1" step="any" placeholder="0" /></div>
      <div class="chip-wrap" id="incChips">
        ${sources.map((s, i) => `<button type="button" class="chip-btn ${i === 0 ? "active" : ""}" data-src="${s}">${s}</button>`).join("")}
      </div>
      <div class="field"><label>Note</label><input id="incNote" type="text" placeholder="Optional note" /></div>
      <button class="btn-primary" id="saveIncome" type="button">Save Income</button>
    `);
    let selected = "Salary";
    modalCard.querySelectorAll("#incChips .chip-btn").forEach(b => {
      b.onclick = () => {
        selected = b.dataset.src;
        modalCard.querySelectorAll("#incChips .chip-btn").forEach(x => x.classList.remove("active"));
        b.classList.add("active");
      };
    });
    modalCard.querySelector("#saveIncome").onclick = () => {
      const amt = safeNum(modalCard.querySelector("#incAmt").value);
      if (amt <= 0) return toast("Enter valid amount");
      const note = modalCard.querySelector("#incNote").value.trim();
      state.stats.balance += amt;
      state.stats.totalIncome += amt;
      state.history.unshift({ id: Date.now(), type: "income", tag: selected, title: note || selected, amount: amt, date: Date.now() });
      closeModal();
      persistAndRender();
      toast("Income added");
    };
  }

  function openExpenseModal(defaultCat = "") {
    const opts = state.categories.map(c => `<option value="${c.name}" ${c.name === defaultCat ? "selected" : ""}>${c.name}</option>`).join("");
    openModal(`
      <h3 style="margin:0 0 12px;">Add Expense <span class="urdu-note">خرچ درج کریں</span></h3>
      <div class="field"><label>Amount (Rs.)</label><input id="expAmt" type="number" min="1" step="any" placeholder="0" /></div>
      <div class="field"><label>Category</label><select id="expCat">${opts}</select></div>
      <div class="field"><label>Note</label><input id="expNote" type="text" placeholder="Details" /></div>
      <button class="btn-primary" id="saveExpense" type="button">Save Expense</button>
    `);
    modalCard.querySelector("#saveExpense").onclick = () => {
      const amt = safeNum(modalCard.querySelector("#expAmt").value);
      if (amt <= 0) return toast("Enter valid amount");
      const cat = modalCard.querySelector("#expCat").value;
      const note = modalCard.querySelector("#expNote").value.trim();
      state.stats.balance -= amt;
      state.stats.totalExpense += amt;
      state.history.unshift({ id: Date.now(), type: "expense", tag: cat, title: note || cat, amount: amt, date: Date.now() });
      closeModal();
      persistAndRender();
      toast("Expense saved");
    };
  }

  function openQuickSheet() {
    openModal(`
      <h3 style="margin:0 0 12px;">Quick Actions</h3>
      <div class="cat-grid">
        <button class="cat-card" id="qaInc" type="button"><div class="cat-icon" style="background:#d1fae5;color:#065f46;">${icon("income")}</div><strong>+ Income</strong><span class="urdu-note">آمدنی</span></button>
        <button class="cat-card" id="qaExp" type="button"><div class="cat-icon" style="background:#fee2e2;color:#991b1b;">${icon("expense")}</div><strong>- Expense</strong><span class="urdu-note">خرچ</span></button>
        <button class="cat-card" id="qaShop" type="button"><div class="cat-icon" style="background:#fef3c7;color:#92400e;">${icon("shop")}</div><strong>Shop Udhaar</strong><span class="urdu-note">دکان</span></button>
        <button class="cat-card" id="qaPerson" type="button"><div class="cat-icon" style="background:#e0f2fe;color:#075985;">${icon("people")}</div><strong>People Khata</strong><span class="urdu-note">افراد</span></button>
      </div>
    `);
    modalCard.querySelector("#qaInc").onclick = () => { closeModal(); openIncomeModal(); };
    modalCard.querySelector("#qaExp").onclick = () => { closeModal(); openExpenseModal(); };
    modalCard.querySelector("#qaShop").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSubTab = "shops"; render(); openShopModal(); };
    modalCard.querySelector("#qaPerson").onclick = () => { closeModal(); activeTab = "udhaar"; udhaarSubTab = "people"; render(); openPersonModal(); };
  }

  function openShopModal(existing = null) {
    openModal(`
      <h3 style="margin:0 0 12px;">${existing ? "Edit Shop" : "Add Shop"}</h3>
      <div class="field"><label>Shop Name</label><input id="sName" value="${existing?.name || ""}" /></div>
      <div class="field"><label>Shopkeeper</label><input id="sOwner" value="${existing?.owner || ""}" /></div>
      <div class="field"><label>Phone</label><input id="sPhone" value="${existing?.phone || ""}" /></div>
      <button class="btn-primary" id="saveShop" type="button">Save Shop</button>
    `);
    modalCard.querySelector("#saveShop").onclick = () => {
      const name = modalCard.querySelector("#sName").value.trim();
      if (!name) return toast("Shop name required");
      const owner = modalCard.querySelector("#sOwner").value.trim();
      const phone = modalCard.querySelector("#sPhone").value.trim();
      if (existing) {
        existing.name = name; existing.owner = owner; existing.phone = phone;
      } else {
        state.shops.push({ id: Date.now(), name, owner, phone, balance: 0 });
      }
      closeModal();
      persistAndRender();
      toast("Shop saved");
    };
  }

  function openPersonModal() {
    openModal(`
      <h3 style="margin:0 0 12px;">Add Person</h3>
      <div class="field"><label>Name</label><input id="pName" /></div>
      <div class="field"><label>Phone</label><input id="pPhone" /></div>
      <button class="btn-primary" id="savePerson" type="button">Save Person</button>
    `);
    modalCard.querySelector("#savePerson").onclick = () => {
      const name = modalCard.querySelector("#pName").value.trim();
      if (!name) return toast("Name required");
      const phone = modalCard.querySelector("#pPhone").value.trim();
      state.people.push({ id: Date.now(), name, phone, balance: 0 });
      closeModal();
      persistAndRender();
      toast("Person saved");
    };
  }

  function openCalculator() {
    const keys = ["7","8","9","/","4","5","6","*","1","2","3","-","C","0","=","+"];
    openModal(`
      <h3 style="margin:0 0 10px;">Calculator</h3>
      <div class="calc-display" id="calcDisp">${calcExpr}</div>
      <div class="calc-grid">
        ${keys.map(k => `<button class="calc-key ${["/","*","-","+"].includes(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`).join("")}
      </div>
    `);
    modalCard.querySelectorAll(".calc-key").forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.k;
        if (k === "C") calcExpr = "0";
        else if (k === "=") {
          try {
            const res = Function(`"use strict"; return (${calcExpr.replace(/[^0-9+\-*/().]/g, "")})`)();
            calcExpr = Number.isFinite(res) ? String(res) : "0";
          } catch { calcExpr = "0"; }
        } else calcExpr = calcExpr === "0" ? k : calcExpr + k;
        modalCard.querySelector("#calcDisp").textContent = calcExpr;
      };
    });
  }

  function openChartModal() {
    openModal(`
      <h3 style="margin:0 0 10px;">Income vs Expense Chart</h3>
      ${AKCharts.buildDualLineSVG(state.history)}
    `);
  }

  // Events
  document.querySelectorAll(".dock-item").forEach(btn => {
    btn.onclick = () => { activeTab = btn.dataset.tab; render(); };
  });
  document.getElementById("btnFab").onclick = openQuickSheet;
  document.getElementById("btnCalc").onclick = openCalculator;
  document.getElementById("btnChart").onclick = openChartModal;
  document.getElementById("btnMenu").onclick = () => toggleDrawer(true);
  drawerBackdrop.onclick = () => toggleDrawer(false);
  modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };

  drawer.querySelectorAll(".drawer-link").forEach(btn => {
    btn.onclick = () => {
      toggleDrawer(false);
      const a = btn.dataset.action;
      if (a === "open-income") openIncomeModal();
      if (a === "open-expense") openExpenseModal();
      if (a === "open-shop") { activeTab = "udhaar"; udhaarSubTab = "shops"; render(); openShopModal(); }
      if (a === "open-person") { activeTab = "udhaar"; udhaarSubTab = "people"; render(); openPersonModal(); }
      if (a === "open-chart") openChartModal();
      if (a === "export-json") exportBackup();
    };
  });

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ak_khata_backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    toast("Backup exported");
  }

  mainContent.addEventListener("click", (e) => {
    const t = e.target.closest("button,label");
    if (!t) return;
    if (t.id === "heroAddIncome") return openIncomeModal();
    if (t.id === "heroAddExpense") return openExpenseModal();
    if (t.id === "openShopsTab") { activeTab = "udhaar"; udhaarSubTab = "shops"; return render(); }
    if (t.id === "openPeopleTab") { activeTab = "udhaar"; udhaarSubTab = "people"; return render(); }
    if (t.id === "subShops") { udhaarSubTab = "shops"; return render(); }
    if (t.id === "subPeople") { udhaarSubTab = "people"; return render(); }
    if (t.id === "btnNewLedger") return udhaarSubTab === "shops" ? openShopModal() : openPersonModal();
    if (t.id === "btnExportJson") return exportBackup();
    if (t.id === "btnResetAll") {
      if (confirm("Reset all data?")) { localStorage.clear(); state = loadAll(); persistAndRender(); toast("Reset complete"); }
    }
    if (t.id === "btnClearHistory") {
      state.history = [];
      persistAndRender();
      toast("History cleared (Balances safe)");
    }
    if (t.dataset.delHist) {
      state.history = state.history.filter(x => String(x.id) !== String(t.dataset.delHist));
      persistAndRender();
      toast("Entry removed");
    }
    if (t.dataset.catExpense) {
      const cat = state.categories.find(c => c.id === t.dataset.catExpense);
      return openExpenseModal(cat?.name || "");
    }
    if (t.id === "btnAddCategory") {
      const name = prompt("Category name:");
      if (!name) return;
      const urdu = prompt("Urdu label (optional):") || "";
      state.categories.push({ id: String(Date.now()), name: name.trim(), urdu: urdu.trim(), color: "#0b1324" });
      persistAndRender();
    }
    if (t.dataset.shopEdit) {
      const shop = state.shops.find(s => String(s.id) === String(t.dataset.shopEdit));
      if (shop) openShopModal(shop);
    }
    if (t.dataset.shopUdhaar || t.dataset.shopPay) {
      const isPay = Boolean(t.dataset.shopPay);
      const id = t.dataset.shopUdhaar || t.dataset.shopPay;
      const shop = state.shops.find(s => String(s.id) === String(id));
      const amt = safeNum(prompt(isPay ? "Pay Bill amount:" : "Add Udhaar amount:"));
      if (!shop || amt <= 0) return;
      shop.balance = isPay ? Math.max(0, safeNum(shop.balance) - amt) : safeNum(shop.balance) + amt;
      if (isPay) { state.stats.balance -= amt; state.stats.totalExpense += amt; }
      state.history.unshift({ id: Date.now(), type: isPay ? "expense" : "udhaar", tag: "Shop", title: `${shop.name} (${isPay ? "Paid" : "Udhaar"})`, amount: amt, date: Date.now() });
      persistAndRender();
    }
    if (t.dataset.personGive || t.dataset.personTake) {
      const isGive = Boolean(t.dataset.personGive);
      const id = t.dataset.personGive || t.dataset.personTake;
      const p = state.people.find(x => String(x.id) === String(id));
      const amt = safeNum(prompt(isGive ? "Amount given (Receivable):" : "Amount taken (Payable):"));
      if (!p || amt <= 0) return;
      p.balance = isGive ? safeNum(p.balance) + amt : safeNum(p.balance) - amt;
      state.history.unshift({ id: Date.now(), type: "udhaar", tag: "Person", title: `${p.name} (${isGive ? "Gave" : "Took"})`, amount: amt, date: Date.now() });
      persistAndRender();
    }
  });

  mainContent.addEventListener("change", (e) => {
    if (e.target.id === "importJsonFile" && e.target.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          state = {
            stats: data.stats || state.stats,
            history: Array.isArray(data.history) ? data.history : [],
            shops: Array.isArray(data.shops) ? data.shops : [],
            people: Array.isArray(data.people) ? data.people : [],
            categories: Array.isArray(data.categories) ? data.categories : state.categories
          };
          persistAndRender();
          toast("Backup restored");
        } catch { toast("Invalid JSON"); }
      };
      reader.readAsText(e.target.files[0]);
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch(() => {});
    });
  }

  render();
})();
