const { pins, details } = require("./components");
const { connectivity } = require("./diagrams");
const isBoard = (p) => p.t === "BB15" || p.t === "BB31";
function holes(doc, board) {
  const taken = new Map(
    (doc.reserved || [])
      .filter((r) => r.startsWith(board.id + "."))
      .map((r) => [r.split(".")[1], "Reserved"]),
  );
  for (const [a, b] of doc.wires)
    for (const [ref, other] of [
      [a, b],
      [b, a],
    ])
      if (ref.startsWith(board.id + ".")) {
        const key = ref.split(".")[1];
        taken.set(key, taken.has(key) ? taken.get(key) + " + " + other : other);
      }
  return taken;
}
function planDip(doc, board, part) {
  const keys = Object.keys(pins(part.t)),
    n = keys.length / 2;
  if (
    !Number.isInteger(n) ||
    n < 4 ||
    !keys.every((k, i) => k === String(i + 1)) ||
    !details(part.t).aliases.includes("dip package")
  )
    throw Error("Choose a numbered DIP package");
  const taken = holes(doc, board),
    width = board.t === "BB15" ? 15 : 31;
  for (let x = 1; x + n - 1 <= width; x++) {
    // Avoid tying new IC pins to any occupied strip, not just to an occupied socket.
    if (
      Array.from({ length: n }, (_, i) => x + i).some((col) =>
        [..."abcdefghij"].some((r) => taken.has(r + col)),
      )
    )
      continue;
    return keys.map((k, i) => [
      part.id + "." + k,
      board.id + "." + (i < n ? "f" + (x + i) : "e" + (x + 2 * n - i - 1)),
    ]);
  }
  throw Error(
    `No run of ${n} empty column pairs. Try another board or free space.`,
  );
}
function connectHole(doc, board, hole, ref) {
  const target = board.id + "." + hole;
  if (!Object.hasOwn(pins(board.t), hole) || holes(doc, board).has(hole))
    throw Error("Socket already occupied or unavailable");
  const group = details(board.t).links.find((g) => g.includes(hole)) || [hole];
  const strip = group.map((h) => board.id + "." + h);
  const nets = connectivity(doc).nets;
  const existing = nets.find((n) => n.includes(target));
  if (
    existing &&
    !existing.includes(ref) &&
    existing.some((r) => !strip.includes(r))
  )
    throw Error("That strip already belongs to a different net");
  doc.wires.push([ref, target]);
}
module.exports = { holes, isBoard, planDip, connectHole };
