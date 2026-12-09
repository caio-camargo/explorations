// tests/space.mjs — test sections: space (and bodies). Not a module on its own: shards.mjs splices every file in tests/ (in the
// order of TEST_FILES) between test.mjs's prelude (the SIM as `api`, `check`) and its summary, and runs that as one module.
// Add a section at the end of your lane's file: "// <lane>-<n>. Title" at column 0, then a { block }. NOTES § "Test shards".

// bodies-1. The Selene and Nyx ladders, flown from the pad by procedures on the Probe and Sample Return presets (bodies
// session; the flights are fly_ladder.mjs). Only each mission's prerequisites are done; the mission's own check decides.
// The executor's options get exercised: the far side lit on arrival, near-side impact and landing, a retrograde capture at
// Nyx (and a control: an orbit too wide for Nyx, which Tellus's tide wrecks), and a sample brought home.
{
  const P = api.PROG, saved = JSON.stringify(P), rows = flyLadder(api), row = id => rows.find(r => r.id === id) || {};
  const fmt = r => `${r.at}, ${r.days} days, ${r.dv} m/s in all, ${r.left} m/s left${r.touch ? `, touchdown ${r.touch} m/s` : ''}; ${r.cost}M`;
  for (const [id, what] of [['farside', 'the sunlit far side photographed and the pictures sent home'], ['selimp', 'an impactor heard to the end on the near side'],
    ['selland', 'a soft landing on the near side'], ['selsample', 'a Selene sample landed back on Tellus'], ['nyxfind', 'Nyx weighed by tracking residuals'],
    ['nyxfly', 'a Nyx flyby with camera and antenna'], ['nyxorb', 'a retrograde orbit round Nyx that lasts two Nyx orbits'], ['nyxland', 'a soft landing on Nyx']])
    check(`mission ladders: ${id} flown from the pad by procedure (${row(id).preset}): ${what}`, row(id).ok === true, fmt(row(id)));
  const pro = row('nyxorb:pro');
  check('mission ladders: a Nyx orbit reaching 200 km does not last (Tellus\'s tide wrecks it; which way round is Q344)', pro.ok === false && pro.days < 4.3, fmt(pro));
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// bodies-2. Procedures flown headless, for dispatch (bodies session): procFly flies a stored procedure in isolation (the
// flight on screen, the fleet, the clock and the hooks put back as they were); a procedure that can't make its goal stops
// with a deviation and a registry entry of the craft where it stopped; dispatchRun flies dispatched contracts for real.
{
  const P = api.PROG, saved = JSON.stringify(P), st = api.PRESETS.Orbiter, key = api.procKey(st);
  api.HOOK.news = () => {}; api.HOOK.msg = () => {}; api.HOOK.save = () => {};
  P.procs = {}; handAscent(api, st); const proc = P.procs[key];
  // isolation: a "flight in progress" (S, its clock, a fleet vessel, the hooks) is exactly as it was afterwards
  const S0 = api.newShip(['pod']), mark = () => {}; api.S = S0; api.t = 1234.5; api.FLEET.push(S0); api.HOOK.msg = mark; const T00 = api.ORB_T0;
  let f = api.procFly(st, proc, { pe: 180e3, ap: 180e3 });
  check('dispatch flights: a procedure flown headless reaches the asked orbit, and the flight in progress is untouched (S, clock, fleet, hooks)',
    f.ok && Math.abs(f.orb.ap - 180e3) < 15e3 && f.orb.pe > 150e3 && api.S === S0 && api.t === 1234.5 && api.FLEET.length === 1 && api.FLEET[0] === S0 && api.HOOK.msg === mark && api.ORB_T0 === T00 && P.procs[key] === proc,
    f.ok ? `${(f.orb.pe / 1e3).toFixed(0)}×${(f.orb.ap / 1e3).toFixed(0)} km, ${f.dv.toFixed(0)} m/s, ${(f.t / 60).toFixed(0)} min of flight` : JSON.stringify(f.dev || f.why));
  api.FLEET.length = 0; api.HOOK.msg = () => {};
  // short of propellant: the ballast variant (as in §28) deviates, and its entry rebuilds the craft where it stopped
  f = api.procFly(['chute', 'pod', 'ballast', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel'], proc);
  const vS = f.entry && api.vesselOf(f.entry, f.entry.epoch);
  check('dispatch flights: a design that can\'t make it deviates ("short") and hands over a registry entry that rebuilds the craft where it stopped',
    !f.ok && f.dev && f.dev.kind === 'short' && vS && vS.alive && len(sub(vS.r, f.s.r)) < 1 && Math.abs(api.dvRemaining(vS).tot - api.dvRemaining(f.s).tot) < 1,
    f.dev ? `${f.dev.kind}: ${f.dev.why} (${(f.t / 60).toFixed(1)} min in, ${((len(f.s.r) - TELLUS.R) / 1e3).toFixed(0)} km up)` : JSON.stringify(f.why));
  // the upper stage won't relight: handed over coasting up to apoapsis, with what circularising needs still aboard
  f = api.procFly(st, proc, null, { noRelight: true }); const el = elements(f.s.r, f.s.v, TELLUS.mu), need = Math.sqrt(TELLUS.mu / el.ap) - Math.sqrt(TELLUS.mu * (2 / el.ap - 1 / el.a));
  check('dispatch flights: a relight failure hands the craft over near apoapsis, periapsis in the air, the circularisation still possible by hand',
    f.dev && f.dev.kind === 'relight' && el.pe - TELLUS.R < ATM && api.dvRemaining(f.s).tot > need,
    f.dev ? `${((len(f.s.r) - TELLUS.R) / 1e3).toFixed(0)} km up, periapsis ${((el.pe - TELLUS.R) / 1e3).toFixed(0)} km; needs ${need.toFixed(0)} m/s, has ${api.dvRemaining(f.s).tot.toFixed(0)}` : 'no deviation');
  // dry runs: a new design borrows a stored procedure, provisionally, if a headless run gets it to orbit; its own first flight replaces it
  P.procs = { [key]: proc }; const heavy = ['chute', 'pod', 't1', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel'], hk = api.procKey(heavy);   // a tonne more on the upper stage
  const ad = api.procAdopt(heavy), weak = api.procAdopt(['chute', 'pod', 'ballast', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel']), one = api.procAdopt(['sci', 't8', 'kestrel']);
  const hot = api.procAdopt(['chute', 'pod', 't4', 'petrel', 'dec', 't8', 'fins', 'kestrel']);   // two tonnes more: Δv to spare on paper, but slower off the pad
  check('dry runs: a heavier variant borrows the Orbiter\'s procedure provisionally (measured on itself); one that can\'t make orbit, or stages differently, does not',
    ad.ok && P.procs[hk] && P.procs[hk].prov && P.procs[hk].from === 'Orbiter' && ad.margin > 0 && !weak.ok && !one.ok && one.tried.every(t => t.why === 'different staging'),
    `heavy: ${ad.ok ? `${ad.proc.dv.toFixed(0)} m/s to orbit, ${ad.margin.toFixed(0)} m/s to spare` : ad.why} · ballast: ${weak.why} (${(weak.tried || []).map(t => t.why).join('; ')}) · single stage: ${one.why}`);
  check('dry runs: a variant with Δv to spare on paper is still refused when the borrowed climb fails it (two tonnes more, lower thrust-to-weight: it falls back before cut-off)',
    !hot.ok && hot.tried.some(t => /falling back/.test(t.why)), `${hot.why}: ${(hot.tried || []).map(t => t.why).join('; ')}`);
  const provDv = P.procs[hk] ? P.procs[hk].dv : NaN; handAscent(api, heavy);
  check('dry runs: the design\'s own first flight replaces the borrowed procedure (records only improve, but a borrowed one always gives way)', P.procs[hk] && !P.procs[hk].prov, `borrowed ${provDv.toFixed(0)} m/s → own ${P.procs[hk] ? P.procs[hk].dv.toFixed(0) : '?'} m/s`);
  // the corridor (Q12): a climb that has already failed is handed over early, alive. Injected faults: an 8 s tumble at
  // 40 km (a stuck gimbal, say), and a recording that claims a much faster climb than this one can fly
  const flyWith = (pr, fault) => { api.t = 0; const s = api.newShip(st); api.S = s; s.noRec = true; api.procStart(s, pr); let k = 0;
    while (s.alive && s.proc && !s.proc.done && k++ < 200000) { if (fault) fault(s); api.advPhys(s); } return s; };
  let tSpin = null; const spun = flyWith(proc, s => { const h = len(s.r) - TELLUS.R; if (h > 40e3 && tSpin == null) tSpin = api.t; if (tSpin != null && api.t < tSpin + 8) s.w = [0.8, 0, 0]; });
  let tB = null; const brief = flyWith(proc, s => { const h = len(s.r) - TELLUS.R; if (h > 40e3 && tB == null) tB = api.t; if (tB != null && api.t < tB + 2) s.w = [0.8, 0, 0]; });
  const fast = flyWith({ ...proc, vel: proc.vel.map(([h, v]) => [h, v * 1.6]) });
  check('corridor: the climb is handed over early and alive when control is lost (the nose 20° off for 5 s; a 2 s tumble the SAS recovers from is not enough) or it falls far behind its recorded speed',
    spun.procDev && spun.procDev.kind === 'control' && spun.alive && !brief.procDev && brief.proc && brief.proc.done && fast.procDev && fast.procDev.kind === 'slow' && fast.alive && proc.vel.length > 10,
    `spun: ${spun.procDev ? spun.procDev.why : 'no deviation'} (${((len(spun.r) - TELLUS.R) / 1e3).toFixed(0)} km) · 2 s tumble: ${brief.procDev ? brief.procDev.why : brief.proc && brief.proc.done ? 'recovered, in orbit' : 'not done'} · fast recording: ${fast.procDev ? fast.procDev.why : 'no deviation'}`);
  // a dispatched contract, flown: the orbit is the procedure's, not a roll; the same seed gives the same flight
  const sst = ['sci', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel'];   // a satellite (the economy's §38 design): its own ascent, flown by hand once
  P.procs = {}; handAscent(api, sst); const sproc = P.procs[api.procKey(sst)];
  api.resetHome(); Object.assign(P, { homeArch: 'openSuper', day: 10, rel: {}, op: {}, sanc: {}, cert: {}, done: { beeper: { flight: 0, day: 0 } }, kh: {}, lines: {}, flights: 3, own: null, decisions: [], active: [], offers: [], fac: {}, studies: {}, studyQ: [], dispatch: [], procs: { [api.procKey(sst)]: sproc }, staged: {} });
  api.chooseStart('agency'); P.funds = 2000; P.day = 10; for (const p of api.newShip(sst).parts) { P.kh[p.d.key] = { use: 0.97, reg: {} }; P.cert[p.d.key] = 1; }
  const c = { id: 921, type: 'sat', src: 'com', client: 0, p: { alt: 160, tol: 20, inc: 0, itol: 3, pay: 50, dur: 300 }, deadline: P.day + 300 }; P.active = [c];
  const before = JSON.stringify(P), fly = () => { api.orderDispatch(c, sst); const L = P.dispatch[0].launch; let n = 0; while (P.day < L + 1 && n++ < 30) { P.decisions = []; api.advanceTo(L + 1); } return P.dispatch[0]; };
  const D1 = fly(), o1 = D1.orb && { ...D1.orb }, paid = !P.active.includes(c), kept = (P.sats || []).filter(q => !q.junk).length; Object.assign(P, JSON.parse(before)); P.sats = JSON.parse(before).sats || []; P.active = [c]; const D2 = fly();   // the same world: the first payload (now registered, Q49) isn't up for the second
  check('dispatch flights: a dispatched contract is flown by its procedure to the contract\'s orbit and paid; the same seed flies the same flight',
    D1.status === 'done' && o1 && Math.abs((o1.pe + o1.ap) / 2 - 160e3) < 20e3 && paid && kept === 1 && D2.status === 'done' && D2.orb && Math.abs(D2.orb.pe - o1.pe) < 1 && Math.abs(D2.orb.ap - o1.ap) < 1,
    o1 ? `${D1.status}: ${(o1.pe / 1e3).toFixed(1)}×${(o1.ap / 1e3).toFixed(1)} km (contract 160 ± 20), paid ${paid}, payload registered ${kept}; again: ${D2.status} ${D2.orb ? (D2.orb.pe / 1e3).toFixed(1) + '×' + (D2.orb.ap / 1e3).toFixed(1) : ''}` : `${D1.status} ${D1.why || ''}`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// bodies-3. Landing on a chosen point (QUEUE Q13): the transfer aims the orbit's plane through the site, the capture is low,
// the descent steers to the velocity that would stop it there. Mid-latitude, near the pole, the far side, and on Nyx.
{
  const P = api.PROG, saved = JSON.stringify(P);
  for (const [preset, body, lat, lon, what] of [['Probe', 'Selene', 20, 15, 'Selene, 20°N 15°E of the point under Tellus'], ['Probe', 'Selene', 85, 0, 'Selene, near the pole (a polar orbit)'],
    ['Probe', 'Selene', -10, 170, 'the far side of Selene'], ['Probe', 'Nyx', 30, 20, 'Nyx (inclined, eccentric, its tide strong)']]) {
    const r = flySite(api, preset, body, lat, lon);
    check(`targeted landing: ${what}, within 100 m (a base takes in what lands within 500 m)`, r.landed && r.alive && r.miss < 100 && r.touch < 3,
      r.landed ? `${r.miss.toFixed(0)} m off at ${r.touch.toFixed(1)} m/s, ${r.left.toFixed(0)} m/s left, ${r.days.toFixed(2)} days` : `not landed: ${r.dev ? r.dev.why : r.alive ? 'still flying' : 'lost'}`); }
  // (Q91, GROUND.md G3) on Selene's relief: into a place, the first grade-A crater (Q612), at its aim on the floor, over its rim
  { const Pl = api.selPlaces().find(x => x.grade === 'A'), r = flyTo(api, 'Probe', api.SELENE, api.norm(Pl.aim)), at = r.landed ? api.placeAt(api.SELENE, api.toPF(api.SELENE, api.S.r, api.t)) : null;
    check(`targeted landing on the relief: inside ${Pl.name} (${(Pl.D / 1e3).toFixed(0)} km), at its aim within 100 m, standing (Q613's ▶ Procedure to a place)`, r.landed && r.alive && r.miss < 100 && r.touch < 3 && at === Pl && !api.S.tipped,
      r.landed ? `${r.miss.toFixed(0)} m off at ${r.touch.toFixed(1)} m/s, ${at ? 'in ' + at.name : 'in no place'}, ${r.left.toFixed(0)} m/s left` : `not landed: ${r.dev ? r.dev.why : r.alive ? 'still flying' : 'lost'}`); }
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-1. Station-keeping as a fuel lifetime (space session, QUEUE Q50, ROADMAP W2): a satellite holds its orbit by
// spending its own propellant against the moons' tides, at a rate measured once for its orbit (study_slot.mjs); dry, the
// tide steps it between flights and it drifts off its slot. Low orbits feel no tide in the game (pertNear) and cost nothing.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,satAt,kepler,elements,slotRate,slotTilt,holdRate,skDv,skLife,isTV,capital,rotY,absTh,TELLUS,SELENE,PROG,HOOK,DAY_S,STAT_R,YEAR_D};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, G0 = 9.80665; P.sats = []; P.day = 0;
  // a Probe left in a circular orbit of radius a, inclination inc; then its tanks set to hold dv m/s (null: as launched)
  const reg = (a, inc, dv = null) => { const s = D.newShip(D.PRESETS.Probe), vc = Math.sqrt(T.mu / a), c = Math.cos(inc * Math.PI / 180), si = Math.sin(inc * Math.PI / 180);
    Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, vc * si, -vc * c] }); D.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
    if (dv != null) { let tk = null; for (const o of q.shape) if (o.res) for (const k of ['fuel', 'gas']) if (o.res[k] > 0) { q.mass -= o.res[k] * 1000; o.res[k] = 0; if (k === 'fuel') tk = o; }
      const m0 = q.mass; let lo = 0, hi = m0 * 0.9;   // the fuel that gives dv, by bisection on skDv
      if (dv > 0) for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; tk.res.fuel = mid; q.mass = m0 + mid * 1000; if (D.skDv(q) < dv) lo = mid; else hi = mid; } }
    return q; };
  const R = T.R, low = reg(R + 300e3, 0), nav = reg(R + 3000e3, 60), stat = reg(D.STAT_R, 0), k = q => D.slotRate(q), hk = q => D.holdRate(q);   // hold rate: the tides, plus a stationary slot's 2 m/s a year (Q521)
  check('station-keeping: holding an orbit’s size and shape costs what the tides pull, nothing in low orbit, ~0.02–0.06 m/s a day at 3,000 km, ~0.05–0.3 stationary; the tilt is let go (re-tuned for MIDGAME § Satellites; study_slot.mjs)',
    k(low) === 0 && k(nav) > 0.02 && k(nav) < 0.06 && k(stat) > 0.05 && k(stat) < 0.3 && D.slotTilt(stat) > 3e-5 && D.slotTilt(low) < 3e-5,
    `low ${k(low)}, nav ${k(nav).toFixed(3)}, stationary ${k(stat).toFixed(3)} m/s a day; stationary tilt ${(D.slotTilt(stat) * 400 * 180 / Math.PI).toFixed(2)}° a year`);
  // a stationary satellite with tanks for 100 m/s holds its rails for ~250 days; one with 4 days' worth goes adrift on day 4
  P.sats = []; news.length = 0; const held = reg(D.STAT_R, 0, 100), short = reg(D.STAT_R, 0, 4 * hk(held)), none = reg(D.STAT_R, 0, 0);
  const r0 = D.satAt(held, 30 * D.DAY_S)[0], ep0 = held.epoch, m0 = held.mass, life0 = D.skLife(held);
  D.advanceDays(30);
  const spent = 100 - D.skDv(held), off = q => len(sub(D.satAt(q, 30 * D.DAY_S)[0], D.kepler([D.STAT_R, 0, 0], [0, 0, -Math.sqrt(T.mu / D.STAT_R)], 30 * D.DAY_S, T.mu)[0]));
  const el0 = D.elements([D.STAT_R, 0, 0], [0, 0, -Math.sqrt(T.mu / D.STAT_R)], T.mu), el1 = D.elements(held.r, held.v, T.mu), tilt = Math.acos(Math.min(1, el1.h[1] / el1.hl));
  check('station-keeping: with propellant it holds its orbit’s size and shape, its tilt wanders a little, and it pays the rate from its own tanks (mass and Δv drop)',
    Math.abs(el1.a - el0.a) < 1 && Math.abs(el1.e - el0.e) < 1e-6 && tilt > 0 && tilt < 0.01 && Math.abs(spent - 30 * hk(held)) < 0.01 * spent && held.mass < m0 && held.adrift == null && Math.abs(D.skLife(held) - (life0 - 30)) < 0.5,
    `spent ${spent.toFixed(2)} m/s in 30 days (rate ${(30 * hk(held)).toFixed(2)}); tilt ${(tilt * 180 / Math.PI).toFixed(3)}°; life ${life0.toFixed(0)} → ${D.skLife(held).toFixed(0)} days; ${(m0 - held.mass).toFixed(1)} kg lighter`);
  check('station-keeping: dry, it drifts off its slot under the tide (news once, only for one that had propellant), and nothing is lost',
    Math.abs(short.adrift - 4) < 0.05 && none.adrift === 0 && off(short) > 100e3 && off(none) > 100e3 && off(held) < 50e3 && P.sats.length === 3 &&
    news.filter(m => /last of its propellant/.test(m)).length === 1 && news.some(m => m.startsWith(short.name)),
    `adrift on day ${short.adrift?.toFixed(2)} and ${none.adrift}; off the slot after 30 days: ${(off(short) / 1e3).toFixed(0)} km and ${(off(none) / 1e3).toFixed(0)} km (held, its tilt only: ${(off(held) / 1e3).toFixed(1)} km)`);
  // around a moon too: the 2,000 km polar Selene orbit that Tellus's tide pulls into the ground in ~41 days (test 40) holds with propellant
  P.sats = []; news.length = 0; const B = D.SELENE, s = D.newShip(D.PRESETS.Probe), vs = Math.sqrt(B.mu / (B.R + 2000e3));
  Object.assign(s, { alive: true, landed: false, body: B, r: [B.R + 2000e3, 0, 0], v: [0, vs, 0] }); D.satRegister(s, { day0: P.day }); const sq = P.sats.at(-1), sel0 = D.elements(sq.r, sq.v, B.mu), dv0 = D.skDv(sq);
  D.advanceDays(45);
  check('station-keeping: around Selene, a polar orbit the tide would pull into the ground holds while its tanks last',
    P.sats.includes(sq) && Math.abs(D.elements(sq.r, sq.v, B.mu).a - sel0.a) < 1 && Math.abs(D.elements(sq.r, sq.v, B.mu).e - sel0.e) < 1e-6 && sq.adrift == null && D.skDv(sq) < dv0 && !news.some(m => /came down/.test(m)),
    `${D.slotRate(sq).toFixed(2)} m/s a day; ${(dv0 - D.skDv(sq)).toFixed(0)} of ${dv0.toFixed(0)} m/s spent in 45 days`);
  // a TV satellite over the capital, held: two years on its tilt is past the old 3° limit and the capital still sees it all day
  P.sats = []; P.day = 0; const c = D.capital(), u = D.rotY(c.u, D.absTh(0)), lon = Math.atan2(u[2], u[0]), aS = D.STAT_R, vS = Math.sqrt(T.mu / aS), tvs = D.newShip(D.PRESETS.Probe);
  Object.assign(tvs, { alive: true, landed: false, body: T, r: [aS * Math.cos(lon), 0, aS * Math.sin(lon)], v: [vS * Math.sin(lon), 0, -vS * Math.cos(lon)] }); D.satRegister(tvs, { day0: 0 }); const tq = P.sats.at(-1);
  let tvDays = 0; const tv0 = D.isTV(tq, 0); for (let d = 0; d < 2 * D.YEAR_D; d++) { D.advanceDays(1); if (D.isTV(tq, P.day * D.DAY_S)) tvDays++; }
  const tel = D.elements(tq.r, tq.v, T.mu), tilt2 = Math.acos(Math.min(1, tel.h[1] / tel.hl)) * 180 / Math.PI;
  check('station-keeping: a held TV satellite’s tilt wanders past 3° in two years and the capital still sees it all day, so TV pays on',
    tv0 && tilt2 > 3 && tvDays === 2 * D.YEAR_D, `tilt ${tilt2.toFixed(1)}° after two years; TV on ${tvDays} of ${2 * D.YEAR_D} days`);
}

// space-2. Orbital decay (space session, QUEUE Q25): above the flight's air a thin upper atmosphere (Vallado's exponential
// table) drags on low orbits between flights. A satellite with propellant pays to hold its orbit (with Q50's tides); a dry
// one sinks on its rails (orbit-averaged drag, study_decay.mjs) and re-enters when its periapsis reaches the air's top.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,satAt,kepler,elements,thinAir,dragK,dragRate,holdRate,decayLife,decayStep,skDv,skLife,TELLUS,PROG,HOOK,DAY_S,len,add,mul};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, R = T.R; P.sats = []; P.day = 0;
  // a Probe left in a circular equatorial orbit at alt, its tanks emptied unless keep
  const reg = (alt, keep = false) => { const s = D.newShip(D.PRESETS.Probe), a = R + alt, vc = Math.sqrt(T.mu / a);
    Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -vc] }); D.satRegister(s, { day0: P.day }); const q = P.sats.at(-1);
    if (!keep) for (const o of q.shape) if (o.res) for (const k of ['fuel', 'gas']) if (o.res[k] > 0) { q.mass -= o.res[k] * 1000; o.res[k] = 0; }
    return q; };
  const ok1 = Math.abs(D.thinAir(200e3) / 2.789e-10 - 1) < 1e-9 && D.thinAir(99e3) === 0 && D.thinAir(150e3) < D.thinAir(140e3);
  const lo = reg(200e3), hi = reg(700e3), K = D.dragK(lo), L = D.decayLife(lo);
  check('decay: the upper air thins with height; a dry Probe at 200 km has a lifetime of tens of days, one at 700 km lasts',
    ok1 && K > 0.005 && K < 0.05 && L > 10 && L < 200 && D.decayLife(hi) === Infinity, `Cd·A/m ${K.toFixed(4)} m²/kg; life at 200 km ${L.toFixed(1)} days`);
  const pe0 = D.elements(lo.r, lo.v, T.mu).pe, hr0 = hi.r.slice(), hv0 = hi.v.slice();
  D.advanceDays(Math.floor(L / 2)); const pe1 = D.elements(lo.r, lo.v, T.mu).pe, L1 = D.decayLife(lo), hiMoved = Math.abs(D.elements(hi.r, hi.v, T.mu).pe - D.elements(hr0, hv0, T.mu).pe);
  D.advanceDays(Math.ceil(L - Math.floor(L / 2)) + 1);
  check('decay: dry, it sinks on its rails as predicted, is warned about, and re-enters; the high one barely feels it',
    pe1 < pe0 - 5e3 && Math.abs(L1 - (L - Math.floor(L / 2))) < 0.05 * L + 0.5 && !P.sats.includes(lo) && P.sats.includes(hi) && hiMoved < 100 &&
    news.some(m => m.startsWith(lo.name) && /within/.test(m)) && news.some(m => m.startsWith(lo.name) && /re-entered/.test(m)),
    `periapsis ${((pe0 - R) / 1e3).toFixed(0)} → ${((pe1 - R) / 1e3).toFixed(0)} km by day ${Math.floor(L / 2)}; life then ${L1.toFixed(1)} (expected ${(L - Math.floor(L / 2)).toFixed(1)}); 700 km periapsis moved ${hiMoved.toFixed(2)} m; news: ${news.filter(m => m.startsWith(lo.name)).join(' / ')}`);
  // with its tanks, it holds: on its rails, paying the drag
  P.sats = []; news.length = 0; P.day = 0; const held = reg(200e3, true), ep = held.epoch, dv0 = D.skDv(held), g = D.dragRate(held);
  D.advanceDays(30);
  check('decay: with propellant it holds its orbit, paying what the drag takes, and says how long that lasts',
    P.sats.includes(held) && held.epoch === ep && held.adrift == null && Math.abs(dv0 - D.skDv(held) - 30 * D.holdRate(held)) < 0.05 * 30 * g && g > 0 && D.skLife(held) < Infinity,
    `${g.toFixed(3)} m/s a day; ${(dv0 - D.skDv(held)).toFixed(2)} m/s in 30 days; ${D.skLife(held).toFixed(0)} days left`);
  // the averaged rails against a direct RK4 with the same drag (no tides), 150 km down to 130 km
  { const q = reg(150e3), K2 = D.dragK(q), a0 = R + 150e3; let r = [a0, 0, 0], v = [0, 0, -Math.sqrt(T.mu / a0)], t = 0; const h = 2, { add, mul, len } = D;
    const acc = (r, v) => { const rl = len(r), vl = len(v), f = 0.5 * D.thinAir(rl - R) * vl * K2; return add(mul(r, -T.mu / rl ** 3), mul(v, -f)); };
    while (D.elements(r, v, T.mu).pe > R + 130e3) { const a1 = acc(r, v), r2 = add(r, mul(v, h / 2)), v2 = add(v, mul(a1, h / 2)), a2 = acc(r2, v2), r3 = add(r, mul(v2, h / 2)), v3 = add(v, mul(a2, h / 2)), a3 = acc(r3, v3), r4 = add(r, mul(v3, h)), v4 = add(v, mul(a3, h)), a4 = acc(r4, v4);
      r = add(r, mul(add(add(v, mul(v2, 2)), add(mul(v3, 2), v4)), h / 6)); v = add(v, mul(add(add(a1, mul(a2, 2)), add(mul(a3, 2), a4)), h / 6)); t += h; }
    q.epoch = 0; q.r = [a0, 0, 0]; q.v = [0, 0, -Math.sqrt(T.mu / a0)]; let tr = 0; while (D.elements(q.r, q.v, T.mu).pe > R + 130e3) { tr += 600; D.decayStep(q, tr); }
    check('decay: the averaged rails agree with a direct integration of the drag (150 → 130 km) to a few percent', Math.abs(tr / t - 1) < 0.05, `direct ${(t / 3600).toFixed(1)} h, rails ${(tr / 3600).toFixed(1)} h`); }
}

