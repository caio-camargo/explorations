// sim/program.js — missions, budget, calendar, tester menu, out there, staged pay, powers, industry, know-how, test stand, development, facilities, compute, timeline, dispatch, deviation, production. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ---- the program: missions, and what the program knows. Two kinds of knowledge are earned by flying:
//  · certified part ratings: the builder judges joints against a rating that starts at 70 % of the true one (the
//    physics always uses the true one). The 30 % is the engineers' reserve for what they don't know. Every flight that
//    carries an instrument package telemeters strain on every part aboard, and the reserve shrinks: by up to half per
//    flight, in proportion to how hard the part was loaded (40 % of its rating or more counts fully). The certified
//    rating approaches the truth and never passes it. A failure reveals the true rating outright.
//  · the atmosphere: each 10 km band carries ±25 % density uncertainty until a recovered instrument package sampled it,
//    and the impact predictor shows that as a landing spread (range safety uses the whole spread).
// Mission checks only read the flight record, so ticking them never changes a flight: tapes replay identically.
// ---- the budget (millions of credits, "M": an Orbiter launch ≈ 50M, near real small launchers). Launches are paid for; whatever lands intact at the end of a flight is
// refurbished for 80 % of its dry price; missions pay on completion; stages dropped on towns cost damages. Below a floor
// the government tops the program up (grudgingly): no dead ends, but money still decides what you can fly next.
const PRICE={cone:1,chute:2,pod:12,t1:1.5,t2:2.5,t4:4,t8:7,shield:3,dec:1,istage:1.5,adapt:3,rdec:1,fins:1.5,wren:5,sparrow:4,petrel:10,
  kestrel:12,condor:25,sci:6,bio:10,ballast:0.5,cam:8,ant:3,T16:10,T32:18,dec25:3,fins25:4,cone25:3,albatross:40};
PRICE.crew=30;PRICE.les=6;   // bodies session: crew capsule, escape tower
PRICE.kick30=1.5;PRICE.kick80=3;PRICE.kick200=5;PRICE.hthr=2;PRICE.apogee=3;PRICE.sph4=0.8;PRICE.sph7=1.5;PRICE.padapt=0.5;PRICE.padapt6=0.5;PRICE.padapt3=0.5;PRICE.core6=5;PRICE.core3=4;PRICE.rwheel6=3.5;PRICE.rwheel3=2.5;PRICE.batt6=1;PRICE.batt3=0.8;PRICE.bwt=0.2;   // the bench's propulsion (vehicle, Q422)
PRICE.rfin=0.4;PRICE.rwheel=5;PRICE.spin=1;PRICE.cfin=1.2;PRICE.cfins=4.5;PRICE.cfins25=11;PRICE.rcs=1.5;PRICE.gas=0.8;PRICE.port=3;PRICE.claw=4;PRICE.core=6;PRICE.bay=6;PRICE.rport=4;PRICE.hab=25;PRICE.lab=30;PRICE.arm=12;PRICE.beacon=2;PRICE.leg=1.5;PRICE.ocomp=8;PRICE.batt=2;PRICE.bpanel=2;PRICE.wpanel=5;PRICE.rtg=15;PRICE.fair=2;PRICE.fair25=6;PRICE.whip=1;PRICE.bant=4;PRICE.scam=8;PRICE.ssci=6;PRICE.sbatt=2;PRICE.scomp=8;PRICE.frame=1.2;PRICE.oct=1;PRICE.octl=1.5;   // sats session: an RCS quad, a gas bottle   // builder session: one radial fin (a ring of four costs 1.5)
const OPS_FIX=3,OPS_FRAC=0.1,OVERHEAD=0,OVERHEAD_CAP=0;   // per launch: range, tracking, crews (M + share of the vehicle); per day: running the program (M,
// + per unit of capacity). Zero since v1.41 (Caio: idle time roughly neutral, no upkeep); was 0.06 + 0.015·capacity
const FUEL_PRICE=0.2,REFURB=0.65,TOUCH_OK=6,FUNDS0=60,FUNDS_FLOOR=25,DAMAGE={city:40,near:8};
// rover parts (QUEUE Q10): prices (M; wheels each, hub motor included) and the first that opens each. The yard is free:
// design and test-drive anything at home; a rocket can't carry a rover with a part that isn't open yet (rvLaunchWhy).
const RV_PRICE={ch:{s:4,m:9,l:20},wh:{s:.5,m:1.5,l:3},it:{bat:1,seat:3,cam:2,ant:3,arm:5,spec:6,seis:4,drill:8}};
const RV_GATE={ch:{m:'farside',l:'selland'},wh:{m:'farside',l:'selland'},it:{ant:'beeper',seat:'orbiter',arm:'farside',spec:'farside',seis:'farside',drill:'selland'}};
function rvPartOpen(kind,k){const id=(RV_GATE[kind]||{})[k];if(!id||PROG.done[id])return{ok:true,why:''};const M=MISSIONS.find(m=>m.id===id);return{ok:false,why:`opens with “${M?M.name:id}”`,id}}
const rvParts=d=>[['ch',d.ch||'m',RV_CH[d.ch||'m'].name],['wh',d.wh||'m',RV_WH[d.wh||'m'].name],...(d.slots||[]).filter(k=>k&&RV_IT[k]).map(k=>['it',k,RV_IT[k].name])];
function rvPrice(d){if(!d)return 0;const n=d.n===6?6:4;return RV_PRICE.ch[d.ch||'m']+n*RV_PRICE.wh[d.wh||'m']+(d.slots||[]).reduce((a,k)=>a+(k&&RV_PRICE.it[k]||0),0)}
// what a rover design still lacks to fly ('' if nothing): the parts not open yet
function rvLocked(d){const L=[];for(const[kind,k,name]of rvParts(d)){const o=rvPartOpen(kind,k);if(!o.ok&&!L.some(x=>x.k===k&&x.kind===kind))L.push({kind,k,name,why:o.why})}return L}
// vehicle parts (Q190, Caio 2026-10-10): a late part opens with the mission that first needs it, or with its computing era
// (d.era: the onboard computer, the RTG). Like rover parts it is listed and designable before that, but a launch carrying
// one is refused (partLaunchWhy). No gates before a program starts (khOn) or with the tester's tools.
// The unlock map (economy, QUEUE Q577; the plan Q573, notes/economy.md § "Plan: the unlock map and chapters"): twelve
// parts at the start (the Sparrow, tanks 1 and 2 t, the nose cone, the parachute, the instrument package, the decoupler,
// the fin ring and radial fin, the mass simulator, the balance weight, the spin-up motors), the rest by mission below,
// the onboard computers and the RTG by era. A part already flown stays open (know-how is written by a flight, or by a
// development job on a part we make): an old save keeps what it has flown, and nothing else changes for it.
const PART_GATE=Object.fromEntries(Object.entries({
  weather:['bio','t4','cfins','cfin'],
  loads:['kestrel','t8','petrel','istage','rwheel'],   // "the orbital kit"
  range:['rdec'],
  hop:['pod','shield'],
  beeper:['core','core6','core3','batt','sbatt','batt6','batt3','bpanel','cam','scam','ant','whip','ssci','fair','oct','octl','octl6','frame','padapt','padapt6','padapt3'],   // "the satellite bench"
  orbiter:['crew','les'],
  lift1:['condor'],
  lift2:['albatross','T16','T32','adapt','dec25','fins25','cfins25','cone25','fair25'],   // "the 2.5 m family"
  wxsat:['wpanel','bant','apogee','hthr','sph4','sph7','kick30','kick80','kick200','rwheel6','rwheel3'],   // "high orbits"
  tv:['port','rport','rcs','gas','claw','hab'],   // "docking"
  station1:['arm','bay'],
  stationcrew:['lab'],
  farside:['leg','wren','rvfold','rvdeck'],
  selland:['beacon']}).flatMap(([id,ks])=>ks.map(k=>[k,id])));
const partFlown=k=>{const H=PROG.kh||{};return!!(H[kinOf(k)]||H[k])};
function partOpen(k){const d=PARTS[k];if(!d||!khOn()||TEST.tools)return{ok:true,why:''};
  if(d.era!=null&&compEra()<d.era)return{ok:false,why:`opens with the ${COMP_ERAS[d.era].name.toLowerCase()} era`,short:COMP_ERAS[d.era].name,era:d.era};
  const id=PART_GATE[k];if(!id||PROG.done[id]||partFlown(k))return{ok:true,why:''};const M=MISSIONS.find(m=>m.id===id);return{ok:false,why:`opens with “${M?M.name:id}”`,short:M?M.name:id,id}}
function partLaunchWhy(parts){const L=[];for(const p of parts||[]){const o=partOpen(p.d.key);if(!o.ok&&!L.some(x=>x.k===p.d.key))L.push({k:p.d.key,name:p.d.name,why:o.why})}
  return L.length?`Not open yet: ${L.map(x=>`${x.name.toLowerCase()} (${x.why})`).join('; ')}`:''}
// ---- families, reasons and chapters (economy, QUEUE Q579; the plan Q573, rules 3 and 6). Data for the unlock cards (Q572),
// the builder's closed list (Q578) and the Missions tab (Q576). A family is every part one mission opens, named: it is
// one card and one reason line. `why` says what it makes possible (a family's, else the part's own).
const PART_FAMILY={
  kit:{m:'loads',name:'The orbital kit',why:'Real engines, an 8 t tank and a reaction wheel: a rocket for orbit.'},
  bench:{m:'beeper',name:'The satellite bench',why:'Probe cores, batteries, cameras, antennas and fairings: satellites that do a job.'},
  big:{m:'lift2',name:'The 2.5 m family',why:'The Albatross and its 2.5 m tanks: tonnes to orbit, and the road to Selene.'},
  high:{m:'wxsat',name:'High orbits',why:'A solar wing, an apogee engine and kick motors: polar and stationary orbits.'},
  dock:{m:'tv',name:'Docking',why:'Ports, RCS and a habitat: two craft become one, and a station can grow.'},
  land:{m:'farside',name:'Landers',why:'Landing legs, the Wren and rover mounts: set down on Selene and drive off.'}};
const famOf=k=>{const m=PART_GATE[k];for(const f in PART_FAMILY)if(PART_FAMILY[f].m===m)return f;return null};
const famParts=f=>Object.keys(PART_GATE).filter(k=>PART_GATE[k]===PART_FAMILY[f].m&&PARTS[k]);
const PART_WHY={bio:'A passenger to space and back: the first one will be an animal.',t4:'A 4 t tank: a Sparrow that climbs well past 100 km.',
  cfins:'Fins that steer: hold a heading through the thick air.',cfin:'One steerable fin, for the side of a stage.',rdec:'Boosters on the side: more thrust off the pad, dropped when they are spent.',
  pod:'A command pod: a vessel that is steered, and steered home.',shield:'A heat shield: come home from higher and faster.',
  crew:'A capsule for two people (dummies until the escape tower is qualified).',les:'An escape tower: it pulls the capsule clear of a failing rocket.',
  condor:'The Condor: a heavy first stage, half a tonne to orbit.',arm:'A robotic arm: catch a visitor and berth it.',bay:'A cargo bay: carry something up and let it go.',
  lab:'A laboratory: science aboard the station.',beacon:'A base beacon: marks where a base will stand.',
  // (loop slices, after Q572) a line for each member of a family, so its card says what that part is for
  kestrel:'The Kestrel: a first-stage engine with real thrust, the heart of an orbital rocket.',petrel:'The Petrel: a vacuum engine for the upper stage, to finish the climb.',
  t8:'An 8 t tank: enough propellant under a Kestrel for a real first stage.',istage:'An interstage decoupler: drops a spent stage and covers the engine above it.',rwheel:'A reaction wheel: turns the craft with no fuel and no air.',
  core:'A probe core: a satellite that flies itself, a few days on its battery.',core6:'A 0.6 m probe core, for small satellites.',core3:'A 0.3 m probe core, for the smallest satellites.',
  batt:'A 1 kWh battery: keeps a satellite alive through the night side.',sbatt:'A battery for the side of a stage.',batt6:'A 0.6 m battery, for small satellites.',batt3:'A 0.3 m battery, for the smallest satellites.',
  bpanel:'Solar cells on the body: power from the Sun while it shines.',cam:'An imaging camera: pictures of the ground, the weather, the far side of Selene.',scam:'An imaging camera for the side of a stage.',
  ant:'A cone antenna: a satellite that talks to the ground.',whip:'A whip antenna: the lightest way to be heard.',ssci:'An instrument package for the side of a stage: science on any craft.',
  fair:'A payload fairing: a satellite through the air without the air tearing at it.',oct:'An octagonal frame: a satellite bus to hang its parts on.',frame:'A frame to shape: the bus a satellite is built on.',octl:'A long octagonal frame: room for more on one bus.',
  octl6:'A long 0.6 m frame, for small satellites.',padapt:'A payload adapter: seats a satellite on its rocket and lets it go.',padapt6:'A 0.6 m payload adapter.',padapt3:'A 0.3 m payload adapter.',
  albatross:'The Albatross: a 2.5 m engine that lifts tonnes, the first step toward Selene.',T16:'A 16 t tank, 2.5 m wide.',T32:'A 32 t tank, 2.5 m wide: the core of a heavy rocket.',adapt:'An adapter from 2.5 m to 1.25 m: a small upper stage on a big one.',
  dec25:'A 2.5 m decoupler.',fins25:'A 2.5 m fin ring: keeps a big rocket pointing into the wind.',cfins25:'A steerable 2.5 m fin ring.',cone25:'A 2.5 m nose cone.',fair25:'A 2.5 m payload fairing: room for big satellites.',
  wpanel:'A solar wing: far more power than body cells, unfolded in space.',bant:'A boom antenna: heard from much farther out.',apogee:'An apogee engine: the last burn into a high orbit.',
  hthr:'Hydrazine thrusters: small, precise pushes to hold a slot.',sph4:'A small propellant sphere, for an apogee engine or thrusters.',sph7:'A larger propellant sphere.',
  kick30:'A small solid kick motor: one hard shove, at the right moment.',kick80:'A medium solid kick motor.',kick200:'A large solid kick motor.',rwheel6:'A 0.6 m reaction wheel, for satellites.',rwheel3:'A 0.3 m reaction wheel, for the smallest satellites.',
  port:'A docking port: two craft become one.',rport:'A docking port for the side of a module.',rcs:'An RCS quad: small pushes in every direction, for docking.',gas:'A gas bottle: the RCS quads\' cold gas.',
  claw:'A claw: grabs what has no port.',hab:'A habitat module: somewhere to live in orbit.',
  leg:'A landing leg: stand on another world.',wren:'The Wren: a throttling engine made to land on Selene.',rvfold:'A folded rover on its side mount: it unfolds on the ground.',rvdeck:'A rover deck with ramps: drive off the lander.',
  ocomp:'An onboard computer: a probe that flies its own burns.',scomp:'An onboard computer for the side of a stage.',rtg:'An RTG: power day and night, far from the Sun.'};
const partWhy=k=>{const f=famOf(k);return f?PART_FAMILY[f].why:PART_WHY[k]||''};
// the chapters (plan Q573, final draft; PROGRESSION § 3): every mission in one. The capstone closes it and grants the
// lines in `grants` (what is built today; the yard, the globe and bases come with their own work). The epoch number on a
// mission stays, for the tester's epoch picker.
const CHAPTERS=[
  {id:'c1',n:'1',name:'Sounding rockets',question:'Can we reach space and bring it back?',missions:['weather','air','loads','range','hop'],capstone:'loads',grants:['the orbital kit','tighter impact predictions']},
  {id:'c2',n:'2',name:'Once around',question:'Can we stay up?',missions:['beeper','orbiter','lift1','lift2'],capstone:'beeper',grants:['mission control','the satellite bench']},
  {id:'c3',n:'3',name:'Satellites that work',question:'Can what we launch earn its place?',missions:['wxsat','tv','diswatch','nav'],capstone:'tv',grants:['income that stays','docking']},
  {id:'c4a',n:'4a',name:'A house in the sky',question:'Can people live up there?',missions:['station1','stationcrew','stationlab','station30','padabort','maxqabort'],capstone:'station30',grants:['crews fly (the max-q abort)']},
  {id:'c4b',n:'4b',name:'Selene',question:'Can we reach another world?',missions:['farside','selimp','selland','selsample','crewaround','crewland'],capstone:'crewland',grants:['landers','rovers']},
  {id:'c5',n:'5',name:'Nyx',question:'What else is out there?',missions:['nyxfind','nyxfly','nyxorb','nyxland'],capstone:'nyxorb',grants:['Nyx on the map']}];
const chapterOf=id=>CHAPTERS.find(c=>c.missions.includes(id))||null;
const chapterDone=c=>!!PROG.done[c.capstone];
// a chapter is under way when one of its missions is open or done and its capstone is not; 4a and 4b run side by side
const chaptersNow=()=>CHAPTERS.filter(c=>!chapterDone(c)&&c.missions.some(id=>{const M=MISSIONS.find(x=>x.id===id);return M&&(PROG.done[id]||missionOpen(M))}));
// rooms a mission opens (the card's "same card for a room"): mission control comes with the first thing of ours out there
const ROOM_GRANT={beeper:{id:'mc',name:'Mission control',why:'The fleet, the ground track, burns and dispatches, in one room (C at the office).'}};
// (Q578) the part keys a design carries, any format (the old top-to-bottom lists, v2 trees, payload blocks inside)
function stackKeys(st){const K=new Set(),walk=x=>{if(typeof x==='string'){if(PARTS[x])K.add(x);return}if(!x||typeof x!=='object')return;
    if(Array.isArray(x)){x.forEach(walk);return}if(typeof x.k==='string'&&PARTS[x.k])K.add(x.k);for(const v of Object.values(x))if(v&&typeof v==='object')walk(v)};walk(st);return[...K]}
// what a design waits for: one entry per mission or era its closed parts open with, each {id|era, short, keys}; [] if it can fly
function stackWaits(st){const W=[];for(const k of stackKeys(st)){const o=partOpen(k);if(o.ok)continue;const key=o.id||'era'+o.era;let w=W.find(x=>x.key===key);
    if(!w)W.push(w={key,id:o.id,era:o.era,short:o.short,why:o.why,keys:[]});w.keys.push(k)}
  const ord=w=>w.id?CHAPTERS.findIndex(c=>c.missions.includes(w.id))*100+chapterOrd(w.id):1e4+w.era;return W.sort((a,b)=>ord(a)-ord(b))}
// (Q578) the closed parts, grouped the way the builder folds them: by chapter (an era last), then by the mission that opens
// them, a family under one reason line. keys filters which parts count (the builder's listed ones). [{ch, name, groups:[{id|era,
// line, fam, keys}]}]
function closedParts(keys){const L=[],grp=(chId,name)=>{let c=L.find(x=>x.ch===chId);if(!c)L.push(c={ch:chId,name,groups:[]});return c};
  for(const k of keys||Object.keys(PARTS)){const o=partOpen(k);if(o.ok)continue;
    const C=o.id?chapterOf(o.id):null,c=o.id?grp(C?C.id:'?',C?`Chapter ${C.n} · ${C.name}`:'Later'):grp('era',"Later: the computer's eras"),gk=o.id||'era'+o.era;
    let g=c.groups.find(x=>x.key===gk);const f=o.id&&famOf(k);
    if(!g)c.groups.push(g={key:gk,id:o.id,era:o.era,fam:f,line:`${o.why[0].toUpperCase()+o.why.slice(1)}${f?`: ${PART_FAMILY[f].name[0].toLowerCase()+PART_FAMILY[f].name.slice(1)}`:''}`,keys:[]});g.keys.push(k)}
  const ord=x=>x.ch==='era'?99:CHAPTERS.findIndex(c=>c.id===x.ch);L.sort((a,b)=>ord(a)-ord(b));
  for(const c of L)c.groups.sort((a,b)=>c.ch==='era'?a.era-b.era:c.ch==='?'?0:chapterOrd(a.id)-chapterOrd(b.id));return L}
const chapterOrd=id=>{const C=chapterOf(id);return C?C.missions.indexOf(id):99};
function rvLaunchWhy(parts){for(const p of parts||[]){if(p.d.kind!=='rover'||!p.dn||!p.dn.rvd)continue;const L=rvLocked(p.dn.rvd);
  if(L.length)return`The rover ${p.dn.rvd.name||''} can't fly yet: ${L.map(x=>`${x.name.toLowerCase()} ${x.why}`).join('; ')}`.replace('  ',' ')}return''}
const partPrice=p=>(p.d.kind==='rover'&&p.dn&&p.dn.rvd?rvPrice(p.dn.rvd):0)+(PRICE[p.d.key]??3)*(p.d.pk||1)*sourceOf(p.d.key).k*devPriceK(p.d.key)+[0,.5,1.5][p.jr||0]*((p.parent?Math.min(p.d.r,p.parent.d.r):p.d.r)/R0)**2;
// what a vessel costs to fly (parts + fuel), and what of it comes back if every part listed lands intact
// Refurbishment is pegged to what each part went through: its peak load against its true rating (fatigue above 50 %),
// its peak skin temperature against its limit (above 50 %), and the touchdown speed (above 6 m/s). 1 = good as new.
// Tracking is one comparison per part per step: the structure and heat passes already computed the numbers.
const wearOf=(p,touch)=>{const dk=1-0.25*(p.d?devLv(p.d.key,'dur'):0);return(1-0.7*dk*clamp(((p.wL||0)-.5)/.5,0,1))*(1-0.7*dk*clamp(((p.wT||0)-.5)/.5,0,1))*clamp(1-(touch-TOUCH_OK)/6*0.6,0.4,1)};   // durability development: wear ×0.75 per level
function vesselCost(parts){let c=0,dry=0;for(const p of parts){const q=partPrice(p);c+=q+(p.cap.fuel||0)*FUEL_PRICE;dry+=q}return{cost:c,dry}}
const fmtM=k=>(k<0?'−':'')+Math.abs(k).toFixed(Math.abs(k)<10?1:0)+'M';
const PROG={done:{},cert:{},atm:{},streak:0,flights:0,funds:FUNDS0,day:0,wseed:12345,rel:{},op:{}};
const PROG_BASE=structuredClone(PROG);   // (R10) what a save that lacks one of these fields loads onto, as the page always did
// a new save's world seed (Q529): the page draws one when there is no save to load, and Reset program draws one; the
// SIM itself starts on 12345, so headless tests stay repeatable (a test that wants another world sets PROG.wseed)
const freshSeed=()=>(Math.random()*4294967296)>>>0;
// ---- the program's fields (QUEUE R1, notes/platform.md § "Plan: one PROG schema"). One row per field: [default, keep, why].
// default: what a fresh program holds (a function is called; undefined = left absent, built on first use or meaningful
// when absent). keep: what New program does with it: 'career' back to the default, 'library' and 'pref' carried over
// (the player's designs; the charter's preselected level), 'meta' written by the save, 'transient' never saved.
// A new field gets a row here: test platform-6 fails on a field the table lacks, or on a `||` default that differs.
// Built on it: progFresh, programNew (the one reset, R1b), progJSON/progRestore (the one serializer, R1c).
const PROG_SCHEMA={
  // the calendar and the money
  day:[0,'career','days since the founding (Tellus days)'],
  funds:[FUNDS0,'career','money, M'],
  bailouts:[0,'career','government top-ups taken'],
  ipoSold:[false,'career','a privatization sold (R18, W47: once per career)'],
  stakeBy:[{},'career','foreign powers that bought a stake, by index (R18, W47: once per power)'],
  bailRecent:[0,'career','top-ups, fading from memory (×e^(−days/300))'],
  led:[{},'career','the money ledger by line, for the Debrief'],
  leasePaid:[0,'career','station lease paid, M, all time'],
  bmult:[1,'career','the budget multiplier the last election set'],
  // the world
  wseed:[freshSeed,'career','the world\'s seed (powers, contracts, daily dice)'],
  gseed:[null,'career','the galaxy\'s seed, drawn the first time the sky is drawn'],
  home:[0,'career','the home power\'s index'],
  homeArch:[null,'career','the home power\'s archetype, picked on the charter'],
  own:[null,'career','who owns the program: kind, state shares, debt'],
  history:[[],'career','career moves (defections, hires)'],
  rel:[{},'career','relations between powers, by pair'],
  op:[{},'career','opinion of the program, by power'],
  nat:[{},'career','nationalism, by power (absent: the archetype\'s)'],
  riv:[undefined,'career','the rival programs\' state, built by rivInit'],
  raceLost:[{},'career','firsts a rival took, by mission'],
  raceAnn:[{},'career','rival announcements already made, by mission'],
  giant:[undefined,'career','the commercial giant, made when it appears'],
  sanc:[{},'career','sanctions on us, by power: the day they lapse'],
  overR:[{},'career','overflight rights, by power: the day they lapse'],
  overNews:[{},'career','the last overflight protest, by power: its day'],
  hush:[0,'career','failures hushed up'],
  hushPen:[0,'career','the opinion owed for hushed-up failures'],
  demand:[null,'career','the leadership\'s demand for a spectacular'],
  cancelled:[false,'career','the program is being cancelled'],
  nextElection:[null,'career','the next election\'s day'],
  electionWarned:[undefined,'career','the 50-day election warning was given'],
  cycle:[0,'career','the commercial launch market, −0.75…0.75'],
  cyc:[null,'career','the market cycle\'s phase'],
  cycJ:[0,'career','the market\'s daily jitter'],
  comm:[0,'career','the commodity price cycle'],
  commPh:[null,'career','the commodity cycle\'s phase'],
  pressures:[{},'career','world pressure settings (debris: light…)'],
  // missions, contracts, decisions
  done:[{},'career','missions achieved, by id'],
  recs:[{},'career','the sponsor\'s records, per epoch (cover loss)'],
  staged:[{},'career','staged missions\' payments, by mission'],
  streak:[0,'career','clean-range streak'],
  flights:[0,'career','flights launched'],
  offers:[null,'career','the contract board (null: deal it)'],
  active:[[],'career','contracts taken'],
  cseq:[0,'career','the last contract id'],
  cdone:[0,'career','contracts completed'],
  back:[[],'career','contracts that come back to the board later'],
  disDone:[[],'career','disaster-imaging contracts done: posted, imaged'],
  stand:[{},'career','standing with each contract source (absent: 50)'],
  decisions:[[],'career','decisions waiting for the player'],
  dseq:[0,'career','the last decision id'],
  // know-how, industry, facilities
  atm:[{},'career','atmosphere bands sampled'],
  cert:[{},'career','parts\' certification from flights'],
  kh:[{},'career','know-how by part: use, regimes'],
  lines:[{},'career','production lines by part'],
  dev:[{},'career','development levels by part and goal'],
  devJob:[null,'career','the development job under way'],
  fac:[{},'career','facilities: level, building'],
  stand2:[null,'career','the test stand: ready, job'],
  studies:[{},'career','design studies done, by design'],
  studyQ:[[],'career','design studies under way'],
  compEra:[null,'career','the computer era last announced'],
  simH:[{},'career','simulator hours by design'],
  // fleet, network, debris
  sats:[[],'career','the registry: satellites and craft left in space'],
  satN:[0,'career','the last registry id'],
  stations:[[],'career','stations'],
  procs:[{},'career','flight procedures by design'],
  dispatch:[[],'career','dispatched launches'],
  dispN:[0,'career','the last dispatch id'],
  routes:[[],'career','satellite routines'],
  routeN:[0,'career','the last routine id'],
  navCov:[undefined,'career','navigation coverage, 0…1, when last measured'],
  labDays:[0,'career','station lab days, all time'],
  casc:[{},'career','debris bands in a cascade, by band'],
  frag:[undefined,'career','debris fragments per band, made on first use'],
  breakups:[[],'career','breakups in orbit'],
  // the astronauts (Q182, crew slice 1; sim/crew.js)
  crew:[[],'career','the roster: astronauts, their status, record and seniority'],
  crewN:[0,'career','the last astronaut id'],
  crewCls:[0,'career','classes selected'],
  crewNext:[null,'career','(Q626) the day the next astronaut class is selected'],
  crewFirst:[{},'career','the program\'s crewed firsts: the day, who flew them'],
  memorial:[[],'career','astronauts lost: who, when, the flight, the cause; hushed for a closed power'],
  requal:[null,'career','(Q183) crews stand down after a loss until a qualification flight: the cause, how far, skipped (a closed power); (Q624) whose rule, the whim, a company\'s losses'],
  crewLoss:[null,'career','(Q624) the day of the last crew loss: an open program\'s election within a term runs against it'],
  // logbook, debrief, the place
  log:[{},'career','the logbook\'s records'],
  lastDebrief:[undefined,'career','the last Debrief, kept with the save'],
  partList:[{open:[],seen:[]},'career','Assembly categories opened and mission parts examined (Q238)'],
  cardQ:[[],'career','missions done between flights whose unlock cards the desk has not shown yet (Q572)'],
  flyHeld:[null,'career','(R29b, D45) the registry vessel a flight from orbit took, as it was when control was taken: a reload mid-flight puts it back (Easy, Normal) or loses it (Hard)'],
  site:[undefined,'career','the launch site picked (absent: home\'s)'],
  // Selene's ground: rovers, science
  rvOut:[[],'career','rovers left in the field'],
  rvN:[0,'career','the last rover id'],
  wheelKm:[{},'career','km of testing per wheel'],
  selMarks:[undefined,'career','Recent Selene footpad impressions and engine wash in body-fixed metres'],
  sel:[undefined,'career','Selene science: spectra, panoramas, seismometers, quakes, the core'],
  // the player's library and preferences (questions 1 and 3 of the plan)
  designs:[undefined,'library','the player\'s rocket designs: saved, launched'],
  payloads:[undefined,'library','the player\'s payload designs'],
  rovers:[undefined,'library','the player\'s rover designs'],
  lvl:[undefined,'pref','difficulty (absent: Normal); the charter preselects it'],
  // the save itself
  ver:[undefined,'meta','the save\'s version (SAVE_V), written by the save'],
  newerSave:[undefined,'transient','set by the loader for a save from a newer game, then cleared']};
