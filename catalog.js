const { path, circle, esc } = require("./svg");
const pair = { 1: [-40, 0], 2: [40, 0] };
const ground = { p: [0, 0] };
const resistor = "M-40 0H-26V-10H26V10H-26V0M26 0H40";
const zigzag = "M-40 0H-30l5 -10 10 20 10 -20 10 20 10 -20 10 20 5 -10H40";
const diode = "M-40 0H-14V-14L14 0 -14 14V0M14 -14V14M14 0H40";
const coils = "M-40 0H-32" + "a8 13 0 0 1 16 0".repeat(4) + "H40";
const spdt = { com: [-40, 0], nc: [40, -20], no: [40, 20] };
const dpst = { 1: [-40, -20], 2: [40, -20], 3: [-40, 20], 4: [40, 20] };
const transistor = { g: [-40, 0], d: [20, -40], s: [20, 40] };
const mos =
  "M-40 0H-12M-12 -22V22M0 -23v12m0 5v12m0 5v12M0 -17H20V-40M0 17H20V40M0 0H20V17";
const transformerPins = {
  1: [-40, -20],
  2: [-40, 20],
  3: [40, -20],
  4: [40, 20],
};
const transformer =
  "M-40 -20h18v1q19 4 0 9q19 5 0 10q19 5 0 10q19 5 0 9v1h-18M40 -20H22v1q-19 4 0 9q-19 5 0 10q-19 5 0 10q-19 5 0 9v1h18";
const contact = "M-40 0h19l35 -18M20 0h20";
const cap = "M-40 0h34m0 -20v40m12 -40v40m0 -20h34";
const arrow = "M-18 -26l10 -12v6m0 -6h-6M1 -26l10 -12v6m0 -6H5";
const mark = (s, y = 5) =>
  `<text x="0" y="${y}" text-anchor="middle" stroke="none" fill="currentColor" font-family="Arial,sans-serif" font-size="13">${esc(s)}</text>`;