// space-3. Debris, slice 1 (space session, QUEUE Q26; NOTES § "Plan: debris and Kessler"): big pieces are objects. A
// spent stage of 100 kg or more left in a closed orbit clear of the air joins the registry at flight end as Debris:
// on its rails, targetable, never flyable; low ones decay and re-enter quietly; suborbital or small pieces don't count.
{
  const D = new Function(src + 'return {newShip,PRESETS,detach,junkRegister,JUNK,satKind,satAt,elements,orbitsAt,flyable,advanceDays,partMass,TELLUS,PROG,HOOK,DAY_S,len,sub};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, R = T.R; P.sats = []; P.day = 0;
  // an Orbiter in a circular orbit at alt (speed × f of circular), flying a program flight; it drops its first stage
  const fly = (alt, f = 1) => { const s = D.newShip(D.PRESETS.Orbiter), a = R + alt, vc = Math.sqrt(T.mu / a) * f;
    Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -vc], rec: { launched: true, day0: P.day } }); return s; };
  const drop = s => { const ev = s.events.find(e => e.decouple.length), list = s.parts.filter(p => p.on && ev.decouple.includes(p.seg)); D.detach(s, list, [0, -1, 0], 0); return list; };
  const hi = fly(400e3), dl = drop(hi), dm = dl.reduce((a, p) => a + D.partMass(p), 0) * 1000, n1 = D.junkRegister(hi.rec), q = P.sats.at(-1);
  const at = q && D.satAt(q, q.epoch)[0], j0 = q && D.elements(q.r, q.v, T.mu);
  check('debris: a spent stage left in orbit joins the registry as Debris, on its rails, targetable, not flyable',
    n1 === 1 && q.junk && D.satKind(q) === 'Debris' && /\(debris\)$/.test(q.name) && Math.abs(q.mass - dm) < 1 && D.len(D.sub(at, q.r)) < 1e-6 && j0.pe - R > 390e3 &&
    D.orbitsAt(T).includes(q) && !D.flyable(q) && news.some(m => /stays in orbit as debris/.test(m)) && D.JUNK.length === 0,
    `${q ? q.name : '—'}: ${(dm / 1000).toFixed(2)} t at ${q ? ((j0.pe - R) / 1e3).toFixed(0) : '—'}–${q ? ((j0.ap - R) / 1e3).toFixed(0) : '—'} km`);
  // low: registered, then gone within a day, quietly; suborbital and small pieces, or another flight's, never count
  news.length = 0; const lo = fly(105e3); drop(lo); const n2 = D.junkRegister(lo.rec), ql = P.sats.at(-1);
  const sub = fly(300e3, 0.8); drop(sub); const n3 = D.junkRegister(sub.rec);
  const sm = fly(400e3), tiny = sm.parts.filter(p => p.on && D.partMass(p) < 0.1 && p.seg === sm.events.find(e => e.decouple.length).decouple[0]).slice(0, 1);
  if (tiny.length) D.detach(sm, tiny, [0, -1, 0], 0); const n4 = D.junkRegister(sm.rec);
  const other = fly(400e3); drop(other); const n5 = D.junkRegister({ launched: true, day0: 0 });
  const nBefore = P.sats.length; D.advanceDays(1);
  check('debris: a low piece re-enters within a day without news; suborbital, small (<100 kg) and other flights’ pieces never join',
    n2 === 1 && ql.junk && !P.sats.includes(ql) && P.sats.length === nBefore - 1 && !news.some(m => /re-entered|sinking/.test(m)) && n3 === 0 && n4 === 0 && tiny.length === 1 && n5 === 0,
    `low ${n2}, suborbital ${n3}, small ${n4} (${tiny.length ? (D.partMass(tiny[0]) * 1000).toFixed(0) + ' kg' : 'none found'}), another flight's ${n5}`);
  // the high one, a month on: still there, decaying by metres
  D.advanceDays(30); const j1 = D.elements(q.r, q.v, T.mu);
  check('debris: a piece at 400 km stays, on its rails plus a trace of decay', P.sats.includes(q) && j0.pe - j1.pe >= 0 && j0.pe - j1.pe < 500, `periapsis down ${(j0.pe - j1.pe).toFixed(1)} m in 31 days`);
}

// space-4. Debris, slice 2 (space session, QUEUE Q146): conjunctions between flights. Big objects against active entries
// only, at Rs² v / (2π r² W cos(Δi/2)) a pair per band (study_debris.mjs: a Monte Carlo agrees within its noise). A hit:
// crewed entries are always warned and move; tracked ones (mainframe era on) with fuel dodge; the rest are destroyed with
// the object and the breakup is recorded. The pressure is a world setting (off / light / real).
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,detach,junkRegister,conjTick,pairRate,resid,bandR,BAND_W,skDv,TELLUS,PROG,HOOK,DAY_S};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, R = T.R, deg = Math.PI / 180;
  const orbit = (s, alt, inc) => { const a = R + alt, vc = Math.sqrt(T.mu / a); Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, vc * Math.sin(inc * deg), -vc * Math.cos(inc * deg)] }); return s; };
  const sat = (alt, inc, { fuel = false, crew = false } = {}) => { const s = orbit(D.newShip(D.PRESETS.Probe), alt, inc); D.satRegister(s, { day0: P.day }); const q = P.sats.at(-1);
    if (!fuel) for (const o of q.shape) if (o.res) for (const k of ['fuel', 'gas']) if (o.res[k] > 0) { q.mass -= o.res[k] * 1000; o.res[k] = 0; }
    if (crew) q.shape[0].crew = 2; return q; };
  const junk = (alt, inc) => { const s = orbit(D.newShip(D.PRESETS.Orbiter), alt, inc); s.rec = { launched: true, day0: P.day };
    const ev = s.events.find(e => e.decouple.length); D.detach(s, s.parts.filter(p => p.on && ev.decouple.includes(p.seg)), [0, -1, 0], 0); D.junkRegister(s.rec); return P.sats.at(-1); };
  const reset = (day, mode) => { P.sats = []; P.day = day; P.breakups = []; P.pressures = { debris: mode }; news.length = 0; };
  reset(0, 'real'); const a = sat(425e3, 0), o = junk(425e3, 60), far = junk(1500e3, 60);
  const ra = D.resid(a), ro = D.resid(o), rb = D.bandR(6), Rs = ra.R + ro.R, want = Rs * Rs * Math.sqrt(T.mu / rb) / (2 * Math.PI * rb * rb * D.BAND_W * Math.cos(30 * deg)) * D.DAY_S;
  check('debris conjunctions: a pair sharing a band meets at Rs² v / (2π r² W cos(Δi/2)) a day; a pair in different bands never',
    Math.abs(ra.f[6] - 1) < 1e-9 && Math.abs(ro.f[6] - 1) < 1e-9 && Math.abs(D.pairRate(a, o) / want - 1) < 0.02 && D.pairRate(a, far) === 0,
    `${D.pairRate(a, o).toExponential(3)} a day (formula ${want.toExponential(3)}), Rs ${Rs.toFixed(1)} m; 1,500 km: ${D.pairRate(a, far)}`);
  const hit = () => 0, miss = () => 0.999999, T1 = d => (P.day + d) * D.DAY_S;
  reset(0, 'off'); { const a1 = sat(425e3, 0), o1 = junk(425e3, 60); D.conjTick(T1(0), T1(1), hit); const offKept = P.sats.includes(a1) && P.sats.includes(o1);
    reset(0, 'real'); const a2 = sat(425e3, 0), o2 = junk(425e3, 60); news.length = 0; D.conjTick(T1(0), T1(1), miss); const missed = P.sats.length === 2 && !news.length;
    D.conjTick(T1(0), T1(1), hit); const gone = !P.sats.includes(a2) && !P.sats.includes(o2) && P.breakups.length === 1 && Math.abs(P.breakups[0].h - 425e3) < 1e3 && news.some(m => /struck by/.test(m));
    check('debris conjunctions: off does nothing; a miss leaves both; an untracked hit destroys both and records the breakup',
      offKept && missed && gone, `breakup at ${P.breakups[0] ? (P.breakups[0].h / 1e3).toFixed(0) + ' km, ' + (P.breakups[0].mass / 1000).toFixed(1) + ' t' : '—'}`); }
  reset(3000, 'real'); { const a3 = sat(425e3, 0, { fuel: true }), o3 = junk(425e3, 60), dv0 = D.skDv(a3); D.conjTick(T1(0), T1(1), hit);
    const dodged = P.sats.includes(a3) && P.sats.includes(o3) && Math.abs(dv0 - D.skDv(a3) - 0.5) < 0.01 && news.some(m => /dodged/.test(m));
    reset(0, 'real'); const a4 = sat(425e3, 0, { crew: true }), o4 = junk(425e3, 60); D.conjTick(T1(0), T1(1), hit);
    const warned = P.sats.includes(a4) && P.sats.includes(o4) && news.some(m => /was warned/.test(m)) && !P.breakups.length;
    check('debris conjunctions: tracked (mainframe era) with fuel, it dodges for 0.5 m/s; crewed, it is always warned, even untracked and dry',
      dodged && warned, `dodged ${dodged}, crewed warned ${warned}`); }
}

// space-5. Debris, slice 3 (space session, QUEUE Q147): fragments as a density per band. Breakups add 1 cm+ fragments
// by NASA's model, spread around their height; drag drains each band into the one below; a hit kills an uncrewed entry
// (a dead hulk stays up) and only a large fragment shatters it; crewed entries are warned, never hit by surprise; the
// cascade (R0 ≥ 1 and the next breakup due within 50 years) is news; an anti-satellite test fouls a band.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,detach,junkRegister,fragTick,breakup,fragsOf,fragBands,fragRate,catFrac,asatTest,CASC_STAT,BAND_N,TELLUS,PROG,HOOK,DAY_S,YEAR_D};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, R = T.R, deg = Math.PI / 180, sum = () => D.fragBands().reduce((a, x) => a + x, 0);
  const reset = mode => { P.sats = []; P.day = 0; P.frag = null; P.breakups = []; P.casc = {}; P.pressures = { debris: mode }; news.length = 0; };
  const orbit = (s, alt, inc) => { const a = R + alt, vc = Math.sqrt(T.mu / a); Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, vc * Math.sin(inc * deg), -vc * Math.cos(inc * deg)] }); return s; };
  const sat = (alt, inc, crew = false) => { D.satRegister(orbit(D.newShip(D.PRESETS.Probe), alt, inc), { day0: 0 }); const q = P.sats.at(-1); if (crew) q.shape[0].crew = 2; return q; };
  const junk = (alt, inc) => { const s = orbit(D.newShip(D.PRESETS.Orbiter), alt, inc); s.rec = { launched: true, day0: 0 }; const ev = s.events.find(e => e.decouple.length);
    D.detach(s, s.parts.filter(p => p.on && ev.decouple.includes(p.seg)), [0, -1, 0], 0); D.junkRegister(s.rec); const q = P.sats.at(-1); q.mass = 2000; return q; };
  reset('real'); const n1 = D.breakup(800e3, 1000), F = D.fragBands(), pk = F.indexOf(Math.max(...F)), s1 = sum();
  reset('real'); D.breakup(150e3, 1000); const lowKept = sum() / D.fragsOf(1000);
  check('fragments: a 1 t breakup makes ~47,000 pieces of 1 cm and more (NASA), spread around its height; a low one loses what falls below the air',
    Math.abs(n1 - 0.1 * 1000 ** 0.75 * 0.01 ** -1.71) < 1 && (pk === 13 || pk === 14) && Math.abs(s1 / n1 - 1) < 1e-6 && lowKept < 0.9,
    `${Math.round(n1)} fragments, peak band ${pk}; a breakup at 150 km keeps ${(lowKept * 100).toFixed(0)} % in the bands`);
  reset('off'); D.breakup(400e3, 1000); D.breakup(800e3, 1000); const lo0 = D.fragBands().slice(0, 9).reduce((a, x) => a + x, 0), hi0 = D.fragBands().slice(12).reduce((a, x) => a + x, 0);
  D.fragTick(0, D.YEAR_D * D.DAY_S); const lo1 = D.fragBands().slice(0, 9).reduce((a, x) => a + x, 0), hi1 = D.fragBands().slice(12).reduce((a, x) => a + x, 0);
  check('fragments: drag drains low bands within a year and barely touches 800 km (even with the setting off, drag is physics)',
    lo1 / lo0 < 0.7 && hi1 / hi0 > 0.99, `below 550 km ${(lo1 / lo0 * 100).toFixed(0)} % left, above 700 km ${(hi1 / hi0 * 100).toFixed(1)} %`);
  // a thick cloud at 425 km: an uncrewed satellite dies (a hulk stays), a crewed one is warned and lives, a big object shatters
  reset('real'); D.breakup(425e3, 1e9); const a = sat(425e3, 0), c = sat(425e3, 0, true), o = junk(425e3, 60), nB = sum();
  const La = D.fragRate(a), cf = D.catFrac(a.mass, 3000); D.fragTick(0, D.DAY_S, () => 0.001);
  const dead = P.sats.includes(a) && a.junk && /\(dead\)$/.test(a.name) && a.ant === 0, crewOK = P.sats.includes(c) && !c.junk && news.some(m => /crew are warned/.test(m));
  const shattered = !P.sats.includes(o) && sum() > nB * 0.99 && news.some(m => /shattered by a large fragment/.test(m)) && news.some(m => /gone silent/.test(m));
  check('fragments: in a thick cloud an uncrewed satellite goes silent (its hulk stays up as debris), a crewed one is warned and lives, a spent stage is shattered into more',
    La > 1 && cf < 0.01 && dead && crewOK && shattered, `hits a day ${La.toFixed(1)}, shattering share ${cf.toExponential(1)}; dead ${dead}, crew ${crewOK}, shattered ${shattered}`);
  // a thinner cloud, the same roll: the satellite dies, the stage (only large fragments can shatter it) survives
  reset('real'); D.breakup(425e3, 1e7); const a3 = sat(425e3, 0), o3 = junk(425e3, 60); D.fragTick(0, D.DAY_S, () => 0.01);
  check('fragments: a hit that kills a satellite leaves a spent stage whole (shattering takes 40 J per gram of it)',
    a3.junk && P.sats.includes(o3), `satellite ${a3.junk ? 'dead' : 'alive'}, stage ${P.sats.includes(o3) ? 'whole' : 'shattered'}`);
  reset('off'); D.breakup(425e3, 1e7); const a2 = sat(425e3, 0); D.fragTick(0, D.DAY_S, () => 0); const offOK = P.sats.includes(a2) && !a2.junk;
  // the cascade: thirty spent stages at 800–850 km and a big breakup there: R0 ≥ 1, the next breakup due within 50 years, news once
  reset('real'); for (let i = 0; i < 30; i++) junk(825e3, (i * 37) % 180); D.breakup(825e3, 2e5); D.fragTick(0, D.DAY_S, () => 0.999999); D.fragTick(D.DAY_S, 2 * D.DAY_S, () => 0.999999);
  const cs = D.CASC_STAT[14] || {}, casc = news.filter(m => /feeds itself/.test(m)).length;
  const asat = (P.frag = null, D.asatTest('A rival', 600e3)), asatOK = asat > 4e4 && D.fragBands()[9] > 1000 && news.some(m => /anti-satellite/.test(m));
  check('fragments: off spares satellites; a crowded band past R0 = 1 with the next breakup due within 50 years is news, once; an anti-satellite test fouls its band',
    offOK && cs.R0 >= 1 && cs.gen <= 50 && casc === 1 && asatOK, `R0 ${cs.R0?.toFixed(1)}, next in ${cs.gen?.toFixed(1)} years, news ${casc}; ASAT ${Math.round(asat)} fragments`);
}

