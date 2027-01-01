const assert = require("assert").strict;
const fs = require("fs");
const { parse, serialize, example } = require("./circuit");
const { guide } = require("./prompt");
const { names, symbol, register, pins } = require("./components");
const { circle, path } = require("./svg");
const {
  terminals,
  normalise,
  normaliseJump,
  normaliseWire,
  componentPercent,
} = require("./geometry");
const { isMark, resizeMark } = require("./annotations");
const { renderDrawing } = require("./renderer");
const { bundle, standalone } = require("./build");
const read = (name) => fs.readFileSync(__dirname + "/" + name, "utf8");
const block = (s, lang) => s.split("```" + lang + "\n")[1].split("```")[0];
function roundtrip(src) {
  const doc = parse(src);
  assert.deepEqual(parse(serialize(doc)), doc);
  return doc;
}
roundtrip(example);
roundtrip(block(read("README.md"), "fluxscript"));
roundtrip(block(guide, "text"));
const demo = roundtrip(block(read("README.md"), "text"));
assert.equal(demo.parts.filter((p) => isMark(p.t)).length, 4);
assert.equal(demo.parts.at(-1).label, "Measure output\nrelative to ground.");
const d = roundtrip(
  "NOTE z -3 -2 10 5 #abcdef Hello <script>\\n1 Ω\nBOX frame 1 1 8 6 #123456 test\nR R1 3 2 0 R | 10 Ω\nGND g 3 9 0\nscale components 125\nscale labels 150\nscale part:R1 200\nwire R1.2 g @y=4",
);
const [note, box, r] = d.parts;
assert.deepEqual(terminals(note), []);
resizeMark(box, 5, 8, 1, 1);
assert.deepEqual([box.x, box.y, box.w, box.h], [1, 1, 4, 7]);
const before = terminals(r, componentPercent(d));
assert(normalise(d));
assert.deepEqual(terminals(r, componentPercent(d)), before);
roundtrip(serialize(d));
for (const tech of [true, false]) {
  const render = (edit) =>
    renderDrawing({
      doc: d,
      tech,
      edit,
      chosen: () => true,
      scale: 1,
      mode: "select",
    });
  assert(render(true).includes("data-corner"));
  const svg = render(false);
  assert(!/data-corner|data-id|<script>|NaN|undefined/.test(svg));
  assert(svg.includes("&lt;script&gt;"));
}
for (const bad of [
  "BOX z 0 0 1 2 red",
  "NOTE z 0 0 0 3 #ffffff",
  "wire z g",
  "R z 0 0 0",
  "dimension part:z 99",
  "scale part:z 150",
])
  assert.throws(() => parse(serialize(d) + "\n" + bad), /Line/);
for (const t of Object.keys(names))
  for (const angle of [0, 90, 180, 270]) {
    const item = roundtrip(`${t} A 2 3 ${angle} X_1`).parts[0];
    assert.equal(terminals(item).length, Object.keys(pins(t)).length);
    for (const tech of [true, false])
      assert(!/undefined|NaN/.test(symbol(t, tech, angle)));
  }
