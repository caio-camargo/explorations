// tests/vehicle.mjs — test sections: vehicle (and control). Not a module on its own: shards.mjs splices every file in tests/ (in the
// order of TEST_FILES) between test.mjs's prelude (the SIM as `api`, `check`) and its summary, and runs that as one module.
// Add a section at the end of your lane's file: "// <lane>-<n>. Title" at column 0, then a { block }. NOTES § "Test shards".

// control-1. Engine gimbal and steerable fins (control session): the nozzle really turns, within its range and slew rate; a single
// engine on the axis cannot roll the vessel, side boosters can; the nozzle centres again when nothing asks for torque.
// All-moving fins steer in air in proportion to q, and roll.
{
  const D = Math.PI / 180, R = TELLUS.R;
  const inSpace = (stack) => { api.t = 0; const s = api.newShip(stack); api.S = s; api.HOOK.msg = () => {}; s.landed = false;
    s.r = [R + ATM + 50e3, 0, 0]; s.v = [0, 0, -Math.sqrt(TELLUS.mu / (R + ATM + 50e3))]; s.w = [0, 0, 0]; api.stage(s); return s; };
  const bodyW = s => api.qrot([-s.q[0], -s.q[1], -s.q[2], s.q[3]], s.w);
  // a wheel-less probe on one Sparrow, SAS off: roll and pitch held for 3 s at full throttle
  const run = (key) => { const s = inSpace(['cam', 't1', 'sparrow']); s.sas = false; s.throttle = 1; let gMax = 0, rate = 0, prev = null;
    for (let i = 0; i < 3 / api.DT; i++) { api.INP[key] = 1; api.physStep(s, api.DT); const e = s.parts.find(p => p.d.kind === 'engine'), g = len(e.gv || [0, 0, 0]);
      gMax = Math.max(gMax, Math.asin(Math.min(1, g)) / D); if (prev) rate = Math.max(rate, len(sub(e.gv, prev)) / api.DT / D); prev = e.gv.slice(); }
    api.INP[key] = 0; return { s, w: bodyW(s), gMax, rate }; };
  const roll = run('roll'), pitch = run('pitch');
  check('gimbal: one Sparrow on the axis pitches a wheel-less probe but cannot roll it; nozzle within 3° and 15 °/s',
    roll.s.torque === 0 && Math.abs(roll.w[1]) < 1e-6 && Math.hypot(pitch.w[0], pitch.w[2]) > 0.3 && pitch.gMax <= 3 + 1e-9 && pitch.rate <= 15 + 1e-6,
    `roll rate ${roll.w[1].toExponential(1)} rad/s; pitch rate ${Math.hypot(pitch.w[0], pitch.w[2]).toFixed(2)} rad/s; max ${pitch.gMax.toFixed(2)}° at ≤ ${pitch.rate.toFixed(1)} °/s`);
  // the nozzle centres once the key is let go and the throttle is cut
  const s = pitch.s; s.throttle = 0; for (let i = 0; i < 1 / api.DT; i++) api.physStep(s, api.DT);
  const e = s.parts.find(p => p.d.kind === 'engine');
  // side boosters give roll authority beyond the wheels; a single core engine gives none
  const H = inSpace(api.PRESETS.Heavy), O = inSpace(api.PRESETS.Orbiter), rH = api.ctrlAuthRoll(H, api.activeEngines(H), 1), rO = api.ctrlAuthRoll(O, api.activeEngines(O), 1);
  check('gimbal: the nozzle centres with the throttle cut; the Heavy\'s boosters add roll authority, the Orbiter\'s one engine none',
    len(e.gv) < 1e-9 && rO === O.torque && rH > 2 * H.torque,
    `nozzle ${len(e.gv).toExponential(1)}; roll authority Orbiter ${(rO / 1e3).toFixed(0)} kN·m (wheels), Heavy ${(rH / 1e3).toFixed(0)} kN·m`);
  // steerable fins: a probe dart coasting nose-up at 300 m/s, 5 km, told to hold 30° off. A passive ring's aero moment fights
  // the core's 4 kN·m wheels; an all-moving ring flies it there. Unpowered, wheel-less, the roll key rolls only on steerable fins.
  const dart = (stack, { h = 5000, v = 300, turn = 30, T = 20, roll = false } = {}) => { api.t = 0; const s = api.newShip(stack); api.S = s; api.HOOK.msg = () => {};
    s.landed = false; const r = [R + h, 0, 0], f = api.localFrame(r); s.r = r; s.v = add(api.surfVel(TELLUS, r), mul(f.up, v)); s.q = api.qFromBasis(f.e, f.up, cross(f.e, f.up)); s.w = [0, 0, 0];
    const tgt = norm(add(mul(f.up, Math.cos(turn * D)), mul(f.e, Math.sin(turn * D)))); s.sas = !roll; s.sasMode = 'stab'; s.hold = tgt;
    let reach = null, dMax = 0, rate = 0, auth0 = null;
    for (let i = 0; i < T / api.DT && s.alive; i++) { api.INP.roll = roll ? 1 : 0; const before = s.parts.map(p => p.fd ? p.fd.slice() : null); api.physStep(s, api.DT); if (!auth0) auth0 = s.finAuth;
      s.parts.forEach((p, k) => { if (!p.fd) return; p.fd.forEach((x, j) => { dMax = Math.max(dMax, Math.abs(x) / D); if (before[k]) rate = Math.max(rate, Math.abs(x - before[k][j]) / api.DT / D); }); });
      if (reach == null && Math.acos(Math.min(1, dot(api.qrot(s.q, [0, 1, 0]), tgt))) < 2 * D) reach = api.t; }
    api.INP.roll = 0; return { s, reach, dMax, rate, auth0, w: bodyW(s) }; };
  const pas = dart(['core', 't1', 'fins', 'sparrow']), ste = dart(['core', 't1', 'cfins', 'sparrow']);
  check('steerable fins: a probe dart at 300 m/s turns 30° far faster on an all-moving ring than on a passive one; plates within 20° and 40 °/s',
    ste.reach != null && pas.reach != null && ste.reach < 0.6 * pas.reach && ste.dMax <= 20 + 1e-9 && ste.rate <= 40 + 1e-6,
    `steerable ${ste.reach?.toFixed(1)} s, passive ${pas.reach?.toFixed(1)} s; plates up to ${ste.dMax.toFixed(1)}° at ≤ ${ste.rate.toFixed(1)} °/s`);
  const vac = dart(['core', 't1', 'cfins', 'sparrow'], { h: 150000, T: 1 }), lo = dart(['core', 't1', 'cfins', 'sparrow'], { v: 150, T: 1 }), hi = dart(['core', 't1', 'cfins', 'sparrow'], { v: 300, T: 1 });
  const rs = dart(['sci', 't1', 'cfins', 'sparrow'], { turn: 0, T: 2, roll: true }), rp = dart(['sci', 't1', 'fins', 'sparrow'], { turn: 0, T: 2, roll: true });
  check('steerable fins: authority grows with q (≈4× from 150 to 300 m/s), none in vacuum; they roll a wheel-less dart, a passive ring does not',
    vac.auth0 === null && lo.auth0 && hi.auth0 && Math.abs(hi.auth0[0] / lo.auth0[0] - 4) < 0.5 && Math.abs(rs.w[1]) > 0.5 && Math.abs(rp.w[1]) < 1e-6,
    `pitch authority ${(lo.auth0[0] / 1e3).toFixed(1)} → ${(hi.auth0[0] / 1e3).toFixed(1)} kN·m; roll rate after 2 s: steerable ${rs.w[1].toFixed(2)}, passive ${rp.w[1].toExponential(1)} rad/s`);
}

// control-2. Reaction wheels that saturate, and the builder's control readout (control session). The wheels store what they give;
// they unload through a burning gimbal (free) or RCS (gas, only past 80 %); the readout's numbers match flown turns.
{
  const D = new Function(src + 'return {toV2,newShip,physStep,stage,controlReport,qrot,rcsGas,TELLUS,HOOK,INP,DT,len,PRESETS,get t(){return simT},set t(v){simT=v},set S(v){S=v}};')();
  D.HOOK.msg = () => {}; const T = D.TELLUS, len = D.len, ang = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const fnd = (n, k) => n.k === k ? n : (n.c || []).map(c => fnd(c, k)).find(Boolean);
  const withRcs = (stack, host, ys) => { const d = D.toV2(JSON.parse(JSON.stringify(stack))), h = fnd(d.root, host);
    for (const y of ys) h.c.push({ k: 'rcs', at: { y, a: 0, n: 4, cy: 0.1 }, c: [] }); h.c.push({ k: 'gas', at: { y: 0.5, a: Math.PI / 4, n: 2, cy: 0.3 }, c: [] }); return d; };
  const space = des => { D.t = 0; const s = D.newShip(des), r0 = T.R + 300e3; D.S = s;
    Object.assign(s, { landed: false, sas: false, throttle: 0, r: [r0, 0, 0], v: [0, 0, -Math.sqrt(T.mu / r0)], w: [0, 0, 0] }); return s; };
  // the pitch key held for 30 s, SAS off: the rate levels off where the wheels are full
  const o = space(D.PRESETS.Orbiter); for (let i = 0; i < 30 / D.DT; i++) { D.INP.pitch = 1; D.physStep(o, D.DT); } D.INP.pitch = 0;
  const cap = o.hmax / Math.max(o.I[0], o.I[2]);
  check('wheels: the pod gives 10 kN·m and stores 100 kN·m·s; held 30 s, the Orbiter’s pitch rate stops at storage ÷ inertia',
    o.torque === 10000 && Math.abs(len(o.w) / cap - 1) < 0.02 && len(o.wH) / o.hmax > 0.999, `${len(o.w).toFixed(3)} rad/s vs ${cap.toFixed(3)}; wheels ${(100 * len(o.wH) / o.hmax).toFixed(0)}%`);
  // unloading from 90 %, holding attitude: nothing else to steer with / a burning gimbal / cold-gas RCS
  const unload = (des, { rcs = false, thr = 0 } = {}) => { const s = space(des); D.stage(s); Object.assign(s, { throttle: thr, rcs, sas: true, sasMode: 'stab' });
    s.wH = [0.9 * s.hmax, 0, 0]; const Y0 = D.qrot(s.q, [0, 1, 0]), g0 = D.rcsGas(s); let err = 0;
    for (let i = 0; i < 45 / D.DT; i++) { D.physStep(s, D.DT); err = Math.max(err, ang(D.qrot(s.q, [0, 1, 0]), Y0) * 57.3); }
    return { f: len(s.wH) / s.hmax, err, gas: (g0 - D.rcsGas(s)) * 1000 }; };
  const st = ['chute', 'pod', 't2', 'petrel'], none = unload(st), burn = unload(st, { thr: 1 }), gas = unload(withRcs(st, 't2', [0.1, 1.9]), { rcs: true });
  check('wheels unload: not with nothing else to steer; a burning gimbal empties them in 45 s holding within 1°; RCS spends gas on it',
    Math.abs(none.f - 0.9) < 1e-9 && burn.f < 0.05 && burn.err < 1 && gas.f < 0.85 && gas.gas > 1,
    `nothing ${(100 * none.f).toFixed(0)}% · gimbal ${(100 * burn.f).toFixed(0)}% (max error ${burn.err.toFixed(2)}°) · RCS ${(100 * gas.f).toFixed(0)}% for ${gas.gas.toFixed(1)} kg of gas`);
  // the readout: its 90° turn time on wheels against a flown one; coasting at max-q, a steerable ring holds where wheels can't
  const flown = k => { const s = space(D.PRESETS[k]), est = D.controlReport(s).turn.wheels, X0 = D.qrot(s.q, [1, 0, 0]); Object.assign(s, { sas: true, sasMode: 'stab', hold: X0 });
    let t = 0; while (t < 200) { D.physStep(s, D.DT); t += D.DT; if (ang(D.qrot(s.q, [0, 1, 0]), X0) < 2 / 57.3) break; } return { est, t }; };
  const fo = flown('Orbiter'), fl = flown('Lunar'), cO = D.controlReport(D.newShip(D.PRESETS.Orbiter)).coast,
    cS = D.controlReport(D.newShip(D.PRESETS.Orbiter.map(x => x === 'fins' ? 'cfins' : x))).coast;
  check('control readout: 90° turn times on wheels match flown turns within 10%; coasting at max-q the Orbiter can’t hold 5° on wheels, with a steerable ring it can',
    Math.abs(fo.est / fo.t - 1) < 0.1 && Math.abs(fl.est / fl.t - 1) < 0.1 && cO.tau > cO.auth && cS.tau < cS.auth,
    `Orbiter ${fo.est.toFixed(1)} vs ${fo.t.toFixed(1)} s, Lunar ${fl.est.toFixed(1)} vs ${fl.t.toFixed(1)} s; coasting need ${(cO.tau / 1e3).toFixed(0)} kN·m: wheels ${(cO.auth / 1e3).toFixed(0)}, steerable ring ${(cS.auth / 1e3).toFixed(0)}`);
}

// control-3. Avionics generations (control session): SAS grows with the computing eras. A gyro autopilot holds an attitude only;
// an analog autopilot adds the velocity-vector modes; a guidance computer has every mode and the fastest loop. Own instance.
{
  const D = new Function(src + 'return {avNow,compEra,AV,PROG,sasModeOK,satRegister,vesselOf,newShip,physStep,sasTarget,qrot,len,TELLUS,HOOK,DT,get t(){return simT},set t(v){simT=v},set S(v){S=v}};')();
  D.HOOK.msg = () => {}; const T = D.TELLUS, ang = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 57.2958;
  const sand = D.avNow(); D.PROG.flights = 1; const gens = [0, 3.5, 8].map(y => { D.PROG.day = y * 400; return [D.avNow(), D.compEra()]; });
  check('avionics: no program, the best SAS; in a program it follows the computing era (gyro, then analog at mainframes, then guidance computer)',
    sand === 2 && gens.every(([a, e]) => a === Math.min(2, e)) && gens.map(g => g[0]).join() === '0,1,2', `sandbox ${sand}; years 0 / 3.5 / 8 → ${gens.map(g => D.AV[g[0]].name).join(' / ')}`);
  // the guidance computer's pod carries an onboard computer: since Q34a (vehicle) a craft without crew needs one for those modes
  const pod = av => { D.t = 0; const s = D.newShip(av === 2 ? ['chute', 'pod', 'ocomp'] : ['chute', 'pod']), r0 = T.R + 300e3; D.S = s; s.av = av;
    Object.assign(s, { landed: false, throttle: 0, r: [r0, 0, 0], v: [0, 0, -Math.sqrt(T.mu / r0)], w: [0, 0, 0], sas: true, sasMode: 'stab' });
    const modes = ['pro', 'node', 'tgt'].map(m => D.sasModeOK(s, m) ? 'yes' : 'no'); s.sasMode = 'pro'; const proHolds = D.sasTarget(s) === s.hold; s.sasMode = 'stab';
    const X0 = D.qrot(s.q, [1, 0, 0]); s.hold = X0; let t = 0, reach = null, err = 0;
    while (t < 40) { D.physStep(s, D.DT); t += D.DT; const e = ang(D.qrot(s.q, [0, 1, 0]), X0); if (reach == null && e < 2) reach = t; if (reach != null && t > reach + 15) err = Math.max(err, e); }
    return { modes: modes.join('/'), proHolds, reach, err }; };
  const g = pod(0), a = pod(1), c = pod(2);
  check('avionics: a gyro only holds (asked for prograde, it holds the attitude), within its ½° deadband; a bare pod\u2019s 90° turn takes it twice as long as a guidance computer',
    g.modes === 'no/no/no' && g.proHolds && !c.proHolds && a.modes === 'yes/no/no' && c.modes === 'yes/yes/yes' && g.reach > 1.8 * c.reach && g.err <= 0.5 + 1e-6,
    `prograde/maneuver/target: gyro ${g.modes} (prograde holds: ${g.proHolds}), analog ${a.modes}, computer ${c.modes}; 90° in ${g.reach.toFixed(1)} / ${a.reach.toFixed(1)} / ${c.reach.toFixed(1)} s; gyro holds within ${g.err.toFixed(2)}°`);
  // a satellite keeps its avionics through the register: loaded back years later, it still has the gyro it flew with
  D.t = 0; const sat = D.newShip(['ant', 'core', 't1', 'wren']), rs = T.R + 300e3; D.S = sat; sat.av = 0; D.PROG.day = 8 * 400;
  Object.assign(sat, { landed: false, alive: true, r: [rs, 0, 0], v: [0, 0, -Math.sqrt(T.mu / rs)], w: [0, 0, 0] }); D.PROG.sats = []; D.satRegister(sat, { day0: 0 });
  const back = D.PROG.sats.length ? D.vesselOf(D.PROG.sats[0], 0) : null;
  check('avionics: a gyro-era satellite loaded back from the register in the computer era still flies its gyro', back && back.av === 0 && D.avNow() === 2,
    `registered ${D.PROG.sats.length}, loaded back with ${back ? D.AV[back.av].name : '—'} (today: ${D.AV[D.avNow()].name})`);
}

// control-4. Spin stabilisation (control session): Euler's equations with the gyroscopic term (ω×Iω), spin-up motors, and
// SAS leaving the roll of a spun stage alone. A spinning stage holds its axis against a misaligned thrust and wobbles at
// the rate Euler's equations give; before, it turned to every torque as if it weren't spinning. Own instance.
{
  const D = new Function(src + 'return {newShip,stage,physStep,advRails,controlReport,qrot,qconj,len,dot,sub,add,mul,TELLUS,HOOK,INP,DT,set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  const msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.debris = () => {}; D.HOOK.rebuild = () => {}; D.HOOK.boom = () => {};
  const T = D.TELLUS, toB = (s, v) => D.qrot(D.qconj(s.q), v), toI = (s, v) => D.qrot(s.q, v), deg = 57.2958;
  const orbit = stack => { D.t = 0; const s = D.newShip(stack), r0 = T.R + T.atm + 100e3; D.S = s;
    Object.assign(s, { landed: false, throttle: 0, sas: false, r: [r0, 0, 0], v: [0, 0, -Math.sqrt(T.mu / r0)] }); return s; };
  const Lof = s => { const w = toB(s, s.w); return toI(s, [s.I[0] * w[0], s.I[1] * w[1], s.I[2] * w[2]]); };
  // a free kick stage at 2 rev/s with a small wobble: angular momentum kept, the wobble turns at (I_axis − I_side)/I_side × spin
  {
    const s = orbit(['core', 't1', 'petrel']), ws = 4 * Math.PI; s.w = toI(s, [0.05, ws, 0.02]); const L0 = Lof(s);
    let turned = 0, last = Math.atan2(0.02, 0.05), drift = 0;
    for (let i = 0; i < 1500; i++) { D.physStep(s, D.DT); const w = toB(s, s.w), a = Math.atan2(w[2], w[0]); let d = a - last; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); turned += d; last = a;
      drift = Math.max(drift, D.len(D.sub(Lof(s), L0)) / D.len(L0)); }
    const It = (s.I[0] + s.I[2]) / 2, want = Math.abs((s.I[1] - It) / It * ws), got = Math.abs(turned / 30);
    check('spin: a free spinning stage keeps its angular momentum, and its wobble turns at the rate Euler\u2019s equations give',
      drift < 1e-3 && Math.abs(got / want - 1) < 0.01, `L drift ${(drift * 100).toFixed(3)} % in 30 s; wobble ${got.toFixed(3)} rad/s (Euler ${want.toFixed(3)})`);
  }
  // a kick stage burning with its thrust 0.5° off the axis, SAS off: unspun it tumbles; at 2 rev/s it flies straight
  const burn = (rps, sas) => { const s = orbit(['core', 't1', 'petrel']), e = s.parts.find(p => p.d.kind === 'engine'), c = 0.5 / deg;
    e.tdir = [Math.sin(c), Math.cos(c), 0]; s.w = toI(s, [0, rps * 2 * Math.PI, 0]); D.stage(s); s.throttle = 1; if (sas) Object.assign(s, { sas: true, sasMode: 'stab', spun: true });
    const Y0 = toI(s, [0, 1, 0]); let dv = [0, 0, 0], t = 0; while (t < 120) { D.physStep(s, D.DT); t += D.DT; if (s.thrust === 0) break; dv = D.add(dv, D.mul(toI(s, s.aB), D.DT)); }
    const along = D.dot(dv, Y0); return { off: Math.atan2(D.len(D.sub(dv, D.mul(Y0, along))), along) * deg, spin: D.dot(s.w, toI(s, [0, 1, 0])) / 2 / Math.PI }; };
  const b0 = burn(0), b2 = burn(2), bS = burn(1, true);
  check('spin: a kick stage with its thrust ½° off the axis tumbles unspun; spun at 2 rev/s its Δv goes within ½° of where it pointed; SAS on a spun stage keeps the spin',
    b0.off > 20 && b2.off < 0.5 && bS.off < 0.5 && bS.spin > 0.99, `Δv off the axis: unspun ${b0.off.toFixed(1)}°, 2 rev/s ${b2.off.toFixed(2)}°, 1 rev/s with SAS ${bS.off.toFixed(2)}° (spin kept: ${bS.spin.toFixed(3)} rev/s)`);
  // spin motors under a kick stage fire at the separation that lights it, at the rate the builder said; time warp keeps the
  // spin; a roll key under SAS takes the roll back and SAS spins it down
  {
    const stack = ['core', 't1', 'petrel', 'spin', 'dec', 't2', 'kestrel'], est = D.controlReport(D.newShip(stack)).spin[0];
    const s = orbit(stack); Object.assign(s, { sas: true, sasMode: 'stab' }); msgs.length = 0;
    D.stage(s); for (let i = 0; i < 25; i++) D.physStep(s, D.DT); const early = !!s.spun; D.stage(s); s.throttle = 1;
    for (let i = 0; i < 150; i++) D.physStep(s, D.DT);
    const rpm = () => D.dot(s.w, toI(s, [0, 1, 0])) * 60 / 2 / Math.PI, flown = rpm(); s.throttle = 0; D.advRails(s, 600, 1000); const warped = rpm();
    D.INP.roll = 1; D.physStep(s, D.DT); D.INP.roll = 0; for (let i = 0; i < 500; i++) D.physStep(s, D.DT);
    check('spin motors: fire at the separation that lights their stage, at the rate the builder shows; time warp keeps the spin; a roll key under SAS takes it back',
      !early && msgs.some(m => /Spin motors firing/.test(m)) && Math.abs(flown / est - 1) < 0.05 && Math.abs(warped / flown - 1) < 0.01 && !s.spun && Math.abs(rpm()) < 0.5 * flown,
      `builder ${est.toFixed(0)} rpm, flown ${flown.toFixed(0)}, after warp ${warped.toFixed(0)}, after a roll key ${rpm().toFixed(0)} rpm (spun: ${s.spun})`);
  }
}

// control-5. The wheels won't spin a vessel apart (control session; PLAYTEST #18). With SAS off a held key used to spin the
// Orbiter's upper stage to 23 rad/s in 9 s and tear the pod off (a bare pod: 66 rad/s in 2 s, chute torn off), because 100
// kN·m·s of storage is tens of rad/s on a light stage. The wheels now refuse to turn a vessel past WHEEL_W. Own instance.
{
  const D = new Function(src + 'return {newShip,physStep,PRESETS,WHEEL_W,len,TELLUS,HOOK,INP,DT,set S(v){S=v},set t(v){simT=v}};')();
  const msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.debris = () => {}; D.HOOK.rebuild = () => {}; D.HOOK.boom = () => {};
  const held = stack => { D.t = 0; const s = D.newShip(stack), T = D.TELLUS, r0 = T.R + T.atm + 100e3; D.S = s; msgs.length = 0;
    Object.assign(s, { landed: false, throttle: 0, sas: false, r: [r0, 0, 0], v: [0, 0, -Math.sqrt(T.mu / r0)] });
    D.INP.pitch = 1; let w = 0; for (let i = 0; i < 3000; i++) { D.physStep(s, D.DT); w = Math.max(w, D.len(s.w)); } D.INP.pitch = 0;
    return { w, broke: msgs.some(m => /Structural/.test(m)), wheels: D.len(s.wH || [0, 0, 0]) / s.hmax, sat: s.hmax / s.I[0] }; };
  const up = held(['chute', 'pod', 't2', 'petrel']), pod = held(['chute', 'pod']), orb = held(D.PRESETS.Orbiter);
  check('wheels: a key held for 60 s with SAS off turns a light stage or a bare pod no faster than the wheels\u2019 limit, and nothing breaks; the Orbiter still runs out of storage first',
    up.w <= D.WHEEL_W[0] + 1e-6 && pod.w <= D.WHEEL_W[0] + 1e-6 && !up.broke && !pod.broke && orb.wheels > 0.99 && Math.abs(orb.w / orb.sat - 1) < 0.02,
    `upper stage ${up.w.toFixed(2)} rad/s, pod ${pod.w.toFixed(2)} rad/s (limit ${D.WHEEL_W[0]}); Orbiter ${orb.w.toFixed(3)} rad/s at ${(orb.wheels * 100).toFixed(0)} % full (storage ÷ inertia ${orb.sat.toFixed(3)})`);
}

// vehicle-1. Landing legs (vehicle session, QUEUE Q31; NOTES § "Vehicle parts"): a deployed leg is one contact point at its
// foot, so a lander stands on slopes its bare rim tips on, and a hard landing snaps legs through the joint loads. The contact
// model's caps by effective mass (rotation included) and its stiction keep wide feet from chattering, spinning or creeping.
{
  const D = Math.PI / 180, R = TELLUS.R, U = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), Math.cos(la * D) * Math.sin(lo * D)];
  const find = (n, k) => n.k === k ? n : (n.c || []).map(x => find(x, k)).find(Boolean);
  const spots = {};
  for (let la = -60; la <= 60 && !(spots.flat && spots.s13 && spots.s20); la += 0.5) for (let lo = -180; lo < 180; lo += 0.5) {
    const u = U(la, lo); if (api.biomeAt(u).h < 0) continue; const su = api.surfaceAt(TELLUS, u); if (su.mu < 0.5 || api.surfaceHit(su, u) > 0) continue;
    const sl = api.terrainSlope(TELLUS, u);
    if (!spots.flat && sl < 0.03) spots.flat = { u, sl, su };
    if (!spots.s13 && sl > 0.21 && sl < 0.25) spots.s13 = { u, sl, su };
    if (!spots.s20 && sl > 0.33 && sl < 0.37) spots.s20 = { u, sl, su }; }
  const L0 = ['pod', 't1', 'wren'], legs = () => { const d = api.toV2(JSON.parse(JSON.stringify(L0))); find(d.root, 't1').c.push({ k: 'leg', at: { y: 0.3, a: Math.PI / 4, n: 4, cy: 0.5 }, c: [] }); return d; };
  // set a stack down upright, its lowest point 0.2 m above the ground (uphill feet included), coming down at v m/s, or turning at w rad/s
  const drop = (spot, v, stack, dep, w = 0, steps = 3000) => { api.t = 0; const s = api.newShip(stack); api.S = s; let last = ''; api.HOOK.msg = m => { last = m; }; s.landed = false;
    if (dep) api.legOp(s, 'down'); const F = api.footPoints(s), fy = Math.min(...F.map(f => f.pt[1])) - s.cm[1], fr = Math.max(...F.map(f => Math.hypot(f.pt[0], f.pt[2])));
    s.r = api.fromPF(TELLUS, mul(spot.u, R + api.groundAlt(TELLUS, spot.u) - fy + 0.2 + Math.tan(spot.sl) * fr), 0); const up = norm(s.r), e = norm(cross([0, 1, 0], up));
    s.v = add(api.surfVel(TELLUS, s.r), mul(up, -v)); s.q = api.qFromBasis(e, up, cross(e, up)); s.w = mul(up, w); s.sas = true; s.sasMode = 'stab';
    const n0 = s.parts.filter(p => p.on && p.d.kind === 'leg').length;
    for (let i = 0; i < steps && s.alive && !s.landed; i++) api.physStep(s, api.DT);
    return { s, last, lost: n0 - s.parts.filter(p => p.on && p.d.kind === 'leg').length }; };
  const sh = api.newShip(legs()), stowed = api.footPoints(sh).length, dn = api.legOp(sh, 'down'), F = api.footPoints(sh);
  check('legs: four legs deployed are the only contact points, at their feet (reach 1.5 m, a metre below the leg); stowed they are none',
    dn === 4 && stowed === 4 && F.length === 4 && F.every(f => f.p.d.kind === 'leg') && api.footPoints(sh).every(f => Math.abs(Math.hypot(f.pt[0], f.pt[2]) - 2.125) < 0.05) && api.legsDown(sh),
    `stowed ${stowed} rim points; deployed ${F.length} feet at r ${Math.hypot(F[0].pt[0], F[0].pt[2]).toFixed(2)} m`);
  const b13 = drop(spots.s13, 1, L0, false), l13 = drop(spots.s13, 1, legs(), true), b20 = drop(spots.s20, 1, L0, false), l20 = drop(spots.s20, 1, legs(), true), lf = drop(spots.flat, 1, legs(), true);
  check('legs: a pod-tank-Wren lander topples on 12–14° and 19–21° slopes bare, and stands on both with legs, leaning with the slope',
    (!b13.s.alive || b13.s.tipped) && /Toppled/.test(b13.last) && (!b20.s.alive || b20.s.tipped) && l13.s.landed && l20.s.landed && lf.s.landed && l13.lost + l20.lost === 0,
    `${(spots.s13.sl / D).toFixed(0)}°: bare "${b13.last}", legs "${l13.last}" · ${(spots.s20.sl / D).toFixed(0)}°: bare "${b20.last}", legs "${l20.last}"`);
  const v8 = drop(spots.flat, 8, legs(), true), v11 = drop(spots.flat, 11, legs(), true);
  check('legs: the lander takes 8 m/s on its legs; at 11 m/s (under the ground\'s 12) the landing loads snap legs and it goes over',
    v8.s.landed && v8.lost === 0 && v11.lost > 0 && !v11.s.alive, `8 m/s: ${v8.last} · 11 m/s: ${v11.lost} legs lost, ${v11.last}`);
  // the contact fixes: spun about the vertical, a stack on its rim and a lander on wide feet both stop turning and come to rest
  const sO = drop(spots.flat, 0.5, api.PRESETS.Orbiter, false, 0.3), sL = drop(spots.flat, 0.5, legs(), true, 0.3), rest = drop(spots.flat, 1, legs(), true, 0, 600);
  check('contact: spun at 0.3 rad/s, the Orbiter on its rim and the lander on its feet stop turning and land (no friction-pumped spin, no chatter)',
    sO.s.landed && sL.s.landed && rest.s.landed && rest.s.landedAt < 12, `Orbiter: ${sO.last} · lander: ${sL.last} · at rest by ${rest.s.landedAt?.toFixed(1)} s`);
  // a tape records the legs going down and replays it
  { const s = api.newShip(legs()); api.S = s; const T = api.tapeNew(legs()); api.tapeLegs(T, s, 'down'); const s2 = api.newShip(legs()); api.S = s2;
    const pl = { tape: T, i: 0 }; api.tapePlay(pl, s2, 10);
    check('legs: an autopilot tape records the legs going down and replays it', api.legsDown(s) && api.legsDown(s2) && T.ops.some(o => o[0] === 'G' && o[1] === 'down')); }
}

