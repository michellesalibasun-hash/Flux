const { wireColor } = require("./routes");
const { details } = require("./components");
const { layoutJumps, jumpPath } = require("./jumps");
const { path, esc } = require("./svg");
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
  practical = false,
  advanced = false,
  wireup = false,
  retro = false,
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
  const plateInk = retro ? "#25353c" : tech ? "#153b59" : "#151e2a";
  const paper = retro ? "#d9c693" : "#fff";
  const schematicLabels = !practical && doc.wireLabels;
  const rounded = practical && doc.roundedWires;
  const contacts = new Map();
  let wireBody = "",
    labels = "";
  doc.wires.forEach((wire, i) => {
    const points = plans[i].points,
      id = "@" + i,
      active = edit && selected === id;
    const d = jumpPath(plans[i], rounded ? 10 : 0);
    const width =
      baseStroke * (lines / 100) * (wire[5] ?? 1) * ((wire[4] ?? 100) / 100);
    const ink = wireColor(
      wire,
      i,
      schematicLabels ||
        (practical && (advanced || wireup || rounded || !!wire[6])),
    );
    if (practical && points.length > 1)
      for (const ref of wire.slice(0, 2))
        contacts.set(ref, {
          ink: active ? "#009b80" : (ink ?? "#153b59"),
          width,
        });
    wireBody += `<g ${edit ? `data-id="${id}"` : ""} ${active ? 'stroke="#009b80"' : ink ? `stroke="${ink}"` : ""} stroke-width="${width}">${path(d)}`;
    if ((wireup || schematicLabels) && points.length > 1) {
      const segments = points.slice(1).map((b, j) => [points[j], b]);
      const length = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
      const [a, b] = segments.reduce((best, pair) =>
        length(pair) > length(best) ? pair : best,
      );
      const fraction = [0.46, 0.56, 0.39, 0.62][i % 4];
      const x = a.x + (b.x - a.x) * fraction,
        y = a.y + (b.y - a.y) * fraction;
      labels += `<text x="${x}" y="${y - 5}" data-wire-number="${i + 1}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" stroke="${paper}" stroke-width="3" paint-order="stroke" fill="${ink ?? plateInk}" pointer-events="none">${esc(wire[7] ?? `W${i + 1}`)}</text>`;
    }
    if (edit)
      points.slice(1).forEach((b, j) => {
        const a = points[j],
          axis = a.x === b.x ? "x" : "y";
        wireBody += `<path data-axis="${axis}" data-seg="${j}" d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="transparent" stroke-width="${14 / scale}" style="cursor:${axis === "x" ? "ew" : "ns"}-resize"/>`;
        if (
          active &&
          !advanced &&
          !rounded &&
          mode !== "bend" &&
          !wire[2]?.points &&
          Math.hypot(a.x - b.x, a.y - b.y) * scale > 34
        )
          handles += `<rect pointer-events="none" x="${(a.x + b.x) / 2 - 5 / scale}" y="${(a.y + b.y) / 2 - 5 / scale}" width="${10 / scale}" height="${10 / scale}" rx="2" fill="white" stroke="#009b80"/>`;
      });
    if (active && (advanced || mode === "bend" || wire[2]?.points)) {
      const r = 5 / scale;
      for (const [k, p] of (wire[2]?.points ?? []).entries())
        handles += `<rect data-bend="${k}" x="${p.x - r}" y="${p.y - r}" width="${2 * r}" height="${2 * r}" rx="${r / 3}" stroke="#00826d" fill="white" stroke-width="${1.5 / scale}" style="cursor:move"><title>Drag bend · Alt-click to remove</title></rect>`;
    }
    if (active)
      for (const k of [0, 1]) {
        const pt = map.get(wire[k]);
        handles += `<circle data-end="${k}" cx="${pt.x}" cy="${pt.y}" r="${7 / scale}" stroke="#00826d" fill="white" style="cursor:crosshair"><title>Click to reconnect ${wire[k]}</title></circle>`;
      }
    if (edit && (mode === "jump" || (active && mode !== "bend")))
      for (const { x, y, k, t, visible } of plans[i].handles) {
        const manual = k !== undefined;
        const tip = !visible
          ? "Jump does not fit · click to resize or drag to move"
          : manual
            ? "Click to resize · drag to move"
            : "Click to make this automatic jump individually editable";
        handles += `<circle data-jump="${i}:${manual ? k : `auto:${t}`}" cx="${x}" cy="${y}" r="${5 / scale}" fill="${manual && selectedJump === wire[3][k] ? "#00826d" : manual ? "white" : "#c2f0e5"}" stroke="#00826d" ${visible ? "" : 'stroke-dasharray="2 2"'} style="cursor:${manual ? "grab" : "pointer"}"><title>${tip}</title></circle>`;
      }
    wireBody += "</g>";
  });
  let foreground = "",
    junctions = "",
    plugs = "";
  for (const p of doc.parts) {
    if (isMark(p.t)) continue;
    let item = drawPart(
      p,
      tech,
      componentPercent(doc),
      labelPercent(doc),
      lines,
      practical,
    );
    if (
      p.t === "NODE" &&
      doc.wires.filter((w) => w.includes(p.id)).length === 2
    )
      item = item.replace(/<circle[^>]*\/>/, "");
    const {
      bounds: [left, top, width, height],
      underlay,
    } = details(p.t);
    const glyph = `<g ${edit ? `data-id="${p.id}" ${chosen(p.id) ? 'color="#00967e" stroke="#00967e"' : ""}` : ""}>${item}${edit ? `<rect transform="translate(${p.x * 20} ${p.y * 20}) rotate(${p.rot}) scale(${symbolScale(p, componentPercent(doc))})" x="${left}" y="${top}" width="${width}" height="${height}" ${chosen(p.id) ? 'stroke="#00ac91" stroke-dasharray="5 4" fill="#00bd9410"' : 'stroke="none" fill="transparent"'}/>` : ""}</g>`;
    if (underlay) body += glyph;
    else if (practical && (p.t === "NODE" || p.t === "TEXT"))
      junctions += glyph;
    else foreground += glyph;
    if (practical && p.t !== "NODE") {
      for (const pt of terminals(p, componentPercent(doc))) {
        const contact = contacts.get(pt.ref);
        if (!contact) continue;
        const r = Math.max(2.4, Math.min(5, contact.width * 0.9));
        plugs += `<circle data-contact="${pt.ref}" cx="${pt.x}" cy="${pt.y}" r="${r}" fill="${contact.ink}" stroke="#fff" stroke-width="1.3" pointer-events="none"/>`;
      }
    }
  }
  body +=
    (practical
      ? foreground + wireBody + plugs + junctions
      : wireBody + foreground) + labels;
  for (const m of marks) if (m.note) body += m.body;
  if (edit && (mode === "select" || mode === "jump" || mode === "bend"))
    body += handles + marks.map((m) => m.handles).join("");
  if (edit && drag?.box) {
    const { left, top, width, height } = drag.box;
    body += `<rect x="${left}" y="${top}" width="${width}" height="${height}" stroke-width="${1 / scale}" stroke="#00a487" fill="#00bc991a"/>`;
  }
  if (edit && mode === "wire") {
    body +=
      '<path id="ghost" stroke="#00a686" stroke-dasharray="6 4" pointer-events="none"/>';
    for (const pt of pts) {
      const radius = pt.dense ? Math.min(4.5, 5 / scale) : 7;
      body += `<circle data-pin="${pt.ref}" cx="${pt.x}" cy="${pt.y}" r="${radius}" fill="${pt.ref === from ? "#00bc98" : "white"}" stroke="#00a686" stroke-width="${pt.dense ? 1 : 2}"><title>${pt.ref}</title></circle>`;
    }
  }
  return `<g ${retro && !practical ? 'data-plate="schematic" ' : ""}color="${plateInk}" fill="none" stroke="currentColor" stroke-width="${baseStroke}" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
}

module.exports = { renderDrawing };
