const { esc } = require("./svg");
const { compile, examples, simplify } = require("./logic");
const { stock, specs, allocate, captions } = require("./packages");
const { insertBlock } = require("./synthesis");
const { holes, isBoard, planDip, connectHole } = require("./board-plan");
const { parse, serialize } = require("./circuit");
const { details, pins } = require("./components");
const { connectivity } = require("./diagrams");
const options = (items) =>
  items.map((x) => `<option>${esc(x)}</option>`).join("");
const table = (head, rows) =>
  `<div class="scrollTable"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
function install({ $, modal, dialog, read, apply, highlight }) {
  const safe = (fn) => () => {
    try {
      $("#deskError").textContent = "";
      fn();
    } catch (e) {
      $("#deskError").textContent = e.message;
    }
  };
  const clone = () => parse(serialize(read()));
  $("#logicDesk").onclick = () => {
    const d = read();
    modal(
      "Logic · expressions to ICs",
      `<div class="desk"><div class="deskLeft"><label>Starter <select id="starter"><option value="">Custom</option>${options(Object.keys(examples))}</select></label>
   <textarea aria-label="Boolean equations" id="equations" spellcheck="false">${esc(d.equations?.join("\n") ?? examples["Full adder"])}</textarea>
   <small>One equation per line. Use ! for NOT, &amp; for AND, | for OR, ^ for XOR. For JK, declare state X and define JX and KX.</small>
   <label>Synthesis <select id="synth"><option value="direct">Direct gates</option><option>NAND</option><option>NOR</option></select></label>
   <h3>Available logic ICs</h3><small>Stock for this block only. Uncheck a part to exclude it. Other circuits and wire-up are unrestricted.</small>
   <div id="stock">${Object.entries(stock)
     .map(([t, n]) => {
       const qty = d.inventory?.[t] ?? n;
       return `<label><input type="checkbox" id="use${t}" ${qty ? "checked" : ""}>74${t} · ${specs[t][0]}<input id="qty${t}" aria-label="74${t} quantity" type="number" min="0" max="99" value="${qty || 1}"></label>`;
     })
     .join("")}</div>
   <div class="actions"><button id="analyse">Analyse</button><button id="fitStock">Fit stock</button><button id="saveLogic">Save setup</button></div></div>
   <div><div class="actions"><button id="drawLogic" class="primary">Add gates</button><button id="drawChips" class="primary">Add IC wire-up</button></div><p>Each adds a new editable block beside your drawing. Existing parts and wire routes stay put.</p><div id="results"></div></div></div><div id="deskError" role="alert"></div>`,
    );
    $("#synth").value = d.synthesis || "direct";
    function config() {
      const next = clone();
      next.equations = $("#equations")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      next.inventory = {};
      next.synthesis = $("#synth").value;
      for (const t in stock) {
        const qty = $("#use" + t).checked ? Number($("#qty" + t).value) : 0;
        if (!Number.isInteger(qty) || qty < 0 || qty > 99)
          throw Error("Use whole counts from 0 to 99");
        next.inventory[t] = qty;
      }
      return {
        next,
        model: compile(
          next.equations.join("\n"),
          next.synthesis,
          !!next.inventory.LS11,
        ),
      };
    }
    function analyse() {
      $("#results").innerHTML = "";
      const { next, model: m } = config();
      let summary;
      try {
        const { chips, assignments } = allocate(m, next.inventory);
        summary = `<h3>${m.gates.length} gates · ${chips.length} ICs</h3><details><summary>Allocation and pinout</summary><small>0 = GND, 1 = VCC. PRE and CLR are active low on LS112. Verify pinouts and supply against your specific ICs.</small>${table(
          ["IC", "Type", "Used", "Spare"],
          chips.map((c) => [
            c.id,
            "74" + c.type,
            c.used,
            specs[c.type][1].length - c.used,
          ]),
        )}${table(
          ["Unit", "Function", "Signal", "Pins"],
          assignments.map((a) => [
            a.chip + a.unit,
            a.gate.type,
            [...m.values].find(([, v]) => v === a.gate.out)?.[0] ?? a.gate.out,
            a.pins.join(", "),
          ]),
        )}${table(
          ["IC", "Pin", "Role", "Net"],
          chips.flatMap((c) =>
            captions(c.type).map((role, i) => [
              c.id,
              i + 1,
              role,
              c.pins[i + 1] ?? "NC",
            ]),
          ),
        )}</details>`;
      } catch (e) {
        summary = `<p class="warning">${esc(e.message)} Gate drawing is still available.</p>`;
      }
      const names = [...m.values.keys()];
      $("#results").innerHTML =
        summary +
        `<h3>Truth table · ${m.rows.length} rows</h3>` +
        table(
          [...m.columns, ...names, ...(m.state.length ? ["Next"] : [])],
          m.rows.map((r) => [
            ...r.bits,
            ...names.map((k) => r.results[k]),
            ...(m.state.length ? [r.next] : []),
          ]),
        ) +
        `<h3>Test inputs</h3><div class="actions"><label>${esc(m.inputs.join(" ") || "No inputs")} <input id="bits" maxlength="${m.inputs.length}" value="${"0".repeat(m.inputs.length)}"></label><button id="step">${m.state.length ? "Clock ↓" : "Evaluate"}</button><button id="resetSim">Reset</button></div><pre id="trace"></pre>`;
      let state = "0".repeat(m.state.length);
      $("#step").onclick = safe(() => {
        const input = $("#bits").value;
        if (input.length !== m.inputs.length || /[^01]/.test(input))
          throw Error("Enter one binary digit per input");
        const r = m.evaluate(state + input);
        $("#trace").textContent +=
          `${state} ${input} → ${m.outputs.map((k) => k + "=" + r.results[k]).join(" ")} ${r.next}\n`;
        state = r.next;
      });
      $("#resetSim").onclick = () => {
        state = "0".repeat(m.state.length);
        $("#trace").textContent = "";
      };
      if (m.columns.length <= 6) {
        const area = document.createElement("div");
        $("#results").append(area);
        area.innerHTML =
          `<h3>Sum of products</h3><small>Greedy cover, not guaranteed minimal</small>` +
          table(
            ["Signal", "Equivalent expression"],
            names.map((k) => [
              k,
              simplify(
                m.columns,
                m.rows.filter((r) => r.results[k]).map((r) => r.bits),
              ),
            ]),
          );
        if (m.columns.length >= 2 && m.columns.length <= 4) {
          const gray = (n) => (n === 1 ? ["0", "1"] : ["00", "01", "11", "10"]),
            split = Math.floor(m.columns.length / 2),
            cols = gray(m.columns.length - split);
          area.innerHTML += `<h3>Karnaugh map</h3><select id="mapOutput">${options(names)}</select><div id="mapTable"></div>`;
          const map = () => {
            $("#mapTable").innerHTML = table(
              [
                m.columns.slice(0, split).join("") +
                  " / " +
                  m.columns.slice(split).join(""),
                ...cols,
              ],
              gray(split).map((row) => [
                row,
                ...cols.map(
                  (col) => m.evaluate(row + col).results[$("#mapOutput").value],
                ),
              ]),
            );
          };
          $("#mapOutput").onchange = map;
          map();
        }
      }
    }
    $("#starter").onchange = () => {
      if ($("#starter").value)
        $("#equations").value = examples[$("#starter").value];
      safe(analyse)();
    };
    $("#analyse").onclick = safe(analyse);
    $("#fitStock").onclick = safe(() => {
      const original = $("#synth").value;
      $("#synth").value = "direct";
      let best;
      try {
        const { next } = config();
        for (const mode of ["direct", "NAND", "NOR"]) {
          try {
            const model = compile(
              next.equations.join("\n"),
              mode,
              !!next.inventory.LS11,
            );
            const count = allocate(model, next.inventory).chips.length;
            if (!best || count < best.count) best = { mode, count };
          } catch (error) {
            if (!/Need at least|No package|Limit: 160/.test(error.message))
              throw error;
          }
        }
      } finally {
        $("#synth").value = best?.mode || original;
      }
      analyse();
      if (!best)
        throw Error(
          "No direct, NAND or NOR plan fits. Increase quantities or change equations.",
        );
    });
    for (const el of document.querySelectorAll("#stock input,#synth"))
      el.onchange = safe(analyse);
    $("#equations").oninput = () =>
      ($("#results").textContent = "Equations changed. Analyse to refresh.");
    for (const id of ["saveLogic", "drawLogic", "drawChips"])
      $("#" + id).onclick = safe(() => {
        const { next, model } = config();
        const physical = id === "drawChips";
        apply(
          id === "saveLogic"
            ? next
            : insertBlock(next, model, next.inventory, physical),
          id === "saveLogic" ? undefined : physical ? "practical" : "academic",
        );
        dialog.close();
      });
    safe(analyse)();
    dialog.scrollTop = 0;
  };
  $("#buildDesk").onclick = () => {
    modal(
      "Build · wire-up & breadboards",
      `<div id="buildBody"></div><div id="deskError" role="alert"></div>`,
    );
    function draw(boardID) {
      const d = read(),
        boards = d.parts.filter(isBoard),
        board = boards.find((b) => b.id === boardID) || boards[0];
      const nets = connectivity(d),
        other = d.parts.filter((p) => !isBoard(p));
      const dips = other.filter((p) =>
        details(p.t).aliases.includes("dip package"),
      );
      $("#buildBody").innerHTML =
        `<div class="actions"><button class="primary" id="openWireup">Show wire-up</button><button id="csvNets">Connections CSV</button><button id="add15">+ 15 columns</button><button id="add31">+ 31 columns</button></div>
   <h3>Breadboard planner</h3><p>For any circuit. Log unavailable holes or assign a part pin to a socket. Grey = reserved, orange = connected. Click a reserved hole to release it. Reservations mark space only; check shared strips before connecting.</p>
   ${board ? `<div class="actions"><select id="boardChoice">${options(boards.map((b) => b.id))}</select><select id="lead"><option value="">Reserve holes</option>${options(nets.parts.filter((p) => other.some((c) => c.id === p.id)).flatMap((p) => p.pins.map((x) => x.ref)))}</select></div><div id="socketMap"></div><div id="capacity"></div>${dips.length ? `<div class="actions"><select id="dipChoice">${options(dips.map((p) => p.id))}</select><button id="seat">Plan DIP across trench</button></div><small>Top view, notch left: pin 1 on row f. Adds explicit pin-to-hole wires; the package drawing stays separate.</small>` : ""}` : "<p>Add a board to start logging space.</p>"}
   <h3>${d.wires.length} wires · ${nets.nets.length} connected groups</h3><input id="netFind" placeholder="Search a wire name or pin"><div id="connections"></div>`;
      $("#openWireup").onclick = safe(() => {
        const next = clone();
        next.wireup = true;
        apply(next, "practical");
        dialog.close();
        $("#diagramsTab").click();
      });
      for (const n of [15, 31])
        $("#add" + n).onclick = safe(() => {
          const next = clone();
          let i = 1;
          while (next.parts.some((p) => p.id === "Board" + i)) i++;
          const id = "Board" + i;
          const y = next.parts.length
            ? Math.max(...next.parts.map((p) => p.y)) + 24
            : 0;
          next.parts.push(parse(`BB${n} ${id} 0 ${y} 0 ${id}`).parts[0]);
          apply(next, "practical");
          draw(id);
        });
      const list = () => {
        const q = $("#netFind").value.toLowerCase();
        $("#connections").innerHTML = d.wires
          .map(([a, b, , , , , color, name], i) => {
            const label = `${name || "W" + (i + 1)} · ${a} → ${b}`;
            return label.toLowerCase().includes(q)
              ? `<button data-conn="${i}">${esc(label)}</button>`
              : "";
          })
          .join("");
      };
      list();
      $("#netFind").oninput = list;
      $("#connections").onclick = (e) => {
        if (e.target.dataset.conn !== undefined)
          highlight(+e.target.dataset.conn);
      };
      $("#csvNets").onclick = () => {
        const a = document.createElement("a");
        const text = [
          "Wire,From,To,Color",
          ...d.wires.map(([x, y, , , , , color, name], i) =>
            [name || "W" + (i + 1), x, y, color || "auto"]
              .map((v) => (/^[+\-=@]/.test(v) ? "'" + v : v))
              .join(","),
          ),
        ].join("\n");
        a.download = "Flux-connections.csv";
        a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      };
      if (!board) return;
      $("#boardChoice").value = board.id;
      $("#boardChoice").onchange = () => draw($("#boardChoice").value);
      const taken = holes(d, board),
        all = pins(board.t),
        n = board.t === "BB15" ? 15 : 31;
      $("#capacity").textContent =
        `${Object.keys(all).length - taken.size} free of ${Object.keys(all).length} sockets · ${taken.size} in use or reserved`;
      const rows = ["tp", "tn", ..."abcdefghij", "bp", "bn"];
      $("#socketMap").innerHTML =
        '<div class="strip"><b></b>' +
        Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join("") +
        "</div>" +
        rows
          .map(
            (r) =>
              `<div class="strip ${["a", "f", "bp"].includes(r) ? "gap" : ""}"><b>${r}</b>${Array.from(
                { length: n },
                (_, i) => {
                  const k = r + (i + 1),
                    status = taken.get(k);
                  return all[k]
                    ? `<button class="${status === "Reserved" ? "busy" : status ? "linked" : ""}" data-hole="${k}" title="${esc(k + ": " + (status || "Free"))}" aria-label="${esc(k + ": " + (status || "Free"))}"></button>`
                    : "<span></span>";
                },
              ).join("")}</div>`,
          )
          .join("");
      $("#socketMap").onclick = (e) =>
        safe(() => {
          const k = e.target.dataset.hole;
          if (!k) return;
          const next = clone(),
            ref = board.id + "." + k;
          if (taken.get(k) === "Reserved")
            next.reserved = next.reserved.filter((s) => s !== ref);
          else if (taken.has(k))
            throw Error(
              k +
                " connected to " +
                taken.get(k) +
                ". Remove the wire on the canvas to free it.",
            );
          else if ($("#lead").value)
            connectHole(next, board, k, $("#lead").value);
          else (next.reserved ??= []).push(ref);
          const scroll = $("#socketMap").scrollLeft;
          apply(next, "practical");
          draw(board.id);
          $("#socketMap").scrollLeft = scroll;
        })();
      if (dips.length)
        $("#seat").onclick = safe(() => {
          const next = clone(),
            part = dips.find((p) => p.id === $("#dipChoice").value);
          if (
            next.wires.some(
              ([a, b]) =>
                [a, b].some((r) => r.startsWith(part.id + ".")) &&
                [a, b].some((r) =>
                  boards.some((bd) => r.startsWith(bd.id + ".")),
                ),
            )
          )
            throw Error("This package already has breadboard links.");
          next.wires.push(...planDip(next, board, part));
          apply(next, "practical");
          draw(board.id);
        });
    }
    draw();
  };
}
module.exports = { install };