// vehicle-2. Power (vehicle session, QUEUE Q34a; NOTES § "Vehicle parts"): batteries, solar cells and wings, the loads, and the
// onboard computer. The builder's steady state (an orbit's average generation against the load, a battery for one shadow) agrees
// with the store integrated along an orbit; a deployed wing tears off in thick air; running flat drops a probe's guidance
// computer to the analog autopilot, never kills it; crew capsules carry their own computer.
{
  const find = (n, k) => n.k === k ? n : (n.c || []).map(x => find(x, k)).find(Boolean);
  const sat = (wings = 2, extra = []) => { const d = api.toV2(['core', 'ocomp', 'batt', 'ant', 't1', 'petrel', ...extra]); if (wings) find(d.root, 't1').c.push({ k: 'wpanel', at: { y: 0.55, a: 0, n: wings, cy: 0.3 }, c: [] }); return d; };
  const mu = TELLUS.mu, R = TELLUS.R, ecl = Math.acos(Math.sqrt(LEO * LEO - R * R) / LEO) / Math.PI, T = 2 * Math.PI * Math.sqrt(LEO ** 3 / mu);
  const s0 = api.newShip(sat()), B = api.powerBudget(s0);
  check('power: the low-orbit budget by hand: two wings 2 × 300 W × 0.9, 55 W of load, 37 % of the orbit in shadow, 1.5 kWh against one shadow',
    Math.abs(B.peak - 540) < 1e-6 && Math.abs(B.use - 55) < 1e-6 && Math.abs(B.ecl - ecl) < 1e-9 && Math.abs(ecl - 0.372) < 0.005 && Math.abs(B.avg - 540 * (1 - ecl)) < 1e-6
      && Math.abs(B.tE - ecl * T) < 1e-6 && Math.abs(B.battWh - 1500) < 1e-6 && B.ok && api.eclFrac(R, LEO, Math.PI / 2) === 0,
    `${B.avg.toFixed(0)} W average of ${B.peak} W, shadow ${(B.tE / 60).toFixed(1)} min of ${(T / 60).toFixed(1)}, needs ${B.needWh.toFixed(1)} Wh`);
  // one orbit with the sun in its plane (β 0), the wings' arms square to the sun, on rails in 20 s steps: the store dips in the
  // shadow and refills in the sun, and gains what the steady state says; one long rails step gains the same
  const S = api.SUN_DIR, h = norm(cross(S, [0, 1, 0])), k = cross(h, S), up = (s) => { s.r = mul(S, LEO); s.v = mul(k, Math.sqrt(mu / LEO)); s.w = [0, 0, 0];
    s.q = api.qFromBasis(h, S, cross(h, S)); s.sas = true; s.sasMode = 'stab'; s.throttle = 0; s.landed = false; };
  api.t = 0; const s1 = api.newShip(sat()); api.S = s1; api.HOOK.msg = () => {}; up(s1); api.wingOp(s1, 'out'); api.powerStep(s1, 0); s1.E = s1.Emax / 2;
  const E0 = s1.E; let drain = 0; for (let t = 0; t < T - 1; t += 20) { const e = s1.E; api.advRails(s1, Math.min(20, T - t), 10); if (s1.E < e) drain += e - s1.E; }
  const gain = s1.E - E0, want = (B.avg - B.use) * T;
  api.t = 0; const s2 = api.newShip(sat()); api.S = s2; up(s2); api.wingOp(s2, 'out'); api.powerStep(s2, 0); s2.E = s2.Emax / 2; api.advRails(s2, T, 1000); const gain2 = s2.E - s2.Emax / 2;
  check('power: along one orbit the battery drains in the shadow and refills in the sun; the gain matches the steady state within 5 % (in 20 s steps and in one step)',
    Math.abs(drain - B.use * B.tE) < 0.1 * B.use * B.tE && Math.abs(gain - want) < 0.05 * Math.abs(want) && Math.abs(gain2 - want) < 0.05 * Math.abs(want),
    `stepped ${(gain / 3600).toFixed(0)} Wh, one step ${(gain2 / 3600).toFixed(0)} Wh, steady state ${(want / 3600).toFixed(0)} Wh; drained ${(drain / 3600).toFixed(1)} Wh in the shadow (load × shadow: ${(B.use * B.tE / 3600).toFixed(1)})`);
  // a wing deployed at 10 km and 300 m/s (~14 kPa) tears off; deployed in vacuum it stays
  { api.t = 0; const s = api.newShip(sat()); api.S = s; const ms = []; api.HOOK.msg = m => ms.push(m); s.landed = false; s.r = [R + api.groundAlt(TELLUS, [1, 0, 0]) + 10000, 0, 0]; s.v = add(api.surfVel(TELLUS, s.r), [0, 300, 0]);
    s.q = api.qFromBasis([0, 0, 1], [1, 0, 0], [0, -1, 0]); s.w = [0, 0, 0]; api.wingOp(s, 'out'); api.advPhys(s); const air = s.parts.filter(p => p.on && p.d.wing).length;
    const v = api.newShip(sat()); api.S = v; up(v); api.wingOp(v, 'out'); for (let i = 0; i < 50; i++) api.advPhys(v); const vac = v.parts.filter(p => p.on && p.d.wing).length;
    check('power: a solar wing deployed in thick air (10 km, 300 m/s: ~14 kPa) tears off; deployed in orbit it stays', air === 0 && vac === 2 && ms.filter(m => /torn off/.test(m)).length === 2, `${ms.find(m => /torn off/.test(m))} · q ${(s.qdyn / 1000).toFixed(1)} kPa, ${air} left · in orbit ${vac} wings`); }
  // the computer: a program running in the onboard-computer era, a vessel that launched with the guidance computer
  { const P = api.PROG, f0 = P.flights, tl = api.TEST.tools; P.flights = Math.max(1, f0); api.TEST.tools = false; const top = api.AV.length - 1, msgs = []; api.HOOK.msg = m => msgs.push(m);
    const probe = api.newShip(sat()); probe.av = top; const bare = api.newShip(['core', 'batt', 't1', 'petrel']); bare.av = top; const crew = api.newShip(['crew', 't1', 'petrel']); crew.av = top;
    const g0 = api.avOf(probe) === api.AV[top] && api.avOf(bare) === api.AV[top - 1] && api.avOf(crew) === api.AV[top] && api.hasComputer(crew);
    api.S = probe; up(probe); probe.E = 1; const S2 = api.SUN_DIR; probe.r = mul(S2, -LEO); api.powerStep(probe, 10); const flat = probe.pwrOut && api.avOf(probe) === api.AV[top - 1] && probe.alive;
    probe.r = mul(S2, LEO); api.wingOp(probe, 'out'); api.powerStep(probe, 10); const back = !probe.pwrOut && api.avOf(probe) === api.AV[top];
    P.flights = f0; const sandbox = f0 > 0 ? true : api.avOf(bare) === api.AV[top]; api.TEST.tools = tl;
    check('power: from the onboard-computer era a probe needs its computer for the guidance modes (a crew capsule has its own); flat, it falls back to analog and recovers in the sun',
      g0 && flat && back && sandbox && msgs.some(m => /Power flat: the onboard computer is off/.test(m)) && msgs.includes('Power back'),
      `probe ${api.avOf(probe).name} · bare probe ${api.AV[top - 1].name} · crew capsule ${api.AV[top].name} · ${msgs.filter(m => /Power/.test(m)).join(' / ')}`); }
  { const s = api.newShip(sat()); api.S = s; const T2 = api.tapeNew(sat()); api.tapeWings(T2, s, 'out'); const s2 = api.newShip(sat()); api.S = s2; api.tapePlay({ tape: T2, i: 0 }, s2, 10);
    check('power: an autopilot tape records the wings going out and replays it', api.wingsOut(s) && api.wingsOut(s2) && T2.ops.some(o => o[0] === 'W' && o[1] === 'out')); }
}

// vehicle-3. The first orbit missions fly on presets (vehicle session, QUEUE Q74 / PLAYTEST #24): the Beeper puts an
// instrument package in orbit; the Passenger Orbiter takes a biocapsule once round and home, inside the passenger's limits.
// The limits are the game's own, from the flight record over the whole flight (`S.rec`: missionTick's cabin from liftoff),
// so a cabin cooked on the way up fails here as it does in play (Q201, PLAYTEST #35). The Passenger Orbiter is also stable at
// roll out (no "Aerodynamically unstable" line: its nose cone needs the second fin ring), and it comes home on the first
// hour's avionics: the Gyro autopilot holds retrograde (Q216, PLAYTEST #38); off retrograde the passenger cooks.
{
  const R = TELLUS.R, O = api.PRESETS.Orbiter, el = s => api.elements(s.r, s.v, TELLUS.mu);
  const b = handAscent(api, api.PRESETS.Beeper), eb = el(b);
  const p = handAscent(api, api.PRESETS['Passenger Orbiter']), ep = el(p), dvP = api.dvRemaining(p).cur, cabUp = p.rec.cabin, msgs = [], s0 = api.newShip(api.PRESETS['Passenger Orbiter']), A0 = api.analyze(s0), cal = Math.min(...[A0.ful, A0.sup].map(x => (x.ycm - x.ycp) / (2 * s0.radius))); api.HOOK.msg = m => msgs.push(m);
  api.advRails(p, ep.period, 10);   // once round
  const retro = () => { const v = mul(norm(p.v), -1), f = api.localFrame(p.r), X = norm(cross(v, f.n)); p.q = api.qFromBasis(X, v, cross(X, v)); p.w = [0, 0, 0]; };
  p.throttle = 1; for (let k = 0; k < 20000 && p.alive; k++) { retro(); api.advPhys(p); if (el(p).pe - R < 40e3 || api.dvRemaining(p).cur < 1) break; }
  p.throttle = 0; p.av = 0; p.sas = true; p.sasMode = 'retro'; const gyro = api.avOf(p), bio = p.parts.find(q => q.d.kind === 'bio'), PR = p.rec; let cab = cabUp, armed = false;
  for (let k = 0; k < 2e6 && p.alive && !p.landed; k++) { const h = len(p.r) - R; if (h > TELLUS.atm + 5e3) { api.advRails(p, 20, 10); cab = Math.max(cab, PR.cabin); continue; }
    api.advPhys(p); cab = Math.max(cab, PR.cabin);
    if (!armed && h < 20e3) { armed = true; while (p.evIdx < p.events.length) api.stage(p); } }
  check('presets: the Beeper puts its instrument package in a stable orbit; the Passenger Orbiter goes once round and lands its biocapsule under 8 g and 330 K (the flight record, from liftoff), coming home on the retrograde hold of the first hour (the Gyro autopilot)',
    b.alive && eb.pe - R > TELLUS.atm && b.parts.some(q => q.on && q.d.kind === 'sci') && p.landed && bio.on && PR.bio && PR.bioOK && PR.bioOrbits >= 1 && PR.gMax < 8 && cab < 330 && cal >= 0 && gyro.name === 'Gyro autopilot' && gyro.modes.includes('retro') && !gyro.modes.includes('pro') && O.length === 9,
    `Beeper: periapsis ${((eb.pe - R) / 1e3).toFixed(0)} km, ${api.dvRemaining(b).cur.toFixed(0)} m/s spare · Passenger Orbiter: ${dvP.toFixed(0)} m/s spare in orbit, ${PR.gMax.toFixed(1)} g, cabin ${cabUp.toFixed(0)} K in orbit, peak ${cab.toFixed(0)} K (${PR.bioOK ? 'passenger fine' : PR.pet + ' ' + PR.bioWhy}), ${PR.bioOrbits.toFixed(2)} orbits, ${p.landed ? 'landed' : 'not landed'}; stability at roll out ${cal.toFixed(2)} calibers`);
}

// vehicle-4. Warnings before launch (vehicle session, QUEUE Q48): the Rollout screen says when a design is short of the
// Δv its aim needs (the logbook's best flight to orbit, or ~4,500 m/s before anyone has been there, plus the climb to a
// contract's altitude), and when a crew or a passenger rides with no parachute.
{
  const P = api.PRESETS, PR = api.PROG, B = [{ name: 'The beeper', alt: 0 }], H = [{ name: 'Satellite to 400 km', alt: 400 }], lv = (st, a) => api.launchWarnings(st, a).map(x => x[0]).join();
  const log0 = PR.log; PR.log = {}; const est = [lv(P.Beeper, B), lv(P['Passenger Orbiter'], H), lv(P.Hopper, B), lv(P['Passenger Orbiter'], B)];
  // every reading with an empty logbook is taken before log0 is back: earlier sections leave a best orbit in it (5,000 m/s
  // inside --smoke), which reads the Orbiter short of 400 km instead of tight (Q204)
  const hop = api.launchWarnings(P.Hopper, B), tight = api.launchWarnings(P['Passenger Orbiter'], H);   // the Orbiter carries 400 km since PLAYTEST #121
  PR.log = { orbit: { v: 5600 } }; const best = api.launchWarnings(P.Orbiter, B); PR.log = log0;
  const chute = [api.launchWarnings(['bio', 'rwheel', 't2', 'petrel'], []), api.launchWarnings(['les', 'crew', 't2', 'petrel'], []), api.launchWarnings(P['Passenger Orbiter'], []), api.launchWarnings(P.Beeper, [])];
  const climb = api.dvToAlt(TELLUS, 400), r0 = TELLUS.R + TELLUS.atm + 1e4, r1 = TELLUS.R + 4e5, hand = Math.sqrt(TELLUS.mu / r0) * (Math.sqrt(2 * r1 / (r0 + r1)) - 1) + Math.sqrt(TELLUS.mu / r1) * (1 - Math.sqrt(2 * r0 / (r0 + r1)));
  check('launch warnings: the Beeper is fine for the beeper, the Passenger Orbiter tight for 400 km, the Hopper short; the logbook\'s best sets the need; no chute under a crew or a passenger is flagged',
    est.join('|') === 'ok|warn|warn|ok' && /Short of orbit/.test(hop[0][1]) && /Tight/.test(tight[0][1])
      && best[0][0] === 'warn' && /5,600 m\/s/.test(best[0][1]) && Math.abs(climb - hand) < 1e-6 && climb > 250 && climb < 350
      && /passenger can't come home/.test(chute[0].map(x => x[1]).join()) && /crew can't come home/.test(chute[1].map(x => x[1]).join()) && !chute[2].length && !chute[3].length && api.flightAims().length === 0,
    `${est.join(' / ')}; climb to 400 km ${climb.toFixed(0)} m/s; "${best[0][1]}"`);
}

// vehicle-5. Legs by themselves (vehicle session, QUEUE Q121): a procedure puts the legs down once it's descending within
// 1.5 km of the ground; legs and wings left deployed stay deployed when a vessel is registered and loaded back.
{
  const find = (n, k) => n.k === k ? n : (n.c || []).map(x => find(x, k)).find(Boolean);
  const lander = () => { const d = api.toV2(['pod', 't1', 'wren']); find(d.root, 't1').c.push({ k: 'leg', at: { y: 0.3, a: Math.PI / 4, n: 4, cy: 0.5 }, c: [] }); return d; };
  const R = TELLUS.R, u = [1, 0, 0], g = api.groundAlt(TELLUS, u), at = (h, vz) => { api.t = 0; const s = api.newShip(lander()); api.S = s; api.HOOK.msg = () => {}; s.landed = false;
    s.r = mul(u, R + g + h); s.v = add(api.surfVel(TELLUS, s.r), mul(u, vz)); s.proc = { done: false }; api.autoLegs(s); return api.legsDown(s); };
  const high = at(3000, -20), low = at(1200, -20), rising = at(1200, 20), hand = (() => { api.t = 0; const s = api.newShip(lander()); s.landed = false; s.r = mul(u, R + g + 800); s.v = add(api.surfVel(TELLUS, s.r), mul(u, -20)); api.autoLegs(s); return api.legsDown(s); })();
  const D = new Function(src + 'return {PROG,satRegister,vesselOf,newShip,legOp,legsDown,wingOp,wingsOut,toV2,TELLUS,HOOK,get t(){return simT},set t(v){simT=v}};')();
  D.HOOK.msg = () => {}; const d = D.toV2(['core', 'batt', 't1', 'wren']), fd = (n, k) => n.k === k ? n : (n.c || []).map(x => fd(x, k)).find(Boolean);
  fd(d.root, 't1').c.push({ k: 'leg', at: { y: 0.3, a: 0, n: 3, cy: 0.5 }, c: [] }, { k: 'wpanel', at: { y: 0.8, a: 0.5, n: 2, cy: 0.3 }, c: [] });
  const sat = D.newShip(d), rs = D.TELLUS.R + 3e5; D.legOp(sat, 'down'); D.wingOp(sat, 'out');
  Object.assign(sat, { landed: false, alive: true, r: [rs, 0, 0], v: [0, 0, -Math.sqrt(D.TELLUS.mu / rs)], w: [0, 0, 0] }); D.PROG.sats = []; D.satRegister(sat, { day0: 0 });
  const back = D.PROG.sats.length ? D.vesselOf(D.PROG.sats[0], 0) : null;
  check('legs: a procedure puts them down descending within 1.5 km (not at 3 km, not climbing, not when you fly); legs and wings left out stay out through the register',
    !high && low && !rising && !hand && back && D.legsDown(back) && D.wingsOut(back), `3 km ${high} · 1.2 km down ${low} · climbing ${rising} · by hand ${hand} · reloaded: legs ${back && D.legsDown(back)}, wings ${back && D.wingsOut(back)}`);
}

// vehicle-6. The Docking preset (vehicle session, QUEUE Q78): a docking head on the Orbiter's launcher reaches orbit with its
// gas full, can translate on RCS, and has a computer for Docking SAS on a probe.
{
  const d = api.PRESETS.Docking, s = handAscent(api, d), el = api.elements(s.r, s.v, TELLUS.mu), P = api.PROG, f0 = P.flights, tl = api.TEST.tools;
  const gas = s.parts.filter(p => p.on && p.d.kind === 'gas').reduce((a, p) => a + (p.res.gas || 0), 0), rcs = s.parts.filter(p => p.on && p.d.kind === 'rcs').length;
  P.flights = Math.max(1, f0); api.TEST.tools = false; s.av = api.AV.length - 1; const av = api.avOf(s).name; P.flights = f0; api.TEST.tools = tl;
  check('presets: Docking reaches orbit with both gas bottles full, eight RCS quads and the port on top; its computer gives Docking SAS in the onboard-computer era',
    s.alive && el.pe - TELLUS.R > TELLUS.atm && rcs === 8 && Math.abs(gas - 0.03) < 1e-9 && s.parts.some(p => p.on && p.d.kind === 'port') && av === api.AV[api.AV.length - 1].name && api.designName(d) === 'Docking',
    `periapsis ${((el.pe - TELLUS.R) / 1e3).toFixed(0)} km, ${api.dvRemaining(s).cur.toFixed(0)} m/s spare, ${rcs} quads, ${(gas * 1000).toFixed(0)} kg gas, SAS ${av}`);
}

// vehicle-7. Power, second slice (vehicle session, QUEUE Q131): an RTG gives the same day and night; the budget can be
// worked out for the orbit the flight is aimed at (higher means a shorter shadow); the battery's charge is kept when a
// vessel is registered and loaded back.
{
  const find = (n, k) => n.k === k ? n : (n.c || []).map(x => find(x, k)).find(Boolean);
  const des = (extra) => { const d = api.toV2(['core', 'ant', 't1', 'petrel']); find(d.root, 't1').c.push(...extra); return d; };
  const rt = api.newShip(des([{ k: 'rtg', at: { y: 0.5, a: 0, n: 1, cy: 0.3 }, c: [] }])), B = api.powerBudget(rt);
  api.S = rt; rt.r = mul(api.SUN_DIR, -(TELLUS.R + 3e5)); rt.E = 0; api.powerStep(rt, 10); const night = rt.pGen;
  const wing = api.newShip(des([{ k: 'wpanel', at: { y: 0.5, a: 0, n: 2, cy: 0.3 }, c: [] }])), lo = api.powerBudget(wing), hi = api.powerBudget(wing, { r: TELLUS.R + 1000e3 });
  const D = new Function(src + 'return {PROG,satRegister,vesselOf,newShip,toV2,TELLUS,HOOK,powerStep,get t(){return simT},set t(v){simT=v}};')();
  D.HOOK.msg = () => {}; const sat = D.newShip(['core', 'batt', 'ant', 't1', 'petrel']), rs = D.TELLUS.R + 3e5; D.powerStep(sat, 0); sat.E = 1234567;
  Object.assign(sat, { landed: false, alive: true, r: [rs, 0, 0], v: [0, 0, -Math.sqrt(D.TELLUS.mu / rs)], w: [0, 0, 0] }); D.PROG.sats = []; D.satRegister(sat, { day0: 0 });
  const back = D.PROG.sats.length ? D.vesselOf(D.PROG.sats[0], 0) : null;
  check('power: an RTG gives its 60 W in the shadow (no battery needed for a 5 W antenna); at 1,000 km the shadow is shorter than at low orbit; the charge survives the register',
    B.rtg === 60 && B.ok && B.needWh === 0 && night === 60 && hi.ecl < lo.ecl && hi.alt > 999 && hi.avg > lo.avg && back && back.E === 1234567,
    `RTG ${B.avg} W average, ${night} W at night · shadow ${(lo.ecl * 100).toFixed(0)}% low, ${(hi.ecl * 100).toFixed(0)}% at 1,000 km · charge back ${back && back.E}`);
}

// vehicle-8. A satellite's lifetime in the builder (vehicle session, QUEUE Q141; MIDGAME § Satellites): the design's top
// stage at the aimed orbit, what holding it costs a day (space's holdRate), how long the Δv left after getting there pays
// for it, and when the air brings it down after. Lower is dearer; a few hundred km up a good design outlasts its era.
{
  const B = api.PRESETS.Beeper, L = a => api.satLife(B, a), l110 = L(110), l200 = L(200), l400 = L(400);
  const d2 = JSON.parse(JSON.stringify(B)); d2[0] = 'chute'; const t0 = Date.now(); api.satLife(d2, 400); const ms = Date.now() - t0;
  check('lifetime: holding costs more the lower the orbit (110 km re-enters within a day once it stops); at 400 km the Beeper holds past 20 years; a new design at a seen altitude costs a few ms',
    l110.rate > l200.rate && l200.rate > l400.rate && l110.fall < 1 && l200.days > 365 && isFinite(l200.fall) && l400.days > 20 * 400 && !isFinite(l400.fall) && ms < 50,
    `110 km: ${l110.rate.toFixed(1)} m/s a day, ${l110.days.toFixed(0)} days on ${l110.spare.toFixed(0)} m/s, down in ${(l110.fall * 24).toFixed(0)} h · 200 km: ${l200.rate.toFixed(2)} m/s a day, ${(l200.days / 400).toFixed(1)} years, then down in ${l200.fall.toFixed(0)} days · 400 km: ${l400.rate.toFixed(3)} m/s a day · ${ms} ms`);
}

// vehicle-9. Maneuver node chains (vehicle session, QUEUE Q33): nodes after the first, planned on the trajectory the earlier
// ones leave; a capture node at a moon's periapsis planned before the encounter, kept through the SOI switch; the burn
// started early enough that half its Δv is in by the node (the craft gets lighter, so that's more than half the burn).
{
  const mu = TELLUS.mu, R = TELLUS.R, el = s => api.elements(s.r, s.v, s.body.mu), msgs = []; api.HOOK.msg = m => msgs.push(m);
  // 1. across an SOI change: test 4's transfer geometry turned 12° (a flyby at ~240 km, not an impact), a kick now, then
  // N's next node lands on Selene's periapsis
  api.t = 0; const r = LEO, vc = Math.sqrt(mu / r), vp = Math.sqrt(mu * (2 / r - 2 / (r + SELENE.a))), at = (r + SELENE.a) / 2, tof = Math.PI * Math.sqrt(at ** 3 / mu);
  const d0 = norm(mul(moonPos(tof), -1)), L12 = 12 * Math.PI / 180, dir = [d0[0] * Math.cos(L12) - d0[2] * Math.sin(L12), d0[1], d0[0] * Math.sin(L12) + d0[2] * Math.cos(L12)], tang = cross([0, 1, 0], dir), s = api.newShip(api.PRESETS.Lunar); api.S = s; s.landed = false; s.r = mul(dir, r); s.v = mul(tang, vc);
  s.node = { t: 1, dv: [vp - vc, 0, 0] }; const n2 = api.nodeAddNext(s), P1 = api.nodePlan(s);
  const vrel = P1[1] ? len(P1[1].vN) : 0, rp = P1[1] ? len(P1[1].rN) : 1, want = Math.sqrt(SELENE.mu / rp) * 1.1; if (n2) n2.dv = [want - vrel, 0, 0];
  const E = api.nodePlanEnd(s), eS = E && api.elements(E.r, E.v, SELENE.mu);
  // the SOI switch drops the Tellus node and puts the Selene one up
  const q = { node: { t: 1, dv: [1, 0, 0] }, nodeQ: [{ t: 9e4, dv: [-5, 0, 0], b: 'Selene' }, { t: 9e5, dv: [1, 0, 0], b: 'Tellus' }], body: TELLUS }; msgs.length = 0; api.soiSwitch(q, SELENE, 'Entering');
  check('node chain: the next node after a Selene transfer sits at Selene\'s periapsis, tagged Selene; a retro burn there plans a capture; the SOI switch drops the node placed on the Tellus leg, puts the Selene one up, and keeps a later return node',
    n2 && n2.b === 'Selene' && P1.length === 2 && P1[1].b === SELENE && eS && eS.e < 1 && q.node && q.node.b === 'Selene' && q.nodeQ.length === 1 && q.nodeQ[0].b === 'Tellus' && /maneuver node cleared; the next is up/.test(msgs.join('|')),
    `node 2 at Selene, ${n2 ? ((n2.t - 1) / 3600).toFixed(1) : '?'} h after node 1, periapsis ${((rp - SELENE.R) / 1e3).toFixed(0)} km; capture ${n2 ? n2.dv[0].toFixed(0) : '?'} m/s → e ${eS ? eS.e.toFixed(2) : '?'} · ${msgs.join(' | ')}`);
  // 2. flown: a Hohmann raise from low orbit to 400 km in two nodes, burns started by nodeLead; the end orbit matches the plan
  const r1 = R + 400e3, dv1 = vc * (Math.sqrt(2 * r1 / (r + r1)) - 1), dv2 = Math.sqrt(mu / r1) * (1 - Math.sqrt(2 * r / (r + r1)));
  api.t = 0; const c = api.newShip(['pod', 't2', 'wren']); api.S = c; c.landed = false; c.r = [r, 0, 0]; c.v = [0, 0, -vc]; c.w = [0, 0, 0]; c.q = [0, 0, -Math.SQRT1_2, Math.SQRT1_2]; c.throttle = 0;
  c.node = { t: 600, dv: [dv1, 0, 0] }; api.nodeAddNext(c).dv = [dv2, 0, 0]; const plan = api.elements(api.nodePlanEnd(c).r, api.nodePlanEnd(c).v, mu);
  api.stage(c); c.throttle = 0; c.sas = true; c.sasMode = 'node'; const est = api.nodeBurnTime(c, dv1), lead = api.nodeLead(c, dv1);
  for (let k = 0; k < 4e5 && c.alive && (c.node || c.throttle > 0); k++) { const n = c.node; if (!n) break;
    const go = n.t - api.nodeLead(c, len(api.nodeInfo(c).rem));
    if (!n.burning && api.t < go - 120) { api.advRails(c, Math.min(60, go - 120 - api.t), 10); continue; }
    c.throttle = api.t >= go || n.burning ? 1 : 0; api.advPhys(c); }
  const got = el(c);
  check('node chain flown: a two-node raise to 400 km, each burn led so half its Δv is in by the node, ends within 3 km of the planned orbit; the lead is a little more than half the burn',
    !c.node && Math.abs(got.pe - plan.pe) < 3e3 && Math.abs(got.ap - plan.ap) < 3e3 && Math.abs(plan.pe - r1) < 2e3 && lead > est / 2 && lead < 0.6 * est,
    `planned ${((plan.pe - R) / 1e3).toFixed(1)}×${((plan.ap - R) / 1e3).toFixed(1)} km, flown ${((got.pe - R) / 1e3).toFixed(1)}×${((got.ap - R) / 1e3).toFixed(1)} km; burn 1 ${est.toFixed(0)} s, lead ${lead.toFixed(1)} s (half ${(est / 2).toFixed(1)})`);
}

