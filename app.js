const {
  MAX_POINTS,
  alignAxis,
  bendAt,
  waypoint,
  routePoints,
  offsetSegment,
  colors,
  wireColor,
  wireNamePattern,
} = require("./routes");
const { jumpAt, jumpRadius, sortJumps, previewWirePath } = require("./jumps");
const { esc, path } = require("./svg");
const { groups, names, symbol, details, partCatalog } = require("./components");
const { example, parse, serialize } = require("./circuit");
const { guide } = require("./prompt");
const { aiPackage } = require("./ai-package");
const { diagrams, connectivity } = require("./diagrams");
const {
  componentPercent,
  normalise,
  normaliseWire,
  normaliseJump,
  terminals,
  wirePoints,
} = require("./geometry");
const { editEquation } = require("./math-editor");
const { spacedWires } = require("./clearance");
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
  bend: "M3 19h8l7-13M8.5 16.5h5v5h-5z",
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
  bend: "Add bend (E)",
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
      `${["wire", "grid", "BOX"].includes(k) ? "<i></i>" : ""}<button id="${k}" title="${name}" aria-label="${name}" ${k === "jump" ? 'draggable="true"' : k === "autoJump" ? 'aria-pressed="false"' : ""}>${icon(k)}${k === "autoJump" ? "<span>Auto jump</span>" : k === "bend" ? "<span>Bend</span>" : ""}</button>`,
  )
  .join("");
let doc = parse(example),
  view = "academic",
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
  const saved = JSON.parse(
    localStorage.fluxV3 || localStorage.fluxV2 || localStorage.flux,
  );
  doc = parse(saved.code);
  view = ["academic", "technical", "practical"].includes(saved.view)
    ? saved.view
    : saved.tech
      ? "technical"
      : "academic";
} catch {}
function notify(msg) {
  clearTimeout(timer);
  $("#notice").hidden = !msg;
  $("#notice").textContent = msg;
  timer = setTimeout(() => ($("#notice").hidden = true), 3200);
}
const openedGroups = new Set(["Passive", "Sources", "Meters"]);
const perpendicularWiring = () => doc.wiring === "perpendicular";
const roundedWiring = () => view === "practical" && !!doc.roundedWires;
const freeWire = () => roundedWiring() && !perpendicularWiring();
const draftBends = () => roundedWiring() || perpendicularWiring();
let cableDraft = [],
  hoverWireEnd,
  hoverIsPin = false,
  shiftRoute = false,
  lockedDraft = false;
const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
function setTheme(theme) {
  const active = ["bookish", "classic"].includes(theme) ? theme : "studio";
  document.body.dataset.theme = active;
  for (const button of themeButtons)
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.themeChoice === active),
    );
  try {
    localStorage.fluxThemeV3 = active;
  } catch {}
}
try {
  setTheme(localStorage.fluxThemeV3);
} catch {
  setTheme("studio");
}
for (const button of themeButtons)
  button.onclick = () => {
    setTheme(button.dataset.themeChoice);
    render();
  };
