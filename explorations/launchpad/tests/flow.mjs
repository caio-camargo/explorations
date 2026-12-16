// tests/flow.mjs — test sections: flow. Not a module on its own: shards.mjs splices every file in tests/ (in the
// order of TEST_FILES) between test.mjs's prelude (the SIM as `api`, `check`) and its summary, and runs that as one module.
// Add a section at the end of your lane's file: "// <lane>-<n>. Title" at column 0, then a { block }. NOTES § "Test shards".

// flow-1. Debrief (flow session, UI slice 3; QUEUE Q2): a settled flight leaves a summary record (sim/debrief.js) that the
// Debrief screen renders: outcome, money line by line (adding up to what the program actually gained or lost), missions,
// certifications, logbook records, incidents, know-how. Built once, at settlement; the page sends a flight that settles
// on the way out to the Debrief screen.
{
  const P = api.PROG; api.HOOK.news = () => {};
  Object.assign(P, { done: {}, cert: {}, atm: {}, streak: 0, flights: 0, funds: api.FUNDS0, bailouts: 0, offers: [], active: [], back: [], cdone: 0, stand: {}, recs: {}, cycle: 0, own: null, decisions: [], kh: {}, log: {} });
  api.t = 0; let s = api.newShip(api.PRESETS.Sounding); api.S = s; s.throttle = 1; api.stage(s); let armed = false, n = 0;
  while (s.alive && !(s.rec.launched && s.landed) && n++ < 200000) { if (!armed && s.rec.launched && dot(s.v, norm(s.r)) < 0) { api.stage(s); armed = true; } api.advPhys(s); }
  const b = s.rec.deb0, out = api.flightLeave(s), D = out && out.debrief, M = D ? D.money : [];
  const sum = M.reduce((a, m) => a + m.v, 0), row = l => M.find(m => m.l.startsWith(l));
  check('flow-1: a landed flight, once settled, has a debrief record (returned, on the record, and the last one)',
    !!b && !!D && D === s.rec.debrief && D === api.DEBRIEF_LAST && D.outcome.k === 'landed' && D.flight === P.flights, D ? `${D.outcome.t}: ${D.outcome.d}` : 'none');
  check('flow-1: the money adds up: hardware, operations, refurbishment, the rest; their sum is what the program gained or lost',
    D && Math.abs(sum - D.net) < 1e-6 && Math.abs(D.net - (P.funds - b.funds)) < 1e-6 && row('Hardware').v === -s.rec.cost && Math.abs(row('Refurbishment').v - s.rec.refund) < 1e-9,
    M.map(m => `${m.l} ${m.v.toFixed(1)}`).join(' · ') + ` = ${D && D.net.toFixed(1)}M`);
  const newly = Object.keys(P.done).filter(k => !b.done.includes(k)).map(k => api.MISSIONS.find(x => x.id === k).name);
  check('flow-1: missions done on the flight are listed with their pay; know-how gained is listed by part',
    D && D.missions.length === newly.length && D.missions.every(m => newly.includes(m.l) && row(m.l)) && D.kh.some(k => /Sparrow/.test(k.l) && k.b > k.a),
    `missions: ${D && D.missions.map(m => `${m.l} +${m.pay.toFixed(0)}`).join(', ') || 'none'} · know-how: ${D && D.kh.map(k => `${k.l} ${(k.a * 100).toFixed(0)}→${(k.b * 100).toFixed(0)}%`).join(', ')}`);
  check('flow-1: settled once: leaving again builds no second record', api.flightLeave(s) === null && api.DEBRIEF_LAST === D);
  // a flight lost in the air
  api.t = 0; s = api.newShip(api.PRESETS.Sounding); api.S = s; s.throttle = 1; api.stage(s); n = 0;
  while (s.alive && api.t < 20 && n++ < 200000) api.advPhys(s);
  s.alive = false; const L = api.flightLeave(s);
  check('flow-1: a vessel destroyed in flight is debriefed as lost', L && L.debrief && L.debrief.outcome.k === 'lost' && L.debrief.flight === D.flight + 1, L && L.debrief && `${L.debrief.outcome.t}: ${L.debrief.outcome.d}`);
  // the page: go() debriefs a flight that settles on the way out; the screen has its keys; the Esc menu can end a flight
  const H = html.replace(/\r\n/g, '\n'), gi = H.indexOf('function go(s){'), goSrc = gi < 0 ? '' : H.slice(gi, H.indexOf('\n// Keys, one table', gi));
  check('flow-1: leaving a flight goes to Debrief first; Debrief has keys and exits; the Esc menu has End flight',
    /s='debrief'/.test(goSrc) && /debrief:\[\{k:\['p'\]/.test(H) && /b\('end','End flight/.test(H) && /id="bDebAgain"/.test(H) && /id="bEnd"/.test(H));
  Object.assign(P, { done: {}, flights: 0, funds: api.FUNDS0, kh: {}, log: {} });
}

// flow-2. What to do next (flow session, QUEUE Q40): the Program screen's one suggestion. A new career is pointed at the
// cheapest first step a preset can fly; a decision or an accepted contract comes first; done missions move it on.
{
  const P = api.PROG, save = { done: P.done, decisions: P.decisions, active: P.active, offers: P.offers, raceLost: P.raceLost };
  Object.assign(P, { done: {}, decisions: [], active: [], offers: [], raceLost: {} });
  const a = api.nextStep(); P.done.weather = P.done.loads = { flight: 1 }; const b = api.nextStep(); P.done.hop = P.done.beeper = { flight: 2 }; const c = api.nextStep();
  P.decisions = [{ title: 'A public launch', expires: (P.day || 0) + 12, opts: [] }]; const d = api.nextStep();
  check('flow-2: next step: a new career starts with a preset-flyable first step; then first orbit or a passenger; then what is left; a decision comes first',
    a && a.id === 'weather' && a.preset === 'Sounding' && /opens/.test(a.why) && b && ['hop', 'beeper'].includes(b.id) && /be first/.test(b.why) && c && c.kind === 'mission' && !['weather', 'loads', 'hop', 'beeper'].includes(c.id) && d && d.kind === 'decision',
    [a, b, c, d].map(x => x && `${x.title} (${x.why}${x.how ? '; ' + x.how : ''})`).join(' → '));
  Object.assign(P, save);
}

// flow-3. A landing site picked on the map (flow session, QUEUE Q62): the click's ray meets a moon's near side and gives a
// site in that body's frame (pf, what bodies' landAt flies to); a ray at Tellus picks nothing; the site goes into a
// landing procedure for that body (its transfer and its descent) and leaves any other procedure alone.
{
  const B = api.SELENE, t0 = 1234, c = api.bodyPos(B, t0), o = add(c, [0, 0, 5 * B.R]), d = norm(sub(add(c, [B.R * 0.3, B.R * 0.2, 0]), o));
  const hit = api.surfacePick(o, d, t0), back = hit && add(c, api.fromPF(B, hit.pf, t0));
  const miss = api.surfacePick([0, 0, 5 * TELLUS.R], [0, 0, -1], t0);
  const land = { kind: 'mission', sig: 'Selene:land', phases: [{ k: 'transfer', to: 'Selene', pass: 40e3 }, { k: 'capture', ap: 40e3, pe: 10e3 }, { k: 'land' }, { k: 'surface', t: 600 }, { k: 'return', perigee: 45e3 }] };
  const fly = { kind: 'mission', sig: 'Selene:flyby', phases: [{ k: 'transfer', to: 'Selene', pass: 40e3 }] };
  const L = hit && api.procWithSite(land, 'Selene', hit.pf), F = hit && api.procWithSite(fly, 'Selene', hit.pf);
  check('flow-3: a map click on Selene gives a site on its near side; one at Tellus gives none; the site goes into a landing procedure (transfer and descent) only',
    hit && hit.body === 'Selene' && Math.abs(len(api.fromPF(B, hit.pf, t0)) - B.R) < 1 && dot(sub(back, c), sub(o, c)) > 0 && miss === null
      && L !== land && L.phases[0].site === hit.pf && L.phases[2].site === hit.pf && !L.phases[1].site && !land.phases[2].site && F === fly && api.procLandsOn(land, 'Nyx') === false,
    hit ? `${hit.body} ${api.sitePlace(hit.pf)} (${(len(api.fromPF(B, hit.pf, t0)) / 1e3).toFixed(1)} km from the centre)` : 'no hit');
}

// flow-4. The planets on the map (flow session, QUEUE Q175, Q87 slice 1's drawing; PLAYTEST #11): Helios and the five
// other planets, each at fromTellus's place that day, its distance in TU, a disc sized by class (Hyperion biggest,
// Astraea and Erebus at the 2 px floor), its direction laid into the ecliptic for the map's ring, never Tellus itself;
// a planet moves across the sky as the days pass.
{
  const D = new Function(src + 'return {planetMarks,fromTellus,eclFrame,TU,DAY_S,len,dot,norm,sub,mul};')(), N = D.eclFrame().N;
  const T = 123 * D.DAY_S, M = D.planetMarks(T), by = n => M.find(m => m.name === n), names = M.map(m => m.name).join();
  const placeOK = M.every(m => D.len(m.p) > 0 && D.dot(D.norm(m.p), D.norm(D.fromTellus(m.name, T))) > 1 - 1e-12 && Math.abs(m.d - D.len(m.p) / D.TU()) < 1e-12
    && Math.abs(D.len(m.u) - 1) < 1e-12 && Math.abs(D.dot(m.u, N)) < 1e-12 && D.dot(m.u, D.norm(D.sub(m.p, D.mul(N, D.dot(m.p, N))))) > 1 - 1e-12);   // the ring: in the ecliptic, at its longitude
  const pxOK = by('Hyperion').px === 6 && by('Astraea').px === 2 && by('Erebus').px === 2 && by('Hesper').px > by('Enyo').px && by('Helios').px === 7;
  const moved = Math.acos(Math.min(1, D.dot(D.norm(D.planetMarks(T + 60 * D.DAY_S).find(m => m.name === 'Enyo').p), D.norm(by('Enyo').p)))) * 180 / Math.PI;
  check('flow-4: the map has Helios and the five other planets (not Tellus) where they are that day (ring direction in the ecliptic), their distance in TU and a disc by class; Enyo moves across the sky in 60 days',
    names === 'Helios,Hesper,Enyo,Astraea,Hyperion,Erebus' && placeOK && pxOK && Math.abs(by('Helios').d - 1) < 0.02 && moved > 5,
    `${M.map(m => `${m.name} ${m.d.toFixed(2)} TU ${m.px.toFixed(1)} px`).join(', ')}; Enyo moved ${moved.toFixed(1)}° in 60 days`);
}

// flow-5. The flight readout's core and cards (flow session, UI slice 4a, QUEUE Q3; NOTES § UI "Slice 4 plan"): the core
// in updateHUD has at most 6 rows and calls none of the row helpers; each helper sits in a card in app/hud.js's
// HUD_CARDS; when the column is too tall, the oldest unpinned cards fold to their title bars first, pinned ones never.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const hud = cut(page, 'function updateHUD(){', '\nlet rangeWarned'), core = cut(hud, 'const core=[', "$('info').innerHTML");
  // count the core array's top-level entries: commas at bracket depth 1, outside strings and template text
  let depth = 0, n = 0, q = null, tl = [];
  for (let i = 'const core='.length; i < core.length; i++) { const ch = core[i];
    if (q) { if (ch === '\\') { i++; continue } if (q === '`' && ch === '$' && core[i + 1] === '{') { tl.push(depth); q = null; depth++; i++; continue } if (ch === q) q = null; continue }
    if (ch === "'" || ch === '"' || ch === '`') { q = ch; continue }
    if (ch === '}' && tl.length && depth - 1 === tl[tl.length - 1]) { depth = tl.pop(); q = '`'; continue }
    if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) { depth--; if (depth === 0) { n++; break } } else if (ch === ',' && depth === 1) n++; }
  const helpers = ['spinRows', 'wheelRows', 'rcsRows', 'tgtRows', 'dockRows', 'fleetRows', 'bayRows', 'armRows', 'rvRows', 'payloadRows'];
  const cards = cut(page, 'const HUD_CARDS=[', '\n// Which cards fold'), inHud = helpers.filter(h => hud.includes(h + '(')), noCard = helpers.filter(h => !cards.includes(h));
  check('flow-5: the flight readout\'s core has at most 6 rows and no helper rows; every row helper has a card (HUD_CARDS)',
    core.length > 100 && n >= 4 && n <= 6 && !inHud.length && !noCard.length, `${n} core rows${inHud.length ? '; in updateHUD: ' + inHud.join(' ') : ''}${noCard.length ? '; no card: ' + noCard.join(' ') : ''}`);
  const cardFolds = new Function(cut(page, 'function cardFolds(', '\nconst hudPins') + ';return cardFolds')();
  const C = [{ id: 'a', h: 100, ht: 20, since: 3 }, { id: 'b', h: 120, ht: 20, since: 1, pinned: true }, { id: 'c', h: 80, ht: 20, since: 2 }, { id: 'd', h: 60, ht: 20, since: 4 }];
  const f = a => [...cardFolds(C, a)].join('');
  check('flow-5: a column too tall folds the oldest unpinned cards to their title bars first, never a pinned one, and only as many as it takes',
    f(1000) === '' && f(320) === 'c' && f(260) === 'ca' && f(100) === 'cad', `fits: "${f(1000)}", 320 px: "${f(320)}", 260: "${f(260)}", 100: "${f(100)}"`);
}

// flow-6. The crew in the Debrief (flow session, QUEUE Q191; PLAYTEST #34): a crewed flight records its seats at liftoff,
// and the Debrief says how it ended for the people: home safe after so many days, aboard and well, or how they were lost.
// Test dummies (before the escape tower is qualified) get no crew line.
{
  const P = api.PROG, d0 = P.done; api.HOOK.news = () => {}; api.HOOK.msg = () => {};
  const fly = (people, end) => { P.done = { ...d0, maxqabort: people ? 1 : undefined }; if (!people) delete P.done.maxqabort;
    api.t = 0; const s = api.newShip(['chute', 'crew', 't2', 'petrel']); api.S = s; s.landed = false; api.missionTick(s, 0, false); end(s); return { s, D: api.debriefOf(s, s.rec, []) }; };
  const home = fly(true, s => { s.landed = true; s.alive = true; api.t = 2.5 * api.DAY_S; s.rec.crewOK = true; });
  const lost = fly(true, s => { s.alive = false; api.t = 300; api.missionTick(s, 0, false); });
  P.requal = null;   // (Q183) after the loss crews stand down: this check is about the line, not requalification (econ-47)
  const up = fly(true, s => { api.t = 3600; });
  const dummies = fly(false, s => { s.landed = true; });
  P.done = d0; api.t = 0;
  check('flow-6: the Debrief has the crew (by name since Q182, the commander first): home safe after the days flown, aboard and well, or lost and why; dummies get no line',
    home.s.rec.crewN === 2 && home.D.crew && /^Commander [A-Z]\w* [A-Z]\w* and [A-Z]\w* [A-Z]\w* home safe after 2\.5 days$/.test(home.D.crew.line) && lost.D.crew && !lost.D.crew.ok && /^[A-Z]\w* [A-Z]\w* and [A-Z]\w* [A-Z]\w* were lost$/.test(lost.D.crew.line)
      && up.D.crew && /aboard, all well/.test(up.D.crew.line) && !dummies.D.crew,
    [home, lost, up].map(x => x.D.crew ? x.D.crew.line : 'none').join(' · ') + ` · dummies: ${dummies.D.crew ? dummies.D.crew.line : 'no line'}`);
}

// flow-7. Slice 4c, the map trims (flow session, QUEUE Q3; NOTES § UI "Slice 4 plan" 5): in the map the core stays, the
// navball becomes a heading line (body.mapv once hid the ball and the throttle bar; since Q254, v1.128, a smaller ball shows beside the line, which carries the throttle), the gauges
// and every card but Target hide.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const css = !/body\.mapv #(nav|navwrap|navtxt)\{display:none/.test(H) && /#navtxt\{position:absolute;left:50%;bottom:170px/.test(H);   // (Q477) the panel stays on the map, the ball with its heading tab over it
  const tog = /const mv=mode==='flight'&&view==='map';[^\n]*toggle\('mapv',mv\)/.test(page), thr = /view==='map'\?`  THR /.test(page);
  const cards = /view!=='map'\|\|c\.id==='target'/.test(page), gauges = /function gaugeSlot\(\)[^\n]*view!=='map'/.test(page);
  check('flow-7: in the map the navball is a heading line with the throttle, the gauges hide and only the Target card shows',
    css && tog && thr && cards && gauges, `css ${css} · toggle ${tog} · throttle ${thr} · cards ${cards} · gauges ${gauges}`);
}

// flow-8. The rollout lying down (flow session with look & sound, QUEUE Q193): on a Steppe pad the Rollout rolls the rocket
// from the hall on the erector's car, raises it on the boom, then closes the arms (rollPhase, app/rollout.js); gl.js
// draws the car, boom, arms and the ship from that clock. Checked in the source, and the clock's three phases run in turn.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const src = cut(page, 'const ROLL_S=', '\nfunction rollChecks');
  let now = 0, site = {}, sch = 1;
  const rp = new Function('atRoll', 'mode', 'padSchoolOf', 'curSite', 'performance', 'sstep', 'clamp', src + ';return rollPhase')(true, 'editor', () => sch, () => site, { now: () => now },
    (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, (x, a, b) => Math.min(b, Math.max(a, x)));
  const at = ms => { now = ms; const r = rp(); return r && [r.roll, r.up, r.arms].map(x => +x.toFixed(2)).join('/') };
  const seq = [at(0), at(3500), at(9500), at(12750), at(20000)]; sch = 0; const cape = rp(); sch = 1; site = {}; const again = at(20500);
  const wired = /function drawSteppeRig[^\n]*rollPhase\(\)/.test(page) && /Mship=rollTilt\(camW,/.test(page) && /s==='rollout'\)\{[^\n]*rollSite=null/.test(page);
  check('flow-8: on a Steppe pad the Rollout rolls the rocket out lying down, raises it, then closes the arms; a Cape pad has none; another site restarts it',
    wired && seq.join(' ') === '0/0/0 0.5/0/0 1/0.5/0 1/1/0.5 1/1/1' && cape === null && again === '0/0/0', `${seq.join(' ')} · cape ${cape} · new site ${again} · wired ${wired}`);
}

// flow-9. Flags and roundels (flow session, QUEUE Q104; POWERS.md § Schools "Flag motifs"): every school and variant
// draws a well-formed flag and roundel in the power's hue; this world's powers fly different flags; a resource state has
// its own (not its contractor's); a news line gets the roundel of the first power it names.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const F = new Function('POWERS', cut(page, 'const FLAG_W=', '\nconst powerMark') + ';' + cut(page, 'function newsMark(', '\n') + ';return {flagSVG, roundelSVG, newsMark, flagVar, flagKind}');
  const tags = s => { const st = []; for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) { if (m[3]) continue; if (m[1]) { if (st.pop() !== m[2]) return false } else st.push(m[2]) } return !st.length };
  const f0 = F([]), bad = [];
  for (const school of ['cape', 'steppe', 'arsenal', 'coastal', 'mountain', 'isle']) for (const c of [null, 1]) for (const nm of ['Kingdom of X', 'Emirate of X', 'X Union']) for (const hue of [0, 137, 275]) for (let k = 0; k < 12; k++) {
    const p = { name: nm, root: 'R' + k, school, contractor: c, hue }, a = f0.flagSVG(p, 24), b = f0.roundelSVG(p, 14);
    if (!tags(a) || !tags(b) || /NaN|undefined/.test(a + b) || !a.includes(`hsl(${hue},70%,42%)`)) bad.push(`${school}/${c}/${nm}/${hue}/${k}`) }
  const P = api.POWERS, f1 = F(P), flags = P.map(p => f1.flagSVG(p, 24)), distinct = new Set(flags).size;
  const res = P.find(p => p.contractor != null), own = res ? f1.flagKind(res) !== res.school : true;
  const two = P.slice(1, 3), line = `${two[1].root} answers ${two[0].name}'s launch`, nm = f1.newsMark(line), none = f1.newsMark('A quiet day');
  check('flow-9: flags and roundels: every school and variant draws in the power\'s hue; this world\'s powers fly different flags; a resource state has its own; news gets the first named power\'s roundel',
    !bad.length && distinct === P.length && own && nm.includes(two[1].name) && none === '', `${bad.length} bad${bad.length ? ' (' + bad.slice(0, 3).join(', ') + ')' : ''} · ${distinct}/${P.length} distinct · resource state's own ${own} · news "${line}" → ${(nm.match(/aria-label="([^"]*)"/) || [])[1]}`);
}

// flow-10. Rooms (flow session, QUEUE Q239 R0+R1, Q241 R2; NOTES § UI "Plan: real screens"): the Program is a room, so frame() draws
// no 3D behind it (and takes the liftoff photo only after a real draw); go() marks the body; the Inbox is the desk's
// in-tray, not a folder tab, and its button (the tray's label) still answers data-ptab="inbox".
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const rooms = /const ROOMS=new Set\(\['title','program','debrief','mission'\]\)/.test(page), gate = /if\(!inRoom\(\)\)\{adaptRes\(dtR\);render\(\);deskPhotoTick\(\)\}/.test(page);
  const bare = (page.match(/(^|[^.\w])render\(\);/gm) || []).length;   // the one draw call is the gated one
  const body = /toggle\('room',inRoom\(\)\)/.test(page), tabs = /filter\(\(\[k\]\)=>k!=='inbox'&&/.test(page);
  const tray = /<button id="deskTrayN" data-ptab="inbox"/.test(H) && /<div id="deskTrayBox">/.test(H) && /deskLayout\(box,progGate\)/.test(page);
  const fonts = ['special-elite', 'courier-prime', 'courier-prime-bold', 'bebas-neue'].every(f => H.includes(`url(fonts/${f}.woff2)`));
  // (Q241 R2) the Debrief is the flight report on the same desk: its exits keep their ids, its wall pins this flight's photo
  const report = /<div id="debActs"><button id="bDebAgain">/.test(H) && /id="bDebProg" data-go="program"/.test(H) && /ph&&ph\.flight===D\.flight\?ph:null/.test(page) && /deskClipping\(nw,'clipn'\)/.test(page);
  check('flow-10: the Program and the Debrief are rooms (no 3D draw behind them, body.room), the Inbox is the in-tray, the Debrief a report with the flight photo, the paperwork fonts are bundled',
    rooms && gate && bare === 1 && body && tabs && tray && report && fonts, `rooms ${rooms} · gated draw ${gate} · draw calls ${bare} · body ${body} · tabs ${tabs} · tray ${tray} · report ${report} · fonts ${fonts}`);
}

// flow-11. The model on the desk (flow session at Caio's ask, QUEUE Q242; PLAYTEST #45): in the Assembly the design is a
// scale model on a drafting table. render() skips the sky, the pads, the pad rig and crew, the cities and the floodlights
// there, lights by the lamp, and shadows the model onto the drawing; the scale is a kit scale that keeps the model under
// 45 cm. Only the Assembly: the Rollout and the flight stay on the real pad.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const sc = new Function(cut(page, 'const DESK_SCALES=', ';\nconst DESK_BG') + ';' + cut(page, 'const deskScaleFor=', '\n') + ';return deskScaleFor')();
  const picks = [1, 9, 14.47, 30, 60, 120, 400].map(h => [h, sc(h)]), fit = picks.every(([h, n]) => h / n <= 0.45 || n === 500), tight = picks.every(([h, n]) => n === 20 || h / [20, 24, 32, 48, 72, 96, 144, 200, 288, 400, 500][[20, 24, 32, 48, 72, 96, 144, 200, 288, 400, 500].indexOf(n) - 1] > 0.45);
  const only = /const deskScene=\(\)=>DESK_FX&&mode==='editor'&&[^\n]*screenNow\(\)==='assembly'/.test(page);
  const r = cut(page, 'function render(){', '\nfunction nuToT');
  const skips = /if\(!desk\)\{const selD=[^;]*;SELD_RT\.on=false;for\(const prog of PDEPTH/.test(r) && /if\(!DF\)\{const th=bodyTheta\(TELLUS,simT\);for\(const t of SITES\)/.test(r) && /if\(!DF\)\{gl\.uniform1f\(m\.uPadM,1\);drawPadRig/.test(r)
    && /if\(!DF&&len\(camW\)<TELLUS\.R\+CITY_ALT\)/.test(r) && /if\(!DF\)drawPadGlow/.test(r);
  const lamp = /const lit=DF\?\(\)=>1:/.test(r) && /if\(DF\)\{\s*if\(rehearsal\)\{[^}]*\}\s*deskLight\(m,DF\)/.test(r) && /deskShadowM\(DF,camW,Mship\)/.test(r) && /if\(DF&&!rehearsal\)deskDraw\(drawMesh,m,DF\)/.test(r) && /if\(DF&&!rehearsal\)\{\s*gl\.enable\(gl\.BLEND\)/.test(r);
  check('flow-11: the Assembly is a scale model on a desk (a kit scale under 45 cm; no sky, pads or cities there; lamp light and its shadow); only the Assembly',
    fit && tight && only && skips && lamp, `scales ${picks.map(([h, n]) => `${h} m→1:${n}`).join(', ')} · fit ${fit} · tight ${tight} · assembly only ${only} · skips ${skips} · lamp ${lamp}`);
}

// flow-12. Small playtest fixes (flow session, 2026-10-11; QUEUE Q273, Q263, Q255, Q260, Q266, Q256, Q272, Q269, Q254,
// Q258): the node panel's Delete reaches the delete (its 'del' used to match the Δv nudges) and deletes the selected node;
// a landed vessel at home is recovered; the map draws one arc and one impact (the leg stops at the top of the air) and a
// slow decay that outlasts the fall's steps is no impact; the planets' ring sits outside the moons; the player reads
// "Design table"; the overlay is drawn at device pixels; flight HUD buttons sit on an opaque plate.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const del = /if\(\/\^d\[012\]\[\+-\]\$\/\.test\(a\)\)/.test(page) && /else if\(a==='del'\)nodeDelSel\(\)/.test(page) && /k==='delete'&&S\.node\)nodeDelSel\(\)/.test(page) && /else S\.nodeQ\.splice\(k-1,1\)/.test(page);
  const rec = /const debRecover=\(\)=>!!\(S&&S\.alive&&S\.landed&&S\.body===TELLUS\)/.test(page) && /'Recover vessel ▸ \[Enter\]'/.test(page);
  const arcs = /fallIn=k===0&&!dash&&pt\.b\.atm&&impact/.test(page) && /if\(fallIn&&t>=simT&&rl<top&&up\)/.test(page) && /return f&&f\.capped\?null:f\}/.test(H) && /capped:i>=40000/.test(H) && /fallLine\(impact,impact\.t-1\.05\*P\)/.test(page);   // (Q489) the last revolution: fallLine's tMin
  const ring = /rr=moons<2\.5\*cam\.mDist\?Math\.max\(cam\.mDist\*\.3,moons\)/.test(page) && /not to scale/.test(page);
  const named = /assembly:'Design table'/.test(page) && /<button id="bEditor">Design table<\/button>/.test(H) && !/>Assembly \[B\]</.test(H) && /TO THE DESIGN TABLE/.test(H);
  const crisp = /octx\.setTransform\(OV_K,0,0,ov\.height\/H,0,0\)/.test(page) && /shadowBlur=6\*k\*OV_K/.test(page);
  const plate = /#hud button,#roll button\{[^}]*background:linear-gradient\(#474b51,#303337\)/.test(H);   // (Q477) a key's raised plate, opaque
  const nav = /#nav\{position:absolute;left:0;bottom:0;width:164px/.test(H) && !/body\.mapv #(nav|navwrap)\{display:none/.test(H) && /\['N',f\.n,'#ff4a3a'\]/.test(page);   // (Q477) the same ball, in the panel, on the map
  check('flow-12: small fixes: node Delete, Recover vessel, one arc and one impact, no decay round the planet, the planets ring, Design table, crisp overlay, toolbar plate, navball on the map',
    del && rec && arcs && ring && named && crisp && plate && nav, `delete ${del} · recover ${rec} · arcs ${arcs} · ring ${ring} · named ${named} · crisp ${crisp} · plate ${plate} · navball ${nav}`);
}

// flow-13. Mission control (flow session, QUEUE Q241 R4; NOTES § UI "Plan: real screens"): a room (no 3D behind it) that
// took the Network screen's place: C from the Program (N still works), the same opening rule (netOpen). A wall (clocks,
// the ground track or the pads' calendar, the pads) over four consoles whose buttons are the Program's own. netModel's
// fleet rows carry the registry id (or the dispatch's), and a decaying craft says when it re-enters, not "0 more days" (Q203).
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const room = /atMC\?'mission'/.test(page) && /\$\('mc'\)\.classList\.toggle\('hidden',!atMC\)/.test(page) && !/atNet|renderNetwork|id="net"/.test(H)
    && /if\(s==='mission'&&!netOpen\(\)\)/.test(page) && /k:\['c','n'\],l:'C',d:'mission control/.test(page) && /<button id="bMC" data-go="mission"/.test(H);
  const parts = ['mcClock', 'mcTrack', 'mcCal', 'mcPads', 'mcCons'].every(id => H.includes(`id="${id}"`)) && ['Flight', 'Network', 'Trajectory', 'Dispatch'].every(n => page.includes(`mcCon('${n}'`))
    && ['data-fly', 'data-mc', 'data-devtake', 'data-devlose', 'data-adv'].every(d => new RegExp(`<button ${d}=`).test(page.slice(page.indexOf('function renderMission'))));
  const font = H.includes('url(fonts/vt323.woff2)');
  const X = new Function(src + 'return {netModel,newShip,PRESETS,satRegister,TELLUS,PROG,HOOK};')();
  const P = X.PROG, T = X.TELLUS; X.HOOK.news = () => {}; X.HOOK.msg = () => {}; X.HOOK.save = () => {}; P.sats = []; P.day = 0;
  const s = X.newShip(X.PRESETS.Probe), a = T.R + 200e3;   // a Probe at 200 km with its tanks emptied (as space's decay check)
  Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -Math.sqrt(T.mu / a)] }); X.satRegister(s, { day0: 0 });
  const q = P.sats.at(-1); for (const o of q.shape) if (o.res) for (const k of ['fuel', 'gas']) if (o.res[k] > 0) { q.mass -= o.res[k] * 1000; o.res[k] = 0; }
  const f = X.netModel().fleet.find(x => x.id === q.id);
  const q203 = f && /re-enters in about/.test(f.next) && !/0 more days/.test(f.next) && f.t > 0;
  check('flow-13: mission control is a room in the Network screen\'s place (C), a wall over four consoles using the Program\'s buttons; fleet rows carry ids; a decaying craft says when it re-enters (Q203)',
    room && parts && font && q203, `room ${room} · parts ${parts} · font ${font} · fleet ${f ? f.next : 'no row'}`);
}