const { partCatalog } = require("./components");
const { diagrams, connectivity } = require("./diagrams");
const catalog = partCatalog();
assert(catalog.length >= 140);
assert.equal(new Set(catalog.map((p) => p.type)).size, catalog.length);
assert.deepEqual(pins("ACSINE"), {});
assert.equal(
  catalog.find((p) => p.type === "NE555").pins.find((pin) => pin.key === "3")
    .name,
  "OUT",
);
assert.equal(Object.keys(pins("UNO")).length, 31);
assert.equal(Object.keys(pins("NANO")).length, 30);
assert.equal(Object.keys(pins("BB15")).length, 210);
assert.equal(Object.keys(pins("BB31")).length, 430);
assert(!Object.hasOwn(pins("BB31"), "tp16"));
assert.throws(
  () => parse("BB31 B 0 0\nNODE x 0 1\nwire B.tp16 x"),
  /Unknown pin/,
);
for (const d of diagrams) {
  const doc = roundtrip(d.code);
  // Math labels require a browser canvas; keep this renderer check DOM-free.
  for (const p of doc.parts) p.label = p.id;
  for (const [tech, practical] of [
    [false, false],
    [true, false],
    [true, true],
  ]) {
    const svg = renderDrawing({ doc, tech, practical, edit: false });
    assert(!/undefined|NaN|data-pin|data-id=/.test(svg));
  }
}
const wiredBoard = parse(diagrams[0].code);
const netlist = connectivity(wiredBoard);
const strip = netlist.nets.find((net) => net.includes("Board.a5"));
assert(
  strip.includes("Board.e5") &&
    strip.includes("LED1.1") &&
    strip.includes("R1.2"),
);
assert(!strip.includes("Board.f5"));
const power = netlist.nets.find((net) => net.includes("Uno.GND3"));
assert(power.includes("Board.tn1") && power.includes("Uno.GND1"));
const splitRails = connectivity(parse("BB31 B 0 0")).nets;
assert(!splitRails.find((net) => net.includes("B.tp15")).includes("B.tp17"));
for (const p of wiredBoard.parts) p.label = p.id;
const practicalSvg = renderDrawing({
  doc: wiredBoard,
  tech: true,
  practical: true,
  edit: false,
});
assert(
  practicalSvg.indexOf("#fff8e9") <
    practicalSvg.indexOf('stroke-width="3"><path d="M'),
);
assert(practicalSvg.includes("#17615a"));
const meter = roundtrip(
  "WMC meter 0 0 0 W | 300 W\nIN source -8 -1\nNODE load 8 -1\nR R1 8 4 90\nGND g 8 8\nwire source meter.1\nwire meter.2 load R1.1\nwire load meter.3\nwire R1.2 g meter.4",
);
assert.deepEqual(
  terminals(meter.parts[0]).map(({ x, y }) => [x, y]),
  [
    [-40, -20],
    [40, -20],
    [-40, 20],
    [40, 20],
  ],
);
assert.equal((symbol("WMC").match(/a6 9/g) || []).length, 8);
assert.equal(meter.wires.length, 6);
if (!names.LAMP)
  register({
    type: "LAMP",
    name: "Lamp",
    group: "Passive",
    pins: { 1: [-40, 0], 2: [40, 0] },
    draw: () =>
      path("M-40 0H40") +
      circle(0, 0, 20) +
      path("M-14 -14L14 14M-14 14L14 -14"),
  });
roundtrip("LAMP X1 0 0 0 L_1\nwire X1.2 g\nGND g 5 0 0");
assert(symbol("LAMP").includes("circle"));
const { layoutJumps, jumpPath, jumpAt } = require("./jumps");
const crossing = "NODE a -5 0\nNODE b 5 0\nNODE c 0 -5\nNODE d 0 5";
const cross = roundtrip(
  crossing + "\nauto-jump on\nwire a b @jump=500000\nwire c d @x=0",
);
const pinMap = new Map(
  cross.parts.flatMap((p) => terminals(p)).map((p) => [p.ref, p]),
);
const pathAt = (w, auto, scale) =>
  layoutJumps(w, pinMap, auto, scale).map(jumpPath);
const manual = pathAt(cross.wires, false);
assert(manual[0].includes("A8 8"));
assert.equal(manual[1], "M0 -100L0 100");
assert.deepEqual(cross.wires[0][3], [{ t: 500000, size: 100 }]);
const plain = [
  ["a", "b"],
  ["c", "d"],
];
assert(!pathAt(plain, false)[0].includes("A8"));
const auto = pathAt(plain, true, 150);
assert(auto[0].includes("A12 12"));
assert.equal(auto[1], "M0 -100L0 100");
const sized = roundtrip(
  crossing +
    "\nscale jumps 150\nauto-jump on\nwire a b @jump=510000:175,500000:150\nwire c d",
);
assert.equal(sized.jumps, 150);
assert(serialize(sized).includes("@jump=500000:150,510000:175"));
const sizedPlans = layoutJumps(sized.wires, pinMap, true, sized.jumps);
assert.deepEqual(
  sizedPlans[0].handles.map((h) => h.visible),
  [true, false],
);
assert.equal(sizedPlans[0].bridges[0].length, 1);
assert(jumpPath(sizedPlans[0]).includes("A18 18"));
assert.equal(jumpPath(sizedPlans[1]), auto[1]);
const renderExport = (doc, tech = false) =>
  renderDrawing({ doc, tech, edit: false });
