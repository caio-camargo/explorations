// mockups/kit/assembly-data.mjs — the Assembly's real content for mockups/kit/assembly.html (design desk, D22).
// Boots the game headless (apphost.mjs), sets a career by hand, loads six presets, and writes what the Assembly shows
// today into assembly.html between its DATA markers. Nothing in the game reads this file.
//   node mockups/kit/assembly-data.mjs            (from explorations/launchpad; rewrites assembly.html's data block)
//   node mockups/kit/assembly-data.mjs --print    (prints the JSON instead)
// The career is forced, not played: PROG.done is set for the missions named in CAREERS and PROG.flights to their count,
// so the funds, the date and the know-how are a fresh program's (60M, day 0). Parts open as partOpen() says.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = new URL('./', import.meta.url), game = new URL('../../', here);
const { boot } = await import(new URL('apphost.mjs', game).href);
const H = boot({ storage: {}, seed: 1 }), r = H.run, J = s => JSON.parse(r(`JSON.stringify(${s})`));
const strip = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const ent = s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const rd = (x, n = 2) => x == null || !isFinite(x) ? null : +(+x).toFixed(n);

// the palette's categories, as builder.js palette() lists them
const CAT = [['Command & payload', ['pod', 'core', 'bio', 'sci', 'cam', 'ant', 'ballast']], ['Crew escape', ['les']], ['Tanks', ['tank']], ['Engines', ['engine']], ['Structure', ['dec', 'fair', 'frame', 'adapt', 'port', 'claw', 'bay', 'bwt']], ['Station', ['hab', 'lab', 'arm', 'beacon']], ['Surface', ['rover', 'leg']], ['Power', ['comp', 'batt', 'solar', 'rtg']], ['Control', ['rcs', 'gas', 'rwheel', 'spin']], ['Aero & recovery', ['cone', 'fins', 'rfin', 'chute', 'shield']]];
const CAREERS = {
  loads: { label: 'After the structural test', done: ['weather', 'loads'], last: 'loads' },
  beeper: { label: 'After the beeper', done: ['weather', 'air', 'loads', 'range', 'hop', 'beeper'], last: 'beeper' },
  all: { label: 'Everything open', done: null, last: null } };
const DESIGNS = ['Orbiter', 'Satellite', 'Sounding', 'TV Satellite', 'Crossfeed', 'Crewed Lunar'], SEL = 'dec';

const D = { made: new Date().toISOString().slice(0, 10), cat: CAT, parts: {}, order: [], careers: {}, missions: {} };
for (const m of J('MISSIONS.map(m=>({id:m.id,name:m.name}))')) D.missions[m.id] = m.name;
const why = J('PART_WHY'), fam = J('PART_FAMILY');
for (const p of J(`Object.values(PARTS).filter(d=>!d.radialOnly&&!d.payOnly).map(d=>({key:d.key,n:d.name,k:d.kind,m:d.m,wet:d.wet,thrust:d.thrust,ispV:d.ispV,r:d.r,h:d.h,prof:d.prof,gate:PART_GATE[d.key]||null,era:d.era==null?null:d.era,
    info:BLD.partInfo(d),specs:BLD.partSpecs(d),card:BLD.partCardHTML(d.key)}))`)) {
  const pairs = /Pairs with<\/span> (.*?)<\/div>/.exec(p.card);
  D.order.push(p.key);
  D.parts[p.key] = { n: p.n, k: p.k, m: p.m, wet: p.wet, thrust: p.thrust, ispV: p.ispV, r: rd(p.r, 3), h: rd(p.h, 3), prof: p.prof.map(([a, b]) => [rd(a, 3), rd(b, 3)]), gate: p.gate, era: p.era,
    info: strip(p.info), specs: p.specs.map(([a, b]) => [a, strip(b)]), pairs: pairs ? strip(pairs[1]) : '', why: why[p.key] || '' };
}
D.fam = Object.fromEntries(Object.values(fam).map(f => [f.m, f.name]));

