// Route coordinates are SVG world units, not grid cells. Endpoints are always pins.
const LIMIT = 40000;
const MAX_POINTS = 128;
const rounded = (n) =>
  Math.round(Math.max(-LIMIT, Math.min(LIMIT, n)) * 1000) / 1000;
const waypoint = ({ x, y }) => ({ x: rounded(x), y: rounded(y) });
const same = (a, b) => a.x === b.x && a.y === b.y;
const between = (x, a, b) => x >= Math.min(a, b) && x <= Math.max(a, b);
function routePoints(a, b, points, cable = false) {
  const out = [a];
  for (const p of [...points, b]) {
    const last = out.at(-1);
    if (!cable && last.x !== p.x && last.y !== p.y)
      out.push({ x: p.x, y: last.y });
    if (!same(out.at(-1), p)) out.push(p);
  }
  return out;
}
function tidy(points, cable) {
  const out = [];
  for (const point of points) {
    const p = waypoint(point);
    if (out.length && same(out.at(-1), p)) continue;
    if (!cable && out.length >= 2) {
      const a = out.at(-2),
        b = out.at(-1);
      if (
        (a.x === b.x && b.x === p.x && between(b.y, a.y, p.y)) ||
        (a.y === b.y && b.y === p.y && between(b.x, a.x, p.x))
      )
        out.pop();
    }
    out.push(p);
  }
  return out.slice(0, MAX_POINTS);
}
function offsetSegment(line, index, dx, dy, cable) {
  const a = line[index],
    b = line[index + 1];
  if (!a || !b) return line.slice(1, -1);
  if (!cable) {
    if (a.x === b.x) dy = 0;
    else dx = 0;
  }
  const moved = [a, b].map((p) => ({ x: p.x + dx, y: p.y + dy }));
  return tidy(
    [...line.slice(1, index), ...moved, ...line.slice(index + 2, -1)],
    cable,
  );
}
const wireNamePattern = /^[A-Za-z0-9_+./-]{1,24}$/;
const colors = {
  red: "#a83230",
  blue: "#245988",
  green: "#1c7053",
  amber: "#926019",
  purple: "#714687",
  teal: "#1f6970",
  black: "#26313b",
};
function wireColor(wire, index, show) {
  if (!show) return null;
  return (
    colors[wire[6]] ??
    Object.values(colors)[index % (Object.keys(colors).length - 1)]
  );
}
function suggestedRoute(a, b, index, obstacles = []) {
  // Score candidate outside lanes first for body clearance, then for length.
  const snap = (n) => Math.round(n / 20) * 20;
  obstacles = obstacles
    .filter(
      (r) =>
        r.x1 < Math.max(a.x, b.x) + 220 &&
        r.x2 > Math.min(a.x, b.x) - 220 &&
        r.y1 < Math.max(a.y, b.y) + 220 &&
        r.y2 > Math.min(a.y, b.y) - 220,
    )
    .slice(0, 32);
  const midX = snap((a.x + b.x) / 2),
    midY = snap((a.y + b.y) / 2);
  const clearance = 20 + (index % 5) * 20;
  const rows = new Set([
    midY,
    snap(Math.min(a.y, b.y)) - clearance,
    snap(Math.max(a.y, b.y)) + clearance,
  ]);
  const cols = new Set([
    midX,
    snap(Math.min(a.x, b.x)) - clearance,
    snap(Math.max(a.x, b.x)) + clearance,
  ]);
  for (const r of obstacles) {
    rows.add(Math.floor(r.y1 / 20) * 20 - clearance);
    rows.add(Math.ceil(r.y2 / 20) * 20 + clearance);
    cols.add(Math.floor(r.x1 / 20) * 20 - clearance);
    cols.add(Math.ceil(r.x2 / 20) * 20 + clearance);
  }
  const candidates = [...rows]
    .map((y) => [
      { x: a.x, y },
      { x: b.x, y },
    ])
    .concat(
      [...cols].map((x) => [
        { x, y: a.y },
        { x, y: b.y },
      ]),
    );
  const cost = (points) => {
    const line = routePoints(a, b, points);
    return line.slice(1).reduce((n, p, i) => {
      const q = line[i],
        xmin = Math.min(p.x, q.x),
        xmax = Math.max(p.x, q.x),
        ymin = Math.min(p.y, q.y),
        ymax = Math.max(p.y, q.y);
      return (
        n +
        xmax -
        xmin +
        ymax -
        ymin +
        obstacles.filter(
          (r) => xmin < r.x2 && xmax > r.x1 && ymin < r.y2 && ymax > r.y1,
        ).length *
          10000
      );
    }, 0);
  };
  return candidates
    .map((points) => ({ points, score: cost(points) }))
    .reduce((best, p) => (p.score < best.score ? p : best))
    .points.map(waypoint);
}
function alignAxis(anchor, point) {
  return Math.abs(point.x - anchor.x) >= Math.abs(point.y - anchor.y)
    ? { x: point.x, y: anchor.y }
    : { x: anchor.x, y: point.y };
}
function bendAt(line, point, segment, align = false) {
  if (!Number.isInteger(segment)) {
    let best = Infinity;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i],
        b = line[i + 1],
        dx = b.x - a.x,
        dy = b.y - a.y;
      if (!dx && !dy) continue;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy),
        ),
      );
      const d = Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
      if (d < best) {
        best = d;
        segment = i;
      }
    }
  }
  if (!line[segment + 1]) return null;
  const points = line.slice(1, -1).map(waypoint),
    p = waypoint(align ? alignAxis(line[segment], point) : point);
  if (points.length >= MAX_POINTS || line.some((q) => same(waypoint(q), p)))
    return null;
  points.splice(segment, 0, p);
  return points;
}
module.exports = {
  alignAxis,
  bendAt,
  LIMIT,
  MAX_POINTS,
  waypoint,
  routePoints,
  offsetSegment,
  colors,
  wireNamePattern,
  wireColor,
  suggestedRoute,
};
