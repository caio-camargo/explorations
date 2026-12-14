# Launchpad craft studies

**Version** 0.1.0 · **Author** Codex · **Created and updated** 2026-12-14 · **Status** Visual proposals
**Purpose** Compare the standard Cape hardware with new silhouettes before making changes to the game.

Open a local standalone export in a WebGL2 browser for the quickest start. The source page also runs directly,
but starts the game's other shaders and world generation.

| Study | Source | Standalone export command from this directory |
|---|---|---|
| Command pod and crew capsule | [Capsules](index.html) · [models.js](models.js) | `node export.mjs <output.html>` |
| Painted and insulated tanks | [Tanks](index.html?tanks) · [tanks.js](tanks.js) | `node export.mjs <output.html> tanks` |
| Basic parts and assemblies | [Parts](index.html?parts) · [parts.js](parts.js) | `node export.mjs <output.html> parts` |

[viewer.js](viewer.js) keeps the comparison cameras in sync. [export.mjs](export.mjs) packages the viewer
and the mesh subset of the current renderer. No changes to the flight scripts or saved designs are needed.
[check.mjs](check.mjs) checks the exported parts study with `node check.mjs <parts-output.html>`.
It checks the geometry on the CPU. Check lighting and shader compilation separately in a browser.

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
