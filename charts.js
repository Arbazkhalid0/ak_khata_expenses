const AKCharts = (() => {
  function buildDualLineSVG(history) {
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleString("en", { month: "short" }),
        inc: 0,
        exp: 0
      };
    });

    const map = new Map(buckets.map(b => [b.key, b]));
    for (const item of history || []) {
      const dt = new Date(item.date || Date.now());
      const k = `${dt.getFullYear()}-${dt.getMonth()}`;
      const bucket = map.get(k);
      if (!bucket) continue;
      const amt = Number(item.amount) || 0;
      if (item.type === "income") bucket.inc += amt;
      if (item.type === "expense") bucket.exp += amt;
    }

    const maxVal = Math.max(100, ...buckets.flatMap(b => [b.inc, b.exp]));
    const W = 360, H = 170, padX = 28, padY = 20;

    const pt = (idx, val) => {
      const x = padX + (idx / (buckets.length - 1)) * (W - padX * 2);
      const y = H - padY - (val / maxVal) * (H - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    const incLine = buckets.map((b, i) => pt(i, b.inc)).join(" ");
    const expLine = buckets.map((b, i) => pt(i, b.exp)).join(" ");

    const labels = buckets.map((b, i) => {
      const x = padX + (i / (buckets.length - 1)) * (W - padX * 2);
      return `<text x="${x}" y="${H - 3}" text-anchor="middle" font-size="10" fill="#64748b">${b.label}</text>`;
    }).join("");

    return `
      <div class="row-actions" style="margin-bottom:8px;">
        <span class="badge-pill badge-rec">● Income</span>
        <span class="badge-pill badge-pay">● Expense</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#f8fafc;border-radius:14px;border:1px solid #e2e8f0;">
        <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="#cbd5e1" stroke-width="1" />
        <polyline fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" points="${incLine}" />
        <polyline fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round" points="${expLine}" />
        ${labels}
      </svg>
    `;
  }

  return { buildDualLineSVG };
})();