// vehicle-10. Gates for late parts (vehicle session, QUEUE Q190, Caio 2026-10-10): a late part opens with the mission that
// first needs it (PART_GATE) or with its computing era (d.era); before that it's listed and designable but no launch may
// carry it. Every gate names a real mission that comes no later than the first mission needing the part.
{
  const P = api.PROG, T = api.TEST, keep = { done: P.done, flights: P.flights, day: P.day, tools: T.tools };
  const why = st => api.partLaunchWhy(api.newShip(st).parts), M = id => api.MISSIONS.find(m => m.id === id);
  P.done = {}; P.flights = 1; P.day = 0; T.tools = false;
  const day1 = why(api.PRESETS.Sounding), early0 = ['Hopper', 'Orbiter', 'Beeper', 'Passenger Orbiter', 'Passenger'].filter(n => !why(api.PRESETS[n]));   // the unlock map (Q577): only the Sounding on day 1
  const bay0 = api.partOpen('bay'), arm0 = api.partOpen('arm'), comp0 = api.partOpen('ocomp'), rtg0 = api.partOpen('rtg'), dock0 = why(api.PRESETS.Docking);
  P.done = { weather: true, loads: true, hop: true, orbiter: true }; const early = ['Hopper', 'Orbiter', 'Beeper', 'Passenger Orbiter', 'Sounding', 'Passenger'].filter(n => why(api.PRESETS[n]));
  P.done = { weather: true, loads: true, beeper: true, wxsat: true, tv: true }; const port1 = api.partOpen('port').ok && api.partOpen('hab').ok && !api.partOpen('bay').ok, dock1 = why(api.PRESETS.Docking);
  P.done = { tv: true, station1: true }; const bay2 = api.partOpen('bay').ok && api.partOpen('arm').ok && !api.partOpen('lab').ok;
  T.tools = true; const tl = api.partOpen('lab').ok && api.partOpen('ocomp').ok && !why(api.PRESETS.Docking);
  T.tools = false; P.flights = 0; const sb = !why(api.PRESETS.Docking) || !!(P.own && P.own.chosen);
  Object.assign(P, { done: keep.done, flights: keep.flights, day: keep.day }); T.tools = keep.tools;
  // a gate mission must exist and be reachable no later than the missions that need the part
  const reqs = id => { const m = M(id); return m ? [id, ...(m.req || []).flatMap(reqs)] : [id]; };
  const bad = Object.entries(api.PART_GATE).filter(([k, id]) => !M(id) || !api.PARTS[k]).map(([k]) => k);
  const order = [['hab', 'station1'], ['port', 'station1'], ['lab', 'stationlab'], ['crew', 'padabort'], ['les', 'padabort'], ['beacon', 'selland']]
    .filter(([k, m]) => api.PART_GATE[k] !== m && !reqs(m).includes(api.PART_GATE[k])).map(([k]) => k);
  check('part gates: the Sounding flies from day 1 and the other early presets once chapter 1 and one orbit are done (Q577); the cargo bay and the arm open with "A station", the docking port with "TV for the capital", the computer and RTG with their era; tester tools and a sandbox ignore gates',
    !day1 && !early0.length && !early.length && !bay0.ok && /A station/.test(bay0.why) && !arm0.ok && !comp0.ok && !rtg0.ok && /docking port/.test(dock0) && /onboard computer/.test(dock0)
      && port1 && !/docking port/.test(dock1) && /onboard computer/.test(dock1) && bay2 && tl && sb && !bad.length && !order.length,
    `day 1: Sounding ${day1 || 'open'}, others open on day 1: ${early0.join(', ') || 'none'}; after chapter 1 blocked: ${early.join(', ') || 'none'}; day 1 Docking: "${dock0}"; after the beeper: "${dock1}"; bad gates ${bad.join(',') || 'none'}; out of order ${order.join(',') || 'none'}`);
}

// vehicle-11. Every part says what it does (vehicle session, QUEUE Q248; PLAYTEST #46): the palette's card has a sentence
// for every listed part (its own, its 1.25 m sibling's, or its kind's) and a spec sheet with mass, size and price.
{
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const D = new Function(src + 'let stackDef=null;' + bsrc + ';return {PARTS,BLD};')();
  const listed = Object.keys(D.PARTS).filter(k => !D.PARTS[k].radialOnly);
  const mute = listed.filter(k => D.BLD.partInfo(D.PARTS[k]).length < 20);
  const thin = listed.filter(k => { const L = D.BLD.partSpecs(D.PARTS[k]).map(r => r[0]); return !L.includes('mass') || !L.includes('size') || (D.PARTS[k].kind === 'engine' && !L.includes('Isp')); });
  check('part cards: every listed part has a sentence and a spec sheet (engines with Isp)', !mute.length && !thin.length && listed.length > 40,
    `${listed.length} parts; no sentence: ${mute.join(', ') || 'none'}; thin sheet: ${thin.join(', ') || 'none'}`);
}

// vehicle-12. The player's designs (vehicle session, Caio 2026-10-11): every launch files its design under PROG.designs.launched
// (one entry per distinct design, newest first, its launch count); a design saved under a name is kept, the same name
// replaces it; parked parts never count as a different launched design.
{
  const P = api.PROG, keep = P.designs; P.designs = {};
  const cp = x => JSON.parse(JSON.stringify(x)), orb = api.toV2(cp(api.PRESETS.Orbiter)), parked = cp(orb);
  parked.park = [{ n: { k: 't1', c: [] }, p: [3, 0, 0] }];
  api.designLaunched(api.PRESETS.Orbiter); api.designLaunched(api.PRESETS.Beeper); api.designLaunched(orb); api.designLaunched(parked);
  const L = api.designLib(), first = L.launched[0];
  api.designSave('Mine', orb); api.designSave('Mine', api.PRESETS.Beeper); api.designSave('', api.PRESETS.Hopper);
  const ok = L.launched.length === 2 && first.name === 'Orbiter' && first.n === 3 && !first.stack.park && L.launched[1].name === 'Beeper'
    && L.saved.length === 2 && L.saved.find(e => e.name === 'Mine').stack[0] === 'cone' && L.saved.some(e => e.name === 'Hopper');
  check('design library: launches file their designs (one per design, newest first, counted; parked parts ignored); saving a name keeps it, the same name replaces it',
    ok, `launched ${L.launched.map(e => `${e.name}×${e.n}`).join(', ')}; saved ${L.saved.map(e => e.name).join(', ')}`);
  P.designs = keep;
}

// vehicle-13. Why a landed rocket blew up (vehicle session, QUEUE Q264; PLAYTEST #64): a tall stack on its engine bell tips over if it
// touches down drifting sideways faster than tipSpeed (the swing about its stance's edge lifts the centre of mass over it), and past
// 60° it is destroyed a few seconds after touchdown. The model and the formula agree; the loss keeps its cause for the Debrief.
{
  const msg0 = api.HOOK.msg, st = api.PRESETS.Hopper, vt = api.standSpeed(api.newShip(st), TELLUS.mu / TELLUS.R ** 2);
  const drop = vx => { api.t = 0; const s = api.newShip(st); api.S = s; api.HOOK.msg = () => {}; s.landed = false; s.sas = false; s.throttle = 0;
    const f = api.localFrame(s.r); s.r = add(s.r, mul(f.up, 0.1)); s.v = add(api.surfVel(TELLUS, s.r), add(mul(f.up, -1), mul(f.e, vx)));
    for (let i = 0; i < 20 / api.DT && s.alive && !s.landed; i++) api.physStep(s, api.DT); return s; };
  const slow = drop(0.75 * vt), fast = drop(1.15 * vt), out = api.debOutcome(fast, fast.rec);
  check('topple (Q264): the Hopper stands drifting ~0.9 m/s; below it lands, above it topples, and the Debrief says why',
    vt > 0.8 && vt < 1 && slow.landed && !fast.alive && /drifting .* tips over past/.test(fast.lossWhy || '') && out.d.startsWith(fast.lossWhy),
    `tips past ${vt.toFixed(2)} m/s; at ${(0.75 * vt).toFixed(2)} ${slow.landed ? 'landed' : 'not landed'}; at ${(1.15 * vt).toFixed(2)}: ${out.d}`);
  api.HOOK.msg = msg0;
}

// vehicle-14. The Touchdown quote for what lands (vehicle session, QUEUE Q325): the stack after its drops (a capsule under its chute),
// or, with legs, before the drop that leaves them behind (a descent stage stays on the moon); on Selene the same stack stands ~0.41×
// the drift (tipSpeed goes as √g). Quoting leaves the ship as it was.
{
  const gT = TELLUS.mu / TELLUS.R ** 2, gS = SELENE.mu / SELENE.R ** 2, ps = api.newShip(api.PRESETS.Passenger), cm0 = ps.cm.slice(), m0 = ps.mass;
  const P = api.landStance(ps, gT), Pm = api.landStance(ps, gS), P0 = api.landStance(ps, gT, 0), built = api.standSpeed(ps, gT);
  const fd = (n, k) => n.k === k ? n : n.c.map(c => fd(c, k)).find(Boolean), d = api.toV2(['pod', 't1', 'wren', 'dec', 't2', 'wren']);
  fd(fd(d.root, 'dec'), 't2').c.push({ k: 'leg', at: { y: 0.3, a: Math.PI / 4, n: 4, cy: 0.5 }, c: [] });
  const ls = api.newShip(d), L = api.landStance(ls, gS), drops = ls.events.some(e => e.decouple.length);
  check('touchdown quote (Q325): what lands after its drops, legs keep their stage, Selene ×0.41, the ship untouched',
    P.n < P.of && P.v > 1.5 * built && P0.n === P0.of && Math.abs(Pm.v / P.v - Math.sqrt(gS / gT)) < 0.01 &&
    drops && L.legs && L.n === L.of && ps.mass === m0 && ps.cm.every((x, i) => x === cm0[i]),
    `Passenger: ${P.n} of ${P.of} parts land on ${P.on}, ${P.v.toFixed(2)} m/s (built ${built.toFixed(2)}), Selene ×${(Pm.v / P.v).toFixed(3)}; lander ${L.n} of ${L.of} on Selene ${L.v.toFixed(2)} m/s`);
}

// vehicle-15. Staging by drag and drop (vehicle session, QUEUE Q249; PLAYTEST #47): stgEdit moves an action into another stage,
// gives it a stage of its own between two, merges a stage into another and moves a stage; the merged stage fires all of its
// actions in one press (one event that drops and lights together).
{
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const D = new Function(src + 'let stackDef=null;' + bsrc + ';return {toV2,assemble,PRESETS,BLD};')();
  const E = D.BLD.stgEdit, L = [['a', 'b'], ['c'], ['d', 'e']], J = x => JSON.stringify(x);
  const cases = [
    [E(L, { atom: [0, 1] }, { row: 2 }), [['a'], ['c'], ['d', 'e', 'b']]],    // an action dragged onto stage 3
    [E(L, { atom: [2, 0] }, { gap: 1 }), [['a', 'b'], ['d'], ['c'], ['e']]],  // between stages 1 and 2: a stage of its own
    [E(L, { atom: [1, 0] }, { gap: 3 }), [['a', 'b'], ['d', 'e'], ['c']]],    // past the end; its old stage, now empty, goes
    [E(L, { stage: 1 }, { row: 0 }), [['a', 'b', 'c'], ['d', 'e']]],           // stage 2 merged into stage 1
    [E(L, { stage: 0 }, { gap: 3 }), [['c'], ['d', 'e'], ['a', 'b']]],         // stage 1 moved to the end
    [E(L, { stage: 2 }, { row: 2 }), L]];                                       // onto itself: nothing
  const bad = cases.filter(([g, w]) => J(g) !== J(w)).map(([g]) => J(g));
  const cp = x => JSON.parse(JSON.stringify(x)), heavy = () => { const d = D.toV2(cp(D.PRESETS.Heavy)); D.BLD.ensureIds(d); return d; };
  const A0 = D.assemble(heavy()), ids = A0.stages.map(s => s.map(a => a.id)), h = heavy(); h.stg = E(ids, { stage: 1 }, { row: 0 });
  const A1 = D.assemble(h), e0 = A1.events[0];
  check('staging by drag and drop (Q249): actions and stages move, merge and split; a merged stage fires all its actions at once',
    !bad.length && L.length === 3 && A1.custom && A1.events.length === A0.events.length - 1 && e0.ignite.length === A0.events[0].ignite.length + A0.events[1].ignite.length && e0.decouple.length === A0.events[1].decouple.length,
    `${bad.length ? 'wrong: ' + bad.join(' ') + ' · ' : ''}Heavy ${A0.stages.length} stages → ${A1.stages.length}; stage 1 now: ${A1.stages[0].map(a => a.label).join(' + ')}`);
}

// vehicle-16. Deploy in the Assembly (vehicle session, QUEUE Q328; PLAYTEST #79): a leg, a solar wing or a cargo bay set out on
// the design (n.dep, every symmetric copy) rolls out that way: legs down, wings out, doors open. The Rollout warns of each; the
// design keeps its procedures (procKey ignores dep). Flown up deployed, the wings tear off in thick air and the rocket flies on.
{
  const fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean), mk = dep => {
    const d = api.toV2(['core', 't1', 'bay', 'pod', 't2', 'kestrel']), t = fd(d.root, 't2');
    t.c.push({ k: 'leg', at: { y: 0.3, a: Math.PI / 4, n: 4, cy: 0.5 }, c: [] }, { k: 'wpanel', at: { y: 1, a: 0, n: 2 }, c: [] });
    if (dep) for (const k of ['leg', 'wpanel', 'bay']) fd(d.root, k).dep = true; return d; };
  // the clock first: newShip lands the craft at the pad's place at the current time, so a clock set to 0 afterwards puts the
  // planet somewhere else under it (R5: after an earlier section left simT large, the first step struck the ground at 6 km/s)
  api.t = 0;
  const d0 = mk(false), d1 = mk(true), s0 = api.newShip(d0), s1 = api.newShip(d1), of = (s, f) => s.parts.filter(p => f(p.d));
  const L = of(s1, d => d.kind === 'leg'), Wg = of(s1, d => d.wing), B = of(s1, d => d.kind === 'bay')[0];
  const wn = d => api.launchWarnings(d).filter(([k, x]) => /at launch/.test(x)).length;
  const stowed = !s0.parts.some(p => p.dep || p.open) && wn(d0) === 0;
  const out = L.length === 4 && L.every(p => p.dep) && Wg.length === 2 && Wg.every(p => p.dep) && B.open && !s1.parts.some(p => p.inBay && p.inBay.open === false);
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; api.S = s1; api.stage(s1); s1.throttle = 1;
  let qx = 0; for (let i = 0; i < 60 / api.DT && s1.alive && Wg.some(p => p.on); i++) { api.advPhys(s1); qx = Math.max(qx, s1.qdyn); }
  api.HOOK.msg = msg0;
  check('deploy in the Assembly (Q328): legs, wings and doors roll out as left, the Rollout warns, procedures kept; wings torn off on the way up',
    stowed && out && wn(d1) === 3 && api.procKey(d0) === api.procKey(d1) && api.procKey(d1) !== JSON.stringify(d1) && s1.alive && !Wg.some(p => p.on),
    `stowed ${stowed}; deployed: ${L.filter(p => p.dep).length}/4 legs, ${Wg.filter(p => p.dep).length}/2 wings, bay ${B.open ? 'open' : 'shut'}; ${wn(d1)} warnings; flown: ${s1.alive ? 'alive' : 'lost'}, wings ${Wg.filter(p => p.on).length} left at ${(qx / 1000).toFixed(2)} kPa`);
}

// vehicle-17. The payload fairing (vehicle session, QUEUE Q337; PROBES § 3.5): its shell encloses what stands on its ring within its
// outline, so those parts are out of the air (no outline, no heating) and its shell's mass rides along; a staging press after the
// first stage drops the shell in two halves (the mass goes, the payload meets the air). Too short a shell: the top pokes out, and
// the Rollout says so. The 2.5 m fairing, its length from the design node, and the halves as debris.
{
  const D = new Function(src + 'return {toV2,newShip,stage,shielded,launchWarnings,HOOK,debris,PARTS,geom,simT};')();
  const pay = ['ant', 'cam', 'sci', 'sci', 'core', 'fair', 't2', 'petrel', 'dec', 't8', 'kestrel'], fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean), mk = fl => { const d = D.toV2(pay.slice()); if (fl) fd(d.root, 'fair').fl = fl; return d; };
  const msg0 = D.HOOK.msg, deb0 = D.HOOK.debris; let deb = 0; D.HOOK.msg = () => {}; D.HOOK.debris = () => { deb++; }; D.HOOK.rebuild = D.HOOK.rebuild || (() => {});
  const s = D.newShip(mk()), F = s.parts.find(p => p.d.kind === 'fair'), inn = s.parts.filter(p => p.inFair === F), names = inn.map(p => p.d.key).sort().join(',');
  const shield0 = inn.length && inn.every(p => D.shielded(p)), m0 = s.mass, fi = s.events.findIndex(e => e.fair), sep = s.events.findIndex(e => e.decouple.length);
  const warn0 = D.launchWarnings(mk()).filter(([k, x]) => /out of the fairing/.test(x)).length;
  for (let i = 0; i < fi; i++) D.stage(s);
  const m1 = s.mass; D.stage(s);
  const dropped = F.fj && F.xm === 0 && Math.abs(m1 - s.mass - F.d.fm * F.fl * 1000) < 1 && inn.every(p => !D.shielded(p)) && deb === 3;
  const short = D.newShip(mk(2)), Fs = short.parts.find(p => p.d.kind === 'fair'), innS = short.parts.filter(p => p.inFair === Fs).length, warnS = D.launchWarnings(mk(2)).filter(([k, x]) => /out of the fairing/.test(x)).length;
  const big = D.newShip(D.toV2(['cam', 'core', 'fair25', 'T16', 'albatross'])), Fb = big.parts.find(p => p.d.kind === 'fair');
  D.HOOK.msg = msg0; D.HOOK.debris = deb0;
  check('payload fairing (Q337): the payload inside is out of the air, the shell drops after stage 1 in two halves, a short shell warns',
    names === 'ant,cam,core,sci,sci' && shield0 && Math.abs(F.fl - 3) < 1e-9 && fi === sep + 1 && warn0 === 0 && dropped && innS < inn.length && warnS === 1 && Fb && Math.abs(Fb.fl - 6) < 1e-9 && big.parts.filter(p => p.inFair === Fb).length === 2,
    `inside: ${names} (shielded ${shield0}); fairing event ${fi} after separation ${sep}; dropped ${dropped} (debris ${deb}); a 2 m shell holds ${innS}, ${warnS} warning; 2.5 m: ${Fb ? Fb.fl : '-'} m, ${big.parts.filter(p => p.inFair === Fb).length} inside`);
}

// vehicle-18. Side antennas and side boxes (vehicle session, QUEUE Q337; PROBES § 3.1–3.2): a boom antenna rides folded (it fits in
// a fairing, the radio is at whip gain), P unfolds it with the wings (gain ×5; out at launch, the Rollout warns and it no longer
// fits), and thick air tears it off while out. The whip is a side antenna at whip gain; the side camera and instrument package
// count as a camera and instruments, off the axis (the centre of mass moves).
{
  const D = new Function(src + 'return {toV2,newShip,antOf,wingOp,launchWarnings,HOOK,advPhys,stage,khUse,PROG,TEST,S:null};')();
  const fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  const mk = (dep, side) => { const d = D.toV2(['core', 'sci', 'fair', 't2', 'petrel', 'dec', 't8', 'kestrel']), c = fd(d.root, 'sci');
    c.c.push({ k: 'bant', at: { y: 0.35, a: 0, n: 1 }, c: [] }); if (dep) fd(d.root, 'bant').dep = true;
    if (side) { const t = fd(d.root, 't2'); t.c.push({ k: 'scam', at: { y: 1, a: Math.PI / 2, n: 1 }, c: [] }, { k: 'whip', at: { y: 1.5, a: Math.PI, n: 1 }, c: [] }); }
    return d; };
  const msg0 = D.HOOK.msg; let msgs = []; D.HOOK.msg = m => msgs.push(m); D.HOOK.rebuild = D.HOOK.rebuild || (() => {}); D.HOOK.debris = D.HOOK.debris || (() => {});
  const s = D.newShip(mk()), b = s.parts.find(p => p.d.key === 'bant'), g0 = D.antOf(s.parts).G, fits = !!b.inFair;
  for (const p of s.parts) if (p.profF) p.fj = true;   // the shell jettisoned: nothing unfolds inside it (Q410)
  D.wingOp(s, 'out'); const g1 = D.antOf(s.parts).G, said = msgs.includes('Antennas out');
  const sd = D.newShip(mk(true)), bd = sd.parts.find(p => p.d.key === 'bant'), w = D.launchWarnings(mk(true)).some(([k, x]) => /^Boom antenna deployed at launch/.test(x));
  const reg = D.antOf([{ k: 'bant' }, { k: 'whip' }]).G;   // a registry entry's shape: unfolded in orbit
  // flown up unfolded and without a fairing in the way, it tears off
  const f = mk(true); fd(f.root, 'fair').k = 'dec'; const sf = D.newShip(f), bf = sf.parts.find(p => p.d.key === 'bant'); D.S = sf; D.stage(sf); sf.throttle = 1;
  for (let i = 0; i < 4000 && sf.alive && bf.on; i++) D.advPhys(sf);
  const sc = D.newShip(mk(false, true)), s0 = D.newShip(mk(false, false)), cams = sc.parts.filter(p => p.on && p.d.kind === 'cam').length, ants = sc.parts.filter(p => p.d.kind === 'ant').length, off = Math.hypot(sc.cm[0], sc.cm[2]);
  const kh0 = D.PROG.kh; D.PROG.kh = { cam: { use: 0.87, reg: {} } }; const kin = !D.TEST.kh ? D.khUse('scam') === 0.87 && D.khUse('cam') === 0.87 : true; D.PROG.kh = kh0;
  D.HOOK.msg = msg0;
  check('side antennas and boxes (Q337): a boom antenna folded fits the fairing at whip gain, unfolds to ×5, warns and tears off out in air; side camera counts, CoM moves',
    fits && g0 === 1 && g1 === 5 && said && !bd.inFair && w && reg === 5 && !bf.on && sf.alive && cams === 1 && ants === 2 && off > 1e-3 && Math.hypot(s0.cm[0], s0.cm[2]) < off && kin,
    `folded: in fairing ${fits}, gain ${g0}; unfolded ${g1} (${said ? 'said' : 'silent'}); out at launch: fits ${!!bd.inFair}, warned ${w}; registry gain ${reg}; flown out: ${bf.on ? 'still on' : 'torn off'}; side camera ${cams}, antennas ${ants}, CoM off axis ${(off * 100).toFixed(1)} cm; side camera shares the camera's know-how ${kin}`);
}

// vehicle-19. Trim (vehicle session, QUEUE Q337; PROBES § 4): the steering a stage spends holding course against thrust that
// misses its centre of mass. A symmetric rocket spends nothing; a camera on one side a little; a tank on one side much more; a
// single booster on one side more than it has, and the Rollout warns.
{
  const fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  const mk = add => { const d = api.toV2(['core', 't2', 'petrel', 'dec', 't8', 'kestrel']); if (add) fd(d.root, 't8').c.push(add); return d; };
  const T = d => api.trimOf(api.newShip(d)), W = d => api.launchWarnings(d).some(([k, x]) => /can't hold its course/.test(x));
  const sym = T(mk()), cam = T(mk({ k: 'scam', at: { y: 6, a: 0, n: 1 }, c: [] })), tank = T(mk({ k: 't2', at: { y: 4, a: 0, n: 1 }, c: [] }));
  const bst = mk({ k: 't4', at: { y: 4, a: 0, n: 1, dec: true }, c: [{ k: 'kestrel', at: 'd', c: [] }] }), B = T(bst);
  check('trim (Q337): symmetric ~0, a side camera a little, a side tank more, one side booster past what it can steer (warned)',
    sym.f < 0.01 && cam.f > sym.f && tank.f > cam.f && B.f > 0.6 && W(bst) && !W(mk()),
    `symmetric ${(sym.f * 100).toFixed(1)}%, side camera ${(cam.f * 100).toFixed(1)}% (${(cam.miss * 100).toFixed(1)} cm), side tank ${(tank.f * 100).toFixed(0)}%, one booster ${(B.f * 100).toFixed(0)}% (stage ${B.k}, ${(B.miss * 100).toFixed(0)} cm)`);
}

// vehicle-20. Builder notes from Caio's testing (2026-10-12): the side boxes fit inside a payload fairing on a 1.25 m stack (they
// used to stick out past its bulge), and on the narrow octagonal frame; the stack camera is a short drum now.
{
  const fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean), SIDE = ['scam', 'ssci', 'sbatt', 'scomp'];
  const d = api.toV2(['core', 'oct', 'sci', 'fair', 't2', 'petrel', 'dec', 't8', 'kestrel']);
  SIDE.forEach((k, i) => { fd(d.root, 'sci').c.push({ k, at: { y: 0.24, a: i * Math.PI / 2, n: 1 }, c: [] }); fd(d.root, 'oct').c.push({ k, at: { y: 0.25, a: i * Math.PI / 2 + 0.4, n: 1 }, c: [] }); });
  const s = api.newShip(d), side = s.parts.filter(p => SIDE.includes(p.d.key)), out = side.filter(p => !p.inFair).map(p => p.d.key + (p.host && p.host.d ? '@' + p.host.d.key : ''));
  const o = s.parts.find(p => p.d.key === 'oct');
  check('builder notes: side boxes fit a payload fairing on a 1.25 m stack and on the octagonal frame; the frame is 0.8 m across; the camera is 0.3 m tall',
    side.length === 8 && !out.length && o && o.d.r === 0.4 && api.PARTS.cam.h === 0.3,
    `side boxes ${side.length}, outside the fairing: ${out.join(', ') || 'none'}; frame r ${o && o.d.r}; camera ${api.PARTS.cam.h} m`);
}

// vehicle-21. Later stages in the air (vehicle session, QUEUE Q342 / PLAYTEST #82): a satellite's upper stage with a payload
// fairing up front, dropped at ~34 km and ~13 kPa by a small first stage, goes end over end (the fairing's joints never break:
// the tumble is what Caio saw). airSep finds where each fresh stage lights on a standard ascent and whether it holds there:
// short of steering (the satellite); a reaction wheel or steerable fins on the upper stage fix it (the wheel only since the SAS
// cancels the air's torque, v1.165); the presets hold; a booster drop isn't a fresh stage. Flown in attitude hold on the pitch
// program (6–11° off its path at separation): the satellite tumbles; with steerable fins on its upper stage it doesn't.
{
  const L = ['t2', 'petrel', 'dec', 't8', 'fins', 'kestrel'], sat = api.toV2(['core', 'batt', 'sci', 'cam', 'fair', ...L]), whl = api.toV2(['core', 'rwheel', 'batt', 'sci', 'cam', 'fair', ...L]),
    cf = api.toV2(['core', 'batt', 'sci', 'cam', 'fair', 't2', 'cfins', 'petrel', 'dec', 't8', 'fins', 'kestrel']);
  const A = d => api.airSep(d)[0] || {}, a = A(sat), w = A(whl), c = A(cf), warned = api.launchWarnings(sat).some(([k, x]) => /end over end/.test(x));
  const presets = ['Orbiter', 'Beeper', 'Passenger Orbiter', 'Probe', 'Heavy', 'Crossfeed', 'Lunar', 'Sample Return'].filter(n => api.airSep(api.PRESETS[n]).some(x => !x.holds));
  const heavy = api.airSep(api.PRESETS.Heavy)[0];   // its boosters drop at ~19 km off a lit core: the stage checked is the upper one, high up
  const fly = d => { const AS = api.TELLUS.atm / 7e4; api.t = 0; const s = api.newShip(d); api.S = s; s.av = 2; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
    let tS = null, mx = 0; for (let k = 0; k < 60000 && s.alive; k++) { const f = api.localFrame(s.r), h = api.len(s.r) - api.TELLUS.R;
      { const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180; s.hold = api.norm(api.add(api.mul(f.e, Math.cos(r)), api.mul(f.up, Math.sin(r)))); }
      if (api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) { const dec = s.events[s.evIdx].decouple.length; api.stage(s); if (dec && tS == null) tS = api.t; }
      if (tS != null && api.t > tS + 0.1 && s.qdyn > 500) mx = Math.max(mx, s.aoa); if (tS != null && api.t > tS + 10) break; api.advPhys(s); }
    return { sep: tS != null, aoa: mx * 180 / Math.PI }; };
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; const fs = fly(sat), fc = fly(cf); api.HOOK.msg = msg0;
  check('later stages in the air (Q342): the fairing satellite\'s upper stage flips at ~34 km (short of steering), warned; a wheel or steerable fins hold; presets hold; flown in attitude hold: it tumbles, with fins it doesn\'t',
    a.k === 2 && !a.holds && a.why === 'auth' && a.h > 25e3 && a.h < 45e3 && a.q > 8e3 && a.q < 18e3 && a.fair && warned && w.holds && c.holds && !presets.length && heavy && heavy.h > 45e3
      && fs.sep && fs.aoa > 60 && fc.sep && fc.aoa < 20,
    `satellite: stage ${a.k} at ${(a.h / 1e3).toFixed(0)} km ${(a.q / 1e3).toFixed(1)} kPa, ${a.holds ? 'holds' : 'flips (' + a.why + ')'}, warned ${warned}; with a wheel ${w.holds ? 'holds' : 'flips'}; steerable fins ${c.holds ? 'hold' : 'flip'}; presets flagged: ${presets.join(', ') || 'none'}; Heavy's checked stage at ${heavy && (heavy.h / 1e3).toFixed(0)} km; flown: ${fs.aoa.toFixed(0)}° after separating, with fins ${fc.aoa.toFixed(0)}°`);
}

// vehicle-22. A fast rocket's own max-q (vehicle session, QUEUE Q347 / PLAYTEST #84): four boosters push a satellite launcher
// through thick air so fast its dynamic pressure peaks near 75 kPa, three times the 25 kPa design case, and the decoupler under
// the upper stage's Petrel snapped (flown: 102%). The Assembly's max-q case now uses the design's own peak on the standard
// ascent when it's higher (the Orbiter's estimate matches its flight's 33 kPa), names the joint and suggests an interstage
// decoupler, which carries the load round the engine (the same rocket with one: about half).
{
  const top = ['core', 'batt', 'sci', 'cam', 'fair', 't2', 'petrel'], rad = { k: 'kestrel', rad: { n: 4, dec: true, stack: ['cone', 't4', 'kestrel'] } };
  const four = api.toV2([...top, 'dec', 't8', 'fins', rad]), ist = api.toV2([...top, 'istage', 't8', 'fins', rad]);
  const A = d => api.analyze(api.newShip(d)).mq, a = A(four), b = A(ist), o = api.ascentEst(api.PRESETS.Orbiter), fix = api.jointFix(a.cert, a.own);
  check('a fast rocket\'s own max-q (Q347): four boosters peak near 75 kPa, the decoupler joint near its rating, an interstage suggested and about halving it; the Orbiter\'s estimate ~33 kPa',
    a.own && a.q > 60e3 && a.q < 90e3 && a.cert.frac > 0.75 && /dec/.test(a.cert.p.d.key + a.cert.p.parent.d.key) && /interstage/.test(fix) && b.cert.frac < 0.6 * a.cert.frac && o.qMax > 30e3 && o.qMax < 37e3,
    `four boosters: max-q ${(a.q / 1e3).toFixed(0)} kPa M${a.M.toFixed(1)}, ${(a.cert.frac * 100).toFixed(0)}% ${a.cert.kind} at ${a.cert.p && a.cert.p.d.key + '/' + a.cert.p.parent.d.key}; "${fix}"; with an interstage ${(b.cert.frac * 100).toFixed(0)}%; Orbiter ${(o.qMax / 1e3).toFixed(1)} kPa`);
}

