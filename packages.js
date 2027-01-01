// Each unit lists input pins followed by its output. JK: J,K,CLK,PRE,CLR,Qbar,Q.
const quad = [
  [1, 2, 3],
  [4, 5, 6],
  [9, 10, 8],
  [12, 13, 11],
];
const specs = {
  LS08: ["AND", quad],
  LS11: [
    "AND3",
    [
      [1, 2, 13, 12],
      [3, 4, 5, 6],
      [9, 10, 11, 8],
    ],
  ],
  LS32: ["OR", quad],
  LS04: [
    "INV",
    [
      [1, 2],
      [3, 4],
      [5, 6],
      [9, 8],
      [11, 10],
      [13, 12],
    ],
  ],
  LS86: ["XOR", quad],
  LS00: ["NAND", quad],
  LS02: [
    "NOR",
    [
      [2, 3, 1],
      [5, 6, 4],
      [8, 9, 10],
      [11, 12, 13],
    ],
  ],
  LS112: [
    "JK",
    [
      [3, 2, 1, 4, 15, 6, 5],
      [11, 12, 13, 10, 14, 7, 9],
    ],
  ],
};
const stock = {
  LS08: 4,
  LS11: 4,
  LS32: 6,
  LS04: 2,
  LS86: 2,
  LS00: 4,
  LS02: 4,
  LS112: 4,
};
function captions(type) {
  const [op, units] = specs[type],
    jk = op === "JK",
    labels = Array(jk ? 16 : 14);
  labels[labels.length - 1] = "VCC";
  labels[labels.length / 2 - 1] = "GND";
  units.forEach((unit, i) =>
    unit.forEach(
      (pin, j) =>
        (labels[pin - 1] =
          i +
          1 +
          (jk
            ? ["J", "K", "CLK", "PRE", "CLR", "/Q", "Q"][j]
            : j === unit.length - 1
              ? "Y"
              : "ABC"[j])),
    ),
  );
  return labels;
}
function allocate(model, available) {
  const chips = [],
    assignments = [];
  for (const gate of [
    ...model.gates,
    ...model.state.map((out) => ({
      type: "JK",
      out,
      args: [
        model.values.get("J" + out),
        model.values.get("K" + out),
        "CLK",
        "1",
        "RESET_N",
      ],
    })),
  ]) {
    const type = Object.keys(specs).find((t) => specs[t][0] === gate.type);
    if (!type)
      throw Error(
        "No package for " + gate.type + "; try NAND-only or NOR-only",
      );
    const units = specs[type][1];
    let chip = chips.find((c) => c.type === type && c.used < units.length);
    if (!chip) {
      const count = chips.filter((c) => c.type === type).length + 1;
      if (!(count <= available[type]))
        throw Error(
          `Need at least ${count} × 74${type} for ${gate.type}. Change stock or synthesis.`,
        );
      chip = { type, id: "U" + (chips.length + 1), used: 0, pins: {}, nc: [] };
      chips.push(chip);
    }
    const unit = units[chip.used++];
    gate.args.forEach((net, i) => (chip.pins[unit[i]] = net));
    chip.pins[unit.at(-1)] = gate.out;
    if (type === "LS112") chip.nc.push(unit[5]);
    assignments.push({
      gate,
      chip: chip.id,
      unit: String.fromCharCode(64 + chip.used),
      pins: unit,
    });
  }
  for (const c of chips) {
    const n = captions(c.type).length;
    c.pins[n] = "1";
    c.pins[n / 2] = "0";
    for (const u of specs[c.type][1].slice(c.used)) {
      if (c.type === "LS112") {
        u.slice(0, 5).forEach((pin, i) => (c.pins[pin] = i >= 3 ? "1" : "0"));
        c.nc.push(...u.slice(5));
      } else {
        u.slice(0, -1).forEach((p) => (c.pins[p] = "0"));
        c.nc.push(u.at(-1));
      }
    }
  }
  return { chips, assignments };
}
module.exports = { specs, stock, captions, allocate };
