// study_contact.mjs — where an uncrewed first orbit loses its link home against where its burns fall (space, QUEUE Q581;
// plan Q574, notes/space.md § "Plan: contact limits uncrewed flight"; kept from review/2026-11-11/q574/fly.mjs, which
// flew Dunnzar Cape due east only). For any launch site and heading: the first-hour presets flown to a 110 km orbit by
// the tests' handAscent (vertical to 200 m, flat by 38 km, cut at a 110 km apoapsis, circularised there), the link read
// from the game's own `linkOf` every 0.5 s, and the pad's horizon along the heading. So the range ship's distance and
// the levels can be set from one run per site.
//
//   node study_contact.mjs [preset …]          default: Beeper, Passenger Orbiter, Satellite, TV Satellite
//   SITE=s3 or SITE="Asaro Field"              a launch site by id or name (default: the home pad); SITE=list lists them
//   AZ=3                                       heading, degrees from north (default: the site's own downrange heading)
//   SHIP=700                                   a tracking ship that many km downrange along the heading
//   HELD=1                                     also fly the circularisation as one stored command (held attitude, timed)
//   ONLYASC=1                                  the ascent's events only
// Run from explorations/launchpad. `contactRun` is exported for test space-43.
import { pageSource } from './page.mjs';
const html = pageSource(), src = html.slice(html.indexOf('// ==== SIM BEGIN'), html.indexOf('// ==== SIM END'));
export const mkX = () => { const X = new Function(src + `return {PRESETS,TELLUS,PROG,HOOK,SITES,newShip,stage,advPhys,advRails,localFrame,qFromBasis,elements,timeToNu,dvRemaining,engAcc,
  len,norm,add,sub,mul,dot,cross,kepler,linkOf,stationsAll,gsSees,gsSites,gsCheck,toPF,curSite,plasmaOn,nodeBurnTime,statXfer,CITIES,STAT_R,isLand,alongAz,
  get S(){return S},set S(v){S=v},get t(){return simT},set t(v){simT=v}};`)(); X.HOOK.news = () => {}; X.HOOK.msg = () => {}; X.HOOK.save = () => {}; return X; };
const km = x => (x / 1e3).toFixed(0);
// a site by id or name (case-insensitive prefix); null: the home pad
export function pickSite(X, key) { if (!key) return X.curSite(); const k = String(key).toLowerCase();
  return X.SITES.find(s => s.id.toLowerCase() === k) || X.SITES.find(s => s.name.toLowerCase().startsWith(k)) || null; }
// how far along the heading the site's station still sees a craft at altitude h (km of ground track)
export function horizonKm(X, site, az, h) { const R = X.TELLUS.R, st = { name: 's', u: site.u };
  for (let a = 0; a < 1.6; a += 0.0005) { const u = X.alongAz(site.u, az * Math.PI / 180, a); if (!X.gsSees(st, X.mul(u, R + h))) return a * R / 1e3; } return Infinity; }

