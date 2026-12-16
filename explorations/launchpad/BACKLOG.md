# BACKLOG — ideas kept out of the queue
**Version**: 0.1.3 · **Author**: Caio Camargo + Claude + Codex · **Created**: 2026-11-11 · **Updated**: 2026-12-16
**Status**: live list (DECISIONS D31)
**Purpose**: A home for ideas that are worth keeping and are not work. It keeps the queue to what is being built, so
a stray idea costs one line here and no scope.

---

## Rules

1. **Nothing here is work.** No session builds, plans or mocks up a backlog idea. It has no Q number, no lane and no
   milestone.
2. **Only Caio promotes.** When he brings an idea back, it gets a QUEUE item (a 📝 plan first if it is large), its
   row here moves to "Promoted" with the item's number, and DECISIONS gets a line if it changes direction.
3. **One row per idea:** what the player would get, and where it is written up. The detail stays in that note; this
   is a list. Line numbers are as of the date added and drift.
4. **Anyone may add a row** when an idea comes up that is out of scope: Caio's stray ideas, a session's "this would
   be nice", a tier cut from a plan. Say in the reply that it went here.
5. **Not for:** bugs and playtest findings (PLAYTEST.md), follow-ups to work in progress (QUEUE § Proposed),
   questions for Caio (QUEUE § Waiting on Caio), decided designs waiting their turn (their milestone in ROADMAP).
   A decided design that nothing carries goes in the last table, for the orchestrator.

Rows marked **Caio** are his own ideas; the rest came from sessions ("Not yet" lines, cut options, research).
Coverage was checked by key word against QUEUE, ROADMAP, DECISIONS and the archive on the date added: an idea filed
under other words may already be covered.

## December 16 review

