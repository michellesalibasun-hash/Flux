const { sortJumps } = require("./jumps");
const { names } = require("./components");
const { terminals } = require("./geometry");
const { isMark, readMark, writeMark } = require("./annotations");
const example = `title Active low-pass filter
IN in -15 2 0 V_{in}
R R1 -10 2 0 R_1 | 10 kΩ
NODE a -5 2
OP U1 2 4 0 U_1
NODE b 9 4
OUT out 14 4 0 V_{out}
GND g -5 9
NODE l -5 -5
NODE r 9 -5
R R2 2 -5 0 R_f | 100 kΩ
C C1 2 -11 0 C_f | 100 pF
wire in R1.1
wire R1.2 a U1.neg
wire a l R2.1
NODE corner -5 -11
wire l corner C1.1
wire C1.2 r
wire R2.2 r b
wire U1.out b out
wire U1.pos g`;
function readDimension(raw, fail) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0.000001 || value > 1e7)
    fail("Invalid drawing dimension");
  return value;
}
function parse(src) {
  const doc = {
      title: "Untitled circuit",
      parts: [],
      wires: [],
      autoJump: false,
      span: 80,
      font: 27,
      components: 100,
      labels: 100,
      jumps: 100,
      lines: 100,
      jumpBase: 8,
      lineBase: 1,
    },
    refs = new Set(),
    ids = new Set(),
    lines = [];
  src.split(/\r?\n/).forEach((raw, i) => {
    const s = raw.trim();
    if (!s || s.startsWith("#") || s.startsWith("```")) return;
    const fail = (m) => {
      throw Error(`Line ${i + 1}: ${m}`);
    };
    if (s.startsWith("title ")) {
      doc.title = s.slice(6);
      return;
    }
    if (s.startsWith("dimension ")) {
      const [, target, amount, ...extra] = s.split(/\s+/);
      if (extra.length) fail("Invalid drawing dimension");
      const value = readDimension(amount, fail);
      if (target === "span" || target === "font") doc[target] = value;
      else if (target === "jump") doc.jumpBase = value;
      else if (target === "line") doc.lineBase = value;
      else {
        const [kind, id] = target.split(":");
        const part = doc.parts.find(
          (p) => p.id === id && target === kind + ":" + id,
        );
        if (
          !part ||
          isMark(part.t) ||
          !(kind === "part" || (kind === "stroke" && part.t !== "TEXT"))
        )
          fail(
            "Expected span, font, jump, line, part:ID or stroke:ID after its declaration",
          );
        if (kind === "part") part.span = value;
        else if (value === 1) delete part.strokeBase;
        else part.strokeBase = value;
      }
      return;
    }
    if (s.startsWith("stroke ")) {
      const [, id, amount, ...extra] = s.split(/\s+/);
      const part = doc.parts.find((p) => id === "part:" + p.id);
      if (
        !part ||
        isMark(part.t) ||
        part.t === "TEXT" ||
        extra.length ||
        !/^\d+$/.test(amount) ||
        +amount < 50 ||
        +amount > 200
      )
        fail(
          "Expected stroke part:ID followed by 50–200 after a symbol declaration",
        );
      if (+amount === 100) delete part.stroke;
      else part.stroke = +amount;
      return;
    }
    if (s.startsWith("scale ")) {
      const [, target, amount, ...extra] = s.split(/\s+/);
      if (
        extra.length ||
        !/^\d+$/.test(amount) ||
        +amount < 50 ||
        +amount > 200
      )
        fail(
          "Expected scale components, labels, jumps, lines or part ID followed by 50–200",
        );
      if (["components", "labels", "jumps", "lines"].includes(target))
        doc[target] = +amount;
      else {
        const part = doc.parts.find(
          (p) => p.id === target.replace(/^part:/, ""),
        );
        if (!part || isMark(part.t))
          fail("Declare the component before scaling it");
        part.size = +amount;
      }
      return;
    }
    if (s.startsWith("auto-jump ")) {
      if (!/^auto-jump (on|off)$/.test(s)) fail("Expected auto-jump on or off");
      doc.autoJump = s.endsWith(" on");
      return;
    }
    if (s.startsWith("wire ")) {
      lines.push([s.split(/\s+/).slice(1), fail]);
      return;
    }
    if (isMark(s.split(/\s+/, 1)[0])) {
      const p = readMark(s, fail);
      if (ids.has(p.id)) fail("Duplicate ID " + p.id);
      ids.add(p.id);
      doc.parts.push(p);
      return;
    }
    const match = s.match(
      /^(\w+)\s+([A-Za-z]\w*)\s+(-?\d+)\s+(-?\d+)(?:\s+(0|90|180|270)(?:\s+([^|]*?)(?:\s*\|\s*(.*))?)?)?$/,
    );
    if (!match) fail("Expected TYPE id x y [rotation label | value]");
    let [, t, id, x, y, rot = 0, label = "", value = ""] = match;
    if (!Object.hasOwn(names, t)) fail("Unknown symbol " + t);
    if (ids.has(id)) fail("Duplicate ID " + id);
    if (Math.max(Math.abs(x), Math.abs(y)) > 1000)
      fail("Use coordinates between −1000 and 1000");
    ids.add(id);
    const p = {
      t,
      id,
      span: 80,
      size: 100,
      x: +x,
      y: +y,
      rot: +rot,
      label: label.trim(),
      value,
    };
    doc.parts.push(p);
    terminals(p).forEach((pt) => refs.add(pt.ref));
  });
  for (const [chain, fail] of lines) {
    let route, jumps, stroke, strokeBase;
    while (chain.at(-1)?.startsWith("@")) {
      const token = chain.pop();
      if (!route && /^@[xy]=-?\d+$/.test(token)) {
        route = { axis: token[1], at: Number(token.slice(3)) };
        if (Math.abs(route.at) > 2000) fail("Route outside grid");
      } else if (!jumps && token.startsWith("@jump=")) {
        const entries = token
          .slice(6)
          .split(",")
          .map((entry) => {
            const [position, percent = "100", factor = "1", ...extra] =
              entry.split(":");
            const t = Number(position),
              size = Number(percent);
            if (!/^\d+$/.test(position) || t < 1 || t > 999999)
              fail("Jump position must be 1–999999");
            if (
              extra.length ||
              !/^\d+$/.test(percent) ||
              size < 50 ||
              size > 200
            )
              fail("Jump size must be 50–200");
            const base = readDimension(factor, fail);
            return base === 1 ? { t, size } : { t, size, base };
          });
        jumps = sortJumps(entries);
      } else if (stroke === undefined && /^@stroke=\d+$/.test(token)) {
        stroke = Number(token.slice(8));
        if (stroke < 50 || stroke > 200) fail("Wire stroke must be 50–200");
      } else if (
        strokeBase === undefined &&
        token.startsWith("@stroke-base=")
      ) {
        strokeBase = readDimension(token.slice(13), fail);
      } else fail("Invalid or repeated wire suffix");
    }
    if ((route || jumps || stroke || strokeBase) && chain.length !== 2)
      fail("Wire suffixes need exactly two pins");
    if (chain.length < 2) fail("Wire needs two pins");
    chain.forEach((a, i) => {
      if (!refs.has(a)) fail("Unknown pin " + a);
      if (i) {
        const b = chain[i - 1];
        if (a === b) fail("Same pin twice");
        doc.wires.push(
          strokeBase && strokeBase !== 1
            ? [
                b,
                a,
                route ?? null,
                jumps ?? null,
                stroke && stroke !== 100 ? stroke : null,
                strokeBase,
              ]
            : stroke && stroke !== 100
              ? [b, a, route ?? null, jumps ?? null, stroke]
              : jumps
                ? [b, a, route ?? null, jumps]
                : route
                  ? [b, a, route]
                  : [b, a],
        );
      }
    });
  }
  return doc;
}
function serialize(d) {
  return [
    "title " + d.title,
    ...d.parts.map((p) =>
      isMark(p.t)
        ? writeMark(p)
        : `${p.t} ${p.id} ${p.x} ${p.y} ${p.rot} ${p.label}${p.value ? " | " + p.value : ""}`.trim(),
    ),
    ...(d.span === 80 ? [] : [`dimension span ${d.span}`]),
    ...(d.font === 27 ? [] : [`dimension font ${d.font}`]),
    ...(d.jumpBase === 8 ? [] : [`dimension jump ${d.jumpBase}`]),
    ...(d.lineBase === 1 ? [] : [`dimension line ${d.lineBase}`]),
    ...d.parts
      .filter((p) => p.strokeBase && p.strokeBase !== 1)
      .map((p) => `dimension stroke:${p.id} ${p.strokeBase}`),
    ...d.parts
      .filter((p) => p.span !== 80)
      .map((p) => `dimension part:${p.id} ${p.span}`),
    ...["components", "labels", "jumps", "lines"]
      .filter((k) => d[k] !== 100)
      .map((k) => `scale ${k} ${d[k]}`),
    ...d.parts
      .filter((p) => p.size != null && p.size !== 100)
      .map((p) => `scale part:${p.id} ${p.size}`),
    ...d.parts
      .filter((p) => p.stroke && p.stroke !== 100)
      .map((p) => `stroke part:${p.id} ${p.stroke}`),
    ...(d.autoJump ? ["auto-jump on"] : []),
    ...d.wires.map(
      ([a, b, r, jumps, stroke, strokeBase]) =>
        `wire ${a} ${b}${r ? " @" + r.axis + "=" + r.at : ""}${
          jumps?.length
            ? " @jump=" +
              sortJumps(jumps)
                .map(({ t, size, base = 1 }) =>
                  base !== 1
                    ? `${t}:${size}:${base}`
                    : size === 100
                      ? t
                      : `${t}:${size}`,
                )
                .join(",")
            : ""
        }${stroke && stroke !== 100 ? ` @stroke=${stroke}` : ""}${strokeBase && strokeBase !== 1 ? ` @stroke-base=${strokeBase}` : ""}`,
    ),
  ].join("\n");
}

module.exports = { example, parse, serialize };
