const { parse, serialize } = require("./circuit");
const { terminals, componentPercent } = require("./geometry");
const { allocate } = require("./packages");
// Add an isolated, uniquely named block; never rebuild unrelated drawing parts.
function insertBlock(doc, model, inventory, physical) {
  const d = parse(serialize(doc));
  let prefix = "L",
    index = 1;
  while (d.parts.some((p) => p.id.startsWith(prefix)))
    prefix = "L" + index++ + "_";
  const left = d.parts.length ? Math.max(...d.parts.map((p) => p.x)) + 25 : -18;
  const signals = new Map(),
    locations = new Map(),
    aliases = new Map();
  for (const [key, val] of model.values)
    if (val.startsWith("_")) aliases.set(val, key);
  const label = (k) =>
    aliases.get(k) ??
    (k === "0"
      ? "GND"
      : k === "1"
        ? "VCC"
        : k.startsWith("_")
          ? "N" + k.slice(1)
          : k);
  const connect = (net, ref) => {
    if (!signals.has(net)) signals.set(net, []);
    signals.get(net).push(ref);
  };
  function add(type, id, x, y, title) {
    const part = parse(`${type} ${prefix}${id} ${left + x} ${y} 0 ${title}`)
      .parts[0];
    d.parts.push(part);
    for (const pin of terminals(part, componentPercent(d)))
      locations.set(pin.ref, { ...pin, side: Math.sign(pin.x - part.x * 20) });
    return part.id;
  }
  let right = 0;
  if (physical) {
    const { chips } = allocate(model, inventory);
    chips.forEach((c, i) => {
      const x = 16 + (i % 4) * 25;
      right = Math.max(x, right);
      const id = add(
        c.type,
        c.id,
        x,
        Math.floor(i / 4) * 24,
        prefix + c.id + " · 74" + c.type,
      );
      for (const [pin, net] of Object.entries(c.pins))
        connect(net, id + "." + pin);
    });
  } else {
    const level = new Map(),
      slots = new Map();
    model.gates.forEach((g, i) => {
      const depth = 1 + Math.max(...g.args.map((k) => level.get(k) || 0));
      level.set(g.out, depth);
      const y = slots.get(depth) || 0;
      slots.set(depth, y + 7);
      const x = depth * 15;
      right = Math.max(right, x);
      const id = add(g.type, "G" + (i + 1), x, y, label(g.out));
      connect(g.out, id + ".y");
      g.args.forEach((key, j) => connect(key, id + "." + "abc"[j]));
    });
    if (model.state.length) {
      right += 16;
      model.state.forEach((key, i) => {
        const id = add("JKFF", "FF" + i, right, i * 14, key);
        for (const [pin, net] of Object.entries({
          q: key,
          j: model.values.get("J" + key),
          k: model.values.get("K" + key),
          clk: "CLK",
          pre: "1",
          clr: "RESET_N",
        }))
          connect(net, id + "." + pin);
      });
    }
  }
  for (const [i, name] of [...model.outputs, ...model.state].entries())
    connect(
      model.values.get(name) ?? name,
      add("OUT", "Out" + i, right + 15, i * 6, name),
    );
  let row = 0;
  for (const key of [...model.inputs, "CLK", "RESET_N", "1", "0"])
    if (signals.has(key))
      connect(
        key,
        add(
          key === "1" ? "VCC" : key === "0" ? "GND" : "IN",
          "In" + row,
          0,
          row++ * 5,
          label(key),
        ),
      );
  let lane = 0;
  for (const [key, refs] of signals) {
    const net = label(key),
      color =
        key === "1"
          ? "red"
          : key === "0"
            ? "black"
            : ["blue", "green", "purple", "amber", "teal"][lane % 5];
    // Daisy-chain shared physical nodes; a named wire alone never creates connectivity.
    const ordered = refs
      .map((ref) => locations.get(ref))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    for (let i = 1; i < ordered.length; i++) {
      const a = ordered[i - 1],
        b = ordered[i];
      const escape = (p) =>
        p.side || (p.ref.endsWith(".pre") || p.ref.endsWith(".clr") ? -1 : 0);
      const offset = 26 + (lane % 6) * 12,
        x1 = a.x + escape(a) * offset,
        x2 = b.x + escape(b) * offset;
      const gap = (x1 + x2) / 2;
      let points;
      if (x1 === x2)
        points = [
          { x: x1, y: a.y },
          { x: x2, y: b.y },
        ];
      else if (
        !physical &&
        x1 < x2 &&
        b.x - a.x < 330 &&
        a.side >= 0 &&
        b.side <= 0
      )
        points = [
          { x: gap, y: a.y },
          { x: gap, y: b.y },
        ];
      else {
        const y = physical
          ? Math.floor(Math.min(a.y, b.y) / 480 + 0.5) * 480 -
            135 -
            (lane % 8) * 12
          : -95 - lane * 14;
        points = [
          { x: x1, y: a.y },
          { x: x1, y },
          { x: x2, y },
          { x: x2, y: b.y },
        ];
      }
      d.wires.push([
        a.ref,
        b.ref,
        {
          points: points.map((p) => ({
            x: +p.x.toFixed(3),
            y: +p.y.toFixed(3),
          })),
          cable: false,
        },
        null,
        null,
        null,
        color,
        net,
      ]);
    }
    lane++;
  }
  if (physical) d.wireup = true;
  else d.wireLabels = true;
  return parse(serialize(d));
}
module.exports = { insertBlock };