const beforeSize = renderExport(sized);
assert(normalise(sized));
assert.equal(sized.jumps, 100);
assert.equal(sized.jumpBase, 12);
assert.equal(sized.wires[0][3][0].size, 100);
assert(serialize(sized).includes("@jump=500000:100:1.5,510000:100:1.75"));
assert.equal(renderExport(roundtrip(serialize(sized))), beforeSize);
const autoSized = parse(
  crossing + "\nscale jumps 150\nauto-jump on\nwire a b\nwire c d",
);
const beforeAuto = renderExport(autoSized);
assert(normalise(autoSized));
assert.equal(renderExport(roundtrip(serialize(autoSized))), beforeAuto);
const exportMarkup = renderDrawing({ doc: sized, tech: false, edit: false });
assert(exportMarkup.includes('d="M0 -100L0 100"'));
assert(exportMarkup.includes("A18 18"));
assert(!exportMarkup.includes("data-jump"));
const strokes = roundtrip(
  crossing +
    "\nscale lines 125\nstroke part:a 120\nwire a b @jump=500000:150 @stroke=80\nwire c d @stroke=160",
);
assert.equal(strokes.lines, 125);
assert.equal(strokes.parts[0].stroke, 120);
assert.equal(strokes.wires[0][4], 80);
assert.deepEqual(strokes.wires[1], ["c", "d", null, null, 160]);
const styleBefore = [false, true].map((tech) => renderExport(strokes, tech));
assert(normaliseJump(strokes.wires[0][3][0]));
assert(normaliseWire(strokes.wires[1]));
assert(normalise(strokes, strokes.parts[0]));
assert.equal(strokes.lines, 125); // Local normalisation leaves the global scale alone.
assert.deepEqual(
  [false, true].map((tech) => renderExport(strokes, tech)),
  styleBefore,
);
assert(normalise(strokes));
assert.equal(strokes.lines, 100);
assert.equal(strokes.lineBase, 1.25);
assert.equal(strokes.parts[0].stroke, 100);
const normalCode = serialize(strokes);
assert(normalCode.includes("@stroke-base=1.6"));
assert(normalCode.includes("dimension stroke:a 1.2"));
assert.deepEqual(
  [false, true].map((tech) => renderExport(roundtrip(normalCode), tech)),
  styleBefore,
);
assert(normalise(strokes));
assert.equal(serialize(strokes), normalCode);
strokes.lines = 150;
assert(normalise(strokes));
assert.equal(strokes.lineBase, 1.875);
const atLimit = parse(
  crossing + "\ndimension line 10000000\nscale lines 200\nscale jumps 150",
);
const limitCode = serialize(atLimit);
assert(!normalise(atLimit));
assert.equal(serialize(atLimit), limitCode);
const strokeSvg = styleBefore[1];
assert(strokeSvg.includes('stroke-width="3"><path d="M-100 0L-12 0A12 12'));
assert(strokeSvg.includes('stroke-width="6"><path d="M0 -100L0 100"'));
assert(strokeSvg.includes('scale(1)" stroke-width="4.5"'));
for (const suffix of [
  "@stroke=49",
  "@stroke=201",
  "@stroke=120 @stroke=130",
  "@stroke-base=0",
  "@stroke-base=1 @stroke-base=1.5",
  "@jump=500000:100:Infinity",
])
  assert.throws(() => parse(crossing + "\nwire a b " + suffix), /Line/);