// vehicle-23. Fin sizes (vehicle session, QUEUE Q348 / PLAYTEST #85): a radial or steerable fin's node may carry fz, a step up
// (0.9, 1.35, 2 m span). The plate scales; mass, shear and price by area; the root's bending rating by k³. Four 2 m radial fins
// at the foot of the fairing satellite's upper stage (Q342) make it about neutral, so it holds in the air; flown in attitude
// hold on the pitch program (the hard case, 6–11° off its path at separation) it stays on course through max-q and past
// separation. (Before the SAS cancelled the air's torque, v1.165, fins that big up top tipped the whole rocket over at max-q.)
{
  const f = (x, k) => x.k === k ? x : (x.c || []).map(c => f(c, k)).find(Boolean);
  const sat = fz => { const d = api.toV2(['core', 'batt', 'sci', 'cam', 'fair', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel']), n = { k: 'rfin', at: { y: 0.45, a: Math.PI / 4, n: 4 }, c: [] }; if (fz) n.fz = fz; f(d.root, 't2').c.push(n); return d; };
  const b = api.PARTS.rfin, z = api.finDef(b, 2), k = api.FIN_SZ[2].k, s0 = api.newShip(sat(0)), s2 = api.newShip(sat(2)), p2 = s2.parts.find(p => p.d.kind === 'rfin');
  const scale = Math.abs(z.span / b.span - k) < 1e-9 && Math.abs(z.m / b.m - k * k) < 1e-9 && Math.abs(z.B / b.B - k ** 3) < 1e-9 && z.key === 'rfin' && api.finDef(b, 0) === b && p2.d === z;
  const c0 = api.vesselCost(s0.parts).cost, c2 = api.vesselCost(s2.parts).cost, a0 = api.airSep(sat(0))[0], a2 = api.airSep(sat(2));
  const fly = d => { const AS = api.TELLUS.atm / 7e4; api.t = 0; const s = api.newShip(d); api.S = s; s.av = 2; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
    let tS = null, mx = 0; for (let i = 0; i < 60000 && s.alive; i++) { const fr = api.localFrame(s.r), h = api.len(s.r) - api.TELLUS.R;
      const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180; s.hold = api.norm(api.add(api.mul(fr.e, Math.cos(r)), api.mul(fr.up, Math.sin(r))));
      if (api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) { const dec = s.events[s.evIdx].decouple.length; api.stage(s); if (dec && tS == null) tS = api.t; }
      if (s.qdyn > 500 && (tS == null || api.t > tS + 0.1)) mx = Math.max(mx, s.aoa); if (tS != null && api.t > tS + 10) break; api.advPhys(s); }
    return { sep: tS != null, aoa: mx * 180 / Math.PI, alive: s.alive }; };
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; const fl = fly(sat(2)); api.HOOK.msg = msg0;
  check('fin sizes (Q348): a 2 m radial fin scales span x2.2, mass by area, root bending by k^3, costs more; four on the satellite upper stage hold it in the air, and flown in attitude hold it stays on course through max-q and separation',
    scale && c2 > c0 && !a0.holds && a2.length === 1 && a2[0].holds && a2[0].cal > a0.cal && fl.sep && fl.alive && fl.aoa < 20,
    `2 m: span ${z.span.toFixed(2)} m, ${(z.m * 1000).toFixed(0)} kg, B ${z.B.toFixed(0)} kN·m; cost ${c0.toFixed(1)}M → ${c2.toFixed(1)}M; stage 2 ${a0.holds ? 'holds' : 'flips'} (cal ${a0.cal.toFixed(2)}) → ${a2.map(a => (a.holds ? 'holds' : 'flips') + ' (cal ' + a.cal.toFixed(2) + ')').join(', ')}; flown ${fl.aoa.toFixed(0)}° at worst`);
}

// vehicle-24. The SAS cancels the air's torque (vehicle session, QUEUE Q382, Caio: "the other designs are also flipping"): the
// stock Beeper, flown on the gyro autopilot in attitude hold along the pitch program, used to go end over end the moment its
// upper stage separated (~38 km, ~9 kPa): the air hit the light unstable stage with ~13 kN·m at once, and a rate loop only
// answers once the craft turns, so its 15 kN·m wheel came in too late. With the last step's aero moment fed forward it holds.
{
  const fly = (d, av) => { const AS = api.TELLUS.atm / 7e4; api.t = 0; const s = api.newShip(d); api.S = s; s.av = av; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
    let tS = null, mx = 0; for (let i = 0; i < 60000 && s.alive; i++) { const fr = api.localFrame(s.r), h = api.len(s.r) - api.TELLUS.R;
      const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180; s.hold = api.norm(api.add(api.mul(fr.e, Math.cos(r)), api.mul(fr.up, Math.sin(r))));
      if (api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) { const dec = s.events[s.evIdx].decouple.length; api.stage(s); if (dec && tS == null) tS = api.t; }
      if (tS != null && api.t > tS + 0.1 && s.qdyn > 500) mx = Math.max(mx, s.aoa); if (tS != null && api.t > tS + 15) break; api.advPhys(s); }
    return { sep: tS != null, aoa: mx * 180 / Math.PI }; };
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; const g = fly(api.PRESETS.Beeper, 0), c = fly(api.PRESETS.Beeper, 2); api.HOOK.msg = msg0;
  check('SAS cancels the air\'s torque (Q382): the Beeper flown through separation in attitude hold stays on course, gyro autopilot and guidance computer alike',
    g.sep && c.sep && g.aoa < 30 && c.aoa < 30, `after separating: gyro ${g.aoa.toFixed(0)}°, guidance computer ${c.aoa.toFixed(0)}° at worst`);
}

// vehicle-25. A working satellite, and the wheels' storage in the air (vehicle session, Caio: "a satellite that doesn't tip over
// during ascent and is also viable"). The Satellite preset (core, battery, wheel, a long octagonal frame with two wings, a whip,
// a camera and an instrument package, in a fairing on the Orbiter's launcher) shows no warnings, draws its antenna and camera's
// 15 W, and flies to orbit on the probe autopilot with Δv to spare, pointing prograde and 10° below it. (Balanced on the bench, Q416,
// with its instrument package opposite the camera, it tumbles once on the pitch program in attitude hold, ~14° off, but makes orbit.)
// The same payload on a 4 t upper stage lights at ~25 km: holding 5° off fills its wheel in a few seconds though its torque is
// in hand, and flown 5° below prograde it goes over; the builder now says so (why 'store'), and gives the preset's limit (~7°).
{
  const sat = api.PRESETS.Satellite, W = api.launchWarnings(sat), a = api.airSep(sat)[0], pb = api.powerBudget(api.newShip(sat)), kinds = api.newShip(sat).parts.map(p => p.d.kind);
  const t4 = (() => { const d = JSON.parse(JSON.stringify(sat)), f = n => n.k === 't2' ? n : (n.c || []).map(f).find(Boolean); f(d.root).k = 't4'; return d; })(), b = api.airSep(t4)[0];
  const AS = TELLUS.atm / 7e4, tgt = TELLUS.atm + 10000;
  // mode 'pro': the pitch program to 10 km, then prograde; 'hold': the program in attitude hold all the way; 'lag5': 5° below prograde from 10 km
  const fly = (d, mode, stopAfterSep = 0) => { api.t = 0; const s = api.newShip(d); api.S = s; s.av = 1; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
    let phase = 'up', tS = null, mx = 0; for (let k = 0; k < 400000 && s.alive; k++) { const el = elements(s.r, s.v, TELLUS.mu), h = len(s.r) - TELLUS.R, f = api.localFrame(s.r);
      if (phase === 'up') { if (mode === 'pro' && h > 10000 * AS) s.sasMode = 'pro';
        else if (/^lag/.test(mode) && h > 10000 * AS) { const v = norm(s.v), ax = norm(cross(v, f.up)), g = +mode.slice(3) / 57.3; s.sasMode = 'stab'; s.hold = norm(add(mul(v, Math.cos(g)), mul(cross(ax, v), Math.sin(g)))); }
        else { const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180; s.sasMode = 'stab'; s.hold = norm(add(mul(f.e, Math.cos(r)), mul(f.up, Math.sin(r)))); }
        if (el.ap - TELLUS.R > tgt) { s.throttle = 0; phase = 'coast'; } }
      else if (phase === 'coast') { s.sasMode = 'pro'; s.throttle = h < TELLUS.atm && el.ap - TELLUS.R < tgt - 500 ? 0.3 : 0;
        const dvC = Math.sqrt(TELLUS.mu / el.ap) - Math.sqrt(TELLUS.mu * (2 / el.ap - 1 / el.a)); if (h > TELLUS.atm && api.timeToNu(el, Math.PI) < Math.max(25, 0.5 * dvC / Math.max(api.engAcc(s), 0.1))) phase = 'circ'; }
      else { const hv = norm(sub(s.v, mul(f.up, dot(s.v, f.up)))), need = sub(mul(hv, Math.sqrt(TELLUS.mu / len(s.r))), s.v); s.sasMode = 'stab'; s.hold = norm(need); s.throttle = 1;
        if (el.pe - TELLUS.R > TELLUS.atm + 2000 || len(need) < 3 || api.dvRemaining(s).tot < 0.5) { s.throttle = 0; break; } }
      { const nx = s.events[s.evIdx]; if (nx && nx.fair && h > 40000 && s.qdyn < 300) api.stage(s); }   // the fairing off in thin air
      if (tS != null && s.qdyn > 500) mx = Math.max(mx, s.aoa);
      if (s.throttle > 0 && api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) { const dec = s.events[s.evIdx].decouple.length; api.stage(s); if (dec && tS == null) tS = api.t; }
      if (stopAfterSep && tS != null && api.t > tS + stopAfterSep) break; api.advPhys(s); }
    const el = elements(s.r, s.v, TELLUS.mu); return { orbit: s.alive && el.pe - TELLUS.R > TELLUS.atm, left: api.dvRemaining(s).tot, aoa: mx * 180 / Math.PI }; };
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; const pro = fly(sat, 'pro'), lag = fly(sat, 'lag10'), hold = fly(sat, 'hold'), over = fly(t4, 'lag5', 90); api.HOOK.msg = msg0;
  check('a working satellite: the Satellite preset has no warnings, sci + camera + antenna, a 15 W load its wings cover; it reaches orbit with Δv to spare prograde and 10° below; held to ~7° (its wheel), past that (the pitch program in attitude hold, ~14° off) it may tumble but still makes orbit; on a 4 t upper stage its wheel fills (flagged) and 5° off it goes over',
    !W.length && ['sci', 'cam', 'ant', 'batt', 'rwheel', 'solar'].every(k => kinds.includes(k)) && pb.ok && pb.use >= 15 && a.holds && a.lim >= 5 && a.lim <= 12
      && pro.orbit && pro.left > 300 && lag.orbit && lag.left > 300 && lag.aoa < 30 && hold.orbit && !b.holds && b.why === 'store' && over.aoa > 60,
    `warnings ${W.length ? W.map(w => w[1]).join(' | ') : 'none'}; power ${pb.use} W of ${pb.avg.toFixed(0)}, ${pb.ok ? 'ok' : 'short'}; in the air ${a.holds ? 'holds' : 'flips'} to ~${a.lim}°; prograde ${pro.orbit ? 'orbit' : 'no orbit'} ${pro.left.toFixed(0)} m/s left; 10° below prograde ${lag.orbit ? 'orbit' : 'no orbit'} ${lag.left.toFixed(0)} m/s, ${lag.aoa.toFixed(0)}° at worst; the pitch program in attitude hold ${hold.orbit ? 'orbit' : 'no orbit'} ${hold.left.toFixed(0)} m/s (${hold.aoa.toFixed(0)}° at worst); 4 t upper stage ${b.holds ? 'holds' : 'flips (' + b.why + ', fills in ' + b.fill.toFixed(0) + ' s)'}, flown 5° off ${over.aoa.toFixed(0)}°`);
}

// vehicle-26. Nothing unfolds inside a closed fairing (vehicle session, QUEUE Q410): on the pad, P (or its button) unfolded the
// Satellite preset's wings straight through its fairing. Now they stay folded and the message says why; once the shell is
// jettisoned they unfold.
{
  const msgs = [], m0 = api.HOOK.msg; api.HOOK.msg = m => msgs.push(m); api.t = 0; const s = api.newShip(api.PRESETS.Satellite); api.S = s; api.advPhys(s);
  const n0 = api.wingOp(s, 'out'), said = msgs.some(m => /Inside the fairing/.test(m));
  const fe = s.events.findIndex(e => e.fair && e.fair.length); let n1 = -1; if (fe >= 0) { while (s.evIdx <= fe) api.stage(s); n1 = api.wingOp(s, 'out'); } api.HOOK.msg = m0;
  check('nothing unfolds inside a closed fairing (Q410): the Satellite preset\'s wings stay folded on the pad, saying why; after the fairing is jettisoned both unfold',
    n0 === 0 && said && n1 === 2 && api.wingsOut(s), `in the fairing: ${n0} unfolded, "${msgs.find(m => /fairing/i.test(m)) || ''}"; after jettison: ${n1}`);
}

// vehicle-27. The payload bench, slice 1 (vehicle session, QUEUE Q416, D24, PROBES § 6.1): a satellite designed apart from the
// rocket rides it as one block {k:'pay', pid, pd}. Laid out, the block is a payload adapter with the payload standing on it:
// the Satellite preset rebuilt as fairing + block has the same parts plus the adapter, all of the payload inside the fairing,
// the same stages within 2 %, and the design's JSON carries no layout copies. A block follows its bench copy (paySync). The
// bench's Checks pass for the Satellite starter (and its fit on that rocket); a short fairing fails the fit; the first beacon
// runs on its battery alone (a warning with its days); a lopsided payload warns, and with an engine of its own it fails.
{
  const cl = x => JSON.parse(JSON.stringify(x)), P0 = api.PROG.payloads; api.PROG.payloads = [];
  const fair = { k: 'fair', c: [] }, rocket = api.toV2(['t2', 'petrel', 'dec', 't2', 't8', 'fins', 'fins', 'kestrel']);   // the Satellite's launcher (two fin rings, Q439; a 2 t tank over the 8 t, Q413)
  // the fairing on top of the upper tank, the block on the fairing
  const e = api.payNew('Sat', api.PAY_STARTERS.Satellite); fair.at = 'u'; rocket.root.c.push(fair); fair.c.push({ ...api.payNode(e), at: 'u' });
  const A = api.newShip(api.PRESETS.Satellite), B = api.newShip(rocket), pay = B.parts.filter(p => p.dn.payOf), padapt = B.parts.filter(p => p.d.payOnly);
  const dA = api.stageStats(api.PRESETS.Satellite).stages.map(s => s.dvV), dB = api.stageStats(rocket).stages.map(s => s.dvV);
  const same = dA.length === dB.length && dA.every((v, i) => Math.abs(dB[i] - v) / v < 0.02), clean = !/payOf|"src"/.test(JSON.stringify(rocket));
  const inside = pay.filter(p => !p.d.payOnly).every(p => p.inFair);
  e.name = 'Renamed'; e.d.root.c.push({ k: 'batt', at: 'u', c: [] }); const synced = api.paySync(rocket), blk = rocket.root.c.find(c => c.k === 'fair').c[0];
  const C = api.payChecks(api.PAY_STARTERS.Satellite, rocket, e.id).rows, cls = Object.fromEntries(C.map(r => [r.k, r.cl]));
  const short = cl(rocket); short.root.c.find(c => c.k === 'fair').fl = 2; const fitShort = api.payChecks(api.PAY_STARTERS.Satellite, short, e.id).rows.find(r => r.k === 'fit');
  const beacon = api.payChecks(api.PAY_STARTERS['First beacon']).rows.find(r => r.k === 'power');
  const lop = cl(api.PAY_STARTERS.Satellite), oct = (function g(n) { return n.k === 'octl' ? n : (n.c || []).map(g).find(Boolean); })(lop.root);
  oct.c.find(c => c.k === 'ssci').at.a = -Math.PI / 2; const balL = api.payChecks(lop).rows.find(r => r.k === 'bal');
  const kick = cl(lop); (function g(n) { if (n.k === 'octl') n.c.push({ k: 'wren', at: 'd', c: [] }); else (n.c || []).forEach(g); })(kick.root);
  const balK = api.payChecks(kick).rows.find(r => r.k === 'bal');
  api.PROG.payloads = P0;
  check('the payload bench (Q416): a satellite as one block lays out as an adapter and its parts, inside the fairing, flying as the preset does; blocks follow the bench; its Checks pass, a short fairing fails, a battery-only beacon and a lopsided payload warn, lopsided with an engine fails',
    B.parts.length === A.parts.length + 1 && padapt.length === 1 && inside && same && clean && synced === 1 && blk.name === 'Renamed' && JSON.stringify(blk.pd) === JSON.stringify(e.d)
      && ['power', 'link', 'turn', 'bal', 'fit'].every(k => cls[k] === 'ok') && fitShort.cl === 'bad' && beacon.cl === 'warn' && /days|hours/.test(beacon.t) && balL.cl === 'warn' && balK.cl === 'bad',
    `parts ${A.parts.length} → ${B.parts.length} (${padapt.length} adapter), payload inside ${inside}; Δv ${dA.map(v => v.toFixed(0)).join('/')} vs ${dB.map(v => v.toFixed(0)).join('/')}; clean ${clean}; synced ${synced}; checks ${C.map(r => r.k + ':' + r.cl).join(' ')}; 2 m fairing ${fitShort.cl} "${fitShort.t}"; beacon ${beacon.cl} "${beacon.t}"; lopsided ${balL.cl} "${balL.t}", with an engine ${balK.cl}`);
}

// vehicle-28. Propulsion on the bench (vehicle session, QUEUE Q422, PROBES § 6.3): a satellite with its own large kick motor
// and a hydrazine thruster on a propellant sphere, carried as a block. The payload adapter is a separation ring: staging it in
// orbit drops the upper stage, whose tank never fed the satellite. The kick motor waits, armed, until a touch on the throttle,
// then burns to burnout at full thrust though the throttle is cut (~700 m/s, along its path), and leaves the hydrazine alone;
// the thruster then burns from its sphere. The bench counts the payload's own Δv against a stationary orbit; the rocket's
// stages count it too (the Assembly's Reaches sees rocket and payload together).
{
  const cl = x => JSON.parse(JSON.stringify(x)), P0 = api.PROG.payloads; api.PROG.payloads = [];
  const pd = cl(api.PAY_STARTERS.Satellite), oct = (function g(n) { return n.k === 'octl' ? n : (n.c || []).map(g).find(Boolean); })(pd.root);
  oct.c.push({ k: 'sph4', at: 'd', c: [{ k: 'hthr', at: 'd', c: [{ k: 'kick200', at: 'd', c: [] }] }] });
  const e = api.payNew('Kick sat', pd), dvRow = api.payChecks(pd).rows.find(r => r.k === 'dv');
  const R = { v: 2, root: { k: 't2', c: [{ k: 'fair', at: 'u', c: [{ ...api.payNode(e), at: 'u' }] }, { k: 'petrel', at: 'd', c: [] }] } }, st = api.stageStats(R).stages;
  const msg0 = api.HOOK.msg, msgs = []; api.HOOK.msg = m => msgs.push(m);
  api.t = 0; const s = api.newShip(R); api.S = s; const r0 = TELLUS.R + TELLUS.atm + 10000; s.landed = false; s.r = [r0, 0, 0]; s.v = [0, 0, Math.sqrt(TELLUS.mu / r0)];
  const fuel = k => s.parts.filter(p => p.on && p.d.key === k).reduce((a, p) => a + (p.res.fuel || 0), 0), t2 = fuel('t2');
  s.throttle = 0; for (let k = 0; k < 10 && s.evIdx < s.events.length && s.parts.some(p => p.on && p.d.key === 'petrel'); k++) api.stage(s);
  const released = !s.parts.some(p => p.on && p.d.key === 'petrel'), armed = fuel('kick200');
  const point = () => { const Y = norm(s.v), X = norm(cross(Y, [0, 1, 0])); s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; };
  for (let i = 0; i < 50; i++) { point(); api.advPhys(s); } const waited = fuel('kick200'), v0 = Math.hypot(...s.v), h0 = fuel('sph4');
  s.throttle = 1; point(); api.advPhys(s); s.throttle = 0;
  for (let i = 0; i < 3000 && fuel('kick200') > 0; i++) { point(); api.advPhys(s); }
  point(); api.advPhys(s);   // burnout is noticed on the next step
  const dv = Math.hypot(...s.v) - v0, h1 = fuel('sph4'), thr = s.throttle;
  s.throttle = 1; for (let i = 0; i < 500; i++) { point(); api.advPhys(s); } s.throttle = 0; const h2 = fuel('sph4');
  api.HOOK.msg = msg0; api.PROG.payloads = P0;
  check('propulsion on the bench (Q422): the adapter releases the payload and drops the upper stage; the kick motor waits armed, then burns to the end with the throttle cut (~700 m/s); its propellant and the hydrazine stay apart; the bench and the stages count its Δv',
    released && armed > 0.17 && waited === armed && dv > 600 && dv < 800 && fuel('kick200') === 0 && thr === 0 && h0 - h1 < 0.002 && h1 - h2 > 0.0003
      && msgs.some(m => /lit: it burns to the end/.test(m)) && msgs.some(m => /burnt out/.test(m)) && dvRow && /stationary/.test(dvRow.t) && st.length === 2 && st[1].dvV > 700,
    `released ${released}, kick ${armed.toFixed(3)} t armed, ${waited.toFixed(3)} after waiting; Δv ${dv.toFixed(0)} m/s, throttle after ${thr}; hydrazine ${h0.toFixed(4)} → ${h1.toFixed(4)} (kick) → ${h2.toFixed(4)} (its own burn); bench "${dvRow && dvRow.t}"; stages ${st.map(x => x.dvV.toFixed(0)).join('/')}`);
}

// vehicle-29. The balance weight (Caio's round-2 note on the bench, Q416): a side mass whose kilograms its node carries (wk). On
// the Satellite starter made lopsided (its instrument package moved beside the camera, 14 cm off the axis), a weight opposite
// the offset, sized as the bench's button sizes it (mass × offset ÷ its lever), brings the balance check back to ok.
{
  const d = JSON.parse(JSON.stringify(api.PAY_STARTERS.Satellite)), oct = (function g(n) { return n.k === 'octl' ? n : (n.c || []).map(g).find(Boolean); })(d.root);
  oct.c.find(c => c.k === 'ssci').at.a = -Math.PI / 2;
  let s = api.newShip(d); const off = Math.hypot(s.cm[0], s.cm[2]), before = api.payChecks(d).rows.find(r => r.k === 'bal').cl;
  const host = s.parts.filter(p => p.on && p.core && !p.inst.surf && !p.inst.rdec).sort((x, y) => y.d.r - x.d.r)[0], B = host.dn;   // the widest part on the main stack, as the bench's button picks
  const rw = Math.hypot(host.pos[0], host.pos[2]) + host.d.r + api.PARTS.bwt.off, kg = Math.ceil(s.mass * off / rw);
  B.c.push({ k: 'bwt', at: { y: host.h / 2, a: Math.atan2(-s.cm[2], -s.cm[0]) - (host.inst.rot || 0), n: 1, cy: 0.1 }, wk: kg, c: [] });
  s = api.newShip(d); const w = s.parts.find(p => p.d.kind === 'bwt'), after = api.payChecks(d).rows.find(r => r.k === 'bal');
  check('the balance weight: sized on its node, opposite the offset it brings a lopsided payload back to balanced', before === 'warn' && w && Math.abs(w.d.m * 1000 - kg) < 1e-6 && after.cl === 'ok',
    `offset ${(off * 100).toFixed(0)} cm (${before}); a ${kg} kg weight: "${after.t}"`);
}

// vehicle-30. A stationary satellite (vehicle session, QUEUE Q412, PLAYTEST #102): the TV Satellite preset flown on the probe
// autopilot from Dunnzar Cape. A 110 km orbit; a coast until a transfer burn now would arrive over the capital's longitude (the
// far point is opposite, half a transfer later); a prograde burn to the stationary height (the upper stage runs dry, staging
// releases the satellite, its apogee engine goes on); at the top the apogee engine circularises to a day's period. The
// mission's own check counts TV for the capital; the satellite keeps Δv to hold its slot; no builder warnings.
{
  const T = TELLUS, ATM = T.atm, AS = ATM / 7e4, DAY = 2 * Math.PI / T.rot, rg = api.STAT_R, d = api.PRESETS['TV Satellite'], W = api.launchWarnings(d);
  const c = api.capital(), capLon = Math.atan2(c.u[2], c.u[0]) * 180 / Math.PI, msg0 = api.HOOK.msg; api.HOOK.msg = () => {};
  api.t = 0; const s = api.newShip(d); api.S = s; s.av = 1; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
  let phase = 'up', k = 0, waited = 0, t0 = 0, X = null;
  const step = () => { const nx = s.events[s.evIdx]; if (nx && nx.fair && len(s.r) - T.R > 40000 && s.qdyn < 300) api.stage(s);
    if (s.throttle > 0 && api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) api.stage(s); api.advPhys(s); };
  while (s.alive && k++ < 3e6) { const el = elements(s.r, s.v, T.mu), h = len(s.r) - T.R, f = api.localFrame(s.r);
    if (phase === 'up') { if (h > 10000 * AS) s.sasMode = 'pro'; else { const x = Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), r = 90 * (1 - Math.pow(x, 0.6)) * Math.PI / 180; s.sasMode = 'stab'; s.hold = norm(add(mul(f.e, Math.cos(r)), mul(f.up, Math.sin(r)))); }
      if (el.ap - T.R > ATM + 10000) { s.throttle = 0; phase = 'coast'; } }
    else if (phase === 'coast') { s.sasMode = 'pro'; s.throttle = h < ATM && el.ap - T.R < ATM + 9500 ? 0.3 : 0;
      const dvC = Math.sqrt(T.mu / el.ap) - Math.sqrt(T.mu * (2 / el.ap - 1 / el.a)); if (h > ATM && api.timeToNu(el, Math.PI) < Math.max(25, 0.5 * dvC / Math.max(api.engAcc(s), 0.1))) phase = 'circ'; }
    else if (phase === 'circ') { const hv = norm(sub(s.v, mul(f.up, dot(s.v, f.up)))), need = sub(mul(hv, Math.sqrt(T.mu / len(s.r))), s.v); s.sasMode = 'stab'; s.hold = norm(need); s.throttle = 1;
      if (el.pe - T.R > ATM + 2000 || len(need) < 3) { s.throttle = 0; t0 = api.t; phase = 'wait'; } }
    else if (phase === 'wait') { s.sasMode = 'pro'; s.throttle = 0; X = X || api.statXfer(s); if (!X) break;   // Q454: the game's own timing, the burn centred on it
      if (api.t >= t0 + X.dt - 0.5 * X.dv / Math.max(api.engAcc(s), 0.1)) { waited = api.t - t0; phase = 'gto'; } }
    else if (phase === 'gto') { s.sasMode = 'pro'; s.throttle = el.ap < rg - 2e5 ? 1 : el.ap < rg ? 0.2 : 0; if (el.ap >= rg) { s.throttle = 0; phase = 'rel'; } }
    else if (phase === 'rel') { let g = 0; while (s.parts.some(p => p.on && p.d.payOnly) && s.evIdx < s.events.length && g++ < 6) api.stage(s); phase = 'toAp'; }
    else if (phase === 'toAp') { s.sasMode = 'pro'; const dvC = Math.sqrt(T.mu / el.ap) - Math.sqrt(T.mu * (2 / el.ap - 1 / el.a)), lead = 0.5 * dvC / Math.max(api.engAcc(s) || 0.5, 0.05), tA = api.timeToNu(el, Math.PI);
      if (tA > lead + 120 && api.railsOK(s)) { api.advRails(s, Math.min(600, tA - lead - 60), 1000); continue; } if (tA <= lead) phase = 'circ2'; }
    else { const hv = norm(sub(s.v, mul(f.up, dot(s.v, f.up)))), need = sub(mul(hv, Math.sqrt(T.mu / len(s.r))), s.v); s.sasMode = 'stab'; s.hold = norm(need);
      const P = el.a > 0 ? 2 * Math.PI * Math.sqrt(el.a ** 3 / T.mu) : 0; s.throttle = P > DAY * 0.99 ? 0.15 : 1; if (P >= DAY * 0.9995 || api.dvRemaining(s).tot < 0.3) { s.throttle = 0; break; } }
    step(); }
  for (let i = 0; i < 20; i++) api.advPhys(s); api.HOOK.msg = msg0;
  const el = elements(s.r, s.v, T.mu), P = 2 * Math.PI * Math.sqrt(el.a ** 3 / T.mu) / DAY, inc = Math.acos(Math.abs(el.h[1] / len(el.h))) * 180 / Math.PI;
  check('a stationary satellite (Q412): the TV Satellite preset, timed over the capital by statXfer (Q454), reaches a day-long circular equatorial orbit the capital sees; TV for the capital counts; Δv left to hold it; no warnings',
    !W.length && !!X && s.alive && Math.abs(P - 1) < 0.002 && el.e < 0.01 && inc < 2 && api.capSees(s.r, api.progT(s)) && s.rec.tv && api.dvRemaining(s).tot > 150 && !api.statXfer(s),
    `warnings ${W.length}; statXfer said ${X ? (X.dt / 60).toFixed(1) : '—'} min, waited ${(waited / 60).toFixed(1)} (the burn centred); ends over ${(pfLon => pfLon.toFixed(1))(Math.atan2(api.rotY(s.r, -api.absTh(api.progT(s)))[2], api.rotY(s.r, -api.absTh(api.progT(s)))[0]) * 180 / Math.PI)}° (capital ${capLon.toFixed(1)}°); period ${P.toFixed(4)} day, e ${el.e.toFixed(4)}, ${inc.toFixed(2)}°; capital sees it ${api.capSees(s.r, api.progT(s))}; TV ${!!s.rec.tv}; ${api.dvRemaining(s).tot.toFixed(0)} m/s left`);
}

// vehicle-31. The Satellite reads stable, and a stable stage in the air doesn't flip (vehicle session, QUEUE Q439, PLAYTEST #114).
// The preset's wide fairing up front put the centre of pressure ahead of the centre of mass (−0.28 calibers full, −0.56 at M1.6,
// since it shipped in v1.178); a second fin ring, as the Passenger Orbiter got, puts it back. And the in-air check called any
// stage short of the steering to hold 5° off the airflow "flips", though a stable one only turns into the wind: four 2 m radial
// fins low on the fairing satellite's Tank 2 t (TESTING 246's robot) read "flips" at +0.16 calibers; flown in attitude hold on
// the pitch program it stays ~4° off after separating. Now it holds (vane); the same fins higher (−0.19) still flip, and do.
{
  const f = (x, k) => x.k === k ? x : (x.c || []).map(c => f(c, k)).find(Boolean);
  const s = api.newShip(api.PRESETS.Satellite), A = api.analyze(s), cal = r => (r.ycm - r.ycp) / (2 * s.radius), ca = [A.ful, A.emp, A.sup].map(cal);
  const sat = y => { const d = api.toV2(['core', 'batt', 'sci', 'cam', 'fair', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel']); f(d.root, 't2').c.push({ k: 'rfin', at: { y, a: 0, n: 4 }, fz: 2, c: [] }); return d; };
  const lo = api.airSep(sat(0.05))[0], hi = api.airSep(sat(1))[0];
  const fly = d => { const AS = TELLUS.atm / 7e4; api.t = 0; const s = api.newShip(d); api.S = s; s.av = 2; api.advPhys(s); s.throttle = 1; api.stage(s); s.sas = true; s.sasMode = 'stab';
    let tS = null, mx = 0; for (let i = 0; i < 80000 && s.alive; i++) { const fr = api.localFrame(s.r), h = len(s.r) - TELLUS.R;
      const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180; s.hold = norm(add(mul(fr.e, Math.cos(r)), mul(fr.up, Math.sin(r))));
      { const nx = s.events[s.evIdx]; if (nx && nx.fair && h > 40000 && s.qdyn < 300) api.stage(s); }
      if (s.throttle > 0 && api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length && !s.events[s.evIdx].fair) { const dec = s.events[s.evIdx].decouple.length; api.stage(s); if (dec && tS == null) tS = api.t; }
      if (tS != null && s.qdyn > 300 && api.t > tS + 0.1) mx = Math.max(mx, s.aoa); if (tS != null && api.t > tS + 40) break; api.advPhys(s); }
    return mx * 180 / Math.PI; };
  const msg0 = api.HOOK.msg; api.HOOK.msg = () => {}; const fLo = fly(sat(0.05)), fHi = fly(sat(1)); api.HOOK.msg = msg0;
  check('stable in the air (Q439): the Satellite preset reads stable full, dry and at M1.6, no warnings; a stable stage short of steering holds (it turns into the wind) and flies on course, an unstable one flips and goes over',
    ca.every(c => c > 0.5) && !api.launchWarnings(api.PRESETS.Satellite).length && lo.cal > 0 && lo.holds && lo.vane && lo.tau > 1.5 * lo.auth && fLo < 15 && hi.cal < 0 && !hi.holds && fHi > 90,
    `Satellite ${ca.map(c => c.toFixed(2)).join(' / ')} calibers; fins low ${lo.cal.toFixed(2)} cal, need ${(lo.tau / 1000).toFixed(0)} of ${(lo.auth / 1000).toFixed(0)} kN·m, ${lo.holds ? 'holds' : 'flips'}${lo.vane ? ' (vane)' : ''}, flown ${fLo.toFixed(0)}° at worst; fins high ${hi.cal.toFixed(2)} cal, ${hi.holds ? 'holds' : 'flips'}, flown ${fHi.toFixed(0)}°`);
}

// vehicle-32. The Satellite's routine runs (vehicle session, QUEUE Q413, PLAYTEST #103): the weather satellite's 300 km polar
// orbit (82°: 3° east of north) was beyond it, and the dispatch quote said so twice over: it charged the planet's spin lost to
// 82° (239 m/s) though the procedure had flown 82° and paid it already, and it took the margin from the vacuum Δv on paper, not
// what the flight had left. A Tank 2 t over the first stage's 8 t gives it the margin; the quote measures from the flight's own
// inclination and its recorded leftover, so it says what flying it leaves.
{
  const P = api.PROG, P0 = structuredClone(P), st = api.PRESETS.Satellite, key = api.procKey(st), msg0 = api.HOOK.msg, news0 = api.HOOK.news, save0 = api.HOOK.save;
  api.HOOK.msg = () => {}; api.HOOK.news = () => {}; api.HOOK.save = () => {};
  P.procs = {}; P.done = { beeper: { flight: 0, day: 0 } }; P.funds = 1e6; handAscent(api, st, 3); const proc = P.procs[key];
  const c = { type: 'route', p: { alt: 300, inc: proc ? proc.target.inc : 82 } }, e = proc && api.dispatchEstimate(st, c), f = proc && api.procFly(st, proc, { pe: 300e3, ap: 300e3, inc: c.p.inc });
  const left = f && f.ok ? api.dvRemaining(f.s).tot : null;
  api.HOOK.msg = msg0; api.HOOK.news = news0; api.HOOK.save = save0;
  for (const k of Object.keys(P)) if (!(k in P0)) delete P[k]; Object.assign(P, P0);
  check('the Satellite\'s routine runs (Q413): flown near-polar and recorded, its procedure flies it to 300 km at that inclination with Δv to spare, and the quote agrees with the flight to within 60 m/s',
    !!proc && proc.target.inc > 80 && e.ok && f.ok && left > 150 && Math.abs(e.margin - left) < 60,
    proc ? `recorded ${(proc.target.pe / 1e3).toFixed(0)} km at ${proc.target.inc.toFixed(1)}°, ${proc.left.toFixed(0)} m/s left; 300 km: quoted margin ${e.margin.toFixed(0)} m/s, ${f.ok ? `flown ${(f.orb.pe / 1e3).toFixed(0)}×${(f.orb.ap / 1e3).toFixed(0)} km, ${left.toFixed(0)} m/s left` : JSON.stringify(f.dev ? f.dev.why : f.why)}` : 'no procedure recorded');
}

// vehicle-33. Action groups (vehicle session, QUEUE Q329, PLAYTEST #80): a design's groups (ag) of deployable parts, each
// extend, retract or toggle, with keys 1–9; the stock Solar panels and Landing legs (P, Y) when it has the parts. A group put
// in a stage (a 'g:' atom in stg) fires with it; one on the tape (['K', id]) fires on replay; stgEdit moves a group into a
// stage (out of any other) and takes it out; the bay's doors open alone; the chute arms; groups keep the design's procedures.
{
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const B = new Function(src + 'let stackDef=null;' + bsrc + ';return {BLD};')().BLD, J = x => JSON.stringify(x);
  const fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  const d = api.toV2(['core', 'chute', 'bay', 'batt', 't2', 'petrel', 'dec', 't8', 'fins', 'kestrel']); B.ensureIds(d);
  const t2 = fd(d.root, 't2'); t2.c.push({ k: 'leg', at: { y: 0.1, a: 0, n: 4 }, c: [] }, { k: 'wpanel', at: { y: 1.2, a: 0, n: 2 }, c: [] }); B.ensureIds(d);
  const leg = t2.c.find(c => c.k === 'leg'), bay = fd(d.root, 'bay'), chute = fd(d.root, 'chute');
  const key0 = api.procKey(d);
  d.ag = [{ id: 1, name: 'Touchdown', op: 'out', n: [leg.id] }, { id: 2, name: 'Doors', op: 'tog', n: [bay.id] }, { id: 3, name: 'Chute', op: 'out', n: [chute.id] }];
  const keyAg = api.procKey(d), A0 = api.assemble(d), ids = A0.stages.map(s => s.map(a => a.id));
  d.stg = B.stgEdit(B.stgEdit(ids, { group: '1' }, { row: ids.length - 1 }), { group: 'sol' }, { gap: ids.length });
  const moved = B.stgEdit(d.stg, { group: '1' }, { row: 0 }), out = B.stgEdit(d.stg, { atom: [ids.length, 0] }, { out: true });
  const A = api.assemble(d), msgs = [], m0 = api.HOOK.msg; api.HOOK.msg = m => msgs.push(m);
  const s = api.newShip(d), n = (k, f) => s.parts.filter(p => p.d.kind === k && f(p)).length;
  const legs4 = n('leg', () => true), legsOut = () => n('leg', p => p.dep), wings = () => n('solar', p => p.d.wing && p.dep);
  while (s.evIdx < s.events.length) api.stage(s);
  const staged = { legs: legsOut(), wings: wings(), chute: s.chute };
  const again = api.agFire(s, 1), doors = api.agFire(s, 2), bayOpen = s.parts.some(p => p.d.kind === 'bay' && p.open), doors2 = api.agFire(s, 2), shut = !s.parts.some(p => p.d.kind === 'bay' && p.open);
  const T = api.tapeNew(d, null), s2 = api.newShip(d); api.tapeAg(T, s2, 1); const s3 = api.newShip(d); api.tapePlay({ tape: T, i: 0, n: 0 }, s3, 10);
  const c3 = api.newShip(d); api.agFire(c3, 3); api.HOOK.msg = m0;
  check('action groups (Q329): stock Solar panels and Landing legs plus the design\'s own (keys 1–9); a group in a stage fires with it; extend is idempotent, toggle opens and shuts the bay alone; the chute arms; the tape replays a group; stgEdit moves and removes one; groups keep the procedures',
    J(A.ag.map(g => g.id + g.key)) === J(['solp', 'legsy', '11', '22', '33']) && A.custom && J(A.events.at(-1).ag) === J(['sol']) && (A.events.at(-2).ag || []).includes('1')
      && staged.legs === legs4 && legs4 === 4 && staged.wings === 2 && again === 0 && doors === 1 && bayOpen && doors2 === 1 && shut
      && J(T.ops.filter(o => o[0] === 'K')) === J([['K', 1]]) && s3.parts.filter(p => p.d.kind === 'leg' && p.dep).length === 4 && c3.chute
      && J(moved[0].slice(-1)) === J(['g:1']) && !moved.slice(1).some(x => x.includes('g:1')) && !out.flat().includes('g:sol') && keyAg === key0,
    `groups ${A.ag.map(g => g.key + ' ' + g.name).join(', ')}; last stages ${A.stages.slice(-2).map(x => x.map(a => a.label).join(' + ')).join(' | ')}; staged: legs ${staged.legs}/${legs4}, wings ${staged.wings}; bay ${doors}/${doors2}; chute ${c3.chute}; tape ${J(T.ops.filter(o => o[0] === 'K'))}, replayed legs ${s3.parts.filter(p => p.d.kind === 'leg' && p.dep).length}; procKey kept ${keyAg === key0}`);
}

// vehicle-34. The pilot's margin (vehicle session, QUEUE Q475, PLAYTEST #119, D25): orbitNeed adds +150 m/s to the well-flown
// need, +350 when the stage that finishes the climb pushes under 0.3 g (the Lunar class); a design with enough flown well but
// not by hand reads Tight; every orbital preset carries the margin to low orbit (Q474: all have ≥ 425 m/s spare).
{
  const P = api.PRESETS, PR = api.PROG, B = [{ name: 'The beeper', alt: 0 }], log0 = PR.log; PR.log = {};
  const orb = ['Orbiter', 'Beeper', 'Passenger Orbiter', 'Satellite', 'TV Satellite', 'Heavy', 'Crossfeed', 'Lunar', 'Big Lunar', 'Probe', 'Sample Return', 'Crewed Lunar', 'Docking'];
  const N = orb.map(n => [n, api.orbitNeed(P[n], [])]), weak = N.filter(([, o]) => o.margin === 350).map(([n]) => n).sort();
  const short = N.filter(([, o]) => o.air < o.hand).map(([n]) => n), lo = api.orbitNeed(P.Sounding, []);
  PR.log = { orbit: { v: 5000 } }; const tight = api.launchWarnings(P.Orbiter, B)[0], hl = api.orbitNeed(P.Orbiter, B); PR.log = {};
  const ok = api.launchWarnings(P.Orbiter, B)[0]; PR.log = log0;
  check('vehicle-34 the pilot\'s margin: +150 on one-core and booster rockets, +350 on the Lunar class; enough flown well but not by hand reads Tight; every orbital preset carries it',
    N[0][1].need === 4500 && N[0][1].hand === 4650 && weak.join() === ['Big Lunar', 'Crewed Lunar', 'Lunar', 'Probe', 'Sample Return'].sort().join() && !short.length
      && !lo.goal && lo.air < lo.need && hl.need === 5000 && hl.hand === 5150 && tight[0] === 'warn' && /^Tight/.test(tight[1]) && /5,150 m\/s by hand/.test(tight[1])
      && ok[0] === 'ok' && /4,650 m\/s by hand/.test(ok[1]),
    `weak: ${weak.join(', ')}; air − by hand: ${N.map(([n, o]) => `${n} ${Math.round(o.air - o.hand)}`).join(', ')}; "${tight[1]}"`);
}

// vehicle-35. The TV Satellite holds together on a hand-flown climb (vehicle session, QUEUE Q504, PLAYTEST #137): with one fin
// ring its fairing left it at 0.14 calibers on the pad and −0.05 supersonic, and a ~11° step of the hold at ~48 kPa swung it
// broadside and broke the Tank 8 t / Decoupler joint (study_pilot.mjs guide10). Two rings on the core and each booster: stable
// past half a caliber, as the Satellite (Q439). The flight itself is in notes/vehicle.md § v1.241 (minutes, not a smoke check).
{
  const d = api.PRESETS['TV Satellite'], s = api.newShip(d), a = api.analyze(s), cal = r => (r.ycm - r.ycp) / (2 * s.radius), m = Math.min(cal(a.ful), cal(a.sup));
  const W = api.launchWarnings(d, []).filter(([k, x]) => /unstable|end over end/i.test(x));
  check('vehicle-35 the TV Satellite is stable through the air (two fin rings): past half a caliber at liftoff and supersonic',
    m > 0.5 && !W.length, `${cal(a.ful).toFixed(2)} / ${cal(a.sup).toFixed(2)} calibers; ${W.length} stability warnings`);
}

// vehicle-36. Small satellites (vehicle session, QUEUE Q505, PLAYTEST #138): the probe core, battery and reaction wheel at
// 0.6 and 0.3 m (the 1.25 m part drawn smaller; mass, torque, momentum and charge with its face, sc²); a payload block's
// adapter narrows to what stands on it; the TV satellite starter's bus is 0.6 m across (its 0.7 m propellant sphere the widest; wings and whips aside), and its
// rocket still carries it (vehicle-30 flies it to the stationary slot).
{
  const P = api.PARTS, sz = k => 2 * P[k].r, ok = (k, b, sc) => Math.abs(sz(k) - 2 * P[b].r * sc) < 1e-9 && Math.abs(P[k].m - P[b].m * sc * sc) < 1e-3 && P[k].kind === P[b].kind && P[k].base === b;
  const parts = [['core6', 'core', .48], ['core3', 'core', .24], ['batt6', 'batt', .48], ['batt3', 'batt', .24], ['rwheel6', 'rwheel', .48], ['rwheel3', 'rwheel', .24]].every(([k, b, sc]) => ok(k, b, sc));
  const tv = api.newShip(api.PAY_STARTERS['TV satellite']), bus = tv.parts.filter(p => !['solar', 'ant'].includes(p.d.kind)), wide = Math.max(...bus.map(p => 2 * p.d.r));
  const rk = api.newShip(api.PRESETS['TV Satellite']), ad = rk.parts.filter(p => api.isAdapter(p.d)).map(p => p.d.key), sat = api.newShip(api.PRESETS.Satellite).parts.filter(p => api.isAdapter(p.d)).map(p => p.d.key);
  const charge = P.core6.kWh > 0 && P.batt6.kWh < P.batt.kWh, wh = api.payChecks(api.PAY_STARTERS['First beacon']).rows.find(r => r.k === 'power');
  check('vehicle-36 small satellites: 0.6 and 0.3 m cores, batteries and wheels; the adapter narrows to the payload; the TV satellite no wider than its 0.7 m sphere (was 1.25 m)',
    parts && charge && wide <= 0.7 + 1e-9 && ad.join() === 'padapt3' && api.payAdapter(0.3) === 'padapt6' && api.payAdapter(0.625) === 'padapt' && !P.padapt6.sc,
    `TV bus ${wide.toFixed(2)} m wide, ${(tv.mass).toFixed(0)} kg; its adapter ${ad.join()}; beacon: ${wh ? wh.t : '?'}`);
}

// vehicle-37. The payload bench lists a satellite's parts (vehicle session, QUEUE Q506, PLAYTEST #139): cores, batteries,
// wheels, frames, instruments, power, small tanks and satellite engines, chutes and shields; not pods, rocket tanks and
// engines, fins, fairings, decouplers or station modules.
{
  const P = api.PARTS, on = k => api.benchPart(P[k]);
  const yes = ['core', 'core3', 'batt6', 'rwheel', 'octl6', 'sph7', 'kick80', 'apogee', 'hthr', 'whip', 'scam', 'wpanel', 'rtg', 'chute', 'shield', 'bwt', 'rcs', 'gas', 'leg'];
  const no = ['pod', 'crew', 'les', 't2', 'T16', 'petrel', 'wren', 'fins', 'fair', 'dec', 'istage', 'cone', 'hab', 'lab', 'port', 'arm', 'rvfold', 'ballast'];
  const bad = [...yes.filter(k => !on(k)), ...no.filter(on)];
  check('vehicle-37 the payload bench lists a satellite\'s parts only', !bad.length, bad.length ? `wrong: ${bad.join(', ')}` : `${Object.keys(P).filter(on).length} of ${Object.keys(P).length} parts`);
}

// vehicle-38. A slow topple lies on its side (vehicle, QUEUE Q508; PLAYTEST #142): a lander that tips over on Selene's
// low gravity lands on its side (s.tipped), alive, its parts damaged by the speed they hit at; the antenna pressed under
// the hull has no sky, the other still talks, the instruments count; liftoff is blocked; the Debrief says it toppled, and
// it stays in the registry as a landed object. A tall stack that falls hard (the Lunar preset on Selene, the Hopper on
// Tellus) still breaks.
{
  const D = new Function(src + 'return {newShip,toV2,HOOK,SELENE,TELLUS,PRESETS,PROG,fromPF,toPF,sub,groundAlt,terrainSlope,surfaceAt,surfaceHit,surfVel,qFromBasis,physStep,DT,footPoints,tipSpeed,debOutcome,antOf,outThere,recNew,landRegister,stage,len,norm,add,mul,cross,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  const msgs = []; Object.assign(D.HOOK, { msg: m => msgs.push(m), boom: () => {}, rebuild: () => {}, news: () => {}, debris: () => {} });
  const DG = Math.PI / 180, U = (la, lo) => [Math.cos(la * DG) * Math.cos(lo * DG), Math.sin(la * DG), Math.cos(la * DG) * Math.sin(lo * DG)];
  const flat = B => { for (let la = -30; la <= 30; la += 0.5) for (let lo = -60; lo < 60; lo += 0.5) { const u = U(la, lo); if (B === D.TELLUS && D.groundAlt(B, u) < 5) continue;
    const su = D.surfaceAt(B, u); if (D.surfaceHit(su, u, B) > 0) continue; if (D.terrainSlope(B, u) < 0.02) return u; } };
  // set it down upright 0.2 m up, falling at 1 m/s and drifting k× the speed it tips over at, SAS off
  const drop = (B, stack, k) => { D.t = 0; const u = flat(B), s = D.newShip(stack); D.S = s; Object.assign(s, { landed: false, body: B, sas: false, throttle: 0 }); msgs.length = 0;
    s.rec = D.recNew(); s.rec.launched = true; const vt = D.tipSpeed(s, B.mu / B.R ** 2), fy = Math.min(...D.footPoints(s).map(f => f.pt[1])) - s.cm[1];
    s.r = D.fromPF(B, D.mul(u, B.R + D.groundAlt(B, u) - fy + 0.2), 0); const up = D.norm(s.r), e = D.norm(D.cross([0, 1, 0], up));
    s.v = D.add(D.surfVel(B, s.r), D.add(D.mul(up, -1), D.mul(e, k * vt))); s.q = D.qFromBasis(e, up, D.cross(e, up)); s.w = [0, B === D.TELLUS ? B.rot : 0, 0];
    for (let i = 0; i < 40 / D.DT && s.alive && !s.landed; i++) D.physStep(s, D.DT); return s; };
  const des = D.toV2(['sci', 'core', 't1', 'wren']), fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
  fd(des.root, 't1').c.push({ k: 'whip', at: { y: 0.5, a: 0, n: 1 }, c: [] }, { k: 'whip', at: { y: 0.5, a: Math.PI, n: 1 }, c: [] });
  const s = drop(D.SELENE, des, 1.5), whips = s.parts.filter(p => p.on && p.d.key === 'whip'), ant = D.antOf(s.parts), ant0 = D.antOf(D.newShip(des).parts);
  const dm = s.parts.filter(p => p.on && p.dmg > 0).length, out = s.alive ? D.debOutcome(s, s.rec) : { t: '', d: s.lossWhy };
  D.outThere(s, 1, false); const sampled = !!s.rec.selSampled, talks = !!(s.rec.selLand || s.rec.farLandNews);
  const lies = s.alive && s.landed && !!s.tipped && dm > 0 && whips.filter(p => p.buried).length === 1, tv = s.tipped ? s.tipped.v : NaN;
  D.PROG.sats = []; D.landRegister(s, s.rec); const q = D.PROG.sats[0];
  // (Q545) since then thrust moves it: the Wren lit on its side wakes it, pushing it along the ground; nothing refuses
  const pf0 = D.toPF(D.SELENE, s.r, D.t); msgs.length = 0; D.stage(s); s.throttle = 0.3; for (let i = 0; i < 50; i++) D.physStep(s, D.DT);
  const moved = !s.landed && !!s.roused && D.len(D.sub(D.toPF(D.SELENE, s.r, D.t), pf0)) > 0.05 && !msgs.some(m => /can't lift off/.test(m));
  check('topple (Q508): a lander tipping over on Selene lies on its side, alive and damaged; one whip under the hull, the other talks; instruments count; registered landed; the Debrief says toppled; (Q545) thrust then moves it',
    lies && ant.P * 2 === ant0.P && sampled && talks && moved
      && /^Toppled over on Selene/.test(out.t) && /side/.test(out.d) && !/destroyed/.test(out.d) && !!q && q.landed && !!q.tipped,
    `${lies ? `tipped, top hit at ${tv.toFixed(1)} m/s, ${dm} parts damaged, ${whips.filter(p => p.buried).length} of 2 whips buried` : s.lossWhy || 'not lying'}; sampled ${sampled}, link ${talks}, thrust moves it ${moved}; "${out.t}: ${out.d}"; registry ${q ? `${q.name} landed ${q.landed} tipped ${q.tipped}` : 'none'}`);
  const lun = drop(D.SELENE, D.PRESETS.Lunar, 3), hop = drop(D.TELLUS, D.PRESETS.Hopper, 1.15);
  check('topple (Q508): a hard fall still breaks: the Lunar stack over on Selene, the Hopper over on Tellus, each lost with its pod\'s hit speed',
    !lun.alive && /hit the ground at \d+ m\/s/.test(lun.lossWhy || '') && !hop.alive && /toppled over.*hit the ground at \d+ m\/s/.test(hop.lossWhy || ''),
    `Lunar on Selene: ${lun.alive ? 'survived' : lun.lossWhy}; Hopper on Tellus: ${hop.alive ? 'survived' : hop.lossWhy}`);
}

// vehicle-39. Every preset's standard climb, staged as designed, reaches orbit without rescue (vehicle, QUEUE Q537; from
// Q515). Flown as flow-41 flies it (the nose on the profile flat by 54 km while the ◇ climbs, then the ◇'s coast and burn),
// but each stage dropped when its own tanks run dry (dvRemaining's current stage spent, as test.mjs's fly, fly_ladder and
// fly_crewlunar stage), not only when every engine is out. Q515 saw the Crewed Lunar level off in the air ('level' at 65 km,
// pod 100 %): that flier carries its four dry boosters (~10 t) through the core's last 62 s. Staged, the Lunar class climbs
// quiet with the pod under 60 % and starts the circularising burn near 100 km; every preset's Δv left in orbit is pinned
// (±50 m/s). Their upper stages are 0.39–0.75 g in vacuum at ignition (the 0.10–0.20 is stageStats' T/W at the sea-level Isp).
{
  const T = api.TELLUS, D = 180 / Math.PI, P = api.PROG, keepProg = structuredClone(P), keepS = api.S, keepT = api.t, F0 = api.FLEET.slice();
  const fly = (Pn, staged = true) => { api.t = 0; const s = api.newShip(api.PRESETS[Pn]); api.S = s; s.sas = false; s.throttle = 1; api.stage(s);
    let n = 0, w = null, peak = 0, out = 'lost', burn = null, low = Infinity;
    while (s.alive && n++ < 300000) { const h = len(s.r) - T.R, f = api.localFrame(s.r), G = api.turnGuide(s), pad = h < 2000 && !G;
      const own = G ? G.ph === 'climb' : h < T.atm, x = Math.min(1, Math.max(0, (h - 286) / (54e3 - 286))), p = 90 * (1 - Math.pow(x, 0.6)) / D;
      const Y = own ? norm(add(mul(f.e, Math.cos(p)), mul(f.up, Math.sin(p)))) : G ? G.u : norm(sub(s.v, api.surfVel(T, s.r))), X = norm(cross(Y, f.n));
      s.q = api.qFromBasis(X, Y, cross(X, Y)); s.w = [0, 0, 0]; s.throttle = G && G.ph === 'coast' ? 0 : G || pad || h < T.atm ? 1 : 0;
      if (G && G.ph === 'burn' && !burn) burn = h; if (burn) low = Math.min(low, h);
      const F = api.turnFlat(s), heat = s.hot ? s.hot.T / s.hot.d.Tmax : 0; peak = Math.max(peak, heat); if (F && !w) w = { h, why: F.why };
      const el = elements(s.r, s.v, T.mu); if (!G && el.pe - T.R > T.atm) { out = 'orbit'; break; }
      if (!G && !pad && dot(s.v, s.r) < 0 && h < T.atm * 0.9) { out = 'fell'; break; }
      if (s.evIdx < s.events.length && s.throttle > 0 && (api.activeEngines(s).length === 0 || staged && api.dvRemaining(s).cur <= 0.5)) api.stage(s);
      api.advPhys(s); }
    return { out: s.alive ? out : 'burned up', w, peak, burn, low, left: s.alive ? api.dvRemaining(s).tot : 0 }; };
  // Δv left in orbit, m/s (v1.273; Beeper 1559 → 1468 with its second fin ring, Q202)
  const PIN = { Lunar: 4077, 'Crewed Lunar': 4653, 'Big Lunar': 4123, 'Sample Return': 4493, Probe: 4292, Orbiter: 799, Satellite: 715, 'TV Satellite': 3473,
    Heavy: 1284, 'Passenger Orbiter': 583, Beeper: 1468, Crossfeed: 2326 }, LUNAR = ['Lunar', 'Crewed Lunar', 'Big Lunar', 'Sample Return', 'Probe'];
  const R = Object.fromEntries(Object.keys(PIN).map(k => [k, fly(k)])), bad = [];
  for (const [k, r] of Object.entries(R)) { const lc = LUNAR.includes(k);
    if (r.out !== 'orbit' || r.w || Math.abs(r.left - PIN[k]) > 50 || lc && (r.peak >= 0.6 || !(r.low > 0.95 * T.atm))) bad.push(k); }
  const dry = fly('Crewed Lunar', false);   // flow-41's staging: the dry boosters ride along
  check('vehicle-39: every preset\'s standard climb, staged as designed, makes orbit with the Q483 warning quiet; the Lunar class (Lunar, Crewed Lunar, Big Lunar, Sample Return, Probe) with the pod under 60 % and the burn from ~100 km; Δv left as pinned',
    !bad.length,
    (bad.length ? `wrong: ${bad.join(', ')} · ` : '') + Object.entries(R).map(([k, r]) => `${k}: ${r.out}, ${r.w ? `${r.w.why} at ${(r.w.h / 1e3).toFixed(0)} km` : 'quiet'}, pod ${(r.peak * 100).toFixed(0)} %, burn from ${r.burn ? (r.burn / 1e3).toFixed(0) : '—'} km, ${r.left.toFixed(0)} m/s left`).join(' · ')
      + ` · the Crewed Lunar carrying its dry boosters: ${dry.out}, ${dry.w ? `${dry.w.why} at ${(dry.w.h / 1e3).toFixed(0)} km` : 'quiet'}, pod ${(dry.peak * 100).toFixed(0)} %`);
  for (const k of Object.keys(P)) if (!(k in keepProg)) delete P[k]; Object.assign(P, keepProg);
  api.S = keepS; api.t = keepT; api.FLEET.length = 0; api.FLEET.push(...F0);   // put back: later shards see the state they had
}

// vehicle-40. Every preset rolls out stable (worker session, QUEUE Q202, PLAYTEST #36): no stock design opens with Rollout's
// "Aerodynamically unstable" line, which a newcomer can't act on. The Hopper and the Beeper were at −0.05 calibers supersonic
// with one fin ring; a second ring puts them at +0.26 and +1.39. The margin is Rollout's own: the worse of full and supersonic.
{
  const cal = n => { const s = api.newShip(api.PRESETS[n]), A = api.analyze(s), c = r => (r.ycm - r.ycp) / (2 * s.radius); return Math.min(c(A.ful), c(A.sup)); };
  const M = Object.fromEntries(Object.keys(api.PRESETS).map(n => [n, cal(n)])), neg = Object.keys(M).filter(n => !(M[n] >= 0));
  check('vehicle-40: every preset rolls out stable in the air (Rollout\'s margin, the worse of full and supersonic, ≥ 0 calibers)',
    !neg.length && M.Hopper > 0.15 && M.Beeper > 0.15,
    (neg.length ? `unstable: ${neg.join(', ')} · ` : '') + Object.entries(M).map(([n, m]) => `${n} ${m.toFixed(2)}`).join(', '));
}

// vehicle-41. The drag table follows the craft's outline (vehicle, QUEUE R21; REVIEW-2026-11-09 § 2): `dragTable` was cached
// by part count and AoA bin, so a fairing jettison (the shell gone, its count unchanged) or a bay's doors kept the old
// table, and the impact predictor ran ~1.8× light on drag until the next staging. Now the cache also holds the outline it was
// measured on (`s.lines`, which `rebuildShape` replaces on every change), so the doors count while open and until shut.
{
  const fresh = (s, a) => { s.dragTab = null; return api.dragTable(s, a); }, same = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  const s = api.newShip(api.PRESETS.Satellite), F = s.events.find(e => e.fair), i5 = [2, 4, 6, 10].map(k => k * 2);   // Mach 1, 2, 3, 5
  const before = api.dragTable(s, 0), b5 = api.dragTable(s, 5); api.fairJettison(s, F.fair);
  const cached = api.dragTable(s, 0), after = fresh(s, 0), again = api.dragTable(s, 0);
  let bay = null; const bn = 'a bay ship (the stack of core § 29)';
  { const b = api.newShip(['core', 't1', 'bay', 'pod', 't2', 'kestrel']), shut = api.dragTable(b, 0); api.bayDoors(b, true); const op = api.dragTable(b, 0), opF = fresh(b, 0);
    const t0 = api.t; api.bayDoors(b, false); const closing = api.dragTable(b, 0); api.t += 5; api.bayTick(b); const back = api.dragTable(b, 0); api.t = t0; bay = { shut, op, opF, closing, back }; }
  const f = t => i5.map(k => t[k].toFixed(2)).join(', ');
  check('vehicle-41: the drag table is rebuilt when the outline changes: after a fairing jettison it equals a fresh one (and stays cached at that), and a bay\'s open roof likewise; the AoA bins still keep their own',
    same(cached, after) && !same(before, after) && again === after && !same(before, b5) && (!bay || same(bay.op, bay.opF) && !same(bay.shut, bay.op) && same(bay.closing, bay.op) && same(bay.back, bay.shut)),
    `Satellite CdA at Mach 1, 2, 3, 5: fairing on ${f(before)}; jettisoned ${f(cached)} (fresh ${f(after)})` + (bay ? ` · ${bn}: shut ${f(bay.shut)}, open ${f(bay.op)} (fresh ${f(bay.opF)}), still closing ${f(bay.closing)}, shut ${f(bay.back)}` : ' · no preset carries a bay'));
}

// vehicle-42. RCS doesn't fight the gimbals' feed-forward (vehicle, QUEUE R26, P1; REVIEW-2026-11-11 § 6, review/2026-11-11/r23e.mjs):
// physStep asked `ctrlAccel` for RCS's command after the aero pass had moved `s.simTA` on, so that call lost the aero
// feed-forward the first one had used, and RCS was told to push the cancelled aero moment back in. The Beeper with Docking's
// RCS rings and bottles, flown up on SAS along a pitch program: it burned all 30 kg of gas on the climb; now a few grams.
{
  const keepS = api.S, keepT = api.t;
  const d = api.toV2(api.PRESETS.Beeper), find = n => n.k === 't2' ? n : n.c.map(find).find(Boolean), tk = find(d.root);
  tk.c.push({ k: 'rcs', at: { y: 0.2, a: 0, n: 4, cy: 0.1 }, c: [] }, { k: 'rcs', at: { y: 1.8, a: 0, n: 4, cy: 0.1 }, c: [] }, { k: 'gas', at: { y: 1, a: Math.PI / 4, n: 2, cy: 0.3 }, c: [] });
  api.t = 0; const s = api.newShip(d), T = api.TELLUS, gas = () => s.parts.reduce((a, p) => a + (p.res && p.res.gas || 0), 0) * 1000;
  api.advPhys(s); s.sas = true; s.sasMode = 'stab'; s.throttle = 1; api.stage(s); s.rcs = true;
  const g0 = gas(), AS = T.atm / 7e4; let h = 0;
  for (let i = 0; i < 30000 && s.alive; i++) { const fr = api.localFrame(s.r); h = api.len(s.r) - T.R; if (h > T.atm) break;
    const r = 90 * (1 - Math.pow(Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))), 0.6)) * Math.PI / 180;
    s.hold = api.norm(api.add(api.mul(fr.e, Math.cos(r)), api.mul(fr.up, Math.sin(r))));
    if (api.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) api.stage(s); s.rcs = true; api.advPhys(s); }
  const used = g0 - gas();
  check('vehicle-42: RCS on through a Beeper\'s climb (Docking\'s RCS added) keeps its gas: under 1 kg of 30 used to the edge of the air, alive',
    s.alive && h > T.atm && g0 > 20 && used < 1, `gas used ${used.toFixed(2)} of ${g0.toFixed(1)} kg, reached ${(h / 1e3).toFixed(0)} km, alive ${s.alive} (was 30.0 of 30.0)`);
  api.S = keepS; api.t = keepT;
}

// vehicle-43. Three physics fixes (vehicle, QUEUE R22; REVIEW-2026-11-09 § 2): (a) `fall()` no longer predicts an impact in the
// past when the craft is outbound on an escape (the crossing is behind it: cruiseStep's `dt>=0` guard); (b) a pure ignition that
// fails to light stays the next event and runs none of its other effects (chute, fairing, spin motors, groups), which had run
// again on the retry; (d) `ascentRun` takes the level's air once (the drag table already has it: Easy's drag was 0.75² of
// Normal's). (c), `detach()`'s momentum, is parked on branch `r22-detach` (notes/vehicle.md § v1.315).
{
  const T = api.TELLUS, keepS = api.S, keepT = api.t, P = api.PROG, keepP = { flights: P.flights, lvl: P.lvl };
  // (a) 200 km up, outbound at 1.2 × escape speed, angled 60° off vertical: the periapsis is under the air, the entry behind
  const r = [T.R + 2e5, 0, 0], ve = Math.sqrt(2 * T.mu / (T.R + 2e5)) * 1.2, v = [ve * 0.5, ve * 0.866, 0], el = api.elements(r, v, T.mu);
  const fa = api.fall(T, r, v, 1000, () => 0);
  // (b) the Satellite's upper-stage engine as an extra pure-ignition event that also arms the chute; rolled until it fails
  const s = api.newShip(api.PRESETS.Satellite), kE = s.parts.find(p => p.on && p.d.kind === 'engine' && p.seg !== s.parts.find(q => q.on && q.d.kind === 'engine').seg)?.seg;
  const TS = api.TEST, nf = TS.nofail; TS.nofail = false; delete P.lvl;
  // (R2) the dice: igniteOK rolls on PROG.flights, the craft's kicks and the world's seed. The section starts on a fresh SIM
  // (world 12345, no know-how, TEST.kh off), so no earlier section can leave it without a wseed (Q604: every roll NaN) or
  // with the engine already known; the loop slices' save/restore of kh/dev/lines and Q604's pin are gone
  let failed = null, at = null;
  if (kE != null) { s.events.push({ decouple: [], ignite: [kE], chute: true }); const ix = s.events.length - 1;
    for (let f = 1; f < 400 && !failed; f++) { P.flights = f; s.evIdx = ix; s.chute = false; s.segs[kE].ignited = false; api.stage(s);
      if (s.evIdx === ix) failed = { f, chute: s.chute }; }
    TS.nofail = true; if (failed) { api.stage(s); at = { idx: s.evIdx, chute: s.chute, lit: !!s.segs[kE].ignited }; } }
  TS.nofail = nf;
  // (d) the drag the ascent estimate integrates: Easy over Normal, at the level's air once
  const asc = lv => { if (lv) P.lvl = lv; else delete P.lvl; const x = api.newShip(api.PRESETS.Orbiter); x.dragTab = null; return api.dragTable(x, 0)[4]; };
  const n0 = asc(null), e0 = asc('easy'); delete P.lvl;
  const fsrc = readFileSync(new URL('./sim/flight.js', import.meta.url), 'utf8'), a0 = fsrc.indexOf('function ascentRun('), ar = fsrc.slice(a0, fsrc.indexOf('return out}', fsrc.indexOf('const tab=', a0)));
  const arOnce = ar.length > 500 && /dragTable/.test(ar) && !/lvl\(\)\.air/.test(ar);
  Object.assign(P, keepP); if (keepP.lvl == null) delete P.lvl; api.S = keepS; api.t = keepT;
  check('vehicle-43: (a) no impact in the past outbound on an escape; (b) a failed pure ignition stays the next event and arms nothing until it lights; (d) the ascent estimate takes Easy\'s air once',
    el.e > 1 && el.pe < T.R + T.atm && fa == null
      && failed && failed.chute === false && at && at.lit && at.chute
      && Math.abs(e0 / n0 - api.LEVELS.easy.air) < 0.02 && arOnce,
    `(a) e ${el.e.toFixed(2)}, pe ${((el.pe - T.R) / 1e3).toFixed(0)} km: ${fa == null ? 'no impact' : `impact at t ${fa.t?.toFixed?.(0)}`}` +
    ` · (b) ${failed ? `failed on flight ${failed.f}, chute ${failed.chute ? 'ARMED' : 'not armed'}; retried: ${at.lit ? 'lit' : 'not lit'}, chute ${at.chute ? 'armed' : 'not armed'}` : 'no failure found'}` +
    ` · (d) CdA at Mach 2, Easy / Normal ${(e0 / n0).toFixed(3)} (air ${api.LEVELS.easy.air}); ascentRun ${arOnce ? 'without' : 'WITH'} its own air factor`);
}

// vehicle-44. The builder under the unlock map (vehicle, QUEUE Q578; plan Q573 slice 2): a preset with a part not open yet
// says what it waits for (`stackWaits`, chapter order: the Hopper waits for the structural test and the hop; the Sounding
// for nothing); the closed parts fold by chapter (`closedParts`), each mission's under one reason line, a family's named
// in it; every closed part once; none when everything is open. The palette and the preset picker read them.
{
  const A = new Function(src + 'return {PROG,HOOK,PARTS,PRESETS,programNew,chooseStart,stackKeys,stackWaits,closedParts,partOpen,MISSIONS,PART_FAMILY};')(), P = A.PROG;
  A.HOOK.save = () => {}; A.HOOK.msg = () => {}; A.HOOK.news = () => {}; A.programNew(); A.chooseStart('agency');
  const hop = A.stackWaits(A.PRESETS.Hopper).map(w => w.id), snd = A.stackWaits(A.PRESETS.Sounding), sat = A.stackKeys(A.PRESETS.Satellite);
  const C = A.closedParts(), flat = C.flatMap(c => c.groups.flatMap(g => g.keys)), shut = Object.keys(A.PARTS).filter(k => !A.partOpen(k).ok);
  const once = flat.length === shut.length && new Set(flat).size === flat.length && shut.every(k => flat.includes(k));
  const c1 = C[0] && /^Chapter 1/.test(C[0].name), eraLast = C[C.length - 1] && C[C.length - 1].ch === 'era';
  const kit = C.flatMap(c => c.groups).find(g => g.id === 'loads'), kitOK = kit && /orbital kit/.test(kit.line) && kit.keys.includes('kestrel') && kit.keys.includes('petrel');
  for (const M of A.MISSIONS) P.done[M.id] = { day: 0 }; P.compEra = 9;
  const none = A.closedParts().filter(c => c.ch !== 'era').length === 0 && A.stackWaits(A.PRESETS.Hopper).length === 0;
  const bsrc = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const wired = /closedParts\(/.test(bsrc) && /Not open yet \(\$\{n\}\)/.test(bsrc) && /stackWaits\(PRESETS\[k\]\)/.test(bsrc) && /st\.lockOpen/.test(bsrc);
  check('vehicle-44: presets say what they wait for (Hopper: structural test, then the hop; Sounding: nothing; payload blocks read too); closed parts fold by chapter, each once, a family named on its line, eras last; none when everything is open; the palette and the picker read them',
    hop.join() === 'loads,hop' && !snd.length && sat.length > 3 && once && c1 && eraLast && kitOK && none && wired,
    `Hopper waits ${hop.join(', ')}; Sounding ${snd.length}; Satellite keys ${sat.length}; closed ${shut.length} in ${C.length} chapters (once ${once}, ch1 first ${c1}, eras last ${eraLast}, kit ${kitOK}); all open ${none}; wired ${wired}`);
}
// vehicle-45. Thrust on the ground moves the craft (vehicle, QUEUE Q545; PLAYTEST #151): a landed craft sleeps (pinned, no
// jitter) until thrust on its side, or the keys turning it with its wheels or RCS, wake it (rouse); then it is a free body
// held by the ground at its feet and its whole outline (hullPts), with friction. (1) A toppled lander (vehicle-38's, tank at
// 30 %) rights itself with its wheels on Selene and Nyx, with RCS alone on Nyx; so does the Hopper on Nyx (on Selene its
// wheels can't lift it); it stands again (s.tipped cleared) and lifts off. (2) Full throttle on its side shoves it along the
// ground; what breaks, breaks by the sim's strike law (groundHits: a boulder field at its slide speed) and the craft is lost
// only with its root; a gentle push slides it and it comes to rest on its side again, its buried parts recomputed. (3) At
// rest it doesn't drift: asleep 60 s, nothing moves; woken by a tap and left, it settles again; awake under thrust short of
// its weight for 60 s it moves < 1 cm and gains no speed. Its own sim (vehicle-38's drop); nothing shared to restore.
{
  const D = new Function(src + 'return {newShip,toV2,HOOK,SELENE,NYX,PRESETS,INP,fromPF,toPF,groundAlt,groundR,terrainSlope,surfaceAt,surfaceHit,surfVel,qFromBasis,qrot,qconj,physStep,DT,footPoints,tipSpeed,recNew,stage,bodyOmega,len,norm,add,sub,mul,dot,cross,clamp,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};')();
  const msgs = []; Object.assign(D.HOOK, { msg: m => msgs.push(m), boom: () => {}, rebuild: () => {}, news: () => {}, debris: () => {} });
  const DG = Math.PI / 180, U = (la, lo) => [Math.cos(la * DG) * Math.cos(lo * DG), Math.sin(la * DG), Math.cos(la * DG) * Math.sin(lo * DG)], K = ['pitch', 'yaw', 'roll'];
  // (Q91) on Selene's relief, flat for 60 m round, so a slide doesn't run it onto a slope
  const flatAt = (B, u) => { const e = D.norm(D.cross([0, 1, 0], u)), n = D.cross(u, e), k = 60 / B.R; return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => D.terrainSlope(B, D.norm(D.add(u, D.add(D.mul(e, a * k), D.mul(n, b * k))))) < 0.02); };
  const flat = B => { for (let la = -30; la <= 30; la += 0.5) for (let lo = -60; lo < 60; lo += 0.5) { const u = U(la, lo); const su = D.surfaceAt(B, u); if (D.surfaceHit(su, u, B) > 0) continue; if (flatAt(B, u)) return u; } };
  // set it down upright 0.2 m up, falling at 1 m/s and drifting k× the speed it tips over at (k 0: it stands), SAS off
  const drop = (B, stack, k) => { D.t = 0; const u = flat(B), s = D.newShip(stack); D.S = s; Object.assign(s, { landed: false, body: B, sas: false, throttle: 0 }); msgs.length = 0;
    for (const p of s.parts) if (p.res.fuel != null) p.res.fuel *= 0.3;
    s.rec = D.recNew(); s.rec.launched = true; const vt = D.tipSpeed(s, B.mu / B.R ** 2), fy = Math.min(...D.footPoints(s).map(f => f.pt[1])) - s.cm[1];
    s.r = D.fromPF(B, D.mul(u, B.R + D.groundAlt(B, u) - fy + 0.2), 0); const up = D.norm(s.r), e = D.norm(D.cross([0, 1, 0], up));
    s.v = D.add(D.surfVel(B, s.r), D.add(D.mul(up, -1), D.mul(e, k * vt))); s.q = D.qFromBasis(e, up, D.cross(e, up)); s.w = [0, 0, 0];
    for (let i = 0; i < 40 / D.DT && s.alive && !s.landed; i++) D.physStep(s, D.DT); D.stage(s); return s; };
  const tilt = s => Math.acos(D.clamp(D.dot(D.qrot(s.q, [0, 1, 0]), D.norm(s.r)), -1, 1)) / DG, spin = s => D.len(D.sub(s.w, [0, D.bodyOmega(s.body), 0]));
  const agl = s => D.len(s.r) - D.groundR(s.body, D.toPF(s.body, s.r, D.t)), pfOf = s => D.toPF(s.body, s.r, D.t);
  // a pilot on the keys (SAS off): turn the nose up at ≤ 0.4 rad/s, braking as it comes
  const steerUp = s => { const up = D.norm(s.r), Y = D.qrot(s.q, [0, 1, 0]), a = D.cross(Y, up), al = D.len(a), ang = Math.atan2(al, D.dot(Y, up));
    const wd = D.mul(al > 1e-9 ? D.mul(a, 1 / al) : [0, 0, 0], Math.min(0.4, 0.8 * ang)), e = D.qrot(D.qconj(s.q), D.mul(D.sub(wd, D.sub(s.w, [0, D.bodyOmega(s.body), 0])), 4));
    D.INP.yaw = D.clamp(e[0], -1, 1); D.INP.pitch = -D.clamp(e[2], -1, 1); D.INP.roll = 0; };
  const lander = rcs => { const d = D.toV2(['sci', 'core', 't1', 'wren']), fd = (n, k) => n.k === k ? n : (n.c || []).map(c => fd(c, k)).find(Boolean);
    fd(d.root, 't1').c.push({ k: 'whip', at: { y: 0.5, a: 0, n: 1 }, c: [] }, { k: 'whip', at: { y: 0.5, a: Math.PI, n: 1 }, c: [] });
    if (rcs) fd(d.root, 't1').c.push({ k: 'rcs', at: { y: 1.0, a: 0, n: 4, cy: 0.1 }, c: [] }, { k: 'rcs', at: { y: 0.1, a: 0, n: 4, cy: 0.1 }, c: [] }, { k: 'gas', at: { y: 0.5, a: Math.PI / 4, n: 2, cy: 0.3 }, c: [] });
    return d; };
  // (1) on its side, right it with the keys, let it settle, then full throttle
  const right = (B, stack, rcs) => { const s = drop(B, stack, B === D.NYX ? 2.5 : 1.5), was = !!s.tipped && s.alive; if (!was) return { was, s };
    if (rcs) { s.rcs = true; s.parts.find(p => p.d.key === 'core').dmg = 0.99; }   // the wheels out (1 % left): RCS alone
    msgs.length = 0; const t0 = D.t; let up = null, set = null, lift = null, stood = null;
    for (let i = 0; i < 60 / D.DT && s.alive; i++) {
      if (up == null) { if (tilt(s) > 2 || spin(s) > 0.03) steerUp(s); else { up = D.t - t0; for (const k of K) D.INP[k] = 0; s.sas = true; } }
      else if (set == null && s.landed) { set = D.t - t0; stood = !s.tipped && s.parts.every(p => !p.buried); s.throttle = 1; }
      else if (set != null && agl(s) > 10) { lift = D.t - t0 - set; break; }
      D.physStep(s, D.DT); }
    for (const k of K) D.INP[k] = 0; return { was, s, up, set, lift, stood, said: msgs.some(m => /^Standing again on/.test(m)) }; };
  const R1 = { 'lander, Selene': right(D.SELENE, lander()), 'lander, Nyx': right(D.NYX, lander()), 'RCS lander (wheels out), Nyx': right(D.NYX, lander(true), true), 'Hopper, Nyx': right(D.NYX, D.PRESETS.Hopper) };
  const hs = right(D.SELENE, D.PRESETS.Hopper), f1 = r => r.was ? `up in ${r.up?.toFixed(1)} s, settled ${r.set?.toFixed(1)} s${r.stood ? '' : ' (not standing)'}, 10 m up ${r.lift?.toFixed(1)} s after full throttle` : 'did not topple';
  check('vehicle-45: (Q545) a toppled lander rights itself with its wheels on Selene and Nyx, with RCS alone on Nyx; the Hopper on Nyx; each stands again (no longer on its side) and lifts off; the Hopper\'s wheels can\'t lift it on Selene',
    Object.values(R1).every(r => r.was && r.s.alive && r.up != null && r.up < 15 && r.stood && r.said && r.lift != null && r.lift < 5) && hs.was && hs.s.alive && hs.up == null && !!hs.s.tipped,
    Object.entries(R1).map(([k, r]) => `${k}: ${f1(r)}`).join(' · ') + ` · Hopper, Selene: ${hs.was ? (hs.up == null ? `still on its side${hs.s.tipped ? '' : '?'}` : 'righted?!') : 'did not topple'}`);
  // (2) full throttle on its side for 20 s; a gentle push for 3 s, then left
  const blast = (B, stack) => { const s = drop(B, stack, B === D.NYX ? 2.5 : 1.5), was = !!s.tipped && s.alive, p0 = pfOf(s), d0 = new Map(s.parts.map(p => [p, p.dmg || 0])); msgs.length = 0; s.throttle = 1; let w = 0, far = 0;
    for (let i = 0; i < 20 / D.DT && s.alive; i++) { D.physStep(s, D.DT); w = Math.max(w, spin(s)); far = Math.max(far, D.len(D.sub(pfOf(s), p0))); }
    const hurt = s.parts.filter(p => (p.dmg || 0) > d0.get(p) + 1e-9), why = hurt.every(p => p.dmg >= 1 && !p.on || p === s.root && /hit /.test(s.lossWhy || "") || msgs.some(m => m.startsWith(`The ${p.d.name.toLowerCase()} hit `)) || p.dmg < 0.2);
    return { was, s, w, far, hurt, why }; };
  const push = (B, stack) => { const s = drop(B, stack, B === D.NYX ? 2.5 : 1.5), was = !!s.tipped && s.alive, p0 = pfOf(s); s.throttle = 0.15; for (let i = 0; i < 3 / D.DT; i++) D.physStep(s, D.DT); s.throttle = 0; msgs.length = 0;
    let rest = null; for (let i = 0; i < 40 / D.DT && s.alive && rest == null; i++) { D.physStep(s, D.DT); if (s.landed) rest = D.t; }
    return { was, s, far: D.len(D.sub(pfOf(s), p0)), rest, said: msgs.some(m => /^At rest on its side on/.test(m)), buried: s.parts.filter(p => p.on && p.buried).length }; };
  const B1 = { 'lander, Selene': blast(D.SELENE, lander()), 'Hopper, Nyx': blast(D.NYX, D.PRESETS.Hopper) }, P1 = (() => { const g = D.SELENE.ground; D.SELENE.ground = null; try { return push(D.SELENE, lander()); } finally { D.SELENE.ground = g; } })();   // (Q91) on Selene's relief its tank rolls on any slope: the push is measured on the plain sphere
  const f2 = r => `${r.was ? '' : '(did not topple) '}${r.s.alive ? 'alive' : r.s.lossWhy}; ran ${r.far.toFixed(0)} m, spun up to ${r.w.toFixed(2)} rad/s; ${r.hurt.length} parts damaged${r.why ? '' : ' (unexplained!)'}`;
  check('vehicle-45: (Q545) full throttle on its side shoves it along the ground, damage only by the sim\'s strike law (lost only with its root); pushed gently it slides and comes to rest on its side again, buried parts recomputed',
    Object.values(B1).every(r => r.was && r.far > 20 && r.why && (r.s.alive || /^destroyed: its .+ hit .+ at \d+ m\/s|^destroyed: hit /.test(r.s.lossWhy || ''))) && P1.was && P1.s.alive && P1.far > 0.3 && P1.rest != null && !!P1.s.tipped && P1.s.landed && P1.said,
    Object.entries(B1).map(([k, r]) => `${k}: ${f2(r)}`).join(' · ') + ` · pushed at 15 % for 3 s: slid ${P1.far.toFixed(1)} m, at rest after ${P1.rest != null ? (P1.rest - 3).toFixed(1) : '?'} s on its side ${!!P1.s.tipped}, ${P1.buried} buried`);
  // (3) upright at rest: asleep 60 s; a tap of the keys wakes it, then it settles; awake under 50 % of its weight in thrust for 60 s
  const s = drop(D.SELENE, lander(), 0), ok0 = s.alive && s.landed && !s.tipped, pA = pfOf(s); for (let i = 0; i < 60 / D.DT; i++) D.physStep(s, D.DT); const asleep = D.len(D.sub(pfOf(s), pA));
  D.INP.pitch = 0.2; D.physStep(s, D.DT); D.INP.pitch = 0; const woke = !s.landed && !!s.roused; let back = null; for (let i = 0; i < 30 / D.DT && back == null; i++) { D.physStep(s, D.DT); if (s.landed) back = i * D.DT; }
  const wake = (B => { const W = s.mass * B.mu / D.len(s.r) ** 2, T = 18e3; s.throttle = 0.5 * W / T; D.INP.pitch = 0.01; D.physStep(s, D.DT); D.INP.pitch = 0;
    for (let i = 0; i < 2 / D.DT; i++) D.physStep(s, D.DT); const p0 = pfOf(s); let v1 = 0, v2 = 0;
    for (let i = 0; i < 60 / D.DT; i++) { D.physStep(s, D.DT); const v = D.len(D.sub(s.v, D.surfVel(B, s.r))); if (i < 30 / D.DT) v1 = Math.max(v1, v); else v2 = Math.max(v2, v); }
    return { awake: !s.landed, moved: D.len(D.sub(pfOf(s), p0)), v1, v2 }; })(D.SELENE);
  check('vehicle-45: (Q545) upright at rest on Selene nothing drifts: asleep 60 s it doesn\'t move; a tap of the keys wakes it and it settles again; awake under thrust half its weight for 60 s it moves < 1 cm and gains no speed',
    ok0 && asleep < 1e-6 && woke && back != null && back < 20 && wake.awake && wake.moved < 0.01 && wake.v2 <= wake.v1 + 1e-4 && wake.v2 < 0.005,
    `${ok0 ? "" : "(did not stand) "}asleep 60 s: ${(asleep * 100).toFixed(2)} cm; tapped: woke ${woke}, asleep again after ${back?.toFixed(1)} s; awake at 50 % of its weight${wake.awake ? "" : " (asleep?)"}: moved ${(wake.moved * 100).toFixed(2)} cm in 60 s, top speed ${(wake.v1 * 1000).toFixed(1)} then ${(wake.v2 * 1000).toFixed(1)} mm/s`);
}

// vehicle-46. The builder acts only on the Assembly (vehicle + flow, QUEUE R28; REVIEW-2026-11-11 § 6, R13g): a click on the
// rocket at the Rollout (or the title, the Program, the Mission card, the Debrief) had picked a part up and edited the design,
// and the builder's keys acted from the title. Run in review 2's headless harness (builder.js and the sim, DOM and GL stubbed).
{
  const { createRequire } = await import('module');
  const run = createRequire(import.meta.url)('./review/2026-11-11/app/A_harness.cjs');
  const r = run(`
const cvs=document.getElementById('gl');
function aim(){const q=S.q;HOOK.view={camW:qrot(q,[30,0,0]),Fw:qrot(q,[-1,0,0]),R:qrot(q,[0,0,1]),U:qrot(q,[0,1,0]),tanX:.6,tanY:.5,W:1000,H:800}}
function click(){aim();const e={target:cvs,clientX:500,clientY:400,button:0,preventDefault(){},stopPropagation(){this.stopped=true}};
  fire('mousemove',e);fire('mousedown',e);fire('mouseup',e);return e}
const key=(k,ctrl)=>fire('keydown',{key:k,ctrlKey:!!ctrl,target:{tagName:'BODY'},preventDefault(){}});
const fresh=()=>{atTitle=atRoll=atHQ=atDeb=atMC=false;stackDef=JSON.parse(JSON.stringify(PRESETS.Orbiter));S=newShip(stackDef);editorChanged();BLD.st.held=null;BLD.st.sel=null;BLD.st.undo.length=0};
BLD.init();const out={};
for(const [scr,set] of [['title',()=>atTitle=true],['rollout',()=>atRoll=true],['program',()=>atHQ=true],['debrief',()=>atDeb=true],['mission',()=>atMC=true],['assembly',()=>{}]]){
  fresh();set();const n0=S.parts.length,e0=EDN,e=click();
  out[scr]={screen:screenNow(),parts:[n0,S.parts.length],held:BLD.st.held?BLD.st.held.k:null,edits:EDN-e0,stopped:!!e.stopped}}
// keys: a part held on the Assembly, then the title: Delete, Ctrl+Z and X do nothing there; back on the Assembly they act
fresh();click();const held=BLD.st.held&&BLD.st.held.k,u0=BLD.st.undo.length,sym0=BLD.st.sym;atTitle=true;const e1=EDN;
key('Delete');key('z',true);key('x');
out.keys={held,title:{still:BLD.st.held&&BLD.st.held.k,undo:[u0,BLD.st.undo.length],sym:BLD.st.sym===sym0,edits:EDN-e1}};
atTitle=false;key('x');out.keys.assemblyX=BLD.st.sym!==sym0;
return out`);
  const off = ['title', 'rollout', 'program', 'debrief', 'mission'], o = r[off[0]];
  const quiet = off.every(k => { const x = r[k]; return x.screen === k && x.parts[0] === x.parts[1] && !x.held && !x.edits && !x.stopped; });
  const A = r.assembly, asm = A.parts[1] < A.parts[0] && !!A.held && A.edits === 1 && A.stopped;
  const K = r.keys, keys = !!K.held && K.title.still === K.held && K.title.undo[0] === K.title.undo[1] && K.title.sym && !K.title.edits && K.assemblyX;
  const rsrc = readFileSync(new URL('./app/render.js', import.meta.url), 'utf8'), ov = /const building=screenNow\(\)==='assembly';/.test(rsrc);
  check('vehicle-46: the builder acts only on the Assembly: a click on the rocket elsewhere picks nothing up, its keys are quiet from the title; on the Assembly both act',
    quiet && asm && keys && ov,
    off.map(k => `${k} ${r[k].parts.join('→')}${r[k].held ? ' held ' + r[k].held : ''}`).join(', ') + ` · assembly ${A.parts.join('→')} held ${A.held}` +
    ` · title keys: still holding ${K.title.still}, undo ${K.title.undo.join('→')}, X ${K.title.sym ? 'quiet' : 'acted'}; on the Assembly X ${K.assemblyX ? 'acts' : 'quiet'} · markers ${ov}`);
}

// vehicle-47. `detach()` keeps momentum (vehicle, QUEUE R22, the parked fourth: notes/vehicle.md § v1.315): the kick is how fast
// the pieces part, shared by mass on both branches (the debris branch had given the craft no reaction), and the craft's velocity
// follows its centre of mass. Parked on branch r22-detach until the long scripted flights tolerate it.
{
  const keepS = api.S, keepT = api.t;
  // (c) momentum through a stage drop (debris branch) and a crew pod leaving its stage (vessel branch)
  const mom = (list, k) => list.reduce((a, x) => a.map((c, i) => c + x.m * x.v[i]), [0, 0, 0])[k];
  const drop = name => { const D = [], H = api.HOOK, d0 = H.debris, s0 = H.sep; H.debris = o => D.push({ m: o.mass, v: o.v }); H.sep = () => {};
    api.t = 0; const c = api.newShip(api.PRESETS[name]); api.advPhys(c); c.w = [0, 0.05, 0.02]; api.geom(c);
    const before = [{ m: c.mass, v: c.v.slice() }]; const ev = c.events.find(e => e.decouple.length); c.evIdx = c.events.indexOf(ev); api.stage(c);
    H.debris = d0; H.sep = s0; const after = [{ m: c.mass, v: c.v }, ...D];
    return { dp: Math.hypot(...[0, 1, 2].map(k => mom(after, k) - mom(before, k))) / before[0].m, n: D.length, dv: api.len(api.sub(c.v, before[0].v)) }; };
  const orb = drop('Orbiter');
  api.S = keepS; api.t = keepT;
  check('vehicle-47: a stage drop keeps momentum (the craft takes the reaction, its velocity follows its centre of mass)',
    orb.n > 0 && orb.dp < 1e-6, `Orbiter's drop: ${orb.n} debris, momentum change ${orb.dp.toExponential(1)} m/s × M, craft Δv ${orb.dv.toFixed(2)} m/s`);
}

// vehicle-48. The frame as a sized part (vehicle, QUEUE Q617, D47 point 1; notes/vehicle.md § "Plan: the bench as its own
// builder", slice 1): a `frame` node carries fr {n, w, h, top} and frameDef sizes it at layout, one cached definition per
// shape with the part's own key. Its mass goes with its skin, its radius is half its width; what stacks on it stands at its
// height; the payload adapter is picked by its radius; a saved design reads back the same; a registered craft keeps the shape.
{
  const P = api.PARTS, F = P.frame, near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
  // (a) each shape: mass from the skin's area (sides and both ends), 18 kg a square metre; radius w/2
  const skin = (n, w, h) => { const r = w / 2; return n * 2 * r * Math.sin(Math.PI / n) * h + n * r * r * Math.sin(2 * Math.PI / n); };
  const shapes = api.FR_N.map(([n, nm]) => { const d = api.frameDef(F, { n, w: 1, h: 1, top: 1 }); return { nm, kg: d.m * 1000, want: 18 * skin(n, 1, 1), r: d.r, key: d.key }; });
  const okShapes = shapes.every(x => near(x.kg, x.want, 0.06) && x.r === 0.5 && x.key === 'frame') && shapes[0].kg < shapes[1].kg && shapes[2].kg < shapes[3].kg;
  const tap = api.frameDef(F, { n: 6, w: 1, h: 1, top: 0.5 }), str = api.frameDef(F, { n: 6, w: 1, h: 1, top: 1 });
  const okTaper = tap.m < str.m && near(tap.rt, 0.25) && tap.r === 0.5 && near(tap.prof[1][0], 0.25) && tap.pk < str.pk;
  // the palette's part is the default shape; the same shape is the same definition; odd values are brought into range
  const c = api.frOf({ n: 5, w: 9, h: 0.01, top: 0.1 });
  const okDef = api.frameDef(F) === F && api.frameDef(F, { n: 6, w: 0.9, h: 0.8, top: 1 }) === F && api.frameDef(F, { n: 4, w: 2, h: 1, top: 1 }) === api.frameDef(F, { n: 4, w: 2.04, h: 1.01, top: 1 }) &&
    c.n === 6 && c.w === 3 && c.h === 0.2 && c.top === 0.3 && Object.keys(P).every(k => k === 'frame' || api.nodeDef({ k }) === P[k]) && near(F.pk, 1);
  // (b) laid out: what stands on it starts at its height; its own mass is in the craft's
  const fr = { n: 4, w: 1.6, h: 1.2, top: 0.5 };
  const pd = { v: 2, root: { k: 'frame', fr, c: [{ k: 'core6', at: 'u', c: [] }, { k: 'whip', at: { y: 0.6, a: 0, n: 1 }, c: [] }] } };
  const s = api.newShip(JSON.parse(JSON.stringify(pd))), pf = s.parts.find(p => p.d.key === 'frame'), pc = s.parts.find(p => p.d.key === 'core6'), pw = s.parts.find(p => p.d.key === 'whip');
  const sized = api.frameDef(F, fr), okLay = pf.d === sized && near(pf.h, 1.2) && near(pc.y0 - pf.y0, 1.2) && near(s.mass, (sized.m + P.core6.m + P.whip.m) * 1000, 0.01) &&
    near(Math.hypot(pw.pos[0], pw.pos[2]), (0.8 + 0.4) / 2 + (P.whip.off || 0), 0.05);
  // (c) the adapter under it on a rocket goes by its radius
  const adOf = w => { const d = api.toV2(['fair', 't2', 'petrel']), f = d.root.k === 'fair' ? d.root : (function g(n) { return n.k === 'fair' ? n : (n.c || []).map(g).find(Boolean); })(d.root);
    f.c.push({ k: 'pay', pid: null, name: 'test', at: 'u', pd: { v: 2, root: { k: 'frame', fr: { n: 6, w, h: 0.5, top: 1 }, c: [] } }, c: [] });
    const r = api.newShip(d), a = r.parts.find(p => api.isAdapter(p.d)), fp = r.parts.find(p => p.d.key === 'frame'); return { ad: a && a.d.key, want: api.payAdapter(w / 2), sits: a && fp ? fp.y0 - (a.y0 + a.h) : NaN }; };
  const A = [0.5, 1.2, 2.4].map(adOf), okAd = A.every(x => x.ad === x.want && near(x.sits, 0)) && A[0].ad !== A[1].ad;
  // (d) a save reads back the same craft; a registered craft's shape keeps the frame's size
  const s2 = api.newShip(JSON.parse(JSON.stringify(pd))), okSave = near(s2.mass, s.mass) && s2.parts.find(p => p.d.key === 'frame').d === sized;
  const sh = JSON.parse(JSON.stringify(api.shapeOf(s.parts.filter(p => p.on), false))), so = sh.find(o => o.k === 'frame'), okShape = api.shDef(so) === sized && api.shDef({ k: 'core6' }) === P.core6 && api.shDef({ k: 'nope' }) === undefined;
  check('vehicle-48: a frame is sized by its node: mass from its skin, radius from its width; parts stand at its height; the adapter goes by its radius; saves and registered shapes keep it',
    okShapes && okTaper && okDef && okLay && okAd && okSave && okShape,
    `1 × 1 m: ${shapes.map(x => `${x.nm} ${x.kg.toFixed(1)} kg`).join(', ')}; tapered to half ${(tap.m * 1000).toFixed(1)} kg; default ${(F.m * 1000).toFixed(1)} kg; ` +
    `laid out ${okLay} (core at ${(pc.y0 - pf.y0).toFixed(2)} m, whip ${Math.hypot(pw.pos[0], pw.pos[2]).toFixed(2)} m out); adapters ${A.map(x => x.ad).join(', ')} (${okAd}); save ${okSave}; shape ${okShape}; shapes ${okShapes}, taper ${okTaper}, defs ${okDef}`);
}

// vehicle-49. Mounts on a frame, upright (vehicle, QUEUE Q618, D47 point 1; notes/vehicle.md § "Plan: the bench as its own
// builder", slice 2): a part on a frame's face, edge or corner carries a pose (foot, rotation); partC, partAxis and partBox
// read it; geom's inertia turns the part's own cylinder with it. Against hand numbers on a 1 × 1 m square frame (corners at
// 0°, 90°, 180°, 270°, so face s0's normal is at 45°); reshaping keeps places; the fairing fit and the adapter ring read the
// posed shape; a save and a registered shape keep the pose.
{
  const P = api.PARTS, near = (a, b, e = 1e-9) => Math.abs(a - b) < e, nearV = (a, b, e = 1e-9) => a.every((x, i) => near(x, b[i], e));
  const c = Math.SQRT1_2, fr = { n: 4, w: 1, h: 1, top: 1 }, S = d => api.newShip(JSON.parse(JSON.stringify(d)));
  const pay = (kids, f = fr) => ({ v: 2, root: { k: 'frame', fr: f, c: kids } });
  // (a) a 0.4 m propellant sphere in the middle of face s0: its foot at (0.25, 0.5, 0.25) on the frame, standing along (c, 0, c)
  const sp = P.sph4, s1 = S(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, c: [] }])), pf = s1.parts.find(p => p.d.key === 'frame'), ps = s1.parts.find(p => p.d.key === 'sph4');
  const foot = [0.25, pf.y0 + 0.5, 0.25], n0 = [c, 0, c], C0 = foot.map((v, i) => v + n0[i] * sp.h * sp.cm);
  const reach = Math.hypot(Math.hypot(0.25, 0.25) + sp.h, sp.r);   // the far end's rim, sideways along the face
  const B = api.partBox(ps), okPose = !!ps.pose && nearV(ps.pose.f, foot) && nearV(api.partAxis(ps), n0) && nearV(api.partC(ps), C0) &&
    near(B.lo, foot[1] - sp.r) && near(B.hi, foot[1] + sp.r) && near(B.reach, reach) && nearV(api.partAxis(pf), [0, 1, 0]);
  // (b) the craft: mass and centre of mass, and inertia by hand: the sphere's own cylinder (ip across, ir along its axis)
  // turned to 45° gives (ip+ir)/2 about x and z and ip about y, plus each part's mass times its distance squared
  const mf = pf.d.m * 1000, ms = sp.m * 1000, M = mf + ms, Cf = [0, pf.y0 + pf.h * pf.d.cm, 0], cm = Cf.map((v, i) => (v * mf + C0[i] * ms) / M);
  const cyl = (m, r, h) => [m * (h * h / 12 + r * r / 4), m * r * r / 2], [fp_, fr_] = cyl(mf, pf.d.r, pf.h), [sp_, sr_] = cyl(ms, sp.r, sp.h);
  const pa = (m, p) => { const d = p.map((v, i) => v - cm[i]); return [m * (d[1] ** 2 + d[2] ** 2), m * (d[0] ** 2 + d[2] ** 2), m * (d[0] ** 2 + d[1] ** 2)]; };
  const Pf = pa(mf, Cf), Ps = pa(ms, C0), I = [Pf[0] + fp_ + Ps[0] + (sp_ + sr_) / 2, Pf[1] + fr_ + Ps[1] + sp_, Pf[2] + fp_ + Ps[2] + (sp_ + sr_) / 2];
  const okGeom = near(s1.mass, M, 1e-9) && nearV(s1.cm, cm, 1e-12) && nearV(s1.I, I, 1e-9) && near(s1.len, 1, 1e-12);
  // (c) two copies (s0 and s2) balance on the axis; an edge, a corner, the top and the bottom point where they should
  const s2 = S(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5, n: 2 }, c: [] }])), two = s2.parts.filter(p => p.d.key === 'sph4');
  const okCopies = two.length === 2 && near(Math.hypot(s2.cm[0], s2.cm[2]), 0, 1e-12) && nearV(api.partAxis(two[1]), [-c, 0, -c]);
  const s3 = S(pay([{ k: 'batt3', at: { e: 'v0', t: 0.25 }, c: [] }, { k: 'batt3', at: { c: 'ct0' }, c: [] }, { k: 'whip', at: { f: 'top', s: 0, t: 0.5 }, c: [] }, { k: 'scam', at: { f: 'bot', s: -0.5, t: 0 }, c: [] }]));
  const f3 = s3.parts.find(p => p.d.key === 'frame'), [eb, cb] = s3.parts.filter(p => p.d.key === 'batt3'), wh = s3.parts.find(p => p.d.key === 'whip'), sc = s3.parts.find(p => p.d.key === 'scam');
  const ct = (() => { const v = [2 * c, 1, 0], l = Math.hypot(...v); return v.map(x => x / l); })();
  const okPlaces = nearV(eb.pose.f, [0.5, f3.y0 + 0.25, 0]) && nearV(api.partAxis(eb), [1, 0, 0]) && nearV(cb.pose.f, [0.5, f3.y0 + 1, 0]) && nearV(api.partAxis(cb), ct) &&
    nearV(wh.pose.f, [0, f3.y0 + 1, 0.25]) && nearV(api.partAxis(wh), [0, 1, 0]) && nearV(sc.pose.f, [-0.25, f3.y0, 0]) && nearV(api.partAxis(sc), [0, -1, 0]) &&
    near(api.partC(sc)[1], f3.y0 - P.scam.off) && near(api.partBox(sc).lo, f3.y0 - P.scam.off - P.scam.r) && near(s3.len, P.scam.off + P.scam.r + 1 + P.whip.h, 1e-12);   // from the camera under it to the whip's tip
  // only parts that push nothing; a mount on anything but a sized frame is ignored
  const okWhat = api.mountOK(P.sph4) && api.mountOK(P.scam) && !api.mountOK(P.kick30) && !api.mountOK(P.rcs) && !api.mountOK(P.spin) && !api.mountOK(P.bpanel) &&
    S(pay([{ k: 'kick30', at: { f: 's0', s: 0.5, t: 0.5 }, c: [] }])).parts.length === 1 && api.newShip({ v: 2, root: { k: 'octl', c: [{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, c: [] }] } }).parts.length === 1;
  // (d) reshaping keeps places: names wrap round the sides, a spot on an end stays inside it, copies that no longer fit become one
  const G4 = api.frameGeo(f3.d), G6 = api.frameGeo(api.frameDef(P.frame, { n: 6, w: 1, h: 1, top: 1 }));
  const fx = [api.mountFix(G4, { f: 's5', s: 0.3, t: 2 }), api.mountFix(G4, { c: 'ct7' }), api.mountFix(G4, { e: 'b4', t: 0.5 }), api.mountFix(G4, { f: 'top', s: 1, t: 1 }), api.mountFix(G4, { f: 's1', s: 0.5, t: 0.5, n: 3 }), api.mountFix(G6, { f: 's1', s: 0.5, t: 0.5, n: 3 })];
  const okFix = fx[0].f === 's1' && fx[0].t === 1 && fx[1].c === 'ct3' && fx[2].e === 'b0' && near(Math.hypot(fx[3].s, fx[3].t), c, 1e-3) && fx[4].n === 1 && fx[5].n === 3 && !!api.mountPlace(G4, fx[3]);
  // (e) on a rocket: the same sphere fits a fairing on a small frame and sticks out from a wide one; one hanging under the
  // bottom deeper than the ring grows the ring, a short one doesn't; what stands on the ring still sits on its top
  const rocket = (pd) => { const d = api.toV2(['fair', 't2', 'petrel']), f = d.root.k === 'fair' ? d.root : (function g(n) { return n.k === 'fair' ? n : (n.c || []).map(g).find(Boolean); })(d.root);
    f.c.push({ k: 'pay', pid: null, name: 'test', at: 'u', pd, c: [] }); return S(d); };
  const fitOf = w => { const r = rocket(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, c: [] }], { n: 4, w, h: 0.6, top: 1 })); return !!r.parts.find(p => p.d.key === 'sph4').inFair; };
  const hangOf = k => { const r = rocket(pay([{ k, at: { f: 'bot', s: 0, t: 0 }, c: [] }], { n: 6, w: 1, h: 0.6, top: 1 })), a = r.parts.find(p => api.isAdapter(p.d)), fp = r.parts.find(p => p.d.key === 'frame'), q = r.parts.find(p => p.d.key === k);
    return { h: a.h, m: a.d.m, base: P[a.d.key.split(':')[0]] || P[api.payAdapter(0.5)], sits: fp.y0 - (a.y0 + a.h), clear: api.partBox(q).lo - (a.y0 + api.RING_LIP) }; };
  const Hs = hangOf('batt3'), Hl = hangOf('sph4'), base = P[api.payAdapter(0.5)];
  const okRing = fitOf(0.6) && !fitOf(1.2) && near(Hs.h, base.h) && near(Hl.h, P.sph4.h + api.RING_LIP, 1e-6) && near(Hl.m, base.m * Hl.h / base.h, 1e-9) && near(Hs.sits, 0, 1e-9) && near(Hl.sits, 0, 1e-9) && Hl.clear > -1e-6;
  // the envelope: a band below the stand for the hanging sphere, as far out as its rim; the frame's own reach above
  const E = api.payEnvelope(pay([{ k: 'sph4', at: { f: 'bot', s: 0, t: 0 }, c: [] }], { n: 6, w: 1, h: 0.6, top: 1 })), low = E.filter(b => b.y1 <= 1e-9), up = E.filter(b => b.y0 >= -1e-9);
  const okEnv = near(E[0].y0, -P.sph4.h, 1e-6) && low.every(b => near(b.r, P.sph4.r, 1e-9)) && up.every(b => near(b.r, 0.5, 1e-9)) && near(E[E.length - 1].y1, 0.6, 1e-6);
  // (f) a save reads back the same craft; a registered shape keeps the pose
  const s4 = S(JSON.parse(JSON.stringify(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, c: [] }]))));
  const sh = JSON.parse(JSON.stringify(api.shapeOf(s1.parts.filter(p => p.on), false))).find(o => o.k === 'sph4');
  const okSave = near(s4.mass, s1.mass) && nearV(s4.cm, s1.cm) && nearV(s4.I, s1.I) && !!sh.pose && nearV(sh.pose.f, ps.pose.f) && nearV(sh.pose.q, ps.pose.q);
  check('vehicle-49: a part mounted on a frame\'s face, edge or corner stands along its normal; centre of mass, inertia and reach against hand numbers; reshaping keeps places; the fairing and the ring read the pose; saves keep it',
    okPose && okGeom && okCopies && okPlaces && okWhat && okFix && okRing && okEnv && okSave,
    `pose ${okPose} (foot ${ps.pose && ps.pose.f.map(v => v.toFixed(3))}, reach ${B.reach.toFixed(3)}); geom ${okGeom} (I ${s1.I.map(v => v.toFixed(2))} vs ${I.map(v => v.toFixed(2))}); copies ${okCopies}; places ${okPlaces}; ` +
    `only push-nothing parts ${okWhat}; reshape ${okFix}; fairing and ring ${okRing} (ring ${Hs.h.toFixed(2)} → ${Hl.h.toFixed(2)} m); envelope ${okEnv} (${E.length} bands); save ${okSave}`);
}

