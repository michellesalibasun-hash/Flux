const { installCatalog } = require("./catalog");
const { installHardware } = require("./hardware");
const { path, circle } = require("./svg");
const groups = {
  Passive: ["R", "C", "L", "POT", "CP", "CRY"],
  Sources: ["V", "AC", "I", "BAT", "GND", "VCC"],
  Meters: ["AM", "VM", "WM"],
  Semiconductors: ["D", "LED", "ZD", "OP", "NPN", "PNP"],
  Connections: ["IN", "OUT", "NODE", "SW", "FUSE", "TEXT"],
};
const names = {
  AM: "Ammeter",
  VM: "Voltmeter",
  WM: "Wattmeter",
  R: "Resistor",
  C: "Capacitor",
  L: "Inductor",
  POT: "Variable R",
  CP: "Polarized",
  CRY: "Crystal",
  V: "DC voltage",
  AC: "AC voltage",
  I: "Current",
  BAT: "Battery",
  GND: "Ground",
  VCC: "Supply",
  D: "Diode",
  LED: "LED",
  ZD: "Zener",
  OP: "Op-amp",
  NPN: "NPN",
  PNP: "PNP",
  IN: "Input",
  OUT: "Output",
  NODE: "Junction",
  SW: "Switch",
  FUSE: "Fuse",
  TEXT: "Label",
};
// Extension point for new parts. Keep the built-in type IDs stable.
const custom = new Map();
function register({
  type,
  name,
  group,
  pins,
  draw,
  bounds,
  aliases = "",
  captions = {},
  links = [],
  underlay = false,
}) {
  if (
    !/^[A-Z][A-Z0-9]*$/.test(type) ||
    Object.hasOwn(names, type) ||
    ["BOX", "OVAL", "NOTE", "HIGHLIGHT"].includes(type)
  )
    throw Error("Invalid or reserved component type " + type);
  if (
    !name ||
    !group ||
    typeof draw !== "function" ||
    !pins ||
    Object.keys(pins).some(
      (key) =>
        !/^[a-zA-Z0-9]+$/.test(key) ||
        (key === "p" && Object.keys(pins).length > 1),
    ) ||
    (bounds &&
      (bounds.length !== 4 ||
        !bounds.every(Number.isFinite) ||
        bounds[2] <= 0 ||
        bounds[3] <= 0)) ||
    links.some((group) => group.some((pin) => !Object.hasOwn(pins, pin))) ||
    Object.values(pins).some(
      (pt) =>
        !Array.isArray(pt) || pt.length !== 2 || !pt.every(Number.isFinite),
    )
  )
    throw Error("Invalid component definition " + type);
  if (!Object.hasOwn(groups, group))
    Object.defineProperty(groups, group, { value: [], enumerable: true });
  groups[group].push(type);
  names[type] = name;
  custom.set(type, { pins, draw, bounds, aliases, captions, links, underlay });
}
function pins(t) {
  if (custom.has(t)) return custom.get(t).pins;
  switch (t) {
    case "WM":
      return { 1: [-40, 0], 2: [40, 0], 3: [0, -40], 4: [0, 40] };
    case "OP":
      return { neg: [-80, -40], pos: [-80, 40], out: [80, 0] };
    case "NPN":
    case "PNP":
      return { b: [-40, 0], c: [20, -40], e: [20, 40] };
    case "TEXT":
      return {};
    case "GND":
    case "IN":
    case "OUT":
    case "NODE":
    case "VCC":
      return { p: [0, 0] };
    default:
      return { 1: [-40, 0], 2: [40, 0] };
  }
}
function symbol(t, tech = false, rotation = 0, practical = false) {
  if (custom.has(t)) return custom.get(t).draw(tech, rotation, practical);
  if (["AM", "VM", "WM"].includes(t)) {
    const leads = t === "WM" ? "M-40 0H40 M0 -40V40" : "M-40 0H40";
    return (
      path(leads) +
      circle(0, 0, 24) +
      `<text transform="rotate(${-rotation})" y="8" text-anchor="middle" stroke="none" fill="currentColor" font-family="${tech ? "Arial, sans-serif" : "Times New Roman, serif"}" font-size="24">${t[0]}</text>`
    );
  }
  const resistor = tech
    ? "M-40 0H-27V-10H27V10H-27V0M27 0H40"
    : "M-40 0H-30l5 -11 10 22 10 -22 10 22 10 -22 10 22 5 -11H40";
  const diode = "M-40 0H-14V-16L14 0 -14 16V0M14 -16V16M14 0H40";
  if (["AC", "V", "I"].includes(t))
    return (
      path("M-40 0H40") +
      circle(0, 0, 24) +
      path(
        {
          AC: "M-16 0q8 -20 16 0t16 0",
          V: "M-16 0h11m-5.5 -5.5v11M11 -5v10",
          I: "M-14 0H14L5 -6M14 0L5 6",
        }[t],
      )
    );
  if (["IN", "OUT"].includes(t)) return circle(0, 0, 5);
  if (t === "NODE") return circle(0, 0, 4, "currentColor");
  if (t === "OP")
    return (
      '<path d="M-80 -80L80 0 -80 80Z" fill="white"/>' +
      path("M-66 -40h16M-66 40h16m-8 -8v16")
    );
  if (t === "NPN" || t === "PNP")
    return (
      path("M-40 0H-10M-10 -25V25M-10 -10L20 -30V-40M-10 10L20 30V40") +
      `<path fill="currentColor" d="${t === "NPN" ? "M16 27L3 25 9 16Z" : "M-6 13L7 15 1 24Z"}"/>`
    );
  return (
    path(
      {
        R: resistor,
        POT: resistor + "M-22 26L21 -26H9M21 -26L22 -14",
        C: "M-40 0H-6M-6 -21V21M6 -21V21M6 0H40",
        CP: "M-40 0H-6M-6 -21V21M12 -21Q0 0 12 21M6 0H40M-26 -15h12m-6 -6v12",
        L: "M-40 0H-32" + "a8 13 0 0 1 16 0".repeat(4) + "H40",
        CRY: "M-40 0H-16M-16 -20V20M-9 -16H9V16H-9ZM16 -20V20M16 0H40",
        BAT: "M-40 0H-15M-15 -22V22M-5 -11V11M5 -22V22M15 -11V11M15 0H40",
        GND: "M0 0V10M-20 10H20M-13 18H13M-6 26H6",
        VCC: "M0 0V-20M-17 -20H17",
        D: diode,
        ZD: diode + "M14 -16h-7M14 16h7",
        LED: diode + "M-9 -21l13 -13v8M4 -34h-8M6 -21l13 -13v8M19 -34h-8",
        SW: "M-40 0H-20L17 -21M20 0H40",
        FUSE: "M-40 0H40M-26 -10H26V10H-26Z",
        TEXT: "M-15 -20H15M0 -20V20M-8 20H8",
      }[t],
    ) + (t === "SW" ? circle(-20, 0, 3) + circle(20, 0, 3) : "")
  );
}

