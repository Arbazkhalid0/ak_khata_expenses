const AKCalc = (() => {
  const history = [];

  function tokenize(expr) {
    const tokens = [];
    let i = 0;
    const s = String(expr).replace(/\s+/g, "");
    while (i < s.length) {
      const ch = s[i];
      if (/[0-9.]/.test(ch)) {
        let num = ch;
        i++;
        while (i < s.length && /[0-9.]/.test(s[i])) { num += s[i++]; }
        if (s[i] === "%") { num = String(Number(num) / 100); i++; }
        if (!Number.isFinite(Number(num))) throw new Error("Invalid number");
        tokens.push({ type: "num", val: Number(num) });
      } else if ("+-*/()".includes(ch)) {
        tokens.push({ type: "op", val: ch });
        i++;
      } else {
        throw new Error("Invalid char");
      }
    }
    return tokens;
  }

  function evaluate(expr) {
    try {
      const tokens = tokenize(expr);
      if (!tokens.length) return "0";
      const out = [], ops = [];
      const prec = { "+": 1, "-": 1, "*": 2, "/": 2 };
      let prevType = "start";

      for (const t of tokens) {
        if (t.type === "num") { out.push(t); prevType = "num"; }
        else if (t.val === "(") { ops.push(t); prevType = "op"; }
        else if (t.val === ")") {
          while (ops.length && ops[ops.length - 1].val !== "(") out.push(ops.pop());
          if (!ops.length) throw new Error("Paren");
          ops.pop(); prevType = "num";
        } else {
          if (t.val === "-" && (prevType === "start" || prevType === "op")) out.push({ type: "num", val: 0 });
          while (ops.length && ops[ops.length - 1].val !== "(" && prec[ops[ops.length - 1].val] >= prec[t.val]) {
            out.push(ops.pop());
          }
          ops.push(t); prevType = "op";
        }
      }
      while (ops.length) {
        const op = ops.pop();
        if (op.val === "(") throw new Error("Paren");
        out.push(op);
      }

      const st = [];
      for (const t of out) {
        if (t.type === "num") st.push(t.val);
        else {
          const b = st.pop(), a = st.pop();
          if (a === undefined || b === undefined) throw new Error("Expr");
          if (t.val === "+") st.push(a + b);
          if (t.val === "-") st.push(a - b);
          if (t.val === "*") st.push(a * b);
          if (t.val === "/") { if (b === 0) return "Error"; st.push(a / b); }
        }
      }
      const res = st.pop();
      if (!Number.isFinite(res)) return "0";
      const clean = String(Math.round(res * 1e6) / 1e6);
      history.unshift(`${expr} = ${clean}`);
      if (history.length > 10) history.pop();
      return clean;
    } catch {
      return "Error";
    }
  }

  return { evaluate, getHistory: () => [...history] };
})();