const viewIds = ["academic", "technical", "practical"];
function matchParts(t, group, words) {
  const hay = `${names[t]} ${t} ${group} ${details(t).aliases}`.toLowerCase();
  return words.every((word) => hay.includes(word));
}
function library() {
  const q = $("#search").value.trim().toLowerCase();
  const words = q.split(/\s+/);
  let count = 0;
  $("#parts").innerHTML =
    Object.entries(groups)
      .map(([group, list]) => {
        const matching = list.filter((t) => matchParts(t, group, words));
        if (!matching.length) return "";
        count += matching.length;
        const open = !!q || openedGroups.has(group);
        const chips = open ? tileMarkup(matching) : "";
        return `<details data-group="${esc(group)}" ${open ? "open" : ""}><summary><span>${esc(group)} <small>${matching.length}</small></span>${icon("down")}</summary><div class="tiles">${chips}</div></details>`;
      })
      .join("") || "<p>No matching components.</p>";
  $("#partCount").textContent =
    count + (q ? " matches" : " parts · click a group to browse");
}
function tileMarkup(types) {
  return types
    .map(
      (t) =>
        `<button draggable="true" data-type="${t}" title="${esc(names[t])} · ${t}"><svg width="56" height="32" viewBox="${details(t).bounds.join(" ")}" stroke="currentColor" stroke-width="${t === "OP" ? 8 : 3}" stroke-linejoin="round" stroke-linecap="round" fill="none">${symbol(t, view !== "academic", 0, view === "practical")}</svg><span>${esc(names[t])}</span></button>`,
    )
    .join("");
}
$("#parts").addEventListener(
  "toggle",
  (e) => {
    const section = e.target,
      group = section.dataset.group;
    if (!group || !section.isConnected || $("#search").value.trim()) return;
    if (section.open) {
      openedGroups.add(group);
      if (!section.querySelector(".tiles button"))
        section.querySelector(".tiles").innerHTML = tileMarkup(groups[group]);
    } else openedGroups.delete(group);
  },
  true,
);
const group = new Set();
let hoverNet,
  reconnect = null,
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
function art(edit, drawing = doc, railLayout) {
  return renderDrawing({
    doc: drawing,
    railLayout,
    tech: view !== "academic",
    practical: view === "practical",
    advanced: perpendicularWiring(),
    wireup: view === "practical" && !!doc.wireup,
    retro: edit && document.body.dataset.theme === "bookish",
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
function bindScale(input, target, key, styled) {
  let before;
  input.oninput = () => {
    before ??= serialize(doc);
    for (const obj of styled ?? [target()]) obj[key] = input.valueAsNumber;
    input.nextElementSibling.textContent = input.value + "%";
    render();
  };
  input.onchange = () => {
    change(before);
    before = undefined;
  };
}
const scaleKeys = ["components", "labels", "wireLabelsSize", "jumps", "lines"];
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
    delete doc.wireGap;
  });
let lastGap = 12;
function bindGap(input, wire) {
  let before;
  input.oninput = () => {
    before ??= serialize(doc);
    const value = input.valueAsNumber;
    if (wire) wire[11] = value;
    else if (value) doc.wireGap = lastGap = value;
    else delete doc.wireGap;
    render();
  };
  input.onchange = () => {
    change(before);
    before = undefined;
  };
}
bindGap($("#wireGap"));
$("#wireSpacing").onclick = () =>
  mutate(() => {
    if (doc.wireGap) {
      lastGap = doc.wireGap;
      delete doc.wireGap;
    } else doc.wireGap = lastGap;
  });
function render() {
  const gap = doc.wireGap || 0;
  $("#wireGap").value = gap;
  $("#wireGap").nextElementSibling.textContent = gap || "Off";
  $("#wireSpacing").setAttribute("aria-pressed", String(!!gap));
  if ($("#localGap") && isWire(selected)) {
    const w = doc.wires[+selected.slice(1)];
    if (w) {
      const local = w[11] ?? gap;
      $("#localGap").value = local;
      $("#localGap").nextElementSibling.textContent = local || "Off";
      $("#inheritGap").setAttribute("aria-pressed", String(w[11] == null));
    }
  }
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
  hoverNet = undefined;
  updateGhost();
  $("#wiringMode").value = perpendicularWiring() ? "perpendicular" : "simple";
  $("#roundedWires").hidden = view !== "practical";
  $("#roundedWires").setAttribute("aria-pressed", String(roundedWiring()));
  $("#showWireLabels").setAttribute(
    "aria-pressed",
    String(
      !!(view === "practical"
        ? (doc.practicalLabels ?? doc.wireup)
        : doc.wireLabels),
    ),
  );
  $("#wireLabelsToggle").hidden = view === "practical";
  $("#wireLabelsToggle").setAttribute("aria-pressed", String(!!doc.wireLabels));
  $("#wireupToggle").hidden = view !== "practical";
  $("#wireupToggle").setAttribute("aria-pressed", String(!!doc.wireup));
  $("#wireupSection").hidden = view !== "practical" || !doc.wireup;
  if (!$("#wireupSection").hidden && !$("#diagrams").hidden) renderWireList();
  $("#hint").textContent =
    mode === "wire"
      ? reconnect
        ? "Choose a replacement pin · Esc cancels"
        : from
          ? draftBends()
            ? "Click to add bends · Shift aligns · Click a pin to finish"
            : "Choose the destination pin · Shift-click to align a bend"
          : "Choose the first pin"
      : mode === "hand"
        ? "Drag to pan · V to select"
        : part
          ? "Click to place · Shift to repeat"
          : isWire(selected)
            ? perpendicularWiring()
              ? "Drag a segment or bend · Shift-click a segment to add a bend"
              : "Drag a line to reroute · Click a circle to reconnect"
            : selected
              ? "Arrow keys to nudge · Shift-click to add"
              : "Drag to select · Space to pan · W to wire";
  if (
    mode === "select" &&
    isWire(selected) &&
    doc.wires[+selected.slice(1)]?.[12]
  )
    $("#hint").textContent =
      "Drag a rail or branch · Alt-click a branch for automatic placement";
  if (mode === "bend")
    $("#hint").textContent = isWire(selected)
      ? "Click to place · Shift aligns · Alt-click a handle to remove"
      : "Click a wire to place a bend · E";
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
  $("#bend").setAttribute("aria-pressed", String(mode === "bend"));
  $("#autoJump").setAttribute("aria-pressed", String(doc.autoJump));
  for (const id of viewIds) {
    $("#" + id).classList.toggle("active", view === id);
    $("#" + id).setAttribute("aria-pressed", String(view === id));
  }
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
    localStorage.fluxV3 = JSON.stringify({ code, view });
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
    .map(([, , r]) => ({ r, at: r.at, points: r.points }));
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
    for (const { r, at, points } of routes) {
      if (points)
        r.points = points.map((p) =>
          waypoint({ x: p.x + 20 * dx, y: p.y + 20 * dy }),
        );
      else r.at = at + (r.axis === "x" ? dx : dy);
    }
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
    .map(
      ([a, b, route, jumps, stroke, strokeBase, color, name, ...labelStyle]) =>
        trimWire([
          ref(a),
          ref(b),
          route ? { ...route } : null,
          jumps?.map((jump) => ({ ...jump })) ?? null,
          stroke ?? null,
          strokeBase ?? null,
          color ?? null,
          name ?? null,
          ...labelStyle.slice(0, 4),
          ...(labelStyle[4]
            ? [
                {
                  ...labelStyle[4],
                  at: labelStyle[4].at + (labelStyle[4].axis === "x" ? 60 : 80),
                },
              ]
            : []),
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
    content = `<input id="label" placeholder="Label: R_1" aria-label="Label" value="${esc(p.label)}"><input id="value" placeholder="Value" aria-label="Value" value="${esc(p.value)}"><button id="mathButton" title="Greek letters, units and equations">Ω Math</button><label class="partScale">Size<input id="partSize" type="range" min="50" max="200" value="${p.size}"><output for="partSize">${p.size}%</output></label>${p.t === "TEXT" ? "" : thicknessSlider(p.stroke)}${canSpace(p) ? `<button id="bufferPart">Space components…</button>` : ""}<button id="normalisePart" title="Make this item’s size and thickness the new 100%">Normalise</button><button title="Rotate (R)" id="rotate">${icon("rotate")}</button>${duplicate}`;
  else if (selectedJump)
    content = `<label class="partScale">Jump size<input id="jumpSize" type="range" min="50" max="200" value="${selectedJump.size}"><output for="jumpSize">${selectedJump.size}%</output></label><button id="normaliseJump" title="Make this jump’s size the new 100%">Normalise</button><button id="removeJump">Remove jump</button><button id="backToWire">Wire options</button>`;
  else
    content = `<input id="wireName" aria-label="Wire name" placeholder="Name (e.g. SDA)" maxlength="24" value="${esc(wire[7] ?? "")}"><label>Color <select id="wireColor"><option value="">Auto</option>${Object.keys(
      colors,
    )
      .map(
        (color) =>
          `<option value="${color}" ${wire[6] === color ? "selected" : ""}>${color}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Label <select id="wireVisibility"><option value="">Follow global</option><option value="on">Show</option><option value="off">Hide</option></select></label><label class="partScale">Label size<input type="range" id="wireSize" min="50" max="200" value="${wire[8] ?? 100}"><output for="wireSize">${wire[8] ?? 100}%</output></label><label class="partScale">Wire spacing<input id="localGap" type="range" min="0" max="60" value="${wire[11] ?? doc.wireGap ?? 0}"><output for="localGap">${wire[11] ?? doc.wireGap ?? "Off"}</output></label><button id="inheritGap" title="Remove local spacing override">Use global gap</button>${thicknessSlider(wire[4] ?? 100)}<button id="normaliseWire" title="Make this wire’s label size and thickness the new 100%">Normalise</button><button id="flip">Flip bend</button><button id="resetRoute">Auto route</button>${wire[3]?.length ? '<button id="clearJumps">Clear manual jumps</button>' : ""}`;
  box.innerHTML = selectedJump
    ? content
    : content + `<button title="Delete" id="delete">${icon("delete")}</button>`;
  if (!selectedJump && !isMark(p?.t)) {
    const button = document.createElement("button");
    button.textContent = wire?.[12] ? "Edit rail…" : "Signal rails…";
    button.id = "editRails";
    button.onclick = openRails;
    box.prepend(button);
  }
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
        editEquation(p, k, {
          $,
          modal,
          dialog,
          mutate,
          inspector,
          tech: view !== "academic",
        });
    }
    $("#mathButton").onclick = () =>
      editEquation(p, lastField, {
        $,
        modal,
        dialog,
        mutate,
        inspector,
        tech: view !== "academic",
      });
    $("#normalisePart").onclick = () => commitSize(() => normalise(doc, p));
    if ($("#bufferPart")) $("#bufferPart").onclick = () => previewSpacing(p.id);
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
    if (w[12]) {
      const ids = railMembers(+selected.slice(1)),
        r = w[12];
      box.insertAdjacentHTML(
        "afterbegin",
        `<strong>${r.axis.toUpperCase()} ${r.at} · ${ids.length} wires</strong><button id="lockRail">${r.locked ? "Unlock" : "Lock"}</button><button id="detachRail">Detach wire</button><button id="releaseRail">Remove rail</button>`,
      );
      $("#lockRail").onclick = () => {
        mutate(() => {
          for (const i of ids)
            doc.wires[i][12] = { ...doc.wires[i][12], locked: !r.locked };
        });
        inspector();
      };
      const detach = (which) => {
        mutate(() => {
          for (const i of which) {
            doc.wires[i].splice(12);
            trimWire(doc.wires[i]);
          }
        });
        inspector();
      };
      $("#detachRail").onclick = () => detach([+selected.slice(1)]);
      $("#releaseRail").onclick = () => detach(ids);
      for (const id of [
        "flip",
        "resetRoute",
        "inheritGap",
        "editRails",
        "detachRail",
        "releaseRail",
      ])
        $("#" + id).disabled =
          id === "flip" ||
          id === "resetRoute" ||
          id === "inheritGap" ||
          r.locked;
      $("#localGap").disabled = true;
    }
    const styled = w[12]
      ? railMembers(+selected.slice(1)).map((i) => doc.wires[i])
      : [w];
    bindScale($("#lineThickness"), () => w, 4, styled);
    bindGap($("#localGap"), w);
    $("#inheritGap").onclick = () =>
      mutate(() => {
        w[11] = null;
        trimWire(w);
      });
    bindScale($("#wireSize"), () => w, 8, styled);
    $("#wireVisibility").value = w[9] ?? "";
    $("#wireVisibility").onchange = (e) =>
      mutate(() => {
        for (const v of styled) v[9] = e.target.value || null;
        trimWire(w);
      });
    $("#normaliseWire").onclick = () => commitSize(() => normaliseWire(w));
    const name = $("#wireName");
    name.onchange = () => {
      const value = name.value.trim();
      if (value && !wireNamePattern.test(value)) {
        name.value = w[7] ?? "";
        return notify("Use letters, digits or _+./- for wire names");
      }
      name.value = value;
      mutate(() => {
        for (const v of styled) v[7] = value || null;
        trimWire(w);
      });
    };
    if ($("#wireColor"))
      $("#wireColor").onchange = (e) =>
        mutate(() => {
          for (const v of styled) v[6] = e.target.value || null;
          trimWire(w);
        });
    $("#flip").onclick = () =>
      mutate(() => {
        const pathBefore = w[2]?.points ? pathFor(w) : [];
        [w[0], w[1]] = [w[1], w[0]];
        w[2] = w[2]?.points
          ? {
              ...w[2],
              points: pathBefore
                .slice(1, -1)
                .reverse()
                .map(waypoint)
                .slice(0, MAX_POINTS),
            }
          : null;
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
        if (doc.reserved)
          doc.reserved = doc.reserved.filter((r) => !chosen(r.split(".")[0]));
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
  const keepWire = k === "bend" && isWire(selected) ? selected : null;
  group.clear();
  selectedJump = null;
  reconnect = null;
  mode = k;
  part = t;
  from = null;
  selected = keepWire;
  if (keepWire) group.add(keepWire);
  cableDraft = [];
  lockedDraft = shiftRoute = hoverIsPin = false;
  hoverWireEnd = null;
  inspector();
  $("aside").classList.remove("open");
  notify(
    k === "wire"
      ? "Click two pins to connect · Esc cancels"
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
function visibleWire(w) {
  return spacedWires(doc)[doc.wires.indexOf(w)] ?? w;
}
function manualRoute(w, route) {
  if (doc.wireGap || w[11]) w[11] = 0;
  w[2] = route;
  trimWire(w);
}
function pathFor(wire) {
  wire = visibleWire(wire);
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
    if (doc.wires[i][12]) continue;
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
  if (visibleWire(w) !== w) return notify("Use Bend to edit a spaced route");
  const line = wirePoints(w, pts),
    u = line[seg],
    v = line[seg + 1];
  if (!v || r?.points) return;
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
    for (const side of [left, right]) {
      for (let k = 8; k < w.length; k++) side[k] = w[k];
      if (w[6]) side[6] = w[6];
      if (w[7]) {
        side[6] ??= null;
        side[7] = w[7];
      }
    }
    doc.wires.splice(index, 1, left, right);
  });
  setTool("wire");
  from = id;
  render();
  notify("Click a pin to finish the branch");
}
function pinMap() {
  return new Map(
    doc.parts
      .flatMap((p) => terminals(p, componentPercent(doc)))
      .map((pt) => [pt.ref, pt]),
  );
}
const snapWireGrid = ({ x, y }) => ({
  x: Math.round(x / 20) * 20,
  y: Math.round(y / 20) * 20,
});
function updateGhost() {
  const ghost = $("#ghost");
  if (!from || !hoverWireEnd || !ghost) return;
  const a = pinMap().get(from);
  if (!a) return;
  const target =
    hoverIsPin || (freeWire() && !shiftRoute && !lockedDraft)
      ? hoverWireEnd
      : snapWireGrid(hoverWireEnd);
  const endpoint =
    shiftRoute && !hoverIsPin
      ? alignAxis(cableDraft.at(-1) ?? a, target)
      : target;
  const line = routePoints(
    a,
    endpoint,
    cableDraft,
    freeWire() && !shiftRoute && !lockedDraft && !reconnect,
  );
  ghost.setAttribute("d", previewWirePath(line, roundedWiring() ? 10 : 0));
}
function connect(pin, e) {
  if (pin && doc.reserved?.includes(pin))
    return notify("Reserved hole · release it in Build");
  if (!pin) {
    if (
      from &&
      !reconnect &&
      e &&
      (draftBends() || e.shiftKey || cableDraft.length)
    ) {
      if (cableDraft.length >= MAX_POINTS)
        return notify("Finish this wire before adding more bends");
      const p = pointerWorld(e);
      const a = cableDraft.at(-1) ?? pinMap().get(from);
      const target =
        freeWire() && !lockedDraft && !e.shiftKey ? p : snapWireGrid(p);
      const bend = waypoint(e.shiftKey ? alignAxis(a, target) : target);
      if (e.shiftKey) lockedDraft = true;
      if (bend.x !== a.x || bend.y !== a.y) cableDraft.push(bend);
      hoverIsPin = false;
      shiftRoute = !!e.shiftKey;
      hoverWireEnd = bend;
    } else if (!reconnect) from = null;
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
  const newWire = [from, pin];
  const cable = freeWire() && !lockedDraft && !e?.shiftKey;
  if (cableDraft.length || cable)
    newWire[2] = { points: [...cableDraft], cable };
  mutate(() => doc.wires.push(newWire));
  from = null;
  cableDraft = [];
  lockedDraft = shiftRoute = hoverIsPin = false;
  hoverWireEnd = null;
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
  if (!pan && mode === "wire") return connect(e.target.dataset.pin, e);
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
  if (!pan && e.target.hasAttribute("data-bend") && isWire(selected)) {
    const wire = doc.wires[+selected.slice(1)],
      k = Number(e.target.dataset.bend);
    if (e.altKey) {
      mutate(() => {
        const route = visibleWire(wire)[2];
        const points = route.points.filter((_, i) => i !== k);
        manualRoute(
          wire,
          points.length || route.cable ? { ...route, points } : null,
        );
        trimWire(wire);
      });
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {
      bend: k,
      wire,
      initial: visibleWire(wire)[2],
      original: wire[2],
      originalGap: wire[11],
      before: serialize(doc),
      x: e.clientX,
      y: e.clientY,
    };
    return;
  }
  if (!pan && mode === "bend") {
    const target = isWire(id) ? id : isWire(selected) ? selected : null;
    if (!target) return notify("Click a wire to add a bend");
    const wire = doc.wires[+target.slice(1)];
    if (wire[12]) return notify("Detach the wire before adding bends");
    const points = bendAt(
      pathFor(wire),
      pointerWorld(e),
      isWire(id) ? Number(e.target.dataset.seg) : undefined,
      e.shiftKey,
    );
    if (points)
      mutate(() =>
        manualRoute(wire, {
          points,
          cable: !e.shiftKey && (wire[2]?.cable ?? freeWire()),
        }),
      );
    choose([target]);
    return;
  }
  const d = { x: e.clientX, y: e.clientY, cx, cy, pan, before: serialize(doc) };
  if (!pan && isWire(id) && doc.wires[+id.slice(1)][12]) {
    const i = +id.slice(1),
      r = doc.wires[i][12],
      trunk = e.target.closest("[data-trunk]");
    const branch = e.target.closest("[data-branch]")?.dataset;
    choose([id]);
    if (branch && !r.locked) {
      const rail = railMembers(i);
      if (e.altKey) {
        mutate(() => setTap(rail, branch.branch, null));
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      drag = {
        ...d,
        rail,
        axis: r.axis === "x" ? "y" : "x",
        at: +branch.tap,
        originalTap:
          r.taps?.[doc.wires[i][0] === branch.branch ? 0 : 1] ?? null,
        ref: branch.branch,
      };
    }
    if (trunk && !r.locked) {
      canvas.setPointerCapture(e.pointerId);
      drag = { ...d, rail: railMembers(i), axis: r.axis, at: r.at };
    }
    return;
  }
  if (!pan && isWire(id)) {
    const now = performance.now(),
      index = +id.slice(1);
    if (
      !draftBends() &&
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
    d.original = d.wire[2];
    d.originalGap = d.wire[11];
    d.initial = visibleWire(d.wire)[2];
    if (perpendicularWiring() || roundedWiring() || d.initial?.points) {
      d.line = pathFor(d.wire);
      d.segment = Number(e.target.dataset.seg);
      d.cable = d.initial?.cable ?? freeWire();
      if (e.shiftKey && d.line[d.segment + 1]) {
        const points = d.line.slice(1, -1).map(waypoint);
        if (points.length >= MAX_POINTS)
          return notify("This route has reached its bend limit");
        const p = pointerWorld(e),
          u = d.line[d.segment],
          v = d.line[d.segment + 1];
        const vx = v.x - u.x,
          vy = v.y - u.y,
          t = Math.max(
            0,
            Math.min(
              1,
              ((p.x - u.x) * vx + (p.y - u.y) * vy) / (vx * vx + vy * vy),
            ),
          );
        points.splice(
          d.segment,
          0,
          waypoint({ x: u.x + t * vx, y: u.y + t * vy }),
        );
        if (t <= 0 || t >= 1) return;
        mutate(() => manualRoute(d.wire, { points, cable: false }));
        return;
      }
    }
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
  if (from && mode === "wire") {
    const pin = e.target.dataset.pin && pinMap().get(e.target.dataset.pin);
    hoverIsPin = !!pin;
    shiftRoute = e.shiftKey;
    hoverWireEnd = pin || pointerWorld(e);
    updateGhost();
  }
  if (!drag) return;
  const dx = (e.clientX - drag.x) / scale,
    dy = (e.clientY - drag.y) / scale;
  if (drag.rail) {
    const at = Math.round(drag.at + (drag.axis === "x" ? dx : dy));
    const shifted = Math.abs(at - drag.at) * scale > 1;
    if (Math.abs(at) <= 40000 && (shifted || drag.moved)) {
      drag.moved = shifted;
      if (drag.ref)
        setTap(drag.rail, drag.ref, shifted ? at : drag.originalTap);
      else
        for (const i of drag.rail) doc.wires[i][12].at = shifted ? at : drag.at;
      render();
    }
    return;
  }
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
  } else if (
    drag.bend !== undefined ||
    (drag.line && Number.isInteger(drag.segment))
  ) {
    const cable = !e.shiftKey && (drag.initial?.cable ?? drag.cable);
    const step = cable || drag.bend !== undefined ? 1 : 20;
    let sx = Math.round(dx / step) * step,
      sy = Math.round(dy / step) * step;
    if (e.shiftKey && drag.bend !== undefined)
      ({ x: sx, y: sy } = alignAxis({ x: 0, y: 0 }, { x: sx, y: sy }));
    if (!cable && drag.bend === undefined) {
      const a = drag.line[drag.segment],
        b = drag.line[drag.segment + 1];
      if (!a || !b) return;
      if (a.x === b.x) sy = 0;
      else sx = 0;
    }
    if (sx || sy) {
      lastWire = null;
      const points =
        drag.bend !== undefined
          ? drag.initial.points.map((p, i) =>
              i === drag.bend ? waypoint({ x: p.x + sx, y: p.y + sy }) : p,
            )
          : offsetSegment(drag.line, drag.segment, sx, sy, cable);
      manualRoute(
        drag.wire,
        points.length || cable ? { points, cable } : drag.initial,
      );
    } else {
      drag.wire[2] = drag.original ?? null;
      drag.wire[11] = drag.originalGap ?? null;
    }
    trimWire(drag.wire);
  } else if (drag.wire && drag.axis) {
    const axis = drag.axis,
      delta = Math.round((axis === "x" ? dx : dy) / 20);
    if (delta) {
      lastWire = null;
      const [x, y] = point(e);
      manualRoute(drag.wire, { axis, at: axis === "x" ? x : y });
    } else {
      drag.wire[2] = drag.original ?? null;
      drag.wire[11] = drag.originalGap ?? null;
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
  if (d.box || d.rail) inspector();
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
for (const k of viewIds)
  $("#" + k).onclick = () => {
    view = k;
    if (from) setTool("select");
    inspector();
    library();
    change();
  };
$("#wiringMode").onchange = (e) => {
  const value = e.target.value;
  mutate(() => (doc.wiring = value));
  if (from) setTool("select");
  inspector();
  render();
};
$("#roundedWires").onclick = () => {
  if (from) setTool("wire");
  mutate(() => {
    if (doc.roundedWires) delete doc.roundedWires;
    else doc.roundedWires = true;
  });
};
$("#showWireLabels").onclick = () => {
  if (view !== "practical") return $("#wireLabelsToggle").click();
  mutate(() => {
    doc.practicalLabels = !(doc.practicalLabels ?? doc.wireup);
  });
};
$("#wireLabelsToggle").onclick = () =>
  mutate(() => {
    if (doc.wireLabels) delete doc.wireLabels;
    else doc.wireLabels = true;
  });
$("#wireupToggle").onclick = () => {
  mutate(() => (doc.wireup = !doc.wireup));
  if (doc.wireup && !dirty) tab("diagrams");
};
function renderWireList() {
  const list = $("#wireList");
  const key = JSON.stringify([
    selected,
    doc.wires.map((w) => [w[0], w[1], w[6], w[7]]),
  ]);
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.innerHTML =
    doc.wires
      .map(
        (w, i) =>
          `<button data-wire-row="${i}" aria-pressed="${selected === `@${i}`}" style="--wire-ink:${wireColor(w, i, true)}"><span>${esc(w[7] ?? `W${i + 1}`)}</span> ${esc(w[0])} → ${esc(w[1])}</button>`,
      )
      .join("") || "No wires yet.";
}
$("#wireList").onclick = (e) => {
  const i = e.target.closest("[data-wire-row]")?.dataset.wireRow;
  if (i !== undefined) {
    setTool("select");
    choose([`@${i}`]);
    $("aside").classList.add("open");
  }
};
function canSpace(p) {
  return !isMark(p.t) && p.t !== "NODE" && !details(p.t).underlay;
}
function setTap(ids, ref, at) {
  for (const i of ids) {
    const wire = doc.wires[i],
      end = wire.slice(0, 2).indexOf(ref);
    if (end < 0) continue;
    const r = wire[12];
    r.taps = [...(r.taps ?? [null, null])];
    r.taps[end] = at;
    if (r.taps.every((x) => x == null)) delete r.taps;
  }
}
function railMembers(i) {
  return (
    require("./rails")
      .groups(doc)
      .find((ids) => ids.includes(i)) ?? [i]
  );
}
function openRails() {
  if (dirty) return notify("Apply or discard your Code draft first");
  require("./rail-editor").previewRails({
    doc,
    map: pinMap(),
    selection: group,
    $,
    modal,
    dialog,
    art,
    commit: (wires) => {
      mutate(() => {
        doc.wires = wires;
      });
      setTool("select");
    },
  });
}
$("#signalRails").onclick = openRails;

function traceHover(e) {
  const net =
    mode === "select" &&
    !drag &&
    !isWire(selected) &&
    e?.target.closest("[data-net]")?.dataset.net;
  if (hoverNet === net) return;
  hoverNet = net;
  for (const el of canvas.querySelectorAll("[data-net]"))
    el.classList.toggle("dimSignal", !!net && el.dataset.net !== net);
}
canvas.addEventListener("pointermove", traceHover);
canvas.addEventListener("pointerleave", () => traceHover(null));
$("#bufferAll").onclick = () => previewSpacing();
function previewSpacing(only) {
  if (dirty) return notify("Apply or discard your code draft first");
  const parts = doc.parts.filter(canSpace);
  if (parts.length < 2)
    return notify("Add two symbols or text labels to space them");
  const elements = new Map(
    [...canvas.querySelectorAll("[data-id]")].map((el) => [el.dataset.id, el]),
  );
  const boxes = parts.map(({ id, x, y }) => {
    const b = elements.get(id).getBBox();
    return {
      id,
      x,
      y,
      left: b.x,
      top: b.y,
      right: b.x + b.width,
      bottom: b.y + b.height,
    };
  });
  const map = pinMap();
  const lanes = doc.wires.flatMap((w) => {
    const pts = wirePoints(visibleWire(w), map),
      ends = w.slice(0, 2).map((ref) => ref.split(".")[0]);
    return pts.slice(1).flatMap((b, i) => {
      const a = pts[i];
      if (a.x !== b.x && a.y !== b.y) return [];
      return [
        {
          ends,
          padding: 4,
          left: Math.min(a.x, b.x),
          right: Math.max(a.x, b.x),
          top: Math.min(a.y, b.y),
          bottom: Math.max(a.y, b.y),
        },
      ];
    });
  });
  modal(
    only ? "Space components · " + only : "Space components · drawing",
    `<div id="bufferPanel">
  <svg id="bufferPreview" aria-label="Spacing preview"></svg>
  <label><input id="bufferEnabled" type="checkbox" checked> Preview spacing</label>
  <label class="partScale">Minimum gap<input id="bufferGap" type="range" min="0" max="12" value="1"><output for="bufferGap"></output></label>
  <small>${only ? "Only the selected item moves." : "Spaces symbols and text, including their captions."} Boards, junctions, annotations and manual bends stay fixed. Check wire paths before applying.</small>
  <div class="row"><span id="bufferCount" role="status"></span><button id="cancelBuffer">Cancel</button><button class="primary" id="applyBuffer">Apply</button></div></div>`,
  );
  const svg = $("#bufferPreview"),
    gap = $("#bufferGap"),
    enabled = $("#bufferEnabled"),
    apply = $("#applyBuffer");
  let moves;
  function update() {
    gap.disabled = !enabled.checked;
    gap.nextElementSibling.textContent =
      gap.value + (gap.value === "1" ? " cell" : " cells");
    try {
      moves = enabled.checked
        ? require("./spacing").spacedPositions(boxes, +gap.value, only, lanes)
        : new Map();
      const preview = {
        ...doc,
        parts: doc.parts.map((p) =>
          moves.has(p.id) ? { ...p, ...moves.get(p.id) } : p,
        ),
      };
      svg.innerHTML = art(false, preview);
      const b = svg.getBBox();
      svg.setAttribute(
        "viewBox",
        `${b.x - 30} ${b.y - 30} ${b.width + 60} ${b.height + 60}`,
      );
      $("#bufferCount").textContent = enabled.checked
        ? `${moves.size} to move`
        : "Original";
      apply.disabled = !moves.size;
    } catch (e) {
      apply.disabled = true;
      $("#bufferCount").textContent = e.message;
    }
  }
  gap.oninput = enabled.onchange = update;
  $("#cancelBuffer").onclick = () => dialog.close();
  apply.onclick = () => {
    mutate(() => {
      for (const p of parts)
        if (moves.has(p.id)) Object.assign(p, moves.get(p.id));
    });
    dialog.close();
    fit();
  };
  update();
}
function tab(panel) {
  for (const [id, button] of [
    ["library", "partsTab"],
    ["diagrams", "diagramsTab"],
    ["source", "codeTab"],
  ]) {
    $("#" + id).hidden = panel !== id;
    $("#" + button).classList.toggle("active", panel === id);
  }
  fit();
}
$("#partsTab").onclick = () => tab("library");
$("#diagramsTab").onclick = () => tab("diagrams");
$("#codeTab").onclick = () => tab("source");
$("#diagramList").innerHTML = diagrams
  .map(
    (d, i) =>
      `<button data-diagram="${i}"><strong>${esc(d.name)}</strong><span>${esc(d.description)}</span></button>`,
  )
  .join("");
$("#diagramList").onclick = (e) => {
  const id = e.target.closest("[data-diagram]")?.dataset.diagram;
  if (id === undefined) return;
  const sample = diagrams[+id];
  modal(
    "Open diagram",
    `<p>Replace the current drawing${dirty ? " and discard the unapplied code draft" : ""} with ${esc(sample.name)}? You can undo the drawing change.</p><button id="loadDiagram" class="primary">Open diagram</button>`,
  );
  $("#loadDiagram").onclick = () => {
    dialog.close();
    dirty = false;
    $("#error").textContent = "";
    view = sample.view;
    mutate(() => (doc = parse(sample.code)));
    setTool("select");
    library();
    fit();
  };
};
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
    if (!next.parts.length && !next.equations?.length)
      throw Error("Paste a circuit with at least one component");
    if (next.equations)
      require("./logic").compile(
        next.equations.join("\n"),
        next.synthesis,
        next.inventory?.LS11 !== 0,
      );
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
  dialog.scrollTop = 0;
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
function codeMode(advanced) {
  $("#simpleCode").setAttribute("aria-pressed", String(!advanced));
  $("#advancedCode").setAttribute("aria-pressed", String(advanced));
  $("#advancedTools").hidden = !advanced;
  $("#codeHelp").textContent = advanced
    ? "Download one file with the guide, part and pin catalog, and your applied drawing and nets. Unapplied edits are excluded."
    : "Place parts with TYPE ID X Y. Connect them with wire A.1 B.2. Paste a complete drawing and click Apply code.";
}
$("#simpleCode").onclick = () => codeMode(false);
$("#advancedCode").onclick = () => codeMode(true);
function downloadJSON(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2) + "\n"], {
      type: "application/json",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("#aiPackage").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([aiPackage(doc)], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "Flux-AI-Package.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
$("#catalogJSON").onclick = () =>
  downloadJSON("FluxParts.json", {
    format: "flux-parts-v2",
    parts: partCatalog(),
  });
$("#netsJSON").onclick = () =>
  downloadJSON("FluxConnections.json", connectivity(doc));
$("#pinDirectory").onclick = () => {
  modal(
    "Part and pin directory",
    '<label>Find a part <input id="pinSearch" type="search" placeholder="NE555, UNO, BB15…"></label><pre id="pinResults"></pre>',
  );
  const input = $("#pinSearch"),
    catalog = partCatalog();
  const update = () => {
    const words = input.value.toLowerCase().trim().split(/\s+/);
    const hits = catalog.filter((p) => matchParts(p.type, p.group, words));
    $("#pinResults").textContent =
      hits
        .slice(0, 20)
        .map(
          (p) =>
            `${p.type} — ${p.name}\n${p.pins.map(({ key, name }) => (name ? key + "=" + name : key === "p" ? "(bare ID)" : key)).join(", ") || "No pins"}`,
        )
        .join("\n\n") +
      (hits.length > 20
        ? `\n\n${hits.length - 20} more — refine the search.`
        : "");
  };
  input.oninput = update;
  update();
  input.focus();
};
codeMode(false);
$("#prompt").onclick = () => copy(guide);
$("#copy").onclick = () => copy(source.value);
$("#syntax").onclick = () =>
  modal("FluxScript guide", "<pre>" + esc(guide) + "</pre>");
$("#help").onclick = () =>
  modal(
    "Drawing in Flux",
    `<strong>Logic</strong> · Choose a starter or enter equations, tick available ICs and set quantities. Analyse, then add editable gates or ICs. Stock only limits IC generation. <hr><strong>Build</strong> · Open wire-up for any drawing. Add a board and click sockets to reserve or release them, or select a part pin first. DIP planning adds pin-to-hole wires. Check the physical board and datasheets before assembly.<hr><strong>Wiring</strong> · Use Drawing scale → Signal rails to preview shared conductors. Drag a rail or branch, Alt-click a branch to reset its tap, or detach to restore its original path. Hover or select a wire to trace the entire signal.<br>Simple retains the original two-click orthogonal wire. Use Bend (E) to click a wire and add a handle, or select a wire and click anywhere to route it through that point. Drag handles or Alt-click to remove them. Perpendicular lets you place right-angle waypoints while drawing a new wire. Hold Shift to align a bend or lock a Rounded jumper to right angles.<hr><strong>Practical view</strong> · Toggle Rounded for soft corners and click-to-route jumpers. Toggle Wire-up for numbered wires and a pin-to-pin list in Diagrams. Drawing scale → Wire spacing separates parallel runs and routes around parts. Toggle off to restore original paths. Select a wire for its own gap; dragging a bend or segment locks its path until Use global gap. Components and Diagrams stay available in every view. Use Code → Go crazy for a searchable pin directory and JSON exports.<hr><strong>Annotations</strong> · B dotted box, O dotted oval, K highlight, N sticky note. Drag to draw; click an edge to select, then drag a corner to resize. Use the colour swatch or type a caption. Notes support multiple lines. Click outside to finish. Annotations export with the drawing.<hr>Drag a component onto the grid or click it, then click to place. Hold Shift to repeat. Select a symbol to edit its label and value. Click Ω Math to insert symbols and preview equations in a label or value. Use R_1, V_{out}, I_{rms}^2, \\frac{V}{R}, \\sqrt{2}, \\alpha or Ω. Braces group longer expressions. This is typesetting, not a calculator. Press T, click an empty spot and type to place a free text note. Press Enter to finish. Label a wire by selecting a junction and typing its name.<hr>Drawing scale → Space components previews a minimum gap in grid cells. Select a part first and use its own Buffer spacing to move only that item. Apply commits coordinates; Undo restores them. Click Wire labels under Drawing scale to toggle them, or drag its slider to resize them separately from part labels. Select a wire for Follow global, Show or Hide and local label size. Normalise includes wire labels. Select a symbol or wire for its own Line thickness slider. Select a symbol to adjust its Size relative to the global setting. Select a text note to resize just that note. Normalise makes the current sizes the new 100% without moving anything. Use it in an item’s inspector to normalise only that item, or under Drawing scale to normalise all sizes and thicknesses. Zoom is never saved. Press F to fit.<hr>Connect A in series and V in parallel. On the round wattmeter (WM), left/right carry current; top/bottom sense voltage. On the coil wattmeter (WMC), the upper winding goes in series and the lower winding goes across the load. Each winding is numbered left to right: upper .1/.2, lower .3/.4.<hr>Press W, then click two highlighted pins. Double-click a wire in Select mode to branch from it, then click a pin. Drag a wire sideways to change its route, or select it and click an endpoint circle, then its replacement pin. Auto route clears the offset. In code, wire A B @y=4 routes along row 4; @x=3 uses column 3.<hr>Drag on empty space to select components. Shift-click to toggle, Cmd/Ctrl+A to select all, arrows to nudge. Hold Space to pan. Crossings alone do not connect. Drag Jump onto a wire (or press U and click). Select the wire, then click a jump handle to resize it or drag a manual handle to move it. Clicking an automatic handle makes it manual. The underpassing wire stays continuous. Auto jump bridges eligible crossings, never junctions.<pre>/   Search     V   Select\nH   Pan        F   Fit drawing\nR   Rotate     D   Duplicate\nT   Label      J   Junction\nG   Grid       Esc Cancel</pre>In Code, copy AI instructions, paste into a chat with your request, then paste the response back and apply. Review connections before use. Logic tests equations, not the physical circuit.`,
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
      tab("library");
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
require("./workspaces").install({
  $,
  modal,
  dialog,
  read: () => doc,
  apply: (next, style) => {
    if (dirty) throw Error("Apply your Code draft first");
    const checked = parse(serialize(next));
    if (style) view = style;
    mutate(() => {
      doc = checked;
    });
    setTool("select");
    library();
    fit();
  },
  highlight: (i) => {
    dialog.close();
    view = "practical";
    setTool("select");
    choose(["@" + i]);
    library();
    change();
    fit();
  },
});
document.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.key === "Shift" && from) {
    shiftRoute = true;
    updateGhost();
  }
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
      e: "bend",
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
document.onkeyup = (e) => {
  if (e.key === " ") space = false;
  if (e.key === "Shift") {
    shiftRoute = false;
    updateGhost();
  }
};
window.onblur = () => {
  space = shiftRoute = false;
  updateGhost();
};
window.onresize = fit;
library();
change();
fit();
