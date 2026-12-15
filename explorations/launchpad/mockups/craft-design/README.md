# Launchpad craft studies

**Version** 0.1.1 · **Author** Codex · **Created and updated** 2026-12-14 · **Status** Visual proposals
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