// vehicle-50. Placing on a frame by pointer (vehicle + flow, QUEUE Q618, bench slice 2b): the bench casts the pointer's ray
// at the frame's prism (frameRay) and turns the point into a place (mountSnap): a corner or an edge when near one, the middle
// of a face or an edge when near it, anywhere with snapping off (C); the line by the pointer names it (mountName).
{
  const near = (a, b, e = 1e-9) => Math.abs(a - b) < e, F = api.PARTS.frame;
  const G = api.frameGeo(api.frameDef(F, { n: 4, w: 1, h: 1, top: 1 })), c = Math.SQRT1_2;
  // (a) rays: from outside along −normal of s0 hits s0 at its middle; from above hits the top; from below the bottom; a miss; from inside nothing
  const r0 = api.frameRay(G, [2 * c, 0.5, 2 * c], [-c, 0, -c]), rt = api.frameRay(G, [0.1, 3, 0], [0, -1, 0]), rb = api.frameRay(G, [0, -2, 0.1], [0, 1, 0]);
  const okRay = r0 && r0.f === 's0' && near(r0.p[0], 0.25) && near(r0.p[1], 0.5) && near(r0.p[2], 0.25) && rt && rt.f === 'top' && near(rt.t, 2) && rb && rb.f === 'bot' &&
    api.frameRay(G, [3, 0.5, 3], [0, 1, 0]) === null && api.frameRay(G, [0, 0.5, 0], [1, 0, 0]) === null;
  // (b) snaps on face s0 (corners cb0 (0.5,0,0), cb1 (0,0,0.5)): near a corner, near an edge, near the middle, elsewhere; and with snapping off
  const P = (s, t) => [0.5 * (1 - s), t, 0.5 * s], sn = api.mountSnap;
  const a1 = sn(G, 's0', P(0.02, 0.98)), a2 = sn(G, 's0', P(0.3, 0.99)), a3 = sn(G, 's0', P(0.52, 0.48)), a4 = sn(G, 's0', P(0.3, 0.7)), a5 = sn(G, 's0', P(0.02, 0.98), false), a6 = sn(G, 's0', P(0.5, 0.97));
  const okSnap = a1.c === 'ct0' && a2.e === 't0' && near(a2.t, 0.3, 0.02) && a3.f === 's0' && a3.s === 0.5 && a3.t === 0.5 && a4.f === 's0' && near(a4.s, 0.3, 1e-3) && near(a4.t, 0.7, 1e-3) &&
    a5.f === 's0' && near(a5.s, 0.02, 1e-3) && a6.e === 't0' && a6.t === 0.5;
  // the top: off the centre, at it (snapped), and a point past the edge kept inside
  const b1 = sn(G, 'top', [0.2, 1, 0.1]), b2 = sn(G, 'top', [0.01, 1, 0.01]), b3 = sn(G, 'top', [0.2, 1, 0.1], false);
  const okTop = b1.f === 'top' && near(b1.s, 0.4) && near(b1.t, 0.2) && b2.s === 0 && b2.t === 0 && near(b3.s, 0.4);
  // (c) the words
  const W = [{ f: 's0', s: 0.5, t: 0.5 }, { f: 's2', s: 0.3, t: 0.2, n: 2 }, { f: 'top', s: 0, t: 0 }, { e: 'v1', t: 0.5 }, { e: 't0', t: 0.3 }, { c: 'cb3' }].map(api.mountName);
  const okName = W.join('|') === 'side 1, middle|side 3 ×2|top, centre|side edge, middle|top edge|bottom corner';
  check('vehicle-50: the bench places by pointer on a frame: its prism is hit face by face; corners, edges and middles snap, snapping off places anywhere; the place is named',
    okRay && okSnap && okTop && okName, `rays ${okRay}; snaps ${okSnap} (${[a1, a2, a3, a4, a6].map(x => JSON.stringify(x)).join(' ')}); top ${okTop}; words ${okName} (${W.join(' · ')})`);
}