assert.throws(() => parse(crossing + "\nwire a b c @stroke=120"), /Line/);
assert.throws(() => parse(crossing + "\nstroke part:a 201"), /Line/);
assert.equal(
  jumpAt([pinMap.get("a"), pinMap.get("b")], { x: 0, y: 0 }).t,
  500000,
);
pinMap.set("j", { ref: "j", x: 0, y: 0 });
assert(!pathAt(plain, true)[0].includes("A8"));
assert(
  !pathAt(
    [
      ["a", "j"],
      ["j", "d"],
    ],
    true,
  ).some((d) => d.includes("A8")),
);
for (const suffix of ["0", "500000:49", "500000:201", "500000:1.5"])
  assert.throws(() => parse(crossing + "\nwire a b @jump=" + suffix), /Line/);
assert.throws(() => parse("scale jumps 201"), /Line/);
const { routePoints, offsetSegment, suggestedRoute } = require("./routes");
const routing = parse(
  `${crossing}\nwiring advanced\nwireup on\nwire a b @via=-90,-45;70,-45 @color=blue\nwire c d @cable=\nwire a d @cable=-40,-30;10,7.125 @color=red`,
);
assert.equal(routing.wiring, "perpendicular");
assert.equal(routing.wireup, true);
assert.equal(routing.wires.at(-3)[6], "blue");
assert.deepEqual(routing.wires.at(-2)[2], { points: [], cable: true });
assert.deepEqual(parse(serialize(routing)), routing);
for (const suffix of [
  "@via=",
  "@via=40001,0",
  "@via=0.0001,0",
  "@cable=1",
  "@color=yellow",
  "@x=0 @via=1,2",
  "@via=" + Array(129).fill("1,2").join(";"),
])
  assert.throws(() => parse(`${crossing}\nwire a b ${suffix}`), /Line/);
const start = { x: 0, y: 0 },
  end = { x: 100, y: 80 };
const line = routePoints(start, end, [{ x: 40, y: 60 }]);
assert.deepEqual(line, [
  start,
  { x: 40, y: 0 },
  { x: 40, y: 60 },
  { x: 100, y: 60 },
  end,
]);
assert.deepEqual(routePoints(start, end, [], true), [start, end]);
const shifted = routePoints(start, end, offsetSegment(line, 1, 20, 50, false));
assert.deepEqual(shifted, [
  start,
  { x: 60, y: 0 },
  { x: 60, y: 60 },
  { x: 100, y: 60 },
  end,
]);
assert.equal(jumpAt([start, end], { x: 50, y: 40 }).t, 500000);
const lane = suggestedRoute(start, { x: 100, y: 0 }, 0, [
  { x1: 30, x2: 70, y1: -10, y2: 10 },
]);
assert(lane.every((p) => Math.abs(p.y) > 10));
const overlay = (wireup) =>
  renderDrawing({
    doc: routing,
    tech: true,
    practical: true,
    advanced: true,
    wireup,
    edit: false,
  });
assert(overlay(true).includes('data-wire-number="1"'));
assert(!overlay(false).includes("data-wire-number"));
assert(overlay(true).includes('stroke="#245988"'));
const { bendAt } = require("./routes");
const { previewWirePath } = require("./jumps");
assert.deepEqual(bendAt([start, end], { x: 66.375, y: -25 }), [
  { x: 66.375, y: -25 },
]);
assert.equal(bendAt(line, start, 0), null);
assert.equal(
  previewWirePath([start, { x: 100, y: 0 }, end], 10),
  "M0 0L90 0Q100 0 100 10L100 80",
);
const oled = parse(diagrams.find((d) => d.name.startsWith("I²C OLED")).code);
assert.equal(oled.roundedWires, true);
assert.deepEqual(parse(serialize(oled)), oled);
assert.throws(() => parse("wire-style curved"), /Line/);
const renderOLED = (practical) =>
  renderDrawing({ doc: oled, tech: true, practical, edit: false });
