# Launchpad — mock-ups
**Version**: 0.1.55 · **Author**: Caio Camargo + Claude (flow session; bodies round 2: sky & bodies beat; suits: effects beat; heads, faces: look & sound) · **Created**: 2026-10-08 · **Updated**: 2026-12-14 · **Status**: for Caio to pick
**Purpose**: Static pages for choosing how things look, from pictures. **Never loaded by `index.html`**: no game code, no merge risk.
Stills go to `output/launchpad/mockups/<topic>/`. One line per option; Caio's pick is recorded here and in QUEUE.

## craft-design/ — fuel tanks (2026-12-14)

Open [the tank study](craft-design/index.html?tanks) or run
`node mockups/craft-design/export.mjs <path-to-output.html> tanks` from Launchpad for the standalone version.
Compare the four tank lengths in the 1.25 m family individually, then select Orbiter for the full stack. Top
shows the exposed end. Mixed places a single amber first stage under painted tanks. Connected ends omit hidden details. The stock command pod stays on all three stacks.

- **00** shows the original Cape tank with its existing finish and fittings.
- **01** combines a white barrel, dark ribbed collars and exposed lines.
- **02** pairs amber insulation with pale skirts and a covered service channel.

`tanks.js` supplies the proposed shapes and material changes for the viewer only. The marks on the barrels
illustrate placement. Before integration resolve program lettering, other schools, side attachments and distant detail.
Next parts requested are thrusters, fins, decouplers, heat shield and parachute. No design selected yet.

## craft-design/ — capsule silhouettes (2026-12-14)

Open [the study](craft-design/index.html) in a WebGL2 browser. For a faster standalone copy run
`node mockups/craft-design/export.mjs <path-to-output.html>` from Launchpad. The export skips world generation and
the scenery shaders. The viewer uses the game's Cape meshes under a studio light with a glass reflection and a
display curve. Rotate all three together or select one, then compare with a parachute or the full Orbiter stack.

- **00** shows the current shell shared by the command pod and crew capsule.
- **01** gives the command pod a ribbed taper, narrow neck and one framed pane.
- **02** gives the crew capsule fuller shoulders, two windows and a curved side hatch. The Orbiter view swaps
  this capsule into the same stack to compare silhouettes.

The new shells in `models.js` are visual proposals. `viewer.js` draws the comparison. Both keep the 1.2 m height.
The wider sides would need a fit and picking check before integration. Use a simpler distance mesh for flight.
No choice recorded yet.

## kit/ — the grammar of text elements ([`ELEMENTS.md`](../ELEMENTS.md), 2026-11-18)

Open `kit/index.html` (a file or served). The Assembly's two panels and a part card, with the game's real content, as
one set of roles in four dresses over the game's own frame. Bar: *Dress* (keys 1–5), *View* (Assembly, Role sheet,
Faces, Cockpit caution), *Sans* (the candidate faces, ELEMENTS.md § 7.1), *Power* (the launch button's colour), *Checks* (Squint, Grey, No pictures, Amber phosphor). Hover anything: the footer names its role. Stills (1258 × 702) in
`output/launchpad/mockups/kit/`: `<dress>.png`, `<dress>-sheet.png`, `plain-squint.png`, `plain-grey.png`, `panel-amber.png`, `caution-amber.png`,
`caution-white.png`, `form-terracotta.png`, `form-ochre.png`.
Bahnschrift (Windows) stands in for a sans the game doesn't bundle; `kit/faces/` holds five candidates (OFL, licences
beside them) for the *Sans* buttons and the *Faces* view. Stills `faces.png`, `form-<face>.png`, `plain-<face>.png`.

| Dress | What it is | Finding (ELEMENTS.md § 5) |
|---|---|---|
| **Today** | a still of v1.366 | one box for seven jobs, cyan for five |
| **Plain** | no costume: one face, no hue outside the three conditions | passes every test; the control case |
| **Form** | printed form, typed entries, dot leaders, stamps | printed/typed is label/value for free; Courier is wide |
| **Drawing** | lettered capitals, a parts list with item numbers, ruled tables | one weight: label and value are the weakest pair |
| **Panel** | engraved labels, ringed groups, lit keys, VT323 on glass | amber phosphor is the caution colour; glass type needs 15–17 px |

**Pick (D50, Caio 2026-11-18):** the roles as proposed; **Form** for the Assembly; the power's colour on the launch
button only; pictures on the parts. **D51:** the cockpit's caution is **B**, a lit tile outside the readout (the Cockpit caution view).
**D52:** the sans is **IBM Plex Sans** on the paper dresses and **B612** on the Panel (the mock-up opens in these;
stills `form-plex.png`, `drawing-plex.png`, `panel-b612.png`, `caution-b612.png`).

**`kit/assembly.html`** (2026-12-09, QUEUE D22; ELEMENTS.md § 6.4): the whole Assembly in the Form dress with the
game's own content at v1.396: the parts list folding by category, NEW until seen, a picture a row drawn from each
part's profile, and the right pane as D22's three tabs or as one typeset sheet (keys 1, 2). The bar holds every option
weighed (the first of each is the desk's pick), three careers, two designs, and *Checks* (Squint, Grey, Today).
**Its data block is generated:** `node mockups/kit/assembly-data.mjs` (from `explorations/launchpad`) boots the game
headless and rewrites it; run it again after parts or the pane's numbers change. Stills `assembly-*.png`
(`assembly-tabs.png` the pick; `-nogo` the Satellite in trouble; `-squint`, `-grey`; `assembly-folds.png`,
`assembly-marks.png`, `assembly-pictures.png`, `assembly-sheet-long.png` compare the options).
**Pick (D60, Caio 2026-12-09): the tabs** for the right pane. **D61 ("defaults ok"):** categories start shut with new rows showing; headings are capitals over a rule; the page's other defaults stand. **Round 2 (2026-12-09):** four harder presets in the bar (*Design*), *Deutan* and *Protan* checks, and three options for the Checks tab: *Shut row* (first caution + count), *Open row* (others quiet), *Stamp* (glyph + word). Stills now 1258 × 810: `assembly-tabs-worst*.png` (the Sounding, 9 cautions), `assembly-tabs-notopen*.png`, `assembly-tabs-stages*.png` (six steps, boosters, an action group), `assembly-stamps.png`, `assembly-tabs-nogo-deutan.png`, `assembly-1024.png`, `assembly-1920.png`; round 1's in `archive/2026-12-09-assembly-round1/`. _Open: the glyph on the stamps (my pick: yes)._ `kit/index.html` follows: its Form heading is the rule, and its role sheet has the fold and the new mark (stills `form-rule.png`, `form-rule-sheet.png`; `form-plex.png` is the bar, before).

**`kit/flight.html`** (2026-11-19, for Q477; ELEMENTS.md § 6.1): the flight HUD as the instrument panel on the same
roles, over the game's own climb and orbit. Bar: *State* (Climb all quiet, Caution, Warning, Orbit burn), *Phosphor*
(amber, green, white), *Figures* (VT323, B612 Mono, B612), *Key on* (Legend, Plate), *Gauge* (Bar, Pointer), *Checks*
(Squint, Grey, Today). Stills `flight-<state>.png` and variants.
**Pick (D53, Caio 2026-11-19):** "it's the right direction, i like vt 323"; round 2 made it smaller, with the panel
lower than the navball and a box for each stage. _Open: the phosphor; the gauge (my pick: Pointer if amber); how a
key shows it is on (my pick: Legend)._

**The Rollout** is in `kit/flight.html` (*Rollout*: All go, No-go): the same panel, the launch poll as lamps. Stills
`rollout-*.png`. **`kit/office.html`** (2026-11-19; ELEMENTS.md § 6.2): the **Program** and the **Debrief** in the
Form dress, with the game's own content; *Checks* (Squint, Grey, Today). Stills `office-*.png`.
**Pick (Caio 2026-11-19), on `office.html`:** "the readability is better, but I don't love the design--it feels
paper-themed, but not like paper at all". Not the office's look. _Open: the Rollout's poll._

**`kit/office.html` since 2026-12-09** (ELEMENTS.md § 6.3, D54, D59): it opens on the **Program as real documents**,
on the First station start's numbers. An in-tray of offers, three folders for the ways out, the calendar, the
balance, the diary and a memo; the centre sheet has six index tabs, all drawn (Missions, Contracts, Fleet, World,
Industry, Company). The Form dress above is kept in the bar as *Before (turned down)*. URL: `?tab=missions|contracts|
fleet|world|industry|company`, `&day=1` (a program on its first day), `&letter=1..4`, `&take=1|2`, `&pass=1..4`, `&hand=2`, `&open=1,2`, `&sites=1`, `&busy=1`, `&squint=1`, `&grey=1`, `&even=1`. Stills `program-*.png`, `day1-*.png`, `letter-*.png`, `take-*.png`.

**`kit/debrief-ab.html`** (2026-11-19; ELEMENTS.md § 6.3): the same Debrief two ways (keys 1, 2). **A** real
documents on the desk (a boxed report form, a ledger sheet, a carbon-copy annex, a routing slip for the commands).
**B** the screen is the page (no desk or cards; a grid, two inks, large numerals). Stills `debrief-a.png`,
`debrief-b.png`, side by side in `debrief-ab.png`.
**Pick (D54, Caio 2026-11-19): A.** "I like A, I think there's graphical work to be done so it looks more like real
docs but the concept is good." A's round 2 (aged sheets with folds, printed ink against typed ink, uneven typed
letters, each document its own stock, a staple, a clip, a received stamp, a blotter) is in the same file; *Even type*
compares. Stills `debrief-a.png`, `debrief-a-even.png`, `debrief-a-rounds.png` (before and after).
**Caio 2026-11-24:** "in general it looks really good. the routing slip I'm not so sure about, it seems to lack
weight for options to leave the current screen". The commands now three ways (*Commands* in the bar,
`?cmd=slip|fold|keys`): the slip, three file folders (default), a desk call box. Stills `cmd-fold-0.png`,
`cmd-keys-0.png`. **Pick:** _(Caio: folders or call box)_

## transitions/ — moving between screens, and the founding (QUEUE Q555, PLAYTEST #153)

Open `transitions/index.html` **served** (e.g. `python -m http.server` in `explorations/launchpad/`, then
`/mockups/transitions/`), Chrome, sound on. Motion is judged by feel, so try it rather than the stills
(`output/launchpad/mockups/transitions/`: the seal, filed, the front page, dawn). The rooms are `screens/`'s stills in
iframes (`&bare=1`); the sounds are Web Audio stand-ins for look & sound's. It walks every room once behind a cover at
load (~2 s), and keeps hidden layers at opacity .001: a layer at 0 isn't rasterised, so its first fade ran 3–4× late.
Animate only opacity and transform (an animated filter or blend over the whole picture repainted every frame: the dawn
ran 2.5 s late). **The build should keep both lessons.** Durations measured headless: doors 250, paper 305, camera 1104 ms.

