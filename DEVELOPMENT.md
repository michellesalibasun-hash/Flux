# Maintaining Flux

For drawing instructions and a complete circuit see [README.md](README.md). This guide describes the editable source, not a separate plug-in service. You can work on one module without editing the generated HTML.

## Safe workflow

Keep a copy of the source and export an editable drawing before experiments. Use Node.js 16.13+ (a maintained LTS is preferable). There are no npm dependencies, transpilers, CDN scripts or accounts. Run commands from the source directory. Use a separate browser profile for testing so you do not replace the real drawing.

Run the regression checks:

```bash
node test.js
```

Start local development if Flux is not already running:

```bash
node server.js
```

Open http://localhost:8030/ and refresh after editing a browser module. The server builds `/bundle.js` on request, not on a timer. Restart after changing `build.js` or `server.js`. If the port is occupied by Flux just use the existing server. Stop a server you launched with Ctrl+C. `index.html` alone does not work via file://.

After testing, regenerate the **two release files**:

```bash
node build.js
```

`Flux.html` and `FluxScript.txt` are overwritten. Never make your only edits there. Open the regenerated HTML offline and repeat the smoke checks. Browser storage for the file and server can differ.

## Module map and contracts

The browser entry point is `app.js`. Local modules explicitly import functions using `const {name}=require('./module')` and expose `module.exports={name}`. Browser files live beside `app.js`. Use a literal, single-line relative require without an extension, spaces, subdirectories or computed names. The tiny loader in `build.js` discovers those imports, wraps each module in its own function and caches its exports. No built-in Node imports in browser modules. Keep dependencies acyclic. Do not write example require calls in comments of browser code: the scanner is textual. Server, build and test files run under Node separately.

| File | Interface and responsibility |
|---|---|
| `index.html`, `style.css` | Shell and controls. Preserve IDs used by the controller and exact stylesheet and bundle tags used by `standalone()`. |
| `app.js` | Owns current document, DOM wiring, tool mode, selection, gestures, viewport, drafts, autosave and undo. `art(edit)` passes state to the renderer. Do not import this from a model module. |
| `components.js` | Library catalogue (`groups`, `names`), `pins(type)`, `symbol(type, technical, rotation, practical)` `details(type)`, `partCatalog()`, and `register(definition)`. No history logic. |
| `catalog.js`, `hardware.js` | Extend the registry through `installCatalog(register)` and `installHardware(register)`. Board and package art must match registered pin coordinates in every view. |
| `diagrams.js` | Template `{name,view,description,code}` records and `connectivity(doc)` → versioned JSON of explicit wires and declared fixed links. |
| `svg.js` | `esc(text)` for user data; `path(d)` and `circle(x,y,r,fill)` for trusted SVG geometry only. |
| `geometry.js` | `terminals(part, componentPercent(doc))` returns `{ref,x,y}[]`. `wirePoints(wire, map)` yields orthogonal world points including endpoints. `normalise(doc, optionalPart)`, `normaliseWire(wire)`, and `normaliseJump(jump)` atomically bake slider percentages into bases and report success. |
| `routes.js` | Keeps free-angle and right-angle waypoint geometry, segment editing, fixed wire colors and lane suggestions separate from the controller. |
| `jumps.js` | `jumpRadius(global, local, base, localBase)` multiplies global and individual percentages and baselines; defaults are 8 world units globally and a factor of 1 locally. `jumpAt(points, worldPoint, radius)` finds an eligible placement; `layoutJumps(wires, pinMap, auto, global, base)` computes arcs and handles. `jumpPath(plan)` returns one continuous SVG path per wire. The module does not mutate topology. |
| `circuit.js` | `example` string, `parse(source)` → document or line-numbered Error, `serialize(doc)` → canonical text. The parser builds a new document; invalid input must never partially mutate the editor. |
| `annotations.js` | `styles`, `isMark(type)`, `createMark(type,id,left,top)`, `resizeMark(mark,ax,ay,bx,by)`, `readMark(line,fail)`, `writeMark(mark)`, `markSVG(mark,edit,active,zoom)` → `{body,handles}`. `editMark` binds inspector callbacks. No electrical terminals. |
| `labels.js` | `drawPart(part,tech,components,labels,lines,practical)` and `labelText(...)` produce SVG with symbol and caption offsets. Pass effective percentages from geometry, not raw sliders. |
| `math.js`, `math-editor.js` | `equationSVG(raw,x,y,tech,value,anchor)` uses browser canvas text measurement and outputs SVG, not evaluated code. `editEquation(part,field,context)` uses controller-supplied DOM, modal, mutation and inspector helpers. |
| `renderer.js` | `renderDrawing({doc,tech,practical,edit,scale,selected,selectedJump,mode,chosen,drag,from})` returns an SVG group string. `chosen(id)` tests membership. `scale` is viewport zoom. Keep `edit:false` free of hit targets, handles and previews. |
| `export.js` | `installExport({$,modal,dialog,bounds,art,getDocument})` installs download actions. `getDocument()` must return the latest document, not a snapshot. SVG and PNG share `art(false)` and drawing bounds. |
| `prompt.js` | `guide` string shared by the Copy AI prompt button and `FluxScript.txt`. Keep sample, syntax and pin offsets consistent with the parser. |
| `server.js`, `build.js`, `test.js` | Loopback-only asset allowlist, dependency-free packager, regression suite. The server serves only `/`, `/style.css`, `/bundle.js`. |