const oledPractical = renderOLED(true);
const contact = 'data-contact="Oled.SCL" cx="303" cy="-10"';
assert(oledPractical.includes(contact));
assert(
  oledPractical.indexOf("#101c24") < oledPractical.indexOf('stroke="#245988"'),
);
assert(
  oledPractical.indexOf('stroke="#245988"') < oledPractical.indexOf(contact),
);
assert.match(oledPractical, /<path d="M[^"]+Q[^"]+"/);
assert(!renderOLED(false).includes("data-contact"));
const roundedBridge = require("./jumps").jumpPath(
  {
    points: [start, { x: 100, y: 0 }, end],
    list: [
      { a: start, b: { x: 100, y: 0 }, ux: 1, uy: 0, size: 100, dir: 1 },
      { a: { x: 100, y: 0 }, b: end, ux: 0, uy: 1, size: 80, dir: 1 },
    ],
    bridges: [[{ n: 88, radius: 8 }], []],
  },
  10,
);
assert.equal(roundedBridge, "M0 0L80 0A8 8 0 0 1 96 0L97 0Q100 0 100 3L100 80");
const { alignAxis } = require("./routes");
assert.deepEqual(alignAxis({ x: 3, y: 9 }, { x: 23, y: 12 }), { x: 23, y: 9 });
assert.deepEqual(alignAxis({ x: 3, y: 9 }, { x: 0, y: -11 }), { x: 3, y: -11 });
assert.deepEqual(bendAt([start, end], { x: 60, y: 30 }, 0, true), [
  { x: 60, y: 0 },
]);
assert.match(serialize(parse("wiring advanced")), /wiring perpendicular/);
const packageText = require("./ai-package").aiPackage(oled);
assert(packageText.includes(serialize(oled)));
assert(packageText.includes('"flux-connectivity-v2"'));
assert(packageText.includes('"OLEDI2C"'));
assert(packageText.includes(guide.trim()));
const namedSource = `${crossing}\nwire-labels on\nwire a b @name=V_OUT @color=blue`;
const named = parse(namedSource);
assert.equal(named.wires.at(-1)[7], "V_OUT");
assert.deepEqual(parse(serialize(named)), named);
for (const suffix of [
  "@name=",
  "@name=<script>",
  "@name=X @name=Y",
  `@name=${"X".repeat(25)}`,
])
  assert.throws(() => parse(`${crossing}\nwire a b ${suffix}`), /Line/);
for (const tech of [true, false]) {
  const draw = (doc) => renderDrawing({ doc, tech, edit: false });
  assert(draw(named).includes(">V_OUT</text>"));
  assert(draw(named).includes('stroke="#245988"'));
  const hidden = parse(namedSource + "\nwire-labels off");
  assert(!draw(hidden).includes("V_OUT"));
  assert(!draw(hidden).includes('stroke="#245988"'));
  assert.deepEqual(connectivity(hidden), connectivity(named));
}
new (require("vm").Script)(bundle());
assert(standalone().includes("function renderDrawing"));
console.log(
  "PASS: documentation, prompt, legacy circuit, symbols, registry, annotation validation, export markup, scaling, wire bridges, practical parts, net export and package syntax",
);

