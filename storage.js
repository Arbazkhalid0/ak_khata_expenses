const AKStorage = (() => {
  const KEYS = {
    stats: "ak_v6_stats",
    history: "ak_v6_history",
    shops: "ak_v6_shops",
    people: "ak_v6_people",
    categories: "ak_v6_categories"
  };

  const defaults = {
    stats: { balance: 0, totalIncome: 0, totalExpense: 0 },
    history: [],
    shops: [],
    people: [],
    categories: [
      { id: "bills", name: "Bills & Utilities", urdu: "بلوں کی ادائیگی", color: "#0284c7" },
      { id: "grocery", name: "Grocery / Ration", urdu: "راشن و شاپنگ", color: "#16a34a" },
      { id: "travel", name: "Travel & Fuel", urdu: "سفر اور پٹرول", color: "#d97706" },
      { id: "meals", name: "Tea & Meals", urdu: "چائے اور کھانا", color: "#9333ea" }
    ]
  };

  function safeNum(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(fallback);
      const parsed = JSON.parse(raw);
      return parsed ?? structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  function write(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.error("Storage write error:", e);
    }
  }

  function loadAll() {
    const stats = read(KEYS.stats, defaults.stats);
    return {
      stats: {
        balance: safeNum(stats.balance),
        totalIncome: safeNum(stats.totalIncome),
        totalExpense: safeNum(stats.totalExpense)
      },
      history: read(KEYS.history, defaults.history),
      shops: read(KEYS.shops, defaults.shops),
      people: read(KEYS.people, defaults.people),
      categories: read(KEYS.categories, defaults.categories)
    };
  }

  function saveAll(state) {
    write(KEYS.stats, state.stats);
    write(KEYS.history, state.history);
    write(KEYS.shops, state.shops);
    write(KEYS.people, state.people);
    write(KEYS.categories, state.categories);
  }

  return { KEYS, defaults, safeNum, loadAll, saveAll };
})();
