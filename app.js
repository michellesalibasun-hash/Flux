const { jumpAt, jumpRadius, sortJumps } = require("./jumps");
const { esc, path } = require("./svg");
const { groups, names, symbol } = require("./components");
const { example, parse, serialize } = require("./circuit");
const { guide } = require("./prompt");
const {
  componentPercent,
  normalise,
  normaliseWire,
  normaliseJump,
  terminals,
  wirePoints,
} = require("./geometry");
const { editEquation } = require("./math-editor");
const { renderDrawing } = require("./renderer");
const {
  styles,
  isMark,
  createMark,
  resizeMark,
  editMark,
} = require("./annotations");
const $ = (s) => document.querySelector(s),
  canvas = $("#canvas"),
  source = $("textarea"),
  dialog = $("dialog");
const icons = {
  down: "M6 9l6 6 6-6",
  cloud: "M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9H6M9 13l2 2 4-4",
  undo: "M8 5L3 10l5 5M3 10h11q7 0 7 8",
  redo: "M16 5l5 5-5 5M21 10H10q-7 0-7 8",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  blocks: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  code: "M6 7l-5 5 5 5M18 7l5 5-5 5M14 4l-4 16",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
  copy: "M8 8h13v13H8zM15 5V3H3v12h2",
  close: "M5 5l14 14M5 19L19 5",
  star: "M10 4q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9M19 2v6m-3-3h6",
  cap: "M1 9l11-5 11 5-11 5zM5 11v6q7 5 14 0v-6M22 10v6",
  ruler: "M2 16L16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  fit: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  select: "M4 3l16 9-8 1-4 7z",
  hand: "M7 13V6a1.7 1.7 0 0 1 3.4 0v5-7a1.7 1.7 0 0 1 3.4 0v7-5a1.7 1.7 0 0 1 3.4 0v6-3a1.7 1.7 0 0 1 3.4 0v6q0 7-7 7-4 0-6-3l-5-7q0-3 4.4 1z",
  wire: "M2 16h5v5H2zM17 3h5v5h-5zM7 18.5h5v-13h5",
  jump: "M2 14h5a5 5 0 0 1 10 0h5M12 16v5",
  autoJump: "M2 14h5a5 5 0 0 1 10 0h5M12 16v5M19 3v5m-2.5-2.5h5",
  node: "M2 12H22M12 2V22M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  text: "M5 7V4h14v3M12 4v16M8 20h8",
  grid: "M5 5h.1M12 5h.1M19 5h.1M5 12h.1M12 12h.1M19 12h.1M5 19h.1M12 19h.1M19 19h.1",
  rotate: "M4 10a8 8 0 1 1 2 8M4 4v6h6",
  delete: "M3 6h18M6 6l1 15h10l1-15M10 10v7m4-7v7M9 6V3h6v3",
};
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${k === "grid" ? 3 : 1.75}">${path(icons[k])}</svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const tools = {
  select: "Select or drag a box (V)",
  hand: "Pan (H or Space)",
  wire: "Wire (W)",
  jump: "Jump: drag onto a wire (U)",
  autoJump: "Auto jump: bridge unconnected crossings",
  node: "Junction (J)",
  text: "Label (T)",
  grid: "Toggle grid (G)",
};
for (const [k, v] of Object.entries(styles)) {
  icons[k] = v.icon;
  tools[k] = v.name + " (" + v.key + ")";
}
$("#toolbar").innerHTML = Object.entries(tools)
  .map(
    ([k, name]) =>
      `${["wire", "grid", "BOX"].includes(k) ? "<i></i>" : ""}<button id="${k}" title="${name}" aria-label="${name}" ${k === "jump" ? 'draggable="true"' : k === "autoJump" ? 'aria-pressed="false"' : ""}>${icon(k)}${k === "autoJump" ? "<span>Auto jump</span>" : ""}</button>`,
  )
  .join("");
let doc = parse(example),
  tech = false,
  grid = true,
  scale = 1,
  cx = 0,
  cy = 0,
  mode = "select",
  part = null,
  selected = null,
  from = null,
  drag = null,
  space = false,
  timer,
  dirty = false;
const historyStack = [],
  future = [];
try {
  let saved = JSON.parse(localStorage.flux);
  doc = parse(saved.code);
  tech = saved.tech;
} catch {}
function notify(msg) {
  clearTimeout(timer);
  $("#notice").hidden = !msg;
  $("#notice").textContent = msg;
  timer = setTimeout(() => ($("#notice").hidden = true), 3200);
}
function library() {
  const q = $("#search").value.toLowerCase();
  $("#parts").innerHTML =
    Object.entries(groups)
      .map(([group, list]) => {
        let tiles = list
          .filter((t) =>
            (names[t] + " " + t + " " + group).toLowerCase().includes(q),
          )
          .map(
            (t) =>
              `<button draggable="true" data-type="${t}" title="Drag or click to place ${names[t]}"><svg width="56" height="32" viewBox="${t === "WMC" ? "-45 -34 90 68" : t === "WM" ? "-48 -45 96 90" : t === "OP" ? "-100 -90 200 180" : t === "GND" ? "-38 -10 76 48" : t === "VCC" ? "-38 -35 76 48" : t === "LED" ? "-45 -37 90 60" : "-45 -27 90 54"}" stroke="currentColor" stroke-width="${t === "OP" ? 8 : 3}" stroke-linejoin="round" stroke-linecap="round" fill="none">${symbol(t, tech)}</svg>${names[t]}</button>`,
          )
          .join("");
        return tiles
          ? `<details open><summary>${group}${icon("down")}</summary><div class="tiles">${tiles}</div></details>`
          : "";
      })
      .join("") || "No matching symbols";
}
const group = new Set();
let reconnect = null,
  selectedJump = null;