{
  const { compile, examples, simplify } = require("./logic");
  const { stock, allocate, captions } = require("./packages");
  const { insertBlock } = require("./synthesis");
  const { holes, planDip, connectHole } = require("./board-plan");
  for (const source of [
    "",
    "A=B\nB=A",
    "Y=CLK",
    "F=A &",
    "state Z\nJZ=1",
    "F=A+B+C+D+E+F1+G+H+I+J+K",
    "A".repeat(4001),
  ])
    assert.throws(() => compile(source));
  for (const text of Object.values(examples)) {
    const model = compile(text);
    for (const mode of ["NAND", "NOR"]) {
      const alt = compile(text, mode);
      assert(alt.gates.every((g) => g.type === mode));
      assert.deepEqual(alt.rows, model.rows);
    }
    for (const name of model.values.keys()) {
      const form = simplify(
        model.columns,
        model.rows.filter((r) => r.results[name]).map((r) => r.bits),
      );
      const reduced = compile("Reduced = " + form);
      for (const r of model.rows)
        assert.equal(
          reduced.evaluate(
            reduced.inputs
              .map((k) => r.bits[model.columns.indexOf(k)])
              .join(""),
          ).results.Reduced,
          r.results[name],
        );
    }
    const base = parse("R R1 0 0\nR R2 6 0\nwire R1.1 R2.1 @y=4");
    const gates = insertBlock(base, model, {}, false),
      chips = insertBlock(gates, model, stock, true);
    assert.deepEqual(chips.wires[0], base.wires[0]);
    assert.deepEqual(chips.parts.slice(0, gates.parts.length), gates.parts);
    const nets = connectivity(chips).nets,
      expected = new Map();
    for (const c of allocate(model, stock).chips) {
      const n = captions(c.type).length;
      assert.equal(c.pins[n], "1");
      assert.equal(c.pins[n / 2], "0");
      for (let i = 1; i <= n; i++) {
        const signal = c.pins[i];
        assert.equal(c.nc.includes(i), signal === undefined);
        if (signal === undefined) continue;
        const net = nets.findIndex((g) => g.includes("L1_" + c.id + "." + i));
        assert(net >= 0);
        if (expected.has(signal)) assert.equal(expected.get(signal), net);
        expected.set(signal, net);
      }
    }
    assert.equal(new Set(expected.values()).size, expected.size);
  }
  const adder = compile(examples["Full adder"]);
  for (const r of adder.rows)
    assert.equal(
      r.results.SUM + 2 * r.results.Cout,
      [...r.bits].map(Number).reduce((a, b) => a + b),
    );
  assert.throws(() => allocate(adder, { ...stock, LS86: 0 }), /LS86/);
  assert.equal(compile("Y=A&B&C", "direct", false).gates.length, 2);
  const parity = compile(examples["Parity checker"]);
  assert.equal(allocate(parity, stock).chips.length, 10);
  for (let i = 0; i < 16; i++) {
    let state = "000",
      result;
    const bits = i.toString(2).padStart(4, "0");
    for (const bit of bits) {
      result = parity.evaluate(state + bit);
      state = result.next;
    }
    assert.equal(state, "000");
    assert.equal(result.results.OUT, 1 - (bits.replace(/0/g, "").length % 2));
  }
  const boardDoc = parse(
    "logic F=A & B\ninventory LS08 0\nsynthesis NOR\nBB31 B 0 0\nLS08 U 0 22\nR R1 0 30\nreserve B.a1",
  );
  assert.deepEqual(parse(serialize(boardDoc)), boardDoc);
  const [board, chip] = boardDoc.parts;
  const pairs = planDip(boardDoc, board, chip);
  assert.deepEqual(pairs[0], ["U.1", "B.f2"]);
  assert.deepEqual(pairs[13], ["U.14", "B.e2"]);
  assert.equal(pairs[6][1], "B.f8");
  boardDoc.wires.push(...pairs);
  assert.equal(holes(boardDoc, board).size, 15);
  assert.throws(() => connectHole(boardDoc, board, "a1", "R1.1"));
  assert.throws(
    () => connectHole(boardDoc, board, "a2", "R1.1"),
    /different net/,
  );
  connectHole(boardDoc, board, "a9", "R1.1");
  assert.equal(holes(boardDoc, board).size, 16);
  assert.throws(() => parse(serialize(boardDoc) + "\nreserve B.a9"));
  assert.throws(() => parse("BB31 B 0 0\nreserve B.tp16"));
  assert.throws(() =>
    planDip(
      {
        ...boardDoc,
        reserved: Array.from({ length: 31 }, (_, i) => "B.a" + (i + 1)),
      },
      board,
      chip,
    ),
  );
  assert(
    require("./ai-package").aiPackage(boardDoc).includes('\"a9\": \"R1.1\"'),
  );
  console.log(
    "PASS: logic modes, truth tables, parity, package nets, mixed projects, stock and breadboards",
  );
}

