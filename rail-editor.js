const { signals, anchor, eligible, layout } = require("./rails");
const { esc } = require("./svg");
const { wireColor } = require("./routes");
const { spacedWires } = require("./clearance");
// All changes are staged on copies of wire tuples. No preview writes to storage.
function previewRails({ doc, map, selection, $, modal, dialog, art, commit }) {
  const entries = [];
  for (const ids of signals(doc)) {
    const selectedWire = ids.find((i) => selection.has("@" + i));
    let picked = ids.filter(
      (i) =>
        eligible(doc.wires[i]) &&
        (selectedWire != null ||
          !selection.size ||
          doc.wires[i]
            .slice(0, 2)
            .some((ref) => selection.has(ref.split(".")[0]))),
    );
    if (!picked.length) continue;
    const w = doc.wires[selectedWire ?? picked[0]],
      old = w[12];
    if (selectedWire != null && old)
      picked = picked.filter((i) => {
        const r = doc.wires[i][12];
        return r?.axis === old.axis && r.at === old.at;
      });
    const locked = picked.some((i) => doc.wires[i][12]?.locked);
    entries.push({
      ids: picked,
      old,
      locked,
      name: w[7] || w[0],
      color: wireColor(w, picked[0], true),
      checked: !locked && (ids.length > 1 || selection.size > 0),
    });
  }
  entries.sort(
    (a, b) =>
      Number(b.checked) - Number(a.checked) ||
      Number(a.locked) - Number(b.locked),
  );
  if (!entries.length)
    return modal(
      "Signal rails",
      "<p>Select a connected component or wire, or clear the selection to see all signals. Cables, manual jumps and wires with a local gap of zero are protected.</p>",
    );
  const first = entries[0].old,
    single = entries.length === 1;
  modal(
    "Signal rails",
    `<div id="railDesk"><div class="railControls">
 <label>Place rails<select id="railSide"><option value="left">Left of inputs</option><option value="right">Right of inputs</option><option value="top">Above inputs</option><option value="bottom">Below inputs</option></select></label>
 <label>Spacing <input id="railPitch" type="number" min="10" max="160" value="20"></label>
 <label>Pin approach <input id="railLead" type="number" min="6" max="120" value="${first?.approach ?? 24}"></label>
 <label>Dot radius <input id="railDot" type="number" min="2" max="10" value="${first?.dot ?? 4}"></label>
 <label>First position <input id="railStart" type="number" min="-40000" max="40000" placeholder="Auto" value="${single && first ? first.at : ""}"></label>
 <small>Drawing units · 20 = one grid cell</small>
 <div class="railHeading"><strong>${selection.size ? "Selection" : "Drawing"}</strong><button id="railNone">Clear</button><button id="railShared">Shared</button></div>
 <div id="railList"></div><small>Count = eligible wires. Unchecked signals keep their routes.</small></div>
 <div class="railStage"><svg id="railPreview" aria-label="Signal rail preview" style="touch-action:none;cursor:grab"></svg><div class="row"><button id="railFit">Fit</button><small>Scroll to zoom · Drag to pan</small><label><input id="railCompare" type="checkbox" checked> Preview</label><label><input id="railZoom" type="checkbox" checked> Focus rails</label></div><div role="status" id="railReport"></div></div>
 <div class="railFooter"><button id="railCancel">Cancel</button><button class="primary" id="railApply">Apply rails</button></div></div>`,
  );
  const side = $("#railSide"),
    svg = $("#railPreview"),
    apply = $("#railApply"),
    report = $("#railReport"),
    list = $("#railList");
  if (single && first) side.value = first.axis === "x" ? "left" : "top";
  let next;
  $("#railFit").onclick = () => {
    $("#railZoom").checked = false;
    paint();
  };
  const world = (e) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  svg.onwheel = (e) => {
    e.preventDefault();
    const p = world(e),
      b = svg.viewBox.baseVal,
      k = e.deltaY > 0 ? 1.18 : 1 / 1.18;
    if (b.width * k < 40 || b.width * k > 160000) return;
    svg.setAttribute(
      "viewBox",
      `${p.x + (b.x - p.x) * k} ${p.y + (b.y - p.y) * k} ${b.width * k} ${b.height * k}`,
    );
  };
  let startPan;
  svg.onpointerdown = (e) => {
    svg.setPointerCapture(e.pointerId);
    startPan = world(e);
  };
  svg.onpointermove = (e) => {
    if (!startPan) return;
    const p = world(e),
      b = svg.viewBox.baseVal;
    b.x += startPan.x - p.x;
    b.y += startPan.y - p.y;
  };
  svg.onlostpointercapture = () => (startPan = null);
  function paint() {
    const chosen = entries.filter((e) => e.checked),
      axis = ["left", "right"].includes(side.value) ? "x" : "y",
      sign = ["left", "top"].includes(side.value) ? -1 : 1;
    const pitch = +$("#railPitch").value,
      approach = +$("#railLead").value,
      dot = +$("#railDot").value;
    apply.disabled = true;
    if (
      [...$("#railDesk").querySelectorAll("input[type=number]")].some(
        (el) => !el.validity.valid || (!el.value && el.id !== "railStart"),
      )
    ) {
      report.textContent =
        "Check the position, spacing, approach and dot size.";
      return;
    }
    const start = $("#railStart").value,
      show = $("#railCompare").checked;
    next = doc.wires.slice();
    const used = new Set();
    const moving = new Set(chosen.flatMap((e) => e.ids));
    const occupied = doc.wires.flatMap((w, i) =>
      !moving.has(i) && w[12]?.axis === axis ? [w[12].at] : [],
    );
    for (const e of chosen) {
      let at = start ? +start : anchor(doc, e.ids, map, axis, sign, approach);
      while (
        [...used].some((n) => Math.abs(n - at) < pitch) ||
        (!start && occupied.some((n) => Math.abs(n - at) < pitch))
      )
        at += sign * pitch;
      if (Math.abs(at) > 40000) {
        report.textContent = "Rails would exceed the drawing boundary.";
        return;
      }
      used.add(at);
      for (const i of e.ids) {
        next[i] = doc.wires[i].slice();
        const old = doc.wires[i][12];
        next[i][12] = {
          axis,
          at,
          approach,
          dot,
          locked: false,
          ...(old?.axis === axis && old.taps ? { taps: old.taps } : {}),
        };
      }
    }
    const preview = { ...doc, wires: show ? next : doc.wires };
    const plan = layout({ ...preview, wires: spacedWires(preview) }, map);
    svg.innerHTML = art(false, preview, plan);
    let b = svg.getBBox();
    if ($("#railZoom").checked && used.size) {
      const vals = [...used],
        lo = Math.min(...vals) - 120,
        hi = Math.max(...vals) + 120;
      const ends = chosen.flatMap((e) =>
        e.ids.map((i) => map.get(doc.wires[i][1])[axis === "x" ? "y" : "x"]),
      );
      const top = Math.min(...ends) - 110,
        bottom = Math.max(...ends) + 110;
      b =
        axis === "x"
          ? { x: lo, y: top, width: hi - lo, height: bottom - top }
          : { x: top, y: lo, width: bottom - top, height: hi - lo };
    }
    svg.setAttribute(
      "viewBox",
      `${b.x - 20} ${b.y - 20} ${b.width + 40} ${b.height + 40}`,
    );
    const warn = [...plan.warnings];
    report.textContent = !show
      ? "Original drawing"
      : !chosen.length
        ? "Choose a signal."
        : `${chosen.length} rails · ${chosen.reduce((n, e) => n + e.ids.length, 0)} wires` +
          (warn.length
            ? ` · Check clearance: ${warn.slice(0, 5).join(", ")}${warn.length > 5 ? "…" : ""}`
            : "");
    apply.disabled = !show || !chosen.length;
  }
  function drawList() {
    list.innerHTML = entries
      .map(
        (e, j) =>
          `<div class="railEntry"><label title="${esc(e.ids.map((i) => doc.wires[i].slice(0, 2).join(" → ")).join(", "))}"><input type="checkbox" ${e.checked ? "checked" : ""} ${e.locked ? "disabled" : ""}><b style="color:${e.color}">${esc(e.name)}</b> ${e.locked ? "locked" : e.ids.length}</label><button aria-label="Move ${esc(e.name)} up" ${j ? "" : "disabled"}>↑</button><button aria-label="Move ${esc(e.name)} down" ${j === entries.length - 1 ? "disabled" : ""}>↓</button></div>`,
      )
      .join("");
    [...list.children].forEach((row, j) => {
      row.querySelector("input").onchange = (e) => {
        entries[j].checked = e.target.checked;
        paint();
      };
      row.querySelectorAll("button").forEach(
        (btn, k) =>
          (btn.onclick = () => {
            const to = j + (k ? 1 : -1);
            [entries[j], entries[to]] = [entries[to], entries[j]];
            drawList();
            paint();
          }),
      );
    });
  }
  for (const el of $("#railDesk").querySelectorAll("input,select"))
    el.oninput = () => {
      if (el === side) $("#railStart").value = "";
      paint();
    };
  $("#railNone").onclick = () => {
    entries.forEach((e) => (e.checked = false));
    drawList();
    paint();
  };
  $("#railShared").onclick = () => {
    entries.forEach((e) => (e.checked = !e.locked && e.ids.length > 1));
    drawList();
    paint();
  };
  $("#railCancel").onclick = () => dialog.close();
  apply.onclick = () => {
    dialog.close();
    commit(next);
  };
  drawList();
  paint();
}
module.exports = { previewRails };