const isWire = (id) => id?.startsWith("@");
const chosen = (id) => selected === id || group.has(id);
function choose(ids, jump = null) {
  selectedJump = jump;
  group.clear();
  for (const id of ids) group.add(id);
  selected = group.values().next().value;
  inspector();
  render();
}
function art(edit) {
  return renderDrawing({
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
  });
}
function bindScale(input, target, key) {
  let before;
  input.oninput = () => {
    before ??= serialize(doc);
    target()[key] = input.valueAsNumber;
    input.nextElementSibling.textContent = input.value + "%";
    render();
  };
  input.onchange = () => {
    change(before);
    before = undefined;
  };
}
const scaleKeys = ["components", "labels", "jumps", "lines"];
for (const key of scaleKeys) bindScale($("#" + key), () => doc, key);
function commitSize(bake = () => normalise(doc)) {
  if (dirty) return notify("Apply or discard your code draft first");
  const before = serialize(doc);
  if (!bake()) return notify("Size outside drawing limits");
  change(before);
  inspector();
  notify("Current size is now 100%");
}
$("#normalise").onclick = () => commitSize();
$("#resetSize").onclick = () =>
  mutate(() => {
    for (const key of scaleKeys) doc[key] = 100;
  });
function render() {
  for (const key of scaleKeys) {
    const slider = $("#" + key);
    slider.value = doc[key];
    slider.nextElementSibling.textContent = doc[key] + "%";
  }

  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  canvas.setAttribute(
    "viewBox",
    `${cx - w / 2 / scale} ${cy - h / 2 / scale} ${w / scale} ${h / scale}`,
  );
  canvas.style.backgroundSize = `${20 * scale}px ${20 * scale}px`;
  canvas.style.backgroundPosition = `${w / 2 - (cx + 10) * scale}px ${h / 2 - (cy + 10) * scale}px`;
  canvas.style.backgroundImage = grid ? "" : "none";
  canvas.style.cursor =
    mode === "hand" || space
      ? "grab"
      : mode === "select"
        ? "default"
        : "crosshair";
  canvas.innerHTML = art(true);
  $("#hint").textContent =
    mode === "wire"
      ? reconnect
        ? "Choose a replacement pin · Esc cancels"
        : from
          ? "Choose the destination pin"
          : "Choose the first pin"
      : mode === "hand"
        ? "Drag to pan · V to select"
        : part
          ? "Click to place · Shift to repeat"
          : isWire(selected)
            ? "Drag a line to reroute · Click a circle to reconnect"
            : selected
              ? "Arrow keys to nudge · Shift-click to add"
              : "Drag to select · Space to pan · W to wire";
  if (mode === "jump")
    $("#hint").textContent = "Click a wire or drag the Jump tool onto it";
  if (isMark(mode))
    $("#hint").textContent =
      styles[mode].name + " · Drag to draw or click to place";
  else if (isMark(doc.parts.find((p) => p.id === selected)?.t))
    $("#hint").textContent =
      "Drag a corner to resize · Drag the border to move";
  $("#percent").textContent = Math.round(scale * 100) + "%";
  $("#project span").textContent = doc.title;
  $("#undo").disabled = !historyStack.length;
  $("#redo").disabled = !future.length;
  for (const k in tools)
    $("#" + k).classList.toggle(
      "active",
      k === "grid" ? grid : k === "autoJump" ? doc.autoJump : k === mode,
    );
  $("#autoJump").setAttribute("aria-pressed", String(doc.autoJump));
  $("#academic").classList.toggle("active", !tech);
  $("#technical").classList.toggle("active", tech);
  document
    .querySelectorAll("[data-type]")
    .forEach((el) => el.classList.toggle("active", el.dataset.type === part));
}
function bounds() {
  const tmp = document.createElementNS(canvas.namespaceURI, "g");
  tmp.innerHTML = art(false);
  canvas.append(tmp);
  let box = tmp.getBBox();
  tmp.remove();
  return box;
}
function fit() {
  const b = bounds();
  cx = b.x + b.width / 2;
  cy = b.y + b.height / 2;
  scale = Math.max(
    0.01,
    Math.min(
      1.3,
      (canvas.clientWidth - 56) / (b.width + 40),
      (canvas.clientHeight - 175) / (b.height + 30),
    ),
  );
  if (!doc.parts.length) scale = 1;
  render();
}
function change(before) {
  const code = serialize(doc);
  if (before !== undefined && before !== code) {
    historyStack.push(before);
    if (historyStack.length > 100) historyStack.shift();
    future.length = 0;
  }
  try {
    localStorage.flux = JSON.stringify({ code, tech });
  } catch {
    $("#saved").textContent = "Not saved";
  }
  if (!dirty) source.value = code;
  render();
}
function mutate(fn) {
  let before = serialize(doc);
  fn();
  change(before);
}
function restore(stack, other) {
  if (!stack.length) return;
  other.push(serialize(doc));
  doc = parse(stack.pop());
  setTool("select");
  change();
}
$("#undo").onclick = () => restore(historyStack, future);
$("#redo").onclick = () => restore(future, historyStack);
function internal(w, ids) {
  return w.slice(0, 2).every((ref) => ids.has(ref.split(".")[0]));
}
function moving(ids) {
  const parts = doc.parts
    .filter((p) => ids.has(p.id))
    .map((p) => ({ p, x: p.x, y: p.y }));
  const routes = doc.wires
    .filter((w) => w[2] && internal(w, ids))
    .map(([, , r]) => ({ r, at: r.at }));
  return (dx, dy) => {
    if (
      parts.some(
        ({ x, y }) => Math.abs(x + dx) > 1000 || Math.abs(y + dy) > 1000,
      )
    )
      return;
    for (const { p, x, y } of parts) {
      p.x = x + dx;
      p.y = y + dy;
    }
    for (const { r, at } of routes) r.at = at + (r.axis === "x" ? dx : dy);
  };
}
function duplicateGroup() {
  const ids = new Map(),
    used = new Set(doc.parts.map((p) => p.id));
  const copies = doc.parts
    .filter((p) => group.has(p.id))
    .map((p) => {
      let i = 1;
      while (used.has(p.t + i)) i++;
      const id = p.t + i;
      used.add(id);
      ids.set(p.id, id);
      return { ...p, id };
    });
  const ref = (s) => s.replace(/^[^.]+/, (id) => ids.get(id));
  const wires = doc.wires
    .filter((w) => internal(w, group))
    .map(([a, b, route, jumps, stroke, strokeBase]) =>
      trimWire([
        ref(a),
        ref(b),
        route ? { ...route } : null,
        jumps?.map((jump) => ({ ...jump })) ?? null,
        stroke ?? null,
        strokeBase ?? null,
      ]),
    );
  mutate(() => {
    doc.parts.push(...copies);
    doc.wires.push(...wires);
    moving(new Set(ids.values()))(3, 4);
  });
  choose(ids.values());
}
function trimWire(wire) {
  while (wire.length > 2 && wire.at(-1) == null) wire.pop();
  return wire;
}
function thicknessSlider(value = 100) {
  return `<label class="partScale">Line thickness<input id="lineThickness" type="range" min="50" max="200" value="${value}"><output for="lineThickness">${value}%</output></label>`;
}
function inspector(autoEdit = false) {
  const box = $("#inspector");
  box.hidden = !selected;
  if (!selected) return;
  const p = doc.parts.find((p) => p.id === selected),
    many = group.size > 1;
  if (!many && p && isMark(p.t))
    return editMark(p, {
      box,
      mutate,
      duplicate: duplicateGroup,
      autoEdit,
      remove: () =>
        mutate(() => {
          doc.parts = doc.parts.filter((v) => v !== p);
          choose([]);
        }),
    });
  const wire = isWire(selected) ? doc.wires[+selected.slice(1)] : null;
  const duplicate = `<button title="Duplicate (D)" id="duplicate">${icon("copy")}</button>`;
  let content;
  if (many) content = `<strong>${group.size} selected</strong>${duplicate}`;
  else if (p)
    content = `<input id="label" placeholder="Label: R_1" aria-label="Label" value="${esc(p.label)}"><input id="value" placeholder="Value" aria-label="Value" value="${esc(p.value)}"><button id="mathButton" title="Greek letters, units and equations">Ω Math</button><label class="partScale">Size<input id="partSize" type="range" min="50" max="200" value="${p.size}"><output for="partSize">${p.size}%</output></label>${p.t === "TEXT" ? "" : thicknessSlider(p.stroke)}<button id="normalisePart" title="Make this item’s size and thickness the new 100%">Normalise</button><button title="Rotate (R)" id="rotate">${icon("rotate")}</button>${duplicate}`;
  else if (selectedJump)
    content = `<label class="partScale">Jump size<input id="jumpSize" type="range" min="50" max="200" value="${selectedJump.size}"><output for="jumpSize">${selectedJump.size}%</output></label><button id="normaliseJump" title="Make this jump’s size the new 100%">Normalise</button><button id="removeJump">Remove jump</button><button id="backToWire">Wire options</button>`;
  else
    content = `${thicknessSlider(wire[4] ?? 100)}<button id="normaliseWire" title="Make this wire’s thickness the new 100%">Normalise</button><button id="flip">Flip bend</button><button id="resetRoute">Auto route</button>${wire[3]?.length ? '<button id="clearJumps">Clear manual jumps</button>' : ""}`;
  box.innerHTML = selectedJump
    ? content
    : content + `<button title="Delete" id="delete">${icon("delete")}</button>`;
  if (selectedJump) {
    const w = doc.wires[+selected.slice(1)];
    const jump = selectedJump;
    bindScale($("#jumpSize"), () => jump, "size");
    $("#normaliseJump").onclick = () => commitSize(() => normaliseJump(jump));
    $("#backToWire").onclick = () => choose([selected]);
    $("#removeJump").onclick = () => {
      mutate(() => {
        w[3] = w[3].filter((j) => j !== jump);
        if (!w[3].length) {
          w[3] = null;
          trimWire(w);
        }
      });
      choose([selected]);
    };
    return;
  }
  if (many) $("#duplicate").onclick = duplicateGroup;
  else if (p) {
    let lastField = "label";
    for (const k of ["label", "value"]) {
      $("#" + k).onfocus = () => (lastField = k);
      $("#" + k).ondblclick = () =>
        editEquation(p, k, { $, modal, dialog, mutate, inspector, tech });
    }
    $("#mathButton").onclick = () =>
      editEquation(p, lastField, { $, modal, dialog, mutate, inspector, tech });
    $("#normalisePart").onclick = () => commitSize(() => normalise(doc, p));
    bindScale($("#partSize"), () => p, "size");
    if ($("#lineThickness")) bindScale($("#lineThickness"), () => p, "stroke");
    for (const k of ["label", "value"])
      $("#" + k).onchange = (e) =>
        mutate(() => (p[k] = e.target.value.replaceAll("|", "∣").trim()));
    for (const k of ["label", "value"])
      $("#" + k).onkeydown = (e) => {
        if (e.key === "Enter") e.target.blur();
      };
    $("#rotate").onclick = () => mutate(() => (p.rot = (p.rot + 90) % 360));
    $("#duplicate").onclick = () => place(p.t, p.x + 3, p.y + 4, p);
  } else {
    const w = wire;
    bindScale($("#lineThickness"), () => w, 4);
    $("#normaliseWire").onclick = () => commitSize(() => normaliseWire(w));
    $("#flip").onclick = () =>
      mutate(() => {
        [w[0], w[1]] = [w[1], w[0]];
        w[2] = null;
        if (w[3]) w[3] = sortJumps(w[3].map((j) => ({ ...j, t: 1e6 - j.t })));
        trimWire(w);
      });
    $("#resetRoute").onclick = () =>
      mutate(() => {
        w[2] = null;
        trimWire(w);
      });
    if ($("#clearJumps"))
      $("#clearJumps").onclick = () => {
        mutate(() => {
          w[3] = null;
          trimWire(w);
        });
        inspector();
      };
  }
  $("#delete").onclick = () =>
    mutate(() => {
      if (p) {
        doc.wires = doc.wires.filter(
          (w) => !w.slice(0, 2).some((a) => chosen(a.split(".")[0])),
        );
        doc.parts = doc.parts.filter((v) => !chosen(v.id));
      } else doc.wires.splice(+selected.slice(1), 1);
      group.clear();
      selected = null;
      inspector();
    });
}
function setTool(k, t = null) {
  if (k === "autoJump") return mutate(() => (doc.autoJump = !doc.autoJump));
  if (k === "grid") {
    grid = !grid;
    render();
    return;
  }
  group.clear();
  selectedJump = null;
  reconnect = null;
  mode = k;
  part = t;
  selected = from = null;
  inspector();
  $("aside").classList.remove("open");
  notify(
    k === "wire"
      ? "Click two pins to connect · Esc to finish"
      : t
        ? "Click to place " + names[t] + " · Shift to repeat"
        : "",
  );
  render();
}
for (const k in tools)
  $("#" + k).onclick = () => setTool(k, { text: "TEXT", node: "NODE" }[k]);