{
  const { spacedPositions } = require("./spacing");
  const boxes = [0, 1, 7].map((x, i) => ({
    id: "ABC"[i],
    x,
    y: 0,
    left: x * 20 - 35,
    right: x * 20 + 35,
    top: -20,
    bottom: 20,
  }));
  const original = JSON.stringify(boxes);
  const moves = spacedPositions(boxes, 2);
  const spaced = boxes.map((b) => {
    const p = moves.get(b.id) ?? b;
    return {
      ...b,
      ...p,
      left: b.left + (p.x - b.x) * 20,
      right: b.right + (p.x - b.x) * 20,
      top: b.top + p.y * 20,
      bottom: b.bottom + p.y * 20,
    };
  });
  assert.equal(spacedPositions(spaced, 2).size, 0);
  const local = spacedPositions(boxes, 3, "A");
  assert.deepEqual([...local.keys()], ["A"]);
  assert.equal(JSON.stringify(boxes), original);
  const lane = {
    ends: ["A", "C"],
    padding: 4,
    left: -200,
    right: 200,
    top: 0,
    bottom: 0,
  };
  assert.notEqual(spacedPositions(boxes, 1, "B", [lane]).get("B").y, 0);
  const doc = roundtrip(
    `${crossing}\nscale wire-labels 150\npractical-labels off\nwire a b @name=OUT @label-size=80 @label=on\nwire c d @label=off`,
  );
  const draw = () =>
    renderDrawing({
      doc,
      tech: true,
      practical: true,
      wireup: true,
      edit: false,
    });
  assert(
    draw().includes('font-size="13.200000000000001"') ||
      draw().includes('font-size="13.2"'),
  );
  assert(!draw().includes('data-wire-number="2"'));
  const font = () =>
    Number(draw().match(/data-wire-number="1"[^>]*font-size="([^"]+)"/)[1]);
  assert(normaliseWire(doc.wires[0]));
  assert(normalise(doc));
  assert(Math.abs(font() - 13.2) < 1e-8);
  assert.equal(doc.wireLabelsSize, 100);
  roundtrip(serialize(doc));
  for (const suffix of [
    "@label=maybe",
    "@label-size=201",
    "@label-base=-1",
    "@label=on @label=off",
  ])
    assert.throws(() => parse(`${crossing}\nwire a b ${suffix}`));
  assert.throws(() => parse("scale wire-labels 49"));
  console.log(
    "PASS: buffer spacing, visibility, scaled wire text, normalisation and export",
  );
}

{
  const { spacedWires } = require("./clearance");
  const src =
    "NODE A -12 0\nNODE B 12 0\nNODE C -6 0\nNODE D 6 0\nwire A B\nwire C D";
  const d = roundtrip(src + "\nwire-gap 12");
  const before = serialize(d),
    r = spacedWires(d);
  assert(r[0][2].points.some((p) => Math.abs(p.y) >= 12));
  assert.equal(r[1], d.wires[1]);
  assert.equal(serialize(d), before);
  assert.deepEqual(connectivity(d), connectivity({ ...d, wires: r }));
  assert.equal(spacedWires({ ...d, wireGap: 0 }), d.wires);
  const locked = roundtrip(
    src.replace("wire A B", "wire A B @gap=0") + " @gap=22",
  );
  assert.equal(spacedWires(locked)[0], locked.wires[0]);
  assert.equal(Math.abs(spacedWires(locked)[1][2].points[0].y), 22 + 3); // Gap beyond the junction radius
  const body = roundtrip(
    "IN A -12 0\nOUT B 12 0\nR R1 0 0 90\nscale part:R1 150\nwire-gap 16\nwire A B @via=0,0 @name=DATA @color=red",
  );
  const path = spacedWires(body)[0];
  assert(path[2].points.some((p) => Math.abs(p.y) >= 85));
  assert.equal(path[7], "DATA");
  assert.equal(body.wires[0][2].points[0].y, 0);
  for (const practical of [true, false])
    assert.notEqual(
      renderDrawing({ doc: body, tech: true, practical, edit: false }),
      renderDrawing({
        doc: { ...body, wireGap: 0 },
        tech: true,
        practical,
        edit: false,
      }),
    );
  const cross = roundtrip(
    "NODE A -10 0\nNODE B 10 0\nNODE C 0 -10\nNODE D 0 10\nwire A B\nwire C D\nwire-gap 10",
  );
  assert.deepEqual(spacedWires(cross), cross.wires);
  const vertical = roundtrip(
    "NODE A 0 -10\nNODE B 0 10\nwire A B @gap=0\nwire A B @gap=18",
  );
  assert.equal(Math.abs(spacedWires(vertical)[1][2].points[0].x), 18 + 3);
  for (const bad of [
    "wire-gap 61",
    "wire-gap -1",
    "wire A B @gap=61",
    "wire A B @gap=0 @gap=5",
    "wire A B C @gap=0",
  ])
    assert.throws(() => parse(src + "\n" + bad));
  console.log(
    "PASS: wire clearance, vertical and horizontal runs, component detours, crossings, local locks and export",
  );
}

