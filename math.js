const { esc } = require("./svg");
// Small offline expression typesetter. All output uses native SVG text and lines.
const lowerGreek = "αβγδεζηθικλμνξοπρστυφχψω";
const upperGreek = lowerGreek.toUpperCase();
const mathSymbols = {
  ohm: "Ω",
  ohms: "Ω",
  times: "×",
  cdot: "·",
  pm: "±",
  div: "÷",
  infty: "∞",
  approx: "≈",
  le: "≤",
  ge: "≥",
  neq: "≠",
  angle: "∠",
  sum: "∑",
  int: "∫",
  partial: "∂",
  parallel: "∥",
  rightarrow: "→",
  degree: "°",
  vert: "∣",
  varepsilon: "ϵ",
  varphi: "ϕ",
};
"alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega"
  .split(" ")
  .forEach((name, i) => {
    mathSymbols[name] = lowerGreek[i];
    mathSymbols[name[0].toUpperCase() + name.slice(1)] = upperGreek[i];
  });
let measureContext;
function equationSVG(raw, x, y, tech, value, anchor) {
  const family = tech ? "Arial, sans-serif" : "Times New Roman, serif";
  const base = tech ? 18 : value ? 21 : 27;
  const s = raw.replace(/\\([A-Za-z]+)/g, (all, k) =>
    Object.hasOwn(mathSymbols, k) ? mathSymbols[k] : all,
  );
  const ctx = (measureContext ??= document
    .createElement("canvas")
    .getContext("2d"));
  const at = (box, x, y) =>
    `<g transform="translate(${x} ${y})">${box.svg}</g>`;
  function literal(text, size, script) {
    const style = tech || value || script ? "normal" : "italic";
    ctx.font = `${style} ${size}px ${family}`;
    return {
      width: ctx.measureText(text).width,
      up: size * 0.8,
      down: size * 0.22,
      svg: `<text xml:space="preserve" font-size="${size}" font-style="${style}">${esc(text)}</text>`,
    };
  }
  let pos = 0;
  function row(size, depth = 0) {
    if (depth > 12) throw new Error("Equation nested too deeply");
    let width = 0,
      up = size * 0.8,
      down = size * 0.22,
      svg = "";
    function add(box, dy = 0) {
      svg += at(box, width, dy);
      width += box.width;
      up = Math.max(up, box.up - dy);
      down = Math.max(down, box.down + dy);
    }
    function argument(f) {
      if (s[pos] === "{") {
        pos++;
        return row(f, depth + 1);
      }
      const token = s.slice(pos).match(/^(?:[a-zA-Z0-9]+|.)/u)?.[0];
      if (!token) throw new Error("Missing argument");
      pos += token.length;
      return literal(token, f, true);
    }
    while (pos < s.length) {
      if (depth && s[pos] === "}") {
        pos++;
        return { width, up, down, svg };
      }
      if (s[pos] === "_" || s[pos] === "^") {
        let sub, sup;
        for (let i = 0; i < 2; i++) {
          if (s[pos] === "_" && !sub) {
            pos++;
            sub = argument(size * 0.7);
          } else if (s[pos] === "^" && !sup) {
            pos++;
            sup = argument(size * 0.7);
          } else break;
        }
        const start = width;
        if (sub) add(sub, size * 0.31);
        const end = width;
        if (sup) {
          width = start;
          add(sup, -size * 0.52);
          width = Math.max(width, end);
        }
      } else if (s.startsWith("\\frac{", pos)) {
        pos += 5;
        const a = argument(size * 0.82),
          b = argument(size * 0.82),
          w = Math.max(a.width, b.width) + size * 0.34;
        const mid = -size * 0.25,
          top = mid - a.down - size * 0.14,
          bottom = mid + b.up + size * 0.14;
        add({
          width: w,
          up: a.up - top,
          down: b.down + bottom,
          svg:
            at(a, (w - a.width) / 2, top) +
            at(b, (w - b.width) / 2, bottom) +
            `<path d="M0 ${mid}h${w}" stroke="currentColor" stroke-width="${size * 0.05}"/>`,
        });
      } else if (s.startsWith("\\sqrt{", pos)) {
        pos += 5;
        const arg = argument(size),
          h = arg.up + size * 0.1,
          w = size * 0.7;
        add({
          width: w + arg.width + 2,
          up: h,
          down: arg.down,
          svg:
            `<path fill="none" stroke="currentColor" stroke-width="${size * 0.05}" d="M0 ${-size * 0.3}l${size * 0.14} ${-size * 0.06}L${size * 0.33} ${arg.down * 0.5}L${w} ${-h}h${arg.width + 2}"/>` +
            at(arg, w + 1, 0),
        });
      } else {
        const start = pos++;
        while (pos < s.length && !["_", "^", "\\", "}"].includes(s[pos])) pos++;
        add(literal(s.slice(start, pos), size, depth > 0));
      }
    }
    if (depth) throw new Error("Missing brace");
    return { width, up, down, svg };
  }
  let box;
  try {
    box = row(base);
  } catch {
    box = literal(raw, base, false);
  }
  const baseline =
    y +
    (y < 0
      ? -Math.max(0, box.down - base * 0.22)
      : Math.max(0, box.up - base * 0.8));
  return `<g transform="translate(${x - (anchor === "middle" ? box.width / 2 : 0)} ${baseline})" font-family="${family}" stroke="none" fill="currentColor">${box.svg}</g>`;
}

module.exports = { equationSVG };