// vehicle-51. Tilt (vehicle, QUEUE Q619, bench slice 3; D47 point 1, D21): a mounted part's ti [a, b, r] in 15° steps turns
// it about its foot in the place's own axes; it stands on a massless bracket along the normal just tall enough that its
// bounding cylinder clears the surface (a stack part's: r·sin of its lean); a boom keeps D21's 45° steps; the fairing's
// envelope reads the tilted shape; a save keeps the tilt.
{
  const P = api.PARTS, near = (a, b, e = 1e-9) => Math.abs(a - b) < e, nearV = (a, b, e = 1e-9) => a.every((x, i) => near(x, b[i], e));
  const c = Math.SQRT1_2, fr = { n: 4, w: 1, h: 1, top: 1 }, S = d => api.newShip(JSON.parse(JSON.stringify(d)));
  const pay = kids => ({ v: 2, root: { k: 'frame', fr, c: kids } }), sp = P.sph4;
  // face s0 of a 1 × 1 m square frame: foot (0.25, 0.5, 0.25), out n = (c, 0, c), across u = (−c, 0, c), up the face +y
  const one = ti => { const s = S(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, ti, c: [] }])); return { s, f: s.parts.find(p => p.d.key === 'frame'), p: s.parts.find(p => p.d.key === 'sph4') }; };
  const n0 = [c, 0, c], lift = p => p.pose.bk ? Math.hypot(...p.pose.bk) : 0;
  // (a) the bracket's height: r·sin θ for a lean θ across or along, r·√(1 − cos²a·cos²b) for both; none for a turn alone
  const L = [[0, 1, 0], [0, 3, 0], [0, 6, 0], [-3, 0, 0], [3, 3, 0], [0, 0, 6]].map(t => lift(one(t).p)), sn = x => Math.sin(x * Math.PI / 180);
  const okLift = near(L[0], sp.r * sn(15)) && near(L[1], sp.r * sn(45)) && near(L[2], sp.r) && near(L[3], sp.r * sn(45)) && near(L[4], sp.r * Math.sqrt(1 - 0.25)) && L[5] === 0;
  // (b) where it points and stands: up 90° it points straight up from a foot r out along the normal, its centre h·cm above;
  // right 45° it leans toward −u; the bracket's foot is the upright foot. Tilt costs nothing: the mass is unchanged
  const u90 = one([0, 6, 0]), r45 = one([3, 0, 0]), up0 = one(null), F0 = up0.p.pose.f, F90 = F0.map((v, i) => v + n0[i] * sp.r);
  const okAim = nearV(api.partAxis(u90.p), [0, 1, 0]) && nearV(u90.p.pose.f, F90) && nearV(api.partC(u90.p), [F90[0], F90[1] + sp.h * sp.cm, F90[2]]) &&
    nearV(F0.map((v, i) => v + u90.p.pose.bk[i] - u90.p.pose.f[i]), [0, 0, 0]) && nearV(api.partAxis(r45.p), [c * c + 0.5, 0, c * c - 0.5].map(v => v), 1e-9) &&
    near(u90.s.mass, up0.s.mass) && near(api.partBox(u90.p).hi - api.partBox(u90.p).lo, sp.h);
  // (c) the clamp: whole steps, ±6 across and along, the turn round 24; a boom only at 0°, 45°, 90°; one key press each way
  const T = api.mountTilt, St = api.mountTiltStep, B = P.bant;
  const okClamp = T([9, -8, 25.4]).join() === '6,-6,1' && T([1.4, 0, -1]).join() === '1,0,23' && T('x').join() === '0,0,0' && T([2, 4, 0], B).join() === '3,3,0' && T([-1, 0, 0], B).join() === '0,0,0' &&
    St([3, 0, 0], B, 0, 1).join() === '6,0,0' && St([6, 0, 0], B, 0, 1).join() === '6,0,0' && St(null, B, 1, -1).join() === '0,-3,0' && St(null, sp, 0, 1).join() === '1,0,0' &&
    St([1, 0, 0], sp, 0, -1) === null && St([0, 0, 23], sp, 2, 1) === null && St([6, 0, 0], sp, 0, 1).join() === '6,0,0' &&
    api.mountTiltName([3, -2, 4], sp) === '45° right, 30° down, turned 60°' && api.mountTiltName(null, sp) === 'straight';
  const boom = ti => S(pay([{ k: 'bant', at: { f: 's0', s: 0.5, t: 0.5 }, ti, c: [] }])).parts.find(p => p.d.key === 'bant').pose, b2 = boom([0, 2, 0]), b3 = boom([0, 3, 0]);
  const okBoom = nearV(b2.q, b3.q) && nearV(b2.f, b3.f) && near(Math.hypot(...b3.bk), api.poseSink(b3.q, B, true, n0), 1e-9);   // 30° asked is read as 45°
  // (d) a tilted wing's envelope: upright it lies on the face within the frame's reach; tilted up 90° it stands straight out,
  // its length along the normal from its bracket's foot (a bracket half its length), so for its 12 cm of height the envelope
  // reaches its tip's rim, hypot(0.354 + h, r) from the axis
  const wE = ti => api.payEnvelope(pay([{ k: 'wpanel', at: { f: 's0', s: 0.5, t: 0.5 }, ti, c: [] }])), W0 = wE(null), W1 = wE([0, 6, 0]), w = P.wpanel;
  const tip = Math.hypot(Math.hypot(0.25, 0.25) + w.h, w.r), on = W1.filter(b => b.y0 < 0.5 + 2 * w.r - 1e-9 && b.y1 > 0.5 + 1e-9);
  const okEnv = W0.every(b => near(b.r, 0.5, 1e-9)) && on.length === 3 && on.every(b => near(b.r, tip, 1e-6)) && W1.filter(b => !on.includes(b)).every(b => near(b.r, 0.5, 1e-9));
  // (e) a save reads back the same tilted craft; a registered shape keeps the bracket
  const s5 = S(JSON.parse(JSON.stringify(pay([{ k: 'sph4', at: { f: 's0', s: 0.5, t: 0.5 }, ti: [3, 3, 0], c: [] }])))), b5 = s5.parts.find(p => p.d.key === 'sph4'), t33 = one([3, 3, 0]);
  const sh = JSON.parse(JSON.stringify(api.shapeOf(t33.s.parts.filter(p => p.on), false))).find(o => o.k === 'sph4');
  const okSave = nearV(s5.cm, t33.s.cm) && nearV(s5.I, t33.s.I) && nearV(b5.pose.q, t33.p.pose.q) && !!sh.pose.bk && nearV(sh.pose.bk, t33.p.pose.bk);
  check('vehicle-51: a mounted part tilts in 15° steps on a bracket r·sin θ tall; it points and stands where the hand numbers say; the clamp and a boom\'s 45° steps; a tilted wing\'s envelope; a save keeps the tilt',
    okLift && okAim && okClamp && okBoom && okEnv && okSave,
    `bracket ${okLift} (${L.map(x => x.toFixed(4)).join(' ')}); aim ${okAim} (axis ${api.partAxis(r45.p).map(v => v.toFixed(3))}); clamp ${okClamp}; boom ${okBoom}; envelope ${okEnv} (${on.length} bands at ${on.map(b => b.r.toFixed(3))} vs ${tip.toFixed(3)}); save ${okSave}`);
}