function place(t, x, y, clone = null, repeat = false) {
  let n = 1;
  while (doc.parts.some((p) => p.id === t + n)) n++;
  const label =
    clone?.label ??
    {
      IN: "V_{in}",
      OUT: "V_{out}",
      TEXT: "Label",
      VCC: "V_{CC}",
      GND: "",
      NODE: "",
    }[t] ??
    t + "_" + n;
  mutate(() =>
    doc.parts.push({
      t,
      x,
      y,
      id: t + n,
      rot: clone?.rot || 0,
      span: clone?.span ?? 80,
      size: clone?.size ?? 100,
      ...(clone?.stroke ? { stroke: clone.stroke } : {}),
      ...(clone?.strokeBase ? { strokeBase: clone.strokeBase } : {}),
      label,
      value: clone?.value || "",
    }),
  );
  if (!repeat) {
    setTool("select");
    selected = t + n;
    inspector();
    render();
    if (t === "TEXT") $("#label").select();
  }
}
$("#search").oninput = library;
$("#search").onkeydown = (e) => {
  if (e.key === "Enter") $("[data-type]")?.click();
};
$("#parts").onclick = (e) => {
  const t = e.target.closest("button")?.dataset.type;
  if (t) setTool("place", t);
};
$("#parts").ondragstart = (e) =>
  e.dataTransfer.setData("text/plain", e.target.closest("button").dataset.type);
