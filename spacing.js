// Boxes include the rendered symbol and its captions, in SVG units. Leave the
// original grid positions alone unless they violate the requested clearance.
function spacedPositions(boxes, cells, only, lanes = []) {
  const fixed = only ? boxes.filter((b) => b.id !== only) : [];
  const positions = new Map();
  const gap = cells * 20;
  for (const box of boxes) {
    if (only && box.id !== only) continue;
    const obstacles = fixed.concat(
      lanes.filter((lane) => !lane.ends.includes(box.id)),
    );
    const conflicts = (dx, dy) =>
      obstacles.filter((b) => {
        const gap = b.padding ?? cells * 20;
        return (
          box.left + dx * 20 < b.right + gap &&
          box.right + dx * 20 > b.left - gap &&
          box.top + dy * 20 < b.bottom + gap &&
          box.bottom + dy * 20 > b.top - gap
        );
      });
    let best;
    // Search each axis outwards, jumping directly past every blocking edge.
    for (const [sx, sy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      let distance = 0;
      while (!best || distance < best.distance) {
        const dx = sx * distance,
          dy = sy * distance;
        if (Math.abs(box.x + dx) > 1000 || Math.abs(box.y + dy) > 1000) break;
        const hits = conflicts(dx, dy);
        if (!hits.length) {
          best = { dx, dy, distance };
          break;
        }
        distance = Math.max(
          distance + 1,
          ...hits.map((b) =>
            Math.ceil(
              ((b.padding ?? gap) +
                (sx === 1
                  ? b.right - box.left
                  : sx === -1
                    ? box.right - b.left
                    : sy === 1
                      ? b.bottom - box.top
                      : box.bottom - b.top)) /
                20,
            ),
          ),
        );
      }
    }
    if (!best)
      throw Error("Not enough room on this grid. Try a smaller buffer.");
    const { dx, dy } = best;
    if (dx || dy) positions.set(box.id, { x: box.x + dx, y: box.y + dy });
    fixed.push({
      left: box.left + dx * 20,
      right: box.right + dx * 20,
      top: box.top + dy * 20,
      bottom: box.bottom + dy * 20,
    });
  }
  return positions;
}
module.exports = { spacedPositions };