// vehicle-52. RCS holds without chattering (vehicle, QUEUE Q632, PLAYTEST #169: "constantly making what are apparently small
// and unnecessary adjustments"): holding on SAS, RCS has a deadband and a minimum impulse (rcsHold, sim/space.js). The Docking
// craft beside its dummy, turned onto the target on the tester's endless gas, then 10 minutes held with nothing pressed:
// with its wheels the jets stay quiet (they spent 2.2 kg in those 10 minutes holding prograde), and with the wheels taken
// out it holds the docking attitude, roll included, on a few tens of grams (it emptied all 30 kg in 1.3 minutes).
{
  const D = new Function(src + 'return {newShip,placeCraft,physStep,geom,rebuildShape,PRESETS,DT,get TEST(){return TEST},HOOK,set t(v){simT=v}};')();
  D.HOOK.msg = () => {}; D.HOOK.news = () => {};
  const hold = (mode, wheels) => { D.t = 0; const s = D.newShip(D.PRESETS.Docking); D.placeCraft(s, { body: 'Tellus', where: 'beside', alt: 300e3, inc: 0, target: 'dummy', T: 0 });
    for (const p of s.parts) if (p.profF) { p.fj = true; p.xm = 0; } D.geom(s); D.rebuildShape(s);   // the port out of its fairing (Q654)
    s.throttle = 0; s.sas = true; s.sasMode = mode; s.rcs = true;
    if (!wheels) { for (const p of s.parts) if (p.d.torque) p.d = Object.assign({}, p.d, { torque: 0 }); D.geom(s); }
    const gas = () => s.parts.reduce((a, p) => a + (p.on && p.res && p.res.gas || 0), 0) * 1000;
    D.TEST.on = D.TEST.fuel = true; for (let i = 0; i < 120 / D.DT; i++) D.physStep(s, D.DT); D.TEST.on = D.TEST.fuel = false;
    const g0 = gas(); let fires = 0; for (let i = 0; i < 600 / D.DT; i++) { D.physStep(s, D.DT); fires += s.rcsFire; }
    return { s, used: g0 - gas(), fires, err: s.rcsErr ? s.rcsErr[0] * 180 / Math.PI : NaN }; };
  const pro = hold('pro', true), dock = hold('dock', false);
  check('vehicle-52: holding with RCS on and nothing pressed, the jets don\'t chatter: the Docking craft keeps prograde on its wheels with no pulse in 10 min, and docking attitude without wheels on under 0.1 kg, within 0.6°',
    pro.fires === 0 && pro.used === 0 && pro.s.torque > 0 && dock.s.torque === 0 && dock.used < 0.1 && dock.err < 0.6,
    `wheels, prograde: ${pro.fires} nozzle firings, ${pro.used.toFixed(3)} kg (was 2.2 kg); no wheels, docking: ${dock.fires} firings, ${dock.used.toFixed(3)} kg, ${dock.err.toFixed(2)}° off (was all 30 kg in 1.3 min)`);
}

