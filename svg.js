const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const path = (d) => `<path d="${d}"/>`,
  circle = (x, y, r, fill = "white") =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

module.exports = { esc, path, circle };