const progClone=v=>v!==null&&typeof v==='object'?JSON.parse(JSON.stringify(v)):v;
// a fresh program from the table; with keepFrom, its 'library' and 'pref' fields are carried over
function progFresh(keepFrom){const o={};
  for(const k in PROG_SCHEMA){const[d,keep]=PROG_SCHEMA[k];
    if(keepFrom&&(keep==='library'||keep==='pref')&&keepFrom[k]!==undefined){o[k]=progClone(keepFrom[k]);continue}
    if(keep==='meta'||keep==='transient'||d===undefined)continue;o[k]=typeof d==='function'?d():progClone(d)}
  return o}
// a new program (R1b): every career field back to its default (none survives: R17), the player's designs and the level
// kept (the new program's launch history starts empty), then the world built for it: the home power, the race, the
// board. `set`: fields chosen before the world is built (career.mjs: its seed and archetype). The title's New program,
// More's reset program and career.mjs's rows all start here.
function programNew(set){const F=Object.assign(progFresh(PROG),set||{});if(F.designs)F.designs.launched=[];
  for(const k of Object.keys(PROG))delete PROG[k];Object.assign(PROG,F);
  HOME=PROG.home||0;RIVALS=raceSchedule();REVERT0=null;FLOOR_HOLD=null;DEBRIEF_LAST=null;ensureBoard()}
// one serializer (R1c): the save, the revert and simulator snapshot taken at liftoff, a flight from orbit's, and the
// recorder all go through progJSON / progRestore. JSON loses some values without a word: Infinity and NaN become null,
// a function, Map, Set or typed array doesn't come back as itself, undefined in an array becomes null (R16: a Selene
// core bound of Infinity came back null and paid 132 M). progLossy(v) lists them by path; in tester mode progJSON says
// each new one once. Transient fields are never written.
const PROG_LOSSY=new Set();
function progLossy(v,p='PROG',out=[]){
  if(typeof v==='number'){if(!isFinite(v))out.push(`${p}=${v}`)}
  else if(typeof v==='function'||typeof v==='symbol'||typeof v==='bigint')out.push(`${p}: a ${typeof v}`);
  else if(v&&typeof v==='object'){
    if(v instanceof Map||v instanceof Set||v instanceof Date||ArrayBuffer.isView(v))out.push(`${p}: a ${v.constructor.name}`);
    else if(Array.isArray(v))v.forEach((x,i)=>x===undefined?out.push(`${p}[${i}]: undefined`):progLossy(x,`${p}[${i}]`,out));
    else for(const k in v)progLossy(v[k],`${p}.${k}`,out)}
  return out}
function progJSON(){const o={};for(const k in PROG)if(!(PROG_SCHEMA[k]&&PROG_SCHEMA[k][1]==='transient'))o[k]=PROG[k];
  if(TEST.on)for(const b of progLossy(o))if(!PROG_LOSSY.has(b)){PROG_LOSSY.add(b);console.warn('the save loses',b);if(HOOK.msg)HOOK.msg(`Tester: the save loses ${b}`)}
  return JSON.stringify(o)}
// back to a snapshot (progJSON's text, or a parsed save): every field the snapshot lacks goes
function progRestore(j){const p=typeof j==='string'?JSON.parse(j):progClone(j);for(const k of Object.keys(PROG))delete PROG[k];Object.assign(PROG,p)}
// ---- loading a save (R10, review 2026-11-09 § 2: `{"home":99}`, `{"done":null}`, `{"rel":null}` each threw on every reload,
// with no reset reachable). progLoad(j) is the one loader: the page (app/state.js, after migrateSave) and the recorder's
// replay (recLoad) both go through it. (1) progRepair puts back any field whose kind differs from its PROG_SCHEMA default
// (an object where the table has an object, a finite number where it has a number; a null default takes anything), and
// a home that is no power. (2) progDerive: what the SIM builds from a save (HOME, the rivals' schedule, the board).
// (3) progProbe: one day of the world run on the save with news, messages and saves muted, then put back exactly, so a
// save that would throw in the first frame throws here instead. If any step throws, PROG is a new program and the error
// is returned (the page keeps the bad text as a backup and says so); null means loaded. PROG_REPAIRED names the repairs.
let PROG_REPAIRED=[];
const progKind=v=>v===null?'null':Array.isArray(v)?'array':typeof v==='number'?(isFinite(v)?'number':'nonfinite'):typeof v;
function progRepair(){const out=[];
  for(const k in PROG_SCHEMA){if(!(k in PROG))continue;const d=PROG_SCHEMA[k][0];if(d===null||d===undefined||typeof d==='function')continue;
    const want=progKind(d),got=progKind(PROG[k]);if(got!==want){out.push(`${k} (${got})`);PROG[k]=progClone(d)}}
  if(PROG.selMarks!==undefined){
    const a=PROG.selMarks;
    PROG.selMarks=Array.isArray(a)?a.filter(m=>Array.isArray(m?.p)&&m.p.length===3&&m.p.every(Number.isFinite)&&
      Number.isFinite(m.r)&&m.r>=0&&m.r<=4.5&&Number.isFinite(m.k)&&m.k>=0&&m.k<=1).slice(-96):[];
    if(!Array.isArray(a)||a.length!==PROG.selMarks.length)out.push('selMarks')
  }
  if(PROG.home!=null&&!(Number.isInteger(PROG.home)&&POWERS[PROG.home])){out.push(`home (${PROG.home})`);PROG.home=PROG_SCHEMA.home[0]}
  return out}
function progDerive(home){for(const q of PROG.sats||[])delete q.docked;debRestore();   // the last Debrief comes back (Q100)
  HOME=home??PROG.home??0;if(PROG.home!=null||PROG.homeArch)RIVALS=raceSchedule();ensureBoard();
  if(!isFinite(PROG.funds))PROG.funds=FUNDS0;if(!isFinite(PROG.day))PROG.day=0;PROG.rel=PROG.rel||{};PROG.op=PROG.op||{}}
function progProbe(home){const snap=progJSON(),H={news:HOOK.news,msg:HOOK.msg,save:HOOK.save,log:HOOK.log},tr={};   // (transient fields, newerSave, aren't in the snapshot: kept aside)
  for(const k in PROG)if(PROG_SCHEMA[k]&&PROG_SCHEMA[k][1]==='transient')tr[k]=PROG[k];
  HOOK.news=HOOK.msg=HOOK.save=HOOK.log=()=>{};
  try{advanceDays(1)}finally{Object.assign(HOOK,H);progRestore(snap);progDerive(home);Object.assign(PROG,tr)}}
// (R1d) A save loads onto every row's default (progFresh), then PROG's starting literal (so a save from before `wseed`
// keeps world 12345, as it always loaded), then the save: an old save gets every field, and a field read with `||d` no longer
// needs its `||` (retire them lazily, by lane, as files are touched; platform-6 keeps the ones left equal to the table).
// Absent and default read alike everywhere (audit 2026-11-11, notes/platform.md v1.310). Fields this game doesn't know
// (a newer build's, or a removed one's) are kept as they are and named in the tester's log (PROG_UNKNOWN).
let PROG_UNKNOWN=[];
function progLoad(j,home){PROG_REPAIRED=[];PROG_UNKNOWN=[];
  try{const p=typeof j==='string'?JSON.parse(j):j;PROG_UNKNOWN=p&&typeof p==='object'?Object.keys(p).filter(k=>!(k in PROG_SCHEMA)):[];
    progRestore(Object.assign(progFresh(),structuredClone(PROG_BASE),p));PROG_REPAIRED=progRepair();
    // Before Q238 there was no seen history. Keep the last report and pending desk
    // grants discoverable without flagging the entire back catalogue on an old save.
    if(!p.partList){
      const cards=PROG.lastDebrief?.cards,recent=new Set(Array.isArray(cards)?cards.filter(c=>c?.k==='part').map(c=>c.id):[]);
      PROG.partList.seen=Object.keys(PART_GATE).filter(k=>PROG.done[PART_GATE[k]]&&!recent.has(k)&&!PROG.cardQ.includes(PART_GATE[k]))}
    progDerive(home);progProbe(home);
    if(PROG_UNKNOWN.length)logEv('save',`the save has fields this game doesn't know, kept: ${PROG_UNKNOWN.join(', ')}`);return null}
  catch(e){progRestore(PROG_BASE);programNew();return e}}   // (from the base: the bad save's designs could throw in programNew too)
// ---- the program calendar, in Tellus days (8 h, one turn of the planet). Stacking a rocket takes days (bigger, longer);
// flying takes its flight time; the world moves on in between: relations drift, opinion fades back toward neutral.
const DAY_S=2*Math.PI/TELLUS.rot,YEAR_D=400,prepDays=cost=>5+cost/2;
// R19: the one formula each for a launch's operations fee and its stacking days (missionTick, dispatch, supply runs,
// Rollout and career.mjs all call these; no copies)
const opsOf=cost=>OPS_FIX+OPS_FRAC*cost,stackDays=(cost,v)=>prepDays(cost)*(1+0.5*(1-khVessel(v)))*FAC.hall.eff[facLv('hall')];
const fmtDate=d=>`Year ${1+Math.floor(d/YEAR_D)}, day ${1+Math.floor(d%YEAR_D)}`;
// the world moves in pieces that end on whole days (Q526): the piece that reaches day n rolls that day's dice (worldTick).
// halt() (advanceTo's) can end the wait after a piece: on the day a decision came. The orbits then move once over the
// whole span, as before (their steppers and a cruise's encounter search don't give the same answer cut in pieces)
function advanceDays(d,halt){if(!(d>0))return;const t0=PROG.day,t1=t0+d;
  while(PROG.day<t1){const a=PROG.day,n=Math.floor(a+1e-9)+1,b=t1<n?t1:n;PROG.day=b;worldTick(b-a,b>=n-1e-9?n:null);if(halt&&b<t1&&halt())break}
  const T0=t0*DAY_S,T1=PROG.day*DAY_S;orbTick(T0,T1);rvFieldTick(T0,T1);rvFieldSci(T0,T1);seisTick(T0,T1);crewClassTick();crewCourseTick()}
// ---- the tester menu (tester session; PLAYTEST #1). Cheats for playtesting, all off unless the page is opened with ?tester;
// then the program saves to its own slot (PROG_KEY), so a real career is never read or written. Each flag is read in one
// place: money → testTopUp (the frame loop and testAdvance call it), kh → khUse/certOf, tools → toolOK, nofail → igniteOK,
// fast → the stacking days in missionTick, fuel → physStep's tank draw and rcsStep's gas (Q542). Epochs, the date and
// finishing jobs are actions, not flags; so is a start in orbit (placeCraft, sim/space.js): its flight has R.tester and
// earns nothing (missionTick skips the career's checks; missionEnd discards it whole, as a revert).
const TEST={on:false,money:false,kh:false,tools:false,nofail:false,fast:false,log:false,record:false,fuel:false},TEST_FUNDS=1e5;
// the tester's log (QUEUE Q265, PLAYTEST #65): with TEST.log on, logEv(kind, text) keeps a line (sim time, world day) in LOG
// and hands it to HOOK.log (app/testlog.js: the panel, the console, the download). Off, it returns at once, so the SIM
// can call it anywhere. Kinds: stage, contact, heat, pay, msg, destroyed, news, money, contract, mission, save, tester, error (app/fault.js).
const LOG=[],LOG_MAX=5000;
function logEv(kind,text){if(!(TEST.on&&TEST.log))return;const e={t:simT,day:PROG.day||0,kind,text};LOG.push(e);
  if(LOG.length>LOG_MAX)LOG.splice(0,LOG.length-LOG_MAX);HOOK.log(e)}
function testTopUp(){if(TEST.on&&TEST.money&&!(PROG.funds>=TEST_FUNDS))PROG.funds=TEST_FUNDS}
// an epoch's missions open when the earlier epochs are done: mark those done (flagged test:true) and clear any later ones
function testEpoch(n){for(const M of MISSIONS){const d=PROG.done[M.id];
    if(M.ep<n&&!d)PROG.done[M.id]={flight:PROG.flights,day:PROG.day,test:true};else if(M.ep>=n&&d)delete PROG.done[M.id]}
  if(n>1)PROG.streak=Math.max(PROG.streak||0,3)}
// the world date moves a day at a time, so every daily rule (budget, elections, news, rivals, eras) runs as in play
function testAdvance(days){const end=PROG.day+days;while(PROG.day<end-1e-9){advanceDays(Math.min(1,end-PROG.day));testTopUp()}}
// every job in progress (facility, design bureau, test stand, production line, trajectory study) finishes now
function testFinishJobs(){const D=PROG.day;for(const id in PROG.fac||{}){const b=PROG.fac[id].building;if(b)b.ready=D}
  if(PROG.devJob)PROG.devJob.end=D;const S2=PROG.stand2;if(S2){S2.ready=Math.min(S2.ready,D);if(S2.job)S2.job.end=D}
  for(const k in PROG.lines||{}){const L=PROG.lines[k];if(L.ready>D)L.ready=D}for(const j of PROG.studyQ||[])j.end=D;
  advanceDays(1e-6)}
// QUEUE Q16. Any date: forward runs the days as above; back moves only the calendar (what happened stays, and dated
// things such as deadlines and jobs are further off). Funds: an exact number, which turns infinite money off.
function testGoto(day){day=Math.max(0,+day);if(!isFinite(day))return false;if(day>PROG.day)testAdvance(day-PROG.day);else PROG.day=day;return true}
function testFunds(m){m=+m;if(!isFinite(m))return false;TEST.money=false;PROG.funds=m;return true}
// a computing era: the date runs on until the era reaches the program (its lag depends on the power, and moves with the
// world), so the era stays what the date says; gives up after 60 years
function testEra(j){const cap=PROG.day+60*YEAR_D;while(compEra()<j&&PROG.day<cap)testAdvance(1);return compEra()>=j}
// one mission done or not, flagged test:true like the epoch picker's
function testMission(id,on){if(!MISSIONS.some(M=>M.id===id))return false;if(on){if(!PROG.done[id])PROG.done[id]={flight:PROG.flights,day:PROG.day,test:true}}else delete PROG.done[id];return true}
// QUEUE Q161: debris by hand (v1.83's bands). A breakup or an ASAT test at a chosen height puts fragments in the bands
// (breakup/asatTest, sim/space.js); clutter adds n dead 2 t stages near that height on random planes, the population a
// cascade needs. Heights below the air are refused (it would take them at once).
function testBreakup(km,t){const h=+km*1e3,m=+t*1e3;if(!(h>TELLUS.atm)||!(m>0))return 0;const n=breakup(h,m);
  HOOK.news(`Tester: a ${+t} t breakup at ${+km} km: about ${Math.round(n).toLocaleString('en')} fragments of 1 cm and more`,'warn');return n}
function testAsat(km){const h=+km*1e3;if(!(h>TELLUS.atm))return 0;const P=POWERS.find((p,i)=>i!==HOME)||POWERS[0];return asatTest(P.name,h)}
function testClutter(n,km){const h=+km*1e3;n=Math.round(+n);if(!(h>TELLUS.atm)||!(n>0))return 0;const s=newShip(['t8','kestrel']),sh=shapeOf(s.parts.filter(p=>p.on),false),L=[];
  let x=((PROG.satN||0)*7919+n)%2147483646+1;const rnd=()=>((x=(x*16807)%2147483647)/2147483647),unit=()=>{const z=2*rnd()-1,a=6.2832*rnd(),c=Math.sqrt(1-z*z);return[c*Math.cos(a),z,c*Math.sin(a)]};
  for(let k=0;k<n;k++){const R=TELLUS.R+h+(rnd()-.5)*50e3,u=unit(),vd=norm(cross(u,unit()));
    L.push({rec:null,body:TELLUS,r:mul(u,R),v:mul(vd,Math.sqrt(TELLUS.mu/R)),t:0,q:[0,0,0,1],shape:sh,cm:s.cm.slice(),mass:2000,name:'Kestrel stage'})}
  return junkAdd(L,PROG.day*DAY_S)}
