# Flux · Drawing circuits

**For drawing:** open `Flux.html` in a recent desktop browser. It works offline without an account or installation. **For changing the software:** start with [DEVELOPMENT.md](DEVELOPMENT.md). `index.html` is a source template, not the offline app.

## Your first minute

1. On the example filter, press **B**, then drag a dotted frame around the feedback resistor. Select the border, type `Feedback`, press Enter and choose a colour using the square swatch.
2. Press **K** and drag from one corner of a circuit section to the other. The highlight is translucent. Try moving a resistor inside it: the wire follows the resistor, not the highlight.
3. Press **N**, click an empty spot and type a reminder. Enter adds a line; click outside or use Ctrl/⌘ + Enter to commit. Drag a corner to make more room.
4. Try **Academic**, **Technical**, and **Practical** at the bottom. Press **F** to fit. Choose **Export → SVG** for a figure and **Export → FluxScript** for the editable source.

**Back up your drawing before switching projects.** Flux remembers one current drawing and its style in browser storage when available. It is not a project library or a cloud backup. A different browser, file location or local server may have separate storage. Private browsing and clearing storage may remove your work. Undo history and unapplied code are not saved across reloads. If you see “Not saved”, export immediately.

## Flux 3.0 · Studio

The default Studio theme uses white, grey and an orange-red logo. Classic and Bookish are still available. [V2](flux%20V2/Flux.html) and V1 are frozen. On the same browser origin, V3 first reads the latest available V3, V2 or V1 drawing, then saves separately. Export FluxScript before changing origins.

### Logic: equations to editable hardware

1. Open **Logic**. Pick Full adder, Multiplexer, JK counter or Parity checker, or enter one equation per line. Try `P = A ^ B` then `F = P & !C`. Use explicit AND (`&`), OR (`|`), XOR (`^`) and NOT (`!`); `AB` is one name. Declare `state X` and provide `JX` and `KX` for a falling-edge JK bit.
2. Tick available ICs and set package counts. **Analyse** shows a truth table, per-unit allocation and pinout when feasible, greedy sum-of-products up to six variables and a read-only Karnaugh map for two to four. **Fit stock** compares direct, NAND-only and NOR-only plans and selects the feasible one using the fewest ICs among those candidates. Not a global optimiser. Limits: 10 inputs plus state bits combined, 160 gates, 4000 characters.
3. Enter binary inputs in the displayed order. **Clock ↓** reports current state, inputs, output before the edge and next state. Reset starts at zero. This evaluates equations, not edited wires or timing.
4. **Save setup** saves one project recipe. **Add gates** works even with no stock. **Add IC wire-up** requires sufficient selected stock. Each insertion adds normal parts and wires with unique IDs. It neither consumes stock nor rewrites earlier blocks. Check dense routing with Bend. Use Undo before regenerating if you want to replace the last insertion.

### Build: any circuit, no logic setup needed

Open **Build** to show the Practical wire-up, search wires by endpoint or name, or download a connections CSV. Add a 15- or 31-column board, select it, and click free holes to reserve them. Click grey holes again to release. Choose a lead before clicking to create a connection. Orange means connected; remove the wire to release it. Free counts measure sockets, not independent nets. Reservations do not describe the electrical behaviour of existing hardware.

**Plan DIP across trench** uses consecutive empty column pairs, notch left, pin 1 on f, returning on e. It adds explicit links, not a physical move of the illustrated IC. Check the actual board, datasheet, levels, supply, unused inputs and decoupling before wiring. This is a plan, not electrical validation.

FluxScript example (apply, then open Logic to generate):

```fluxscript
title Mixed project
logic F = A & B
inventory LS08 1
synthesis direct
reserve Board.a1 Board.f3
BB15 Board 0 0
R R1 0 14
wire R1.1 Board.b6
```

One `logic` line per statement. Use `synthesis direct`, `synthesis NAND` or `synthesis NOR`. Unspecified inventory uses the displayed defaults; `inventory LS08 0` excludes that family. The AI package includes the project, IC unit maps, stock, board usage, catalog and connectivity.

## What’s new in Flux 2.0

