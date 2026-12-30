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
      { id: "grocery", name: "Grocery / Ration", urdu: "راشن و شاپنگ", color: "#0f9d6e" },
      { id: "travel", name: "Travel & Fuel", urdu: "سفر اور پٹرول", color: "#d6a847" },
      { id: "meals", name: "Tea & Meals", urdu: "چائے اور کھانا", color: "#7c2d12" }
    ]
  };

  const safeNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(fallback);
      return JSON.parse(raw) ?? structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function loadAll() {
    const s = read(KEYS.stats, defaults.stats);
    return {
      stats: { balance: safeNum(s.balance), totalIncome: safeNum(s.totalIncome), totalExpense: safeNum(s.totalExpense) },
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
