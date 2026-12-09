# Elements — the grammar of text on a screen
**Version**: 0.1.24 · **Author**: Caio Camargo + Claude (design desk) · **Created**: 2026-11-18 · **Updated**: 2026-12-09
**Status**: **the roles, the code and the Assembly's dress are decided (D50, 2026-11-18).** Nothing in the game
follows it yet; the build order is § 7 (filed under QUEUE *Proposed*). The sans: IBM Plex Sans and B612 (D52). A flight HUD mock-up for Q477: the direction and VT323 figures decided (D53); amber, pointer gauges, legend keys (D55): § 6.1; queued as Q477. The Rollout, the Program and the Debrief mocked: § 6.2. **The office is real documents (D54)**; its graphics are being worked up on the Debrief, the commands that leave a screen are folders (D59), and the Program is mocked as documents (Missions, Contracts, Fleet and World, 2026-12-09): § 6.3. The Assembly mocked on real numbers (folds, NEW, pictures, the right pane two ways): § 6.4.
**Purpose**: Caio (2026-11-18): "text boxes and such... have a very claude-y look, which is serviceable for development
but not definitively... first doing some research on design principles and semiotics of text elements, like what
should be similar and what different, how to establish similarity and difference and hierarchy." This is the layer
[`UI.md`](UI.md) names and never defines (rule 11, "a small kit"): which kinds of text exist, which must look alike,
which must differ, and what carries each difference. UI.md says *what* a screen shows and in what order; its § 4.1
says how each place is dressed. This sits between the two, and it re-examines the dress for function (Caio: the
identity is "only loosely fixed... subject to reevaluation for function").

Mock-up: [`mockups/kit/`](mockups/kit/index.html) (the Assembly in four dresses, a role sheet, squint and grey
checks). Stills: `output/launchpad/mockups/kit/`.

---

## 1. Today, measured (the Assembly at v1.366)

Still: `mockups/kit/today.jpg` (1258 × 702, the Orbiter preset, a part hovered).

1. **One shape does seven jobs.** The same rounded, hairlined box is a command (*undo*), a toggle (*snap*), a choice
   (*×2*), a way out (*← Program*), a part you pick up (*Command pod*), a staging event you drag (*ignite Kestrel*)
   and a purchase (*Study 3.2M*). Nothing says which of these a box is before you press it.
2. **Cyan means five things:** the title, some headings (*PAYLOADS*), some values (*60M*, *57M*, *5288 m/s*), the date
   line and the launch button. Orange is a count (*Inbox 4*), the stage numbers and a caution. Red still marks
   an upper stage's TWR 0.39, which is normal (UI.md § 1 item 3, open since October).
3. **Headings have three looks and no rank:** *PARTS* (dim capitals), *PAYLOADS* (cyan bold capitals), *STAGING*
   (bright capitals with a dim word after it). Which contains which is told only by position.
4. **Size and corner mean nothing.** `index.html` and `app/*.js` use 21 font sizes (8.5 to 22 px, ten of them
   between 9 and 13.5 px) and 5 corner radii; `builder.js` adds its own.
5. **One voice.** Everything is the system monospace: a part's name, a number, a sentence, a heading and a button are
   the same face at nearly the same size. With the translucent navy panel, the cyan hairline and the spaced capitals
   this is a code editor's theme, which is why it reads as a development tool.
6. **Numbers don't line up.** The parts' masses run 0.84 t, 0.0184 t, 0.00461 t: different precision, no shared
   decimal place, the unit as loud as the figure. The stage lines are runs joined by dots, so no figure sits under
   the one it compares with.

## 2. Principles (from the research)

Sources in § 9, each marked as read this session or recalled.

1. **A look means something only by its difference from the others** (Saussure). So the roles come first (§ 3) and
   the looks second. A difference that marks no distinction is noise (21 sizes); a distinction with no difference is
   ambiguity (one box, seven jobs).
2. **The common case is unmarked** (markedness, Jakobson). Plain body text is the default; every mark (bold, capitals,
   colour, a box) is a departure the eye pays for. Marks are a budget: the rarer and more important a thing, the more
   it may spend.
3. **Variables have different powers** (Bertin). Position and size are *ordered*: the eye ranks them. Weight and tone
   are ordered in two or three steps. Hue, typeface, case and shape are *categorical*: they say kind, never rank. So
   rank goes on position, space and size; kind on face, case and shape; condition on hue. A cyan heading beside a dim
   one asks the eye to rank by a variable that can't rank.
4. **One variable per distinction; two only where a miss costs.** Butterick: space first, then weight, then the
   smallest size step that shows, and never bold, capitals and size piled on one heading. The standards add: colour
   is always backed by a word or a shape (MIL-STD-1472F, via FAA HFDS 6.1.2.1.8b), so nothing fails in grey.
5. **Group by nearness first, likeness second, a box last** (Gestalt; NN/g on common region). A boundary overpowers
   the other two and adds clutter, so it is kept for where spacing can't do the job.
6. **A box must mean one thing.** Factorio's rework is the worked example: its team stated which shapes are raised
   (buttons) and which are sunken (fields that hold something), and players objected wherever a screen mixed the
   two. Norman's term is the *signifier*; NN/g reports that weak ones leave people unsure what can be clicked.
7. **Labels are graded, and never repeat their parent** (MIL-STD-1472F, via FAA HFDS 6.1.2.1.2–5, 6.1.2.2.12): group
   labels larger than control labels, each step at least about 25 % larger than the one below, three levels (system,
   group, component), and a lower label never restates a higher one ("rpm", not "engine rpm"). One-word labels in
   capitals, phrases in mixed case (6.1.2.3.10–11). A line round a group carries its label centred at the top, in a
   break in the line (6.1.2.2.7).
8. **The value is the content; the label is support** (Refactoring UI). Drop the label where the format says it
   ("12 left"), quieten it where it stays, and reverse that only where people scan by label (a spec sheet).
9. **A typeface is a voice** (van Leeuwen: type signifies by connotation, through features such as weight, slope,
   expansion and regularity). So a second face should mark *who is speaking*, not rank. Every period medium this
   game borrows already makes that split: a form is **printed** by the office and **typed** by the clerk; a panel is
   **engraved** by the maker and **lit** by the instrument; a drawing is **lettered** and then **figured**. That is
   the label/value distinction, native to each dress.

## 3. The roles