// One flight: { s, ev, site, az }. mode 'guided' (the tests' circularisation: steer at the velocity still needed) or 'held'
// (the aim at the burn's start, held inertially, for `dur` s: the stored command). opts: { site, az, ship (km) }
export function contactRun(X, name, opts = {}, mode = 'guided', dur = 0, log = () => {}) {
  const { TELLUS, len, norm, add, sub, mul, dot, cross, elements } = X, ATM = TELLUS.atm, AS = ATM / 7e4, tgt = ATM + 10000, R = TELLUS.R, st = X.PRESETS[name];
  const site = opts.site || X.curSite(); X.PROG.site = site.id;
  const AZ = opts.az ?? (site.downrange && site.downrange.az) ?? 90, ship = opts.ship ? { name: 'ship', u: X.alongAz(site.u, AZ * Math.PI / 180, opts.ship * 1e3 / R) } : null;
  const linkOf = s => { const L = X.linkOf(s); if (!L.ok && L.why === 'no station in view' && ship && X.gsSees(ship, X.toPF(TELLUS, s.r, X.t))) return { ok: true, why: 'ship' }; return L; };
  X.t = 0; const s = X.newShip(st, site); X.S = s; X.advPhys(s); s.sas = false; s.throttle = 1; X.stage(s); let k = 0, phase = 'up';
  const u0 = norm(X.toPF(TELLUS, s.r, X.t)), down = () => Math.acos(Math.max(-1, Math.min(1, dot(norm(X.toPF(TELLUS, s.r, X.t)), u0)))) * R;
  const ev = [], mark = (what, extra = {}) => { const e = { what, t: X.t, down: down(), h: len(s.r) - R, link: linkOf(s).ok, stage: s.evIdx, ...extra }; ev.push(e); log(e); };
  const point = Y => { const f = X.localFrame(s.r), Xa = norm(cross(Y, f.n)); s.q = X.qFromBasis(Xa, Y, cross(Xa, Y)); s.w = [0, 0, 0]; };
  const pitch = d => { const f = X.localFrame(s.r), r = d * Math.PI / 180, A = AZ * Math.PI / 180, hz = norm(add(mul(f.n, Math.cos(A)), mul(f.e, Math.sin(A)))); point(norm(add(mul(hz, Math.cos(r)), mul(f.up, Math.sin(r))))); };
  let link = true, nSamp = 0, hold = null, tStart = 0, tEnd = 0, lastStage = s.evIdx;
  const sample = () => { if (nSamp++ % 25) return; const L = linkOf(s); if (L.ok !== link) { link = L.ok; mark(link ? 'AOS' : 'LOS', { why: L.why }); } };
  while (s.alive && k++ < 400000) { const el = elements(s.r, s.v, TELLUS.mu), h = len(s.r) - R;
    if (phase === 'up') { const f = Math.min(1, Math.max(0, (h - 200 * AS) / (38000 * AS - 200 * AS))); pitch(90 * (1 - Math.pow(f, 0.6))); if (el.ap - R > tgt) { s.throttle = 0; phase = 'coast'; mark('ascent burn ends', { ap: el.ap - R, pe: el.pe - R }); } }
    else if (phase === 'coast') { pitch(0); s.throttle = h < ATM && el.ap - R < tgt - 500 ? 0.3 : 0;
      const dvC = Math.sqrt(TELLUS.mu / el.ap) - Math.sqrt(TELLUS.mu * (2 / el.ap - 1 / el.a)), tb = X.nodeBurnTime(s, dvC), lead = Math.max(25, 0.5 * dvC / Math.max(X.engAcc(s), 0.1));
      if (h > ATM && X.timeToNu(el, Math.PI) < lead) { phase = 'circ'; tStart = X.t; tEnd = tStart + dur;
        if (mode === 'held') { const f = X.localFrame(s.r), hv = norm(sub(s.v, mul(f.up, dot(s.v, f.up)))); hold = norm(sub(mul(hv, Math.sqrt(TELLUS.mu / len(s.r))), s.v)); }
        mark('circ burn starts', { dvC, tb, toAp: X.timeToNu(el, Math.PI), ap: el.ap - R, pe: el.pe - R }); } }
    else if (mode === 'guided') { const f = X.localFrame(s.r), hv = norm(sub(s.v, mul(f.up, dot(s.v, f.up)))), need = sub(mul(hv, Math.sqrt(TELLUS.mu / len(s.r))), s.v); point(norm(need)); s.throttle = 1;
      if (el.pe - R > ATM + 2000 || len(need) < 3) { s.throttle = 0; mark('circ burn ends', { ap: el.ap - R, pe: el.pe - R, dur: X.t - tStart }); break; } }
    else { point(hold); s.throttle = 1; if (X.t >= tEnd) { s.throttle = 0; mark('circ burn ends', { ap: el.ap - R, pe: el.pe - R, dur: X.t - tStart }); break; } }
    if (s.throttle > 0 && X.dvRemaining(s).cur <= 0.5 && s.evIdx < s.events.length) X.stage(s);
    if (s.evIdx !== lastStage) { lastStage = s.evIdx; mark('staged', { phase }); }
    X.advPhys(s); sample(); }
  return { s, ev, site, az: AZ };
}
// the headline numbers of a guided flight: cutoff, the loss of link that lasts to the burn (the horizon's, or a plasma
// blackout the horizon takes over from: the link only changes state, so its why is the first one), the burn, and how
// long before it the link went; window: from the cutoff to that loss (negative: lost before the cutoff)
export function contactSummary(G) { const f = w => G.ev.find(e => e.what === w), ab = f('ascent burn ends'), cs = f('circ burn starts'), ce = f('circ burn ends');
  let los = null; for (const e of G.ev) { if (cs && e.t > cs.t) break; if (e.what === 'LOS') los = e; else if (e.what === 'AOS') los = null; }
  return { ab, cs, ce, los, lostBefore: los && cs ? cs.t - los.t : 0, window: los && ab ? los.t - ab.t : null, inContactAtBurn: cs ? cs.link : null }; }

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const env = process.env, X0 = mkX();
  if (env.SITE === 'list') { for (const t of X0.SITES) console.log(`${t.id.padEnd(4)} ${t.name.padEnd(22)} ${t.kind.padEnd(4)} ${String(t.role).padEnd(7)} lat ${t.lat.toFixed(1).padStart(6)}  downrange ${t.downrange ? t.downrange.az + '°' : '—'}`); process.exit(0); }
  const site0 = pickSite(X0, env.SITE); if (!site0) { console.log(`no site "${env.SITE}" (SITE=list lists them)`); process.exit(1); }
  const opts = s => ({ site: s.SITES.find(t => t.id === site0.id), az: env.AZ != null ? +env.AZ : undefined, ship: env.SHIP ? +env.SHIP : 0 });
  const AZ = opts(X0).az ?? (site0.downrange && site0.downrange.az) ?? 90;
  console.log(`site ${site0.id} ${site0.name} (lat ${site0.lat.toFixed(1)}°), heading ${AZ}°${env.SHIP ? `, ship ${env.SHIP} km downrange (${X0.isLand(X0.alongAz(site0.u, AZ * Math.PI / 180, +env.SHIP * 1e3 / X0.TELLUS.R)) ? 'LAND there' : 'sea'})` : ''}`);
  console.log('the pad\'s horizon along the heading: ' + [70, 100, 110, 150, 300, 500].map(h => `${h} km up ${horizonKm(X0, site0, AZ, h * 1e3).toFixed(0)} km`).join(', '));
  const names = process.argv.slice(2).length ? process.argv.slice(2) : ['Beeper', 'Passenger Orbiter', 'Satellite', 'TV Satellite'];
  const show = e => console.log(`  t ${e.t.toFixed(0).padStart(5)} s  ${e.what.padEnd(18)} down ${km(e.down).padStart(5)} km  alt ${km(e.h).padStart(4)} km  link ${e.link ? 'yes' : 'NO '}  stage ${e.stage}` +
    (e.ap != null ? `  ap ${km(e.ap)} pe ${km(e.pe)}` : '') + (e.dvC != null ? `  dvC ${e.dvC.toFixed(0)} m/s, burn ${e.tb.toFixed(0)} s, ${e.toAp.toFixed(0)} s to apoapsis` : '') + (e.dur != null ? `  burned ${e.dur.toFixed(1)} s` : '') + (e.why ? `  (${e.why})` : ''));
  const rows = [];
  for (const name of names) {
    const X = mkX(); console.log(`\n=== ${name}`);
    const G = contactRun(X, name, opts(X), 'guided', 0, env.ONLYASC ? e => { if (!/circ/.test(e.what)) show(e); } : show), s = G.s;
    if (!s.alive) { console.log('  LOST', s.lossWhy); rows.push(`${name.padEnd(18)} lost: ${s.lossWhy}`); continue; }
    const S = contactSummary(G); if (!S.cs) { rows.push(`${name.padEnd(18)} no circularising burn`); continue; }
    const r = `${name.padEnd(18)} cutoff ${S.ab.t.toFixed(0)} s ${km(S.ab.down)} km | ${S.los ? `link lost ${S.los.t.toFixed(0)} s ${km(S.los.down)} km, ${km(S.los.h)} km up (${S.los.why})` : 'link kept'} | burn ${S.cs.t.toFixed(0)}–${S.ce.t.toFixed(0)} s, ${km(S.cs.down)}–${km(S.ce.down)} km | ${S.inContactAtBurn ? 'in contact at the burn' : `lost ${S.lostBefore.toFixed(0)} s before it (window ${S.window.toFixed(0)} s)`}`;
    console.log('  -> ' + r); rows.push(r);
    if (env.ONLYASC) continue;
    // two orbits on rails, the link sampled every 5 s
    const el = X.elements(s.r, s.v, X.TELLUS.mu), t0 = X.t; let link = X.linkOf(s).ok, inC = 0, n = 0; const tr = [];
    while (X.t - t0 < 2 * el.period) { X.advRails(s, 5, 100); const L = X.linkOf(s).ok; n++; if (L) inC++; if (L !== link) { link = L; tr.push(`${L ? 'AOS' : 'LOS'} +${((X.t - S.ce.t) / 60).toFixed(1)} min`); } }
    console.log(`  orbit ${km(el.pe - X.TELLUS.R)} x ${km(el.ap - X.TELLUS.R)} km, period ${(el.period / 60).toFixed(1)} min; over two orbits (stations only): ${tr.join(', ') || 'no change'}; in contact ${(100 * inC / n).toFixed(1)} % of the time`);
    if (env.HELD) { const H = contactRun(mkX(), name, opts(X), 'held', S.ce.dur), eh = H.ev.find(e => e.what === 'circ burn ends');
      console.log(`  circularising: guided ${km(S.ce.pe)} x ${km(S.ce.ap)} km in ${S.ce.dur.toFixed(1)} s | the start's aim held, same time: ${eh ? km(eh.pe) + ' x ' + km(eh.ap) + ' km' : 'lost'}`); }
    if (name === 'TV Satellite') { const T = X.statXfer(s); if (!T) { console.log('  statXfer: null'); continue; }
      const sees = (r, t) => { const pf = X.toPF(X.TELLUS, r, t); return [X.curSite(), ...X.gsSites().filter(ci => X.gsCheck(ci).ok).map(ci => X.CITIES[ci])].filter(st => X.gsSees({ name: st.name, u: st.u }, pf)).map(st => st.name); };
      const tB = X.t + T.dt, a = (X.len(T.r) + X.STAT_R) / 2, half = Math.PI * Math.sqrt(a ** 3 / X.TELLUS.mu), [r1, v1] = X.kepler(s.r, s.v, T.dt, X.TELLUS.mu), vb = X.add(v1, X.mul(X.norm(v1), T.dv)), [r2] = X.kepler(r1, vb, half, X.TELLUS.mu);
      console.log(`  transfer burn (statXfer): in ${(T.dt / 60).toFixed(1)} min, ${T.dv.toFixed(0)} m/s; seen there by: ${sees(T.r, tB).join(', ') || 'NO STATION (pad or any buildable)'}`);
      console.log(`  apogee ${(half / 60).toFixed(0)} min later at ${km(X.len(r2) - X.TELLUS.R)} km; seen there by: ${sees(r2, tB + half).join(', ') || 'no station'}`); }
  }
  console.log(`\n${site0.name}, heading ${AZ}°${env.SHIP ? `, ship ${env.SHIP} km` : ''}:\n  ` + rows.join('\n  '));
}