// flow-14. A planned burn moved to the next contact (flow session, QUEUE Q196): in the mainframe era a burn no station sees
// can't be handed over (v1.102); mission control's Trajectory console offers "Fly at the next contact": the same burn whole
// orbits later, where the craft is at the same place in its orbit and a station sees it. Later burns move with it, the
// first is handed over, and it does what the planned one would have (here: the same raise, within the era's error).
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,nodeHandOff,nodeNextPass,nodeToPass,entryLink,elements,TELLUS,PROG,HOOK};')();
  const news = [], msgs = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = m => msgs.push(m); D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, a0 = T.R + 300e3, vc = Math.sqrt(T.mu / a0);
  const reg = day => { P.sats = []; P.day = day; P.stations = []; P.decisions = []; P.active = []; P.dispatch = []; news.length = 0; msgs.length = 0;
    const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: [a0, 0, 0], v: [0, 0, -vc], node: { t: 30000, dv: [20, 0, 0], b: 'Tellus' } });
    D.satRegister(s, { day0: day }); const q = P.sats.at(-1); while (D.entryLink(q, q.nodes[0].T).ok) q.nodes[0].T += 30; return q; };   // a burn out of every station's view
  let q = reg(2000); const T0 = q.nodes[0].T; q.nodes.push({ ...q.nodes[0], T: T0 + 2700 });   // a second burn, half an orbit on
  const refused = !!(D.nodeHandOff(q.id) || {}).refused, p = D.nodeNextPass(q), period = 2 * Math.PI * Math.sqrt(a0 ** 3 / T.mu);
  const found = p.k >= 1 && D.entryLink(q, p.T).ok && Math.abs((p.T - T0) - p.k * period) < 60;
  const moved = D.nodeToPass(q.id) === q && q.nodes[0].T === p.T && q.nodes[0].mc && q.nodes[1].T - q.nodes[0].T === 2700 && news.some(m => /burn moved \d+ orbits? later/.test(m));
  q.nodes.length = 1; const a1 = D.elements(q.r, q.v, T.mu).a; D.advanceDays(2);   // (as space-16: the burn falls inside the step)
  const da = D.elements(q.r, q.v, T.mu).a - a1, want = 2 * a0 * 20 / vc;   // a small prograde burn raises a by 2a·dv/v
  const flown = news.some(m => /Mission control flew/.test(m)) && Math.abs(da - want) < 0.1 * want;
  const H = html.replace(/\r\n/g, '\n'), ui = /data-mcpass="\$\{q\.id\}"/.test(H) && /Fly at the next contact/.test(H) && /nodeToPass\(\+pa\)/.test(H);
  check('flow-14: a burn out of contact moves to the next contact (whole orbits later, a station in view), later burns with it, handed over, and flies the same raise',
    refused && found && moved && flown && ui, `refused ${refused} · next pass ${p.k} orbits later (${((p.T - T0) / 3600).toFixed(1)} h) over ${p.st && p.st.name} · moved ${moved} · a +${(da / 1e3).toFixed(1)} km (planned +${(want / 1e3).toFixed(1)}) · ui ${ui}`);
}

// flow-15. Watch mode (flow session, QUEUE Q43; NOTES economy § "Dispatch — the economy's answers" 5): a dispatch you
// watch stops the clock at its launch and waits there (half a day, then it flies itself); on screen it's the same
// procedure with the same seeded rolls (watchPlan), so left alone it reaches the orbit the headless flight reaches; a
// rolled break-up or dead engine ends it in the climb with the headless reason; a failed relight stops it at the
// circularisation. Its liftoff adds no stacking or pad wait (it was stacked in the queue).
{
  const P = api.PROG, saved = JSON.stringify(P), news = [], hk = { ...api.HOOK }; api.HOOK.news = m => news.push(m); api.HOOK.msg = () => {}; api.HOOK.save = () => {};
  const sst = ['sci', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel'];   // bodies-2's satellite, its ascent flown by hand once
  P.procs = {}; handAscent(api, sst); const sproc = P.procs[api.procKey(sst)];
  api.resetHome(); Object.assign(P, { homeArch: 'openSuper', day: 10, rel: {}, op: {}, sanc: {}, cert: {}, done: { beeper: { flight: 0, day: 0 } }, kh: {}, lines: {}, flights: 3, own: null, decisions: [], active: [], offers: [], fac: {}, studies: {}, studyQ: [], dispatch: [], procs: { [api.procKey(sst)]: sproc }, staged: {} });
  api.chooseStart('agency'); P.funds = 2000; P.day = 10; for (const p of api.newShip(sst).parts) { P.kh[p.d.key] = { use: 0.97, reg: {} }; P.cert[p.d.key] = 1; }
  const c = { id: 931, type: 'sat', src: 'com', client: 0, p: { alt: 160, tol: 20, inc: 0, itol: 3, pay: 50, dur: 300 }, deadline: P.day + 300 }; P.active = [c];
  api.orderDispatch(c, sst); const D = P.dispatch[0], L = D.launch; D.watch = true;
  const ev = api.upcoming().find(e => e.kind === 'dispatch'); let st = null, n = 0; while (P.day < L - 1e-9 && n++ < 20) { P.decisions = []; st = api.advanceTo(L + 5); }
  const stops = ev && ev.stop && st && st.kind === 'dispatch' && Math.abs(P.day - L) < 1e-3 && D.status === 'queued';
  api.advanceDays(0.2); const waits = D.status === 'queued';
  // on screen: the plan, flown as the page flies it (procStart + procStep's relight check), against the headless flight
  const w = api.watchPlan(D, c), fly = (noRelight) => { api.t = 0; const s = api.newShip(sst, w.site); api.S = s; s.noRec = true; s.rec = api.recNew(); Object.assign(s.rec, { launched: true, ended: true, day0: Math.ceil(P.day) });
    api.procStart(s, w.proc, w.target); s.proc.noRelight = noRelight; let k = 0; while (s.alive && s.proc && !s.proc.done && k++ < 3e6) api.advPhys(s); return s; };
  const s1 = fly(w.noRelight), e1 = elements(s1.r, s1.v, TELLUS.mu), o1 = { pe: e1.pe - TELLUS.R, ap: e1.ap - TELLUS.R };
  const s2 = fly(true), relight = s2.alive && s2.procDev && s2.procDev.kind === 'relight';
  n = 0; while (D.status === 'queued' && n++ < 6) api.advanceDays(D.launch + 0.6 - P.day);   // past its wait (a weather scrub slips it a day: it waits again)
  const self = D.status === 'done' && D.orb && !D.watch;
  const same = self && !w.doom && !w.noRelight && Math.abs(D.orb.pe - o1.pe) < 2e3 && Math.abs(D.orb.ap - o1.ap) < 2e3;
  // the rolls: wherever the plan ends a flight in the climb, the headless run gives the same reason (it returns before flying)
  for (const p of api.newShip(sst).parts) { P.kh[p.d.key] = { use: 0.3, reg: {} }; P.cert[p.d.key] = 0.2; }
  let doomed = 0, agree = 0; for (let sd = 1; sd <= 200; sd++) { const X = { ...D, seed: sd * 7919, status: 'queued' }, pl = api.watchPlan(X, c); if (!pl.doom) continue; doomed++;
    const r = api.dispatchRun(X, api.newShip(sst), c); if (r.ok === false && r.why === pl.doom.why && pl.doom.t > 30 && pl.doom.t < 150) agree++; }
  // the page: Watch / Watch now / Let it fly in mission control, followed each frame; a watched liftoff skips prep and pad waits
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const ui = ['data-dwatch', 'data-dwgo', 'data-dwfly'].every(d => page.includes(d)) && /simulate\(dtR\);watchTick\(\);/.test(page) && /S\.proc\.noRelight=w\.noRelight/.test(page)
    && /R\.prep=TEST\.fast\|\|R\.watch(\|\|R\.sim)?\?0/.test(src) && /R\.padWait=R\.watch(\|\|R\.sim)?\?0:padWait\(\)/.test(src);
  check('flow-15: watch mode: a watched dispatch stops the clock at its launch and waits; on screen it flies to the headless orbit; the same rolls end it in the climb; a failed relight stops it at the circularisation',
    stops && waits && relight && same && doomed > 5 && agree === doomed && ui,
    `stops ${stops} · waits ${waits} · on screen ${(o1.pe / 1e3).toFixed(1)}×${(o1.ap / 1e3).toFixed(1)} km, headless ${D.orb ? (D.orb.pe / 1e3).toFixed(1) + '×' + (D.orb.ap / 1e3).toFixed(1) : D.status} · relight ${relight} · rolls ${agree}/${doomed} · ui ${ui}`);
  Object.assign(api.HOOK, hk); for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// flow-16. Paying along the way in flight (flow session, QUEUE Q167; Q49 slice 4; economy v1.44's staged pay): a vessel
// left on its way to Selene pays its mission's two shares when it enters Selene's sphere between flights, as it would
// have in the flight; only for missions open when its flight launched (W11). Mission control's Flight row and the
// timeline's arrival say what it will pay.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceTo,upcoming,predictFrom,cruiseNext,cruisePayNote,MISSIONS,missionOpen,TELLUS,SELENE,PROG,HOOK,DAY_S,set ORB_T0(v){ORB_T0=v}};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, Sl = D.SELENE, R = T.R; D.ORB_T0 = 0;
  const r0 = R + 300e3, vT = Math.sqrt(T.mu * (2 / r0 - 2 / (r0 + Sl.a))) * 1.002; let tr = null;
  for (let k = 0; k < 360 && !tr; k++) { const a = k * Math.PI / 180, r = [r0 * Math.cos(a), 0, r0 * Math.sin(a)], v = [vT * Math.sin(a), 0, -vT * Math.cos(a)], L = D.predictFrom({ b: T, r, v, t: 0 });
    if (L[0].endKind === 'enc' && L[1] && L[1].b === Sl) tr = { r, v, L }; }
  const run = open0 => { Object.assign(P, { sats: [], day: 0, decisions: [], active: [], dispatch: [], offers: [], staged: {}, funds: 500, done: Object.fromEntries(['weather', 'loads', 'beeper', 'wxsat', 'lift1', 'lift2'].map(k => [k, { flight: 1, day: 0 }])) }); news.length = 0;   // the far side's req (Q577)
    const M = D.MISSIONS.find(x => x.to === 'Selene' && D.missionOpen(x) && !x.crew), s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: tr.r, v: tr.v });
    D.satRegister(s, { day0: 0, open0: open0(M) }); const q = P.sats.at(-1), cr = D.cruiseNext(q, 0), note = cr.to ? D.cruisePayNote(q, cr.to) : '', ev = D.upcoming().find(x => x.kind === 'cruise'), f0 = P.funds;
    D.advanceTo(tr.L[0].endT / D.DAY_S + 1); return { M, q, cr, note, ev, paid: P.funds - f0, st: P.staged[M.id] || {} }; };
  const a = run(M => [M.id]), b = run(() => []);
  const want = a.M.pay * 0.4, ui = html.includes("cruisePayNote(q,cr.to)");
  check('flow-16: a vessel left on its way to Selene pays its mission\'s two shares on arrival between flights; one whose flight wasn\'t launched for it pays nothing; mission control and the timeline say so',
    a.cr.to === Sl && /pays/.test(a.note) && a.ev && /pays/.test(a.ev.text) && a.q.bodyName === 'Selene' && Math.abs(a.paid - want) < 1e-6 && a.st.bound && a.st.arrive
      && b.paid === 0 && !b.st.arrive && !b.note && ui,
    `${a.M.name}: "${a.note}" · timeline "${a.ev && a.ev.text}" · paid ${a.paid.toFixed(1)}M of ${want.toFixed(1)}M · not launched for it: ${b.paid.toFixed(1)}M · ui ${ui}`);
}

// flow-17. The network's nodes (flow session, QUEUE Q170, N2; NOTES § UI "Network screen plan"): mission control's wall has
// a third page (W cycles track → pads → net) drawing netModel()'s nodes as a schematic: bodies as columns, Tellus first, the
// orbit bands above the surface; a crewed node's supplies and days; the bottleneck on top and its node marked. The screen
// reads netModel() only: netFallback is gone.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const wired = !/netFallback\(/.test(page) && /const netData=\(\)=>netModel\(\);/.test(page) && H.includes('id="mcNet"')
    && /MC_PAGES=\['track','pads','net'\]/.test(page) && /\$\('mcNet'\)\.innerHTML=netNodesHTML\(N\)/.test(page);
  const fn = new Function(page.slice(page.indexOf('const NET_SLOTS'), page.indexOf('// the pads\' calendar:')) + 'return netNodesHTML;')();
  const X = new Function(src + 'return {netModel,newShip,PRESETS,satRegister,TELLUS,PROG,HOOK};')();
  const P = X.PROG, T = X.TELLUS; X.HOOK.news = () => {}; X.HOOK.msg = () => {}; X.HOOK.save = () => {}; P.sats = []; P.day = 0; P.dispatch = [];
  const s = X.newShip(X.PRESETS.Probe), a = T.R + 300e3;
  Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -Math.sqrt(T.mu / a)] }); X.satRegister(s, { day0: 0 });
  const N = X.netModel(), q = P.sats.at(-1), probe = N.nodes.find(n => n.id === `reg:${q.id}`);
  const h0 = fn(N), band = (h, l, m) => h.slice(h.indexOf(`<div class="nl">${l}</div>`), m ? h.indexOf(`<div class="nl">${m}</div>`) : undefined);
  const placed = probe && probe.slot === 'low' && band(h0, 'Low orbit', 'Surface').includes(`<b>${q.name}</b>`)
    && N.nodes.filter(n => n.slot === 'surface').every(n => band(h0, 'Surface').includes(`<b>${n.name}</b>`)) && /No bottleneck/.test(h0);
  const base = { id: 'reg:999', kind: 'base', body: 'Selene', slot: 'surface', name: 'Selene Base 1', stock: { supplies: 400 }, need: { supplies: 40 }, days: 10, paused: false };
  const M = { ...N, nodes: [...N.nodes, base], bottleneck: { text: 'Selene Base 1 has 10 days of supplies left', node: 'reg:999', good: 'supplies' } }, h1 = fn(M);
  const cols = h1.indexOf('<div class="nb">Tellus</div>') > 0 && h1.indexOf('<div class="nb">Tellus</div>') < h1.indexOf('<div class="nb">Selene</div>');
  const bn = /class="nbn bad">Bottleneck: Selene Base 1 has 10 days/.test(h1) && /class="nn bn" data-node="reg:999"/.test(h1) && /supplies 400 kg · eats 40 kg\/d/.test(h1) && /10 days left/.test(h1);
  check('flow-17: mission control\'s third wall page draws netModel()\'s nodes (bodies as columns, orbit bands over the surface), a crewed node\'s supplies and the bottleneck; netFallback is gone',
    wired && placed && cols && bn, `wired ${wired} · placed ${placed} (${N.nodes.length} nodes, probe ${probe && probe.slot}) · columns ${cols} · bottleneck ${bn}`);
}

// flow-18. The title screen and the charter (flow session, QUEUE Q241 R3; NOTES § UI "Plan: real screens"): the page opens
// on a room of its own; a new career fills in the charter (Article 1 whose program, Article 2 how it starts) and signs it
// (Found the program); the desk never shows before that; a career under way shows its charter signed, nothing to click.
// The first-run gate left the Program's folder.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const wired = /ROOMS=new Set\(\['title',/.test(page) && /renderEditor\(\);go\('title'\);/.test(page) && /if\(s==='program'&&needCharter\(\)\)s='title';/.test(page)
    && H.includes('id="ttl"') && /title:\[\{k:\['enter'\]/.test(page) && !/data-start=/.test(page.slice(page.indexOf('function ownershipHTML'), page.indexOf('function contractsHTML')));
  const T = page.slice(page.indexOf('let ttlPick=null'), page.indexOf('function renderTitle'));
  const X = new Function(src + T + 'return {charterHTML,needCharter,chooseStart,START,ARCH,PROG,HOOK,set pick(k){ttlPick=k}};')();
  X.HOOK.save = () => {}; const kinds = Object.keys(X.START), btn = (h, k) => new RegExp(`id="bFound" data-start="${k}"`).test(h);
  const before = X.needCharter(), h0 = X.charterHTML(false);
  const open = before && ['', ...Object.keys(X.ARCH)].every(k => h0.includes(`data-arch="${k}"`)) && kinds.every(k => h0.includes(`data-cstart="${k}"`)) && btn(h0, kinds[0]);
  X.pick = 'company'; const h1 = X.charterHTML(false), picked = btn(h1, 'company') && /class="sig">[^<]*Aerospace</.test(h1);
  X.chooseStart('company'); const h2 = X.charterHTML(true);
  const signed = !X.needCharter() && !h2.includes('<button') && /In force/.test(h2) && /class="opt on"><span class="bx"><\/span><span><b>[^<]*· /.test(h2);
  check('flow-18: the page opens on the title screen; the charter asks whose program and how it starts, then signs it; no desk before; a founded career shows it signed',
    wired && open && picked && signed, `wired ${wired} · open ${open} · picked ${picked} · signed ${signed}`);
}

// flow-19. Map layers (flow session, QUEUE Q261, PLAYTEST #61): each of drawMap's passes belongs to a layer that mapShow
// gates; a layer never touched follows the era (cities before the first orbit, then satellites, debris and the planets);
// one the player set stays set. The target is drawn whatever its layer.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END')), dm = page.slice(page.indexOf('function drawMap('), page.indexOf('// ---- navball'));
  const wired = ['moons', 'links', 'planets', 'cities', 'targets', 'stations', 'names'].every(k => dm.includes(`mapShow('${k}')`)) && dm.includes(`mapShow(q.junk?'debris':'sats')`)
    && /if\(q\.id!==S\.target&&!mapShow\(q\.junk\?'debris':'sats'\)\)continue/.test(dm) && H.includes('id="bLay"') && H.includes('id="mapLay"');
  const L = page.slice(page.indexOf('const MAP_LAYERS'), page.indexOf('function renderMapLay'));
  const X = new Function(src + L + 'return {mapShow,MAP_LAYERS,PROG,set:o=>{mapLaySet=o}};')();
  X.PROG.done = {}; const e1 = X.MAP_LAYERS.map(([k]) => X.mapShow(k));
  const early = X.mapShow('cities') && !X.mapShow('planets') && X.mapShow('sats') && X.mapShow('moons');
  X.PROG.done.beeper = true; const later = !X.mapShow('cities') && X.mapShow('planets') && X.mapShow('debris');
  X.set({ cities: true, sats: false }); const mine = X.mapShow('cities') && !X.mapShow('sats') && X.mapShow('planets');
  check('flow-19: map layers: every drawMap pass is gated; the era picks the defaults (cities before the first orbit, then satellites, debris and planets); a layer you set stays set; the target always shows',
    wired && early && later && mine, `wired ${wired} · early ${early} (${e1.map(Number).join('')}) · after the beeper ${later} · set by you ${mine}`);
}

// flow-20. What the map is centred on (flow session, QUEUE Q262, PLAYTEST #62): the Focus list names the ship, the known
// bodies, our satellites and landers and this flight's other vessels; centring on a satellite puts the camera's centre on
// it; Tab cycles the list; a craft that's gone hands the focus back to the ship. Home (not Backspace: it aborts) returns.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const wired = /const foc=mapFocusPos\(\);/.test(page) && /k==='tab'&&view==='map'\)mapFocusCycle\(1\)/.test(page) && /k==='home'&&view==='map'\)setMapFocus\('ship'\)/.test(page)
    && /\{k:\['home'\],l:'Home'/.test(page) && H.includes('id="mapFocus"') && /cv\.addEventListener\('dblclick'/.test(page);
  const F = page.slice(page.indexOf('let mapFoc=null;'), page.indexOf('function renderMapFocus'));
  let X, err = '';
  try {
    X = new Function(src + 'var cam={focus:0,mDist:1};const knownBody=b=>true,renderMapFocus=()=>{},shipWorld=()=>add(bodyPos(S.body,simT),S.r),tNow=()=>(PROG.day||0)*DAY_S+simT;' + F
      + 'return {mapFocusList,mapFocusKey,mapFocusPos,setMapFocus,mapFocusCycle,newShip,PRESETS,satRegister,TELLUS,BODIES,PROG,HOOK,cam,setS:s=>{S=s},bodyPos,satAt,tNow,add,len,sub};')();
  } catch (e) { err = e.message; }
  let ok = false, info = err;
  if (X) {
    X.HOOK.news = () => {}; X.HOOK.msg = () => {}; X.HOOK.save = () => {}; const P = X.PROG, T = X.TELLUS; P.sats = []; P.day = 0;
    const s = X.newShip(X.PRESETS.Probe), a = T.R + 400e3; Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -Math.sqrt(T.mu / a)], name: 'Probe' });
    X.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
    const me = X.newShip(X.PRESETS.Probe); Object.assign(me, { alive: true, landed: false, body: T, r: [0, 0, a], v: [Math.sqrt(T.mu / a), 0, 0] }); X.setS(me);
    const L = X.mapFocusList(), keys = L.map(f => f.key);
    const listed = keys[0] === 'ship' && X.BODIES.every((b, i) => keys.includes(`b:${i}`)) && keys.includes(`s:${q.id}`);
    X.setMapFocus(`s:${q.id}`); const qp = X.add(X.bodyPos(T, X.tNow()), X.satAt(q, X.tNow())[0]), on = X.len(X.sub(X.mapFocusPos(), qp)) < 1 && X.mapFocusKey() === `s:${q.id}`;
    X.setMapFocus('ship'); X.mapFocusCycle(1); const cyc = X.mapFocusKey() === keys[1] && X.cam.focus === 1;
    X.setMapFocus(`s:${q.id}`); q.junk = true; X.mapFocusPos(); const back = X.mapFocusKey() === 'ship';
    ok = listed && on && cyc && back; info = `listed ${listed} (${keys.join(' ')}) · centred on it ${on} · Tab ${cyc} · gone → ship ${back}`;
  }
  check('flow-20: the map centres on the ship, a body or one of our craft (the Focus list, Tab, double-click, Home); a craft that\'s gone hands it back to the ship',
    wired && ok, `wired ${wired} · ${info}`);
}

// flow-21. Hover terms (flow session, QUEUE Q287; UI.md rule 9): jargon is a word you hover, explained once in TERMS and
// shown by one tooltip every screen shares; every term is used somewhere on screen; one level deep (no markup inside an
// explanation); the HUD's Ap · Pe and Δv, the builder's stage rows, stability and max-q, the rollout's TWR and the
// know-how headings are marked; the builder's "(CoM ahead of CoP, calibers)" sub-line went into its term.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const X = new Function(page.slice(page.indexOf('const TERMS='), page.indexOf('// the tooltip:')) + 'return {TERMS,term};')();
  const keys = Object.keys(X.TERMS), rest = page.replace(page.slice(page.indexOf('const TERMS='), page.indexOf('// the tooltip:')), ''), sas = rest.slice(rest.indexOf('const SASM_TERM='), rest.indexOf('const SASM=')), used = keys.filter(k => rest.includes("term('" + k + "'") || sas.includes(":'" + k + "'"));   // (Q384) the SAS modes carry theirs as data-term
  const flat = keys.every(k => !/[<>]/.test(X.TERMS[k].d) && X.TERMS[k].d.length > 40);
  const mark = /^<span class="term" data-term="dv">Δv<\/span>$/.test(X.term('dv', 'Δv')) && X.term('nope', 'x') === 'x';
  const sites = [/\[`\$\{term\('ap','Ap'\)\} · \$\{term\('pe','Pe'\)\}`/, /\[term\('dv','Δv'\),/, /\$\{term\('stab','Stability'\)\}/, /\$\{term\('maxq','Max-q'\)\}/, /can't lift off: \$\{term\('twr','TWR'\)\}/, /sec\(term\('kh','Know-how'\)/]
    .every(r => r.test(page)) && !/CoM ahead of CoP, calibers/.test(page) && H.includes('id="termTip"');
  check('flow-21: hover terms: one glossary, one tooltip; every term used on screen, none nested; the HUD, builder, rollout and know-how marked; the stability sub-line folded into its term',
    used.length === keys.length && flat && mark && sites, `used ${used.length}/${keys.length} (${keys.filter(k => !used.includes(k)).join(',') || 'all'}) · flat ${flat} · markup ${mark} · sites ${sites}`);
}

// flow-22. The tooltip grows past terms (flow session, QUEUE Q340; PROBES.md § 8, D21, D22's Checks rows). Warnings that
// explain themselves: every amber or red mark in the Assembly's readout goes through whyMark, which carries what's wrong,
// why it matters and the fixes into the one tooltip (#termTip); a mark that's fine stays plain. A fairing with something
// poking out says so. Part cards: every part says what it pairs with, on the palette card and on the craft's hover.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const X = new Function(page.slice(page.indexOf('const TERMS='), page.indexOf('// the tooltip:')) + 'return {whyMark,fixText,TERMS};')();
  const W = { t: 'Too "hot" <b>', d: 'Why it is', fix: ['One fix.', 'RCS thrusters'] }, m = X.whyMark('bad', '9%', W), plain = X.whyMark('ok', '9%', W);
  const mk = plain === '<b class="ok">9%</b>' && X.whyMark('warn', 'x', null) === '<b class="warn">x</b>' && m.startsWith('<b class="bad term" data-wt="Too &quot;hot&quot; &lt;b&gt;"')
    && m.includes('data-wf="one fix; or RCS thrusters."') && X.fixText('Fix it.') === 'fix it.' && !!X.TERMS.trim;
  const ed = page.slice(page.indexOf('function trimHTML'), page.indexOf('function renderSites')), n = ed.split('whyMark(').length - 1;
  const old = ['<b class="${cl}">', '<b class="${c(ok', 'class="${tw}"', '<b class="${cc(', '<b class="${lc(', '<div class="warn">No reaction', 'Cost <b class="${ok?'].filter(x => ed.includes(x));
  const F = new Function('whyMark', page.slice(page.indexOf('function fitHTML'), page.indexOf('function standHTML')) + 'return fitHTML;')(X.whyMark);
  const f = { on: true, d: { kind: 'fair', r: 0.6, name: 'Payload fairing' }, profF: [[0.6, 0], [0.6, 0.3], [0.6, 2.3]], y0: 10, h: 0.3, pos: [0, 10, 0] };
  const inside = { on: true, d: { kind: 'sci', r: 0.3, name: 'Instruments' }, y0: 10.4, h: 0.5, pos: [0, 10.4, 0], inFair: f }, out = { ...inside, inFair: null, d: { kind: 'ant', r: 0.1, name: 'Boom antenna' }, dep: true };
  const fit0 = F({ parts: [f, inside] }), fit1 = F({ parts: [f, inside, out] });
  const fit = fit0 === '' && fit1.includes('1 part outside the shell') && fit1.includes('Boom antenna pokes out of the fairing') && fit1.includes('fold it for launch');
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const B = new Function(bsrc.slice(bsrc.indexOf('const PART_INFO='), bsrc.indexOf('function partSpecs')) + 'return {partPairs,partInfo};')();
  const parts = Object.values(api.PARTS), noPair = parts.filter(d => !B.partPairs(d)).map(d => d.key), bare = parts.filter(d => B.partPairs(d).includes('<')).map(d => d.key);
  const shown = bsrc.includes('Pairs with</span> ${partPairs(d)}') && bsrc.includes('Pairs with</span> ${partPairs(pdef(n.k))}')   /* pdef: a payload block (vehicle, Q416) has no PARTS entry */;
  check('flow-22: warnings explain themselves (what, why, the fixes, one tooltip; fine marks stay plain); a fairing with a part poking out says so; every part says what it pairs with, on its card and on the craft',
    mk && n >= 14 && !old.length && fit && !noPair.length && !bare.length && shown,
    `whyMark ${mk} · ${n} marks, old ${old.join(' ') || 'none'} · fit ${fit} · pairs missing ${noPair.join(',') || 'none'} · markup ${bare.join(',') || 'none'} · shown ${shown}`);
}

// flow-23. Losses explained (flow session, QUEUE Q293; REVIEW-2026-10-11 § 3 gap 1): a flight keeps the failures on its
// way (debFail: a joint that broke, a part that burned up, an engine that didn't light) with the time and the height; a
// loss's Debrief shows that chain, the end, and what would help; a flight that got home lists them as incidents. The
// money between liftoff and the settling is named line by line (budget day, running the program, debt repaid, ...) from
// a ledger (PROG.led), not lumped as "days passing", and still adds up to what the program gained or lost.
{
  const P = api.PROG; api.HOOK.news = () => {}; const P0 = JSON.stringify(P);   // (put back at the end: a started program turns know-how on for later sections)
  Object.assign(P, { done: {}, cert: {}, atm: {}, streak: 0, flights: 3, funds: 200, bailouts: 0, offers: [], active: [], back: [], cdone: 0, stand: {}, recs: {}, cycle: 0, own: null, decisions: [], kh: { sparrow: { use: 1, reg: {} } }, log: {}, day: 95 });   // (Q580) a Sparrow we know: it lights whatever the career's dice, the failures here are written by hand
  // a loss: a joint breaks at 9 s, then the nose hits the ground
  api.t = 0; let s = api.newShip(api.PRESETS.Sounding); api.S = s; s.throttle = 1; api.stage(s); let n = 0;
  while (s.alive && api.t < 9 && n++ < 200000) api.advPhys(s);
  api.debFail(s, 'structure', 'structural failure: Sparrow / Tank 1 broke in bending, at 131% of its strength');
  s.alive = false; s.lossWhy = 'destroyed: the nose hit Tellus at 80 m/s';
  const L = api.flightLeave(s), D = L && L.debrief, ch = D && D.loss;
  const lost = !!ch && ch.chain.length === 1 && ch.chain[0].k === 'structure' && ch.chain[0].met > 8 && ch.chain[0].h > 100 && ch.end.why.includes('the nose hit') && ch.help.includes('joint') && D.outcome.k === 'lost';
  // a flight that lands, with an engine that failed to light on the way; 120 days pass before it settles, over a budget day, with a debt (running the program costs
  // nothing today, OVERHEAD = 0: a zero line is left out)
  api.own().debt = 4; api.t = 0; s = api.newShip(api.PRESETS.Sounding); api.S = s; s.throttle = 1; api.stage(s); let armed = false; n = 0;
  api.debFail(s, 'ignite', 'the Sparrow failed to light (know-how 10%)');
  while (s.alive && !(s.rec.launched && s.landed) && n++ < 200000) { if (!armed && s.rec.launched && dot(s.v, norm(s.r)) < 0) { api.stage(s); armed = true; } api.advPhys(s); }
  s.rec.fails = s.rec.fails || []; if (!s.rec.fails.length) s.rec.fails.push({ k: 'ignite', why: 'the Sparrow failed to light (know-how 10%)', met: 0, h: 0 });
  api.income(10); api.advanceDays(120);
  const L2 = api.flightLeave(s), E = L2 && L2.debrief, M = E ? E.money : [], row = l => M.find(m => m.l.startsWith(l)), sum = M.reduce((a, m) => a + m.v, 0);
  const named = E && !M.some(m => /days passing/.test(m.l)) && row('Budget day') && row('Budget day').v > 0 && !row('Running the program') && row('Debt repaid') && row('Debt repaid').v < 0
    && Math.abs(sum - E.net) < 1e-6 && !row('Other');
  const inc = E && !E.loss && E.incidents.some(t => t.startsWith('The Sparrow failed to light'));
  const helps = ['structure', 'heat', 'ignite'].every(k => api.debHelp(k, '').length > 20) && api.debHelp(null, 'toppled over on Selene').includes('legs') && api.debHelp(null, 'sank: it filled').includes('land');
  check('flow-23: losses explained: the failures on the way, the end and what helps; a landed flight lists them as incidents; the money between liftoff and settling named line by line, adding up',
    lost && named && inc && helps, `chain ${ch ? ch.chain.map(f => `${f.k} T+${f.met.toFixed(0)}s ${(f.h / 1000).toFixed(1)} km`).join(', ') + ' → ' + ch.end.why + ' · help: ' + ch.help.slice(0, 40) : 'none'} · money ${M.map(m => `${m.l} ${m.v.toFixed(1)}`).join(' · ')} = ${E && E.net.toFixed(1)} · incident ${inc} · helps ${helps}`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(P0));
}

// flow-24. The dark cockpit (flow session, QUEUE Q286 slice 1; UI.md § 3 Flight row, D16): the phase (the climb, a burn, a
// landing, or quiet) holds the news and folds every card that isn't the phase's unless pinned; the lamps (Q477, once one
// MASTER CAUTION line) light what needs action (heat from 80 %, red from 90 %; a joint from 80 % of its rating, red over it;
// the impact point over a town, red); hold modes the vessel can't fly
// aren't shown (SAS's title says when they come); Ap · Pe isn't shown landed and reads "under the surface" below it.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function cpPhase'), page.indexOf('let mcAck'));
  const mk = (S, low) => new Function('mode', 'S', 'ascentOn', 'certOf', 'dot', 'turnFlat', "const TELLUS={},linkOf=()=>({ok:true}),spentStage=()=>null,dryKey='';" + src + 'return {cpPhase, lampsNow, CP_CARDS};')('flight', S, () => low, () => 1, (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], () => null);   // (Q483's flat warning: flow-41)
  const ship = o => ({ alive: true, landed: false, rec: { launched: true }, thrust: 0, v: [0, 0, 1], r: [0, 0, 7e6], ...o });
  const ph = [mk(ship({ rec: { launched: false } }), true), mk(ship({ thrust: 1e5 }), true), mk(ship({ thrust: 1e5 }), false), mk(ship({}), false), mk(ship({ v: [0, 0, -50] }), true), mk(ship({ landed: true }), true)].map(x => x.cpPhase());
  const phases = JSON.stringify(ph) === JSON.stringify([null, 'ascent', 'burn', null, 'landing', null]);
  const lamp = o => mk(ship(o), false).lampsNow(), say = L => Object.entries(L).map(([k, x]) => `${k} ${x.lv}: ${x.row.fix}`).join(' / ');
  const hot = lamp({ hot: { T: 950, d: { Tmax: 1000, name: 'Nose cone' } } }), warm = lamp({ hot: { T: 850, d: { Tmax: 1000, name: 'Nose cone' } } }), cool = lamp({ hot: { T: 500, d: { Tmax: 1000, name: 'Nose cone' } } });
  const jt = { on: true, sk1: 'a', sk2: 'b', d: { name: 'Kestrel booster' }, parent: { d: { name: 'Tank 8' } } }, load = lamp({ maxLoadP: jt, maxLoad: 1.2 }), near = lamp({ maxLoadP: jt, maxLoad: 0.85 });
  const range = lamp({ rangeWarn: { city: { name: 'Kaos Beach' } } });
  const caut = hot.Heat && hot.Heat.lv === 'red' && hot.Heat.row.fix.startsWith('Nose cone is hottest') && warm.Heat.lv === 'amber' && !Object.keys(cool).length
    && load.Structure.lv === 'red' && load.Structure.row.v === '120' && load.Structure.row.fix === 'At the kestrel joint: throttle down' && near.Structure.lv === 'amber'
    && range.Path.lv === 'red' && range.Path.row.fix.includes('Kaos Beach');
  const wired = page.includes("cpPhase()&&!CP_CARDS.includes(c.id)") && page.includes("if(typeof cockpit==='function')cockpit();") && H.includes('#news.held{display:none}')
    && page.indexOf('function cpPhase') > page.indexOf('const HUD_CARDS');   // (loaded after hud.js: the page source inlines the scripts in order)
  const sas = page.slice(page.indexOf('function renderSAS'), page.indexOf('function renderStages')), modes = !sas.includes('b.disabled=true') && sas.includes('continue}') && sas.includes('Not yet: ');
  const hud = page.slice(page.indexOf('function updateHUD'), page.indexOf('let rangeWarned')), apPe = hud.includes("...(S.landed?[]:[[`${term('ap','Ap')}") && hud.includes('under the surface');
  check('flow-24: the dark cockpit: the phase (climb, burn, landing, quiet) holds the news and the off-phase cards; the lamps light what needs action, amber or red; unflyable hold modes hidden; Ap · Pe not landed, no underground number',
    phases && caut && wired && modes && apPe, `phases ${JSON.stringify(ph)} · lamps ${[hot, warm, load, near, range].map(say).join(' | ')} · wired ${wired} · modes ${modes} · Ap/Pe ${apPe}`);
}