canvas.ondragover = (e) => e.preventDefault();
function point(e) {
  let r = canvas.getBoundingClientRect();
  return [
    Math.round(((e.clientX - r.left - r.width / 2) / scale + cx) / 20),
    Math.round(((e.clientY - r.top - r.height / 2) / scale + cy) / 20),
  ];
}
const JUMP_MIME = "application/x-flux-jump";
$("#jump").ondragstart = (e) => e.dataTransfer.setData(JUMP_MIME, "jump");
function pointerWorld(e) {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(
    canvas.getScreenCTM().inverse(),
  );
}
function pathFor(wire) {
  return wirePoints(
    wire,
    new Map(
      doc.parts
        .flatMap((p) => terminals(p, componentPercent(doc)))
        .map((p) => [p.ref, p]),
    ),
  );
}
function placeJump(e, id) {
  const p = pointerWorld(e);
  const candidates = isWire(id) ? [+id.slice(1)] : doc.wires.map((_, i) => i);
  let best;
  for (const i of candidates) {
    const hit = jumpAt(
      pathFor(doc.wires[i]),
      p,
      jumpRadius(doc.jumps, 100, doc.jumpBase),
    );
    if (hit && (!best || hit.dist < best.dist)) best = { ...hit, i };
  }
  if (!best || best.dist * scale > 13)
    return notify("Place the jump on a straight wire segment");
  const w = doc.wires[best.i];
  const jump = addJump(w, best.t);
  setTool("select");
  choose(["@" + best.i], jump);
}
function addJump(w, t) {
  const existing = w[3]?.find((j) => j.t === t);
  if (existing) return existing;
  const jump = { t, size: 100 };
  mutate(() => {
    w[2] ??= null;
    w[3] = sortJumps([...(w[3] ?? []), jump]);
  });
  return jump;
}
canvas.ondrop = (e) => {
  e.preventDefault();
  if (e.dataTransfer.getData(JUMP_MIME))
    return placeJump(e, e.target.closest("[data-id]")?.dataset.id);
  const t = e.dataTransfer.getData("text/plain");
  if (Object.hasOwn(names, t)) place(t, ...point(e));
};
let lastWire;
function splitWire(index, x, y, seg) {
  const w = doc.wires[index],
    [a, b, r] = w,
    pts = new Map(
      doc.parts
        .flatMap((p) => terminals(p, componentPercent(doc)))
        .map((pt) => [pt.ref, pt]),
    );
  const line = wirePoints(w, pts),
    u = line[seg],
    v = line[seg + 1];
  if (!v) return;
  if (u.x === v.x) x = Math.round(u.x / 20);
  else y = Math.round(u.y / 20);
  if ([pts.get(a), pts.get(b)].some((pt) => pt.x === 20 * x && pt.y === 20 * y))
    return;
  let n = 1;
  while (doc.parts.some((p) => p.id === "J" + n)) n++;
  const id = "J" + n;
  mutate(() => {
    doc.parts.push({
      t: "NODE",
      id,
      x,
      y,
      rot: 0,
      span: 80,
      size: 100,
      label: "",
      value: "",
    });
    const left = [a, id],
      right = [id, b];
    if (r) {
      const mid = { x: x * 20, y: y * 20 };
      if (mid[r.axis] === r.at * 20) {
        left.push({ ...r });
        right.push({ ...r });
      } else if (u === line[0]) right.push({ ...r });
      else left.push({ ...r });
    }
    if (w[3]) {
      const total = line
        .slice(1)
        .reduce(
          (n, b, i) => n + Math.hypot(b.x - line[i].x, b.y - line[i].y),
          0,
        );
      const prefix = line
        .slice(1, seg + 1)
        .reduce(
          (n, b, i) => n + Math.hypot(b.x - line[i].x, b.y - line[i].y),
          0,
        );
      const fraction =
        (prefix +
          Math.min(
            Math.hypot(v.x - u.x, v.y - u.y),
            Math.abs(u.x === v.x ? y * 20 - u.y : x * 20 - u.x),
          )) /
        total;
      for (const [side, arr] of [
        [
          left,
          w[3]
            .filter((j) => j.t / 1e6 < fraction)
            .map((j) => ({ ...j, t: Math.round(j.t / fraction) })),
        ],
        [
          right,
          w[3]
            .filter((j) => j.t / 1e6 > fraction)
            .map((j) => ({
              ...j,
              t: Math.round((j.t - fraction * 1e6) / (1 - fraction)),
            })),
        ],
      ]) {
        const valid = sortJumps(arr.filter(({ t }) => t > 0 && t < 1e6));
        if (valid.length) {
          side[2] ??= null;
          side[3] = valid;
        }
      }
    }
    if (w[4] != null || w[5] != null)
      for (const side of [left, right]) {
        side[2] ??= null;
        side[3] ??= null;
        side[4] = w[4] ?? null;
        if (w[5] != null) side[5] = w[5];
      }
    doc.wires.splice(index, 1, left, right);
  });
  setTool("wire");
  from = id;
  render();
  notify("Click a pin to finish the branch");
}
function connect(pin) {
  if (!pin) {
    if (!reconnect) from = null;
    render();
    return;
  }
  if (!from) {
    from = pin;
    render();
    return;
  }
  if (
    pin === from ||
    doc.wires.some(
      (w, i) => i !== reconnect?.index && w.includes(pin) && w.includes(from),
    )
  ) {
    notify("Choose a different, unconnected pin");
    return;
  }
  if (reconnect) {
    const { index, end } = reconnect;
    mutate(() => {
      doc.wires[index][end] = pin;
    });
    setTool("select");
    choose(["@" + index]);
    return;
  }
  mutate(() => doc.wires.push([from, pin]));
  from = null;
  render();
}
canvas.onpointerdown = (e) => {
  if (e.button === 2 || drag) return;
  if (document.activeElement.closest("#inspector"))
    document.activeElement.blur();
  $("aside").classList.remove("open");
  const id = e.target.closest("[data-id]")?.dataset.id,
    [x, y] = point(e),
    pan = mode === "hand" || space || e.button === 1;
  if (!pan && (isMark(mode) || e.target.dataset.corner)) {
    const before = serialize(doc),
      corner = e.target.dataset.corner;
    let mark,
      ax = x,
      ay = y;
    if (corner) {
      mark = doc.parts.find((p) => p.id === id);
      ax = mark.x + (corner.includes("w") ? mark.w : 0);
      ay = mark.y + (corner.includes("n") ? mark.h : 0);
    } else {
      if (Math.abs(x) > 1000 || Math.abs(y) > 1000)
        return notify("Place within ±1000 grid cells");
      let i = 1;
      while (doc.parts.some((p) => p.id === mode + i)) i++;
      mark = createMark(mode, mode + i, x, y);
      doc.parts.push(mark);
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {
      mark,
      ax,
      ay,
      before,
      creating: !corner,
      x: e.clientX,
      y: e.clientY,
    };
    render();
    return;
  }
  if (!pan && e.target.dataset.jump) {
    const [index, k, autoT] = e.target.dataset.jump.split(":");
    const wire = doc.wires[+index];
    if (k === "auto") {
      const jump = addJump(wire, +autoT);
      setTool("select");
      choose(["@" + index], jump);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {
      jump: wire[3][+k],
      wire,
      index,
      before: serialize(doc),
      x: e.clientX,
      y: e.clientY,
    };
    return;
  }
  if (!pan && mode === "jump") return placeJump(e, id);
  if (!pan && part) return place(part, x, y, null, e.shiftKey);
  if (!pan && mode === "wire") return connect(e.target.dataset.pin);
  if (!pan && e.target.hasAttribute("data-end")) {
    const index = +selected.slice(1),
      end = +e.target.dataset.end;
    setTool("wire");
    reconnect = { index, end };
    from = doc.wires[index][1 - end];
    render();
    notify("Click the new pin · Esc cancels");
    return;
  }
  const d = { x: e.clientX, y: e.clientY, cx, cy, pan, before: serialize(doc) };
  if (!pan && isWire(id)) {
    const now = performance.now(),
      index = +id.slice(1);
    if (
      lastWire?.id === id &&
      now - lastWire.time < 420 &&
      lastWire.x === x &&
      lastWire.y === y
    ) {
      lastWire = null;
      return splitWire(index, x, y, +e.target.dataset.seg);
    }
    lastWire = { id, x, y, time: now };
    choose([id]);
    d.wire = doc.wires[index];
    d.axis = e.target.dataset.axis;
    d.initial = d.wire[2];
  } else if (!pan && id) {
    if (e.shiftKey) {
      const ids = new Set(isWire(selected) ? [] : group);
      if (selected && !isWire(selected)) ids.add(selected);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return choose(ids);
    }
    if (!chosen(id) || !group.size) choose([id]);
    d.move = moving(group);
  } else if (!pan) {
    d.base = e.shiftKey && !isWire(selected) ? [...group] : [];
    choose(d.base);
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      canvas.getScreenCTM().inverse(),
    );
    d.origin = pt;
    d.box = { left: pt.x, top: pt.y, width: 0, height: 0 };
  }
  canvas.setPointerCapture(e.pointerId);
  drag = d;
};
canvas.onpointermove = (e) => {
  if (from) {
    const a = doc.parts
        .flatMap((p) => terminals(p, componentPercent(doc)))
        .find((v) => v.ref === from),
      [x, y] = point(e);
    $("#ghost").setAttribute("d", `M${a.x} ${a.y}H${20 * x}V${20 * y}`);
  }
  if (!drag) return;
  const dx = (e.clientX - drag.x) / scale,
    dy = (e.clientY - drag.y) / scale;
  if (drag.jump) {
    if (Math.hypot(dx, dy) * scale > 3 || drag.moved) {
      drag.moved = true;
      const hit = jumpAt(
        pathFor(drag.wire),
        pointerWorld(e),
        jumpRadius(doc.jumps, drag.jump.size, doc.jumpBase, drag.jump.base),
      );
      if (hit && !drag.wire[3].some((j) => j !== drag.jump && j.t === hit.t))
        drag.jump.t = hit.t;
    }
  } else if (drag.mark) {
    if (Math.abs(dx) + Math.abs(dy) > 4)
      resizeMark(drag.mark, drag.ax, drag.ay, ...point(e));
  } else if (drag.pan) {
    cx = drag.cx - dx;
    cy = drag.cy - dy;
  } else if (drag.box) {
    const { x, y } = drag.origin,
      left = x + Math.min(0, dx),
      top = y + Math.min(0, dy),
      width = Math.abs(dx),
      height = Math.abs(dy);
    drag.box = { left, top, width, height };
    group.clear();
    drag.base.forEach((id) => group.add(id));
    for (const p of doc.parts)
      if (
        p.x * 20 >= left &&
        p.x * 20 <= left + width &&
        p.y * 20 >= top &&
        p.y * 20 <= top + height
      )
        group.add(p.id);
    selected = group.values().next().value;
  } else if (drag.wire && drag.axis) {
    const axis = drag.axis,
      delta = Math.round((axis === "x" ? dx : dy) / 20);
    if (delta) {
      lastWire = null;
      const [x, y] = point(e);
      drag.wire[2] = { axis, at: axis === "x" ? x : y };
    } else if (drag.initial) drag.wire[2] = drag.initial;
    else {
      drag.wire[2] = null;
      trimWire(drag.wire);
    }
  } else drag.move?.(Math.round(dx / 20), Math.round(dy / 20));
  render();
};
canvas.onpointerup = () => {
  if (!drag) return;
  const d = drag;
  drag = null;
  if (d.mark) {
    setTool("select");
    choose([d.mark.id]);
    if (d.creating) inspector(true);
  }
  if (d.jump) {
    d.wire[3] = sortJumps(d.wire[3]);
    if (mode !== "select") setTool("select");
    choose(["@" + d.index], d.jump);
  }
  if (d.box) inspector();
  change(d.before);
};
canvas.onpointercancel = () => {
  if (!drag) return;
  doc = parse(drag.before);
  drag = null;
  setTool("select");
};
function zoom(mult) {
  scale = Math.max(0.01, Math.min(4, scale * mult));
  render();
}
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.002));
};
$("#plus").onclick = () => zoom(1.2);
$("#minus").onclick = () => zoom(1 / 1.2);
$("#percent").onclick = () => zoom(1 / scale);
$("#fit").onclick = fit;
for (const k of ["academic", "technical"])
  $("#" + k).onclick = () => {
    tech = k === "technical";
    library();
    change();
  };