## Model invariants

- Document: `{title,parts,wires,autoJump,components,labels,jumps,lines,span,font,jumpBase,lineBase}`. `autoJump` defaults to false. The four global sliders default to 100; the four bases default to `80,27,8,1`. `lineBase` is relative to each style’s base stroke width. A standard part has `{t,id,x,y,rot,label,value,size,span}`. A symbol can also have a local `stroke` percentage and `strokeBase` factor, which multiply the global line settings; neither scales labels or annotations. A mark shares the part identity and common defaults plus `{w,h,color}`; `x,y` are its top-left, not its centre. `label` is the note or caption. Marks don't accept scale/dimension overrides. Keep IDs unique across all kinds. Use strings for labels and values, including empty fields.
- Each wire is `[refA,refB]` or `[refA,refB,{axis:'x'|'y',at:integer}]`. With manual jumps the wire has a fourth element: `[refA,refB,routeOrNull,jumps]`, where each entry is `{t,size,base?}`: `base` is a local radius factor (default 1), `t` is an integer millionth of the routed length, and `size` is a percentage from 50 to 200 (defaults to 100 for legacy entries). An explicit route is `{points: [{x,y}, ...], cable: boolean}` in world units. Local wire styling uses `[refA,refB,routeOrNull,jumpsOrNull,stroke,strokeBase,color,name]`; omit trailing defaults and use null for skipped intermediate entries. Copy it to both sides when splitting a wire and preserve it when clearing a route or jumps. Always carry size with the position when moving, splitting, flipping or duplicating. Automatic arcs are computed, not stored; clicking an automatic handle creates a manual entry. `id.pin` references a named terminal; key `p` maps to the bare ID. Routes and colors serialize independently of topology. `doc.wiring` selects Simple or Perpendicular routing (defaults to Simple); `doc.wireLabels` enables schematic colors and names; the optional `@name` suffix is visual metadata, not topology. `doc.wireup` enables the numbered Practical overlay. `wire-style rounded` stores `doc.roundedWires`; Practical alone uses it to round rendered corners without changing route points, topology or jump fractions. Quadratic curves in `jumps.js` leave ends and bridge spans intact. Practical paints wire bodies and connected-pin contacts over hardware, then draws junctions/labels. Bend uses `routes.bendAt` to insert a waypoint on the hit or nearest segment; it never creates a NODE. No net joins based on proximity or matching labels. Only `details(type).links` adds fixed continuity in net export (e.g. breadboard strips). `@0` etc. are temporary wire selections by array index, never saved IDs. Don't store references to DOM elements or derived pin positions in the document.
- Grid × 20 = SVG world coordinates. Local pin offsets are in **SVG units**. Rotate clockwise around local `(0,0)`, multiply by symbol size, then translate. `componentPercent` applies global span; `symbolScale` applies the item multiplier and span. TEXT uses label sizing. Zoom and pan affect only the view. A route's `at` is a grid coordinate. Moving both ends shifts a manual route; moving one leaves the route anchored.
- A single edit uses `mutate(() => { ... })` so `change(before)` serializes, records up to 100 undo states, clears redo, stores `{code,view}` in `localStorage.fluxV2` (V1 storage is read only as fallback), updates non-dirty source and renders. For dragging, take one `serialize(doc)` snapshot on pointerdown, redraw live, then `change(before)` once on release. Cancellation restores the snapshot. After replacing a document, clear stale selection/closures with `setTool('select')`. A dirty code draft is not the active document.
- Rendering order: frame/highlight bodies → breadboard underlays → wires → symbols → notes → editing handles and guides. `data-id` identifies selectable groups. Wire hit segments carry `data-axis` and `data-seg`; endpoints `data-end`; wire-mode terminals `data-pin`; mark corners `data-corner`. `renderer.js` should not mutate the document. Escape user text before SVG/HTML interpolation and validate attributes such as hex colours. Never evaluate FluxScript as JavaScript.

