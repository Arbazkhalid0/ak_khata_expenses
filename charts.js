const AKCharts = (() => {
  function buildDualLineSVG(history) {
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en", { month: "short" }), inc: 0, exp: 0 };
    });

    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const item of history || []) {
      const dt = new Date(item.date || Date.now());
      const b = map.get(`${dt.getFullYear()}-${dt.getMonth()}`);
      if (!b) continue;
      const amt = Number(item.amount) || 0;
      if (item.type === "income") b.inc += amt;
      if (item.type === "expense") b.exp += amt;
    }

    const maxVal = Math.max(100, ...buckets.flatMap((b) => [b.inc, b.exp]));
    const W = 360, H = 180, padX = 28, padY = 24;
    const coords = buckets.map((b, i) => {
      const x = padX + (i / (buckets.length - 1)) * (W - padX * 2);
      const yInc = H - padY - (b.inc / maxVal) * (H - padY * 2);
      const yExp = H - padY - (b.exp / maxVal) * (H - padY * 2);
      return { x, yInc, yExp, label: b.label };
    });

    const incPts = coords.map((c) => `${c.x.toFixed(1)},${c.yInc.toFixed(1)}`).join(" ");
    const expPts = coords.map((c) => `${c.x.toFixed(1)},${c.yExp.toFixed(1)}`).join(" ");
    const dots = coords.map((c) =>
      `<circle cx="${c.x}" cy="${c.yInc}" r="4" fill="#0f9d6e"/><circle cx="${c.x}" cy="${c.yExp}" r="4" fill="#d63a4a"/><text x="${c.x}" y="${H - 4}" text-anchor="middle" font-size="10" fill="#64748b">${c.label}</text>`
    ).join("");

    return `
      <div class="row-actions" style="margin-bottom:8px;">
        <span class="badge-pill badge-rec">● Income</span>
        <span class="badge-pill badge-pay">● Expense</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#faf8f5;border-radius:16px;border:1px solid #e5dfd5;">
        <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="#cbd5e1" stroke-width="1"/>
        <polyline fill="none" stroke="#0f9d6e" stroke-width="3" stroke-linecap="round" points="${incPts}"/>
        <polyline fill="none" stroke="#d63a4a" stroke-width="3" stroke-linecap="round" points="${expPts}"/>
        ${dots}
      </svg>
    `;
  }
  return { buildDualLineSVG };
})();