// space-6. Dispatched flights leave debris too (space session, QUEUE Q149): procFly hands back what its flight dropped
// (keepJunk) and dispatchRun registers the pieces that stay up, dated from the flight's start; dry runs leave none.
{
  const D = new Function(src + 'return {PRESETS,PROG,HOOK,procKey,procFly,junkAdd,JUNK,newShip,detach,TELLUS,DAY_S,satKind,BODIES,MISSIONS,SELENE,advPhys,advRails,bodyRel,dvPlan,dvRemaining,engAcc,localFrame,procStart,qFromBasis,railsOK,siteAt,stage,timeToNu,toPF,vesselCost,len,norm,add,sub,mul,dot,cross,elements,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, st = D.PRESETS.Orbiter; P.sats = []; P.day = 10; P.procs = {}; handAscent(D, st); const proc = P.procs[D.procKey(st)];
  D.JUNK.length = 0; D.JUNK.push({ marker: true }); const before = D.JUNK.length, day = P.day;
  const f = D.procFly(st, proc, { pe: 180e3, ap: 180e3 }, { keepJunk: true }), j1 = D.JUNK.map(j => j.marker ? 'M' : Math.round(j.mass)).join(','), dry = D.procFly(st, proc, { pe: 180e3, ap: 180e3 }), j2 = D.JUNK.map(j => j.marker ? 'M' : Math.round(j.mass)).join(',');
  const kept = D.JUNK.length === 1 && D.JUNK[0].marker, n0 = D.junkAdd(f.junk || [], f.T0);   // the booster falls back: nothing stays up
  // a piece dropped by the orbiting craft: registered, its epoch from the flight's start
  const s = f.s; s.rec = { launched: true, day0: 0 }; const part = s.parts.filter(p => p.on && p.d.kind === 'tank').slice(-1);
  D.JUNK.length = 0; D.detach(s, part, [0, -1, 0], 0); const piece = D.JUNK[0]; piece.mass = Math.max(piece.mass, 200); const n1 = D.junkAdd([piece], f.T0), q = P.sats.at(-1);
  check('dispatched debris: procFly hands back its flight’s pieces (keepJunk), the global list untouched, dry runs return none; what stays up is registered from the flight’s start',
    f.ok && Array.isArray(f.junk) && f.junk.length >= 1 && f.junk.every(j => j.rec) && !('junk' in dry) && before === 1 && kept && f.T0 === Math.ceil(day - 1e-9) * D.DAY_S &&
    n0 === 0 && n1 === 1 && q.junk && D.satKind(q) === 'Debris' && Math.abs(q.epoch - (f.T0 + piece.t)) < 1e-6,
    `${f.junk ? f.junk.length : '—'} piece(s) dropped (${f.junk ? f.junk.map(j => Math.round(j.mass) + ' kg').join(', ') : ''}); registered ${n0} then ${n1}; list kept ${kept} (after the flight ${j1}, after the dry run ${j2}); T0 ${f.T0 / D.DAY_S} (day ${day}); epoch off by ${q ? (q.epoch - f.T0 - piece.t).toExponential(1) : '—'}`);
}

// space-7. The orbital period goes in the logbook once the engines stop (space session, QUEUE Q114, PLAYTEST #30): it
// used to be logged the first moment the orbit was bound, mid-burn (a probe captured into 200 × 20 km logged "1,521.9 min
// at 3,112 km"). The Δv to orbit is still noted at the moment the orbit closes.
{
  const D = new Function(src + 'return {newShip,PRESETS,missionTick,elements,TELLUS,SELENE,PROG,HOOK,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG; P.day = 0; P.log = {};
  const run = (B, alt, apAlt) => { const x = D.newShip(D.PRESETS.Probe); D.S = x; x.landed = false; D.t = 0; D.missionTick(x, 0, false);
    const rp = B.R + alt, ra = B.R + apAlt, a = (rp + ra) / 2, vp = Math.sqrt(B.mu * (2 / rp - 1 / a));
    Object.assign(x, { alive: true, landed: false, body: B, r: [rp, 0, 0], v: [0, 0, -vp], throttle: 1 }); x.rec.dv = 900; x.rec.launched = true;
    x.parts.filter(p => p.on && p.d.kind === 'engine').forEach(p => { x.segs[p.seg].ignited = true; });
    const id = B === D.SELENE ? 'sorbit' : 'period'; delete P.log[id]; D.missionTick(x, 0.1, true); const burning = !!P.log[id];
    x.throttle = 0; D.missionTick(x, 0.1, true); const L = P.log[id], el = D.elements(x.r, x.v, B.mu);
    return { burning, ok: !!L && Math.abs(L.v.p - el.period) < 1e-6, L, el }; };
  const sel = run(D.SELENE, 20e3, 200e3), tel = run(D.TELLUS, 300e3, 300e3);
  check('logbook: the orbital period is noted once the engines stop, around Selene and Tellus, not mid-burn',
    !sel.burning && sel.ok && !tel.burning && tel.ok && D.PROG.log.orbit,
    `Selene ${sel.L ? (sel.L.v.p / 60).toFixed(1) + ' min' : '—'} (logged while burning: ${sel.burning}); Tellus ${tel.L ? (tel.L.v.p / 60).toFixed(1) + ' min' : '—'} (while burning: ${tel.burning})`);
}

// space-8. Missions in flight, slice 1 (space session, QUEUE Q49): a vessel still coasting above the air at flight end
// that isn't in a lasting orbit becomes a cruise entry, carried between flights leg by leg as the predictor sees it.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,satAt,elements,kepler,predictFrom,cruiseNext,flyable,satsUp,TELLUS,SELENE,PROG,HOOK,DAY_S,STAT_R,len,sub,set ORB_T0(v){ORB_T0=v}};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, Sl = D.SELENE, R = T.R; D.ORB_T0 = 0;
  const reg = (r, v) => { const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r, v }); const n = P.sats.length; D.satRegister(s, { day0: 0 }); return P.sats.length > n ? P.sats.at(-1) : null; };
  const reset = () => { P.sats = []; P.day = 0; news.length = 0; };
  // a transfer to Selene: from 300 km, aimed so the predictor finds the encounter
  const r0 = R + 300e3, vT = Math.sqrt(T.mu * (2 / r0 - 2 / (r0 + Sl.a))) * 1.002; let tr = null;
  for (let k = 0; k < 360 && !tr; k++) { const a = k * Math.PI / 180, r = [r0 * Math.cos(a), 0, r0 * Math.sin(a)], v = [vT * Math.sin(a), 0, -vT * Math.cos(a)], L = D.predictFrom({ b: T, r, v, t: 0 });
    if (L[0].endKind === 'enc' && L[1] && L[1].b === Sl) tr = { r, v, L }; }
  reset(); const qt = reg(tr.r, tr.v), tArr = tr.L[0].endT; D.advanceDays(Math.ceil(tArr / D.DAY_S) + 0.01);
  const arrived = qt && qt.bodyName === 'Selene' && news.some(m => /entered Selene/.test(m));
  const back = qt && (qt.cruise || !P.sats.includes(qt) || qt.bodyName === 'Selene');
  check('in flight: a Selene transfer left at flight end is carried between flights and enters Selene’s sphere when the predictor said',
    !!tr && qt && qt.cruise !== undefined && arrived && back, `found an aim: ${!!tr}; arrives on day ${(tArr / D.DAY_S).toFixed(2)}; now around ${qt ? (qt.bodyName || 'Tellus') : '—'}; ${news.filter(m => /entered|settled|struck|left/.test(m)).join(' / ')}`);
  // an escape stays on its rails; a return halts at the top of the air (flyable, waiting); lasting orbits are satellites
  reset(); const ve = Math.sqrt(2 * T.mu / r0) * 1.05, qe = reg([r0, 0, 0], [0, 0, -ve]); D.advanceDays(3); const eExp = D.kepler([r0, 0, 0], [0, 0, -ve], 3 * D.DAY_S, T.mu)[0], qeUp = D.satsUp().includes(qe);
  reset(); const ra = R + 5000e3, rp = R + 50e3, aa = (ra + rp) / 2, va = Math.sqrt(T.mu * (2 / ra - 1 / aa)), qr = reg([ra, 0, 0], [0, 0, -va]); D.advanceDays(1); const hr = qr && D.len(qr.r) - R, ep1 = qr && qr.epoch; D.advanceDays(1);
  const halted = qr && qr.cruise && qr.halt && qr.halt.kind === 'air' && Math.abs(hr - T.atm) < 1 && qr.epoch > ep1 && Math.abs(D.len(D.satAt(qr, qr.epoch)[0]) - R - T.atm) < 1 && D.flyable(qr) && news.some(m => /top of Tellus/.test(m));
  reset(); const ql = reg([R + 300e3, 0, 0], [0, 0, -Math.sqrt(T.mu / (R + 300e3))]), qs = reg([D.STAT_R, 0, 0], [0, 0, -Math.sqrt(T.mu / D.STAT_R)]);
  check('in flight: an escape carries on outward (the moons perturb it as in flight); a return waits at the top of the air, flyable; low and stationary orbits are still satellites',
    qe && qe.cruise && Math.abs(qe.epoch - 3 * D.DAY_S) < 1 && D.len(qe.r) > 0.9 * D.len(eExp) && D.elements(qe.r, qe.v, T.mu).e > 1 && halted && ql && !ql.cruise && qs && !qs.cruise && D.satsUp().includes(qs) && !qeUp,
    `escape at ${qe ? (D.len(qe.r) / 1e6).toFixed(0) : '—'} Mm after 3 days (pure Kepler ${(D.len(eExp) / 1e6).toFixed(0)}, ${qe ? (D.len(D.sub(qe.r, eExp)) / 1e3).toFixed(0) : '—'} km apart); return halted at ${hr ? (hr / 1e3).toFixed(1) : '—'} km`);
}

// space-9. Missions in flight, slice 2 (space session, QUEUE Q49): cruise events on the timeline, and "no silent
// misses": entering a moon's sphere and the closest approach there stop time once per vessel and body; an atmosphere or
// an impact course always stops it (an impact 3 h ahead, so it can be flown).
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,advanceTo,upcoming,cruiseEvents,cruiseSeen,predictFrom,elements,tPe,satAt,TELLUS,SELENE,PROG,HOOK,DAY_S,len,set ORB_T0(v){ORB_T0=v}};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, Sl = D.SELENE, R = T.R; D.ORB_T0 = 0;
  const reg = (r, v) => { const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r, v }); D.satRegister(s, { day0: 0 }); return P.sats.at(-1); };
  const reset = () => { P.sats = []; P.day = 0; news.length = 0; P.decisions = []; P.active = []; P.dispatch = []; };
  const r0 = R + 300e3, vT = Math.sqrt(T.mu * (2 / r0 - 2 / (r0 + Sl.a))) * 1.002; let tr = null;
  for (let k = 0; k < 360 && !tr; k++) { const a = k * Math.PI / 180, r = [r0 * Math.cos(a), 0, r0 * Math.sin(a)], v = [vT * Math.sin(a), 0, -vT * Math.cos(a)], L = D.predictFrom({ b: T, r, v, t: 0 });
    if (L[0].endKind === 'enc' && L[1] && L[1].b === Sl) tr = { r, v, L }; }
  reset(); const q = reg(tr.r, tr.v), ev1 = D.upcoming().find(x => x.kind === 'cruise'), arr = tr.L[0].endT / D.DAY_S;
  const st1 = D.advanceTo(arr + 20), day1 = P.day, ev2 = D.upcoming().find(x => x.kind === 'cruise'), st2 = D.advanceTo(arr + 20), day2 = P.day;
  const [rq, vq] = D.satAt(q, day2 * D.DAY_S), eq = D.elements(rq, vq, Sl.mu), toPe = (D.tPe(eq, 0) - D.tPe(eq, eq.nu)) / D.DAY_S;
  check('in flight: the arrival at Selene is on the timeline and stops time there; the next stop is the closest approach (or an impact warning) 3 h ahead',
    ev1 && /enters Selene/.test(ev1.text) && ev1.stop && Math.abs(ev1.day - arr) < 1e-6 && st1 && st1.kind === 'cruise' && Math.abs(day1 - arr) < 1e-3 && q.bodyName === 'Selene' && q.seen && q.seen['enc:Selene'] &&
    ev2 && ev2.stop && /capture burn|strike/.test(ev2.text) && st2 && st2.kind === 'cruise' && day2 > day1 && (!/capture burn/.test(ev2.text) || Math.abs(toPe - 3 / 24) < 0.01),
    `listed: ${ev1 ? ev1.text + ' (day ' + ev1.day.toFixed(2) + ')' : '—'}; stopped on day ${day1.toFixed(3)}; next: ${ev2 ? ev2.text : '—'}, stopped on day ${day2.toFixed(3)}, ${(toPe * 24).toFixed(2)} h before periapsis`);
  // seen once: the same kind of stop for that body doesn't stop time again
  const evs = D.cruiseEvents(P.day * D.DAY_S), again = evs.find(x => x.key), seenOK = !again || (D.cruiseSeen(again), !D.cruiseEvents(P.day * D.DAY_S).find(x => x.key === again.key && x.stop));
  // a return to Tellus stops at the top of the air
  reset(); const ra = R + 5000e3, rp = R + 50e3, aa = (ra + rp) / 2, va = Math.sqrt(T.mu * (2 / ra - 1 / aa)), qr = reg([ra, 0, 0], [0, 0, -va]);
  const ea = D.upcoming().find(x => x.kind === 'cruise'), sta = D.advanceTo(5);
  check('in flight: a stop seen once is shown but doesn’t stop time again; a return stops at the top of the air, where it waits',
    seenOK && ea && /reaches Tellus's air/.test(ea.text) && ea.stop && sta && sta.kind === 'cruise' && qr.halt && Math.abs(P.day - ea.day) < 1e-3,
    `return: ${ea ? ea.text + ' on day ' + ea.day.toFixed(3) : '—'}; stopped on day ${P.day.toFixed(3)}, halted ${!!qr.halt}`);
}

// space-10. Missions in flight, slice 3 (space session, QUEUE Q166): planned burns go with a vessel's entry and come back
// when it's flown; each stops time 3 h ahead; handed to mission control it's flown at its time with the era's error from
// the vessel's own tanks; passed with nobody at the controls it's dropped; a burn out of orbit puts the vessel in flight.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,vesselOf,advanceDays,advanceTo,upcoming,nodeHandOff,elements,skDv,compEra,autoAllowed,entryLink,TELLUS,PROG,HOOK,DAY_S,BURN_ERR,len};')();
  const seen = q => { let t = q.nodes[0].T; while (!D.entryLink(q, t).ok) t += 30; q.nodes[0].T = t; };   // in view of a station then (Q186: mission control needs contact before onboard computers)
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, R = T.R, a0 = R + 300e3, vc = Math.sqrt(T.mu / a0);
  const reset = () => { P.sats = []; P.day = 2000; news.length = 0; P.decisions = []; P.active = []; P.dispatch = []; };   // the mainframe era: mission control flies burns (Q127)
  const reg = (dv, t = 30000) => { const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: [a0, 0, 0], v: [0, 0, -vc], node: { t, dv: [dv, 0, 0], b: 'Tellus' }, nodeQ: [{ t: t + 9000, dv: [5, 0, 0], b: 'Tellus' }] });
    D.satRegister(s, { day0: 2000 }); return P.sats.at(-1); };
  reset(); const q = reg(50), T0 = 2000 * D.DAY_S, v = D.vesselOf(q, T0 + 500);
  const carried = q.nodes && q.nodes.length === 2 && q.nodes[0].T === T0 + 30000 && v.node && v.node.t === 29500 && v.nodeQ.length === 1 && v.nodeQ[0].t === 38500;
  const ev = D.upcoming().find(x => x.kind === 'burn'), st = D.advanceTo(2010), stDay = P.day;
  check('planned burns: a vessel’s nodes go with its entry and come back in the next flight’s time; the burn is on the timeline and stops time 3 h ahead',
    carried && ev && ev.stop && Math.abs(ev.day - (T0 + 30000 - 3 / 24 * D.DAY_S) / D.DAY_S) < 1e-6 && st && st.kind === 'burn' && Math.abs(stDay - ev.day) < 1e-3,
    `carried ${carried}; ${ev ? ev.text : '—'} on day ${ev ? ev.day.toFixed(3) : '—'}; stopped on day ${stDay.toFixed(3)}`);
  // handed to mission control: flown at its time, with the era's error, from its own tanks; the next one missed
  seen(q); const e0 = D.elements(q.r, q.v, T.mu), dv0 = D.skDv(q); D.nodeHandOff(q.id); D.advanceDays(2);
  const e1 = D.elements(q.r, q.v, T.mu), want = vc * 2 * (50 / vc), dA = e1.a - e0.a, aExp = e0.a * (1 + 2 * 50 / vc), spent = dv0 - D.skDv(q), er = D.BURN_ERR[D.compEra()];
  const aAt = dv => T.mu / (2 * T.mu / a0 - (vc + dv) ** 2), aLo = aAt(50 * (1 - 3 * er)) - 1e3, aHi = aAt(50 * (1 + 3 * er)) + 1e3;   // vis-viva, exact (a linear guess missed ~0.14 %)
  const flown = news.some(m => /Mission control flew/.test(m)) && e1.a > aLo && e1.a < aHi && Math.abs(spent - 50) < 3 * er * 50 + 0.5;
  const missed = news.some(m => /passed with nobody at the controls/.test(m)) && !q.nodes;
  check('planned burns: mission control flies one at its time within the era’s error, paying from the tanks; an unhanded one is missed and dropped',
    flown && missed, `a ${((e0.a - R) / 1e3).toFixed(0)} → ${((e1.a - R) / 1e3).toFixed(1)} km (planned ${((aAt(50) - R) / 1e3).toFixed(1)}); spent ${spent.toFixed(2)} m/s of 50`);
  // a burn out of orbit: the satellite becomes a vessel in flight
  reset(); const qx = reg(2000); seen(qx); D.nodeHandOff(qx.id); D.advanceDays(2);
  check('planned burns: a burn that leaves the orbit puts the vessel in flight', qx.cruise === 1 && D.elements(qx.r, qx.v, T.mu).e > 1, `e ${D.elements(qx.r, qx.v, T.mu).e.toFixed(2)}, in flight ${!!qx.cruise}`);
}

// space-11. The star system on paper (space session, QUEUE Q87 slice 1): the planets from SYSTEM.md at their real places
// (heliocentric Kepler, no physics yet), for the map from epoch 1. The year fixes the scale; the ecliptic is tilted 23° to
// the equator and turned so the sun on day 0 is where the renderer draws it.
{
  const D = new Function(src + 'return {TU,helioPos,fromTellus,planetPeriod,eclFrame,SYSTEM_BODIES,SUN_DIR,DAY_S,YEAR_D,len,dot,norm,sub};')();
  const yr = n => D.planetPeriod(n) / D.DAY_S / D.YEAR_D, want = { Hesper: 244 / 400, Enyo: 1.87, Astraea: 4.61, Hyperion: 11.9, Erebus: 23.7 };
  const per = Object.entries(want).map(([n, w]) => [n, yr(n), w]), perOK = per.every(([n, y, w]) => Math.abs(y / w - 1) < 0.01);
  check('system: Tellus’s year is exactly 400 days and the planets’ periods are SYSTEM.md’s (Hesper 244 d, Enyo 1.87 y, Astraea 4.61, Hyperion 11.9, Erebus 23.7)',
    Math.abs(yr('Tellus') - 1) < 1e-12 && Math.abs(D.TU() / 15.8e9 - 1) < 0.01 && perOK, per.map(([n, y]) => `${n} ${y.toFixed(2)} y`).join(', ') + `; TU ${(D.TU() / 1e9).toFixed(2)} Gm`);
  const F = D.eclFrame(), tilt = Math.acos(F.N[1]) * 180 / Math.PI, sun0 = D.dot(D.norm(D.fromTellus('Helios', 0)), D.SUN_DIR);
  let inside = true; for (const b of D.SYSTEM_BODIES) for (let k = 0; k < 20; k++) { const r = D.len(D.helioPos(b.name, k * 37.3 * D.DAY_S)), a = b.a * D.TU(); if (r < a * (1 - b.e) * 0.999999 || r > a * (1 + b.e) * 1.000001) inside = false; }
  // Enyo's closest approaches to Tellus over 9 years: their spacing is the synodic period (the launch windows: 2.14 y)
  const dEn = t => D.len(D.fromTellus('Enyo', t)), mins = []; let prev = dEn(0), down = false;
  for (let d = 1; d < 9 * D.YEAR_D; d++) { const x = dEn(d * D.DAY_S); if (x > prev && down) mins.push(d - 1); down = x < prev; prev = x; }
  const gaps = mins.slice(1).map((m, i) => (m - mins[i]) / D.YEAR_D), gapOK = gaps.length >= 2 && gaps.every(g => Math.abs(g - 2.14) < 0.2);
  check('system: the sun on day 0 is the renderer’s, the ecliptic is 23° from the equator, every planet stays between its perihelion and aphelion, Enyo comes close every ~2.14 years',
    sun0 > 1 - 1e-9 && Math.abs(tilt - 23) < 1e-6 && inside && gapOK, `sun ${sun0.toFixed(9)}, tilt ${tilt.toFixed(3)}°, Enyo's closest approaches ${gaps.map(g => g.toFixed(2)).join(', ')} years apart`);
}

// space-12. The automation ladder, slice 1 (space session, QUEUE Q127): one table says what each computing era lets run
// as a routine; mission control's burns wait for mainframes, uncrewed runs to the moons for onboard computers, and a
// refusal says which era unlocks it.
{
  const D = new Function(src + 'return {autoAllowed,AUTO_LADDER,compEra,newShip,PRESETS,satRegister,nodeHandOff,entryLink,PROG,HOOK,TELLUS};')();
  D.HOOK.news = () => {}; const msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.save = () => {};
  const P = D.PROG, at = (day, k) => { P.day = day; return D.autoAllowed(k); };
  const e0 = at(0, 'burn'), e1 = at(2000, 'burn'), m1 = at(2000, 'moon'), m2 = at(3000, 'moon'), a0 = at(0, 'ascent');
  // a hand-off before mainframes is refused with the reason; in their era it goes through
  P.sats = []; P.day = 0; const T = D.TELLUS, a = T.R + 300e3, s = D.newShip(D.PRESETS.Probe);
  Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -Math.sqrt(T.mu / a)], node: { t: 30000, dv: [10, 0, 0], b: 'Tellus' } }); D.satRegister(s, { day0: 0 });
  const q = P.sats.at(-1); while (!D.entryLink(q, q.nodes[0].T).ok) q.nodes[0].T += 30;   // in view of a station (Q186)
  const r0 = D.nodeHandOff(q.id), mc0 = !!q.nodes[0].mc; P.day = 2000; const r1 = D.nodeHandOff(q.id);
  check('automation ladder: burns by mission control from mainframes, uncrewed moon runs from onboard computers, a flown ascent always; a refusal says which era',
    !e0.ok && /mainframes/.test(e0.why) && e1.ok && !m1.ok && /onboard computers/.test(m1.why) && m2.ok && a0.ok && r0 && r0.refused && !mc0 && r1 === q && q.nodes[0].mc && msgs.some(m => /Mission control needs mainframes/.test(m)),
    `day 0: burn "${e0.why}"; day 2000 (era ${(P.day = 2000, D.compEra())}): burn ${e1.ok}, moon "${m1.why}"; day 3000: moon ${m2.ok}`);
}

// space-13. The link budget, slice 1 (space session, QUEUE Q171, Q51): every link also says its rate (bit/s, the free-space
// law: LINK_K · P · Gt · Gr / d²) and its light delay, without changing which links exist; the rover's path through a
// relay runs at its weaker hop.
{
  const D = new Function(src + 'return {newShip,PRESETS,linkOf,linkRate,LINK_FLOOR,G_STATION,G_WHIP,P_RADIO,curSite,toPF,fromPF,TELLUS,SELENE,bodyPos,rotY,absTh,len,sub,mul,set t(v){simT=v},set ORB_T0(v){ORB_T0=v}};')();
  const T = D.TELLUS, R = T.R; D.t = 0; D.ORB_T0 = 0;
  const r1 = D.linkRate(5, 1, D.G_STATION, 1e6), r2 = D.linkRate(5, 1, D.G_STATION, 2e6);
  // a Probe 300 km straight over the pad (the pad's station sees it), and one around Selene (deep space)
  const u = D.curSite().u, over = D.rotY(D.mul(u, R + 300e3), D.absTh(0)), s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: over, v: [0, 0, 0] });
  const L = D.linkOf(s), m = D.newShip(D.PRESETS.Probe); Object.assign(m, { alive: true, landed: false, body: D.SELENE, r: [D.SELENE.R + 100e3, 0, 0], v: [0, 0, 0] }); const Ls = D.linkOf(m);
  check('link budget: the rate falls with distance squared; a whip 300 km over the pad gets ~0.3 Mbit/s, one at Selene tens of bit/s, still above the telemetry floor; the delay is the light time',
    Math.abs(r1 / r2 - 4) < 1e-9 && L.ok && L.st && L.rate > 1e5 && L.rate < 1e6 && Math.abs(L.d - 300e3) < 5e3 && Ls.ok && Ls.rate > D.LINK_FLOOR && Ls.rate < 100 && Math.abs(Ls.delay - 2 * Ls.d / 299792458) < 1e-12,
    `over the pad: ${(L.rate / 1e3).toFixed(0)} kbit/s at ${(L.d / 1e3).toFixed(0)} km; at Selene: ${Ls.rate.toFixed(1)} bit/s at ${(Ls.d / 1e6).toFixed(1)} Mm, ${(Ls.delay * 1000).toFixed(0)} ms round trip`);
}

