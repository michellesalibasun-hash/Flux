// Rails change ink, never connectivity. Keep original routes for detach/undo.
const { connectivity } = require("./diagrams");
const { componentPercent, wirePoints } = require("./geometry");
const { body, escape, segments, intersects, overlap } = require("./clearance");
const { isMark } = require("./annotations");
const { details } = require("./components");
const other = (k) => (k === "x" ? "y" : "x");
function signals(doc) {
  const index = new Map(),
    groups = new Map();
  for (const net of connectivity(doc).nets)
    for (const ref of net) index.set(ref, net);
  doc.wires.forEach((w, i) => {
    const net = index.get(w[0]);
    if (!groups.has(net)) groups.set(net, []);
    groups.get(net).push(i);
  });
  return [...groups.values()];
}
function groups(doc) {
  const list = [];
  for (const ids of signals(doc)) {
    const lanes = new Map();
    for (const i of ids) {
      const r = doc.wires[i][12];
      if (!r) continue;
      const key = r.axis + ":" + r.at;
      if (!lanes.has(key)) lanes.set(key, []);
      lanes.get(key).push(i);
    }
    list.push(...lanes.values());
  }
  return list;
}
const eligible = (w) => !w[2]?.cable && !w[3]?.length && (w[12] || w[11] !== 0);
function pinsFor(doc, ids) {
  const refs = new Map();
  for (const i of ids)
    for (const ref of doc.wires[i].slice(0, 2))
      if (!refs.has(ref)) refs.set(ref, i);
  return refs;
}
// Prefer the most populated input column, not the centre of the entire sheet.
function anchor(doc, ids, map, axis, side, approach) {
  const counts = new Map();
  for (const i of ids) {
    const n = map.get(doc.wires[i][1])[axis];
    counts.set(n, (counts.get(n) || 0) + 1);
  }
  let pos = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  const edge = axis === "x" ? (side < 0 ? "l" : "r") : side < 0 ? "t" : "b";
  const owners = new Set(
    ids
      .map((i) => doc.wires[i][1])
      .filter((ref) => map.get(ref)[axis] === pos)
      .map((ref) => ref.split(".")[0]),
  );
  for (const part of doc.parts)
    if (owners.has(part.id)) {
      const limit = body(part, componentPercent(doc))[edge];
      if (side * (limit - pos) > 0) pos = limit;
    }
  return Math.round(pos + side * approach);
}
function layout(doc, map) {
  const rows = [],
    dots = [],
    warnings = new Set();
  doc.wires.forEach((w, i) => {
    if (!w[12]) rows.push({ i });
  });
  if (rows.length === doc.wires.length) return { rows, dots, warnings };
  const boxes = doc.parts
    .filter((p) => !isMark(p.t) && p.t !== "TEXT" && !details(p.t).underlay)
    .map((p) => body(p, componentPercent(doc)));
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const lanes = rows.flatMap(({ i }) =>
    segments(wirePoints(doc.wires[i], map)),
  );
  const rails = groups(doc).map((ids) => {
    const i = ids[0],
      r = doc.wires[i][12],
      k = r.axis,
      t = other(k),
      at = r.at;
    const taps = [],
      pins = [...pinsFor(doc, ids)].map(([ref, index]) => {
        const p = map.get(ref),
          box = byId.get(ref.split(".")[0]);
        return { ref, index, p, box, start: escape(p, box, r.approach) };
      });
    return { i, r, k, t, at, pins, taps };
  });
  // Reserve other trunks before planning the individual branches. Route short,
  // direct taps first, so distant feedback has to go around the local fan-in.
  const jobs = rails
    .flatMap((rail) =>
      rail.pins.map((pin) => ({
        rail,
        pin,
        d: Math.abs(pin.p[rail.k] - rail.at),
      })),
    )
    .sort((a, b) => a.d - b.d);
  for (const { rail, pin } of jobs) {
    const { k, t, at, i, r } = rail,
      { p, start, box, index } = pin;
    const sign = Math.sign(start[k] - p[k]) || Math.sign(at - p[k]) || 1;
    const outward = start[t] !== p[t];
    let best = Infinity,
      points;
    function consider(line) {
      const path = line.filter(
        (a, j) => !j || a.x !== line[j - 1].x || a.y !== line[j - 1].y,
      );
      let cost = path.length * 9;
      for (const [j, { a, b }] of segments(path).entries()) {
        cost += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        if (cost >= best) return;
        for (const obstacle of boxes)
          if ((j || obstacle !== box) && intersects(a, b, obstacle, 5))
            cost += 1e6;
        if (cost >= best) return;
        for (const l of lanes) if (overlap(a, b, l.a, l.b, 7) > 0) cost += 1e5;
        if (
          a[k] === b[k] &&
          rails.some((q) => q.k === k && Math.abs(q.at - a[k]) < 7)
        )
          cost += 1e5;
        if (cost >= best) return;
      }
      if (cost < best) {
        best = cost;
        points = path;
      }
    }
    const tap =
      doc.wires[index][12].taps?.[doc.wires[index][0] === pin.ref ? 0 : 1];
    if (tap != null) {
      const lane =
        p[k] +
        sign * Math.min(Math.abs(start[k] - p[k]), Math.abs(p[k] - at) * 0.5);
      consider(
        outward
          ? [p, { [k]: p[k], [t]: tap }, { [k]: at, [t]: tap }]
          : [
              p,
              { [k]: lane, [t]: p[t] },
              { [k]: lane, [t]: tap },
              { [k]: at, [t]: tap },
            ],
      );
    } else {
      if (!outward && sign * (at - p[k]) >= 0)
        consider([p, { [k]: at, [t]: p[t] }]);
      if (outward) consider([p, start, { [k]: at, [t]: start[t] }]);
      if (best >= 1e5) {
        const route = doc.wires[index][2],
          preferred = route?.axis === t ? route.at * 20 : null;
        const levels = new Set();
        // Keep authored outside feedback channels when a pin faces away from the rail.
        if (preferred != null && !outward && sign * (at - p[k]) < 0) {
          for (let n = 0; n < 12 && best >= 1e5; n++) {
            const u = start[k] + sign * n * 20;
            consider([
              p,
              { [k]: u, [t]: p[t] },
              { [k]: u, [t]: preferred },
              { [k]: at, [t]: preferred },
            ]);
          }
        }
        for (let n = 1; n <= 12; n++)
          for (const dir of [-1, 1]) levels.add(start[t] + dir * n * 16);
        for (const b of boxes) {
          levels.add((t === "y" ? b.t : b.l) - 12);
          levels.add((t === "y" ? b.b : b.r) + 12);
        }
        const sorted = [...levels]
          .sort((a, b) => Math.abs(a - p[t]) - Math.abs(b - p[t]))
          .slice(0, 48);
        if (preferred != null) sorted.unshift(preferred);
        for (let n = 0; n < 6 && best >= 1e5; n++) {
          const u = start[k] + sign * [0, -10, 16, 32, 48, 64][n];
          for (const v of sorted) {
            if (outward && (v - start[t]) * (start[t] - p[t]) < 0) continue;
            if (!outward && v === p[t]) continue;
            const mid = { [k]: u, [t]: v };
            consider(
              outward
                ? [p, { [k]: p[k], [t]: v }, { [k]: at, [t]: v }]
                : [p, { [k]: u, [t]: p[t] }, mid, { [k]: at, [t]: v }],
            );
          }
          if (outward || best < 1e5) break;
        }
      }
    }
    if (!points) points = [p, { [k]: at, [t]: p[t] }];
    if (best >= 1e5) warnings.add(pin.ref);
    rail.taps.push(points.at(-1));
    lanes.push(...segments(points));
    if (points.length > 1)
      rows.push({ i: index, owner: i, points, ref: pin.ref });
  }
  for (const { i, r, t, taps } of rails) {
    taps.sort((a, b) => a[t] - b[t]);
    const a = taps[0],
      b = taps.at(-1);
    if (
      boxes.some((box) => intersects(a, b, box, 3)) ||
      lanes.some((l) => overlap(a, b, l.a, l.b, 6) > 0)
    )
      warnings.add(doc.wires[i][7] || doc.wires[i][0]);
    lanes.push({ a, b });
    rows.push({ i, owner: i, points: [a, b], trunk: true });
    const seen = new Set();
    for (const p of taps) {
      if (seen.has(p[t])) continue;
      seen.add(p[t]);
      if (
        (p[t] > a[t] && p[t] < b[t]) ||
        taps.filter((q) => q[t] === p[t]).length > 1
      )
        dots.push({ i, p, r: r.dot });
    }
  }
  return { rows, dots, warnings };
}
module.exports = { signals, groups, layout, eligible, anchor };
