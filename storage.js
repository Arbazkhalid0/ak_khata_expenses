const AKStorage = (() => {
  const KEY = "ak_v8_db";
  const LEGACY_KEYS = {
    stats: "ak_v6_stats",
    history: "ak_v6_history",
    shops: "ak_v6_shops",
    people: "ak_v6_people",
    categories: "ak_v6_categories"
  };

  const DEFAULT_CATEGORIES = [
    { id: "bills", name: "Bills & Utilities", urdu: "بلوں کی ادائیگی", active: true },
    { id: "grocery", name: "Grocery / Ration", urdu: "راشن و شاپنگ", active: true },
    { id: "transport", name: "Transport", urdu: "ٹرانسپورٹ", active: true },
    { id: "fuel", name: "Fuel", urdu: "پٹرول / ڈیزل", active: true },
    { id: "food", name: "Food", urdu: "کھانا پینا", active: true },
    { id: "shopping", name: "Shopping", urdu: "خریداری", active: true },
    { id: "medical", name: "Medical", urdu: "طبی اخراجات", active: true },
    { id: "education", name: "Education", urdu: "تعلیم", active: true },
    { id: "rent", name: "Rent", urdu: "کرایہ", active: true },
    { id: "maintenance", name: "Maintenance", urdu: "مرمت", active: true },
    { id: "other", name: "Other", urdu: "دیگر", active: true }
  ];

  const DEFAULT_SOURCES = ["Salary", "Business", "Freelance", "Gift", "Loan Return", "Other"];

  const toMinor = (val) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  };
  const fromMinor = (minor) => (Number.isFinite(Number(minor)) ? Number(minor) / 100 : 0);
  const uid = (p = "tx") => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  function defaultDB() {
    return {
      version: 8,
      shops: [],
      people: [],
      transactions: [],
      categories: structuredClone(DEFAULT_CATEGORIES),
      incomeSources: [...DEFAULT_SOURCES],
      archivedAccounts: [],
      settings: { appName: "AK Khata", currency: "PKR", dateFormat: "DD/MM/YYYY", language: "en-ur", confirmDelete: true, lastBackup: null }
    };
  }

  function migrateFromV6() {
    try {
      const db = defaultDB();
      const stats = JSON.parse(localStorage.getItem(LEGACY_KEYS.stats) || "null");
      const shops = JSON.parse(localStorage.getItem(LEGACY_KEYS.shops) || "[]");
      const people = JSON.parse(localStorage.getItem(LEGACY_KEYS.people) || "[]");
      const hist = JSON.parse(localStorage.getItem(LEGACY_KEYS.history) || "[]");

      if (Array.isArray(shops)) {
        db.shops = shops.map((s) => ({
          id: String(s.id || uid("shop")), type: "shop", name: s.name || "Shop",
          owner: s.owner || "", phone: s.phone || "", address: s.address || "", notes: s.notes || "",
          createdAt: Date.now(), archived: false
        }));
      }
      if (Array.isArray(people)) {
        db.people = people.map((p) => ({
          id: String(p.id || uid("person")), type: "person", name: p.name || "Person",
          phone: p.phone || "", address: p.address || "", notes: p.notes || "",
          createdAt: Date.now(), archived: false
        }));
      }
      if (Array.isArray(hist) && hist.length) {
        db.transactions = hist.map((h) => ({
          id: String(h.id || uid("tx")),
          type: h.type === "income" ? "income" : h.type === "expense" ? "expense" : "shop_udhaar",
          accountId: null, accountType: "general",
          amountMinor: Math.abs(toMinor(h.amount)),
          category: h.tag || "Other", source: h.tag || "Other", paymentMethod: "Cash",
          date: new Date(h.date || Date.now()).toISOString().slice(0, 10),
          description: h.title || "", notes: "", createdAt: h.date || Date.now(), updatedAt: h.date || Date.now()
        }));
      }
      if (stats && !db.transactions.length) {
        const inc = Math.max(0, toMinor(stats.totalIncome));
        const exp = Math.max(0, toMinor(stats.totalExpense));
        if (inc > 0) db.transactions.push({ id: uid("tx"), type: "income", accountId: null, accountType: "general", amountMinor: inc, source: "Opening", date: new Date().toISOString().slice(0, 10), description: "Opening Income", notes: "", createdAt: Date.now(), updatedAt: Date.now() });
        if (exp > 0) db.transactions.push({ id: uid("tx"), type: "expense", accountId: null, accountType: "general", amountMinor: exp, category: "Other", date: new Date().toISOString().slice(0, 10), description: "Opening Expense", notes: "", createdAt: Date.now(), updatedAt: Date.now() });
      }
      return db;
    } catch {
      return defaultDB();
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) {
        const migrated = migrateFromV6();
        save(migrated);
        return migrated;
      }
      const parsed = JSON.parse(raw);
      return { ...defaultDB(), ...parsed, settings: { ...defaultDB().settings, ...(parsed.settings || {}) } };
    } catch {
      return defaultDB();
    }
  }

  function save(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
  }

  function computeShopSummary(db, shopId) {
    const txs = db.transactions.filter((t) => t.accountType === "shop" && t.accountId === shopId);
    let udhaarMinor = 0, paidMinor = 0, lastDate = null;
    for (const t of txs) {
      if (!lastDate || t.date > lastDate) lastDate = t.date;
      if (t.type === "shop_udhaar" || t.type === "shop_purchase") udhaarMinor += t.amountMinor;
      else if (t.type === "shop_payment") paidMinor += t.amountMinor;
      else if (t.type === "shop_adjustment") udhaarMinor += t.amountMinor;
    }
    const netMinor = udhaarMinor - paidMinor;
    return {
      totalUdhaarMinor: udhaarMinor,
      totalPaidMinor: paidMinor,
      outstandingMinor: Math.max(0, netMinor),
      creditMinor: Math.max(0, -netMinor),
      netMinor,
      count: txs.length,
      lastDate,
      transactions: txs.sort((a, b) => b.createdAt - a.createdAt)
    };
  }

  function computePersonSummary(db, personId) {
    const txs = db.transactions.filter((t) => t.accountType === "person" && t.accountId === personId);
    let gaveMinor = 0, tookMinor = 0, recvMinor = 0, paidMinor = 0, adjMinor = 0, lastDate = null;
    for (const t of txs) {
      if (!lastDate || t.date > lastDate) lastDate = t.date;
      if (t.type === "person_gave") gaveMinor += t.amountMinor;
      else if (t.type === "person_took") tookMinor += t.amountMinor;
      else if (t.type === "person_received") recvMinor += t.amountMinor;
      else if (t.type === "person_paid") paidMinor += t.amountMinor;
      else if (t.type === "person_adjustment") adjMinor += t.amountMinor;
    }
    const netMinor = gaveMinor - tookMinor - recvMinor + paidMinor + adjMinor;
    return {
      gaveMinor, tookMinor, recvMinor, paidMinor, adjMinor, netMinor,
      receivableMinor: Math.max(0, netMinor),
      payableMinor: Math.max(0, -netMinor),
      count: txs.length,
      lastDate,
      transactions: txs.sort((a, b) => b.createdAt - a.createdAt)
    };
  }

  function computeDashboard(db, range = "all", customStart = "", customEnd = "") {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 10);
    const weekAgo = new Date(now.getTime() - 7 * 864e5).toISOString().slice(0, 10);
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const yearStart = `${now.getFullYear()}-01-01`;

    const inRange = (d) => {
      if (range === "today") return d >= startOfDay;
      if (range === "week") return d >= weekAgo;
      if (range === "month") return d >= monthStart;
      if (range === "year") return d >= yearStart;
      if (range === "custom") return (!customStart || d >= customStart) && (!customEnd || d <= customEnd);
      return true;
    };

    const filtered = db.transactions.filter((t) => inRange(t.date));
    let incomeMinor = 0, expenseMinor = 0, highestExpenseMinor = 0;
    const byCategory = {}, bySource = {};

    for (const t of filtered) {
      if (t.type === "income") {
        incomeMinor += t.amountMinor;
        const src = t.source || "Other";
        bySource[src] = (bySource[src] || 0) + t.amountMinor;
      } else if (t.type === "expense") {
        expenseMinor += t.amountMinor;
        if (t.amountMinor > highestExpenseMinor) highestExpenseMinor = t.amountMinor;
        const cat = t.category || "Other";
        byCategory[cat] = (byCategory[cat] || 0) + t.amountMinor;
      }
    }

    const activeShops = db.shops.filter((s) => !s.archived);
    const activePeople = db.people.filter((p) => !p.archived);
    let shopOutstandingMinor = 0, peopleReceivableMinor = 0, peoplePayableMinor = 0;
    for (const s of activeShops) shopOutstandingMinor += computeShopSummary(db, s.id).outstandingMinor;
    for (const p of activePeople) {
      const ps = computePersonSummary(db, p.id);
      peopleReceivableMinor += ps.receivableMinor;
      peoplePayableMinor += ps.payableMinor;
    }

    return {
      incomeMinor, expenseMinor,
      balanceMinor: incomeMinor - expenseMinor,
      highestExpenseMinor,
      shopOutstandingMinor, peopleReceivableMinor, peoplePayableMinor,
      byCategory, bySource, filtered
    };
  }

  return { KEY, DEFAULT_CATEGORIES, DEFAULT_SOURCES, toMinor, fromMinor, uid, load, save, computeShopSummary, computePersonSummary, computeDashboard };
})();