function tab(code) {
  $("#library").hidden = code;
  $("#source").hidden = !code;
  $("#partsTab").classList.toggle("active", !code);
  $("#codeTab").classList.toggle("active", code);
  if (!code && dirty) {
    dirty = false;
    source.value = serialize(doc);
    $("#error").textContent = "";
  }
  fit();
}
$("#partsTab").onclick = () => {
  if (!dirty || confirm("Discard unapplied code?")) tab(false);
};
$("#codeTab").onclick = () => tab(true);
$("#menu").onclick = () => $("aside").classList.toggle("open");
source.oninput = () => {
  dirty = true;
  $("#error").textContent = "Draft · Apply to update the canvas";
};
$("#apply").onclick = () => {
  try {
    const blocks = [
      ...source.value.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm),
    ];
    if (blocks.length > 1) throw Error("Paste just one circuit block");
    const next = parse(blocks[0]?.[1] ?? source.value);
    if (!next.parts.length)
      throw Error("Paste a circuit with at least one component");
    dirty = false;
    mutate(() => (doc = next));
    $("#error").textContent = "";
    setTool("select");
    fit();
    notify("Circuit updated");
  } catch (e) {
    $("#error").textContent = e.message;
  }
};
function modal(title, html) {
  $("h2").textContent = title;
  $("#content").innerHTML = html;
  dialog.showModal();
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    notify("Copied to clipboard");
  } catch {
    modal("Select and copy", "<textarea readonly>" + esc(text) + "</textarea>");
    $("#content textarea").select();
  }
}
$("#prompt").onclick = () => copy(guide);
$("#copy").onclick = () => copy(source.value);
$("#syntax").onclick = () =>
  modal("FluxScript guide", "<pre>" + esc(guide) + "</pre>");
