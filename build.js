// Bundle local CommonJS files only. No npm install or network access required.
const fs = require("fs");
const path = require("path");
const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
function bundle() {
  const modules = new Map();
  function visit(id) {
    if (modules.has(id)) return;
    const code = read(id + ".js");
    modules.set(id, code);
    for (const [, dependency] of code.matchAll(
      /\brequire\(['"](\.\/[\w-]+)['"]\)/g,
    ))
      visit(dependency);
  }
  visit("./app");
  const factories = [...modules]
    .map(
      ([id, code]) =>
        `${JSON.stringify(id)}:function(module,require){\n${code}\n}`,
    )
    .join(",\n");
  return `(()=>{'use strict';const factories={${factories}};const cache=new Map();function require(id){if(!cache.has(id)){const m={exports:{}};cache.set(id,m);factories[id](m,require)}return cache.get(id).exports}require('./app')})();`;
}
function standalone() {
  const html = read("index.html")
    .replace(
      '<link rel="stylesheet" href="style.css" />',
      () => "<style>" + read("style.css") + "</style>",
    )
    .replace(
      '<script src="bundle.js"></script>',
      () =>
        "<script>" +
        bundle().replace(/<\/script/gi, "<\\/script") +
        "</script>",
    );
  if (
    html.includes('src="bundle.js"') ||
    !html.includes("const factories=") ||
    !html.includes("<style>")
  )
    throw Error("Missing inline assets: check index.html");
  return html;
}
if (require.main === module) {
  const html = standalone();
  fs.writeFileSync(path.join(__dirname, "Flux.html"), html);
  fs.writeFileSync(
    path.join(__dirname, "FluxScript.txt"),
    require("./prompt").guide,
  );
  fs.writeFileSync(
    path.join(__dirname, "FluxParts.json"),
    JSON.stringify(
      { format: "flux-parts-v2", parts: require("./components").partCatalog() },
      null,
      2,
    ) + "\n",
  );
  console.log("Built Flux.html, FluxScript.txt and FluxParts.json");
}
module.exports = { bundle, standalone };