// flow-25. The declutter, the Program and the map (flow session, QUEUE Q286 slice 2; UI.md § 3 Program and Map rows):
// an offer is one line (name, pay, days left, Take and Pass, ⚠ for a sanction risk) and opens to its full text; an epoch
// beyond the next, all locked, is one line with a count; no empty photo frame on the wall; the name is a letterhead; a
// planet's map label gives the trip in days (half a transfer orbit), not its distance in TU.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const ct = page.slice(page.indexOf('function contractsHTML'), page.indexOf('function contractsHTML') + 4000);
  const offers = ct.includes('<details class="ms of"><summary><b${tip(c)}>${cTitle(c)}</b>') && ct.includes('title="${c.why}"') && ct.includes('data-acc="${c.id}"') && ct.includes('data-dec="${c.id}"');
  const rp = page.slice(page.indexOf('function renderProgram'), page.indexOf('function renderProgram') + 2500), epochs = rp.includes('!fin&&!live(C)&&ci>cNow') && rp.includes('mission${Ms.length>1?');   // (Q576) by chapter now
  const wall = page.slice(page.indexOf('function deskWall'), page.indexOf('function deskWall') + 400), frame = wall.includes('if(ph)h+=deskPhotoCard(ph)') && !wall.includes('no flights yet');
  const lh = H.includes("#deskLH .org .n{font:22px/1");
  const line = page.slice(page.indexOf('const xferDays='), page.indexOf('\n', page.indexOf('const xferDays=')));
  const xd = new Function('SYSTEM_BODIES', 'YEAR_D', line + 'return xferDays;')(api.SYSTEM_BODIES || [{ name: 'Enyo', a: 1.52 }, { name: 'Hyperion', a: 5.2 }], 365.25);
  const days = xd('Enyo') === '~260 days there' && xd('Hyperion') === '~1000 days there' && !page.includes('.toFixed(2)} TU`');
  check('flow-25: the Program and the map decluttered: offers one line each (the rest on a click), far epochs a count, no empty photo frame, a letterhead; planets labelled with the trip in days',
    offers && epochs && frame && lh && days, `offers ${offers} · epochs ${epochs} · frame ${frame} · letterhead ${lh} · days ${xd('Enyo')}, ${xd('Hyperion')}, no TU ${!page.includes('.toFixed(2)} TU`')}`);
}

// flow-26. One tooltip (flow session, QUEUE Q391; UI.md rule 9): the builder's part card (beside the parts list) and the
// hover over a part on the craft (at the pointer) show in #termTip, like the terms and the self-explaining warnings; each
// use names itself, so moving off one never closes another's; it stays inside the window. The Rollout's warnings and
// stops explain themselves (whyMark), and so does the part panel's joint chip.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function tipShow'), page.indexOf("document.addEventListener('mouseover'", page.indexOf('function tipShow')));
  const el = { dataset: {}, style: {}, innerHTML: '', offsetWidth: 270, offsetHeight: 300, cls: new Set(['hidden']) };
  el.classList = { toggle: (c, on) => on ? el.cls.add(c) : el.cls.delete(c), remove: c => el.cls.delete(c), add: c => el.cls.add(c), contains: c => el.cls.has(c) };
  const T = new Function('$', 'innerWidth', 'innerHeight', src + 'return {tipShow, tipHide};')(() => el, 1280, 800);
  T.tipShow('card', '<b>Card</b>', { r: { left: 10, right: 200, top: 700, bottom: 720 }, side: true });
  const side = el.style.left === '210px' && el.style.top === '494px' && el.dataset.own === 'card' && el.cls.has('card') && !el.cls.has('hidden');
  T.tipHide('term'); const kept = !el.cls.has('hidden'); T.tipHide('card'); const gone = el.cls.has('hidden');
  T.tipShow('craft', 'x', { x: 1200, y: 100 }); const ptr = el.style.left === '916px' && el.style.top === '114px';
  T.tipShow('term', 't', { r: { left: 1250, right: 1270, top: 780, bottom: 795 } }); const term = el.style.left === '1004px' && el.style.top === '474px' && !el.cls.has('card');
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const one = !bsrc.includes("'partcard'") && !bsrc.includes("'bldtip'") && bsrc.includes("tipShow('card',partCardHTML(k)") && bsrc.includes("tipShow('craft',html,") && bsrc.includes("wt:`The joint ${w.p.d.name}");
  const ro = page.slice(page.indexOf('function rollChecks'), page.indexOf('function renderRollout')), nW = ro.split(',{t:').length - 1 + ro.split('{...tw,t:').length - 1;
  const roll = nW >= 10 && page.includes("whyMark(k,fold(x),W,'span')");
  check('flow-26: one tooltip: part cards and the craft hover in #termTip, each use keeps its own, inside the window; the Rollout\'s checks and the joint chip explain themselves',
    side && kept && gone && ptr && term && one && roll, `beside ${side} (${el.style.left},${el.style.top}) · owners ${kept}/${gone} · pointer ${ptr} · term ${term} · builder ${one} · rollout ${nW} explained, ${roll}`);
}

// flow-27. How folded parts deploy (flow session, QUEUE Q400's remainder, PLAYTEST #97; the buttons are vehicle's v1.184
// and v1.188): the part panel and the part card say how each deploys (the key and the flight-bar button); the first time
// a craft with folded parts is out of the thick air and nothing critical is happening, one hint says so (once per browser).
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('const DEP_HINT_KEY'), page.indexOf('function depHint()'));
  const store = { k: null }, LS = { getItem: () => store.k, setItem: (k, v) => { store.k = v } };
  const mk = (S, ph = null, seen = null) => { store.k = seen; return new Function('mode', 'S', 'cpPhase', 'unfolds', 'len', 'localStorage', src + 'return depHintDue();')('flight', S, () => ph, d => !!(d.wing || d.fold), v => Math.hypot(...v), LS) };
  const body = { R: 6e6, atm: 1e5 }, wing = { on: true, d: { wing: true }, dep: false }, ship = o => ({ alive: true, landed: false, rec: { launched: true }, body, r: [0, 0, 6.3e6], parts: [wing], ...o });
  const space = mk(ship()), air = mk(ship({ r: [0, 0, 6.05e6] })), busy = mk(ship(), 'burn'), out = mk(ship({ parts: [{ ...wing, dep: true }] })), seen = mk(ship(), null, '1'),
    bay = mk(ship({ parts: [{ on: true, d: { kind: 'bay' }, open: false }] }));
  const F = { fj: false }, shut = mk(ship({ parts: [{ ...wing, inFair: F }] })); F.fj = true; const dropped = mk(ship({ parts: [{ ...wing, inFair: F }] }));   // inside a fairing: not yet; once it's dropped: yes
  const hint = space && space.id === 'bWings' && space.t.includes('P unfolds') && !air && !busy && !out && !seen && bay && bay.id === 'bBay' && !shut && dropped && dropped.id === 'bWings';
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const told = bsrc.includes('In flight: ${DEP_HOW[w]}.') && bsrc.includes("L.push(['deploys',DEP_HOW[w].split(':')[0]])") && ['leg:', 'wing:', 'bay:'].every(k => bsrc.slice(bsrc.indexOf('const DEP_HOW='), bsrc.indexOf('const DEP_HOW=') + 500).includes(k));
  check('flow-27: folded parts say how they deploy (the part panel and its card); one first-time hint once out of the air, quiet, folded, not seen before',
    hint && told, `space ${space && space.id} · air ${!!air} · busy ${!!busy} · out ${!!out} · seen ${!!seen} · bay ${bay && bay.id} · told ${told}`);
}

// flow-28. The camera looks straight down (flow session, QUEUE Q405, PLAYTEST #101): the pitch reaches ±90° in flight and
// in the Assembly; the view's right-hand vector comes from the yaw, so it is the same as before at any other angle and
// still defined (no flip, no spin) at the pole; T in the Assembly toggles a top view, kept through a reframe.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const i = page.indexOf('const hz='), line = page.slice(i, page.indexOf('\n', i));
  const { cross, norm, add, mul, dot, sub, len } = api;
  const f = { n: [1, 0, 0], e: [0, 0, 1], up: [0, 1, 0] };
  const basis = (yaw, pitch) => { const cam = { yaw, pitch }, cp = Math.cos(pitch), sp = Math.sin(pitch), off = add(add(mul(f.n, -cp * Math.cos(yaw)), mul(f.e, cp * Math.sin(yaw))), mul(f.up, sp));
    const Fw = norm(mul(off, -1)), r = new Function('f', 'cam', 'cross', 'norm', 'add', 'mul', 'dot', 'sub', line + ';return rgt;')(f, cam, cross, norm, add, mul, dot, sub)(Fw);
    return { Fw, R: r, U: cross(r, Fw), old: len(cross(Fw, f.up)) > 1e-9 ? norm(cross(Fw, f.up)) : null } };
  const same = [[0.35, 0.12], [2, -0.8], [-1, 1.2]].every(([y, p]) => { const b = basis(y, p); return len(sub(b.R, b.old)) < 1e-9 });
  const top = basis(0.35, Math.PI / 2), ortho = Math.abs(len(top.R) - 1) < 1e-9 && Math.abs(dot(top.R, top.Fw)) < 1e-9 && Math.abs(len(top.U) - 1) < 1e-9;
  const near = basis(0.35, Math.PI / 2 - 1e-4), cont = len(sub(near.R, top.R)) < 1e-3 && len(sub(near.U, top.U)) < 1e-3;   // no flip at the pole
  const clamp = page.includes('cam.pitch=clamp(cam.pitch+dy*.005,-Math.PI/2,Math.PI/2)');
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const tkey = bsrc.includes("else if(k==='t'){topView()") && bsrc.includes("action('Top view · T'") && bsrc.includes('cam.pitch=topPrev?Math.PI/2:-0.05');
  check('flow-28: the camera looks straight down: the same view at other angles, an orthonormal basis with no flip at the pole, the pitch to ±90°, T for a top view in the Assembly',
    same && ortho && cont && clamp && tkey, `same ${same} · orthonormal at the pole ${ortho} · continuous ${cont} · clamp ${clamp} · T ${tkey}`);
}

// flow-29. Heat and load you notice (flow session, QUEUE Q271, PLAYTEST #71; W36's default): the hottest part against its
// limit and the most loaded joint against its certified rating (hlFracs). Since Q477 (D51, D55) they are the HEAT and
// STRUCTURE lamps on the main bezel's strip and the Structure gauge on the Ascent card, the master first; the master blinks
// on a new lamp until it is pressed.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function hlFracs'), page.indexOf('const LAMPS='));
  const X = S => new Function('mode', 'S', 'certOf', src + 'return {hlFracs};')('flight', S, () => 2);
  const S = { alive: true, hot: { T: 700, d: { Tmax: 1000, name: 'Nose cone' } }, maxLoadP: { on: true, sk1: 'a', sk2: 'b', d: { name: 'Kestrel' }, parent: { d: { name: 'Tank 8' } } }, maxLoad: 1.9 };
  const f = X(S).hlFracs(), none = X({ alive: true }).hlFracs();
  const fr = Math.abs(f.heat - 0.7) < 1e-9 && Math.abs(f.load - 0.95) < 1e-9 && f.hp === 'Nose cone' && f.lp === 'Kestrel / Tank 8' && f.lj === 'kestrel joint' && none.heat === 0 && none.load === 0;
  const wired = H.includes('<div class="strip" id="lamps"></div>') && page.includes("const LAMPS=['Heat','Structure','Path','Link','Power','Fuel'];") && page.includes('circHint();dryHint();missionWatch();')
    && H.includes('.lamp.master.new{animation:mcblink') && page.includes("${key&&key!==mcAck?' new':''}") && page.includes("rows.push({l:'Structure',v:(F.load*100).toFixed(0),u:'%',g:Math.min(1,F.load),t:.8})")
    && !H.includes('id="hlg"') && !page.includes("$('mcau')");
  check('flow-29: heat and load you notice: the hottest part against its limit, the most loaded joint against its rating; the HEAT and STRUCTURE lamps and the Ascent card\'s gauge (Q477); the master blinks on a new lamp',
    fr && wired, `fracs ${fr} (${f.heat.toFixed(2)}, ${f.load.toFixed(2)}, ${f.lj}) · wired ${wired}`);
}

// flow-30. The model's scale in the Assembly strip (flow session, QUEUE Q277): "model 1:48 · 14.5 m" beside the program's
// line, a hover term saying what the scale means; the same kit scale the desk's title block prints.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function modelScaleHTML'), page.indexOf('function deskFrame'));
  const X = (S, fx = true) => new Function('DESK_FX', 'mode', 'S', 'deskFoot', 'deskScaleFor', 'term', src + 'return modelScaleHTML();')
    (fx, 'editor', S, () => S.yBot, h => [20, 24, 32, 48, 72, 96, 144, 200, 288, 400, 500].find(n => h / n <= 0.45) || 500, (k, t) => `<span data-term="${k}">${t}</span>`);
  const orb = X({ alive: true, len: 14.5, yBot: 0 }), big = X({ alive: true, len: 120, yBot: 0 });
  const txt = orb.includes('model 1:48</span> · 14.5 m') && big.includes('model 1:288') && orb.includes('data-term="scale"');
  const off = X({ alive: true, len: 14.5, yBot: 0 }, false) === '' && X({ alive: false, len: 14.5, yBot: 0 }) === '';
  const wired = H.includes("typeof modelScaleHTML==='function'?modelScaleHTML():''") && H.includes("scale:{t:") && H.includes("term('scale',");
  check('flow-30: the Assembly strip names the model\'s scale (model 1:48 · 14.5 m; 1:288 for a 120 m rocket) with a hover term; nothing without the desk',
    txt && off && wired, `text ${txt} (${orb.replace(/<[^>]+>/g, '')}) · off ${off} · wired ${wired}`);
}

// flow-31. More hover terms and a tap on touch (flow session, QUEUE Q384, from Q287): SOI, prograde, retrograde,
// normal, radial, inclination, the ground's free speed (Isp is a gloss on the part card, which is a tooltip itself); marked on the SAS modes, the readout's escape, the site
// picker; a tap shows a term on touch (again or elsewhere closes it; a button keeps its tap).
{
  const H = html.replace(/\r\n/g, '\n');
  const tsrc = readFileSync(new URL('./app/terms.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const T = new Function(tsrc.slice(tsrc.indexOf('const TERMS='), tsrc.indexOf('const term=')) + 'return TERMS;')();
  const keys = ['soi', 'pro', 'retro', 'nrm', 'rad', 'inc', 'spin'], have = keys.every(k => T[k] && T[k].t && T[k].d.length > 60 && !T[k].d.includes('<'));
  const marked = H.includes("SASM_TERM={pro:'pro',retro:'retro',normal:'nrm',anti:'nrm',radout:'rad',radin:'rad'}") && H.includes('b.dataset.term=SASM_TERM[k]')
    && H.includes("sit=term('soi','escaping')") && H.includes(":term('soi','escape')}") && H.includes("${term('inc','lowest inclination')}") && H.includes("${term('spin','free')}");
  const tap = tsrc.includes("document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;") && tsrc.includes("el===tipTap.el||el.closest('button')") && tsrc.includes('performance.now()-tipTap.t<900') && tsrc.includes('function termTipHTML(el)');
  const gloss = readFileSync(new URL('./builder.js', import.meta.url), 'utf8').includes('(higher: more Δv from a tank)') && !T.isp;   // the part card is the tooltip itself: Isp glossed there, not a term
  check('flow-31: more hover terms (SOI, prograde, retrograde, normal, radial, inclination, free speed; Isp glossed on the part card) on the SAS modes, the readout and the site picker; a tap shows a term on touch',
    have && marked && tap && gloss, `terms ${have} · marked ${marked} · tap ${tap} · Isp gloss ${gloss}`);
}

// flow-32. A routine with nothing up keeps its controls (flow session, QUEUE Q415, PLAYTEST #105; test bench's `m2`):
// a route's controls were only the Fleet line under one of its satellites, so once they all came down there was no
// *Order a run* or *End* left. Now such a route has its own line under "Routines with nothing up"; one with a satellite
// up stays on that satellite's line only.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function routesBareHTML'), page.indexOf('function gsHTML'));
  const routes = [{ id: 7, name: 'Beepers at 300 km, 0°' }, { id: 8, name: 'Beepers at 900 km, 60°' }];
  const X = L => new Function('PROG', 'routeCtl', src + 'return routesBareHTML;')({ routes }, r => ` · routine ${r.id} <button data-rorder="${r.id}">Order a run</button> <button data-rdrop="${r.id}">End</button>`)(L);
  const bare = X([]), one = X([{ route: 7 }, { route: undefined }]), none = new Function('PROG', 'routeCtl', src + 'return routesBareHTML;')({}, () => '')([]);
  const ok0 = bare.includes('Routines with nothing up') && /data-route-line="7"[^]*data-rorder="7"[^]*data-route-line="8"[^]*data-rdrop="8"/.test(bare);
  const ok1 = !one.includes('data-route-line="7"') && one.includes('data-route-line="8"') && none === '';
  // the satellite's own line still goes through routeCtl (same controls), and the Fleet tab adds the bare routes
  const P = api.PROG, saved = JSON.stringify(P); api.HOOK.save = () => {}; P.dispatch = []; P.routes = [{ id: 7, name: 'x', keep: 1, auto: false, paused: false, runs: 1, clean: 0 }]; P.sats = [];
  const line = api.routeLine({ id: 901, route: 7 });
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
  const ok2 = /routine: 0 of 1 up/.test(line) && line.includes('data-rorder="7"') && line.includes('data-rdrop="7"') && H.includes("${routeLine(q)}</div>`}).join('')+routesBareHTML(L)}") && H.includes('function routeCtl(r){') && H.includes("Rovers in the field|Routines)/.test(h)?'fleet'");   // its heading sorts into the Fleet tab, not More
  check('flow-32: a routine whose satellites have all come down keeps a Fleet line with Order a run and End; with one up, only its satellite\'s line carries them',
    ok0 && ok1 && ok2, `nothing up ${ok0} (${bare.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}) · one up ${ok1} · wired ${ok2}`);
}

// flow-33. Range safety and the site's own town (flow session, QUEUE Q444, PLAYTEST #116): Dunnzar Cape's support town
// Kaos Beach is 15 km off, inside its own 15 km "near" margin of the pad, so a climb's first impact points alarmed on every
// Cape launch. From its own site a town counts only when the impact is over it; any other town keeps its margin.
{
  const T = api.TELLUS, D = Math.PI / 180, pads = api.SITES.filter(t => t.kind === 'pad' && api.CITIES.some(c => c.town === t.id));
  const own = t => api.CITIES.find(c => c.town === t.id), cape = pads.find(t => own(t).km <= 18) || pads[0], k = own(cape);
  const was = api.dropVerdict(T, cape.u).kind;   // the old reading at the pad
  const quiet = pads.filter(t => ['city', 'near'].includes(api.rangeVerdict(t, T, t.u).kind)).map(t => t.name);
  const over = api.rangeVerdict(cape, T, k.u).kind;   // right over the town: still a city
  const other = pads.find(t => t !== cape), nearOther = api.alongAz(own(other).u, 0, (own(other).rad + 5e3) / T.R);
  const elsewhere = api.rangeVerdict(cape, T, nearOther).kind;   // another site's town keeps its margin
  const wired = html.includes('.map(x=>rangeVerdict(S.site,TELLUS,x.pf))');
  check('flow-33: range safety: no pad reads as near its own support town (Kaos Beach was, 15 km from Dunnzar Cape); an impact over the town still alarms; other towns keep their 15 km margin',
    !quiet.length && over === 'city' && elsewhere === 'near' && wired,
    `${cape.name} → ${k.name} ${k.km} km: was "${was}" at the pad · pads near their own town now: ${quiet.join(', ') || 'none'} · over it: ${over} · near ${own(other).name}: ${elsewhere} · wired ${wired}`);
}

// flow-34. Teach the gravity turn (flow session, QUEUE Q434, PLAYTEST #109: "the rocket mostly goes straight up"). The
// standard ascent (vertical to 286 m, flat by 54 km on Tellus) is one function now, ascentPitch, and the navball draws it:
// turnGuide is where the nose should be while the climb is in the air, until the apoapsis is out of it. Flown on that profile
// the marker sits on the nose; flown straight up it stays east of it; a first-flight hint says how to turn.
{
  const T = api.TELLUS, AS = T.atm / 7e4, D = 180 / Math.PI;
  const same = [0, 100, 286, 1000, 5000, 20000, 40000, 54000, 80000].every(h => Math.abs(api.ascentPitch(T, h) - 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6))) < 1e-9);
  const ends = api.ascentPitch(T, 0) === 90 && api.ascentPitch(T, 38000 * AS) === 0;
  const point = (s, p) => { const f = api.localFrame(s.r), r = p / D, Y = norm(add(mul(f.e, Math.cos(r)), mul(f.up, Math.sin(r)))), X = norm(cross(Y, f.n)); s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; };
  const run = (prof) => { api.t = 0; const s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
    let off = 0, first = null, gone = null, n = 0, pre = null;
    while (s.alive && n++ < 60000) { const h = len(s.r) - T.R; point(s, prof(h)); let g = api.turnGuide(s);
      if (g && g.ph !== 'climb') g = null;   // flow-37 tests the coast and the burn
      if (g && h > 300) { first = first || { h, p: g.p }; if (s.mach < 2.5) off = Math.max(off, Math.acos(Math.min(1, dot(g.u, api.qrot(s.q, [0, 1, 0])))) * D); pre = g; }   // past Mach 2.5 the ◇ leans toward prograde (Q482, flow-39)
      if (!g && first && dot(s.v, s.r) > 0 && !gone) { gone = { h, ap: elements(s.r, s.v, T.mu).ap - T.R }; break; }
      if (!s.landed && dot(s.v, s.r) < 0) break;
      if (s.evIdx < s.events.length && api.activeEngines(s).length === 0) api.stage(s);
      api.advPhys(s); }
    return { off, first, gone, last: pre }; };
  const prof = run(h => api.ascentPitch(T, h)), up = run(() => 90);
  const onNose = prof.off < 2 && prof.gone && prof.gone.ap > T.atm && prof.gone.h > 38000 * AS;   // level past 54 km until the apoapsis is out
  const east = up.last && up.last.nose > 89 && up.last.p < 85 &&   // (Q482: at speed the ◇ leans only q·α allows off a vertical climb; was < 60)
    (f => { const hz = sub(up.last.u, mul(f.up, dot(up.last.u, f.up))); return dot(norm(hz), f.e) > 0.9; })(api.localFrame(api.S.r));   // its heading is east
  const wired = html.includes('turnGuide(S):null') && html.includes('function turnHint(){') && html.includes('depHint();turnHint();') && html.includes("localStorage.getItem(TURN_HINT_KEY)");
  check('flow-34: the gravity turn: one standard profile (ascentPitch), its marker on the navball sits on the nose when flown and east of it when flown straight up, gone once the apoapsis is out of the air; a first-flight hint',
    same && ends && onNose && east && wired,
    `profile ${same && ends} · flown: marker ≤ ${prof.off.toFixed(2)}° off the nose, gone at ${prof.gone ? `${(prof.gone.h / 1e3).toFixed(1)} km (Ap ${(prof.gone.ap / 1e3).toFixed(0)} km)` : 'never'} · straight up: last marker ${up.last ? `${up.last.p.toFixed(0)}° vs nose ${up.last.nose.toFixed(0)}°` : 'none'} · wired ${wired}`);
}

// flow-35. The navball's surface→orbit blend (flow session, QUEUE Q435, PLAYTEST #110: "like it's switching its frame of
// reference"). speedRef switched from the ground's speed to the orbit's at 50 km, and prograde (and a SAS holding it) jumped
// by the ground's spin. Now it blends through 40–60 km, so the marker slides; a click on the label holds either frame, and
// the tape carries that choice with the controls.
{
  const T = api.TELLUS, D = 180 / Math.PI, s = api.newShip(api.PRESETS.Orbiter); api.S = s; api.t = 0;
  const up = [Math.cos(0.3), 0, Math.sin(0.3)], east = norm(cross([0, 1, 0], up));
  const at = h => { s.landed = false; s.r = mul(up, T.R + h); s.v = add(mul(up, 900), mul(east, 1400)); return api.speedRef(s); };
  const ang = (a, b) => Math.acos(Math.min(1, dot(norm(a), norm(b)))) * D;
  let step = 0, prev = at(39000).v, mono = true, w0 = 0;
  for (let h = 39100; h <= 61000; h += 100) { const r = at(h); step = Math.max(step, ang(prev, r.v)); prev = r.v; if (r.w < w0 - 1e-12) mono = false; w0 = r.w; }
  const old = ang(sub(s.v, api.surfVel(T, s.r)), s.v);   // what the switch jumped by at 50 km, this climb
  const ends = at(39000).w === 0 && at(30000).srf && at(61000).w === 1 && !at(61000).srf && Math.abs(at(50000).w - 0.5) < 1e-6;
  s.sas = true; s.sasMode = 'pro'; at(50000); const sasOK = ang(api.sasTarget(s), api.speedRef(s).v) < 1e-6;
  s.navRef = 'srf'; const hs = at(80000), hsOK = ang(hs.v, sub(s.v, api.surfVel(T, s.r))) < 1e-9 && hs.srf;
  s.navRef = 'orb'; const ho = at(10000), hoOK = ang(ho.v, s.v) < 1e-9 && !ho.srf;
  const c = api.controls(s); s.navRef = null; api.setControls(s, c); const back = s.navRef === 'orb';
  s.navRef = null; const c0 = api.controls(s), plain = !('ref' in c0); s.navRef = 'srf'; api.setControls(s, c0); const cleared = s.navRef === null;
  const tapeV = /procStep,speedRef,sasTarget,velFrame[,\]]/.test(html);   // Q544 appends sasNearGround
  const ui = html.includes('<span class="choice" id="navref"') && html.includes("navRefSet(S.navRef===k?null:k)") && html.includes('rt=navRefLabel(S,sr)') && html.includes("k.classList.toggle('on',k.dataset.ref===fr)");   // (Q477) two keys, the frame in use lit
  check('flow-35: the navball blends surface → orbit speed over 40–60 km (prograde slides, SAS follows), the label holds either frame, the tape carries it',
    step < 0.6 && mono && ends && sasOK && hsOK && hoOK && back && plain && cleared && tapeV && ui,
    `largest step per 100 m ${step.toFixed(2)}° (the old switch: ${old.toFixed(1)}° at once) · w monotonic ${mono} · ends ${ends} · SAS on the blend ${sasOK} · held surface ${hsOK} / orbit ${hoOK} · tape ${back} ${plain} ${cleared} ${tapeV} · UI ${ui}`);
}

// flow-36. SAS buttons as symbols (flow session, QUEUE Q436, PLAYTEST #111: "can they be symbols, some visual shorthand?").
// Each mode's button is the mark the navball draws for it (SAS_MARK: one path for the ball's Path2D and the button's SVG), its
// word on hover and in Help; the navball now draws normal and radial marks too, from velFrame, the directions the SAS holds.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('const MK_O='), page.indexOf('// ---- navball: per-pixel'));
  const M = new Function('Path2D', src + 'return {SAS_MARK, sasIcon};')(function () {});
  const sasm = page.slice(page.indexOf('const SASM=['), page.indexOf('];', page.indexOf('const SASM=[')) + 2);
  const modes = new Function(sasm + 'return SASM;')().map(x => x[0]);
  const every = modes.every(k => M.SAS_MARK[k] && /^<svg[^]*<path d="M[^"]+" fill="none" stroke="#[0-9a-f]{6}"/.test(M.sasIcon(k)));
  const paths = new Set(modes.map(k => M.SAS_MARK[k].d + M.SAS_MARK[k].c)).size === modes.length;   // no two modes look alike
  const pair = (a, b) => M.SAS_MARK[a].c === M.SAS_MARK[b].c;
  const kin = pair('pro', 'retro') && pair('normal', 'anti') && pair('radout', 'radin') && pair('tgt', 'antitgt') && pair('rpro', 'rretro') && !pair('pro', 'normal') && !pair('normal', 'radout');
  const T = api.TELLUS, s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.landed = false; s.r = [T.R + 2e5, 0, 0]; s.v = [0, 0, Math.sqrt(T.mu / (T.R + 2e5))];
  const V = api.velFrame(s); let held = true;
  for (const [m, u] of [['pro', V.pro], ['normal', V.nrm], ['anti', mul(V.nrm, -1)], ['radout', V.rad], ['radin', mul(V.rad, -1)]]) { s.sasMode = m; held = held && len(sub(api.sasTarget(s), u)) < 1e-12; }
  const radOut = dot(V.rad, norm(s.r)) > 0.99;
  const ui = H.includes("b.innerHTML=sasIcon(k);b.className='mk';b.setAttribute('aria-label',n);") && H.includes("if(V.nrm&&sr.w>0){mark(V.nrm,'normal',1.6)") && H.includes('r.marks?sasLegend():r.d') && H.includes('nctx.stroke(mkPath(k))');
  check('flow-36: SAS buttons are the navball\'s marks (one drawing each, distinct, paired colours), the word on hover and in Help; the ball draws normal and radial, where the SAS points',
    every && paths && kin && held && radOut && ui, `${modes.length} modes drawn ${every} · distinct ${paths} · colours ${kin} · SAS = marks ${held} · radial out is up ${radOut} · wired ${ui}`);
}