const TOURISTS=['a retired dentist','a lottery winner','a famous chef','an influencer','a philosophy professor','a very excited grandmother','a pop star','a shipping magnate'];
const CERT0=0.7,G_LIM=8,CABIN_MAX=330,AIR_S=4*3600,PETS=['Biscuit','Pickles','Comet','Mitzi','Noodle','Major Tom','Pepper','Dumpling'];
const kinOf=k=>(PARTS[k]&&PARTS[k].kin)||k;   // a side form shares its inline part's record (vehicle, Q337)
const certOf=k=>TEST.kh?1:Math.min(1,PROG.cert[kinOf(k)]??cert0(kinOf(k)));   // (tester: fully certified)
const ATM_BANDS=Math.ceil(TELLUS.atm/1e4),BANDS=[...Array(ATM_BANDS).keys()];
const atmU=h=>{const k=Math.floor(h/1e4);return k>=0&&k<ATM_BANDS&&!PROG.atm[k]?0.25:0};
const NYX_TRACK_H=12,TV_RATE=0.4,NAV_MIN=0.95,NAV_WAIT=1800;
// (R18, W47) a market saturates: each further satellite selling into it (TV for the capital, imagery) adds MKT_K of the
// one before, so n satellites earn (1−K^n)/(1−K) of one (K=0.5: 5 earn 1.94×, never more than 2×); each gets the mean share
const MKT_K=0.5,mktShare=n=>n>1?(1-MKT_K**n)/((1-MKT_K)*n):1;
const STAT_R=Math.cbrt(TELLUS.mu*(DAY_S/(2*Math.PI))**2);   // stationary orbit radius (a day-long period)   // hours of tracking where Nyx's pull matters, to weigh it (bodies session)
const LOADS_Q=20000;   // the structural test's bar (W50, Q577: 25 kPa before; the builder's design case stays 25)
const MISSIONS=[
  {id:'weather',pay:15,ep:1,name:'Above the weather',brief:'An instrument package above 10 km, home under a parachute.',
   win:'first data from above the clouds',ok:R=>R.recSci&&R.apex>=1e4},
  {id:'air',pay:25,ep:1,name:'Measure the air',brief:'Recover instrument packages from every 10 km band up to 40 km.',
   win:'the lower atmosphere is mapped',ok:()=>[0,1,2,3].every(k=>PROG.atm[k]),prog:()=>`${[0,1,2,3].filter(k=>PROG.atm[k]).length}/4 bands`},
  {id:'loads',pay:20,ep:1,name:'Structural test flight',brief:'An instrument package through max-q of 20 kPa or more.',
   win:'the engineers finally have numbers',ok:R=>R.sciQ>=LOADS_Q},
  {id:'range',pay:30,ep:1,name:'Range certification',brief:'Three flights in a row that drop stages, all clear of towns.',
   win:'the range is certified for bigger rockets',ok:()=>PROG.streak>=3,prog:()=>`${PROG.streak}/3 clean flights`},
  {id:'beeper',pay:60,ep:2,req:['weather','loads'],name:'The beeper',brief:`An instrument package in a stable orbit (periapsis above ${(TELLUS.atm/1e3).toFixed(0)} km).`,
   win:'something of ours goes round the world',ok:R=>R.orbitSci},
  {id:'hop',pay:50,ep:2,req:['weather','loads'],name:'Passenger: the hop',brief:`A biocapsule to space (${(TELLUS.atm/1e3).toFixed(0)} km) and home safe: under ${G_LIM} g (1 s average), cabin under ${CABIN_MAX} K, joints within their certified ratings.`,
   win:'the passenger is fine, and very famous',ok:R=>R.landed&&R.bioOK&&R.bioSpace&&R.approved},
  {id:'orbiter',pay:100,ep:2,req:['hop'],name:'Passenger: one orbit',brief:`A biocapsule round one full orbit and home safe, within ${AIR_S/3600} h of air; the same limits.`,
   win:'a passenger has gone round the world and come home',ok:R=>R.landed&&R.bioOK&&R.bioOrbits>=1&&R.approved},
  {id:'lift1',pay:40,ep:2,req:['beeper'],name:'Heavy lift I',brief:'Half a tonne of mass simulators in a stable orbit.',win:'0.5 t in orbit',ok:R=>R.lift>=0.5-1e-9},
  {id:'lift2',pay:80,ep:2,req:['lift1'],name:'Heavy lift II',brief:'Two tonnes of mass simulators in a stable orbit.',win:'2 t in orbit, a record',ok:R=>R.lift>=2-1e-9},
  // epoch 3, utility (bodies session): satellites that do a job. Flight missions read outThere(); world ones (world:true)
  // are checked between flights by utilTick(), from the registry.
  {id:'wxsat',pay:80,ep:3,req:['beeper'],name:'Weather satellite',brief:'A camera and an antenna in a stable polar orbit (inclined 80–100°).',
   win:'the whole planet\'s weather, every day',ok:R=>R.weather},
  {id:'tv',pay:120,ep:3,req:['wxsat'],name:'TV for the capital',brief:`An antenna in a stationary orbit (${(STAT_R/1e3-TELLUS.R/1e3).toFixed(0)} km up, period one day to 0.2 %, nearly circular, under 2°), 15°+ up in the capital's sky. Pays ${TV_RATE}M a day while it stays.`,
   win:'the capital watches the launch on TV',ok:R=>R.tv},
  {id:'diswatch',pay:60,ep:3,req:['wxsat'],world:true,name:'Disaster watch',brief:'Pictures of a disaster within 12 hours of the call: a camera satellite with an antenna, a ground station in reach.',
   win:'pictures before the evening news',ok:()=>false,okW:()=>(PROG.disDone||[]).some(x=>x.t-x.posted*DAY_S<=12*3600)},
  {id:'nav',pay:150,ep:3,req:['tv'],world:true,name:'Navigation constellation',brief:`Satellites with antennas, so one passes 10°+ up within half an hour anywhere on Tellus (${NAV_MIN*100}% of places and moments).`,
   win:'nobody need ever be lost again',ok:()=>false,okW:()=>navCover(PROG.day*DAY_S)>=NAV_MIN,prog:()=>PROG.navCov!=null?`${(PROG.navCov*100).toFixed(0)}% covered`:''},
  // the first station (QUEUE Q163; Q9's plan slice 2, W22 default 1: firsts, not contracts; not in the race): judged
  // between flights on the registry's stations (stationOf), so it can be built over several flights
  {id:'station1',pay:80,ep:3,req:['tv'],world:true,name:'A station',brief:'A habitat module in a stable orbit with two free docking ports.',
   win:'a house in the sky',ok:()=>false,okW:()=>!!stFind(s=>s.berths>0&&s.ports>=2)},
  // (Q577) a crew flies only after the max-q abort (R.crewed), so A crew aboard waits for it: it used to open with the station
  {id:'stationcrew',pay:100,ep:3,req:['station1','maxqabort'],world:true,name:'A crew aboard',brief:'A crew docked and living aboard our station.',
   win:'the lights are on',ok:()=>false,okW:()=>!!stFind(s=>s.crew>0)},
  {id:'stationlab',pay:90,ep:3,req:['stationcrew'],world:true,name:'A lab in orbit',brief:'A laboratory module on our crewed station.',
   win:'science between the stars',ok:()=>false,okW:()=>!!stFind(s=>s.labs>0&&s.crew>0)},
  {id:'station30',pay:120,ep:3,req:['stationlab'],world:true,name:'Thirty days aboard',brief:'Thirty crewed days on our station, with supplies to live on.',
   win:'people live in space',ok:()=>false,okW:()=>!!stFind((s,q)=>(q.crewDays||0)>=30),prog:()=>{const x=stFind(s=>s.crew>0);return x?`${Math.floor(x.q.crewDays||0)} of 30 days`:''}},
  // epochs 4–5, "out there" (bodies session): the Selene ladder, then Nyx. outThere() below reads them off the flight.
  {id:'farside',pay:240,ep:4,req:['wxsat','lift2'],name:'The far side',brief:'Photograph Selene\'s sunlit far side (a camera within three Selene radii) and get the pictures home.',
   win:'the first pictures of a side nobody has seen',ok:R=>R.farSent},
  {id:'selimp',pay:240,ep:4,req:['farside'],name:'Impactor',brief:'Crash an instrument package with an antenna into Selene\'s near side.',
   win:'telemetry to the very end, then silence',ok:R=>R.selImpact},
  {id:'selland',pay:250,ep:4,req:['selimp'],name:'Soft landing on Selene',brief:'Land an instrument package with an antenna on Selene\'s near side, under 4 m/s.',
   win:'a machine of ours stands on another world',ok:R=>R.selLand},
  {id:'selsample',pay:400,ep:4,req:['selland'],name:'Sample return',brief:'Land an instrument package on Selene, then bring it back to Tellus and recover it.',
   win:'a handful of Selene on a lab bench',ok:R=>R.selSampled&&R.landed&&R.recSci},
  {id:'padabort',pay:60,ep:4,req:['orbiter'],name:'Pad abort test',brief:'Abort from the pad (Backspace): the tower lifts a capsule of dummies high enough for its chute, under 8 g; it lands intact.',
   win:'the tower works from a standing start',ok:R=>R.abort&&R.abort.alt<200&&R.capHome&&R.cgMax<=G_LIM},
  {id:'maxqabort',pay:90,ep:4,req:['padabort'],name:'Max-q abort test',brief:'Abort in flight at 15 kPa or more; the capsule home intact, under 8 g. Then crews fly.',
   win:'the escape system is qualified for people',ok:R=>R.abort&&R.abort.q>=15000&&R.capHome&&R.cgMax<=G_LIM},
  {id:'crewaround',pay:440,ep:4,req:['maxqabort','farside'],name:'Crew around Selene',brief:`A crew of two into Selene's sphere of influence and home safe: under 8 g, cabin under ${CABIN_MAX} K, 10 days of air.`,
   win:'the first people to see the far side',ok:R=>R.crewed&&R.crewOK&&R.crewSel&&R.capHome},
  {id:'crewland',pay:600,ep:4,req:['crewaround','selland'],name:'Crew on Selene',brief:'Land a crew on Selene (under 4 m/s), then bring them home safe, same limits.',
   win:'footprints on Selene',ok:R=>R.crewed&&R.crewOK&&R.crewSelLand&&R.capHome},
  {id:'nyxfind',pay:240,ep:5,req:['farside'],name:'Something out there',brief:`Track an instrument package with an antenna for ${NYX_TRACK_H} h where Nyx pulls a thousandth of Tellus or more, on a flight launched for it.`,
   win:'Nyx weighed, and its orbit on the map',ok:R=>R.nyxFound},
  {id:'nyxfly',pay:240,ep:5,req:['nyxfind'],name:'Nyx flyby',brief:`Fly into Nyx's sphere of influence with a camera and an antenna.`,
   win:'a dark, cratered rock, close up',ok:R=>R.nyxFly},
  {id:'nyxorb',pay:250,ep:5,req:['nyxfly'],name:'An orbit that lasts',brief:`An instrument package in orbit around Nyx for two of Nyx's orbits (${(4*Math.PI/NYX.n/3600).toFixed(0)} h).`,
   win:'an orbit around Nyx that lasts',ok:R=>R.nyxOrbT>=4*Math.PI/NYX.n},
  {id:'nyxland',pay:300,ep:5,req:['nyxfly'],name:'Landing on Nyx',brief:`Land an instrument package on Nyx under 3 m/s.`,
   win:'a lander on the dark moon',ok:R=>R.nyxLand},
];
// ---- "out there" (bodies session): what the Selene and Nyx missions read from a flight. Line of sight and sunlight are
// geometry on the bodies we already have; Nyx's discovery is tracking residuals, i.e. time spent where its pull matters.
function seesTellus(s){if(s.body===TELLUS)return true;const P=mul(bodyRel(s.body,simT)[0],-1),d=sub(P,s.r),L=len(d),u=mul(d,1/L),t=-dot(s.r,u);   // Tellus from the craft, past the body it's at
  return!(t>0&&t<L&&len(madd(s.r,u,t))<s.body.R)}