// Separate current and voltage windings of an electrodynamic wattmeter.
register({
  type: "WMC",
  name: "Coil wattmeter",
  group: "Meters",
  pins: { 1: [-40, -20], 2: [40, -20], 3: [-40, 20], 4: [40, 20] },
  draw(tech, rotation) {
    const winding = (y) =>
      path(`M-40 ${y}H-24${`a6 9 0 0 ${y < 0 ? 1 : 0} 12 0`.repeat(4)}H40`);
    return (
      winding(-20) +
      winding(20) +
      `<text transform="rotate(${-rotation})" y="4.5" text-anchor="middle" stroke="none" fill="currentColor" font-family="${tech ? "Arial, sans-serif" : "Times New Roman, serif"}" font-size="14">W</text>`
    );
  },
});

installCatalog(register);
installHardware(register);
function details(t) {
  const {
    bounds,
    aliases = "",
    captions = {},
    links = [],
    underlay = false,
  } = custom.get(t) ?? {};
  const regions = {
    OP: [-86, -86, 172, 172],
    WM: [-44, -44, 88, 88],
    WMC: [-46, -37, 92, 74],
    LED: [-45, -39, 90, 60],
    GND: [-24, -5, 48, 36],
    VCC: [-25, -28, 50, 37],
    IN: [-15, -15, 30, 30],
    OUT: [-15, -15, 30, 30],
    NODE: [-15, -15, 30, 30],
  };
  return {
    bounds: bounds ?? regions[t] ?? [-46, -45, 92, 90],
    aliases,
    captions,
    links,
    underlay,
  };
}
function partCatalog() {
  return Object.entries(groups).flatMap(([group, types]) =>
    types.map((type) => {
      const { bounds, aliases, captions, links } = details(type);
      return {
        type,
        name: names[type],
        group,
        aliases,
        bounds,
        pins: Object.entries(pins(type)).map(([key, [x, y]]) => ({
          key,
          x,
          y,
          ...(captions[key] ? { name: captions[key] } : {}),
        })),
        links,
      };
    }),
  );
}
module.exports = {
  groups,
  names,
  pins,
  symbol,
  register,
  details,
  partCatalog,
};