// space-14. The last Debrief survives a reload (QUEUE Q100; space overflow), and a flight left coasting above the air is
// "In flight" in it, not "written off" (it carries on as a cruise entry since v1.90).
{
  const mk = () => new Function(src + 'return {newShip,PRESETS,recNew,missionEnd,debRestore,get DEBRIEF_LAST(){return DEBRIEF_LAST},TELLUS,PROG,HOOK};')();
  const D = mk(); D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {}; D.HOOK.logged = () => {};
  const P = D.PROG, T = D.TELLUS, r0 = T.R + 300e3; P.sats = []; P.day = 0; P.done = P.done || {};
  const ra = T.R + 5000e3, rp = T.R + 50e3, va = Math.sqrt(T.mu * (2 / ra - 2 / (ra + rp))), s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: [ra, 0, 0], v: [0, 0, -va] });   // high, on a path that comes down
  s.rec = D.recNew(); Object.assign(s.rec, { launched: true, day0: 0 }); D.missionEnd(s);
  const out = s.rec.debrief && s.rec.debrief.outcome, saved = JSON.stringify(P);
  const E = mk(); Object.assign(E.PROG, JSON.parse(saved)); const back = E.debRestore();
  check('debrief: a flight left coasting above the air reads "In flight"; the last Debrief is kept with the save and comes back after a reload',
    out && out.k === 'cruise' && /In flight/.test(out.t) && P.lastDebrief && back && JSON.stringify(back) === JSON.stringify(D.DEBRIEF_LAST) && E.DEBRIEF_LAST === back,
    `outcome ${out ? out.k + ' "' + out.t + ': ' + out.d + '"' : '—'}; restored ${!!back}`);
}

// space-15. Data as a volume (space session, QUEUE Q172, Q51 slice 2): a camera fills its recorder, contact drains it at
// the link's rate and imagery sells per bit received; the far side's slow-scan pictures trickle home; a recorder plays a
// blackout's readings back once the link returns.
{
  const D = new Function(src + 'return {PROG,HOOK,TELLUS,SELENE,DAY_S,advanceDays,CAM_BPS,REC_CAP,FAR_BITS,TLM_BITS,newShip,PRESETS,missionTick,physStep,advRails,linkOf,fromPF,curSite,bodyRel,SUN_DIR,DT,get t(){return simT},set t(v){simT=v},set ORB_T0(v){ORB_T0=v}};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {}; D.HOOK.logged = () => {};
  const P = D.PROG, T = D.TELLUS; D.ORB_T0 = 0;
  const fresh = () => Object.assign(P, { done: { beeper: {} }, cert: {}, atm: {}, streak: 0, flights: 0, funds: 500, bailouts: 0, offers: [], active: [], back: [], cdone: 0, stand: {}, recs: {}, cycle: 0, day: 0, sats: [], satN: 0, wseed: 4242, rel: {}, op: {}, stations: [] });
  const sat = altKm => { fresh(); const r0 = T.R + altKm * 1e3, v = Math.sqrt(T.mu / r0); P.sats.push({ id: 1, name: 'L', epoch: 0, r: [r0, 0, 0], v: [0, v, 0], imgs: 0, pending: [], cam: 1, ant: 1, sci: 0, ballast: 0, bio: 0 });
    for (let k = 0; k < 10; k++) D.advanceDays(2); const q = P.sats[0]; return { q, share: q.got / (D.CAM_BPS * D.DAY_S * 20), contact: q.contact, rate: q.rate }; };
  const lo = sat(300), hi = sat(2000);
  // the far side: a Probe-like craft past Selene's sunlit far side with its picture taken, then in sight of Tellus
  const toT = t => norm(mul(D.bodyRel(D.SELENE, t)[0], -1)); let tF = 0; while (dot(toT(tF), D.SUN_DIR) > -0.6) tF += 3600;
  fresh(); D.t = tF; const rF = 3 * D.SELENE.R, uN = toT(tF), wN = norm(cross(uN, [0, 1, 0])), f = D.newShip(['ant', 'cam', 't2', 'petrel']);
  Object.assign(f, { alive: true, landed: false, body: D.SELENE, r: mul(uN, rF), v: mul(wN, Math.sqrt(D.SELENE.mu / rF)), throttle: 0 }); Object.assign(f.rec, { launched: true, dv: 5000, farPhoto: true });
  let at5 = null; while (D.t < tF + 4 * 3600 && !f.rec.farSent) { D.advRails(f, 60, 1); if (at5 === null && D.t >= tF + 300) at5 = !!f.rec.farSent; }
  const farMin = (D.t - tF) / 60;
  // the recorder: strain logged out of contact (the far side of the planet), then the craft passes over the pad
  D.t = 0; const home = D.curSite(), x = D.newShip(['sci', 'pod']); x.landed = false; x.rec.launched = true;
  x.r = D.fromPF(T, mul(mul(home.u, -1), T.R + 50e3), 0); x.v = [0, 0, 0]; D.physStep(x, D.DT); for (const p of x.order) if (p.on && p.sk1) { p.sf1 = 0.3; p.sf2 = 0.3; } x.rec.lkT = undefined; D.missionTick(x, D.DT, true);
  const nRec = Object.keys(x.rec.sfRec || {}).length; for (const p of x.order) if (p.on && p.sk1) { p.sf1 = 0; p.sf2 = 0; }
  x.r = D.fromPF(T, mul(home.u, T.R + 300e3), 0); x.rec.lkT = undefined; for (let i = 0; i * D.DT < 1; i++) D.missionTick(x, D.DT, true);   // a second of playback
  const back = Object.keys(x.rec.sf).length, left = Object.keys(x.rec.sfRec).length;
  check('data as a volume: a 300 km camera downlinks about its contact share of a day\'s take (sales as before); at 2,000 km it\'s seen longer but drains far less; the recorder never overfills',
    lo.share > 0.7 * lo.contact && lo.share < 1.05 * lo.contact && hi.contact > 2 * lo.contact && hi.share < 0.5 * lo.share && lo.q.rec <= D.REC_CAP && hi.q.rec <= D.REC_CAP,
    `300 km: contact ${(lo.contact * 100).toFixed(1)}% at ${(lo.rate / 1e3).toFixed(0)} kbit/s → ${(lo.share * 100).toFixed(1)}% of the take home; 2,000 km: ${(hi.contact * 100).toFixed(1)}% at ${(hi.rate / 1e3).toFixed(1)} kbit/s → ${(hi.share * 100).toFixed(1)}%`);
  check('data as a volume: the far side\'s pictures trickle home from Selene (not in the first 5 minutes, done within an hour); a blackout\'s readings play back once the link returns',
    f.rec.farSent && at5 === false && farMin < 60 && f.rec.farGot >= D.FAR_BITS && nRec > 0 && back === nRec && left === 0,
    `far side home after ${farMin.toFixed(0)} min (${(D.FAR_BITS / 1e3).toFixed(0)} kbit); recorder: ${nRec} readings held out of contact, ${back} played back over the pad`);
}

// space-16. Contact gates automation (space session, QUEUE Q186, Q127 slice 3): before onboard computers mission control
// needs a link at a burn's time: a hand-off it can't reach is refused with the reason, and a burn whose link is gone when
// it comes passes; with onboard computers it runs out of contact. A link needs line of sight and a rate above the floor.
{
  const D = new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,nodeHandOff,entryLink,elements,TELLUS,SELENE,PROG,HOOK,DAY_S};')();
  const news = [], msgs = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = m => msgs.push(m); D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, a0 = T.R + 300e3, vc = Math.sqrt(T.mu / a0);
  const reg = day => { P.sats = []; P.day = day; P.stations = []; P.decisions = []; P.active = []; P.dispatch = []; news.length = 0; msgs.length = 0;
    const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: T, r: [a0, 0, 0], v: [0, 0, -vc], node: { t: 30000, dv: [20, 0, 0], b: 'Tellus' } });
    D.satRegister(s, { day0: day }); const q = P.sats.at(-1); while (D.entryLink(q, q.nodes[0].T).ok) q.nodes[0].T += 30; return q; };   // a burn out of every station's view
  let q = reg(2000); const r = D.nodeHandOff(q.id), refused = r && r.refused && /can't reach/.test(r.refused) && !q.nodes[0].mc && msgs.some(m => /can't reach/.test(m));
  q.nodes[0].mc = true; const a1 = D.elements(q.r, q.v, T.mu).a; D.advanceDays(2);   // handed over anyway (a station that closed since)
  const passed = news.some(m => /couldn't reach .* the burn passed/.test(m)) && !q.nodes && Math.abs(D.elements(q.r, q.v, T.mu).a - a1) < 1;
  q = reg(3000); const r3 = D.nodeHandOff(q.id), a3 = D.elements(q.r, q.v, T.mu).a; D.advanceDays(2);
  const blind = r3 === q && news.some(m => /Mission control flew/.test(m)) && D.elements(q.r, q.v, T.mu).a > a3 + 20e3;
  // at Selene: a whip is heard unless Selene is in the way; a craft with no antenna (a 1 W beacon) is too far to reach
  const B = D.SELENE, rs = B.R + 100e3, sel = { bodyName: 'Selene', ant: 1, r: [rs, 0, 0], v: [0, Math.sqrt(B.mu / rs), 0], epoch: 0, shape: [] };
  let side = { ok: 0, behind: 0 }; for (let k = 0; k < 24; k++) { const th = k / 24 * 2 * Math.PI, L = D.entryLink(sel, 0, [rs * Math.cos(th), 0, rs * Math.sin(th)]); if (L.ok) side.ok++; else if (/behind Selene/.test(L.why)) side.behind++; }
  const mute = D.entryLink({ ...sel, ant: 0 }, 0, [0, rs, 0]);
  check('contact gates automation: before onboard computers a burn out of every station\'s view is refused at hand-off and passes unflown if handed over; with onboard computers it flies out of contact',
    refused && passed && blind, `mainframes: "${r && r.refused}"; passed ${passed}; onboard computers: flown ${blind}`);
  check('contact gates automation: around Selene a whip is heard except from behind it; a craft with only a beacon is too far for its radio',
    side.ok > 6 && side.behind > 6 && side.ok + side.behind === 24 && !mute.ok && /too far/.test(mute.why), `24 points round Selene: ${side.ok} heard, ${side.behind} behind it; beacon only: ${mute.why}`);
}

// space-17. The Probe makes its own power (space session as vehicle overflow, QUEUE Q164): body cells on its upper tank
// cover its antenna and camera in low orbit and at Selene, so ten days on rails don't run it flat (before: the core
// battery's 0.5 kWh against 15 W, flat in ~33 h). Unblocks Q27's service gating.
{
  const D = new Function(src + 'return {PRESETS,newShip,powerBudget,powerRails,TELLUS,SELENE,DAY_S,HOOK,set t(v){simT=v}};')();
  D.HOOK.msg = () => {}; D.t = 0;
  const s = D.newShip(D.PRESETS.Probe), lo = D.powerBudget(s), sel = D.powerBudget(s, { body: D.SELENE, r: D.SELENE.R + 100e3 });
  const T = D.TELLUS, a = T.R + 300e3, up = s.parts.filter(p => p.d.kind === 'solar'), ant = s.parts.find(p => p.d.kind === 'ant');
  Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, 0, -Math.sqrt(T.mu / a)] });
  let minE = Infinity; for (let k = 0; k < 10 * 24; k++) { D.powerRails(s, D.DAY_S / 24); minE = Math.min(minE, s.E); }
  check('the Probe makes its own power: positive in low orbit and at Selene, never flat over ten days on rails, its cells on the stage it keeps',
    lo.ok && lo.avg > lo.use && sel.ok && up.length === 3 && up.every(p => p.seg === ant.seg) && minE > 0.5 * s.Emax && !s.pwrOut,
    `low orbit ${lo.avg.toFixed(1)} W average vs ${lo.use} W (eclipse ${(lo.ecl * 100).toFixed(0)} %), Selene ${sel.avg.toFixed(1)} W; lowest charge ${(minE / 3.6e3).toFixed(0)} of ${(s.Emax / 3.6e3).toFixed(0)} Wh`);
}

// space-18. Power gates service (space session, QUEUE Q27): a registered satellite keeps its power budget for its orbit and
// its charge. A design with no cells (the Probe before v1.105) runs its battery flat in ~4 days and goes quiet: no
// pictures, no link; one with too few cells works only in sunlight once flat; the powered Probe never runs down.
{
  const D = new Function(src + 'return {PRESETS,newShip,toV2,satRegister,satDuty,advanceDays,entryLink,PROG,HOOK,TELLUS,DAY_S};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, a = T.R + 300e3, vc = Math.sqrt(T.mu / a), OLD = ['ant', 'cam', 'sci', 'core', 't4', 't4', 'petrel', 'istage', 'adapt', 'T32', 'T16', 'fins25', 'albatross'];
  const oneCell = (() => { const d = D.toV2(OLD), f = n => n.k === 't4' ? n : (n.c || []).map(f).find(Boolean); f(d.root).c.push({ k: 'bpanel', at: { y: 2.6, a: 0, n: 1, cy: 0.4 }, c: [] }); return d; })();
  const reg = st => { const s = D.newShip(st); Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, vc * Math.sin(1.4), -vc * Math.cos(1.4)] }); D.satRegister(s, { day0: P.day }); return P.sats.at(-1); };
  Object.assign(P, { sats: [], satN: 0, day: 0, stations: [], active: [], offers: [], decisions: [], dispatch: [], funds: 1000, cycle: 0 }); news.length = 0;
  const dead = reg(OLD), weak = reg(oneCell), good = reg(D.PRESETS.Probe);
  D.advanceDays(3); const d3 = [D.satDuty(dead), D.satDuty(weak), D.satDuty(good)], got3 = dead.got || 0;
  D.advanceDays(9); const d12 = [D.satDuty(dead), D.satDuty(weak), D.satDuty(good)], got12 = dead.got || 0, L = D.entryLink(dead, P.day * D.DAY_S);
  D.advanceDays(30); const gotLate = dead.got || 0;
  check('power gates service: a satellite with no cells runs flat in days and goes quiet (no pictures, no link); one with too few cells works only in sunlight; the powered Probe never runs down',
    d3.every(x => x === 1) && d12[0] === 0 && d12[1] > 0.3 && d12[1] < 0.8 && d12[2] === 1 && got12 > 0 && gotLate === got12 && !L.ok && /flat/.test(L.why)
      && news.some(m => /has gone quiet/.test(m)) && news.some(m => /only in sunlight/.test(m)) && news.some(m => /Its battery lasts about \d+ days; then it goes quiet/.test(m)),
    `day 3: ${d3.map(x => x.toFixed(2)).join(' / ')}; day 12: no cells ${d12[0].toFixed(2)}, one panel ${d12[1].toFixed(2)}, Probe ${d12[2].toFixed(2)}; budgets ${[dead, weak, good].map(q => `${q.pw.avg.toFixed(1)}/${q.pw.use} W`).join(', ')}; link: ${L.why || 'ok'}`);
}