const nearSide=(b,r)=>dot(norm(r),norm(mul(bodyRel(b,simT)[0],-1)))>0;   // a point on b facing Tellus
// the capital: the home power's biggest city; does a satellite at r (absolute frame, program time T) sit 15° up in its sky?
const capital=()=>CITIES.filter(c=>c.power&&c.power.i===HOME).sort((a,b)=>b.pop-a.pop)[0]||CITIES[0];
function capSees(r,T,minEl=15){const c=capital(),pf=rotY(r,-absTh(T)),d=sub(pf,mul(c.u,TELLUS.R));return dot(norm(d),c.u)>=Math.sin(minEl*Math.PI/180)}
// (vehicle, Q454) when to burn for a stationary orbit over the capital: the far point of a transfer begun at r is opposite r,
// half a transfer later, and the planet turns meanwhile, so the burn's place picks the longitude. From a low, nearly circular,
// nearly equatorial orbit of Tellus: {dt (s from now to the burn's middle), r (where, Tellus frame), dv (prograde, the first
// burn), city}; else null. Sampled along the next two orbits (one orbit sweeps 360° less the planet's turn).
function statXfer(s){if(!s.alive||s.landed||s.body!==TELLUS)return null;const B=TELLUS,el=elements(s.r,s.v,B.mu);
  if(!(el.e<0.05)||el.pe<B.R+B.atm||el.ap>0.6*STAT_R||Math.acos(clamp(el.h[1]/el.hl,-1,1))>10*Math.PI/180)return null;
  const c=capital(),cl=Math.atan2(c.u[2],c.u[0]),T0=progT(s),N=360,at=(t,nu)=>{const rr=el.p/(1+el.e*Math.cos(nu)),r=add(mul(el.P,rr*Math.cos(nu)),mul(el.Q,rr*Math.sin(nu))),a=(rr+STAT_R)/2,
      pf=rotY(mul(r,-1),-absTh(T0+t+Math.PI*Math.sqrt(a**3/B.mu)));return{r,rr,a,e:((Math.atan2(pf[2],pf[0])-cl)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI}};
  let pv=null;for(let i=0;i<=2*N;i++){const nu=el.nu+2*Math.PI*i/N,t=i%N?timeToNu(el,nu%(2*Math.PI))+Math.floor(i/N)*el.period:i/N*el.period,x=at(t,nu);
    if(pv&&(pv.x.e<0)!==(x.e<0)&&Math.abs(x.e-pv.x.e)<1){const f=-pv.x.e/(x.e-pv.x.e),nuB=pv.nu+f*(nu-pv.nu),tB=pv.t+f*(t-pv.t),y=at(tB,nuB);
      return{dt:tB,r:y.r,dv:Math.sqrt(B.mu*(2/y.rr-1/y.a))-Math.sqrt(B.mu*(2/y.rr-1/el.a)),city:c}}
    pv={x,nu,t}}
  return null}
// TV pays while the capital sees it 15° up all day round (six times through the day); its tilt may wander as long as that
// holds (space, MIDGAME § Satellites: station-keeping holds the orbit's size and shape, and in a stationary slot its
// longitude (statHold, Q521), not its tilt; tvTrim pulls the tilt back once). The mission that
// sets it up still asks for under 2° (outThere).
const isTV=(q,T)=>{if(!q.ant)return false;const el=elements(q.r,q.v,TELLUS.mu);
  return el.e<0.02&&Math.abs(el.period/DAY_S-1)<0.01&&[0,1,2,3,4,5].every(k=>{const t=T+k*DAY_S/6;return capSees(satAt(q,t)[0],t)})};
// navigation, Transit-style (a fix from one satellite's pass, as in the 1960s): the share of (place, moment) over the past
// day from which a satellite with an antenna will be at least 10° up within NAV_WAIT. 64 places spread evenly over the
// globe (a Fibonacci lattice), moments every 10 min. (Three in view at once almost everywhere would take ~12 satellites.)
const NAV_PTS=Array.from({length:64},(_,i)=>{const y=1-2*(i+.5)/64,r=Math.sqrt(1-y*y),a=i*2.39996323;return[r*Math.cos(a),y,r*Math.sin(a)]});
// navigation counts only satellites with power round the clock (Q27: a flat one can't hold a fix)
function navCover(T){const sats=satsUp().filter(q=>q.ant&&satDuty(q)>=1);if(!sats.length)return PROG.navCov=0;const s10=Math.sin(10*Math.PI/180),M=144,dtS=DAY_S/M,W=Math.round(NAV_WAIT/dtS);
  const vis=NAV_PTS.map(()=>new Uint8Array(M+W));
  for(let k=0;k<M+W;k++){const t=T-DAY_S+k*dtS,P=sats.map(q=>rotY(satAt(q,t)[0],-absTh(t)));
    NAV_PTS.forEach((u,j)=>{for(const p of P){const d=sub(p,mul(u,TELLUS.R));if(dot(d,u)>=s10*len(d)){vis[j][k]=1;break}}})}
  let ok=0;for(const v of vis){let next=Infinity;for(let k=M+W-1;k>=0;k--){if(v[k])next=k;if(k<M&&next-k<=W)ok++}}
  return PROG.navCov=ok/(M*NAV_PTS.length)}
// ---- obsolescence (QUEUE Q126, MIDGAME.md § Satellites: replacement is for upgrades, not repairs): a satellite keeps the
// computing era it was launched in (stamped at its first day up). Each era it falls behind, what it earns (TV, imagery)
// drops: one era behind 74 %, two 59 %. A new era makes a new satellite worth launching; servicing brings one up to date.
const OBS_K=0.35;
const satEra=q=>q.era??(q.era=compEra());
const satQual=q=>1/(1+OBS_K*Math.max(0,compEra()-satEra(q)));
function obsTick(){const E=compEra();for(const q of satsUp()){if(q.junk)continue;satEra(q);if(E>q.era&&(q.eraSeen??q.era)<E){q.eraSeen=E;const n=E-q.era;
  if(q.ant||q.cam)HOOK.news(`${COMP_ERAS[E].name} arrive: ${q.name} is ${n} generation${n>1?'s':''} behind, earning ${Math.round(satQual(q)*100)} %: replace or service it`,'warn')}}}
// between flights: TV pays while it's in the capital's sky; world missions are checked
// a station with its state, for the station firsts (Q163): the first registered craft whose stationOf passes f(s, q)
function stFind(f){for(const q of (typeof satsUp==='function'?satsUp():[])){if(q.junk||q.docked)continue;const s=typeof stationOf==='function'?stationOf(q):null;if(s&&f(s,q))return{q,s}}return null}
function utilTick(d){const T=PROG.day*DAY_S;obsTick();
  for(const q of satsUp()){const s=q.shape&&stationOf(q);if(s&&s.crew>0&&s.sup>0)q.crewDays=(q.crewDays||0)+d}   // crewed days aboard (Q163)
  const up=satsUp(),tvs=up.filter(q=>isTV(q,T)),kTV=mktShare(tvs.length);
  for(const q of up){const tv=tvs.includes(q);if(tv)income(d*TV_RATE*satQual(q)*satDuty(q)*kTV,'sats');if(q.tvOn&&!tv)HOOK.news(`${q.name} has drifted out of the capital's sky: the screens go grey`,'warn');q.tvOn=tv}
  for(const M of MISSIONS)if(M.world&&!PROG.done[M.id]&&missionOpen(M)&&M.okW())missionComplete(M,null)}
// Nyx's pull minus Tellus's reflex, as a fraction of Tellus's pull, at r (Tellus frame): what tracking can't explain without it
const nyxResidual=r=>{const R0=bodyRel(NYX,simT)[0],d=sub(r,R0),ac=add(mul(d,-NYX.mu/len(d)**3),mul(R0,-NYX.mu/len(R0)**3));return len(ac)*dot(r,r)/TELLUS.mu};
function outThere(s,dt,phys){const R=s.rec,b=s.body,on=k=>s.parts.some(p=>p.on&&p.d.kind===k&&!(p.dmg>=1)&&!(p.buried&&(k==='ant'||k==='cam'))),   // broken, or (Q508) an antenna or camera under a toppled hull: not working
    cam=on('cam'),ant=on('ant'),sci=on('sci'),toT=b.parent?norm(mul(bodyRel(b,simT)[0],-1)):null;
  // crew (epoch 4): people fly once the escape tower is qualified (the max-q abort); until then the capsule carries dummies,
  // whose g and cabin are measured all the same. Limits are the passenger's: 8 g (1 s average), a 330 K cabin; 10 days of air.
  {const cap=s.parts.find(p=>p.on&&p.d.crew);
    if(!R.crewInit){R.crewInit=1;R.crewed=!!cap&&!!PROG.done.maxqabort&&!requalHolds();R.requalFlight=!!cap&&!!PROG.done.maxqabort&&requalHolds();requalLaunch(R);   // (Q183) crews stand down after a loss: the capsule flies dummies and that flight can requalify
      R.crewOK=true;R.cg=0;R.cgMax=0;R.ccab=290;R.crewN=s.parts.reduce((a,p)=>a+(p.on&&p.d.crew||0),0)   // crewN: seats, for the Debrief (flow, Q191)
      if(R.crewed)boardCrew(s,R.day0??PROG.day,crewPick(s,R))}   // (Q182) named people, the most senior ready   // (Q606) the people are aboard their seats, as a vessel loaded from the registry has them: crewOn answers for both
    if(cap){if(phys&&s.alive){R.cg+=(s.gload-R.cg)*Math.min(1,dt/1);R.cgMax=Math.max(R.cgMax,R.cg)}R.ccab+=(cap.T-R.ccab)*Math.min(1,dt/(cap.d.ins||600));if(cap.dmg)R.airX=(R.airX||0)+dt*AIR_LEAK*cap.dmg;   // a damaged cabin leaks: air lost beyond the clock's (Q440)
      if(s.alive&&s.landed&&b===TELLUS)R.capHome=true;
      if(s.alive&&b===SELENE&&R.crewed&&R.crewOK){R.crewSel=true;if(s.landed&&(s.touchV||0)<4)R.crewSelLand=true}}
    if(R.crewed&&R.crewOK){const why=!s.alive||!cap?'were lost':R.cgMax>G_LIM?`were hurt by ${R.cgMax.toFixed(1)} g`:R.ccab>CABIN_MAX?`overheated (cabin ${R.ccab.toFixed(0)} K)`:simT+(R.airX||0)>CREW_AIR&&!R.capHome?'ran out of air':'';
      if(why){R.crewOK=false;R.crewWhy=why;const ids=unboardCrew(s),as=crewLose(ids.length?ids:(R.crew||[]).filter(id=>(crewById(id)||{}).status==='flying'),R,s);failHit(-20,'a crew was lost');
        HOOK.news(`${as.length?crewList(as):'The crew'} ${why}. The program stops to mourn and to ask how`,'bad');requalLoss(s,R,as)}}}   // (Q183) a hushed flight's loss leaves the old cause standing   // (Q182) named, in the memorial
  // epoch 3: a working orbit for the job (stable, coasting)
  if(b===TELLUS&&s.alive&&!s.landed&&ant&&!(s.throttle>0)&&(!R.weather&&cam||!R.tv)){const el=elements(s.r,s.v,b.mu);
    if(el.e<1&&el.pe>b.R+b.atm){const inc=Math.acos(clamp(el.h[1]/el.hl,-1,1))*180/Math.PI;
      if(cam&&inc>=80&&inc<=100)R.weather=true;
      if(Math.abs(el.period/DAY_S-1)<0.002&&el.e<0.01&&inc<2&&capSees(s.r,progT(s)))R.tv=true}}
  // Selene: far-side photos (sunlit ground below, the side away from Tellus), downlinked in line of sight or carried home
  if(b===SELENE&&s.alive&&!s.landed&&cam&&!R.farPhoto){const u=norm(s.r);if(len(s.r)<3*b.R&&dot(u,SUN_DIR)>0.1&&dot(u,toT)<-0.3){R.farPhoto=true;HOOK.msg('Far side photographed'+(ant?': downlink when Tellus is back in sight':''))}}
  // the pictures are FAR_BITS of slow-scan (Q172): in sight of Tellus they trickle down at the link's rate (~16 min from
  // Selene on one whip); carried home, they're developed on the ground
  if(R.farPhoto&&!R.farSent&&s.alive&&ant&&seesTellus(s)){if(!(R.lkT>=simT-1)){R.lkT=simT;R.lk=linkOf(s)}if(R.lk.ok)R.farGot=(R.farGot||0)+R.lk.rate*dt}
  if(R.farPhoto&&!R.farSent&&s.alive&&((R.farGot||0)>=FAR_BITS||b===TELLUS&&s.landed&&cam)){R.farSent=true;HOOK.news(`The first pictures of Selene's far side reach home`,'ok')}
  // (Q612) the named place a craft is down in (under 4 m/s, whole), and the crew's: the last one, noted at each touchdown
  if(b===SELENE&&s.alive&&s.landed&&(s.touchV||0)<4){if(!R.selDown){R.selDown=1;const P=placeAt(b,s.pf);if(P){R.selPlace=P.id;if(R.crewed&&R.crewOK)R.crewPlace=P.id}}}else if(R.selDown)R.selDown=0;
  if(!s.alive&&!R.hitDone&&b===SELENE){R.hitDone=true;if(sci&&ant){if(nearSide(b,s.r))R.selImpact=true;else HOOK.news('Our impactor hit the far side of Selene: nobody heard a thing','warn')}}
  if(s.landed&&s.alive&&b===SELENE&&sci){R.selSampled=true;if(!R.selLand&&ant&&(s.touchV||0)<4){if(nearSide(b,s.r))R.selLand=true;else if(!R.farLandNews){R.farLandNews=1;HOOK.news('Down on the far side of Selene, with no way to phone home','warn')}}}
  // Nyx: found by tracking; weighed on discovery (that logbook fact unlocks its orbit on the map and its encounter forecasts)
  // (economy: only a flight launched while nyxfind is open is tracked that closely, R.nyxLook; the farside flight's slow
  // transfer would otherwise find Nyx in passing. NOTES "Nyx is found by looking")
  if(s.alive&&sci&&ant&&R.nyxLook&&!(PROG.log&&PROG.log.nyx)&&(b===NYX||b===TELLUS&&nyxResidual(s.r)>=1e-3)){R.nyxTrack=(R.nyxTrack||0)+dt;
    if(R.nyxTrack>=NYX_TRACK_H*3600){R.nyxFound=true;logNote(s,'nyx',{m:NYX.mu/TELLUS.mu,pe:NYX.rMin,ap:NYX.rMax});HOOK.news(`Tracking residuals explained: a second moon, Nyx, weighed at ${(NYX.mu/TELLUS.mu*1e4).toFixed(1)}×10⁻⁴ of Tellus`,'ok')}}
  if(b===NYX){if(!R.logNyx){R.logNyx=1;logNote(s,'nyxreach',R.dv)}if(s.alive&&cam&&ant)R.nyxFly=true;
    if(s.alive&&!s.landed&&sci){R.nyxRun=(R.nyxRun||0)+dt;R.nyxOrbT=Math.max(R.nyxOrbT||0,R.nyxRun)}else R.nyxRun=0;
    if(s.landed&&s.alive&&sci&&(s.touchV||0)<3&&!R.nyxLand){R.nyxLand=true;logNote(s,'nyxland',R.dv)}}
  else R.nyxRun=0}
const missionOpen=M=>(M.req||[]).every(r=>PROG.done[r]);
// what completing mission `id` opens (QUEUE Q570, Caio 2026-11-11: "nothing on screen says so"): the missions whose last
// missing req it is, the contract types it gates (CT[k].req; some then also wait on the world, CT[k].open: a station to
// supply, a satellite to meet), the parts and rover parts it unlocks (PART_GATE, RV_GATE). Read against today's
// PROG.done with `id` counted done, so it answers before the mission (what it would open) and after (what it opened).
function opensOf(id){const has=r=>r===id||!!PROG.done[r];
  return{missions:MISSIONS.filter(M=>M.id!==id&&!PROG.done[M.id]&&(M.req||[]).includes(id)&&M.req.every(has)).map(M=>M.id),
    contracts:Object.keys(CT).filter(k=>CT[k].req===id),
    parts:Object.keys(PART_GATE).filter(k=>PART_GATE[k]===id&&PARTS[k]),
    rover:Object.entries(RV_GATE).flatMap(([kind,o])=>Object.keys(o).filter(k=>o[k]===id).map(k=>kind+':'+k))}}
// the same with names, for the screens: several missions' openings merged, each once. A mission another of `ids`
// already did doesn't count as opened. Each list [{id, t}] (t: the name to show)
function opensNames(ids){const o={missions:[],contracts:[],parts:[],rover:[]},add=(L,id,t)=>{if(!L.some(x=>x.id===id))L.push({id,t})},RVN={ch:RV_CH,wh:RV_WH,it:RV_IT};
  for(const id of ids){const x=opensOf(id);for(const m of x.missions)if(!ids.includes(m))add(o.missions,m,MISSIONS.find(M=>M.id===m).name);
    for(const k of x.contracts)add(o.contracts,k,CT_KIND[k]||k);for(const k of x.parts)add(o.parts,k,PARTS[k].name);
    for(const r of x.rover){const[kind,k]=r.split(':'),nm=((RVN[kind]||{})[k]||{}).name||k;add(o.rover,r,kind==='it'?`rover ${nm.toLowerCase()}`:nm)}}
  return o}
// one line of it: "3 missions · 8 kinds of contract · 7 parts" (full: each with its names); '' when it opens nothing
function opensLine(o,full){const n=(L,one,many)=>L.length?`${L.length>1?`${L.length} ${many}`:`1 ${one}`}${full?` (${L.map(x=>x.t).join(', ')})`:''}`:'';
  return[n(o.missions,'mission','missions'),n(o.contracts,'kind of contract','kinds of contract'),n([...o.parts,...o.rover],'part','parts')].filter(Boolean).join(' · ')}
function recNew(){return{launched:false,landed:false,ended:false,apex:0,sciQ:0,bands:{},orbit:false,orbitSci:false,lift:0,
  sf:{},bio:false,bioOK:true,bioWhy:'',bioSpace:false,bioOrbits:0,g:0,gMax:0,cabin:290,approved:true,drops:[],cert0:{},recSci:false,pet:'',
  apexSci:0,qPart:{},orb:null,landDist:Infinity,cdone:[],dv:0,newLog:[],qMax:0,far:0,vEntry:0,hotT:0,hotPart:'',khSeen:{}}}
// flight safety review: every joint within its certified rating in the builder's what-if cases (liftoff, max-q)
function safetyReview(sh){analyze(sh);let worst=0,wp=null;
  for(const p of sh.parts){if(!p.parent||!p.sk1)continue;const f=p.anaFrac/Math.min(certOf(p.sk1),certOf(p.sk2));if(f>worst){worst=f;wp=p}}
  return{ok:worst<=1,worst,p:wp}}
function missionTick(s,dt,phys){const R=s.rec;if(!R||R.ended)return;
  if(R.tester){if(s.leaks)leakTick(s,dt,phys);if(s.alive||s.fragIn)fragPass(s,dt);return}   // a tester start (Q542): the hazards, none of the pay, logbook or missions
  if(R.sim&&R.launched&&phys)R.simS=(R.simS||0)+dt;if(R.launched)stagedTick(s,R);   // economy: staged pay
  if(R.launched&&s.alive)rdvTick(s,R);   // economy: rendezvous contracts (Q180)
  if(R.launched&&s.alive&&R.crewInit)crewRdvTick(s);   // (Q458) a rendezvous with people aboard, for their qualification
  if(R.launched&&s.alive&&s.body===TELLUS)overTick(s,R,dt);   // economy: overflight (Q181)
  if(R.launched&&(s.alive||s.fragIn))fragPass(s,dt);   // space Q200: fragments rolled as you pass
  if(s.leaks)leakTick(s,dt,phys);   // space Q303: a holed tank leaks
  if(R.launched&&!R.endPf&&s.body===TELLUS&&(s.landed||!s.alive)){R.endPf=toPF(TELLUS,s.r,simT);R.endSci=R.lastSci}   // where it came down (landed or crashed)
  if(s.alive)R.lastSci=s.parts.some(p=>p.on&&p.d.kind==='sci');
  if(!R.launched&&!s.landed&&!R.deb0)R.deb0=debSnap();   // the debrief's "before" (flow session, UI slice 3)
  if(!R.launched){if(s.landed)return;REVERT0={R,prog:progJSON()};if(!R.sim)FLOOR_HOLD=R;if(s.stack)designLaunched(s.stack,s);/* vehicle: the design goes in the program's library */R.launched=true;R.nyxLook=missionOpen(MISSIONS.find(M=>M.id==='nyxfind'));R.open0=MISSIONS.filter(M=>!PROG.done[M.id]&&missionOpen(M)).map(M=>M.id);importNews(s);prodUnits(s);R.cost=vesselCost(s.parts).cost;R.ops=opsOf(R.cost);R.site=s.site?s.site.id:null;R.siteFee=s.site?siteAccessOf(s.site).fee||0:0;if(!R.sim)PROG.funds-=R.cost+R.ops+R.siteFee;R.prep=TEST.fast||R.watch||R.sim?0:stackDays(R.cost,s);R.launchPf=toPF(TELLUS,s.r,simT);R.studyWait=R.watch||R.sim?0:studyWait(s);R.padWait=R.watch||R.sim?0:padWait();advanceDays(R.studyWait+R.padWait);advanceDays(R.prep);if(!R.sim)advanceDays(Math.ceil(PROG.day-1e-9)-PROG.day);R.day0=PROG.day;{const n=R.sim?0:weatherHold(s);if(n){R.day0=PROG.day;R.scrubs=n}}if(ORB_ABS){ORB_T0=R.orbT0!=null?R.orbT0:R.day0*DAY_S;R.orbT0=ORB_T0;if(typeof recTape!=='undefined'&&recTape)recTape.orbT0=ORB_T0}   // wait for the daily launch window   (flow, Q43: a watched dispatch was stacked in the queue: no prep, pad or study wait)
    const bio=s.parts.find(p=>p.on&&p.d.kind==='bio');
    if(bio){R.bio=true;R.tourist=(PROG.active||[]).some(c=>c.src==='tour');R.pet=R.tourist?TOURISTS[PROG.flights%TOURISTS.length]:PETS[PROG.flights%PETS.length];const v=safetyReview(newShip(s.stack));R.approved=v.ok;
      if(!v.ok)HOOK.news(`Flight safety did not sign off: ${v.p.d.name} / ${v.p.parent.d.name} at ${(v.worst*100).toFixed(0)}% of certified. ${R.pet} flies anyway, unofficially`,'warn')}
    for(const p of s.parts)R.cert0[p.d.key]=certOf(p.d.key)}
  const b=s.body,h=len(s.r)-b.R,on=k=>s.parts.find(p=>p.on&&p.d.kind===k),sci=s.alive&&on('sci'),bio=s.alive&&on('bio');
  if(b===TELLUS&&h>b.atm&&!R.logSpace){R.logSpace=1;logNote(s,'space',R.dv)}
  if(b===SELENE&&!R.logSel){R.logSel=1;logNote(s,'selene',R.dv)}
  if(b===SELENE&&s.landed&&s.alive&&!R.logLand){R.logLand=1;logNote(s,'land',R.dv);logNote(s,'sg',SELENE.mu/dot(s.r,s.r))}   // a lander measures g
  const coast=!(s.throttle>0&&activeEngines(s).length);   // the period is read off an orbit the engines have stopped changing (space Q114, PLAYTEST #30)
  if(b===SELENE&&!s.landed&&!R.logSOrb&&coast){const e2=elements(s.r,s.v,b.mu);if(e2.e<1&&e2.pe>b.R+5000&&e2.ap<b.soi){R.logSOrb=1;logNote(s,'sorbit',{p:e2.period,alt:(e2.pe+e2.ap)/2-b.R})}}
  {const dT=len(b===TELLUS?s.r:add(s.r,bodyPos(b,simT)))-TELLUS.R;if(s.alive&&dT>R.far)R.far=dT}
  if(phys&&s.alive){if(s.qdyn>R.qMax)R.qMax=s.qdyn;for(const p of s.parts)if(p.on&&p.T>R.hotT){R.hotT=p.T;R.hotPart=p.d.name}
    if(b===TELLUS&&R.logSpace&&h<b.atm&&dot(s.v,s.r)<0){const sp=len(sub(s.v,surfVel(b,s.r)));if(sp>R.vEntry)R.vEntry=sp}}
  if(b===TELLUS){R.apex=Math.max(R.apex,h);if(sci&&h<b.atm&&h>=0)R.bands[Math.floor(h/1e4)]=1;if(sci&&h>R.apexSci)R.apexSci=h;if(sci&&h>AURORA_ALT&&Math.abs(norm(s.pf)[1])>Math.sin(AURORA_LAT))R.aurora=1}
  if(phys&&sci&&s.qdyn>0)for(const p of s.parts)if(p.on&&s.qdyn>(R.qPart[p.d.key]||0))R.qPart[p.d.key]=s.qdyn;   // the worst q each part flew through, instrumented
  if(phys&&s.thrust>0)R.dv+=s.thrust/s.mass*dt;   // Δv actually spent, for the logbook
  if(phys){for(const p of s.order)if(p.on){if(p.sf1>(p.wL||0))p.wL=p.sf1;const q=p.parent;if(p.sf2>(q.wL||0))q.wL=p.sf2}
    for(const p of s.parts)if(p.on){const f=p.T/p.d.Tmax;if(f>(p.wT||0))p.wT=f}
    if(R.launched)khMark(s,R)}
  if(phys&&sci){R.sciQ=Math.max(R.sciQ,s.qdyn);   // telemetry: the hardest each part aboard has been loaded
    if(!(R.lkT>=simT-1)){R.lkT=simT;R.lk=linkOf(s)}const SF=R.lk.ok?R.sf:(R.sfRec=R.sfRec||{});   // linked: straight down; otherwise to the recorder (terrain session)
    for(const p of s.order)if(p.on&&p.sk1){for(const[k,f]of[[p.sk1,p.sf1],[p.sk2,p.sf2]])if(f>(SF[k]||0))SF[k]=f}}
  // the recorder plays back once the link is back (Q172): TLM_BITS a reading at the link's rate, so a blackout's readings
  // come down after it; a package that comes home still brings all of them (missionEnd)
  if(s.alive&&R.sfRec&&!s.landed&&(R.lkT>=simT-1||(R.lkT=simT,R.lk=linkOf(s)))&&R.lk.ok){R.recB=(R.recB||0)+R.lk.rate*dt;
    for(const k in R.sfRec){if(R.recB<TLM_BITS)break;R.recB-=TLM_BITS;R.sf[k]=Math.max(R.sf[k]||0,R.sfRec[k]);delete R.sfRec[k]}if(!Object.keys(R.sfRec).length)R.recB=0}
  if(s.alive&&!s.landed&&b===TELLUS){const el=elements(s.r,s.v,b.mu);
    if(el.e<1&&el.pe>b.R+b.atm){if(!R.logOrbit){R.logOrbit=1;logNote(s,'orbit',R.dv)}if(!R.logPeriod&&coast){R.logPeriod=1;logNote(s,'period',{p:el.period,alt:(el.pe+el.ap)/2-b.R})}R.orbit=true;if(sci)R.orbitSci=true;R.orb={pe:el.pe-b.R,ap:el.ap-b.R,inc:Math.acos(clamp(el.h[1]/el.hl,-1,1))*57.29578,sci:!!sci};R.lift=Math.max(R.lift,s.parts.reduce((m,p)=>m+(p.on&&p.d.kind==='ballast'?p.d.m:0),0));
      if(bio&&R.bioOK)R.bioOrbits+=dt/el.period}}
  if(R.bio&&R.bioOK){let why='';
    if(!bio)why=s.alive?'was lost with its stage':'was lost with the vessel';
    else{if(phys){R.g+=(s.gload-R.g)*Math.min(1,dt/1);R.gMax=Math.max(R.gMax,R.g)}R.cabin+=(bio.T-R.cabin)*Math.min(1,dt/600);if(bio.dmg)R.bioAirX=(R.bioAirX||0)+dt*AIR_LEAK*bio.dmg;   // insulated: the cabin lags the skin by ~10 min
      if(h>b.atm)R.bioSpace=true;
      if(R.gMax>G_LIM)why=`was hurt by ${R.gMax.toFixed(1)} g`;else if(R.cabin>CABIN_MAX)why=`overheated (cabin ${R.cabin.toFixed(0)} K)`;else if(simT+(R.bioAirX||0)>AIR_S&&!s.landed)why='ran out of air'}
    if(why){R.bioOK=false;R.bioWhy=why;HOOK.news(`${R.pet} ${why}. The program pauses to reflect`,'bad');HOOK.msg(`Passenger ${why}`)}}
  // (Q616, D48) a package a hostile power keeps is not recovered. Beyond the ships' reach at sea it still counts (W57)
  if(s.landed&&!R.landed&&s.alive&&b===TELLUS){R.landed=true;R.recSci=!!sci&&recoveryOf(s,R).kind!=='kept';if(sci&&!R.recSci)HOOK.msg('Instruments down in a country that keeps them');R.landBiome=s.water?0:biomeAt(s.pf).id;R.landDist=Math.acos(clamp(dot(norm(s.pf),(s.site||SITES[0]).u),-1,1))*b.R;
    if(R.logSpace){if(R.vEntry>0)logNote(s,'entry',R.vEntry);logNote(s,'pad',R.landDist)}if(R.hotT>350)logNote(s,'heat',{T:R.hotT,part:R.hotPart});if(R.bio&&R.bioOK&&R.gMax>0)logNote(s,'paxg',R.gMax);
    if(sci){const ks=Object.keys(R.bands).filter(k=>!PROG.atm[k]);for(const k of ks)PROG.atm[k]=1;
      if(ks.length)HOOK.news(`Air samples from ${ks.map(k=>k*10+'–'+(+k+1)*10+' km').join(', ')} analysed: impact predictions tighten`,'ok')}
    if(R.bio&&R.bioOK)HOOK.news(`${R.pet} is home safe, and immediately asks for a snack`,'ok');HOOK.save()}
  outThere(s,dt,phys);missionEval(s)}
function missionEval(s){contractEval(s);if(PROG.demand&&(s.rec.firstNow||s.rec.bigContract))demandMet(s.rec.firstNow?'a first in the world':'a prestigious contract');for(const M of MISSIONS){if(PROG.done[M.id]||!missionOpen(M))continue;
  if(s.rec.open0&&!s.rec.open0.includes(M.id))continue;   // W11 (PLAYTEST #29): a mission counts only on a flight launched while it was open
  if(M.ok(s.rec,s))missionComplete(M,s.rec)}}
// a mission is done: pay it, move opinion, tell the world. rec is the flight's record, or null for a world mission
// ---- staged pay for long missions (design: NOTES "Time, long missions and communication"). A mission to another body
// pays a share when a flight is on course for it (its predicted trajectory enters the body's sphere of influence), a
// share on arrival (inside it), and the rest on completion: long missions pay along the way. Each share is paid once
// per mission, to the first open mission bound for that body (crewed ones only on a crewed flight), and an advance is
// kept if the flight then fails. Once missions fly in the background (sats registry), the same shares pay there.
const STAGE_PAY={bound:0.2,arrive:0.2};
for(const[id,to,crew]of[['farside','Selene'],['selimp','Selene'],['selland','Selene'],['selsample','Selene'],['crewaround','Selene',1],['crewland','Selene',1],
  ['nyxfly','Nyx'],['nyxorb','Nyx'],['nyxland','Nyx']]){const M=MISSIONS.find(x=>x.id===id);if(M){M.to=to;if(crew)M.crew=true}}
// only a mission open when this flight launched (R.open0; PLAYTEST #28): one that opens mid-flight wasn't flown for
const stagedMission=(B,R)=>MISSIONS.find(M=>M.to===B.name&&!PROG.done[M.id]&&missionOpen(M)&&(!R.open0||R.open0.includes(M.id))&&(!M.crew||R.crewed))||null;
const stagePaid=M=>((PROG.staged||{})[M.id]||{}).paid||0;
function stagePay(M,k,R){const st=PROG.staged[M.id],x=M.pay*STAGE_PAY[k];st[k]=1;st.paid=(st.paid||0)+x;income(x);debPaid(R,'stage',M.name,x);
  HOOK.news(k==='bound'?`Mission control: on course for ${M.to}. ${M.name} pays its first share (+${fmtM(x)})`:`Arrived at ${M.to}: ${M.name} pays its second share (+${fmtM(x)})`,'ok');HOOK.save()}
function stagedTick(s,R){if(!s.alive||s.landed)return;PROG.staged=PROG.staged||{};
  for(const B of[SELENE,NYX]){const M=stagedMission(B,R);if(!M)continue;const st=PROG.staged[M.id]||(PROG.staged[M.id]={});
    if(s.body===B){if(!st.bound)stagePay(M,'bound',R);if(!st.arrive)stagePay(M,'arrive',R);continue}
    if(st.bound||s.body!==TELLUS||simT-(R.boundT??-1e9)<30)continue;R.boundT=simT;   // (checked every 30 s of flight)
    const el=elements(s.r,s.v,TELLUS.mu);if(el.e<1&&el.ap<0.3*B.orb.a*(1-B.orb.e))continue;
    const P=predict(s);if(P&&P.some(L=>L.b===B))stagePay(M,'bound',R)}}
// flow, QUEUE Q167 (Q49 slice 4): a vessel still in flight between flights pays the same shares when it reaches the body
// (cruiseStep calls this as it enters a moon's sphere), for the missions open when its flight launched (q.open0, q.crewed:
// W11's rule, as stagedTick); entries registered before Q167 have no open0 and count for any open mission
function stagedCruise(q,B){PROG.staged=PROG.staged||{};const M=stagedMission(B,{open0:q.open0,crewed:q.crewed});if(!M)return;const st=PROG.staged[M.id]||(PROG.staged[M.id]={});
  if(!st.bound)stagePay(M,'bound',null);if(!st.arrive)stagePay(M,'arrive',null)}
// what arriving at B will pay a vessel in flight, for mission control and the timeline ('' if nothing)
function cruisePayNote(q,B){const M=B&&stagedMission(B,{open0:q.open0,crewed:q.crewed});if(!M)return'';const st=(PROG.staged||{})[M.id]||{},x=M.pay*((st.bound?0:STAGE_PAY.bound)+(st.arrive?0:STAGE_PAY.arrive));
  return x>0?`${M.name} pays ${fmtM(x)} on arrival`:''}
const stageNote=M=>M.to?` <span class="dim">· pays ${STAGE_PAY.bound*100}% on course, ${STAGE_PAY.arrive*100}% on arrival${stagePaid(M)?` (${fmtM(stagePaid(M))} paid)`:''}</span>`:'';
// the program's own triumphs in its archetype's voice (QUEUE Q165, POWERS.md § archetypes: mission control and news)
const OWN_TONE={openSuper:'Live on every channel; the press room erupts.',closedSuper:'The bulletin, read after the fact: "accomplished as planned."',
  rising:'The nation takes its place among the leaders.',frugal:'For less than a new motorway bridge, the science desk notes.',
  resource:'A world record, the palace announces, on the largest screen in the capital.',security:'State media: a successful test, the site reports.'};
function missionComplete(M,rec){PROG.done[M.id]={flight:PROG.flights+(rec?1:0),day:PROG.day};if(!rec)PROG.cardQ=[...(PROG.cardQ||[]),M.id];   // (Q572) done between flights: its unlock cards wait for the desk
  const lost=raceLost(M.id),racing=RACE.includes(M.id);if(racing&&lost==null)rivSpur(M.id);const pay=Math.max(0,M.pay*(racing?(lost!=null?0.5:1+2*flav(HOME).pri.prestige):1)-stagePaid(M));   // less what was paid along the way
    income(pay);debPaid(rec,'mission',M.name,pay,{first:racing&&lost==null,id:M.id});opAdd(HOME,racing&&lost==null?8*(0.5+natOf(HOME)):4);if(flav(HOME).money==='patronage'&&racing&&lost==null){PROG.funds+=25;HOOK.news('The leadership rewards the triumph: +25M','ok')}
    if(racing&&lost==null&&rec)rec.firstNow=true;for(const p of POWERS)if(p.i!==HOME)opAdd(p.i,1.5);
    HOOK.news(racing?(lost!=null?`✔ ${M.name}, second after ${POWERS[lost].name} (+${fmtM(pay)})`:`✔ FIRST IN THE WORLD: ${M.name}, ${M.win} (+${fmtM(pay)}). ${OWN_TONE[archOf(HOME)]||''}`):`✔ ${M.name}: ${M.win} (+${fmtM(pay)})`,'ok',racing&&lost==null?{kick:'First in the world',hl:M.name}:null);
    {const C=typeof chapterOf==='function'&&chapterOf(M.id);if(C&&C.capstone===M.id)HOOK.news(`Chapter ${C.n} complete: ${C.name}. ${C.question} Yes.`,'ok',{kick:`Chapter ${C.n} complete`,hl:C.name})}   // (Q479) a new chapter, the papers' poster too
    HOOK.done({k:'mission',id:M.id,name:M.name,win:M.win||'',pay,first:racing&&lost==null,second:racing&&lost!=null?POWERS[lost].name:'',flight:!!rec});HOOK.save()}   // (Q569) the notice, its own lane
// ---- overflight (QUEUE Q181, W23; NOTES § "Plan: overflight politics"): **low flight only.** While the vessel is below
// OVER_H, not yet in orbit (its periapsis inside the atmosphere: an ascent, a hop, a descent) and within OVER_D of its
// launch point, whose land is under it is sampled about once a second (R.over). Orbit is free to pass over, whatever its
// height (the world has accepted that since the first satellite; the stock Orbiter circles at 100–120 km), and so is
// anything higher or farther out;
// home and the site's host don't count. W23: any foreign land, scaled by the relationship: an ally (relation ≥ 0.5)
// doesn't mind; at relation 0 a third of the cost; at −1 the whole of it (opinion −3, relation −0.03); a security state ×2.
// One protest headline per power per program year. Far smaller than a stage falling on its land (−5, −0.06).
const OVER_H=150e3,OVER_D=1000e3,OVER_OP=3,OVER_REL=0.03;
function overTick(s,R,dt){R.overT=(R.overT||0)+(dt||0);if(R.overT<1)return;R.overT=0;if(!R.launchPf||len(s.r)-TELLUS.R>OVER_H||elements(s.r,s.v,TELLUS.mu).pe-TELLUS.R>TELLUS.atm)return;
  const pf=toPF(TELLUS,s.r,simT);if(Math.acos(clamp(dot(norm(pf),norm(R.launchPf)),-1,1))*TELLUS.R>OVER_D)return;
  const p=powerAt(pf),host=(SITES.find(t=>t.id===R.site)||{}).power;if(!p||p.i===HOME||p.i===host)return;(R.over||(R.over={}))[p.i]=1}
const overK=i=>clamp((0.5-relOf(HOME,i))/1.5,0,1)*(archOf(i)==='security'?2:1);
// overflight rights (Q380, W23: a decision from the start, and rivals may refuse): a year's consent from a power that
// minds (overK > 0), priced by how much it minds: OVER_FEE·(1 + 3c) M: 2M at relation 0, 4M at −1, 7M from a hostile security
// state. Refused under sanctions (either way), at relation OVER_NO or worse, and by a rival in the race on poor terms
// (relation < 0). With consent, flying low over it costs nothing (overEnd).
const OVER_FEE=1,OVER_NO=-0.5;
const overHave=i=>((PROG.overR||{})[i]??-1)>PROG.day;
function overQuote(i){const P=POWERS[i],c=overK(i);if(!P||i===HOME)return{ok:false,why:''};
  if(overHave(i))return{ok:false,have:true,why:`consent until day ${Math.floor(PROG.overR[i])}`};
  if(!(c>0))return{ok:false,why:`${P.name} doesn't mind: no consent needed`};
  if(sanctioned(i))return{ok:false,why:`${P.name} has sanctions on the program`};
  if(sanctioned(HOME))return{ok:false,why:`our own government's sanctions bar a deal with ${P.name}`};
  const r=relOf(HOME,i);if(r<=OVER_NO)return{ok:false,why:`${P.name} refuses: relations are too poor`};
  if(r<0&&PROG.riv&&PROG.riv[i])return{ok:false,why:`${P.name} refuses: a rival in the race won't wave our rockets through`};
  return{ok:true,why:'',fee:Math.round(OVER_FEE*(1+3*c)*10)/10}}
function buyOver(i){const q=overQuote(i);if(!q.ok||PROG.funds<q.fee)return false;PROG.funds-=q.fee;ledAdd('over',-q.fee);
  PROG.overR=PROG.overR||{};PROG.overR[i]=PROG.day+YEAR_D;HOOK.news(`${POWERS[i].name} grants a year's overflight rights: −${fmtM(q.fee)}`,'ok');HOOK.save();return true}
function overEnd(R){R.overK={};for(const k in R.over||{}){const i=+k;if(overHave(i)){R.overK[i]=-1;continue}const c=R.overK[i]=overK(i);if(!(c>0))continue;opAdd(i,-OVER_OP*c);
  const key=pairKey(HOME,i);PROG.rel[key]=clamp(relOf(HOME,i)-OVER_REL*c,-1,1);PROG.overNews=PROG.overNews||{};
  if(!(PROG.day-(PROG.overNews[i]??-1e9)<YEAR_D)){PROG.overNews[i]=PROG.day;HOOK.news(`${POWERS[i].name} protests a rocket flying low over its territory`,'warn')}}}
function missionDrop(s,verdict){if(s.rec&&!s.rec.ended)s.rec.drops.push(verdict)}
// a flight ends when it's reverted or abandoned; the range streak and the certification summary are settled then
// The player leaving a flight for another screen (Program, Assembly, Rover yard) ends it there: settled now, not at the
// next launch (fixes session, PLAYTEST #21). Once only: Revert or the next launch then find it settled (R.ended).
function flightLeave(s){return missionEnd(s)}
// ---- who may launch where (QUEUE Q6; the terrain session's gate siteAccessOf calls this): our own sites are free; a
// sea platform is a service with a fee; a consortium member's site is ours to share; any other power's site is leased,
// cheaper the better relations are, and refused under sanctions or when relations are hostile. The fee is charged at
// launch (missionTick) and kept as R.siteFee; R.site is the site's id.
const LEASE=6,SEA_FEE=4,LEASE_REL=-0.25;
function siteAccess(t){if(!t)return{ok:true,why:'',fee:0};
  if(t.kind==='sea')return{ok:true,why:'',fee:SEA_FEE,how:'platform service'};
  const p=t.power;if(p===HOME)return{ok:true,why:'',fee:0,how:'ours'};
  if(p==null)return{ok:false,why:`${t.name} belongs to no one: there is nobody to lease it from`,fee:0};
  const P=POWERS[p];if(sanctioned(p))return{ok:false,why:`${P.name} has sanctions on the program: ${t.name} is closed to us`,fee:0};
  if(sanctioned(HOME))return{ok:false,why:`Our own government's sanctions bar us from ${P.name}'s ${t.name}`,fee:0};
  if((own().st||{})[p]>0)return{ok:true,why:'',fee:0,how:`${P.root} is a member`};
  const r=relOf(HOME,p);if(r<LEASE_REL)return{ok:false,why:`${P.name} won't lease ${t.name} to us: relations are too poor`,fee:0};
  return{ok:true,why:'',fee:Math.round(LEASE*(1-0.5*r)*10)/10,how:`leased from ${P.root}`}}
// a failed attempt at the next step, mostly covered (W12, NOTES § "Epoch 1–2 pacing"): a flight on the priciest rocket
// yet that comes to nothing (no first, no contract, under a quarter back as refurbishment, not in orbit) gets COVER of its loss back
// from the sponsor, once per epoch (the newest epoch with firsts open: the step a new rocket goes for). Kept in PROG.recs so a new game resets it.
const COVER=0.75;
function coverLoss(s,R){const rc=PROG.recs||(PROG.recs={}),top=R.cost>(rc.maxCost||0);rc.maxCost=Math.max(rc.maxCost||0,R.cost);
  const lost=R.cost-(R.refund||0),first=Object.values(PROG.done).some(d=>d.flight===PROG.flights&&!d.test);
  if(!top||first||R.cdone.length||lost<0.75*R.cost||R.orbit)return 0;   // a rocket that reached orbit worked: no cover (PLAYTEST #33)
  const open=MISSIONS.filter(M=>!PROG.done[M.id]&&missionOpen(M));if(!open.length)return 0;
  const ep=Math.max(...open.map(M=>M.ep||1)),cv=rc.cover||(rc.cover={});if(cv[ep])return 0;
  const x=COVER*lost,k=own().kind;cv[ep]={flight:PROG.flights,day:PROG.day,amt:x};PROG.funds+=x;R.cover=x;
  HOOK.news(`${k==='company'?'Investors':k==='consortium'?'The member states':POWERS[HOME].name} cover ${fmtM(x)} of the failed attempt: a new rocket is allowed one (once per epoch)`,'ok');return x}
// Revert (PLAYTEST #56, QUEUE Q257): the program as it was the moment this flight lifted off, so a revert discards the
// flight whole: no registry entry, no pay, no log, the launch's cost and days given back, as KSP's revert to launch. Kept
// here, never on the flight's record (satRegister and the cruise entries keep R). A flight with no snapshot (a save
// loaded mid-flight) is dropped unsettled: nothing registered or paid, but nothing given back.
// (R29b, D45) a reload during a flight from orbit. flyEntry takes the vessel out of the registry and keeps it, as it was when
// control was taken, in PROG.flyHeld (in the save; the same moment Revert goes back to). A flight in progress isn't in the
// save, so at load: on Easy and Normal the vessel goes back into the registry as it was then (never deleted by a reload); on
// Hard (commitment, lvl().revert false) the flight can't be carried on and the craft is lost, said in the news. Returns
// what the page should say, or null with no flight held.
function flyHeldLoad(){const H=PROG.flyHeld;if(!H||!H.q)return null;PROG.flyHeld=null;const q=H.q;PROG.sats=PROG.sats||[];
  if(lvl().revert){if(!PROG.sats.some(x=>x.id===q.id))PROG.sats.push(q);return{kind:'restored',id:q.id,say:`${q.name} is back where it was when you took control: the flight in progress didn't survive the reload`}}
  return{kind:'lost',id:q.id,say:`${q.name} is lost: its flight was in progress when the program was reloaded (Hard: no restore)`,cls:'bad'}}
let REVERT0=null,FLOOR_HOLD=null;   // (R15) FLOOR_HOLD: the open flight's record, from liftoff to its settlement; floorCheck waits for it
function missionDiscard(s){const R=s&&s.rec;if(!R||!R.launched||R.ended)return false;
  if(REVERT0&&REVERT0.R===R)progRestore(REVERT0.prog);if(R.fromOrbit)PROG.flyHeld=null;   // (R29b) the snapshot is from before control was taken
  R.ended=true;R.reverted=true;REVERT0=null;if(FLOOR_HOLD===R)FLOOR_HOLD=null;return true}
// The simulator (Q449, Q282 slice 1; NOTES economy § "Plan: the simulator replaces revert", W42 on its defaults). A run is
// a normal flight with R.sim set, started before liftoff: liftoff snapshots the program as for a revert (REVERT0) but
// charges nothing and waits for nothing (no prep, pad, study or weather); news is collected into the run's log and saves
// are muted, so a crash mid-run reloads the program from before it. The physics flies a believed world drawn per run:
// each part's strength between its certified and its true rating (simK, on the joint check), each unsampled band of air
// ±25 % (SIM.air, in density), ignitions on the run's seed. simEnd discards the flight whole (missionDiscard) and keeps
// two things: time (a day per simulated hour, half a day at least; time on rails isn't simulator time) and the hours
// per design (PROG.simH, for the crew's qualifications, M3).
const SIM_DAY_H=1,SIM_MIN_D=0.5;let SIM_N=0;
function simHash(t){let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return h>>>0}
function simK(key){if(!SIM)return 1;const k=SIM.k;if(k[key]==null){const c=certOf(key),u=rng(SIM.seed^simHash(key))();k[key]=c+(1-c)*u}return k[key]}   // never above the truth; equal only when fully certified
function simStart(s,seed){const R=s&&s.rec;if(!R||R.launched||R.ended||SIM)return false;
  seed=seed!=null?seed>>>0:(simHash(`${PROG.day}:${++SIM_N}:${PROG.flights}`));const u=rng(seed^0x5bd1e995);
  SIM={seed,R,k:{},air:BANDS.map(k=>PROG.atm[k]?1:1+0.25*(2*u()-1)),log:[],news0:HOOK.news,save0:HOOK.save};
  HOOK.news=(t,cls='')=>{SIM.log.push({t,cls})};HOOK.save=()=>{};R.sim=true;return true}
function simEnd(s){const R=s&&s.rec;if(!R||!R.sim||R.ended)return null;const run=SIM&&SIM.R===R?SIM:null;
  const out={sim:true,launched:!!R.launched,hours:(R.simS||0)/3600,alive:!!s.alive,landed:!!s.landed,far:R.far||0,seed:run?run.seed:null,log:run?run.log:[]};
  if(R.launched)missionDiscard(s);else{R.ended=true;R.reverted=true}
  if(run){HOOK.news=run.news0;HOOK.save=run.save0;SIM=null}
  out.days=out.launched?Math.max(SIM_MIN_D,out.hours/SIM_DAY_H):0;advanceDays(out.days);
  if(out.launched){const k=s.stack?designKey(s.stack):'?';PROG.simH=PROG.simH||{};PROG.simH[k]=(PROG.simH[k]||0)+out.hours}
  if(out.launched)out.quals=crewCredit(s,R,false);   // (Q458) the crew trained: time in type, and what they did, credited after the restore
  HOOK.save();return out}
function missionEnd(s){const R=s&&s.rec;if(R&&R.sim&&!R.ended)return simEnd(s);
  if(R&&R.tester&&!R.ended){missionDiscard(s);HOOK.msg('Tester start over: nothing from it is kept');HOOK.save();return null}   // (Q542) a tester start: put back as before it, dummy and all
  if(!R||!R.launched||R.ended)return null;if(R.far>0)logNote(s,'apex',R.far);if(s.alive&&R.qMax>1000)logNote(s,'maxq',R.qMax);if(R.newLog.length)HOOK.logged(R.newLog);R.ended=true;if(R.fromOrbit)PROG.flyHeld=null;PROG.flights++;satRegister(s,R);junkRegister(R);dockEnd(s);fleetEnd(R);rvEnd();advanceDays(simT/DAY_S);
  if(R.sfRec&&R.recSci)for(const k in R.sfRec)R.sf[k]=Math.max(R.sf[k]||0,R.sfRec[k]);   // the recorder counts once the package is back (terrain session)
  const yS=khYield();for(const k in R.sf){const c=certOf(k);PROG.cert[k]=1-(1-c)*(1-0.5*yS*Math.min(1,R.sf[k]/0.4))}
  khLearn(R)
  if(R.drops.length){const clean=R.drops.every(v=>v.kind!=='city'&&v.kind!=='near');PROG.streak=clean?PROG.streak+1:0}
  stageRecover(R);fleetSalvage(R);
  // where the stages came down: at home it's a local matter; on another power's land, an incident (worse on a town)
  overEnd(R);
  for(const v of R.drops){const pw=v.power;if(!pw)continue;
    if(pw.i===HOME){if(v.kind==='city')opAdd(HOME,-6);else if(v.kind==='near')opAdd(HOME,-2);continue}
    const hit=v.kind==='city'?3:v.kind==='near'?1.5:1;opAdd(pw.i,-5*hit);const key=pairKey(HOME,pw.i);PROG.rel[key]=clamp(relOf(HOME,pw.i)-0.06*hit,-1,1);
    HOOK.news(v.kind==='city'?`Diplomatic incident: our stage falls on ${v.city.name}; ${pw.name} demands answers`:`${pw.name} protests a rocket stage landing on its territory`,'bad')}
  if(R.bio&&!R.bioOK&&!R.tourist)failHit(-8,`a passenger flight went wrong`);
  if(R.tourist&&!R.bioOK){standAdd('tour',-40);opAdd(HOME,-10);HOOK.news(`Space tourism in crisis after ${R.pet} ${R.bioWhy}; bookings cancelled`,'bad')}
  // the books: refurbishment for what came home whole, damages for what came down on towns, the floor
  if(s.alive&&s.landed&&s.body===TELLUS){const ps=s.parts.filter(p=>p.on),tv=(s.touchV||0)+(s.touchHit||0),rc=recoveryOf(s,R);let back=0,full=0,worst=null;R.recovery=rc.kind;   // recovery by geography (terrain session)
    if(rc.why)HOOK.news(`Recovery: ${rc.why}`,rc.factor>=1?'ok':rc.factor>0?'warn':'bad');
    if(R.crewed&&R.crewOK&&rc.pi!=null)crewAbroad(rc,R);   // (Q616) the crew is home safe all the same; what follows depends on whose land it is
    for(const p of ps){const w=wearOf(p,tv)*rc.factor*(1-(p.dmg||0)),q=partPrice(p)*REFURB;back+=q*w;full+=q;if(!worst||w<worst.w)worst={p,w}}
    PROG.funds+=back;R.refund=back;
    if(back>=0.5)HOOK.news(`Recovered hardware refurbished: +${fmtM(back)} (${(100*back/full).toFixed(0)}% of possible${worst&&worst.w<.85?`; ${worst.p.d.name} came back ${worst.w<.5?'as scrap':'worn'}`:''})`,'ok')}
  coverLoss(s,R);   // a failed attempt at the next step is mostly covered (W12)
  const dmg=R.drops.reduce((a,v)=>a+(DAMAGE[v.kind]||0)*(v.power&&v.power.i!==HOME?1.5:1),0);R.dmg=dmg;if(dmg){PROG.funds-=dmg;HOOK.news(`Damages paid to towns under the flight path: −${fmtM(dmg)}`,'bad')}
  if(R.orbit){const net=R.cost-(R.refund||0);PROG.recs=PROG.recs||{};if(!(PROG.recs.orbit<=net)){if(PROG.recs.orbit!=null)HOOK.news(`Record: cheapest trip to orbit yet, ${fmtM(net)} net`,'ok');PROG.recs.orbit=net}}
  if(FLOOR_HOLD===R)FLOOR_HOLD=null;floorCheck();
  const ups=Object.keys(R.cert0).filter(k=>certOf(k)>R.cert0[k]+0.005).map(k=>({k,a:R.cert0[k],b:certOf(k)})).sort((x,y)=>(y.b-y.a)-(x.b-x.a));
  if(ups.length)HOOK.news(`Telemetry certifies: ${ups.slice(0,3).map(u=>`${PARTS[u.k].name} ${(u.a*100).toFixed(0)}→${(u.b*100).toFixed(0)}%`).join(', ')}`,'ok');
  R.crewQuals=crewCredit(s,R,true);crewEnd(s,R);requalEnd(s,R);   // (Q182) who is home, who stays aboard, the crewed firsts; (Q183) a qualification flight
  missionEval(s);R.debrief=debriefOf(s,R,ups);HOOK.save();return{ups,streak:PROG.streak,debrief:R.debrief}}
// ---- the powers: N of them (the number is a parameter), generated from a seed like the cities. Each has a home region,
// an economy size, a tech level and an alignment on two axes. Land belongs to the nearest home region (bigger economies
// reach further); the sea belongs to no one. Power 0's home is the launch site. Relations between every pair drift
// toward what their alignments suggest, with noise, and the odd crisis or thaw; tension is just a relation below zero.
const FORMS=['Republic of #','# Federation','Kingdom of #','# Union','United Provinces of #','# Commonwealth','Free State of #','# Confederacy'];
function makePowers(seed=11,n=5){const R=rng(seed),out=[],site=SITES[0].u,forms=FORMS.slice();let tries=0;   // forms drawn without repeats (until they run out)
  while(out.length<n&&tries++<50000){let u;if(!out.length)u=site;else{const z=R()*1.6-.8,ph=R()*6.2832,q=Math.sqrt(1-z*z);u=[q*Math.cos(ph),z,q*Math.sin(ph)];
      if(landValue(u)<0.58||out.some(p=>Math.acos(clamp(dot(u,p.u),-1,1))<1.5/Math.sqrt(n)))continue}
    const root=SYL[R()*SYL.length|0]+SYL[R()*SYL.length|0],nm=root[0].toUpperCase()+root.slice(1);
    out.push({i:out.length,root:nm,name:(forms.length?forms.splice(R()*forms.length|0,1)[0]:FORMS[R()*FORMS.length|0]).replace('#',nm),u,econ:out.length?.5+R()*1.5:1.2,tech:.6+R()*.6,
      align:[R()*2-1,R()*2-1],hue:(out.length*137.5+20)%360})}
  return out}
const POWERS=makePowers();let HOME=0;
// ---- power flavours: settings on a few axes, each wired to an existing system; archetypes are presets.
//  open (0..1): who the program answers to. Open: failures public, elections swing the budget. Closed: failures hushed
//    (part of the hit now, the rest as leak risk), the leadership demands spectaculars by a date.
//  money: tax (by opinion) · commodity (its own price cycle) · patronage (thin budget days, lump sums for prestige) ·
//    military (grows with tension).  pri: what the power wants (prestige/security/commerce/science) → offers, pay, race.
//  nat: nationalism, a mood: starts at the archetype's level, rises with tension and crises, fades in calm years, and
//    scales the home reaction to everything foreign the program does.
const ARCH={
  openSuper:{ind:1,name:'Open superpower',open:.9,money:'tax',pri:{prestige:.35,commerce:.35,security:.15,science:.15},nat:.4,
    blurb:'Rich and watched: every failure is on television, and elections decide the budget.'},
  closedSuper:{ind:1,name:'Closed superpower',open:.1,money:'patronage',pri:{prestige:.5,security:.35,commerce:.05,science:.1},nat:.6,
    blurb:'Secrecy and spectaculars: failures stay quiet (until they leak), the leadership wants triumphs on schedule.'},
  rising:{ind:.5,name:'Rising power',open:.3,money:'tax',grow:true,pri:{prestige:.4,commerce:.2,security:.2,science:.2},nat:.55,
    blurb:'Behind, and in a hurry: a budget that grows every year, and a public that wants to catch up.'},
  frugal:{ind:.4,name:'Frugal middle power',open:.75,money:'tax',pri:{commerce:.45,science:.35,prestige:.1,security:.1},nat:.3,
    blurb:'Small budget, big ingenuity: commerce and science pay, partners are welcome.'},
  resource:{ind:.1,name:'Resource state',open:.25,money:'commodity',pri:{prestige:.55,commerce:.2,science:.15,security:.1},nat:.45,
    blurb:'Oil money: lavish in a boom, brutal in a bust, and prestige is what it is for.'},
  security:{ind:.55,name:'Security state',open:.2,money:'military',cancel:true,pri:{security:.6,prestige:.2,science:.1,commerce:.1},nat:.7,
    blurb:'A military program first: money follows tension, sanctions follow you, and a new government could end it all.'}};
const PRI_OF={sci:'science',com:'commerce',mil:'security',gov:'prestige',tour:'commerce'};
// ---- industrial independence. Parts come in three tiers: structure (0), small engines and 2.5 m structure (1), big
// engines and complex payloads (2). A power makes the tiers its self-sufficiency reaches (0 / 0.45 / 0.8); a rising
// power's industry grows with time. Anything home can't make is imported (×1.5) from the most capable supplier that isn't
// hostile and isn't sanctioning us; with no supplier left it comes through intermediaries (×3): that's how sanctions
// reach hardware. A young industry's own parts start less certified (CERT0 − 0.2 × (1 − self-sufficiency)); imports
// arrive certified to the usual level.
const IND_TH=[0,0.45,0.8],IMPORT_K=1.5,GREY_K=3;
const indOf=i=>{const F=flav(i);return F.grow?Math.min(0.9,F.ind+PROG.day/1500):F.ind};
// tier 1 for steerable fins (d.ctl), reaction wheels and spin motors: they carry actuators (control session)
function tierOf(k){const d=PARTS[k];if(!d)return 0;
  if(d.kind==='engine')return d.thrust>=300?2:1;if(d.ctl||d.kind==='rwheel'||d.kind==='spin'||d.kind==='leg'||d.kind==='solar')return 1;if(d.kind==='comp')return 2;if(['pod','bio','sci','cam','ant'].includes(d.kind))return 2;return d.sc?1:0}
function sourceOf(k){const t=tierOf(k),L=prodLine(k);if(L)return{how:'line',k:prodLineK(L),t,line:L};if(indOf(HOME)>=IND_TH[t])return{how:'home',k:1,t};
  const sup=POWERS.filter(p=>p.i!==HOME&&indOf(p.i)>=IND_TH[t]&&!sanctioned(p.i)&&relOf(HOME,p.i)>-0.2).sort((a,b)=>indOf(b.i)*b.econ-indOf(a.i)*a.econ)[0];
  const g=typeof giantSells==='function'?giantSells():null;if(g)return{how:'giant',k:g.k,from:g.from,name:g.name,t};   // the commercial giant undercuts any import (Q206)
  return sup?{how:'import',k:IMPORT_K,from:sup.i,t}:{how:'grey',k:GREY_K,t}}
const cert0=k=>{const x=sourceOf(k);return x.how==='home'?CERT0-0.2*(1-indOf(HOME)):x.how==='line'?CERT0-0.2*(1-x.line.m):CERT0};
const TIER_NAME=['structure and tanks','small engines','big engines and avionics'];
// ---- know-how: owning a part is not knowing how to use it. Per part type, two facets:
//  · use: operational familiarity (PROG.kh[k].use), gained by flying it through regimes: one step per flight, of
//    (1−use)·(1−e^(−0.05·Σ novelty)) with novelty 1/(1+times that regime was seen) — an orbital flight's first time
//    teaches about a third of what's left, repeats less; a part built at home starts higher (the engineers made it).
//  · limits: certification (PROG.cert, unchanged). The player sees one bar: 0.6·use + 0.4·(how far certification is
//    from 50 % to 100 %).
// Low use bites through risk, time and yield, never stat cuts: engines can fail to light (8 %·(1−use)²), stacking an
// unfamiliar vehicle takes up to 1.5× longer, instruments return less (science pay and certification gains scale
// with 0.5 + 0.5·use of the instrument package). Effects start once the program has started (a start chosen, or a
// flight flown), so plain physics in the sim is unaffected. Know-how belongs to the team: it carries over on defection.
const KH_REG=['fly','maxq','vac','orbit','heat','land','burn','vburn','fail'],KH_RATE=0.05,IGN_FAIL=0.08;
// R19: the odds an engine fails to light, the one formula (igniteOK rolls it, the dispatch's odds and career.mjs use it):
// development's "reliable" steps ×0.6 each, know-how squared, a young production line rougher
function ignFail(k){const L=prodLine(k);return 0.6**devLv(k,'rel')*IGN_FAIL*(1-khUse(k))**2*(L?2-L.m:1)}
const khOn=()=>PROG.flights>0||!!(PROG.own&&PROG.own.chosen);
function use0(k){const t=tierOf(k),b=[0.5,0.2,0.1][t],x=sourceOf(k);return x.how==='home'?Math.min(0.95,b+0.3*indOf(HOME)):x.how==='line'?Math.min(0.95,b+0.2+0.2*x.line.m):b}
const khUse=k=>TEST.kh?1:((PROG.kh||{})[kinOf(k)]?.use)??use0(kinOf(k));   // (tester: full know-how)
const khBar=k=>clamp(0.6*khUse(k)+0.4*(certOf(k)-0.5)/0.5,0,1);
const khYield=()=>0.5+0.5*khUse('sci');
// price-weighted familiarity of a vessel (for stacking time)
function khVessel(s){let w=0,u=0;for(const p of s.parts){const q=PRICE[p.d.key]??3;w+=q;u+=q*khUse(p.d.key)}return w?u/w:1}
// regimes each part goes through this flight (called every physics step once launched)
function khMark(s,R){const b=s.body,h=len(s.r)-b.R,vac=h>(b.atm||0),hot=[],orbit=R.orbit;
  for(const p of s.parts){if(!p.on)continue;const k=kinOf(p.d.key),set=R.khSeen[k]||(R.khSeen[k]={});set.fly=1;
    if(s.qdyn>15e3)set.maxq=1;if(vac)set.vac=1;if(orbit)set.orbit=1;if(p.T/p.d.Tmax>0.5)set.heat=1;
    if(p.d.kind==='engine'&&s.thrust>0&&s.segs[p.seg]&&s.segs[p.seg].ignited){set.burn=1;if(vac)set.vburn=1}}
  if(s.landed)for(const p of s.parts)if(p.on&&R.khSeen[kinOf(p.d.key)])R.khSeen[kinOf(p.d.key)].land=1}
// at flight end: each regime seen teaches, by novelty
function khLearn(R,w=1){if(!khOn())return;PROG.kh=PROG.kh||{};
  for(const k in R.khSeen){const e=PROG.kh[k]||(PROG.kh[k]={use:use0(k),reg:{}});
    let nov=0;for(const g in R.khSeen[k]){const n=e.reg[g]||0;nov+=Math.max(1/(1+n),R.novMin||0);e.reg[g]=n+1}
    e.use+=(1-e.use)*(1-Math.exp(-KH_RATE*nov*w))}}   // one step per flight, sized by how new the flight was (sum over regimes); w < 1 for ground tests
// ---- the test stand: a one-off facility (40M, 60 days, no upkeep) for ground campaigns, one at a time. Each campaign
// buys a unit of the part and burns 1.5M a day. A qualification run (10 + 10·tier days) puts it through what a stand can
// reproduce (burns for engines, structural load, heat), teaching at 60 % of a flight's rate (a stand never shows
// vacuum or orbit) and certifying as if loaded to 60 %. A test to destruction (half the time) finds the true limits
// (certified 100 %), teaches a little, and destroys the unit.
const STAND_COST=40,STAND_DAYS=60,STAND_DAY=1.5,STAND_W=0.6,STAND_NOV=0.5;   // a campaign is hours of burn: never worth less than half a fresh regime
const standReady=()=>!!(PROG.stand2&&PROG.day>=PROG.stand2.ready);
function buildStand(){if(PROG.stand2||PROG.funds<STAND_COST)return false;PROG.funds-=STAND_COST;PROG.stand2={ready:PROG.day+STAND_DAYS,job:null,done:0};
  HOOK.news(`Ground broken for a test stand: ready in ${STAND_DAYS} days`,'ok');HOOK.save();return true}
function testQuote(k,mode){const t=tierOf(k),days=mode==='destroy'?5+5*t:10+10*t,unit=(PRICE[k]??3)*sourceOf(k).k;return{days,cost:unit+STAND_DAY*days}}
function startTest(k,mode){if(!standReady()||PROG.stand2.job||!partOpen(k).ok)return false;   // (D34, Q579) no closed part on the stand: a run would write its know-how, and a part flown or fired stays open
  const q=testQuote(k,mode);if(PROG.funds<q.cost)return false;
  PROG.funds-=q.cost;PROG.stand2.job={k,mode,end:PROG.day+q.days};HOOK.news(`On the test stand: ${PARTS[k].name}, ${mode==='destroy'?'to destruction':'qualification run'} (${q.days} days)`,'');HOOK.save();return true}
// ---- development projects: improving a part we make (home industry or our own line; not imports, and not a licensed
// design, which belongs to the licensor). Goals that don't touch the physics: cheaper (unit price −12 % per level),
// more reliable (ignition failures ×0.6 per level), more durable (wear ×0.75 per level). Up to three levels per goal,
// each needing real know-how of the part (use ≥ 50 / 65 / 80 %) and money and design-bureau time (one project at a
// time; cost ~3 × price × (1 + tier) × (1 + level), 30 + 20·tier days × (1 + 0.5·level)). A redesign is a new design:
// certification −0.1 and know-how −0.1, to be won back by flying it. Performance goals (thrust, Isp, mass) wait for the
// variants-or-upgrades decision (they change shared part definitions).
const DEV_GOALS={cheap:'Cheaper',rel:'More reliable',dur:'More durable'},DEV_MAX=3,DEV_USE=[0.5,0.65,0.8];
const devLv=(k,g)=>((PROG.dev||{})[k]||{})[g]||0;
const devPriceK=k=>{const x=sourceOf(k);return x.how==='home'||(x.how==='line'&&x.line.lic==null)?1-0.12*devLv(k,'cheap'):1};
function devQuote(k,g){const lv=devLv(k,g),t=tierOf(k),x=sourceOf(k),mine=x.how==='home'||(x.how==='line'&&x.line.lic==null);
  const cost=(PRICE[k]??3)*3*(1+t)*(1+lv),days=Math.round((30+20*t)*(1+0.5*lv)),need=DEV_USE[lv];
  const lk=partOpen(k),why=!lk.ok?`not open yet: it ${lk.why}`:g==='rel'&&PARTS[k]?.kind!=='engine'?'reliability only matters for engines (for now)':!mine?(x.how==='line'?'a licensed design belongs to the licensor':'we can only develop what we make'):lv>=DEV_MAX?'fully developed':khUse(k)<need?`needs know-how ${(need*100).toFixed(0)}% (now ${(khUse(k)*100).toFixed(0)}%)`:'';
  return{lv,cost,days,ok:!why,why}}
function startDev(k,g){if(PROG.devJob)return false;const q=devQuote(k,g);if(!q.ok||PROG.funds<q.cost)return false;PROG.funds-=q.cost;
  PROG.devJob={k,g,end:PROG.day+q.days};HOOK.news(`Design bureau: ${DEV_GOALS[g].toLowerCase()} ${PARTS[k].name} (mark ${q.lv+2}), ${q.days} days`,'');HOOK.save();return true}
// ---- facilities: one-off investments you upgrade, with no upkeep. An upgrade takes money and time; until it's built
// the facility keeps working at its old level.
//  · integration hall: stacking time ×0.8 at level 1 (90M), ×0.65 at level 2 (220M): two bays, two vehicles in work at once
//  · recovery fleet: ships salvage spent stages that come down at sea within range of the launch point (800 / 1,500 km),
//    for 35 / 60 % of their dry price (scaled by wear, as refurbishment), 2M of ship time each; a little know-how too
const FAC={hall:{name:'Integration hall',lv:[{cost:90,days:60},{cost:220,days:120}],eff:[1,0.8,0.65],what:l=>`stacking ×${[1,0.8,0.65][l]}`},
  fleet:{name:'Recovery fleet',lv:[{cost:50,days:90},{cost:120,days:120}],range:[0,800e3,1500e3],sal:[0,0.35,0.6],what:l=>l?`salvages stages at sea within ${[0,800,1500][l]} km, ${[0,35,60][l]}% of value`:'none'},
  pads:{name:'Launch pads',lv:[{cost:80,days:120},{cost:160,days:180}],what:l=>`${1+l} pad${l?'s: launches in parallel':''}`},
  centre:{name:'Computing centre',lv:[{cost:40,days:90},{cost:120,days:180}],ahead:[0,1,2],speed:[1,0.6,0.4],what:l=>l?`studies ×${[1,0.6,0.4][l]} time, ${[0,1,2][l]} yr ahead of our power`:'none'}};
const facLv=id=>{const f=(PROG.fac||{})[id];return f?f.lv:0};
function facQuote(id){const lv=facLv(id),f=(PROG.fac||{})[id],step=FAC[id].lv[lv];return step?{...step,ok:!(f&&f.building),why:f&&f.building?'already building':''}:{ok:false,why:'fully built'}}
function buildFac(id){const q=facQuote(id);if(!q.ok||PROG.funds<q.cost)return false;PROG.fac=PROG.fac||{};const f=PROG.fac[id]||(PROG.fac[id]={lv:0});
  PROG.funds-=q.cost;f.building={lv:f.lv+1,ready:PROG.day+q.days};HOOK.news(`Construction starts: ${FAC[id].name}, level ${f.lv+1} (${q.days} days)`,'ok');HOOK.save();return true}
function facTick(){for(const id in PROG.fac||{}){const f=PROG.fac[id];if(f.building&&PROG.day>=f.building.ready){f.lv=f.building.lv;f.building=null;
  HOOK.news(`${FAC[id].name} level ${f.lv} is open: ${FAC[id].what(f.lv)}`,'ok');HOOK.save()}}}
// (Q332) a spent stage afloat under its chutes is fetched like a vessel (recoveryOf's ships: local boats, or the fleet's
// range, at RECOVER_V from an hour's notice) if it's still afloat when they arrive: refurbished at its splash's wear,
// less the ship time. What sinks first is lost (the fleet, if built, still salvages it below).
function stageRecover(R){if(!R.launchPf)return;const reach=recoveryReach();let got=0,n=0,lost=0;   // (Q536) the verdict's reach, one rule
  for(const v of R.drops){const f=v.sea;if(v.kind!=='sea'||!f||f.fate!=='afloat'||!v.pf||!v.parts)continue;
    const d=recoveryDist(norm(v.pf),norm(R.launchPf)),sail=RECOVER_PREP+d/RECOVER_V;
    if(d>reach||f.afloat<sail){v.fate=d>reach?'beyond our ships':'sank before the ships arrived';lost++;continue}
    let val=0;for(const p of v.parts)val+=partPrice(p)*REFURB*wearOf(p,f.sp);v.got=val-2;v.fate='recovered';got+=v.got;n++}
  if(n){PROG.funds+=got;ledAdd('stages',got);R.stageBack=got;HOOK.news(`Spent stage${n>1?'s':''} recovered from the sea: ${n>1?`${n}, `:''}${got>=0?'+':''}${fmtM(got)} refurbished, after ship time`,got>=0?'ok':'')}
  if(lost)HOOK.news(`${lost} spent stage${lost>1?'s':''} came down under ${lost>1?'their':'its'} chutes but ${lost>1?'were':'was'} lost at sea`,'')}
// salvaged for parts: load and heat wear count, the splash itself doesn't
function fleetSalvage(R){const lv=facLv('fleet');if(!lv||!R.launchPf)return;let got=0,n=0;const seen={};
  for(const v of R.drops){if(v.kind!=='sea'||!v.pf||!v.parts||v.got)continue;if(recoveryDist(norm(v.pf),norm(R.launchPf))>recoveryReach())continue;   // (Q536) the verdict's reach (the fleet's range, built)
    let val=0;for(const p of v.parts){val+=partPrice(p)*REFURB*FAC.fleet.sal[lv]*wearOf(p,TOUCH_OK);seen[p.d.key]={land:1}}got+=val-2;n++}
  if(!n)return;PROG.funds+=got;ledAdd('salvage',got);khLearn({khSeen:seen},0.3);
  HOOK.news(`Recovery fleet: ${n} stage${n>1?'s':''} fished out of the sea, ${got>=0?'+':''}${fmtM(got)} after ship time`,got>=0?'ok':'')}
function facilitiesHTML(){return`<div class="ep">Facilities</div><div class="sub">`+Object.keys(FAC).map(id=>{const F=FAC[id],lv=facLv(id),f=(PROG.fac||{})[id],q=facQuote(id);
  return`<b>${F.name}</b> <span class="dim">level ${lv}: ${F.what(lv)}</span>`+(f&&f.building?`<br><span class="warn">building level ${f.building.lv}, ${(f.building.ready-PROG.day).toFixed(0)} days left</span>`:
    q.cost!=null?` <button data-fac="${id}" ${q.ok&&PROG.funds>=q.cost?'':'disabled'}>Level ${lv+1}: ${FAC[id].what(lv+1)} · ${fmtM(q.cost)}, ${q.days} d</button>`:'')}).join('<br>')+`</div>`}
// ---- compute: a resource across eras (design: NOTES "Compute — a resource across eras"). The world's computing advances
// with the world date (nudged a little by every computing centre built: the program contributes to the frontier); a
// power reaches each era late by its access lag, like parts: its own industry, else buying from a friendly supplier
// (slower the more closed it is), else the grey market; a sanction shuts the supplier's door. A computing centre puts
// the program ahead of its power. Eras (program years): human computers, mainframes (3), onboard computers (7), cheap
// compute (14), the AI boom (25), when compute grows scarce again: the world price `cpi` dips and climbs back.
// Studies: the trajectory office computes a design before it flies. A study is per exact design (like autopilot tapes),
// costs money and days (×√(cost/50M), 0.5–3), one at a time in order; a launch waits for its own design's study and then
// stacks, so a study ordered ahead, while other things fly, costs no days at all. It buys precision: an unstudied design's
// predictions carry the era's raw error, a studied one the era's studied error (kept from the era it was computed in,
// unless the present does better). The impact predictor reads it as a drag-model error, so the landing spread widens,
// and range safety takes the whole spread. Compute never blocks flying: you can always fly unstudied.
const COMP_ERAS=[
  {id:'hand',name:'Human computers',yr:0,study:{cost:3,days:24},err:[0.3,0.1],cpi:100,blurb:'rooms of people with desk calculators; a trajectory takes weeks'},
  {id:'main',name:'Mainframes',yr:3,study:{cost:5,days:8},err:[0.15,0.04],cpi:20,blurb:'a machine the size of a room, time-shared and queued'},
  {id:'board',name:'Onboard computers',yr:7,study:{cost:3,days:3},err:[0.05,0],cpi:5,blurb:'guidance computers fly with the vehicle'},
  {id:'cheap',name:'Cheap compute',yr:14,study:{cost:1,days:0.5},err:[0,0],cpi:1,blurb:'planning is instant and exact'},
  {id:'ai',name:'The AI boom',yr:25,study:{cost:1,days:0.5},err:[0,0],cpi:4,blurb:'datacenters want all the compute there is'}];
const COMP_NUDGE=0.25;   // world years per computing-centre level built (anyone's: ours, for now)
function compLag(i=HOME){const F=flav(i),own=4*(1-indOf(i)),sup=POWERS.some(p=>p.i!==i&&indOf(p.i)>=0.9&&!(i===HOME&&sanctioned(p.i))&&relOf(i,p.i)>-0.2);
  return Math.min(own,sup?0.5+1.5*(1-F.open):4)}
const worldCompYear=()=>PROG.day/YEAR_D+COMP_NUDGE*facLv('centre');
const compYear=()=>worldCompYear()-compLag()+FAC.centre.ahead[facLv('centre')];
const eraAt=y=>{let e=0;for(let j=0;j<COMP_ERAS.length;j++)if(y>=COMP_ERAS[j].yr)e=j;return e};
const compEra=()=>eraAt(compYear()),worldEra=()=>eraAt(worldCompYear());
const studyKey=s=>{const c={};for(const p of s.parts)c[p.d.key]=(c[p.d.key]||0)+1;return Object.keys(c).sort().map(k=>k+'×'+c[k]).join(',')+(lvlKey()==='normal'?'':'@'+lvlKey())};   // a study models its level's physics (Q476)
const studyOf=s=>(PROG.studies||{})[studyKey(s)],studyJob=s=>(PROG.studyQ||[]).find(j=>j.key===studyKey(s));
// the prediction error a design flies with (0 = exact)
function predErr(s){const E=COMP_ERAS[compEra()],st=studyOf(s);return st?Math.min(st.err,E.err[1]):E.err[0]}
function studyQuote(s){const E=COMP_ERAS[compEra()],k=clamp(Math.sqrt(vesselCost(s.parts).cost/50),0.5,3),sp=FAC.centre.speed[facLv('centre')];
  const why=E.err[0]===0?`not needed: ${E.name.toLowerCase()} make predictions exact`:studyOf(s)&&studyOf(s).err<=E.err[1]?'already studied':studyJob(s)?'already in the office':'';
  return{cost:E.study.cost*k,days:E.study.days*k*sp,err:E.err[1],raw:E.err[0],ok:!why,why}}
function orderStudy(s){const q=studyQuote(s);if(!q.ok||PROG.funds<q.cost)return false;PROG.studyQ=PROG.studyQ||[];
  const start=Math.max(PROG.day,...PROG.studyQ.map(j=>j.end));PROG.funds-=q.cost;PROG.studyQ.push({key:studyKey(s),err:q.err,end:start+q.days,era:compEra()});
  HOOK.news(`Trajectory office: a study of this design, ready in ${Math.ceil(start+q.days-PROG.day)} days`,'');HOOK.save();return true}
// days a launch of this design waits for its study (0 if none is pending)
const studyWait=s=>{const j=studyJob(s);return j?Math.max(0,j.end-PROG.day):0};
function compTick(){const Q=PROG.studyQ||[];while(Q.length&&Q[0].end<=PROG.day+1e-9){const j=Q.shift();PROG.studies=PROG.studies||{};PROG.studies[j.key]={err:j.err,day:j.end,era:j.era}}
  const e=compEra();if(PROG.compEra==null)PROG.compEra=e;else if(e>PROG.compEra){PROG.compEra=e;const E=COMP_ERAS[e];HOOK.news(`A new computing era reaches the program: ${E.name.toLowerCase()} (${E.blurb})`,'ok',{kick:'A new era',hl:E.name});HOOK.save()}}
function computeHTML(){const E=COMP_ERAS[compEra()],W=COMP_ERAS[worldEra()],Q=PROG.studyQ||[],lag=compLag();
  return`<div class="ep">Compute</div><div class="sub"><b title="${E.blurb}">${E.name}</b><br>`+
    `<span class="dim">The world: ${W.name.toLowerCase()} · world price index ${W.cpi} · our power ${lag<0.05?'keeps up':`runs ${lag.toFixed(1)} yr behind`}${facLv('centre')?`, the centre puts us ${FAC.centre.ahead[facLv('centre')]} yr ahead of it`:''}</span><br>`+
    `Predictions: ${E.err[0]?`±${Math.round(E.err[0]*100)}% unstudied, ±${Math.round(E.err[1]*100)}% studied`:'exact'} · ${Object.keys(PROG.studies||{}).length} designs studied`+
    (Q.length?`<br>In the office: ${Q.map(j=>`ready day ${Math.ceil(j.end-PROG.day)}`).join(', ')}`:'')+`</div>`}
// ---- the event timeline (design: NOTES "Time, long missions and communication"). Time passes only when you choose:
// by flying, or by advancing the calendar to the next thing that happens. upcoming() gathers what is dated in the
// program: studies, buildings, the design bureau, the test stand, production lines, budget days, elections, sanctions
// lapsing, a computing era arriving, and a day's warning before each contract deadline and decision expiry. Events
// marked stop are the ones that need you: advancing past several stops at the first of those, or at any new decision.
// Launch windows and missions in flight join later (planning, sats, bodies).
function upcoming(){const D=PROG.day,E=[],add=(day,kind,text,stop=false)=>{if(day>D+1e-6)E.push({day,kind,text,stop})};
  for(const j of PROG.studyQ||[])add(j.end,'study','A trajectory study is ready');
  for(const x of PROG.dispatch||[])if(x.status==='queued')add(x.launch,'dispatch',x.watch?`Dispatched launch: ${x.title}: you're watching it (mission control)`:`Dispatched launch: ${x.title}`,!!x.watch);   // (flow, Q43) a watched one stops the clock
  for(const id in PROG.fac||{}){const f=PROG.fac[id];if(f.building)add(f.building.ready,'build',`${FAC[id].name} level ${f.building.lv} opens`)}
  if(PROG.stand2){add(PROG.stand2.ready,'build','The test stand opens');if(PROG.stand2.job)add(PROG.stand2.job.end,'test',`Test stand: the ${PARTS[PROG.stand2.job.k].name} campaign ends`)}
  if(PROG.devJob)add(PROG.devJob.end,'dev',`Design bureau: the ${PARTS[PROG.devJob.k].name} redesign is done`);
  for(const k in PROG.lines||{}){const L=PROG.lines[k];if(L.power===HOME&&L.ready)add(L.ready,'line',`Production line for the ${PARTS[k].name} opens`)}
  add((Math.floor(D/100)+1)*100,'budget','Budget day');
  if(PROG.nextElection!=null)add(PROG.nextElection,'politics','Election',true);
  for(const i in PROG.sanc||{})add(PROG.sanc[i],'politics',`${POWERS[i].name}'s sanctions lapse`);
  const nx=COMP_ERAS[compEra()+1];if(nx)add(D+(nx.yr-compYear())*YEAR_D,'era',`${nx.name} reach the program`);
  for(const c of PROG.active||[])if(c.deadline!=null)add(c.deadline-1,'deadline',`One day left: ${cTitle(c)}`,true);
  for(const d of PROG.decisions||[])if(d.expires!=null)add(d.expires-1,'decision',`One day left to decide: ${d.title||d.kind}`,true);
  for(const c of cruiseEvents(D*DAY_S))if(c.day>D+1e-6)E.push({day:c.day,kind:'cruise',text:c.text+(c.to?(n=>n?`: ${n}`:'')(cruisePayNote((PROG.sats||[]).find(x=>x.id===c.id)||{},c.to)):''),stop:!!c.stop,cruise:c});   // space Q49: missions in flight
  for(const c of nodesEvents(D*DAY_S))if(c.day>D+1e-6)E.push({day:c.day,kind:'burn',text:c.text,stop:!!c.stop});   // space Q49 slice 3: planned burns
  return E.sort((a,b)=>a.day-b.day)}
const nextEvent=()=>upcoming()[0]||null;
// advance the calendar to a day (or the next event), stopping early at an event that needs you or a new decision
function advanceTo(day){if(devWaiting().length)return{kind:'deviation',text:'A dispatched flight needs you'};const n0=(PROG.decisions||[]).length;let stopped=null,guard=0;if(day==null){const e=nextEvent();if(!e)return null;day=e.day}
  const halt=()=>(PROG.decisions||[]).length>n0||devWaiting().length>0;   // a decision the world rolls stops you on its day (Q526)
  while(PROG.day<day-1e-9&&guard++<500){const e=nextEvent(),to=e&&e.day<day?e.day:day;advanceDays(to-PROG.day+1e-9,halt);   // (a hair past, so the event's own tick fires)
    if((PROG.decisions||[]).length>n0){stopped={kind:'decision',text:'A decision is waiting'};break}
    if(devWaiting().length){stopped={kind:'deviation',text:'A dispatched flight needs you'};break}
    if(e&&e.day<day&&e.stop){stopped=e;if(e.cruise)cruiseSeen(e.cruise);break}}
  HOOK.save();return stopped}
function timelineHTML(){const E=upcoming().slice(0,8),W=devWaiting();if(!E.length&&!W.length)return'';
  const need=W.map(D=>`<b class="bad">⚠ ${D.title}: ${D.dev.why}.</b> <button data-devtake="${D.id}">Take control</button> <button data-devlose="${D.id}">Let it go</button>`).join('<br>');
  return`<div class="ep">Coming up</div><div class="sub">`+(need?need+(E.length?'<br>':''):'')+E.map((e,i)=>`${e.stop?'<b>':''}in ${Math.ceil(e.day-PROG.day-1e-9)} d · ${e.text}${e.stop?'</b>':''}`+
    ` <button data-adv="${e.day}">${i?'Wait until then':'Wait'}</button>`).join('<br>')+`</div>`}
// ---- dispatch (design: NOTES "Dispatch — the economy's answers"): a contract flown by a stored procedure, without you.
// Only repeats: it needs a procedure for the design (so the design has flown it by hand), and firsts are never
// dispatched (missions aren't contracts). Same costs, stacking and pay as a flight flown by hand. It is queued on a pad:
// pads are reservations on the calendar (one pad, plus the Launch pads facility), and a hand-flown launch waits for a
// free pad too. The outcome is fixed by a seed taken when it's ordered (no re-rolls). The risk estimate comes from the
// part data: the procedure's Δv margin for this target, ignition odds from know-how (and line maturity, development),
// load uncertainty from certification. Good data raises the chance and narrows the range.
// The flight itself: dispatchRun(D) from the physics side (bodies session: the procedure flown headless, with
// deviation handing the flight to the player). Until it exists, dispatchRoll rolls the estimate with the seed (interim).
const DISPATCH_TYPES=['sat','recon'];
const vRot=()=>TELLUS.R*TELLUS.rot;
function dispatchTarget(c){const p=c.p;return{pe:p.alt*1e3,ap:p.alt*1e3,inc:p.inc||0}}
// the estimate for a design (stack) on a contract: {ok, why, p, lo, hi, margin}
function dispatchEstimate(stack,c){const proc=(PROG.procs||{})[procKey(stack)];if(!proc||proc.kind!=='orbit')return{ok:false,why:'no procedure for this design: fly it to orbit by hand first'};
  const v=newShip(stack),T=dispatchTarget(c),R0={orb:{...T,sci:v.parts.some(p=>p.on&&p.d.kind==='sci'),cam:v.parts.some(p=>p.on&&p.d.kind==='cam')},cdone:[]};
  if(CT[c.type]&&!CT[c.type].ok(R0,c.p,{rec:R0,parts:v.parts}))return{ok:false,why:'this design cannot do this contract (its payload)'};   // a route (Q184) has no contract to check
  // what this orbit costs beyond the one the margin was measured on (Q413, PLAYTEST #103): the height, and the planet's spin
  // lost to a steeper inclination than that flight's own (it had paid for its own: an 82° flight asked for 82° again was
  // charged 239 m/s twice). The margin: a dry run's, or what the recorded flight had left (left; an old one's from its Δv)
  const B=proc.margin!=null&&proc.mT||proc.target,a0=(B?(B.pe+B.ap)/2:T.pe),i0=B&&B.inc!=null?B.inc:0,vc=h=>Math.sqrt(TELLUS.mu/(TELLUS.R+h)),rad=Math.PI/180,
    extra=Math.abs(vc(a0)-vc(T.pe))+vRot()*(Math.cos(i0*rad)-Math.cos(T.inc*rad)),margin=(proc.margin!=null?proc.margin:proc.left!=null?proc.left:dvRemaining(v).tot-proc.dv)-extra;
  const pM=1/(1+Math.exp(-(margin-40)/25));let pI=1,pS=1,nk=0,uk=0,uc=0;
  const eng=v.parts.filter(p=>p.on&&p.d.kind==='engine'),last=Math.max(...eng.map(p=>p.seg??0));
  let pT=1;for(const p of eng){const f=ignFail(p.d.key);pI*=1-f;if((p.seg??0)===last)pT*=1-f}   // the top stage lights twice: once in the ascent, once to circularise (pT)
  pI*=pT;
  for(const p of v.parts){if(!p.on)continue;const c1=certOf(p.d.key);pS*=1-0.02*(1-c1);uc+=1-c1;uk+=1-khUse(p.d.key);nk++}
  const pr=pM*pI*pS,unc=(nk?0.4*uc/nk+0.4*uk/nk:0)+(proc.prov?PROV_UNC:0);   // a borrowed procedure (a dry run) is less certain
  return{ok:margin>-50,why:margin>-50?'':`${Math.round(-margin)} m/s short for this orbit`,p:pr,lo:clamp(pr*(1-unc),0,1),hi:clamp(pr*(1+unc/2),0,1),margin,proc,pM,pS,pRelight:pT,pLow:pI/pT}}
// ---- windows (QUEUE Q185, Q127 slice 2; MIDGAME § Windows): every routine has a window rule, and a dispatch launches
// at the next valid window after its stacking. Rules: 'any' (an orbit by inclination alone: the calendar picks the
// slot), 'plane' (a given orbital plane, normal n, passing over the site: twice a rotation, or the closest pass when
// the site's latitude is above the inclination), 'light' (daylight at a surface site when the run arrives, lead days
// after launch: Selene's day is its 13-day orbit). Planetary alignment waits for planet routes (M5). The rule is kept
// on the procedure that flies it (procWindow) and on the dispatch (D.win). Times in program days.
const WIN_LIT=Math.sin(5*Math.PI/180),WIN_STEP=1/96;   // the sun 5° up at the site; 15-minute samples
const leadDays=B=>{const r0=TELLUS.R+3e5,a=(r0+B.orb.a)/2;return Math.PI*Math.sqrt(a**3/TELLUS.mu)/DAY_S+0.25};   // ascent and a Hohmann coast
const siteDirAt=(st,t)=>norm(fromPF(TELLUS,st.u,t*DAY_S));
function windowRule(k,o={}){if(k==='light'){const B=bodyNamed(o.body);return B?{k,body:B.name,pf:o.pf.slice(),lead:leadDays(B),name:o.name||B.name}:{k:'any'}}
  if(k==='plane'&&o.n)return{k,n:o.n.slice(),site:o.site||null};return{k:'any'}}
function procWindow(proc,k,o){if(!proc)return windowRule(k,o);const w=windowRule(k,o);(proc.wins||(proc.wins={}))[k+(o&&o.body?':'+o.body:'')]=w;return w}
function nextWindow(rule,T){if(!rule||rule.k==='any')return{day:T,wait:0,why:''};
  if(rule.k==='light'){const B=bodyNamed(rule.body),N=Math.ceil(1.05*2*Math.PI/(B.n||1)/DAY_S/WIN_STEP);
    for(let i=0;i<=N;i++){const t=T+i*WIN_STEP;if(dot(norm(fromPF(B,rule.pf,(t+rule.lead)*DAY_S)),SUN_DIR)>=WIN_LIT)return{day:t,wait:t-T,why:i?`daylight at ${rule.name}`:''}}
    return{day:T,wait:0,why:''}}
  if(rule.k==='plane'){const st=(rule.site&&siteById(rule.site))||homeSites()[0]||SITES[0],f=t=>dot(siteDirAt(st,t),rule.n),N=Math.ceil(1/WIN_STEP);let best=T,bv=Infinity,a=f(T);
    if(Math.abs(a)<1e-9)return{day:T,wait:0,why:''};
    for(let i=1;i<=N;i++){const t=T+i*WIN_STEP,b=f(t);if(Math.abs(b)<bv){bv=Math.abs(b);best=t}
      if(a*b<=0){let lo=t-WIN_STEP,hi=t;for(let j=0;j<30;j++){const m=(lo+hi)/2;if(f(lo)*f(m)<=0)hi=m;else lo=m}return{day:hi,wait:hi-T,why:hi-T>1e-6?'the target plane over the site':''}}a=b}
    return{day:best,wait:best-T,why:'the closest the target plane comes to the site'}}
  return{day:T,wait:0,why:''}}
const winNote=w=>w&&w.wait>=0.05?` (waits ${w.wait<1?`${Math.round(w.wait*8)} h`:`${w.wait.toFixed(1)} d`} for ${w.why})`:'';   // a program day is 8 h
const padsN=()=>1+facLv('pads');
// when each pad is next free, from today (dispatch reservations)
function padsFree(){const D=PROG.day,f=Array.from({length:padsN()},()=>D);for(const x of PROG.dispatch||[])if(x.status==='queued'&&x.pad<f.length)f[x.pad]=Math.max(f[x.pad],x.launch);return f}
const padWait=()=>Math.max(0,Math.min(...padsFree())-PROG.day);
// the designs with a procedure that could fly this contract, best chance first
function dispatchOptions(c){if(!DISPATCH_TYPES.includes(c.type))return[];const out=[];
  for(const key in PROG.procs||{}){let st;try{st=JSON.parse(key)}catch(e){continue}if(!Array.isArray(st)&&!isV2(st))continue;const e=dispatchEstimate(st,c);if(e.ok)out.push({stack:st,e})}
  return out.sort((a,b)=>b.e.p-a.e.p)}
// where a dispatched flight launches (QUEUE Q95): the site its procedure was flown from (a tape flies from where it was
// recorded), or home; that site's lease is paid per launch, and a site we may no longer use refuses the dispatch
function procSiteOf(stack){const pr=(PROG.procs||{})[procKey(stack)];return(pr&&pr.site&&siteById(pr.site))||homeSites()[0]||curSite()}
function dispatchSite(stack){const t=procSiteOf(stack),a=siteAccessOf(t);return{t,ok:a.ok,why:a.ok?'':a.why,fee:a.ok?a.fee||0:0}}
function dispatchQuote(c,stack){const e=dispatchEstimate(stack,c);if(!e.ok)return e;const v=newShip(stack),lk=partLaunchWhy(v.parts);if(lk)return{ok:false,why:lk};const cost=vesselCost(v.parts).cost,
  prep=stackDays(cost,v),f=padsFree(),pad=f.indexOf(Math.min(...f)),start=f[pad];
  const busy=(PROG.dispatch||[]).some(x=>(x.status==='queued'||x.status==='deviated')&&(c.route!=null?x.route===c.route:x.cid===c.id));
  const ds=dispatchSite(stack);if(!ds.ok)return{...e,ok:false,why:ds.why};
  const rule=procWindow(e.proc,'any'),win=nextWindow(rule,start+prep);
  return{...e,ok:!busy,why:busy?'already dispatched':'',cost:cost+opsOf(cost)+ds.fee,fee:ds.fee,site:ds.t.id,prep,pad,start,launch:win.day,rule,win}}
function orderDispatch(c,stack){const q=dispatchQuote(c,stack);if(!q.ok)return false;PROG.dispatch=PROG.dispatch||[];PROG.dispN=(PROG.dispN||0)+1;
  PROG.dispatch.push({id:PROG.dispN,cid:c.id,title:cTitle(c),stack,pad:q.pad,launch:q.launch,ready:q.start+q.prep,rule:q.rule,seed:(PROG.wseed^(PROG.dispN*2654435761))>>>0,est:{p:q.p,lo:q.lo,hi:q.hi},status:'queued',ordered:PROG.day});
  HOOK.news(`Dispatched: ${cTitle(c)}, ${designName(stack)||'our design'} on pad ${q.pad+1}, launch in ${Math.ceil(q.launch-PROG.day)} days${winNote(q.win)} (success ~${Math.round(q.p*100)}%)`,'');HOOK.save();return true}
// interim resolver: the estimate rolled with the dispatch's own seed, the orbit scattered by the procedure and the compute era
function dispatchRoll(D,v,c){const R=rng(D.seed),e=dispatchEstimate(D.stack,c);if(!e.ok)return{ok:false,why:e.why};
  if(R()>=e.pS)return{ok:false,why:'it broke up in the climb'};if(R()>=e.pLow)return{ok:false,why:'an engine failed to light in the ascent; range safety ended the flight'};
  if(R()>=e.pM)return{deviation:{kind:'short',why:'running short of propellant: the circularisation can\'t be finished as planned',entry:devState(D,c,'short')}};
  if(R()>=e.pRelight)return{deviation:{kind:'relight',why:'the upper stage failed to relight for the circularisation',entry:devState(D,c,'relight')}};
  const T=dispatchTarget(c),sk=(3+40*predErr(v))*1e3,j=()=>(R()-0.5)*2*sk,pe=T.pe+j(),ap=T.ap+Math.abs(j());
  return{ok:true,orb:{pe:Math.min(pe,ap),ap:Math.max(pe,ap),inc:T.inc+(R()-0.5)*0.4,sci:v.parts.some(p=>p.on&&p.d.kind==='sci'),cam:v.parts.some(p=>p.on&&p.d.kind==='cam')},dv:e.proc.dv}}
// ---- deviation: the dispatch can't meet its goal and hands the flight to you. Time stops (advanceTo won't move while a
// deviation waits), and the flight is yours from that moment: take control, or let it go. If time moves on without you
// (a hand-flown launch, say), nobody was at the console and it's lost. A handed-over flight can't be reverted, or
// dispatches could be re-rolled. The state is a registry entry (vesselOf rebuilds it), as the physics side's
// dispatchRun will give; the interim resolver builds one for its two cases: the upper stage at apoapsis on the ascent's
// transfer orbit (periapsis in the air), with the propellant the circularisation needs ('relight') or too little ('short').
const devWaiting=()=>(PROG.dispatch||[]).filter(x=>x.status==='deviated');
// ---- the network screen's model (QUEUE Q154; NOTES § UI "Network screen plan"): one pure function the screen draws
// from, so it never computes. N1's fleet and pads (as flow's netFallback built them, plus dispatches waiting for you),
// N2's nodes as they exist today (our sites, ground stations, satellites by body and orbit band, stations and bases
// with their supplies), no routes until routines exist, and the bottleneck: the crewed node shortest of supplies.
const NET_BAND=h=>h<2e6?'low':h<2e7?'high':'stationary';
function netModel(){const D=PROG.day||0,fleet=[],pads=[],nodes=[],T=D*DAY_S;
  const routes=(PROG.routes||[]).map(r=>{const B=routeBusy(r);return{id:r.id,kind:'satellites',name:r.name,from:procSiteOf(r.stack).id,to:`Tellus ${NET_BAND(r.alt*1e3)}`,keep:r.keep,up:routeSats(r).length,auto:r.auto,why:r.auto?'':routeAutoWhy(r),next:B?B.launch:null,runs:r.runs,clean:r.clean}});   // Q184
  for(const q of PROG.sats||[]){if(q.junk||q.docked)continue;const body=q.bodyName||'Tellus',life=q.landed?Infinity:skLife(q);
    const fall=q.landed?Infinity:decayLife(q),then=isFinite(fall)?`, then re-enters`:'';   // (flow, Q203) what Fleet says: decay, not "0 more days"
    fleet.push({id:q.id,name:q.name,kind:satKind(q),where:q.landed?`on ${body}`:`${body} orbit`,
      next:q.landed?'on the surface':q.adrift!=null?(isFinite(fall)?`adrift: re-enters in about ${daysS(fall)}`:'adrift: out of propellant'):life>=1&&isFinite(life)?q.tvOn?`on the capital's screens ${daysS(life)} more (holding and trimming its tilt), then its tanks are dry`:`holds its orbit ${daysS(life)} more${then}`:isFinite(fall)?`re-enters in about ${daysS(fall)}`:'holds its orbit',
      t:isFinite(life)&&life>=1?life:isFinite(fall)?fall:null})}
  for(const x of PROG.dispatch||[]){if(x.status==='queued')fleet.push({dev:x.id,name:x.title,kind:'Dispatch',where:`pad ${x.pad+1}`,next:`launches in ${Math.ceil(x.launch-D)} days`,t:x.launch-D});
    else if(x.status==='deviated')fleet.push({dev:x.id,name:x.title,kind:'Dispatch',where:'in flight',next:`needs you: ${x.dev&&x.dev.why||'a deviation'}`,t:0})}
  for(let p=0;p<padsN();p++)pads.push({pad:p,bars:(PROG.dispatch||[]).filter(x=>x.status==='queued'&&x.pad===p)
    .flatMap(x=>{const r=Math.min(x.launch,x.ready??x.launch),t=`${x.title} · ${designName(x.stack)||'our design'}`;return[{from:Math.max(D,x.ordered??D),to:r,kind:'dispatch',title:t,route:x.route??null},...(x.launch-r>=0.05?[{from:Math.max(D,r),to:x.launch,kind:'window',title:`${t}: waiting for its window`}]:[])]})});
  for(const t of homeSites())nodes.push({id:`site:${t.id}`,kind:'site',body:'Tellus',slot:'surface',name:t.name,stock:{},need:{}});
  for(const g of stationsAll())if(g.ci!=null)nodes.push({id:`gs:${g.ci}`,kind:'ground station',body:'Tellus',slot:'surface',name:g.name,stock:{},need:{}});
  for(const q of PROG.sats||[]){if(q.junk||q.docked)continue;const body=q.bodyName||'Tellus';let slot='surface';
    if(!q.landed){const B=BODIES.find(b=>b.name===body)||TELLUS;try{const[r]=q.bodyName?[q.r]:satAt(q,T);slot=NET_BAND(len(r)-B.R)}catch(e){slot='low'}}
    const st=q.beacon?baseOf(q):q.landed?null:stationOf(q),crewed=st&&st.crew>0;
    if(q.landed&&!q.beacon&&baseOfMember(q))continue;   // a base's member is part of the base's node
    nodes.push({id:`reg:${q.id}`,kind:q.beacon?'base':st&&(st.berths||st.labs)?'station':satKind(q).toLowerCase(),body,slot,name:q.name,
      stock:st?{supplies:Math.round(st.sup*1000)}:{},need:crewed?{supplies:Math.round(st.crew*SUP_DAY*1000)}:{},days:crewed?st.days:null,paused:!!(q.adrift!=null||q.supOut)})}
  let worst=null;for(const n of nodes)if(n.days!=null&&n.days<30&&(!worst||n.days<worst.days))worst=n;
  const bottleneck=worst?{text:`${worst.name} has ${Math.floor(worst.days)} day${Math.floor(worst.days)===1?'':'s'} of supplies left`,node:worst.id,good:'supplies'}:null;
  const cover=[TELLUS,...BODIES.filter(b=>b!==TELLUS&&(PROG.sats||[]).some(q=>!q.junk&&q.bodyName===b.name))].map(b=>({body:b.name,...coverOf(b,T)}));   // space Q173: links home and coverage
  return{nodes,routes,bottleneck,fleet,pads,links:netLinks(T),cover}}
function devState(D,c,kind){const v=newShip(D.stack),e=dispatchEstimate(D.stack,c),T=PROG.day*DAY_S,alt=c.p.alt*1e3,ra=TELLUS.R+alt,rp=TELLUS.R+30e3;
  let n=0;while(v.events.slice(v.evIdx).some(x=>x.decouple.length)&&n++<20)stage(v);   // drop down to the top stage (lit in the ascent)
  const va=Math.sqrt(TELLUS.mu*2*rp/(ra*(ra+rp))),need=Math.sqrt(TELLUS.mu/ra)-va,want=kind==='short'?0.6*need:need+Math.max(0,e.margin||0);
  const tanks=v.parts.filter(p=>p.on&&p.res&&Object.keys(p.res).length),full=tanks.map(p=>({...p.res}));let lo=0,hi=1;
  const setK=k=>tanks.forEach((p,i)=>{for(const x in p.res)p.res[x]=full[i][x]*k});
  for(let i=0;i<40;i++){const m=(lo+hi)/2;setK(m);geom(v);if(dvRemaining(v).tot<want)lo=m;else hi=m}setK(hi);geom(v);
  const site=homeSites()[0]||SITES[0],u=norm(fromPF(TELLUS,site.u,T)),east=norm(cross([0,1,0],u)),dr=0.4,up=norm(add(mul(u,Math.cos(dr)),mul(east,Math.sin(dr)))),pro=norm(cross([0,1,0],up));
  const rr=mul(up,ra),vv=mul(pro,va),X=norm(cross(pro,up)),q=qFromBasis(X,pro,cross(X,pro));v.r=rr;v.v=vv;v.q=q;
  const on=v.parts.filter(p=>p.on);
  return{stack:JSON.parse(JSON.stringify(D.stack)),shape:shapeOf(on,false),vst:vstOf(v),r:rr,v:vv,epoch:T,qo:qmul(qconj(orbQ(rr,vv)),q),cm:(v.cm||[0,0,0]).slice(),name:`${designName(D.stack)||'Dispatch'} ${D.id}`,attached:[]}}
function loseDeviation(id,why){const D=(PROG.dispatch||[]).find(x=>x.id===id&&x.status==='deviated');if(!D)return false;D.status='failed';D.why=why||D.dev.why;
  HOOK.news(`Dispatched flight lost: ${D.title}. ${D.why}`,'bad');HOOK.save();return true}
// ---- dispatch to a base (QUEUE Q61): a supply run. The design's own ascent procedure, then a transfer, a low capture and
// a landing at the base's beacon (the bodies session's landAt: within ~5 m); what lands is registered there and joins the
// base (within BASE_R) with its supplies, berths and crew. Repeats only: the body was landed on by hand first (its
// landing first) and the base exists. Flown for real by procFly, so the design must have the Δv; no contract pays it.
const BASE_FIRST={Selene:'selland',Nyx:'nyxland'},BASE_ERA=COMP_ERAS.findIndex(e=>e.id==='board');
function baseRunProc(stack,base){const asc=(PROG.procs||{})[procKey(stack)];if(!asc||asc.kind!=='orbit'||!asc.pitch)return null;
  const B=BODIES.find(b=>b.name===base.bodyName);if(!B||B===TELLUS)return null;const low=B.name==='Nyx'?{pass:15e3,ap:25e3,pe:10e3}:{pass:10e3,ap:20e3,pe:8e3};
  return{...asc,kind:'mission',phases:[{k:'transfer',to:B.name,pass:low.pass,site:base.pf.slice()},{k:'capture',ap:low.ap,pe:low.pe},{k:'land',site:base.pf.slice()}]}}
function baseRunQuote(base,stack){if(!base||!base.beacon)return{ok:false,why:'not a base'};const f0=BASE_FIRST[base.bodyName];
  {const a=autoAllowed('moon');if(!a.ok)return{ok:false,why:a.why}}   // MIDGAME's automation ladder (D7; the table: space's autoAllowed, Q127)
  if(f0&&!PROG.done[f0])return{ok:false,why:`land on ${base.bodyName} by hand first`};if(!isV2(stack)&&(!Array.isArray(stack)||!stack.length))return{ok:false,why:'no design on the design table'};   // a v2 design counts (Q164: the Probe is one)
  {const lk=partLaunchWhy(newShip(stack).parts);if(lk)return{ok:false,why:lk}}   // Q190: no late parts on a supply run either
  if(!baseRunProc(stack,base))return{ok:false,why:'this design has no ascent procedure: fly it to orbit by hand first'};
  if((PROG.dispatch||[]).some(x=>x.status==='queued'&&x.base===base.id))return{ok:false,why:'a supply run is already on its way'};
  const ds=dispatchSite(stack);if(!ds.ok)return{ok:false,why:ds.why};
  const v=newShip(stack),cost=vesselCost(v.parts).cost,prep=stackDays(cost,v),f=padsFree(),pad=f.indexOf(Math.min(...f)),start=f[pad];
  const rule=procWindow((PROG.procs||{})[procKey(stack)],'light',{body:base.bodyName,pf:base.pf,name:base.name}),win=nextWindow(rule,start+prep);   // land in daylight (Q185)
  return{ok:true,why:'',cost:cost+opsOf(cost)+ds.fee,fee:ds.fee,site:ds.t.id,prep,pad,start,launch:win.day,rule,win}}
function orderBaseRun(base,stack){const q=baseRunQuote(base,stack);if(!q.ok)return q;PROG.dispatch=PROG.dispatch||[];PROG.dispN=(PROG.dispN||0)+1;
  PROG.dispatch.push({id:PROG.dispN,base:base.id,title:`Supply run to ${base.name}`,stack,pad:q.pad,launch:q.launch,ready:q.start+q.prep,rule:q.rule,seed:(PROG.wseed^(PROG.dispN*2654435761))>>>0,est:{p:null},status:'queued',ordered:PROG.day});
  HOOK.news(`Dispatched: a supply run to ${base.name}, ${designName(stack)||'our design'} on pad ${q.pad+1}, launch in ${Math.ceil(q.launch-PROG.day)} days${winNote(q.win)}`,'');HOOK.save();return{...q,ok:true}}
// the base's line in the Fleet tab: a supply run with the design in Assembly, or why not, or the one on its way
function baseRunLine(base,stack){const D=(PROG.dispatch||[]).find(x=>x.status==='queued'&&x.base===base.id);
  if(D)return`<div class="sub dim">Supply run: ${designName(D.stack)||'our design'} on pad ${D.pad+1}, launches in ${Math.ceil(D.launch-PROG.day)} d</div>`;
  const q=baseRunQuote(base,stack);return q.ok?`<div class="sub dim"><button data-baserun="${base.id}" title="it lands at the beacon if it has the Δv">Supply run with ${designName(stack)||'this design'}</button> launches in ${Math.ceil(q.launch-PROG.day)} d${winNote(q.win)}, ${fmtM(q.cost)}</div>`:`<div class="sub dim">Supply run: ${q.why}</div>`}
// the run itself (dispatchTick, launch day): physics decides; a landing within BASE_R of the beacon joins the base
function baseRun(D,v){const base=(PROG.sats||[]).find(q=>q.id===D.base&&q.landed&&q.beacon);if(!base)return{ok:false,why:'the base is gone'};
  const proc=baseRunProc(D.stack,base);if(!proc)return{ok:false,why:'no ascent procedure'};const B=BODIES.find(b=>b.name===base.bodyName);
  const f=procFly(D.stack,proc,null,{name:`${designName(D.stack)||'Supply run'} ${D.id}`,site:procSiteOf(D.stack)});const s=f.s;
  if(!s||!s.alive)return{ok:false,why:f.why||'it was lost'};if(f.dev)return{deviation:{kind:f.dev.kind,why:f.dev.why,entry:f.entry}};
  if(!s.landed||s.body!==B||!s.pf)return{ok:false,why:'it did not land'};const miss=pfDist(B,s.pf,base.pf);
  s.rec.day0=PROG.day;const q=landRegister(s,s.rec);return{ok:true,landed:q,miss,joined:miss<=BASE_R,dv:f.dv}}
const WATCH_WAIT=0.5;   // days a watched dispatch waits at its launch for you (flow, Q43)
function dispatchTick(){for(const D of devWaiting())if(PROG.day>D.dev.at+0.5)loseDeviation(D.id,`${D.dev.why}, and nobody was at the console`);
  for(const D of PROG.dispatch||[]){if(D.status!=='queued'||PROG.day<D.launch-1e-9)continue;
  const c=D.base!=null?null:D.route!=null?routeC(D.route):(PROG.active||[]).find(x=>x.id===D.cid);if(D.base==null&&!c){D.status='cancelled';HOOK.news(`Dispatch stood down: ${D.title} is no longer on our books`,'warn');continue}
  const dsx=dispatchSite(D.stack);if(!dsx.ok){D.status='cancelled';D.why=dsx.why;HOOK.news(`Dispatch stood down: ${D.title}. ${dsx.why}`,'warn');continue}
  const site=dsx.t;if(site&&siteWeather(site,PROG.day*DAY_S).scrub&&(D.slips||0)<SCRUB_MAX){D.slips=(D.slips||0)+1;D.launch=nextWindow(D.rule,D.launch+1).day;HOOK.news(`Weather scrub: the dispatched ${D.title} slips a day`,'warn');continue}
  const v=newShip(D.stack),cost=vesselCost(v.parts).cost,ops=opsOf(cost)+dsx.fee;if(PROG.funds<cost+ops){D.launch=nextWindow(D.rule,D.launch+10).day;HOOK.news(`Dispatch held: not enough money to fly ${D.title}; 10 days`,'warn');continue}
  if(D.watch&&D.cid!=null&&PROG.day<D.launch+WATCH_WAIT)continue;   // (flow, Q43) waiting for you to watch it; half a day without you and it flies itself
  D.watch=false;  PROG.funds-=cost+ops;ledAdd('dispatch',-(cost+ops));importNews(v);prodUnits(v);PROG.flights++;
  const run=HOOK.dispatchRun||(typeof dispatchRun==='function'?dispatchRun:null),res=D.base!=null?baseRun(D,v):run?run(D,v,c):dispatchRoll(D,v,c);
  if(D.base!=null&&!res.deviation){D.status=res.ok?'done':'failed';D.flown=PROG.day;D.why=res.why||'';const sb=(PROG.sats||[]).find(q=>q.id===D.base);   // a supply run: no contract to settle
    HOOK.news(res.ok?`${D.title}: landed ${res.miss<1e3?`${res.miss.toFixed(0)} m`:`${(res.miss/1e3).toFixed(1)} km`} from the beacon${res.joined?`, now part of ${sb?sb.name:'the base'}`:', too far to join the base'}`:`${D.title} failed: ${res.why}`,res.ok&&res.joined?'ok':'bad');HOOK.save();continue}
  if(res.deviation){D.status='deviated';D.dev={...res.deviation,at:PROG.day};HOOK.news(`⚠ A dispatched flight needs you: ${D.title}. ${res.deviation.why}`,'bad');HOOK.save();continue}
  D.status=res.ok?'done':'failed';D.flown=PROG.day;D.why=res.why||'';if(res.orb)D.orb=res.orb;
  const seen={};for(const p of v.parts)if(p.on)seen[p.d.key]=p.d.kind==='engine'?{fly:1,maxq:1,burn:1}:{fly:1,maxq:1};khLearn({khSeen:seen});
  if(D.route!=null){routeRun(D,res);HOOK.save();continue}   // a routine's run (Q184): no contract to settle
  if(res.ok){const R={...recNew(),orb:res.orb,dv:res.dv,dispatched:true};contractEval({rec:R,parts:v.parts});   // a whole record (R14): every contract's check reads it, and a stub threw on `R.qPart`
    HOOK.news(R.cdone.length?`Dispatched flight to orbit: ${res.orb.pe/1e3|0}×${res.orb.ap/1e3|0} km, ${R.cdone.join(', ')}`:`Dispatched flight reached ${res.orb.pe/1e3|0}×${res.orb.ap/1e3|0} km, outside the contract's window`,R.cdone.length?'ok':'warn')}
  else HOOK.news(`Dispatched flight lost: ${D.title}. ${D.why}`,'bad');
  HOOK.save()}}
// ---- routines (QUEUE Q184, Q110 slice 1; W27, D17.1; MIDGAME § "The automation ladder"): a route keeps N satellites
// of one design up in one orbit, M2's "routine repeat satellite launch". Made from a satellite in Tellus orbit whose
// design has an ascent procedure; its runs are dispatches with no contract (dispatchRun flies the procedure headless and
// registers what it puts up, tagged q.route). W27: ordered by hand each time at first; after ROUTE_CLEAN clean runs in a
// row, and once the ladder allows deployments (autoAllowed('deploy'), the mainframes era), the player may let it repeat
// by itself (opt-in per route, MIDGAME decision 1): routeTick then orders a run whenever fewer than `keep` of its
// satellites are up, counting one that will re-enter (or, in a slot, stop holding it) within ROUTE_LEAD days as gone. A failed
// run pauses the repeating until a clean one. Resupply routes (stations, bases) are M3, with crew (D17.1).
const ROUTE_CLEAN=3,ROUTE_LEAD=30;
const routeOf=id=>(PROG.routes||[]).find(r=>r.id===id);
const routeC=id=>{const r=routeOf(id);return r?{type:'route',route:r.id,id:-r.id,p:{alt:r.alt,inc:r.inc}}:null};
function routeFrom(q){if(!q||q.junk||q.bodyName||q.landed||q.docked)return{ok:false,why:'only a satellite in Tellus orbit'};
  if(!q.stack)return{ok:false,why:'its design was not kept'};const pr=(PROG.procs||{})[procKey(q.stack)];
  if(!pr||pr.kind!=='orbit')return{ok:false,why:'its design has no ascent procedure: fly one to orbit by hand'};
  if(q.route!=null&&routeOf(q.route))return{ok:false,why:'already on a route'};
  const[r,v]=satAt(q,PROG.day*DAY_S),el=elements(r,v,TELLUS.mu),alt=Math.round(((el.pe+el.ap)/2-TELLUS.R)/1e3),inc=Math.round(Math.acos(clamp(el.h[1]/el.hl,-1,1))*57.29578);
  return{ok:true,why:'',alt,inc}}
function makeRoute(q,keep=1){const f=routeFrom(q);if(!f.ok)return f;PROG.routes=PROG.routes||[];PROG.routeN=(PROG.routeN||0)+1;
  const r={id:PROG.routeN,name:`${satKind(q)}s at ${f.alt} km, ${f.inc}°`,stack:JSON.parse(JSON.stringify(q.stack)),alt:f.alt,inc:f.inc,keep:Math.max(1,keep|0),auto:false,paused:false,runs:0,clean:0,made:PROG.day,sat0:q.id};
  q.route=r.id;PROG.routes.push(r);HOOK.news(`A routine: keep ${r.keep} ${r.name} up, ${designName(r.stack)||'our design'} flying it`,'ok');HOOK.save();return{ok:true,route:r}}
// how long it serves its route (Q414, PLAYTEST #104): a slot the tides move (slotRate) is lost once it stops holding it; a
// low orbit only fights drag, so dry or drifting it still serves while it sinks, until it re-enters
const routeLife=q=>slotRate(q)>0?Math.min(skLife(q),decayLife(q)):skLife(q)+decayLife(q);
const routeSats=r=>(typeof satsUp==='function'?satsUp():[]).filter(q=>q.route===r.id&&!q.junk&&routeLife(q)>ROUTE_LEAD);
const routeBusy=r=>(PROG.dispatch||[]).find(x=>x.route===r.id&&(x.status==='queued'||x.status==='deviated'));
// whether it may repeat by itself, and why not
function routeAutoWhy(r){const a=autoAllowed('deploy');if(!a.ok)return a.why;if(!routeCert(r)&&r.clean<ROUTE_CLEAN)return`${ROUTE_CLEAN-r.clean} more clean run${ROUTE_CLEAN-r.clean>1?'s':''} by order first`;
  if(r.paused)return'held after a failed run: answer it in the in-tray';return''}
// (Q580, Caio 2026-11-12: "a failure should alert the player, who decides what to do") three clean runs certify a route
// once; an automatic run that fails then holds the routine and asks (a decision in the in-tray): keep repeating, or stop
// and order runs by hand. Before, the failure silently sent the route back to three more clean runs by order.
const routeCert=r=>!!(r.cert||r.clean>=ROUTE_CLEAN);
function routeFailAsk(r,why){if((PROG.decisions||[]).some(d=>d.kind==='routine'&&d.route===r.id))return;
  offerDecision({kind:'routine',route:r.id,life:60,title:`${r.name}: an automatic run failed`,
    text:`${why}. Holding with ${routeSats(r).length} of ${r.keep} up: keep repeating, or order runs yourself?`,
    opts:[['keep','Keep repeating'],['stop','Stop repeating']]})}
function routeFailAnswer(d,key){const r=routeOf(d.route);if(!r)return;r.paused=false;if(key!=='keep')r.auto=false;
  HOOK.news(key==='keep'?`${r.name}: the routine repeats again`:`${r.name}: Repeat is off; order runs from the Fleet tab`,'')}
function routeQuote(r){const c=routeC(r.id);return c?dispatchQuote(c,r.stack):{ok:false,why:'no such route'}}
function orderRoute(id,auto){const r=routeOf(id);if(!r)return{ok:false,why:'no such route'};const q=routeQuote(r);if(!q.ok)return q;
  PROG.dispatch=PROG.dispatch||[];PROG.dispN=(PROG.dispN||0)+1;
  PROG.dispatch.push({id:PROG.dispN,route:r.id,title:`${r.name}, run ${r.runs+1}`,stack:r.stack,pad:q.pad,launch:q.launch,ready:q.start+q.prep,rule:q.rule,seed:(PROG.wseed^(PROG.dispN*2654435761))>>>0,est:{p:q.p,lo:q.lo,hi:q.hi},status:'queued',ordered:PROG.day,auto:!!auto});
  HOOK.news(`${auto?'Routine':'Ordered'}: ${r.name}, run ${r.runs+1}, on pad ${q.pad+1} in ${Math.ceil(q.launch-PROG.day)} days${winNote(q.win)} (success ~${Math.round(q.p*100)}%)`,'');HOOK.save();return{...q,ok:true}}
// a run's outcome: clean = it reached the route's orbit (within 15 % of its height, 2° of its plane) and left a satellite up
function routeRun(D,res){const r=routeOf(D.route);if(!r)return;r.runs++;const o=res.orb,q=D.satId!=null&&(PROG.sats||[]).find(x=>x.id===D.satId);
  const near=o&&Math.abs((o.pe+o.ap)/2e3-r.alt)<=0.15*r.alt&&Math.abs((o.inc??r.inc)-r.inc)<=2;if(q)q.route=r.id;
  if(res.ok&&near&&q){r.clean++;if(r.clean>=ROUTE_CLEAN)r.cert=true;r.paused=false;HOOK.news(`${D.title}: ${q.name} is up (${routeSats(r).length} of ${r.keep})`,'ok')}
  else{if(routeCert(r))r.cert=true;const was=r.auto&&!r.paused,why=res.ok?`missed the route's orbit (${o?`${o.pe/1e3|0}×${o.ap/1e3|0} km`:'no orbit'})`:`failed: ${res.why||'lost'}`;r.clean=0;r.paused=r.auto;
    HOOK.news(`${D.title} ${why}${r.auto?'; the routine holds: your call, in the in-tray':''}`,'bad');if(was&&routeCert(r))routeFailAsk(r,`${D.title} ${why}`)}}
function routeTick(){for(const r of PROG.routes||[]){if(!r.auto||routeAutoWhy(r)||routeBusy(r))continue;if(routeSats(r).length>=r.keep)continue;
  const q=orderRoute(r.id,true);if(!q.ok&&!r.held){r.held=1;HOOK.news(`Routine held: ${r.name}. ${q.why}`,'warn')}else if(q.ok)r.held=0}}
function setRouteAuto(id,on){const r=routeOf(id);if(!r)return{ok:false,why:'no such route'};if(on){r.paused=false;const w=routeAutoWhy(r);if(w)return{ok:false,why:w}}else r.paused=false;r.auto=!!on;
  PROG.decisions=(PROG.decisions||[]).filter(d=>!(d.kind==='routine'&&d.route===r.id));HOOK.save();return{ok:true}}
function dropRoute(id){const r=routeOf(id);if(!r)return false;PROG.routes=PROG.routes.filter(x=>x!==r);for(const q of PROG.sats||[])if(q.route===id)delete q.route;HOOK.save();return true}
// the line under a satellite in the Fleet tab: make a routine from it, or its routine's state and controls
function routeLine(q){const r=q.route!=null&&routeOf(q.route);
  if(!r){const f=routeFrom(q);return f.ok?` · <button data-mkroute="${q.id}" title="keep this orbit filled: order runs; after ${ROUTE_CLEAN} clean ones it can repeat">Make a routine</button>`:''}
  return routeCtl(r)}
// a routine's state and controls (also the Fleet's own line for a route with nothing up, flow Q415)
function routeCtl(r){const B=routeBusy(r),w=routeAutoWhy(r),up=routeSats(r).length;
  return` · <span class="dim">routine: ${up} of ${r.keep} up${r.paused?'</span> <span class="warn">held after a failed run</span><span class="dim">':''}${B?`, run ${r.runs+1} ${B.status==='deviated'?'needs you':`launches in ${Math.ceil(B.launch-PROG.day)} d`}`:''}</span>`+
    ` <button data-rkeep="${r.id}" data-k="${r.keep+1}">keep ${r.keep+1}</button>${r.keep>1?` <button data-rkeep="${r.id}" data-k="${r.keep-1}">keep ${r.keep-1}</button>`:''}`+
    `${B?'':` <button data-rorder="${r.id}">Order a run</button>`} <button data-rauto="${r.id}" ${!r.auto&&w?`disabled title="${w}"`:''}>${r.auto?'Stop repeating':'Repeat by itself'}</button> <button data-rdrop="${r.id}">End</button>`}
// ---- dry runs as the trajectory office's study (QUEUE Q46; the bodies session's procAdopt does the flying): the office
// tries every stored orbit procedure on a design that has none, headless. It costs like a study (the computing era,
// the centre's speed), DRY_K times dearer and a quarter more per procedure tried, and the days pass when ordered.
// What it measures is kept: the provisional procedure carries its margin, and its estimates are PROV_UNC wider.
const DRY_K=1.5,PROV_UNC=0.15;
const dryCands=()=>Object.keys(PROG.procs||{}).filter(k=>{const p=PROG.procs[k];return p.kind==='orbit'&&p.pitch&&!p.prov}).length;
function dryQuote(stack){if(!isV2(stack)&&(!Array.isArray(stack)||!stack.length))return{ok:false,why:'no design on the floor'};const own=(PROG.procs||{})[procKey(stack)];
  if(own)return{ok:false,why:own.prov?`already borrows ${own.from}'s procedure`:'it has its own procedure'};const n=dryCands();if(!n)return{ok:false,why:'no stored procedure to try'};
  const E=COMP_ERAS[compEra()],sp=FAC.centre.speed[facLv('centre')];
  return{ok:true,why:'',n,cost:Math.round(E.study.cost*DRY_K*(1+0.25*(n-1))*10)/10,days:Math.max(0.5,Math.round(E.study.days*sp*(0.5+0.25*n)*2)/2)}}
function orderDryRun(stack,target){const q=dryQuote(stack);if(!q.ok)return q;if(PROG.funds<q.cost)return{ok:false,why:`the study costs ${fmtM(q.cost)}`};
  PROG.funds-=q.cost;advanceDays(q.days);const r=procAdopt(stack,target);
  if(r.ok){r.proc.margin=r.margin;r.proc.mT=target||r.proc.target||null}else HOOK.news(`Trajectory office, ${q.days} days and ${fmtM(q.cost)}: ${r.why}. This design needs a run-through by hand`,'warn');
  HOOK.save();return{...r,cost:q.cost,days:q.days}}
function dispatchLine(c,stack){const O=dispatchOptions(c);if(!O.length&&!DISPATCH_TYPES.includes(c.type))return'';const D=(PROG.dispatch||[]).find(x=>x.status==='queued'&&x.cid===c.id);
  if(D)return`<div class="sub dim">Dispatched: ${designName(D.stack)||'our design'} on pad ${D.pad+1}, launches in ${Math.ceil(D.launch-PROG.day)} d (~${Math.round(D.est.p*100)}%)</div>`;
  const dq=dryQuote(stack),dry=dq.ok?`<div class="sub dim"><button data-dry="${c.id}" title="the trajectory office tries our ${dq.n} stored procedure${dq.n>1?'s':''} on it">Try our procedures on ${designName(stack)||'this design'}</button> ${dq.days} d, ${fmtM(dq.cost)}</div>`:'';   // Q46
  if(!O.length)return`<div class="sub dim" title="fly one to orbit by hand first">Dispatch: no stored procedure flies this yet</div>`+dry;
  const o=O[0],q=dispatchQuote(c,o.stack),pc=x=>Math.round(x*100);
  return`<div class="sub">Dispatch ${designName(o.stack)||'our design'}: success ~${pc(o.e.p)}% (${pc(o.e.lo)}–${pc(o.e.hi)}%), launches in ${Math.ceil(q.launch-PROG.day)} d on pad ${q.pad+1}, ${fmtM(q.cost)} `+
    `<button data-disp="${c.id}" ${q.ok?'':'disabled'}>Dispatch</button></div>`+dry}
function devTick(){const J=PROG.devJob;if(!J||PROG.day<J.end)return;PROG.devJob=null;PROG.dev=PROG.dev||{};const e=PROG.dev[J.k]||(PROG.dev[J.k]={});e[J.g]=(e[J.g]||0)+1;
  PROG.cert[J.k]=Math.max(0.5,certOf(J.k)-0.1);PROG.kh=PROG.kh||{};const h=PROG.kh[J.k]||(PROG.kh[J.k]={use:use0(J.k),reg:{}});h.use=Math.max(0,h.use-0.1);
  HOOK.news(`New design: the ${PARTS[J.k].name} is ${DEV_GOALS[J.g].toLowerCase()} (mark ${(e.cheap||0)+(e.rel||0)+(e.dur||0)+1}); it has to prove itself again`,'ok');HOOK.save()}
function standTick(){const S2=PROG.stand2;if(!S2||!S2.job||PROG.day<S2.job.end)return;const{k,mode}=S2.job,d=PARTS[k];S2.job=null;S2.done++;
  const seen={fly:1,maxq:1,heat:1};if(d&&d.kind==='engine')seen.burn=1;
  if(mode==='destroy'){PROG.cert[k]=1;khLearn({khSeen:{[k]:{fail:1}},novMin:STAND_NOV},STAND_W);HOOK.news(`Tested to destruction: the ${d.name}'s true limits are known`,'ok')}
  else{const c=certOf(k);PROG.cert[k]=1-(1-c)*(1-0.5*Math.min(1,0.6/0.4));khLearn({khSeen:{[k]:seen},novMin:STAND_NOV},STAND_W);HOOK.news(`Qualification run complete: ${d.name}`,'ok')}
  HOOK.save()}
// an ignition event: each engine in the segment rolls against its know-how (deterministic per flight, kick and part)
// ---- production lines: learning to manufacture a part is different from buying it. A line costs capital and time to
// set up: ~4× the part's price × (1 + tier), 40 + 30·tier days. Your own line (reverse-engineering) needs real know-how
// of the part (≥ 40 % use); a license from a supplier that makes it (friendly, not sanctioning us) costs 60 %, is
// quicker, starts more mature, and pays the licensor 10 % royalty per unit. Every unit built raises maturity m
// (+12 %·(1 − m) per unit): the price per unit runs from ×1.25 at m = 0 to ×0.75 at m = 1, so building at home ends up
// cheaper than buying; an immature line's engines are rougher (ignition failures ×(2 − m)); line parts start with more
// know-how and certification. Lines belong to the country: they ignore sanctions (a license keeps running) and stay
// behind on a defection.
const LINE_ROYALTY=0.1;
function prodLine(k){const L=(PROG.lines||{})[kinOf(k)];return L&&L.power===HOME&&PROG.day>=L.ready?L:null}
const prodLineK=L=>(1.25-0.5*L.m)+(L.lic!=null?LINE_ROYALTY:0);
function prodQuote(k){const t=tierOf(k),base=(PRICE[k]??3)*4*(1+t),days=40+30*t,x=sourceOf(k),lic=x.how==='import'?x.from:null;
  const can=khUse(k)>=0.4,licOK=lic!=null&&relOf(HOME,lic)>0.2&&!sanctioned(lic);
  const lk=partOpen(k),shut=lk.ok?'':`not open yet: it ${lk.why}`;   // (D34, Q579) no closed part is made or licensed
  return{own:{cost:base,days,ok:can&&!shut,why:shut||(can?'':'fly it first: know-how 40 %+')},lic:{cost:base*0.6,days:Math.round(days*0.7),ok:licOK&&!shut,from:lic,
    why:shut?shut:lic==null?'no foreign maker to license from':!licOK?`${POWERS[lic].root} won't license it`:''}}}
function startProdLine(k,mode){const Q=prodQuote(k)[mode];if(!Q.ok||PROG.funds<Q.cost)return false;const L0=(PROG.lines||{})[k];if(L0&&L0.power===HOME)return false;
  PROG.funds-=Q.cost;(PROG.lines=PROG.lines||{})[k]={power:HOME,lic:mode==='lic'?Q.from:null,start:PROG.day,ready:PROG.day+Q.days,m:mode==='lic'?0.3:0.05,units:0};
  if(mode==='lic')opAdd(Q.from,3);else opAdd(HOME,2*natK());
  HOOK.news(mode==='lic'?`License signed: ${POWERS[Q.from].root}'s ${PARTS[k].name}, ${Q.days} days to tool up`:`A production line for the ${PARTS[k].name}: ${Q.days} days to tool up`,'ok');HOOK.save();return true}
function prodUnits(s){for(const k of new Set(s.parts.map(p=>p.d.key))){const L=prodLine(k);if(!L)continue;const n=s.parts.filter(p=>p.d.key===k).length;
  for(let i=0;i<n;i++){L.m+=0.12*(1-L.m);L.units++}if(L.lic!=null)opAdd(L.lic,0.2)}}
function igniteOK(s,k){if(TEST.nofail||!lvl().fail||!khOn()||!s.rec)return true;   // (Easy: engines always light, Q476)
  for(const p of s.parts){if(!p.on||p.seg!==k||p.d.kind!=='engine')continue;const f=ignFail(p.d.key);   // early units from a young line are rougher
    const roll=t=>((Math.sin((PROG.flights+1)*12.9898+(s.kickN||0)*78.233+p.i*37.719+(SIM?SIM.seed*0.0137:0)+(PROG.wseed%65536)*0.0071+t*53.117)*43758.5453)%1+1)%1;   // a simulator run rolls on its own seed; each career on its world's (Q580: without it every new player's second flight lost the same engine)
    let x=roll(0);if(x<f){const E=engRelights(s);for(let t=1;t<=E.n&&x<f;t++){x=roll(t);if(x>=f)HOOK.msg(`${p.d.name} failed to light; ${E.a.name} relit it${t>1?` on the ${t===2?'second':'third'} try`:''}`)}}   // (Q626) the engineer's relight
    if(x<f){const set=s.rec.khSeen[p.d.key]||(s.rec.khSeen[p.d.key]={});set.fail=1;
      HOOK.msg(`${p.d.name} failed to ignite (we're still learning it)`);debFail(s,'ignite',`the ${p.d.name} failed to light (know-how ${(khBar(p.d.key)*100).toFixed(0)}%)`);return false}}
  return true}
// generated flavours: the two biggest economies are the superpowers (open or closed by their second alignment axis), the
// rest by what they have: rich and low-tech → resource state, high tension of alignment → security state, etc.
(()=>{const R=rng(777),big=POWERS.slice().sort((a,b)=>b.econ*b.tech-a.econ*a.tech);
  big.forEach((p,k)=>{p.arch=k<2?(p.align[1]>0?'closedSuper':'openSuper'):p.econ>1.3&&p.tech<0.85?'resource':p.align[1]>0.4?'security':p.tech>0.95?'rising':R()<0.6?'frugal':'rising'});
  if(big[0].arch===big[1].arch)big[1].arch=big[0].arch==='openSuper'?'closedSuper':'openSuper'})();   // a rivalry needs both kinds
// ---- powers as content (QUEUE Q103, POWERS.md 1.0.0): each power's hardware **school** (look only: a school never
// changes a part's physics) drawn from its archetype's affinities; its name from the school's syllables, its form of
// government from the archetype's list. A resource state has no school of its own: it flies its contractor's (its best
// friend's). The superpowers' schools differ (their affinities don't overlap); two powers sharing a school get hues
// apart. Its own seeded draws, after the archetypes, so places, economies and relations are as before; the launch sites
// are named after this (extendSites).
const SCHOOLS={cape:{name:'Cape',syl:['tor','hav','bru','den','kas','mar','tel','ston','wick','burn','ash'],n:[1,2]},
  steppe:{name:'Steppe',syl:['ve','lo','rya','ma','risk','vo','ra','sko','na','tov','mir'],n:[2,3]},
  arsenal:{name:'Arsenal',syl:['kat','tar','dunn','gor','bak','zar','rik','tuk','dag','mok'],n:[1,2]},
  coastal:{name:'Coastal',syl:['a','les','sa','ou','relle','li','na','ve','ro','ette','mo'],n:[2,3]},
  mountain:{name:'Mountain',syl:['ka','no','ra','i','su','ma','ta','ko','hi','ya','se'],n:[3,3]},
  isle:{name:'Isle',syl:['ly','ra','pa','va','ki','mo','tai','no','re','wa'],n:[2,2]}};
const SCHOOL_W={openSuper:{cape:.6,coastal:.2,mountain:.2},closedSuper:{steppe:.7,arsenal:.3},rising:{arsenal:.4,mountain:.4,steppe:.2},
  frugal:{coastal:.5,mountain:.3,isle:.2},resource:null,security:{arsenal:.6,steppe:.3,mountain:.1}};
const ARCH_FORMS={openSuper:['# Union','United Provinces of #','# Commonwealth'],closedSuper:['# Federation','# Union',"People's Republic of #"],
  rising:['Republic of #','# Republic'],frugal:['Kingdom of #','# Confederacy','Free State of #'],resource:['Kingdom of #','Emirate of #','Sultanate of #'],security:['Republic of #','# State']};
(()=>{const R=rng(31337),pick=w=>{let x=R()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){x-=w[k];if(x<=0)return k}return Object.keys(w)[0]},used=new Set(),forms=new Set();
  for(const p of POWERS)if(SCHOOL_W[p.arch]){const r=rng(WSEED*7907+p.i*131+17),w=SCHOOL_W[p.arch],x=r()*Object.values(w).reduce((a,b)=>a+b,0);let acc=0;   // the look lane's draw (app/gl.js schoolOf), so both agree
    for(const k in w){acc+=w[k];if(x<acc){p.school=k;break}}p.school=p.school||Object.keys(w)[0]}
  for(const p of POWERS)if(!p.school){const c=POWERS.filter(q=>q!==p&&q.school).sort((a,b)=>Math.hypot(a.align[0]-p.align[0],a.align[1]-p.align[1])-Math.hypot(b.align[0]-p.align[0],b.align[1]-p.align[1]))[0];p.school=c?c.school:'cape';p.contractor=c?c.i:null}
  for(const p of POWERS){const S=SCHOOLS[p.school];let nm='';
    for(let t=0;t<50&&(!nm||used.has(nm));t++){const n=S.n[0]+(R()*(S.n[1]-S.n[0]+1)|0);nm='';for(let k=0;k<n;k++)nm+=S.syl[R()*S.syl.length|0];nm=nm[0].toUpperCase()+nm.slice(1)}
    used.add(nm);const F=ARCH_FORMS[p.arch]||FORMS,fs=F.filter(f=>!forms.has(f)),f=(fs.length?fs:F)[R()*(fs.length||F.length)|0];forms.add(f);
    p.root=nm;p.name=f.replace('#',nm)}
  for(const p of POWERS)for(const q of POWERS)if(q.i<p.i&&q.school===p.school&&Math.abs(((p.hue-q.hue+540)%360)-180)<40)p.hue=(p.hue+120)%360})();
