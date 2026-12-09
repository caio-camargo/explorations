# Launchpad — the presets-only playtest route
**Version**: 0.2.7 · **Author**: Caio Camargo + Claude (QA session) · **Created**: 2026-10-08 · **Updated**: 2026-11-12 · **Status**: draft, ready to play
**Purpose**: An order to play [`TESTING.md`](TESTING.md) in using **only the presets** (fourteen since the Beeper, Passenger Orbiter and Docking were added), so Caio can play before
the construction screen is easy for a newcomer (QUEUE Q54; it covers W8, the human playtest for M1). Each step names its
TESTING rows. The rows hold the full "looks right if" text. This file is only the order and the setup.

**Rules of the route**
- Pick a preset and LAUNCH. Never place a part. Reading the builder's panels for a preset is fine (sitting 7).
- **Judge what a machine can't judge**: feel, difficulty, whether something is clear, whether it's fun. Where the robot
  has already measured a row (`(robot)` in TESTING), that row is listed only when it says *needs a human*.
- **Marking:** put the result in the row's `#` cell in TESTING.md: `✓ n`, `~ n` plus a word, or `✗ n → P#…`. Or just
  tell the playtest session what you noticed (`/playtest`), and it files the items; it also plans each sitting from this file.
- Sitting 1 is the one M1 was about (M1 closed 2026-11-12 on Caio's play, W49; the sitting still checks the momentum work). **The robot's half of M1 passes** (re-run 2026-10-12 on v1.135, through the rooms: `playtest.mjs m1`,
  a new career to the beeper on presets, the flight reports and no overlapping boxes), so a person's first hour is what's left. Do
  it first. The other sittings can go in any order. Each one says how long it takes.

## What your play still has to answer (2026-11-11, review 2 session)

Caio has played more than an hour and filed what he noticed (PLAYTEST). These are the decisions that still wait on
something only play can show. Each is one short try and one answer. Play a **fresh career on Normal, no tester
flags**, unless the row says otherwise. Tell any session the number and your answer; it records it.

| # | Try this | The question it answers | Waits on it |
|---|---|---|---|
| 1 | Lose a rocket on a real flight, then press **Revert**. Next flight, fly the same design in the **simulator** first | Would you miss Revert on Normal if only the simulator were left? | D35 (revert stays until you say). **Caio 2026-11-18:** keep it while he playtests; he'll decide the gameplay question later. **Closed 2026-12-09 (D58): Revert stays for good** |
| 2 | Order a second rocket while one is being stacked | Does waiting for the hall annoy you enough to pay for a second bay, or do you like going back to the build screen between flights? | W54: economy measures the hall first; your answer still weighs |
| 3 | Play to the first orbit and watch the news | Did a rival take a first before you? Did it feel like a race or like a loss you could not avoid? (The robot lost the first race in all 54 careers.) | REVIEW § 8 row 15, rivals |
| 4 | Finish any mission | Do you know at once that it is done, what it opened, and what to fly next? | Q569, Q570 (built); Q571, Q572. **Caio 2026-11-18:** the Mission complete line and the cards are good, "a big improvement"; wants to page back through the cards (#171) and new things marked afterwards (#173) |
| 5 | In the builder, look for a part that is closed | Does a closed part read as a goal (you know which mission opens it) or as a wall? | D34, Q577, Q578 |
| 6 | Fly the first flight with **Guided** on, the second with it off | Is Guided help, or does it fly the rocket for you? Should it be on by default? | Q553's five questions |
| 7 | In orbit, save, then reload the page | What did you expect to find: the craft where it was, the craft at the moment you took control, or the craft lost? | D45: Easy and Normal, the craft at the moment you took control; Hard, lost (TESTING 393) |
| 8 | One flight on **Hard** | Is Hard a different game or the same one with less slack? | D25, the levels |
| 9 | Five minutes with sound on (F4): liftoff, staging, wind, re-entry | One word per sound: keep, change, or cut | REVIEW § 8 row 17 (parked until you have heard it) |
| 10 | Open the crew screen, then go straight to a flight | Do the drawn crew and the photographic world belong to the same game? | REVIEW § 8 row 18, two looks |
| 11 | Put a TV satellite a little off its target orbit | W46 answered: half the mission pay inside 2 %, with a line on the miss. Does that feel fair? | W46 |
| 12 | Open `mockups/bodies/index.html` and `mockups/sky/index.html` | Pick per view (bodies); subtle or showpiece galaxy, which sun (sky) | W29, W39 |
| 13 | With `?tester`, jump a rich career to year 3 | Is there anything left you want to buy? | REVIEW § 8 row 12, money after year 3 |

Not on this list because play cannot answer them yet: solids (Q550 is not merged), contact limits (not built), the
winged return (a plan).

**Where to play:** <https://caio-camargo.github.io/explorations/explorations/launchpad/index.html> (what's on `main`), or
locally `python -m http.server 8799 --directory C:/Users/caioa/dev/explorations/explorations` and
`http://localhost:8799/launchpad/index.html`. Add **`?tester`** for sittings 2–8. The tester has its own save and never
touches the career.

**Tester setup (sittings 2–8), once:** F2 → *Infinite money*, *Full know-how*, *All tools*, *No ignition failures*,
*Instant stacking* on. Esc menu → perf readout on. Click once on the page and press F4 for sound. While you're in the
menu, try each control once (row **100**, robot ✓; it's on W8's list), and the newer ones: go to a day, set funds, era
skip, mission ticks (row 126).

---

## Sitting 1 — the first hour, as a new player (no tester, ~60 min)

Plain URL, no `?tester`. If you have a career save, play it in a private window instead, so the save stays as it is.

| Step | Do | Rows |
|---|---|---|
| 1 | Start a career: read "Whose program?" / "How does it start?" as if you'd never seen them (the chosen one is ticked; picking a start begins the career); meet the world's powers | 75 (robot ✓: here it's about whether you *understand* the choices), **137**, 173, 210 |
| 2 | You're at **the director's desk** (the Program): the letterhead, the in-tray on the left (**IN · n**: decisions, offers, the news), the folder's tabs in the middle, the wall on the right. Take one or two contracts from the board | **196**, 79 (*needs a human: rewarding*), 99 |
| 3 | **TO THE DESIGN TABLE ▶ [B]**: the design is a scale model on a drafting table. Most parts are dimmed at the start (*opens with …*): a new career has the Sounding's kit and little else (the unlock map, v1.311). Preset **Sounding** → read the cost line and the Δv table, **BUILD AND LAUNCH ▶ [L]** (the Rollout on the real pad: read its checks), LAUNCH **straight up at full throttle**: that one flight does *Above the weather* and the *Structural test flight* (max-q 20 kPa; the robot's reaches 25). Watch the know-how and the logbook after you land; back at the desk, the wall has your liftoff photo. Then look at the design table again: the Kestrel, the Petrel and the 8 t tank are open | **197**, 23, 22, 84, **157**, 152, **369** |
| 4 | **Passenger** first (it flies *Passenger: the hop*), then **Hopper** hops: its capsule and heat shield open with the hop, so before it the Rollout refuses the Hopper and says what it waits for. Fly with ignition failures on (that's the career default). Read the Hopper's *Touchdown* line on the Design table first; if one topples after landing, does the message tell you why? | 15, 9, **215** |
| 5 | **Beeper** to orbit for *The beeper* (its Petrel's first flight can fail to light: the robot's beeper did on every new career until v1.317 gave each career its own dice; if yours does, fly it again), then **Passenger Orbiter**: once round and home for *Passenger: one orbit* (both v1.73 presets, the Orbiter's launcher with the payload in the pod's place). Gyro-era SAS (Stability + pitch keys only). Count the tries | **1**, **101**, 147 |
| 6 | Between launches: the stacking days, "Coming up", Wait; follow the NEXT line (the sticky note); read the news in the in-tray. Once the beeper is up, press **C** at the desk: **mission control**. Can you find it on the ground track? | 78, 91, **156**, 141, **213** |
| 7 | End flights three ways: land at home (the button reads **Recover vessel**), crash, end in orbit (☰ → End flight). Each ends at **the flight report** on the desk: can you tell what you earned or lost from its ledger? Esc mid-flight on one of them; Revert one once; reload the page once and open *Last flight* | **97**, **127**, **198**, 205, 136, 172 |
| 7b | ☰ → Settings: sound, graphics (Low/High), readouts; reload | 155, 216 |
| 8 | Overall: where were you stuck, where were you bored, did the money feel tight but fair? | 76 |

**The first-orbit missions can be flown on presets** since v1.73 (PLAYTEST #24): the Beeper reaches orbit with ~1.5 km/s
to spare; the Passenger Orbiter goes once round and lands at ~4 g. The career moves past epoch 1 on presets alone now,
so judge the progress as well as the flying.

Write the answer to step 8 down even if it's one line. It's M1's finish line ("where they got stuck or bored is
written in PLAYTEST").

## Sitting 2 — around home: hops, sites, the world (tester, ~40 min)

| Step | Do | Rows |
|---|---|---|
| 1 | **Sounding** lob: watch the impact X and its ± spread; aim the next one at a city on the map | 10 (spread not yet checked), **16** |
| 2 | **Sounding** lob 600+ km out to sea; then one that lands in a neighbour's country | 111 |
| 3 | **Passenger** down under chutes with warp: does the float feel too long? | **9**, 6 |
| 4 | **Hopper** hops from sites with different ground (slope, ice, sand, forest; the radar row names it) | **33** |
| 5 | **Hopper** or **Sounding**, low over mountains and a coast, perf readout on | **30**, **31** |
| 6 | Near a city by day, then a date jump to night | 32 |
| 7 | Picker → **Sea Platform**; orbit the camera round the pad. Silly or fine? | **27** |
| 8 | Program header → **Rover yard**, the default rover: ramps, side slopes, trainer mode | **34** |
| 9 | Map (M), C for the atlas: biomes, borders, hover over places | 123, 124 |
| 10 | **Hopper** or **Sounding** low over a pole | 146 |

## Sitting 3 — big rockets and the ascent (tester, ~30 min)

| Step | Do | Rows |
|---|---|---|
| 1 | **Heavy** from the pad: booster separation, the smoke column seen from the pad, Link row on the climb (no "plasma blackout" now) | 5, 45, **122** |
| 2 | **Asparagus**: is the "boosters empty, stage to drop them" prompt noticeable enough? | **7** (*needs a human*), 122, 108 |
| 3 | **Heavy** at night on the pad, perf readout on: still playable? | **47**, 40 |
| 4 | **Lunar**: hand-fly with SAS off, then on; then yank it hard at max-q (W for 3–4 s around 15–25 kPa) | 107, **3** |
| 5 | Any flight: how do the controls, zoom and frame rate feel? | **2** |
| 6 | Sound on: a launch, staging, a chute, a crash; each engine (Sounding, Heavy, a Wren lander); an entry and boosters falling away | **114**, 158, 159 |
| 6b | **Orbiter** climb, camera low behind the engine: the bell swivels under SAS | 150 |
| 7 | Some quick refView looks, if you want them (TESTING header says how): 4–9 parts, 30–36 plumes | 35 |

## Sitting 4 — Orbiter in orbit and home again (tester, ~30 min)

| Step | Do | Rows |
|---|---|---|
| 1 | **Orbiter** to orbit with Prograde hold (All tools). Then **Esc → Save as autopilot** | 1, 11 |
| 2 | In orbit, SAS off: hold a pitch key until the wheels saturate, then a short burn. Does the HUD row explain itself? | **104** (fixed since the robot's ✗, P#18) |
| 3 | SAS Stability: a 90° turn on wheels only, then the same with the engine lit | **103** |
| 4 | SAS off: hold roll a while, then tap pitch: does the stage cone instead of turning over? Then SAS on | **119** |
| 5 | Retro burn, the bare pod home from low orbit: are the heat readouts easy to follow? | **8** (low-orbit half) |
| 6 | On the pad: ▶ Autopilot, press a key midway. Is taking over seamless? | **11** (*needs a human*) |
| 7 | Next flight: ▶ Procedure. Then hand-fly a better ascent and look for the news line | **12** |
| 8 | From orbit, note the galaxy band; later, after a Fresh sandbox, look again | 151 |
| 9 | Stage in orbit so a spent stage stays up; end the flight and find it in the Program | 148 |

## Sitting 5 — Selene (tester epoch 4, ~90 min, can split)

| Step | Do | Rows |
|---|---|---|
| 1 | **Probe** to orbit; plan the transfer with a maneuver node (N, drag the handles); warp to the burn; Maneuver SAS | **50**, 54 |
| 2 | Same flight: far-side photo (downlink waits for line of sight), then the impactor. Watch for the staged-pay news | **68**, 92 |
| 3 | **Big Lunar**: land on Selene by hand, under 4 m/s | **69** |
| 4 | **Big Lunar** or **Sample Return** home, shield first: does the shield clearly matter? | **8** (Selene half), 68 (sample return) |
| 5 | **Crewed Lunar** on the pad: Backspace at the pad, then again at ≥ 15 kPa | **70**, 108 |
| 6 | **Crewed Lunar** to Selene and back by hand, in one sitting | **71** |
| 7 | On the pad afterwards: ▶ the "Selene land" procedure, and the re-fly to the spot you landed on; then M, Tab to Selene, click a crater and ▶ Procedure | 13, 125, **166** |
| 8 | **Probe** on a Selene transfer: chain two nodes (N, N, ◀ ▶ in the node panel); End flight while it coasts and watch it arrive under Program → Fleet → *In flight* | **167**, 168 |

## Sitting 6 — satellites, contracts, Nyx (tester, ~60 min)

**Park high: orbits decay since v1.64.** Between flights the thin upper air drags on everything left in orbit. A dry
Probe-sized satellite lasts under an hour at 110 km (the usual parking orbit), ~5 days at 150, ~70 at 200, ~a year at
250 and ~3 years at 300 km. Anything that must still be up later in this sitting goes to **250–300 km**, or keeps some
propellant to hold itself up (~0.09 m/s a day at 200 km). The Program line says how long each one has. Missions and
contracts complete during the flight, so a low reconnaissance orbit still pays; it just doesn't last.

| Step | Do | Rows |
|---|---|---|
| 1 | Epoch 3: the utility sats (polar weather, TV stationary, disaster watch, navigation), all with the **Probe** | **74** |
| 2 | A camera **Probe** in polar orbit at ~300 km (it has to survive the date jumps): imaging contracts; then date jumps and read the disaster news | 94, 113, 140 |
| 3 | Fly a **Probe** to the orbit of a sat contract, then dispatch that contract and watch it fly. For a deviation turn off *Full know-how* (an unknown upper engine may not relight) and press Take control | **120** (the "one tank short" half needs the builder) |
| 4 | Field-station and aurora contracts (Hopper, Sounding) | 112 |
| 5 | Orbit near a saved satellite (diamond marker; one parked above ~250 km in an earlier flight, so it's still up) and fly past it; G to target, close the distance | 49, 56 |
| 6 | Epoch 4: the far-side flight shouldn't find Nyx; a **Probe** to ~25,000 km should weigh it in 12 h. Is the reveal a payoff? | **72**, **121** |
| 7 | Epoch 5: look at Nyx from the ground and from space; a prograde and a retrograde orbit round it; land under 3 m/s | 49, **55**, **73** |
| 8 | **Beeper** in the Design table: its Lifetime line, before and after accepting a satellite contract | 165 |
| 9 | Program → Network [N] with satellites up and a dispatch booked; skip to the next computing era and service a TV satellite that falls behind | 164, 163 |
| 10 | A **Beeper** flown by hand from a leased site abroad, then a satellite contract dispatched on it | 154 |

## Sitting 7 — the program with the tester (~30 min, no flying)

| Step | Do | Rows |
|---|---|---|
| 1 | Three new sandboxes (Fresh, twice): open superpower, closed superpower, resource state; a year of date jumps each. Do they *play* differently? | **82** |
| 2 | Ownership decisions after two firsts; a contract with ⚠ sanctions | 81, 80 |
| 3 | Run a bad career (no *Infinite money*) and see whether a career move turns up | 83 (tester → *Set funds*) |
| 4 | Industry: test stand (turn *Full know-how* off to see the gains), study a trajectory, read the spreads | **86**, 57 |
| 5 | Fleet → ground stations at home and abroad; a refusal | **93** |
| 6 | Logbook (F): a record, Copy this design, LOAD DESIGN, fly its tape | 53 |
| 7 | Builder panels, reading only: the Control block on Orbiter, Heavy, Sounding, Passenger, Lunar; the eras arriving with date jumps (*All tools* off) | **106**, **102** |
| 8 | Two to three in-game years of flights and date jumps: neither broke nor drowning? | 89 |
| 9 | A Fresh sandbox as a company in a frugal or resource world: lose the first orbit attempt (set funds low), then read the offers | 149 |
| 10 | Tester → Go to body: each SYSTEM.md body at three distances (shapes, not colours) | 138 |

## Sitting 8 — docking on the Docking preset (tester, ~40 min)

The **Docking** preset (a probe core with a port, RCS and gas on an Orbiter-class launcher) puts the docking rows on the
presets-only route. The robot docks in about 3½ minutes from 50 m (rows 59, 116); this sitting is about whether a person can.

| Step | Do | Rows |
|---|---|---|
| 1 | Launch a **Docking** to ~250 km and leave it there (End flight) | 160 |
| 2 | Launch a second; G to target the first; close in with RCS (V on; I/K, J/L, U/O); watch the gas Δv row | **58**, **56** |
| 3 | Docking SAS from ~50 m, the Port and Line up rows; latch; then undock | **59**, 60, 160 |
| 4 | Undocked and close by: is the HUD still readable with RCS, a target and two vessels? ] / [ to switch | 98, 62 |

---

## Not on this route

- **Need the builder** (after the vehicle lane's newcomer pass, ROADMAP M1): 4, 14, 17–21, 24, 105, 118, and the newer
  part rows 144, 153, 161 (power, legs, RTG).
- **Need a built station, bay, claw, arm, base or rover** (two Dockings are not a station): 60's claw half, 61, 63–67,
  169–171, 116 (the Docking hasn't the Δv for Selene), 115, 117, 142, 143, 145.
- **Can't be reached**: 29 (the only downrange warning is on a foreign site you can't launch from).
- **The robot already judged them, and they need no human feel** (glance at them as they come up): 5, 6, 25, 26, 28, 36–44,
  46, 48, 51, 52, 61, 62, 77, 84, 85, 87, 88, 90, 92, 95, 96, 98, 100, 107–110, 115, 122, 125.