Twenty-nine kinds of text and text-holder, found by going through the Assembly, the part card and the flight HUD
(the fold and the new mark came from the Assembly's mock-up, § 6.4, D61).
The mock-up's *Role sheet* shows each one live in every dress, and its footer names the role under the pointer.

| Group | Role | What it is | Alike with | Differs from, and by what |
|---|---|---|---|---|
| Structure | **Place title** | where you are; one per screen | every screen's title | a group heading: one size up |
| | **Group heading** | names a functional group | the same rank on every panel | the title: one size down. A name: it starts a block, with space above |
| | **Sub-heading** | a category inside a group | every category line | a group heading: one size down, quiet, capitals |
| | **Fold** (D61) | a sub-heading that opens and shuts what is under it | every list that folds | a sub-heading: a marker that turns. A command: no plate; it shows or hides, it does not act |
| Data | **Label** | names a value; the system speaking | every label and column header | its value: weight and tone |
| | **Value** | the data: figures of one width, fixed decimals | every figure on every screen | its label: weight and tone (in a dress, also the hand that wrote it) |
| | **Unit** | belongs to its value; in a table, said once in the header | every unit | its value: tone and weight |
| | **Name** | what a thing is called (part, site, craft) | values: both are the data | a heading: it never starts a block |
| | **Index** | which one in a sequence (stage 1, 2, 3) | every sequence number | a value: a fixed first column. Never colour |
| | **Count** | how many wait for you | every such count | a value: a filled pill, the only round shape |
| Judgement | **Verdict** | a judgement in a word (GO, PROBABLY, NO-GO) | every verdict (Rollout, Debrief) | a value: a word in capitals, fixed width, reserved colour. A command: no fill, never reacts |
| | **Caution / warning** | will need action / act now | the master caution | prose: a glyph and an edge in the reserved colour; the words stay in the ink |
| Prose | **Sentence** | what a thing is; mixed case; UI.md § 2.1's budget | all prose | a label: length and case |
| | **Note** | a condition, a source, a status | every aside | a sentence: one size down, quiet |
| | **Prompt** | the one next step; one per screen | every prompt | a sentence: a marker, and there is only one |
| | **Term** | a word the glossary explains on hover | every term | a command: a dotted underline, no plate |
| Controls | **Command** | does something now; a verb | everything pressable shares the plate | static text: the plate |
| | **Primary command** | the one action the screen exists for | commands | a command: size and fill; one per screen |
| | **Toggle** | on or off, and it stays | every switch | a command: an indicator that is always there, lit when on |
| | **Choice** | one of several | tabs | a command: plates joined edge to edge, the chosen one inverted |
| | **Navigation** | leaves the screen | every way out | a command: an arrow, and its place in the title row |
| | **Key hint** | the key that does the same | every key hint | a count: outlined, not filled |
| Things | **Well** | holds objects; the only sunken region | every list of objects | a panel: sunken |
| | **Object** | a thing you pick up (a part, a saved design) | tokens, crew, anything picked up | a command: a row in a well, no plate of its own |
| | **Token** | an object in a sequence (a staging event) | objects | a command: a grip edge, inside a well |
| | **Picture** (D50) | a part's side silhouette | every part, wherever it is listed | another kind: shape. Another size: scale, in three steps. One tone, never colour |
| | **New mark** (D61) | a status of an object: just opened, not yet looked at; gone once seen | every thing just opened | a count: outlined, a word. A verdict or a caution: in the ink, never a reserved hue, never a stamp |
| Judgement | **Lamp** (cockpit only) | a caution as a tile outside any readout, dark until it matters | the master caution and its tiles | a key: no raised edge. A verdict: it lights and goes dark |
| Data | **Gauge** (D55, cockpit) | a value drawn as a pointer on a scale against a limit | every gauge (fuel, heat, load, throttle) | a value: a length, not a figure. A lamp: never a filled block in the phosphor's colour |

States, the same on every role that has them: **held or chosen** = inverted (ink and ground swapped); **not
available** = faint, with its reason one hover away; **hover** = a tint, never a change of shape.

## 4. The code: what carries each distinction

| Distinction | Carried by | Steps | Never by |
|---|---|---|---|
| Rank (title, group, category) | size, with space above | 3, each ≥ 1.25 × | colour, a box |
| Label or value | weight and tone; in a dress, the hand | 2 | size, colour |
| Data or the system's words | typeface (where the dress has two) | 2 | colour |
| Pressable or not | the plate | 2 | colour, an underline |
| Opens or shuts | a marker that turns, on a sub-heading (no plate: like a term, it changes what you see, not the design) | 2 | a plate (eleven in one list), hiding the heading |
| Which kind of control | one added feature on the plate (indicator, joined edge, arrow) | 4 | a different shape per control |
| Object or control | the well | 2 | |
| Held, chosen, on | inversion | 2 | hue |
| Condition | hue **and** a word or glyph: amber = will need action, red = act now, green = GO (UI.md rule 4) | 3 | hue alone |
| Available or not | tone | 2 | hiding it without a reason |
| Order in a sequence | position, and an index figure | | colour |

The budget this gives a screen: **4 sizes** (footnote 10.5, body 13, title 16.5, and poster type for big moments
only: UI.md rule 11), **2 weights**, **3 tones** (ink, quiet, faint), **3 hues, all reserved**, **2 faces at most**,
**2 enclosures** (plate, well) besides the panel itself. **One accent: the power's colour, on the primary command
and nowhere else** (D50). That puts a limit on the powers' colours: one near red or amber makes the launch button
read as an alarm (the mock-up's *Power* swatches: cobalt is fine, terracotta reads as red on paper, ochre as
amber). A power whose colour is in that range needs a darker or cooler variant for the button.

Changes this makes to content, not only to looks (all in the mock-up):
- **Stages become a table**, units in the header, so each figure sits under the one it compares with.
- **Masses share a format:** kilograms under 0.1 t, two decimals above (80 kg, 0.84 t), not 0.0184 t.
- **A normal number is never red.** TWR 0.39 is a value; "Gets off the pad" is the verdict and carries the colour.
- **A toggle's name is its state's name** (*Snap*, lit), never a verb.
- **The launch button stays on screen:** the right panel scrolls above a fixed foot.

## 5. The identity, re-examined for function

A dress may change every surface, but it must supply every variable in § 4. Tests, in order:

1. Two weights, or two tones, legible at footnote size.
2. Figures of one width, with Δ, ×, →, ° and · in the face.
3. Sentences in mixed case (principle 7).
4. A plate and a well that can't be mistaken for each other or for a stamp.
5. The three reserved hues free: no surface, phosphor or ink of the dress may be amber, red or green.
6. A panel 280–350 px wide holds the parts list and a six-column table at the dress's body size.

| Dress | What it is | Passes | Fails or strains |
|---|---|---|---|
| **Plain** | no costume: one DIN face, dark neutral, no hue | all six | says nothing about the era; it is the control case |
| **Form** | a printed form filled in on a typewriter: section headings in printed capitals over a rule (D61; first a filled bar, which competed with the primary command when blurred: § 6.4), small printed labels, typed entries, dot leaders from a part to its figure, checkboxes, rubber stamps | 1–5. The printed/typed split is principle 9 for free, and stamps are a native verdict | 6 strains: Courier is wide, so the body drops to 12.5 px and long part names run close to their figures |
| **Drawing** | an engineering drawing: lettered capitals, a parts list with item numbers, ruled tables, headings in a break in the line | 1–6 | drafting lettering has one weight, so label and value differ only by case and tone: the weakest pair of the four. Dark blue prints were already old by the 1950s (recalled, not checked) |
| **Panel** | an instrument panel: engraved capitals, groups ringed with the label in the line (MIL's own rule), lit keys, readouts on glass in VT323 | 3, 4 | 1: VT323 has one weight, so emphasis must be reverse video or half brightness. 5: **amber phosphor is the caution colour** (toggle *Amber phosphor* in the mock-up: the Inbox count and PROBABLY vanish into the readouts), and green phosphor would be GO; the mock-up uses white. 6: glass type needs 15–17 px to read, and the six-column table fits with 18 px to spare only at 15. Data outside a readout needs its own little window, which then looks like a plate |

What follows from the table:
- **The grammar is independent of the dress.** All four are the same HTML with the same role classes; only the
  dress's block of CSS differs. That is Q480's token sheet (one place, one block), with roles as the thing a place
  styles.
- **The office's dress suits the Assembly better than the cockpit's.** A parts list and a stage table are a
  catalogue and a tabulation: paper's home ground. Form and Drawing pass where Panel strains. This agrees with UI.md
  § 4.1 item 4 (the Assembly as the model on a desk).
- **The cockpit's amber needed a decision before Q477, now made (D51: lamps)** (the flight HUD as the instrument panel, "amber VT323
  readouts"): either the readouts are not amber, or caution is not amber on that screen. Real panels keep the two
  apart by putting cautions on separate lamps, so a lit caution tile outside the glass may be enough; that wants its
  own mock-up, in flight.
- **Found on the way, in a built screen:** the charter marks its ticked boxes with a red ✗ (red is "act now").
  Small; not changed.

## 6. What the mock-up shows, and what was checked

`mockups/kit/index.html`, served or opened as a file. Bar: **Dress** (keys 1–5: Today, Plain, Form, Drawing, Panel),
**View** (Assembly, Role sheet, Cockpit caution), **Power**, **Checks** (Squint, Grey, No pictures, Amber phosphor). Hover anything: the footer names its role
and its rule. The content is the real Assembly's (the Orbiter preset's figures; part names and specs from the game),
regrouped only as § 4 lists. The background is the game's own frame with the panels hidden.

Checked this session, from stills at 1258 × 702:
- **Squint** (Plain): what survives the blur is the launch button, the held part and the Inbox count. The first two
  are the screen's read 1; the count is arguably too loud.
- **Fit:** the stage table measures 296 px in the Panel dress's 314 px; the other dresses have more room.
- **Added after D50:** a **picture** on every part row (ten hand-drawn silhouettes, scaled in three steps; filled
  on the form, line art on the drawing; *No pictures* hides them to compare). They are placeholders: the game has
  each part's real profile (`prof` in the part definitions), which is what a build would draw. **Power** swatches
  for the launch button. The **Cockpit caution** view (§ 8). Opening the page as a file works (the fonts load).
- **Not checked:** the Grey toggle's stills were captured but not inspected (each condition has a word or glyph by
  construction); any dress on the flight HUD, the Program or the map; any window larger than 1258 × 702; a
  colour-blind simulation; whether Bahnschrift exists off Windows (it is a stand-in: the game bundles no sans).

### 6.1 The flight HUD on the roles (2026-11-19, for Q477)

`mockups/kit/flight.html`, opened as a file. The flight screen as the instrument panel, from the same roles: engraved
B612 for the system (labels, headings, key legends), lit figures on glass for the data, cautions on lamps (D51). The
backgrounds, the navball and *Today* are the game's own at v1.370 (`views.js` 94 and 156); **the figures and the
caution sentences are invented.** Bar: **State** (Climb all quiet, Caution, Warning, Orbit burn), **Phosphor**,
**Figures**, **Key on**, **Gauge**, **Checks** (Squint, Grey, Today). Stills `output/launchpad/mockups/kit/flight-*.png`.