const archOf=i=>i===0&&PROG.homeArch?PROG.homeArch:POWERS[i].arch,flav=i=>ARCH[archOf(i)];
const natOf=i=>(PROG.nat||{})[i]??flav(i).nat,natK=()=>0.3+1.4*natOf(HOME);   // natK: 1 at nationalism 0.5
const tensionOf=i=>Math.max(0,...POWERS.filter(p=>p.i!==i).map(p=>-relOf(i,p.i)));
const natWord=n=>n>.7?'fervent':n>.5?'high':n>.3?'moderate':'low';
// failures at home: open programs take the whole hit now; closed ones a part, the rest piles up as leak risk
function failHit(x,what){const o=flav(HOME).open;opAdd(HOME,x*(0.4+0.6*o));
  if(o<0.5){PROG.hush=(PROG.hush||0)+1;PROG.hushPen=(PROG.hushPen||0)+x*0.6*(1-o)*1.5;HOOK.news(`Officially, nothing happened (${what})`,'warn')}}
function flavTick(d,R,dd=d){PROG.nat=PROG.nat||{};
  for(const p of POWERS){const n=natOf(p.i),tgt=clamp(flav(p.i).nat+0.3*tensionOf(p.i),0,1);PROG.nat[p.i]=n+(tgt-n)*(1-Math.exp(-d/200))}
  // the commodity cycle (its own clock, ~500 days)
  const c0=PROG.comm||0;if(R||PROG.commPh!=null){PROG.commPh=(PROG.commPh??R()*6.28)+d*6.2832/500+(R?(R()-.5)*0.2*Math.sqrt(dd/10):0);PROG.comm=clamp(0.8*Math.sin(PROG.commPh),-1,1)}
  if(flav(HOME).money==='commodity'){if(c0<0.5&&PROG.comm>=0.5)HOOK.news('Commodity boom: the treasury is overflowing','ok');if(c0>-0.5&&PROG.comm<=-0.5)HOOK.news('Commodity bust: belts tighten everywhere, rockets included','bad')}
  const F=flav(HOME);
  // leaks of hushed-up failures: likelier the more there are
  if(PROG.hush&&R&&R()<1-Math.exp(-dd*0.002*PROG.hush)){opAdd(HOME,PROG.hushPen);   // hushPen is the (negative) deferred hit
    HOOK.news(`Leaked: the program quietly lost ${PROG.hush} flight${PROG.hush>1?'s':''} it never admitted to`,'bad');PROG.hush=0;PROG.hushPen=0;for(const m of PROG.memorial||[])m.hushed=false}   // (Q182) the hushed dead are named
  // elections (open programs): budget mood for the next term
  if(F.open>=0.6&&(PROG.nextElection!=null||R)){if(PROG.nextElection==null)PROG.nextElection=300+R()*200;
    if(PROG.day>=PROG.nextElection-50&&!PROG.electionWarned){PROG.electionWarned=true;HOOK.news('Election in 50 days: a success now would not hurt','warn')}
    if(PROG.day>=PROG.nextElection){const o=opOf(HOME);PROG.bmult=o>55?1.25:o<40?0.7:1;PROG.nextElection+=400;PROG.electionWarned=false;requalElection(o);
      HOOK.news(o>55?'Re-elected: the government doubles down on space':o<40?'New government trims the space budget':'Election: the space budget survives, unchanged',o>55?'ok':o<40?'bad':'')}}
  // the leadership's demand for a spectacular (closed programs)
  if(F.open<0.5){if(PROG.demand&&PROG.day>PROG.demand.by){opAdd(HOME,-10);HOOK.news('The leadership is displeased: no spectacular by the anniversary','bad');PROG.demand=null}
    if(!PROG.demand&&stateShare()>=0.5&&R&&R()<1-Math.exp(-dd/260)){PROG.demand={by:PROG.day+60};HOOK.news('The leadership wants a spectacular in 60 days: a first, or a 40M+ contract','warn')}}
  // regime change can cancel a security state's program
  if(F.cancel&&!PROG.cancelled&&stateShare()>=0.5&&opOf(HOME)<35&&R&&R()<1-Math.exp(-dd/600*requalRegimeK()))cancelProgram(R)}   // (Q624) likelier while a crew loss stands
