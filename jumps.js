// Wire bridges are rendering details. They never add a pin or change a net.
const { wirePoints } = require("./geometry");

function jumpRadius(global = 100, local = 100, base = 8, localBase = 1) {
  return base * (global / 100) * localBase * (local / 100);
}
function sortJumps(jumps) {
  return [...new Map(jumps.map((jump) => [jump.t, jump])).values()].sort(
    (a, b) => a.t - b.t,
  );
}
function segments(points) {
  let length = 0;
  const list = points.slice(1).map((b, i) => {
    const a = points[i],
      axis = a.x === b.x ? "y" : "x",
      dir = Math.sign(b[axis] - a[axis]);
    const size = Math.abs(b[axis] - a[axis]);
    const seg = { a, axis, dir, size, start: length };
    length += size;
    return seg;
  });
  return { list, length };
}
function at(s, n) {
  return { ...s.a, [s.axis]: s.a[s.axis] + n * s.dir };
}
function along(s, p) {
  return (p[s.axis] - s.a[s.axis]) * s.dir;
}
function fits(s, n, radius) {
  const margin = radius + 3;
  return n >= margin && n <= s.size - margin;
}

// Snap to the closest eligible part of the selected wire, in millionths of path length.
function jumpAt(points, p, radius = jumpRadius()) {
  const { list, length } = segments(points);
  const inset = radius + 3.01;
  let best = null;
  for (const s of list) {
    if (s.size < 2 * inset) continue;
    const n = Math.max(inset, Math.min(s.size - inset, along(s, p)));
    const q = at(s, n),
      dist = Math.hypot(p.x - q.x, p.y - q.y);
    if (!best || dist < best.dist)
      best = { dist, t: Math.round(((s.start + n) * 1e6) / length) };
  }
  return best;
}
function layoutJumps(wires, pinMap, auto, global = 100, base = 8) {
  const plans = wires.map((w) => {
    const points = wirePoints(w, pinMap),
      track = segments(points);
    return {
      ...track,
      points,
      bridges: track.list.map(() => []),
      handles: [],
    };
  });
  const h = [],
    v = [];
  const overlaps = (bridges, n, radius) =>
    bridges.some((b) => Math.abs(b.n - n) < b.radius + radius + 2);
  plans.forEach((p, i) => {
    if (auto)
      p.list.forEach((s, j) => (s.axis === "x" ? h : v).push({ i, j, s, p }));
    for (const [k, { t, size, base: localBase }] of (
      wires[i][3] ?? []
    ).entries()) {
      const n = (p.length * t) / 1e6;
      const j = p.list.findIndex((s) => s.size && n <= s.start + s.size);
      if (j < 0) continue;
      const s = p.list[j],
        d = n - s.start,
        radius = jumpRadius(global, size, base, localBase);
      const visible = fits(s, d, radius) && !overlaps(p.bridges[j], d, radius);
      p.handles.push({ ...at(s, d), k, visible });
      if (visible) p.bridges[j].push({ n: d, radius });
    }
  });
  const pins = [...pinMap.values()],
    radius = jumpRadius(global, 100, base);
  for (const a of h)
    for (const b of v) {
      if (a.i === b.i) continue;
      const pt = { x: b.s.a.x, y: a.s.a.y };
      const da = along(a.s, pt),
        db = along(b.s, pt);
      if (!fits(a.s, da, radius) || !fits(b.s, db, radius)) continue;
      // A crossing near a pin should not be mistaken for an insulated crossing.
      if (pins.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < radius + 3))
        continue;
      if (
        overlaps(a.p.bridges[a.j], da, radius) ||
        overlaps(b.p.bridges[b.j], db, radius)
      )
        continue;
      a.p.bridges[a.j].push({ n: da, radius });
      a.p.handles.push({
        ...pt,
        t: Math.round(((a.s.start + da) * 1e6) / a.p.length),
        visible: true,
      });
    }
  return plans;
}
function jumpPath(plan) {
  const coord = (p) => `${p.x} ${p.y}`;
  let d = "M" + coord(plan.points[0]);
  plan.list.forEach((s, j) => {
    // Only the overpass detours. The wire underneath retains its original path.
    for (const { n, radius } of [...plan.bridges[j]].sort(
      (a, b) => a.n - b.n,
    )) {
      d += `L${coord(at(s, n - radius))}A${radius} ${radius} 0 0 ${s.dir > 0 ? 1 : 0} ${coord(at(s, n + radius))}`;
    }
    d += "L" + coord(at(s, s.size));
  });
  return d;
}
module.exports = { jumpAt, jumpRadius, layoutJumps, jumpPath, sortJumps };
