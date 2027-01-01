const { routePoints } = require("./routes");
const { pins, details } = require("./components");
const { isMark } = require("./annotations");
// Absolute drawing units: standard part span and academic label font height.
const componentPercent = (d) => (d.components * d.span) / 80;
const labelPercent = (d) => (d.labels * d.font) / 27;
// Bake slider values into bases as one atomic edit.
function rebase(entries) {
  const changes = entries.flatMap(([obj, baseKey, slider, fallback]) => {
    const percent = obj[slider] ?? 100;
    if (percent === 100) return [];
    return [
      [obj, baseKey, slider, ((obj[baseKey] ?? fallback) * percent) / 100],
    ];
  });
  if (
    changes.some(([, , , v]) => !Number.isFinite(v) || v < 0.000001 || v > 1e7)
  )
    return false;
  for (const [obj, baseKey, slider, value] of changes) {
    obj[baseKey] = Number(value.toPrecision(14));
    obj[slider] = 100;
  }
  return true;
}
function normalise(d, only = null) {
  const entries = only
    ? []
    : [
        [d, "span", "components", 80],
        [d, "font", "labels", 27],
        [d, "wireFont", "wireLabelsSize", 11],
        [d, "jumpBase", "jumps", 8],
        [d, "lineBase", "lines", 1],
      ];
  for (const p of only ? [only] : d.parts) {
    entries.push([p, "span", "size", 80], [p, "strokeBase", "stroke", 1]);
  }
  if (!only)
    for (const wire of d.wires) {
      entries.push([wire, 5, 4, 1], [wire, 10, 8, 1]);
      for (const jump of wire[3] ?? []) entries.push([jump, "base", "size", 1]);
    }
  return rebase(entries);
}
function normaliseWire(wire) {
  return rebase([
    [wire, 5, 4, 1],
    [wire, 10, 8, 1],
  ]);
}
function normaliseJump(jump) {
  return rebase([[jump, "base", "size", 1]]);
}
function symbolScale(p, components) {
  return (
    (((p.t === "TEXT" ? 1 : components / 100) * (p.size ?? 100)) / 100) *
    ((p.span ?? 80) / 80)
  );
}
function terminals(p, components = 100) {
  if (isMark(p.t)) return [];
  const factor = symbolScale(p, components),
    dense = details(p.t).underlay;
  return Object.entries(pins(p.t)).map(([key, [x, y]]) => {
    for (let a = 0; a < p.rot; a += 90) [x, y] = [-y, x];
    return {
      ...(dense ? { dense: true } : {}),
      ref: key === "p" ? p.id : p.id + "." + key,
      x: p.x * 20 + x * factor,
      y: p.y * 20 + y * factor,
    };
  });
}
function wirePoints([a, b, r], map) {
  const u = map.get(a),
    v = map.get(b);
  if (r?.points) return routePoints(u, v, r.points, r.cable);
  const m = r ? r.at * 20 : v.x;
  const bends =
    r?.axis === "y"
      ? [
          { x: u.x, y: m },
          { x: v.x, y: m },
        ]
      : [
          { x: m, y: u.y },
          { x: m, y: v.y },
        ];
  return [u, ...bends, v].filter(
    (pt, i, list) => !i || pt.x !== list[i - 1].x || pt.y !== list[i - 1].y,
  );
}

module.exports = {
  componentPercent,
  labelPercent,
  normalise,
  normaliseWire,
  normaliseJump,
  symbolScale,
  terminals,
  wirePoints,
};