**D53 (Caio, 2026-11-19), on round 1:** "it's the right direction, i like vt 323, but it takes up too much space
and some numbers are way bigger than they need to be. the panel doesn't have to come up to the top of the navball.
the staging readout needs work, i think each stage needs to be a separate box or something because it needs to
carry more information than a single word or phrase". Round 2 is what the file shows now:
- **Smaller.** The bezels cover 24.5 % of the 1258 × 644 view in the quiet climb, from 35.9 % in round 1. The
  main bezel is 628 × 142 px (was 750 × 212).
- **The panel is lower than the ball.** The navball stands on the bezel and rises about 60 px above its edge, with the
  heading and pitch on a small tab over it.
- **Smaller figures.** Speed and altitude are 30 px VT323 (were 46), with their labels beside them, not above.
- **Each stage is its own box of glass**, stacked as the rocket is (the one flying at the bottom). Its number is
  the large figure. The stage flying: its engine, thrust to weight, the fuel gauge, Δv and time left, in a lit
  frame. A stage waiting: its events as tokens, then its Δv, burn time and thrust to weight; the next one
  carries the Space key. Later ones are dimmer.
- **The caution tiles are a strip** along the bottom of the main bezel, the master first. The master alone has a
  raised edge, since it alone is pressed (to acknowledge).

**The layout, against UI.md § 3's Flight row.**
- Read 1 is one bezel at the bottom centre: speed, the navball, altitude, in the order aircraft use (speed left of the
  ball, altitude right), with the caution strip under them.
- Read 2 is two bezels: *Stages* at the bottom left, and one *phase card* at the bottom right (Ascent: Q and
  structure; Burn: Δv to go, ignition, burn time), each row on one line.
- Cut from the standing screen, to live behind *Readout +*: the mission line, the link's name, total Δv and TWR, the
  angle of attack, the altitude tape, the radar height and the air gauge. Each is a call for Caio and flow to check.

**Found.**
1. **A role was missing: the gauge** (a value drawn as a length against a limit). The Assembly has none; the cockpit
   has five. Its code here: a strip of glass with the limit as a tick engraved on the bezel; it never changes colour.
2. **A lit tile always has a row of the same name on the phase card**: the gauge, the figure, and the fix under it
   in the readout's own colour (UI.md rule 14). HEAT lights, so a Heat row appears; when it goes dark the row leaves
   (rule 3). The same word on the tile and the row is what ties them.
3. **Amber figures and amber tiles do not collide** (D51 holds): a tile is a filled block with dark letters, in its own
   column. **But a filled amber bar does**: blurred, the throttle and the gauges were the same blobs as the tiles
   (`flight-caution-squint.png`). With *Gauge: Pointer* (a mark on a scale) the only filled blocks in the phosphor's
   colour are lamps (`flight-caution-pointer-squint.png`). A white phosphor avoids it either way; a green one would
   collide with GO on the Rollout's poll (not mocked).
4. **A key lit whole is the brightest thing on the panel**, brighter than read 1, and in grey it is an amber tile
   (`flight-quiet-squint-plate.png`, `flight-warning-grey-plate.png`). *Key on: Legend* lights only the legend and a
   bar on the key. This departs from "chosen is inverted" (§ 4) for the cockpit only.
5. **Red differs from amber without colour** by a white frame and by the master's word (CAUTION, WARNING):
   `flight-warning-grey.png`. A flash would too; a still can't show it.
6. **Figures: VT323 (D53).** It reads at 18 px for a row and 30 px for read 1 (46 in round 1 was more than needed). B612 Mono gives the point and the colon a full
   cell (`13. 6`, `0: 55`). **B612 itself has figures of one width**, reads best of the three, and makes the cockpit
   one family, but Caio prefers VT323. B612 Mono also overflows a stage box (279 px in 262).
7. **The navball is the strongest colour on the panel** (the game's blue). Its look is look & sound's, with Q436.

**Decided (D55, Caio 2026-11-25: "let's go with the recommendations"):** amber phosphor; pointer gauges; legend
keys; the gauge joins the roles of § 3. ~~Open: the phosphor (amber, white); bar or pointer gauges; legend or plate keys; the gauge as a role.~~

**Built (v1.400, flow, Q477):** the panel and the Rollout in the game, notes/flow.md § v1.400. Departures from the mock-up: a sixth tile, PATH (the flat-turn and range-safety cautions); the waiting stages' TWR in vacuum; the site picker as it was, restyled.

**Not checked.** A landing, the map, the Rollout and the rover yard; the eras; a window narrower than about 1215 px, where
the three bottom bezels (284 + 628 + 262 px) would meet; a rocket of five or more stages (the stack of boxes grows
by 55 px a stage); the hold keys' symbols (placeholders, not Q436's); the
copy; any of it in play.

### 6.2 The Rollout, the Program and the Debrief on the roles (2026-11-19)

Caio, on round 2 of the flight HUD: "yes, much better. let's look at other screens with the same approach now".
Three screens, each with the game's own content at v1.370 and a *Today* switch to the game's screen. Stills
`output/launchpad/mockups/kit/rollout-*.png` and `office-*.png`.

**The Rollout** (`mockups/kit/flight.html`, states *All go* and *No-go*): the flight's panel, since rule 13 puts both
in the cockpit. Today it is the old cool-blue panel with a system drop-down and green and red text.
- **The poll is a column of lamps**: GO (green), HOLD (amber), NO-GO (red with the white frame), each with its
  station engraved beside it and its reason lit on glass; a NO-GO's reason ends with the fix (rule 14).
- **LAUNCH is the one primary command**, in the power's colour (D50), dark while any lamp is NO-GO.
- The panel is 400 x 538 px and fits; today's is about 365 x 625.
- **Phosphor against the lamps:** green figures are the GO lamps' hue, amber figures the HOLD lamp's
  (`rollout-nogo-green.png`). Told apart only by the fill, as on the flight panel. White matches neither.
- Left for hover or a site sheet: the lowest inclination, the pad's height, the polar corridor, how stages travel,
  what comes back if it lands intact. Each is a call for Caio.

**The Program and the Debrief** (`mockups/kit/office.html`): the Form dress (D50), printed in IBM Plex Sans, typed in
Courier Prime. Both already have the desk and the paper; what the roles change:
- **Label against entry.** Today everything is Courier, so a heading, a label and a value differ only by place.
  Here the form is printed (navy, capitals) and the entries are typed.
- **Colour.** Today: green pay, blue progress, a red NEXT, a red calendar header, red negative figures, a red FILED
  stamp. Here: none of those. The only red is a failed flight's stamp; a negative figure has its minus sign; the
  tray's count is the one amber; the button that leads to the launch has the power's colour.
- **An offer is one line and opens in place** (name, pay, days; UI.md § 3). Eight Take and Pass buttons become two.
- **The Debrief's net is its largest figure**; the empty photo frame is cut until there is a photo (UI.md § 3); a
  lock is the words "not open", not an emoji.
- **The news clipping keeps its own serif**: a third face in the office, as a thing from outside it. Flagged.

**Not done.** The map (it is lettering on a drawing, and its lines did not render from a file: it needs its own
session with the game served); mission control, the title, the logbook, the rover yard. On these three: the time
strip UI.md § 3 asks of the Program and the Debrief; the other five tabs; a successful flight's Debrief (PAID, FIRST)
and a poster heading for a first; the eras; a window other than 1258 x 644; any of it in play.

### 6.3 The office's look: two directions (2026-11-19)

Caio, on § 6.2's Program and Debrief: "the readability is better, but I don't love the design--it feels
paper-themed, but not like paper at all... paper is fine in principle, though i'm not married to it, but this isn't
great." **So the Form dress as mocked in `office.html` is not the office's look** (D50's point 2 is reopened for the
office; the roles and the code stand). Why it failed, as I read it: it is a web layout in beige. Five cards with
drop shadows, web tabs, web buttons and an accordion, all of one stock, one format and one size; nothing on a desk
looks like that.

Four ways out were put to him: A real documents; B the screen is the page; C leave paper for a planning-room board;
D let the medium change with the era (with A or B). He asked for A and B side by side: `mockups/kit/debrief-ab.html`
(keys 1 and 2), the same Debrief both ways. Stills `debrief-a.png`, `debrief-b.png`, both in `debrief-ab.png`.