// space-19. Relays as nodes (space session, QUEUE Q173, Q51 slice 3): an entry out of contact reaches home through a
// powered satellite that has a link, one hop, by the link budget (whip to whip ~300 km); a flat relay relays nothing.
// Coverage: a far-side lander on Selene reaches home only through a relay (one polar relay at 1,000 km: ~35 %, test 40's
// figure); the network's links flag a burn mission control can't reach.
{
  const D = new Function(src + 'return {PROG,TELLUS,SELENE,coverOf,netLinks,entryLink,satOn,DAY_S,HOOK};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {};
  const P = D.PROG, T = D.TELLUS, B = D.SELENE; Object.assign(P, { sats: [], day: 0, stations: [], procs: {}, done: {} });
  const ent = o => ({ ant: 1, epoch: 0, shape: [], pending: [], imgs: 0, ...o });
  const moon = (id, alt, inc) => { const r = B.R + alt * 1e3, v = Math.sqrt(B.mu / r); return ent({ id, name: 'Relay ' + id, bodyName: 'Selene', r: [r, 0, 0], v: [0, v * Math.sin(inc), v * Math.cos(inc)] }); };
  const c0 = D.coverOf(B); P.sats.push(moon(1, 1000, 1.4)); P.day = 1; const c1 = D.coverOf(B);
  P.sats[0].pw = { avg: 0, use: 15, ecl: 0.3, cap: 0, need: 1, peak: 0, rtg: 0 }; P.sats[0].Ewh = 0; P.day = 2; const cFlat = D.coverOf(B), offNow = D.satOn(P.sats[0], 2 * D.DAY_S);
  // two Tellus satellites 150 km apart in one polar orbit: the trailing one is out of view while the leading one has the pad
  const a = T.R + 300e3, vc = Math.sqrt(T.mu / a), th = 150e3 / a, tel = (id, f) => ent({ id, name: 'Sat ' + id, r: [a * Math.cos(f), 0, a * Math.sin(f)], v: [-vc * Math.sin(f) * Math.cos(1.4), vc * Math.sin(1.4), vc * Math.cos(f) * Math.cos(1.4)] });
  P.sats = [tel(10, 0), tel(11, th)]; let via = null, viaOff = null;
  for (let t = 0; t < D.DAY_S && !via; t += 30) { const L = D.entryLink(P.sats[1], t); if (L.ok && L.via) via = { t, L }; }
  if (via) { P.sats[0].pw = { avg: 0, use: 15, ecl: 0.3, cap: 0, need: 1, peak: 0, rtg: 0 }; P.sats[0].Ewh = 0; viaOff = D.entryLink(P.sats[1], via.t); delete P.sats[0].pw; }
  const far = ent({ id: 12, name: 'Sat 12', r: [a * 3, 0, 0], v: [0, Math.sqrt(T.mu / (3 * a)), 0] }); P.sats.push(far);   // 3 radii out: no relay reaches it
  let gapT = 0; for (let t = 0; t < D.DAY_S; t += 300) if (!D.entryLink(P.sats[1], t).ok) { gapT = t; break; }
  P.sats[1].nodes = [{ T: gapT, mc: true }]; const NL = D.netLinks(0), n11 = NL.find(x => x.id === 11);
  check('relays as nodes: one hop through a powered satellite with a link (none through a flat one); a far-side lander reaches home only through a relay; a burn in a gap is flagged',
    c0.near === 1 && c0.far === 0 && c1.far > 0.25 && c1.far < 0.5 && cFlat.far === 0 && !offNow && !!via && via.L.via === 'Sat 10' && via.L.rate >= 10 && viaOff && !viaOff.ok
      && n11 && /can't reach it at its burn/.test(n11.flag) && n11.share > 0 && n11.share < 0.3 && NL.length === 3,
    `Selene far side: alone ${c0.far}, one relay ${c1.far.toFixed(2)}, flat ${cFlat.far}; hop: ${via ? `${via.L.via} at ${via.L.rate.toFixed(0)} bit/s` : 'none'}, flat relay ${viaOff && viaOff.ok}; links: ${NL.map(x => `${x.name} ${(x.share * 100).toFixed(0)}% ${x.flag}`).join('; ')}`);
}

// space-20. A revert discards the flight (space session, QUEUE Q257; PLAYTEST #56): the program is back as it was at
// liftoff (no registry entry, no pay, no flight counted, the launch's cost and days given back), and nothing settles it after.
{
  const P = api.PROG, saved = JSON.stringify(P);
  api.t = 0; const s = api.newShip(api.PRESETS.Orbiter); api.S = s; s.throttle = 1; const pre = JSON.stringify(P), sat0 = (P.sats || []).length;
  api.stage(s); for (let k = 0; k < 40 / api.DT && s.alive; k++) api.advPhys(s);
  const spent = JSON.stringify(P) !== pre, gone = api.missionDiscard(s), later = api.missionEnd(s);
  check('space Q257 #56: a revert discards the flight: the program as it was at liftoff, nothing registered, paid or counted',
    s.rec.launched && spent && gone && s.rec.ended && later === null && JSON.stringify(P) === pre && (P.sats || []).length === sat0,
    `launched ${s.rec.launched}, changed in flight ${spent}, discarded ${gone}, settled after ${later !== null}, program restored ${JSON.stringify(P) === pre}`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-21. A rotation's days in space in the Debrief (space session, QUEUE Q214; PLAYTEST #34's follow-up): a crew
// registered aboard keeps the day it went up (shapeOf's `up`), through the registry and back (vesselOf's `crewUp`), so a
// crew brought home from a station counts its days since then, not only this flight's.
{
  const P = api.PROG, saved = JSON.stringify(P); api.HOOK.news = () => {}; api.HOOK.msg = () => {};
  const stack = ['chute', 'crew', 't2'], s0 = api.newShip(stack); P.day = 10;
  const a = api.TELLUS.R + 300e3, q = { stack, shape: api.shapeOf(s0.parts.filter(p => p.on), true), epoch: 0, r: [a, 0, 0], v: [0, Math.sqrt(api.TELLUS.mu / a), 0], qo: [0, 0, 0, 1] }, cap = q.shape.find(o => o.crew);
  P.day = 40; const v = api.vesselOf(q, 40 * api.DAY_S), carried = v.parts.find(p => p.crewAboard);
  const again = api.shapeOf(v.parts.filter(p => p.on), true).find(o => o.crew);   // registered again: still the day they went up
  Object.assign(v.rec, { launched: true, day0: 40, crewed: true, crewOK: true, crewN: 2 }); api.S = v; v.landed = true; v.alive = true; api.t = 2.5 * api.DAY_S;
  const D = api.debriefOf(v, v.rec, []);
  const f = api.newShip(stack); Object.assign(f.rec, { launched: true, day0: 40, crewed: true, crewOK: true, crewN: 2 }); f.landed = true; f.alive = true;
  const Df = api.debriefOf(f, f.rec, []);   // a fresh crew: this flight's days only, as flow-6
  api.t = 0; for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
  check('space Q214: a crew brought home from a station counts its days since it went up; a fresh crew only this flight',
    cap && cap.up === 10 && carried && carried.crewUp === 10 && again && again.up === 10 && D.crew && D.crew.before === 30
      && /^Crew of 2 home safe after 33 days in space$/.test(D.crew.line) && Df.crew && /^Crew of 2 home safe after 2\.5 days$/.test(Df.crew.line),
    `went up day ${cap && cap.up}, carried ${carried && carried.crewUp}, re-registered ${again && again.up}; "${D.crew && D.crew.line}" · fresh "${Df.crew && Df.crew.line}"`);
}

// space-22. Rover science as volumes (space session, QUEUE Q198): a reading is bits (RV_BITS) and goes home at the
// contact's rate, oldest first; an older save's reading (no `b`) goes at once. Own sim instance. Prints the send times.
{
  const D = new Function(src + 'return {geoAt,rvNew,rvSciSend,rvContact,RV_BITS,SELENE,TELLUS,PROG,HOOK,bodyPos,linkRate,P_ROVER,P_RADIO,G_WHIP,G_RVHG,G_STATION,selSci};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; const B = D.SELENE, P = D.PROG; P.day = 0; P.sats = []; P.log = {};
  const u = [-1, 0, 0], R = D.rvNew({ name: 'x', ch: 'l', wh: 'm', n: 6, spr: 'S', slots: ['spec', 'cam', 'ant', 'bat', 'sol', null, null, null] }, B, mul(u, B.R), [0, 1, 0], {});
  R.name = 'Vol'; const c = D.rvContact(R, 0, []), S = D.selSci(), n0 = S.panos.length, s0 = (S.spec.mare || []).length + (S.spec.high || []).length;
  const spec = () => ({ k: 'spec', unit: 'mare', T: 0, pf: R.p.slice(), FeO: 15, TiO2: 3, Al2O3: 10, b: D.RV_BITS.spec });
  R.data = [{ k: 'pano', q: 1, el: 10, unit: 'mare', T: 0, b: D.RV_BITS.pano }, spec()];
  const tPano = D.RV_BITS.pano / c.rate, early = D.rvSciSend(R, c, 0.9 * tPano), mid = R.data.length;
  const done = D.rvSciSend(R, c, 0.2 * tPano), got = S.panos.length - n0;
  const old = { k: 'spec', unit: 'mare', T: 0, pf: R.p.slice(), FeO: 15, TiO2: 3, Al2O3: 10 }; R.data = [old]; const instant = D.rvSciSend(R, c, 0);
  const dSel = len(D.bodyPos(B, 0)), whip = Math.min(D.linkRate(D.P_ROVER, D.G_WHIP, D.G_WHIP, 1000e3), D.linkRate(D.P_RADIO, D.G_WHIP, D.G_STATION, dSel));
  check('space Q198: rover readings go home at the link\'s rate, oldest first: a panorama on the high-gain dish in minutes, not at once; old readings at once',
    c.ok && c.rate > 0 && early === 0 && mid === 2 && done === 2 && got === 1 && instant === 1 && tPano > 60 && tPano < 3600,
    `high-gain from the near side ${c.rate.toFixed(0)} bit/s: panorama ${(tPano / 60).toFixed(1)} min, spectrum ${(D.RV_BITS.spec / c.rate).toFixed(0)} s; `
    + `a whip through a relay 1,000 km up: ${whip.toFixed(0)} bit/s, panorama ${(D.RV_BITS.pano / whip / 3600).toFixed(1)} h, spectrum ${(D.RV_BITS.spec / whip / 60).toFixed(1)} min`);
}

// space-23. Landed entries' power and recharging by servicing (space session, QUEUE Q213): a lander on Selene keeps a
// battery through its site's day and night (landPowInit); flat, it works only by day, and a relay it carries with it;
// flying an entry gives it the charge it has now; docking tops up the emptier battery from the fuller one. Own instance.
{
  const D = new Function(src + 'return {newShip,PRESETS,landPowInit,landLit,satOn,satDuty,satPowTick,dockCharge,powCap,powPeak,vesselOf,SELENE,TELLUS,PROG,HOOK,DAY_S};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; const B = D.SELENE, P = D.PROG; P.sats = [];
  const s = D.newShip(D.PRESETS.Probe); Object.assign(s, { body: B, landed: true, alive: true });
  const q = { landed: true, bodyName: B.name, pf: [-B.R, 0, 0] }; D.landPowInit(s, q, 0); P.sats.push(q);
  const w = q.pw, Pd = 2 * Math.PI / B.n, mean = w ? (w.avg - w.rtg) / w.peak : 0;
  // when is it day there? sample the next lunar day for a noon and a midnight
  let noon = 0, mid = 0, cn = -2, cm = 2; for (let i = 0; i < 96; i++) { const T = i * Pd / 96, c = D.landLit(q, T); if (c > cn) { cn = c; noon = T; } if (c < cm) { cm = c; mid = T; } }
  const full = D.satDuty(q); let days = 0; while (q.Ewh > 0 && days < 60) { D.satPowTick(1); days++; }
  const flat = D.satDuty(q), onNoon = D.satOn(q, noon), onMid = D.satOn(q, mid);
  // flying it: the charge it has now (flat), not what it was registered with
  const a = 6.9e6, o = { stack: s.stack, shape: [], vst: { E: D.powCap(s) }, pw: { avg: 1, use: 2, ecl: .3, cap: 1, need: 1, peak: 1, rtg: 0 }, Ewh: 0, epoch: 0, r: [a, 0, 0], v: [0, 7.6e3, 0], qo: [0, 0, 0, 1] };
  o.shape = s.parts.filter(p => p.on).map(p => ({ k: p.d.key, pos: p.pos.slice(), y0: p.y0, h: p.h, i: p.i, oi: p.i }));
  const v = D.vesselOf(o, 0), flown = v.E;
  // servicing: a full visitor docks with the flat satellite
  const vis = D.newShip(D.PRESETS.Probe); vis.E = D.powCap(vis); v.E = 0; const moved = D.dockCharge(vis, v);
  check('space Q213: a Selene lander runs on its site\'s day and night, flat it works by day only; a flown entry keeps its charge; docking recharges it',
    w && Math.abs(w.ecl - 0.5) < 0.06 && Math.abs(mean - 1 / Math.PI) < 0.03 && full === 1 && days < 60 && flat > 0 && flat < 1 && onNoon && !onMid
      && flown === 0 && moved > 0 && v.E === moved && vis.E >= D.powCap(vis) / 2 - 1,
    `Selene day ${(Pd / 3600).toFixed(0)} h: night ${(w.ecl * 100).toFixed(0)} %, cells give ${(mean * 100).toFixed(0)} % of peak on average; load ${w.use} W vs ${w.avg.toFixed(1)} W; `
    + `flat after ${days} days, then ${(flat * 100).toFixed(0)} % (noon ${onNoon}, midnight ${onMid}); flown with ${flown} J; docking moved ${(moved / 3600).toFixed(0)} Wh`);
}

// space-24. Debris that exists only as you pass (space session, QUEUE Q200): in orbit, a flight rolls the band's
// fragments each step; a hit is scheduled FRAG_LEAD seconds ahead (s.fragIn, HOOK.fragIn) and strikes one part when it
// arrives: cells or an antenna are lost to any piece, the rest only to 40 J/g. Crewed craft get a warning, not a hit.
{
  const D = new Function(src + 'return {newShip,PRESETS,fragPass,fragStrike,breakup,fragBands,partMass,TELLUS,PROG,HOOK,BAND_W,DAY_S,YEAR_D,FRAG_LEAD,get t(){return simT},set t(v){simT=v}};')();
  const msgs = [], seen = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.news = () => {}; D.HOOK.boom = () => {}; D.HOOK.rebuild = () => {}; D.HOOK.fragIn = (s, x) => seen.push(x);
  const P = D.PROG, T = D.TELLUS; P.pressures = { debris: 'real' }; P.frag = null;
  const orbit = (s, h) => { const r = T.R + h; Object.assign(s, { body: T, landed: false, alive: true, r: [r, 0, 0], v: [0, 0, Math.sqrt(T.mu / r)] }); s.rec.launched = true; return s; };
  // the real odds: one 1 t breakup at 400 km, a Probe flying through the thickest band
  D.breakup(400e3, 1000); const s = orbit(D.newShip(D.PRESETS.Probe), 400e3), lam = D.fragPass(s, 0, () => 1), perYear = lam * D.DAY_S * D.YEAR_D;
  // a hit, forced: the roll says yes, then size, angle, speed
  const seq = [0, 0.99, 0.25, 0.5]; let k = 0; D.t = 100; D.fragPass(s, 1, () => seq[k++] ?? 0.5); const x = s.fragIn, coming = !!x && seen.length === 1 && x.at === 100 + D.FRAG_LEAD;
  D.t = 100 + D.FRAG_LEAD - 0.5; D.fragPass(s, 0.5, () => 1); const notYet = !!s.fragIn;
  // when it arrives: aim the roll at the cells, then at the heaviest part (the full 32 t tank: 1.3 GJ to shatter, so a
  // 30 cm piece at 10 km/s, 0.7 GJ, isn't enough; 50 cm is)
  const on = s.parts.filter(p => p.on), w = on.map(p => Math.cbrt(D.partMass(p)) ** 2), W = w.reduce((a, c) => a + c, 0), at = i => (w.slice(0, i).reduce((a, c) => a + c, 0) + w[i] / 2) / W;
  const iSol = on.findIndex(p => p.d.kind === 'solar'), iBig = w.indexOf(Math.max(...w));
  D.t = 100 + D.FRAG_LEAD; D.fragPass(s, 0.5, () => at(iSol)); const solLost = !on[iSol].on, landed = !s.fragIn;
  const dent = D.fragStrike(s, { L: 0.01, m: 1000 * Math.PI / 6 * 1e-6, vr: 10e3 }, () => at(iBig)), bigOK = on[iBig].on && dent && !dent.lost;
  const huge = D.fragStrike(s, { L: 0.5, m: 1000 * Math.PI / 6 * 0.125, vr: 10e3 }, () => at(iBig)), bigLost = huge && huge.lost && !on[iBig].on;
  // crewed: no strike, one warning (the band thickened so the warning applies)
  P.frag[Math.floor(400e3 / D.BAND_W) - 2] *= 1e4; const c = orbit(D.newShip(D.PRESETS.Probe), 400e3); c.rec.crewed = true; const m0 = msgs.length;
  D.fragPass(c, 1, () => 0); D.fragPass(c, 1, () => 0); const warned = msgs.length - m0 === 1 && !c.fragIn;
  D.t = 0; P.frag = null; P.pressures = {};
  check('space Q200: fragments rolled as you pass: seen coming, they strike a part when they arrive (cells to any piece, the rest to 40 J/g); crewed craft are warned',
    perYear > 0 && coming && notYet && solLost && landed && bigOK && bigLost && warned,
    `real odds after a 1 t breakup at 400 km: ${perYear.toExponential(1)} hits a year for the Probe; forced: a ${(x.L * 100).toFixed(0)} cm piece at ${(x.vr / 1e3).toFixed(1)} km/s, `
    + `cells lost ${solLost}, 1 cm on the ${on[iBig].d.name} is not lost (${(dent.E / 1e3).toFixed(0)} kJ), 50 cm destroys it (${(huge.E / 1e9).toFixed(1)} GJ); crewed: "${msgs[m0] || ''}" · ${JSON.stringify({ coming, notYet, solLost, landed, bigOK, bigLost, warned })}`);
}

// space-25. A debris hit that holes a tank or damages a part (space session, QUEUE Q303): a piece that gets through a tank's
// wall leaves a hole that leaks by the orifice law (fuel at 3 bar, gas from 200 bar), its jet pushing and turning the craft;
// a glancing piece only dents; a solar wing loses a string; other parts gather damage until it adds to their loss; a tank
// still leaking at flight end joins the registry empty.
{
  const D = new Function(src + 'return {newShip,PRESETS,fragStrike,leakTick,leakDry,leakRate,partMass,powPeak,TELLUS,HOOK,CAT_E};')();
  const msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.boom = () => {}; D.HOOK.rebuild = () => {};
  const T = D.TELLUS, orbit = s => { const r = T.R + 400e3; Object.assign(s, { body: T, landed: false, alive: true, r: [r, 0, 0], v: [0, 0, Math.sqrt(T.mu / r)], w: [0, 0, 0] }); return s; };
  const piece = (L, vr) => ({ L, m: 1000 * Math.PI / 6 * L ** 3, vr, dir: [0, 0, 1] });
  // aim the part roll at part p, then the remaining rolls in turn
  const aim = (s, p, ...rest) => { const on = s.parts.filter(q => q.on), w = on.map(q => Math.cbrt(D.partMass(q)) ** 2), W = w.reduce((a, c) => a + c, 0), i = on.indexOf(p);
    const seq = [(w.slice(0, i).reduce((a, c) => a + c, 0) + w[i] / 2) / W, ...rest]; let k = 0; return () => seq[k++] ?? 0.5; };
  // a 1 cm piece at 7 km/s, square on, into the full 8 t tank: holed, ~1.15 kg/s of fuel
  const s = orbit(D.newShip(['t8', 'kestrel'])), tank = s.parts.find(p => p.d.kind === 'tank'), eng = s.parts.find(p => p.d.kind === 'engine'), f0 = tank.res.fuel;
  const h = D.fragStrike(s, piece(0.01, 7000), aim(s, tank, 1)), rate = s.leaks && s.leaks.length === 1 ? D.leakRate(tank, 'fuel', s.leaks[0].A) : 0;
  const holed = h && !h.lost && h.hole > 0 && rate > 1 && rate < 1.4 && /holed: fuel leaking/.test(msgs.at(-1));
  // a minute of physics steps: the fuel goes, the jet (~28 N) pushes and turns it
  const v0 = s.v.slice(); for (let i = 0; i < 60; i++) D.leakTick(s, 1, true); const lostKg = (f0 - tank.res.fuel) * 1000, dv = Math.hypot(...s.v.map((x, i) => x - v0[i])), spin = Math.hypot(...s.w);
  const leaks = Math.abs(lostKg - rate * 60) < 0.02 * rate * 60 && dv > 0.5 * rate * 24.5 * 60 / s.mass && dv < 1.5 * rate * 24.5 * 60 / s.mass && spin > 0;
  // on rails it only drains; at flight end it is emptied
  const w1 = s.w.slice(); D.leakTick(s, 600, false); const rails = s.w.every((x, i) => x === w1[i]) && tank.res.fuel < f0;
  D.leakDry(s); const dry = tank.res.fuel === 0 && s.leaks.length === 0;
  // a glancing piece (cos θ 0.1) dents it
  const s2 = orbit(D.newShip(['t8', 'kestrel'])), t2 = s2.parts.find(p => p.d.kind === 'tank'), g = D.fragStrike(s2, piece(0.01, 7000), aim(s2, t2, 0.01)), dent = g && !g.hole && !(s2.leaks || []).length && /dented/.test(msgs.at(-1));
  // gas: a 15 kg bottle at 200 bar through a 1 cm hole: ~2.2 kg/s, falling as it empties
  const s3 = orbit(D.newShip(['t8', 'kestrel'])), b = s3.parts.find(p => p.d.kind === 'tank'); b.res = { gas: 0.015 }; b.cap = { gas: 0.015 };
  D.fragStrike(s3, piece(0.01, 7000), aim(s3, b, 1)); const g0 = D.leakRate(b, 'gas', s3.leaks[0].A); for (let i = 0; i < 50; i++) D.leakTick(s3, 0.1, true); const g1 = D.leakRate(b, 'gas', s3.leaks[0]?.A ?? 0);
  const gas = g0 > 1.8 && g0 < 2.6 && g1 < g0 && Math.hypot(...s3.w) > 0;
  // a solar wing (the Probe's cells) loses a string to a centimetre piece
  const pr = orbit(D.newShip(D.PRESETS.Probe)), sol = pr.parts.find(p => p.d.kind === 'solar'), W0 = D.powPeak(pr);
  const sh = D.fragStrike(pr, piece(0.01, 7000), aim(pr, sol)), W1 = D.powPeak(pr), string = sh && !sh.lost && sol.on && Math.abs(sol.dmg - 0.25) < 1e-9 && W1 < W0 && /string cut/.test(msgs.at(-1));
  // the engine: half its shattering energy damages it, twice loses it
  const Es = D.CAT_E * D.partMass(eng) * 1000, half = vr => Math.cbrt(Es * 0.5 * 2 / (vr * vr) / (1000 * Math.PI / 6)), s4 = orbit(D.newShip(['t8', 'kestrel'])), e4 = s4.parts.find(p => p.d.kind === 'engine');
  const d1 = D.fragStrike(s4, piece(half(7000), 7000), aim(s4, e4)), dmg1 = d1 && !d1.lost && Math.abs(e4.dmg - 0.5) < 0.01 && /damaged \(50 %\)/.test(msgs.at(-1));
  const d2 = D.fragStrike(s4, piece(half(7000) * 1.01, 7000), aim(s4, e4)), dmg2 = d2 && d2.lost && !e4.on;
  check('space Q303: a debris hit holes a tank (it leaks by the orifice law, the jet pushes and turns the craft; empty at flight end), a glancing one dents, cells lose a string, damage adds up to a loss',
    holed && leaks && rails && dry && dent && gas && string && dmg1 && dmg2,
    `1 cm at 7 km/s on the tank: hole ${(h?.hole * 1000).toFixed(1)} mm, ${rate.toFixed(2)} kg/s, ${lostKg.toFixed(0)} kg in 60 s, Δv ${(dv * 1000).toFixed(1)} mm/s, spin ${spin.toExponential(1)} rad/s; `
    + `gas ${g0.toFixed(2)} → ${g1.toFixed(2)} kg/s; cells ${Math.round(W0)} → ${Math.round(W1)} W · ${JSON.stringify({ holed, leaks, rails, dry, dent, gas, string, dmg1, dmg2 })}`);
}

// space-26. A docked composite's power counts its passengers (space session, QUEUE Q304; v1.126's limit): docked, the
// passengers' batteries join the vessel's store with their charge, their loads draw on it, their cells (seen through
// their attitude on the vessel) and RTGs fill it; undocked, the store is split by battery capacity.
{
  const D = new Function(src + 'return {newShip,physStep,contactStep,satRegister,undock,powCap,powLoad,powPeak,powSun,powerBudget,PROG,TELLUS,HOOK,DT,qrot,qmul,qaxis,KWH,get t(){return simT},set t(v){simT=v}};')();
  D.HOOK.msg = () => {}; const T = D.TELLUS, P = D.PROG; Object.assign(P, { day: 0, sats: [], satN: 0 }); D.t = 0;
  // the core docking scene: a battery on the vessel (full), a camera satellite with a battery, body cells and a wing
  const s = D.newShip(['port', 'pod', 'batt', 't1', 'kestrel']), r0 = T.R + 300e3; Object.assign(s, { landed: false, sas: false, throttle: 0, w: [0, 0, 0] });
  s.rec.launched = true; s.rec.day0 = 0; s.q = [0, 0, -Math.SQRT1_2, Math.SQRT1_2]; s.r = [r0, 0, 0]; s.v = [0, 0, -Math.sqrt(T.mu / r0)];
  const Y = D.qrot(s.q, [0, 1, 0]), k = D.newShip(['port', 'batt', 'cam', 'petrel']); k.landed = false; k.rec.launched = true; k.rec.day0 = 0;
  k.q = D.qmul(D.qaxis([0, 0, 1], Math.PI + 3 * Math.PI / 180), s.q); k.r = add(add(s.r, mul(Y, s.yTop + 0.3 + k.yTop)), [0, 0.04, 0]); k.v = s.v.slice(); D.satRegister(k, { day0: 0 });
  const q = P.sats[0]; q.shape.push({ k: 'bpanel', pos: [0, 0, 0], y0: 0, h: 0.8, i: 98, oi: 98 }, { k: 'wpanel', pos: [0, 0, 0], y0: 0, h: 0.6, i: 99, oi: 99, phi: 0 });
  q.vst.dep = [...(q.vst.dep || []), 99]; q.Ewh = 200; const cap0 = D.powCap(s), load0 = D.powLoad(s), peak0 = D.powPeak(s); s.E = cap0;
  s.v = add(s.v, mul(Y, 0.2)); for (let i = 0; i < 300 && !(s.att || []).length; i++) { D.physStep(s, D.DT); D.contactStep(s, D.DT); }
  const a = (s.att || [])[0], K = D.KWH;
  // docked: one store, the passenger's load and cells counted
  const cap1 = D.powCap(s), E1 = s.E, load1 = D.powLoad(s), peak1 = D.powPeak(s), b = D.powerBudget(s);
  const store = a && Math.abs(cap1 - cap0 - 1 * K) < 1 && Math.abs(E1 - cap0 - 200 * 3600) < 1;
  const draws = Math.abs(load1 - load0 - 10) < 1e-9 && Math.abs(peak1 - peak0 - (40 * 0.32 + 300 * 0.9)) < 1e-6 && b.use === load1;
  // the wing sees the sun through the passenger's attitude: edge-on along its arm, square across it
  const wEdge = a ? D.powSun(s, D.qrot(a.q, [1, 0, 0])) : NaN, wSquare = a ? D.powSun(s, D.qrot(a.q, [0, 1, 0])) : NaN;
  const turned = Math.abs(wEdge - 40 * 0.32) < 1e-6 && Math.abs(wSquare - (40 * 0.32 + 270)) < 1e-6;
  // undocked: split by capacity (1 kWh each side, so half each)
  const Et = s.E; D.undock(s, q.id); const split = Math.abs(s.E - Et / 2) < 1 && Math.abs(q.Ewh * 3600 - Et / 2) < 1 && D.powCap(s) === cap0;
  P.sats = []; D.t = 0;
  check('space Q304: docked, the passengers\' batteries, loads and cells count (cells through their attitude on the vessel); undocked, the store is split by capacity',
    store && draws && turned && split,
    `vessel ${(cap0 / K).toFixed(1)} kWh full + passenger 1 kWh at 0.2: ${(cap1 / K).toFixed(1)} kWh, ${(E1 / K).toFixed(2)} kWh stored; load ${load0} → ${load1} W; peak ${peak0.toFixed(0)} → ${peak1.toFixed(0)} W; `
    + `the wing edge-on ${wEdge.toFixed(0)} W, square ${wSquare.toFixed(0)} W; undocked ${(s.E / K).toFixed(2)} + ${(q.Ewh / 1000).toFixed(2)} kWh · ${JSON.stringify({ docked: !!a, store, draws, turned, split })}`);
}

// space-27. A damaged part does something (space session, QUEUE Q440; v1.210's "Not yet"): a damaged engine keeps 1−dmg of
// its thrust and flow (a burn takes longer by as much), and from 30 % its gimbal is stuck where it was; a reaction wheel
// keeps 1−dmg of its torque; a damaged crew cabin leaks its air, so the crew run out sooner.
{
  const D = new Function(src + 'return {newShip,fragStrike,physStep,nodeBurnTime,ctrlAuthority,geom,missionTick,partMass,PROG,TELLUS,HOOK,DT,CAT_E,CREW_AIR,get t(){return simT},set t(v){simT=v}};')();
  const msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.boom = () => {}; D.HOOK.rebuild = () => {}; D.HOOK.news = () => {};
  const T = D.TELLUS, orbit = s => { const r = T.R + 400e3; Object.assign(s, { body: T, landed: false, alive: true, r: [r, 0, 0], v: [0, 0, Math.sqrt(T.mu / r)], w: [0, 0, 0] }); return s; };
  const piece = (L, vr) => ({ L, m: 1000 * Math.PI / 6 * L ** 3, vr, dir: [0, 0, 1] });
  const aim = (s, p) => { const on = s.parts.filter(q => q.on), w = on.map(q => Math.cbrt(D.partMass(q)) ** 2), W = w.reduce((a, c) => a + c, 0), i = on.indexOf(p);
    const u = (w.slice(0, i).reduce((a, c) => a + c, 0) + w[i] / 2) / W; return () => u; };
  // the engine takes half its shattering energy: 50 % damage
  const ship = () => orbit(D.newShip(['t8', 'kestrel'])), s0 = ship(), s1 = ship(), e0 = s0.parts.find(p => p.d.kind === 'engine'), e1 = s1.parts.find(p => p.d.kind === 'engine');
  const Es = D.CAT_E * D.partMass(e1) * 1000, L = Math.cbrt(Es * 0.5 * 2 / (7000 * 7000) / (1000 * Math.PI / 6));
  e1.gv = [0.03, 0, 0]; D.fragStrike(s1, piece(L, 7000), aim(s1, e1)); const said = /50 % of its thrust left, its gimbal jammed/.test(msgs.at(-1));
  // thrust in a physics step, and the planned burn
  for (const s of [s0, s1]) { for (const g of s.segs) g.ignited = true; s.throttle = 1; s.sas = true; s.w = [0.05, 0, 0.02]; D.physStep(s, D.DT); }
  const thrust = Math.abs(s1.thrust / s0.thrust - 0.5) < 1e-3,   // the jammed nozzle tilts it a hair
  bt = D.nodeBurnTime(s1, 100) / D.nodeBurnTime(s0, 100), burn = Math.abs(bt - 2) < 0.02;
  // the gimbal: no authority from it, and it stays where the hit left it while the SAS steers
  for (let i = 0; i < 30; i++) D.physStep(s1, D.DT);
  const jam = D.ctrlAuthority(s1, [e1], 1) === s1.torque && D.ctrlAuthority(s0, [e0], 1) > s0.torque && e1.gv[0] === 0.03 && e1.gv[1] === 0 && e1.gv[2] === 0;
  // a pod's wheel at 40 % damage
  const p = D.newShip(['pod', 't1', 'kestrel']), pod = p.root; D.geom(p); const tq0 = p.torque; pod.dmg = 0.4; D.geom(p); const wheel = Math.abs(p.torque - 0.6 * tq0) < 1e-6;
  // the crew cabin at 50 %: air 6× as fast, so 10 days of air last a day and two-thirds
  const P = D.PROG; P.done = { ...(P.done || {}), maxqabort: 1 };
  const crew = dmg => { const c = orbit(D.newShip(['crew', 't1', 'kestrel'])); c.rec.launched = true; c.parts.find(q => q.d.crew).dmg = dmg; D.t = 0;
    for (let d = 0; d < 3; d++) { D.t += 86400 / 2; D.missionTick(c, 86400 / 2, false); D.t += 86400 / 2; D.missionTick(c, 86400 / 2, false); if (!c.rec.crewOK) return { day: d + 1, why: c.rec.crewWhy } } return { day: 0 } };
  const ok = crew(0), hit = crew(0.5), air = ok.day === 0 && hit.day === 2 && hit.why === 'ran out of air';
  D.t = 0;
  check('space Q440: a damaged engine loses thrust and flow (a burn takes longer) and from 30 % its gimbal jams; a wheel loses torque; a damaged cabin leaks its air',
    said && thrust && burn && jam && wheel && air,
    `engine at 50 %: thrust ${(s1.thrust / s0.thrust).toFixed(3)}×, burn time ${bt.toFixed(3)}×, gimbal ${JSON.stringify(e1.gv)}; pod wheel ${tq0} → ${p.torque} N·m; `
    + `crew air: whole ${ok.day ? 'out on day ' + ok.day : 'fine for 3 days'}, cabin at 50 % ${hit.day ? 'out on day ' + hit.day : 'fine'} · ${JSON.stringify({ said, thrust, burn, jam, wheel, air })}`);
}

// space-28. A TV satellite stays in the capital's sky until its tanks run dry (space, QUEUE Q517; MIDGAME § Satellites:
// running dry ends it). Held, a stationary orbit's tilt is let go, and Nyx's 30° orbit turns it ~3.5° a year: past ~25° the
// capital loses it for part of the day. The TV Satellite preset's payload (1,181 m/s left on station, vehicle-30) went grey
// on day ~2,430 with ~560 m/s still aboard; now it trims its tilt back toward the equator once it passes 20°, sized to its
// remaining propellant, and earns to ~day 3,650, when the tanks are dry.
{
  const D = new Function(src + 'return {newShip,stage,PRESETS,satRegister,advanceDays,elements,skDv,isTV,capital,rotY,absTh,TELLUS,PROG,HOOK,DAY_S,STAT_R};')();
  const news = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, saved = JSON.stringify(P); P.sats = []; P.day = 0;
  const s = D.newShip(D.PRESETS['TV Satellite']); for (let i = 0; i < 5; i++) D.stage(s);   // the payload alone, as released
  const c = D.capital(), u = D.rotY(c.u, D.absTh(0)), lon = Math.atan2(u[2], u[0]), a = D.STAT_R, vc = Math.sqrt(T.mu / a);
  Object.assign(s, { alive: true, landed: false, body: T, r: [a * Math.cos(lon), 0, a * Math.sin(lon)], v: [vc * Math.sin(lon), 0, -vc * Math.cos(lon)] });
  for (const p of s.parts) if (p.on && (p.d.wing || p.d.fold)) p.dep = true;
  D.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
  { const tk = q.shape.find(o => o.res && o.res.fuel > 0), f0 = tk.res.fuel; q.mass -= f0 * 1000; tk.res.fuel = 0; const m0 = q.mass; let lo = 0, hi = f0;   // 1,181 m/s aboard
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; tk.res.fuel = mid; q.mass = m0 + mid * 1000; if (D.skDv(q) < 1181) lo = mid; else hi = mid; } }
  const tiltOf = () => { const e = D.elements(q.r, q.v, T.mu); return Math.acos(Math.min(1, e.h[1] / e.hl)) * 180 / Math.PI; }, at = {};
  let first = null; for (let d = 10; d <= 3400; d += 10) { D.advanceDays(10); if (first == null && !D.isTV(q, P.day * D.DAY_S)) first = P.day; if (d % 800 === 0) at[d] = { dv: Math.round(D.skDv(q)), tilt: +tiltOf().toFixed(1) }; }
  const trims = news.filter(m => /trimmed its tilt/.test(m));
  check('a TV satellite (Q517): the TV Satellite payload held over the capital trims its tilt back toward the equator and earns past day 3,400, its tanks nearly spent (it went grey on day ~2,430 with ~560 m/s aboard)',
    first == null && trims.length >= 1 && D.skDv(q) < 150 && P.sats.includes(q),
    `first day without TV ${first ?? 'none by day 3,400'}; ${JSON.stringify(at)}; ${trims.join(' / ')}`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-29. A stationary slot keeps its longitude (space, QUEUE Q521) and a TV satellite is called one (Q522). Held, an orbit
// kept its size and shape but not its phase, so the TV Satellite preset as its autopilot leaves it (0.9995 d) walked 0.18° a
// day west and the capital lost it on day ~295. Now a held satellite within 1 % of the day is set to the day where it was
// settled (~0.25 m/s) and pays 2 m/s a year to stay there: still over the capital, and earning, at day 1,500 on the ~380 m/s
// the preset has left; it registers as "TV 1", not "Object 1".
{
  const D = new Function(src + 'return {newShip,stage,PRESETS,satRegister,advanceDays,elements,skDv,isTV,capital,rotY,absTh,satAt,TELLUS,PROG,HOOK,DAY_S};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, saved = JSON.stringify(P); P.sats = []; P.day = 0;
  const s = D.newShip(D.PRESETS['TV Satellite']); for (let i = 0; i < 5; i++) D.stage(s);
  const c = D.capital(), u = D.rotY(c.u, D.absTh(0)), lon = Math.atan2(u[2], u[0]), a = Math.cbrt(T.mu * (0.9995 * D.DAY_S / (2 * Math.PI)) ** 2), vc = Math.sqrt(T.mu / a);
  Object.assign(s, { alive: true, landed: false, body: T, r: [a * Math.cos(lon), 0, a * Math.sin(lon)], v: [vc * Math.sin(lon), 0, -vc * Math.cos(lon)] });
  for (const p of s.parts) if (p.on && (p.d.wing || p.d.fold)) p.dep = true;
  D.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
  { const tk = q.shape.find(o => o.res && o.res.fuel > 0), f0 = tk.res.fuel; q.mass -= f0 * 1000; tk.res.fuel = 0; const m0 = q.mass; let lo = 0, hi = f0;   // 380 m/s aboard
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; tk.res.fuel = mid; q.mass = m0 + mid * 1000; if (D.skDv(q) < 380) lo = mid; else hi = mid; } }
  const capL = Math.atan2(c.u[2], c.u[0]), off = () => { const t = P.day * D.DAY_S, pf = D.rotY(D.satAt(q, t)[0], -D.absTh(t)); return ((Math.atan2(pf[2], pf[0]) - capL) * 180 / Math.PI + 540) % 360 - 180; };
  let first = null; for (let d = 10; d <= 1500; d += 10) { D.advanceDays(10); if (first == null && !D.isTV(q, P.day * D.DAY_S)) first = P.day; }
  const per = D.elements(q.r, q.v, T.mu).period / D.DAY_S, o = off(), dv = D.skDv(q);
  check('a stationary slot keeps its longitude (Q521): the TV Satellite payload released at 0.9995 d is still over the capital and earning TV on day 1,500, its period held to the day; it is named "TV 1" (Q522)',
    first == null && Math.abs(o) < 2 && Math.abs(per - 1) < 1e-6 && dv > 0 && dv < 60 && q.name === 'TV 1',
    `first day without TV ${first ?? 'none by day 1,500'}; ${o.toFixed(2)}° from the capital's longitude; period ${per.toFixed(7)} d; ${dv.toFixed(0)} m/s left; "${q.name}"`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-30. "Holds its orbit N days" is honest for a TV satellite (space, QUEUE Q520). Its propellant pays the hold and the
// tilt trims (tvTrim), so the fuel over the hold rate alone overstated its life (the preset: 5,219 days read, ~3,610 flown).
// skLife now reads tvLife for a satellite on the air: a closed form from the tilt rate (the moons' torque, averaged once)
// and the trim's cost. Here the TV Satellite payload with 700 m/s aboard (one trim, from 20° to ~16°): the readout a day up
// is within 10 % of the first day the headless forward run loses TV (the old one was ~18 % long), and the builder's
// forecast for the preset at the stationary altitude gives the TV life, shorter than its plain hold.
{
  const D = new Function(src + 'return {newShip,stage,PRESETS,satRegister,advanceDays,elements,skDv,skLife,holdRate,tvLife,satLife,isTV,capital,rotY,absTh,TELLUS,PROG,HOOK,DAY_S,STAT_R};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, saved = JSON.stringify(P); P.sats = []; P.day = 0;
  const s = D.newShip(D.PRESETS['TV Satellite']); for (let i = 0; i < 5; i++) D.stage(s);
  const c = D.capital(), u = D.rotY(c.u, D.absTh(0)), lon = Math.atan2(u[2], u[0]), a = D.STAT_R, vc = Math.sqrt(T.mu / a);
  Object.assign(s, { alive: true, landed: false, body: T, r: [a * Math.cos(lon), 0, a * Math.sin(lon)], v: [vc * Math.sin(lon), 0, -vc * Math.cos(lon)] });
  for (const p of s.parts) if (p.on && (p.d.wing || p.d.fold)) p.dep = true;
  D.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
  { const tk = q.shape.find(o => o.res && o.res.fuel > 0), f0 = tk.res.fuel; q.mass -= f0 * 1000; tk.res.fuel = 0; const m0 = q.mass; let lo = 0, hi = f0;   // 700 m/s aboard
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; tk.res.fuel = mid; q.mass = m0 + mid * 1000; if (D.skDv(q) < 700) lo = mid; else hi = mid; } }
  D.advanceDays(1); const said = D.skLife(q) + P.day, plain = D.skDv(q) / D.holdRate(q) + P.day, on = !!q.tvOn;
  let first = null; for (let d = 10; d <= 3200 && first == null; d += 10) { D.advanceDays(10); if (!D.isTV(q, P.day * D.DAY_S)) first = P.day; }
  const alt = Math.round((D.STAT_R - T.R) / 1e3), L = D.satLife(D.PRESETS['TV Satellite'], alt);
  check('a TV satellite\'s life readout (Q520): the TV Satellite payload with 700 m/s says how long it stays on the capital\'s screens, trims included, within 10 % of a forward run; the builder forecasts its TV life, shorter than the plain hold',
    on && first != null && Math.abs(said / first - 1) < 0.1 && plain / first - 1 > 0.1 && L.tv > 0 && L.tv < L.days && Math.abs(L.tv - D.tvLife(L.spare, L.rate, 0)) < 1,
    `readout ${Math.round(said)} d (fuel ÷ hold rate alone: ${Math.round(plain)}); TV lost day ${first ?? 'none by 3,200'}; builder at ${alt} km: ${Math.round(L.spare)} m/s spare, TV ${Math.round(L.tv)} d vs hold ${Math.round(L.days)} d`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-31. An antenna satellite round Tellus outside a stationary slot is a "Navsat" (space, QUEUE Q523): it counts toward
// navigation (navCover), and it registered as "Object N". Its routine reads "Navsats at …"; a TV and a relay keep their names.
{
  const D = new Function(src + 'return {newShip,stage,PRESETS,satRegister,satKind,makeRoute,procKey,TELLUS,PROG,HOOK,STAT_R};')();
  D.HOOK.news = () => {}; D.HOOK.msg = () => {}; D.HOOK.save = () => {};
  const P = D.PROG, T = D.TELLUS, saved = JSON.stringify(P); P.sats = []; P.day = 0; P.routes = [];
  const s = D.newShip(D.PRESETS['TV Satellite']); for (let i = 0; i < 5; i++) D.stage(s);
  const a = T.R + 1000e3, vc = Math.sqrt(T.mu / a);
  Object.assign(s, { alive: true, landed: false, body: T, r: [a, 0, 0], v: [0, vc * Math.sin(1.4), -vc * Math.cos(1.4)] });
  D.satRegister(s, { day0: 0 }); const q = P.sats.at(-1);
  P.procs = { [D.procKey(q.stack)]: { kind: 'orbit' } }; const mk = D.makeRoute(q, 2);
  const tv = D.satKind({ ant: 1, r: [D.STAT_R, 0, 0], v: [0, 0, -Math.sqrt(T.mu / D.STAT_R)] }), relay = D.satKind({ ant: 1, bodyName: 'Selene' });
  check('an antenna satellite in low Tellus orbit is a Navsat (Q523): "Navsat 1", its routine "Navsats at 1000 km, 80°"; TV and Relay unchanged',
    q.name === 'Navsat 1' && mk.ok && mk.route.name === 'Navsats at 1000 km, 80°' && tv === 'TV' && relay === 'Relay',
    `"${q.name}"; route ${mk.ok ? '"' + mk.route.name + '"' : mk.why}; stationary "${tv}", round Selene "${relay}"`);
  for (const k of Object.keys(P)) delete P[k]; Object.assign(P, JSON.parse(saved));
}

// space-32. A moon orbit on the map is one revolution, not two months of them (space, QUEUE Q487; PLAYTEST #127). numLeg
// integrates a bound orbit round a moon for two of the moon's own orbits (to find a decay, a stripping, an encounter) but keeps
// the path for one of the craft's revolutions; an ending within three revolutions is drawn through, a later one as the first
// revolution and the last one before it, with a break (pt.gap). Escapes and encounters are found as before.
{
  const { SELENE: Sl, NYX: Nx, TELLUS: T, predictFrom, elements } = api;
  const circ = (B, alt, vf = 1) => ({ b: B, r: [B.R + alt, 0, 0], v: [0, 0, Math.sqrt(B.mu / (B.R + alt)) * vf], t: 0 });
  const span = L => { const P = L.path, g = L.gap; return g ? (P[g - 1][1] - P[0][1]) + (P.at(-1)[1] - P[g][1]) : P.at(-1)[1] - P[0][1]; };
  const legs = p => p.map(x => x.b.name + (x.path ? '~' : '') + (x.endKind ? '→' + x.endKind : '')).join(' ');
  const lo = predictFrom(circ(Sl, 30e3)), L = lo[0], per = elements(L.r, L.v, Sl.mu).period, ny = predictFrom(circ(Nx, 50e3))[0], perN = elements(ny.r, ny.v, Nx.mu).period;
  check('a low Selene orbit on the map is one revolution (Q487): the 30 km orbit\'s path covers one period, 100–600 points, nothing after; Nyx\'s 50 km orbit too',
    lo.length === 1 && !L.endKind && span(L) >= 0.9 * per && span(L) <= 1.1 * per && L.path.length >= 100 && L.path.length <= 600 && L.tEnd <= L.t + 1.1 * per
      && !ny.endKind && span(ny) >= 0.9 * perN && span(ny) <= 1.1 * perN && ny.path.length <= 600,
    `Selene: ${(span(L) / per).toFixed(2)} periods (${(span(L) / 86400).toFixed(2)} d), ${L.path.length} points; Nyx: ${(span(ny) / perN).toFixed(2)} periods, ${ny.path.length} points`);
  // escape from Selene: a 30 km orbit given 45 % more than circular speed leaves the SOI on to Tellus
  const es = predictFrom(circ(Sl, 30e3, 1.45));
  check('a Selene escape is still predicted (Q487): the leg ends at the SOI and a Tellus leg follows', es[0].endKind === 'esc' && es[1] && es[1].b === T && es[0].path.at(-1)[0] === es[0].end,
    `${legs(es)}; escape in ${(es[0].endT / 3600).toFixed(1)} h`);
  // decaying: a 3,000 × 20 km equatorial orbit Tellus's tide brings down after ~14 revolutions; a 4,500 × 5 km one after ~2.7
  const ell = (apA, peA, ang) => { const ra = Sl.R + apA, rp = Sl.R + peA, a = (ra + rp) / 2, va = Math.sqrt(Sl.mu * (2 / ra - 1 / a));
    return { b: Sl, r: [ra * Math.cos(ang), 0, ra * Math.sin(ang)], v: [-va * Math.sin(ang), 0, va * Math.cos(ang)], t: 0 }; };
  const far = predictFrom(ell(3000e3, 20e3, 0))[0], pf = elements(far.r, far.v, Sl.mu).period, near = predictFrom(ell(4500e3, 5e3, 3))[0], pn = elements(near.r, near.v, Sl.mu).period;
  check('a decaying Selene orbit still reaches its impact (Q487): many revolutions on, the first and the last are drawn with a break and the line ends at the impact; within three, drawn through',
    far.endKind === 'impact' && far.endT > 10 * pf && far.gap > 0 && span(far) <= 2.1 * pf && far.path.at(-1)[0] === far.end && far.tDrawn <= 1.12 * pf
      && near.endKind === 'impact' && near.endT > 2 * pn && near.endT < 3 * pn && !near.gap && near.path.at(-1)[0] === near.end,
    `far: impact after ${(far.endT / pf).toFixed(1)} revolutions, ${far.path.length} points, ${(span(far) / pf).toFixed(2)} periods drawn, break at ${far.gap}; near: impact after ${(near.endT / pn).toFixed(1)}, ${near.path.length} points, ${near.gap ? 'broken' : 'unbroken'}`);
  // Tellus → Selene: a Hohmann-like transfer from 110 km finds the encounter, and the Selene leg after it
  const muT = T.mu, r0 = T.R + 110e3, at = (r0 + Sl.orb.a) / 2, tof = Math.PI * Math.sqrt(at ** 3 / muT), f0 = Sl.n * tof + Sl.orb.M0, ph = Math.atan2(Math.sin(f0), Math.cos(f0)) + Math.PI - 0.06;
  const vp = Math.sqrt(muT * (2 / r0 - 2 / (r0 + Sl.orb.a))); let tr = null;
  for (let k = 0; k < 40 && !tr; k++) { const q = ph - 0.01 * k, p = predictFrom({ b: T, r: [r0 * Math.cos(q), 0, -r0 * Math.sin(q)], v: [-vp * Math.sin(q), 30, -vp * Math.cos(q)], t: 0 });
    if (p[0].endKind === 'enc' && p[1] && p[1].b === Sl) tr = p; }
  check('a Tellus → Selene transfer still finds the encounter (Q487), and the Selene leg after it', !!tr && !!tr[1].path && tr[1].path.length > 2,
    tr ? `${legs(tr)}; encounter in ${(tr[0].endT / 86400).toFixed(2)} d, pass ${((tr[1].minR - Sl.R) / 1e3).toFixed(0)} km up` : 'no encounter found');
}

// space-33. EVA E0a: astronauts on foot (space, QUEUE Q531; EVA.md § 3, § 6a; notes/space.md § "Plan: EVA E0"). The
// lab's headless twin: the same walker on the same course. Walk the 50 m straight at three gravities; lope when hurried;
// climb the 20° ridge and try the 30° one (μ 0.6 is a 31° friction angle); no invisible walls; E0b's rough ground (the
// rubble lane, a boulder, the crater, loose vs firm banks); jump; a drop that is a fall at Tellus and not at Selene;
// nothing to push against at 0 g.
{
  const { EVA } = api, B = n => api.BODIES.find(b => b.name === n), gOf = b => b.mu / b.R ** 2;
  const run = (g, R, st, inp, secs, stop) => { const W = EVA.world(g, R), A = EVA.new(W, st.x, st.z, st.psi); Object.assign(A.in, inp); let t = 0, air = 0;
    while (t < secs && !(stop && stop(A))) { EVA.step(A); t += EVA.DT; if (A.st === 'air') air += EVA.DT; } return { A, t, air }; };
  const S = EVA.stations, straight = S[0], ridge = a => S.find(s => s.k === 'slope' + a), past50 = A => A.p[2] >= 50;
  const walks = ['Tellus', 'Selene', 'Nyx'].map(n => ({ n, ...run(gOf(B(n)), B(n).R, straight, { fwd: 1 }, 400, past50) }));
  check('EVA: the 50 m straight walked at Tellus, Selene and Nyx without a fall, slower as gravity falls (the step\'s period goes as √(L/g))',
    walks.every(w => past50(w.A) && w.A.rec.falls === 0) && walks[0].t < walks[1].t && walks[1].t < walks[2].t,
    walks.map(w => `${w.n} ${w.t.toFixed(0)} s (${(50 / w.t).toFixed(2)} m/s, ${w.A.rec.steps} steps)`).join('; '));
  const sel = gOf(B('Selene')), hT = run(9.81, B('Tellus').R, straight, { fwd: 1, hurry: true }, 400, past50), hS = run(sel, B('Selene').R, straight, { fwd: 1, hurry: true }, 400, past50);
  check('EVA: hurried, it lopes (Froude past 0.5): off the ground part of each stride, about half the time on Selene; faster than walking',
    hT.A.rec.falls === 0 && hS.A.rec.falls === 0 && hT.air / hT.t > .1 && hS.air / hS.t > .35 && hT.t < walks[0].t && hS.t < walks[1].t,
    `Tellus ${(50 / hT.t).toFixed(2)} m/s, ${(100 * hT.air / hT.t).toFixed(0)} % in the air; Selene ${(50 / hS.t).toFixed(2)} m/s, ${(100 * hS.air / hS.t).toFixed(0)} % in the air`);
  // Shift out of a walk: quick steps with no flight until near the hurried pace (a walk's long step, then a lope's long
  // flights, made it sluggish: 1.1 s at Tellus, 3.4 s on Selene to 90 %)
  const spurt = g => { const W = EVA.world(g, null), A = EVA.new(W, straight.x, straight.z, straight.psi); A.in.fwd = 1; for (let t = 0; t < 4; t += EVA.DT) EVA.step(A);
    A.in.hurry = true; const vr = EVA.runV(EVA.TUNE, g); let t = 0; while (t < 6 && Math.hypot(A.v[0], A.v[2]) < .9 * vr) { EVA.step(A); t += EVA.DT; } return { t, falls: A.rec.falls }; };
  const spT = spurt(9.81), spS = spurt(sel);
  check('EVA: Shift out of a walk gets to 90 % of the hurried pace quickly (under 0.9 s at Tellus, 2.5 s on Selene, where the grip limits it), without a fall',
    spT.t < .9 && spS.t < 2.5 && spT.falls + spS.falls === 0, `Tellus ${spT.t.toFixed(2)} s, Selene ${spS.t.toFixed(2)} s`);
  const r20 = [9.81, sel].map(g => run(g, null, ridge(20), { fwd: 1 }, 300, A => A.p[2] >= 40)), r30 = run(sel, null, ridge(30), { fwd: 1 }, 60);
  let slid = 0; const slideRun = run(sel, null, ridge(30), { fwd: 1 }, 60, A => { if (A.tel.slide) slid += EVA.DT; return false; });
  check('EVA: the 20° ridge is walked over without a fall (slowing on the slope); the 30° one, at the friction angle, is still tried, not refused: on Selene it gets up it slowly, slipping or on hands and feet (the E0b scramble)',
    r20.every(r => r.A.p[2] >= 40 && r.A.rec.falls === 0) && r30.A.rec.falls === 0 && r30.A.p[2] > 9 && slid + r30.A.rec.scram > 5,
    `20°: Tellus ${r20[0].t.toFixed(0)} s, Selene ${r20[1].t.toFixed(0)} s; 30° on Selene: z ${r30.A.p[2].toFixed(1)} m after 60 s, ${slid.toFixed(0)} s of it slipping, ${r30.A.rec.scram.toFixed(0)} s scrambling`);
  // no invisible walls (Caio 2026-11-06): straight across all four ridges sideways, over their 45° sides; knee-high banks
  // are stepped onto (a foothold), the big faces slid down; on Selene off the side of a ridge top on its feet
  const across = [9.81, sel].map(g => run(g, null, { x: 8, z: 8, psi: Math.PI / 2 }, { fwd: 1 }, 200, A => A.p[0] > 50));
  const off = run(sel, null, { x: 16, z: 25, psi: 0 }, { side: 1 }, 40, A => A.p[0] < 11.5 && A.st === 'stand' && A.p[1] < 1.05);
  check('EVA: no invisible walls: walked sideways across all four ridges (up and down their 45° sides) at Tellus and Selene; on Selene, sidestepped off a ridge top, sliding down the 45° side on its feet',
    across.every(r => r.A.p[0] > 50 && r.A.rec.falls <= 1) && across[1].A.rec.falls === 0 && off.A.p[0] < 11.5 && off.A.rec.falls === 0,
    `across: Tellus ${across[0].t.toFixed(0)} s (${across[0].A.rec.falls} fall), Selene ${across[1].t.toFixed(0)} s; off the side: ${off.t.toFixed(0)} s`);
  // E0b, rough ground (Caio 2026-11-06: "being able to navigate uneven terrain is important in this game"). The rubble
  // lane walked straight north: hummocks at about the flat pace, stones without leaving the ground, boulders gone round
  // (a wall slid along) or stepped onto where a foothold is; the crater in and out; the same 15° bank firm and loose
  const st = k => S.find(s => s.k === k);
  const lane = [9.81, sel].map(g => { let z12 = 0, z26 = 0, air26 = 0, footTop = 0, walled = false;
    const r = run(g, null, st('rough'), { fwd: 1 }, 240, A => { if (!z12 && A.p[2] > 12) z12 = A.t; if (!z26 && A.p[2] > 26) z26 = A.t; if (!z26 && A.st === 'air') air26 += EVA.DT;
      footTop = Math.max(footTop, A.f[1]); if (/wall/.test(A.tel.why)) walled = true; return A.p[2] > 44; });
    return { ...r, z12, z26, air26, footTop, walled }; });
  const flatV = [walks[0], walks[1]].map(w => 50 / w.t);
  check('EVA: the rubble lane walked straight at Tellus and Selene without a fall: the hummocks near the flat pace, the stones without leaving the ground; in the boulders never up on one (a foot no higher than a step), through them or stopped at one (a wall: the player steers round)',
    lane.every((r, i) => r.A.rec.falls === 0 && r.z26 > 0 && 13 / r.z12 > .75 * flatV[i] && r.air26 < .5 && r.footTop < .6 && (r.A.p[2] > 44 || r.walled)),
    lane.map((r, i) => `${i ? 'Selene' : 'Tellus'}: hummocks ${(13 / r.z12).toFixed(2)} m/s (flat ${flatV[i].toFixed(2)}), stones done at ${r.z26.toFixed(0)} s, ${r.air26.toFixed(1)} s in the air; boulders ${r.A.p[2] > 44 ? `through at ${r.t.toFixed(0)} s` : `stopped at z ${r.A.p[2].toFixed(1)}`}, highest foot ${r.footTop.toFixed(2)} m; ${r.A.rec.falls} falls`).join('; '));
  // a boulder well over a step is a wall, not a ladder: walked into head-on, no foot ever goes up it
  const clear = k => { for (let d = k.r + .3; d < k.r + 2.5; d += .1) for (const l of [-.5, 0, .5]) if (EVA.courseH(k.x + l, k.z - d) > .15) return false; return true; };
  const big = EVA.rocks.filter(k => k.H > .9 && clear(k)).sort((a, b) => b.H - a.H)[0];
  let footTop = 0, walled = false;
  const into = run(9.81, null, { x: big.x, z: big.z - big.r - 2, psi: 0 }, { fwd: 1 }, 15, A => { footTop = Math.max(footTop, A.f[1]); if (/wall/.test(A.tel.why)) walled = true; return false; });
  check('EVA: a boulder over a step high (the biggest with a clear approach) is a wall, not a ladder: walked into head-on, it stops or slides round; no foot goes up its face',
    walled && footTop < big.H * .5 && into.A.rec.falls === 0, `boulder ${big.H.toFixed(2)} m high: highest foot ${footTop.toFixed(2)} m; wall ${walled}; ${into.A.rec.falls} falls`);
  const crater = [9.81, sel].map(g => run(g, null, st('crater'), { fwd: 1 }, 200, A => A.p[2] > 24));
  const bank = k => [9.81, sel].map(g => { let sl = 0; const r = run(g, null, st(k), { fwd: 1 }, 240, A => { if (A.tel.slip) sl += EVA.DT; return A.p[2] > 58; }); return { ...r, sl }; });
  const firm = bank('firm'), loose = bank('loose');
  check('EVA: the crater (30° inside at its rim) walked into and out of straight at Tellus and Selene without a fall; the 15° bank walked over without a slip on firm ground, slipping and slower on loose soil (half the grip)',
    crater.every(r => r.A.p[2] > 24 && r.A.rec.falls === 0) && firm.every(r => r.A.p[2] > 58 && r.sl < .5 && r.A.rec.falls === 0)
      && loose.every((r, i) => r.A.p[2] > 58 && r.sl > 5 && r.t > 1.3 * firm[i].t),
    `crater: Tellus ${crater[0].t.toFixed(0)} s, Selene ${crater[1].t.toFixed(0)} s; bank firm ${firm.map(r => r.t.toFixed(0)).join('/')} s, loose ${loose.map(r => `${r.t.toFixed(0)} s (${r.sl.toFixed(0)} s slipping)`).join(' / ')}`);
  const jump = (g, R) => { const r = run(g, R, straight, { jump: true }, 120, A => A.st === 'stand' && A.rec.airT > 0); return r.A; };
  const jT = jump(9.81, B('Tellus').R), jS = jump(sel, B('Selene').R), small = run(.005, 500, straight, { jump: true }, 30);
  check('EVA: a jump is the leg\'s push over a crouch: a few cm in a suit at Tellus, over 1.5 m on Selene, faster than escape on a 500 m rock',
    jT.rec.top < .15 && jS.rec.top > 1.5 && small.A.rec.escaped && small.A.st === 'air',
    `Tellus ${jT.rec.top.toFixed(2)} m, Selene ${jS.rec.top.toFixed(2)} m; 500 m rock at 0.005 m/s²: ${EVA.jumpV(EVA.TUNE, .005).toFixed(2)} m/s vs escape ${EVA.escV({ g: .005, R: 500 }).toFixed(2)}`);
  const drop = g => { const W = EVA.world(g, null), A = EVA.new(W, 0, 10, 0); A.st = 'air'; A.p[1] += 3; let t = 0, down = 0;
    while (t < 30) { EVA.step(A); t += EVA.DT; if (A.st === 'down') down += EVA.DT; } return { A, down }; };
  const dT = drop(9.81), dS = drop(sel);
  check('EVA: a 3 m drop is a fall at Tellus (7.7 m/s) and gets up again; at Selene (3.1 m/s) it lands on its feet',
    dT.A.rec.falls === 1 && dT.down > 1 && dT.A.st === 'stand' && dS.A.rec.falls === 0 && dS.A.st === 'stand', `Tellus: down ${dT.down.toFixed(1)} s`);
  // Caio's first feel pass (2026-11-06): turning was mirrored, a stop out of a lope on Selene fell
  const tr = run(9.81, null, straight, { turn: 1 }, 1);
  check('EVA: D (turn +1) turns right: facing +z, the heading swings toward −x, which is on the right in a right-handed frame with y up',
    EVA.fw(tr.A.psi)[0] < -.5 && EVA.rt(0)[0] === -1, `heading after 1 s: (${EVA.fw(tr.A.psi).map(x => x.toFixed(2)).join(', ')})`);
  let stopF = 0, turnF = 0;
  for (const g of [9.81, sel, .4]) for (let k = 0; k < 10; k++) {
    const W = EVA.world(g, null), A = EVA.new(W, 0, -2, 0), B = EVA.new(W, 0, -2, 0), T0 = 4 + k * .37; Object.assign(A.in, { fwd: 1, hurry: true }); Object.assign(B.in, { fwd: 1, hurry: true });
    for (let t = 0; t < T0 + 10; t += EVA.DT) { if (t > T0) Object.assign(A.in, { fwd: 0, hurry: false }); B.in.turn = t > T0 ? 1 : 0; EVA.step(A); EVA.step(B); }
    stopF += A.rec.falls; turnF += B.rec.falls; }
  check('EVA: letting go out of a lope, or turning hard while loping, never falls (30 tries each at Tellus, Selene, Nyx): it slows into turns, keeps loping until it has slowed to a walk, and steps no farther than the grip leaves room for the ankle',
    stopF === 0 && turnF === 0, `falls: stopping ${stopF}, turning ${turnF}`);
  const kn = run(sel, null, straight, {}, 1); EVA.knock(kn.A); let tt = 0, topT = 0, ph = '';
  while (kn.A.st === 'down' && tt < 60) { EVA.step(kn.A); tt += EVA.DT; if (kn.A.dn && kn.A.dn.ph === 'topple') topT = tt; ph = kn.A.dn ? kn.A.dn.ph : ph; }
  check('EVA: a fall topples, lies and gets up on its own (knocked over on Selene: the topple takes over a second, getting up a few)', kn.A.st === 'stand' && topT > 1 && tt < 30,
    `topple ${topT.toFixed(1)} s, up after ${tt.toFixed(1)} s`);
  const z = run(0, null, straight, { fwd: 1 }, 5);
  check('EVA: at 0 g there is nothing to push against: the keys do nothing, it floats where it was (rails and tethers come with E0c)',
    z.A.st === 'float' && len(z.A.v) < 1e-9 && Math.abs(z.A.p[2] - straight.z) < 1e-9, z.A.tel.why);
}

// space-34. A wait cut mid-transfer keeps its encounter (space, QUEUE Q530): a cruise moved between events with a fixed
// 600 s RK4 drifted ~15,000 km in a day off a 300 km perigee, so a Selene transfer carried in 1-day waits never arrived
// (0 of 8 aims; one long wait: 8 of 8). cruiseStep now coasts with the predictor's own stepper (coastTo).
{
  const mk = () => new Function(src + 'return {newShip,PRESETS,satRegister,advanceDays,predictFrom,TELLUS,SELENE,PROG,HOOK,DAY_S,set ORB_T0(v){ORB_T0=v}};')();
  const D = mk(); D.ORB_T0 = 0; const T = D.TELLUS, Sl = D.SELENE, r0 = T.R + 300e3, vT = Math.sqrt(T.mu * (2 / r0 - 2 / (r0 + Sl.a))) * 1.002;
  let tr = null; for (let k = 0; k < 360 && !tr; k++) { const a = k * Math.PI / 180, r = [r0 * Math.cos(a), 0, r0 * Math.sin(a)], v = [vT * Math.sin(a), 0, -vT * Math.cos(a)], L = D.predictFrom({ b: T, r, v, t: 0 });
    if (L[0].endKind === 'enc' && L[1] && L[1].b === Sl) tr = { r, v, tA: L[0].endT }; }
  const run = piece => { const E = mk(); E.ORB_T0 = 0; const news = []; E.HOOK.news = m => news.push(m); E.HOOK.msg = () => {}; E.HOOK.save = () => {};
    const P = E.PROG; P.sats = []; P.day = 0; const s = E.newShip(E.PRESETS.Probe); Object.assign(s, { alive: true, landed: false, body: E.TELLUS, r: tr.r, v: tr.v }); E.satRegister(s, { day0: 0 });
    const q = P.sats.at(-1), end = Math.ceil(tr.tA / E.DAY_S) + 0.01; while (P.day < end - 1e-9) E.advanceDays(Math.min(piece, end - P.day));
    return { in: news.some(m => /entered Selene/.test(m)), day: q && q.epoch / E.DAY_S }; };
  const one = tr && run(1e9), days = tr && run(1);
  check('in flight: a Selene transfer carried in 1-day waits enters Selene’s sphere as one long wait does (the cruise coasts with the predictor’s stepper)',
    !!tr && one.in && days.in, tr ? `arrival predicted day ${(tr.tA / D.DAY_S).toFixed(2)}; one wait: ${one.in ? 'entered' : 'missed'}; 1-day waits: ${days.in ? 'entered' : 'missed'}` : 'no aim found');
}

// space-35. The builder's power line says what v1.108 will do between flights (QUEUE Q212): satPowFuture (sim/power.js)
// gives, from a powerBudget, the days on the battery and the share of the time it works after; checked against the
// registry itself (satPowTick from a full battery, 0.05-day steps): a cell-less design goes flat on the day it says and
// then goes quiet; one short on cells works in sunlight only, at satDuty's share; one whose battery can't cross a shadow
// never runs flat but loses the rest of each shadow; the v1.105 Probe gets no line (power-positive). Own instance.
{
  const D = new Function(src + 'return {newShip,PRESETS,powerBudget,satPowFuture,satDuty,satPowTick,PROG,HOOK,DAY_S};')();
  D.HOOK.news = () => {}; const P = D.PROG;
  const bud = (avg, use, peak, cap, need, ecl = 0.38) => ({ avg, use, peak, rtg: 0, battWh: cap, needWh: need, ecl });
  const reg = b => { const q = { pw: { avg: b.avg, use: b.use, ecl: b.ecl, cap: b.battWh, need: b.needWh, peak: b.peak, rtg: b.rtg }, Ewh: b.battWh }; P.sats = [q];
    let d = 0; while (D.satDuty(q) >= 1 && d < 400) { D.satPowTick(0.05); d += 0.05; } return { d, duty: D.satDuty(q) }; };
  const cases = { noCells: bud(0, 15, 0, 500, 3), short: bud(9, 15, 14.5, 500, 3), night: bud(30, 15, 48, 2, 6) };
  const res = Object.fromEntries(Object.entries(cases).map(([k, b]) => [k, { F: D.satPowFuture(b), R: reg(b) }]));
  const n = res.noCells, s = res.short, t = res.night, probe = D.satPowFuture(D.powerBudget(D.newShip(D.PRESETS.Probe)));
  check('space-35: the builder\'s satellite power forecast matches the registry: a cell-less design goes flat on the day it says then quiet; short on cells, sunlight only at satDuty\'s share; a battery too small for the shadow never runs flat but loses the rest of it; the Probe never runs down',
    Math.abs(n.F.days - n.R.d) < 0.06 && n.F.duty === 0 && n.R.duty === 0 && Math.abs(s.F.days - s.R.d) < 0.06 && Math.abs(s.F.duty - s.R.duty) < 1e-12 && s.F.duty > 0 && s.F.duty < 1
      && t.F.days === Infinity && t.R.d === 0 && Math.abs(t.F.duty - t.R.duty) < 1e-12 && t.F.duty < 1 && probe.days === Infinity && probe.duty === 1,
    Object.entries(res).map(([k, v]) => `${k}: says ${v.F.days.toFixed(2)} d then ${(v.F.duty * 100).toFixed(0)} %, registry ${v.R.d.toFixed(2)} d then ${(v.R.duty * 100).toFixed(0)} %`).join('; ') + `; Probe ${probe.days} d`);
}

// space-36. Flights from orbit, Revert and a reload (QUEUE R29 + R29b, DECISIONS D45; REVIEW-2026-11-11 § 6). Fly a satellite
// of ours from the Fleet, then: Revert goes back to the moment control was taken (the same craft, in orbit), not to the pad
// with the design table's craft (which Space then launched with none of the launch checks), and never throws, even with the
// table empty; a reload mid-flight on Normal puts the satellite back in the registry as it was when control was taken
// (it had been deleted from the save); on Hard (commitment) the craft is lost, with a line in the news. In review 2's
// headless page (apphost.mjs since R34; the repros were review/2026-11-11/app/t2_flyrevert.cjs and t4_newprog_reload.cjs).
{
  const { boot } = await import(new URL('./apphost.mjs', import.meta.url));   // (R34: was review 2's harness.cjs)
  const mk = H => x => { try { return H.run(x); } catch (e) { return 'THROW ' + e.message; } };
  const KEY = 'launchpad-program-tester';
  // a satellite of ours (a tester start made an ordinary flight, as the repros do), then Program › Fleet › Fly
  const fly = level => { const H = boot({ search: '?tester' }), r = mk(H); r('ttlFound()'); r("go('assembly')"); r(`PROG.lvl=${JSON.stringify(level)}`);
    r("testStart({body:'Tellus',where:'orbit',alt:300e3,inc:0,lat:0,lon:180,drop:'auto',target:'dummy',behind:3000})"); H.frame(10);
    r("S.rec.tester=null;REVERT0=null;go('debrief');go('program')"); r('HOOK.save()');
    const id = r('PROG.sats[0].id'); H.click({ fly: String(id) }); H.frame(20);
    return { H, r, id, name: r('S.name'), flying: r('screenNow()') === 'flight' && r('S.rec.fromOrbit') === true,
      savedOut: !JSON.parse(H.store.get(KEY)).sats.some(q => q.id === id) && JSON.parse(H.store.get(KEY)).flyHeld?.q?.id === id }; };
  const reload = F => { F.atTake = JSON.stringify(JSON.parse(F.H.store.get(KEY)).flyHeld?.q); const H = boot({ search: '?tester', storage: Object.fromEntries(F.H.store) }), r = mk(H); H.timers();
    return { r, errs: H.errs.length, sats: JSON.parse(r('JSON.stringify(PROG.sats)')), held: r('PROG.flyHeld'), news: JSON.parse(r('JSON.stringify(NEWS.map(n=>n.t))')) }; };
  // Normal: Revert, then Revert again with the table empty; then a reload mid-flight
  const N = fly('normal'), alt = r => +N.r('((len(S.r)-S.body.R)/1e3).toFixed(1)');
  N.r('revertFlight()'); N.H.frame(10);
  const rv = { name: N.r('S.name'), km: alt(), landed: N.r('S.landed'), screen: N.r('screenNow()'), sats: N.r('PROG.sats.length'), held: N.r('PROG.flyHeld&&PROG.flyHeld.q.id') };
  N.r("stackDef={root:null}"); const thr = N.r("revertFlight();'ok'"); N.H.frame(5); const rv2 = { ok: thr === 'ok', name: N.r('S.name'), km: alt(), errs: N.H.errs.length };
  const NR = reload(N), back = NR.sats.find(q => q.id === N.id);
  // Hard: no Revert; a reload mid-flight loses the craft, said in the news
  const Hd = fly('hard'), hardRevert = Hd.r('revertOK()'), HR = reload(Hd), lost = !HR.sats.some(q => q.id === Hd.id), said = HR.news.some(t => /is lost/.test(t) && t.includes(Hd.name));
  const revertOK = N.flying && N.savedOut && rv.name === N.name && rv.km > 250 && rv.landed === false && rv.screen === 'flight' && rv.sats === 0 && rv.held === N.id;
  const emptyOK = rv2.ok && rv2.name === N.name && rv2.km > 250 && !rv2.errs;
  const normalOK = !NR.errs && !!back && JSON.stringify(back) === N.atTake && !NR.held;
  const hardOK = Hd.flying && Hd.savedOut && hardRevert === false && !HR.errs && lost && said && !HR.held;
  check('space-36: a flight from orbit: Revert goes back to when control was taken (in orbit, never the pad), even with the table empty; a reload mid-flight puts the satellite back on Normal and loses it on Hard, with a line in the news (R29, R29b)',
    revertOK && emptyOK && normalOK && hardOK,
    `Normal: flying ${N.name} (${N.flying}, out of the save ${N.savedOut}); Revert → ${rv.name} at ${rv.km} km, landed ${rv.landed}, on ${rv.screen}; with the table empty → ${rv2.ok ? rv2.name + ' at ' + rv2.km + ' km' : rv2.ok} · ` +
    `reload: ${back ? 'back in the registry' + (JSON.stringify(back) === N.atTake ? ' as it was when control was taken' : ' CHANGED') : 'GONE'} · Hard: revert ${hardRevert}; reload: ${lost ? 'lost' : 'kept'}, news "${HR.news.find(t => /is lost/.test(t)) || '-'}"`);
}

// space-37. A station is called a station (space, QUEUE Q631, PLAYTEST #175). satKind had no kind for a habitat, so
// every station fell through to "Object N". Now a habitat or a lab (aboard or docked) makes a Station ahead of the other
// kinds, and two or more docking ports with nothing else to name it by make one at the fallback. The save step 2 → 3
// (stationRename) renames an old save's "Object N" station to "Station N" and leaves other names. The station chapter
// start (starts/station.js) has "Station 1" and a pilot trained to dock (the crew capsule's type, rendezvous, docking).
{
  const D = new Function(src + 'return {satKind,stationRename,pilotModes,PROG};')();
  const sh = (...ks) => ks.map((k, i) => ({ k, pos: [0, 0, 0], y0: i, h: 1, i }));
  const hab = D.satKind({ shape: sh('core', 'hab', 'port') }), habAnt = D.satKind({ ant: 1, shape: sh('core', 'hab', 'ant') }),
    lab = D.satKind({ shape: sh('core'), attached: [{ e: { shape: sh('lab') } }] }), ports = D.satKind({ shape: sh('core', 'port', 'rport') }),
    portsAnt = D.satKind({ ant: 1, shape: sh('core', 'port', 'rport') }), plain = D.satKind({ shape: sh('core', 'port') }), junk = D.satKind({ junk: 1, shape: sh('hab') });
  const j = D.stationRename({ sats: [{ name: 'Station 1', shape: sh('hab') }, { name: 'Beeper 1', shape: sh('core') }, { name: 'Object 1', shape: sh('core', 'hab', 'port', 'rport') }, { name: 'Object 2', shape: sh('core') }] });
  const w = {}; new Function('window', readFileSync(new URL('./starts/station.js', import.meta.url), 'utf8'))(w); const S = w.CHAPTER_SAVES.station.save;
  const reg = (S.sats || []).filter(q => !q.junk).map(q => q.name), pil = (S.crew || []).find(a => a.quals && a.quals.dock != null);
  check('space-37: a habitat, a lab or two ports make a Station (an antenna or a camera doesn\'t outrank a habitat); an old save\'s "Object N" station is renamed; the station start has Station 1 and a pilot who flies docking',
    hab === 'Station' && habAnt === 'Station' && lab === 'Station' && ports === 'Station' && portsAnt === 'Navsat' && plain === 'Object' && junk === 'Debris'
      && j.sats.map(q => q.name).join() === 'Station 1,Beeper 1,Station 2,Object 2' && reg.includes('Station 1') && !reg.includes('Object 1')
      && !!pil && D.pilotModes(pil, 'crew').includes('dock') && D.pilotModes(pil, 'crew').includes('tgt') && S.ver >= 3,
    `hab ${hab}, hab + antenna ${habAnt}, lab docked ${lab}, two ports ${ports}, two ports + antenna ${portsAnt}, one port ${plain}, junk ${junk}; renamed: ${j.sats.map(q => q.name).join(', ')}; `
    + `start: ${reg.join(', ')}, ver ${S.ver}; pilot ${pil ? pil.name + ' (' + D.pilotModes(pil, 'crew').length + ' modes)' : 'none'}`);
}

// space-38. Rendezvous tools on the map, slice 1 (space, QUEUE Q628, PLAYTEST #176; numbers only, never a node placed).
// `approach` gave the one closest moment over two orbits; `passes` gives the next three times we go by the place where our
// orbit comes nearest the target's (as KSP's two closest approaches), each the least separation near there; `relNodes`
// where our orbit crosses the target's plane, with the angle and the burn to match planes. Checked against a fine scan:
// a 300 × 399.5 km orbit 0.5° off a target's 400 km circle, timed to pass ~2 km from it at the first apoapsis. The passes
// fall at each apoapsis, each the scan's least separation there, the first the closest moment of all (approach's); the
// nodes lie on the target's plane half an orbit apart, the burn 2·v_h·sin(i/2). A pass under 1 km and 5 m/s (Q458's
// rendezvous numbers) counts as meeting. And in the page: a tester start behind a target shows "Closest 1 · …".
{
  const D = new Function(src + 'return {passes,relNodes,passMeets,approach,kepler,elements,TELLUS};')(), T = D.TELLUS, mu = T.mu, { len, sub, dot, cross, norm } = api;
  const rp = T.R + 300e3, ra = T.R + 399.5e3, a = (rp + ra) / 2, vp = Math.sqrt(mu * (2 / rp - 1 / a)), per = 2 * Math.PI * Math.sqrt(a ** 3 / mu), inc = 0.5 * Math.PI / 180;
  const r0 = [rp, 0, 0], v0 = [0, vp * Math.sin(inc), vp * Math.cos(inc)];   // periapsis on +x, moving toward +z: apoapsis on −x at per/2
  const at = T.R + 400e3, wt = Math.sqrt(mu / at ** 3), ph = Math.PI - wt * per / 2 + 2000 / at, rt = [at * Math.cos(ph), 0, at * Math.sin(ph)], vt = [-at * wt * Math.sin(ph), 0, at * wt * Math.cos(ph)];
  const q = { r: rt, v: vt, epoch: 0 }, P = D.passes(q, r0, v0, 0, 3 * per, mu, 3), A = D.approach(q, r0, v0, 0, 3 * per, mu);
  const dAt = t => len(sub(D.kepler(r0, v0, t, mu)[0], D.kepler(rt, vt, t, mu)[0])), W = per / 12;
  const scanMin = c => { let m = Infinity; for (let i = 0; i <= 2000; i++) m = Math.min(m, dAt(c - W + 2 * W * i / 2000)); return m; };
  const passOK = P.length === 3 && P.every((x, k) => { const c = per / 2 + k * per; return Math.abs(x.t - c) < W && x.d <= dAt(c) + 1 && x.d >= scanMin(c) - 1 && (Math.abs(x.t - c) < 1 || Math.abs(x.d - scanMin(c)) < 2) && (!k || x.t > P[k - 1].t); })
    && Math.abs(P[0].d - A.d) < 1 && P[0].d < 3000;
  const R = D.relNodes(r0, v0, 0.5, rt, vt, mu), n2 = norm(cross(rt, vt)), vh = len(cross(r0, v0));
  const nodeOK = Math.abs(R.ri - inc) < 1e-9 && R.an && R.dn && Math.abs(dot(R.an.p, n2)) < 1 && Math.abs(dot(R.dn.p, n2)) < 1
    && Math.abs(Math.abs(R.an.t - R.dn.t) - per / 2) < 1 && Math.abs(R.an.dv - 2 * vh / len(R.an.p) * Math.sin(inc / 2)) < 1e-6 && dot(D.kepler(r0, v0, R.an.t - 0.5, mu)[1], n2) > 0;
  const flat = D.relNodes(rt, vt, 0, rt, vt, mu), meets = D.passMeets({ d: 900, vrel: 4 }) && !D.passMeets({ d: 1100, vrel: 4 }) && !D.passMeets({ d: 900, vrel: 6 });
  const { boot } = await import(new URL('./apphost.mjs', import.meta.url)), H = boot({ search: '?tester' }), r = x => { try { return H.run(x); } catch (e) { return 'THROW ' + e.message; } };
  r('ttlFound()'); r("go('assembly')"); r("testStart({body:'Tellus',where:'beside',alt:300e3,inc:0,lat:0,lon:180,drop:'auto',target:'dummy',behind:3000})"); H.frame(10);
  const rows = r('JSON.stringify(tgtRows().map(x=>[x[0],x[1].replace(/<[^>]+>/g,"")]))'), Rw = rows.startsWith('[') ? JSON.parse(rows) : [], cl = (Rw.find(x => x[0] === 'Closest') || [])[1] || '';
  check('space-38: the target\'s next three passes (at the place our orbits come nearest, each the least separation there or the one as we go by; the first is the closest moment), the relative nodes (on its plane, half an orbit apart, 2·v_h·sin(i/2) to match), green under 1 km and 5 m/s; the Target card lists the closest pass by number',
    passOK && nodeOK && !flat.an && !flat.dn && meets && /^\d · .* · .* m\/s · in /.test(cl) && !H.errs.length,
    `passes ${P.map(x => `${(x.t / per).toFixed(3)} orbits ${(x.d / 1e3).toFixed(2)} km ${x.vrel.toFixed(1)} m/s`).join(', ')}; approach ${(A.d / 1e3).toFixed(2)} km; `
    + `nodes ${(R.ri * 180 / Math.PI).toFixed(3)}°, AN ${R.an ? (R.an.t / per).toFixed(3) + ' orbits ' + R.an.dv.toFixed(2) + ' m/s' : '—'}, DN ${R.dn ? (R.dn.t / per).toFixed(3) : '—'}; card: ${rows.slice(0, 300)}; errors ${H.errs.length}`);
}

// space-39. Meet on pass N (space, QUEUE Q629, PLAYTEST #176 slice 2; information only, the player places the node).
// `meetBurns` gives, for each of the next five orbits, the one burn along the track at our next apoapsis that brings us
// back there just as the target goes by. Checked by flying each answer: a 300 × 400 km orbit under a target's 400 km
// circle, the target 1.3 rad round: every row's burn, applied at the apoapsis and propagated, meets the target within
// 10 m on its pass; no row's orbit dips into the air; a target on a circle 60 km higher is said to pass 60 km off. And
// in the page, the Target card has a "Meet" row.
{
  const D = new Function(src + 'return {meetBurns,kepler,TELLUS};')(), T = D.TELLUS, mu = T.mu, { len, sub, add, mul, norm } = api;
  const rp = T.R + 300e3, ra = T.R + 400e3, a = (rp + ra) / 2, vp = Math.sqrt(mu * (2 / rp - 1 / a)), r0 = [rp, 0, 0], v0 = [0, 0, vp];
  const tgt = (h, ph) => { const R = T.R + h, w = Math.sqrt(mu / R ** 3); return { r: [R * Math.cos(ph), 0, R * Math.sin(ph)], v: [-R * w * Math.sin(ph), 0, R * w * Math.cos(ph)], epoch: 0 }; };
  const q = tgt(400e3, 1.3), M = D.meetBurns(q, r0, v0, 0, T, 5);
  const fly = x => { const [rb, vb] = D.kepler(r0, v0, x.burn, mu), v2 = add(vb, mul(norm(vb), x.dv)), [p] = D.kepler(rb, v2, x.t - x.burn, mu);
    const el = api.elements(rb, v2, mu); return { sep: len(sub(p, D.kepler(q.r, q.v, x.t, mu)[0])), pe: el.pe - T.R }; };
  const F = M ? M.rows.map(fly) : [], off = D.meetBurns(tgt(460e3, 1.3), r0, v0, 0, T, 5);
  const { boot } = await import(new URL('./apphost.mjs', import.meta.url)), H = boot({ search: '?tester' }), r = x => { try { return H.run(x); } catch (e) { return 'THROW ' + e.message; } };
  r('ttlFound()'); r("go('assembly')"); r("testStart({body:'Tellus',where:'beside',alt:300e3,inc:0,lat:0,lon:180,drop:'auto',target:'dummy',behind:30000})"); H.frame(10);
  const meet = r('(tgtRows().find(x=>x[0]==="Meet")||["",""])[1].replace(/<[^>]+>/g,"")');
  check('space-39: meet on pass N: each of the next five orbits\' burn at apoapsis, flown, meets the target within 10 m on its pass, none dipping into the air; a target orbit 60 km off is said; the Target card has a Meet row',
    !!M && M.rows.length === 5 && M.rows.every((x, i) => x.n === i + 1) && F.every(f => f.sep < 10 && f.pe > (T.atm || 0)) && M.miss < 1 && off && Math.abs(off.miss - 60e3) < 100
      && /^burn at Ap in .*pass 1 [+−][0-9.]+ .*pass 5 [+−][0-9.]+ m\/s$/.test(meet) && !H.errs.length,
    `${M ? M.rows.map((x, i) => `pass ${x.n} ${x.dv.toFixed(1)} m/s (flown: ${F[i].sep.toFixed(1)} m, pe ${(F[i].pe / 1e3).toFixed(0)} km)`).join('; ') : 'none'}; off ${off ? (off.miss / 1e3).toFixed(1) : '—'} km; card "${meet}"`);
}

// space-40. The approach inset (space, QUEUE Q630, PLAYTEST #176 slice 3): inside 20 km of a target, an Approach card
// draws our path in the target's frame (ahead, above, off its plane; the target at the centre). `lvlhPath` checked on
// two known paths: 3 km behind on the same circle stays put at (−3 km, 0); a circle 1 km lower starts 1 km below and
// drifts ahead (a lower orbit is faster), at the rate the two periods say. In the page: a tester start 3 km behind a
// target shows the card with an SVG and "3000 m behind"; 30 km behind, no card.
{
  const D = new Function(src + 'return {lvlhPath,kepler,TELLUS};')(), T = D.TELLUS, mu = T.mu;
  const circ = (h, ph) => { const R = T.R + h, v = Math.sqrt(mu / R); return [[R * Math.cos(ph), 0, R * Math.sin(ph)], [-v * Math.sin(ph), 0, v * Math.cos(ph)]]; };
  const [rt, vt] = circ(400e3, 0), R = T.R + 400e3, [rb, vb] = circ(400e3, -3000 / R), per = 2 * Math.PI * Math.sqrt(R ** 3 / mu);
  const same = D.lvlhPath(rb, vb, rt, vt, 0, per, mu, 60), sameOK = same.every(x => Math.abs(x[0] + 3000) < 5 && Math.abs(x[1]) < 5 && Math.abs(x[2]) < 1e-6);
  const [rl, vl] = circ(399e3, 0), low = D.lvlhPath(rl, vl, rt, vt, 0, per, mu, 60), last = low.at(-1);
  const wDiff = Math.sqrt(mu / (T.R + 399e3) ** 3) - Math.sqrt(mu / R ** 3), want = wDiff * per * R;   // the along-track gain over one target orbit (≈)
  const lowOK = Math.abs(low[0][1] + 1000) < 1 && Math.abs(low[0][0]) < 1 && last[0] > 0 && Math.abs(last[0] / want - 1) < 0.05 && low.every(x => x[1] < -900 && x[1] > -1100);
  const { boot } = await import(new URL('./apphost.mjs', import.meta.url)), card = behind => { const H = boot({ search: '?tester' }), r = x => { try { return H.run(x); } catch (e) { return 'THROW ' + e.message; } };
    r('ttlFound()'); r("go('assembly')"); r(`testStart({body:'Tellus',where:'beside',alt:300e3,inc:0,lat:0,lon:180,drop:'auto',target:'dummy',behind:${behind}})`); H.frame(10);
    return { on: r('approachOn()'), rows: r('approachOn()?JSON.stringify(approachRows()):"[]"'), errs: H.errs.length }; };
  const near = card(3000), far = card(30000), nr = JSON.parse(near.rows);
  check('space-40: the approach inset: our path in the target\'s frame (3 km behind on its circle stays put; 1 km below drifts ahead at the periods\' rate); the Approach card shows inside 20 km with the path and where we are, not at 30 km',
    sameOK && lowOK && near.on === true && /<svg[^>]*>.*<polyline/.test(nr[0][1]) && /^3000 m behind/.test(nr[1][1]) && far.on === false && !near.errs && !far.errs,
    `same circle: ${same[0][0].toFixed(0)} → ${same.at(-1)[0].toFixed(0)} m; 1 km low: start (${low[0][0].toFixed(0)}, ${low[0][1].toFixed(0)}), after an orbit ${(last[0] / 1e3).toFixed(1)} km ahead (periods say ${(want / 1e3).toFixed(1)}); card at 3 km ${near.on} "${nr[1] ? nr[1][1] : ''}", at 30 km ${far.on}; errors ${near.errs + far.errs}`);
}

// space-41. A docked passenger's computer and crew capsule count for the composite (space, QUEUE Q456; Q304, v1.217
// left `hasComputer` the host's): a bare probe in the onboard-computer era flies one generation of avionics short; docked
// to a passenger carrying an onboard computer it has the guidance computer, and loses it again when the shared store is
// flat; docked to a crew capsule it keeps it flat or not. Undocked, back to its own.
{
  const P = api.PROG, top = api.AV.length - 1; P.flights = 1; api.TEST.tools = false;
  const host = api.newShip(['core', 'batt', 't1', 'petrel']); host.av = top;
  const passenger = keys => { const k = api.newShip(keys); return { e: { shape: api.shapeOf(k.parts.filter(p => p.on)), vst: {} }, q: [0, 0, 0, 1] }; };
  const own = api.avOf(host), ownComp = api.hasComputer(host);
  host.att = [passenger(['core', 'ocomp', 'batt'])]; const comp = api.avOf(host), compHas = api.hasComputer(host);
  host.pwrOut = true; const compFlat = api.avOf(host);
  host.att = [passenger(['crew', 't1'])]; const crewFlat = api.avOf(host); host.pwrOut = false;
  host.att = []; const back = api.avOf(host);
  check('space-41: docked, a passenger\'s onboard computer gives the composite the guidance computer (not while the store is flat); a passenger\'s crew capsule gives it flat or not; undocked, the host\'s own (Q456)',
    own === api.AV[top - 1] && !ownComp && comp === api.AV[top] && compHas && compFlat === api.AV[top - 1] && crewFlat === api.AV[top] && back === api.AV[top - 1],
    `host alone ${own.name || own}; with a computer passenger ${comp.name || comp}, flat ${compFlat.name || compFlat}; with a capsule passenger, flat ${crewFlat.name || crewFlat}; undocked ${back.name || back}`);
}

// space-42. A rover frozen in the night goes dormant, never dies (space, QUEUE Q189 = Q459 SW1; D5, D33): a flat battery in
// Selene's night with no heat puts it to sleep (`dormant`: no driving, no instruments, no radio between flights); it
// wakes when its panels see the sun and charges again; the lost night is the only price. Between flights the same, with
// one news line the first time; a save's frozen (`dead`) rover sleeps instead; the fleet line's wake time (`rvWakeIn`).
{
  const D = new Function(src + 'return {advanceDays,rvNew,rvPowerStep,rvSunPF,bodyTheta,rvFieldTick,rvEntry,rvWakeIn,rvSciWhy,SELENE,PROG,HOOK,DAY_S};')();
  const news = [], msgs = []; D.HOOK.news = m => news.push(m); D.HOOK.msg = m => msgs.push(m);
  const B = D.SELENE, P = D.PROG, orbit = 2 * Math.PI / B.n, el = t => dot([-1, 0, 0], D.rvSunPF(B, D.bodyTheta(B, t)));
  const mk = (slots, E) => { const R = D.rvNew({ name: 'x', ch: 'm', wh: 'm', n: 6, spr: 'S', slots }, B, [-B.R, 0, 0], [0, 1, 0], {}); R.name = 'Dusk'; R.sleep = true; R.E = R.Emax * E; return R; };
  let dusk = 0; while (!(el(dusk) > 0 && el(dusk + 600) <= 0) && dusk < 2 * orbit) dusk += 600;
  // in flight: a little charge at dusk, panels on the deck
  const R = mk(['cam', 'bat', 'ant', 'sol', null], 0.02); let slept = null, woke = null, t = dusk;
  for (; t < dusk + orbit; t += 600) { D.rvPowerStep(R, 600, D.rvSunPF(B, D.bodyTheta(B, t))); if (R.dormant && slept == null) slept = t; if (slept != null && !R.dormant && woke == null) woke = t; }
  const nightH = slept != null && woke != null ? (woke - slept) / 3600 : NaN, charged = R.E > 0.5 * R.Emax, why = (() => { R.dormant = true; const w = D.rvSciWhy(R, 'cam'); R.dormant = false; return w; })();
  // between flights: two Selene days from dusk; and a save from before (dead) on the same spot
  P.rvOut = [{ ...D.rvEntry(mk(['cam', 'bat', 'ant', 'sol', null], 0.02)), name: 'Field' }, { ...D.rvEntry(mk(['cam', 'bat', 'ant', 'sol', null], 0)), name: 'Old', dead: true, dormant: undefined }];
  P.day = dusk / D.DAY_S; let wakeIn = null; D.advanceDays(0.3 * orbit / D.DAY_S);
  const mid = P.rvOut.map(e => !!e.dormant); wakeIn = D.rvWakeIn(P.rvOut[0], P.day * D.DAY_S);
  D.advanceDays(2.45 * orbit / D.DAY_S); const [f, o] = P.rvOut;
  const noPanels = D.rvWakeIn({ ...P.rvOut[0], d: { ...P.rvOut[0].d, slots: ['cam', 'bat', 'ant', null, null] } }, 0);
  check('space-42: a rover flat in the night sleeps, wakes when its panels see the sun and charges; between flights the same with one news line; a save\'s frozen rover sleeps instead (Q189, Q459)',
    slept != null && woke != null && el(woke) > 0 && charged && /asleep/.test(why) && msgs.some(m => /Dusk is asleep/.test(m)) && msgs.some(m => /Dusk woke/.test(m))
      && mid[0] && mid[1] && wakeIn > 0 && wakeIn < orbit && !f.dormant && !o.dormant && !('dead' in o) && f.E > 0 && o.E > 0
      && news.filter(m => /Field is asleep/.test(m)).length === 1 && noPanels === null,
    `in flight asleep ${nightH.toFixed(0)} h, then ${(R.E / 3.6e6).toFixed(2)} kWh; asleep's reason "${why}"; between flights mid-night asleep ${mid}, wakes in ${(wakeIn / 3600).toFixed(0)} h; after two days Field ${(f.E / 3.6e6).toFixed(2)} kWh, Old ${(o.E / 3.6e6).toFixed(2)} kWh; news "${news.find(m => /asleep/.test(m)) || '-'}"; no panels: wake ${noPanels}`);
}

// space-43. The contact study kept (space, QUEUE Q581, v1.399; plan Q574, notes/space.md § "Plan: contact limits uncrewed
// flight"): study_contact.mjs flies a first-hour preset from any site along any heading and says where the link home is
// lost against where the circularising burn falls. On the home pad due east the Beeper loses the pad behind the horizon
// ~80 s before its burn (the plan's table: 78 s, 385 km); a tracking ship 700 km downrange keeps it in contact through
// the burn; the pad's horizon for a craft 100 km up is ~390 km.
{
  const C = await import(new URL('./study_contact.mjs', import.meta.url));
  const X = C.mkX(), home = C.pickSite(X, null), S = C.contactSummary(C.contactRun(X, 'Beeper', { site: home }));
  const Y = C.mkX(), W = C.contactSummary(C.contactRun(Y, 'Beeper', { site: C.pickSite(Y, home.id), ship: 700 }));
  const hz = C.horizonKm(X, home, 90, 100e3);
  check('space-43: the contact study (Q581): from the home pad due east the Beeper loses the pad behind the horizon before its circularising burn; a ship 700 km downrange keeps it in contact; the horizon at 100 km is ~390 km',
    !!S.los && S.los.why === 'no station in view' && S.lostBefore > 40 && S.lostBefore < 120 && !S.inContactAtBurn && W.inContactAtBurn === true && hz > 350 && hz < 430,
    `lost ${S.los ? `${S.los.t.toFixed(0)} s, ${(S.los.down / 1e3).toFixed(0)} km (${S.los.why})` : 'never'}, ${S.lostBefore.toFixed(0)} s before the burn at ${S.cs ? (S.cs.down / 1e3).toFixed(0) : '—'} km; with the ship: ${W.inContactAtBurn ? 'in contact' : 'lost'} at the burn; horizon at 100 km ${hz.toFixed(0)} km`);
}
