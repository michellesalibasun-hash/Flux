const { layoutJumps, jumpPath } = require("./jumps");
const { path } = require("./svg");
const { drawPart } = require("./labels");
const {
  componentPercent,
  labelPercent,
  symbolScale,
  terminals,
} = require("./geometry");
const { isMark, markSVG } = require("./annotations");
function renderDrawing({
  doc,
  tech,
  edit,
  scale,
  selected,
  selectedJump,
  mode,
  chosen,
  drag,
  from,
}) {
  const pts = doc.parts.flatMap((p) => terminals(p, componentPercent(doc))),
    map = new Map(pts.map((p) => [p.ref, p]));
  let body = "",
    handles = "";
  const marks = doc.parts
    .filter((p) => isMark(p.t))
    .map((p) => ({
      ...markSVG(p, edit, chosen(p.id), scale),
      note: p.t === "NOTE",
    }));
  for (const m of marks) if (!m.note) body += m.body;
  const baseStroke = tech ? 3 : 2.6;
  const lines = (doc.lineBase ?? 1) * (doc.lines ?? 100);
  const plans = layoutJumps(
    doc.wires,
    map,
    doc.autoJump,
    doc.jumps,
    doc.jumpBase,
  );
  doc.wires.forEach((wire, i) => {
    const points = plans[i].points,
      id = "@" + i,
      active = edit && selected === id;
    const d = jumpPath(plans[i]);
    const width =
      baseStroke * (lines / 100) * (wire[5] ?? 1) * ((wire[4] ?? 100) / 100);
    body += `<g ${edit ? `data-id="${id}"` : ""} ${active ? 'stroke="#009b80"' : ""} stroke-width="${width}">${path(d)}`;
    if (edit)
      points.slice(1).forEach((b, j) => {
        const a = points[j],
          axis = a.x === b.x ? "x" : "y";
        body += `<path data-axis="${axis}" data-seg="${j}" d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="transparent" stroke-width="${14 / scale}" style="cursor:${axis === "x" ? "ew" : "ns"}-resize"/>`;
        if (active && Math.hypot(a.x - b.x, a.y - b.y) * scale > 34)
          handles += `<rect pointer-events="none" x="${(a.x + b.x) / 2 - 5 / scale}" y="${(a.y + b.y) / 2 - 5 / scale}" width="${10 / scale}" height="${10 / scale}" rx="2" fill="white" stroke="#009b80"/>`;
      });
    if (active)
      for (const k of [0, 1]) {
        const pt = map.get(wire[k]);
        handles += `<circle data-end="${k}" cx="${pt.x}" cy="${pt.y}" r="${7 / scale}" stroke="#00826d" fill="white" style="cursor:crosshair"><title>Click to reconnect ${wire[k]}</title></circle>`;
      }
    if (edit && (active || mode === "jump"))
      for (const { x, y, k, t, visible } of plans[i].handles) {
        const manual = k !== undefined;
        const tip = !visible
          ? "Jump does not fit · click to resize or drag to move"
          : manual
            ? "Click to resize · drag to move"
            : "Click to make this automatic jump individually editable";
        handles += `<circle data-jump="${i}:${manual ? k : `auto:${t}`}" cx="${x}" cy="${y}" r="${5 / scale}" fill="${manual && selectedJump === wire[3][k] ? "#00826d" : manual ? "white" : "#c2f0e5"}" stroke="#00826d" ${visible ? "" : 'stroke-dasharray="2 2"'} style="cursor:${manual ? "grab" : "pointer"}"><title>${tip}</title></circle>`;
      }
    body += "</g>";
  });
  for (const p of doc.parts) {
    if (isMark(p.t)) continue;
    let item = drawPart(
      p,
      tech,
      componentPercent(doc),
      labelPercent(doc),
      lines,
    );
    if (
      p.t === "NODE" &&
      doc.wires.filter((w) => w.includes(p.id)).length === 2
    )
      item = item.replace(/<circle[^>]*\/>/, "");
    const size =
      p.t === "OP"
        ? 168
        : ["GND", "NODE", "IN", "OUT", "VCC"].includes(p.t)
          ? 30
          : 86;
    const height =
      size === 86 ? (p.t === "WM" ? 86 : p.t === "WMC" ? 64 : 47) : size;
    body += `<g ${edit ? `data-id="${p.id}" ${chosen(p.id) ? 'color="#00967e" stroke="#00967e"' : ""}` : ""}>${item}${edit ? `<rect transform="translate(${p.x * 20} ${p.y * 20}) rotate(${p.rot}) scale(${symbolScale(p, componentPercent(doc))})" x="${-size / 2}" y="${-height / 2}" width="${size}" height="${height}" ${chosen(p.id) ? 'stroke="#00ac91" stroke-dasharray="5 4" fill="#00bd9410"' : 'stroke="none" fill="transparent"'}/>` : ""}</g>`;
  }
  for (const m of marks) if (m.note) body += m.body;
  if (edit && (mode === "select" || mode === "jump"))
    body += handles + marks.map((m) => m.handles).join("");
  if (edit && drag?.box) {
    const { left, top, width, height } = drag.box;
    body += `<rect x="${left}" y="${top}" width="${width}" height="${height}" stroke-width="${1 / scale}" stroke="#00a487" fill="#00bc991a"/>`;
  }
  if (edit && mode === "wire") {
    body +=
      '<path id="ghost" stroke="#00a686" stroke-dasharray="6 4" pointer-events="none"/>';
    for (const pt of pts)
      body += `<circle data-pin="${pt.ref}" cx="${pt.x}" cy="${pt.y}" r="7" fill="${pt.ref === from ? "#00bc98" : "white"}" stroke="#00a686"/>`;
  }
  return `<g color="${tech ? "#153b59" : "#151e2a"}" fill="none" stroke="currentColor" stroke-width="${baseStroke}" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
}

module.exports = { renderDrawing };