// vehicle-53. Views (vehicle, QUEUE Q620, bench slice 4; D47 point 2; notes/vehicle.md § "Plan: the bench as its own builder" § 3–5):
// sim/views.js tests a part's cone against the craft's solids (a frame's prism, every other part's bounding cylinder on its pose)
// with weighted rays, and what it sees round an orbit for the design's declared attitude. (a) a slab over half a cone reads
// 50 % within one ray, and a little over or short of half reads a little more or less; (b) a camera under a ground-facing
// square frame sees the ground all the way round and is clear, sun-facing it sees it for a slice of the orbit, on a side face
// never; (c) a part in front of it blocks it, by name, and a strict view fails where a forgiving one only warns; (d) the lit
// share round the orbit is the one the power budget uses (eclFrac); (e) the Checks get a cameras row and the power row counts
// the attitude (a wing standing on the top face turns about its arm: sun-facing, the sun is along the arm); (f) moving one part of 40 redoes the views inside 1 ms (the bench's budget while dragging).
{
  const D = new Function(src + 'return {newShip,viewsOf,viewsAgain,viewRows,viewPower,viewAtt,coneRays,rayCyl,attSamples,eclFrac,payChecks,PARTS,TELLUS,VIEW_ALT,VIEW_BETA};')();
  const pay = (kids, att, fr = { n: 4, w: 1, h: 1, top: 1 }) => ({ v: 2, att, root: { k: 'frame', fr, c: kids } }), ship = d => D.newShip(JSON.parse(JSON.stringify(d)));
  const cam = (at, k = 'scam') => ({ k, at, c: [] }), one = (d, k = 'scam') => D.viewsOf(ship(d), D.viewAtt(d)).list.find(e => e.p.d.key === k);
  // (a) a disc 1 m out whose edge runs through the cone's axis, then 2 cm either way
  const half = dx => { let w = 0; for (const r of D.coneRays([0, -1, 0], 30 * Math.PI / 180)) if (D.rayCyl([0, 0, 0], r.d, { B: [50 + dx, -1.05, 0], A: [0, 1, 0], r: 50, h: 0.1 }) < Infinity) w += r.w; return w; };
  const maxW = Math.max(...D.coneRays([0, -1, 0], 30 * Math.PI / 180).map(r => r.w)), h0 = half(0), hIn = half(-0.02), hOut = half(0.02);
  const okHalf = Math.abs(h0 - 0.5) <= maxW && hIn > h0 && hOut < h0 && Math.abs(D.coneRays([0, 1, 0], 0.5).reduce((a, r) => a + r.w, 0) - 1) < 1e-12;
  // (b) where it looks from and when
  const bot = one(pay([cam({ f: 'bot', s: 0, t: 0 })])), sun = one(pay([cam({ f: 'bot', s: 0, t: 0 })], 'sun')), side = one(pay([cam({ f: 's0', s: 0.5, t: 0.5 })]));
  const okSee = bot.g === 1 && bot.blocked === 0 && bot.st === 'ok' && sun.g > 0 && sun.g < 0.5 && sun.st === 'warn' && side.g === 0 && side.st === 'bad';
  // (c) a 0.7 m propellant sphere beside it on the bottom face blocks it; a strict view (D20's narrow camera) fails on a sliver
  const blk = one(pay([cam({ f: 'bot', s: 0, t: 0 }), { k: 'sph7', at: { f: 'bot', s: 0.6, t: 0 }, c: [] }]));
  const sliver = pay([cam({ f: 'bot', s: -0.2, t: 0 }), { k: 'whip', at: { f: 'bot', s: 0.15, t: 0 }, c: [] }]), soft = one(sliver);
  D.PARTS.scam.view = { ...D.PARTS.scam.view, strict: true }; const hard = one(sliver); D.PARTS.scam.view = { ...D.PARTS.scam.view, strict: undefined };
  const okBlock = blk.blocked > 0.5 && blk.st === 'bad' && /Propellant sphere/.test(blk.line) && soft.blocked > 0 && soft.blocked <= 0.5 && soft.st === 'warn' && hard.st === 'bad';
  // (d) the lit share of a ground-facing orbit against the eclipse the power budget counts (72 samples: within one)
  const S = D.attSamples('ground'), lit = S.filter(x => x.lit).length / S.length, ecl = D.eclFrac(D.TELLUS.R, D.TELLUS.R + D.VIEW_ALT, D.VIEW_BETA);
  const okLit = Math.abs(lit - (1 - ecl)) <= 1 / 72 + 1e-9;
  // (e) the Checks: the cameras' row; a wing standing on the top face: ground-facing it turns to the sun, sun-facing the sun is along its arm
  const C1 = D.payChecks(pay([cam({ f: 'bot', s: 0, t: 0 }), { k: 'batt3', at: { f: 'top', s: 0, t: 0 }, c: [] }])), C2 = D.payChecks(pay([cam({ f: 's0', s: 0.5, t: 0.5 })]));
  const wing = a => D.viewPower(D.viewsOf(ship(pay([{ k: 'wpanel', at: { f: 'top', s: 0, t: 0 }, c: [] }], a)), a));
  const wg = wing('ground'), ws = wing('sun'), rowOf = (C, k) => C.rows.find(r => r.k === k);
  const okRows = rowOf(C1, 'cams').cl === 'ok' && rowOf(C2, 'cams').cl === 'bad' && /never sees the ground/.test(rowOf(C2, 'cams').t) && wg.W > 2 * ws.W && ws.W < 0.1 * ws.peak;
  // (f) 40 parts on a 1.5 m square frame; one sphere moved
  const many = []; for (let i = 0; i < 4; i++) many.push(cam({ f: 's' + i, s: 0.3, t: 0.3 }), { k: 'wpanel', at: { f: 's' + i, s: 0.7, t: 0.7 }, c: [] }, { k: 'sbatt', at: { f: 's' + i, s: 0.5, t: 0.15 }, c: [] }, { k: 'whip', at: { c: 'ct' + i }, c: [] }, { k: 'batt3', at: { c: 'cb' + i }, c: [] },
    cam({ e: 'v' + i, t: 0.5 }), { k: 'sph4', at: { e: 't' + i, t: 0.5 }, c: [] }, { k: 'scomp', at: { e: 'b' + i, t: 0.5 }, c: [] }, { k: 'ssci', at: { f: 's' + i, s: 0.15, t: 0.85 }, c: [] }, cam({ f: 's' + i, s: 0.85, t: 0.2 }));
  const big = ship(pay(many, 'ground', { n: 4, w: 1.5, h: 1.5, top: 1 })), n40 = big.parts.filter(p => p.on).length, V40 = D.viewsOf(big, 'ground'), mv = big.parts.find(p => p.d.key === 'sph4');
  let t0 = performance.now(); for (let i = 0; i < 40; i++) D.viewsAgain(V40, big, mv); const ms = (performance.now() - t0) / 40;
  check('vehicle-53: views: half a cone blocked reads 50 % within one ray; a bottom camera ground-facing sees the ground all round, sun-facing a slice, on a side never; a part in its cone blocks it by name, a strict view fails on a sliver; the lit share is the power budget\'s; the Checks\' cameras row and the wing\'s attitude; 40 parts redone inside 1 ms',
    okHalf && okSee && okBlock && okLit && okRows && n40 >= 40 && ms < 1,
    `half ${h0.toFixed(3)} (a ray ≤ ${maxW.toFixed(3)}; 2 cm over ${hIn.toFixed(3)}, short ${hOut.toFixed(3)}); bottom g ${bot.g} ${bot.st}, sun-facing ${sun.g.toFixed(2)} ${sun.st}, side ${side.g} ${side.st}; sphere ${blk.blocked.toFixed(2)} "${blk.line}", a whip in its edge ${soft.blocked.toFixed(3)} ${soft.st} / strict ${hard.st}; lit ${lit.toFixed(3)} vs ${(1 - ecl).toFixed(3)}; rows ${rowOf(C1, 'cams').cl}/${rowOf(C2, 'cams').cl}, wing ${wg.W.toFixed(0)} W ground-facing vs ${ws.W.toFixed(0)} W sun-facing of ${ws.peak}; ${n40} parts, ${ms.toFixed(3)} ms a move`);
}

// vehicle-54. Big plates on a light craft no longer blow up the rotation (vehicle, QUEUE Q598; review 2026-11-11,
// review/2026-11-11/rollnan.mjs): the plates' rate damping was integrated explicitly, so past c·dt/I = 2 the roll overshot
// each step and went NaN within a second (3 × 2 m plates at 250 m/s near sea level). The excess over c·dt/I = ½ is now
// taken implicitly. (a) The script's grid, 4 fin sizes × 6 flight points, flown 4 s level with a 0.1 rad/s roll: every
// turn rate finite and the roll damped. (b) Below the threshold nothing changed: a finned Sounding rocket's first 40 s
// and the stock fin ring at 500 m/s match the old divisor to the last bit.
{
  const simNames = 'HOOK,newShip,geom,TELLUS,density,physStep,DT,len,add,mul,cross,surfVel,qrot,qFromBasis,stage,PRESETS,get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}';
  const mkSim = code => { const X = new Function(code + `return {${simNames}};`)(); X.HOOK.news = () => {}; X.HOOK.msg = () => {}; X.HOOK.save = () => {}; return X; };
  const A = mkSim(src), srcOld = src.replace('/Ie(0),', '/s.I[0],').replace('/Ie(1),', '/s.I[1],').replace('/Ie(2)]', '/s.I[2]]'), O = mkSim(srcOld);
  const plateRun = (X, span, chord, h, v) => {
    const s = X.newShip(['pod', 't1', 'fins']); X.geom(s);
    for (const p of s.fins) p.d = { ...p.d, span, chord };
    for (const p of s.parts) p.d = { ...p.d, Tmax: 1e9, T: 1e9, C: 1e9, B: 1e9, S: 1e9 };
    X.geom(s); X.S = s; s.landed = false; s.r = [X.TELLUS.R + h, 0, 0];
    const nose = [0, 0, 1]; s.v = X.add(X.surfVel(X.TELLUS, s.r), X.mul(nose, v)); s.q = X.qFromBasis([0, 1, 0], nose, X.cross([0, 1, 0], nose));
    s.w = X.mul(nose, 0.1); s.sas = false; s.throttle = 0;
    let t = 0; while (t < 4) { X.physStep(s, X.DT); t += X.DT; if (!isFinite(s.w[0] + s.w[1] + s.w[2])) return { s, nan: t }; }
    return { s, roll: Math.abs(X.qrot([-s.q[0], -s.q[1], -s.q[2], s.q[3]], s.w)[1]) };
  };
  const plateGrid = [], badPts = [];
  for (const [span, chord] of [[0.9, 0.9], [2, 2], [3, 2], [5, 2]]) for (const [h, v] of [[500, 100], [500, 250], [500, 500], [5000, 500], [10000, 800], [25000, 1500]]) {
    const r = plateRun(A, span, chord, h, v); plateGrid.push(r);
    if (r.nan || !(r.roll < 0.1)) badPts.push(`${span}×${chord} m at ${h / 1e3} km, ${v} m/s: ${r.nan ? 'NaN at ' + r.nan.toFixed(2) + ' s' : 'roll ' + r.roll.toExponential(1)}`);
  }
  const oldNaN = [[3, 2, 500, 250], [5, 2, 500, 500]].filter(([a, b, h, v]) => plateRun(O, a, b, h, v).nan).length;
  const bitSame = (x, y) => ['r', 'v', 'w', 'q'].every(k => x[k].every((e, i) => Object.is(e, y[k][i])));
  const ringSame = bitSame(plateRun(A, 0.9, 0.9, 500, 500).s, plateRun(O, 0.9, 0.9, 500, 500).s);
  const sndRun = X => { X.t = 0; const s = X.newShip(X.PRESETS.Sounding); X.S = s; s.throttle = 1; X.stage(s); for (let i = 0; i < 40 / X.DT; i++) X.physStep(s, X.DT); return s; };
  const a = sndRun(A), b = sndRun(O), finned = a.fins.length > 0;
  check('vehicle-54: big plates on a light craft keep a finite, damped roll in fast thick air (24 grid points); stable flights unchanged to the bit (Q598)',
    !badPts.length && oldNaN === 2 && ringSame && finned && bitSame(a, b),
    `${plateGrid.length - badPts.length}/${plateGrid.length} damped${badPts.length ? ' (' + badPts.slice(0, 3).join('; ') + ')' : ''}; the old divisor NaNs on ${oldNaN} of 2; stock ring at 500 m/s bit-equal ${ringSame}; Sounding (${a.fins.length} fin parts) 40 s bit-equal ${bitSame(a, b)}, alt ${(len(a.r) - A.TELLUS.R).toFixed(0)} m`);
}

// vehicle-55. The builder's satellite forecast against the flight (vehicle, QUEUE Q524, v1.398; Q520's report). (a) The
// spare is what the satellite's own stage keeps: the TV Satellite preset flown (vehicle-30) drops its transfer stage with
// ~760 m/s still in it, which the old forecast (stage Δv summed, less the need) counted as the satellite's. The forecast
// now caps the spare at the top stage's Δv. (b) The tide's rate: slotRate's 20-day sample swings with where the moons
// are (0.02 to 0.42 m/s a day at the stationary height), and the builder took one start (0.094); it now takes the mean of
// eight, within a quarter of the mean over 24 other starts.
{
  const T = TELLUS, d = api.PRESETS['TV Satellite'], alt = Math.round((api.STAT_R - T.R) / 1e3), a = T.R + alt * 1e3, vc = Math.sqrt(T.mu / a);
  const st = api.stageStats(d).stages, vac = st.reduce((s, x) => s + x.dvV, 0), top = st.at(-1).dvV, need = api.DV_ORBIT_EST + api.dvToAlt(T, alt);
  const t0 = Date.now(), L = api.satLife(d, alt), ms = Date.now() - t0;
  const at = (lon, ep) => api.slotRate({ r: [a * Math.cos(lon), 0, a * Math.sin(lon)], v: [vc * Math.sin(lon), 0, -vc * Math.cos(lon)], epoch: ep });
  const M = 2 * Math.PI * Math.sqrt(SELENE.orb.a ** 3 / T.mu), refs = []; for (let i = 100; i < 124; i++) refs.push(at(i * 1.1, (i * 0.7548777 % 1) * M));
  const ref = refs.reduce((s, x) => s + x, 0) / refs.length, one = at(0, 0), hold = L.rate;   // the tide's, plus 2 m/s a year of east-west keeping
  check('vehicle-55: the builder\'s satellite forecast (Q524): the spare is no more than the satellite\'s own stage holds; the tide\'s rate at the stationary height is the mean over the moons\' phases, not one start',
    L.spare <= top + 1e-9 && Math.abs(L.spare - Math.min(top, vac - need)) < 1e-6 && vac - need > top && Math.abs(hold / ref - 1) < 0.25 && Math.abs(one / ref - 1) > 0.25 && ms < 2000,
    `spare ${L.spare.toFixed(0)} m/s (stages less the need: ${(vac - need).toFixed(0)}; the satellite's stage ${top.toFixed(0)}); tide ${hold.toFixed(3)} m/s a day vs ${ref.toFixed(3)} over 24 other starts (one start at epoch 0: ${one.toFixed(3)}); hold ${L.days.toFixed(0)} d, TV ${L.tv ? L.tv.toFixed(0) : '—'} d; ${ms} ms for a new altitude`);
}

// vehicle-56. A docking port covered on the climb, and a bare one costs (vehicle, QUEUE Q654, D56, PLAYTEST #185). The Docking
// preset's head (port, core, computer, battery) rides under a 2 m payload fairing dropped in orbit as its last stage, and a
// port still under the shell can't latch. A bare port's flat face takes the impact pressure a nose would: at Mach 1.5 the
// craft's drag area and at Mach 4 the port's heating, against the same head covered (the climb's own numbers, 829 K bare and
// 290 K covered at the port, are in notes/vehicle.md § v1.401: two ascents are too slow for a check).
{
  const D = new Function(src + 'return {newShip,PRESETS,shipPorts,dragTable,aeroPass,geom,rebuildShape,SND,HOOK};')(); D.HOOK.msg = () => {};
  const cov = D.PRESETS.Docking, bareSt = JSON.parse(JSON.stringify(cov)), fd = (n, k) => n.k === k ? n : (n.c || []).map(x => fd(x, k)).find(Boolean);
  { const par = n => (n.c || []).some(c => c.k === 'fair') ? n : (n.c || []).map(par).find(Boolean), b = par(bareSt.root), f = b.c.find(c => c.k === 'fair'); b.c = b.c.filter(c => c !== f).concat(f.c.map(c => ({ ...c, at: f.at }))); }
  const s = D.newShip(cov), port = s.parts.find(p => p.d.kind === 'port'), fair = s.parts.find(p => p.profF), last = s.events.at(-1);
  const covered = !!port.inFair && port.inFair === fair && fair.fl === 2 && last.fair && last.fair.includes(s.parts.indexOf(fair)) && !last.decouple.length && !last.ignite.length;
  const latchIn = D.shipPorts(s).length; fair.fj = true; fair.xm = 0; D.geom(s); D.rebuildShape(s); const latchOut = D.shipPorts(s).length;
  const c = D.newShip(cov), b = D.newShip(bareSt), n = D.newShip({ v: 2, root: { k: 'cone', c: [{ ...JSON.parse(JSON.stringify(bareSt.root)), at: 'd' }] } }), cdA = x => D.dragTable(x, 0)[3];   // Mach 1.5; n: a nose cone on the port
  const heat = x => { for (const p of x.parts) { p.F = [0, 0, 0]; p.L = [0, 0, 0]; p.Q = 0; } const v = 4 * D.SND(30e3); D.aeroPass(x, [0, v, 0], [0, 0, 0], 0.018, 4, false);
    const top = x.parts.filter(p => p.on && p.Q > 0).sort((p, q) => q.y0 + q.h - p.y0 - p.h)[0], pt = x.parts.find(p => p.d.kind === 'port');
    return { port: pt.Q / pt.area, top: top.d.kind, flux: top.Q / top.area }; };
  const hc = heat(c), hb = heat(b), dc = cdA(c), db = cdA(b), dn = cdA(n);
  check('vehicle-56: the Docking preset\'s port rides under a 2 m fairing dropped in orbit as its last stage and can\'t latch until then; bare, the port is a blunt top: more drag than the wider fairing, three times a nose cone\'s, and over three times the fairing\'s heating (Q654, D56)',
    covered && latchIn === 0 && latchOut === 1 && hc.port === 0 && hc.top === 'fair' && hb.top === 'port' && hb.port > 1.5 * hc.flux && db > 1.03 * dc && db > 1.2 * dn,
    `under the fairing ${covered}, ports free ${latchIn} → ${latchOut} after the jettison; drag area at Mach 1.5 bare ${db.toFixed(2)} m², covered ${dc.toFixed(2)} (the fairing is wider), a nose cone on the port ${dn.toFixed(2)}; heating at Mach 4, 30 km: bare port ${(hb.port / 1e3).toFixed(1)} kW/m², the fairing's nose ${(hc.flux / 1e3).toFixed(1)} (the port ${hc.port})`);
}

// vehicle-57. Q658. Exercise the builder's real history without rendering the Assembly.
// A saved stg array alone isn't proof. Check the events and what stage() actually changes.
{
  const builder = readFileSync(new URL('./builder.js', import.meta.url), 'utf8')
    .replace('return{partCardHTML,', 'return{edit,restore,partCardHTML,');
  const D = new Function('document', src + '\n' + builder + `
    let stackDef, synced;
    function editorChanged(){ synced=paySync(stackDef); S=newShip(stackDef) }
    return {BLD,PRESETS,payNew,payNode,designSave,designLib,progLoad,progJSON,HOME,toV2,assemble,newShip,stage,
      get design(){return stackDef},get synced(){return synced}};
  `)({getElementById: () => null});
  const B = D.BLD, ids = a => a.stages.map(row => row.map(atom => atom.id));
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const first = (rows,i) => [rows[i], ...rows.filter((_,j) => i !== j)];
  function presses(d) {
    const ship = D.newShip(d);
    return ship.events.map(() => {
      const before = ship.parts.filter(p => p.on), lit = ship.segs.map(g => g.ignited);
      const fair = before.filter(p => p.profF && !p.fj);
      D.stage(ship);
      return {fair: fair.some(p => p.fj), drop: before.filter(p => !p.on).map(p => p.i),
        lit: before.filter(p => p.on && p.d.kind === 'engine' && !lit[p.seg] && ship.segs[p.seg].ignited).map(p => p.dn.k)};
    });
  }
  const weather = {v:2,root:{k:'frame',c:[{k:'core6',at:'u',c:[]},{k:'scam',at:{f:'s1',s:.5,t:.5},c:[]}]}};
  for (const key of ['Weather','old unnumbered','old temporary','detachable','twins','swap','no payload']) {
    const radial = key === 'detachable', twins = key === 'twins', swap = key === 'swap', plain = key === 'no payload';
    const rocket = radial ? structuredClone(D.PRESETS['TV Satellite']) :
      D.toV2(swap ? ['fair','t2','petrel','dec','t4','kestrel'] : ['fair','t2','petrel']);
    let pd = weather;
    if (radial) {
      pd = rocket.root.c.find(n => n.k === 'pay').pd;
      rocket.root.c = rocket.root.c.filter(n => n.k !== 'pay');
      // Both the rocket's lower decoupler and this pair of tanks have node 4.
      pd.root.c[0].c[0].c[0].c.push({k:'sph4',id:4,at:{y:.3,a:0,n:2,dec:true},c:[]});
    }
    if (twins) {
      // Two copies of one bench design, including an old duplicate and an unnumbered attachment.
      pd = D.toV2(['core6','sph7']);
      for (const [i,id] of [4,4,undefined].entries())
        pd.root.c[0].c.push({k:'sph4',id,at:{y:.3,a:i*2,n:1,dec:true},c:[]});
    }
    const entry = plain ? null : D.payNew(key,pd);
    if (entry) rocket.root.c.push({...D.payNode(entry),at:'u'});
    if (twins) rocket.root.c[0].c.push({...D.payNode(entry),at:{y:.4,a:0,n:1}});
    if (key !== 'old unnumbered') B.ensureIds(rocket);
    if (key === 'old temporary') rocket.stg = [['f:1'],['i:#0'],['d:#0']];
    B.load(D.designSave(key,rocket).stack);
    const auto = D.assemble({...rocket,stg:undefined}), original = presses({...rocket,stg:undefined});
    const automatic = () => !D.assemble(D.design).custom && same(presses(D.design),original);
    const untouched = automatic();
    // For twins move the second independent payload drop ahead of the first.
    const from = swap ? 1 : twins ? 2 : auto.stages.findIndex(row => row.some(a => a.kind === 'f'));
    const expected = first(structuredClone(original),from);
    if (swap) expected[1].lit = []; // The first drop now takes the lower engine away.
    else if (!twins) expected[0].fair = true;   // The fairing is still attached on the first press.
    let requested;
    B.edit(() => {
      const d = B.design(), order = ids(D.assemble(d));
      requested = first(order,from);
      d.stg = B.stgEdit(order,{stage:from},{gap:0});
    });
    const matches = () => {
      const a = D.assemble(D.design);
      return a.custom && same(D.design.stg,requested) && same(ids(a),requested) && same(presses(D.design),expected);
    };
    const local = requested.flat().filter(id => id.startsWith('d:payload:'));
    const distinct = twins ? local.length === 6 && new Set(local).size === 6 :
      !radial || (requested.flat().includes('d:4') && local.length === 1 && local[0].endsWith(':4'));
    const edited = matches();
    B.restore(B.st.undo,B.st.redo);
    const undone = automatic();
    B.restore(B.st.redo,B.st.undo);
    const redone = matches();
    D.designSave(key,D.design);
    if (entry) entry.name += ' revised'; // Force synchronization on reopen.
    const loaded = D.progLoad(D.progJSON(),D.HOME) === null;
    B.load(D.designLib().saved[0].stack);
    const reopened = matches();
    check('vehicle-57: '+key+' preserves the requested stage actions through edit, undo/redo and program reload',
      untouched && distinct && edited && undone && redone && loaded && reopened && D.synced === (plain ? 0 : twins ? 2 : 1),
      'edit/undo/redo/reopen '+[edited,undone,redone,reopened].join('/')+' requested '+JSON.stringify(requested)+
      ' got '+JSON.stringify(ids(D.assemble(D.design)))+' first press '+JSON.stringify(presses(D.design)[0]));
  }
}

// vehicle-58. Q661. Compare the Assembly step map with real presses and the engines still
// drawing fuel after each separation. Only the burn between presses skips the flight dynamics.
{
  const builder = readFileSync(new URL('./builder.js', import.meta.url), 'utf8');
  const D = new Function(src + '\n' + builder + `
    return {PRESETS,PARTS,G0,newShip,stage,stageStats,dvPlan,placeSteps,activeEngines,engineMdot,
      onArr,fuelArr,dropRank,drawFuel,geom,BLD,toV2,assemble,payNode,payNew,designSave,designLib,progJSON,progLoad,HOME};
  `)();
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b), near = (a,b) => Math.abs(a-b)<1e-8;
  const indices = ps => ps.map(p => p.i);
  function verify(name,design,expected) {
    const s = D.newShip(design), {steps,stages} = D.stageStats(design);
    const v = D.dvPlan(s,0), a = D.dvPlan(s,1), rows = stages.map(x => [x.ev,x.engines.length]);
    check('vehicle-58: '+name+' burn starts and engine counts', same(rows,expected) && steps.length === s.events.length &&
      same(v.filter(x => x.dv>0.5).map(x => x.ev),expected.map(x => x[0])),JSON.stringify(rows));
    if (!s.events[0].ignite.length) check('vehicle-58: no initiating event before the first press',
      v[0].ev === 0 && v[0].eventIndex === null && v[0].dv === 0);
    for (const [i,e] of s.events.entries()) {
      const before = s.parts.filter(p => p.on), lit = s.segs.map(g => g.ignited);
      const shells = before.filter(p => p.profF && !p.fj), step = steps[i];
      D.stage(s);
      const drop = indices(before.filter(p => !p.on)), fair = indices(shells.filter(p => p.fj));
      const ignite = indices(before.filter(p => p.on && p.d.kind==='engine' && !lit[p.seg] && s.segs[p.seg].ignited));
      const chute = indices(before.filter(p => p.on && p.d.kind==='chute' && s.chute));
      const ev = s.evIdx, label = 'vehicle-58: '+name+' press '+ev;
      check(label+' hardware', ev===i+1 && step.ev===ev && step.eventIndex===i && same(step.drop,drop) &&
        same(step.ignite,ignite) && same(step.fair,fair) && same(step.chute,chute),JSON.stringify(step));
      const row = stages.find(x => x.ev===ev);
      if (!row) continue;
      const engines = D.activeEngines(s), live = D.dvPlan(s,0)[0], vac = v.find(x => x.ev===ev), air = a.find(x => x.ev===ev);
      const twr = engines.reduce((t,p) => t+p.d.thrust*p.d.ispA/p.d.ispV,0)*1000/(s.mass*D.G0);
      check(label+' burn', row.eventIndex===i && live.ev===ev && live.eventIndex===i &&
        same(indices(engines),row.engines) && same(vac.engines,row.engines) && same(air.engines,row.engines) &&
        near(row.m0,s.mass/1000) && near(row.dvV,vac.dv) && near(row.dvA,air.dv) && near(row.dvV,live.dv) &&
        near(twr,row.twrSeaLevel) && near(twr,row.twr) && near(twr,vac.twrSeaLevel) && near(twr,air.twrSeaLevel),
        'engines '+row.engines+' TWR '+row.twrSeaLevel+' vs '+twr+' Δv '+row.dvV+' vs '+live.dv);
      // Drain at full throttle for this interval. Heavy consumes core fuel during the booster burn.
      const on = D.onArr(s), fuel = D.fuelArr(s), rank = D.dropRank(s,ev);
      for (const p of engines) D.drawFuel(s,on,fuel,s.grp,rank,s.grp[p.i],D.engineMdot(p.d)*row.burn);
      for (const p of s.parts) if (p.cap.fuel) p.res.fuel = fuel[p.i];
      D.geom(s);
      check(label+' burnout mass',near(s.mass/1000,row.mf),s.mass/1000+' vs '+row.mf);
    }
  }
  verify('Crossfeed',D.PRESETS.Crossfeed,[[1,5],[2,3],[3,1],[4,1]]);
  verify('Heavy',D.PRESETS.Heavy,[[1,3],[2,1],[3,1]]);
  const d = D.toV2(['fair','t2','petrel','dec','t4','kestrel']);
  const entry = D.payNew('Weather',{v:2,root:{k:'frame',c:[{k:'core6',at:'u',c:[]},{k:'scam',at:{f:'s1',s:.5,t:.5},c:[]}]}});
  d.root.c.push({...D.payNode(entry),at:'u'});
  D.BLD.ensureIds(d);
  const ids = D.assemble(d).stages.map(row => row.map(a => a.id));
  d.stg = D.BLD.stgEdit(ids,{stage:2},{gap:0});
  verify('edited fairing first',d,[[2,1],[3,1]]);
  D.designSave('Weather launcher',d);
  check('vehicle-58: reload program',D.progLoad(D.progJSON(),D.HOME)===null);
  const reopened = D.designLib().saved[0].stack;
  verify('reopened fairing first',reopened,[[2,1],[3,1]]);
  // A drop wins over ignition on the same press. A group can still open the surviving bay.
  const merged = D.toV2(['bay','t2','petrel','dec','t4','kestrel']);
  D.BLD.ensureIds(merged);
  merged.ag = [{id:1,name:'Doors',op:'out',n:[merged.root.id]}];
  merged.stg = [[...D.assemble(merged).stages.flat().map(a => a.id),'g:1']];
  const ship = D.newShip(merged), step = D.stageStats(merged).steps[0];
  D.stage(ship);
  check('vehicle-58: dropped engine excluded from merged ignition and surviving bay addressed',
    step.drop.length>0 && step.ignite.length===1 && same(step.ignite,indices(D.activeEngines(ship))) &&
    step.group.length===1 && same(step.group,indices(ship.parts.filter(p => p.on && p.open))),JSON.stringify(step));
  // Private sim only. A trace of fuel puts the first burn above 0.5 m/s in vacuum and below in air.
  D.PARTS.t4.res0.fuel = .0008;
  const [lo,hi] = D.stageStats(reopened).stages, air = D.dvPlan(D.newShip(reopened),1);
  const placed = D.placeSteps(reopened);
  check('vehicle-58: a tiny burn cannot steal the next sea-level reading',
    lo.ev===2 && lo.dvV>.5 && lo.dvA>0 && lo.dvA<.5 && !air.some(x => x.ev===2) &&
    hi.ev===3 && near(hi.dvA,air.find(x => x.ev===3).dv) && same(placed.map(x => x.dvA),[lo.dvA,hi.dvA]),
    JSON.stringify([lo,hi]));
}