// flow-37. The ◇ through the coast and the burn (flow session 2, QUEUE Q485, PLAYTEST #121: "maybe I should have coasted to
// apoapsis… I ran out of fuel"). Past the climb the guide doesn't vanish: it coasts, dashed on the horizon, then from half the
// burn before the apoapsis it is a burn toward a circular orbit, until the periapsis is out of the air. Flown by hand on the
// guide alone (the nose on the ◇, full throttle except while coasting), the Orbiter reaches orbit with propellant left.
{
  const T = api.TELLUS;
  const aim = (s, u) => { const f = api.localFrame(s.r), Y = norm(u), X = norm(cross(Y, f.n)); s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; };
  api.t = 0; const s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
  const seen = []; let n = 0, coast = null, burn = null, end = null;
  while (s.alive && n++ < 200000) { const g = api.turnGuide(s), ph = g ? g.ph : (seen.length ? 'none' : null);
    if (ph && seen[seen.length - 1] !== ph) seen.push(ph);
    if (g && g.ph === 'coast' && !coast) coast = { h: len(s.r) - T.R, tAp: g.tAp, tb: g.tb, p: g.p, ap: 1e9 };
    if (g && g.ph === 'coast') coast.ap = Math.min(coast.ap, elements(s.r, s.v, T.mu).ap - T.R);
    if (g && g.ph === 'burn' && !burn) burn = { tAp: g.tAp, tb: g.tb, dv: g.dv };
    if (!g && seen.includes('burn')) { const el = elements(s.r, s.v, T.mu); end = { pe: el.pe - T.R, ap: el.ap - T.R, left: api.dvRemaining(s).tot }; break; }
    if (g) aim(s, g.u); s.throttle = g && g.ph === 'coast' ? 0 : 1;
    if (!s.landed && dot(s.v, s.r) < 0 && !g) break;
    if (s.evIdx < s.events.length && api.activeEngines(s).length === 0 && s.throttle > 0) api.stage(s);
    api.advPhys(s); }
  const order = seen.join('>') === 'climb>coast>burn>none';
  const timely = burn && Math.abs(burn.tAp - burn.tb / 2) < 3;   // the burn starts half its length before the apoapsis
  const orbit = end && end.pe > T.atm && end.left > 0;
  const H = html, ui = H.includes("setLineDash(tg.ph==='coast'?[4,3]:[])") && H.includes('function guideTxt(g)') && H.includes('circHint();') && H.includes("g.ph!=='climb'||turnHintN>=2");
  check('flow-37: the ◇ guides the end of the climb: coast (dashed, on the horizon) to half a burn before the apoapsis, then burn on it until the periapsis is out of the air; flown on it alone, the Orbiter makes orbit',
    order && coast && Math.abs(coast.p) < 1e-9 && timely && orbit && ui,
    `phases ${seen.join(' > ')} · coast from ${coast ? `${(coast.h / 1e3).toFixed(1)} km, Ap ≥ ${(coast.ap / 1e3).toFixed(1)}` : '—'} km · burn ${burn ? `${burn.tAp.toFixed(1)} s before Ap (half of ${burn.tb.toFixed(1)} s), ${burn.dv.toFixed(0)} m/s` : 'never'} · ${end ? `orbit ${(end.pe / 1e3).toFixed(0)} × ${(end.ap / 1e3).toFixed(0)} km, ${end.left.toFixed(0)} m/s left` : 'no orbit'} · wired ${ui}`);
}

// flow-38. Easy / Normal / Hard (flow session, QUEUE Q476, DECISIONS D25; PLAYTEST #119). PROG.lvl picks a row of LEVELS:
// Easy burns less propellant for the same thrust (Isp ×1.15), the body's air pushes and heats at ×0.75 (fins and chutes at
// the true air), engines always light and deadlines stretch ×1.5; Hard's budget has no pilot's margin and no revert. Normal
// is the game as it was. Tapes, studies and logbook records carry their level.
{
  const P0 = structuredClone(api.PROG), at = k => { if (k === 'normal') delete api.PROG.lvl; else api.PROG.lvl = k; };
  const dv = k => { at(k); return api.stageStats(api.PRESETS.Orbiter).stages.map(x => x.dvV); };
  const dN = dv('normal'), dE = dv('easy'), dH = dv('hard');
  const isp = dE.every((x, i) => Math.abs(x / dN[i] - 1.15) < 1e-6) && dH.every((x, i) => Math.abs(x - dN[i]) < 1e-9);
  // one step at full throttle: the same push, less propellant
  const burn = k => { at(k); const s = api.newShip(api.PRESETS.Orbiter); api.S = s; api.t = 0; s.throttle = 1; api.stage(s);
    const f0 = s.parts.reduce((a, p) => a + (p.res.fuel || 0), 0); api.physStep(s, api.DT);
    return { used: f0 - s.parts.reduce((a, p) => a + (p.res.fuel || 0), 0), T: s.thrust }; };
  const bN = burn('normal'), bE = burn('easy'), flow = bN.used > 0 && Math.abs(bE.used / bN.used - 1 / 1.15) < 1e-6 && Math.abs(bE.T / bN.T - 1) < 1e-9;
  // the body's air at ×0.75 (the Orbiter without its fins and chute: every aero force left is the body's)
  const aero = k => { at(k); const s = api.newShip(api.PRESETS.Orbiter); api.geom(s); s.fins = []; s.chute = false; for (const p of s.parts) { p.F = [0, 0, 0]; p.L = [0, 0, 0]; p.Q = 0; }
    api.aeroPass(s, [30, 600, 0], [0, 0, 0], 0.4, 1.8, false); return s.parts.reduce((a, p) => a + len(p.F), 0); };
  const aN = aero('normal'), aE = aero('easy'), air = aN > 0 && Math.abs(aE / aN - 0.75) < 1e-9;
  // the margin: Normal carries the pilot's, Hard none
  at('normal'); const mN = api.orbitNeed(api.PRESETS.Orbiter, []).margin; at('hard'); const mH = api.orbitNeed(api.PRESETS.Orbiter, []).margin;
  const margin = mN > 0 && mH === 0;
  // ignition never fails on Easy: an engine the program has never flown, rolled over many flights
  const ign = k => { at(k); const s = api.newShip(api.PRESETS.Orbiter); s.rec = api.recNew(); s.rec.khSeen = {}; let fails = 0; const f0 = api.PROG.flights, msg = api.HOOK.msg; api.HOOK.msg = () => {};
    for (let n = 0; n < 200; n++) { api.PROG.flights = n; if (!api.igniteOK(s, s.parts.find(p => p.d.kind === 'engine').seg)) fails++; } api.HOOK.msg = msg; api.PROG.flights = f0; return fails; };
  api.PROG.flights = 3; const fN = api.khOn() ? ign('normal') : -1, fE = ign('easy'), noFail = fE === 0 && fN !== 0;
  // deadlines
  const due = k => { at(k); api.PROG.offers = null; api.PROG.active = []; api.ensureBoard(); const o = api.PROG.offers[0]; api.acceptOffer(o.id); const c = api.PROG.active.find(x => x.id === o.id); return c ? (c.deadline - api.PROG.day) / o.p.dur : NaN; };
  const loose = Math.abs(due('easy') - 1.5) < 1e-9 && Math.abs(due('normal') - 1) < 1e-9;
  // what carries the level
  at('normal'); const tn = api.tapeNew(api.PRESETS.Orbiter, null).v, sn = api.studyKey(api.newShip(api.PRESETS.Orbiter));
  at('easy'); const te = api.tapeNew(api.PRESETS.Orbiter, null).v, se = api.studyKey(api.newShip(api.PRESETS.Orbiter));
  const s = api.newShip(api.PRESETS.Orbiter); s.rec = api.recNew(); s.rec.dv = 100; s.rec.newLog = []; api.PROG.log = {}; const news = api.HOOK.news; api.HOOK.news = () => {};
  api.logNote(s, 'apex', 5e5); api.HOOK.news = news; const rec = api.PROG.log.apex && api.PROG.log.apex.lvl === 'easy';
  const carried = tn === api.TAPE_V && te === api.TAPE_V + ':easy' && sn !== se && se.endsWith('@easy') && rec;
  const H = html.replace(/\r\n/g, '\n');
  const ui = H.includes('Article 3 · How hard?') && H.includes("if(ds.lvl){setLevel(ds.lvl);renderTitle()}") && H.includes('<h3>Difficulty</h3>')
    && H.includes("if(!revertOK()){HOOK.msg('No revert on Hard") && H.includes("+(fl?(revertOK()?b('revert'");
  for (const k of Object.keys(api.PROG)) delete api.PROG[k]; Object.assign(api.PROG, P0);
  check('flow-38: Easy / Normal / Hard: Easy\'s Isp ×1.15 on the same thrust, body air ×0.75, no ignition failures, deadlines ×1.5; Hard has no pilot\'s margin and no revert; tapes, studies and records carry the level',
    isp && flow && air && margin && noFail && loose && carried && ui,
    `Δv ×${(dE[0] / dN[0]).toFixed(3)} (Hard = Normal ${dH.every((x, i) => x === dN[i])}) · a step's propellant ×${(bE.used / bN.used).toFixed(3)}, thrust ×${(bE.T / bN.T).toFixed(3)} · body air ×${(aE / aN).toFixed(3)} · margin Normal ${mN} / Hard ${mH} · ignition fails of 200: Normal ${fN}, Easy ${fE} · deadlines ${loose} · tape/study/record ${carried} · wired ${ui}`);
}

// flow-39. The ◇ keeps the angle of attack small at speed (flow session, QUEUE Q482, PLAYTEST #120). The profile ran ~7°
// below the surface prograde at 35 km (Mach 4.7, 12 kPa); the Passenger Orbiter staged there, and its finless upper stage
// flipped and ran dry. Past Mach 3 turnGuide keeps q·α under 36 kPa·°. Flown here as the gyro autopilot flies it: the
// hold set onto the ◇ every step, staging when the engines run out, until the apoapsis is 10 km out of the air.
{
  const T = api.TELLUS, D = 180 / Math.PI, s = api.newShip(api.PRESETS['Passenger Orbiter']); api.S = s; api.t = 0;
  const msg = api.HOOK.msg; api.HOOK.msg = () => {};
  api.advPhys(s); s.throttle = 1; api.stage(s); s.av = 0; s.sas = true; s.sasMode = 'stab';
  let maxA = 0, worst = 0, fast = 0, done = false, at = '', jump = 0, g0 = null;
  for (let k = 0; k < 200000 && s.alive; k++) {
    const h = len(s.r) - T.R, f = api.localFrame(s.r), el = api.elements(s.r, s.v, T.mu), g = api.turnGuide(s);
    if (el.ap - T.R > T.atm + 10000) { done = true; break; }
    if (g && g0 && g.ph === 'climb') jump = Math.max(jump, Math.acos(Math.min(1, dot(g.u, g0))) * D); g0 = g && g.ph === 'climb' ? g.u : null;
    s.hold = g ? g.u : s.landed || el.ap - T.R < T.atm ? f.up : norm(sub(s.v, mul(f.up, dot(s.v, f.up))));
    if (g && g.ph === 'climb' && s.mach > 3.2 && s.qdyn > 1000) {   // the ◇ itself within budget (a step's lag aside)
      const va = sub(s.v, api.surfVel(T, s.r)), a = Math.acos(Math.min(1, dot(g.u, norm(va)))) * D; worst = Math.max(worst, a * s.qdyn / 36000); fast++; }
    if (s.evIdx < s.events.length && api.activeEngines(s).length === 0) api.stage(s);
    api.advPhys(s); const qa = s.qdyn * s.aoa * D / 1000; if (h > 3000 && s.mach > 3 && qa > maxA) { maxA = qa; at = `${(h / 1e3).toFixed(1)} km, Mach ${s.mach.toFixed(1)}, ${(s.aoa * D).toFixed(1)}°, stage ${s.evIdx}`; }
  }
  api.HOOK.msg = msg;
  check('flow-39: from Mach 3 (faded in from 2.5, no jump) the ◇ keeps q·α under 36 kPa·°: the Passenger Orbiter flown on it stages at 35 km without flipping (q·α under 60 kPa·° past Mach 3) and climbs out of the air',
    s.alive && done && maxA < 60 && fast > 50 && worst < 1.05 && jump < 0.3,
    `alive ${s.alive} · apoapsis out ${done} · largest q·α past Mach 3 ${maxA.toFixed(0)} kPa·° at ${at} (the flip: ~1,500) · the ◇ at ${(worst * 100).toFixed(0)} % of its budget over ${fast} fast steps · its largest step ${jump.toFixed(2)}°`);
}

// flow-40. The current stage's Δv in flight (flow session 2, QUEUE Q495, PLAYTEST #130: "it would be nice to have"). Since
// Q477 the stage boxes say it (stageBoxes, app/editor.js): the stage flying at this air's exhaust speed with its burn, each
// waiting stage in vacuum (with its TWR there), and past the climb the phase card's Ascent has the burn to orbit.
{
  const T = api.TELLUS;
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const mk = new Function('density', 'len', 'dvPlan', 'groupFuel', 'spentStage', 'engineMdot', "let dryKey='';const tipEsc=x=>x;" + cut(page, 'function stageEvTok(', '\nfunction renderStages(') + ';return stageBoxes')(api.density, len, api.dvPlan, api.groupFuel, api.spentStage, api.engineMdot);
  const boxes = s => { s.rec = { launched: true }; try { return mk(s); } finally { delete s.rec; } };   // a recorded flight makes advPhys tick a mission
  const txt = B => B.map(x => x.cur ? `${x.n} flying ${x.fly ? `${x.fly.name} ${x.fly.dv.toFixed(0)} m/s, ${x.fly.burn.toFixed(0)} s, fuel ${(x.fly.fuel * 100).toFixed(0)} %` : 'nothing lit'}` : `${x.n} ${x.tok.map(t => t[1]).join(' + ')}${x.dv != null ? ` ${x.dv.toFixed(0)} m/s TWR ${x.twr.toFixed(2)}` : ''}`).join(' | ');
  api.t = 0; const s = api.newShip(api.PRESETS.Orbiter); api.S = s;
  const pad = boxes(s);
  s.sas = false; s.throttle = 1; api.stage(s);
  const aim = u => { const f = api.localFrame(s.r), Y = norm(u), X = norm(cross(Y, f.n)); s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; };
  let low = null, lowVac = 0, coast = null, n = 0;
  while (s.alive && n++ < 200000) { const g = api.turnGuide(s), h = len(s.r) - T.R;
    if (!low && h > 1000) { low = boxes(s); lowVac = api.dvPlan(s, 0)[0].dv; }
    if (g && g.ph === 'coast' && !coast) { coast = g; break; }
    if (g) aim(g.u); s.throttle = 1;
    if (s.evIdx < s.events.length && api.activeEngines(s).length === 0) api.stage(s);
    api.advPhys(s); }
  const padOK = pad.length >= 2 && !pad.some(x => x.cur) && pad[0].next && pad[0].dv > 0 && pad.slice(1).some(x => x.later && x.dv > 0);
  const fl = low && low.find(x => x.cur), lowOK = !!fl && !!fl.fly && fl.fly.dv < lowVac && fl.fly.burn > 0 && fl.fly.fuel > 0.5 && fl.fly.fuel <= 1 && low.some(x => x.next);
  const orbOK = !!coast && coast.dv > 0 && coast.tb > 0;
  const wired = page.includes("if(g&&g.ph!=='climb')rows.push({l:'To orbit',term:'dv',v:g.dv.toFixed(0),u:'m/s'}") && page.includes('const box=stageBoxes(S).map(')
    && !/const CP_CARDS=\[[^\]]*'dv'/.test(page) && !page.includes("{id:'dv',");
  check('flow-40: Δv in flight: the stage flying at this air\'s exhaust speed with its burn time, the stages after it in vacuum, and the burn to orbit on the phase card (the stage boxes, Q477)',
    padOK && lowOK && orbOK && wired, `pad: ${txt(pad)} · 1 km: ${low ? txt(low) : '—'} (vacuum ${lowVac.toFixed(0)}) · coasting: to orbit ${coast ? `${coast.dv.toFixed(0)} m/s, ${coast.tb.toFixed(0)} s` : '—'} · wired ${wired}`);
}

// flow-41. Warn before the turn goes flat into the heat (flow session 2, QUEUE Q483; PLAYTEST #119, Q474's sweep: flat by
// 43 km instead of 54 the Orbiter's pod burns up). turnFlat: burning, fast and low, the path more than 4° under the standard
// profile ('turn'), or the apoapsis still in the air and under 35 s away ('level'); the master caution names it and the ◇
// turns red with a chevron skyward. Flown here with the nose on a profile flat by X km until the ◇ leaves the climb, then on
// the ◇'s coast and burn (Q485), or, obeying, on the ◇ from the warning on: quiet on the standard climb and flat by 51 km;
// flat by 46 and 40 km it fires with the pod under 90 % of its limit, and the pilot who obeys it makes orbit.
{
  const T = api.TELLUS, D = 180 / Math.PI;
  const fly = (P, fk, obey) => { api.t = 0; const s = api.newShip(api.PRESETS[P]); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
    let n = 0, w = null, peak = 0, out = 'lost';
    while (s.alive && n++ < 300000) { const h = len(s.r) - T.R, f = api.localFrame(s.r), G = api.turnGuide(s), low = h < 2000 && !G;
      const own = !(obey && w) && (G ? G.ph === 'climb' : h < T.atm), x = Math.min(1, Math.max(0, (h - 286) / (fk * 1000 - 286))), p = 90 * (1 - Math.pow(x, 0.6)) / D;
      const Y = own ? norm(add(mul(f.e, Math.cos(p)), mul(f.up, Math.sin(p)))) : G ? G.u : norm(sub(s.v, api.surfVel(T, s.r))), X = norm(cross(Y, f.n));
      s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; s.throttle = G && G.ph === 'coast' ? 0 : G || low || h < T.atm && !(obey && w) ? 1 : 0;
      const F = api.turnFlat(s), heat = s.hot ? s.hot.T / s.hot.d.Tmax : 0; peak = Math.max(peak, heat); if (F && !w) w = { h, heat, why: F.why };
      const el = elements(s.r, s.v, T.mu); if (!G && el.pe - T.R > T.atm) { out = 'orbit'; break; }
      if (!G && !low && dot(s.v, s.r) < 0 && h < T.atm * 0.9) { out = 'fell'; break; }
      if (s.evIdx < s.events.length && api.activeEngines(s).length === 0 && s.throttle > 0) api.stage(s);
      api.advPhys(s); }
    return { out: s.alive ? out : 'burned up', w, peak }; };
  const R = {};
  for (const P of ['Orbiter', 'Lunar', 'Heavy']) R[`${P} 54`] = fly(P, 54);
  R['Orbiter 51'] = fly('Orbiter', 51);
  for (const k of [46, 40]) { R[`Orbiter ${k}`] = fly('Orbiter', k); R[`Orbiter ${k}, obeyed`] = fly('Orbiter', k, true); }
  const quiet = ['Orbiter 54', 'Lunar 54', 'Heavy 54', 'Orbiter 51'].every(k => !R[k].w && R[k].out === 'orbit');
  // unheeded it's lost, or (since Q515's burn hold, which can save the flat-by-46 Orbiter flown on the ◇ past the climb) the pod reaches its limit
  const early = [46, 40].every(k => R[`Orbiter ${k}`].w && R[`Orbiter ${k}`].w.heat < 0.9 && (R[`Orbiter ${k}`].out !== 'orbit' || R[`Orbiter ${k}`].peak >= 0.99) && R[`Orbiter ${k}, obeyed`].out === 'orbit');
  const H = html, ui = H.includes('const R=S.rangeWarn&&S.rangeWarn.city,T=S.proc?null:turnFlat(S);') && H.includes("else if(T)out.Path={lv:'amber'") && H.includes("fl=tg&&!S.proc&&turnFlat(S),gc=fl?'#ff5a3a':'#fff1c8'") && H.includes("${fl?' ▲':''}");
  check('flow-41: too flat, too low: quiet on the standard climb (Orbiter, Lunar, Heavy) and flat by 51 km; flat by 46 and 40 km the master caution and a red ◇ fire with the pod under 90 % of its limit, and obeyed the Orbiter makes orbit',
    quiet && early && ui,
    Object.entries(R).map(([k, r]) => `${k}: ${r.out}, ${r.w ? `${r.w.why} at ${(r.w.h / 1e3).toFixed(0)} km, pod ${(r.w.heat * 100).toFixed(0)} %` : 'quiet'} (peak ${(r.peak * 100).toFixed(0)} %)`).join(' · ') + ` · wired ${ui}`);
}

// flow-42. A crash on Selene gets landing-burn advice, not a parachute (flow session 2, QUEUE Q497, PLAYTEST #133). debFail
// notes whether there was air where it went wrong; debHelp answers a hit there with a landing burn started high enough, legs
// down, and drops the air-only lines (heat shield, nose cone).
{
  const sel = { rec: { launched: true }, r: [0, 1738e3 + 5, 0], body: { R: 1738e3, atm: 0, name: 'Selene' } };
  api.debFail(sel, 'hit', 'hit Selene at 38 m/s'); const rec = sel.rec.fails[0];
  const noAir = api.debHelp(null, 'hit Selene at 38 m/s', rec.air), air = api.debHelp(null, 'hit Tellus at 38 m/s');
  const ok = rec.air === false && /landing burn/.test(noAir) && !/parachute opened/.test(noAir) && /legs/.test(noAir) && /parachute/.test(air)
    && api.debHelp('heat', 'burned up', false) === '' && /heat shield/.test(api.debHelp('heat', 'burned up'));
  const wired = html.includes('F.length&&F[0].air!=null?F[0].air:!!s.body.atm)');
  check('flow-42: a crash on an airless body is told to burn for the landing (start high, legs down), not to open a parachute; no heat shield advice there',
    ok && wired, `Selene: "${noAir}" · Tellus: "${air}" · wired ${wired}`);
}

// flow-43. A falling orbit is one line to the ground (flow, QUEUE Q489; PLAYTEST #126, P1). The map's blue orbit stops at the
// top of the air; the predictor's red (fallLine) must go on from that very point, in the same non-rotating frame (each point
// where it will be at its own time), and end on the ground at the X. It used to be drawn "over the ground as it is now" (the
// path in the rotating frame, placed at simT): it repeated the vacuum arc and started tens of km off the blue; and it was
// pushed after the map's lines went to the GPU, so only the notebook map drew it at all.
{
  const top = TELLUS.R + TELLUS.atm, cases = [[150e3, 2000, 0], [300e3, 3000, 0], [120e3, 2500, -300], [60e3, 2000, -300]], rows = [];
  let ok = typeof api.fallLine === 'function', oldOff = 0;
  for (const [h, vh, vv] of cases) {
    if (!ok) break;
    api.t = 1000; const s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.landed = false; s.r = [TELLUS.R + h, 0, 0]; s.v = [vv, 0, -vh]; s.throttle = 0;
    const f = api.predictImpact(s), L = f && api.fallLine(f);
    if (!L) { ok = false; rows.push(`${h / 1e3} km: no line`); break; }
    let start = s.r;   // already in the air: from the ship; above it: from where the orbit (the blue) meets the top of the air
    if (len(s.r) > top + 1) { const el = elements(s.r, s.v, TELLUS.mu), c = (el.p / top - 1) / el.e; start = kepler(s.r, s.v, api.timeToNu(el, -Math.acos(c)), TELLUS.mu)[0]; }
    const d0 = len(sub(L.pts[0], start)), hi = Math.max(...L.pts.map(p => len(p))) - top;
    let gap = 0; for (let i = 1; i < L.pts.length; i++) gap = Math.max(gap, len(sub(L.pts[i], L.pts[i - 1])));
    const gEnd = len(L.end) - TELLUS.R - api.groundAlt(TELLUS, f.pf), last = L.pts[L.pts.length - 1];
    const own = L.ts.every((t, i) => !i || t >= L.ts[i - 1]) && L.ts[L.ts.length - 1] === f.t && len(sub(last, L.end)) < 1e-6 && len(sub(L.end, api.fromPF(TELLUS, f.pf, f.t))) < 1e-6;
    const k = f.pathT.findIndex(t => t >= (f.tAir ?? 0)); oldOff = Math.max(oldOff, k >= 0 ? len(sub(api.fromPF(TELLUS, f.path[k], api.t), L.pts[0])) : 0);
    ok = ok && d0 < 50 && hi < Math.max(0, len(s.r) - top) + 1 && gap < 30e3 && Math.abs(gEnd) < 20 && own;
    rows.push(`${h / 1e3} km: start ${d0.toFixed(1)} m off, top ${(hi / 1e3).toFixed(1)} km over the air, steps ≤ ${(gap / 1e3).toFixed(0)} km, end ${gEnd.toFixed(1)} m off the ground`);
  }
  const R = html.slice(html.indexOf('function drawMap('), html.indexOf('function drawMap(') + 40000), iL = R.indexOf('fallLine('), iG = R.indexOf('gl.drawArrays(gl.LINES,0,out.length/7)');
  const drawn = iL > 0 && iG > 0 && iL < iG;
  check('flow-43: a falling orbit is one line: the red starts where the blue stops (top of the air, or the ship in it), same frame, and ends on the ground at the X; drawn before the map lines go to the GPU',
    ok && drawn, `${rows.join(' · ')} · the old drawing was up to ${(oldOff / 1e3).toFixed(0)} km off · drawn in time ${drawn}`);
}

// flow-44. Where a craft comes down, and who brings it back (flow, QUEUE Q488; PLAYTEST #123, P1). One verdict
// (landingVerdict, sim/world.js) for every point: our land is trucked home; the sea within our ships' reach of the launch
// point is fished out (~hours), beyond it lost, and what sinks before the ships arrive is lost; another power's land by
// relations (sent back, back worn, kept); Selene: no recovery. recoveryOf (the landing settled) is the same verdict, and a
// Sounding flight's predicted verdict (fallVerdict on predictImpact) is what it gets when it lands. The map's X, the Descent
// card, the node's landing and the Rollout's check all read it.
{
  const P = api.PROG, R = TELLUS.R, home = api.SITES[0], keepRel = JSON.parse(JSON.stringify(P.rel || {})), keepFac = P.fac, from = home.u, rows = [];
  // the Sounding flight below completes missions, pays, logs: the whole program is put back after (it moved the next step on,
  // and with it the Δv aims later sections' launch warnings read)
  const keepProg = structuredClone(P), keepS = api.S, keepT = api.t;
  P.fac = {};
  const V = (u, o = {}) => api.landingVerdict(TELLUS, mul(norm(u), R), { from, ...o });
  const homeCity = api.CITIES.find(c => c.power && c.power.i === api.HOME && api.isLand(c.u));
  let near = null, far = null;
  for (let k = 1; k <= 60 && !(near && far); k++) for (let a = 0; a < 12; a++) { const q = api.alongAz(from, a * Math.PI / 6, k * 20e3 / R);
    if (api.isLand(q) || V(q).where !== 'the sea') continue; const d = k * 20; if (!near && d >= 60 && d <= 180) near = [q, d]; if (!far && d >= 900) far = [q, d]; }
  const vh = V(homeCity.u), vn = V(near[0]), vs = V(near[0], { afloat: 600 }), vf = V(far[0]);
  const city = api.CITIES.find(c => c.power && c.power.i !== api.HOME && api.isLand(c.u)), key = api.pairKey(api.HOME, city.power.i);
  P.rel[key] = 0.5; const vFr = V(city.u); P.rel[key] = -0.1; const vTe = V(city.u); P.rel[key] = -0.6; const vHo = V(city.u);
  const zHo = api.recoveryZone(norm(city.u), from, true, city.power), zN = api.recoveryZone(near[0], from, false), zF = api.recoveryZone(far[0], from, false);
  // recoveryOf, the settled landing, is the same verdict
  const at = (u, water) => { const s = api.newShip(['chute', 'pod']); s.landed = true; s.water = water; s.pf = mul(norm(u), R); return s; }, Rr = { launchPf: mul(from, R) };
  const same = [[homeCity.u, false, vh], [near[0], true, vn], [far[0], true, vf], [city.u, false, vHo]].every(([u, w, v]) => { const r = api.recoveryOf(at(u, w), Rr); return r.factor === v.refund && r.kind === v.kind; });
  P.rel = keepRel;
  const vSel = api.landingVerdict(SELENE, [SELENE.R, 0, 0], { from });
  const hrs = (3600 + near[1] * 1e3 / 10) / 3600;
  const ok1 = vh.recovered && vh.refund === 1 && vh.kind === 'land' && /trucked home/.test(vh.text)
    && vn.recovered && vn.who === 'our ships' && Math.abs(vn.hours - hrs) < 0.2 && new RegExp(`recovered by our ships, ~${Math.max(1, Math.round(hrs))} h`).test(vn.text)
    && !vs.recovered && vs.kind === 'sank' && !vf.recovered && vf.kind === 'lost' && vf.hours === null
    && vFr.recovered && vFr.refund === 1 && vTe.recovered && vTe.refund === 0.8 && !vHo.recovered && vHo.refund === 0 && vHo.who === city.power.name && vHo.text === `lands in ${city.power.name}: they keep it`
    && !vSel.recovered && vSel.kind === 'none' && vSel.where === 'Selene' && zHo === 'hostile' && zN === 'reach' && zF === 'far' && same;
  rows.push(vh.text, vn.text, vs.text, vf.text, vFr.text, vTe.text, vHo.text, vSel.text);
  check('flow-44: one landing verdict: our land trucked home, the sea within reach fished out in ~hours (lost if it sinks first, lost beyond reach), a power\'s land by relations (sent back, worn, kept), Selene none; recoveryOf agrees',
    ok1, rows.join(' · '));
  // a Sounding flight: the verdict predicted on the way down is the one it gets on landing
  api.t = 0; const s = api.newShip(api.PRESETS.Sounding); api.S = s; s.throttle = 1; api.stage(s); let armed = false, n = 0, pv = null;
  while (s.alive && !(s.rec.launched && s.landed) && n++ < 200000) {
    if (!armed && s.rec.launched && dot(s.v, norm(s.r)) < 0) { api.stage(s); armed = true; }
    if (armed && !pv && len(s.r) - R < 30e3) pv = api.fallVerdict(api.predictImpact(s), s);
    api.advPhys(s);
  }
  const got = s.landed ? api.recoveryOf(s, s.rec) : null;
  check('flow-44: a Sounding flight\'s landing verdict, predicted at 30 km on the way down, is the recovery it gets',
    !!pv && !!got && pv.kind === got.kind && pv.refund === got.factor, `predicted: ${pv ? pv.text : 'none'} · landed: ${got ? `${got.kind} ${got.why}` : 'not landed'} · reach ${(api.recoveryReach() / 1e3).toFixed(0)} km`);
  P.fac = keepFac; for (const k of Object.keys(P)) if (!(k in keepProg)) delete P[k]; Object.assign(P, keepProg); api.S = keepS; api.t = keepT;
  // the readers: the map's X (and the node's), the phase card's Descent (Q477), the Rollout's check and the Recovery layer all go through it
  const has = (...a) => a.every(x => html.indexOf(x) >= 0);
  const readers = has('impact.verdict=fallVerdict(impact,S)', "t2:V?V.t:''", "const V=toolOK('impact')&&impVerdict();if(V)pmt=V.t", 'ok(recoveryRule())', 'planImp.v.text', "['recovery','Recovery zones", 'recoveryZone(atlasU(x,y)');
  check('flow-44: the map X, the node\'s landing, the Descent card, the Rollout check and the Recovery zones layer read the verdict', readers, api.recoveryRule());
}

