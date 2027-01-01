// Boolean expressions are parsed, never executed as JavaScript.
const examples = {
  "Full adder": "P = A XOR B\nSUM = P XOR Cin\nCout = (A & B) | (P & Cin)",
  Multiplexer: "F = (!S & A) | (S & B)",
  "JK counter": "state X Y\nJX = 1\nKX = 1\nJY = X\nKY = X",
  "Parity checker": `state X Y Z
JX = Y & !I | Z & I
KX = Y | Z
JY = X & !Z & !I | !X & !Z & I | !X & Z & !I
KY = !I | X
JZ = !X & !Y & !I | !X & Y & I | X & !Y & I
KZ = X | I
OUT = X & Y & I | X & Z & !I`,
};
const ops = {
  AND: (a, b) => a & b,
  AND3: (a, b, c) => a & b & c,
  OR: (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  INV: (a) => 1 - a,
  NAND: (a, b) => 1 - (a & b),
  NOR: (a, b) => 1 - (a | b),
  XNOR: (a, b) => 1 - (a ^ b),
};
function compile(text, mode = "direct", useThree = true) {
  if (text.length > 4000) throw Error("Use at most 4000 characters per block");
  const equations = new Map(),
    state = [],
    inputs = [],
    gates = [],
    memo = new Map();
  const valid = (s) =>
    /^[A-Za-z][A-Za-z0-9_]{0,17}$/.test(s) &&
    !/^(AND|OR|XOR|NOT)$/i.test(s) &&
    !["CLK", "RESET_N", "VCC", "GND"].includes(s);
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^state\s/.test(line)) {
      state.push(...line.split(/\s+/).slice(1));
      continue;
    }
    const [lhs, rhs, ...rest] = line.split("=").map((s) => s.trim());
    if (!valid(lhs) || !rhs || rest.length || equations.has(lhs))
      throw Error("Expected a unique output = expression: " + line);
    equations.set(lhs, rhs);
  }
  if (!equations.size) throw Error("Enter an equation");
  if (
    state.some(
      (s) =>
        !valid(s) ||
        equations.has(s) ||
        !equations.has("J" + s) ||
        !equations.has("K" + s),
    ) ||
    new Set(state).size !== state.length
  )
    throw Error("Give every unique state bit a J and K equation");
  const emit = (type, ...args) => {
    const key = [type, ...args].join(":");
    if (memo.has(key)) return memo.get(key);
    if (gates.length >= 160) throw Error("Limit: 160 gates per block");
    const out = "_" + (gates.length + 1);
    gates.push({ type, args, out });
    memo.set(key, out);
    return out;
  };
  function gate(type, ...args) {
    const [a, b] = args;
    if (mode === "direct" || type === mode) return emit(type, ...args);
    const inv = (x) => emit(mode, x, x),
      combine = (x, y) => emit(mode, x, y);
    if (type === "INV") return inv(a);
    if (type === "AND")
      return mode === "NAND" ? inv(combine(a, b)) : combine(inv(a), inv(b));
    if (type === "OR")
      return mode === "NOR" ? inv(combine(a, b)) : combine(inv(a), inv(b));
    if (type === "XOR")
      return gate("OR", gate("AND", a, inv(b)), gate("AND", inv(a), b));
    return inv(gate({ NAND: "AND", NOR: "OR", XNOR: "XOR" }[type], a, b));
  }
  const values = new Map(),
    stack = new Set();
  function resolve(id) {
    if (id === "0" || id === "1" || state.includes(id)) return id;
    if (!valid(id)) throw Error("Invalid or reserved signal: " + id);
    if (!equations.has(id)) {
      if (!inputs.includes(id)) inputs.push(id);
      return id;
    }
    if (values.has(id)) return values.get(id);
    if (stack.has(id)) throw Error("Combinational loop at " + id);
    stack.add(id);
    const t =
      equations
        .get(id)
        .replace(/\bNOT\b|¬/gi, "!")
        .replace(/\bAND\b|[·*]/gi, "&")
        .replace(/\bOR\b|\+/gi, "|")
        .replace(/\bXOR\b|⊕/gi, "^")
        .match(/[A-Za-z]\w*|\S/g) || [];
    let i = 0;
    function expr(min = 0) {
      const token = t[i++];
      let x;
      if (token === "!") x = gate("INV", expr(4));
      else if (token === "(") {
        x = expr();
        if (t[i++] !== ")") throw Error("Missing ) in " + id);
      } else if (["NAND", "NOR", "XNOR"].includes(token) && t[i] === "(") {
        i++;
        const a = expr();
        if (t[i++] !== ",") throw Error("Expected comma");
        x = gate(token, a, expr());
        if (t[i++] !== ")") throw Error("Missing )");
      } else if (token) x = resolve(token);
      else throw Error("Incomplete expression for " + id);
      while (t[i] === "'") {
        i++;
        x = gate("INV", x);
      }
      const rank = { "|": 1, "^": 2, "&": 3 };
      while (Object.hasOwn(rank, t[i]) && rank[t[i]] >= min) {
        const op = t[i++],
          y = expr(rank[op] + 1);
        if (useThree && mode === "direct" && op === "&" && t[i] === "&") {
          i++;
          x = gate("AND3", x, y, expr(4));
        } else x = gate({ "&": "AND", "|": "OR", "^": "XOR" }[op], x, y);
      }
      return x;
    }
    const result = expr();
    if (i !== t.length)
      throw Error("Unexpected " + t[i] + " in " + id + "; use & for AND");
    values.set(id, result);
    stack.delete(id);
    return result;
  }
  for (const key of equations.keys()) resolve(key);
  if (inputs.length + state.length > 10)
    throw Error("Limit: 10 inputs and state bits combined");

  const outputs = [...equations.keys()].filter(
    (k) =>
      !state.some((s) => k === "J" + s || k === "K" + s) &&
      ![...equations].some(
        ([n, r]) => n !== k && new RegExp("\\b" + k + "\\b").test(r),
      ),
  );
  const columns = [...state, ...inputs];
  function evaluate(bits) {
    const v = new Map([
      ["0", 0],
      ["1", 1],
      ...columns.map((k, i) => [k, +bits[i]]),
    ]);
    for (const g of gates)
      v.set(g.out, ops[g.type](...g.args.map((k) => v.get(k))));
    const results = Object.fromEntries(
      [...values].map(([key, val]) => [key, v.get(val)]),
    );
    const next = state
      .map((k) => (v.get(k) ? 1 - results["K" + k] : results["J" + k]))
      .join("");
    return { bits, results, next };
  }
  const rows = Array.from({ length: 2 ** columns.length }, (_, i) =>
    evaluate(columns.length ? i.toString(2).padStart(columns.length, "0") : ""),
  );
  return { state, inputs, outputs, values, gates, columns, rows, evaluate };
}
// Combine adjacent minterms; greedily cover the on-set without including any zero.
function simplify(vars, ones) {
  if (vars.length > 6) throw Error("Simplification supports up to 6 inputs");
  if (!ones.length) return "0";
  let terms = new Set(ones);
  const primes = [];
  while (terms.size) {
    const next = new Set();
    for (const t of terms) {
      let merged = false;
      for (let i = 0; i < t.length; i++)
        if (
          t[i] !== "-" &&
          terms.has(t.slice(0, i) + (1 - Number(t[i])) + t.slice(i + 1))
        ) {
          next.add(t.slice(0, i) + "-" + t.slice(i + 1));
          merged = true;
        }
      if (!merged) primes.push(t);
    }
    terms = next;
  }
  const remaining = new Set(ones),
    product = [];
  while (remaining.size) {
    const best = primes
      .map((t) => ({
        t,
        cover: [...remaining].filter((b) =>
          [...t].every((c, i) => c === "-" || c === b[i]),
        ),
      }))
      .sort((a, b) => b.cover.length - a.cover.length)[0];
    product.push(
      [...best.t]
        .flatMap((c, i) =>
          c === "-" ? [] : [(c === "0" ? "!" : "") + vars[i]],
        )
        .join(" & ") || "1",
    );
    best.cover.forEach((b) => remaining.delete(b));
  }
  return product.join(" | ");
}
module.exports = { compile, examples, simplify };
