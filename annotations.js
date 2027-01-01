const { esc } = require("./svg");
const styles = {
  BOX: {
    name: "Dotted box",
    color: "#455771",
    key: "B",
    icon: "M4 3h16v18H4Z",
  },
  OVAL: {
    name: "Dotted oval",
    color: "#455771",
    key: "O",
    icon: "M22 12a10 8 0 1 1-20 0 10 8 0 1 1 20 0",
  },
  HIGHLIGHT: {
    name: "Highlight",
    color: "#ffcd32",
    key: "K",
    icon: "M5 16L16 3l5 4-11 13zM2 21h16",
  },
  NOTE: {
    name: "Sticky note",
    color: "#ffec90",
    key: "N",
    icon: "M4 3h16v12l-6 6H4ZM14 21v-6h6M8 8h8M8 12h4",
  },
};
const isMark = (t) => Object.hasOwn(styles, t);
function createMark(t, id, x, y) {
  return {
    t,
    id,
    x,
    y,
    w: 10,
    h: 6,
    color: styles[t].color,
    label: t === "NOTE" ? "New note" : "",
    rot: 0,
    size: 100,
    span: 80,
    value: "",
  };
}
function readMark(line, fail) {
  const match = line.match(
    /^(\w+)\s+([A-Za-z]\w*)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)\s+(#[0-9a-fA-F]{6})(?:\s+(.*))?$/,
  );
  if (!match) fail("Expected TYPE id left top width height #RRGGBB [text]");
  const [, t, id, x, y, w, h, color, raw = ""] = match;
  if (
    Math.abs(x) > 1000 ||
    Math.abs(y) > 1000 ||
    +w < 1 ||
    +h < 1 ||
    +w > 2000 ||
    +h > 2000
  )
    fail("Use coordinates ±1000 and sizes 1–2000");
  return {
    ...createMark(t, id, +x, +y),
    w: +w,
    h: +h,
    color,
    label: raw.replace(/\\(\\|n)/g, (_, c) => (c === "n" ? "\n" : "\\")),
  };
}
function writeMark({ t, id, x, y, w, h, color, label }) {
  const raw = label.replaceAll("\\", "\\\\").replaceAll("\n", "\\n");
  return `${t} ${id} ${x} ${y} ${w} ${h} ${color}${raw ? " " + raw : ""}`;
}
function resizeMark(p, ax, ay, bx, by) {
  p.x = Math.max(-1000, Math.min(ax, bx, 1000));
  p.y = Math.max(-1000, Math.min(ay, by, 1000));
  p.w = Math.min(2000, Math.max(1, Math.abs(bx - ax)));
  p.h = Math.min(2000, Math.max(1, Math.abs(by - ay)));
}
function noteLines(text, w) {
  const cols = Math.max(2, Math.floor((w - 18) / 10));
  const lines = [];
  for (const row of text.split("\n")) {
    let line = "";
    for (const word of row.split(/\s+/)) {
      if (line && line.length + 1 + word.length > cols) {
        lines.push(line);
        line = "";
      }
      if (line) line += " ";
      line += word;
      while (line.length > cols) {
        lines.push(line.slice(0, cols));
        line = line.slice(cols);
      }
    }
    lines.push(line);
  }
  return lines;
}
function noteText(text, w, color) {
  const lines = noteLines(text, w);
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const ink =
    rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 145
      ? "#202831"
      : "white";
  return `<g fill="${ink}" stroke="none" font-family="Arial,sans-serif" font-size="16">${lines.map((l, i) => `<text x="10" y="${23 + i * 21}">${esc(l)}</text>`).join("")}</g>`;
}
function markSVG(p, edit, active, zoom) {
  const { t, id, color, label } = p,
    w = p.w * 20,
    h = p.h * 20;
  const note = t === "NOTE",
    highlight = t === "HIGHLIGHT",
    oval = t === "OVAL";
  const shape = oval
    ? `ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}"`
    : `rect width="${w}" height="${h}" rx="6"`;
  let content = `<${shape} fill="${note || highlight ? color : "none"}" fill-opacity="${highlight ? 0.25 : 1}" stroke="${color}" ${note || highlight ? 'stroke-width="1" stroke-opacity=".55"' : 'stroke-width="2.6" stroke-dasharray="1 7"'}/>`;
  if (note) {
    const body = noteText(label, w, color);
    content += `<svg width="${w}" height="${h}" overflow="hidden">${body}</svg><path d="M${w - 16} ${h}v-16h16Z" stroke="none" fill="#000" opacity=".14"/>`;
  } else if (label)
    content += `<text x="4" y="-8" stroke="none" fill="${color}" font-family="Arial,sans-serif" font-size="16" font-weight="600">${esc(label)}</text>`;
  if (edit)
    content += `<${shape} fill="${note || highlight ? "transparent" : "none"}" stroke="transparent" stroke-width="${12 / zoom}"/>`;
  const at = `translate(${p.x * 20} ${p.y * 20})`;
  const body = `<g transform="${at}" ${edit ? `data-id="${id}" style="cursor:move"` : ""}>${content}</g>`;
  let handles = "";
  if (edit && active) {
    handles = `<g transform="${at}" stroke="#00876c" stroke-width="${1.5 / zoom}"><rect width="${w}" height="${h}" stroke-dasharray="5 5" pointer-events="none"/>`;
    for (const [corner, x, y] of [
      ["nw", 0, 0],
      ["ne", w, 0],
      ["sw", 0, h],
      ["se", w, h],
    ])
      handles += `<circle data-id="${id}" data-corner="${corner}" cx="${x}" cy="${y}" r="${6 / zoom}" fill="white" style="cursor:${corner}-resize"/>`;
    handles += "</g>";
  }
  return { body, handles };
}
function editMark(p, { box, mutate, duplicate, remove, autoEdit }) {
  const note = p.t === "NOTE";
  box.innerHTML = `<strong>${styles[p.t].name}</strong><input type="color" aria-label="Annotation colour" id="markColor" value="${p.color}">${note ? `<textarea aria-label="Note text" id="markText" rows="3">${esc(p.label)}</textarea>` : `<input id="markText" aria-label="Caption" placeholder="Caption" value="${esc(p.label)}">`}<button id="duplicate">Duplicate</button><button id="delete">Delete</button>`;
  const text = box.querySelector("#markText");
  text.onchange = () =>
    mutate(() => {
      p.label = text.value.trim();
      if (note) {
        p.w = Math.max(6, p.w);
        p.h = Math.min(
          2000,
          Math.max(
            p.h,
            Math.ceil((16 + 21 * noteLines(p.label, p.w * 20).length) / 20),
          ),
        );
      }
    });
  text.onkeydown = (e) => {
    if (e.key === "Enter" && (!note || e.ctrlKey || e.metaKey)) text.blur();
  };
  box.querySelector("#markColor").onchange = (e) =>
    mutate(() => (p.color = e.target.value));
  box.querySelector("#duplicate").onclick = duplicate;
  box.querySelector("#delete").onclick = remove;
  if (autoEdit && note) text.select();
}
module.exports = {
  styles,
  isMark,
  createMark,
  readMark,
  writeMark,
  resizeMark,
  markSVG,
  editMark,
};