$("#help").onclick = () =>
  modal(
    "Drawing in Flux",
    `<strong>Annotations</strong> · B dotted box, O dotted oval, K highlight, N sticky note. Drag to draw; click an edge to select, then drag a corner to resize. Use the colour swatch or type a caption. Notes support multiple lines. Click outside to finish. Annotations export with the drawing.<hr>Drag a component onto the grid or click it, then click to place. Hold Shift to repeat. Select a symbol to edit its label and value. Click Ω Math to insert symbols and preview equations in a label or value. Use R_1, V_{out}, I_{rms}^2, \\frac{V}{R}, \\sqrt{2}, \\alpha or Ω. Braces group longer expressions. This is typesetting, not a calculator. Press T, click an empty spot and type to place a free text note. Press Enter to finish. Label a wire by selecting a junction and typing its name.<hr>Drawing scale changes components, labels, jumps and line thickness independently, including exports. Select a symbol or wire for its own Line thickness slider. Select a symbol to adjust its Size relative to the global setting. Select a text note to resize just that note. Normalise makes the current sizes the new 100% without moving anything. Use it in an item’s inspector to normalise only that item, or under Drawing scale to normalise all sizes and thicknesses. Zoom is never saved. Press F to fit.<hr>Connect A in series and V in parallel. On the round wattmeter (WM), left/right carry current; top/bottom sense voltage. On the coil wattmeter (WMC), the upper winding goes in series and the lower winding goes across the load. Each winding is numbered left to right: upper .1/.2, lower .3/.4.<hr>Press W, then click two highlighted pins. Double-click a wire in Select mode to branch from it, then click a pin. Drag a wire sideways to change its route, or select it and click an endpoint circle, then its replacement pin. Auto route clears the offset. In code, wire A B @y=4 routes along row 4; @x=3 uses column 3.<hr>Drag on empty space to select components. Shift-click to toggle, Cmd/Ctrl+A to select all, arrows to nudge. Hold Space to pan. Crossings alone do not connect. Drag Jump onto a wire (or press U and click). Select the wire, then click a jump handle to resize it or drag a manual handle to move it. Clicking an automatic handle makes it manual. The underpassing wire stays continuous. Auto jump bridges eligible crossings, never junctions.<pre>/   Search     V   Select\nH   Pan        F   Fit drawing\nR   Rotate     D   Duplicate\nT   Label      J   Junction\nG   Grid       Esc Cancel</pre>In Code, copy AI instructions, paste into a chat with your request, then paste the response back and apply. Review connections before use. This is a drawing tool, not a simulator.`,
  );
