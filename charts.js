const AKCharts = (() => {
  function buildDualLineSVG(transactions) {
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return { ym, label: d.toLocaleString("en", { month: "short" }), inc: 0, exp: 0 };
    });
    const map = new Map(buckets.map((b) => [b.ym, b]));
    for (const t of transactions || []) {
      const ym = String(t.date || "").slice(0, 7);
      const b = map.get(ym);
      if (!b) continue;
      if (t.type === "income") b.inc += (t.amountMinor || 0) / 100;
      if (t.type === "expense") b.exp += (t.amountMinor || 0) / 100;
    }
    const maxVal = Math.max(100, ...buckets.flatMap((b) => [b.inc, b.exp]));
    const W = 360, H = 175, padX = 28, padY = 22;
    const pts = buckets.map((b, i) => {
      const x = padX + (i / (buckets.length - 1)) * (W - padX * 2);
      return { x, yInc: H - padY - (b.inc / maxVal) * (H - padY * 2), yExp: H - padY - (b.exp / maxVal) * (H - padY * 2), label: b.label };
    });
    const incLine = pts.map((p) => `${p.x.toFixed(1)},${p.yInc.toFixed(1)}`).join(" ");
    const expLine = pts.map((p) => `${p.x.toFixed(1)},${p.yExp.toFixed(1)}`).join(" ");
    return `
      <div class="row-actions" style="margin-bottom:8px;">
        <span class="badge-pill badge-rec">● Monthly Income</span>
        <span class="badge-pill badge-pay">● Monthly Expense</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#faf9f6;border-radius:16px;border:1px solid #e5e0d6;">
        <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="#cbd5e1" stroke-width="1"/>
        <polyline fill="none" stroke="#168568" stroke-width="3" stroke-linecap="round" points="${incLine}"/>
        <polyline fill="none" stroke="#C94E57" stroke-width="3" stroke-linecap="round" points="${expLine}"/>
        ${pts.map((p) => `<circle cx="${p.x}" cy="${p.yInc}" r="3.5" fill="#168568"/><circle cx="${p.x}" cy="${p.yExp}" r="3.5" fill="#C94E57"/><text x="${p.x}" y="${H - 4}" text-anchor="middle" font-size="10" fill="#89909A">${p.label}</text>`).join("")}
      </svg>`;
  }

  function buildBreakdownBars(mapObj, badgeClass) {
    const entries = Object.entries(mapObj || {}).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return `<div class="urdu-note">کوئی ریکارڈ موجود نہیں</div>`;
    const max = Math.max(...entries.map(([, v]) => v), 1);
    return entries.map(([k, minor]) => {
      const pct = Math.round((minor / max) * 100);
      return `<div style="margin-bottom:8px;"><div class="row-between"><span style="font-size:0.82rem;font-weight:700;">${k}</span><span class="badge-pill ${badgeClass}">PKR ${(minor / 100).toLocaleString("en-PK")}</span></div><div style="height:6px;background:#ece8df;border-radius:999px;overflow:hidden;margin-top:4px;"><div style="width:${pct}%;height:100%;background:#101525;"></div></div></div>`;
    }).join("");
  }

  return { buildDualLineSVG, buildBreakdownBars };
})();