{
  const rails = require("./rails");
  const { componentPercent, terminals } = require("./geometry");
  const src = `IN A -15 -5
IN B -15 5
AND G1 3 -6
AND G2 3 6
wire-labels on
practical-labels on
auto-jump on
wire A G1.a @y=-10 @name=X @rail=x:-20:24:4:lock
wire A G2.a @name=X @rail=x:-20:24:4:lock @tap=auto,140
wire B G1.b @name=X @rail=x:-48
wire B G2.b @name=X @rail=x:-48`;
  const doc = parse(src),
    snapshot = serialize(doc),
    map = new Map(
      doc.parts
        .flatMap((p) => terminals(p, componentPercent(doc)))
        .map((p) => [p.ref, p]),
    );
  assert.equal(serialize(parse(snapshot)), snapshot);
  assert.deepEqual(rails.signals(doc), [
    [0, 1],
    [2, 3],
  ]);
  const drawing = rails.layout(doc, map);
  assert.equal(drawing.rows.filter((r) => r.trunk).length, 2);
  assert.equal(drawing.rows.filter((r) => r.ref === "A").length, 1);
  assert.equal(drawing.rows.find((r) => r.ref === "G2.a").points.at(-1).y, 140);
  assert.equal(drawing.dots.length, 2);
  assert.equal(doc.wires[0][2].at, -10);
  assert(doc.wires[0][12].locked);
  const plain = parse(src.replace(/ @(rail|tap)=\S+/g, ""));
  assert.deepEqual(
    require("./diagrams").connectivity(doc),
    require("./diagrams").connectivity(plain),
  );
  for (const practical of [true, false]) {
    const svg = renderDrawing({ doc, tech: true, edit: false, practical });
    assert(!/NaN|data-trunk|data-net/.test(svg));
    assert.equal((svg.match(/data-wire-number=/g) || []).length, 2);
  }
  assert.equal(serialize(doc), snapshot);
  assert.equal(rails.groups(parse(src.replaceAll("x:-48", "x:-20"))).length, 2);
  assert.equal(
    rails
      .layout(parse(src.replaceAll("x:", "y:")), map)
      .rows.filter((r) => r.trunk && r.points[0].y === r.points[1].y).length,
    2,
  );
  for (const suffix of [
    "@rail=z:0",
    "@rail=x:40001",
    "@rail=y:0:1:4",
    "@rail=x:0 @jump=300000",
    "@rail=x:0 @cable=",
    "@tap=auto,30",
    "@rail=x:12 @tap=1",
  ])
    assert.throws(() => parse("IN A 0 0\nOUT B 10 5\nwire A B " + suffix));
  console.log(
    "PASS: rail geometry, taps, locks, independent nets, export and FluxScript",
  );
}