// flow-45. The warp readout drops "(physics)" (flow, QUEUE Q511; Caio 2026-10-31: "physics should hold throughout"). It
// does: up to 100× off rails the loop takes the same fixed step more times a frame. The readout is just N×; the levels the
// loop won't take now are dimmed beside it, with why (railsWhy, the same tests as railsOK; warpCap, the loop's own caps).
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const S0 = api.S, t0 = api.t, F0 = api.FLEET.slice();
  const ro = cut(page, "$('warpN').textContent=", ';'), blk = cut(page, '// the warp readout (Q511)', 'renderStages()'), ctl = cut(H, '<span id="warp"', '</span><button id="bMap"');
  const src = cut(page, 'function warpCap(', '\n// a step of the warp control');
  const wc = src && new Function('S', 'player', 'simT', 'FLEET', 'WARPS', 'flightRailsOK', 'railsWhy', 'railsOK', 'dot', 'norm', 'groundGap', src + ';return warpCap');
  const cap = s => wc(s, null, api.t, [], [1, 2, 4, 10, 50, 100, 1000, 10000, 100000], () => api.railsOK(s), api.railsWhy, api.railsOK, dot, norm, api.groundGap)();
  const ship = (b, h, vUp, vSide) => { api.t = 1000; const s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.landed = false; s.body = b; s.r = [b.R + h, 0, 0]; s.v = [vUp, 0, -vSide]; s.throttle = 0; return s; };
  const gnd = (b, h) => h + api.groundAlt(b, api.toPF(b, [b.R + h, 0, 0], 1000)), rows = [], C = [];
  const pad = api.newShip(api.PRESETS.Orbiter); api.S = pad; api.stage(pad); pad.throttle = 1;
  C.push(['on the pad, lit', pad, 5, /engines running/]);
  C.push(['in orbit, coasting', ship(TELLUS, 300e3, 0, Math.sqrt(TELLUS.mu / (TELLUS.R + 300e3))), 8, /^$/]);
  C.push(['climbing at 40 km', ship(TELLUS, 40e3, 800, 1500), 5, /in the air/]);
  C.push(['falling at 1 km', ship(TELLUS, gnd(TELLUS, 1000), -300, 0), 0, /ground/]);
  C.push(['3 km over Selene', ship(api.SELENE, gnd(api.SELENE, 3000), 0, 1500), 5, /near the ground/]);
  let ok = !!wc && typeof api.railsWhy === 'function';
  for (const [l, s, max, re] of C) {
    if (!ok) break;
    const w = api.railsWhy(s), c = cap(s), good = (w === '') === api.railsOK(s) && c.max === max && re.test(c.why);
    ok = ok && good; rows.push(`${l}: ${c.max === 8 ? 'all open' : `up to ${[1, 2, 4, 10, 50, 100][c.max]}× (${c.why})`}${good ? '' : ' ✗'}`);
  }
  const ui = !/physics/i.test(ro) && !/physics/i.test(ctl) && ro.length > 10 && blk.includes('c=warpCap()') && /'lock'/.test(blk) && ctl.includes('id="warpL"')
    && page.includes('warpIdx=Math.min(warpIdx,warpCap(false).max)') && page.includes("k==='.')warpStep(1)") && page.includes('warpStep(+d.warp)');
  check('flow-45: the warp readout says N× with no "(physics)"; the levels the loop won\'t take are dimmed with why (engines, the air, the ground, another craft), from the same tests the loop uses',
    ok && ui, `${rows.join(' · ')} · ui ${ui}`);
  api.S = S0; api.t = t0; api.FLEET.length = 0; api.FLEET.push(...F0);   // put back: later shards see the state they had
}

// flow-46. The ◇ saves a Lunar-class climb that went flat (flow, QUEUE Q515; from Q483). Before: obeyed from the warning (9 km,
// flat by 40) the Lunar coasted to ~104 km with little speed across, and its 0.16 g upper stage, burning on the 'circ' aim,
// sank to 62 km while the ◇ flipped climb ↔ burn (the coast's 100/110 km band) and it fell. Now the burn's length counts the
// stages (stagedBurnTime: the weak stage's long burn starts early), the burn ◇ lifts to hold the height (guideHold: thrust
// upward against gravity less the centripetal part), a begun burn never turns back into a climb, and levelling off in the
// air (Q483's 'level', 59 km on a climb flat by 43) the climb ◇ lifts too. Flown as flow-41 does, the ◇ obeyed from the warning.
{
  const T = api.TELLUS, D = 180 / Math.PI, P = api.PROG, keepProg = structuredClone(P), keepS = api.S, keepT = api.t, F0 = api.FLEET.slice();
  const fly = (Pn, fk) => { api.t = 0; const s = api.newShip(api.PRESETS[Pn]); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
    let n = 0, w = null, out = 'lost', burn = null, low = Infinity, back = 0, coast = null; const seen = [];
    while (s.alive && n++ < 300000) { const h = len(s.r) - T.R, f = api.localFrame(s.r), G = api.turnGuide(s), pad = h < 2000 && !G;
      if (G && seen[seen.length - 1] !== G.ph) seen.push(G.ph);
      if (G && G.ph === 'coast' && !coast) coast = { tb: G.tb, one: api.nodeBurnTime(s, G.dv) };
      if (G && G.ph === 'burn' && !burn) burn = { h }; if (burn) { low = Math.min(low, h); if (G && G.ph === 'climb') back++; }
      const own = !w && (G ? G.ph === 'climb' : h < T.atm), x = Math.min(1, Math.max(0, (h - 286) / (fk * 1000 - 286))), p = 90 * (1 - Math.pow(x, 0.6)) / D;
      const Y = own ? norm(add(mul(f.e, Math.cos(p)), mul(f.up, Math.sin(p)))) : G ? G.u : norm(sub(s.v, api.surfVel(T, s.r))), X = norm(cross(Y, f.n));
      s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; s.throttle = G && G.ph === 'coast' ? 0 : G || pad || h < T.atm && !w ? 1 : 0;
      const F = api.turnFlat(s); if (F && !w) w = { h, why: F.why };
      const el = elements(s.r, s.v, T.mu); if (!G && el.pe - T.R > T.atm) { out = 'orbit'; break; }
      if (!G && !pad && dot(s.v, s.r) < 0 && h < T.atm * 0.9) { out = 'fell'; break; }
      if (s.evIdx < s.events.length && api.activeEngines(s).length === 0 && s.throttle > 0) api.stage(s);
      api.advPhys(s); }
    const el = elements(s.r, s.v, T.mu);
    return { out: s.alive ? out : 'burned up', w, burn, low, back, coast, seen, pe: el.pe - T.R, ap: el.ap - T.R, left: api.dvRemaining(s).tot }; };
  const R = { 'flat by 40': fly('Lunar', 40), 'flat by 43': fly('Lunar', 43) }, a = R['flat by 40'];
  const ok = Object.values(R).every(r => r.w && r.out === 'orbit' && r.pe > T.atm && r.burn && r.back === 0 && r.low > 0.7 * T.atm);
  const staged = a.coast && a.coast.tb > 2 * a.coast.one;   // the coast's burn time counts the weak stage after the booster
  check('flow-46: the Lunar obeying the ◇ from the warning (flat by 40: \'turn\' at 9 km; flat by 43: \'level\' at 59 km) makes orbit: the burn holds the height (lowest over 70 km, was 62), never flips back to the climb, and starts early for the weak stage',
    ok && staged,
    Object.entries(R).map(([k, r]) => `${k}: ${r.w ? `${r.w.why} at ${(r.w.h / 1e3).toFixed(0)} km` : 'quiet'}, ${r.seen.join(' > ')}, burn from ${r.burn ? (r.burn.h / 1e3).toFixed(1) : '—'} km, lowest ${(r.low / 1e3).toFixed(1)} km, ${r.back} back to climb, ${r.out} ${(r.pe / 1e3).toFixed(0)} × ${(r.ap / 1e3).toFixed(0)} km, ${r.left.toFixed(0)} m/s left`).join(' · ')
      + ` · coast's burn ${a.coast ? `${a.coast.tb.toFixed(0)} s through the stages (this stage alone ${a.coast.one.toFixed(0)} s)` : '—'}`);
  for (const k of Object.keys(P)) if (!(k in keepProg)) delete P[k]; Object.assign(P, keepProg);
  api.S = keepS; api.t = keepT; api.FLEET.length = 0; api.FLEET.push(...F0);   // put back: later shards see the state they had
}

