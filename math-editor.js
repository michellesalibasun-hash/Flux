const { labelText } = require("./labels");
function editEquation(p, field, { $, modal, dialog, mutate, inspector, tech }) {
  const sets = {
    Electrical: "ΩμΔφωπθ∠°±×·÷∥∣≈≠≤≥∞√∑∫∂→",
    Greek: lowerGreek + "ςϕϵ",
    Capitals: upperGreek,
  };
  modal(
    "Symbols & equations",
    `<div id="mathTabs"><button data-field="label">Label</button><button data-field="value">Value</button></div>
  <input id="expression" aria-label="Equation" placeholder="V_{out} = I R" autocomplete="off" spellcheck="false">
  <svg id="mathPreview" width="100%" height="84" aria-label="Equation preview"></svg>
  <div id="templates"><button data-template="_{?}">x₂ Sub</button><button data-template="^{?}">x² Super</button><button data-template="\\frac{?}{b}">a ⁄ b</button><button data-template="\\sqrt{?}">√x</button></div>
  <div id="symbolTabs">${Object.keys(sets)
    .map((k) => `<button data-set="${k}">${k}</button>`)
    .join("")}</div><div id="characters"></div>
  <small>Type directly or select text to format it. Try I_{rms}^2 R, \\omega or \\frac{1}{2πRC}.</small>
  <button class="primary" id="saveMath">Apply</button>`,
  );
  const input = $("#expression"),
    preview = $("#mathPreview"),
    draft = { label: p.label, value: p.value };
  function update() {
    draft[field] = input.value;
    preview.innerHTML = labelText(input.value, 0, 0, tech, field === "value");
    const b = preview.getBBox(),
      w = Math.max(210, b.width + 20),
      h = Math.max(54, b.height + 14);
    preview.setAttribute(
      "viewBox",
      `${b.x + b.width / 2 - w / 2} ${b.y + b.height / 2 - h / 2} ${w} ${h}`,
    );
  }
  function switchTo(k) {
    field = k;
    input.value = draft[k];
    update();
    input.focus();
    for (const el of document.querySelectorAll("[data-field]"))
      el.classList.toggle("active", el.dataset.field === k);
  }
  function insert(text) {
    const a = input.selectionStart,
      b = input.selectionEnd,
      sel = input.value.slice(a, b),
      i = text.indexOf("?");
    input.setRangeText(
      text.replace("?", () => sel || "x"),
      a,
      b,
      "end",
    );
    input.focus();
    if (i >= 0 && !sel) input.setSelectionRange(a + i, a + i + 1);
    update();
  }
  function show(k) {
    for (const el of document.querySelectorAll("[data-set]"))
      el.classList.toggle("active", el.dataset.set === k);
    $("#characters").innerHTML = Array.from(
      sets[k],
      (c) => `<button>${c}</button>`,
    ).join("");
    for (const el of document.querySelectorAll("#characters button"))
      el.onclick = () => insert(el.textContent);
  }
  for (const el of document.querySelectorAll("[data-set]"))
    el.onclick = () => show(el.dataset.set);
  for (const el of document.querySelectorAll("[data-template]"))
    el.onclick = () => insert(el.dataset.template);
  for (const el of document.querySelectorAll("[data-field]"))
    el.onclick = () => switchTo(el.dataset.field);
  input.oninput = update;
  input.onkeydown = (e) => {
    if (e.key === "Enter") $("#saveMath").click();
  };
  $("#saveMath").onclick = () => {
    mutate(() => {
      for (const k of ["label", "value"])
        p[k] = draft[k].replaceAll("|", "∣").trim();
    });
    dialog.close();
    inspector();
  };
  show("Electrical");
  switchTo(field);
  input.select();
}

module.exports = { editEquation };
