const http = require("http"),
  fs = require("fs");
const { bundle } = require("./build");
const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/bundle.js", [null, "text/javascript"]],
]);
http
  .createServer((req, res) => {
    const asset = assets.get(req.url);
    if (!asset) {
      res.writeHead(404);
      res.end();
      return;
    }
    const [file, type] = asset;
    try {
      const data = file ? fs.readFileSync(__dirname + "/" + file) : bundle();
      res.writeHead(200, {
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(data);
    } catch (error) {
      console.error(error);
      res.writeHead(500);
      res.end("Asset unavailable");
    }
  })
  .listen(8030, "127.0.0.1");
