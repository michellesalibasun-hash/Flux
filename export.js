const { serialize } = require("./circuit");
function installExport({ $, modal, dialog, bounds, art, getDocument }) {
  function download(blob, ext) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = getDocument().title + "." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  $("#export").onclick = () => {
    modal(
      "Export circuit",
      '<button id="svg">SVG — scalable vector</button><button id="png">PNG — high resolution, white background</button><button id="txt">FluxScript — editable text</button>',
    );
    $("#txt").onclick = () => {
      download(
        new Blob([serialize(getDocument())], { type: "text/plain" }),
        "txt",
      );
      dialog.close();
    };
    for (const ext of ["svg", "png"])
      $("#" + ext).onclick = () => {
        dialog.close();
        const b = bounds(),
          w = Math.ceil(b.width + 80),
          h = Math.ceil(b.height + 80),
          blob = new Blob(
            [
              `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${b.x - 40} ${b.y - 40} ${w} ${h}">${art(false)}</svg>`,
            ],
            { type: "image/svg+xml" },
          );
        if (ext === "svg") return download(blob, ext);
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas"),
            s = Math.min(4, 6000 / Math.max(w, h));
          c.width = Math.ceil(w * s);
          c.height = Math.ceil(h * s);
          const ctx = c.getContext("2d");
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => download(b, ext));
          URL.revokeObjectURL(img.src);
        };
        img.src = URL.createObjectURL(blob);
      };
  };
}
module.exports = { installExport };