function importNews(s){const ks=[...new Set(s.parts.map(p=>p.d.key))],src=ks.map(k=>[k,sourceOf(k)]),grey=src.filter(x=>x[1].how==='grey'),imp=src.filter(x=>x[1].how==='import'||(x[1].how==='giant'&&x[1].from!==HOME));
  if(grey.length)HOOK.news(`Bought through intermediaries at triple the price: ${grey.map(x=>PARTS[x[0]].name).join(', ')}`,'warn');
  if(imp.length||grey.length)opAdd(HOME,-0.4*natK()*(imp.length+grey.length)/Math.max(1,ks.length))}
function demandMet(why){if(!PROG.demand)return;PROG.demand=null;opAdd(HOME,8);if(flav(HOME).money==='patronage'){PROG.funds+=30;ledAdd('patron',30)}
  HOOK.news(`The leadership is delighted (${why})${flav(HOME).money==='patronage'?': +30M':''}`,'ok')}
function cancelProgram(R){PROG.cancelled=true;PROG.bmult=0;PROG.decisions=(PROG.decisions||[]).filter(x=>x.kind!=='defect'&&x.kind!=='hire');   // these two replace any pending career offers
  HOOK.news(`Regime change in ${POWERS[HOME].name}: the new government cancels the space program`,'bad');
  const c=POWERS.filter(p=>p.i!==HOME&&!sanctioned(p.i)).sort((a,b)=>b.econ*opOf(b.i)-a.econ*opOf(a.i))[0],V=valuation();
  if(c)offerDecision({kind:'defect',power:c.i,amt:Math.round(40+V*0.3),life:40,title:`${c.name} offers the cancelled team a new home`,text:'The program is cancelled at home. Defect, and it lives on as theirs.',opts:[['yes',`Go to ${c.root}`],['no','No']]});
  offerDecision({kind:'hire',co:`${POWERS[HOME].root} Space Collective`,amt:Math.round(30+V*0.15),life:40,title:'Go private with what is left',text:'The team keeps the hardware and its knowledge, as a private company with little money.',opts:[['yes','Go private'],['no','No']]})}   // "our government": power 0 (the launch site's) until the program changes hands (career moves)
function powerAt(pf){const u=norm(pf);if(!isLand(u))return null;let best=null,bd=Infinity;
  for(const p of POWERS){const d=Math.acos(clamp(dot(u,p.u),-1,1))-0.12*Math.log(p.econ);if(d<bd){bd=d;best=p}}return best}
for(const c of CITIES)c.power=powerAt(c.u);
extendSites();   // the launch sites need the powers' land (terrain session)
