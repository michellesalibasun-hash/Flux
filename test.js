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
new (require("vm").Script)(bundle());
assert(standalone().includes("function renderDrawing"));
console.log(
  "PASS: documentation, prompt, legacy circuit, symbols, registry, annotation validation, export markup, scaling, wire bridges and package syntax",
);
