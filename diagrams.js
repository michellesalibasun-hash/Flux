const { details } = require("./components");
const { terminals, componentPercent } = require("./geometry");
const diagrams = [
  {
    name: "Arduino LED on a breadboard",
    view: "practical",
    description:
      "Uno D9 drives an LED through a 330 Ω resistor. Each connection is editable.",
    code: `title Arduino LED on breadboard
UNO Uno -19 0 0 Arduino Uno
BB15 Board 7 0 0 Breadboard
RIEC R1 2 -12 0 R_1 | 330 Ω
LED LED1 11 -12 0 LED
NODE returnBend 16 -16 0
wire Uno.D9 R1.1 @x=-11
wire R1.2 Board.a5
wire Board.b5 LED1.1 @y=-9
wire LED1.2 Board.a14
wire Board.b14 Board.tn14
wire Uno.GND3 returnBend @x=-12
wire returnBend Board.tn15 @x=16`,
  },
  {
    name: "74HC595 · Arduino wire-up",
    view: "practical",
    description:
      "Numbered, color-coded Arduino-to-IC wiring, with explicit editable lanes and supply connections.",
    code: `title Arduino to 74HC595
wireup on
wiring perpendicular
UNO Uno -14 0 0 Arduino Uno
HC595 U1 14 0 0 74HC595
wire Uno.D11 U1.14 @via=-104,-50;-104,-120;426,-120;426,-30 @color=blue
wire Uno.D13 U1.11 @via=-132,-90;-132,-160;470,-160;470,30 @color=teal
wire Uno.D10 U1.12 @via=-78,-30;-78,140;448,140;448,10 @color=purple
wire Uno.V5 U1.16 @via=-420,-60;-420,-200;496,-200;496,-70 @color=red
wire Uno.V5 U1.10 @via=-420,-60;-420,-228;522,-228;522,50 @color=red
wire Uno.GND3 U1.8 @via=-156,-110;-156,70 @color=black
wire Uno.GND3 U1.13 @via=-156,-110;-156,-180;402,-180;402,-10 @color=black`,
  },
  {
    name: "I²C OLED · Arduino wire-up",
    view: "practical",
    description:
      "Rounded jumpers with visible pin contacts. Check your module’s pin order, voltage, and I²C logic levels before building.",
    code: `title Arduino to I²C OLED
wire-style rounded
wireup on
UNO Uno -14 0 0 Arduino Uno
OLEDI2C Oled 12 0 0 I²C OLED
wire Uno.GND3 Oled.GND @cable=-154,-110;100,-10 @color=black
wire Uno.V3V3 Oled.VCC @cable=-415,-80;-415,227;105,227;105,10 @color=red
wire Uno.SCL Oled.SCL @cable=-137,-170;335,-170;335,-10 @color=blue
wire Uno.SDA Oled.SDA @cable=-144,-150;377,-150;377,10 @color=green`,
  },
  {
    name: "555 astable oscillator",
    view: "technical",
    description:
      "Timer in an 8-pin package with timing resistor and capacitor.",
    code: `title 555 astable oscillator
NE555 Timer 0 0 0 U_1
VCC v 0 -12 0 +5 V
GND g 0 12 0
RIEC R1 9 -7 90 R_1 | 10 kΩ
RIEC R2 9 -1 90 R_2 | 47 kΩ
CP C1 9 7 90 C_1 | 10 µF
C C2 -9 7 90 C_2 | 10 nF
NODE mix 9 3 0
OUT out -11 0 0 Clock
wire v Timer.8
wire v Timer.4 @x=-8
wire v R1.1
wire Timer.7 R1.2 R2.1
wire R2.2 mix C1.1
wire mix Timer.6
wire mix Timer.2 @y=4
wire Timer.5 C2.1 @y=5
wire Timer.1 g @x=-6
wire C1.2 g C2.2
wire Timer.3 out`,
  },
  {
    name: "Bridge rectifier",
    view: "academic",
    description: "Four diodes, AC input, and a smoothing capacitor.",
    code: `title Full-wave bridge rectifier
AC AC1 -12 0 90 V_{AC}
D D1 -4 -4 0 D_1
D D2 -4 4 180 D_2
D D3 4 -4 180 D_3
D D4 4 4 0 D_4
NODE pos 0 -4 0 +
NODE neg 0 4 0 −
NODE a -8 0 0
NODE b 8 0 0
CP C1 14 0 90 C_1
R R1 19 0 90 R_L
wire AC1.1 a D1.1
wire a D2.2
wire AC1.2 b @y=9
wire b D3.1
wire b D4.2
wire D1.2 pos D3.2
wire D2.1 neg D4.1
wire pos C1.1 R1.1
wire neg C1.2 R1.2`,
  },
];

// Net export includes only explicit wires and declared fixed continuity, not component behaviour.
function connectivity(doc) {
  const parent = new Map(),
    connected = new Set();
  const root = (ref) => {
    let x = ref;
    while (parent.get(x) !== x) x = parent.get(x);
    while (parent.get(ref) !== x) {
      const next = parent.get(ref);
      parent.set(ref, x);
      ref = next;
    }
    return x;
  };
  const join = (a, b) => {
    parent.set(root(b), root(a));
    connected.add(a);
    connected.add(b);
  };
  const parts = [];
  for (const p of doc.parts) {
    const pins = terminals(p, componentPercent(doc));
    if (!pins.length) continue;
    const { captions, links } = details(p.t);
    for (const pin of pins) parent.set(pin.ref, pin.ref);
    for (const [first, ...rest] of links)
      for (const pin of rest) join(`${p.id}.${first}`, `${p.id}.${pin}`);
    parts.push({
      id: p.id,
      type: p.t,
      label: p.label,
      value: p.value,
      pins: pins.map(({ ref, x, y }) => ({
        ref,
        x,
        y,
        ...(captions[ref.split(".")[1]]
          ? { name: captions[ref.split(".")[1]] }
          : {}),
      })),
    });
  }
  for (const [a, b] of doc.wires) join(a, b);
  const nets = new Map();
  for (const ref of connected) {
    const id = root(ref);
    if (!nets.has(id)) nets.set(id, []);
    nets.get(id).push(ref);
  }
  return {
    format: "flux-connectivity-v2",
    title: doc.title,
    coordinateUnits: "svg-world",
    parts,
    wires: doc.wires.map(([from, to]) => ({ from, to })),
    nets: [...nets.values()]
      .map((refs) => refs.sort())
      .sort((a, b) => a[0].localeCompare(b[0])),
  };
}
module.exports = { diagrams, connectivity };