function installCatalog(register) {
  const add = (group, rows) =>
    rows.forEach(
      ([type, name, geometry, pins = pair, extra = "", bounds, aliases]) =>
        register({
          type,
          name,
          group,
          pins,
          bounds,
          aliases,
          draw:
            typeof geometry === "function"
              ? geometry
              : () => path(geometry) + extra,
        }),
    );
  add("Passive", [
    ["RIEC", "Resistor · IEC", resistor],
    ["RANSI", "Resistor · ANSI", zigzag],
    ["RHEO", "Rheostat", zigzag + "M-21 25L21 -25H10m11 0v11"],
    [
      "POT3",
      "Potentiometer · 3 pin",
      (tech) =>
        path((tech ? resistor : zigzag) + "M0 -40V-11l-5 -7M0 -11l5 -7"),
      { 1: pair[1], 2: pair[2], w: [0, -40] },
    ],
    [
      "NTC",
      "NTC thermistor",
      resistor + "M-25 23h10l32 -43",
      pair,
      mark("−t°", -24),
    ],
    [
      "PTC",
      "PTC thermistor",
      resistor + "M-25 23h10l32 -43",
      pair,
      mark("+t°", -24),
    ],
    [
      "LDR",
      "Photoresistor",
      resistor + "M-22 -35l9 15h-7m7 0v-7M-6 -37l9 15h-7m7 0v-7",
      pair,
      circle(0, 0, 29),
      [-46, -43, 92, 76],
    ],
    [
      "MOV",
      "Varistor · MOV",
      resistor + "M-23 23h10l33 -43",
      pair,
      mark("U", -24),
    ],
    ["CVAR", "Variable capacitor", cap + "M-24 25l48 -50H13m11 0v10"],
    ["CTRI", "Trimmer capacitor", cap + "M-24 25l48 -50M18 -31l12 12"],
    ["CSUPER", "Supercapacitor", cap + "M-27 -17h10m-5 -5v10M-2 -17v34"],
    [
      "FEED",
      "Feedthrough capacitor",
      "M-40 0H40M-9 10H9M0 10V40",
      { 1: pair[1], 2: pair[2], g: [0, 40] },
      circle(0, 0, 10),
    ],
    ["LCORE", "Iron-core inductor", coils + "M-30 -17H30m-60 -5H30"],
    ["LVAR", "Variable inductor", coils + "M-23 24l46 -48H13m10 0v10"],
    ["BEAD", "Ferrite bead", "M-40 0H40M-18 -9H18V9H-18Z"],
    [
      "XFMR",
      "Transformer",
      transformer + "M-4 -21V21m8 -42v42",
      transformerPins,
    ],
    [
      "CHOKE",
      "Common-mode choke",
      transformer + "M-4 -21V21m8 -42v42",
      transformerPins,
      circle(-27, -14, 2, "currentColor") + circle(27, -14, 2, "currentColor"),
    ],
  ]);
  add("Sources & power", [
    [
      "ACSINE",
      "AC sine glyph · standalone",
      "M-32 0C-21 -31 -11 -31 0 0S21 31 32 0",
      {},
      "",
      [-38, -24, 76, 48],
      "wave alternating signal tilde ac",
    ],
    [
      "PULSE",
      "Pulse source",
      "M-40 0h15m50 0h15M-16 7h8v-14H8V7h8",
      pair,
      circle(0, 0, 25),
    ],
    [
      "TRIANGLE",
      "Triangle-wave source",
      "M-40 0h15m50 0h15M-16 8l8 -16L8 8l8 -16",
      pair,
      circle(0, 0, 25),
    ],
    [
      "VDEP",
      "Dependent voltage source",
      "M-40 0H-25L0 -25 25 0 0 25 -25 0M25 0H40M-14 0h10m-5 -5v10M6 0h8",
    ],
    [
      "IDEP",
      "Dependent current source",
      "M-40 0H-25L0 -25 25 0 0 25 -25 0M25 0H40M-12 0H12L5 -6M12 0L5 6",
    ],
    [
      "ISINK",
      "Current sink",
      "M-40 0h15m50 0h15M12 0H-12l7 -6M-12 0l7 6",
      pair,
      circle(0, 0, 25),
    ],
    ["CELL", "Single cell", "M-40 0h33m0 -24v48m14 -12v-24m0 12h33"],
    [
      "SOLAR",
      "Photovoltaic cell",
      "M-40 0h33m0 -15v30m14 -7v-16m0 8h33M-21 -34l9 14h-7m7 0v-7M-5 -36l9 14h-7m7 0v-7",
    ],
    [
      "EARTH",
      "Protective earth",
      "M0 0V10M-19 10H19M-13 17H13M-7 24H7",
      ground,
    ],
    [
      "CHASSIS",
      "Chassis ground",
      "M0 0V12M-20 12H20m-30 0l-8 12M2 12l-8 12m20 -12l-8 12",
      ground,
    ],
    ["DGND", "Digital ground", "M0 0V12m-16 0H16L0 29Z", ground],
    ["AGND", "Analog ground", "M0 0V12m-18 0H18M-10 18H10M-3 24H3", ground],
    ["PWRARROW", "Supply arrow", "M0 0V-25l-8 9m8 -9l8 9", ground],
  ]);
  add("Diodes & transistors", [
    ["SCHOTTKY", "Schottky diode", diode + "M14 -14h-6v5m6 23h6v-5"],
    [
      "TVS",
      "Bidirectional TVS",
      "M-40 0h20v-13L0 0l-20 13V0M20 0v-13L0 0l20 13V0h20M0 -14h-7M0 14h7M0 -14v28",
    ],
    ["VARACTOR", "Varactor", diode.replace("M14 0H40", "M21 -14v28m0 -14h19")],
    [
      "PHOTOD",
      "Photodiode",
      diode + "M-25 -37l9 13h-7m7 0v-7M-9 -38l9 13h-7m7 0v-7",
    ],
    ["TUNNEL", "Tunnel diode", diode + "M14 -14h-8m8 28h-8"],
    ["NMOS", "N-channel MOSFET", mos + "M7 -5L0 0l7 5", transistor],
    [
      "PMOS",
      "P-channel MOSFET",
      mos + "M4 -5l8 5-8 5",
      transistor,
      circle(-16, 0, 4),
    ],
    [
      "NJFET",
      "N-channel JFET",
      "M-40 0H0M0 -22v44M0 -14H20V-40M0 14H20V40M-8 -5L0 0l-8 5",
      transistor,
    ],
    [
      "PJFET",
      "P-channel JFET",
      "M-40 0H0M0 -22v44M0 -14H20V-40M0 14H20V40M-8 -5l-8 5 8 5",
      transistor,
    ],
    [
      "SCR",
      "SCR thyristor",
      diode + "M10 40V25L17 14",
      { 1: pair[1], 2: pair[2], g: [10, 40] },
    ],
    [
      "TRIAC",
      "Triac",
      "M-40 0H-22V-22L8 -10 -22 2V0M8 -24v23M40 0H22V22L-8 10 22 -2V0M-8 0v23M6 40V30l10 -12",
      { 1: pair[1], 2: pair[2], g: [6, 40] },
    ],
    ["DIAC", "Diac", "M-40 0H-15V-16L15 0 -15 16V0M40 0H15V-16L-15 0 15 16V0"],
  ]);
  add("Switches, relays & loads", [
    [
      "SPSTNC",
      "SPST normally closed",
      "M-40 0h18m2 0h40M0 -5v-15m-12 0h24",
      pair,
      circle(-20, 0, 3) + circle(20, 0, 3),
    ],
    [
      "PUSHNO",
      "Pushbutton · normally open",
      "M-40 0h18m44 0h18M-19 -8h38m-19 0v-14m-12 0h24",
      pair,
      circle(-20, 0, 3) + circle(20, 0, 3),
    ],
    [
      "PUSHNC",
      "Pushbutton · normally closed",
      "M-40 0H40M-18 -7H18M0 -7v-15m-12 0h24",
      pair,
      circle(-20, 0, 3) + circle(20, 0, 3),
    ],
    [
      "SPDT",
      "SPDT changeover",
      "M-40 0h19L19 -20m4 0h17M23 20h17",
      spdt,
      circle(-20, 0, 3) + circle(20, -20, 3) + circle(20, 20, 3),
    ],
    [
      "DPST",
      "DPST ganged switch",
      contact + "M-40 20h19l35 -18M20 20h20M-7 -26v12m0 8v12",
      dpst,
      "",
      [-46, -35, 92, 65],
    ],
    [
      "RELAY",
      "Relay · SPDT",
      "M-40 -20H-24V12H-8V-20H0M-32 25h10l36 -18M23 7h17M23 40h17",
      { a: [-40, -20], b: [0, -20], com: [-32, 25], nc: [40, 7], no: [40, 40] },
      circle(20, 7, 3) + circle(20, 40, 3),
      [-48, -30, 96, 79],
    ],
    ["BREAKER", "Circuit breaker", contact + "M-12 12l12 9 12 -9M0 21V5"],
    ["FUSEIEC", "Fuse · IEC", "M-40 0H40M-26 -10H26V10H-26Z"],
    ["FUSEUS", "Fuse · alternate", "M-40 0h18q11 -21 22 0t22 0H40"],
    [
      "LAMP",
      "Incandescent lamp",
      "M-40 0h20m40 0h20M-14 -14l28 28m0 -28l-28 28",
      pair,
      circle(0, 0, 20),
    ],
    [
      "MOTOR",
      "DC motor",
      "M-40 0h17m46 0h17",
      pair,
      circle(0, 0, 23) + mark("M"),
    ],
    [
      "SPEAKER",
      "Loudspeaker",
      "M-40 0h25m-3 -13h11L19 -24V24L-7 13h-11ZM-7 13v13h47v-26M25 -12q14 12 0 24",
    ],
    [
      "BUZZER",
      "Piezo buzzer",
      "M-40 0h22m36 0h22M-18 -7h36M-18 7h36M-13 -21q13 -12 26 0",
    ],
    ["HEATER", "Heating element", zigzag + "M-28 20h56M-20 28h40"],
    ["SOLENOID", "Solenoid coil", coils + "M-20 13h34l-7 -5m7 5l-7 5"],
  ]);
  add("Probes, RF & connectors", [
    ["TP", "Test point", "M0 0v-9", ground, circle(0, -14, 5)],
    [
      "ANT",
      "Antenna",
      "M0 0V-42m-17 0L0 -21l17 -21",
      ground,
      "",
      [-23, -49, 46, 54],
    ],
    [
      "COAX",
      "Coax connector",
      "M-40 0h40M0 12v28",
      { sig: [-40, 0], shield: [0, 40] },
      circle(0, 0, 12) + circle(0, 0, 3, "currentColor"),
    ],
    [
      "JACK",
      "Mono jack",
      "M-40 -20h36l9 9M-40 20h27m0 -11v22H6V9Z",
      { tip: [-40, -20], sleeve: [-40, 20] },
    ],
    [
      "MIC",
      "Microphone",
      "M-40 0h19m42 0h19M-11 -15v30m7 -23v16",
      pair,
      circle(0, 0, 21),
    ],
    [
      "LSCOPE",
      "Oscilloscope input",
      "M-40 0h15m50 0h15M-15 0q7 -16 15 0t15 0M-25 -20h50v40h-50Z",
    ],
    ["NETTAG", "Net marker", "M0 0h13l9 -9-9 -9H0Z", ground],
    [
      "DELTA",
      "Delta load · three phase",
      "M0 -40v13L27 20h13m-13 0h-54h-13m13 0L0 -27",
      { u: [0, -40], v: [40, 20], w: [-40, 20] },
    ],
    [
      "WYE",
      "Wye load · three phase",
      "M0 -40V28M0 0L-28 20H-40M0 0L28 20H40M0 28v12",
      { u: [0, -40], v: [40, 20], w: [-40, 20], n: [0, 40] },
    ],
  ]);
  const gatePins = { a: [-40, -12], b: [-40, 12], y: [40, 0] };
  const and = "M-40 -12H-24M-40 12H-24M-24 -22H0a22 22 0 0 1 0 44h-24ZM22 0H40";
  const or =
    "M-40 -12h19m-19 24h19M-26 -22Q8 -24 27 0Q8 24 -26 22Q-12 0 -26 -22ZM27 0h13";
  const logic = (type, name, normal, glyph, inversion = false) => [
    type,
    name,
    (tech) =>
      tech
        ? path(
            `M-40 -12h15m-15 24h15M-25 -22H25V22H-25ZM${inversion ? 31 : 25} 0H40`,
          ) +
          mark(glyph) +
          (inversion ? circle(28, 0, 3, "white") : "")
        : path(normal) +
          (inversion ? circle(type === "NAND" ? 25 : 30, 0, 3, "white") : ""),
    gatePins,
  ];
  add("Logic gates", [
    logic("AND", "AND gate", and, "&"),
    logic("NAND", "NAND gate", and.replace("22 0H40", "28 0H40"), "&", true),
    logic("OR", "OR gate", or, "≥1"),
    logic("NOR", "NOR gate", or.replace("27 0h13", "33 0h7"), "≥1", true),
    logic("XOR", "XOR gate", or + "M-34 -21Q-17 0 -34 21", "=1"),
    logic(
      "XNOR",
      "XNOR gate",
      or.replace("27 0h13", "33 0h7") + "M-34 -21Q-17 0 -34 21",
      "=1",
      true,
    ),
    [
      "BUF",
      "Buffer",
      "M-40 0h16V-21L23 0l-47 21V0m47 0h17",
      { a: [-40, 0], y: [40, 0] },
    ],
    [
      "INV",
      "NOT · inverter",
      "M-40 0h16V-21L23 0l-47 21V0m54 0h10",
      { a: [-40, 0], y: [40, 0] },
      circle(26.5, 0, 3.5, "white"),
    ],
  ]);
  for (const [type, name, count] of [
    ["HDR2", "Header · 2 pin", 2],
    ["HDR3", "Header · 3 pin", 3],
    ["HDR4", "Header · 4 pin", 4],
    ["HDR6", "Header · 6 pin", 6],
    ["TERM2", "Screw terminal · 2 pin", 2],
    ["TERM3", "Screw terminal · 3 pin", 3],
  ]) {
    const coords = Array.from({ length: count }, (_, i) => [
        i + 1,
        [-40, 20 * (i - (count - 1) / 2)],
      ]),
      height = count * 20;
    register({
      type,
      name,
      group: "Probes, RF & connectors",
      pins: Object.fromEntries(coords),
      bounds: [-46, -height / 2 - 5, 92, height + 10],
      draw: () =>
        path(`M-22 ${-height / 2}h48v${height}h-48Z`) +
        coords
          .map(
            ([id, [x, y]]) =>
              path(`M${x} ${y}H-5`) +
              circle(0, y, 5) +
              `<text x="12" y="${y + 3}" font-size="8" fill="currentColor" stroke="none">${id}</text>`,
          )
          .join(""),
    });
  }
  add("Regulators", [
    [
      "L7805",
      "L7805 · TO-220",
      "M-40 0H-26V-20H26V20H-26V0M26 0H40M0 20V40",
      { 1: [-40, 0], 2: [0, 40], 3: [40, 0] },
      mark("7805"),
      null,
      "5V linear regulator",
    ],
    [
      "LM317",
      "LM317 · TO-220",
      "M-40 0H-26V-20H26V20H-26V0M26 0H40M0 20V40",
      { 1: [0, 40], 2: [40, 0], 3: [-40, 0] },
      mark("317"),
      null,
      "adjustable linear regulator",
    ],
  ]);
  add("Optoelectronics", [
    ["LEDIR", "Infrared LED", diode + arrow, pair, mark("IR", 31)],
    ["LASER", "Laser diode", diode + arrow + "M-23 23h46", pair],
    [
      "RGBLED",
      "RGB LED · common cathode",
      "M-40 -20H-10M-40 0H-10M-40 20H-10M-10 -25v50m0 -45l20 8-20 8m0 -4l20 8-20 8m0 -4l20 8-20 8M10 -20v40m0 -20h30",
      { r: [-40, -20], g: [-40, 0], b: [-40, 20], k: [40, 0] },
    ],
  ]);
}
module.exports = { installCatalog };