## Add a component in isolation

Add new schematic symbols in `catalog.js` and packages/boards in `hardware.js`. For example, inside an installer this adds a new lamp variant without modifying the parser, controller or renderer:

```js
register({
  type: 'LAMP', name: 'Lamp', group: 'Passive',
  pins: {1: [-40, 0], 2: [40, 0]},
  draw(technical, rotation) {
    return path('M-40 0H40') + circle(0,0,20) +
      path('M-14 -14L14 14M-14 14L14 -14');
  }
});
```

`type` is a unique uppercase code, `name` a trusted plain label, `group` an existing or new library section. Pin coordinates must coincide with the drawn leads. Use `p` alone for a bare-ID symbol or simple alphanumeric keys for several pins. Draw returns trusted SVG in local units, inheriting stroke, fill and colour. Do not rotate the entire symbol: the parent already rotates it. Counter-rotate only internal letters if they must stay upright. Optional `bounds: [x,y,width,height]` controls thumbnails and hit targets. `aliases` is searchable text, `captions` maps physical pin keys to display names, `links` lists permanently connected pin groups, and `underlay` renders a board beneath wires. `draw(tech, rotation, practical)` picks the artwork without redefining pins. The build regenerates `FluxParts.json` and the AI prompt’s type list from the registry.

Test `LAMP2 X1 0 0 0 L_1` with `wire X1.2 g` and `GND g 5 0 0`. Rotate, scale, duplicate, export and re-import. Add the type and pins to `prompt.js`, README and tests so AI can use it. Do not rename a shipped type or pin without a parser compatibility path for older saved files.

## Add or change annotation tools

Edit `styles` in `annotations.js`: unique uppercase type, display name, valid six-digit hex colour, unused single-letter shortcut and trusted SVG path icon. The toolbar and keyboard dispatcher consume this table. The shared `isMark` gate makes these non-electrical. For new appearance adjust `markSVG`; for custom controls update `editMark`. The controller supplies `{box,mutate,duplicate,remove,autoEdit}`. Keep selection handles only in the returned `handles` string. For a front layer beyond NOTE update `renderer.js`. Reserve new mark names against the component registry. If changing the format update `createMark`, `readMark`, `writeMark`, the AI guide and tests together. Preserve old defaults. Newline escaping belongs in the codec, not the inspector.

## Release checklist

1. Run automated tests and build. Inspect both guide examples, including export and re-import. Check the browser console after a refresh.
2. Place and wire a part; rotate, scale, normalise and undo. Test manual and auto jumps at a crossing. Check global and individual sizing and line thickness, a continuous underpass, and no automatic jump at a shared junction. Try a Greek subscript and a fraction. Verify both themes.
3. Draw each annotation in both directions. Recolour, drag, resize, duplicate, delete, undo. Confirm the components under a highlight still move and that sticky-note lines survive Apply code.
4. Test desktop and narrow layouts. Export SVG and PNG; check for cut-off notes and missing symbols, and ensure editor handles are absent. Reopen `Flux.html` without the server. Keep source, guides, tests and rebuilt files together.

`ai-package.js` builds the single-file chat attachment from the guide, catalog, applied FluxScript and connectivity snapshot. `fluxTheme` is a browser-local UI preference, not part of FluxScript. Legacy `wiring advanced` deserializes as `perpendicular`; Shift alignment projects onto a world-coordinate axis and a committed shifted route uses `@via` instead of `@cable`.