| | A · real documents | B · the screen is the page |
|---|---|---|
| What it is | Each thing is the document it would be: a boxed report form (caption in the corner of each box, the entry typed in), a ledger sheet clipped to it, a carbon-copy annex in purple type, a clipping, a routing slip | One printed page with no desk, cards or shadows: a grid, rules, two inks (black and the power's colour), numerals as large as they matter |
| Label against value | printed caption against typed entry (Special Elite) | printed text against typed figures (Courier Prime), and size |
| Commands | the routing slip's three lines, each a box to tick; the primary one in the power's colour | three ruled buttons in the page's foot; the primary one filled |
| Reads as paper by | stock, ink and format differing by document; holes, a clip, a signature, a stamp | print conventions: folio line, rules, spot colour, crop marks; the stamp is the one physical act |
| For it | it is a place; a document's format says what it is before it is read | the most legible; hierarchy by size; a long list or a table costs nothing |
| Against it | tilted type is softer; Special Elite reads worse than Courier Prime; captions are 8.5 px; the commands sit apart from the report; every screen needs its documents designed, and the Program (six tabs, long lists) is much harder than this | it reads as present-day editorial more than as the 1950s; less of a place; a short flight leaves half the page empty |

**Not checked:** only the Debrief, and only a failed flight; neither tried on the Program; the script face (Segoe
Script) and the clipping's serif are the machine's own, not bundled; nothing in play.

**D54 (Caio, 2026-11-19): A.** "I like A, I think there's graphical work to be done so it looks more like real docs
but the concept is good." The office is real documents. This replaces D50's point 2 for the office (the Form
dress); the Assembly's dress is untouched by it and should be looked at again in this light.

**The graphical pass (round 2 of A, same file; before and after in `debrief-a-rounds.png`).** What was added, each
a thing a real sheet has and the first try lacked:
- **The sheet is a layer of its own**: aged towards its edges, two folds across the report, a soft shadow.
- **Printed ink against typed ink.** The form (rules, captions, title, crest) is printed in one blue-green ink;
  the entries are typed in black. This is label against value by ink, on top of face and size.
- **Typed letters are uneven**: each a little off its line, turned a little, inked a little more or less (seeded,
  so it does not shimmer); each entry sits a little off its box. *Even type* in the bar turns it off to compare.
- **Each document its own stock**: cream bond for the report, green ruled ledger paper, thin white for the carbon
  copy (purple type, slightly spread, a faint COPY), grey newsprint torn by hand, a canary slip with its gummed
  edge. Sheet edges are straight; only the clipping is torn (uneven edges on every sheet looked chewed).
- **Office hardware and marks**: punch holes, a staple, a wire clip, a purple RECEIVED stamp, a pencilled
  "seen", the distribution line and form number.
- **A green blotter** under the papers, so the desk is a desk and cream has something dark to sit on.

**The costs, measured or seen:** uneven type is the look's biggest gain and its biggest cost to reading (compare
`debrief-a.png` and `debrief-a-even.png`); the captions are 8.5 px; the stamp, the pencil note and the distribution
line are decoration the game would have to generate or keep fixed; the script and serif faces are the machine's
own (Segoe Script, Georgia) and would need bundling; the sheets are CSS and one SVG filter, no images.

**The commands (Caio, 2026-11-24):** "in general it looks really good. the routing slip I'm not so sure about, it
seems to lack weight for options to leave the current screen". As I read it: three 13 px lines on a small slip are
the lightest thing on the desk, and they are the only things that act. Two heavier ways are in the same file
(*Commands* in the bar, `?cmd=slip|fold|keys`; stills `cmd-fold-0.png`, `cmd-keys-0.png`):
- **Folders** (shown by default): one file folder per place the report can go, the place typed on its tab (LAUNCH
  PAD, DESIGN TABLE, OFFICE), the act in 18 px, one line saying what happens. The usual one is the folder in the
  power's colour. Still paper, so the office keeps one language (UI.md rule 13).
- **Call box**: a dark box on the desk with three raised keys and a typed label beside each; the usual key in the
  power's colour. The rule would be "paper tells, hardware acts". Heavier, and a second language in the office.
Both name the place as well as the act, which the slip did not. Not checked: neither in grey or squint by eye;
more than three commands; the Program, where commands are many and sit inside documents.

**D59 (Caio, 2026-12-09): folders.** Asked for slip, folders or call box with folders as the desk's pick, he
answered "go", and on round 1 of the Program, built on them, "defaults ok".

**The Program as documents, round 1 (2026-12-09).** `mockups/kit/office.html` opens on it (`?view=docs`; the
Form-dress Program and Debrief stay in the file as *Before*). Content is the game's own at v1.396, the "First station
up" start (`starts/station.js`: Year 2, day 72, funds 511M, 11 flights), read from the page run headless
(`apphost.mjs`), so the lists are a mid-game's: 20 missions in six chapters, 5 offers, a contract in hand. Stills
`output/launchpad/mockups/kit/program-docs.png`, `-even`, `-grey`, `-squint`.

| Today's Program | As a document |
|---|---|
| Six tabs | Index dividers behind the open sheet, the label typed on each tab; the open one is the sheet's own stock |
| The Missions tab | *Program of flights*, a printed table (form PD-2): No., mission and object, pays, status. A chapter is a tinted band with its question and its count |
| A mission done | Not a row: a chapter's flown missions share one line with a pencil tick. A chapter all flown is one line |
| A mission open | A numbered row: its name, its brief and what it opens typed under it, the pay in its column, OPEN or its progress ("33% covered") in the last |
| A mission not open | A grey row with what it waits for on the same line |
| The chapter's finish (◆) | A printed diamond after the name, explained in the form's foot |
| The in-tray's offers | Letters in a wooden tray, each on its sender's stock, heads showing (sender, name, pay, days); the top one is open with its brief and its reply boxes (Take, Pass) |
| The date and funds | A desk calendar (Year 2, 72) and a balance slip on ledger paper |
| Coming up | A diary sheet, days in the margin, a Wait box on each line |
| The NEXT line | A canary memo with the one thing to do and where it is (*See Contracts*) |
| Design table, mission control, logbook | Three folders in the Debrief's place (bottom left), the design table's in the power's colour |
| The agency's name and kind | A brass nameplate, and the form's heading |

- **Two weights of command.** A folder leaves the screen. A box to tick on a document (Take, Pass, Wait) or an
  underlined printed line (*See Contracts*) acts inside it. This is the desk's reading of Caio's remark on the slip
  ("weight for options to leave the current screen").
- **The long list fits because done work collapses.** 20 missions take 17 rows; the sheet has 14 px to spare at
  1258 x 644 (`CHECK()`). One more open mission with a three-line brief would not fit: the next answer is a second
  sheet or the brief on hover, not smaller type.
- **The costs, seen on the stills.** The briefs are typed at 11 px, the smallest running text in the office. In
  squint the three open missions do not stand out from the rest of the table (ink weight alone carries it); the
  folders, the calendar and the top letter do. In grey the usual folder is still the darkest thing on the desk.
- **Left out, each a call for Caio:** each chapter's "Finish: … → what it grants" line (only the diamond is kept);
  the rover yard and the last debrief (the desk has five ways out, three are drawn); the standing with each kind of
  client; the inbox's decisions with a deadline and the news (this save has none).
- **Not checked:** the other five tabs (Contracts holds a contract with a Withdraw and the same five offers; Fleet
  and World are the long ones); a letter other than the top one opened; a day-1 program, where the table is short
  and the desk half empty; the eras; a window other than 1258 x 644; the stills were software-rendered; the
  nameplate, calendar and tray are new hardware nobody has asked for.

**Round 2 (2026-12-09; Caio on round 1: "defaults ok, contracts next ok").**
- **Missions:** what a mission opens moved to hover (a dotted line under its name says there is more); the briefs
  are typed at 12 px, were 11. The sheet has 41 px to spare, was 14.
- **Contracts** (`?tab=contracts`, or click the tab or the memo; still `program-contracts.png`, `-even`, `-grey`,
  `-squint`): the game's tab holds the contracts in hand, the clients' standing and the race; offers are the
  tray's. Here it is a *Register of contracts* (form PD-5):
  - a row of boxes: in hand 1 of 2, offers waiting, the economy, the date;
  - **the contract in hand is its own document clipped into slot 1**, on the client's stock: client, name, pay,
    terms, days left, a purple ACCEPTED stamp, and its command, a **Withdraw** box in its foot with what it costs
    printed beside it. Slot 2 is a dashed outline that says how to fill it;
  - the clients' standing as five boxes of one figure; the race as a two-column table.
- **Commands inside documents, as built:** a box to tick, printed in the form's ink, in the foot of the document
  it acts on, with the consequence printed beside it when there is one. Three places use it (the letter's Take
  and Pass, the diary's Wait, the contract's Withdraw).
- **Seen on the stills:** in squint the contract and its stamp are the sheet's figure, and the Withdraw box all
  but vanishes, which suits a command nobody should hit by reflex. The race's "second, after Asaro" has no colour
  and no flag (today: amber and a flag); the standing has no trend.
- **Not checked:** two contracts in hand (the second would push the race off the sheet: about 200 px each against
  57 px spare, so a full register needs smaller contracts or a second sheet); an overdue or failed contract; the
  hover text by eye; Fleet, World, Industry, Company; a day-1 program; the eras.

