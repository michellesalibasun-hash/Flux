const { path, circle, esc } = require("./svg");
const text = (
  value,
  x,
  y,
  size = 9,
  fill = "currentColor",
  anchor = "middle",
) =>
  `<text x="${x}" y="${y}" fill="${fill}" stroke="none" font-family="Arial,sans-serif" font-size="${size}" text-anchor="${anchor}">${esc(String(value))}</text>`;
const rect = (x, y, w, h, fill, stroke = "currentColor", rx = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;

// Numbering is top view, counterclockwise from the pin-1 notch.
function dip(
  type,
  name,
  pinNames,
  group = "ICs · analog & power",
  aliases = "",
) {
  const half = pinNames.length / 2,
    h = 20 * half + 20,
    w = 132;
  const pins = {},
    captions = {};
  pinNames.forEach((name, i) => {
    pins[i + 1] = [
      i < half ? -w / 2 - 18 : w / 2 + 18,
      20 * ((i < half ? i : 2 * half - 1 - i) - (half - 1) / 2),
    ];
    captions[i + 1] = name;
  });
  return {
    type,
    name,
    group,
    pins,
    captions,
    aliases: `dip package ${aliases}`,
    bounds: [-w / 2 - 24, -h / 2 - 6, w + 48, h + 12],
    draw(tech, rotation, practical) {
      const color = practical ? "#edf1ee" : "currentColor";
      return (
        rect(-w / 2, -h / 2, w, h, practical ? "#26343c" : "white") +
        path(`M-11 ${-h / 2}a11 10 0 0 0 22 0`) +
        circle(-w / 2 + 9, -h / 2 + 9, 3, color) +
        text(name.split(" · ")[0], 0, 5, 11, color) +
        Object.entries(pins)
          .map(([id, [x, y]]) => {
            const left = x < 0,
              edge = left ? -w / 2 : w / 2;
            return (
              path(`M${x} ${y}H${edge}`) +
              (practical
                ? rect(left ? x : edge, y - 3, 18, 6, "#a8b7b6", "none", 1)
                : "") +
              text(id, x + (left ? 7 : -7), y - 3, 7) +
              text(
                captions[id],
                edge + (left ? 5 : -5),
                y + 3,
                8,
                color,
                left ? "start" : "end",
              )
            );
          })
          .join("")
      );
    },
  };
}
function moduleBoard(type, name, left, right, detail, aliases) {
  const w = detail === "UNO" ? 220 : 152,
    h = Math.max(left.length, right.length) * 20 + 30;
  const pins = {};
  for (const [side, list] of [
    [-1, left],
    [1, right],
  ])
    list.forEach(
      (id, i) =>
        (pins[id] = [side * (w / 2 - 13), (i - (list.length - 1) / 2) * 20]),
    );
  return {
    type,
    name,
    group: "Arduino & modules",
    pins,
    aliases,
    links:
      detail === "UNO"
        ? [
            ["GND1", "GND2", "GND3"],
            ["A4", "SDA"],
            ["A5", "SCL"],
          ]
        : detail === "NANO"
          ? [
              ["GND1", "GND2"],
              ["RESET1", "RESET2"],
            ]
          : [],
    bounds: [-w / 2 - 5, -h / 2 - 6, w + 10, h + 12],
    draw(tech, rotation, practical) {
      const ink = practical ? "#e4f6ed" : "currentColor";
      return (
        rect(
          -w / 2,
          -h / 2,
          w,
          h,
          practical ? "#17615a" : "white",
          practical ? "#123f3c" : "currentColor",
          9,
        ) +
        (practical && detail === "DISPLAY"
          ? rect(-38, -24, 76, 43, "#101c24", "#acc7c5", 4) +
            rect(-31, -17, 62, 29, "#12364b", "none", 2) +
            text("OLED", 0, 2, 10, "#a8e8f3")
          : practical
            ? rect(-18, -h / 2 + 3, 36, 23, "#aebfc2", "#788d8d", 3) +
              rect(-19, -38, 38, 72, "#22353a", "none", 4) +
              rect(-11, 46, 22, 10, "#d1ba7d", "none", 2)
            : "") +
        text(name.split(" · ")[0], 0, h / 2 - 13, 11, ink) +
        Object.entries(pins)
          .map(([id, [x, y]]) => {
            const left = x < 0;
            return (
              `<circle cx="${x}" cy="${y}" r="4" stroke="${practical ? "#a3c6b8" : "currentColor"}" fill="${practical ? "#142e2d" : "white"}"/>` +
              text(
                id,
                x + (left ? 9 : -9),
                y + 3,
                8,
                ink,
                left ? "start" : "end",
              )
            );
          })
          .join("")
      );
    },
  };
}
function breadboard(type, name, columns) {
  const w = (columns - 1) * 20 + 44,
    h = 286,
    pins = {},
    groups = [];
  const xs = Array.from(
    { length: columns },
    (_, i) => (i - (columns - 1) / 2) * 20,
  );
  xs.forEach((x, i) => {
    const col = i + 1,
      upper = [],
      lower = [];
    for (const [r, y] of Object.entries({
      a: -100,
      b: -82,
      c: -64,
      d: -46,
      e: -28,
      f: 28,
      g: 46,
      h: 64,
      i: 82,
      j: 100,
    })) {
      const id = r + col;
      pins[id] = [x, y];
      (y < 0 ? upper : lower).push(id);
    }
    groups.push(upper, lower);
  });
  for (const [prefix, y] of Object.entries({
    tp: -130,
    tn: -116,
    bp: 116,
    bn: 130,
  })) {
    const rail = [];
    xs.forEach((x, i) => {
      if (columns > 20 && i === Math.floor(columns / 2)) return;
      const id = prefix + (i + 1);
      pins[id] = [x, y];
      rail.push(id);
    });
    if (columns > 20)
      groups.push(
        rail.slice(0, Math.floor(columns / 2)),
        rail.slice(Math.floor(columns / 2)),
      );
    else groups.push(rail);
  }
  return {
    type,
    name,
    group: "Breadboards",
    pins,
    links: groups,
    underlay: true,
    bounds: [-w / 2 - 4, -h / 2 - 4, w + 8, h + 8],
    aliases: "solderless protoboard bread board terminal strip power rails",
    draw(tech, rotation, practical) {
      const paper = practical ? "#fff8e9" : "#f8fafb",
        dark = practical ? "#555448" : "#607583";
      let svg =
        rect(
          -w / 2,
          -h / 2,
          w,
          h,
          paper,
          practical ? "#b5a68b" : "#a0adb5",
          9,
        ) +
        rect(
          -w / 2 + 6,
          -13,
          w - 12,
          26,
          practical ? "#e1d7bc" : "#e5e9ec",
          "none",
          4,
        );
      for (const ids of groups) {
        const [x, y] = pins[ids[0]],
          [ex, ey] = pins[ids.at(-1)];
        const ink =
          ids[0][1] === "p"
            ? "#bc5a48"
            : ids[0][1] === "n"
              ? "#48799f"
              : "#b0a896";
        svg += `<path d="M${x} ${y}L${ex} ${ey}" stroke="${ink}" stroke-opacity="${practical ? 0.4 : 0.25}" stroke-width="2"/>`;
      }
      for (const [x, y] of Object.values(pins))
        svg += `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1" fill="${dark}" stroke="none"/>`;
      for (const [i, x] of xs.entries())
        if (!i || (i + 1) % 5 === 0 || i === xs.length - 1)
          svg += text(i + 1, x, 4, 9, dark);
      for (const [id, [x, y]] of Object.entries(pins))
        if (/^[a-j]1$/.test(id)) svg += text(id[0], x - 12, y + 3, 8, dark);
      for (const [prefix, sign] of [
        ["tp", "+"],
        ["tn", "−"],
        ["bp", "+"],
        ["bn", "−"],
      ])
        svg += text(
          sign,
          xs[0] - 12,
          pins[prefix + 1][1] + 3,
          9,
          prefix.endsWith("p") ? "#a1392d" : "#376387",
        );
      return svg;
    },
  };
}
const quadGates = [
  "1A",
  "1B",
  "1Y",
  "2A",
  "2B",
  "2Y",
  "GND",
  "3Y",
  "3A",
  "3B",
  "4Y",
  "4A",
  "4B",
  "VCC",
];
function installHardware(register) {
  const { specs, captions } = require("./packages");
  for (const [type, [op]] of Object.entries(specs))
    register(
      dip(
        type,
        `74${type}${type === "LS112" ? "A" : ""} · ${op} logic`,
        captions(type),
        "Logic · TTL",
        "74LS DIP logic",
      ),
    );
  register({
    type: "AND3",
    name: "Three-input AND",
    group: "Logic gates",
    pins: { a: [-40, -16], b: [-40, 0], c: [-40, 16], y: [40, 0] },
    draw: (tech) =>
      path(
        "M-40 -16H-24M-40 0H-24M-40 16H-24M24 0H40" +
          (tech ? "M-24 -24H24V24H-24Z" : "M-24 -24H0a24 24 0 0 1 0 48H-24Z"),
      ) + (tech ? text("&", 0, 5, 16) : ""),
  });
  register({
    type: "JKFF",
    name: "JK flip-flop · falling edge",
    group: "Logic gates",
    pins: {
      j: [-50, -24],
      k: [-50, 24],
      clk: [-50, 0],
      pre: [0, -60],
      clr: [0, 60],
      q: [50, -24],
    },
    bounds: [-52, -62, 104, 124],
    draw: () =>
      rect(-34, -42, 68, 84, "white", "currentColor", 0) +
      path(
        "M-50 -24H-34M-50 24H-34M-50 0H-42M-34 -6L-25 0L-34 6M0 -60V-50M0 50V60M34 -24H50",
      ) +
      circle(-38, 0, 4) +
      circle(0, -46, 4) +
      circle(0, 46, 4) +
      text("J", -23, -20, 12) +
      text("K", -23, 28, 12) +
      text("Q", 23, -20, 12) +
      text("PRE", 0, -30) +
      text("CLR", 0, 38),
  });

  const logic = "ICs · digital";
  const analog = "ICs · analog & power";
  for (const [type, name, pins, group, aliases] of [
    ["DIP8", "DIP-8 · generic", Array(8).fill(""), "Packages"],
    ["DIP14", "DIP-14 · generic", Array(14).fill(""), "Packages"],
    ["DIP16", "DIP-16 · generic", Array(16).fill(""), "Packages"],
    ["DIP28", "DIP-28 · generic", Array(28).fill(""), "Packages"],
    [
      "NE555",
      "NE555 · timer",
      ["GND", "TRIG", "OUT", "RESET", "CTRL", "THR", "DISCH", "VCC"],
      analog,
      "LM555 555 timer",
    ],
    [
      "LM358",
      "LM358 · dual op-amp",
      ["OUT A", "−IN A", "+IN A", "V−", "+IN B", "−IN B", "OUT B", "V+"],
      analog,
    ],
    [
      "LM393",
      "LM393 · dual comparator",
      ["OUT A", "−IN A", "+IN A", "GND", "+IN B", "−IN B", "OUT B", "VCC"],
      analog,
    ],
    [
      "TL072",
      "TL072 · dual JFET op-amp",
      ["OUT A", "−IN A", "+IN A", "V−", "+IN B", "−IN B", "OUT B", "V+"],
      analog,
    ],
    [
      "LM741",
      "LM741 · op-amp",
      ["OFFSET", "−IN", "+IN", "V−", "OFFSET", "OUT", "V+", "NC"],
      analog,
      "uA741",
    ],
    [
      "LM386",
      "LM386 · audio amplifier",
      ["GAIN", "−IN", "+IN", "GND", "OUT", "VS", "BYPASS", "GAIN"],
      analog,
    ],
    [
      "OPTO817",
      "PC817 · optocoupler",
      ["A", "K", "E", "C"],
      analog,
      "EL817 isolation",
    ],
    [
      "ULN2003",
      "ULN2003A · Darlington array",
      [
        "IN1",
        "IN2",
        "IN3",
        "IN4",
        "IN5",
        "IN6",
        "IN7",
        "GND",
        "COM",
        "OUT7",
        "OUT6",
        "OUT5",
        "OUT4",
        "OUT3",
        "OUT2",
        "OUT1",
      ],
      analog,
    ],
    [
      "L293D",
      "L293D · motor driver",
      [
        "EN12",
        "IN1",
        "OUT1",
        "GND",
        "GND",
        "OUT2",
        "IN2",
        "VS",
        "EN34",
        "IN3",
        "OUT3",
        "GND",
        "GND",
        "OUT4",
        "IN4",
        "VCC",
      ],
      analog,
    ],
    [
      "MCP3008",
      "MCP3008 · SPI ADC",
      [
        "CH0",
        "CH1",
        "CH2",
        "CH3",
        "CH4",
        "CH5",
        "CH6",
        "CH7",
        "DGND",
        "CS",
        "DIN",
        "DOUT",
        "CLK",
        "AGND",
        "VREF",
        "VDD",
      ],
      analog,
    ],
    ["HC00", "74HC00 · quad NAND", quadGates, logic, "7400 74LS00"],
    ["HC08", "74HC08 · quad AND", quadGates, logic, "7408"],
    ["HC32", "74HC32 · quad OR", quadGates, logic, "7432"],
    ["HC86", "74HC86 · quad XOR", quadGates, logic, "7486"],
    [
      "HC04",
      "74HC04 · hex inverter",
      [
        "1A",
        "1Y",
        "2A",
        "2Y",
        "3A",
        "3Y",
        "GND",
        "4Y",
        "4A",
        "5Y",
        "5A",
        "6Y",
        "6A",
        "VCC",
      ],
      logic,
      "7404 NOT",
    ],
    [
      "HC14",
      "74HC14 · Schmitt inverter",
      [
        "1A",
        "1Y",
        "2A",
        "2Y",
        "3A",
        "3Y",
        "GND",
        "4Y",
        "4A",
        "5Y",
        "5A",
        "6Y",
        "6A",
        "VCC",
      ],
      logic,
    ],
    [
      "HC74",
      "74HC74 · dual D flip-flop",
      [
        "1CLR",
        "1D",
        "1CLK",
        "1PRE",
        "1Q",
        "1/Q",
        "GND",
        "2/Q",
        "2Q",
        "2PRE",
        "2CLK",
        "2D",
        "2CLR",
        "VCC",
      ],
      logic,
    ],
    [
      "HC595",
      "74HC595 · shift register",
      [
        "QB",
        "QC",
        "QD",
        "QE",
        "QF",
        "QG",
        "QH",
        "GND",
        "QH′",
        "SRCLR",
        "SRCLK",
        "RCLK",
        "OE",
        "SER",
        "QA",
        "VCC",
      ],
      logic,
    ],
    [
      "HC138",
      "74HC138 · 3-to-8 decoder",
      [
        "A",
        "B",
        "C",
        "G2A",
        "G2B",
        "G1",
        "Y7",
        "GND",
        "Y6",
        "Y5",
        "Y4",
        "Y3",
        "Y2",
        "Y1",
        "Y0",
        "VCC",
      ],
      logic,
    ],
    [
      "CD4017",
      "CD4017 · decade counter",
      [
        "Q5",
        "Q1",
        "Q0",
        "Q2",
        "Q6",
        "Q7",
        "Q3",
        "VSS",
        "Q8",
        "Q4",
        "Q9",
        "CARRY",
        "INH",
        "CLK",
        "RESET",
        "VDD",
      ],
      logic,
    ],
    [
      "CD4066",
      "CD4066 · analog switches",
      [
        "1A",
        "1B",
        "2B",
        "2A",
        "2CTL",
        "3CTL",
        "VSS",
        "3A",
        "3B",
        "4B",
        "4A",
        "4CTL",
        "1CTL",
        "VDD",
      ],
      logic,
    ],
    [
      "ATMEGA328P",
      "ATmega328P · DIP-28 MCU",
      [
        "RESET",
        "PD0",
        "PD1",
        "PD2",
        "PD3",
        "PD4",
        "VCC",
        "GND",
        "PB6",
        "PB7",
        "PD5",
        "PD6",
        "PD7",
        "PB0",
        "PB1",
        "PB2",
        "PB3",
        "PB4",
        "PB5",
        "AVCC",
        "AREF",
        "GND",
        "PC0",
        "PC1",
        "PC2",
        "PC3",
        "PC4",
        "PC5",
      ],
      logic,
      "arduino uno AVR microcontroller",
    ],
    [
      "ATTINY85",
      "ATtiny85 · DIP-8 MCU",
      ["PB5/RST", "PB3", "PB4", "GND", "PB0", "PB1", "PB2", "VCC"],
      logic,
      "AVR microcontroller",
    ],
  ])
    register(dip(type, name, pins, group, aliases));
  register(
    moduleBoard(
      "UNO",
      "Arduino Uno · R3",
      [
        "IOREF",
        "RESET",
        "V3V3",
        "V5",
        "GND1",
        "GND2",
        "VIN",
        "A0",
        "A1",
        "A2",
        "A3",
        "A4",
        "A5",
      ],
      [
        "SCL",
        "SDA",
        "AREF",
        "GND3",
        ...Array.from({ length: 14 }, (_, i) => "D" + (13 - i)),
      ],
      "UNO",
      "uno r3 atmega328 prototyping",
    ),
  );
  register(
    moduleBoard(
      "NANO",
      "Arduino Nano · classic",
      [
        "D1",
        "D0",
        "RESET1",
        "GND1",
        ...Array.from({ length: 10 }, (_, i) => "D" + (i + 2)),
        "D12",
      ],
      [
        "VIN",
        "GND2",
        "RESET2",
        "V5",
        "A7",
        "A6",
        "A5",
        "A4",
        "A3",
        "A2",
        "A1",
        "A0",
        "AREF",
        "V3V3",
        "D13",
      ],
      "NANO",
      "nano atmega328 prototyping",
    ),
  );
  register(
    moduleBoard(
      "HC05",
      "HC-05 · serial Bluetooth",
      ["EN", "VCC", "GND"],
      ["TXD", "RXD", "STATE"],
      "RF",
      "bluetooth uart module",
    ),
  );
  register(
    moduleBoard(
      "HCSR04",
      "HC-SR04 · ultrasonic module",
      ["VCC", "TRIG"],
      ["ECHO", "GND"],
      "SENSOR",
      "sonar distance sensor",
    ),
  );
  register(
    moduleBoard(
      "OLEDI2C",
      "OLED · I²C module",
      ["GND", "VCC"],
      ["SCL", "SDA"],
      "DISPLAY",
      "ssd1306 oled i2c display",
    ),
  );
  register(breadboard("BB15", "Breadboard · 15 columns", 15));
  register(breadboard("BB31", "Breadboard · 31 columns", 31));
}
module.exports = { installHardware };