The frozen [Flux V1 release](flux%20V1/Flux.html) is in `flux V1/`. On the same browser origin, Flux 2.0 can read a V1 drawing on first launch but saves to a separate key, so changes in 2.0 do not overwrite V1. Export FluxScript before switching files or origins.

- **Components** stays available in every view. Search by name, type code, or common aliases. Includes IEC and ANSI resistor/fuse variants, power sources, passive and protection variants, logic gates, RF connectors and loads, DIP packages, specific ICs, Arduino Uno/Nano, and 15- and 31-column breadboards. **ACSINE** is an unconnected sine-wave glyph; use **AC** for a wired AC source.
- **Practical** uses board and package artwork while sharing the same circuit and pin coordinates as Academic and Technical. Use **Diagrams** in any view for editable Arduino LED, 555 oscillator, and bridge rectifier examples. Opening a template replaces the active drawing after confirmation; undo restores the previous drawing.
- **Code → Simple** gives the basic workflow; **Go crazy** adds the searchable **Pin directory**, a [Part catalog JSON](FluxParts.json) download and **Connectivity JSON** for the applied drawing. Both edit the same FluxScript; switching modes or panels keeps the same draft. JSON exports are for inspection/automation, not a second import language. **Download AI package** creates one text file with the guide, full part and pin catalog, your applied FluxScript and its connectivity. Attach it to a chat with your request. It excludes unapplied drafts and uploads nothing by itself. Use **Theme → Bookish** for a retro physics-plate workspace with ochre paper, blue-black ink, and typewriter keys, or **Classic** for the original palette. The theme is saved in this browser without changing the drawing or its exports.

### Simple and Perpendicular wiring

**Simple** keeps the original two-pin orthogonal workflow. The **Bend** tool works independently of the Wiring selector. Press **E** or click **Bend**, then click a wire to insert a movable point. With that wire selected, click anywhere to route it through that point. Drag a square handle to move it, or **Alt-click** it to remove it. A bend never joins nets. For **Perpendicular** wiring, press **W**, click the first pin, click open space to place waypoints, and click the destination. **Esc** cancels. Hold **Shift** to snap the next waypoint onto the horizontal or vertical axis from the previous point, or to constrain a bend drag. Shift-click commits a right-angle route even in Rounded mode. Legacy `wiring advanced` loads as `wiring perpendicular`.

In **Practical**, switch on **Rounded** for gently curved corners and click-to-route jumpers: click the first pin, add free-angle waypoints, then click the other pin. Turning Rounded off leaves the saved route and endpoints intact. The small colored contact dots mark actual wire ends, even when a board or module has its pads inside its outline. Try **Diagrams → I²C OLED · Arduino wire-up**. The module drawing is generic; check the actual pin order, supply voltage and logic levels before wiring hardware.

In **Academic** and **Technical**, switch on **Wire labels** to show wire colors and names. Select a wire to name it (for example `V_OUT`) or choose a color. Unnamed wires get `W1`, `W2`, etc. Turning the overlay off leaves the saved names and colors intact. Labels and colors export when the overlay is enabled. Names are visual only and never join nets.

**Wire-up** adds wire numbers and a clickable pin-to-pin list in **Diagrams**. Use **Drawing scale → Wire spacing** in any view, with or without Wire-up.

FluxScript controls all of this: `wiring perpendicular`, `wire-style rounded`, and `wireup on` are separate directives. `wire Uno.D9 U1.14 @via=-100,-80;240,-80 @color=blue` specifies right-angle waypoints. Use `@cable=-100,-80;240,-80` for free-angle jumpers, or `@cable=` for a direct jumper. Coordinates are SVG world units, 20 per grid cell, with up to 3 decimal places and 128 points per wire. Colors are `red`, `blue`, `green`, `amber`, `purple`, `teal`, and `black`.