**Round 3 (2026-12-09; Caio on round 2's three questions: "defaults ok").** So: Fleet next; two contracts in hand
are both made smaller; the race keeps a flag.
- **Two contracts in hand** (*Contracts in hand* in the bar, `?hand=2`; still `program-contracts-2.png`): the state
  the game gives when the Satellite offer is taken (81M, 124 days; read by taking it headless). Both contracts are
  clipped side by side at half width: client, name, pay, days, the stamp, Withdraw. The terms are on hover. The
  standing and the race stay on the sheet, with 136 px to spare; the tray shows four letters and the diary gains
  the new deadline. Left out: the game's line under a contract, "Dispatch: no stored procedure flies this yet".
- **The race's flag:** the game's own flag for Asaro, printed beside the name. It is the only picture on the sheet.
- **Fleet** (`?tab=fleet`; stills `program-fleet.png`, `-even`, `-grey`, `-squint`): a *Register of spacecraft*
  (form PD-7). Today each craft is one sentence of up to 40 words; here it is a boxed record of seven fields:
  craft, orbit, inclination, what it carries, remarks, how long it holds its orbit, and a Fly box.
  - **A caution is an amber signal tab** on the sheet's edge beside the record (Lookout 1: batteries flat,
    silent), and the words in capitals in its remarks. Never amber text. It is the one thing on the sheet that
    survives the squint still, as a caution should.
  - **The ground stations** are a two-line table (one built), and the ten sites that could be built are a price
    list tucked under the register with an Unfold box, as the game folds them under "build another…".
  - Four craft and one station leave 34 px. **A fifth craft does not fit** (a record is 80 to 110 px), and a
    mid-game fleet passes four soon: the register needs a second sheet, or a record of one line that opens.
- **Fly breaks D59 as worded.** It leaves the screen for the flight, and here it is a box on the craft's record,
  not a folder: a folder per craft would bury the list. The desk's reading: folders are a screen's standing ways
  out; a way out that belongs to one row stays a box on that row. Caio's call.
- **Not checked:** the price list unfolded (ten rows, three of them refused); craft in flight, on the surface,
  rovers and routines (this save has none); junk; five craft or more; the hover texts by eye; World, Industry,
  Company; a day-1 program; the eras.

