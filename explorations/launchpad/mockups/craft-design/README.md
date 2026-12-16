# Launchpad craft studies

**Version** 0.1.2 · **Author** Codex · **Created** 2026-12-14 · **Updated** 2026-12-15 · **Status** Visual proposals
**Purpose** Compare the standard Cape hardware with new silhouettes before making changes to the game.

Open a local standalone export in a WebGL2 browser for the quickest start. The source page also runs directly,
but starts the game's other shaders and world generation.

| Study | Source | Standalone export command from this directory |
|---|---|---|
| Command pod and crew capsule | [Capsules](index.html) · [models.js](models.js) | `node export.mjs <output.html>` |
| Painted and insulated tanks | [Tanks](index.html?tanks) · [tanks.js](tanks.js) | `node export.mjs <output.html> tanks` |
| National hardware schools | [Schools](index.html?families) · [families.js](families.js) | `node export.mjs <output.html> families` |
| Basic parts and assemblies | [Parts](index.html?parts) · [parts.js](parts.js) | `node export.mjs <output.html> parts` |

[viewer.js](viewer.js) keeps the comparison cameras in sync. [export.mjs](export.mjs) packages the viewer
and the mesh subset of the current renderer. No changes to the flight scripts or saved designs are needed.
[check.mjs](check.mjs) checks the exported parts study with `node check.mjs <parts-output.html>`.
It checks the geometry on the CPU. Check lighting and shader compilation separately in a browser.

## National hardware schools

Keep the distinct options for different builders (user direction, 2026-12-14). The pairings below are proposals
based on [the hardware briefs](../../POWERS.md). A school belongs to the maker. Each program has its own livery.
The preview uses one example palette per school. The commercial Foundry is outside this six-school study.

| School | Finish | Engine | Tank detailing | Decoupler | Shield | Pack |
|---|---|---|---|---|---|---|
| Cape | Ivory, charcoal roll bands | Open | Exposed | Open | Clay | Strapped |
| Steppe | Sage enamel | Open | Exposed | Open | Graphite | Strapped |
| Arsenal | Olive, silver above | Panelled | Exposed | Open | Graphite | Domed |
| Coastal | Satin white and pastel blue | Panelled | Covered | Covered | Graphite | Domed |
| Mountain | Terracotta, white above | Panelled | Covered | Covered | Clay | Strapped |
| Isle | Carbon and copper | Open | Covered | Covered | Graphite | Domed |

**All six** uses the same design in six finishes. **Compare three** lets you choose the schools.
**Imports** uses the outer columns as suppliers. The centre Orbiter takes the lower stage and decoupler
from the left and the upper stage from the right. The study uses the game's upper-stage classification.
A mixed supply chain in the game can operate per part. No real save is read by the standalone page.

The earlier concepts stay available. The school comparison uses the game's common fin geometry,
the ribbed shell for the pod and the wide cabin for the crew capsule. Different fin areas and cabin sizes
would need separate part decisions. These are visual sketches. Before production, check all outlines against
the original picking and attachment envelopes and restore per-program hues, lettering and distance meshes.

Run `node check.mjs <families-output.html>` to check the six school IDs, all 15 views per school, stock fin
bounds, height, a mixed Orbiter and restoration of the game's mesh functions.

## Basic parts

The first five tabs select individual engines. **Fins**, **Decoupler**, **Shield** and **Chute** show the
standard stack parts. **Deployed** compares canopy shapes at one display size, with the current game's canopy
profile on the left. This is a static study. **Return** places the closed pack above a pod and heat shield.
**Base** puts a short tank above the fin section and Kestrel. **Orbiter** compares the complete preset with two
redesigns that both use the ribbed command pod, amber lower tank and painted upper tanks.

| Part | Open set | Panelled set |
|---|---|---|
| Thrusters | Copper with diagonal braces | Dark metal with ivory fairings |
| Fin ring | Clipped corners and alternating colours | Swept tips with dark bands |
| Stack decoupler | Exposed lugs with a gold band | Pale panels and four orange catches |
| Heat shield | Twelve rust-coloured sectors | Twenty-four graphite sectors |
| Parachute | Strapped case and orange stripes | Domed case with a contrasting hem on the canopy |

The assembled prototypes are for close inspection. Before game integration, budget distant meshes, reconcile the
fin outlines with picking and simulation, check side attachments and the other hardware schools, and test moving
parts and flight effects. The standard fin ring and stack decoupler are the comparison pieces here. Steerable
and radial variants remain unchanged.

## Companion studies

From each directory, run `node build.mjs` for the offline WebGL viewer and `node check.mjs` for its mesh checks.
Each builder lists its local source files. The game uses lighter render meshes and the simulation's attachment positions.

- [Docking hardware](docking/build.mjs) and [checks](docking/check.mjs) produce docking.html and test the three matched pairs.
- [Pressure suits](suits/build.mjs) and [checks](suits/check.mjs) cover five suits, four poses and two visor states in suits.html.
- [Cape 07](cape/build.mjs) and [checks](cape/check.mjs) cover scenery, a movable gantry and the seven views in cape.html.

## Standalone WebGL workshops

Run the following from this directory with Node 24. Choose an output directory outside the checkout.
Each HTML file opens offline in a WebGL 2 browser. Keep generated HTML and mesh snapshots out of Git.

```sh
node workshops.mjs ../../../../../launchpad-viewers --check
```

Replace `../../../../../launchpad-viewers` with your export path. To rebuild a subset, append the workshop names,
for example `node workshops.mjs ../../../../../launchpad-viewers --check station fleet`.