// flow-47. Recovery zones polish (flow, QUEUE Q536; from Q488's screenshots). One reach rule: spent stages fetched from the
// sea (stageRecover) and the fleet's salvage (fleetSalvage) use the verdict's recoveryReach and recoveryDist, not their own,
// so a stage just inside the reach is fetched and one just past it isn't, at every fleet level, as landingVerdict says. The
// Recovery legend is compact (a fifth of the window at most, at 1280×720 and 1024×600; folded, one line), sized in CSS
// pixels; the landing verdict under the X sits on a plate and moves off other labels; the powers' names give way to it.
{
  const P = api.PROG, keepProg = structuredClone(P), news0 = api.HOOK.news, keepS = api.S, keepT = api.t, R = TELLUS.R, from = api.SITES[0].u, rows = [];
  const H = html.replace(/\r\n/g, '\n'), cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  let said = []; api.HOOK.news = m => said.push(m);
  const parts = () => api.newShip(['chute', 'pod']).parts;
  const drop = d => ({ kind: 'sea', pf: mul(api.alongAz(from, 1.1, d / R), R), parts: parts(), sea: { fate: 'afloat', afloat: Infinity, sp: 3 } });
  let ok = true;
  for (const lv of [0, 1, 2]) {
    P.fac = lv ? { fleet: { lv } } : {}; const reach = api.recoveryReach(), ds = [reach - 5e3, reach + 5e3];
    const Rr = { launchPf: mul(from, R), drops: ds.map(drop) }; said = []; api.stageRecover(Rr);
    const fates = Rr.drops.map(v => v.fate), want = ds.map(d => api.landingVerdict(TELLUS, mul(api.alongAz(from, 1.1, d / R), R), { from, sea: true }).kind === 'sea');
    const agree = fates.every((f, i) => (f === 'recovered') === want[i]) && Math.abs(api.recoveryDist(norm(Rr.drops[0].pf), from) - ds[0]) < 1;
    let salv = 'n/a';
    if (lv) { const R2 = { launchPf: mul(from, R), drops: ds.map(drop) }; said = []; api.fleetSalvage(R2); salv = said.join(' '); if (!/: 1 stage fished/.test(salv)) ok = false; }
    ok = ok && agree; rows.push(`fleet ${lv} (reach ${(reach / 1e3).toFixed(0)} km): ${fates.join(' / ')}${lv ? `; salvage: ${/: (\d+) stage/.exec(salv)?.[1] ?? 0} of 2` : ''}`);
  }
  const src = cut(H, 'function stageRecover(', '\n// salvaged') + cut(H, 'function fleetSalvage(', '\nfunction facilitiesHTML');
  const one = src.length > 200 && (src.match(/recoveryReach\(\)/g) || []).length === 2 && (src.match(/recoveryDist\(/g) || []).length === 2 && !/FAC\.fleet\.range|RECOVER_LOCAL|Math\.acos/.test(src);
  check('flow-47: one reach rule: spent stages fetched from the sea and the fleet\'s salvage use recoveryReach/recoveryDist; just inside the reach fetched, just past it not, at fleet levels 0-2, as the landing verdict says',
    ok && one, rows.join(' · ') + ` · one rule in the source ${one}`);
  for (const k of Object.keys(P)) if (!(k in keepProg)) delete P[k]; Object.assign(P, keepProg);
  api.HOOK.news = news0; api.S = keepS; api.t = keepT;   // put back: later shards see the state they had
  // the legend: its layout is pure (recLegLayout); text measured at 0.55 em a character, a little wide for a sans
  const lsrc = cut(H, 'function recLegLayout(', '\nconst recLegOn'), rsrc = cut(H, 'const REC_LEG=', '\nlet recLegShut');
  const lay = lsrc && new Function(lsrc + ';return recLegLayout')(), legRows = rsrc && new Function('recoveryReach', rsrc + ';return REC_LEG')(() => 1500e3)();
  const tw = (t, f) => t.length * f * 0.55, L = [];
  let ok2 = !!lay && Array.isArray(legRows) && legRows.length === 6;
  for (const [iw, ih] of [[1280, 720], [1024, 600], [1920, 1080]]) { if (!ok2) break;
    const a = lay(iw, ih, legRows, true, tw), z = lay(iw, ih, legRows, false, tw);
    ok2 = ok2 && a.h <= 0.2 * ih && a.w <= 0.2 * iw && a.fs <= 10.5 && a.x + a.w <= iw && a.y + a.h <= ih && z.h <= 2 * z.fs && z.w < a.w;
    L.push(`${iw}×${ih}: ${Math.round(a.w)}×${Math.round(a.h)} px at ${a.fs.toFixed(1)} px (${(100 * a.h / ih).toFixed(0)}% high), folded ${Math.round(z.w)}×${Math.round(z.h)}`); }
  const wired = H.includes('if(recLegOn(era)){const g=recLegRect();put.push(') && H.includes('else if(recLegOn(era))recLegDraw(o,recLegRect())') && H.includes('recLegToggle();drag=null')
    && H.includes("c:L.c2||L.c,o:0,plate:1") && /if\(T\.plate\)\{[\s\S]{0,400}P\.find\(/.test(H) && H.includes('if(MAP_PUT.some(') && H.includes('const c=ovPx()');
  check('flow-47: the Recovery legend is compact (under a fifth of the window, ≤ 10.5 px type, folds to one line), sized in CSS pixels; the verdict under the X is on a plate and moves off labels and the legend; powers\' names give way to it',
    ok2 && wired, L.join(' · ') + ` · wired ${wired}`);
}

// flow-48. Map overlay text the same size at any render scale (flow, QUEUE Q539; from Q536). The overlay is drawn in the 3D
// view's pixels (W = innerWidth·min(dpr,1.5)·RS), so a size of N·min(dpr,1.5) grew by 1/RS when the adaptive resolution
// dropped on a slow GPU (×2.9 at RS 0.35: the X's labels, cities, powers' names, node handles, the readout). Every overlay
// mark and text is now sized by one helper, ovPx() (W/innerWidth, app/render.js): N·ovPx() is N CSS px at any RS. Source:
// nothing sizes from min(devicePixelRatio…) but the canvases themselves; computed: 12 px type is 12 CSS px at RS 1 and 0.35.
{
  const H = html.replace(/\r\n/g, '\n'), B = readFileSync(new URL('./builder.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  // the only min(devicePixelRatio…) left: the 3D view's size, the overlay canvas's size, the mission track's own canvas
  const allowed = [/const dpr=Math\.min\(devicePixelRatio\|\|1,1\.5\)\*RS,w=Math\.round\(innerWidth\*dpr\)/, /const od=Math\.min\(devicePixelRatio\|\|1,2\),ow=/, /^function mcTrackDraw\(\)/];
  const stray = (H + '\n' + B).split('\n').filter(l => /min\(devicePixelRatio/.test(l) && !allowed.some(r => r.test(l.trim()))).map(l => l.trim().slice(0, 60));
  const drawers = { 'drawMap and the flight markers': cut(H, '// ---- 2D overlay', '\nfunction nuToT('), atlasOverlay: cut(H, 'function atlasOverlay(', '\nfunction eraInk('),
    drawEraMap: cut(H, 'function drawEraMap(', '\nfunction gateMsg('), recLegRect: cut(H, 'function recLegRect(', '\nfunction recLegDraw('), rvLabels: cut(H, 'function rvLabels(', '\n'),
    'map picking': cut(H, 'const toCv=', '\nfunction pickOrbit') + cut(H, 'function pickOrbit(', '\n'), 'node handle drag': cut(H, 'if(hDrag&&S.node){', '\n'), 'builder overlay': cut(B, 'const DPR=', '\n') };
  const missing = Object.entries(drawers).filter(([, s]) => !s || !s.includes('ovPx()')).map(([n]) => n);
  // no fixed-size font in the map's drawers (a font is N·k, k = ovPx())
  const fixed = [drawers['drawMap and the flight markers'], drawers.atlasOverlay, drawers.drawEraMap].join('\n').match(/font=`(?:bold |600 )?\d+(?:\.\d+)?px/g) || [];
  check('flow-48: every map overlay text and mark sizes from one helper, ovPx(), not min(devicePixelRatio…) (the X\'s labels, cities, powers\' names, node handles, the readout, the notebook/terminal maps, the flight markers, the rover yard, the builder)',
    !stray.length && !missing.length && !fixed.length && /function ovPx\(w=W,iw=innerWidth\)\{return w\/iw\}/.test(H),
    `stray ${stray.length ? stray.join(' | ') : 'none'} · without the helper ${missing.join(', ') || 'none'} · fixed fonts ${fixed.join(' ') || 'none'}`);
  // computed: the 3D view's width as render() sets it, the helper from the source, 12 px type at RS 1 and 0.35, dpr 1 and 2
  const ovPx = new Function(cut(H, 'function ovPx(', '\n') + ';return ovPx')(), iw = 1280, rows = [];
  let same = /const dpr=Math\.min\(devicePixelRatio\|\|1,1\.5\)\*RS,w=Math\.round\(innerWidth\*dpr\)/.test(H);
  for (const dpr of [1, 2]) for (const RS of [1, 0.35]) {
    const W = Math.round(iw * Math.min(dpr, 1.5) * RS), css = u => 12 * u * iw / W;   // drawing units → CSS px (the overlay spans the window)
    const now = css(ovPx(W, iw)), was = css(Math.min(dpr, 1.5));
    same = same && Math.abs(now - 12) < 0.05; rows.push(`dpr ${dpr} RS ${RS}: ${now.toFixed(2)} CSS px (was ${was.toFixed(1)})`); }
  check('flow-48: the helper keeps 12 px type at 12 CSS px at RS 1 and RS 0.35 (dpr 1 and 2); before, it grew to ~34 px at RS 0.35', same, rows.join(' · '));
}

// flow-49. A cue when a stage still attached has run dry (flow, QUEUE Q538; from Q537). A pilot who keeps the Crewed Lunar's
// four empty boosters (~10 t) through the core's last 62 s levels off in the air. spentCue (sim/flight.js): the next staging
// event is a drop, everything it drops is dry (a lit engine, none drawing fuel, no fuel left) and has been for 2 s; then
// the staging list's row lights ("empty: drop them (Space)") and one line goes to the message area, once per stage. Flown on
// the standard climb (flat by 54, then the ◇): boosters kept (staging only when every engine is out, flow-41's flier), the
// cue comes ~2 s after their burnout, names them and clears when staged; staged as designed it never shows; a drop that
// would take a burning engine with it, or a next event that drops nothing, gets none. Never stages by itself.
{
  const T = api.TELLUS, D = 180 / Math.PI, P = api.PROG, keepProg = structuredClone(P), keepS = api.S, keepT = api.t, F0 = api.FLEET.slice();
  const keepNews = api.HOOK.news; api.HOOK.news = () => {};
  const fly = (Pn, designed, at) => { api.t = 0; const s = api.newShip(api.PRESETS[Pn]); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
    let n = 0, out = 'lost', on = 0, longest = 0, raw = null, cue = null, says = 0, auto = 0; const R = { s };
    while (s.alive && n++ < 300000) { const h = len(s.r) - T.R, f = api.localFrame(s.r), G = api.turnGuide(s), pad = h < 2000 && !G;
      const own = G ? G.ph === 'climb' : h < T.atm, x = Math.min(1, Math.max(0, (h - 286) / (54000 - 286))), p = 90 * (1 - Math.pow(x, 0.6)) / D;
      const Y = own ? norm(add(mul(f.e, Math.cos(p)), mul(f.up, Math.sin(p)))) : G ? G.u : norm(sub(s.v, api.surfVel(T, s.r))), X = norm(cross(Y, f.n));
      s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; s.throttle = G && G.ph === 'coast' ? 0 : G || pad || h < T.atm ? 1 : 0;
      const el = elements(s.r, s.v, T.mu); if (!G && el.pe - T.R > T.atm) { out = 'orbit'; break; }
      if (!G && !pad && dot(s.v, s.r) < 0 && h < T.atm * 0.9) { out = 'fell'; break; }
      if (s.evIdx < s.events.length && s.throttle > 0 && (api.activeEngines(s).length === 0 || designed && api.dvRemaining(s).cur <= 0.5)) api.stage(s);
      const e0 = s.evIdx; api.advPhys(s); if (s.evIdx !== e0) auto++;   // the sim staging by itself (it mustn't)
      const d = api.spentStage(s), c = api.spentCue(s);
      if (d && !raw) raw = { t: api.t, i: d.i, h };
      if (c) { on += api.DT; longest = Math.max(longest, on); if (c.say) says++; if (!cue) cue = { t: api.t, ...c }; } else on = 0;
      if (at && at(s, R, d, c)) break; }
    return Object.assign(R, { out: s.alive ? out : 'burned up', longest, raw, cue, says, auto, left: api.dvRemaining(s).tot }); };
  // boosters kept: the cue lit for 5 s, then the pilot stages; 5 s on, done
  const K = fly('Crewed Lunar', false, (s, R, d, c) => {
    if (c && !R.lit) R.lit = { t: api.t, ev: s.evIdx };
    if (R.lit && !R.staged && api.t - R.lit.t > 5) {   // before staging: a next event that drops nothing gets no cue
      const ev = s.events[s.evIdx]; s.events[s.evIdx] = { ...ev, decouple: [] }; R.noDrop = api.spentStage(s); s.events[s.evIdx] = ev;
      R.staged = { t: api.t, ev: s.evIdx, what: s.segs[ev.decouple[0]].label }; api.stage(s); R.after = api.spentCue(s); }
    if (R.staged && !R.cleared && api.t - R.staged.t > 0.5) R.cleared = { cue: api.spentCue(s), ev: s.evIdx };
    return R.staged && api.t - R.staged.t > 5; });
  // a drop that would take a burning engine: as the boosters run dry, one of the four gets 0.5 t back
  const B = fly('Crewed Lunar', false, (s, R, d) => {
    if (d && !R.fed) { const tk = s.parts.find(p => p.on && p.seg === s.events[d.i].decouple[0] && p.cap && p.cap.fuel > 0.5); if (tk) { tk.res.fuel = 0.5; R.fed = { t: api.t }; } }
    if (R.fed) { const e = s.events[s.evIdx]; R.burning = R.burning || api.activeEngines(s).some(p => e.decouple.includes(p.seg)); }
    return R.fed && api.t - R.fed.t > 8; });
  const S0 = fly('Crewed Lunar', true);
  // physStep's old one-liner ("boosters empty — stage to drop them") now only for a crossfed group whose engines run on
  // (the Crossfeed), so a burnt-out stage gets one line, not two
  const keepMsg = api.HOOK.msg, M = []; api.HOOK.msg = m => M.push(m);
  const K2 = fly('Crewed Lunar', false, () => api.t > 110), kM = M.splice(0), A = fly('Crossfeed', false, () => api.t > 60), aM = M.splice(0);
  api.HOOK.msg = keepMsg;
  const one = !kM.some(m => /stage to drop them/.test(m)) && kM.includes('Booster burnout') && K2.says === 1 && aM.some(m => /^boosters empty — stage to drop them$/.test(m)) && A.says === 0;
  const kept = K.raw && K.cue && K.cue.i === 1 && K.cue.what === 'boosters ×4' && K.cue.many && K.cue.t - K.raw.t <= 3 && K.says === 1
    && K.staged && K.staged.ev === 1 && !K.after && K.cleared && !K.cleared.cue && K.noDrop === null && K.auto === 0;
  const burn = B.fed && B.burning && B.longest === 0 && B.says === 0;
  const designed = S0.out === 'orbit' && S0.longest <= 2 && S0.says === 0 && S0.auto === 0;
  const H = html, ui = H.includes('function dryHint(){const c=S&&mode===\'flight\'?spentCue(S):null') && H.includes('empty — Space drops ${c.many?\'them\':\'it\'} (stage ${c.i+1})')
    && H.includes('else if(!g.flamed&&!g.dryNote&&next&&next.decouple.includes(k)') && one
    && H.includes('<div class="ln dryc">empty: drop ${x.dry.many?\'them\':\'it\'} (Space)</div>') && /#stages \.stg\.dry \.tok\.drop\{[^}]*var\(--ph\)/.test(H) && H.includes('circHint();dryHint();') && H.includes("if(dryKey){const d=spentStage(S);if(d)out.Fuel={lv:'amber'");   // (Q477) the box's drop token lit, and the Fuel lamp
  check('flow-49: a spent stage still attached: kept, the Crewed Lunar\'s dry boosters get the cue within ~2 s of burnout (named, once), cleared when staged; staged as designed it never shows; none when the drop takes a burning engine or drops nothing; never auto-stages; wired (the lit row, the message)',
    kept && burn && designed && ui,
    `kept: boosters dry at ${K.raw ? `${K.raw.t.toFixed(1)} s, ${(K.raw.h / 1e3).toFixed(1)} km` : '—'}, cue ${K.cue ? `at ${K.cue.t.toFixed(1)} s ("${K.cue.what}", stage ${K.cue.i + 1})` : 'never'}, said ${K.says}×, staged at ${K.staged ? K.staged.t.toFixed(1) : '—'} s → cleared ${K.cleared ? !K.cleared.cue : '—'}, no-drop event ${K.noDrop === null ? 'quiet' : 'cued'}`
      + ` · one booster fed 0.5 t: burning ${!!B.burning}, cue ${B.longest.toFixed(1)} s · staged as designed: ${S0.out}, ${S0.left.toFixed(0)} m/s left, cue at most ${S0.longest.toFixed(1)} s · auto-staged ${K.auto + B.auto + S0.auto} · messages kept: ${kM.join(" / ")}; Crossfeed: ${aM.filter(m => /empty/.test(m)).join(" / ") || "none"} · wired ${ui}`);
  api.HOOK.news = keepNews; for (const k of Object.keys(P)) if (!(k in keepProg)) delete P[k]; Object.assign(P, keepProg);
  api.S = keepS; api.t = keepT; api.FLEET.length = 0; api.FLEET.push(...F0);   // put back: later shards see the state they had
}

// flow-50. A toppled lander on screen (flow, QUEUE Q527; from Q508). Seen in the game: it lies on the ground, still, framed;
// the Debrief and news read right. What read wrong: nothing said which parts the fall put out of use, the Fleet tab didn't
// say it lies on its side, and the map drew a landed craft's own "orbit" (its ground turning) with "Impact in 1s". Now
// tipState (sim/flight.js) feeds the flight's "On its side" card: buried antennas, wings, cameras and why each is out (no
// sky, no sun, no view), alike ones grouped; broken and damaged parts. Its own sim, as vehicle-38's drop (nothing shared).
{
  const D = new Function(src + 'return {newShip,toV2,HOOK,SELENE,fromPF,groundAlt,terrainSlope,surfaceAt,surfaceHit,surfVel,qFromBasis,physStep,DT,footPoints,tipSpeed,tipState,recNew,len,norm,add,mul,cross,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  Object.assign(D.HOOK, { msg: () => {}, boom: () => {}, rebuild: () => {}, news: () => {}, debris: () => {} });
  const B = D.SELENE, DG = Math.PI / 180, U = (la, lo) => [Math.cos(la * DG) * Math.cos(lo * DG), Math.sin(la * DG), Math.cos(la * DG) * Math.sin(lo * DG)];
  let u = null; for (let la = -30; la <= 30 && !u; la += 0.5) for (let lo = -60; lo < 60; lo += 0.5) { const w = U(la, lo); if (D.surfaceHit(D.surfaceAt(B, w), w, B) > 0) continue; if (D.terrainSlope(B, w) < 0.02) { u = w; break; } }
  const des = D.toV2(['sci', 'core', 't1', 'wren']), fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  fd(des.root, 't1').c.push({ k: 'whip', at: { y: 0.5, a: 0, n: 1 }, c: [] }, { k: 'whip', at: { y: 0.5, a: Math.PI, n: 1 }, c: [] }, { k: 'wpanel', at: { y: 0.3, a: 0, n: 1 }, c: [] }, { k: 'wpanel', at: { y: 0.3, a: Math.PI, n: 1 }, c: [] });
  D.t = 0; const s = D.newShip(des); D.S = s; Object.assign(s, { landed: false, body: B, sas: false, throttle: 0 }); s.rec = D.recNew(); s.rec.launched = true;
  const vt = D.tipSpeed(s, B.mu / B.R ** 2), fy = Math.min(...D.footPoints(s).map(f => f.pt[1])) - s.cm[1];
  s.r = D.fromPF(B, D.mul(u, B.R + D.groundAlt(B, u) - fy + 0.2), 0); const up = D.norm(s.r), e = D.norm(D.cross([0, 1, 0], up));
  s.v = D.add(D.surfVel(B, s.r), D.add(D.mul(up, -1), D.mul(e, 1.5 * vt))); s.q = D.qFromBasis(e, up, D.cross(e, up)); s.w = [0, 0, 0];
  for (let i = 0; i < 40 / D.DT && s.alive && !s.landed; i++) D.physStep(s, D.DT);
  const T = D.tipState(s), up0 = D.tipState(D.newShip(des));
  const w2 = s.parts.find(p => p.on && p.d.key === 'whip' && !p.buried); if (w2) w2.buried = true; const T2 = D.tipState(s); if (w2) w2.buried = false;
  check('flow-50: a lander on its side says what the fall put out of use: the buried whip (no sky) and wing (no sun), the damaged parts with how much; alike ones grouped; an upright craft lists nothing',
    s.alive && !!s.tipped && T.under.includes('whip antenna: no sky') && T.under.includes('solar wing: no sun') && T.under.length === 2 && T.broke.length === 0
      && T.hurt.length === s.tipped.hurt && T.hurt.every(h => /^[a-z ]+ \d+ %$/.test(h)) && T2.under.includes('2 × whip antenna: no sky')
      && !up0.under.length && !up0.broke.length && !up0.hurt.length,
    `${s.alive ? `under: ${T.under.join(' · ')}; damaged: ${T.hurt.join(', ') || 'none'}; broken: ${T.broke.join(', ') || 'none'}; both whips: ${T2.under.join(' · ')}` : s.lossWhy}`);
  const H = html;
  check('flow-50: wired: the "On its side" card (tipRows), the Fleet tab\'s "on its side", no own trajectory on the map once landed; (Q545) no "Stuck" line or refusal any more, a "Righting" hint instead',
    H.includes("{id:'tipped',title:'On its side',rows:()=>tipRows()}") && H.includes('function tipRows(){if(!S.alive||!S.landed||!S.tipped)return[];const T=tipState(S);')
      && H.includes("${q.bodyName}${q.tipped?' · <span class=\"warn\">on its side</span>':''}") && H.includes('if(!S.landed)drawPatches(gateLegs(predCache.p,labels)')
      && !H.includes('TIP_NO') && !H.includes("['Stuck',") && H.includes("['Righting','<span class=\"dim\">thrust, RCS or the wheels</span>']"));
}

// flow-51. A wing under a toppled lander stays folded; the map's body names sit on their bodies (flow, QUEUE Q540, Q541;
// from Q527). On its side, P unfolded a wing lying under the hull (drawn into the ground). Now a deployable pressed under it
// (p.buried) stays folded and says why ("the solar wing is pinned under it"); the others unfold, by P, a group or a stage.
// (Staging and thrust on its side are left to the simulation: Q545.) The map put a body's dot and name at bodyPos + 1.3 R in
// world y: zoomed in, off the disc; now the dot is the centre and the name sits over the limb (bodyRadPx, app/render.js).
// The same drop as flow-50, its own sim.
{
  const D = new Function(src + 'return {newShip,toV2,HOOK,SELENE,fromPF,groundAlt,terrainSlope,surfaceAt,surfaceHit,surfVel,qFromBasis,physStep,DT,footPoints,tipSpeed,recNew,len,norm,add,mul,cross,wingOp,legOp,agFire,stage,pinned,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  const M = []; Object.assign(D.HOOK, { msg: m => M.push(m), boom: () => {}, rebuild: () => {}, news: () => {}, debris: () => {} });
  const B = D.SELENE, DG = Math.PI / 180, U = (la, lo) => [Math.cos(la * DG) * Math.cos(lo * DG), Math.sin(la * DG), Math.cos(la * DG) * Math.sin(lo * DG)];
  let u = null; for (let la = -30; la <= 30 && !u; la += 0.5) for (let lo = -60; lo < 60; lo += 0.5) { const w = U(la, lo); if (D.surfaceHit(D.surfaceAt(B, w), w, B) > 0) continue; if (D.terrainSlope(B, w) < 0.02) { u = w; break; } }
  const des = D.toV2(['sci', 'core', 't1', 'wren']), fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  fd(des.root, 't1').c.push({ k: 'whip', at: { y: 0.5, a: 0, n: 1 }, c: [] }, { k: 'whip', at: { y: 0.5, a: Math.PI, n: 1 }, c: [] }, { k: 'wpanel', at: { y: 0.3, a: 0, n: 1 }, c: [] }, { k: 'wpanel', at: { y: 0.3, a: Math.PI, n: 1 }, c: [] });
  D.t = 0; const s = D.newShip(des); D.S = s; Object.assign(s, { landed: false, body: B, sas: false, throttle: 0 }); s.rec = D.recNew(); s.rec.launched = true;
  const vt = D.tipSpeed(s, B.mu / B.R ** 2), fy = Math.min(...D.footPoints(s).map(f => f.pt[1])) - s.cm[1];
  s.r = D.fromPF(B, D.mul(u, B.R + D.groundAlt(B, u) - fy + 0.2), 0); const up = D.norm(s.r), e = D.norm(D.cross([0, 1, 0], up));
  s.v = D.add(D.surfVel(B, s.r), D.add(D.mul(up, -1), D.mul(e, 1.5 * vt))); s.q = D.qFromBasis(e, up, D.cross(e, up)); s.w = [0, 0, 0];
  for (let i = 0; i < 40 / D.DT && s.alive && !s.landed; i++) D.physStep(s, D.DT);
  const W = s.parts.filter(p => p.on && p.d.key === 'wpanel'), Wb = W.find(p => p.buried), Wu = W.find(p => !p.buried);
  // P: the free wing unfolds, the buried one stays folded and the message says why; folded again; then both pinned: nothing moves
  M.length = 0; const n1 = D.wingOp(s, 'out'), m1 = M.join(' | '), ok1 = n1 === 1 && !!Wu && !!Wu.dep && !!Wb && !Wb.dep && /the solar wing is pinned under it/.test(m1);
  let n2 = -1, m2 = '', n3 = -1, ok2 = false, ok3 = false;
  if (Wu && Wb) { D.wingOp(s, 'in'); Wu.buried = true; M.length = 0; n2 = D.wingOp(s, 'out'); m2 = M.join(' | '); ok2 = n2 === 0 && W.every(p => !p.dep) && /^2 solar wings are pinned under it: they stay folded$/.test(m2);
    M.length = 0; n3 = D.agFire(s, 'sol'); ok3 = n3 === 0 && W.every(p => !p.dep) && /pinned under it/.test(M.join());   // the stock group (P's) and the Unfold button take the same path
    Wu.buried = false; }
  check('flow-51: on its side, a wing pressed under the hull stays folded and says why ("the solar wing is pinned under it"); the free one unfolds; with both under it, P and the Solar panels group move nothing',
    s.alive && !!s.tipped && ok1 && ok2 && ok3, `${s.alive ? `P: ${n1} out, "${m1}"; both under: "${m2}"; group: ${n3}` : s.lossWhy}`);
  // a stage of action groups only (Solar panels): the free wing unfolds, the buried one doesn't; an upright craft pins nothing
  const i0 = s.evIdx, harm = { decouple: [], ignite: [], ag: ['sol'] };
  s.events.splice(i0, 0, harm); M.length = 0; D.stage(s); const okH = s.evIdx === i0 + 1 && !!Wu && !!Wu.dep && !!Wb && !Wb.dep && /pinned under it/.test(M.join());
  s.events.splice(i0, 1); s.evIdx = i0; D.wingOp(s, 'in');
  const s2 = D.newShip(des); s2.landed = true; s2.parts.forEach(p => { p.buried = true; }); const okU = !s2.parts.some(p => D.pinned(s2, p));
  check('flow-51: a staged action group on its side unfolds the free wing and leaves the pinned one; a buried flag without s.tipped pins nothing',
    okH && okU, `stage ${okH} · upright ${okU}`);
  const H = html.replace(/\r\n/g, '\n');
  check('flow-51: wired: the Unfold button says when all it could unfold is pinned; legs and action groups leave pinned parts folded',
    H.includes("pin=!out&&f.length&&f.every(p=>pinned(S,p)),t=pin?`${nm} pinned under it`") && H.includes("if(dn&&pinned(s,p))pin.push(p);else{p.dep=dn;p.depT=simT;n++}")
      && H.includes("if(out&&(unfolds(p.d)||p.d.kind==='leg')&&pinned(s,p)){pin.push(p);continue}"));
  // Q541, computed: a body seen close and off-axis from a tilted camera, projected as render() does. The dot is the projected
  // centre; the name sits 8 px over the limb (bodyRadPx: the disc's true radius on screen); the old anchor, 1.3 R up in world y,
  // was well off the disc
  const cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const bodyRadPx = new Function(cut(H, 'function bodyRadPx(', '\n') + ';return bodyRadPx')();
  const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
  const Wd = 1280, Hd = 800, tanY = Math.tan(0.45), tanX = tanY * Wd / Hd, Rb = 1.0e6, cen = [3e8, 0, 1e8], camW = [cen[0] - 2.2e6, cen[1] + 2.6e6, cen[2] + 1.4e6];
  const Fw = nz(V([cen[0] + 4e5, cen[1], cen[2] - 3e5], camW)), Rr = nz(cr(Fw, [0, 1, 0])), Uu = cr(Rr, Fw);
  const project = p => { const q = V(p, camW), z = dt(q, Fw); return z <= 0 ? null : [Wd / 2 * (1 + dt(q, Rr) / (z * tanX)), Hd / 2 * (1 - dt(q, Uu) / (z * tanY))]; };
  const c = project(cen), d = Math.hypot(...V(cen, camW)), rp = bodyRadPx(Rb, d, Hd, tanY);
  let lim = 0; const vd = nz(V(cen, camW)), a1 = nz(cr(vd, [0, 1, 0])), a2 = cr(a1, vd), ca = Rb / d, sa = Math.sqrt(1 - ca * ca);   // the limb: the tangent circle seen from the camera
  for (let i = 0; i < 360; i++) { const t = i * DG, P = [0, 1, 2].map(j => cen[j] - vd[j] * Rb * ca + (a1[j] * Math.cos(t) + a2[j] * Math.sin(t)) * Rb * sa), q = project(P); lim += Math.hypot(q[0] - c[0], q[1] - c[1]) / 360; }
  const old = project([cen[0], cen[1] + 1.3 * Rb, cen[2]]), oldOff = Math.hypot(old[0] - c[0], old[1] - c[1]) / lim, txtY = c[1] - (rp + 8);
  check('flow-51: the map\'s body label: its dot is the body\'s projected centre and its name 8 px over the limb (bodyRadPx within 3 % of the drawn disc, close and off-axis); the old anchor, 1.3 R up in world y, sat off the disc',
    H.includes("...BODIES.map(b=>({p:bodyPos(b,simT),mark:'body',R:b.R,") && H.includes("L.mark==='body'?bodyRadPx(L.R,len(sub(L.p,camW)),H,tanY)+8*k") && H.includes('const rp=bodyRadPx(b.R,d,H,tanY);')
      && Math.abs(rp / lim - 1) < 0.03 && txtY < c[1] - lim && txtY > c[1] - lim - 20 && oldOff > 1.1,
    `disc ${lim.toFixed(0)} px, bodyRadPx ${rp.toFixed(0)} px; name ${(c[1] - txtY).toFixed(0)} px over the centre; the old anchor ${oldOff.toFixed(2)} radii from it`);
}

// flow-61. Near the ground, retrograde hands over to stability (flow, QUEUE Q544; PLAYTEST #150, Caio: "when the rocket is
// near land and navigation is in retrograde, it should toggle back to stability mode bc or else it's very easy for it to
// accidentally flip"). A scripted powered descent on SAS retrograde (120 m, 6 m/s down, 1 m/s drift; a 3 m hover for 8 s,
// then down at ~0.9 m/s) on Nyx and Selene. With the hand-over off, retrograde swings once the speed is a few tenths of a
// m/s and the lander leans 25–50° in the last 10 m. With it, under 3 m/s within 50 m SAS switches to Stability (upright if it
// leans past 3°), says so once, stays there to touchdown, and the lander stays within a few degrees of upright. Own sim.
{
  const D = new Function(src + 'return {set HAND(v){SAS_HAND_H=v},newShip,toV2,HOOK,SELENE,NYX,fromPF,groundAlt,terrainSlope,surfaceAt,surfaceHit,surfVel,qFromBasis,physStep,contactStep,DT,recNew,len,norm,add,mul,cross,dot,sub,qrot,groundGap,speedRef,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  const M = [], H0 = 50; let sasN = 0; Object.assign(D.HOOK, { msg: m => M.push(m), sas: () => sasN++, boom: () => {}, rebuild: () => {}, news: () => {}, debris: () => {} });
  const DG = Math.PI / 180, U = (la, lo) => [Math.cos(la * DG) * Math.cos(lo * DG), Math.sin(la * DG), Math.cos(la * DG) * Math.sin(lo * DG)];
  const flat = B => { for (let la = -30; la <= 30; la += 0.5) for (let lo = -60; lo < 60; lo += 0.5) { const u = U(la, lo); if (D.surfaceHit(D.surfaceAt(B, u), u, B) > 0) continue; if (D.terrainSlope(B, u) < 0.02) return u; } };
  const des = D.toV2(['sci', 'core', 't1', 'wren']), HAND = /Near the ground: retrograde → stability/;
  // a lander h m up, falling at vz with drift sideways, pointed retrograde, SAS on retrograde, its engine lit
  const place = (B, h, vz, drift) => { D.t = 0; const u = flat(B), s = D.newShip(des); D.S = s; Object.assign(s, { landed: false, body: B, sas: true, sasMode: 'retro', throttle: 0, hold: null });
    s.rec = D.recNew(); s.rec.launched = true; s.segs.forEach(g => { g.ignited = true; }); M.length = 0; sasN = 0;
    s.r = D.fromPF(B, D.mul(u, B.R + D.groundAlt(B, u) + h), 0); const up = D.norm(s.r), e = D.norm(D.cross([0, 1, 0], up));
    s.v = D.add(D.surfVel(B, s.r), D.add(D.mul(up, -vz), D.mul(e, drift))); const Y = D.norm(D.mul(D.sub(s.v, D.surfVel(B, s.r)), -1)), X = D.norm(D.cross(Y, e));
    s.q = D.qFromBasis(X, Y, D.cross(X, Y)); s.w = [0, 0, 0]; return s; };
  const tiltOf = s => Math.acos(Math.min(1, D.dot(D.qrot(s.q, [0, 1, 0]), D.norm(s.r)))) / DG;
  // the descent: a sink-rate law on the throttle (as the procedures' landing flies it), engine off at first contact
  const fly = (B, on) => { D.HAND = on ? H0 : -1e9; const s = place(B, 120, 6, 1); let n = 0, t10 = 0, tA = 0, hov0 = null, at = null, back = false;
    while (s.alive && !s.landed && n++ < 200 / D.DT) {
      const gap = D.groundGap(s), up = D.norm(s.r), vr = D.speedRef(s).v, vz = D.dot(vr, up), g = B.mu / D.dot(s.r, s.r), ct = Math.max(0.3, D.dot(D.qrot(s.q, [0, 1, 0]), up));
      if (gap < 4 && hov0 == null) hov0 = D.t; const vd = hov0 != null && D.t < hov0 + 8 ? 0.6 * (3 - gap) : -Math.min(8, 0.6 + 0.1 * Math.max(0, gap));
      s.throttle = s.inContact ? 0 : Math.min(1, Math.max(0, (g + 1.5 * (vd - vz)) / (18000 / s.mass * ct)));
      const tl = tiltOf(s); if (gap < 10) t10 = Math.max(t10, tl); if (at) { tA = Math.max(tA, tl); if (s.sasMode !== 'stab') back = true; }
      D.physStep(s, D.DT); D.contactStep(s, D.DT); if (!at && s.sasHand) at = { gap, v: D.len(vr), tilt: tl }; }
    return { s, t10, tA, at, back, msgs: M.filter(m => HAND.test(m)).length, sasN, end: tiltOf(s) }; };
  const runs = [D.NYX, D.SELENE].map(B => ({ B, off: fly(B, false), on: fly(B, true) }));
  const txt = r => `${r.s.alive ? r.s.landed ? 'landed' : 'flying' : r.s.lossWhy}, ≤${r.t10.toFixed(1)}° in the last 10 m, ${r.end.toFixed(1)}° at rest`;
  check('flow-61: with the hand-over off, a lander on retrograde hold leans past 20° in its last 10 m on Nyx and on Selene (retrograde swings as the speed goes to zero)',
    runs.every(r => r.off.t10 > 20 && r.off.msgs === 0), runs.map(r => `${r.B.name}: ${txt(r.off)}`).join(' · '));
  check('flow-61: with it, under 3 m/s within 50 m SAS hands retrograde over to Stability, once, says so once, redraws the buttons, never switches back; the lander stays within 5° of upright and rests upright',
    runs.every(({ on: r }) => r.s.alive && r.s.landed && !r.s.tipped && r.at && r.at.gap < H0 && r.at.v < 3 && r.msgs === 1 && r.sasN === 1 && !r.back && r.s.sasMode === 'stab' && r.t10 < 5 && r.tA < Math.max(5, r.at.tilt + 1) && r.end < 3),
    runs.map(({ B, on: r }) => `${B.name}: at ${r.at ? `${r.at.gap.toFixed(0)} m, ${r.at.v.toFixed(1)} m/s, leaning ${r.at.tilt.toFixed(1)}°` : 'never'}; ≤${r.tA.toFixed(1)}° after; ${txt(r)}; ${r.msgs} message(s)`).join(' · '));
  // the hold it picks: leaning past 3°, the local vertical; within it, the attitude it has. Retrograde picked again there is
  // the pilot's call (no second hand-over) until the craft is clear (over 6 m/s or 100 m); a procedure is left alone
  D.HAND = H0; let s = place(D.NYX, 20, 2, 1); D.physStep(s, D.DT); const upH = s.sasMode === 'stab' && D.dot(s.hold, D.norm(s.r)) > 0.99999;
  s.sasMode = 'retro'; for (let i = 0; i < 20; i++) D.physStep(s, D.DT); const kept = s.sasMode === 'retro' && M.filter(m => HAND.test(m)).length === 1;
  s.v = D.add(s.v, D.mul(D.norm(s.r), 10)); D.physStep(s, D.DT); const clear = !s.sasHand;
  s = place(D.NYX, 20, 2, 0); const Y0 = D.qrot(s.q, [0, 1, 0]); D.physStep(s, D.DT); const own = s.sasMode === 'stab' && D.dot(s.hold, Y0) > 0.99999;
  s = place(D.NYX, 20, 2, 1); s.proc = { done: false }; D.physStep(s, D.DT); const proc = s.sasMode === 'retro' && !s.sasHand;
  s = place(D.NYX, 20, 2, 1); s.sasMode = 'pro'; D.physStep(s, D.DT); const pro = s.sasMode === 'pro';
  check('flow-61: the hold is upright when leaning past 3°, the attitude it has within it; Retrograde re-picked near the ground is kept (no second message) until clear; procedures and other modes are left alone',
    upH && kept && clear && own && proc && pro, `upright ${upH}, own attitude ${own}, re-picked kept ${kept}, cleared ${clear}, procedure ${proc}, prograde ${pro}`);
  const Hs = html.replace(/\r\n/g, '\n');
  check('flow-61: wired: the page redraws the SAS buttons on HOOK.sas; physStep runs the hand-over before the control law; it is in the tape fingerprint',
    Hs.includes('HOOK.sas=()=>renderSAS();') && Hs.includes('  sasNearGround(s);   // (Q544)') && /sasTarget,velFrame,sasNearGround\]/.test(Hs));
}
// flow-52. Two planets close on the map's ring share one label (flow, QUEUE Q192; v1.99's open end). The overlap rule
// (PLAYTEST #31) dropped one planet's label in a conjunction and left a nameless dot; mergePlanetTexts (app/render.js)
// now joins them, `Hesper, Astraea`, and three in a row join the same way. Planets apart keep their own labels, and a
// label that isn't a planet's is never merged. Computed on mergePlanetTexts with 7 px per character, 13 px high.
{
  const H = html.replace(/\r\n/g, '\n'), i = H.indexOf('function mergePlanetTexts('), fsrc = i < 0 ? '' : H.slice(i, H.indexOf('\nfunction ', i + 10));
  const merge = fsrc ? new Function(fsrc + 'return mergePlanetTexts;')() : null, w = t => t.length * 7, P = (n, x, y) => ({ t: `${n} · ~150 days there`, x, y, o: 5 });
  const run = T => { merge(T, w, 13); return T.map(t => t.t); };
  const two = merge && run([P('Hesper', 300, 200), P('Astraea', 330, 205), P('Enyo', 700, 200)]);
  const three = merge && run([P('Hesper', 300, 200), P('Astraea', 360, 200), P('Erebus', 420, 200)]);
  const other = merge && run([{ t: 'Selene', x: 300, y: 200, o: 1 }, P('Hesper', 305, 200)]);
  check('flow-52: two planets close on the map share one label (`Hesper, Astraea`), three in a row too; planets apart keep theirs, and a body\'s label is never merged into a planet\'s',
    !!merge && /^\s*mergePlanetTexts\(texts,/m.test(H) && two.join('|') === 'Hesper, Astraea|Enyo · ~150 days there' && three.join('|') === 'Hesper, Astraea, Erebus'
      && other.join('|') === 'Selene|Hesper · ~150 days there',
    merge ? `${two.join(' / ')}; ${three.join(' / ')}; ${other.join(' / ')}` : 'no mergePlanetTexts');
}

// flow-53. The pad calendar's window bar (flow, QUEUE Q211; from Q185 v1.104): a dispatch built and held on the pad for
// its window has its own bar, hatched amber and dashed (.cbar.window, both palettes), saying "held for its window" (its
// title keeps the whole line); and a bar's padding and border no longer add to its width (box-sizing), so a booking
// ends on its day and doesn't run under the next bar. Computed on netCalHTML (app/network.js) with a stub PROG.
{
  const H = html.replace(/\r\n/g, '\n'), i = H.indexOf('function netCalHTML('), fsrc = i < 0 ? '' : H.slice(i, H.indexOf('\n//', i));
  const cal = fsrc ? new Function('PROG', 'NET_DAYS', 'upcoming', fsrc + 'return netCalHTML;')({ day: 0 }, 180, () => []) : null;
  const out = cal ? cal({ pads: [{ pad: 0, bars: [{ from: 0, to: 25, kind: 'dispatch', title: 'Comsat 2 · Satellite' }, { from: 25, to: 70, kind: 'window', title: 'Comsat 2 · Satellite: waiting for its window' }] }] }) : '';
  const css = /\.cbar\{[^}]*box-sizing:border-box/.test(H) && /\n\.cbar\.window\{[^}]*dashed/.test(H) && /#mcCal \.cbar\.window\{/.test(H);
  check('flow-53: the pad calendar draws a dispatch held for its window as its own bar ("held for its window", hatched amber, dashed, in both palettes), and bars end on their day (border-box)',
    css && /class="cbar window"[^>]*title="Comsat 2 · Satellite: waiting for its window">held for its window</.test(out) && /class="cbar dispatch"[^>]*>Comsat 2 · Satellite</.test(out),
    `css ${css}; ${(out.match(/class="cbar [^"]*"[^>]*>[^<]*/g) || []).map(s => s.replace(/style="[^"]*" /, '')).join(' | ') || 'no netCalHTML'}`);
}

// flow-54. The Mission card in flight (flow, QUEUE Q548; notes/flow.md § "Plan: the aim and the mission card", slice 2;
// Caio 2026-11-11: "a hard time understanding when I have finished a mission"). cardJobs lists what this flight could do:
// the accepted contracts judged on a flight whose needs the vessel carries, and the missions open at launch it could
// meet (NEXT's order; all of them since Q600), each with Q547's conds; what it has done, folded. jobsLeft says where it stands.
// A scripted sounding flight with a 40–55 km apex contract: open with "now 31 km" while climbing → ✓ at 47 km falling
// (one message) → "bring it home" with the recovery ◐ in the landing verdict's words → landed with the package: both the
// contract and the weather mission paid, the card reads done and End flight shows. Past 55 km the apex is ✗ (one
// message), and stays so. A hopper without the instrument package gets no apex job; a stage dropped later doesn't take it
// off. In the dark cockpit's cards since Q600 (flow-58); messages say each change once, none at the first look.
{
  const D = new Function(src + 'return {CT,MISSIONS,PROG,HOOK,TELLUS,recNew,newShip,PRESETS,cardJobs,jobsLeft,jobConds,MC_HOME,missionEval,elements,resetHome:()=>{HOME=0;RIVALS=raceSchedule()},chooseStart};')();
  const P = D.PROG, T = D.TELLUS, done = []; D.HOOK.news = () => {}; D.HOOK.save = () => {}; D.HOOK.done = n => done.push(n);
  D.resetHome(); Object.assign(P, { homeArch: 'openSuper', day: 0, rel: {}, op: {}, sanc: {}, done: {}, own: null, decisions: [], site: null }); D.chooseStart('agency');
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const code = page.slice(page.indexOf('const MC_MARK='), page.indexOf('const HUD_CARDS=['));
  const msgs = [], V = { v: { recovered: true, refund: 1 }, t: 'recovered by our ships, ~6 h' };
  const A = new Function('env', 'let S=null;const mode="flight",{cardJobs,jobsLeft,MC_HOME,elements,HOOK}=env,toolOK=()=>true,impVerdict=()=>env.V,verdictInk=()=>"#7dffa8",tipEsc=s=>String(s),fmtM=v=>v.toFixed(1)+"M";'
    + code + 'return {rows:missionRows,watch:missionWatch,left:mcLeft,set S(v){S=v}};')({ ...D, V, HOOK: { msg: m => msgs.push(m) } });
  const fly = (preset, contract) => {
    P.done = {}; P.active = contract ? [{ id: 7, type: 'apex', src: 'sci', client: 0, p: { lo: 40, hi: 55, pay: 14, dur: 90 }, deadline: 999 }] : [];
    const s = D.newShip(D.PRESETS[preset]); s.rec = D.recNew(); Object.assign(s.rec, { launched: true, open0: D.MISSIONS.filter(m => !(m.req || []).length).map(m => m.id) });
    s.alive = true; s.landed = false; A.S = s; return s; };
  const at = (s, h, vy, apex) => { s.r = [0, T.R + h, 0]; s.v = [300, vy, 0]; Object.assign(s.rec, { apexSci: apex ?? Math.max(s.rec.apexSci, h), apex: Math.max(s.rec.apex, apex ?? h) }); };
  const row = (rows, t) => (rows.find(r => r[0].startsWith('<span') && r[1].includes(t)) || [])[0] || '', job = (s, k) => D.cardJobs(s).find(j => j.key === k);
  // the sounding flight
  const s = fly('Sounding', true); const J0 = D.cardJobs(s);
  at(s, 31e3, 900); A.watch(); const r1 = A.rows(), c1 = job(s, 'contract:7');
  const open = c1 && c1.conds[0].state === 'open' && c1.conds[0].now === 'now 31 km' && row(r1, 'apex 40–55 km').includes('○') && r1.some(r => r[1].includes('now 31 km'));
  at(s, 52e3, -50, 52e3); s.rec.apexSci = 52e3; A.watch(); const m1 = msgs.splice(0), L2 = D.jobsLeft(D.cardJobs(s)), r2 = A.rows();
  const met = m1.length === 1 && m1[0] === 'Apex 40–55 km ✓' && L2 && L2.k === 'home' && /^bring it home: .*recovered$/.test(L2.t)
    && row(r2, 'apex 40–55 km').includes('✓') && row(r2, 'recovered').includes('◐') && r2.some(r => r[1].includes('recovered by our ships, ~6 h')) && r2[0][0].includes('Now');
  at(s, 20e3, -200); A.watch(); const quiet = msgs.splice(0).length === 0;
  s.landed = true; s.rec.landed = true; s.rec.recSci = true; s.v = [0, 0, 0]; D.missionEval(s); A.watch();
  const J3 = D.cardJobs(s), L3 = A.left(), r3 = A.rows(), m3 = msgs.splice(0);
  const paid = done.map(n => n.k + ':' + n.name).join(', ');
  const fin = J3.filter(j => j.done).length === 2 && L3 && L3.k === 'done' && L3.t === 'done: end the flight when you like' && r3[0][0].includes('Now')
    && r3.some(r => r[1].includes('· done, +')) && m3.length === 0 && done.length === 2 && done.some(n => n.k === 'mission' && n.id === 'weather' && n.flight) && done.some(n => n.k === 'contract' && n.flight);
  const listed = J0.map(j => j.key).join(','), first = J0[0] && J0[0].key === 'contract:7' && J0.some(j => j.key === 'mission:weather') && !page.includes('MC_MISSIONS');
  // past the band: lost, said once, stays lost; the flight then has nothing to bring home for it
  const s2 = fly('Sounding', true); at(s2, 30e3, 900); A.watch(); at(s2, 61e3, 400, 61e3); A.watch(); const m4 = msgs.splice(0); at(s2, 40e3, -300); A.watch(); const m5 = msgs.splice(0);
  const c4 = job(s2, 'contract:7'), lost = c4 && c4.conds[0].state === 'lost' && m4.length === 1 && m4[0].endsWith(': apex 40–55 km ✗') && m5.length === 0 && job(s2, 'contract:7').conds[0].state === 'lost';
  // needs: the Hopper has no instrument package: no apex job; the Sounding's package dropped after the first look stays listed
  const s3 = fly('Hopper', true), noSci = !job(s3, 'contract:7');
  const s4 = fly('Sounding', true); D.cardJobs(s4); for (const p of s4.parts) if (p.d.kind === 'sci') p.on = false; const kept = !!job(s4, 'contract:7');
  const CP = page.slice(page.indexOf('const CP_CARDS='), page.indexOf(';', page.indexOf('const CP_CARDS=')));
  const wired = page.includes("{id:'mission',title:'Mission',rows:missionRows}") && CP.includes("'mission'") && page.includes('dryHint();missionWatch();')
    && page.includes("(!S.alive||S.landed&&simT>5||(mcLeft()||{}).k==='done')");
  check('flow-54: the Mission card: a sounding flight\'s apex contract open → ✓ (said once) → bring it home with the landing verdict → done (contract and weather paid, End flight); past 55 km ✗ once and stays; needs from the pad; in the dark cockpit (Q600)',
    open && met && quiet && fin && first && lost && noSci && kept && wired,
    `jobs ${listed} · open ${open} · met ${met} ("${m1.join(' | ')}", ${L2 && L2.t}) · quiet ${quiet} · done ${fin} (${L3 && L3.t}; paid ${paid}) · lost ${lost} ("${m4.join(' | ')}") · hopper ${noSci} · dropped ${kept} · wired ${wired}`);
}

// flow-55. The completion notice (flow, QUEUE Q569; since Q600 and D42, "quiet in flight, loud after it"). In flight a
// mission or contract done is one line in #msg ("✓ Mission complete: Beeper · +30.0M", "First in the world" for a first)
// and a chime (sndDone), and no centred box: the Mission card turns its row green (flow-58). At the desk (world missions
// and contracts judged at home) the box (#done) comes as before: name, win line, pay and what it opened (Q570); a hint
// fired after it does not remove it; a second queues ("1 more"); Enter or a click dismisses one at a time. A flight's
// completion that reaches the queue after its flight has ended is dropped (the debrief says it).
{
  const D = new Function(src + 'return {PROG,MISSIONS,opensLine,opensNames};')();
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const code = page.slice(page.indexOf('// ---- the completion notice'), page.indexOf('// ---- end of the completion notice'));
  const hm = page.slice(page.indexOf('HOOK.msg=t=>{'), page.indexOf('\n', page.indexOf('HOOK.msg=t=>{')));
  const mk = () => { const e = { style: {}, innerHTML: '', textContent: '', cls: new Set(['hidden']) };
    e.classList = { add: c => e.cls.add(c), remove: c => e.cls.delete(c), contains: c => e.cls.has(c), toggle: (c, on) => on ? e.cls.add(c) : e.cls.delete(c) }; return e; };
  const E = { msg: mk(), done: mk() }, env = { S: { alive: true, throttle: 0 }, chimes: 0, left: { k: 'done', t: 'done: end the flight when you like' } };
  const N = new Function('env', 'D', 'let mode="flight",msgTimer=0,evt=false,simT=0;const HOOK={},$=id=>env.E[id],document={getElementById:id=>env.E[id]},msgLayout=()=>{},'
    + 'activeEngines=()=>[],mcLeft=()=>env.left,opensLine=D.opensLine,opensNames=D.opensNames,tipEsc=s=>String(s),fmtM=v=>v.toFixed(1)+"M",sndDone=()=>env.chimes++;let S=env.S;'
    + hm + '\n' + code + 'return {HOOK,doneTick,doneDismiss,DONE_Q,get msgTimer(){return msgTimer},set mode(m){mode=m}};')(Object.assign(env, { E }), D);
  D.PROG.done = { weather: { flight: 1, day: 0 }, loads: { flight: 1, day: 0 }, beeper: { flight: 2, day: 9 } };
  const shown = () => !E.done.cls.has('hidden');
  // in flight: a line and a chime, no box, nothing queued; a first says so; a contract too
  env.S.throttle = 1; N.HOOK.done({ k: 'mission', id: 'beeper', name: 'Beeper', win: 'a signal from orbit', pay: 30, first: false, flight: true });
  const fl1 = !shown() && N.DONE_Q.length === 0 && E.msg.textContent === '✓ Mission complete: Beeper · +30.0M' && env.chimes === 1 && N.msgTimer === 6;
  N.HOOK.done({ k: 'mission', id: 'lift1', name: 'Heavy lift I', win: '', pay: 40, first: true, flight: true });
  N.HOOK.done({ k: 'contract', id: 3, name: 'Satellite to 300 km', win: 'for Avalon', pay: 55, flight: true });
  const fl2 = !shown() && N.DONE_Q.length === 0 && E.msg.textContent === '✓ Contract done: Satellite to 300 km · +55.0M' && env.chimes === 3;
  const firstSaid = (() => { N.HOOK.done({ k: 'mission', id: 'x', name: 'Orbit', pay: 1, first: true, flight: true }); return E.msg.textContent.startsWith('✓ First in the world: Orbit'); })();
  env.S.throttle = 0;
  // a flight's completion after the flight: dropped
  N.mode = 'editor'; N.HOOK.done({ k: 'mission', id: 'beeper', name: 'Beeper', pay: 30, flight: true }); const dropped = !shown() && N.DONE_Q.length === 0;
  // at the desk: the box
  N.HOOK.done({ k: 'mission', id: 'beeper', name: 'Beeper', win: 'a signal from orbit', pay: 30, first: false, flight: false });
  const t1 = E.done.innerHTML, one = shown() && t1.includes('MISSION COMPLETE') && t1.includes('Beeper') && t1.includes('A signal from orbit') && t1.includes('+30.0M')
    && t1.includes('Opens 2 missions · 6 kinds of contract · 22 parts') && !t1.includes('Done: end') && !t1.includes('more after this');
  N.HOOK.msg('Pitch over now: follow the ◇'); const hint = E.msg.textContent.startsWith('Pitch over') && shown() && E.done.innerHTML === t1;
  N.HOOK.done({ k: 'contract', id: 3, name: 'Survey data', win: 'for Avalon', pay: 55, flight: false }); const queued = shown() && E.done.innerHTML.includes('1 more after this') && E.done.innerHTML.includes('Beeper');
  N.doneDismiss(); const next = shown() && E.done.innerHTML.includes('CONTRACT DONE') && E.done.innerHTML.includes('Survey data') && !E.done.innerHTML.includes('more after');
  N.doneDismiss(); const empty = !shown() && N.DONE_Q.length === 0;
  const sim = H.slice(0, H.indexOf('// ==== SIM END'));
  const wired = page.includes('<div id="done" class="hidden"') || H.includes('<div id="done" class="hidden"');
  const lanes = wired && page.includes('doneTick(dtR);') && sim.includes("HOOK.done({k:'mission',id:M.id,name:M.name") && !sim.includes('HOOK.msg(`Mission complete')
    && !sim.includes('HOOK.msg(`Contract complete') && sim.includes("HOOK.done({k:'contract',id:c.id,name:cTitle(c)") && sim.includes('done(){} };') && page.includes("addEventListener('keydown',e=>{if(e.key!=='Enter'")
    && !page.includes('doneHeld') && page.includes('function sndDone(){');
  check('flow-55: a completion in flight is a line and a chime, no box (D42, Q600); a flight\'s that comes after it is dropped; at the desk the box: name, win, pay, what it opened; a hint leaves it; queued, dismissed one by one',
    fl1 && fl2 && firstSaid && dropped && one && hint && queued && next && empty && lanes,
    `in flight ${fl1}/${fl2} ("${E.msg.textContent}", ${env.chimes} chimes) · first ${firstSaid} · dropped ${dropped} · desk ${one} · hint kept ${hint} · queued ${queued} · next ${next} · empty ${empty} · wired ${lanes}`);
}

// flow-56. The unlock overlay (flow, QUEUE Q572; PROGRESSION § 3; D42: "i should see each one"): what a flight's missions
// did and opened, one card each: each mission done (with its pay), then every part by name (a family's in a row, engines
// first, each card naming its family and its place in it), a room, the single parts, the rover parts, each mission
// opened, and the next chapter when a capstone closed one. The beeper: done, the satellite bench's 21 parts (the shaped frame joined them, Q617), mission
// control, the missions it opened; the structural test: the orbital kit, Kestrel first; Heavy lift I: the Condor. The
// Debrief keeps them (D.cards) and shows them once over the report; missions done between flights wait in PROG.cardQ for
// the desk; leaving the room closes them.
{
  const A = new Function(src + 'return {PROG,HOOK,programNew,chooseStart,unlockCards,PARTS};')(), P = A.PROG;
  A.HOOK.save = () => {}; A.HOOK.msg = () => {}; A.HOOK.news = () => {}; A.programNew(); A.chooseStart('agency');
  P.done = { weather: { day: 0 }, loads: { day: 1 } }; const kit = A.unlockCards(['loads'], { loads: 20 });
  P.done.beeper = { day: 2 }; const bee = A.unlockCards(['beeper']);
  P.done.lift1 = { day: 3 }; const con = A.unlockCards(['lift1']);
  const ks = c => c.map(x => `${x.k}:${x.id}`).join(' '), parts = c => c.filter(x => x.k === 'part');
  const kp = parts(kit), bp = parts(bee);
  const kitOK = kit[0].k === 'done' && kit[0].pay === 20 && kp.length === 5 && kp[0].id === 'kestrel' && kp.every((x, i) => x.fam && x.fam.id === 'kit' && x.fam.i === i && x.fam.n === 5)
    && kit.some(c => c.k === 'mission' && c.id === 'beeper') && kit[kit.length - 1].k === 'chapter' && kit[kit.length - 1].id === 'c2';
  const ri = bee.findIndex(c => c.k === 'room'), mi = bee.findIndex(c => c.k === 'mission');
  const beeOK = bee[0].k === 'done' && bp.length === 21 && new Set(bp.map(x => x.id)).size === 21 && bp.every(x => x.fam && x.fam.id === 'bench' && x.name && x.why)
    && ri > bee.indexOf(bp[19]) && bee[ri].id === 'mc' && mi > ri && bee.filter(c => c.k === 'mission').some(c => c.id === 'lift1') && bee.every(c => c.name);
  const conOK = parts(con).length === 1 && parts(con)[0].id === 'condor' && !parts(con)[0].fam && con[0].k === 'done';
  const H = html.replace(/\r\n/g, '\n'), sim = H.slice(0, H.indexOf('// ==== SIM END'));
  const wired = /D\.cards=unlockCards\(ids,/.test(sim) && /^\/\/ app\/unlock\.js — the unlock overlay/m.test(H) && /unlockDebrief\(D\)/.test(H) && /unlockDesk\(\)/.test(H)
    && /function pmStart\(cv,keys\)/.test(H) && /partsMesh\(ps\)/.test(H) && /deskLight\(m,\{lamp:/.test(H) && /UNL\.on\)unlockClose\(\)/.test(H) && /PROG\.cardQ=\[\.\.\.\(PROG\.cardQ\|\|\[\]\),M\.id\]/.test(sim);
  check('flow-56: one unlock card each: the mission done with its pay, then each part by name (the orbital kit: five, Kestrel first, each naming its family; the beeper: twenty-one, then mission control, then the missions it opened); Heavy lift I the Condor; the next chapter last; the Debrief keeps and shows them once, the desk shows those done between flights, and the part turns as a model in the design table\'s light',
    kitOK && beeOK && conOK && wired, `loads: ${ks(kit)} · beeper: ${bee.length} cards, ${ks(bee.filter(c => c.k !== 'part'))} · lift1: ${ks(con)} · wired ${wired}`);
}

// flow-57. Chapters as events (flow, QUEUE Q576; PROGRESSION § 3): a flight that flies a capstone is debriefed under the
// chapter's poster (`capstoneOf`); the Missions tab is headed by chapter (its question, its finish and grant), and the
// tab sorter still files it under Missions; the desk wall holds the trophy case (a frame per chapter closed).
{
  const A = new Function(src + 'return {capstoneOf,CHAPTERS};')();
  const c1 = A.capstoneOf(['weather', 'loads']), none = A.capstoneOf(['weather', 'air']);
  const H = html.replace(/\r\n/g, '\n');
  const tab = /\/\^\(Epoch\|✔ Chapter\|Chapter\)\/\.test\(h\)\?'missions'/.test(H) && /Chapter \$\{C\.n\} · \$\{C\.name\}/.test(H) && /Finish: \$\{MN\(C\.capstone\)\}/.test(H);
  const poster = /D\.chapter=capstoneOf\(ids\)/.test(H) && /Chapter \$\{ch\.n\} complete/.test(H) && /'poster chap'/.test(H);
  const wall = /h\+=trophyCase\(\)/.test(H) && /function trophyKeep\(D\)/.test(H) && /TROPHY CASE/.test(H);
  check('flow-57: a capstone closes its chapter (the structural test, chapter 1; weather and the air close nothing); the Missions tab by chapter with its finish; the Debrief\'s poster for a chapter; the trophy case on the desk wall',
    c1 && c1.id === 'c1' && c1.capstone === 'Structural test flight' && none === null && tab && poster && wall, `capstone ${c1 && c1.name} · none ${none} · tab ${tab} · poster ${poster} · wall ${wall}`);
}

// flow-58. The Mission card stays up in flight (flow, QUEUE Q600; D42; PLAYTEST #162, #164). The card is one of the dark
// cockpit's (CP_CARDS): during a burn hudCardsOn (app/hud.js, the cards renderCards draws) keeps it and the Δv card and
// folds the rest; quiet, the rest come back. In a critical phase its rows are short: one per job, the job's first open
// condition with the reading now (pinned: full). The jobs keep the order the flight first listed them in (mcOrder), so a
// job done turns green where it stood: a sounding flight's apex contract and weather mission, done at the landing, read
// ✓ in green with their pay in the places they had at the pad.
{
  const D = new Function(src + 'return {CT,MISSIONS,PROG,HOOK,TELLUS,recNew,newShip,PRESETS,cardJobs,jobsLeft,jobConds,MC_HOME,missionEval,elements,resetHome:()=>{HOME=0;RIVALS=raceSchedule()},chooseStart};')();
  const P = D.PROG, T = D.TELLUS; D.HOOK.news = () => {}; D.HOOK.save = () => {}; D.HOOK.done = () => {};
  D.resetHome(); Object.assign(P, { homeArch: 'openSuper', day: 0, rel: {}, op: {}, sanc: {}, done: {}, own: null, decisions: [], site: null }); D.chooseStart('agency');
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const code = page.slice(page.indexOf('const MC_MARK='), page.indexOf('const HUD_CARDS=['));
  const env = { phase: null, V: { v: { recovered: true, refund: 1 }, t: 'recovered by our ships, ~6 h' } };
  const A = new Function('env', 'let S=null;const mode="flight",{cardJobs,jobsLeft,MC_HOME,elements,HOOK}=env,toolOK=()=>true,impVerdict=()=>env.V,verdictInk=()=>"#7dffa8",tipEsc=s=>String(s),fmtM=v=>v.toFixed(1)+"M",cpPhase=()=>env.env.phase;'
    + code + 'return {rows:missionRows,mcOrder,set S(v){S=v}};')({ ...D, env, V: env.V, HOOK: { msg: () => {} } });
  P.done = {}; P.active = [{ id: 7, type: 'apex', src: 'sci', client: 0, p: { lo: 40, hi: 55, pay: 14, dur: 90 }, deadline: 999 }];
  const s = D.newShip(D.PRESETS.Sounding); s.rec = D.recNew(); Object.assign(s.rec, { launched: true, open0: D.MISSIONS.filter(m => !(m.req || []).length).map(m => m.id) });
  s.alive = true; s.landed = false; A.S = s;
  const at = (h, vy, apex) => { s.r = [0, T.R + h, 0]; s.v = [300, vy, 0]; Object.assign(s.rec, { apexSci: apex ?? Math.max(s.rec.apexSci, h), apex: Math.max(s.rec.apex, apex ?? h) }); };
  const plain = r => r[1].replace(/<[^>]+>/g, '');
  at(31e3, 900); const J0 = D.cardJobs(s);
  env.phase = null; const full = A.rows(); env.phase = 'ascent'; const short = A.rows();
  const jobRows = short.filter(r => !r[0].includes('Now'));
  const shortOK = jobRows.length === J0.length && full.length > short.length && J0.every((j, i) => plain(jobRows[i]).startsWith(j.title))
    && plain(jobRows[0]).includes('apex 40–55 km, now 31 km') && jobRows[0][0].includes('○');
  // done at the landing: green, with pay, in their places
  at(52e3, -50, 52e3); s.landed = true; s.rec.landed = true; s.rec.recSci = true; s.v = [0, 0, 0]; D.missionEval(s); env.phase = 'landing';
  const after = A.rows().filter(r => !r[0].includes('Now')), keys0 = J0.map(j => j.key);
  const done = after.filter(r => r[0].includes('✓'));
  const kept = after.length === J0.length && done.length === 2 && plain(after[keys0.indexOf('contract:7')]).includes('· done, +')
    && plain(after[keys0.indexOf('mission:weather')]).includes('· done, +') && done.every(r => r[1].startsWith('<span class="ok">'));
  // mcOrder alone: a later job done (listed first by cardJobs) keeps its place
  const R0 = {}, j = (k, d) => ({ key: k, done: !!d }), o1 = A.mcOrder(R0, [j('a'), j('b'), j('c')]).map(x => x.key).join(''), o2 = A.mcOrder(R0, [j('c', 1), j('a'), j('b'), j('d')]).map(x => x.key).join('');
  const order = o1 === 'abc' && o2 === 'abcd';
  // the cards on screen in a burn: hudCardsOn with every row function stubbed
  const cards = page.slice(page.indexOf('const HUD_CARDS=['), page.indexOf('function renderCards('));
  const CPc = page.slice(page.indexOf('const CP_CARDS='), page.indexOf(';', page.indexOf('const CP_CARDS=')) + 1);
  const none = () => [], some = () => [['a', 'b']];
  const K = new Function('env', 'const mode="flight",view="flight",S={alive:true,landed:false,v:[0,0,0],r:[1,0,0]},GAUGES=true,impact=null,localStorage={getItem:()=>null},performance={now:()=>0},'
    + 'dot=()=>0,toolOK=()=>true,ascentOn=()=>false,cpPhase=()=>env.ph(),missionRows=env.some,dvRows=env.some,fleetRows=env.some,payloadRows=env.some,statRows=env.none,agRows=env.none,rvRows=env.none,'
    + 'tgtRows=env.none,dockRows=env.none,approachOn=()=>false,approachRows=env.none,tipRows=env.none,bayRows=env.none,armRows=env.none,spinRows=env.none,wheelRows=env.none,rcsRows=env.none,aoaRow=()=>[],aeroRow=()=>[],heatRow=()=>[],structRow=()=>[],impactRow=()=>[],landRow=env.none;'
    + CPc + cards + 'return {on:()=>hudCardsOn().map(x=>x.c.id).join(",")};')({ ph: () => env.phase, some, none });
  env.phase = 'burn'; const burn = K.on(); env.phase = null; const quiet = K.on();
  const inBurn = burn === 'mission' && quiet === 'mission,payload,fleet';   // (Q477) the Δv card is the stage boxes and the phase card now
  check('flow-58: the Mission card stays up in flight: kept in a burn (with Δv; the rest fold), short in a critical phase (one line per job, its open condition and reading); a job done turns green in its place with its pay (Q600, D42)',
    shortOK && kept && order && inBurn,
    `short ${shortOK} (${short.length} rows vs ${full.length} full: ${jobRows.map(plain).join(' | ')}) · done in place ${kept} (${after.map(plain).join(' | ')}) · order ${order} (${o1}, ${o2}) · cards in a burn "${burn}", quiet "${quiet}"`);
}

// flow-59. Poster headlines for big moments (flow, QUEUE Q479; UI.md § 4.1 item 3): a first, a rival's first, a new chapter
// and a new computing era reach the news with a poster ({kick, hl}); routine news has none. The desk's paper prints a poster
// from the last POSTER_DAYS as a poster (kicker, one big headline, the story under it); the Debrief's headline and the
// paper's poster take the era's poster palette (pe1 human computers, pe2 mainframes, pe3 onboard computers and after).
{
  const A = new Function(src + 'return {PROG,HOOK,MISSIONS,programNew,chooseStart,missionComplete,raceTick,get RIVALS(){return RIVALS},set RIVALS(v){RIVALS=v},compTick,POWERS,get home(){return HOME}};')(), P = A.PROG;
  const got = []; A.HOOK.save = () => {}; A.HOOK.msg = () => {}; A.HOOK.done = () => {}; A.HOOK.news = (t, c, big) => got.push({ t, big });
  A.programNew(); A.chooseStart('agency'); got.length = 0;
  const M = id => A.MISSIONS.find(m => m.id === id);
  P.done = { weather: { day: 0 } }; A.missionComplete(M('loads'), null); const chap = got.find(x => x.big && /Chapter 1 complete/.test(x.big.kick));
  const routine = got.filter(x => !x.big).length > 0 && !got.some(x => x.big && /Structural/.test(x.big.hl));
  got.length = 0; A.missionComplete(M('beeper'), null); const first = got.find(x => x.big && x.big.kick === 'First in the world' && x.big.hl === 'The beeper');
  got.length = 0; const riv = A.POWERS.find(p => p.i !== A.home); A.RIVALS = { hop: { i: riv.i, day: 0 } }; P.raceLost = {}; P.day = 1; A.raceTick();
  const rival = got.find(x => x.big && x.big.rival && x.big.kick === `${riv.name} first`);
  got.length = 0; P.compEra = null; A.compTick(); const era0 = got.length; P.compEra = -1; A.compTick(); const era = got.find(x => x.big && x.big.kick === 'A new era');
  const H = html.replace(/\r\n/g, '\n');
  const app = /HOOK\.news=\(t,cls='',big=null\)=>\{NEWS\.unshift\(\{t,cls,day:PROG\.day\|\|0,\.\.\.\(big\?\{big\}:\{\}\)\}\)/.test(H) && /x\.big&&\(PROG\.day\|\|0\)-x\.day<=POSTER_DAYS/.test(H)
    && /nw\.big\?posterClip\(nw,cls,more\)/.test(H) && /posterEra=\(\)=>'pe'\+Math\.min\(3,1\+/.test(H) && /' '\+posterEra\(\)/.test(H) && /\.poster\.pe3/.test(H);
  check('flow-59: big moments carry a poster in the news (a new chapter, a first, a rival\'s first, a new era; routine news none); the desk\'s paper prints a recent one as a poster, and posters take the era\'s palette',
    !!chap && routine && !!first && !!rival && era0 === 0 && !!era && app,
    `chapter ${chap && chap.big.hl} · first ${first && first.big.hl} · rival ${rival && rival.big.kick}: ${rival && rival.big.hl} · era ${era && era.big.hl} · routine ok ${routine} · app ${app}`);
}

// flow-60. After the unlock cards (loop slices; Q572's follow-ups, Q370): every part of a family has its own line, so the
// satellite bench's twenty-one cards say twenty-one things (the family's line stays the builder's reason); each card plays a sound
// (sndUnlock: a part rises, a chapter is a fanfare, a mission done the notice's beeps); a load with a career under way opens
// on the desk, a new career (and the tester) on the title, which the Esc menu keeps.
{
  const A = new Function(src + 'return {PROG,HOOK,programNew,chooseStart,unlockCards,PART_FAMILY,famParts,PART_WHY,partWhy};')(), P = A.PROG;
  A.HOOK.save = () => {}; A.HOOK.msg = () => {}; A.HOOK.news = () => {}; A.programNew(); A.chooseStart('agency');
  const fams = Object.keys(A.PART_FAMILY), bare = fams.flatMap(f => A.famParts(f).filter(k => !A.PART_WHY[k]));
  P.done = { weather: {}, loads: {}, beeper: {} }; const bee = A.unlockCards(['beeper']).filter(c => c.k === 'part'), lines = new Set(bee.map(c => c.why));
  const builder = A.partWhy('core') === A.PART_FAMILY.bench.why;
  const H = html.replace(/\r\n/g, '\n');
  const snd = /function sndUnlock\(k\)\{/.test(H) && /sndUnlock\(c\.k\)/.test(H);
  const load = /addEventListener\('load',\(\)=>\{if\(!needCharter\(\)&&!TEST\.on&&screenNow\(\)==='title'\)go\('program'\)\}\)/.test(H) && /b\('title','Title screen'\)/.test(H);
  check('flow-60: each family member has its own line (the bench\'s 21 cards say 21 things; the builder keeps the family\'s); a sound per card; a career under way opens on the desk, the title in the Esc menu',
    !bare.length && bee.length === 21 && lines.size === 21 && builder && snd && load, `no line: ${bare.join(',') || '-'} · bench lines ${lines.size}/${bee.length} · builder ${builder} · sound ${snd} · load ${load}`);
}
// flow-62. The era maps show each body's night side (flow, era maps, QUEUE Q546, PLAYTEST #152). eraNight (app/program-ui.js)
// turns the terminator (the great circle square to SUN) into the night region as the map sees it: its visible arc, closed
// round the limb the dark way. Computed with a pinhole camera 10 radii out: the night share of the disc follows the phase
// ((1 − cos α)/2 for the angle α between the sun and the camera), none with the sun behind the camera, all of it with the
// sun behind the body. Source: the terminal dims and scanlines it in its green with the terminator as a line; the
// notebook hatches the same region in pencil.
{
  const H = html.replace(/\r\n/g, '\n'), cut = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? '' : t.slice(i, t.indexOf(b, i + a.length)); };
  const fn = cut(H, 'function eraNight(', '\nconst wob=');
  const SUN = norm([1, 0.12, 0.05]), eraNight = new Function('SUN', 'sub', 'add', 'mul', 'madd', 'dot', 'norm', 'cross', 'len', fn + ';return eraNight')(SUN, sub, add, mul, (a, b, s) => add(a, mul(b, s)), dot, norm, cross, len);
  const W = 1000, Hh = 800, tanY = Math.tan(0.4), B = { R: 1 }, cen = [0, 0, 0], rows = [];
  const shot = alpha => {   // the camera 10 R out at angle alpha from the sun
    const e = norm(cross(SUN, [0, 0, 1])), dir = add(mul(SUN, Math.cos(alpha)), mul(norm(cross(e, SUN)), Math.sin(alpha))), camW = mul(dir, 10);
    const F = mul(dir, -1), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), f = (Hh / 2) / tanY;
    const project = p => { const d = sub(p, camW), z = dot(d, F); return z > 0 ? [W / 2 + f * dot(d, R) / z, Hh / 2 - f * dot(d, U) / z] : null; };
    const c = project(cen), rp = (Hh / 2) * Math.tan(Math.asin(1 / 10)) / tanY, n = eraNight(B, cen, c, rp, camW, project);
    let share = n === null ? 0 : n.all ? 1 : 0;
    if (n && !n.all) { let a = 0; for (let i = 0; i < n.poly.length; i++) { const p = n.poly[i], q = n.poly[(i + 1) % n.poly.length]; a += p[0] * q[1] - q[0] * p[1]; } share = Math.abs(a / 2) / (Math.PI * rp * rp); }
    return { share, arc: n && n.arc ? n.arc.length : 0 };
  };
  for (const deg of [0, 45, 90, 135, 180]) { const a = deg * Math.PI / 180, r = shot(a), want = (1 - Math.cos(a)) / 2; rows.push({ deg, ...r, want, ok: Math.abs(r.share - want) < 0.05 && (deg % 180 === 0 || r.arc > 2) }); }
  const ed = cut(H, 'function drawEraMap(', '\nfunction gateMsg(');
  const wired = /const nt=rp>=3\*k\?eraNight\(b,cen,c,rp,camW,project\):null;/.test(ed) && /if\(era===2\)\{o\.fillStyle='rgba\(2,10,3,\.62\)'/.test(ed)
    && /o\.fillStyle='rgba\(57,255,110,\.16\)';\s*for\(let y=Math\.floor\(\(c\[1\]-rp\)\/\(3\*k\)\)\*3\*k;/.test(ed) && /o\.strokeStyle='rgba\(57,255,110,\.85\)'/.test(ed)
    && /o\.strokeStyle='rgba\(29,42,82,\.22\)'/.test(ed) && !/\(xa-c\[0\]\)\*sx/.test(ed);
  check('flow-62: the era maps show the night side: its share of the disc follows the phase (none with the sun behind the camera, half side-on, all with the sun behind the body); the terminal dims and scanlines it in green with the terminator as a line, the notebook hatches it in pencil',
    !!fn && rows.every(r => r.ok) && wired, rows.map(r => `${r.deg}°: ${(r.share * 100).toFixed(1)} % (want ${(r.want * 100).toFixed(1)}), arc ${r.arc}`).join(' · ') + ` · wired ${wired}`);
}
// flow-63. The copy budgets a script can count (QUEUE Q603 slice 7; D43; UI.md § 2.1): a part's sentence and its
// "Pairs with" line (PART_INFO, PART_PAIRS in builder.js) at most 14 words, a glossary entry (TERMS in app/terms.js) at
// most 32. Read from the source: a new part or term with a paragraph fails here.
{
  const words = s => (s.match(/[A-Za-z0-9][A-Za-z0-9.'’-]*/g) || []).length, src = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  const block = (s, name) => { const a = s.indexOf('const ' + name + '={'); return a < 0 ? '' : s.slice(a, s.indexOf('};', a)); };
  const B = src('builder.js'), T = src('app/terms.js'), over = [];
  let n = 0;
  for (const name of ['PART_INFO', 'PART_PAIRS']) for (const m of block(B, name).matchAll(/(\w+):'((?:[^'\\]|\\.)*)'/g)) { n++; const w = words(m[2].replace(/\\'/g, "'")); if (w > 14) over.push(`${name}.${m[1]} ${w}`); }
  let nt = 0;
  for (const m of block(T, 'TERMS').matchAll(/(\w+):\{t:'(?:[^'\\]|\\.)*',d:'((?:[^'\\]|\\.)*)'/g)) { nt++; const w = words(m[2].replace(/\\'/g, "'")); if (w > 32) over.push(`TERMS.${m[1]} ${w}`); }
  check('flow-63: copy budgets: a part\'s sentence and its pairs line at most 14 words, a glossary entry at most 32', n > 100 && nt >= 15 && !over.length, `${n} part lines, ${nt} terms · over: ${over.join(', ') || 'none'}`);
}

// flow-64. The RCS card (flow, QUEUE Q633; PLAYTEST #170; D43): while RCS is on, a card draws the keys on the craft as the
// camera sees it (rcsPic, app/hud.js). Seen from the side (the camera down body −Z), L is right of the craft and J left,
// I above the nose and K under the tail, U and O are marks (U ⊙ towards the camera); W's arc ends right of the nose and
// S's left; Q and E run both ways round the ring's side facing the camera (Q left). Seen nose-on, I and K become the marks. A key held lights its arrow and nothing else. The card is in the
// list with the gas left, and in the dark cockpit it stays only within RCS_NEAR of the target.
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const code = page.slice(page.indexOf('const RCS_NEAR='), page.indexOf('function rcsCardRows('));
  const P = new Function('qrot', 'dot', 'sub', code + 'return {rcsPic,RCS_NEAR};')(api.qrot, api.dot, api.sub);
  const I0 = { tx: 0, ty: 0, tz: 0, pitch: 0, yaw: 0, roll: 0 };
  // the label of each key: x, y, lit, and whether it is a mark (a <circle class="m"> just before it)
  const keys = svg => { const o = {}; for (const m of svg.matchAll(/(<circle class="m[^"]*"[^>]*>(?:<circle[^>]*>|<path[^>]*>))?<text class="k( on)?" x="([-\d.]+)" y="([-\d.]+)">(\w)<\/text>/g))
    o[m[5]] = { x: +m[3], y: +m[4], on: !!m[2], mark: !!m[1], dotm: !!m[1] && m[1].includes('r="1.6"') }; return o; };
  const side = { R: [1, 0, 0], U: [0, 1, 0], Fw: [0, 0, -1] };   // camera on +Z looking down −Z: body X right, Y up
  const s1 = P.rcsPic([0, 0, 0, 1], side, I0), K = keys(s1), cx = 72, cy = 64;
  const sideOK = K.L && K.J && K.I && K.K && K.L.x > cx + 20 && K.J.x < cx - 20 && Math.abs(K.L.y - cy) < 3 && K.I.y < cy - 40 && K.K.y > cy + 20
    && K.U.mark && K.U.dotm && K.O.mark && !K.O.dotm && !K.L.mark && !K.I.mark
    && K.W.x > 217 && K.S.x < 217 && K.W.y < cy && K.S.y < cy && K.Q.x < 217 - 12 && K.E.x > 217 + 12 && Object.values(K).every(k => !k.on) && Object.keys(K).length === 12;
  // nose-on: the camera looks down −Y (body Y towards it); R = X, U = −Z
  const nose = { R: [1, 0, 0], U: [0, 0, -1], Fw: [0, -1, 0] }, K2 = keys(P.rcsPic([0, 0, 0, 1], nose, I0));
  const noseOK = K2.I.mark && K2.I.dotm && K2.K.mark && !K2.K.dotm && !K2.L.mark && !K2.U.mark && K2.U.y > cy + 10 && K2.O.y < cy - 10;
  // a key held lights its arrow, only it
  const K3 = keys(P.rcsPic([0, 0, 0, 1], side, { ...I0, tx: -1, roll: 1 })), lit = Object.keys(K3).filter(k => K3[k].on).sort().join('');
  // the card: in the list, its rows (the picture, the gas), kept in a burn only near a target
  const cards = page.slice(page.indexOf('const HUD_CARDS=['), page.indexOf('function renderCards('));
  const env = { T: null }, K4 = new Function('env', 'const mode="flight",view="flight",S={alive:true,landed:false,rcs:true,v:[0,0,0],r:[1,0,0]},GAUGES=true,impact=null,localStorage={getItem:()=>null},performance={now:()=>0},CP_CARDS=["mission"],'
    + 'dot=()=>0,len=v=>Math.hypot(...v),toolOK=()=>true,ascentOn=()=>false,cpPhase=()=>env.ph,rcsJets=()=>({}),rcsCardRows=()=>[["pic"],["Gas","1 kg"]],tgtOf=()=>env.T,RCS_NEAR=' + P.RCS_NEAR + ','
    + 'missionRows=()=>[["a","b"]],dvRows=()=>[],fleetRows=()=>[],payloadRows=()=>[],statRows=()=>[],agRows=()=>[],rvRows=()=>[],tgtRows=()=>[],dockRows=()=>[],approachOn=()=>false,approachRows=()=>[],tipRows=()=>[],bayRows=()=>[],armRows=()=>[],spinRows=()=>[],wheelRows=()=>[],rcsRows=()=>[],aoaRow=()=>[],aeroRow=()=>[],heatRow=()=>[],structRow=()=>[],impactRow=()=>[],landRow=()=>[];'
    + 'const rcsNear=()=>{const T=tgtOf(S);return!!T&&len(T.dr)<RCS_NEAR};' + cards + 'return {on:()=>hudCardsOn().map(x=>x.c.id).join(",")};')(env);
  env.ph = null; const quiet = K4.on(); env.ph = 'burn'; const far = K4.on(); env.T = { dr: [400, 0, 0] }; const near = K4.on(); env.T = { dr: [5000, 0, 0] }; const tooFar = K4.on();
  const cardOK = quiet === 'mission,rcs' && far === 'mission' && near === 'mission,rcs' && tooFar === 'mission' && /class="pic"/.test(page.slice(page.indexOf('function renderCards(')));
  check('flow-64: the RCS card draws the keys on the craft as the camera sees it (translate on the axes, attitude on arcs, an axis at the camera a ⊙/⊗ mark), lights the key held, and stays in a burn only near a target (Q633)',
    sideOK && noseOK && lit === 'JQ' && cardOK,
    `side ${sideOK} (${Object.entries(K).map(([k, v]) => `${k} ${v.x},${v.y}${v.mark ? (v.dotm ? '⊙' : '⊗') : ''}`).join(' ')}) · nose-on ${noseOK} (${Object.entries(K2).map(([k, v]) => `${k} ${v.x},${v.y}${v.mark ? (v.dotm ? "⊙" : "⊗") : ""}`).join(" ")}) · lit "${lit}" · cards quiet "${quiet}", burn "${far}", near "${near}", 5 km "${tooFar}"`);
}

// flow-65. The two sans, bundled (flow, QUEUE Q652; D52; ELEMENTS.md § 7.1): IBM Plex Sans (one variable file) for the
// paper places and B612 (regular, bold) for the lit panels, woff2 in fonts/ beside their licences, an @font-face each
// beside VT323's, --f-paper and --f-panel to use them by, and the two glyphs neither face has drawn in CSS.
{
  const H = html.replace(/\r\n/g, '\n');
  const files = ['ibm-plex-sans-var', 'b612-regular', 'b612-bold'].map(f => { try { return readFileSync(new URL(`./fonts/${f}.woff2`, import.meta.url)); } catch { return null; } });
  const woff2 = files.every(b => b && b.length > 10000 && b.length < 200000 && b.toString('latin1', 0, 4) === 'wOF2');
  const lic = ['OFL-ibmplexsans.txt', 'OFL-b612.txt'].every(f => { try { return /SIL OPEN FONT LICENSE/i.test(readFileSync(new URL(`./fonts/${f}`, import.meta.url), 'utf8')); } catch { return false; } });
  const faces = /@font-face\{font-family:'IBM Plex Sans';font-weight:100 700;font-stretch:75% 100%;src:url\(fonts\/ibm-plex-sans-var\.woff2\)/.test(H)
    && /@font-face\{font-family:'B612';src:url\(fonts\/b612-regular\.woff2\)/.test(H) && /@font-face\{font-family:'B612';font-weight:700;src:url\(fonts\/b612-bold\.woff2\)/.test(H);
  const vars = /--f-paper:'IBM Plex Sans'/.test(H) && /--f-panel:B612/.test(H);
  const glyphs = /\.g-tri\{[^}]*clip-path:polygon\(50% 0,100% 100%,0 100%\)/.test(H) && /\.g-pr\{[^}]*clip-path:polygon\(0 0,100% 50%,0 100%\)/.test(H);
  check('flow-65: IBM Plex Sans and B612 are bundled (woff2 with their OFL licences), each has an @font-face, --f-paper and --f-panel name them, ▲ and ▸ are drawn (Q652)',
    woff2 && lic && faces && vars && glyphs, `woff2 ${woff2} (${files.map(b => b ? (b.length / 1024).toFixed(0) + ' KB' : 'missing').join(', ')}) · licences ${lic} · @font-face ${faces} · vars ${vars} · glyphs ${glyphs}`);
}

// flow-66. The phase card (flow, QUEUE Q477; ELEMENTS.md § 6.1, mockups/kit/flight.html round 2): bottom right, what the
// phase needs, each row one line (label, gauge, figure); a row for each lit lamp, of the lamp's name, with the fix under it;
// quiet and dark, no card. phaseCard (app/cockpit.js) on stubs: the climb, the climb with the heat lamp, a burn to a node,
// quiet with the link lamp, quiet and dark; and the panel's layout keeps the three bottom bezels apart (panelLayout).
{
  const H = html.replace(/\r\n/g, '\n'), page = H.slice(H.indexOf('// ==== SIM END'));
  const src = page.slice(page.indexOf('function hlFracs'), page.indexOf('let mcAck')) + page.slice(page.indexOf('function phaseCard'), page.indexOf('const phaseRowHTML'));
  const env = { T: {} };
  const mk = new Function('env', "const mode='flight',TELLUS=env.T,certOf=()=>1,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=v=>Math.hypot(...v),turnFlat=()=>null,spentStage=()=>null,dryKey='',"
    + "toolOK=()=>true,impVerdict=()=>null,fmtC=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0'),nodeBurnTime=()=>38,nodeLead=()=>19,dvPlan=()=>[];"
    + "let S,simT=0,impact=null;const cpPhase=()=>env.ph,turnGuide=()=>env.g||null,nodeInfo=s=>s.node?{rem:s.node.dv}:null,linkOf=()=>env.link||{ok:true};"
    + src + ';return o=>{S=o;return phaseCard()}');
  const run = (o, e) => { Object.assign(env, { ph: null, g: null, link: null }, e); return mk(env)({ alive: true, landed: false, rec: { launched: true }, thrust: 0, v: [0, 0, 1], r: [0, 0, 7e6], qdyn: 0, ...o }); };
  const jt = { on: true, sk1: 'a', sk2: 'b', d: { name: 'Petrel' }, parent: { d: { name: 'Tank 8' } } };
  const climb = run({ qdyn: 35300, maxLoadP: jt, maxLoad: 0.19, thrust: 1e5 }, { ph: 'ascent' });
  const hot = run({ qdyn: 36100, maxLoadP: jt, maxLoad: 0.96, thrust: 1e5, hot: { T: 870, d: { Tmax: 1000, name: 'Parachute' } } }, { ph: 'ascent' });
  const burn = run({ node: { t: 72, dv: [124, 0, 0] } }, { ph: null });
  const link = run({ body: env.T }, { ph: null, link: { ok: false, why: 'no station in view' } });
  const dark = run({}, { ph: null });
  const txt = P => P ? `${P.name}: ${P.rows.map(r => `${r.l} ${r.v}${r.u ? ' ' + r.u : ''}${r.g != null ? ` [${r.g.toFixed(2)}${r.t ? '|' + r.t : ''}]` : ''}${r.fix ? ` (${r.fix})` : ''}`).join(', ')}${P.pmt ? ` > ${P.pmt}` : ''}` : 'none';
  const cOK = climb && climb.name === 'Ascent' && climb.rows.length === 2 && climb.rows[0].v === '35.3' && climb.rows[1].l === 'Structure' && climb.rows[1].v === '19' && climb.rows[1].t === 0.8 && !climb.rows[1].fix;
  const hOK = hot && hot.rows.map(r => r.l).join() === 'Q,Structure,Heat' && hot.rows[1].fix === 'At the petrel joint: throttle down' && hot.rows[2].v === '870' && /Parachute is hottest/.test(hot.rows[2].fix);
  const bOK = burn && burn.name === 'Burn' && burn.rows.map(r => `${r.l} ${r.v}`).join() === 'Δv to go 124,Ignition in 0:53,Burn time 0:38';
  const lOK = link && link.name === 'Caution' && link.rows.length === 1 && link.rows[0].l === 'Link' && /recorder keeps the data/.test(link.rows[0].fix);
  const lay = page.includes("if(r.left<m.right+2&&r.right>m.left-2)e.style.bottom=Math.round(innerHeight-m.top+8)+'px'") && page.includes('panelLayout();cardsLayout();');
  check('flow-66: the phase card: the climb (q, the structure against its tick), a lamp\'s row with its fix, a burn to a node (Δv to go, ignition, burn time), a quiet lamp\'s row alone, none when dark; the bottom bezels kept apart',
    cOK && hOK && bOK && lOK && dark === null && lay, `climb ${txt(climb)} · hot ${txt(hot)} · burn ${txt(burn)} · link ${txt(link)} · dark ${txt(dark)} · layout ${lay}`);
}

// flow-67. "This flight is for" (flow, QUEUE Q549; notes/flow.md § "Plan: the aim and the mission card", slice 3): the
// Assembly lists each accepted contract and the next mission (aimOf); with nothing saved, what the design carries the
// needs of is ticked. Ticks go to stack.aim.jobs; the Δv goal (orbitNeed, launchWarnings, so the Rollout) reads what is
// ticked; a ticked job the design can't do is a check; two ticked orbits that can't both be flown: the second says so and
// sets no goal. The aim survives save and load and changes no key the design is known by (procKey, designKey, designName).
{
  const D = new Function(src + 'return {PROG,HOOK,PRESETS,MISSIONS,newShip,toV2,aimOf,aimGoals,aimToggle,aimWarnings,launchWarnings,orbitNeed,flightAims,procKey,designKey,designName,resetHome:()=>{HOME=0;RIVALS=raceSchedule()},chooseStart};')();
  const P = D.PROG; D.HOOK.news = () => {}; D.HOOK.save = () => {};
  D.resetHome(); Object.assign(P, { homeArch: 'openSuper', day: 0, rel: {}, op: {}, sanc: {}, done: {}, own: null, decisions: [], site: null }); D.chooseStart('agency');
  const sat = (id, alt, inc) => ({ id, type: 'sat', src: 'com', client: 0, p: { alt, tol: 25, inc, itol: 3, pay: 40, dur: 90 }, deadline: 999 });
  P.active = [sat(1, 400, 45), sat(2, 900, 45), { id: 3, type: 'apex', src: 'sci', client: 0, p: { lo: 40, hi: 55, pay: 14, dur: 90 }, deadline: 999 }];
  const cl = x => JSON.parse(JSON.stringify(x)), names = a => a.jobs.join(','), W = (st, re) => D.launchWarnings(st).filter(([, x]) => re.test(x)).map(([, x]) => x);
  // the Satellite carries an instrument package: both satellites ticked, the second's orbit clashes; no chute: the apex job isn't
  const satD = cl(D.PRESETS.Satellite), a0 = D.aimOf(satD), row = (a, k) => a.rows.find(r => r.key === k) || {};
  const next = a0.rows.find(r => r.k === 'mission');
  const defOK = a0.rows.length >= 3 && row(a0, 'c:1').on && row(a0, 'c:2').on && !!row(a0, 'c:2').clash && !row(a0, 'c:1').clash && !a0.saved
    && row(a0, 'c:1').needs.every(n => n.ok) && row(a0, 'c:3').on === row(a0, 'c:3').needs.every(n => n.ok);
  const g0 = D.aimGoals(a0), clashW = W(satD, /different orbit/);
  // untick the 400 km one: the 900 km satellite sets the orbit, and the Δv goal moves with it
  const need0 = D.orbitNeed(satD).need; D.aimToggle(satD, 'c:1', false); const a1 = D.aimOf(satD), need1 = D.orbitNeed(satD).need, g1 = D.aimGoals(a1);
  const tickOK = !a1.jobs.includes('c:1') && a1.saved && g1.length === 1 && g1[0].alt === 900 && need1 > need0 + 100 && !W(satD, /different orbit/).length
    && D.launchWarnings(satD).some(([, x]) => /Satellite to 900 km/.test(x));
  // the Hopper carries no package: nothing of the satellites ticked; ticked by hand, it is a check with what's missing
  const hop = cl(D.PRESETS.Hopper), h0 = D.aimOf(hop), hNeed = D.orbitNeed(hop);
  D.aimToggle(hop, 'c:1', true); const hW = W(hop, /Satellite to 400 km, 45° needs an instrument package: none aboard/);
  const hopOK = !row(h0, 'c:1').on && !row(h0, 'c:2').on && !D.aimGoals(h0).some(g => g.alt) && hW.length === 1 && D.aimGoals(D.aimOf(hop))[0].alt === 400;
  // nothing ticked: low orbit; a job done since it was ticked drops off and says so
  satD.aim = { jobs: [] }; const none = D.orbitNeed(satD).goal; satD.aim = { jobs: ['c:2', 'c:9'] }; const dr = D.aimOf(satD);
  const restOK = none === null && dr.dropped === 1 && names(dr) === 'c:2';
  // the keys a design is known by don't move; saved and loaded, the ticks stay; a preset's ticks live in memory only
  const v2 = D.toV2(cl(D.PRESETS.Hopper)), bare = cl(v2); v2.aim = { jobs: ['c:3'] };
  const keyOK = D.procKey(v2) === D.procKey(bare) && D.designKey(v2) === D.designKey(bare) && D.designName(v2) === D.designName(bare) && names(D.aimOf(cl(v2))) === 'c:3';
  // given goals (as the vehicle tests pass) there are no job checks; flightAims stays the aim's goals
  const passOK = !D.launchWarnings(hop, []).some(([, x]) => /none aboard/.test(x)) && JSON.stringify(D.flightAims(hop)) === JSON.stringify(D.aimGoals(D.aimOf(hop)));
  // the page: the block atop the Assembly's column, its ticks written by aimToggle; the Δv, power and lifetime lines read the aim
  const H = html.replace(/\r\n/g, '\n');
  const wire = /<div id="aimWrap"><h2[^>]*>This flight is for<\/h2><div id="aimBox"><\/div><\/div>\s*<\/details>/.test(H) && /\$\('aimBox'\)\.addEventListener\('change',[^\n]*aimToggle\(stackDef,k,e\.target\.checked\);editorChanged\(\)/.test(H)
    && /function orbitLine\(\)\{const O=orbitNeed\(stackDef,aimGoals\(aimOf\(stackDef,S\)\)\)/.test(H) && (H.match(/aimGoals\(aimOf\(stackDef,[sS]\)\)/g) || []).length >= 3;
  check('flow-67: "This flight is for": the jobs listed and ticked by what the design carries, ticks in stack.aim moving the Δv goal, a missing need and a clashing orbit as checks, keys unchanged (Q549)',
    defOK && clashW.length === 1 && g0.length >= 1 && g0.every(g => g.alt !== 900) && tickOK && hopOK && restOK && keyOK && passOK && wire,
    `default ${defOK} (${a0.rows.map(r => `${r.key}${r.on ? '✓' : ''}${r.clash ? '⚠' : ''}`).join(' ')}; next ${next ? next.title : '—'}) · clash warn ${clashW.length} · goals ${g0.map(g => g.alt).join('/')} · untick ${tickOK} (${need0.toFixed(0)} → ${need1.toFixed(0)}) · hopper ${hopOK} (${hW.length}) · none/dropped ${restOK} (${dr.dropped}) · keys ${keyOK} · given goals ${passOK} · wiring ${wire}`);
}

// flow-72. Q238. The actual builder and program serializer, with the same nine parts as flow-70.
{
  const {boot} = await import(new URL('./apphost.mjs',import.meta.url));
  const H=boot({renderEvery:1}), r=H.run, pal=H.getEl('palette'), input=H.getEl('partFind');
  const rows=()=>pal.children.filter(b=>b.dataset.part), keys=()=>rows().map(b=>b.dataset.part);
  const row=k=>rows().find(b=>b.dataset.part===k), fold=id=>pal.children.find(b=>b.dataset.cat===id);
  const search=text=>{input.value=text;input.oninput()};
  const seen=k=>r('PROG.partList.seen.includes('+JSON.stringify(k)+')');
  r("programNew({wseed:1});ttlFound('agency');go('assembly');stackDef=structuredClone(PRESETS.Sounding);editorChanged()");
  const shut=!rows().length && fold('engine').ariaExpanded==='false';
  fold('tank').click();
  const starter=keys().join() === 't1,t2' && !rows().some(b=>b.innerHTML.includes('NEW'));
  fold('tank').click();
  r('PROG.done={loads:{flight:1},weather:{flight:1}};PROG.flights=1;BLD.palette()');
  const nine=rows().length===9 && rows().every(b=>b.innerHTML.includes('NEW')) &&
    /3.*2 new/.test(fold('engine').textContent) && row('kestrel').innerHTML.includes('Structural test flight') &&
    row('t4').innerHTML.includes('Above the weather');
  check('flow-72: folded starter groups expose only mission grants with counts and reasons',
    shut && starter && nine,keys().join());
  const before=r('JSON.stringify([stackDef,PROG.done,PROG.funds,PROG.flights])');
  // A brief pass, a deliberate read and a pickup. Supply just the pointer state missing in apphost.
  const petrel=row('petrel');
  petrel.onmousemove();petrel.onmouseleave();H.timers();
  const brief=!seen('petrel');
  pal.contains=b=>pal.children.includes(b);petrel.matches=()=>true;
  petrel.onmousemove();H.timers();
  const read=seen('petrel') && !seen('kestrel') && /1 new/.test(fold('engine').textContent);
  r("BLD.grab('kestrel')");H.frame(2);H.key('Escape');
  const cancelled=seen('kestrel') && !r('BLD.st.held') && !!row('kestrel') && !row('kestrel').innerHTML.includes('NEW');
  fold('tank').click();
  const saved=r('progJSON()');
  search('KeSTrel');const found=keys().join()==='kestrel';
  const enter={key:'Enter',target:row('kestrel'),preventDefault(){},stopPropagation(){}};
  pal.onkeydown(enter);pal.onkeydown({...enter,target:row('kestrel'),repeat:true});
  const picked=r("BLD.st.held?.k==='kestrel'");H.key('Escape');
  search('condor');const locked=keys().includes('condor') && !r("partOpen('condor').ok");
  search('nothing like this');const empty=!rows().length && /No parts/.test(H.getEl('partCount').textContent);
  search('');
  const restored=!!row('t1') && !row('kestrel') && r('progJSON()')===saved;
  check('flow-72: hover, pickup and cancellation clear only the intended marks. Search preserves folds and launch gates',
    brief && read && cancelled && found && picked && locked && empty && restored && before===r('JSON.stringify([stackDef,PROG.done,PROG.funds,PROG.flights])'),
    JSON.stringify({brief,read,cancelled,found,picked,locked,empty,restored}));
  H.ctx.__saved=saved;
  const loaded=r("progLoad(globalThis.__saved,HOME)===null");r('BLD.palette()');
  const kept=!!row('t1') && !row('petrel') && !row('kestrel') && !!row('rwheel');
  r(`{const p=JSON.parse(globalThis.__saved);delete p.partList;p.lastDebrief={cards:[{k:'part',id:'petrel'}]};
      progLoad(p,HOME);BLD.palette()}`);
  const legacy=keys().join()==='petrel' && !seen('petrel') && seen('kestrel');
  r("programNew();chooseStart('agency');BLD.palette()");
  const reset=!rows().length && r('!PROG.partList.open.length&&!PROG.partList.seen.length');
  check('flow-72: reload keeps the choices, legacy grants from the last report surface and a new career resets both lists',
    loaded && kept && legacy && reset && !H.errs.length,JSON.stringify({loaded,kept,legacy,reset,errors:H.errs.slice(0,2)}));
}

// flow-73. Q237. Assembly uses Rollout's verdict and Q661's initiating events.
{
  const {boot}=await import(new URL('./apphost.mjs',import.meta.url));
  const H=boot(),r=H.run,el=H.getEl,html=id=>el(id).innerHTML;
  const load=d=>r('BLD.load('+d+')'),poll=()=>html('edPoll').replace(/<[^>]+>/g,'');
  r("programNew({wseed:1});ttlFound('agency');go('assembly')");
  load("['sci','t2','t2','t2','sparrow']");
  const before=r('JSON.stringify([stackDef,PROG.done,PROG.funds])');
  el('tabStages').click();
  const weak=/NO-GO/.test(poll()) && /Sea-level TWR 0.86/.test(poll()) &&
    el('edChecks').classList.contains('hidden') && !el('edStages').classList.contains('hidden') &&
    r("rollChecks().some(c=>c[0]==='bad'&&c[3]==='Liftoff')");
  el('tabPart').click();
  const pinned=el('tabPart').ariaSelected==='true' && /1 to fix/.test(poll()) &&
    before===r('JSON.stringify([stackDef,PROG.done,PROG.funds])');
  r("PROG.done={weather:{},loads:{}}");load("['bio','t4','fins','kestrel']");
  const chute=/^GO/.test(poll()) && /0 to fix · 1 to watch/.test(poll()) && /No parachute/.test(poll()) &&
    r("rollChecks().some(c=>c[0]==='warn'&&c[3]==='Flight')");
  load("['bio','t1','sparrow']");
  const two=/2 to watch/.test(poll()) && /unstable/i.test(poll()) && !/No parachute/.test(poll()) &&
    /No parachute/.test(html('stats'));
  check('flow-73: changing tabs keeps the low-thrust stop and the passenger warning distinct',
    weak&&pinned&&chute&&two,JSON.stringify({weak,pinned,chute,two,poll:poll()}));
  r("PROG.done={}");load('PRESETS.Orbiter');
  const grouped=/Structural test flight ×3/.test(poll()) && /Passenger: the hop ×1/.test(poll()) &&
    (html('stats').match(/<b>Structural test flight<\/b>/g)||[]).length===1 && html('stats').includes('Kestrel') &&
    html('stats').includes(r("(()=>{const c=vesselCost(S.parts).cost;return 'Hardware '+fmtM(c)+' + ops '+fmtM(opsOf(c))})()"));
  load("PRESETS['TV Satellite']");
  const advanced=/Over budget/.test(poll()) && /Locked/.test(poll()) && /joint/i.test(poll()) &&
    /2 to fix · 1 to watch/.test(poll()) && !/undefined|NaN/.test(html('stats'));
  load("toV2(PRESETS.Sounding)");el('tabChecks').click();
  r('BLD.st.sel=stackDef.root;BLD.panel()');
  const part=r("edTab==='Part'") && el('edHandling').classList.contains('hidden');
  r('BLD.st.sel=null;BLD.panel()');
  const craft=!el('edHandling').classList.contains('hidden') && html('edHandling').includes('Whole craft');
  check('flow-73: locked families, concurrent blockers and caution, selected part and whole craft',
    grouped&&advanced&&part&&craft,JSON.stringify({grouped,advanced,part,craft}));
  el('tabStages').click();load('PRESETS.Crossfeed');
  const rows=()=>Array.from(r("edPlan.steps.map((_,i)=>edBurn(i))"));
  const cross=rows(),linked=cross.length===5 && cross.slice(0,4).every((row,i)=>
    row.includes(r('edPlan.stages['+i+'].dvV.toFixed(0)')+' m/s') && row.includes('Sea-level TWR')) &&
    cross[1].includes('3 continuing') && cross[2].includes('1 continuing') && cross[4].includes('No planned burn');
  load("toV2(['fair','t2','petrel','dec','t4','kestrel'])");
  r(`{BLD.ensureIds(stackDef);const ids=assemble(stackDef).stages.map(row=>row.map(a=>a.id));
      stackDef.stg=BLD.stgEdit(ids,{stage:2},{gap:0});editorChanged()}`);
  const custom=rows(),fair=custom[0].includes('No planned burn') && !custom[0].includes('TWR') &&
    custom[1].includes(r('edPlan.stages[0].dvV.toFixed(0)')+' m/s');
  load('{v:2,root:null}');
  const cleared=!poll()&&!el('edTotals').textContent&&r('edPlan===null');
  check('flow-73: burn figures follow Crossfeed drops, skip a fairing-only first press and clear on empty',
    linked&&fair&&cleared&&!H.errs.length,JSON.stringify({linked,fair,cleared,errors:H.errs.slice(0,2)}));
}

// flow-75. Q343. Compare the actual builder rows with stage(), including spent hardware.
{
  const {boot}=await import(new URL('./apphost.mjs',import.meta.url));
  const H=boot(),r=H.run,rows=()=>H.getEl('edSequence').children[0].children.filter(n=>n.classList.contains('srow'));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const order=()=>r('assemble(stackDef).stages.map(row=>row.map(a=>a.id))');
  // The payload library uses variadic append, which the minimal apphost DOM lacks.
  const create=H.ctx.document.createElement;
  H.ctx.document.createElement=tag=>{
    const e=create(tag);e.append=(...nodes)=>nodes.forEach(n=>e.appendChild(n));return e};
  const move=(i,key)=>rows()[i].onkeydown({key,altKey:true,preventDefault(){},stopPropagation(){}});
  r("programNew({wseed:1});ttlFound('agency');go('assembly');edShowTab('Stages')");
  function verify(name){
    const before=r('JSON.stringify(stackDef)');
    const effects=r(`(()=>{
      const ship=newShip(stackDef),ids=parts=>parts.map(p=>p.i),effects=[];
      const safe=TEST.nofail;TEST.nofail=true;
      try{
        for(const ev of ship.events){
          const before=ship.parts.filter(p=>p.on),lit=ship.segs.map(g=>g.ignited),shells=before.filter(p=>p.profF&&!p.fj),
            spun=before.filter(p=>!p.spinT),old=before.map(p=>agOut(ship,p));
          stage(ship);
          const fair=ids(shells.filter(p=>p.fj));
          effects.push({
            release:[...ids(before.filter(p=>!p.on)),...fair],fair,
            light:[...ids(before.filter(p=>p.on&&p.d.kind==='engine'&&!lit[p.seg]&&ship.segs[p.seg].ignited)),...ids(spun.filter(p=>p.spinT))],
            deploy:ids(before.filter((p,j)=>p.on&&old[j]!==agOut(ship,p)))})}
      }finally{TEST.nofail=safe}
      return effects})()`);
    const actual=rows().map(n=>{
      n.onmouseenter();
      const {release,fair,light,deploy}=r('BLD.st.preview');
      n.onmouseleave();
      return {release,fair,light,deploy}});
    check('flow-75: '+name+' matches the hardware for each press',
      effects.length>0&&same(actual,effects)&&before===r('JSON.stringify(stackDef)')&&!H.errs.length,
      JSON.stringify({actual,effects,errors:H.errs.slice(0,2)}))}
  r('BLD.load(PRESETS.Crossfeed)');verify('Crossfeed both booster pairs, mixed ignition/drop and chute');
  r("BLD.load(['sci','spin','t2','sparrow'])");verify('spin motors');
  r(`{const d=toV2(['bay','t2','petrel','dec','t4','kestrel']);BLD.ensureIds(d);
    d.ag=[{id:1,name:'Doors',op:'out',n:[d.root.id]}];
    d.stg=[[...assemble(d).stages.flat().map(a=>a.id),'g:1']];BLD.load(d)}`);
  verify('drop before ignition and surviving group');
  r(`{const d=toV2(['fair','t2','petrel','dec','t4','kestrel']);
    const entry=payNew('Weather',{v:2,root:{k:'frame',c:[{k:'core6',at:'u',c:[]},{k:'scam',at:{f:'s1',s:.5,t:.5},c:[]}]}});
    d.root.c.push({...payNode(entry),at:'u'});BLD.ensureIds(d);BLD.load(d)}`);
  const auto=order(),expected=[auto[2],auto[0],auto[1],...auto.slice(3)];
  move(2,'ArrowUp');move(1,'ArrowUp');
  const moved=same(order(),expected)&&r("BLD.st.preview.fair.length===1&&stackDef.stg.flat().every(id=>!id.includes('#'))");
  verify('custom fairing first');
  H.key('z',{ctrlKey:true});H.key('z',{ctrlKey:true});
  const undone=same(order(),auto)&&r('!stackDef.stg');
  H.key('y',{ctrlKey:true});H.key('y',{ctrlKey:true});
  const redone=same(order(),expected);
  const reloaded=r(`designSave('Q343',stackDef);progLoad(progJSON(),HOME)===null`);
  r("BLD.load(designLib().saved.find(e=>e.name==='Q343').stack)");
  const reopened=same(order(),expected);verify('saved payload reopened');
  rows()[0].children[2].children[2].click();
  const merged=same(order(),[[...expected[0],...expected[1]],...expected.slice(2)]);
  verify('explicit merge');
  H.key('z',{ctrlKey:true});
  rows()[0].children[0].click();H.getEl('tabChecks').click();
  const cleared=r('!BLD.st.preview');
  check('flow-75: keyboard order, history, save, explicit merge and clearing on tab exit',
    moved&&undone&&redone&&reloaded&&reopened&&merged&&same(order(),expected)&&cleared&&!H.errs.length,
    JSON.stringify({moved,undone,redone,reloaded,reopened,merged,cleared,errors:H.errs.slice(0,2)}));
}

// flow-78. The illustrated Assembly catalog and its commands leave launch decisions to Rollout.
{
  const {boot}=await import(new URL('./apphost.mjs',import.meta.url));
  const H=boot(),r=H.run,e=H.getEl,has=cls=>e('editor').classList.contains(cls);
  const button=k=>e('edTools').children[0].children.find(b=>b.dataset.cmd===k);
  r("programNew({wseed:1});ttlFound('agency');go('assembly');BLD.load(PRESETS.Sounding)");
  const before=r('JSON.stringify([stackDef,PROG.done,PROG.funds,rollChecks()])');
  const pitch=r('cam.pitch=.27');H.key('t');
  const overhead=r('cam.pitch===Math.PI/2')&&button('top').ariaPressed==='true';
  H.key('t');
  check('flow-78: T and the top view button agree and restore pitch',
    overhead&&r('cam.pitch')===pitch&&button('top').ariaPressed==='false');
  const on=has('assemblyDesign')&&e('edPartsBtn').ariaPressed==='true';
  e('edDesignsBtn').click();
  const library=has('designsOpen')&&e('edDesignsBtn').ariaPressed==='true'&&e('presets').children.some(b=>b.textContent==='Sounding');
  e('partFind').select=()=>{};   // apphost inputs lack native selection
  H.key('/');
  const search=!has('designsOpen');
  e('partFind').value='condor';e('partFind').oninput();
  const condor=e('palette').children.find(b=>b.dataset.part==='condor');
  const icon=condor?.classList.contains('lock')&&condor.innerHTML.includes('part-picture')&&condor.innerHTML.includes('Condor');
  e('edFold').click();
  const folded=!e('partFind').value&&!r('PROG.partList.open.length');
  button('tools').click();const menu=has('toolOptions');button('tools').click();
  button('view').click();const clear=has('clearView');button('view').click();
  check('flow-78: real locked rows have drawings, designs and parts switch, viewing preserves the craft and poll',
    on&&library&&search&&icon&&folded&&menu&&clear&&!has('clearView')&&!has('toolOptions')&&
    before===r('JSON.stringify([stackDef,PROG.done,PROG.funds,rollChecks()])'),
    JSON.stringify({on,library,search,icon,folded,menu,clear}));
  const build=()=>r('JSON.stringify([S.parts.map(p=>p.d.key),S.events,PROG.funds,rollChecks()])'),flight=build();
  button('clear').click();
  const empty=r('BLD.isEmpty(stackDef)')&&e('bRoll').disabled&&button('save').disabled;
  button('undo').click();
  const restored=!e('bRoll').disabled&&flight===build();
  r('BLD.benchOpen(null)');
  const bench=!has('assemblyDesign')&&e('edPane').classList.contains('bench');
  r('BLD.benchClose(false)');
  check('flow-78: clear, undo, payload bench and rocket table keep separate controls',
    empty&&restored&&bench&&has('assemblyDesign')&&!H.errs.length,JSON.stringify({empty,restored,bench,errors:H.errs.slice(0,2)}));
}

// flow-77. Q679. Bench controls, locks, proposed mounts, preview, save, pickup and restore.
{
  const {boot}=await import(new URL('./apphost.mjs',import.meta.url));
  const H=boot({seed:1}),r=H.run,el=H.getEl;
  const press=dataset=>{for(const fn of el('editor')._h.click)fn({target:{closest:()=>({dataset})}})};
  const design=()=>r("JSON.stringify(stackDef)"),panel=()=>el('editor').classList.contains('bench');
  r("programNew({wseed:1});ttlFound('agency');go('assembly');BLD.load(PRESETS.Beeper)");
  const rocket=design(),funds=r('PROG.funds');
  r('BLD.benchOpen()');
  const empty=panel()&&el('pbCarry').disabled&&el('stats').textContent.includes('Empty payload');
  press({shelf:'starters'});el('presets').children[1].click();
  const locked=el('stats').textContent.includes('Locked')&&!r('PROG.done.beeper');
  el('pbUndo').click();el('pbSave').click();
  const back=!panel()&&design()===rocket&&r('!BLD.st.held');
  check('flow-77: a locked starter is editable and the rocket survives an empty save',
    empty&&locked&&back,JSON.stringify({empty,locked,back}));
  r("PROG.done.beeper=1;BLD.benchOpen(PROG.payloads[0])");
  for(const fit of ['frame','core6','scam','whip','bpanel'])press({fit});
  const craft=design(),fits=r("Math.abs(S.mass-226.2)<1e-4&&S.parts.filter(p=>p.d.key==='bpanel').length===2")&&
    !el('stats').textContent.includes('Locked')&&!el('pbOrbit').disabled;
  const preview=r(`(()=>{
    const ship=S,turn=qaxis([0,0,1],Math.PI/2),w={turn};
    const base=attEnv('ground',0),aim=attEnv('ground',0,0,w);
    const sample=attSamples('ground',w),V=viewsOf(ship,'ground',w);
    return sample.length===72&&Math.abs(dot(base.g,aim.g))<1e-9&&base.lit===aim.lit&&
      !attEnv('ground',.5,0,w).lit&&Number.isFinite(viewPower(V).W)&&attSamples('ground')!==sample})()`);
  press({shelf:'fitted'});press({lift:'1'});const moving=r('!!BLD.st.held')&&el('pbSave').disabled;
  press({put:'1'});const canceled=design()===craft;
  el('pbPanels').click();const clear=el('editor').classList.contains('pbClear');
  el('pbName').value='Survey 1';el('pbName').oninput();el('pbCarry').click();
  const carry=!panel()&&design()===rocket&&r("BLD.st.held.k==='pay'&&BLD.st.held.name==='Survey 1'");
  r('BLD.drop();BLD.benchOpen(PROG.payloads[0])');
  const reopened=design()===craft&&el('pbName').value==='Survey 1'&&!el('editor').classList.contains('pbClear');
  el('pbSave').click();
  check('flow-77: real mount geometry, preview samples, cancel, carry, reopen and return preserve career state',
    fits&&preview&&moving&&canceled&&clear&&carry&&reopened&&!panel()&&r('PROG.funds')===funds&&!H.errs.length,
    JSON.stringify({fits,preview,moving,canceled,clear,carry,reopened,errors:H.errs}));
  // A linked block follows the saved payload. Only an explicit, confirmed save can empty it.
  r("BLD.load({v:2,root:{k:'fair',c:[{...payNode(PROG.payloads[0]),at:'u'}]}})");
  const linked=()=>r('JSON.stringify([PROG.payloads[0],stackDef.root.c[0].pd,S.mass])'),original=linked();
  const emptyBench=()=>r("BLD.benchOpen(PROG.payloads[0]);BLD.load({v:2,root:null})");
  r("confirm=()=>{throw Error('Unexpected prompt on navigation')}");
  emptyBench();r("go('program')");
  const left=r("screenNow()==='program'")&&linked()===original;
  r("go('assembly');confirm=()=>false");emptyBench();el('pbSave').click();
  const kept=!panel()&&linked()===original;
  r("confirm=()=>true");emptyBench();el('pbSave').click();
  const cleared=!panel()&&r("!PROG.payloads[0].d.root&&!stackDef.root.c[0].pd.root&&PROG.payloads[0].m===0");
  check('flow-77: leaving an empty bench preserves linked hardware unless saving empty is confirmed',
    left&&kept&&cleared&&!H.errs.length,JSON.stringify({left,kept,cleared,errors:H.errs}));
}