**Round 4 (2026-12-09; Caio on round 3's three questions: "defaults ok").** So: Fly is a box on the craft's
record (D59 now says so; the decision was first numbered D56, which the docking-port decision also took); a long
fleet is one-line records that open; World next.
- **Fleet, redone** (stills `program-fleet.png`, `-closed`, `-sites`, `-squint`, `-grey`, `-even`): a craft is one
  ruled line (name, orbit and inclination, what it carries, the Fly box) that opens to its remarks and how long it
  holds its orbit. The amber signal tab sits on the line, so a caution shows with every record closed. Lookout 1
  opens by itself here because it carries one: the desk's choice, not asked. All closed, a craft costs 27 px:
  **about fourteen fit** on the sheet with the ground stations (286 px spare with four); open, a record adds 60 to
  75 px.
- **The price list unfolds** (`?sites=1`): ten ruled rows (site, country, build, upkeep, a Build box). A site a
  power refuses is grey with "Asaro won't allow it" where the box would be, and the reason on hover. With it
  unfolded and one record open the sheet has 6 px left; unfolded with all four open it runs 129 px over. So the
  list is the thing that turns the page first, not the craft.
- **World** (`?tab=world`; stills `program-world.png`, `-grey`, `-squint`): *The world* (form PD-9). Home is a boxed
  brief (power, kind, opinion of us, who it answers to, its money, nationalism, what it wants, what its industry
  makes). The other four powers are a table with **relations as a printed scale** (hostile, tense, neutral,
  friendly, allied) **and an X typed in one box**, then the opinion as a figure.
- **Colour on World: the flag is the only one.** Today each power's name is in its own hue and relations are green
  or red. Here names are typed in black, the scale's position says good or bad, and the flag carries identity. In
  the grey still the flags still differ by shape; the X column reads without any colour. Lost: the power's hue as a
  thread through other tabs (a ground site's name, a client's). The desk's reading is that the flag does that job
  wherever a power is named, as on the race.
- **Left out on World:** "The leadership expects a spectacular within N days" and "Next election in N days" (this
  save has neither; each would be a line in the home brief and a row in the diary); imports and the grey market
  under *Industry makes*.
- **Not checked:** fourteen craft drawn (the count is arithmetic); a tense or hostile power; craft in flight, on
  the surface, rovers, routines; Industry and Company (Industry is the longest tab in the game: know-how, the test
  stand, facilities, compute, development with 24 buttons, what we know); a day-1 program; the eras; hover texts.

**Round 5 (2026-12-09; Caio on round 4's three questions: "defaults ok").** So: **a record with a caution opens by
itself** (the tab says something is wrong, the open record says what); Industry is drawn; `mockups/README.md` now
describes `office.html` as it is.

- **Industry** (`?tab=industry`; stills `program-industry.png`, `-grey`, `-squint`, `-even`): *Works and know-how*
  (form PD-11), three bands on one sheet with 20 px to spare.
- **Parts: one line per part.** Today the tab has two lists of the same parts: *Know-how* (a bar and where it is
  made) and *Development* (a name, then three buttons each with the same price). Here a part is one ruled line:
  name, know-how as **eight boxes filled in**, what an order costs **once** (72 M, 50 d), then three tick boxes under
  *Cheaper*, *More reliable*, *More durable*. Eight parts take 21 tick boxes where the game has 24 buttons with 24
  prices.
- **A cell that does not apply is hatched,** as on a printed form, and says why on hover ("reliability only matters
  for engines (for now)"). A part that cannot be ordered yet has its reason typed across the three cells ("needs
  know-how 50%") beside its figure (34%). So nothing on the sheet is a greyed button.
- **Works: the test stand is a row with the four facilities,** since each is a thing to build with a cost and a
  time. A row is the name, what there is now, what the next level gives, cost, days and a *Build* box.
- **Computing and what we know** are one band of boxes: our machines, the world's, the price index, how far our
  power runs behind, designs studied, how close predictions are, the atmosphere as ten boxes (5 filled), parts
  with flight data. Flights and the clean-range streak are in the band's heading.
- **Left out:** *Coming up*, which the game puts in this tab, is the diary on the desk. *Production* (own and
  licensed lines) is not in this save. Where a part is made is one phrase in the band ("all made at home"); a save
  with imports or the grey market needs a column for it, and that is not drawn.
- **Read in the squint still:** the know-how boxes are the darkest thing on the sheet and the tick boxes nearly
  vanish. That suits a sheet read far more often than it is ordered from; it would not suit a first order.
- **Not checked:** the bureau busy (today one line replaces every button: "Design bureau: cheaper Kestrel booster,
  43 days left"); a test stand built (qualify and to-destruction per part, sixteen more boxes); more than eight
  parts (the game also cuts at eight; 27 others have know-how); a works at level 1 or higher; too little money for
  an order; Company; a day-1 program; hover texts.

**Round 6 (2026-12-09; Caio on round 5's three questions: "defaults ok, go on").** So: **one line per part goes to
the game's Industry tab whatever the dress**; Company is drawn, and with it all six tabs; the Program is written up
as build lines under QUEUE *Proposed* (design desk 2026-12-09).

- **Company** (`?tab=company`; stills `program-company.png`, `-grey`): *Establishment* (form PD-13). The agency is
  three boxes (name, kind, owned by, with the owner's flag). **The astronauts are a training record:** a line per
  astronaut (name, then role, class, status and flights typed small), five printed columns (capsule, rendezvous,
  docking, landing, field geology) with **an X typed where the qualification is held**, and a *Send* box for the
  geology course, whose cost and time are in the column's heading once. Today each astronaut carries five badges
  and a priced button. What an empty cell needs ("0 of 2 in the simulator, or one real") is on hover.
- **Reset program** is a box in a ruled strip at the foot of the sheet, apart from the record. It leaves 262 px.
- **The bureau busy** (`&busy=1`, or *Bureau busy* in the bar; still `program-industry-busy.png`): the order placed
  is **an X typed in its box**, its cost cell reads the days left, the band says the bureau is busy, and every other
  order box is gone. The hatching stays. "43 days left" is an example, not from the save.
- **Not checked:** an astronaut in orbit, in training, lost (the memorial) or with flights; a private company or one
  with shareholders (several owners in *Owned by*); a second class; the Company and busy stills in the squint; hover
  texts.

**Where the six sheets stand** (all at 1258 x 644, the First station start): Missions 41 px spare, Contracts fits
with one or two in hand, Fleet about fourteen craft closed (arithmetic), World 182, Industry 20, Company 262. Never
drawn: a day-1 program, a second sheet, a letter in the tray other than the top one opened, a save with imports, a
test stand built, Production, the later eras.

**Round 7 (2026-12-09; Caio on round 6's three questions: "defaults ok").** So: **the Industry line is ready to
build now, and the rest of the Program is ready once a day-1 program is drawn**; the desk draws day 1, then the
letters opening in the tray; the session stays open.

- **Day 1** (`?day=1`, or *Day 1* in the bar; stills `day1-missions.png`, `-contracts`, `-fleet`, `-world`,
  `-industry`, `-company`, `-missions-squint`): the same desk on a program founded that day, read from the game
  at v1.399 (Year 1, day 1, 80 M, no flights). All six sheets fit.
- **What day 1 changes on the desk.** Four letters in the tray. **Two folders, not three:** the game hides mission
  control until there is something to control, and so does the desk. The memo names the first mission and what to
  try ("Try the Sounding preset"). The balance slip says "no flights yet".
- **Missions** is chapter 1's five missions, four open with their briefs, and five chapters each one grey line.
  It leaves 180 px: the first sheet a new player sees is the emptiest that tab will ever be.
- **Contracts** has two free slots, standing at 50 across, and the race as three firsts nobody has flown, each with
  the flag of the power expected there first and the day.
- **An empty tab is the blank form.** Fleet in the game says "Nothing here yet."; here it is the register with its
  ruled lines empty and that sentence typed on the first. Company is the agency's three boxes and the reset strip:
  the game has no astronauts section until there are astronauts.
- **World** shows two states the station save lacked: a **tense** power (the X one box left of neutral, and nothing
  else changes) and **imports** ("big engines and avionics, from Mirtov"), a box beside *Industry makes*.
- **Industry** shows four: know-how boxes all empty; a works the program cannot afford (**"funds short" typed where
  the box would be**); a production line (the Command pod, bought abroad, a row under the works with its two prices
  and a hatched cell that says what opens it); and parts not open yet. **The three not-open parts are one line at
  the foot of the parts** ("Kestrel booster, Tank 8 t, Petrel vacuum: open with Structural test flight"), where the
  game gives each a row of three dead buttons. With a row each the sheet ran 21 px over; with one line it has 29.
- **A letter opens** (click any letter head; `&letter=1` to `4`; stills `letter-satellite.png`, `letter-image.png`,
  `letter-field.png`, `letter-bio7.png`, `day1-letter-*.png`): it changes places with the open one, so the tray
  always has one letter open and the rest as heads. The longest brief in either save (the satellite's, 125
  characters) fits at 11.5 px with 8 px above the reply line; a title over 24 characters is set at 14 px, and a head
  over 28 characters at 11 px. A longer brief than that would need a taller letter.
- **Not checked:** the day-1 stills in grey; the letter stills other than the satellite's by eye (each passed the
  fit check); a tray of more than five letters; Take, which should move the letter to its slot on Contracts; an
  offer about to end; hover texts.

**Round 8 (2026-12-09; Caio on round 7's three questions: "defaults ok").** So: **parts not open yet are one line**;
Take is drawn; the desk's session closes here.

- **Take** (the box on the open letter; `&take=1` or `2`; stills `take-day1-desk.png`, `take-day1-contracts.png`,
  `take-day1-contracts-2.png`, `take-station-contracts.png`): the letter leaves the tray and is **clipped into the
  first free slot on Contracts with the ACCEPTED stamp**; the next letter opens in its place and the heads close up;
  the tray's plate and the *Contracts* tab count down and up; the diary gains "One day left" on the day before it is
  due; the memo names the contract due soonest. What the diary and the memo then say was read from the game
  (`acceptOffer` on day 1). The sheet does not turn to Contracts by itself: the tab's count and the memo say where
  it went.
- **One contract is a full card with its terms; two are half cards side by side**, terms on hover. On day 1 that
  leaves 54 px with one and 134 px with two.
- **Pass** (`&pass=1` to `4`; still `take-day1-tray-empty.png`): the letter leaves and nothing else changes. With
  the last one gone the tray is bare wood and its plate reads "In · empty".
- **The diary pushes the memo down** as it grows (four lines on day 1 with two contracts); the memo then ends 60 px
  above the nameplate. A fifth and sixth line would reach it.
- **Not checked:** Take with both slots full (here the box does nothing; the game's answer was not read);
  *Withdraw*; a contract's bonus or penalty; a diary of more than four lines; the take stills in grey or the squint.

**Open:** what else would make the documents real. Still never drawn: a second sheet, a test stand built, the later
eras, a window narrower than 1258 px, Withdraw.

### 6.4 The Assembly on the roles (2026-12-09, QUEUE D22)

`mockups/kit/assembly.html`, opened as a file. The whole Assembly in the Form dress (D50), printed in IBM Plex Sans
(D52) and typed in Courier Prime: the parts list folding by category (PLAYTEST #174), a NEW mark until seen (#173), a
picture on every part row (D50), and the right pane laid out two ways (#172). Stills
`output/launchpad/mockups/kit/assembly-*.png`, at 1258 × 784 (the game's 1258 × 702 and the page's own bars).

**The content is the game's at v1.396, not typed in.** `node mockups/kit/assembly-data.mjs` boots the game headless
(`apphost.mjs`), forces a career, loads two presets and writes what the Assembly says into the page: the 81 listed
parts with their profiles, cards and figures; the palette's ten categories; what is open and what waits, by chapter;
the right pane's numbers and every caution with its why-card. Three careers (*after the structural test*: 21 parts
open, 5 new; *after the beeper*: 41 open, 18 new; *everything*: 78 open) and two designs (the *Orbiter*: two cautions;
the *Satellite*: over budget, a part not open, three cautions). **This page's own, not the game's:** the layout, the
verdict words (below), the number formats, and the date and funds of a fresh program (the career is forced, not
played). The background is a still of the Orbiter in either design.

**Bar** (the first value of each is the default and my pick): *Pane* (Tabs, Sheet; keys 1 and 2), *Warnings*
(Collected, In place: Sheet only), *Career*, *Design*, *Part selected*, *Checks* (Squint, Grey, Today); *Parts open*
(New rows only, Design + new, All, None), *Fold* (Line, Plate), *Filter*, *New* (Outline, Tag, Margin), *Picture*
(Stepped, Fit, None), *Line art*, *Headings* (Rule, Bar). Hover a part for its card, a caution for its why-card,
anything for its role. A NEW mark goes after about a second's hover, or when the part is picked up; clicking the
career again brings them back.

**The right pane (#172).** Both layouts place the same six blocks, each written once: *Reaches its target, Gets off
the pad, Holds together, Flies straight, The payload works, Budget and time* (UI.md § 3's board). A block is a
verdict line, its cautions, and its numbers in tables with the unit in the header.
- **Tabs** is DECISIONS D22 (2026-10-12) in this dress: the tools on a strip over the view; **Checks** (the aim, one
  overall stamp with "2 to fix · 3 to watch", then a row a block, one opened at a time), **Stages** (the staging list
  and the stage figures as one table, the action groups under it), **Part** (the selected part; with none selected,
  the craft as a whole: SAS, roll, turn times, touchdown).
- **Sheet** is today's one scroll, typeset: the overall stamp and the cautions at its head, then Build, Staging,
  Part, and the blocks all open. It needs no new interaction.

| Measured, px | Orbiter | Satellite |
|---|---|---|
| Sheet, in a 570 px pane | 1659 | 2140 (2086 with warnings in place) |
| Tabs: Checks, all rows shut, in 534 | fits | fits |
| Tabs: Checks, one row open | fits, but *Flies straight* 560 | 551 to 736 |
| Tabs: Stages, Part | fit | fit |

**The parts list (#174).** Every category is a fold: a marker, the name, how many are new, the count. Measured, the
list's height in a 577 px pane (rows shown):

| Start open | After the structural test | After the beeper | Everything open |
|---|---|---|---|
| All, as today | 687 (21) | 1131 (41) | 1936 (78) |
| Design + new (PLAYTEST #174's lead) | 625 (18) | 1089 (39) | 1526 (58) |
| **New rows only** | 363 (5) | 663 (18) | 339 (0) |
| None | 239 | 264 | 339 |

*New rows only* is: every category shut unless the player opened it (remembered per career), and a shut category
still shows its new parts until they are seen. *Not open yet* stays one fold, by chapter, as built (Q578). The
presets, saved and launched designs are three folds under *Designs*, as rows in a well (a saved design is an object,
§ 3). A *Find* box filters by name across the folds.

**New until seen (#173).** The parts the last mission opened carry NEW: on the row, as a count on their category
(shut or open) and on the *Parts* heading. The card of a new part says which mission opened it and what it is for
(`PART_WHY`, the unlock cards' own line).

**Pictures (D50).** Each row draws the part's own `prof`, mirrored: width in three steps by diameter (under 0.75 m,
to 1.65 m, larger), height on a log scale of its slenderness, capped to the row. The card shows it large, to scale.

**Found.**
1. **A sheet does not fix the length.** Typeset, with aligned columns and one place for cautions, the pane is still
   three to four screens (the table). The tabs fit with every row shut; an open row overflows only on a design in
   trouble, where the cautions take the room.
2. **"Open the categories the design uses" opens nearly everything.** A rocket uses five of the eight categories, and
   a family lands in three: after the beeper that rule shows 39 of 41 rows. Showing only the new rows under shut
   categories is 18.
3. **The Form's navy bars and filled NEW tags compete with the launch button.** Blurred, a sheet with bars and tags
   is ten navy blocks and the cobalt button (`assembly-sheet-squint-bars.png`); with headings as printed capitals
   over a rule and NEW in outline, what survives is the button, the overall stamp and the held choice
   (`assembly-sheet-squint.png`, `assembly-tabs-squint.png`). This changes the kit's Form heading (a filled bar).
4. **An outline cannot tell flat parts apart.** Of the 81 listed parts, 26 have a profile that says what they are
   (pods, engines, cones, spheres, the tanks by length). 30 are plain cylinders: a probe core, a battery, a
   decoupler and a reaction wheel are the same bar; the page gives 19 of them a small mark by kind, drawn by hand.
   25 are side-mounted or shells (fins, legs, panels, antennas, the fairing), whose `prof` is a default cylinder:
   drawn by hand here, and a build needs their mesh's outline. Line art reads better than filled at this size
   (`assembly-pictures.png`); filling the box loses the tanks' sizes (the 8 t tank is 3 px wide).
5. **A picture costs a pixel a row** (20 against 19): 75 px over all 78 parts. Two names of 41 wrap.
6. **Two new roles are needed** (now in § 3, D61). A **fold**: a sub-heading that opens and shuts. It is pressable with no plate, as a
   term is; its marker is its signifier (*Fold: Plate* shows eleven plates in a list: heavier, 24 px longer). A
   **new mark**: a status of an object, in the system's ink, never a reserved hue (it is not a caution) and not a
   stamp (that is a verdict).
7. **The cautions are today's, word for word**; what changes is where they sit. Amber has a triangle and red a
   square, so they differ in grey (`assembly-tabs-nogo-grey.png`). The stamps differ in grey only by their word:
   at 10.5 px GO and NO-GO look alike, and only the large overall stamp reads at a glance.
8. **"Not open yet" has no line in today's pane**: a design with a closed part is refused at launch and says so
   nowhere before. Here it is a red row under *Budget and time*.
9. **Some of the pane is not a check**: the SAS, roll, turn times and touchdown drift judge nothing. In the tabs they
   are the Part tab with nothing selected; in the sheet, *Handling* under *Flight*.
10. **Today's figures have three formats**: `5288 m/s` and `5,081 m/s` in one block, `0.0184 t`, `89M`. Here: no
    separator under 10,000; kilograms under 0.1 t; newtons under 1 kN; a space before a unit. An engine's bracket
    ("biprop, 440 N") restates its thrust, so the row drops it and the card keeps it.

**Decided here, for Caio to overrule.** NEW in outline; seen means hovered about a second or picked up; pictures
stepped, in line art; a fold's header is a line, not a plate; the number formats of item 10; the Part tab shows the
craft when no part is selected. **The verdicts are my reading of today's colours** (the game has no verdicts yet):
red is NO-GO, anything else GO with its cautions under it, and the Δv row is PROBABLY while its margin is inside the
bound the study line states (D23). The aim line shows what `orbitNeed` picked; choosing an aim is Q345.

**Pick (D60, Caio 2026-12-09): the pane is the tabs** ("1 ok"). **Pick (D61, Caio 2026-12-09: "defaults ok"):** every category starts shut, with its new parts showing until seen; a group heading is capitals over a rule, not a filled bar (this changes § 5's Form heading); and what this section decided for him to overrule stands. Nothing is open.

**Round 2 (2026-12-09): the tabs on harder designs.** Four more presets on the table (*Design* in the bar): the
*Sounding* (one stage, the most warnings: 9), the *TV Satellite* (four stages, an action group), *Crossfeed* (boosters
in two pairs), the *Crewed Lunar* (37 parts, six staging steps); each in the three careers, so the late ones carry
parts that are not open. Also 1024 × 576, 1366 × 660, 1600 × 900 and 1920 × 1080 of game, and red-green colour
blindness simulated (*Deutan*, *Protan*; Machado et al. 2009). The stills are now 1258 × 810 (a third bar row); round
1's are in `output/launchpad/mockups/kit/archive/2026-12-09-assembly-round1/`.

1. **Shut, the Checks did not fit a design in trouble** (the Sounding 640 px in 534; the Crewed Lunar with seven parts
   not open, 653). Three rules make all 18 cases (six designs, three careers) fit: a shut row shows every red but only
   its first amber and "and 6 more to watch" (*Shut row*); parts not open are one line a mission, and one line in
   all on a shut row ("7 parts are not open yet: they open with 3 missions"); with a row open, the others are their
   verdict line and a mark (*Open row*).
2. **An open row fits in 61 of 72 cases** (six designs, two careers, six rows). Over: *Flies straight* by 15 to 27 px
   on three designs and by about 200 on the Sounding (seven cautions and three tables); *Budget and time* on two
   designs with parts not open (24 and 77 px). It scrolls there.
3. **The Stages table holds four stages and six steps with room left** (the Crewed Lunar ends at 440 px of 534). A
   stage's figures start at an ignition **or at a booster drop**: round 1 hung them on ignitions only and lost two of
   Crossfeed's four stages. A build needs `stageStats` and `assemble` to say which step starts which stage; here it
   is matched by order. The TWR column is at sea level, so a vacuum stage reads 0.10: a column to rename or drop.
4. **Red-green blind, the three stamps are one olive** (`assembly-stamps.png`); in grey they were already one grey.
   A stamp other than GO now carries the caution's own glyph (▲ PROBABLY, ■ NO-GO; *Stamp* in the bar), so a verdict
   and a caution of the same weight share a sign. The cautions already had it.
5. **A rocket that no mission asks to reach orbit has no honest verdict on its Δv.** The Sounding has 1771 of 4650
   m/s and today's pane greys the line; round 1 stamped it PROBABLY. Now a quiet NOT ASKED, "For: no aim set", and
   the overall stamp ignores it. The real answer is the aim (Q345).
6. **Window sizes.** The panes are fixed widths (324 and 356 px), so the view between them is 320 px wide at 1024
   and the tool strip wraps to three rows; the Checks shut fit 408 px only for a quiet design (the Crewed Lunar with
   parts not open: 550). At 1600 and 1920 everything measured fits. Whether the game runs at 1024 at all: not looked
   up.

**Open, for Caio (round 2):** the glyph on the stamps; the three rules of item 1.

**Not checked.** Any of it in play. A rocket with five stages or many action groups (no preset has them); the payload
bench's pane. NEW on missions and contracts (#173 names them; only parts are mocked). A part's outline from its mesh.
The toolbar over a tall rocket. Blue-yellow colour blindness. The eras. The Assembly as real documents (D54 asked for
a second look at its dress: not done, pending the office's graphics in § 6.3).

## 7. If this is adopted: the order

1. ~~Caio picks~~ decided (D50): the roles, the code, Form for the Assembly.
2. A bundled sans with a condensed width and tabular figures (Bahnschrift can't ship): compared in § 7.1; **IBM Plex Sans and B612** (D52).
3. The role classes and one dress's tokens in `index.html` (with Q478 and Q480), the Assembly first (vehicle and flow).
4. The flight HUD on the same roles (Q477), with cautions on lamps (D51).
5. A test that fails on a font size, radius or colour outside the tokens, so the count in § 1 item 4 can't come back.

### 7.1 The sans, measured (2026-11-18)

Five faces under the Open Font License, downloaded from `github.com/google/fonts` into `mockups/kit/faces/` with
their licences, beside the stand-in. Measured in headless Chrome by the mock-up's *Faces* view (still:
`output/launchpad/mockups/kit/faces.png`); the *Sans* buttons put any of them on the Assembly.

| Face | Longest part name, 13 px | A stage row, 13 px semibold | x-height | Figures of one width | Missing of Δ → × ° · − ≥ ± ▲ ▸ ✓ | Widths and weights |
|---|---|---|---|---|---|---|
| Bahnschrift (Windows only) | 139 px | 171 px | 0.51 | when asked | → − ≥ ▲ ▸ | width 75–100, weight 300–700 |
| **Barlow** | 133 | 171 | 0.51 | when asked | → ▲ ▸ | three widths as separate families, nine weights |
| **IBM Plex Sans** | 140 | 205 | 0.52 | by default | ▲ ▸ | width 85–100, weight 100–700, one file |
| B612 | 151 | 226 | 0.56 | by default | ▲ | one width, two weights |
| Sofia Sans | 132 | 183 | 0.49 | when asked | ▲ ▸ | four widths as families, any weight |
| Archivo | 136 | 197 | 0.53 | when asked | ▲ ▸ | width 62–125, weight 100–900, one file |

("Longest part name" is *Propellant sphere 0.4 m*; the stage row is `14.04 → 6.94 2177 1969 1.51 139`. Every face
has figures of one width through `font-variant-numeric: tabular-nums`, checked.)

- **Barlow** is the nearest to the stand-in the mock-ups were judged in (same widths to the pixel on the stage row),
  the narrowest, and its condensed cut is a real one, which the form's printed labels lean on. Against it: no →
  (the game writes `14.04 → 6.94`), so the arrow must be drawn or come from the data face, and six files
  (about 630 KB as TTF; smaller once converted, not measured).
- **IBM Plex Sans** has every glyph but the two triangles, figures of one width without asking, and is sturdier at
  10.5 px. Against it: its rows run 20 % wider, it narrows only to 85 %, and it is the most recognisable as a
  present-day corporate face.
- **B612** reads best small (the largest x-height) and is the widest by a third, with no condensed cut: a face for
  a few big readouts, not for the Assembly's lists.
- **Sofia Sans** and **Archivo** sit between; Sofia's small x-height shows at footnote size.
- **▲ and ▸ are in none of them**: the caution glyph and the prompt marker should be drawn (CSS or SVG), not typed.

**D52 (Caio, 2026-11-18): IBM Plex Sans and B612.** "I like IBM plex and B612 for their legibility. I think they
also have the right feel." Where each goes is the design desk's reading of the measurements, for Caio to overrule:
**Plex on the paper places** (the Assembly's form, the drawing: long lists, and it narrows to 85 % for printed
labels), **B612 on the lit panels** (the cockpit's engraved labels, lamps and readouts: few words, large, and it is
what the face was drawn for). One sans per place, so the budget of two faces a place holds. Checked on stills
(`form-plex.png`, `drawing-plex.png`, `panel-b612.png`, `caution-b612.png`): nothing overflows at 1258 × 702; the
mock-up now opens in these. Files: Plex is one variable file (537 KB as TTF), B612 two (254 KB); woff2 sizes not
measured. Not looked at: IBM Plex Mono and B612 Mono as the data face beside each (both exist, same licence).

Before D52 my pick was Barlow (regular and semibold, in the normal and condensed widths: four files), with the arrow drawn.
Plex if the missing arrow or the thinner small labels bother Caio on the stills (`form-barlow.png`, `form-plex.png`).

## 8. Decided, and open

**D60, D61 (Caio, 2026-12-09): the Assembly's mock-up (§ 6.4).** "1 ok", then "defaults ok": the right pane is
three tabs; every category of the parts list starts shut, its new parts showing until seen; a Form heading is
capitals over a rule; NEW is an outlined mark in the ink; a fold and a new mark are roles (§ 3).

**D59 (Caio, 2026-12-09): the commands that leave a screen are folders.** "go", then "defaults ok" on the Program
built on them (§ 6.3). A command that acts inside a document is a box to tick on it.

**D55 (Caio, 2026-11-25):** on the flight HUD's round 2, the recommendations: amber phosphor, pointer gauges, legend
keys, and the gauge as a role (§ 3). Q477 builds it.

**D50 (Caio, 2026-11-18):** the roles and the code as proposed ("yes on defaults"); **Form** for the Assembly; the
power's colour on the launch button only; parts get pictures ("that sounds good, maybe we can include a quick
mock": done, § 6). On the mock-ups: "huge improvements already".

**D51 (Caio, 2026-11-18): B.** "ok, we can go with b." In the cockpit a caution is a lit tile outside the
readout, never coloured text in it; the readout may be amber. The question as it stood: Caio asked what "lamps outside the glass" meant; the mock-up's *Cockpit caution*
view now shows it. A: the caution is written on the readout in amber, which an amber readout swallows. B: the
readout only shows figures, and a caution is a lit tile beside it (the master caution and its tiles, UI.md rule 5),
so the phosphor can stay amber.

As first asked:

1. **Are these the right distinctions?** § 3 is the proposal's core; a role that should not exist, or two that should
   be one, changes everything after it.
2. **Which dress for the Assembly?** My pick is **Form**, with Drawing's parts list (item numbers, ruled rows) if the
   dot leaders feel too quaint; Plain as the fallback for the later eras.
3. **No accent colour at all**, or the power's colour on the primary command?
4. **Do parts want pictures?** A small silhouette per part would carry kind by shape (Bertin's one free variable
   here) and make the list scannable without reading. Not mocked; it is art, not type.
5. **The cockpit's amber** (§ 5): readouts in another colour, or cautions on lamps outside the glass?

## 9. Sources

Read this session (2026-11-18):
- FAA *Human Factors Design Standard* (HFDS 2003), ch. 6 § 6.1.2 "Labeling and marking controls", which carries
  MIL-STD-1472F's rules: hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch6_Controls_and_visual_indicators.pdf
- Refactoring UI, "Labels are a last resort": refactoringui.com/previews/labels-are-a-last-resort
- Butterick, *Practical Typography*, "Headings" and "Letterspacing": practicaltypography.com/headings.html
- NN/g, "The principle of common region" (nngroup.com/articles/common-region) and "Flat design: its origins, its
  problems" (nngroup.com/articles/flat-design)
- Axis Maps, "Visual variables" (Bertin's levels): axismaps.com/guide/visual-variables
- Factorio Friday Facts #277 (the module grid, shared styles) and the forum thread on #246 (raised and sunken shapes):
  factorio.com/blog/post/fff-277 · forums.factorio.com/viewtopic.php?p=366588
- van Leeuwen, "Towards a semiotics of typography", *Information Design Journal* 14(2), 2006: abstract only (the
  paper is closed): opus.lib.uts.edu.au/handle/10453/4837
- Wikipedia, "Monochrome monitor": P1 green, P3 amber, P4 white; amber "a little later" than green, no year found.
- The font files and their licences: github.com/google/fonts, `ofl/barlow`, `barlowcondensed`, `barlowsemicondensed`,
  `ibmplexsans`, `b612`, `b612mono`, `sofiasans`, `sofiasanscondensed`, `archivo`.

Recalled, not re-read (check before quoting): Saussure, *Course in General Linguistics* (value by difference);
Jakobson on markedness; Bertin, *Semiology of Graphics*; Norman, *The Design of Everyday Things* (signifiers); Tufte,
*Envisioning Information* (the smallest effective difference); Brath, *Visualizing with Text* (Bertin's levels
applied to type). Looked for and not found: Apollo's own panel-lettering rules (NASA TN D-7919 returned a 404).

- 0.1.0 (2026-11-18): first draft, with `mockups/kit/`.
- 0.1.24 (2026-12-09): § 6.4 round 2: the Assembly's tabs on harder designs, window sizes, colour blindness.
- 0.1.22 (2026-12-09): D61 folded in: two roles (fold, new mark) in § 3 and § 4; the Form heading is capitals over a rule (§ 5); § 8.
- 0.1.19 (2026-12-09): D61, the parts list starts shut with new rows showing; headings are capitals over a rule.
- 0.1.17 (2026-12-09): D60, the Assembly's right pane is the tabs.
- 0.1.14 (2026-12-09): § 6.4, the Assembly on the roles (`mockups/kit/assembly.html`, QUEUE D22).
- 0.1.10 (2026-11-24): the Debrief's commands: folders and a call box against the routing slip.
- 0.1.9 (2026-11-19): D54, the office is real documents; the graphical pass on the Debrief.
- 0.1.8 (2026-11-19): § 6.3, the office's look reopened; the Debrief as real documents (A) and as a printed page (B).
- 0.1.7 (2026-11-19): § 6.2, the Rollout, the Program and the Debrief on the roles.
- 0.1.6 (2026-11-19): D53; round 2 of the flight HUD mock-up (smaller, a low panel, a box a stage).
- 0.1.5 (2026-11-19): § 6.1, the flight HUD mock-up (`mockups/kit/flight.html`); the gauge as a missing role.
- 0.1.4 (2026-11-18): D52, the sans is IBM Plex Sans (paper) and B612 (lit panels).
- 0.1.3 (2026-11-18): § 7.1, five sans faces measured; the build filed under QUEUE *Proposed*.
- 0.1.2 (2026-11-18): D51, the cockpit's caution on lamps.
- 0.1.1 (2026-11-18): D50 recorded; pictures, the power's colour and the cockpit caution added to the mock-up.
