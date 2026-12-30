const AKIcons = (() => {
  const palette = {
    menu: { bg: "linear-gradient(135deg,#F8FAFC,#E2E8F0)", fg: "#0B1122", emoji: "☰" },
    calc: { bg: "linear-gradient(135deg,#E0F2FE,#BAE6FD)", fg: "#0369A1", emoji: "🧮" },
    chart: { bg: "linear-gradient(135deg,#FEF3C7,#FDE68A)", fg: "#9A5B06", emoji: "📈" },
    home: { bg: "transparent", fg: "currentColor", emoji: "🏠" },
    udhaar: { bg: "transparent", fg: "currentColor", emoji: "📒" },
    plus: { bg: "transparent", fg: "currentColor", emoji: "＋" },
    history: { bg: "transparent", fg: "currentColor", emoji: "🕒" },
    settings: { bg: "transparent", fg: "currentColor", emoji: "⚙️" },
    shop: { bg: "linear-gradient(135deg,#FEF3C7,#FDE68A)", fg: "#B45309", emoji: "🏪" },
    people: { bg: "linear-gradient(135deg,#D1FAE5,#A7F3D0)", fg: "#047857", emoji: "👥" },
    bills: { bg: "linear-gradient(135deg,#DBEAFE,#BFDBFE)", fg: "#1D4ED8", emoji: "⚡" },
    grocery: { bg: "linear-gradient(135deg,#DCFCE7,#BBF7D0)", fg: "#15803D", emoji: "🛒" },
    transport: { bg: "linear-gradient(135deg,#E0E7FF,#C7D2FE)", fg: "#4338CA", emoji: "🚌" },
    fuel: { bg: "linear-gradient(135deg,#FEE2E2,#FECACA)", fg: "#B91C1C", emoji: "⛽" },
    food: { bg: "linear-gradient(135deg,#FFEDD5,#FED7AA)", fg: "#C2410C", emoji: "🍽️" },
    shopping: { bg: "linear-gradient(135deg,#FCE7F3,#FBCFE8)", fg: "#BE185D", emoji: "🛍️" },
    medical: { bg: "linear-gradient(135deg,#CCFBF1,#99F6E4)", fg: "#0F766E", emoji: "🩺" },
    education: { bg: "linear-gradient(135deg,#EDE9FE,#DDD6FE)", fg: "#6D28D9", emoji: "📚" },
    rent: { bg: "linear-gradient(135deg,#FEF9C3,#FEF08A)", fg: "#A16207", emoji: "🏡" },
    maintenance: { bg: "linear-gradient(135deg,#F1F5F9,#E2E8F0)", fg: "#334155", emoji: "🛠️" },
    other: { bg: "linear-gradient(135deg,#F3E8FF,#E9D5FF)", fg: "#6B21A8", emoji: "🧾" },
    wallet: { bg: "linear-gradient(135deg,rgba(249,233,176,0.32),rgba(233,190,85,0.24))", fg: "#F9E9B0", emoji: "💳" }
  };

  function get(name, boxed = false) {
    const item = palette[name] || palette.other;
    if (!boxed) return `<span class="ak-emoji-plain">${item.emoji}</span>`;
    return `<span class="ak-badge" style="background:${item.bg};color:${item.fg};"><span class="ak-emoji">${item.emoji}</span></span>`;
  }

  return { get };
})();

document.querySelectorAll(".js-icon").forEach((el) => {
  el.innerHTML = AKIcons.get(el.dataset.icon, false);
});
