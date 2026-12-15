// Fixed reference views for judging graphics changes before/after. Paste into the page console (or load via the
// in-app browser tooling) and call refView(1..14): 1–3 whole-scene views, 4–9 part close-ups, 10 a firing engine from below, 11–14 flight marks, 15–17 the launch complex, 18–19 the pad at the start of a flight (day, night), 30–36 engine plumes, 40–47 re-entry plasma (46–47 shield-first), 50–59 vapor cones (54–56 side boosters, 57–58 a finned rocket), 60–67 plume on the pad (65–67 at night), 68–72 ignition, 73–77 cutoff and staging, 80–83 clouds, 84–86 escape tower, 87–89 landing dust, 90–93 explosions, 94–96 HUD gauges, 97–100 the sky from space, 101–102 fin-tip vapor, 103–104 a spent stage re-entering, 105–107 moving parts (gimbal, steerable fins, reaction wheel), 116–119 the Steppe pad (Q159), 120–122 the crew at the hatch (Q195), 127–144 the suits by school and generation (Q229), 145–151 the other four schools' pads (Q231), 152–158 the beauty pass's moments (BEAUTY Q312: the Assembly's desk, liftoff, max-q, staging at 60 km, an orbit sunrise, Tellus from 4,000 km, Selene from 100 km), 159 the shield's glowing face from upstream, 160 the terminator from 800 km, 161 a mountain range from 1,000 km, 162 the sunglint, 163 the night limb, 164–168 Selene (from 1,000 km, from low orbit, its night side, through the limb, under clouds), 169 the planets, 170 Selene under a pixel, 171 the pad at dusk, 175–177 farmland from the air (near a city from 6 and 35 km, the pad from 3 km), 178–179 level in the deck at 2.4 km, 182 a lander on Selene's night side by Tellus-light, 183 Selene behind clouds, 186–192 Selene's relief (Q91: a lander on a mare flat, a crater rim at a 5° sun, a rover's eye, 1 km, 20 km, low orbit, from Tellus orbit), 193–195 its shadows (G4: a rover's eye at a 4° sun, 3 km up at a 3° sun, the terminator from 100 km), 108–111 legs and power parts, 112–113 a lander on Selene against the sun, 114–115 the Orbiter as Cape and as Steppe (123–126 as Arsenal, Coastal, Mountain, Isle). Each one rebuilds the same scene deterministically: same design,
// same sim time, same camera — so screenshots from different versions line up.
window.refView = async (n) => {
  if (typeof bodyViewClose === 'function') bodyViewClose();
  // 200 + 3·i + k: SYSTEM.md body i (BODY_CAT order in app/bodyview.js) at distance k (0 near, 1 whole disc, 2 far): QUEUE Q79
  if (n >= 200 && typeof BODY_CAT !== 'undefined' && n < 200 + 3 * BODY_CAT.length) { const b = BODY_CAT[(n - 200) / 3 | 0]; bodyViewOpen(b.name, (n - 200) % 3); render(); return b.name + ' ' + BV_DNAME[(n - 200) % 3] }
  if (window.simulate0) window.simulate = window.simulate0; else window.simulate0 = window.simulate;   // undo an ignition view's freeze
  if (typeof CLOUD_DT !== 'undefined') CLOUD_DT = 0;
  if (typeof CITY_ERA !== 'undefined') CITY_ERA = null;   // (Q394) cities at the program's date again; 300–312 pin an era
  // (Q313) the drawn weather is pinned to one moment (program time REF_WX) at capture: the sky pass is most of the frame
  // and its cost follows the cloud cover, which otherwise moved with each view's sim time and each run's day (the same
  // view measured 6 and 17 ms). 80–83 pick their own moment (wx below) and keep it. (Q421) The pin is a program time,
  // `wxAt`, turned into CLOUD_DT at capture (bare): tNow() jumps to the launch day at the first step after launch, so an
  // offset picked before flying (a liftoff view, 180) would point at other weather by the time the picture is taken
  const REF_WX = 3 * 86400 + 36000; let wxAt = REF_WX;
  HOOK.noRig = false;   // (close-ups hide the pad's moving parts; every other view shows them)
  // (Q312) reference views stand on the pad, as they were tuned: the Assembly's model desk (v1.115) only in view 152;
  // the effects clock runs (90–93 pin it), and the overlay (labels such as "impact · 9 m") shows again until bare()
  if (typeof DESK_FX !== 'undefined') DESK_FX = n === 152;
  HOOK.aeroFocus = 0;
  HOOK.selSite = HOOK.selReplayMarks = null;
  HOOK.fxT = null; ov.style.visibility = '';
  const settle = () => new Promise(r => setTimeout(r, 150));
  // the budget gate refuses expensive designs on a fresh program: reference views are screenshots, so fund them
  if (typeof PROG !== 'undefined' && PROG.funds < 1e6) PROG.funds = 1e6;
  // the galaxy is per program (Q21); reference views keep the one they were tuned on
  if (typeof PROG !== 'undefined') PROG.gseed = WSEED;
  // and the Cape school (today's look) on every part, whatever the world's powers drew (Q102); 114–115 choose
  if (typeof SCHOOL_FORCE !== 'undefined') SCHOOL_FORCE = 0;
  // scene only: hide panels, HUD, messages, and the builder's CoM/CoP markers
  // (#deb: leaving a flight for the editor now passes through the Debrief screen, whose panel covered the close-ups)
  // the builder's 3D: out of a flight (bEditor), then onto the Assembly screen, since the Program and the Debrief are rooms
  // that cover the window and stop the 3D draw (Q239; Q312: views 1, 4–9 used to shoot the Program's desk)
  const toBuilder = () => { if (mode !== 'editor') document.getElementById('bEditor').click(); if (typeof screenNow === 'function' && screenNow() !== 'assembly') go('assembly') };
  const bare = () => { document.querySelectorAll('.ui,#perf,#news,#msg,#deb,#ov').forEach(e => e.style.visibility = 'hidden'); if (S) S.ana = null;
    if (typeof CLOUD_DT !== 'undefined') CLOUD_DT = wxAt - tNow(); render();
    if (typeof expoNow === 'function') { expoNow(); render() } };   // (Q314) the exposure settled on this frame, not eased toward it
  if (n === 1) { // the Orbiter on the pad, morning light
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); cam.edY = 0;
    cam.yaw = 0.35; cam.pitch = 0.02; cam.dist = 40; render(); await settle(); bare(); return 'pad';
  }
  if (n === 2) { // Lunar rocket climbing through ~3 km, engine at full power, seen from the side
    stackDef = JSON.parse(JSON.stringify(PRESETS.Lunar)); editorChanged(); document.getElementById('launch').click();
    S.throttle = 1; stage(S);
    while (len(S.r) - TELLUS.R < 3000) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); }
    INP.pitch = 0; cam.yaw = 1.75; cam.pitch = 0.05; cam.dist = 55; render(); await settle(); bare(); return 'ascent';
  }
  // 4–9: part close-ups in the editor, for judging part detail: design, the part to centre on, camera yaw/pitch/distance.
  // The pad's rig (gantry, swing arms, hold-downs) is hidden for them (HOOK.noRig), and the cameras stay west of the
  // rocket (yaw < 0), away from the umbilical tower on its east side (PLAYTEST #22). The Lunar lost its Tank 8 when it was
  // resized: view 8 centres on its Tank 16 instead.
  const close = { 4: ['Orbiter', 'kestrel', -0.5, -0.05, 6], 5: ['Orbiter', 'pod', 0.3, 0.1, 5], 6: ['Big Lunar', 'adapt', -0.6, 0.05, 11],
    7: ['Sounding', 'sci', 0.25, 0.08, 4.5], 8: ['Lunar', 'T16', -0.4, 0.02, 16], 9: ['Big Lunar', 'shield', -1.2, 0.15, 7] };
  if (close[n]) {
    const [design, key, yaw, pitch, dist] = close[n];
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); HOOK.edStill = true; HOOK.noRig = true;
    const p = S.parts.find(q => q.d.key === key);
    if (!p) throw new Error(`refView(${n}): ${design} has no ${key}`);
    cam.edY = p.y0 + p.h / 2 - S.cm[1]; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare(); return design + ':' + key;
  }
  if (n === 10) { // Sounding rocket's Sparrow firing at ~1 km, from below and to the side: the bell interior and the plume root
    stackDef = JSON.parse(JSON.stringify(PRESETS.Sounding)); editorChanged(); document.getElementById("launch").click();
    S.throttle = 1; stage(S); while (len(S.r) - TELLUS.R < 1000) advPhys(S);
    cam.yaw = 0.9; cam.pitch = -1.1; cam.dist = 5; render(); await settle(); bare(); return "engine";
  }
  // 11–14: flight marks (marksTick runs inside the sim loops; a single render only takes up to 5 s of marks)
  const fly = (until, every = 0.25) => { let t = simT; while (!until()) { advPhys(S); if (simT - t >= every) { marksTick(); t = simT } } marksTick(); };
  if (n === 11) { // the Orbiter fuelled on the pad, before ignition: LOX frost below each tank's fuel line
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    markT = null; render(); advPhys(S); render(); cam.yaw = 0.5; cam.pitch = 0.05; cam.dist = 13; render(); await settle(); bare(); return 'frost';
  }
  if (n === 12) { // the same rocket 70 s into the climb: first-stage soot, frost mostly shed
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    markT = null; render(); S.throttle = 1; stage(S);
    fly(() => simT > 70, 0.5); cam.yaw = 1.9; cam.pitch = -0.75; cam.dist = 15; render(); await settle(); bare(); return 'soot';
  }
  if (n === 13) { // a biocapsule + heat shield after an entry from orbit (orbital speed at 95 km, ~2° down), shield first: shield and windward hull charred
    stackDef = ['chute', 'bio', 'shield']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true;
    const r = TELLUS.R + 95000, dir = norm([0.9, 0.3, 0.3]), v0 = norm(cross([0, 1, 0], dir));
    const vc = Math.sqrt(TELLUS.mu / r); S.r = mul(dir, r); S.v = add(mul(v0, vc * 1.01), mul(dir, -vc * 0.035));   // just above orbital speed, ~2° down
    S.throttle = 0; S.sasMode = 'retro'; markT = simT;   // (R25: this line sat inside the comment above since 2026-10-07)
    const Y = mul(norm(S.v), -1), X = norm(cross(Y, dir)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0];
    const t0 = simT; fly(() => len(S.v) < 0.3 * vc || len(S.r) - TELLUS.R < 20000 || !S.alive || simT - t0 > 900);
    cam.yaw = 2.2; cam.pitch = -0.35; cam.dist = 5; render(); await settle(); bare();
    return 'entry v ' + len(S.v).toFixed(0) + ' T ' + S.parts.map(p => p.d.key + ':' + p.T.toFixed(0)).join(' ');
  }
  if (n === 14) { // the Orbiter's upper stage, 12 s into a burn in orbit: the Petrel's nozzle extension glowing
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    S.landed = false; S.mkLift = true; stage(S); stage(S); const r = TELLUS.R + 200000, dir = norm([0.85, 0.2, 0.45]);
    S.r = mul(dir, r); S.v = mul(norm(cross([0, 1, 0], dir)), Math.sqrt(TELLUS.mu / r)); S.sasMode = 'pro'; markT = simT;
    const Y = norm(S.v), X = norm(cross(Y, dir)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0]; S.throttle = 1;
    const t0 = simT; fly(() => simT - t0 > 12);
    cam.yaw = 2.6; cam.pitch = -0.3; cam.dist = 9; render(); await settle(); bare(); return 'glow';
  }
  // 15–17: the launch complex with the Orbiter on the pad: the pad area from the south-west, the tower and table, and the
  // whole site from high up (blockhouse 230 m west, gantry 80 m south)
  if (n === 15 || n === 16 || n === 17) {
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); HOOK.edStill = true; cam.edY = 0;
    const v = { 15: [-0.9, 0.28, 85], 16: [0.25, 0.12, 26], 17: [1.24, 0.75, 420] }[n]; [cam.yaw, cam.pitch, cam.dist] = v;
    render(); await settle(); bare(); return { 15: 'complex', 16: 'tower', 17: 'site' }[n];
  }
  // 18–19: a flight starting on the pad: the gantry in service position around the rocket at t = 0, and the same at
  // night (the first time after now when the sun is well below the pad's horizon), floodlights on
  if (n === 18 || n === 19) {
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click(); markT = null;
    if (n === 19) { const t0 = simT; for (let k = 1; k < 400; k++) { const tt = t0 + k * 120, site = fromPF(TELLUS, padPF(), tt);
      if (dot(norm(sub(site, bodyPos(TELLUS, tt))), SUN) < -0.3) { simT = tt; break } } syncLanded(S); markT = null; padShip = null }
    render(); cam.yaw = -0.5; cam.pitch = 0.15; cam.dist = 45; render(); await settle(); bare(); return n === 18 ? 'service' : 'night';
  }
  // 30–36: engine plumes. The ship is placed at an altitude (teleported, pointing straight up, climbing at vy m/s), staged
  // nst times and run 1.5 s at full throttle, then seen from the side: [design, altitude m, stagings, yaw, pitch, dist, vy]
  const plume = { 30: ['Orbiter', 150, 1, 3.0, -0.05, 24, 60], 31: ['Lunar', 20000, 1, 1.6, -0.35, 60, 700], 32: ['Lunar', 45000, 1, 1.6, -0.35, 90, 1500],
    33: ['Orbiter', 200000, 3, 1.6, -0.1, 30, 0], 34: ['Sounding', 800, 1, 1.6, 0.0, 9, 150], 35: ['Lunar', 200000, 4, 1.6, -0.1, 14, 0],
    36: ['Hopper', 1000, 1, 1.6, -0.25, 16, 150] };
  if (plume[n]) {
    const [design, alt, nst, yaw, pitch, dist, vy] = plume[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); document.getElementById('launch').click();
    S.landed = alt < 500 ? S.landed : false; S.mkLift = true; for (let i = 0; i < nst; i++) stage(S);
    const dir = norm([0.85, 0.2, 0.45]);
    if (alt >= 500) { S.r = mul(dir, TELLUS.R + alt); const X = norm(cross([0, 0, 1], dir)); S.q = qFromBasis(X, dir, cross(X, dir)); S.w = [0, 0, 0];
      S.v = add(surfVel(TELLUS, S.r), mul(dir, vy)); S.hold = dir; S.sasMode = 'stab' }
    S.throttle = 1; const t0 = simT; while (simT - t0 < 1.5) { advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT) }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return design + ' h ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km p ' + pressure(TELLUS, len(S.r) - TELLUS.R).toFixed(4) + ' eng ' + activeEngines(S).map(e => e.d.key).join(',');
  }
  // 40–45: re-entry plasma. An entry from 95 km (speed ×vf of circular, ~2° down) flown retro until altitude alt km, then the
  // ship is turned aoa degrees off the airflow and seen from yaw/pitch/dist: [design, vf, alt, aoa, yaw, pitch, dist]
  const entry = { 40: [['chute', 'bio', 'shield'], 1.01, 50, 0, 1.6, 0.1, 9], 41: [['chute', 'bio', 'shield'], 1.01, 50, 0, 2.6, 0.35, 14],
    42: [['chute', 'bio', 'shield'], 1.01, 75, 0, 1.6, 0.1, 9], 43: [['chute', 'bio', 'shield'], 1.01, 35, 0, 1.6, 0.1, 9],
    44: [['pod', 't2', 'petrel'], 1.01, 55, 35, 1.6, 0.1, 14], 45: [['chute', 'bio', 'shield'], 1.3, 55, 0, 1.6, 0.1, 9],
    // 46–47 (Q63): the classic shot, the capsule turned shield-first (aoa 'shield'), from the side and from a rear quarter
    46: [['chute', 'bio', 'shield'], 1.01, 50, 'shield', 3.1, 0.1, 9], 47: [['chute', 'bio', 'shield'], 1.01, 50, 'shield', 2.4, 0.35, 7] };
  if (entry[n]) {
    const [design, vf, alt, aoa, yaw, pitch, dist] = entry[n];
    stackDef = design; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true;
    const r = TELLUS.R + 95000, dir = norm([0.9, 0.3, 0.3]), v0 = norm(cross([0, 1, 0], dir)), vc = Math.sqrt(TELLUS.mu / r);
    S.r = mul(dir, r); S.v = add(mul(v0, vc * vf), mul(dir, -vc * (vf > 1.1 ? 0.25 : 0.035))); S.throttle = 0; S.sasMode = 'retro';
    const Y0 = mul(norm(S.v), -1), X0 = norm(cross(Y0, dir)); S.q = qFromBasis(X0, Y0, cross(X0, Y0)); S.w = [0, 0, 0];
    const t0 = simT; while (S.alive && len(S.r) - TELLUS.R > alt * 1000 && simT - t0 < 900) advPhys(S);
    if (aoa === 'shield') { const va = norm(sub(S.v, surfVel(TELLUS, S.r))), sh = S.parts.find(p => p.d.key === 'shield'), sy = sh.y0 + sh.d.h / 2 - S.cm[1],
      Y = mul(va, Math.sign(sy) || 1), X = norm(cross(Y, norm(S.r))); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0]; S.sasMode = null }   // the shield's end upstream
    else if (aoa) { const va = norm(sub(S.v, surfVel(TELLUS, S.r))), up = norm(S.r), s = norm(cross(va, up)), a = aoa / 57.2958,
      Y = add(mul(va, -Math.cos(a)), mul(up, Math.sin(a))), X = norm(cross(Y, s)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0]; S.sasMode = null }
    for (let k = 0; k < 4; k++) { markT = simT - 5; marksTick() }   // (Q318) the skin heats as it would have over the last 20 s of the descent
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return 'entry h ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km v ' + len(S.v).toFixed(0) + ' q ' + (S.qHeat / 1000).toFixed(0) + ' kW/m2 alive ' + S.alive;
  }
  // 50–53: transonic vapor cones. An ascent (pitch kick at 8 s, then prograde) flown until Mach M: [design, M, yaw, pitch, dist]
  const vapor = { 50: ['Orbiter', 0.97, 1.75, 0.05, 30], 51: ['Orbiter', 1.08, 1.75, 0.05, 30], 52: ['Lunar', 1.0, 1.75, 0.05, 50],
    53: ['Orbiter', 1.0, 2.3, -0.25, 16],
    // 54–56 (Q64): side boosters make their own collars: Heavy at M 1.0, Big Lunar at M 1.0, Heavy close-up from below
    54: ['Heavy', 1.0, 0.2, 0.05, 30], 55: ['Big Lunar', 1.0, 0.2, 0.05, 60], 56: ['Heavy', 1.0, 2.3, -0.25, 18],
    // 57–59 (Q647): a small finned rocket (the fins are not a shoulder), side and close from below; the Orbiter late in the window
    57: ['Sounding', 0.97, 1.75, 0.05, 9], 58: ['Sounding', 1.0, 2.3, -0.25, 6], 59: ['Orbiter', 1.2, 1.75, 0.05, 22] };
  if (vapor[n]) {
    const [design, M, yaw, pitch, dist] = vapor[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); document.getElementById('launch').click();
    S.throttle = 1; stage(S);
    while (S.alive && S.mach < M && simT < 200) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); }
    INP.pitch = 0; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return design + ' M ' + S.mach.toFixed(2) + ' h ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km shoulders ' + JSON.stringify(vaporLines(S).map(l => hullShoulders(lineProfile(l.parts, l.lo, l.hi, l.ax, l.az, true), -1).map(x => x.map(v => +v.toFixed(2)))));
  }
  // 60–64: the plume meeting the ground. Ignite on the pad and burn until the engine's nozzle is alt m up (0: still held
  // down, 0.6 s after ignition), seen from yaw/pitch/dist: [design, alt, yaw, pitch, dist]
  const pad = { 60: ['Orbiter', 0, 0.9, 0.12, 40], 61: ['Orbiter', 12, 0.9, 0.12, 40], 62: ['Orbiter', 35, 0.9, 0.1, 55],
    63: ['Lunar', 3, 0.9, 0.12, 60], 64: ['Orbiter', 6, 0.4, 0.75, 60],
    // 65–67 at night (the plume lighting the pad): just after ignition, 12 m up, and a close look at the rocket's base
    65: ['Orbiter', 0, 0.9, 0.12, 40, 1], 66: ['Orbiter', 12, 0.9, 0.12, 45, 1], 67: ['Orbiter', 0, 2.2, 0.05, 16, 1],
    153: ['Orbiter', 15, 0.55, 0.0, 80] };   // (Q312) liftoff, ~T+2 s, wide and low
  if (pad[n]) {
    const [design, alt, yaw, pitch, dist, night] = pad[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); document.getElementById('launch').click();
    if (night) { const t0 = simT; for (let k = 1; k < 400; k++) { const tt = t0 + k * 120, site = fromPF(TELLUS, padPF(), tt);
      if (dot(norm(sub(site, bodyPos(TELLUS, tt))), SUN) < -0.3) { simT = tt; break } } syncLanded(S); markT = null; padShip = null }
    S.throttle = 1; stage(S); const t0 = simT, h0 = len(S.r);
    while (S.alive && simT - t0 < 60 && (alt ? len(S.r) - h0 < alt : simT - t0 < 0.6)) { advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return design + ' up ' + (len(S.r) - h0).toFixed(1) + ' m t ' + (simT - t0).toFixed(1) + ' s';
  }
  // 68–72: ignition. The Orbiter's Kestrel (kerolox: TEA-TEB green flash, then a fuel-rich orange start) age seconds after
  // ignition, after 15 s on the pad (gantry clear), rendered every step so the render-side ignition clock starts on time: [age, night, yaw, pitch, dist]
  const ign = { 68: [0.04, 0, 0.9, 0.08, 26], 69: [0.12, 0, 0.9, 0.08, 26], 70: [0.3, 0, 0.9, 0.08, 26], 71: [0.7, 0, 0.9, 0.08, 26], 72: [0.06, 1, 0.9, 0.08, 30] };
  if (ign[n]) {
    const [age, night, yaw, pitch, dist] = ign[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    if (night) { const t0 = simT; for (let k = 1; k < 400; k++) { const tt = t0 + k * 120, site = fromPF(TELLUS, padPF(), tt);
      if (dot(norm(sub(site, bodyPos(TELLUS, tt))), SUN) < -0.3) { simT = tt; break } } syncLanded(S); markT = null; padShip = null }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render();
    { const tw = simT; while (simT - tw < 15) advPhys(S); }   // the service gantry rolls back over 14 s (padSync)
    render(); S.throttle = 1; stage(S); const t0 = simT;
    while (simT - t0 < age - 1e-9) { advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); render(); }
    window.simulate = () => {};   // freeze the sim for the capture (the live frame loop would run it on); the next refView restores it
    await settle(); bare(); return 'ignition +' + (simT - t0).toFixed(2) + ' s';
  }
  // 73–77: cutoff and staging. Climb (pitch kick at 8 s, then prograde) to alt m, then do the action and render every step
  // for age s, freezing the sim for the capture: [design, alt, action ('cut' = throttle to zero, 'stage'), age, yaw, pitch, dist]
  const cut = { 73: ['Orbiter', 3000, 'cut', 0.15, 1.75, 0.0, 30], 74: ['Orbiter', 3000, 'cut', 0.6, 1.75, 0.0, 30],
    75: ['Orbiter', 3000, 'stage', 0.12, 1.75, 0.05, 26], 76: ['Orbiter', 30000, 'stage', 0.3, 1.75, 0.05, 26],
    77: ['Heavy', 2500, 'stage', 0.15, 1.75, 0.05, 34],
    155: ['Lunar', 60000, 'stage', 0.4, 1.75, 0.05, 60] };   // (Q312) staging at 60 km
  if (cut[n]) {
    const [design, alt, act, age, yaw, pitch, dist] = cut[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); document.getElementById('launch').click();
    S.throttle = 1; stage(S);
    while (S.alive && len(S.r) - TELLUS.R < alt && simT < 400) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); }
    INP.pitch = 0; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render();
    for (const e of activeEngines(S)) { const sp = SPOOL.get(e); if (sp) { sp.ig = -1e9; sp.k = S.throttle } }   // the climb wasn't rendered: these engines lit long ago
    render();
    if (act === 'cut') S.throttle = 0; else stage(S);
    const t0 = simT; while (simT - t0 < age - 1e-9) { advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT); render(); }
    window.simulate = () => {};   // freeze for the capture (restored by the next refView)
    await settle(); bare(); return design + ' ' + act + ' at ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km +' + (simT - t0).toFixed(2) + ' s debris ' + debris.length;
  }
  // 80–83: clouds with depth. The Orbiter's ascent (pitch kick at 8 s, prograde) to alt m, seen from yaw/pitch/dist; the
  // sim is frozen for the capture. 80 is on the pad looking up past the rocket. [alt, yaw, pitch, dist]
  // 178–179 (Q420): 2.4 km in the deck, the camera level, looking along the horizon two ways
  // 180 (Q421): liftoff under ~60 % cover, the weather picked on the pad before the first step, then 6 s of flight
  const cl = { 80: [0, 0.9, -0.45, 30], 81: [3000, 1.75, 0.05, 40], 82: [8000, 1.75, 0.45, 60], 83: [25000, 1.75, 0.5, 60], 178: [2400, 1.75, 0.0, 40], 179: [2400, 0.2, 0.0, 40], 180: [0, 0.9, 0.05, 45, 6] };
  if (cl[n]) {
    const [alt, yaw, pitch, dist, after] = cl[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    // weather on demand: the first time offset (5-minute steps) at which the sky under the rocket is about 60 % covered
    const wx = u => { CLOUD_DT = 0; wxAt = tNow(); for (let k = 1; k < 4000; k++) { const c = cloudAt(u, tNow() + k * 300);   // from k = 1: at k = 0 nothing has moved since setup and the near deck shows a stale coverage bake (Q323)
      if (c > 0.55 && c < 0.75) { CLOUD_DT = k * 300; wxAt = tNow() + CLOUD_DT; break } } };
    if (after) { wx(norm(toPF(TELLUS, S.r, simT))); S.throttle = 1; stage(S); while (S.alive && simT < after) advPhys(S) }   // (Q421) picked before flying
    else {
      if (alt) { S.throttle = 1; stage(S); while (S.alive && len(S.r) - TELLUS.R < alt && simT < 600) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S) } INP.pitch = 0 }
      wx(norm(toPF(TELLUS, S.r, simT)));   // weather on demand: ~60 % cover under the rocket
    }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); window.simulate = () => {};
    await settle(); bare(); const u = norm(toPF(TELLUS, S.r, simT));
    return 'clouds h ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km, cover here ' + cloudAt(u, tNow() + CLOUD_DT).toFixed(2) + ' (CLOUD_DT ' + CLOUD_DT + ')';
  }
  // 84–86: the escape tower firing. The Crewed Lunar preset, aborted on the pad (84, 85) or at alt m in the climb (86); age s
  // after the abort, rendered every step, then frozen: [alt, age, yaw, pitch, dist]
  const abt = { 84: [0, 0.4, 0.9, 0.05, 45], 85: [0, 1.5, 0.9, 0.0, 70], 86: [4000, 1.0, 1.75, 0.05, 45] };
  if (abt[n]) {
    const [alt, age, yaw, pitch, dist] = abt[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS['Crewed Lunar'])); editorChanged(); document.getElementById('launch').click();
    if (alt) { S.throttle = 1; stage(S); while (S.alive && len(S.r) - TELLUS.R < alt && simT < 400) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S) } INP.pitch = 0;
      for (const e of activeEngines(S)) { const sp = SPOOL.get(e); if (sp) { sp.ig = -1e9; sp.k = S.throttle } } }
    else { const tw = simT; while (simT - tw < 15) advPhys(S) }   // the gantry clear
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render();
    const ok = abort(S); const t0 = simT; while (simT - t0 < age - 1e-9) { advPhys(S); emitSmoke(DT); render() }
    window.simulate = () => {}; await settle(); bare();
    return 'abort ' + ok + ' at ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(2) + ' km +' + (simT - t0).toFixed(2) + ' s lesT ' + (S.lesT || 0).toFixed(2);
  }
  // 87–89: landing dust on Selene. A pod + tank + Wren hovering with its nozzle h m over the ground, in sunlight, run 1 s
  // and frozen: [h, yaw, pitch, dist]
  const dust = { 87: [25, 0.9, 0.12, 30], 88: [8, 0.9, 0.12, 30], 89: [3, 2.3, 0.35, 45] };
  if (dust[n]) {
    const [hh, yaw, pitch, dist] = dust[n];
    stackDef = ['pod', 't1', 'wren']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    // a sunlit spot: the sub-solar side of Selene, a little off the sun direction so shadows have length
    const u = norm(add(SUN, [0, 0.5, 0.3])), pf = mul(u, groundR(SELENE, toPF(SELENE, u, simT)) - S.yBot + hh);
    S.body = SELENE; S.r = pf; const X = norm(cross(u, [0, 0, 1])); S.q = qFromBasis(X, u, cross(X, u)); S.w = [0, 0, 0]; S.v = surfVel(SELENE, S.r);
    S.hold = u; S.sasMode = 'stab'; S.throttle = 0.25; const t0 = simT; while (simT - t0 < 1) { advPhys(S); render() }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); window.simulate = () => {}; await settle(); bare();
    return 'Selene, nozzle ' + (len(S.r) - groundR(SELENE, toPF(SELENE, S.r, simT)) + S.yBot).toFixed(1) + ' m up, alive ' + S.alive;
  }
  // 320–327: the actual contact verdict over land and water. Pin both clocks after
  // the hit so a slow capture still sees the crown, the cooling folds or the foam.
  if (n >= 335 && n <= 337) {
    // Reuse the real ascent from views 50 and 54. The third view prescribes
    // the attitude over the Orbiter track to isolate incidence at the shoulder.
    const sweep=n===337,heavy=n===336,design=heavy?'Heavy':'Orbiter';
    stackDef=structuredClone(PRESETS[design]);editorChanged();document.getElementById('launch').click();
    S.throttle=1;stage(S);window.simulate=()=>{};
    const frames=[],eng=activeEngines(S),keys=['r','v','w','q','cm','mach','qdyn','aoa','throttle','mass','thrust','yTop','yBot'];
    while(S.alive&&simT<100&&S.mach<1.33){
      INP.pitch=simT>=8&&simT<8.8?1:0;
      if(simT>9.8)S.sasMode='pro';
      advPhys(S);
      if(S.mach<.77)continue;
      const pose={};
      for(const k of keys)pose[k]=Array.isArray(S[k])?S[k].slice():S[k];
      const v=norm(sub(S.v,surfVel(TELLUS,S.r))),f=localFrame(S.r);
      if(sweep){
        const ramp=m=>sstep(.82,.96,m)-2*sstep(1.01,1.14,m)+sstep(1.18,1.3,m);
        const a=.245*ramp(S.mach),Z=norm(cross(f.n,v)),Y=norm(madd(v,norm(cross(v,Z)),Math.tan(a)));
        pose.q=qFromBasis(cross(Y,Z),Y,Z);pose.aoa=Math.abs(a);
        const prev=frames.at(-1);
        pose.w=prev?mul(cross(qrot(prev.pose.q,[0,1,0]),Y),1/DT):[0,0,0];
      }
      frames.push({t:simT,pose,gv:eng.map(e=>sweep ? [0,0,0]:e.gv?.slice())})
    }
    INP.pitch=0;
    function restore(frame){
      Object.assign(S,frame.pose);simT=markT=frame.t;HOOK.fxT=1000*simT;
      eng.forEach((e,i)=>{e.gv=frame.gv[i];SPOOL.set(e,{t:simT,k:1,tg:1,ig:-1e9,off:-1e9})})
    }
    // Record both wakes at the same physics ticks. Scrubbing forward or
    // backward and switching sides must never connect two different flights.
    const previous=AERO_FLOW_FX;
    for(const variant of [0,1]){
      FTR.clear();AERO_FLOW_FX=!!variant;
      for(const frame of frames){
        restore(frame);finTipTick();
        frame[variant]=Array.from(FTR,([k,t])=>[k,t.pts.slice()])
      }
    }
    AERO_FLOW_FX=previous;
    const first=frames.findIndex(f=>f.pose.mach>=.81);
    window.aeroSpan=(frames.length-1-first)*DT;
    window.aeroSeek=(seconds,angle=0,updated=true)=>{
      const frame=frames[clamp(first+Math.round(seconds/DT),0,frames.length-1)];
      restore(frame);AERO_FLOW_FX=updated;FTR.clear();tipTime=simT;tipShip=S;
      for(const [k,pts] of frame[+updated])FTR.set(k,{pts:pts.slice()});
      cam.yaw=[heavy ? .25:1.06,heavy ? .28:1.3,.42,2.55][angle];
      cam.pitch=[-.22,-.52,-.32,-.82][angle];
      cam.dist=[heavy?25:24,heavy?10.5:7.4,heavy?16:14,heavy?25:22][angle];
      HOOK.aeroFocus=[0,S.yTop-2.5,S.yBot+1.4,-1][angle];
      return frame
    };
    window.aeroPeak=(frames.findIndex(f=>f.pose.mach>=1)-first)*DT;
    aeroSeek(window.aeroPeak,n===336?0:1);render();await settle();bare();
    return design+' · '+(sweep?'incidence sweep':'ascent')+' · M '+S.mach.toFixed(2)
  }
  if (n >= 328 && n <= 334) {
    const jetsOnly=n===331,depart=n>=332,skim=n===333;
    // Record a powered approach, cold-gas pulse and four sprung contacts at the simulation timestep.
    const des=toV2(['pod','t1','wren']),tank=des.root.c.find(p=>p.k==='t1');
    tank.c.push({k:'gas',at:{y:.72,a:Math.PI/4,n:2,cy:.5},c:[]},{k:'leg',at:{y:.3,a:Math.PI/4,n:4,cy:.5},c:[]},{k:'rcs',at:{y:.65,a:0,n:4,cy:.5},c:[]});
    stackDef=des; editorChanged();document.getElementById('launch').click();window.simulate=()=>{};
    S.landed=false;S.mkLift=true;stage(S);for(const p of S.parts)if(p.d.kind==='leg'){p.dep=true;p.depT=-10}S.foot=null;HOOK.rebuild();
    S.body=SELENE;const sn=norm(SUN),w0=norm(cross(sn,[0,1,0])),w1=cross(sn,w0);
    let u;for(let a=0;a<6.284;a+=.003){
      u=norm(add(mul(sn,.45),mul(add(mul(w0,Math.cos(a)),mul(w1,Math.sin(a))),Math.sqrt(1-.45*.45))));
      const pf=toPF(SELENE,u,simT);if(selMare(pf)>.8&&terrainSlope(SELENE,pf)<.007)break
    }
    const X=norm(cross(u,[0,0,1])),bottom=footPoints(S)[0].pt[1];
    S.r=mul(u,groundR(SELENE,toPF(SELENE,u,simT))+S.cm[1]-bottom+(jetsOnly ? .69 : 6));S.q=qFromBasis(X,u,cross(X,u));
    S.w=[0,bodyOmega(SELENE),0];S.v=madd(surfVel(SELENE,S.r),u,jetsOnly?0:-2.3);S.sas=false;S.rcs=true;
    const frames=[],engine=activeEngines(S)[0];let cut=jetsOnly,d=null;
    const saved=PROG.selMarks;PROG.selMarks=[];
    let site;
    try{for(let i=0;i<=(depart?850:425);i++){
      const gap=aglAt(SELENE,S.r,simT)+bottom-S.cm[1],vy=dot(S.v,u);
      const dt=(i-425)*DT;
      if(depart&&dt>=0){
        if(!site)site=toPF(SELENE,S.r,simT);
        const pitch=skim ? .6*sstep(1.25,2.2,dt)*sstep(5.8,4.5,dt):0;
        S.rcs=false;S.sas=true;S.sasMode='stab';S.hold=norm(madd(u,X,Math.tan(pitch)));
        const target=skim?1.45*sstep(3,1.25,dt)+3*sstep(5,6.5,dt):3.8;
        S.throttle=dt<.6?0:clamp(S.mass*(1.62+clamp(2.3*(target-vy),-1.3,2.4))/(18000*Math.max(.6,dot(qrot(S.q,[0,1,0]),u))),0,1);
      }else{
        if(gap<.24||S.inContact)cut=true;
        S.throttle=cut?0:clamp(S.mass*(1.62+4*(-Math.sqrt(.075+.82*Math.max(0,gap))-vy))/18000,0,1);
        INP.ty=(jetsOnly ? i>=6&&i<42 : gap<.45&&!S.inContact&&!S.landed)?1:0;
      }
      d=selDustStep(S,d);
      if(depart&&dt<0){physStep(S,DT);continue}
      const pose={};
      for(const key of ['r','q','v','w','cm','rcsShots','landed','inContact','throttle','touchV','touchT','mass','thrust'])
        pose[key]=Array.isArray(S[key])?S[key].slice():S[key];
      frames.push({pose,t:simT,gap,launches:d.launches.slice(),gv:engine.gv?.slice(),
        marks:PROG.selMarks.map(m=>({...m})),speed:len(sub(S.v,surfVel(SELENE,S.r)))});
      physStep(S,DT)
    }}finally{INP.ty=0;if(saved)PROG.selMarks=saved;else delete PROG.selMarks}
    window.seleneSeek=(seconds,angle=0)=>{
      const f=frames[clamp(Math.round(seconds/DT),0,frames.length-1)];
      Object.assign(S,f.pose);engine.gv=f.gv;simT=markT=f.t;HOOK.fxT=simT*1000;
      for(const j in rcsSeen)delete rcsSeen[j];
      SPOOL.set(engine,{t:simT,k:S.throttle,tg:S.throttle,ig:-1e9,off:-1e9});
      selDust={...d,t:simT,launches:f.launches};
      HOOK.selReplayMarks=f.marks;
      HOOK.selSite=angle===3?site:null;
      if(depart){
        cam.yaw=[2.91,.34,-.88,2.45][angle];cam.pitch=[.28,1.36,.02,1.05][angle];
        cam.dist=[10+Math.max(0,f.gap)*1.6,13+Math.max(0,f.gap),8+1.6*Math.max(0,f.gap),9][angle];
        return f
      }
      cam.yaw=[2.91,.34,-.88][angle];cam.pitch=[.23,1.21,-.087][angle];
      cam.dist=[9.5+1.65*Math.max(0,f.gap),11+Math.max(0,f.gap),7.6+2*Math.max(0,f.gap)][angle];
      return f
    };
    seleneSeek([3.28,4.06,4.42,.78,1.6,4.9,6.8][n-328],[0,1,2,1,0,1,3][n-328]);render();await settle();bare();
    return 'Selene landing · '+[ 'main engine','cold gas','feet','cold gas only','liftoff','low pass','launch site' ][n-328]
  }
  if (n >= 320 && n <= 327) {
    const sea = n >= 322, safe = sea && n !== 325, age = [.32, 1.45, .34, .85, 2.25, .48, 1.9, 2][n - 320];
    stackDef = safe ? ['chute', 'crew', 'shield'] : ['pod', 't2', 'petrel'];
    editorChanged(); document.getElementById('launch').click(); window.simulate = () => {};
    const b = TELLUS;
    let u;
    for (let j = 0; j < 1000; j++) {
      u = norm([Math.cos(j * .019), .24, Math.sin(j * .019)]);
      const h = bodyH(b, toPF(b, mul(u, b.R), simT));
      if (dot(u, SUN) > .46 && (sea ? h < -200 : h > 80 && h < 420)) break;
    }
    // Two real Tellus beaches. Move seaward from the zero contour along the local slope.
    const shore = n >= 326;
    if (shore) {
      const [edge, uphill, metres] = n === 326
        ? [[.8170676868306949,.5734623443633284,-.05950911471743755],[-.1733313265,.1458886504,-.9739983331],1.7]
        : [[.7534651179939977,.5734623443633283,-.3216073002336957],[-.1459972038,.6228613499,.7685886775],2.8];
      u = fromPF(b, norm(madd(mul(edge, b.R), uphill, -metres)), simT);
    }
    const f = localFrame(u);
    S.landed = false; S.mkLift = true; S.sas = false; S.q = qFromBasis(norm(cross(u, f.n)), u, f.n);
    S.r = mul(u, groundR(b, toPF(b, mul(u, b.R), simT)) - S.yBot + .4);
    S.v = madd(surfVel(b, S.r), u, safe ? -7 : -85); S.w = [0, b.rot, 0];
    markT = simT;
    for (let i = 0; i < 60 && S.alive && !S.wet; i++) physStep(S, DT);
    marksTick();
    for (const e of [...booms, ...splashes]) e.seed = 12.25;
    HOOK.fxT = fxNow() + age * 1000;
    if (S.alive) for (let i = 0; i < Math.round(age / DT) && S.alive; i++) { physStep(S, DT); splashContact(S) }
    cam.yaw = shore ? .25 : .78; cam.pitch = shore ? .95 : safe ? .46 : .22;
    cam.dist = shore ? 13 : safe ? 12 : sea ? 46 : 74;
    render(); await settle(); bare();
    return {age, alive:S.alive, sea:seaAt(b,toPF(b,S.r,simT)), speed:S.touchV, fire:booms.length, spray:splashes.length, gl:gl.getError()};
  }
  // 90–93: explosions. A rocket destroyed at alt m (HOOK.boom at the ship, size sz), seen age s later (the boom clock is
  // wall time, so the view backdates the boom instead of waiting): [design, alt, sz, age, yaw, pitch, dist, night]
  const ex = { 90: ['Orbiter', 2000, 3, 0.15, 1.75, 0.05, 90], 91: ['Orbiter', 2000, 3, 1.2, 1.75, 0.05, 110], 92: ['Orbiter', 2000, 3, 6, 1.75, -0.25, 220],
    93: ['Orbiter', 0, 3, 0.1, 0.9, 0.1, 70, 1] };
  if (ex[n]) {
    const [design, alt, sz, age, yaw, pitch, dist, night] = ex[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS[design])); editorChanged(); document.getElementById('launch').click();
    if (night) { const t0 = simT; for (let k = 1; k < 400; k++) { const tt = t0 + k * 120, site = fromPF(TELLUS, padPF(), tt);
      if (dot(norm(sub(site, bodyPos(TELLUS, tt))), SUN) < -0.3) { simT = tt; break } } syncLanded(S); markT = null; padShip = null }
    if (alt) { S.throttle = 1; stage(S); while (S.alive && len(S.r) - TELLUS.R < alt && simT < 400) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S) } INP.pitch = 0 }
    else { const tw = simT; while (simT - tw < 15) advPhys(S) }
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render();
    booms.length = 0; HOOK.boom(S.body, S.r, simT, sz); S.alive = false; S.throttle = 0;
    // (Q312) the boom's clock is pinned at age s: render.js and boomLight read HOOK.fxT, so the fireball is still there
    // however long the capture takes (before, a 0.1 s fireball had burned out by the screenshot)
    window.simulate = () => {}; const b = booms[booms.length - 1]; b.seed = 12.25; HOOK.fxT = b.t0 + age * 1000;
    render(); await settle(); bare();
    return 'boom at ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(2) + ' km, age ' + age + ' s, air ' + b.air.toFixed(2);
  }
  // 94–96: the HUD gauges, with the HUD shown (not bare): the Lunar's climb at max-q (~10 km), at 40 km, and a capsule's
  // entry at peak heating. [kind, alt]
  const gv = { 94: ['climb', 10000], 95: ['climb', 40000], 96: ['entry', 50] };
  if (gv[n]) {
    const [kind, alt] = gv[n];
    if (kind === 'climb') { stackDef = JSON.parse(JSON.stringify(PRESETS.Lunar)); editorChanged(); document.getElementById('launch').click();
      S.throttle = 1; stage(S); while (S.alive && len(S.r) - TELLUS.R < alt && simT < 600) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S); render() } INP.pitch = 0 }
    else { await refView(40) }
    cam.yaw = 1.75; cam.pitch = 0.05; cam.dist = 60; window.simulate = () => {}; render(); await settle();
    document.querySelectorAll('.ui').forEach(e => e.style.visibility = ''); render();
    return kind + ' h ' + ((len(S.r) - S.body.R) / 1000).toFixed(1) + ' km q ' + (S.qdyn / 1000).toFixed(1) + ' kPa, max ' + (GQ.peak / 1000).toFixed(1) + ' M ' + S.mach.toFixed(2);
  }
  // 97–100: the sky from space. The ship in orbit, the camera aimed along a direction D: 97 the galactic centre, 98 along
  // the band, 99 the sun, 100 the band over the planet's limb (D horizontal, the camera tipped down a little); (Q321) 159 the
  // program's nebula and 160 its spiral, each over the limb from the night side
  if (n >= 97 && n <= 100 || n === 172 || n === 173) {   // (172, 173 were 159, 160, which shadowed the effects beat's views of those numbers)
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    galaxy(); const along = norm(cross(GAL.gx, GAL.gc)), D = n === 97 ? GAL.gc : n === 98 ? along : n === 99 ? norm(add(SUN, mul(GAL.gx, 0.04))) : n === 172 ? GAL.nd : n === 173 ? GAL.sd : along;
    let up = D; if (n === 100) { up = norm(cross(D, GAL.gx)); if (dot(up, SUN) < 0) up = mul(up, -1) }   // a sunlit limb
    if (n >= 159) { const ns = mul(SUN, -1); up = norm(sub(ns, mul(D, dot(ns, D)))) }   // the night side, D on the horizon
    const r = TELLUS.R + 300e3; S.r = mul(up, r); S.v = mul(norm(cross(GAL.gx, up)), Math.sqrt(TELLUS.mu / r)); S.throttle = 0; S.w = [0, 0, 0];
    const f = localFrame(S.r), Dv = n === 100 || n >= 159 ? norm(add(D, mul(up, n >= 159 ? -0.12 : -0.25))) : D;
    cam.pitch = Math.asin(clamp(-dot(Dv, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(Dv, f.e), dot(Dv, f.n)); cam.dist = 30;
    if (n >= 159) cam.dist = 60;
    window.simulate = () => {}; render(); await settle(); bare(); return n === 172 ? 'the nebula' : n === 173 ? 'the spiral' : 'sky ' + n;
  }
  // 101–102: fin-tip vapor. The Orbiter climbing to alt m, then pitched aoa degrees off its flight path and flown (rendered
  // every step so the trails record) for 0.8 s; frozen: [alt, aoa, yaw, pitch, dist]
  const ft = { 101: [1500, 8, 0, 0.05, 30], 102: [1500, 15, 0, 0.05, 30] };   // yaw: offset from square-on to the pull
  if (ft[n]) {
    const [alt, aoa, yaw, pitch, dist] = ft[n];
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    S.throttle = 1; stage(S); while (S.alive && len(S.r) - TELLUS.R < alt && simT < 400) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S) } INP.pitch = 0;
    for (const e of activeEngines(S)) { const sp = SPOOL.get(e); if (sp) { sp.ig = -1e9; sp.k = S.throttle } }
    const va = norm(sub(S.v, surfVel(TELLUS, S.r))), up = norm(S.r), sd = norm(cross(va, up)), a = aoa / 57.2958;
    const Y = add(mul(va, Math.cos(a)), mul(norm(cross(sd, va)), Math.sin(a))), X = norm(cross(Y, sd)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0]; S.sasMode = null;
    const hold = () => { const va = norm(sub(S.v, surfVel(TELLUS, S.r))), up = norm(S.r), sd = norm(cross(va, up)), a = aoa / 57.2958;
      const Y = add(mul(va, Math.cos(a)), mul(norm(cross(sd, va)), Math.sin(a))), X = norm(cross(Y, sd)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0] };   // a held pull (the sim would weathervane back)
    { const f = localFrame(S.r), va = norm(sub(S.v, surfVel(TELLUS, S.r))), sd = norm(cross(va, norm(S.r))), D = n === 101 ? sd : mul(sd, -1);   // look across the pull
      cam.yaw = Math.atan2(dot(D, f.e), -dot(D, f.n)) + yaw; }
    cam.pitch = pitch; cam.dist = dist; const t0 = simT; while (simT - t0 < 0.8) { hold(); advPhys(S); render() }
    window.simulate = () => {}; await settle(); bare(); return 'fin vapor h ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km M ' + S.mach.toFixed(2) + ' q ' + (S.qdyn / 1000).toFixed(1) + ' kPa aoa ' + (S.aoa * 57.3).toFixed(1) + ' trails ' + FTR.size;
  }
  // 105–107 (Q23): moving parts in the builder's close-up. 105 the Orbiter's Kestrel gimballed to its full range, 106 a
  // steerable fin ring with its plates at ±20°, 107 the reaction wheel: [design, key, yaw, pitch, dist, set(part)]
  const mov = { 105: ['Orbiter', 'kestrel', -0.5, -0.05, 6, p => { p.gv = [Math.sin(p.d.gim * Math.PI / 180), 0, 0] }],
    106: [['pod', 'rwheel', 't2', 'cfins', 'petrel'], 'cfins', 0.4, 0.15, 6, p => { p.fd = [0.35, -0.35, 0.35, -0.35] }],
    107: [['pod', 'rwheel', 't2', 'cfins', 'petrel'], 'rwheel', 0.4, 0.2, 3.5, () => {}] };
  if (mov[n]) {
    const [design, key, yaw, pitch, dist, set] = mov[n];
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(typeof design === 'string' ? PRESETS[design] : design)); editorChanged(); HOOK.edStill = true; HOOK.noRig = true;
    const p = S.parts.find(q => q.d.key === key);
    if (!p) throw new Error(`refView(${n}): no ${key}`);
    set(p); cam.edY = p.y0 + p.h / 2 - S.cm[1]; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return key + (p.gv ? ' gv ' + p.gv.map(x => x.toFixed(3)) : '') + (p.fd ? ' fd ' + p.fd : '');
  }
  // 196–199 (Q635): the fins' section and the steerable ones' flaps, in the builder's close-up. 196 a fixed fin ring,
  // 197 a steerable ring, its flaps at the full ±20° of plate; 198 radial fins on a tank's side (0.9 m, and 2 m with the
  // stiffener), 199 the steerable ones, flaps over. Set FIN_FX = false first for the slab from before.
  const fv = { 196: ['fins', 0, 0.45, 0.12, 4.2], 197: ['cfins', 0.35, 0.45, 0.12, 4.2], 198: ['rfin', 0, 0.5, 0.1, 5.5], 199: ['cfin', 0.35, 0.5, 0.1, 5.5] };
  if (fv[n]) {
    const [key, fd, yaw, pitch, dist] = fv[n], ring = key === 'fins' || key === 'cfins', des = toV2(ring ? ['pod', 't2', key, 'petrel'] : ['pod', 't4', 'petrel']);
    if (!ring) { const t = des.root.k === 't4' ? des.root : (function f(nd) { return nd.k === 't4' ? nd : (nd.c || []).map(f).find(Boolean) })(des.root);
      t.c.push({ k: key, at: { y: 0.1, a: 0, n: 2, cy: 0.45 }, c: [] }, { k: key, fz: 2, at: { y: 0.1, a: Math.PI / 2, n: 2, cy: 1 }, c: [] }) }
    toBuilder();
    stackDef = des; editorChanged(); HOOK.edStill = true; HOOK.noRig = true;
    const ps = S.parts.filter(q => q.d.key === key); if (!ps.length) throw new Error(`refView(${n}): no ${key}`);
    for (const p of ps) if (p.d.ctl) p.fd = ring ? [fd, -fd, fd, -fd] : [fd];
    HOOK.rebuild(); const p = ps[0];
    cam.edY = (ring ? p.y0 + p.h / 2 : Math.min(...ps.map(q => q.y0)) + 1) - S.cm[1]; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return key + ' × ' + ps.length + (fd ? ' fd ' + fd : '') + ' FIN_FX ' + FIN_FX;
  }
  // 108–111 (Q97): legs and power parts in the builder. 108 a lander's four legs stowed, 109 deployed (foot at legFoot);
  // 110 a satellite (computer, battery, body cells, two wings) stowed, 111 its wings out: [design, show, yaw, pitch, dist, dep]
  const pw = { 108: ['lander', 't1', 0.5, 0.1, 6, false], 109: ['lander', 't1', 0.5, 0.1, 7, true],
    110: ['sat', 'batt', 0.6, 0.25, 6, false], 111: ['sat', 'batt', 0.6, 0.35, 9, true] };
  if (pw[n]) {
    const [kind, key, yaw, pitch, dist, dep] = pw[n], find = (nd, k) => nd.k === k ? nd : (nd.c || []).map(c => find(c, k)).find(Boolean);
    const des = toV2(kind === 'lander' ? ['pod', 't1', 'wren'] : ['core', 'ocomp', 'batt', 'ant', 't1', 'petrel']);
    if (kind === 'lander') find(des.root, 't1').c.push({ k: 'leg', at: { y: 0.3, a: Math.PI / 4, n: 4, cy: 0.5 }, c: [] });
    else { find(des.root, 't1').c.push({ k: 'wpanel', at: { y: 0.55, a: 0, n: 2, cy: 0.3 }, c: [] }, { k: 'bpanel', at: { y: 0.5, a: Math.PI / 2, n: 2, cy: 0.4 }, c: [] }) }
    toBuilder();
    stackDef = des; editorChanged(); HOOK.edStill = true; HOOK.noRig = true;
    for (const p of S.parts) if (p.d.kind === 'leg' || p.d.wing) p.dep = dep;
    HOOK.rebuild(); const p = S.parts.find(q => q.d.key === key);
    cam.edY = p.y0 + p.h / 2 - S.cm[1]; cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return kind + (dep ? ' deployed' : ' stowed') + ': ' + S.parts.filter(q => q.d.surf).map(q => q.d.key).join(',');
  }
  // 112–113 (Q116, PLAYTEST #32): a lander standing on Selene, engine off, the sun 20° up behind it as seen from the
  // camera (112) and in front (113). The shadow side is lit by the sunlit ground (lightEnv's airless fill).
  const sel = { 112: [Math.PI, 0.12, 14], 113: [0, 0.12, 14] };
  if (sel[n]) {
    const [yaw, pitch, dist] = sel[n];
    stackDef = ['pod', 't1', 'wren']; editorChanged(); document.getElementById('launch').click(); S.mkLift = true;
    const w = norm(cross(SUN, [0, 0, 1])), u = norm(add(mul(SUN, Math.sin(0.35)), mul(w, Math.cos(0.35)))), pf = mul(u, groundR(SELENE, toPF(SELENE, u, simT)) - S.yBot + 0.02);
    S.body = SELENE; S.r = pf; const X = norm(cross(u, [0, 0, 1])); S.q = qFromBasis(X, u, cross(X, u)); S.w = [0, 0, 0]; S.v = surfVel(SELENE, S.r);
    S.throttle = 0; S.landed = true; window.simulate = () => {};
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist; render(); await settle(); bare();
    return 'Selene, sun ' + (Math.asin(dot(u, SUN)) * 57.3).toFixed(0) + '° up';
  }
  // 182 (sky & bodies beat, QUEUE Q428): the lander of 112 on Selene's near side at new moon, Tellus full and ~60° up,
  // the sun below the horizon: lit by earthshine only, as its ground is (the label gives the elevations)
  // 183 (QUEUE Q429): Selene full and ~35° up, from 1.5 km over Tellus's night side, with cloud on its ray: the first
  // 5-minute weather offset with 50–85 % cover where the ray crosses 3.5 km (the clouds in front of Selene)
  if (n === 182) {
    stackDef = ['pod', 't1', 'wren']; editorChanged(); document.getElementById('launch').click(); S.mkLift = true;
    const sn = norm(SUN); let bt = 0, be = 9; for (let tt = 0; tt < 2 * Math.PI / SELENE.n; tt += 600) { const e = Math.abs(dot(norm(moonPos(tt)), sn) - 1); if (e < be) { be = e; bt = tt } } simT = bt;
    const tT = norm(mul(moonPos(simT), -1)), w = norm(cross(tT, [0, 0, 1])), u = norm(add(mul(tT, Math.cos(0.5)), mul(w, Math.sin(0.5))));
    const pf = mul(u, groundR(SELENE, toPF(SELENE, u, simT)) - S.yBot + 0.02);
    S.body = SELENE; S.r = pf; const X = norm(cross(u, [0, 0, 1])); S.q = qFromBasis(X, u, cross(X, u)); S.w = [0, 0, 0]; S.v = surfVel(SELENE, S.r);
    S.throttle = 0; S.landed = true; window.simulate = () => {};
    cam.yaw = 0.6; cam.pitch = 0.25; cam.dist = 14; render(); await settle(); bare();
    return 'Selene at night, Tellus ' + (Math.asin(clamp(dot(u, tT), -1, 1)) * 57.3).toFixed(0) + '° up, sun ' + (Math.asin(clamp(dot(u, sn), -1, 1)) * 57.3).toFixed(0) + '°';
  }
  if (n === 183) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0]; const sn = norm(SUN);
    let bt = 0, be = 9; for (let tt = 0; tt < 2 * Math.PI / SELENE.n; tt += 600) { const e = Math.abs(dot(norm(moonPos(tt)), sn) + 1); if (e < be) { be = e; bt = tt } } simT = bt;
    const m = norm(moonPos(simT)), b = norm(cross(m, [0, 1, 0])), u = norm(add(mul(m, Math.cos(0.95)), mul(b, Math.sin(0.95))));
    const P = mul(u, TELLUS.R + Math.max(0, terrainH(toPF(TELLUS, u, simT))) + 1500), mD = norm(sub(moonPos(simT), P)), el = Math.asin(clamp(dot(mD, u), -1, 1));
    const c = madd(P, mD, 2000 / Math.max(Math.sin(el), 0.05)), cu = toPF(TELLUS, norm(c), simT);
    CLOUD_DT = 0; wxAt = tNow(); for (let k = 1; k < 6000; k++) { const cv = cloudAt(cu, tNow() + k * 300); if (cv > 0.5 && cv < 0.85) { CLOUD_DT = k * 300; wxAt = tNow() + CLOUD_DT; break } }
    S.r = P; S.v = [0, 0, 0]; const up = norm(P), side = norm(cross(mD, up)), D = norm(add(mD, mul(side, 0.08)));
    const f = localFrame(S.r); cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = 250;
    render(); await settle(); bare();
    return 'Selene behind clouds, ' + (el * 57.3).toFixed(0) + '° up, cover on its ray ' + cloudAt(cu, tNow() + CLOUD_DT).toFixed(2) + ' (CLOUD_DT ' + CLOUD_DT + ')';
  }
  // 114–115 (Q102): the Orbiter on the pad in the builder as Cape (114, today's look) and as Steppe (115): same parts
  // and outline, a different paint and finish; 123–126 (Q228) the same as Arsenal, Coastal, Mountain, Isle
  if (n === 114 || n === 115 || n >= 123 && n <= 126) {
    toBuilder();
    SCHOOL_FORCE = n <= 115 ? n - 114 : n - 121; stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); HOOK.edStill = true; HOOK.noRig = true; HOOK.rebuild();
    cam.edY = 7 - S.cm[1]; cam.yaw = 0.2; cam.pitch = 0.05; cam.dist = 17; render(); await settle(); bare();
    return ['Cape', 'Steppe', 'Arsenal', 'Coastal', 'Mountain', 'Isle'][SCHOOL_FORCE];
  }
  // 116–119 (Q159): the Steppe pad, the Orbiter in Steppe's school. 116 the complex from the editor (the erector's boom
  // up beside the rocket, the service halves down); 117 a flight's start (the halves closed round it); 118 the same 1 s
  // after lift-off, the halves already down (the support arms and cable masts falling back); 119 the table over the pit
  if (n >= 116 && n <= 119) {
    toBuilder();
    SCHOOL_FORCE = 1; stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); HOOK.edStill = true; HOOK.rebuild(); cam.edY = 0; padKey = '';
    if (n === 117 || n === 118) {
      document.getElementById('launch').click(); markT = null; render();
      if (n === 118) { padT0 -= 20; S.throttle = 1; stage(S); for (let k = 0; k < 4000 && (S.mkLiftT == null || simT - S.mkLiftT < 1.0); k++) { advPhys(S); marksTick() } }
    }
    const v = { 116: [-0.9, 0.2, 75], 117: [-0.5, 0.15, 45], 118: [-0.5, 0.12, 45], 119: [0.6, 0.85, 35] }[n]; [cam.yaw, cam.pitch, cam.dist] = v;
    render(); await settle(); bare(); return { 116: 'Steppe complex', 117: 'Steppe service', 118: 'Steppe lift-off', 119: 'Steppe table' }[n];
  }
  // 145–151 (Q231): the other four schools' pads, from the editor unless noted. 145 Arsenal, 146 Coastal, 147 Mountain's
  // rail launcher (the Orbiter: small and uncrewed), 148 Mountain's shelter, open, round a small crewed rocket (its crew
  // arm), 149 Isle; 150 Mountain's shelter closed at a flight's start; 151 Arsenal 1 s after lift-off (the mast falling back)
  if (n >= 145 && n <= 151) {
    toBuilder();
    SCHOOL_FORCE = { 145: 2, 146: 3, 147: 4, 148: 4, 149: 5, 150: 4, 151: 2 }[n];
    stackDef = n === 148 || n === 150 ? ['les', 'chute', 'crew', 'shield', 'dec', 't4', 'kestrel'] : JSON.parse(JSON.stringify(PRESETS.Orbiter));
    editorChanged(); HOOK.edStill = true; HOOK.rebuild(); cam.edY = 0; padKey = '';
    if (n === 150 || n === 151) {
      document.getElementById('launch').click(); markT = null; render();
      if (n === 151) { padT0 -= 20; S.throttle = 1; stage(S); for (let k = 0; k < 4000 && (S.mkLiftT == null || simT - S.mkLiftT < 1.0); k++) { advPhys(S); marksTick() } }
    }
    const v = { 145: [-0.9, 0.2, 80], 146: [-0.9, 0.2, 90], 147: [-0.6, 0.12, 40], 148: [-0.6, 0.15, 40], 149: [-0.9, 0.25, 70], 150: [-0.6, 0.15, 40], 151: [-0.5, 0.12, 45] }[n];
    [cam.yaw, cam.pitch, cam.dist] = v;
    render(); await settle(); bare();
    return { 145: 'Arsenal pad', 146: 'Coastal pad', 147: 'Mountain rail', 148: 'Mountain shelter', 149: 'Isle pad', 150: 'Mountain shelter closed', 151: 'Arsenal lift-off' }[n];
  }
  // 120–122 (Q195): the crew, stylised human in the default suit, on the access arm at the hatch in the Assembly. 120 the
  // Crewed Lunar's top from the tower side; 121 a small crewed rocket, the two of them on the arm; 122 their faces, from the south (the camera circles the rocket, so this is as close as it gets)
  // helmet. [design, camera height (m above the arm), yaw, pitch, dist]
  const crewV = { 120: ['Crewed Lunar', 0, 0.55, 0.08, 16], 121: [['les', 'chute', 'crew', 'shield', 'dec', 't4', 'kestrel'], 0.9, 0.75, 0.05, 6.5],
    122: [['les', 'chute', 'crew', 'shield', 'dec', 't4', 'kestrel'], 1.3, 0.2, 0.06, 4.5] };
  // 127–144 (Q229): the suits, school s and generation g at n = 127 + 3·s + g, as view 121 (Steppe's pad has no crew arm
  // yet, so 130–132 show none)
  if (n >= 127 && n <= 144) { SCHOOL_FORCE = (n - 127) / 3 | 0; CREW_GEN_FORCE = (n - 127) % 3; HOOK.rebuild(); }
  else if (typeof CREW_GEN_FORCE !== 'undefined') CREW_GEN_FORCE = null;
  const cv = crewV[n] || (n >= 127 && n <= 144 ? crewV[121] : null);
  if (cv) {
    const [design, dy, yaw, pitch, dist] = cv;
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(typeof design === 'string' ? PRESETS[design] : design)); editorChanged(); HOOK.edStill = true; padKey = ''; render();
    if (!RIG.crew) return 'no crew arm';
    cam.edY = RIG.crew.h - (typeof LIFT === 'number' ? LIFT : 3) + dy - S.cm[1]; [cam.yaw, cam.pitch, cam.dist] = [yaw, pitch, dist];   // (the ship's own point already stands LIFT up)
    render(); await settle(); bare(); return { 120: 'crew arm', 121: 'crew', 122: 'helmet' }[n] || `suits: school ${SCHOOL_FORCE}, generation ${CREW_GEN_FORCE}`;
  }
  // 103–104: a spent stage re-entering beside the capsule. A capsule on a tank comes in from orbit (as view 40), drops the
  // tank at 85 km and both fall to alt km; frozen. [alt, yaw, pitch, dist]
  const sp = { 103: [82.5, 0.12, 0, 14], 104: [80, 0.15, 0, 25] };   // yaw: offset from the capsule→stage line
  if (sp[n]) {
    const [alt, yaw, pitch, dist] = sp[n];
    stackDef = ['chute', 'bio', 'shield', 'dec', 't2']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true;
    const r = TELLUS.R + 95000, dir = norm([0.9, 0.3, 0.3]), v0 = norm(cross([0, 1, 0], dir)), vc = Math.sqrt(TELLUS.mu / r);
    S.r = mul(dir, r); S.v = add(mul(v0, vc * 1.01), mul(dir, -vc * 0.035)); S.throttle = 0; S.sasMode = 'retro';
    const Y0 = mul(norm(S.v), -1), X0 = norm(cross(Y0, dir)); S.q = qFromBasis(X0, Y0, cross(X0, Y0)); S.w = [0, 0, 0];
    let staged = false; const t0 = simT;
    while (S.alive && len(S.r) - TELLUS.R > alt * 1000 && simT - t0 < 900) { advPhys(S); if (!staged && len(S.r) - TELLUS.R < 85000) { stage(S); staged = true } if (staged) { debrisHeat(); marksTick() } }
    { const d = debris[debris.length - 1]; if (d) { const f = localFrame(S.r), D = norm(sub(S.r, d.r)), Dv = norm(add(D, mul(f.up, 0.25)));   // the camera beyond the capsule, looking back at the stage
        cam.pitch = Math.asin(clamp(dot(Dv, f.up), -1, 1)); cam.yaw = Math.atan2(dot(Dv, f.e), -dot(Dv, f.n)) + yaw } }
    cam.dist = dist; render(); window.simulate = () => {}; await settle(); bare();
    const d = debris[debris.length - 1], g = d && DEBH.get(d);
    return 'stage re-entry: capsule ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km q ' + (S.qHeat / 1e3).toFixed(0) + ' kW/m2; stage ' + (d ? ((len(d.r) - TELLUS.R) / 1000).toFixed(1) + ' km, ' + len(sub(d.r, S.r)).toFixed(0) + ' m away, q ' + (g ? g.q / 1e3 : 0).toFixed(0) + ' kW/m2' : 'none');
  }
  // 152–158 (BEAUTY Q312): the moments the beauty pass targets, beside the older views that already cover them
  if (n === 152) { // the Assembly: the Orbiter as a model on the drafting table (v1.115, v1.132)
    toBuilder();
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); cam.edY = 0;
    cam.yaw = 0.25; cam.pitch = 0.28; cam.dist = 34; render(); await settle(); bare(); return 'desk';
  }
  if (n === 154) { // max-q: the Lunar climbing through its peak dynamic pressure, from the side
    stackDef = JSON.parse(JSON.stringify(PRESETS.Lunar)); editorChanged(); document.getElementById('launch').click();
    S.throttle = 1; stage(S); let qm = 0;
    while (S.alive && simT < 300) { INP.pitch = (simT >= 8 && simT < 8.8) ? 1 : 0; if (simT > 9.8) S.sasMode = 'pro'; advPhys(S); if (typeof emitSmoke === 'function') emitSmoke(DT);
      qm = Math.max(qm, S.qdyn); if (len(S.r) - TELLUS.R > 4000 && S.qdyn < qm * 0.995) break }
    INP.pitch = 0; for (const e of activeEngines(S)) { const sp = SPOOL.get(e); if (sp) { sp.ig = -1e9; sp.k = S.throttle } }
    cam.yaw = 1.75; cam.pitch = 0.05; cam.dist = 60; window.simulate = () => {}; render(); await settle(); bare();
    return 'max-q ' + (qm / 1e3).toFixed(1) + ' kPa at ' + ((len(S.r) - TELLUS.R) / 1000).toFixed(1) + ' km, Mach ' + S.mach.toFixed(2);
  }
  // 156–158: in orbit. The Orbiter's upper stage in a circular orbit of alt km about a body, at a place chosen against
  // the sun; the camera set in the ship's local frame by a direction D (from the ship to the camera)
  if (n >= 156 && n <= 158) {
    const body = n === 158 ? SELENE : TELLUS, alt = { 156: 200, 157: 4000, 158: 100 }[n] * 1000;
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    S.landed = false; stage(S); stage(S); S.throttle = 0; S.mkLift = true;
    const sn = norm(SUN), w = norm(cross(sn, [0, 0, 1]));
    // 156: just inside the night side, the sun about to rise over the limb ahead; 157 and 158: over the day side, a little off the sub-solar point
    const dir = n === 156 ? norm(add(mul(sn, -0.08), w)) : norm(add(mul(sn, 0.8), mul(w, 0.6)));
    if (body !== TELLUS) S.body = body;
    const r = body.R + alt; S.r = mul(dir, r); const vdir = n === 156 ? sn : norm(cross([0, 0, 1], dir)); S.v = mul(norm(sub(vdir, mul(dir, dot(vdir, dir)))), Math.sqrt(body.mu / r));
    const Y = norm(S.v), X = norm(cross(Y, dir)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0]; window.simulate = () => {};
    const f = localFrame(S.r), D = n === 156 ? norm(add(mul(norm(sub(sn, mul(dir, dot(sn, dir)))), -1), mul(f.up, 0.12)))   // behind the ship, looking along the horizon at the sunrise
      : norm(add(f.up, mul(f.n, 0.35)));   // above and behind, looking down past the ship at the body
    cam.pitch = Math.asin(clamp(dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(dot(D, f.e), -dot(D, f.n)); cam.dist = n === 156 ? 22 : n === 157 ? 40 : 30;
    render(); await settle(); bare();
    return { 156: 'orbit sunrise', 157: 'Tellus from 4,000 km', 158: 'Selene from 100 km' }[n] + ', sun ' + (Math.asin(clamp(dot(dir, sn), -1, 1)) * 57.3).toFixed(0) + '° from the horizon below';
  }
  if (n === 3) { // Orbiter upper stage in a 200 km orbit over the day side, planet filling the lower half
    stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click();
    S.landed = false; stage(S); stage(S); const r = TELLUS.R + 200000, dir = norm([0.85, 0.2, 0.45]);
    S.r = mul(dir, r); S.v = mul(norm(cross([0, 1, 0], dir)), Math.sqrt(TELLUS.mu / r)); S.throttle = 0;
    const Y = norm(S.v), X = norm(cross(Y, dir)); S.q = qFromBasis(X, Y, cross(X, Y)); S.w = [0, 0, 0];
    cam.yaw = 2.4; cam.pitch = 0.32; cam.dist = 16; render(); await settle(); bare(); return 'orbit';
  }
  // 159–161 (effects beat, 2026-10-13): 159 view 46's shield-first entry seen from upstream, the shield's glowing face
  // (Q318); 160 the terminator 800 km up, looking down along the day/night line (Q352's bands); 161 a mountain range from
  // 1,000 km, the ship over Tellus's highest ground on a 0.02 rad search (Q351)
  if (n === 159) { const r = await refView(46); cam.yaw = 1.55; cam.pitch = 0.05; cam.dist = 7; render(); await settle(); bare(); return r + ', from upstream'; }
  if (n === 160 || n === 161) {
    await refView(157); let u;
    if (n === 160) u = norm(add(cross(SUN, [0, 1, 0]), mul(SUN, 0.15)));
    else { let bh = -1e9; for (let la = -1.2; la <= 1.2; la += .02) for (let lo = -3.14; lo < 3.14; lo += .02) { const c = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)], h = terrainH(c); if (h > bh) { bh = h; u = c } } }
    S.r = mul(u, TELLUS.R + (n === 160 ? 8e5 : 1e6)); S.v = mul(norm(cross(u, [0, 1, 0])), Math.sqrt(TELLUS.mu / len(S.r)));
    cam.dist = n === 160 ? 30 : 25; cam.pitch = n === 160 ? 1.1 : 1.35; cam.yaw = n === 160 ? 1.6 : 0.6; render(); await settle(); bare();
    return n === 160 ? 'the terminator from 800 km' : 'the highest range from 1,000 km (' + terrainH(u).toFixed(0) + ' m)';
  }
  // 162 (sky & bodies beat, QUEUE Q387): the sunglint. The ship 400 km over open sea with the sun ~40° up (a 0.02 rad search
  // for sea ≥ 1 km deep and the clearest sky), the camera behind and above, looking down toward the sun, where the sea mirrors it
  if (n === 162) {
    await refView(157); const sn = norm(SUN), tq = norm(cross(sn, [0, 1, 0])), bq = cross(sn, tq); let u, best = 1e9;
    for (let a = 0; a < 6.283; a += .02) { const c = norm(add(mul(sn, Math.sin(40 / 57.3)), mul(add(mul(tq, Math.cos(a)), mul(bq, Math.sin(a))), Math.cos(40 / 57.3))));
      if (terrainH(c) > -1000) continue; const cl = cloudAt(c, simT) + (Math.abs(c[1]) > .7 ? 1 : 0); if (cl < best) { best = cl; u = c } }
    S.r = mul(u, TELLUS.R + 4e5); S.v = mul(norm(cross(u, [0, 1, 0])), Math.sqrt(TELLUS.mu / len(S.r)));
    const f = localFrame(S.r), sh = norm(sub(sn, mul(f.up, dot(sn, f.up)))), D = norm(add(mul(f.up, 0.6), mul(sh, -0.8)));
    cam.pitch = Math.asin(clamp(dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(dot(D, f.e), -dot(D, f.n)); cam.dist = 40; render(); await settle(); bare();
    return 'the sunglint from 400 km, sun ' + (Math.asin(clamp(dot(u, sn), -1, 1)) * 57.3).toFixed(0) + '° up, cover here ' + cloudAt(u, simT).toFixed(2);
  }
  // 163 (sky & bodies beat, QUEUE Q322): the night limb. The ship 400 km over the middle of the night side, the camera
  // behind it looking down at the horizon: the airglow's green line over the dark limb, the cities below
  if (n === 163) {
    await refView(157); const sn = norm(SUN), u = norm(add(mul(sn, -1), mul(norm(cross(sn, [0, 1, 0])), 0.25)));
    S.r = mul(u, TELLUS.R + 4e5); S.v = mul(norm(cross(u, [0, 1, 0])), Math.sqrt(TELLUS.mu / len(S.r)));
    const f = localFrame(S.r), D = norm(add(mul(f.n, 0.8), mul(f.up, 0.6)));   // the horizon lies ~40° below level from 400 km
    cam.pitch = Math.asin(clamp(dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(dot(D, f.e), -dot(D, f.n)); cam.dist = 30; render(); await settle(); bare();
    return 'the night limb from 400 km';
  }
  // 164–168 (sky & bodies beat, QUEUE Q322 slice 2): Selene in its own pass. A small craft (the camera far behind it, so
  // it's a speck) looking at Selene: 164 from 1,000 km over the terminator; 165 from 200 km over Tellus's night side, a
  // gibbous Selene ~13 px across (Q250's aliasing); 166 100 km over the night side at new moon, lit by a full Tellus
  // (earthshine); 167 nearly full, setting through the air 15 km over Tellus's limb from 200 km; 168 full, from 1.5 km
  // over the ground at night under a partial deck (the clouds in front of it). The label gives Selene's centre in pixels
  // 169–170 (sky & bodies beat, QUEUE Q374): 169 the planets: 300 km over the night side, looking at the brightest
  // planet (the label lists every planet's magnitude and br); 170 Selene under a pixel, from 600,000 km on its sunward
  // side (a point with the whole disc's light, not a flicker)
  // 171 (sky & bodies beat, QUEUE Q395): the pad at dusk, the sun ~6° below the horizon, looking along the horizon away
  // from the sunset, the camera low: the first bright stars, none of the faint
  // 175–177 (sky & bodies beat, QUEUE Q401): farmland from the air at noon-ish. 175 6 km up, 25 km from the largest city
  // in farmable climate, looking toward it 25° down; 176 the same from 35 km; 177 the home pad's surroundings from 3 km, 8 km out
  if (n >= 175 && n <= 177) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0];
    const th = bodyTheta(TELLUS, simT), toW = u => rotY(u, th);
    let tgtPF, name; if (n === 177) { tgtPF = SITES[0].u; name = SITES[0].name || 'the pad' } else { const ok = c => { const B = biomeAt(c.u); return B.h > 30 && B.h < 800 && B.T > 9 && B.T < 22 && B.wet > .38 && B.wet < .65 }, c = (CITIES.filter(ok).sort((a, b) => b.pop - a.pop)[0]) || CITIES[0]; tgtPF = c.u; name = c.name }
    // turn the planet so the target has the sun ~50° up (noon-ish light), by moving simT
    const want = norm(add(SUN, [0, 0, 0])); let bt = simT, be = 9; for (let k = 0; k < 2880; k++) { const tt = simT + k * 10, u = rotY(tgtPF, bodyTheta(TELLUS, tt)), e = Math.abs(dot(u, want) - 0.77); if (e < be) { be = e; bt = tt } } simT = bt;
    const tu = toW(tgtPF), th2 = bodyTheta(TELLUS, simT), tw = rotY(tgtPF, th2), alt = { 175: 6e3, 176: 35e3, 177: 3e3 }[n], off = { 175: 25e3, 176: 60e3, 177: 8e3 }[n];
    const side = norm(cross(tw, [0, 1, 0])), u = norm(add(tw, mul(side, off / TELLUS.R))), P = mul(u, TELLUS.R + Math.max(0, terrainH(rotY(u, -th2))) + alt);
    S.r = P; S.v = mul(norm(cross([0, 1, 0], u)), 0.0001); const f = localFrame(S.r);
    const hz = norm(sub(tw, mul(f.up, dot(tw, f.up)))), a = n === 176 ? 0.6 : n === 177 ? 0.36 : 0.44, L = norm(sub(mul(hz, Math.cos(a)), mul(f.up, Math.sin(a))));
    cam.pitch = Math.asin(clamp(-dot(L, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(L, f.e), dot(L, f.n)); cam.dist = 40;
    // clear weather over the target and halfway to it (the first 5-minute weather offset with both under 5 % cover)
    const mid = norm(add(tgtPF, rotY(u, -th2))); CLOUD_DT = 0; wxAt = tNow();
    for (let k = 1; k < 6000; k++) { const T = tNow() + k * 300; if (cloudAt(tgtPF, T) < 0.05 && cloudAt(mid, T) < 0.05) { CLOUD_DT = k * 300; wxAt = T; break } }
    render(); await settle(); bare();
    return `${name} from ${(alt / 1e3).toFixed(0)} km up, ${(off / 1e3).toFixed(0)} km out`;
  }
  // 300–311 (parts & pad, QUEUE Q394, PLAYTEST #91): a city from the air. The largest city in green country, from 2 km up 7 km out
  // (300), 12 km up 17 km out (301) and 40 km up 22 km out (302) at the 1960 era, the sun ~50° up; 303–305 the same at
  // the 2010 era; 306 and 307 are 303 and 304 at night; 308 the largest city of the other layout as 303; 309 the home
  // pad's support town from 1.5 km up 5 km out (1985); 310 the largest city from 30 km up 110 km out (the far cut);
  // 311 as 303 at a low sun (~8° up). The camera stands 1.5–4 km behind the craft, so the craft is under a pixel.
  // 312 (Q650): the home pad's support town as a climb sees it, from 600 m over the pad, at the program's own date
  if (n >= 300 && n <= 312) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0];
    const mild = c => { const B = biomeAt(c.u); return B.h > 30 && B.h < 800 && B.T > 9 && B.T < 22 && B.wet > .38 && B.wet < .65 };   // green country, as 175: the largest city of all stands in a desert
    const all = CITIES.filter(c => !c.town).sort((a, b) => b.pop - a.pop), big = [...all.filter(mild), ...all.filter(c => !mild(c))], lay0 = cityLay(big[0]);
    const c = n === 308 ? big.find(x => cityLay(x) !== lay0) || big[1] : n === 309 || n === 312 ? CITIES.find(x => x.town === SITES[0].id) || big[0] : big[0], tgtPF = c.u;
    const V = { 300: [2e3, 7e3], 301: [12e3, 17e3], 302: [40e3, 22e3], 309: [1.5e3, 5e3], 310: [30e3, 110e3] }[n > 302 && n < 306 ? n - 3 : n] || [2e3, 7e3];
    const alt = n === 312 ? 600 : n === 307 ? 12e3 : V[0], off = n === 312 ? Math.acos(clamp(dot(c.u, SITES[0].u), -1, 1)) * TELLUS.R : n === 307 ? 17e3 : V[1];
    CITY_ERA = n === 312 ? null : n < 303 ? 0 : n === 309 ? 1 : 2;
    const sunCos = n === 306 || n === 307 ? -0.5 : n === 311 ? 0.14 : 0.77;
    let bt = simT, be = 9; for (let k = 0; k < 2880; k++) { const tt = simT + k * 10, u = rotY(tgtPF, bodyTheta(TELLUS, tt)), e = Math.abs(dot(u, SUN) - sunCos); if (e < be) { be = e; bt = tt } } simT = bt;
    const th2 = bodyTheta(TELLUS, simT), tw = rotY(tgtPF, th2), side = norm(cross(tw, [0, 1, 0])), u = n === 312 ? rotY(SITES[0].u, th2) : norm(add(tw, mul(side, off / TELLUS.R)));
    const P = mul(u, TELLUS.R + Math.max(0, terrainH(rotY(u, -th2))) + alt), aim = sub(mul(tw, TELLUS.R + Math.max(0, terrainH(tgtPF)) + (alt < 5e3 ? 60 : 0)), P), L = norm(aim);
    const back = Math.min(4000, 0.5 * len(aim)); S.r = madd(P, L, back); S.v = mul(norm(cross([0, 1, 0], u)), 0.0001); const f = localFrame(S.r);
    cam.pitch = Math.asin(clamp(-dot(L, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(L, f.e), dot(L, f.n)); cam.dist = back;
    CLOUD_DT = 0; wxAt = tNow(); const mid = norm(add(tgtPF, rotY(u, -th2)));
    for (let k = 1; k < 6000; k++) { const T = tNow() + k * 300; if (cloudAt(tgtPF, T) < 0.05 && cloudAt(mid, T) < 0.05) { CLOUD_DT = k * 300; wxAt = T; break } }
    render(); await settle(); bare();
    const I = CITY_FX ? cityInst(c) : null;
    return `${c.name} (${(c.pop / 1e3).toFixed(0)}k, ${I ? I.lay + ', era ' + I.era + ', ' + I.n + ' boxes' : 'old boxes'}) from ${(alt / 1e3).toFixed(1)} km up, ${(off / 1e3).toFixed(0)} km out`;
  }
  if (n === 171) {
    toBuilder(); stackDef = JSON.parse(JSON.stringify(PRESETS.Orbiter)); editorChanged(); document.getElementById('launch').click(); markT = null;
    const t0 = simT; for (let k = 1; k < 4000; k++) { const tt = t0 + k * 20, site = norm(sub(fromPF(TELLUS, padPF(), tt), bodyPos(TELLUS, tt))), e = dot(site, SUN);
      if (e < -0.1 && e > -0.11) { simT = tt; break } }
    syncLanded(S); markT = null; padShip = null;
    const f = localFrame(shipWorld()), sh = norm(sub(SUN, mul(f.up, dot(SUN, f.up))));   // the camera on the sunset side, looking away from it
    cam.yaw = Math.atan2(dot(sh, f.e), -dot(sh, f.n)); cam.pitch = 0.05; cam.dist = 60; render(); await settle(); bare();
    return 'the pad at dusk, sun ' + (Math.asin(clamp(dot(norm(sub(fromPF(TELLUS, padPF(), simT), bodyPos(TELLUS, simT))), SUN), -1, 1)) * 57.3).toFixed(1) + '°';
  }
  if (n === 169 || n === 170) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0]; const sn = norm(SUN);
    let mD, P, txt;
    if (n === 169) {
      const ps = planetSky(tNow()).sort((a, b) => b.br - a.br); mD = ps[0].u;
      const up = norm(sub(mul(sn, -1), mul(mD, dot(mul(sn, -1), mD) * 0.6))); P = mul(up, TELLUS.R + 3e5);
      txt = 'the planets: ' + ps.map(x => `${x.name} m ${x.m.toFixed(1)} br ${x.br.toFixed(2)}`).join(', ');
    } else {
      const m = moonPos(simT); P = add(m, mul(norm(add(sn, [0, 0.3, 0])), 6e8)); mD = norm(sub(m, P));
      txt = `Selene from ${(len(sub(m, P)) / 1e3).toFixed(0)} km`;
    }
    S.r = P; S.v = mul(norm(cross([0, 1, 0], norm(P))), Math.sqrt(TELLUS.mu / len(P)));
    const up = norm(P), side = norm(cross(mD, up)), D = norm(add(mD, mul(side, 0.08)));
    const f = localFrame(S.r); cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = 250;
    render(); await settle(); bare();
    const v = HOOK.view, z = dot(mD, v.Fw), px = [v.W / 2 * (1 + dot(mD, v.R) / (z * v.tanX)), v.H / 2 * (1 - dot(mD, v.U) / (z * v.tanY))];
    return txt + `; target at ${px[0].toFixed(0)},${px[1].toFixed(0)} px`;
  }
  // 186–192 (world, QUEUE Q91, GROUND.md G3): Selene's relief, the march's timing and look views. 186 a lander 2 m over a
  // mare flat, the sun 30° up; 187 a big crater's rim from 2 km up at a 5° sun, looking across it; 188 a rover's eye (2 m)
  // in the highlands, the sun 20° up; 189 1 km over the highlands; 190 20 km; 191 low orbit (30 km); 192 Selene from 200 km
  // over Tellus. Each spot is the first on the ring of its sun elevation that passes its test (found the same every run)
  // 193–195 (world, QUEUE Q91, GROUND.md G4): Selene's cast shadows. 193 a rover's eye (2 m) in the highlands, the sun 4°
  // up, looking across the sun's line; 194 3 km over the highlands, the sun 3° up, 25° down across it; 195 from 100 km
  // over a spot with the sun 4° up, looking 27° down across the sun's line (the terminator to the right)
  if (n >= 193 && n <= 195) {
    stackDef = n === 193 ? ['pod', 't1', 'wren'] : ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; if (n !== 193) stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0]; const sn = norm(SUN), P = u => toPF(SELENE, u, simT);
    const ring = (el, ok) => { const e = el / 57.2958, w0 = norm(cross(sn, [0, 1, 0])), w1 = cross(sn, w0);
      for (let a = 0; a < 6.283; a += .002) { const u = norm(add(mul(sn, Math.sin(e)), mul(add(mul(w0, Math.cos(a)), mul(w1, Math.sin(a))), Math.cos(e)))); if (ok(P(u))) return u } return null };
    const look = (D, dist) => { const f = localFrame(S.r); cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = dist };
    const put = (u, h) => { S.body = SELENE; S.r = mul(u, groundR(SELENE, P(u)) - S.yBot + h); const X = norm(cross(u, [0, 0, 1])); S.q = qFromBasis(X, u, cross(X, u)); S.v = surfVel(SELENE, S.r) };
    const [el, h, dn, txt] = { 193: [4, 2, .01, "a rover's eye at a 4° sun"], 194: [3, 3e3, .42, '3 km up at a 3° sun'], 195: [4, 1e5, .5, 'the terminator from 100 km'] }[n];
    const u = ring(el, pf => selMare(pf) < .02 && (n !== 193 || terrainSlope(SELENE, norm(pf)) < .1)); put(u, h); const f = localFrame(S.r), w = norm(cross(sn, f.up));
    look(norm(add(w, mul(f.up, -dn))), n === 193 ? 3 : 40);
    render(); await settle(); bare();
    const sunEl = Math.asin(clamp(dot(norm(S.r), sn), -1, 1)) * 57.3;
    return `${txt}: sun ${sunEl.toFixed(1)}° up, ${(len(S.r) - groundR(SELENE, P(S.r)) + S.yBot).toFixed(0)} m over the ground`;
  }
  if (n >= 186 && n <= 192) {
    const lander = n === 186 || n === 188;
    stackDef = lander ? ['pod', 't1', 'wren'] : ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; if (!lander) stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0]; const sn = norm(SUN), P = u => toPF(SELENE, u, simT);
    const ring = (el, ok) => { const e = el / 57.2958, w0 = norm(cross(sn, [0, 1, 0])), w1 = cross(sn, w0);
      for (let a = 0; a < 6.283; a += .002) { const u = norm(add(mul(sn, Math.sin(e)), mul(add(mul(w0, Math.cos(a)), mul(w1, Math.sin(a))), Math.cos(e)))); if (ok(P(u))) return u } return null };
    const flatAround = (pf, m, lim) => { const u = norm(pf), e = norm(cross([0, 1, 0], u)), q = cross(u, e), k = m / SELENE.R;
      return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => terrainSlope(SELENE, norm(add(u, add(mul(e, a * k), mul(q, b * k))))) < lim) };
    const look = (D, dist) => { const f = localFrame(S.r); cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = dist };
    const put = (u, h) => { S.body = SELENE; S.r = mul(u, groundR(SELENE, P(u)) - S.yBot + h); const X = norm(cross(u, [0, 0, 1])); S.q = qFromBasis(X, u, cross(X, u)); S.v = surfVel(SELENE, S.r) };
    let txt;
    if (n === 186) { const u = ring(30, pf => selMare(pf) > .9 && flatAround(pf, 40, .03)); put(u, 2); cam.yaw = 0.6; cam.pitch = 0.12; cam.dist = 14; txt = 'a lander 2 m over a mare flat' }
    else if (n === 188) { const u = ring(20, pf => selMare(pf) < .02 && flatAround(pf, 15, .1)); put(u, 2); const f = localFrame(S.r), w = norm(cross(sn, f.up)); look(norm(add(w, mul(f.up, -0.02))), 3); txt = "a rover's eye in the highlands" }
    else if (n === 187) {   // a big crater whose centre has the sun 3–7° up; the camera 2 km over its rim on the side away from the sun's azimuth... across
      const cr = selCraters().filter(c => c.D > 40e3).map(c => ({ c, el: Math.asin(clamp(dot(fromPF(SELENE, c.c, simT), sn), -1, 1)) * 57.3 })).sort((a, b) => Math.abs(a.el - 5) - Math.abs(b.el - 5))[0].c;
      const cu = fromPF(SELENE, cr.c, simT), w = norm(cross(sn, cu)), u = norm(add(cu, mul(w, cr.D / 2 / SELENE.R))); put(u, 2000);
      look(norm(sub(mul(cu, groundR(SELENE, cr.c)), S.r)), 30); txt = `the rim of a ${(cr.D / 1e3).toFixed(0)} km crater from 2 km`
    }
    else if (n <= 191) { const alt = { 189: 1e3, 190: 2e4, 191: 3e4 }[n], u = ring(25, pf => selMare(pf) < .02); put(u, alt); const f = localFrame(S.r), w = norm(cross(sn, f.up));
      look(norm(add(w, mul(f.up, -(n === 189 ? 0.3 : 0.5)))), 40); txt = `${(alt / 1e3).toFixed(0)} km over the highlands` }
    else { const m = norm(moonPos(simT)), at = mul(m, TELLUS.R + 2e5); S.body = TELLUS; S.r = at; S.v = mul(norm(cross([0, 1, 0], at)), Math.sqrt(TELLUS.mu / len(at)));
      const X = norm(cross(m, [0, 0, 1])); S.q = qFromBasis(X, m, cross(X, m)); look(norm(sub(moonPos(simT), S.r)), 30); txt = 'Selene from 200 km over Tellus' }
    render(); await settle(); bare();
    const sunEl = Math.asin(clamp(dot(norm(S.r), sn), -1, 1)) * 57.3;
    return `${txt}: sun ${sunEl.toFixed(0)}° up${S.body === SELENE ? `, ${(len(S.r) - groundR(SELENE, P(S.r)) + S.yBot).toFixed(0)} m over the ground` : ''}`;
  }
  // 184–185 (world, QUEUE Q494, PLAYTEST #129): Selene's craters at a low sun, where their shapes show. 184 from 150 km,
  // the sun 8° up, looking 50° down across the sun's line (the shadows sideways); 185 from 40 km, the sun 15° up, 25° down
  if (n === 184 || n === 185) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0];
    const [alt, el, dn] = n === 184 ? [1.5e5, 8, 50] : [4e4, 15, 25], sn = norm(SUN), w0 = norm(cross(sn, [0, 1, 0])), e = el / 57.2958, a = dn / 57.2958;
    const u = norm(add(mul(sn, Math.sin(e)), mul(norm(cross(w0, sn)), Math.cos(e)))), w = norm(cross(sn, u));
    S.body = SELENE; S.r = mul(u, SELENE.R + alt); S.v = surfVel(SELENE, S.r);
    const D = norm(sub(mul(w, Math.cos(a)), mul(u, Math.sin(a)))), f = localFrame(S.r);
    cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = 250;
    render(); await settle(); bare();
    return `Selene's craters from ${(alt / 1e3).toFixed(0)} km, sun ${(Math.asin(dot(u, sn)) * 57.3).toFixed(0)}° up, ${dn}° down`;
  }
  if (n >= 164 && n <= 168) {
    stackDef = ['pod', 't2', 'petrel']; editorChanged(); document.getElementById('launch').click(); S.landed = false; S.mkLift = true; stage(S);
    window.simulate = () => {}; S.throttle = 0; S.w = [0, 0, 0]; const sn = norm(SUN);
    // the program time when Selene stands at an elongation from the sun (cosine c), searched over one orbit
    const phase = c => { let bt = 0, be = 9; for (let tt = 0; tt < 2 * Math.PI / SELENE.n; tt += 600) { const e = Math.abs(dot(norm(moonPos(tt)), sn) - c); if (e < be) { be = e; bt = tt } } simT = bt };
    let D, body = TELLUS, P, mD;
    if (n === 164) { body = SELENE; const u = norm(cross(sn, [0, 1, 0])); P = mul(u, SELENE.R + 1e6); mD = mul(u, -1) }
    else if (n === 166) { phase(1); body = SELENE; const u = norm(mul(moonPos(simT), -1)); P = mul(u, SELENE.R + 1e5); mD = mul(u, -1) }
    else {
      phase(n === 165 ? -0.5 : n === 167 ? -0.95 : -1); const m = norm(moonPos(simT));
      if (n === 165) P = mul(norm(sub(m, sn)), TELLUS.R + 2e5);
      else if (n === 167) {   // the ray to Selene grazes the air 15 km up: bisect the angle from Selene's direction
        const b = norm(cross(m, [0, 1, 0])), at = th => mul(add(mul(m, Math.cos(th)), mul(b, Math.sin(th))), TELLUS.R + 2e5);
        const ca = th => { const p = at(th), d = norm(sub(moonPos(simT), p)), t = -dot(p, d); return t < 0 ? len(p) : len(madd(p, d, t)) };
        let lo = Math.PI / 2, hi = Math.PI * 0.75; for (let k = 0; k < 60; k++) { const md = (lo + hi) / 2; if (ca(md) > TELLUS.R + 15e3) lo = md; else hi = md }
        P = at(lo) }
      else { let u = m, best = 9; for (let a = 0; a < 6.283; a += .05) { const c = norm(add(m, mul(add(mul(norm(cross(m, [0, 1, 0])), Math.cos(a)), mul(norm(cross(m, cross(m, [0, 1, 0]))), Math.sin(a))), 0.5)));
          const e = Math.abs(cloudAt(toPF(TELLUS, c, simT), simT) - 0.45); if (e < best) { best = e; u = c } }
        P = mul(u, TELLUS.R + Math.max(0, terrainH(toPF(TELLUS, u, simT))) + 1500) }
      mD = norm(sub(moonPos(simT), P)) }
    S.body = body; S.r = P; const up = norm(P), side = norm(cross(mD, up));
    S.v = body === SELENE ? surfVel(SELENE, S.r) : mul(norm(cross([0, 1, 0], up)), n === 168 ? 0 : Math.sqrt(TELLUS.mu / len(P)));
    D = norm(add(mD, mul(side, n === 164 || n === 166 ? 0.25 : 0.08)));   // Selene a little off the craft in the middle
    const f = localFrame(S.r); cam.pitch = Math.asin(clamp(-dot(D, f.up), -1, 1)); cam.yaw = Math.atan2(-dot(D, f.e), dot(D, f.n)); cam.dist = 250;
    render(); await settle(); bare();
    const v = HOOK.view, mc = sub(add(bodyPos(SELENE, simT), [0, 0, 0]), v.camW), z = dot(mc, v.Fw), px = [v.W / 2 * (1 + dot(mc, v.R) / (z * v.tanX)), v.H / 2 * (1 - dot(mc, v.U) / (z * v.tanY))];
    const el = Math.acos(clamp(dot(norm(moonPos(simT)), sn), -1, 1)) * 57.3;
    return { 164: 'Selene from 1,000 km', 165: 'Selene from low orbit', 166: 'Selene\'s night side by Tellus-light', 167: 'Selene setting through the limb', 168: 'Selene from under the clouds' }[n]
      + `, elongation ${el.toFixed(0)}°, centre ${px[0].toFixed(0)},${px[1].toFixed(0)} px, ${(2 * SELENE.R / len(mc) / (2 * v.tanY) * v.H).toFixed(0)} px across`;
  }
};