**88 ideas remain parked in six areas.** This review promoted none. See the [current queue](QUEUE.md#this-batch--the-first-hour-and-assembly) for the first hour and Assembly.

| If the problem is… | Work already in scope | Keep here |
|---|---|---|
| Building the first vehicle | Q238 part discovery, Q237 checks, Q658 and Q343 staging | New tank shapes, new mount angles and additional actions |
| Learning the game | Q47 fresh-career observations, Q660 reviewable unlocks | Training as career progression |
| Rough edges or city shimmer | PLAYTEST #190 and Q669 in the local Assembly study | Extra scenery and effects |

[Previous wording](archive/queue-2026-12.md#backlog-wording) records where earlier ideas overlap more recent work.

## Vehicles and parts

| Idea | What the player would get | Written up in | Added |
|---|---|---|---|
| **Aeroplanes** | Take off from a runway, cruise, land: a horizontal builder, jet engines, time warp in the air, missions that want a plane (about 10 to 14 items and a new room, an estimate) | notes/vehicle.md § "Scope: winged flight", tier 2; D30 | 2026-11-11, **Caio** |
| **Spaceplanes** | A plane that reaches orbit; needs a balance pass, since a single stage to orbit is easy at 3.4 km/s (about 4 to 6 items after aeroplanes, an estimate) | notes/vehicle.md § "Scope: winged flight", tier 3; D30 | 2026-11-11, **Caio** |
| Reusable boosters and a tower catch | A first stage that flies back and lands or is caught by the pad's tower; an upper stage with a shield and fins | notes/foundations.md § "Ideas from KSP's most popular mods" (~380); TECH_SCOUTING § Getting to orbit | 2026-11-11, sweep |
| Parametric tanks | Set a tank's length, diameter and wall yourself | notes/foundations.md, same section (~382) | 2026-11-11, sweep |
| Tilt or flip arbitrary parts in Assembly | A downward port or a tilted body on a stack. Q619 already allows tilt on the satellite bench. | notes/foundations.md § "Open threads" 4; notes/space.md (~303, 590) | 2026-11-11, sweep |
| Hydrolox engines | An engine family on hydrogen, with its nearly invisible blue flame | notes/look.md (~244, 1439) | 2026-11-11, sweep |
| Other kinds of engine in space | Beyond solid and liquid (Q642): what each looks and sounds like in vacuum, and whether it is a part: ion and Hall thrusters (a faint blue beam), nuclear thermal (a clear hydrogen jet, a glowing core), cold gas, hypergolic and hydrogen engines told apart from kerosene | Caio 2026-11-27: "there may be more than one kind in space… keep other space-only kinds in the backlog" | 2026-11-27, Caio |
| A rotating detonation engine | A development project on an engine: more efficiency, rough running until learned | TECH_SCOUTING § Propulsion | 2026-11-11, sweep |
| An inflatable heat shield | A big diameter on small mass for heavy returns (Q589 weighs it for Tellus) | TECH_SCOUTING § In space | 2026-11-11, sweep |
| A side-opening cargo bay, and a 2.5 m bay | A shuttle-style bay | notes/space.md § "Phase B", Not yet (~553) | 2026-11-11, sweep |
| A sky crane, or a bay mount, for large rovers | A way to land a big rover | notes/space.md § "R2 built" (~805) | 2026-11-11, sweep |
| Rockets that visibly bend | The mesh flexes with the computed bending moment | notes/foundations.md § "Open threads" 5 | 2026-11-11, sweep |
| Flat spin and yo-yo despin | A spun stage loses energy and tumbles; weights on wires stop a payload's spin | notes/vehicle.md (~682, 716); PROBES § 6.2 ("left out for now (Caio)") | 2026-11-11, sweep |
| Lights and abort actions | Dedicated controls for lights and abort. Q472 covers other part actions. | notes/vehicle.md § v1.231 (~1863); PLAYTEST #80 | 2026-11-11, **Caio** |
| Solids: dual thrust, wasted-energy steering | A boost then sustain grain; a solid that steers by wasting energy | notes/vehicle.md § "Plan: solid motors" (~2253, 2298) | 2026-11-11, sweep |
| A manual landing hold | A pilot mode that holds retrograde and a set sink rate (size M) | notes/vehicle.md § "The pilot's SAS modes by rank" (~832) | 2026-11-11, sweep |
| Buying better avionics early | A facility, import or purchase gives the next avionics before its era | notes/vehicle.md § v1.46 (~621) | 2026-11-11, sweep |
| A look at stage diameters | 1.25 and 2.5 m are KSP's numbers | KSPISMS (~54) | 2026-11-11, sweep |
| A kinetic launcher | A spin launcher for small payloads that survive the g | TECH_SCOUTING § Getting to orbit | 2026-11-11, sweep |
| A skyhook | A rotating tether that catches a rocket and throws it to orbit, reboosted after each catch | TECH_SCOUTING § Getting to orbit | 2026-11-11, sweep |
| Engine plumbing that gets cleaner with development | An engine's visible plumbing (pumps, lines, wiring) starts dense and exposed and is drawn more streamlined as the part is researched and optimized, as SpaceX's engines went from one version to the next; the look shows the know-how | not written up; Q638 draws the plumbing it would vary (notes/look.md) | 2026-11-25, **Caio** |

## Flying and space

| Idea | What the player would get | Written up in | Added |
|---|---|---|---|
| N-body gravity as a setting | Lagrange points, Selene's L4 and L5 stable | notes/economy.md § "Program design" parking lot (~36); notes/foundations.md (~380); ROADMAP ("n-body stays a setting") | 2026-11-11, **Caio**'s parking lot |
| Sun-synchronous orbits | A real sun-synchronous weather orbit; a dawn-dusk orbit with no eclipse | notes/economy.md (~19, 172, 1405) | 2026-11-11, sweep |
| Winds aloft | Upper winds load the rocket at max-q by site and day; your weather satellites forecast them | notes/economy.md § "Program design" (~19); notes/world.md § v1.45 (~644) | 2026-11-11, with **Caio** 2026-10-06 |
| A solar cycle | The upper air swells and thins, so satellite lifetimes change | notes/space.md § v1.64, Not yet (~1555) | 2026-11-11, sweep |
| Targeting across spheres, phasing over many orbits | Rendezvous with a moon orbiter from Tellus orbit; debris or a moon as a target | notes/space.md § "Rendezvous", Not yet (~262, 1010) | 2026-11-11, sweep |
| Lumpy gravity on small bodies; true shape models | "Down" is right on an elongated asteroid; overhangs and contact binaries; Nyx as an irregular rock | notes/world.md § v1.75 (~1306); GROUND (~114); notes/space.md (~161) | 2026-11-11, sweep |
| Radiation | An instrument finds the belts; the belts set a crew's dose | notes/vehicle.md § "Parts and mission types" (~18); SYSTEM (~152); CREW (~113) | 2026-11-11, brainstorm with **Caio** |
| A gravity-mapping pair | Two satellites flown in formation | notes/vehicle.md § "Parts and mission types" (~22) | 2026-11-11, brainstorm with **Caio** |
| A space telescope that discovers | A fragile payload (pointing, g limits) that finds the second moon, asteroids, visitors | notes/vehicle.md (~20); notes/economy.md (~241) | 2026-11-11, brainstorm with **Caio** |
| A telescope view from Tellus; a UV camera at Hesper | Hyperion's rings in a small telescope; cloud bands as an instrument picture | mockups/README § bodies (~173, 177) | 2026-11-11, sweep |
| A balloon probe in Hesper's clouds | A part that floats at 50 km | SYSTEM (~105) | 2026-11-11, sweep |
| A sample through Eos's plumes | A flight through the tiger stripes' plumes | notes/world.md § v1.70 (~1179) | 2026-11-11, sweep |
| Dust storms on Enyo | Weather on another planet | notes/world.md § v1.62 (~917); SYSTEM (~130) | 2026-11-11, sweep |
| An ice giant beyond Erebus; more small moons | Reserved slots in the system | SYSTEM § "Room to grow" (~227) | 2026-11-11, sweep |
| The golden record | A flavour part with a little prestige | PROBES (~110) | 2026-11-11, sweep |
| Film-return capsules | An early imaging satellite drops its film, caught in the air | notes/space.md (~214); notes/vehicle.md (~25); PROBES (~158) | 2026-11-11, sweep |
| Cameras in Selene orbit | Imaging satellites that work around a moon | notes/space.md § "The Selene relay built", Not yet (~995) | 2026-11-11, sweep |

## Stations, bases and rovers

| Idea | What the player would get | Written up in | Added |
|---|---|---|---|
| A station as a structural problem | Trusses assembled in orbit that reboost burns load and docking shocks; attitude control grows with mass | notes/vehicle.md § "Parts and mission types" (~30) | 2026-11-11, brainstorm with **Caio** |
| A hotel habitat and client modules | Tourism in orbit; a commercial lab | notes/space.md § "Contract types proposed" (~599) | 2026-11-11, sweep |
| Flying the arm by hand | Joint by joint, or the hand by keys | notes/space.md § "D built: the arm", Not yet (~656) | 2026-11-11, sweep |
| Claw upgrades | A pivot to turn what it holds; arming | notes/space.md § "The claw", Not yet (~447) | 2026-11-11, sweep |
| Docking lights | Lights for docking on the night side | notes/space.md (~327) | 2026-11-11, sweep |
| Moonbase growth | Modules joined on the surface or by rover; damage to landed modules | notes/space.md § "E built: moonbases", Not yet (~680) | 2026-11-11, sweep |
| More rover instruments | A sample arm and sample return, a drill, ground radar and magnetometer traverses; science on Nyx | notes/space.md § "Rovers: plan" R4 (~717, 1094) | 2026-11-11, scope set with **Caio** |
| Rover routes by imaging | How well the site was imaged from orbit limits the route you can plan | notes/space.md (~795) | 2026-11-11, sweep |
| Righting a tipped rover | An arm or a crew sets it upright | notes/space.md § "Rovers: plan" (~701) | 2026-11-11, sweep |
| The EVA yard as training | Make practice count toward astronaut training in a career. The separate yard trainer is for practice. | EVA (~127) | 2026-11-11, sweep |
| A rover’s cold night costs battery | Wear down an unheated rover’s battery each night so a heater or RTG matters. D33 keeps the idea parked. | notes/space.md § "Plan: the slow world" (SW1, struck); DECISIONS D33 | 2026-11-11, **Caio** (backlogged) |

## The program, money and the world

| Idea | What the player would get | Written up in | Added |
|---|---|---|---|
| Life out there, with real confidence levels | Ambiguous traces (a sample's chemistry, a telescope's biosignature, later microbes) that more missions confirm or collapse | notes/vehicle.md § "Parts and mission types", "Alien life and public relations" (~70) | 2026-11-11, **Caio** |
| Public relations and credibility | Present a result dry or hyped; own a failure or spin it; a credibility you can spend and lose | notes/vehicle.md, same (~73) | 2026-11-11, **Caio** |
| The world watches | Launches broadcast live, a TV audience by city size, early warning that reduces a disaster's damage | notes/economy.md § "Program design" (~16, 174) | 2026-11-11, with **Caio** |
| Military hardware, kept light | Rods dropped on an empty range, ground lasers that dazzle, your own early-warning satellites; treaty politics, never cities | notes/vehicle.md § "Parts and mission types", Military (~39) | 2026-11-11, brainstorm with **Caio** |
| The world's technology frontier | The world has a tech tree of its own; your program adds to it and reaches experimental parts first | notes/economy.md § "Mission design" (~392) | 2026-11-11, **Caio** |
| Tech that depends on the world | Cheap launch kills nuclear; a power with dear launch keeps it | TECH_SCOUTING § Patterns | 2026-11-11, sweep |
| Suppliers you learn about | Parts differ by supplier, hidden until your flights show whose are good; support packages (the supplier's engineers, at the price of dependence); making a whole chain at home | notes/economy.md § "Mission design" (~374, 405); § v1.32 | 2026-11-11, with **Caio** 2026-10-07 |
| Licensing designs | Income and opinion from a part or a flown template you developed | notes/economy.md § v1.34 (~907); LATE_GAME (~47: "later, not now", Caio) | 2026-11-11, sweep |
| A parts inventory with fatigue | Recovered parts are kept and carry their wear to the next flight | notes/economy.md § "Economy and mission sources (Caio)" (~269) | 2026-11-11, **Caio** |
| A commercial spin-off | An ownership move beside privatisation and stakes | notes/economy.md § "Overlap, powers" (~297) | 2026-11-11, **Caio**'s section |
| Compute as a market | Rent compute abroad; chips from home, import or the grey market; export controls | notes/economy.md § "Compute" (~1473) | 2026-11-11, with **Caio** 2026-10-08 |
| More from the commercial giant | It sells us launch rides; choosing its part over ours | notes/economy.md § v1.161, Not yet (~2856) | 2026-11-11, sweep |
| Crew careers | Fatigue, retirement, veterans as flight directors, poaching, relationships | CREW § "Room for careers (level 3, later)"; notes/economy.md (~2286) | 2026-11-11, sweep (**Caio** likes management) |
| Diplomacy actions | Things you do to other powers | POWERS (~254: "would be a new system") | 2026-11-11, sweep |
| Flight rules you set | Per route: a deviation hands over, aborts or carries on | notes/economy.md § v1.47 (~1956) | 2026-11-11, sweep |
| Development that slips | Projects can miss their dates | TECH_SCOUTING § Patterns | 2026-11-11, sweep |
| Stealing a template | Espionage beyond data ("later, if ever") | LATE_GAME (~395) | 2026-11-11, sweep |
| A recovery fleet | A recovery ship you send; recovery that takes days | notes/world.md § v1.48 (~675, 692) | 2026-11-11, sweep |
| Ground stations where you click | Buy a station at a spot on the atlas; the terrain's horizon makes the spot a trade-off | notes/world.md § v1.48, § v1.52 (~692, 730) | 2026-11-11, sweep |
| A sea platform that sails | Take the platform to any latitude; polar launches from the sea | notes/world.md § v1.45 (~642) | 2026-11-11, sweep |
| Weather by season | Storm belts that move with the year | notes/world.md § v1.45 (~643) | 2026-11-11, sweep |
| Smaller territories, unowned land | Sharper differences in who can reach the equator | notes/world.md § v1.25 (~223) | 2026-11-11, sweep |
| Flotation as a part | Bags with mass and a price; a capsule without them sinks | notes/world.md § v1.122 (~1389) | 2026-11-11, sweep |

## Screens and tools

| Idea | What the player would get | Written up in | Added |
|---|---|---|---|
| Planning tools earned from the logbook | A transfer planner that needs a measured Selene transfer first; planning that ages with the era | notes/flow.md § "The logbook" (~10, 74) | 2026-11-11, **Caio** (discovered numbers) |
| Lost limits in the logbook | What broke, and at how much, kept as a known fact | notes/flow.md, same (~75) | 2026-11-11, sweep |
| Watching a supply run | Days of flight on screen; a "watch every dispatch" setting | notes/flow.md § v1.140, Not yet (~907) | 2026-11-11, sweep |
| Replay extras | Share a recording as a link, a free camera in the viewer, "take over from here" | notes/platform.md (~570) | 2026-11-11, sweep |
| Key remapping | Your own keys | KSPISMS (~27) | 2026-11-11, sweep |
| A desktop app | A native build (Rust, wgpu); the long-term plan, never scheduled or recorded as a decision | notes/platform.md § "Platform direction" (**Caio**, 2026-10-08); ROADMAP § Graphics budget | 2026-11-11, **Caio** |

## Look and sound

| Idea | What the player would see or hear | Written up in | Added |
|---|---|---|---|
| Weather you can see | Rain, anvil clouds, lightning from orbit at night, humidity that varies | notes/look.md (~406, 605); BEAUTY § 4 B6.4 | 2026-11-11, sweep |
| A wetter, deeper pad | Deluge water and steam at liftoff; a flame trench cut into the ground | notes/look.md (~214, 449) | 2026-11-11, sweep |
| Stages that break up on re-entry | A falling stage burns into pieces | notes/look.md § "Spent stages re-entering" (~1117) | 2026-11-11, sweep |
| Ground fire and smoke trails | Fire spreading along the ground and smoke trailing fragments. Check the remaining gaps after Q657. | notes/look.md (~659) | 2026-11-11, sweep |
| Custom names and paint | Choose stage names, customer logos, flags or paint per craft or era. Q637 already adds program lettering. | notes/look.md (~82, 1000); mockups/README § schools | 2026-11-11, sweep |
| Crew in ink | Outlines and flat light bands, as the picked mock-up drew them; role stripes on suits | notes/look.md (~1147, 1192); mockups/README § crew | 2026-11-11, sweep |
| Portraits that react | A grin, grit under g, alarm, wonder at a first sight | mockups/README § heads (~280) | 2026-11-11, sweep |
| More sights in the sky | Dark pillars, a supernova remnant, a planetary nebula, a globular cluster | mockups/README § sky (~685) | 2026-11-11, sweep |
| Spatial sound and mission control | Place sounds in space and add plasma crackle and mission control’s voice. Compare any additional engine voices by size with Q514 and Q641–646. | notes/foundations.md § "Open threads" 7; notes/economy.md § v1.89 (~2696); POWERS (~254) | 2026-11-11, sweep |
| Adopt the face engine | Generate and edit recruit portraits in the game. D40 approves a separate trial. Judge that before deciding on adoption. | FACES.md | 2026-11-11, sweep |

## Decided, but nothing carries it (for the orchestrator: file it, give it a milestone, or ask Caio)

| Decided | Where | What is missing |
|---|---|---|
| — (drained 2026-11-11 by the orchestrator: where each went is in the version history, 0.1.2) | | |

## Superseded

| Idea | What replaced it | Source |
|---|---|---|
| Rollout as a paper checklist | The GO, HOLD and NO-GO lamps shipped in Q477, v1.400. | [Flow study](notes/flow.md), 2026-11-11 · [decisions D51 and D55](DECISIONS.md) |

## Promoted

| Idea | Became | When |
|---|---|---|
| — | — | — |

## Version history
- **0.1.0 (2026-11-11):** created at Caio's request; seeded with the two tiers of winged flight that D30 set aside.
- **0.1.1 (2026-11-11):** the sweep Caio asked for: the build notes, catalogs, reviews and mock-ups index read by six
  agents; tables by area; "Decided, but nothing carries it" added.
- **0.1.2 (2026-11-11, orchestrator, Caio's answers to REVIEW-2026-11-11 § 8):** the late game is the target (D32): the
  cycler, solar sails and the laser-sail facility, the orbital factory and the solar observatory are LATE_GAME's approved
  design, so they moved to ROADMAP's "After M5" line (rule 5); licensing and stealing a template stay here (Caio's "later").
  The rover's night cost added (D33). "Decided, but nothing carries it" drained: Selene firsts in the race → **Q593**
  (D36); development makes variants → **Q594** (📝 plan); docked bodies' own physics and fuel transfer → **M4**;
  RCS by era and fine control → **M3**; a film grade per era → **Q595**; a sea-specific complex → **M4**; the hall's
  bays → **W54** (measure the hall first; Caio leans against); a cruise pays and passive flybys → **M5**; "let it go" → **Q596**; guest astronauts and bought
  seats → **M3**; the late game → **D32**, milestones M6–M9 in ROADMAP (**W52**, provisional).
- **0.1.3 (2026-12-16)** — Rechecked the November additions, separated eight ideas from work already covered, and retired the clipboard proposal. No promotions.
