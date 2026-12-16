# Project Index
**Purpose**: Complete navigable inventory of all project files — update whenever files are created, renamed, or deleted
**Status**: Active

---

## System Files

| File | Purpose |
|------|---------|
| [`README.md`](README.md) | Public repo front page ([caio-camargo/explorations](https://github.com/caio-camargo/explorations)) |
| [`index.html`](index.html) | GitHub Pages landing page — links to each exploration |
| [`AGENTS.md`](AGENTS.md) | **Platform-agnostic root operating contract** — rules + routing map; edit this, never the shims |
| [`PROJECT.md`](PROJECT.md) | Project context (goals, contacts, scope) — read every session |
| [`CLAUDE.md`](CLAUDE.md) | Platform shim for Claude Code (auto-inlines AGENTS.md via `@` import) |
| [`SOUL.md`](SOUL.md) | Platform shim for OpenClaw (points to AGENTS.md) |
| [`INDEX.md`](INDEX.md) | This file — file inventory (depth-1 layer of the routing tree) |
| [`ACTIVE_WORK.md`](ACTIVE_WORK.md) | Concurrent work coordination (Profile A — see `docs/coordination.md`) |
| [`SESSION_LOG.md`](SESSION_LOG.md) | Cross-session persistence log |
| [`LESSONS_LEARNED.md`](LESSONS_LEARNED.md) | Running log of what works and what doesn't |
| [`.github/workflows/launchpad-tests.yml`](.github/workflows/launchpad-tests.yml) | CI: Launchpad's `check_numbers.mjs` and full `node test.mjs` (Node 24) on every push that touches it; the merge gate since 2026-11-11 (QUEUE § "How a session uses this", *Testing*) |
| [`archive/SETUP_CHECKLIST.md`](archive/SETUP_CHECKLIST.md) | One-time setup steps — completed 2026-08-10, archived |
| [`archive/launchpad-split-2026-10-08.mjs`](archive/launchpad-split-2026-10-08.mjs) | The one-time script that split Launchpad's `index.html` into `sim/`/`app/` (2026-10-08), kept for the record |
| [Launchpad queue archive, December 2026](explorations/launchpad/archive/queue-2026-12.md) | Priorities and dependency states replaced during merge coordination |
| [`archive/active-work-cleared-2026-11.md`](archive/active-work-cleared-2026-11.md) | ACTIVE_WORK.md's clearing notes to 2026-11-02, moved out by the orchestrator (Launchpad review R24, 2026-11-10); the launchpad queue's finished rows are in `explorations/launchpad/archive/queue-2026-11.md`, linked from QUEUE.md |

## Folders

| Folder | Purpose |
|--------|---------|
| [`explorations/`](explorations/) | **The work** — one folder per exploration; [`explorations/README.md`](explorations/README.md) is its branch index |
| [`archive/`](archive/) | Completed one-time docs (archive over delete) |
| `template/`, `shared/` | Local only — the [claude-project-framework](https://github.com/caio-camargo/claude-project-framework) clone this project was instantiated from. **Gitignored**; canonical working copy is `../claude-project-framework/` |
| [`intake/`](intake/) | Drop files here for the AI to process |
| [`output/`](output/) | AI-generated files for retrieval |
| [`logs/`](logs/) | Skill execution logs (`skill-executions.jsonl`, append-only) |
| [`docs/`](docs/) | Reference material and skill framework docs |
| [`docs/research/`](docs/research/) | Best-practice research that outlives one exploration — [`docs/research/README.md`](docs/research/README.md) is its branch index |
| [`playbooks/`](playbooks/) | Reusable workflow SOPs |
| [`standards/`](standards/) | Project standards and conventions |
| [`skills/`](skills/) | Project-specific skill definitions |

---

## Explorations

Owned by [`explorations/README.md`](explorations/README.md) — add rows there, not here.

| Exploration | Purpose |
|------|---------|
| [`explorations/dots-friend-enemy/`](explorations/dots-friend-enemy/) | Dots that chase one friend and flee one enemy — [`NOTES.md`](explorations/dots-friend-enemy/NOTES.md), [`index.html`](explorations/dots-friend-enemy/index.html) |
| [`explorations/sky-floor/`](explorations/sky-floor/) | Lo-fi surreal room with a sky for a floor and a bobbing black orb — [`NOTES.md`](explorations/sky-floor/NOTES.md), [`index.html`](explorations/sky-floor/index.html) |
| [`explorations/pulse-loop/`](explorations/pulse-loop/) | DJ-style hypnotic tempo-locked shader loops, seamless 1080p recorder — [`NOTES.md`](explorations/pulse-loop/NOTES.md), [`index.html`](explorations/pulse-loop/index.html), [`archive/`](explorations/pulse-loop/archive/) (earlier versions) |
| [`explorations/night-storm/`](explorations/night-storm/) | LucasArts-style VGA pixel art: stormy coast, lighthouse, verb UI — [`NOTES.md`](explorations/night-storm/NOTES.md), [`index.html`](explorations/night-storm/index.html) |
| [`explorations/wuthering-heights/`](explorations/wuthering-heights/) | *Wuthering Heights* ch. I as a point-and-click scene — [`NOTES.md`](explorations/wuthering-heights/NOTES.md), [`index.html`](explorations/wuthering-heights/index.html) |
| [`explorations/danya-collage/`](explorations/danya-collage/) | Danya's collage animated in the lo-fi glitch style — [`NOTES.md`](explorations/danya-collage/NOTES.md), [`index.html`](explorations/danya-collage/index.html), [`build.py`](explorations/danya-collage/build.py) |
| [`explorations/dragon-ouroboros/`](explorations/dragon-ouroboros/) | Danya's spinning dragon re-animated in layers (ripple, trailing whiskers, flapping wings) — [`NOTES.md`](explorations/dragon-ouroboros/NOTES.md), [`index.html`](explorations/dragon-ouroboros/index.html), [`build.py`](explorations/dragon-ouroboros/build.py); preview server config in [`.claude/launch.json`](.claude/launch.json) |
| [`explorations/fireflies/`](explorations/fireflies/) | Pulse-coupled fireflies, sync from flashes alone — [`NOTES.md`](explorations/fireflies/NOTES.md), [`index.html`](explorations/fireflies/index.html) |
| [`explorations/slime-mold/`](explorations/slime-mold/) | Physarum transport networks — [`NOTES.md`](explorations/slime-mold/NOTES.md), [`index.html`](explorations/slime-mold/index.html) |
| [`explorations/evolution/`](explorations/evolution/) | Evolution arena, heritable genomes under live selection — [`NOTES.md`](explorations/evolution/NOTES.md), [`index.html`](explorations/evolution/index.html) |
| [`explorations/journey-markov/`](explorations/journey-markov/) | Journey Gravity — migrated to [caio-camargo/retell-viz](https://github.com/caio-camargo/retell-viz); frozen [`NOTES.md`](explorations/journey-markov/NOTES.md) + redirect stubs |
| [`explorations/launchpad/`](explorations/launchpad/) | Lean KSP-inspired rocket/orbit sandbox, raw WebGL2 — [`NOTES.md`](explorations/launchpad/NOTES.md) (the index of the build log) and [`notes/`](explorations/launchpad/notes/) (the build log, one file per area: foundations, vehicle, space, economy, world, flow, look, platform), [`PLAYTEST.md`](explorations/launchpad/PLAYTEST.md) (running playtest notes, prioritised), [`ROADMAP.md`](explorations/launchpad/ROADMAP.md) (milestones M0–M5, the eight lanes, refill rules and defaults for open questions; refills QUEUE), [`QUEUE.md`](explorations/launchpad/QUEUE.md) (work queue for all launchpad sessions, kept by the orchestrator), [`TESTING.md`](explorations/launchpad/TESTING.md) (what still needs a human to try: rows per area; sessions add one when they ship), [`PLAYROUTE.md`](explorations/launchpad/PLAYROUTE.md) (TESTING in playing order using presets only: seven sittings, the first hour first), [`TECH_SCOUTING.md`](explorations/launchpad/TECH_SCOUTING.md) (real space-tech advances mined for game ideas), [`SYSTEM.md`](explorations/launchpad/SYSTEM.md) (the star system catalog), [`POWERS.md`](explorations/launchpad/POWERS.md) (national flavours: hardware schools, tone, rival personalities), [`LATE_GAME.md`](explorations/launchpad/LATE_GAME.md) (the late game: the network, outposts, the tech ceiling, capstones), [`CREW.md`](explorations/launchpad/CREW.md) (astronauts: who they are, skill, the office, the look, suits), [`DECISIONS.md`](explorations/launchpad/DECISIONS.md) (every design decision, one line each; the one home for answers; rules in ROADMAP § Documents), [`archive/`](explorations/launchpad/archive/) (replaced text and the questions as asked), [`REVIEW-2026-10-11.md`](explorations/launchpad/REVIEW-2026-10-11.md) (a general project review: milestones and blockers, pillars vs the build, design debt; D17), [`REVIEW-2026-11-09.md`](explorations/launchpad/REVIEW-2026-11-09.md) (a code and process audit: physics, app, economy and saves, the tests; tasks R1–R24), [`BEAUTY.md`](explorations/launchpad/BEAUTY.md) (the beauty pass: an audit with before stills, the plan B0–B6 and costs; D18), [`PROBES.md`](explorations/launchpad/PROBES.md) (payload parts, asymmetry and pointing: antennas, cameras, radar, booms, the fairing, the CoM as a mechanic, the attitude law, the era ladder, builder tooltips; D20, D21), [`UI.md`](explorations/launchpad/UI.md) (UI hierarchy: research, an audit of the screens, rules and each screen's reads; D16), [`ELEMENTS.md`](explorations/launchpad/ELEMENTS.md) (draft: the grammar of text elements under UI.md's kit: 24 roles, what tells them apart, the dresses tested for function; mock-up `mockups/kit/`), [`KSPISMS.md`](explorations/launchpad/KSPISMS.md) (what the game inherited from KSP: kept, changed, open as D15), [`FACES.md`](explorations/launchpad/FACES.md) (the face engine: how game face creators work, genes/parts/paint/expression layers, a generator and lab; D12; parked by D26), [`EVA.md`](explorations/launchpad/EVA.md) (astronauts outside: uses, movement as one physical body, the figure, risk, slices E1–E4), [`PROGRESSION.md`](explorations/launchpad/PROGRESSION.md) (the loop between flights: unlocks, chapters, contact limits, the office as tables of models), [`BACKLOG.md`](explorations/launchpad/BACKLOG.md) (ideas worth keeping that are not work; only Caio promotes one to QUEUE), [`MIDGAME.md`](explorations/launchpad/MIDGAME.md) (from single flights to a network: the automation ladder, the launch rail, windows, satellites), [`GROUND.md`](explorations/launchpad/GROUND.md) (the ground of every body: shared generators, per-body recipes, slices G1–G7+), [`index.html`](explorations/launchpad/index.html) (the page; its code is [`sim/`](explorations/launchpad/sim/) and [`app/`](explorations/launchpad/app/), classic scripts: NOTES § "The file split"; `app/fault.js` catches errors with a panel, R9; [`fonts/`](explorations/launchpad/fonts/): the paperwork faces, VT323, and since v1.397 IBM Plex Sans and B612 (D52), with their licences), [`page.mjs`](explorations/launchpad/page.mjs) (the page as one text, for Node tools), [`terrain-probe.js`](explorations/launchpad/terrain-probe.js), [`test.mjs`](explorations/launchpad/test.mjs) (headless sim checks; `--list`/`--only`/`--smoke --jobs 4` via [`shards.mjs`](explorations/launchpad/shards.mjs)), [`check_numbers.mjs`](explorations/launchpad/check_numbers.mjs) (duplicate-number check, Q160; also `GAME_V`, Q285), [`check_docs.mjs`](explorations/launchpad/check_docs.mjs) (stale headers, docs missing from INDEX/ROADMAP, broken links, stale "after Qn"; test platform-15, Q298), [`hooks/pre-push`](explorations/launchpad/hooks/pre-push) (optional: `check_numbers.mjs` before a push; `git config core.hooksPath explorations/launchpad/hooks`, Q278), [`lint.mjs`](explorations/launchpad/lint.mjs) (swallowed code after `//`, no-undef across the page's scripts; test platform-12, R3), [`apphost.mjs`](explorations/launchpad/apphost.mjs) (the whole page headless in a vm; `tests/app.mjs`, R34), [`tests/`](explorations/launchpad/tests/) (test sections per lane, Q68), [`career.mjs`](explorations/launchpad/career.mjs) (economy balance runner: simulated careers per power flavour), [`HANDOFF-economy.md`](explorations/launchpad/HANDOFF-economy.md) (where the economy session stands and how to resume it), [`study_nyx.mjs`](explorations/launchpad/study_nyx.mjs) (n-body vs patched-conics study that sized Nyx), [`study_lagrange.mjs`](explorations/launchpad/study_lagrange.mjs) (Selene's L4/L5 hold on the game's own rails; LATE_GAME § Asteroids), [`study_control.mjs`](explorations/launchpad/study_control.mjs) (attitude-control budget: wheels vs gimbal, saturation, turn times; NOTES v1.40), [`study_ground.mjs`](explorations/launchpad/study_ground.mjs) (a body's ground recipe measured headless, `selene`, `enyo`, `hesper`, `astraea`, `theia`, `eos`, `tethys`, `phoebe`, `erebus` or `small:<kind>:<R>:<seed>`: crater counts, slopes and surfaces by unit, relief, seams, ground that never sees the sun; NOTES v1.58, v1.62, v1.65, v1.67, v1.70, v1.72, v1.75), [`study_spin.mjs`](explorations/launchpad/study_spin.mjs) (spin stabilisation: free spin vs Euler, a misaligned kick stage burn at several spin rates, SAS on a spun stage; NOTES v1.51), [`study_rcshold.mjs`](explorations/launchpad/study_rcshold.mjs) (gas per hour of an SAS hold with RCS on and nothing pressed, each mode, with and without wheels; notes/vehicle.md v1.377), [`study_slot.mjs`](explorations/launchpad/study_slot.mjs) (station-keeping: how far each orbit drifts off its Kepler rails under the moons' tides, and the m/s a day to hold it; NOTES v1.60), [`study_decay.mjs`](explorations/launchpad/study_decay.mjs) (orbital decay: lifetimes by altitude and Cd·A/m, preset payloads' drag, the averaged rails against a direct integration; NOTES v1.64), [`study_cycler.mjs`](explorations/launchpad/study_cycler.mjs) (an Aldrin Tellus–Enyo cycler on our scale: the turn each Tellus flyby must give vs what it can, taxi Δv; NOTES § "Q108"), [`study_debris.mjs`](explorations/launchpad/study_debris.mjs) (debris conjunctions: the pair-rate formula against an event-driven Monte Carlo, and what clutter costs a year; NOTES v1.82), [`study_pilot.mjs`](explorations/launchpad/study_pilot.mjs) (the pilot margin: sloppy hand-flown ascents per orbital preset, Δv lost against the script, the ◇ on the gyro autopilot; notes/vehicle.md § "Pilot margin", Q474), [`study_contact.mjs`](explorations/launchpad/study_contact.mjs) (where an uncrewed first orbit loses its link home against where its burns fall, any site and heading, `SHIP=`; Q581), [`fly_crewlunar.mjs`](explorations/launchpad/fly_crewlunar.mjs) (a crewed Selene landing and return flown end to end; test §27), [`fly_ladder.mjs`](explorations/launchpad/fly_ladder.mjs) (the Selene and Nyx mission ladders flown from the pad by procedure; test bodies-1), [`views.js`](explorations/launchpad/views.js) (fixed reference scenes for graphics before/after), [`builder.js`](explorations/launchpad/builder.js) (the 3D construction screen: placement, radial symmetry, part options), [`shot.mjs`](explorations/launchpad/shot.mjs) (headless-GPU screenshots of the live page, for judging graphics from the CLI) · [Strata assembly](explorations/launchpad/mockups/craft-design/README.md#strata-assembly) · [Strata flight workshop](explorations/launchpad/mockups/craft-design/README.md#strata-flight-workshop) · [Selene surface workshop](explorations/launchpad/mockups/craft-design/README.md#selene-surface-workshop) (crew landers, habitats, rovers and [surface operations](explorations/launchpad/mockups/craft-design/selene/operations.js)) · [`mockups/`](explorations/launchpad/mockups/README.md): standalone pages for Caio to pick from (identity, screens, the builder's panel, the city from the air, satellites that don't look alike, the payload bench, crew, suits, heads, faces, bodies, hardware schools, screen transitions), never loaded by the game; review 2 of 2026-11-11 [`REVIEW-2026-11-11.md`](explorations/launchpad/REVIEW-2026-11-11.md) with its scripts in [`review/2026-11-11/`](explorations/launchpad/review/2026-11-11/); the M3 readiness review [`REVIEW-2026-11-13-m3.md`](explorations/launchpad/REVIEW-2026-11-13-m3.md) with its script in [`review/2026-11-13/`](explorations/launchpad/review/2026-11-13/); and [`review/2026-11-12/`](explorations/launchpad/review/2026-11-12/) (the copy audit's script, `copy_words.cjs`: the long text in every panel, QUEUE Q603); [`review/2026-11-17/`](explorations/launchpad/review/2026-11-17/) (`selbench.js`: Selene's ground pass, its shader variants timed and its height calls counted, QUEUE Q91) |
| [`explorations/neuromechfly/`](explorations/neuromechfly/) | EPFL's *Drosophila* digital twin driven locally via flygym/MuJoCo — [`NOTES.md`](explorations/neuromechfly/NOTES.md), [`run_matrix.py`](explorations/neuromechfly/run_matrix.py), [`sweep_difficulty.py`](explorations/neuromechfly/sweep_difficulty.py) + [`plot_sweep.py`](explorations/neuromechfly/plot_sweep.py) (breaking-point sweep → `out/sweep.json`/`.png`), [`plot_contact.py`](explorations/neuromechfly/plot_contact.py) (measured contact, `--contact` → `out/contact.json`/`.png`), [`plot_feet.py`](explorations/neuromechfly/plot_feet.py) (foot landings → `out/feet.png`), [`plot_tempo.py`](explorations/neuromechfly/plot_tempo.py) (slowed CPG → `out/tempo.png`) |

---

## Standards

| File | Purpose |
|------|---------|
| [`standards/document_control.md`](standards/document_control.md) | Metadata, versioning, lifecycle, file format policy |

## Playbooks

| File | Purpose |
|------|---------|
| [`playbooks/README.md`](playbooks/README.md) | Playbook system guide and format template |
| [`playbooks/project-review.md`](playbooks/project-review.md) | Launchpad project review, run at each milestone's end (ROADMAP § Documents) |

## Skill Framework

| File | Purpose |
|------|---------|
| [`skills/README.md`](skills/README.md) | Points to shared meta-skills; explains what goes here |
| [`docs/skill-registry.yaml`](docs/skill-registry.yaml) | Canonical skill registry — versions, status, changelog |
| [`docs/skill-versioning.md`](docs/skill-versioning.md) | When and how to version skills |
| [`docs/skill-logging.md`](docs/skill-logging.md) | How to add execution logging to any skill |

## Reference

| File | Purpose |
|------|---------|
| [`docs/architecture-principles.md`](docs/architecture-principles.md) | The 8 workspace architecture principles (routing tree, machine drains, archive over delete, …) |
| [`docs/session-roles.md`](docs/session-roles.md) | Standing briefs for named sessions (playtest, studio; lanes and orchestrator point onward) |
| [`.claude/skills/playtest/SKILL.md`](.claude/skills/playtest/SKILL.md) | `/playtest [minutes] [focus]`: starts the playtest session (points at `docs/session-roles.md` § Playtest) |
| [`docs/coordination.md`](docs/coordination.md) | Session coordination profiles — A (file-based) vs B (DB-backed); choice recorded at setup |
| [`docs/launchpad-own-repo-plan.md`](docs/launchpad-own-repo-plan.md) | Proposal (2026-12-14): Launchpad as its own repo; the calls Caio has to make, what changes, order of work |
| [`docs/leaving-drive.md`](docs/leaving-drive.md) | Runbook: moving the repo out of Google Drive (check, commit, copy on both machines, push, freeze); script `docs/leaving-drive.sh` |
| [`docs/claude-configuration.md`](docs/claude-configuration.md) | Multi-surface Claude configuration patterns (Desktop, Code, Projects) |

## Shared Meta-Skills

Meta-skills are maintained centrally in
[claude-project-framework](https://github.com/caio-camargo/claude-project-framework/tree/main/shared/skills)
and shared across all projects. (Locally they sit alongside this folder in the framework clone.)

| Skill | Purpose |
|-------|---------|
| `skill-status` | List all registered skills with version and manifest health |
| `skill-health` | Full skill audit — validate files, detect manifest drift |
| `research-workflow` | Research best practices before building any workflow |

---

<!-- Add project-specific sections below as the project grows.

## Research
| File | Status | Purpose |
|------|--------|---------|
| `docs/research/topic-best-practices.md` | Active | Best practices for [topic] |

## Project Skills
| Skill | Version | Purpose |
|-------|---------|---------|
| `skills/my-skill/` | v1.0.0 | What it does |

-->