| What | How it plays | Knob |
|---|---|---|
| **Everyday moves** (1–6) | **door** between rooms (the old room dims, the new one settles from 102 %); **paper** for the debrief (a sheet laid on the desk, taken off it); **camera** Assembly → pad (one zoom out from the rocket, ~1.1 s, a rumble) | *Everyday* 150–500 ms (default 250) |
| **Opening** (O) | the wordmark over the night pad while the world's names roll (where the ~1.5 s generation would hide), then the menu and the charter slide in; 3.8 s | full once, then 0.9 s |
| **Founding** (the charter's button, Enter) | signed, the seal stamped (thump, the charter jolts, an ink ring), *In force*, filed in a folder, the front page spins in (*The Fenfen Courier*), dawn over the site, the desk; 8.6 s | full once (or skipped once), then 1.8 s: seal, front page, desk |
| **Any key or click** | finishes whatever is moving at once, landing where it was going | |
| **Short transitions** | every move a 150 ms fade, the ceremonies' same beats as fades; on by itself under `prefers-reduced-motion` | |

Not in it: firsts and eras (the same front page, Q53's posters), the pad camera on the real 3D scene (the photo stands in;
it shows a rocket where the founding's dawn should be an empty site). *Slow ×4* is for looking at a beat.

**Pick:** _(Caio: the durations, door vs plain fade, the founding's length and beats; the knobs as they stand if silent)_

## identity/ — one visual identity for the screens (QUEUE Q73 → Q53, PLAYTEST #13)

Open `identity/index.html` (bar at the top: direction, screen, era) or the stills in
`output/launchpad/mockups/identity/` (`<direction>-<screen>-era<n>.jpg`, 1280×800). Same two screens in all three, with
the game's real layout (Program: a panel over the pad; flight: readout top left, toolbar top right, stages bottom left,
navball bottom centre, cards in a right column) over real frames from the game. Era 1 = Epochs 1–2 (1950s–60s, the
hardware's look, NOTES § "Part visuals"); "later era" shows how the same direction moves on ("later eras can shift the palette").

| Option | What it is | Later eras | Fits | Costs |
|---|---|---|---|---|
| **(a) Paperwork** | Mission-control forms: cream ruled paper, typewriter type (Special Elite / Courier Prime), rubber stamps, paper clips; done missions struck through in red | Computer printout: green-bar pin-feed paper, line-printer type; then clean laser print | The **notebook map** and logbook already look like this; strongest "a program run by people" feel | Paper over the 3D view is opaque and bright: the flight HUD needs care at night and in space |
| **(b) Instrument panel** | Gunmetal bezels with screws, amber phosphor CRTs with scanlines (VT323), backlit legend buttons that light up when on | Amber → the **terminal map's** green → colour glass-cockpit LCDs | Reads best over the 3D view (dark, high contrast); the flight HUD is natural as a cockpit | The Program screen looks like a console, not an office; long text in a pixel font tires |
| **(c) Mid-century poster** | Flat cream, navy, teal and red; bold condensed headings (Bebas Neue, Jost); cut corners and a starburst | Softens into the 70s–80s: rounded type, warm browns and oranges, stripes | The most distinctive and cheerful; strong for menus, headlines and the Debrief | Least "instrument"; big type costs space in a dense HUD |

**Mixes are possible** and maybe best: e.g. (a) for Program, Debrief and the logbook (the office) with (b) for the flight
HUD and map (the cockpit), with a shared palette. Fonts: the game uses system fonts only today; the chosen direction
either bundles its font files (a few hundred KB, no build step needed) or falls back to the system face named after it.

**Pick:** _(Caio)_ · W14's default (the mix) stands. **Plan 2026-10-29: UI.md § 4.1**: the office, mission control and the map are built; the flight HUD as the instrument panel is next (stills `panel-flight-era1.png`, `panel-flight-era3.png`).

## screens/ — the screens as places, not panels over the pad (QUEUE Q239 → W35, PLAYTEST #6)

Open `screens/index.html` (one button per screen) or the stills in `output/launchpad/mockups/screens/`
(`<screen>.png`, 1280×800). All five use W14's default identity, era 1. The plan and the build order are in
[NOTES § UI "Plan: real screens"](../NOTES.md).

| Screen | The place |
|---|---|
| **title** | the founding charter (the first-run gate) over a dimmed pad |
| **program** | the director's desk from above: letterhead, in-tray, the open folder with tabs, the last flight's photo, a clipping, certificates |
| **debrief** | the typed flight report on the same desk, a poster headline for a first |
| **mission** | the control room: ground-track wall, clocks, pads, four consoles (flight, network, trajectory, recovery and dispatch) |
| **assembly** | the assembly hall with blueprint panels (the catalogue by category, the specification in groups; vehicle's Q235–Q238) |

**Pick:** _(Caio; W35's defaults hold if silent)_

## builder/ — the builder's right panel as three tabs, and the aim (D22, D23 → Q237, Q286, Q340)

Open `builder/index.html` (design desk, 2026-10-12) or the stills in `output/launchpad/mockups/builder/`
(`checks.png`, `stages.png`, `part.png`, `aim.png`, 1280×800). Caio: the panel is "much too long... very confusing, and this is a
matter for better design, not more explanation". The build tools are a **toolbar on the view**; the panel is three tabs
that never scroll: **Checks** (the default: six verdicts for the chosen mission, each a plain line and its fix, one
opened at a time for its numbers; hover a row and its parts light up), **Stages** (hover a stage: its parts lit, the
rest dimmed, PLAYTEST #81), **Part** (click a part on the rocket: what it's for, a warning if it has one, options as
buttons, loads as bars, what it goes with). The rocket shows the problems too: the breaking joint ringed in red, an
arrow from where the air pushes to the balance point. The rocket is Caio's own trouble from 2026-10-12 (boosters on the
core's engine, no fins, a fairing); a flat drawing stands in for the 3D view; the numbers are illustrative.
**The aim (D23)**: the Checks tab's first line opens an overlay (`aim.png`): a job with its target, or your own aim in
up to three legs (orbit, land, come home), each with the program's guess and how far off it could be.
URL: `?tab=checks|stages|part`, `&part=<id>`, `&hl=<ids>`, `&open=<row>`, `&aim=1`, `&still=1`.

**Pick:** _(Caio; D22's layout holds if silent: the vehicle session builds from this page)_

## city/ — a city from the air (PLAYTEST #91)

Open `city/index.html` (drag to turn, wheel to zoom) or the stills in `output/launchpad/mockups/city/`
(`<layout>-<view>-<light>.png`, 1280×800, software renderer). Caio: the city is "a loose agglomeration of buildings that
look bad from far away and just sit on grass... a city-like distribution, more dense towards the center, with taller
buildings... without blowing the performance budget". Real 3D (three.js): the buildings are **one instanced draw** with
windows from the shader (lit windows at night), a baked contact shadow on the ground; the ground is a painted canvas
here (streets, blocks, houses, parks, river, ring road and highways; street lights at night).
- **A · grid** (New World): a tower downtown, mid-rise round it, houses to a ragged edge, industry on the river. ~9,400 boxes for 1.2M people.
- **B · old core** (Old World): a low old town round a cathedral, even courtyard blocks on rings and boulevards, a tower district *outside* the centre (from 1975), slab estates. ~3,800 boxes.
- **today**: `cityMesh`'s even scatter on grass (≤ 900 boxes), for comparison.
- **Era** 1960 / 1985 / 2010: towers 110 → 240 → 420 m, more of them, glass from the 1980s, the sprawl wider.
- **The far version** (40 km): only towers ≥ 70 m stay as boxes; the ground carries the rest.
- **Budget** (for the build): one draw, ≤ ~10k boxes (~100k triangles); in the game the ground would be a 512² land-use
  map (~1 MB) with streets and houses drawn by the ground shader, not a 4096² painting. Measure on the iGPU first.
URL: `?lay=grid|radial|now`, `&size=big|town`, `&era=1960|1985|2010`, `&view=low|climb|high`, `&light=day|dusk|night`, `&az=`, `&still=1`.

**Caio, 2026-10-13:** "city looks much better... big improvement, right direction"; roads "too smooth-even, the ring road apparently a perfect circle", dusk "very foggy", the old core "too even, looks like a wheel with spokes". **Round 2** (same page): a ring road that follows the land, wandering highways, country roads to villages; the old core warped (rings and sectors uneven, boulevards that stop at the old walls); dusk's haze halved. Farmland → PLAYTEST #95.

**Pick:** **both, by region**, era growth on (Caio, 2026-11-30: "yes ok" to this default). Built in v1.394 (Q394): each city takes A or B from the country it's in (the school's region), one in six the other way; notes/look.md § v1.394. The ring road, the highways and the river are not built.

## satellites/ — satellites that don't look alike (PROBES § 6; Caio 2026-10-13)

Open `satellites/index.html` (click a craft to turn it; `?sat=<id>`; `&env=1` adds reflections on a real GPU) or the
stills in `output/launchpad/mockups/satellites/` (`lineup.png` and one per craft, software renderer). Caio: "still
concerned that they will look samey... more shape variety that is not just cylinders. maybe some of the parts just need
to be smaller?" Thirteen craft after real ones (Sputnik, Explorer 1 and 6, Telstar, TIROS, a KH-7-like telescope,
Mariner 4, a 1980s comsat, Seasat, GPS, ATS-6, a gravity-gradient satellite, a Cassini-like truss craft), built only
from proposed parts and skins, against today's (the octagonal frame, the instrument package, side boxes, wings), each
next to a 1.8 m figure. Four directions, all shown (Caio: "yes, all four"):
1. **Smaller parts**: 0.3 and 0.6 m stacks and a kick motor; the first satellites were a ball or a pencil.
2. **Bus shapes from jobs**: sphere, faceted ball, spin drum (spinners must be round), bus with bays, box, open truss.
3. **Skins**: polished metal, gold and silver foil, cells as skin, white paint, thermal checks and stripes, black
   blankets; a material per part, by era and school, nearly free to draw.
4. **Signature appendages**: swept whips, paddles, a sunshade tube, a dish farm, a radar plank, a helix ring, a mesh
   dish on a truss, a gravity boom, RTG fins.

**Caio, 2026-10-13:** "they look good, but i don't want to take away the player design experience by having them be too readymade"; designed apart like the rover → **D24** (PROBES § 6.1). The craft are examples of what a player can build, not parts.

**Pick:** _(Caio; if silent: all four go into PROBES as § 6's variety rules and a slice S4 after S2: smaller stacks and
the kick motor first (cheapest, biggest change), then skins, then bus shapes, then the appendages with their jobs)_

## bench/ — the payload bench (D24 → PROBES § 6.1)

Open `bench/index.html` (real 3D: click a part on the craft or in the palette, drag to turn, paint faces) or the stills in
`output/launchpad/mockups/bench/` (`checks`, `stowed`, `fairing`, `bus-drum`, `part-wing`, `designs`; 1280×800). Satellites
are designed apart from the rocket, like the Rover yard, from parts, never ready-made:
- **Top bar**: the design, its mass and balance; **stowed / deployed / in the fairing** (the deploy animates: the
  yoke swings, the panels unfold one by one, booms swing and lock); the fairing it must fit (Orbiter or Lunar).
- **Left, the palette** by job: Power, Talk, See, Point, Move; hover for what a part does; era-locked parts greyed.
- **The bus is one frame** (Part tab with the bus selected): shape (sphere, faceted ball, drum, many faces, box, open
  truss), faces, size 0.3–3 m, height, and a **skin per face**: pick a swatch, click faces on the craft (gold, silver,
  polished, cells that make power, white, thermal checks, black blanket; each runs warmer or cooler).
- **Checks against the job** (D22's form, D23's aim): *has power in shadow too · talks home · keeps the camera on the
  ground · stays in its temperatures · balanced on its axis · fits the fairing* (folded), each a verdict and its fix.
- **Designs**: the program's payloads (a starter to copy, your own, a customer's ready-made one you only fly); on the
  rocket a payload is one block in the fairing.
**Round 2 (Caio, 2026-10-13: "looks good"):** trusses as triangle, square, hexagon or octagon, straight or tapered
(`truss-hex.png`); the wings unfold on hinges like an accordion from a pivot past the bus's edge, nothing through the
body (`unfold-1…3.png`); a **balance weight** on the adapter, one click from the balance check (`balance.png`,
`balanced.png`). More bench parts: PROBES § 6.2.
URL: `?view=stowed|deployed|fairing`, `&tab=checks|part|designs`, `&sel=bus|<part>`, `&shape=`, `&tn=3|4|6|8`, `&taper=1`, `&trim=1`, `&n=`, `&d=`, `&h=`,
`&on=` / `&off=<parts>`, `&open=<check>`, `&still=1`. Numbers are illustrative.

**Pick:** _(Caio; if silent: build from this page: the bench as a screen beside the Rover yard, after the pointing slice S2)_

### bench/free.html: free attachment and the views (D47 points 1 and 2 → PROBES § 6.4, QUEUE Q605; vehicle, 2026-11-13)

Open `bench/free.html` **and try it** (the feel of placing a part is the question, so the stills are only a record:
`output/launchpad/mockups/bench/free-*.png`). A second page, so the 2026-10-13 bench above stays as it was; skins,
stowed and deployed and the fairing are not in this one.
- **The frame** (FRAME tab, or click the frame): triangle, square, hexagon, octagon; width and height sliders; the top
  tapered down to 30 %. Parts keep their places as it changes.
- **Placing**: click a part in the palette, move over the frame, click to put it down. It goes anywhere on a face, and
  snaps to an **edge** or a **corner** near one (and to a face's middle lines); Shift holds the snapping off. Click a
  placed part to pick it up again (its base stays under the pointer; off the frame it waits at its last place);
  right-click, Delete or the red *Remove* box in the palette bins it; Esc puts it back.
- **Tilt**, in 15° steps, while held or just placed: A / D across, W / S along, Q / E about its own axis, X straight.
  A tilted part stands on a bracket tall enough that its base clears the frame.
- **Symmetry** is off; *2* and *all sides* make copies round the long axis, per part.
- **The view**: a part in hand shows its cone (camera, dish, panel, radiator, sensors) or its plume (thruster, kick
  motor). What stands in it is tinted and outlined red and the blocked slices of the cone are red; the PART tab says how much
  and by what. Every copy made by symmetry shows its own. A kick motor's thrust line is always drawn, with how far it misses the
  balance point.
- **The attitude** (top bar): ground-facing, sun-facing, spinning. The ground, the sun and the direction of travel are
  bench models round the craft (a desk globe, a lamp, a painted arrow); the *orbit* slider (or ▶) carries it round, the sun going behind the ground for about a third
  of the way. Each view is judged over the whole orbit ("sees the ground 14 % of the time").
- **Checks** only has rows for what is on the craft: cameras, panels, radiators, the dish, sensors, plumes, the thrust
  line, balance. Hover a row for its parts' views; *all views* shows every one.
Stand-ins: "home" is the ground below; twelve parts with plain shapes; a tilted part's body can still cross the frame at steep angles; a part picked up from a face the view hides
  jumps to a face it shows; the numbers are
illustrative (a cone is 43 rays). URL: `?n=3|4|6|8`, `&w=`, `&h=`, `&top=`, `&att=ground|sun|spin`, `&th=`,
`&demo=block|empty`, `&sel=<i>`, `&all=1`, `&tab=`, `&az=`, `&el=`, `&dist=`, `&still=1`.

**Pick (Caio, 2026-11-13):** "on the feel, a great improvement". Placing, tilting, stretching, symmetry and the attitudes
work for him. His notes, fixed on the page the same day: a tilted base sank into the frame; a part picked up vanished
and had no visible bin; the red outline and the thrust line were not seen (`?demo=block` now opens with the camera
chosen); copies showed no cone; the ground and sun should be bench models. Asked for and **not on the page**: a sphere
as a frame, more than one frame, balance weights built in, and what the frame holds inside. The plan takes them:
`notes/vehicle.md` § "Plan: the bench as its own builder, points 1 and 2".

**Pick:** _(Caio: how placing feels; the tilt keys; whether the snapping helps; whether the cones read. The plan in
`notes/vehicle.md` waits for it)_

## crew/ — how astronauts look (QUEUE Q72 → CREW.md part 1)

Open `crew/index.html` (bar at the top: style, shot) or the stills in `output/launchpad/mockups/crew/`
(`<style>-<shot>.png`, 1280×800). One scene: the capsule's open hatch on the pad walkway, the same pose (a wave), a wide
shot and a helmet close-up. Built from simple shapes in a raymarcher, so these show **proportion, materials and
shading**, not finished faces: "realistic" would get a modelled head in the game.

| Option | What it is | Fits | Costs |
|---|---|---|---|
| **(a) Cartoony** | Kerbal-like: a big head in a fishbowl helmet, stubby limbs, bright white-and-orange suit, big eyes | Charm and comedy; no uncanny valley; cheap to animate; a loss stings less | Clashes with the early-era hardware's realism unless the screens' identity bends too; a crew loss reads as slapstick |
| **(b) Realistic** | Human proportions, a silvered Mercury pressure suit, a shell helmet with a faceplate | Matches the hardware; a crew loss weighs what it did in 1967 | Costly to make convincing; up close it risks the uncanny valley (these stand-in faces show the risk) |
| **(c) Stylised human** | 1960s illustration / puppet-show: human proportions with simple forms, a square jaw, flat colour bands and ink outlines, a white suit with red trim | Fits the era's look and a lighter tone; faces stay readable small; the likely middle (ROADMAP § Design catalogs) | Flat shading has to match the game's lit 3D (an outline pass, or toon shading only on crew) |

**Pick:** _(Caio)_

## bodies/ — how each body looks (QUEUE Q71, round 2 Q207 → SYSTEM.md look briefs → Q80–Q85)

Open `bodies/index.html` (one button per view) or the stills in `output/launchpad/mockups/bodies/` (`<view>.png`,
1280×800). Each is drawn from its `SYSTEM.md` look brief, lit from the side so the terminator shows. These are one
proposal per body, not alternatives: pick, or say what to change. Real references are named, not copied in.

| View | From the brief | Real references (compare) | What the game's planet shader would need |
|---|---|---|---|
| **hesper** | a featureless cream-yellow ball, a bright haze limb, a soft terminator | Venus by Mariner 10 / MESSENGER (visible) | a haze limb and a thick-air terminator; no surface layer from space |
| **hesperUV** | chevron cloud bands (an instrument view) | Akatsuki's UV images | a second "UV" palette, only if a UV camera part exists |
| **enyo** (+ Pavor) | butterscotch and rust, dark basalt, white caps, a canyon scar, the shield volcano, a thin pink-tan limb | Viking orbiter mosaics; HiRISE's Phobos | the planet shader's land colours from a map (not Tellus's biomes), polar caps, a thin limb; small moons as lumpy meshes |
| **astraea** | charcoal grey, cratered, one bright salt spot | Ceres by Dawn (Occator) | Selene's crater field on a smaller body, one bright decal |
| **hyperion** | cream and ochre bands, a storm spot, rings tilted 27°, ring shadow on the clouds, planet shadow on the rings | Jupiter by Juno / Cassini; Saturn's rings by Cassini | a band texture (no ground), a ring disc with radial opacity and both shadows |
| **hypSky** | from Tellus: a bright point after dusk; a small telescope shows the rings | amateur telescope views of Saturn | planets as points in the sky (PLAYTEST #11), a telescope view later |
| **theia** | sulphur yellows, reds, black calderas, a plume over the limb | Io by Galileo | spotted colours, plumes as billboards or a small volume at the limb |
| **eos** | white ice, red-brown cracks, plumes in the south | Europa by Galileo; Enceladus's plumes by Cassini | crack lines on ice, plume volumes |
| **tethys** | a thick orange haze, a detached blue layer at the limb | Titan by Cassini; Huygens's descent | the haze as the body's whole look, a second thin layer above it; the surface only below the haze |
| **erebus** | pale pinks and tans, a smooth bright basin, dark reddish highlands, a tiny sun | Pluto by New Horizons (Sputnik Planitia); Triton by Voyager 2 | a map with one big bright region; the sun drawn small at that distance |

**Round 1 feedback (Caio, 2026-10-09, W20):** Hesper too featureless; Enyo's volcano a perfect ring, redder overall;
Astraea too much like the Moon; Hyperion too much like Saturn; Eos's lines unclear; Tethys featureless; Erebus needs
something distinctive. Round 1 stays on the page as the `r1-*` buttons; its stills keep their old names.

### Round 2 (QUEUE Q207, SYSTEM.md 1.1.0 § each body "Look, round 2")

Same page; the bar's first row. Stills in `output/launchpad/mockups/bodies/r2-<view>.png` (1280×800).

| View | What changed | Real references (compare) | What the game's planet shader would need |
|---|---|---|---|
| **hesper** | day side: cream with faint chevron streaks, the sideways-Y shape, a swirl and cold collar at each pole | Mariner 10 / Akatsuki UV, toned down | a cloud map (or procedural Y + streaks) under the haze limb; no ground from space |
| **hesperNight** | the night side glows dull red; dark cloud filaments and cooler highlands in silhouette; exaggerated | Akatsuki IR2; Parker Solar Probe WISPR (2021) | an emissive term on the night side (glow × (1 − cloud opacity) × highland mask), added before tone mapping |
| **enyo** (+ Pavor) | redder: rust and ochre dust, dark basalt; the volcano with an irregular basal cliff, three smaller shields in a row, the canyon east of them | Viking colour mosaics ("Mars as people picture it") | land colour from a map; the volcano and its row as **ground height** (GROUND.md's Enyo recipe), lit by the bump, not painted |
| **enyoVolcano** | the volcano from above at low sun: the cliff, overlapping off-centre calderas | Olympus Mons by Viking / Mars Express HRSC | the same height field at close range; the calderas need flat floors and steep walls in the recipe |
| **astraea** | lumpy and flattened (0.8 at the poles); a giant south-polar basin with a central mountain; equatorial grooves; salt spots in a young crater; faint blue-white streaks | Vesta by Dawn (Rheasilvia, Divalia Fossae); Ceres's Occator | the basin, mountain and grooves as ground height; the flattening is a render-only scale on the sphere (physics stays round, SYSTEM.md says so) |
| **astraeaSide** | the same body side-on: the flattened outline and the mountain standing out of the basin | Vesta's profile by Dawn | as above |
| **hyperion** | northern summer: bands and storm spot, the polar hexagon, the southern winter hemisphere blue; rings with a broad dark gap and a small moon in it (drawn ~15× too big to see), a braided bright outer ring | Jupiter by Juno (bands); Saturn's hexagon and blue north by Cassini; the F ring, Pan and Daphnis | a band texture plus a hexagon mask; a **season uniform** (the sun's latitude in the planet frame) that tints the winter side; ring opacity as a 1D radial profile plus the braid and the gap's edge waves |
| **hypWinter** | six years on: the north is winter, blue, with the rings' shadow across it; the rings seen from their unlit side | Cassini 2004–2005 (Saturn's blue north, ring shadows) | the same uniform; rings lit through their unlit face (thin parts glow, dense parts dark) |
| **hypSky** | from Tellus after dusk, with a telescope inset showing the new rings | amateur telescope views | unchanged from round 1 (a point in the sky; a telescope view later) |
| **eos** | scalloped crack chains (cycloids), two patches of jumbled ice blocks (chaos), four tiger stripes at the south pole with plume curtains over the limb | Europa by Galileo (cycloids, Conamara Chaos); Enceladus by Cassini (tiger stripes, plumes) | cycloids and chaos as decal maps; stripes a polar decal; plumes as a small volume (or stacked billboards) brightest looking toward the sun |
| **eosSouth** | Eos from below: the stripes with frost on their flanks, cycloids and chaos | Enceladus's south pole by Cassini | as above |
| **tethys** | haze thinned: dark dune belts, a bright highland, northern lakes, one glinting at the sun; the detached blue layer stays | Titan by Cassini VIMS (dunes, Xanadu, the 2009 Kraken Mare glint) | a surface map under a view-angle haze (thin at the centre, thick at the limb); a specular term masked by lakes |
| **erebus** | backlit: a dark disc in thin layered blue haze, the sun just hidden | New Horizons' departing image of Pluto | a forward-scattering haze shell with layered density; only matters when the sun is behind the body |
| **erebusAether** | Erebus and its companion at true size and distance: an irregular cellular nitrogen plain (no heart), a dark tholin belt, water-ice blocks on the plain's rim; Aether grey with a dark red polar stain | Pluto (Sputnik Planitia's cells, Cthulhu) and Charon (Mordor Macula) | a second body in the tree locked face to face; Erebus's map; Aether's cap as a polar decal |

**Not in round 2:** Theia (no change was asked; round 1's `r1-theia` stands), Pavor and Metus (unchanged).

**Pick / changes:** _(Caio)_

## schools/ — the hardware schools (QUEUE Q89, round 2 Q227 → POWERS.md → Q102)

### Round 2: Arsenal, Coastal, Mountain, Isle (QUEUE Q227, POWERS.md § "School briefs", D14; on the brief's defaults)

Same page, rebuilt: the bar now has three groups. **Orbiter** is the preset in all six schools side by side.
**Signatures** has every school's two designs in one row, then one view per school. **Pads** has all six schools'
pads; Mountain gets two, the early rail launcher and the later cove. Round 1's views are kept as they were (Cape &
Steppe signatures, the Cape and Steppe pads). Stills are in `output/launchpad/mockups/schools/r2-*.png`:
`r2-orbiters.png`, `r2-sig-all.png`, `r2-sig-<school>.png`, `r2-pad-<school>.png` (Mountain: `-mountain-rail`,
`-mountain-cove`). Round 1's stills are kept beside them.

As the brief asks, each school owns the four things a rocket is recognised by: the paint, the interstage, the bells
and the pad. The Orbiter keeps its outline in every school (the brief's limit); only what sits on it changes.

| | Paint and finish | Interstage cover | Bells, fins, nose | Signature designs | Pad |
|---|---|---|---|---|---|
| **Arsenal** | matte; olive lower stage, bare-metal upper stage panel by panel; white stencils (serial "DK-0714", "NO STEP"); a red-and-white striped band at each separation plane; a disc-and-chevron roundel | a solid skirt with a ring of **vent windows** (hot staging), darkened round them; the engine shows through | heat-stained (bronze to blue-purple at the lip) with thick rings; stubby thick fins with a bolted edge strip; a blunt nose with clamp bands | the squat **missile** with stubby fins; a core with **four cylindrical strap-ons with ogive noses** | a **terrace cut into a hillside**, the flame chute running downhill out of the side; the **road transporter-erector** caught raising the missile onto the table; a camouflaged lattice tower and its hinged umbilical mast; an earth-covered bunker with a blast door, a blockhouse with periscopes, the hall under a **camouflage net** |
| **Coastal** | satin white, **one pastel band** round the upper stage, pastel pin-stripes at the joints, "OURELLE" lettered down the lower stage; a rings roundel as the agency logo on the fairing | a smooth white skirt with a pastel stripe and a row of round vent ports | silver bells with a dark throat; black carbon nozzles on the solids; thin rounded fins; a bullet fairing with its split line | a core with **two big solid boosters**; the early **slim three-stage** | **rolled out standing** on a mobile launch table along twin rails from a tall assembly building; **no tower: four lightning masts**, two short umbilical masts; the deluge water tower; low white buildings, a glass control centre; jungle round the clearing |
| **Mountain** | **terracotta** lower stage and strap-ons, white above, a **saffron band at every joint**; a sun-and-rays roundel with "KANORA" under it | a **cone with a ring of separation bolts and four tiny spin rockets** | solid nozzles with a dark ribbed **flex boot**; liquid bells gold-tinted; square fins with saffron tips; a long pointed nose | the **rail-launched four-stage solid** (slim, big fins); a core with **six small strap-on solids** | early: a **tilting rail launcher**, a boom on a turntable on a terraced ridge above the sea, the rocket hung under the rail; later: a cove, a **tower-shaped shelter whose two halves have swung open**, a fixed umbilical tower |
| **Isle** | **matte black carbon** (the weave catches the light); decals everywhere: the rocket's name "STILL TESTING" along its length, two mission patches, a hue band under the fairing, the customer's logo; a southern-cross roundel | a flush black carbon band with a hue stripe | **many small copper bells** with print layer lines (nine under the slim one, seven under the medium one); thin carbon fins with hue tips; a black clamshell fairing with a white band | the **slim two-stage with its kick stage showing**; a **medium rocket with a wide fairing** | a **tiny pad on a green peninsula**, sea on three sides, cliffs; the rocket standing against its **strongback**; a hangar lettered "PAVA SPACE", a shed, a container office, one mast, **sheep** |

**What reads, and what doesn't:**
- In the Orbiter row, the six tell apart at a glance:
  - **by paint:** Cape's roll pattern, Steppe's green, Arsenal's olive and metal, Coastal's white with lettering,
    Mountain's terracotta, Isle's black;
  - **by interstage:** ribs, lattice, vents, smooth, the bolted cone, flush.
- The bells are the weakest of the four at the Orbiter's size; each school's colour is there, but small.
- Coastal's pastel band is pale by design (a pastel on satin white). I deepened it once and it still reads mostly from
  close up; the pin-stripes and lettering carry Coastal from afar.
- Mountain's rail launcher hides much of its rocket behind the boom from most angles; the still is side-on.
- Lettering uses a 3×5 pixel font, so it reads as stencil and decal, not typography.

**The brief's questions, on their defaults:**
1. Coastal's pad is the towerless pad with lightning masts and a vertical rollout (not "a gantry that rolls away",
   which Cape already has).
2. Mountain's rail launcher is look only (the caption says so).
3. Isle's rockets carry a joke name ("STILL TESTING") and a customer's logo.
4. This round.

**Speed:** each view compiles its own small program (`#if VIEW`), with one `map()` call site and loops that can't
unroll (as Q226 did for the suits). The first view shows ~1.3 s after load, every other view in under a second.

**Pick / changes:** _(Caio: **W34**)_

### Round 1 (QUEUE Q89; Cape and Steppe, approved as W21)

Open `schools/index.html` or the stills in `output/launchpad/mockups/schools/` (`<view>.png`, 1280×800). The Orbiter's
outline is the game's own (its parts' profiles exported from the sim); only surface, finish, paint and roundel change
between schools, as POWERS.md allows. Roundels use generic colours here; in the game each power tints its own.

| View | Cape | Steppe |
|---|---|---|
| **orbiters** — the same preset | white with the black roll pattern; a closed, ribbed black skirt over the upper engine; a stripes-and-stars roundel | grey-green enamel panel by panel, seams; an open lattice interstage (the upper engine shows through); one big star on a disc |
| **signature** — a design per school, from normal parts | tall and slim: three stacked stages with ribbed skirts, a capsule and a tower on top | a core with four conical strap-ons leaning in, each on four small bells |
| **capePad / steppePad** — the pad | a tall fixed service tower with swing arms, a flame trench, the crawlerway | rolled out lying down on rails on a transporter-erector, a flame pit, a launch table with four arms that fall back |

What Q102 would need in the game: a `school` style parameter read by `partBody` for paint, finish and the interstage
cover (skirt or lattice: a cover drawn around an exposed upper engine, outline unchanged); roundel decals from the
existing roll-pattern machinery; the signature stacks as preset designs for rivals; the Steppe pad's horizontal
rollout as a new pad animation (the rig code, `buildRig`).

**Pick / changes:** _(Caio)_

## heads/ — the head inside the helmet (QUEUE Q220 → D11, CREW.md § Part 1)

Open `heads/index.html` (bar: one sheet per head, or *Side by side*) or the stills in `output/launchpad/mockups/heads/`
(`sheet-a.png`, `sheet-b.png`, `sheet-c.png`, `sheet-compare.png`; 1280 wide). Each sheet: a close-up on the pad, the
whole figure, true-size **48 px** thumbnails (the five expressions, then the roster) and the five enlarged ×2 with the
pixels kept, the five **flight portraits** (neutral, grin, grit under high g, alarm, wonder at a first sight) and a
**roster of six** (the same six people under each head: hair style and colour, nose, brow weight, skin tone, one
moustache). The suit is the crew mock-up's placeholder, not a school's (suits are `suits/`). Faces are painted in head
space, as a texture would be in the game; the portrait's light colours alarm red and wonder blue (a planet in the visor).

| Option | What it is | Reads at 48 px | Costs |
|---|---|---|---|
| **(a) Ligne claire** | Tintin: a slightly big round head, dot eyes, brows and a one-line mouth carry the face, hair a flat silhouette with an inked edge, two flat bands of shade | **best**: dots, brows and hair shape survive; the roster tells apart by hair and skin | cheapest: a sphere-ish mesh and a face texture per expression; the nose needs an ink hook to show |
| **(b) Puppet** | Thunderbirds: a big head with flat temples, cheek planes, a square jaw, a brow ledge, a block nose; glass eyes that turn, lids that close; a satin sheen | **worst**: the glass eyes and lids vanish; the head is a beige block | dearest: it needs a sculpted mesh (primitives make it a mask, as here) and per-eye rigs; strongest on the close-up |
| **(c) Toy peg** | a tall rounded cylinder (taller than wide), the face printed on, the hair a clip-on piece, a plastic glint | good: printed features as clear as (a); the hair piece carries identity | cheap like (a); **the clip-on hair is the most LEGO-like part** (no stud, real skin tones and a head 1/6 of the body keep it off the minifig); painted hair would make it a wooden peg doll instead |

Notes: expressions are brows + eyes + mouth only (no head turn); grit pulls the features down and clenches the teeth; on
(a) and (c) wide eyes add whites, a squint is a line. Under any suit with a cap (Apollo's Snoopy cap, the Sokol hood)
the hair silhouette, the roster's main tell, disappears: then skin, brows and a name tag have to carry it.
Default if silent: **(a)**, as D11 recommends.

**Round 2 for (b), art deco** (Caio 2026-10-10: the round-1 puppet "is not what i expected and does not look good"; go
faceted and chiselled, not a round head; one face many ways): `heads/deco.html`, stills `deco-all.png` (also
`deco-1-3.png`, `deco-4-6.png`). One face (Ada Marsh) as a polyhedron (mirrored planes, an eye band under a brow
ledge, a wedge nose, a hair shell), six treatments: **1 carved block** (few planes, flat-lit lacquer), **2 chiselled,
inked** (more planes, two tones, ink on every facet edge: W19's ink on a cut head), **3 Lempicka** (softened edges,
warm light, cool shade), **4 streamline** (planes rounded into a keel, grooved hair), **5 ziggurat** (inked, stepped
hair), **6 bronze** (enamel eyes; loses skin tone). Each: 3/4 in the helmet, front and profile studies, grin, alarm,
48 px. Seen so far: 1, 3 and 4 read as faces at 48 px; the inked ones (2, 5) turn to noise small and the eye band
still hints at glasses.

**Round 3 for (b)** (Caio's brief, 2026-10-10: art deco after Lawrie's Atlas, Mukhina, Lempicka, The Incredibles,
Thunderbirds' proportion; and "round 2 still started from a sphere": its planes sat tangent to an egg, so chins
receded): `heads/deco3.html`, stills `round3-sheet.png`, `round3-study.png` (`?view=study`: the chosen cell big with its
expressions; `?cut=&eye=&fin=` picks the cell). The head is a **block**: a flat front, the forehead tipping back, cheek
planes, a jaw wedge, the chin as far forward as the lips, a prism nose, a brow ledge over deep sockets, a sculpted
hair cap with V grooves. Expressions are sculpted (brows tilt, cheeks lift, the jaw drops, the mouth is a carved slot,
teeth a block). The sheet: a 3 × 3 grid, cut (soft ~6 / mid ~12 / hard ~20 face planes) × eyes (painted dot, bare
carved, painted iris); the chosen cell (**mid × painted iris**, default) in matte wood, satin lacquer, bronze; its five
expressions; in the helmet and at 48 px. Seen: mid and hard read as carved deco heads; soft loses its brow ledge to the
rounding and looks like a mannequin; at 48 px the eyes go to shadow (the brow carries the face), and the dot reads
more clearly than the iris. All three finishes work; bronze loses skin tone.

**Round 4 for (b)** (Caio's brief: carve, don't assemble; match the references' construction): `heads/deco4.html`,
still `round4-shape.png`. The references are Caio's files in the repo's `intake/` (Vera, a carved wood bust; Lawrie's
Atlas; a Thunderbirds puppet; Mr. Incredible); the page shows them beside the head but **they are never committed**
(copyrighted, public repo); from a worktree, `?intake=<file URL of the main clone's intake/>`. Mass first (a cranium
egg smoothly joined to a narrower jaw, a forward chin and brow, a wedge nose on the forehead's line), then 10 cutting
planes as smooth intersections (sharp at cheekbones and jaw line, bevelled elsewhere), then features cut in (sockets
with an almond eye, a mouth groove, an upper lip, a lower lip plane), the neck joined after the carving. Hair one mass
with four grooves. Neutral only, front and profile, **for shape approval** before expressions, roster and helmet.

**Round 5 for (b)** (Caio: round 4 "the right track"): `heads/deco5.html`, still `round5-shape.png`; ¾ (the main view),
front and profile, each beside three intake references at the same angle (new profile references added by Caio). On
round 4's mass: a side plane with the cheekbone and jaw line running back to carved ears (the hair now stops above
them), open eyes (a carved upper-lid ledge, painted iris, a catchlight), lips wrapped round the mouth's curve, a nose
base with nostril wings, a shorter thicker neck (Thunderbirds' ratio) and a broader jaw, painted warmth and tinted lips.

**Pick:** _(Caio)_

## faces5/ — MakeHuman's face simplified into planes ([`FACES.md`](../FACES.md) § 10)

`faces5/index.html` (2026-11-10): faces3's MakeHuman head (it loads `../faces3/mh-head.js`) with its skin merged into
a few hundred flat planes; every corner is still a MakeHuman point, so all sliders and expressions work. **Edit**:
*Planes: few–many*, *Edge lines*, the person and feature sliders. **Sheet**: twelve generated people.
URL: `?mode=edit|sheet`, `?dna=F5:...`, `?seed=`. Stills: `output/launchpad/mockups/faces5/` (`average.png`,
`average-few-planes.png`, `sheet.png`, `man-smile.png`).
**The nose bridge is one built plane** (house style, step 1): a four-cornered strip from the brow line to the tip that
the plane-cutting may not break up; *Nose bridge: natural–one plane*, *Bridge width*, *Bridge: even–wider at the
tip*. Stills: `nose-plane-closeup.png`, `nose-plane-front.png`, `nose-plane-many-planes.png`, `sheet-nose-plane.png`
(the earlier `nose-flat-*` stills are the first attempt, which Caio rejected).
**The nose's underside is a second built plane** (step 2): from the tip back to the nose's base, the nostrils closed
over; with the bridge and the two sides the nose is a prism of four planes. Stills: `nose-under-closeup.png`,
`nose-under-front.png`, `nose-under-many-planes.png`, `sheet-nose-under.png`. **Parked** (Caio preferred the bridge
alone); `?under=1` shows it.
**The brow is one straight ridge** (step 3) out of the bridge's top corner, overhanging the eye: *Brow: natural–one
straight ridge*, *Brow overhang*, *Brow: outer end down–up*. Stills: `brow-ridge-closeup.png`, `brow-ridge-front.png`,
`brow-natural-front.png`, `sheet-brow.png`. Corrected 2026-11-11 (the first ridge made every face scowl): the plane
under the brow is now a level band between the ridge and the upper lid's crease, ending on the bridge's edge.
Stills: `brow-band-closeup.png`, `brow-band-front.png`, `sheet-brow-band.png`.
**The brow's expression** (2026-11-11): the ridge runs through three kept points (inner end, middle, outer end) with a
height slider each, and buttons for neutral, resolute, angry, afraid, surprised, sad. Still: `brow-moods.png`.
**The lids and the eyes** (step 4, 2026-11-11): the lid's edge is a built six-cornered opening laid just outside the
eyeball, so the ball no longer stands proud; *Upper lid* and *Lower lid* sliders, set by the mood buttons with the
brow; *Iris size*. Each eye is built round its own centre (faces whose head MakeHuman had moved sideways had one
blank eye). Stills: `lid-moods.png`, `sheet-lids.png`, `sheet-lids-surprised.png`, `lids-range.png`,
`sheet-before-lids.png`.

**Pick:** _(Caio: is this the direction?)_

## faces4/ — MakeHuman's people drawn through the cage ([`FACES.md`](../FACES.md) § 9)

`faces4/index.html` (2026-11-10): faces2's cage bound to faces3's MakeHuman head (it loads `../faces3/mh-head.js`).
MakeHuman's sliders and macros move the cage; the cage keeps *Planes* and the creases. **Edit** (a *cage* box shows
the lattice) and **Sheet**. URL: `?mode=edit|sheet`, `?dna=F4:...`, `?seed=`. Stills: `output/launchpad/mockups/faces4/`
(`average.png`, `average-closeup.png`, `sheet.png`, `sheet-carved.png`, `man-smile.png`). The mechanism works; the
mid-face ripples and the nose is weak (FACES § 9).

## faces3/ — the face engine on MakeHuman's shape library ([`FACES.md`](../FACES.md) § 8)

`faces3/index.html` (2026-11-10): MakeHuman's head, feature sliders, sex / age / population / weight macros and
expression units (CC0, public domain) under faces2's light and paint. `mh-head.js` is the baked data; `bake_mh.py`
makes it from a MakeHuman checkout. **Edit**: about 160 sliders in folded groups, *Exaggerate*, a view that turns.
**Sheet**: twelve generated people. URL: `?mode=edit|sheet`, `?dna=F3:...`, `?seed=`. Stills:
`output/launchpad/mockups/faces3/` (`average.png`, `sheet.png`, `sheet-exaggerate-2.png`, `old-man-smile.png`).
Realistic, not yet carved; FACES § 8 lists what was seen and the open style question.

## faces2/ — the face engine, second construction ([`FACES.md`](../FACES.md) § 7)

`faces2/index.html` (2026-11-10): the same idea as `faces/` below (a house head, genes, generated faces) on a different
construction: one control cage whose rows and columns are the face's own lines, subdivided into the skin
(Catmull–Clark with creases). **Edit**: 55 sliders by region, a ¾ view that turns under the mouse, front, profile,
48 px; *Planes* runs from a soft modelled head to bare carved planes; a *cage* box shows the lattice. **Sheet**: twelve
generated faces. URL: `?mode=edit|sheet`, `?dna=F2:...`, `?seed=`. Stills: `output/launchpad/mockups/faces2/`
(`house.png`, `house-closeup.png`, `house-carved.png`, `cage.png`, `sheet.png`). A first pass; FACES § 7 lists what is rough.

**Pick:** _(Caio: is this construction the one to continue?)_

## faces/ — the face engine's lab (D12 → [`FACES.md`](../FACES.md) § 4, stages F0–F1)

`faces/index.html`: round 5's carved puppet head (`heads/deco5.html`) as the **house head**, with 35 identity genes
(head, brow, eyes, nose, cheeks, mouth, jaw, ears and neck, asymmetry), each a byte inside a hand-set safe range
(128 = the house value). The default genome matches round 5 to within one colour level (checked pixel by pixel).
Tabs: **Edit** (sliders by region, ★ for those that read at 48 px; three macros, *heroic–delicate*, *lean–broad*,
*age*; ¾, front, profile and 48 px; DNA `LP1.<hex>` copy and paste), **Breed** (a grid of 12: click the ones you like;
the next generation crosses regions between picks, mutates, keeps the first two picks; picks are saved in the browser
and copyable), **Ranges** (every gene at both limits on the face in the editor; `?size=`, `?gene=`).
URL: `?mode=edit|breed|ranges`, `?dna=`, `?seed=`. Stills: `output/launchpad/mockups/faces/`.
Ranges were widened about ×1.6 after the first test (most genes were invisible) and narrowed where a corner broke:
cheek hollow (a round dimple), chin projection (a knob), cheekbone height (a crease), jaw width, mouth projection.
Until F2–F4 tune their regions, random faces move brow, eye, nose, cheek and mouth genes at 45 % of their range.
**The nose in parts** (Caio: the tip was separate from the nostrils, the nostrils moved with the bridge, the tip too rigid):
a bridge (the old wedge), a tip lobule at its lower corner, wings on the face (no longer on the bridge) and an alar
rim joining tip to wing. Six new genes, appended so older DNA still reads: tip square–round (round also softens the
bridge's lower edges, never the ridge), tip size (button–bulb), tip width, tip projection, wing flare, wing size.
A floor just above the upper lip keeps any nose off the mouth. Edit has close-ups (nose, eyes, mouth, ear; front, ¾,
profile); the nose genes test in close-up. Still: `faces/nose-types.png` (house, button, bulb, hawk, broad).
**Profiles and cheekbones** (Caio's notes): *forehead slope* now leans the forehead itself back above the brow (the old
gene, which mostly moved the nose root, is renamed *nose root*); *lower face projection* pushes mouth, chin and jaw
front forward or back; *cheekbone prominence* swells the face itself along the zygomatic line, under the outer eye and back
along the arch to the ear, soft above and steeper below into the hollow (a separate mass read as stuck on, Caio: "needs
to feel more like underlying structure"); the cheek hollow's range is four times deeper. 44 genes.
**Lips and the reach test** (Caio: deco lips are a defined line, not plump; Mr. Incredible should be reachable): *lip
edge* soft–crisp (crisp cuts the lips flat in front with a sharp border), *lip colour* (fades to skin), lip fullness
down to almost nothing, thinner house lips; narrower nose limits (tip, bridge, wings); *jaw mass* (down and out),
*chin size*, *planes: crisp–soft* (deco to Pixar), wider jaw, face length, chin and neck ranges. Bugs found on the way:
the nose-root plane ran down through the nose (now the ridge sits on the forehead's line and the plane stops above
the bridge), the neck's end cut sliced long jaws flat, and the cheek planes met in a keel under a big jaw (they now
recede below the nose when the jaw is heavy). Edit has **Presets** (the Mr. Incredible-like reach test, a deco face,
three noses). Still: `faces/reach-mr-incredible.png`. 49 genes.
**Eyes** (Caio: the recess was a spheroid; Mr. Incredible's socket is bound by the nose on the inner side, meeting the
brow in a hard line, softer below into the cheekbone and outward; lids are 3D; eyes are spheres): the eyeball is a
sphere; the lids are shells over it (the upper margin arched, the lower gentler, rounded edges); the socket is hard
under the brow, soft below and outward, and the nose is put back after it is cut so the nose's side is the socket's
inner wall. New genes: lower lid height, lid thickness, socket softness; upper-lid weight now moves the real lid.
Still: `faces/eyes-ranges.png`. 52 genes.
**Lid shapes** (Caio: the upper lid line should curve more; the lower lid shows as a thinner band; eye-shape references):
the margins are curves between two corners; *upper lid: round–almond*, *lid peak: inner–outer* (almond vs downturned),
*lid fold: hooded–deep-set* (the upper lid is a thick band ending in a fold, thin recessed skin above it under the
brow); the lower lid is a band half as thick. The Mr. Incredible preset was retuned against his profile (sloped
forehead, long nose off the brow, recessed mouth, big forward chin); his neck still reads as a column. 55 genes.
**The mouth as an edge** (Caio, after Lawrie's Atlas: the lips start at the edge; under it a face tilts back to the
slit, steep for Mr. Incredible, broad for Atlas; the edge's shape is the mouth's shape; no red above it): each lip is
a ridge, skin sloping down to the edge and the lip's face tilting back to the slit. Genes: *upper/lower lip tilt*
(broad–steep), *upper/lower lip height*, *Cupid's bow*, *corners down–up*, *lower lip forward*; *lip edge* softens
the ridge. The tint fills only between the edges. Eye depth reaches deeper; a heavy jaw's sides stand upright (a
broad chin, not a point). 60 genes.
**Lips in profile** (Caio's line drawing): the upper lip is one straight slope back from its edge to the slit; the
lower lip is a roll, round on top, tucked under to a defined bottom edge, the skin falling back into the fold. New
genes *lower lip: full–rolled in* and *lower lip tuck*; the house lips are ~30 % taller; the philtrum is a shallow
dent (the old slot cut a thread on long faces); close-ups follow the face's length. Still: `faces/lips-profile.png`.
61 genes.
**Integration** (Caio: Mr. Incredible's nose is continuous with forehead and brow; his chin and jaw are integrated,
ours blocky): *nose root: notched–flush* carries the forehead's line down onto the bridge (the socket used to cut a
notch); *planes: crisp–soft* now also softens the bridge's edges, the jaw, the chin and the chin–jaw join, and a
softened plane stands off by what its rounding takes away (before, soft faces shrank behind their features). 62 genes.
**Variation and the bell head**: an *epicanthic fold*; early paint (a 10-tone skin ramp with matching flush and lip
tint, hair and iris palettes; F6 refines them); a *masculine–feminine* macro; a **Roster** tab of 12 hand-made
archetypes across sexes and regions (one person each, not an average; still one hair shape for all until F5).
From Caio's front reference of Mr. Incredible: *crown width* (a dome), a softer skull-to-jaw blend on soft faces,
*forehead forward* (brow and forehead pushed out as one mass, the eyes left deep under it); two creases removed
(the joins of the face-length stretch and of the cheek planes' recession were kinks). Stills:
`faces/roster-archetypes.png`, `faces/reach-mr-incredible.png`. 68 genes (65 identity + 3 paint).
**The second reach test** (Caio's deco sculpture of a woman: softer, still in the style): a *Deco woman* preset and
a *brow arch* gene (it arches the socket's top too, which is the visible brow line). Fixed on the way: the two
macros Delicate–heroic and Feminine–masculine had their labels backwards; deeper skin got a browner lip; the nose's
flush no longer paints a pink ball on round tips; the flush root has rounded edges and runs down the bridge (no
step); the cheekbone and forehead cuts get the softness compensation too, and eyes sink with softness; the socket's
outer wall stays closed. Still: `faces/reach-deco-woman.png`. 69 genes.
*Nose front: modelled–flat* (Caio: her nose's front is flat, no bulges or recesses) trims the whole nose to one plane
on the ridge's line and drops any hump or dip. 70 genes.
**Nose root and hair** (Caio: the root read as a box under the skin; a line under the brow): the flush root takes the
bridge's own cross-section, ends at the brow and blends wide; the forehead plane's stop (which kept it off the nose)
is smooth and drops with a flush root, which removed the line. **Hair library** (F5 begun, 1950s–60s): *hair style*
picks one of 7 carved masses: swept (the house), Thunderbirds quiff, crew cut, receding swept back, flipped bob,
bouffant, curls. Still: `faces/hair-styles.png`. 71 genes.
**One hair done right, age, a nose fix** (Caio): the *Thunderbirds quiff* rebuilt from its profile (the front rises
straight up off the forehead and curves back; its sides follow the skull; strands combed straight back);
*wrinkles* (forehead lines, crow's feet, the nasolabial fold) and *bags under the eyes* (with the crease below), both
driven by the Age macro, which also greys the hair; a long nose over a short philtrum is now shortened as a whole
rather than clipped (the clip left a hole in Mr. Incredible's tip). Stills: `faces/hair-thunderbirds.png`,
`faces/age.png`, `faces/nose-mr-incredible-fixed.png`. 73 genes.
**Structural round** (design desk, FACES 0.1.3; QUEUE § Proposed): **speed** (as `suits/`: one loop and one `map()`
call for the march, normal, shadow and occlusion; `ZERO` loops; big views in scissor strips): ~7 s to first picture
headless, ~1 s per later view. **Pass 1, puppet-studio light**: a soft key, a fill from the other side at about a
third, a rim from behind, occlusion over a longer range; the darkest skin now sits in the sockets, under the nose and
under the jaw only. Still: `faces/studio-light.png` (old light bottom left).
**Pass 2, hair grown from the skull**: every style is now a thickness over the head's own surface (the head without
its ears, so a bob covers them): zero at a sculpted hairline, rising over a long ramp, thin at the temples and
sideburns, full on top; grooves and partings carve the thickness. The first ramps were short and left a ledge with a
dark underside; now hair and skin are one surface and the hairline is a colour edge. Stills:
`faces/hair-from-skull.png`, `faces/hairline-closeup.png`.
**Pass 3, proportions and pushed signatures**: five new genes with wide ranges: face length (the whole head, about
the eye line), eye line low–high, nose-to-mouth gap, cheek mass (hollow–full) and flesh (lean: hollow cheeks and
temples; fleshy: full cheeks, jowls, a soft double chin). Randomise and a fresh Breed grid now use the **signature
generator** (FACES § 3 "Extremes"): a shape language (square and heroic, round and kind, long and dry, comic), its quiet
base, and one to three signature features from it pushed to 85–100%, the first always one that changes the outline
(jaw, chin, forehead, face length, flesh, block, round, pear or dome head...); the rest stay near the house face or a
roster archetype. Each tile names its language and features. The reach-test faces show in the Roster as landmarks.
Check (`?mode=breed&same=1`: one hair and one skin for all; greyscale; 48 px), six seeds: 8–10 of 12 told apart per
row; the long, narrow, dry faces are the cluster that still look alike. Soft planes round the face back and leave the
eyes standing proud, so the soft signatures carry eye depth (sinking the eyes in the shader instead lost Mr.
Incredible's eyes in his socket). Stills: `faces/proportion-genes.png`, `faces/signature-generator.png`,
`faces/distinct-48px-grey.png`. 78 genes.
**Pass 4, nose and mouth wrap the head**: the wings sit further out (about twice the bridge's width at the house
flare; 1.8× on the house face, 2× on the deco woman, more on Mr. Incredible), flatter lobes joined to the tip with a
tight blend, so a crease parts them, and meeting the cheek in a crease, not a fillet. The mouth wraps round the face
twice as hard (its corners curve back seen from above). A fourth close-up view, **from above** (43° down), in Edit.
Stills: `faces/nose-mouth-wrap.png` (house, Mr. Incredible, deco woman: nose and mouth, four views),
`faces/from-above.png`.

## suits/ — the suit lines by school and era (QUEUE Q199, round 2 Q219, the other schools Q226 → CREW.md § "The suit brief, round 2" and "…the other five schools")

### The other five schools (QUEUE Q226, CREW.md 0.2.7, D13; on the brief's defaults)

Same page. The bar now picks the **school** first (Cape … Foundry), then its suits. *This school* draws the picked
school's suits walking out, and *Every school* draws all 27 in one grid: a row per era, a column per school. Foundry's
surface suit gets its own column in the spacewalk row, and Foundry has no early or middle suit. The three checks now run
on every school in that grid, so each row compares one era across all the schools. Stills are in
`output/launchpad/mockups/suits/`:
- the sheets: `r3-sheet-all.png`, `r3-check1-silhouettes.png`, `r3-check2-grey.png`, `r3-check3-48px.png`;
- per school: `r3-<school>-lineup.png`;
- from behind: `r3-arsenal-eva-back.png` (the flag on the door), `r3-isle-eva-back.png` (the fleet number),
  `r3-foundry-surface-back.png` (the suitport);
- close-ups: `r3-arsenal-early-close.png`, `r3-coastal-early-close.png`, `r3-coastal-middle-close.png`,
  `r3-mountain-eva-close.png`, `r3-isle-early-close.png`, `r3-foundry-eva-close.png`.

| School | Built from (each school's hoses go in where the brief says) | Early | Middle | Late | Spacewalk |
|---|---|---|---|---|---|
| **Arsenal** | military issue: harness webbing, a flag patch on the arm, canvas shading; a connector and hose **at the side of the hip** | olive coverall, **capstan tubes** down the limbs, a G-harness, a **bone dome** with its tinted visor pushed up and a **rubber oxygen mask** (no faceplate), its hose down to the hip | sand, **red diamond-quilted** chest, shoulders and knees, a belt, **pockets down the shins**, a white helmet with a **red visor frame hinged up** | gunmetal, **armour plates** on the knees, shins, forearms and chest, a red band, a dark shell with a **gold sun strip** on the visor | Feitian-like: Orlan's rear-entry body, squarer, the helmet **domed on top**, a **light bar** on the brow, gunmetal and red bands, **the flag big on the back door** |
| **Coastal** | smooth glossy panels and colour blocks; **one big round teal connector at the hip** | pale teal with a **white yoke** and white boots; an **egg-shaped helmet** with a round **porthole** | white, **appliance-corner shoulders**, the **helmet growing out of the suit**, a wraparound visor, **one teal band** round the chest and down the outside of the legs | blue-grey, padded at the shoulders and hips only, a **teal seam line** down every limb and the body sides | white, a bubble with a teal neck ring, **pods**: a backpack pod with a teal clip band, a teal chest pod, teal tool pods on the thighs |
| **Mountain** | light and matte; a **saffron sun disc on every helmet's crown**; the hose goes **over the shoulder** | ivory, **narrow quilting** with every fourth segment saffron, a **letterbox visor** | saffron, quilted, white straps with **deep green pull-tabs** (waist, wrists, knees) | pale gold with indigo cuffs and boots, the slimmest suit, an **open cap-like shell** with a light visor | white and saffron, the smallest spacewalk suit, its pack **folded flat**, **saffron rays painted round the visor** |
| **Isle** | outdoor gear, matte; a hose **at the front of the right thigh** | navy, **baggy** (surplus), rolled sleeves, hiking boots, **hand-sewn patches**, **repair tape**, a helmet **painted over by hand** (olive showing through) with a stencilled "14" | forest green **ripstop** (grid, taped seams), a black **climbing harness** with a carabiner, black shell, **dark visor** | black, **hi-vis side panels** and cuffs, **sponsor decals** on the chest, arms and thighs, a yellow decal on the helmet, dark visor | light grey, a plain boxy pack with **fleet number "07"** on its back, a yellow **rental tag** at the wrist, a scuffed shell |
| **Foundry** | tailored, flush, no hardware on show; **one umbilical at the right thigh** | none | none | **launch**: white, **black side panels** on body and limbs, black boots and gloves, a one-piece helmet with a **flush black visor** | **spacewalk**: the launch suit with **raised white thermal bands** at the joints, a slim pack, a **gold visor with a display** inside. **Surface**: bulky and rigid, a big dome, a **stainless suitport plate** with its hatch ring on the back |

**The checks:**
1. **Silhouettes.** Each era's row can be told apart at the walkout. Three pairs were weak, so I strengthened them:
   - Coastal early against Mountain early (both slim, with small round helmets): Coastal got the egg helmet, and
     Mountain's quilting roughens its outline.
   - Arsenal spacewalk against Orlan (the brief makes Feitian Orlan's lineage): the domed top, the wider waist and
     the light bar separate them a little, but **the flag on the back is what truly tells them apart**.
   - Mountain's spacewalk suit is now visibly the smallest in its row.

   The weakest pair left is **Coastal late against Isle late**: both are close-cut suits with round helmets.
2. **Grey squint.** Every row spreads from dark to light: early runs navy, olive, orange, silver, teal, ivory; late
   runs black, gunmetal, grey-green, orange, white. The middle row has three whites (Cape, Steppe and Coastal, as the
   brief allows). In grey they separate by shape: the bubble, the hood and case, the square shoulders.
3. **48 px.**
   - **Survive:** Arsenal early's mask, the red quilting, Coastal's band, Mountain's banded quilting, the saffron suit,
     Isle's patches, the hi-vis and decals, Foundry's black sides.
   - **Lost:** Coastal late's seam line; Foundry spacewalk's thermal bands and the Mountain rays (the gold visor and
     the saffron read instead); the Arsenal plates (only "dark grey suit, red trim" shows).
   - **From behind only:** Isle's fleet number and the suitport.
4. **Walkout.** The same pose as round 2, so the hoses, pods and tabs are all in view.

**Also in this round:**
- **The page opens fast now.** Round 2 took ~90 s to show its first picture on this machine, because Windows' shader
  compiler inlined the whole scene at nine call sites and unrolled every loop. Now there is one `map()` call (the
  march, the normal and the shadow share one loop), and the loops can't unroll. Each school group compiles its own
  smaller program (`#if SCH`), all in parallel for the sheets. Cape opens in ~1.5 s; each other school adds ~5 s the
  first time it's picked; the 27-suit grid draws in ~14 s. Big views draw in strips, so no single draw runs long
  enough to stall the GPU.
- Round 2's eight suits look the same as before (Mercury's walkout checked against the round 2 still).

**Open:**
- Feitian and Orlan only really part from behind, where the flag shows. That is the brief's choice (same lineage);
  say if Arsenal's spacewalk suit should look less like Orlan.
- Coastal and Foundry both use a bubble on a spacewalk-row suit (Coastal's spacewalk, Foundry's surface), as the brief
  says. Foundry's is bigger and sits on a boxy body.
- Isle early is the invented surplus suit (D13 question 1's default).

**Pick:** _(Caio, with W32: one answer can cover all seven schools)_

### Round 2 (QUEUE Q219, CREW.md 0.2.4; Caio on round 1: "too samey across epochs and for the two schools")

Open `suits/index.html`. The bar picks a suit, the role stripe, the pose (standing, or the walkout) and the shot: on the
crew arm, the helmet, the studio, or from behind (for Orlan's door). The last four buttons draw the brief's checks as
sheets. Stills are in `output/launchpad/mockups/suits/` (1280×800):
- the sheets: `r2-sheet-lineup.png`, `r2-check1-silhouettes.png`, `r2-check2-grey.png`, `r2-check3-48px.png`;
- per suit: `r2-<suit>-walk.png` and `r2-<suit>-close.png`, plus `r2-steppe-eva-back.png` and `r2-steppe-middle-pad.png`.

Round 1's stills moved to `round1/`.

Each suit is now built from its own pieces in the shader, not one body recoloured.
- **Cape** is hard shells and gloss, with metal hardware on show and hoses into the chest.
- **Steppe** is canvas: matte, creased shading, laces and hoods. Its hoses go into the belly, and on the early and
  middle suits they run to a ventilator case carried by hand.
- **Era** reads through mass: slim early suits, jointed middle ones, bulky or padded late ones, boxy spacewalk ones.

| Suit | Built from | Signature |
|---|---|---|
| **Cape early** (Mercury) | aluminised silver drawn as illustration chrome (bright above the horizon line, dark below); slim, with bloused knees; gold connectors and a hose loop on the chest; a small round shell with an oval faceplate, a gold neck ring and a mic boom | mirror silver; finger-tip lights |
| **Cape middle** (Apollo) | white; bellows ribs at the shoulders, elbows and knees; four red and blue connectors and a diagonal zip; a big blue neck ring under the **all-glass bubble**, with a **Snoopy cap** (white crown, dark sides, ear cups, mic booms) inside it | the bubble over the cap; the bellows |
| **Cape late** (Shuttle launch-and-entry) | **international orange**, a padded "pumpkin" (the widest suit); black boots and gloves; a parachute harness with a buckle; a hose into the chest; a white helmet with a wide visor, big clamshell pivots and a long back; a mirror on the wrist | the orange and the harness |
| **Cape spacewalk** (EMU) | a hard upper torso over soft trousers, with shoulder bearings; a big backpack; a **chest control box** with knobs; red identity bands on the legs; a white shell with a gold visor, **two lamps and a camera** | the chest box, the lamps |
| **Steppe early** (SK-1) | an orange coverall with a black belt and high black boots; a big white shell with red block letters across the brow and the visor slid up above them; two hoses from the belly to the **ventilator case in hand** | the lettered helmet, the case |
| **Steppe middle** (Sokol) | warm off-white canvas, creased; **blue lacing straps** round every limb, a **laced V** on the chest and a blue waist strap; the **hood sewn to the suit** (it melts into the shoulders, with no neck ring), a metal visor ring on hinges; the case and its hoses | the soft hood, the blue lacing |
| **Steppe late** | **grey-green** enamel with orange flashes at the shoulders and cuffs; a padded chest panel and knee pads; a hard hood in a lighter green with the visor ring kept from Sokol; the ventilator is now a slim **pack on a shoulder strap**, with a short hose to the belly | the grey-green |
| **Steppe spacewalk** (Orlan) | a **fridge**: one rigid box from hips to helmet, with no neck; short stiff arms standing off the body; red arm bands and blue leg bands; a boxy helmet with a **large flat visor** and **lamps on both "ears"**; a control panel on a lanyard; from behind, the **door** (the backpack, with its seam, hinges and red lever) | the back door |

**The checks** (CREW.md's four, run before showing):
1. **Silhouettes.** All eight can be told apart in black, walking and standing. The weakest pair standing is Apollo and
   SK-1 (both a big round helmet); SK-1's case separates them.
2. **Grey squint.** Each era's pair reads apart at a third of the size. Late was the weak one: Shuttle orange and
   grey-green came out the same grey, so the enamel is darker now (the pumpkin's bulk also separates them).
3. **48 px.** These signatures survive: the silver, the bubble's ring, the orange and harness, the gold visor, the case,
   the blue laces, the green, Orlan's bands. These are lost at that size: Apollo's bellows, Mercury's finger-tip lights,
   and the SK-1 letters (a red smudge on the brow). Orlan's door only shows from behind.
4. **Walkout.** It's the default pose: a stride with one arm waving, and the case or pack in the other hand on the
   Steppe suits.

**Open:**
- Cape late moved to the Shuttle's orange suit by the design desk's default. The sleek white-and-black suit goes to
  Foundry (POWERS 1.1.0). This is Caio's to override.
- The role stripes are unchanged (pilot blue, scientist green, engineer yellow), but each is now edged in ink, so pilot
  blue reads even on the Sokol's blue lacing.
- SK-1 and the Shuttle suit are both orange, but in different eras, so the brief's colour rules allow it. Their
  silhouettes are far apart.

**Pick:** _(Caio)_

### Round 1 (QUEUE Q199, CREW 0.2.3's defaults; superseded by round 2)

The page now shows round 2. Round 1's stills are in `output/launchpad/mockups/suits/round1/`; its page is in git history
(`b999a54`). It was one stylised figure, recoloured, with a few toggles (a hood, a backpack, a gold visor). Six of the
eight suits were white. Its notes, kept:

| Suit | What it is |
|---|---|
| **Cape early** | Mercury: aluminised silver suit, a silver hard helmet with a snug faceplate, dark boots |
| **Cape middle** | Apollo (the Selene era): white layers, blue fittings, an **all-glass bubble helmet** |
| **Cape late** | sleek tailored white and black, a slim helmet with a wider visor |
| **Cape spacewalk** | the EMU: bulky white, a backpack, a closed gold visor |
| **Steppe early** | the SK-1: an orange coverall, a white helmet lettered in red across the brow |
| **Steppe middle** | Sokol: white, blue connectors, a soft fabric hood with its visor (the hood only reads as fabric up close) |
| **Steppe late** | a refined, closer-fitting Sokol |
| **Steppe spacewalk** | Orlan: a rigid torso entered from the back, a closed visor, red fittings |

Role stripes proposed: **pilot blue, scientist green, engineer yellow**. Pilot blue is weak against the Sokol's blue
fittings; an alternative is pilot white-on-red. The game already draws the default suit (Q195); the picked lines go into
`SUITS` in `app/crew-look.js`, one build item per school.

**Caio (2026-10-10):** too samey across eras and schools; replaced by round 2.

## sky/ — the sky in space (QUEUE Q253 → Q321 the space sky, Q323 Tellus from above; PLAYTEST #52, BEAUTY D18.4–5)

Open `sky/index.html` (one button per view, the twinkle toggle) or the stills in `output/launchpad/mockups/sky/`
(`<view>.png`, 1280×800, shot on the software renderer at t = 0). One fragment shader, the game's light pipeline in
miniature (linear light, exposure, AgX, grain). `now` and `sun-now` port today's `galaxy()`, `starsAt()` and `sunAt()`
from `app/gl.js` for comparison; the rest are the proposal. Real references are named in each caption, not copied in.

| View | What it shows | Real references |
|---|---|---|
| **now** | today's stars and galaxy from 200 km over the night side: a smooth bright band, stars one pixel each | — |
| **subtle** (a) | the same frame, proposed: the band a faint river with star clouds and dark lanes; stars by a power law (~40 bright, ~300 medium, ~1,500 faint in a 60° frame), coloured by temperature, each a small sharp disc (no shimmer) | ISS night-side photos at a few seconds' exposure |
| **showpiece** (b) | the same frame at 3.5× the galaxy: brighter clouds, the dust, pink nebulae, blue clusters | Don Pettit's ISS long exposures; ground astrophotography of the galactic core |
| **galaxy-up** | the galactic centre, away from Tellus (subtle; `?galk=3.5` for the showpiece) | — |
| **sun-now** / **sun** | today's disc with four camera-fixed spikes, against a tiny disc that clips to white, a tight glare and a faint veil; at daylight exposure only the brightest stars stay (D18.2's floor) | ISS and Apollo frames with the sun in view |
| **limb-night** | the night limb: the air's shell lit from behind, orange where the light grazes, the green airglow line above the dark limb | ISS night photos (airglow, city lights) |
| **tellus-mid** | Tellus from 4,000 km: a gibbous disc, a thin blue limb, a soft terminator, cities on the night side, a small sunglint | DSCOVR/EPIC; Galileo's Earth; Apollo 4 |
| **earthshine** | Selene as a crescent, its night side blue-grey in Tellus's light, maria visible (×12 over reality, to read at play exposure) | "the old moon in the new moon's arms"; Apollo earthshine photos |

**Round 2, spectacular sights** (Caio, 2026-10-13: "a visible nebula or other spectacular cosmic sight, colorized like
those NASA photos"). Far brighter than anything in the real sky to the eye: these are the photographs, on purpose. In
the game they would be baked into the sky's cube map once per program (Q321), so they cost nothing per frame, and each
program could draw its own from its seed, as the galaxy is since Q21.

| View | What it shows | Real references |
|---|---|---|
| **nebula** (c) | an emission nebula ~25° across over the limb, natural colour: hydrogen's red shells as ridged filaments, oxygen's teal in the core, a dark dust lane across it with lit edges, the young cluster's glow | the Carina, Orion and Lagoon nebulae (ESO, Hubble) |
| **nebula-hubble** (d) | the same in the Hubble palette (sulphur → red, hydrogen → gold, oxygen → blue): gold and copper filaments, a blue core | the Pillars of Creation (Hubble 1995/2014, JWST 2022); Carina's "Cosmic Cliffs" |
| **spiral** (e) | a neighbour spiral galaxy ~16° across, tilted: a golden core, blue arms with dust lanes, pink star-forming knots | Andromeda (M31, 3° in our sky), M81, M101 |
| **cosmos** (f) | everything in one 80° frame: the showpiece galaxy, the Hubble nebula, the spiral | — |

**Dimmed, 2026-10-13** (Caio: "both the galaxy and the nebula are too bright"): the galaxy and the sights are at half
the first round's brightness; the bar's **galaxy** and **sights** buttons step them ×0.8 / ×1.25 (or `?gb=` and `?nb=`),
so the level can be set by eye and carried into Q321.

**Caio's levels, 2026-10-13:** the galaxy band at 100 % of the dimmed level; the **nebula at 5–10 %** of it (the page
draws 7.5 %), the **spiral at 3–6 %** (4.5 %); the bar's 1.00× is now these picks, with separate **nebula** and **spiral**
buttons (`?nb=`, `?sb=`). The spiral's arms moved from a strong blue to the band's palette with a slight blue lean
(its gold core kept), so the two galaxies read as one sky (Caio noticed the hue difference).

**Where the sights sit** (Caio, 2026-10-13: "should the nebula be behind the band or where there won't be overlap"). The
real sky answers it: emission nebulae are star-forming regions in the galaxy's disc, so they lie along the band (Carina
in it, Orion ~20° off it); spiral galaxies are seen only far from it, since its dust hides what is behind (the *zone of
avoidance*). Default: the **nebula at the band's edge**, 22° off its midline, clear of the bright dust so a faint
veil isn't muddied; the bar's **in the band** shows the other reading (`?nbpos=band`; still `nebula-hubble-band.png`).
The **spiral sits 40° off the band**. The views aim at their sight.

Not drawn yet: dark pillars proper (the dust is lanes, not columns), a supernova remnant's shell (the Veil), a
planetary nebula, a globular cluster; any of them is the same recipe if wanted.

**Twinkle** (Caio, 2026-10-12: "the stars currently twinkle, maybe we can preserve that"). The game has no twinkle code:
what twinkles today is the one-pixel stars shimmering as the view turns or the resolution adapts, plus the composite's
grain, so Q321's sharp stars would lose it. The proposal makes it deliberate: each star's brightness drifts on its own
seed, a couple of times a second, ±35 % (the bar's *gentle*, the default); *through the air* keeps space steady and
twinkles only near the limb (the real thing); *off*. It animates on the page; the stills are frozen.

**Known faults of the mock-up** (not of the proposal): a faint second green arc over the night disc (where the airglow's
path switches from rays that miss the ground to rays that hit it); the land on the day side is a flat tan; Tellus's
continents are placeholder noise (Q323 owns the real look).

**Pick:** _(Caio; W39. Default if silent: (a) subtle, the proposed sun, twinkle gentle everywhere, and one sight: (d) the Hubble-palette nebula)_

## crew-studio/ — the game's own astronaut, close up (look & sound, QUEUE Q532, D26)

Not a choice page: a bench. It loads the game's `app/crew-look.js` (and `sim/core.js`, `app/gl.js`'s `tube`/`lathe`) and
draws `crewFigure` in a plain studio light (not the game's mesh shader), to judge the ligne-claire head: `?view=sheet`
(the five flight-portrait expressions, the roster of eight, the 48 px row and ×3), `heads` (the head alone: front,
profile, back), `helmets` (all 18 launch suits round the head), `suits` (full figures); `?still` hides the bar. Stills in
`output/launchpad/mockups/crew-studio/`. **Serve it, don't open the file**: unlike the other pages it reads the game's
files, which a browser refuses from `file://` — `python -m http.server 8780` in `explorations/launchpad`, then
`http://localhost:8780/mockups/crew-studio/`.