**Drawing references:** [IEC 61082-1](https://webstore.iec.ch/en/publication/4469) covers electrotechnical diagram presentation; [IEC 60617](https://std.iec.ch/iec60617) covers graphical symbols. Technical drawings keep angular routes and explicit junctions, consistent with [KiCad’s schematic conventions](https://docs.kicad.org/8.0/en/eeschema/eeschema.html). The optional Practical jumper style is inspired by [Tinkercad Circuits](https://www.tinkercad.com/help-center/wiring), not an IEC requirement. Flux is not certified for IEC compliance.

### Practical wiring

Place **UNO** (R3) or **NANO** (classic), a **BB15** or **BB31**, and components. Press **W** to select pins and holes; zoom in if needed. Or use `wire Uno.D9 Board.a5`. Arduino pins are named, e.g. `D9`, `A0`, `V5`, `V3V3`, `GND1`. DIP IC references are physical pin numbers (e.g. `Timer.3` on NE555 is OUT). Shapes are diagrammatic, not mechanical footprints. Check the exact package/module datasheet before building.

For each board column, holes **a–e** are one connected strip and **f–j** are another. Power prefixes **tp**, **tn**, **bp**, **bn** identify top/bottom positive/negative rails (polarity markings only). BB15 rails are continuous; BB31 rails have a break and no power hole at column 16. The connectivity export includes these fixed links and defined board aliases, but not semiconductor behavior or power checks. A wire must explicitly name or click a hole. Overlapping parts, pins, and wires do not make a connection. Flux does not simulate physical circuits or produce a PCB layout.

## Start a circuit from scratch

Open the title menu to rename the circuit, start blank or load the example. Search with **/**. Drag a library tile to the grid, or click it and then click the canvas. Hold Shift while placing to repeat. **Esc** returns to Select. On a narrow window, use the menu button to reveal the library.

For a voltage divider, put an input and resistor horizontally, a junction on the right, and another resistor below it. Select the lower resistor and press **R** once to rotate it clockwise. Place ground below and an output to the right of the junction. Press **W** and click two pin circles per wire. Connect the input to the first resistor, its other side to the junction, the junction to the output and second resistor, then the remaining pin to ground. Or paste the worked example below.

## Wiring and selection

- **V** selects. Drag empty canvas to select by component centre or annotation top-left. Shift-click toggles membership. Drag the selection to move; arrows nudge one cell, Shift + arrows five. Ctrl/⌘ + A selects all items. **D** duplicates including internal connections; check new display labels because copied labels can repeat. Delete/Backspace removes selected parts and attached wires. Ctrl/⌘ + Z undoes, Shift + Ctrl/⌘ + Z redoes.
- **W** connects pins. A crossing or shared coordinate is **not** an electrical connection. Neither are identical labels. Use **J** to place a junction. In Simple wiring, double-click a legacy wire in Select mode to branch, then click the new branch destination. A two-connection junction can appear as an unmarked bend.
- Drag a wire segment sideways to change its route. Select a wire for **Flip bend**, **Auto route** and Delete. Click an endpoint circle, then a different pin to reconnect; Esc cancels. Avoid routing across component bodies manually. Flux draws connections; it does not simulate or check electrical correctness.
- **H** or hold Space to pan. Wheel or +/− zooms, the percentage resets zoom, **F** fits the drawing, **G** hides/shows dots. Snapping is independent of grid visibility.

## Wire jumps

- **Jump** (bridge icon, **U**) adds a small arc to one wire. Drag the toolbar icon onto a straight section, or activate Jump and click a wire. Select the wire, then click a jump handle to open its **Jump size** slider. Drag a manual handle to move it. **Remove jump** clears that manual override; **Wire options → Clear manual jumps** clears all manual jumps on that wire.
- Turn on **Auto jump** beside Jump to bridge perpendicular crossings without adding junctions. By default the horizontal wire jumps. Crossings at pins, endpoints or bends and crossings too close together can be left unbridged. Click an automatic jump’s mint-coloured handle to make it manual and resize it. It then stays at its position on the wire, even if Auto jump is turned off. Remove the manual jump to let Auto jump take over again.
- Use **Drawing scale → Jumps** to resize all bridges, including manual ones. Individual **Jump size** multiplies that setting. Oversized jumps that no longer fit are not drawn; a dashed manual handle lets you resize or move one back into place. The wire underneath stays continuous in the editor and exports. Jumps never change connections.

## Annotations

| Tool | Shortcut | Best use |
|---|---|---|
| Dotted box | B | Frame a stage or subsystem |
| Dotted oval | O | Circle a point of interest; use equal width and height for a circle |
| Highlight | K | Colour-code related components with translucent fill |
| Sticky note | N | Leave a multiline comment or design reminder |

Drag in any direction or click for a default rectangle. Select a border to edit its colour and caption. Use a corner handle to resize, drag the border to move. Click the filled area of a note or highlight away from components to move it. Captions sit above frames. Notes sit in front; keep them off the circuit or move them aside. If text is clipped, enlarge the note. Annotation text is plain; use **T** for formatted equations. Annotations are visual, not containers or pins. To move a box and its contents together, select them together. They appear in exported images too; delete private notes before sharing.

## Labels, equations and proportions

Select a part to edit its **Label** and **Value**. Enter commits. Use **T** and click for a standalone label, or label a junction to name a wire. **Ω Math** opens a preview with separate Label and Value tabs. Select text to wrap it with a template; click Apply. Plain Unicode symbols work directly. Examples:

| Type | Meaning |
|---|---|
| `R_{load}` or `V_1` | Subscript |
| `I_{rms}^2 R` | Combined subscript and superscript |
| `10 kΩ`, `47 μF`, `\omega = 2\pi f` | Units and Greek letters |
| `f_c = \frac{1}{2πRC}` | Stacked fraction |
| `V_p = \sqrt{2} V_{rms}` | Square root |

Use braces to delimit groups. No dollar signs. The editor supports a subset of math notation, not arbitrary LaTeX or calculation. Give long formulas their own TEXT item. Use `∣` rather than `|` inside equations.

### Signal rails

Use **Drawing scale → Signal rails…** when one signal feeds several pins. Leave the canvas selection empty for the whole drawing, select components for the wires touching them, or select a wire for its signal. The list shows eligible wire counts; hover over a row for endpoints. Shared selects repeated connections. Cables, manual bridges and ordinary wires with a local gap of zero stay out. A locked rail cannot be rearranged in the preview.

1. Pick signals. Choose left/right for vertical rails or above/below for horizontal ones. Auto uses the most common destination column/row per signal, so put sources first. Use the arrows to change order. Set **First position** to start all checked signals in one bank. Spacing, pin approach and junction radius are in drawing units (20 per cell).
2. Compare with Preview off, zoom with the wheel, drag to pan, or Fit to see the sheet. Check warnings before applying. This is a best-effort layout, not a guarantee of clearance: check captions, narrow channels, crossings and locked paths visually. Apply is one undo step. No components move.
3. In Select, hover over a wire to dim unrelated signals or click to keep it traced. Drag the trunk across the page or a branch along the trunk. Alt-click the branch to restore automatic placement. Select a branch for **Edit rail**, colour, label, lock, **Detach wire** (restore that wire’s original route for ordinary editing) or **Remove rail** (restore the group). Delete still deletes a connection. Trace highlighting is not exported.

FluxScript keeps each electrical connection explicit. Matching names never join pins. This example uses a vertical trunk at world x = −80, not grid column −80:

```fluxscript
IN src -12 0
AND upper 3 -5
AND lower 3 5
wire-labels on
auto-jump on
wire src upper.a @color=green @name=X @rail=x:-80:24:4
wire src lower.a @color=green @name=X @rail=x:-80:24:4
```

`@rail=axis:position:approach:radius` accepts x or y, an integer world position ±40000, approach 6–120 and radius 2–10. Append `:lock` to lock position. `@rail=y:200` defaults to 24:4. `@tap=auto,120` optionally specifies tap positions along the trunk in endpoint order (auto or integer world coordinate ±40000). Original bends remain stored; an outside @y or @x can guide the feedback path. Manual jumps and cables cannot be combined with rails. Global Wire spacing is separate and does not displace a rail.

**Wire spacing** sits beside Wire labels in Drawing scale. Click the button to switch it on or off, or drag the slider for a live gap of 0–60 drawing units (20 = one grid cell). This moves wire paths, not parts. It separates parallel runs and tries to detour around component bounds and unrelated junctions. Right-angle crossings are still allowed. Select a wire for its own gap; zero keeps that path as drawn. **Use global gap** removes the override. Switching off global spacing restores the original routes except for local overrides and manual edits. Moving a bend or segment makes that path manual. Undo is supported. Exports use the visible routes.

Spacing tries a limited number of lanes. Shared pin stubs and crowded layouts may still overlap. Breadboard surfaces, captions and free text are not obstacles. Check the result; use Bend to adjust it. FluxScript saves the global setting as `wire-gap 12` and individual overrides as `wire A B @gap=24` alongside the original routes.

**Space components** under Drawing scale opens a preview. Choose a minimum gap from 0 to 12 grid cells. Switch Preview spacing off to compare the original. Apply writes the new coordinates as one undoable edit; Cancel leaves everything alone. The global pass works in declaration order. For a local adjustment select a symbol or free text, then use **Space components** in its inspector. Only that item can move. Flux measures the symbol and captions in the current view, avoids other symbols and considers existing unrelated orthogonal wire segments. Boards, nodes, annotations and manual waypoints stay fixed. This is a one-time layout adjustment, not a continuous constraint or a full autorouter. Check rerouted connections, diagonal cables and wire text after spacing.

**Wire labels** in Drawing scale is both a visibility button and a separate 50–200% slider. In Academic and Technical the button mirrors the bottom Wire labels control. In Practical it overrides the Wire-up label default without hiding the connection list. Select a wire for **Follow global / Show / Hide** across views and its own Label size multiplier. For example, 150% global × 80% local gives 120%. Normalise preserves appearance and rebases the sliders. SVG and PNG follow the preview.

**Drawing scale** changes the printed drawing, unlike view zoom. Components changes symbol size and pin offsets; Labels changes component text, values and TEXT. Individual Size multiplies the selected symbol or TEXT. **Normalise** keeps the drawing looking the same but makes the current sizes and line thicknesses the new 100%, so you can keep adjusting from there. Use the sidebar button to normalise global and individual sliders together, or select a symbol, wire, or jump and use its inspector button to normalise only that item. **Reset** returns the four global sliders to their current 100% baselines without changing individual overrides. Annotations resize using handles, not scale sliders. Check for overlaps after enlargement.

**Line thickness** adjusts wire and symbol strokes (not text or annotations). Set it globally under **Drawing scale**, or select a wire or symbol and use its own slider. Individual values multiply the global setting: local 150% at global 120% gives 180% of the style’s original stroke. A jump uses the thickness of its wire. If a heavy stroke makes a small bridge hard to read, increase **Jumps** or lighten the stroke.

## FluxScript and AI workflow

1. Choose **Code → Copy AI prompt** or open [FluxScript.txt](FluxScript.txt). Paste it into your preferred chat with your request. For example: “Draw an RC low-pass filter, highlight the RC stage in teal and add a sticky note with the cutoff frequency.” For revisions include the current code as well. Only share data you intend to send; Flux itself does not call an AI service.
2. Replace the Code pane contents with one returned drawing and click **Apply code**. Raw lines or one triple-backtick block work. An error leaves the current drawing intact. Fix the indicated line. Apply or discard a draft before visual edits; drafts do not merge.
3. Review polarity, pin numbers, junctions and spacing. Edit visually, then copy/export the resulting code. To reopen a `.txt` export, paste its contents into Code and Apply. Applying code reconstructs the drawing, not your previous zoom or toolbar state.

### Worked example — paste this whole block

```text
title Divider with measurement instructions
IN vin 0 0 0 V_{in}
R R1 6 0 0 R_1 | 10 kΩ
NODE mid 12 0 0
R R2 12 6 90 R_2 | 4.7 kΩ
GND g 12 12 0
OUT out 18 0 0 V_{out}
TEXT eq 9 -7 0 V_{out} = V_{in} \frac{R_2}{R_1 + R_2}
BOX top 2 -3 8 6 #345577 Input resistor
HIGHLIGHT lower 9 2 9 8 #63DDB6
OVAL probe 16 -3 4 5 #A14281
NOTE todo 21 -3 12 6 #FFEAAA Measure output\nrelative to ground.
wire vin R1.1
wire R1.2 mid
wire mid R2.1
wire R2.2 g
wire mid out
```

### Language reference

One command per line. `#` at the start of a line is a comment. IDs start with an ASCII letter followed by letters, digits or underscores. IDs are unique and case-sensitive. Display labels are separate. The editor rewrites code in canonical order, dropping comments and breaking chains into pairs.

- `title Name with spaces` — drawing title.
- `TYPE id x y rotation label | value` — integer centre coordinates (−1000 to 1000), positive right and down. Rotation is 0, 90, 180 or 270 clockwise. Omit value and its separator if unnecessary. Label and value optional; include rotation when labelling.
- `BOX id left top width height #RRGGBB caption` — also `OVAL`, `HIGHLIGHT`, `NOTE`. **Top-left**, not centre. Width and height in cells, 1–2000. Caption optional. Use `\n` to break sticky-note lines and `\\` for a literal backslash. No pin references.
- `wire A.2 B.1` — horizontal first then vertical. A chain like `wire a b c` joins consecutive pins. `wire A.2 B.1 @y=4` goes via row 4, `@x=-3` via column −3. One routing suffix per pair; integer range ±2000. Add NODEs for extra bends.
- `stroke part:R1 150` sets a symbol’s local line thickness. Add `@stroke=150` to a two-pin wire to set its local thickness; it can coexist with routing and jump suffixes. Values are 50–200%, relative to `scale lines` (default 100%).
- `auto-jump on` — automatically bridge eligible crossings. Omit it or use `auto-jump off` to disable. For manual arcs append `@jump=500000` to a two-pin wire. Positions are millionths of routed length from the first pin, integers 1–999999. Use comma-separated positions for multiple jumps, e.g. `@jump=250000,750000`. A colon adds an individual size: `@jump=250000:150,750000` uses 150% on the first jump and the default 100% on the second. A route suffix and a jump list can coexist.
- `scale components 125`, `scale labels 115`, `scale jumps 125`, `scale lines 120`, `scale part:R1 120` — separate lines, 50–200 percent. Keep the baselines written by Normalise: `dimension span`, `dimension font`, `dimension part:ID`, `dimension jump` (default radius 8 SVG units), `dimension line` (default factor 1), and `dimension stroke:ID` (local symbol factor, default 1). A wire’s `@stroke-base=1.5` sets its local thickness baseline. A jump entry such as `500000:100:1.5` keeps a local radius factor of 1.5 at a slider setting of 100%. These baselines are not percentages. Write per-part settings after that part. Don't apply these to annotations.

### Pins at zero rotation

| Type | Function and connections |
|---|---|
| R C L POT CP CRY | Resistor, capacitor, inductor, two-terminal variable resistor, polarised capacitor, crystal. `.1` left, `.2` right. CP positive on `.1`. |
| V AC I BAT | DC voltage, AC voltage, current source, battery. Same pair; positive on `.1` for V/BAT, current toward `.2`. |
| D LED ZD SW FUSE | Diode, LED, Zener, switch, fuse. Same pair; diode anode on `.1`. |
| AM VM | Ammeter in series, voltmeter across two nodes. `.1` left, `.2` right. |
| WM | Wattmeter `.1` current in, `.2` current out; `.3` top voltage + and `.4` bottom voltage − across load. |
| WMC | Coil-style wattmeter. Upper winding `.1` (left) to `.2` (right) in series. Lower winding `.3` (left +) to `.4` (right −) across the load. |
| OP | `.neg` upper left, `.pos` lower left, `.out` right. No supply pins. |
| NPN PNP | `.b` left, `.c` upper right, `.e` lower right. |
| IN OUT GND VCC NODE | Use the bare ID. Explicitly connect pins; repeated names don't create hidden nets. |
| TEXT | Free label, no pin. |

## Export and troubleshooting

Academic uses serif notation and zigzag resistors. Technical uses sans-serif labels and rectangular resistors. Practical adds physical-style board and package artwork. Export **SVG** for scalable figures, **PNG** for a white-background raster image, and **FluxScript** for editing. Images exclude selection handles, grid and editor chrome. Fonts may vary across machines. The style is a browser preference, not part of FluxScript.

If the diagram vanishes, press F. If clicks are placing items, press Esc. If a box won't move, grab its border in Select mode. If a wire appears detached, check actual pin IDs in Code. If a symbol isn't recognised, check case and the table above. If you edited the source but the standalone file didn't change, rebuild following [the developer guide](DEVELOPMENT.md).