| Workshop | Viewer | What to inspect |
|---|---|---|
| [Landing gear](gear/build.mjs) | `gear.html` | Three folding legs on the same lander, including the current leg’s contact points |
| [Maneuvering and controls](control/build.mjs) | `control.html` | RCS, reaction wheels, the vernier concept and steerable fins |
| [Meridian](station/build.mjs) | `station.html` | Seven module types, stock habitat and lab comparisons, deployment and separation |
| [Visiting fleet](fleet/build.mjs) | `fleet.html` | Four vehicle types across six schools, alone or docked at Meridian |
| [Radial mounts](radial/build.mjs) | `radial.html` | The striped decoupler and six designs between the same tank shells |
| [Strata assembly](airframe/build.mjs) | `airframe.html` | Assemble and inspect interchangeable aircraft modules |
| [Strata](airspace/build.mjs) | `airspace.html` | Six spaceplanes, six lifting bodies and six atmospheric aircraft |
| [Selene](selene/build.mjs) | `selene.html` | Six surface expeditions, each with a crew lander, habitat, rover and an EVA suit for scale |
| [Stage transitions](interstage/build.mjs) | `interstage.html` | Enclosed and open interstages, a tapered adapter and the Lunar stack |

[workshops.mjs](workshops.mjs) reads the current checkout through the offline game host.
Each study has a layout, controls, models and a `check.mjs` geometry test. The
[reader](workshop-tools.mjs) normalizes line endings for shared shader and geometry code.
The fleet uses the [station library](station/library.mjs) directly, so it can build by itself.
The checks cover geometry, attachment points and motion. Inspect lighting and interaction in a browser.
The exploded views are for inspection. These workshops do not change flight behavior, the part catalog or saved craft.

### Selene surface workshop

Build just this study with `node workshops.mjs <output-directory> --check selene`.
Open the exported `selene.html` offline. Pick a manufacturer, then switch between the outpost and the individual models.
Drag to orbit, scroll to zoom, or hold Shift and drag to pan. Replay or scrub the deployment to inspect the solar wings,
ladders, dishes, camera masts and wheel travel. Lower the sun to compare silhouettes. Ground and Crew toggle the terrain
and the figure. Save PNG exports the current camera view.

The study uses the medium chassis length and wire wheel radius from `sim/rovers.js`, and the two EVA suit models in
`app/suit-art.js`. The crew landers, shelters and vehicle bodies are new concepts. The renderer and geometry helpers come
from the docking and Meridian workshops. The motion preview uses rigid transforms and has no flight or driving simulation.

The viewer opens on **Base**, a fully equipped site. Select **Vehicles** to revisit the original camp and its three models.
Return to **Operations** to compare equipment across the six manufacturers.

- **Unload** opens midway through a deployment. Pick **Ramps**, **Rack** or **Crane**, then use **Replay** to start from
  the transport position. The ramps and folding rack use the 10 and 8 second deployment times from `sim/rovers.js`.
  The overhead crane is a new 10 second concept. All three sequences are visual studies.
- **Power** unfolds a solar field beside storage batteries and a power unit.
- **Link** extends a pressurized passage from an airlock to a shelter.
- **Field** groups survey instruments, cargo, work lights and a communications dish.

For a repeatable comparison, append `?view=5&method=1&school=3` to the file URL to open the Coastal rack.
View indices 4–8 select the five operations scenes in order. Method and school indices start at zero.

### Strata flight workshop

Run `node workshops.mjs <output-directory> --check airspace` here, then open `airspace.html` offline in a WebGL2 browser.
Each manufacturer has three concepts in the [fleet](airspace/fleet.js). Switch roles across the top or compare the
six manufacturers on the right. **Plan view** shows the wing outline. **Apron** extends the gear and adds a ground
reference. **Clouds** and **Orbit sky** move the aircraft to a flight backdrop with the wheels up. Use the slider
to inspect the gear doors and wheels. **Spin** rotates the view and turns the propellers on powered survey craft.
For example, `?view=2&school=4&apron` opens Mountain’s Chough on the ground.

The [models](airspace/models.js) use lofted fuselage sections and tapered wing sections. The [builder](airspace/build.mjs)
uses the station renderer, adds the atmospheric sky and thermal tiles, and frames the craft with the gear down to keep
the camera steady through the animation. The [page](airspace/layout.html) and [controls](airspace/controls.js) run locally.
The [checks](airspace/check.mjs) sample 41 gear positions per model and check ground clearance with the gear extended.
These are visual proposals. Flight physics, runway behavior, collision models and game parts remain outside this study.

### Strata assembly

Run `node workshops.mjs <output-directory> --check airframe` here. Open the exported `airframe.html` in a WebGL2 browser.
The [catalog](airframe/catalog.js) provides six starting aircraft. Each uses a common set of mounting points, so its
proportions can differ from the original Strata study. These proposals are separate from the game and its saves.

- Click a model component or select its row. Use the arrows or the drop-down to swap the part. The paint chips apply to
  the entire aircraft. Select **Isolate part** for a close look, or **Explode** to inspect all connections at once.
- A seven-digit code records the cockpit, fuselage, wings, tail, landing gear, nacelles and paint scheme in that order.
  Each digit is the one-based position in its list. Nacelle option 7 leaves the wings clean. Load `1234561` to try a
  part from each manufacturer with Cape paint. The code is also in the URL fragment and exported PNG filename.
- The [interface](airframe/layout.html) and [controls](airframe/controls.js) use the Strata camera, picking and renderer.
  [Models](airframe/models.js) use a common bulkhead profile. Each wing carries a socket for its nacelle.
  The [checks](airframe/check.mjs) cover every pair of choices across distinct part groups, sample gear travel, and
  verify that the attachment points align in the assembled view. They do not compute flight performance or collisions.