function design(name) {
  r(`go('assembly')`); r(`BLD.load(PRESETS[${JSON.stringify(name)}])`);
  const html = r(`document.getElementById('stats').innerHTML`), o = { name };
  const st = J('stageStats(stackDef)');
  o.stages = st.stages.map(s => ({ m0: rd(s.m0), mf: rd(s.mf), dvV: Math.round(s.dvV), dvA: Math.round(s.dvA), twr: rd(s.twr), burn: Math.round(s.burn) }));
  o.mass = rd(st.mass); o.tot = Math.round(st.stages.reduce((a, s) => a + s.dvV, 0));
  o.cost = J(`(()=>{const c=vesselCost(S.parts);return{cost:fmtM(c.cost),funds:fmtM(PROG.funds),ok:c.cost<=PROG.funds+1e-9,back:fmtM(c.dry*REFURB),prep:+prepDays(c.cost).toFixed(1)}})()`);
  const m = (re, f = x => x) => { const k = re.exec(html); return k ? f(k) : null; };
  o.study = m(/Trajectory: (.*?) <button[^>]*>(.*?)<\/button>/, k => ({ state: strip(k[1]), offer: strip(k[2]) }));
  o.imports = m(/<div class="sub dim">Imports: (.*?)<\/div>/, k => strip(k[1]));
  o.newToUs = m(/<div class="sub warn">New to us: (.*?)<\/div>/, k => strip(k[1]));
  o.orbit = J(`(()=>{const O=orbitNeed(stackDef);return{to:O.goal?O.goal.name:'low orbit',need:Math.round(O.need),hand:Math.round(O.hand),air:Math.round(O.air),vac:Math.round(O.vac),cls:O.air>=O.hand?'ok':O.vac>=O.need?'warn':O.goal?'bad':'dim'}})()`);
  o.power = m(/Power <b class="(\w+)[^>]*>(.*?)<\/b> \/ (.*?) <span class="dim">\((.*?)\)<\/span> · shadow (\d+) min needs <b class="(\w+)[^>]*>(.*?)<\/b> <span class="dim">\(battery (.*?)\)<\/span>(?:<div class="warn">(.*?)<\/div>)?/,
    k => ({ makesCls: k[1], makes: strip(k[2]), uses: strip(k[3]), where: strip(k[4]), shadow: +k[5], needCls: k[6], need: strip(k[7]), batt: strip(k[8]), sat: k[9] ? strip(k[9]) : null }));
  o.life = m(/Lifetime at (\d+) km <span class="(\w+)[^>]*>(.*?)<\/span>/, k => ({ alt: +k[1], cls: k[2], text: strip(k[3]) }));
  o.loghint = m(/<div class="sub">(Low orbit:.*?)<\/div>/, k => strip(k[1]).replace(/ · logbook$/, ''));
  o.steer = m(/(No reaction wheels: no steering on a coast\.|No steering at all\.)/, k => k[1]);
  o.ana = J(`(()=>{const a=S.ana,cal=r=>(r.ycm-r.ycp)/(2*S.radius),jn=w=>w.p?{kind:w.kind,a:w.p.d.name,b:w.p.parent.d.name}:{};return{
    cal:{ful:+cal(a.ful).toFixed(2),emp:+cal(a.emp).toFixed(2),sup:+cal(a.sup).toFixed(2)},
    lift:{pct:Math.round(a.lift.cert.frac*100),...jn(a.lift.cert)},mq:{q:Math.round(a.mq.q/1000),M:+a.mq.M.toFixed(1),pct:Math.round(a.mq.cert.frac*100),own:!!a.mq.own,...jn(a.mq.cert)}}})()`);
  o.trim = m(/data-term="trim">Trim<\/span> <(?:b|span) class="(\w+)[^>]*>(.*?)<\/(?:b|span)> <span class="dim">(.*?)<\/span>/, k => ({ cls: k[1], v: strip(k[2]), note: strip(k[3]) }));
  o.fit = m(/Fairing <(?:b|span) class="(\w+)[^>]*>(.*?)<\/(?:b|span)>/, k => ({ cls: k[1], v: strip(k[2]) }));
  o.stand = m(/Touchdown <(?:b|span)(?: class="(\w*)[^>]*)?>(.*?)<\/(?:b|span)> <span class="dim">(.*?)<\/span>/, k => ({ cls: k[1] || '', v: strip(k[2]), note: strip(k[3]) }));
  o.ctl = J(`(()=>{const c=S.ana.ctl,a=S.ana,cal=r=>(r.ycm-r.ycp)/(2*S.radius),stable=Math.min(cal(a.ful),cal(a.sup))>0,k=x=>(x/1000).toFixed(x<9500?1:0),sec=t=>isFinite(t)?t.toFixed(1):'never',
    src=(r,rcs)=>[['wheels',r.wheel],['gimbal',r.gim],['fins',r.fin],['RCS',rcs]].filter(x=>x[1]>0.5).map(([n,x])=>n+' '+k(x)).join(' + ')||'nothing',
    row=(lbl,r)=>{const have=r.auth+c.rcs,ok=r.tau<=have;return{lbl,need:k(r.tau),have:k(have),src:src(r,c.rcs),cls:ok?(r.tau<=0.7*have?'ok':'warn'):stable?'warn':'bad',v:ok?'holds':stable?'weathervanes':'flips'}},A=AV[avNow()],nx=AV[avNow()+1];
    return{sas:A.name,sasNote:(A.modes?A.modes.length===1?'attitude hold only':'hold and the velocity-vector modes':'every mode')+(nx?' · '+nx.name.toLowerCase()+' with '+COMP_ERAS[nx.era].name.toLowerCase():''),
      rows:[row('Burning',c.burn),row('Coasting',c.coast)],roll:src(c.roll,c.rcs),turnW:sec(c.turn.wheels),turnB:sec(c.turn.burn),rcs:!!c.rcs,spin:c.spin&&c.spin.length?c.spin.map(r=>r.toFixed(0)):null,
      air:(a.air||[]).map(x=>({k:x.k,h:Math.round(x.h/1000),q:+(x.q/1000).toFixed(1),holds:!!x.holds,vane:!!x.vane,cls:x.holds?(x.vane||x.tau<=0.7*x.auth?'ok':'warn'):'bad',need:k(x.tau),has:k(x.auth),cal:x.cal<0?+(-x.cal).toFixed(1):0,fair:!!x.fair})),
      unstable:Math.min(cal(a.ful),cal(a.emp),cal(a.sup))<0}})()`);
  o.airNote = m(/<div class="sub">(Unstable there:.*?)<\/div>/, k => strip(k[1]));
  // every mark today's panel colours, with its why-card (title, what it means, the fix): the cautions' real words
  o.marks = [...html.matchAll(/<(b|span|div) class="(warn|bad)(?: term)?"(?: data-wt="([^"]*)" data-wd="([^"]*)" data-wf="([^"]*)")?[^>]*>(.*?)<\/\1>/g)].map(k => ({ cls: k[2], t: ent(k[3]), d: ent(k[4]), fix: ent(k[5]), text: strip(k[6]) }));
  o.refuse = J(`S.parts.filter(p=>p.on&&!partOpen(p.d.key).ok).map(p=>({k:p.d.key,n:p.d.name,why:partOpen(p.d.key).why})).filter((x,i,L)=>L.findIndex(y=>y.k===x.k)===i)`);
  o.staging = J(`(()=>{const A=assemble(stackDef);return{custom:!!A.custom,stages:A.stages.map(s=>s.map(a=>({kind:a.kind,label:a.label}))),
    ag:(A.ag||[]).map(g=>({key:g.key.toUpperCase(),name:g.name,stock:!!g.stock,n:S.parts.filter(p=>p.on&&agKind(p.d)&&(g.id==='sol'?unfolds(p.d):g.id==='legs'?p.d.kind==='leg':!!p.dn&&!p.dn.payOf&&(g.n||[]).includes(p.dn.id))).length}))}})()`);
  o.keys = J(`[...new Set(S.parts.filter(p=>p.on).map(p=>p.d.key))]`);
  o.count = J(`S.parts.filter(p=>p.on).length`);
  o.deploys = J(`S.parts.filter(p=>p.on&&(p.d.kind==='leg'||unfolds(p.d)||p.d.kind==='bay')).length`);
  o.fairing = J(`S.parts.some(p=>p.on&&p.profF)`);
  o.sel = J(`(()=>{const p=S.parts.find(q=>q.on&&q.d.key===${JSON.stringify(SEL)});if(!p)return null;const f=p.sk1?p.anaFrac/Math.min(certOf(p.sk1),certOf(p.sk2)):null,sub=n=>(n.c||[]).reduce((a,c)=>a+1+sub(c),0);
    return{k:p.d.key,n:p.d.name,where:p.parent?(p.dn.at==='u'?'on top of ':'under ')+p.parent.d.name:'root part',carries:sub(p.dn),joint:f==null?null:{pct:Math.round(f*100),kind:p.anaKind||'',cls:f>1?'bad':f>.7?'warn':'ok'},jr:JR[p.dn.j||0].name,x:!!p.dn.x}})()`);
  return o;
}

for (const [id, C] of Object.entries(CAREERS)) {
  r(`programNew()`);
  const done = C.done || Object.keys(D.missions);
  r(`PROG.flights=${done.length}`);
  for (const m of done) r(`PROG.done[${JSON.stringify(m)}]={flight:1,day:PROG.day}`);
  const c = { label: C.label, done: C.done, funds: r('fmtM(PROG.funds)') };
  c.open = J(`Object.keys(PARTS).filter(k=>!PARTS[k].radialOnly&&!PARTS[k].payOnly&&partOpen(k).ok)`);
  c.closed = J(`closedParts(Object.keys(PARTS).filter(k=>!PARTS[k].radialOnly&&!PARTS[k].payOnly))`).map(x => ({ name: x.name, groups: x.groups.map(g => ({ line: g.line, keys: g.keys })) }));
  c.fresh = C.last ? D.order.filter(k => D.parts[k].gate === C.last) : [];   // what the last mission opened: the NEW parts
  c.freshName = C.last ? D.missions[C.last] : '';
  c.presets = J(`Object.keys(PRESETS).map(k=>({n:k,waits:stackWaits(PRESETS[k]).map(w=>w.short)}))`);
  c.designs = {}; for (const n of DESIGNS) c.designs[n] = design(n);
  D.careers[id] = c;
}
if (H.errs.length) { console.error('page errors:', H.errs); process.exit(1); }
const json = JSON.stringify(D);
if (process.argv.includes('--print')) console.log(JSON.stringify(D, null, 1));
else {
  const f = fileURLToPath(new URL('assembly.html', here)), t = readFileSync(f, 'utf8'), a = t.indexOf('/*DATA<*/'), b = t.indexOf('/*>DATA*/');
  if (a < 0 || b < 0) throw new Error('assembly.html has no DATA markers');
  writeFileSync(f, t.slice(0, a + 9) + json + t.slice(b));
  console.log(`assembly.html: ${D.order.length} parts, ${Object.keys(D.careers).length} careers, ${(json.length / 1024).toFixed(0)} KB of data`);
}
