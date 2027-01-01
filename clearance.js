const { details } = require("./components");
const { isMark } = require("./annotations");
const {
  terminals,
  componentPercent,
  symbolScale,
  wirePoints,
} = require("./geometry");
const { waypoint, LIMIT } = require("./routes");

// Expand rotated component bounds in world units. Board sockets are intentionally
// routable; only the first/last segment may escape an endpoint's own body.
function body(p, scale) {
  const [x, y, w, h] = p.t === "NODE" ? [-3, -3, 6, 6] : details(p.t).bounds,
    k = symbolScale(p, scale);
  let u = x + w / 2,
    v = y + h / 2;
  for (let r = 0; r < p.rot; r += 90) [u, v] = [-v, u];
  const cx = p.x * 20 + u * k,
    cy = p.y * 20 + v * k,
    dx = ((p.rot % 180 ? h : w) * k) / 2,
    dy = ((p.rot % 180 ? w : h) * k) / 2;
  return { id: p.id, cx, cy, l: cx - dx, r: cx + dx, t: cy - dy, b: cy + dy };
}
function segments(line) {
  return line.slice(1).map((b, i) => ({ a: line[i], b }));
}
function intersects(a, b, box, gap) {
  if (a.x === b.x || a.y === b.y)
    return (
      Math.min(a.x, b.x) < box.r + gap &&
      Math.max(a.x, b.x) > box.l - gap &&
      Math.min(a.y, b.y) < box.b + gap &&
      Math.max(a.y, b.y) > box.t - gap
    );
  let lo = 0,
    hi = 1;
  for (const [key, min, max] of [
    ["x", box.l - gap, box.r + gap],
    ["y", box.t - gap, box.b + gap],
  ]) {
    const d = b[key] - a[key];
    if (!d) {
      if (a[key] <= min || a[key] >= max) return false;
      continue;
    }
    const p = (min - a[key]) / d,
      q = (max - a[key]) / d;
    lo = Math.max(lo, Math.min(p, q));
    hi = Math.min(hi, Math.max(p, q));
  }
  return hi > lo;
}
// Project parallel runs onto one another. Perpendicular crossings are legal.
function overlap(a, b, c, d, gap) {
  if (a.x === b.x || a.y === b.y) {
    const vertical = a.x === b.x;
    if (vertical ? c.x !== d.x : c.y !== d.y) return 0;
    const dist = Math.abs(vertical ? a.x - c.x : a.y - c.y);
    if (dist >= gap - 0.001) return 0;
    const k = vertical ? "y" : "x";
    return (
      Math.max(
        0,
        Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])) -
          Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])),
      ) *
      (1 - dist / gap)
    );
  }
  const x = b.x - a.x,
    y = b.y - a.y,
    len = Math.hypot(x, y);
  if (!len || Math.abs(x * (d.y - c.y) - y * (d.x - c.x)) > 1e-5) return 0;
  const dist = Math.abs(x * (c.y - a.y) - y * (c.x - a.x)) / len;
  if (dist >= gap - 0.001) return 0;
  const along = (p) => ((p.x - a.x) * x + (p.y - a.y) * y) / len;
  const u = along(c),
    v = along(d);
  return (
    Math.max(0, Math.min(len, Math.max(u, v)) - Math.max(0, Math.min(u, v))) *
    (1 - dist / gap)
  );
}
function escape(p, box, gap) {
  if (!box) return p;
  const dx = p.x - box.cx,
    dy = p.y - box.cy;
  if (!dx && !dy) return p;
  return Math.abs(dx) / (box.r - box.l) >= Math.abs(dy) / (box.b - box.t)
    ? { x: dx > 0 ? box.r + gap : box.l - gap, y: p.y }
    : { x: p.x, y: dy > 0 ? box.b + gap : box.t - gap };
}
function reroute(w, map, boxes, lanes, gap) {
  const first = map.get(w[0]),
    last = map.get(w[1]);
  const [from, to] = w
    .slice(0, 2)
    .map((ref) => boxes.find((b) => b.id === ref.split(".")[0]));
  const a = escape(first, from, gap),
    b = escape(last, to, gap);
  function score(line) {
    let hits = 0,
      shared = 0,
      length = 0;
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1],
        q = line[i];
      length += Math.hypot(p.x - q.x, p.y - q.y);
      for (const box of boxes) {
        if (
          box === from &&
          i === 1 &&
          (q.x - first.x) * (first.x - box.cx) +
            (q.y - first.y) * (first.y - box.cy) >=
            0
        )
          continue;
        if (
          box === to &&
          i === line.length - 1 &&
          (p.x - last.x) * (last.x - box.cx) +
            (p.y - last.y) * (last.y - box.cy) >=
            0
        )
          continue;
        if (intersects(p, q, box, gap - 0.001)) hits++;
      }
      for (const lane of lanes) shared += overlap(p, q, lane.a, lane.b, gap);
    }
    return { hits, shared, cost: length + line.length * 8 };
  }
  let best = score(wirePoints(w, map)),
    result = w;
  if (!best.hits && !best.shared) return w;
  function consider(mid) {
    const points = [];
    for (const p of [a, ...mid, b]) {
      if (Math.max(Math.abs(p.x), Math.abs(p.y)) > LIMIT) return;
      const q = points.at(-1) ?? first;
      if ((p.x !== q.x || p.y !== q.y) && (p.x !== last.x || p.y !== last.y))
        points.push(waypoint(p));
    }
    const candidate = w.slice();
    candidate[2] = { points, cable: w[2]?.cable ?? false };
    if (!points.length && !candidate[2].cable) return;
    const s = score(wirePoints(candidate, map));
    if (
      s.hits < best.hits ||
      (s.hits === best.hits &&
        (s.shared < best.shared - 0.001 ||
          (result !== w && s.shared === best.shared && s.cost < best.cost)))
    ) {
      best = s;
      result = candidate;
    }
  }
  for (const [key, other, low, high] of [
    ["y", "x", "t", "b"],
    ["x", "y", "l", "r"],
  ]) {
    const min = Math.min(a[key], b[key]),
      max = Math.max(a[key], b[key]);
    const values = new Set([min, max, (min + max) / 2]);
    for (let n = 1; n <= 4; n++) {
      values.add(min - gap * n);
      values.add(max + gap * n);
    }
    for (const box of boxes) {
      values.add(box[low] - gap);
      values.add(box[high] + gap);
    }
    const sorted = [...values].sort(
      (x, y) => Math.abs(x - (min + max) / 2) - Math.abs(y - (min + max) / 2),
    );
    for (const value of sorted.slice(0, 32))
      consider([
        { [key]: value, [other]: a[other] },
        { [key]: value, [other]: b[other] },
      ]);
  }
  return result;
}
// Retain the authored wire tuples. Cache only the derived route slots; label
// edits and selection must never use stale copies of the rest of the tuple.
let cacheKey, cache;
function spacedWires(doc) {
  if (!doc.wireGap && !doc.wires.some((w) => w[11])) return doc.wires;
  const scale = componentPercent(doc);
  const key = JSON.stringify([
    scale,
    doc.wireGap,
    doc.parts.map((p) => [p.id, p.t, p.x, p.y, p.rot, p.size, p.span]),
    doc.wires.map((w) => [w[0], w[1], w[2], w[11], w[12]]),
  ]);
  if (key !== cacheKey) {
    const map = new Map(
      doc.parts.flatMap((p) => terminals(p, scale)).map((p) => [p.ref, p]),
    );
    const boxes = doc.parts
      .filter((p) => !isMark(p.t) && !details(p.t).underlay && p.t !== "TEXT")
      .map((p) => body(p, scale));
    const lanes = [],
      routes = [];
    const gap = (w) => (w[12] ? 0 : (w[11] ?? doc.wireGap ?? 0));
    // Fixed paths first, then global routes, then explicit local requests.
    const order = doc.wires
      .map((w, i) => ({ w, i, priority: !gap(w) ? 0 : w[11] != null ? 2 : 1 }))
      .sort((a, b) => a.priority - b.priority);
    for (const { w, i } of order) {
      const routed = gap(w) ? reroute(w, map, boxes, lanes, gap(w)) : w;
      if (routed !== w) routes[i] = routed[2];
      lanes.push(...segments(wirePoints(routed, map)));
    }
    cache = routes;
    cacheKey = key;
  }
  return doc.wires.map((w, i) => {
    if (!cache[i]) return w;
    const copy = w.slice();
    copy[2] = cache[i];
    return copy;
  });
}
module.exports = { spacedWires, body, escape, intersects, overlap, segments };