$("#project").onclick = () => {
  modal(
    "Circuit",
    `<input id="name" aria-label="Circuit title" value="${esc(doc.title)}"><button class="primary" id="rename">Rename</button><button id="new">New blank circuit</button><button id="sample">Load example filter</button>`,
  );
  $("#rename").onclick = () => {
    mutate(() => (doc.title = $("#name").value.trim() || doc.title));
    dialog.close();
  };
  for (const k of ["new", "sample"])
    $("#" + k).onclick = () => {
      dialog.close();
      dirty = false;
      mutate(() => (doc = parse(k === "new" ? "" : example)));
      setTool("select");
      tab(false);
    };
};
require("./export").installExport({
  $,
  modal,
  dialog,
  bounds,
  art,
  getDocument: () => doc,
});
document.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.key === "Escape") {
    canvas.onpointercancel();
    e.target.blur();
    setTool("select");
    return;
  }
  if (e.target.matches("input,textarea")) return;
  const key = e.key.toLowerCase();
  if (drag) return;
  if (e.metaKey || e.ctrlKey) {
    if (key === "a") {
      e.preventDefault();
      setTool("select");
      choose(doc.parts.map((p) => p.id));
      return;
    }
    if (key === "z") {
      e.preventDefault();
      $(e.shiftKey ? "#redo" : "#undo").click();
    }
    return;
  }
  if (selected && !isWire(selected) && key.startsWith("arrow")) {
    e.preventDefault();
    const step = e.shiftKey ? 5 : 1;
    mutate(() =>
      moving(new Set([...group, selected]))(
        (key === "arrowright" ? 1 : key === "arrowleft" ? -1 : 0) * step,
        (key === "arrowdown" ? 1 : key === "arrowup" ? -1 : 0) * step,
      ),
    );
    return;
  }
  if (key === " ") {
    e.preventDefault();
    space = true;
    return;
  }
  if (key === "/") {
    e.preventDefault();
    $("#partsTab").click();
    $("aside").classList.add("open");
    $("#search").focus();
    return;
  }
  const id =
    Object.keys(styles).find((t) => styles[t].key.toLowerCase() === key) ||
    {
      v: "select",
      w: "wire",
      u: "jump",
      h: "hand",
      j: "node",
      t: "text",
      f: "fit",
      g: "grid",
    }[key] ||
    (selected &&
      { r: "rotate", d: "duplicate", delete: "delete", backspace: "delete" }[
        key
      ]);
  if (id) $("#" + id)?.click();
};
document.onkeyup = () => (space = false);
window.onblur = () => (space = false);
window.onresize = fit;
library();
change();
fit();
