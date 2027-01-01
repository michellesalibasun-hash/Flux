const { details } = require("./components");
const { esc } = require("./svg");
const { symbol } = require("./components");
const { symbolScale } = require("./geometry");
const { equationSVG } = require("./math");
function labelText(s, x, y, tech, value = false, anchor = "middle") {
  if (!s) return "";
  if (/[_^\\]/.test(s)) return equationSVG(s, x, y, tech, value, anchor);
  const body = esc(s);
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" stroke="none" fill="currentColor" font-family="${tech ? "Arial, sans-serif" : "Times New Roman, serif"}" font-size="${tech ? 18 : value ? 21 : 27}" font-style="${tech || value ? "normal" : "italic"}">${body}</text>`;
}
function drawPart(
  p,
  tech,
  components = 100,
  labels = 100,
  lines = 100,
  practical = false,
) {
  const size = symbolScale(p, components),
    textScale = (labels / 100) * (p.t === "TEXT" ? size : 1);
  const { t, rot, label, value } = p,
    vertical = rot % 180;
  let x = 0,
    y = -24,
    vy = 36,
    anchor = "middle";
  if (t === "WMC") {
    y = -44;
    vy = 60;
  } else if (t === "WM") {
    x = 32;
    y = -26;
    vy = 36;
    anchor = "start";
  } else if (t === "OP") {
    x = -21;
    y = 8;
    vy = 32;
  } else if (t === "TEXT") {
    y = 7;
  } else if (t === "IN" || t === "OUT") {
    y = -19;
  } else if (t === "VCC") {
    y = -33;
  } else if (t === "GND") {
    y = 52;
    vy = 78;
  } else if (vertical || ["NPN", "PNP"].includes(t)) {
    x = 36;
    y = value ? -5 : 7;
    vy = 22;
    anchor = "start";
  } else if (!["R", "L", "FUSE"].includes(t)) {
    y = -36;
    vy = 48;
  }
  // Move labels clear of growing symbols without changing their font size.
  const outside = Math.max(size, textScale);
  if (t === "TEXT") {
    y *= textScale;
    vy *= textScale;
  } else if (
    t === "OP" &&
    (textScale > size * 1.25 || rot || label.length > 6)
  ) {
    x = 0;
    y = -94 * outside;
    vy = 107 * outside;
  } else if (t === "OP") {
    x *= size;
    y *= textScale;
    vy *= textScale;
  } else if (anchor === "start") {
    x *= size;
    if (t === "WM") {
      y *= outside;
      vy *= outside;
    } else {
      y *= textScale;
      vy *= textScale;
    }
  } else {
    y *= outside;
    vy *= outside;
  }
  const [bx, by, bw, bh] = details(t).bounds;
  if (bw > 100 && t !== "OP") {
    const edge = (rot % 180 ? bw / 2 : -by) * size;
    x = 0;
    y = -edge - 10 * textScale;
    vy = (rot % 180 ? bw / 2 : by + bh) * size + 22 * textScale;
    anchor = "middle";
  }
  return `<g transform="translate(${p.x * 20} ${p.y * 20})"><g transform="rotate(${rot}) scale(${size})" stroke-width="${((tech ? 3 : 2.6) * (lines / 100) * (p.strokeBase ?? 1) * ((p.stroke ?? 100) / 100)) / size}">${t === "TEXT" ? "" : symbol(t, tech, rot, practical)}</g><g transform="scale(${textScale})">${labelText(label, x / textScale, y / textScale, tech, false, anchor)}${labelText(value, x / textScale, vy / textScale, tech, true, anchor)}</g></g>`;
}

module.exports = { drawPart, labelText };
