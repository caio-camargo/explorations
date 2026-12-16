// app/program-ui.js — the Program screen: contract board, satellites, logbook, the era map; then the start-up calls. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ============================================================ program UI: the contract board (economy session)
function ownershipHTML(){const o=own(),pc=i=>`hsl(${POWERS[i].hue},70%,68%)`;
  if(!o.chosen&&!PROG.flights)return '';   // (flow, Q241 R3) the charter on the title screen asks this now (app/title.js)
  const shares=[...Object.entries(o.st).sort((a,b)=>b[1]-a[1]).map(([k,x])=>`<span style="color:${pc(+k)}">${POWERS[+k].root}</span> ${(x*100).toFixed(0)}%`),...(o.pv>0?[`private ${(o.pv*100).toFixed(0)}%`]:[])].join(' · ');
  return `<div class="ep">${progName()} <span class="dim">· ${ownKind()}</span></div><div class="sub">${shares}${o.debt>0?` · <span class="bad">debt ${fmtM(o.debt)}</span>`:''}</div>`+
    ((PROG.history||[]).length?`<div class="sub dim">${PROG.history.map(h=>`day ${h.day.toFixed(0)}: ${h.from} ${h.move}`).join('<br>')}</div>`:'')+
    (PROG.decisions||[]).map(d=>`<div class="ms" style="border-left-color:var(--warn)"><b>${d.title}</b><div class="sub">${d.text} <i>${Math.max(0,d.expires-PROG.day).toFixed(0)} days to answer</i></div>`+
      d.opts.map(([k,l])=>`<button data-dk="${d.id}:${k}">${l}</button>`).join(' ')+`</div>`).join('')}
document.addEventListener('click',e=>{const ds=e.target.dataset||{};
  if(ds.dk){const[i,k]=ds.dk.split(':');resolveDecision(+i,k);renderProgram();editorChanged()}
  else if(ds.line){const[k,m]=ds.line.split(':');if(!startProdLine(k,m))HOOK.msg('Not possible right now');renderProgram();editorChanged()}
  else if(ds.stand){if(!buildStand())HOOK.msg('Not possible right now');renderProgram()}
  else if(ds.fac){if(!buildFac(ds.fac))HOOK.msg('Not possible right now');renderProgram();editorChanged()}
  else if(ds.devtake){takeDeviation(+ds.devtake)}
  else if(ds.devlose){loseDeviation(+ds.devlose,'let go');renderProgram()}
  else if(ds.wd){if(!withdrawContract(+ds.wd))HOOK.msg('Not possible right now');renderProgram()}   // economy (Q93)
  else if(ds.mkroute){const r=makeRoute((PROG.sats||[]).find(x=>x.id===+ds.mkroute));if(!r.ok)HOOK.msg(r.why);renderProgram()}   // economy (Q184): routines
  else if(ds.rorder){const r=orderRoute(+ds.rorder);if(!r.ok)HOOK.msg(r.why);renderProgram()}
  else if(ds.rauto){const R=routeOf(+ds.rauto),r=R&&setRouteAuto(R.id,!R.auto);if(r&&!r.ok)HOOK.msg(r.why);renderProgram()}
  else if(ds.rkeep){const R=routeOf(+ds.rkeep);if(R){R.keep=Math.max(1,+ds.k);HOOK.save()}renderProgram()}
  else if(ds.rdrop){dropRoute(+ds.rdrop);renderProgram()}
  else if(ds.baserun){const b=(PROG.sats||[]).find(x=>x.id===+ds.baserun),r=b&&orderBaseRun(b,stackDef);HOOK.msg(r&&r.ok?`Supply run dispatched to ${b.name}`:`Supply run: ${r?r.why:'no such base'}`);renderProgram()}   // economy (Q61)
  else if(ds.dry){const r=orderDryRun(stackDef);HOOK.msg(r.ok?`Dry run: ${r.proc.from}'s procedure flies it, ${fmtDv(r.margin)} to spare (provisional)`:`Trajectory office: ${r.why}`);renderProgram();editorChanged()}
  else if(ds.disp){const c=PROG.active.find(x=>x.id===+ds.disp),o=c&&dispatchOptions(c)[0];if(!o||!orderDispatch(c,o.stack))HOOK.msg('Not possible right now');renderProgram()}
  else if(ds.adv){const st=advanceTo(+ds.adv);HOOK.msg(st?`Stopped: ${st.text}`:`${fmtDate(PROG.day)}`);renderProgram();editorChanged()}
  else if(ds.requal){requalChoose();renderProgram()}   // (Q624) a company requalifies when it chooses
  else if(ds.geo){const r=crewCourse(+ds.geo);if(!r.ok)HOOK.msg(`Field geology: ${r.why}`);renderProgram()}   // (Q458)
  else if(ds.dev){const[k,g]=ds.dev.split(':');if(!startDev(k,g))HOOK.msg('The design bureau is busy, or there is not enough money');renderProgram();editorChanged()}
  else if(ds.test){const[k,m]=ds.test.split(':');if(!startTest(k,m))HOOK.msg('The stand is busy, or there is not enough money');renderProgram();editorChanged()}});
// the astronaut office (Q458, crew slice 2): a card per astronaut, the most senior first, with the qualifications as badges
// (lit when earned; the title says how far along) and the field geology course; then the memorial (Q182)
const CREW_ST={ready:'ready',flying:'flying',aboard:'aboard a station',held:'held abroad',course:'at field geology school'};
function crewHTML(){const L=(PROG.crew||[]).filter(a=>a.status!=='lost').sort(crewRank),M=(PROG.memorial||[]).filter(m=>!m.hushed);if(!L.length&&!M.length)return'';
  const card=a=>{const q=crewCourseQuote(a.id),st=a.status==='course'&&a.course?`${CREW_ST.course}, ${Math.ceil(a.course.until-PROG.day)} days left`:a.status==='aboard'&&a.where!=null?`aboard ${((PROG.sats||[]).find(x=>x.id===a.where)||{name:'a station'}).name}`:CREW_ST[a.status]||a.status;
    return`<div class="crewCard"><b>${a.name}</b> <span class="dim">· ${CREW_SPEC[a.spec]||'pilot'}, class ${a.cls} · ${st} · ${a.rec.flights} flight${a.rec.flights===1?'':'s'}${a.rec.days>=1?`, ${a.rec.days.toFixed(0)} days in space`:''}${a.sen.length?` · ${a.sen.length} first${a.sen.length>1?'s':''}`:''}</span><br>`+
      crewBadges(a).map(([l,on,t])=>`<span class="badge${on?' on':''}" title="${t}">${l}</span>`).join(' ')+
      (a.quals&&a.quals.geo!=null||a.status==='course'?'':` <button data-geo="${a.id}" ${q.ok?'':'disabled'} title="${q.ok?`${GEO_DAYS} days off the roster`:q.why}">Field geology ${fmtM(GEO_COST)}, ${GEO_DAYS} d</button>`)+`</div>`};
  const q=PROG.requal,rq=q?`<div class="${q.skip?'warn':'bad'}">${q.skip?(q.rule==='company'?`Flying unrequalified since ${(q.names||[]).join(' and ')||'the crew'} ${q.why}: ${fmtM(REQ.ins)} insurance a crewed flight <button data-requal="1">Requalify</button>`:'Flying again, hushed: the cause was never fixed')
    :`${q.rule==='open'?'An inquiry grounds crews':'Crews stand down'}: ${requalWhat(q)}`}</div>`:'';   // (Q183, Q624)
  return`<div class="ep">Astronauts</div><div class="sub">`+rq+L.map(card).join('')+(PROG.crewNext!=null?`<div class="dim">The next class: ${fmtDate(PROG.crewNext)}</div>`:'')+(M.length?`<div class="dim" style="margin-top:4px">In memory: ${M.map(m=>`${m.name} (day ${Math.floor(m.day)}, ${m.vessel||'flight '+m.flight})`).join(' · ')}</div>`:'')+`</div>`}
function contractsHTML(){ensureBoard();const pc=i=>`hsl(${POWERS[i].hue},70%,68%)`,cyc=PROG.cycle||0;
  const risk=c=>{const r=offerRisk(c);return[...r.now.map(i=>`${POWERS[i].root} sanctions us at once`),...r.leak.map(i=>`${POWERS[i].root} if it leaks (${(LEAK_P(c)*100).toFixed(0)}%)`)]};
  const body=(c,act)=>`<span class="dim">${SRC[c.src].name} · </span><span style="color:${pc(c.client)}">${POWERS[c.client].root}</span>`+
    `<div class="sub">${cBrief(c)} ${act?`<b>${Math.max(0,c.deadline-PROG.day).toFixed(0)} days left</b> <button data-wd="${c.id}" title="frees the slot; the client asks again in a few months">Withdraw</button>`:`offer ends in ${Math.max(0,c.expires-PROG.day).toFixed(0)} d`}</div>`+
    (w=>w.length?`<div class="sub bad">⚠ ${w.join(' · ')}</div>`:'')(risk(c));
  // (Q286, UI.md § 3) an offer is one line: name, pay, days left, Take and Pass (⚠ when taking it risks sanctions); a click opens the rest
  const tip=c=>c.why?` title="${c.why}"`:'',row=(c,act)=>act?`<div class="ms"><b${tip(c)}>${cTitle(c)}</b> <span class="ok">${fmtM(c.p.pay)}</span> <span class="dim">· </span>${body(c,act)}</div>`
    :`<details class="ms of"><summary><b${tip(c)}>${cTitle(c)}</b> <span class="ok">${fmtM(c.p.pay)}</span> <span class="dim">· ${Math.max(0,c.expires-PROG.day).toFixed(0)} d</span>${risk(c).length?' <span class="bad" title="taking it risks sanctions: open it">⚠</span>':''} <span class="ofb"><button data-acc="${c.id}" ${PROG.active.length>=capOf()?'disabled':''}>Take</button> <button data-dec="${c.id}">Pass</button></span></summary>${body(c,act)}</details>`;
  return `<div class="ep">Contracts ${PROG.active.length}/${capOf()} <span class="dim">· economy ${cyc>.45?'booming':cyc<-.45?'in recession':cyc>.15?'growing':cyc<-.15?'slowing':'steady'}</span></div>`+
    (PROG.active.length?PROG.active.map(c=>row(c,true)+dispatchLine(c,stackDef)).join(''):'<div class="sub" title="one flight can complete several">none taken</div>')+
    `<div class="ep">Offers</div>`+(PROG.offers.length?PROG.offers.map(c=>row(c,false)).join(''):'<div class="sub">none right now</div>')+
    `<div class="sub">Standing: ${Object.keys(SRC).map(k=>`${SRC[k].name.toLowerCase()} ${standOf(k).toFixed(0)}`).join(' · ')}</div>`+
    (Object.keys(PROG.sanc||{}).filter(i=>sanctioned(+i)).map(i=>`<div class="sub bad">Sanctioned by ${POWERS[+i].name} for ${(PROG.sanc[i]-PROG.day).toFixed(0)} more days</div>`).join(''))+
    `<div class="ep">The race</div><div class="sub">`+RACE.map(id=>{const M=MISSIONS.find(m=>m.id===id),r=RIVALS[id],l=raceLost(id);
      return `${M.name.replace(/^Passenger: /,'Passenger, ')}: `+(PROG.done[id]?(l!=null?`<span class="warn">second, after ${powerMark(l)}${POWERS[l].root}</span>`:'<span class="ok">first in the world</span>'):l!=null?`<span class="bad">${powerMark(l)}${POWERS[l].root} got there first</span>`:r?`${powerMark(r.i)}${POWERS[r.i].root} expected ${r.day-PROG.day<60?'<span class="warn">soon</span>':`around day ${r.day}`}`:'open')}).join('<br>')+'</div>'}
document.addEventListener('click',e=>{const a=e.target.dataset&&(e.target.dataset.acc||e.target.dataset.dec);if(!a)return;
  if(e.target.dataset.acc){if(!acceptOffer(+a))HOOK.msg(`At capacity: ${capOf()} contracts at once`)}else declineOffer(+a);renderProgram()});
// ============================================================ program UI: satellites (planning session)
// program time now: during a flight, its launch-window day plus flight time; on the pad, the next window
const SAT_MESH=new WeakMap();   // registry entry → its mesh, built on first sight
function satMesh(q){let me=SAT_MESH.get(q.shape);if(!me){const parts=q.shape.filter(o=>shDef(o)).map(o=>({...o,d:shDef(o)}));
    for(const p of parts)if(p.mk)MARKS.set(p,{soot:p.mk[0],char:p.mk[1],cd:p.mk.slice(2),frost:0,glow:0});SAT_MESH.set(q.shape,me={mesh:partsMesh(parts),parts})}return me}   // keyed by shape: a part broken off is a new shape
const FLEET_MESH=new WeakMap();   // a fleet vessel's mesh, rebuilt when it loses parts (parts only ever come off)
function fleetMesh(v){const on=v.parts.filter(p=>p.on),k=on.length+bayKey(v)+'|'+depKey(v);let e=FLEET_MESH.get(v);if(!e||e.n!==k){if(e)e.mesh.free();e={n:k,mesh:partsMesh(on)};FLEET_MESH.set(v,e)}return e.mesh}
const bayKey=s=>s?s.parts.filter(p=>p.on&&p.d.kind==='bay').map(p=>Math.round(doorF(p)*40)).join():'';
function tNow(){return(S&&S.rec&&S.rec.launched?S.rec.day0:Math.ceil((PROG.day||0)-1e-9))*DAY_S+simT}
// economy: a deviated dispatch, handed over at the moment it deviated (not rounded to a whole day); no revert
function takeDeviation(id){const D=(PROG.dispatch||[]).find(x=>x.id===id&&x.status==='deviated');if(!D)return;const q=D.dev.entry;
  if(S)missionEnd(S);FLEET.length=0;heard.clear();impSpread=null;warpTo=null;player=null;impact=null;pendingDrops.length=0;smoke.length=0;simT=0;debris.forEach(d=>d.mesh.free());debris.length=0;booms.length=0;splashes.length=0;
  const day0=Math.max(PROG.day,q.epoch/DAY_S);advanceDays(day0-PROG.day);if(ORB_ABS)ORB_T0=day0*DAY_S;
  const s=vesselOf(q,q.epoch+(day0*DAY_S-q.epoch));const R=s.rec=recNew();
  Object.assign(R,{launched:true,day0,cost:0,ops:0,fromOrbit:true,dispatched:D.id,noRevert:true,crewInit:1,crewed:crewOn(s)>0,crewOK:true,cg:0,cgMax:0,ccab:290});
  D.status='handed';if(S)recFlightEnd(S,recTapeNow());S=s;recTape=tapeNew(q.stack,S.site);recTape.fromOrbit=true;recFlightStart(S,recTape);HOOK.rebuild();warpIdx=0;physAcc=0;go('flight');cam.dist=Math.max(18,S.len*1.6);cam.pitch=0.12;
  HOOK.msg(`${D.dev.why}: the flight is yours (no revert)`);HOOK.save()}
function flyEntry(id){const q=(PROG.sats||[]).find(x=>x.id===id&&!x.docked);if(!q||!flyable(q))return;
  if(S)missionEnd(S);FLEET.length=0;heard.clear();impSpread=null;warpTo=null;player=null;impact=null;pendingDrops.length=0;smoke.length=0;simT=0;debris.forEach(d=>d.mesh.free());debris.length=0;booms.length=0;splashes.length=0;
  const day0=Math.ceil(PROG.day-1e-9);advanceDays(day0-PROG.day);   // a flight starts on a whole day, from orbit as from the pad
  if(ORB_ABS)ORB_T0=day0*DAY_S;
  const snap=progJSON(),s=vesselOf(q,day0*DAY_S);PROG.flyHeld={q:jclone(q),day0};PROG.sats.splice(PROG.sats.indexOf(q),1);   // (R29b) kept for a reload mid-flight
  const R=s.rec=recNew();REVERT0={R,prog:snap};Object.assign(R,{launched:true,day0,cost:0,ops:OPS_FIX,fromOrbit:true,flyId:q.id,crewInit:1,crewed:crewOn(s)>0,crewOK:true,cg:0,cgMax:0,ccab:290});PROG.funds-=R.ops;
  if(S)recFlightEnd(S,recTapeNow());S=s;recTape=tapeNew(q.stack,S.site);recTape.fromOrbit=true;recFlightStart(S,recTape);HOOK.rebuild();warpIdx=0;physAcc=0;go('flight');cam.dist=Math.max(18,S.len*1.6);cam.pitch=0.12;HOOK.msg(`Flying ${s.name}`);HOOK.save()}
document.addEventListener('click',e=>{const id=e.target.dataset&&e.target.dataset.fly;if(id==null)return;flyEntry(+id)});
// (QA + space, Q542) a tester start: the design on the table, placed by placeCraft (sim/space.js) as flyEntry starts a
// flight from orbit. The program is snapshotted first, so the flight's end (missionEnd) or a Revert puts it back as it was,
// a target dummy included; Revert then starts the same placement again.
function testStart(spec){if(!TEST.on||BLD.isEmpty(stackDef)){HOOK.msg('Tester: put a design on the table first');return false}
  const day0=Math.ceil(PROG.day-1e-9),probe=newShip(stackDef),chk=placeCraft(probe,{...spec,where:spec.where==='beside'&&spec.target==='dummy'?'orbit':spec.where,T:day0*DAY_S});   // a dry run: refused before anything moves (no dummy yet)
  if(!chk.ok){HOOK.msg(`Tester: ${chk.why}`);return false}
  if(S)missionEnd(S);FLEET.length=0;heard.clear();impSpread=null;warpTo=null;player=null;impact=null;pendingDrops.length=0;smoke.length=0;simT=0;debris.forEach(d=>d.mesh.free());debris.length=0;booms.length=0;splashes.length=0;
  advanceDays(day0-PROG.day);if(ORB_ABS)ORB_T0=day0*DAY_S;
  const snap=progJSON(),s=newShip(stackDef),R=s.rec=recNew();REVERT0={R,prog:snap};
  Object.assign(R,{launched:true,day0,cost:0,ops:0,fromOrbit:true,tester:{...spec},crewInit:1,crewed:false,crewOK:true,cg:0,cgMax:0,ccab:290});
  const out=placeCraft(s,{...spec,T:day0*DAY_S});s.name=designLabel(stackDef,s)||'Tester craft';
  if(S)recFlightEnd(S,recTapeNow());S=s;recTape=tapeNew(stackDef,S.site);recTape.fromOrbit=true;recFlightStart(S,recTape);HOOK.rebuild();warpIdx=0;physAcc=0;go('flight');cam.dist=Math.max(18,S.len*1.6);cam.pitch=0.12;
  const B=S.body,el=S.landed?null:elements(S.r,S.v,B.mu),tg=out.target!=null&&(PROG.sats||[]).find(q=>q.id===out.target);
  HOOK.msg(`Tester start: ${S.landed?`on ${B.name} at ${sitePlace(S.pf)}`:spec.where==='soi'?`on the way into ${spec.body}'s sphere`:`${fmtD(el.pe-B.R)} × ${fmtD(el.ap-B.R)} round ${B.name}`}${tg?`, ${((+spec.behind||PLACE_BEHIND)/1e3).toFixed(0)} km behind ${tg.name} (the target)`:''}${out.drop?` · ${out.drop} stage${out.drop>1?'s':''} dropped`:''} · nothing from this flight is kept`);
  return true}   // (no save: a reload mid-flight must not keep the dummy)
function stationLine(q){const st=stationOf(q);if(!st)return'';
  return ` · <b>station</b>: ${st.berths} berth${st.berths===1?'':'s'}, crew ${st.crew}${st.labs?`, ${st.labs} lab${st.labs>1?'s':''}${st.crew?'':' (idle)'}`:''}, supplies ${st.crew?`${Math.floor(st.days)} days`:`${(st.sup*1000).toFixed(0)} kg`}, ${st.ports} free port${st.ports===1?'':'s'}${q.labDays?`, ${q.labDays.toFixed(0)} lab-days so far`:''}`}
function satsHTML(){return cruiseHTML()+satsHTML0()+moonSatsHTML()+landedHTML()+rvFieldHTML()}
// missions in flight (space, Q49 slice 1): what each is doing next; one waiting at an atmosphere can be flown down
function cruiseHTML(){const L=(PROG.sats||[]).filter(q=>q.cruise&&!q.docked);if(!L.length)return'';const T=tNow();
  return`<div class="ep">In flight</div>`+L.map(q=>{const B=orbBody(q),[r]=satAt(q,T),n=cruiseNext(q,T);
    const nb=q.nodes&&q.nodes[0],burn=nb?` · burn of ${len(nb.dv).toFixed(0)} m/s in ${Math.max(0,(nb.T-T)/DAY_S).toFixed(1)} days: ${nb.mc?'mission control will fly it':'yours to fly'} ${(()=>{const why=nb.mc?'':handOffWhy(q);return why?`<span class="dim">(mission control ${why})</span>`:`<button data-mc="${q.id}">${nb.mc?'Take it back':'Hand to mission control'}</button>`})()}`:'';
    return`<div class="sub"><b>${q.name}</b>${flyable(q)?` <button data-fly="${q.id}">Fly</button>`:''} · ${fmtD(len(r)-B.R)} above ${B.name} · ${n.text}${n.days!=null?`, in ${n.days<1?'less than a day':`${Math.round(n.days)} days`}`:''}${burn}</div>`}).join('')}
document.addEventListener('click',e=>{const id=e.target.dataset&&e.target.dataset.mc;if(id==null)return;const q=(PROG.sats||[]).find(x=>x.id===+id);if(q&&q.nodes&&q.nodes[0])nodeHandOff(+id,!q.nodes[0].mc);HOOK.save();renderProgram()});
// station-keeping (space, Q50) and decay (Q25): how long its propellant holds its orbit, since when it drifts, or when it
// re-enters; nothing if no tide or air pulls on it
function slotLine(q){const k=holdRate(q),L=decayLife(q),fall=L<Infinity?`re-enters in about ${daysS(L)}`:'';
  if(q.adrift!=null){if(fall)return` · <span class="dim">${fall}</span>`;return slotRate(q)>0?` · <span class="dim">adrift since day ${Math.floor(q.adrift)}, out of propellant</span>`:''}
  if(!(k>0))return'';if(q.tvOn&&!q.bodyName)return` · on the capital's screens ${daysS(skLife(q))} more (${k.toFixed(2)} m/s a day), then dry`;   // Q520
  return` · holds its orbit ${daysS(skLife(q))} more (${k.toFixed(2)} m/s a day)${fall?`, then ${fall}`:''}`}
function moonSatsHTML(){const L=moonSats().filter(q=>!q.junk),T=tNow();if(!L.length)return'';
  return[...new Set(L.map(q=>q.bodyName))].map(n=>`<div class="ep">In orbit around ${n}</div>`+L.filter(q=>q.bodyName===n).map(q=>{const B=orbBody(q),[r,v]=satAt(q,T),el=elements(r,v,B.mu),inc=Math.acos(clamp(el.h[1]/el.hl,-1,1))*57.29578;
    const kit=[q.ant&&'antenna: a relay for rovers',q.cam&&'camera',q.sci&&'instruments'].filter(Boolean).join(' + ');
    return`<div class="sub"><b>${q.name}</b>${flyable(q)?` <button data-fly="${q.id}">Fly</button>`:''} · ${fmtD(el.pe-B.R)}–${fmtD(el.ap-B.R)}, ${inc.toFixed(0)}°${kit?` · ${kit}`:''}${stationLine(q)}${slotLine(q)}</div>`}).join('')).join('')}
function landedHTML(){const L=landedUp();if(!L.length)return'';
  return'<div class="ep">On the surface</div>'+L.map(q=>{const base=q.beacon?baseOf(q):null,mem=!q.beacon&&baseOfMember(q);
    return`<div class="sub"><b>${q.name}</b>${flyable(q)?` <button data-fly="${q.id}">Fly</button>`:''} · ${q.bodyName}${q.tipped?' · <span class="warn">on its side</span>':''}${base?` · <b>base</b>: ${base.members.length} module${base.members.length===1?'':'s'}, ${base.berths} berths, crew ${base.crew}${base.labs?`, ${base.labs} lab${base.labs>1?'s':''}`:''}, supplies ${base.crew?`${Math.floor(base.days)} days`:`${(base.sup*1000).toFixed(0)} kg`}${q.labDays?`, ${q.labDays.toFixed(0)} lab-days so far`:''}`:mem?` · part of ${mem.name}`:''}</div>`+(base?baseRunLine(q,stackDef):'')}).join('')}
// the fragment bands (space, Q147): how many, the thickest band and what it means for a 2 m satellite there
function fragHTML(){const F=PROG.frag;if(!F)return'';const n=F.reduce((a,x)=>a+x,0);if(n<100)return'';const b=F.indexOf(Math.max(...F)),lo=Math.round((TELLUS.atm+b*BAND_W)/1e3),
  K=PRESSURE_K[pressureOf('debris')]||0,r=4*2*2*F[b]/bandV(b)*Math.sqrt(TELLUS.mu/bandR(b))*DAY_S*YEAR_D*K,c=Object.entries(PROG.casc||{}).filter(x=>x[1]>=2).map(x=>Math.round((TELLUS.atm+x[0]*BAND_W)/1e3));
  return`<div class="sub dim">fragments of 1 cm+: about ${Math.round(n).toLocaleString()}, thickest at ${lo}–${lo+50} km${r>0?` (one hit per ${Math.round(1/r).toLocaleString()} years on a 2 m satellite)`:''}${c.length?`; cascading: ${c.map(x=>`${x}–${x+50} km`).join(', ')}`:''}</div>`}
function satsHTML0(){const all=satsUp(),L=all.filter(q=>!q.junk),J=all.filter(q=>q.junk);const T=tNow();
  return gsHTML()+(all.length?`<div class="ep">In orbit</div>`:'')+(J.length?`<div class="sub dim" title="spent stages and dead satellites; G targets them in flight">and ${J.length} piece${J.length>1?'s':''} of debris, ${(J.reduce((a,q)=>a+q.mass,0)/1000).toFixed(1)} t</div>`:'')+fragHTML()+L.map(q=>{const[r,v]=satAt(q,T),el=elements(r,v,TELLUS.mu),inc=Math.acos(clamp(el.h[1]/el.hl,-1,1))*57.29578;
    const kit=[q.cam&&'camera',q.ant&&'antenna',q.sci&&'instruments',q.ballast&&`${(q.ballast*.5).toFixed(1)} t ballast`,q.bio&&'a very patient passenger'].filter(Boolean).join(' + ');
    return`<div class="sub"><b>${q.name}</b>${flyable(q)?` <button data-fly="${q.id}">Fly</button>`:''} · ${fmtD(el.pe-TELLUS.R)}–${fmtD(el.ap-TELLUS.R)}, ${inc.toFixed(0)}° · ${kit}${q.pw&&satDuty(q)<1?` · <span class="warn">batteries flat: ${satDuty(q)>0?`works ${Math.round(satDuty(q)*100)} % of the time, in sunlight`:'silent'}</span>`:''}${stationLine(q)}${slotLine(q)}${q.cam&&q.ant&&q.contact!=null?` · in contact ${(q.contact*100).toFixed(0)}% of the time${q.rate?` at ${q.rate>=1e3?(q.rate/1e3).toFixed(0)+' kbit/s':q.rate.toFixed(0)+' bit/s'}, recorder ${Math.round((q.rec||0)/REC_CAP*100)}% full`:''}`:''}${q.cam?` · ${q.imgs} delivered${q.pending.length?`, ${q.pending.length} waiting for a downlink`:''}`:''}${routeLine(q)}</div>`}).join('')+routesBareHTML(L)}
// a routine whose satellites have all come down keeps its line and its controls: it's for exactly this moment (flow, Q415, PLAYTEST #105)
function routesBareHTML(L){const on=new Set(L.map(q=>q.route)),R=(PROG.routes||[]).filter(r=>!on.has(r.id));if(!R.length)return'';
  return`<div class="ep">Routines with nothing up</div>`+R.map(r=>`<div class="sub" data-route-line="${r.id}"><b>${r.name}</b>${routeCtl(r)}</div>`).join('')}
function gsHTML(){if(!PROG.done||!PROG.done.beeper)return'';const pc=i=>`hsl(${POWERS[i].hue},70%,68%)`;
  const have=stationsAll().map(g=>`<span style="color:${pc(g.power)}">${g.name}</span>`).join(' · ');
  const sites=gsSites().map(ci=>{const c=CITIES[ci],v=gsCheck(ci),pw=c.power?c.power.i:HOME;
    return`<div class="sub"><span style="color:${pc(pw)}">${c.name}</span> <span class="dim">(${POWERS[pw].root})</span> ${fmtM(v.cost)}${pw!==HOME?` + ${fmtM(GS_LEASE)}/100 d`:''} `+
      (v.ok?`<button data-gs="${ci}">Build</button>`:`<span class="dim">· ${v.why}</span>`)+`</div>`}).join('');
  return`<div class="ep">Ground stations</div><div class="sub">${have}</div><details><summary class="sub" style="cursor:pointer">build another…</summary>${sites}</details>`}
document.addEventListener('click',e=>{const ci=e.target.dataset&&e.target.dataset.gs;if(ci==null)return;const v=buildStation(+ci);if(!v.ok)HOOK.msg(v.why);renderProgram()});
// ============================================================ program UI: the logbook (planning session)
const logF=id=>(PROG.log||{})[id];
function logHintHTML(){const o=logF('orbit'),l=logF('land');
  return`Low orbit: ${o?`<b>${fmtDv(o.v)}</b> (best, ${o.by})`:'<i>unknown</i>'} · Selene landing: ${l?`<b>${fmtDv(l.v)}</b> from the pad (best, ${l.by})`:'<i>unknown</i>'} · <a id="lbHint" style="cursor:pointer;text-decoration:underline">logbook</a>`}
const modernUI=()=>{try{return localStorage.getItem('launchpad-modern-ui')==='1'}catch(e){return false}};
function renderLog(){const el=$('logbook'),era=modernUI()?0:eraOf(),cls=['lb-modern','lb-notebook','lb-terminal'][era];el.className=cls;
  const title=['Logbook','Program notebook','PROGRAM LOG — TERMINAL 1'][era],U=x=>era===2?x.toUpperCase():x;
  let lastSec='';const rows=LOGF.map(F=>{const sh=F.sec!==lastSec?(lastSec=F.sec,`<div class="lbsec">${U(F.sec)}</div>`):'',e=logF(F.id);const ul=unlocksOf(F.id),un=ul.length?`<div class="lbby">${U(e?'→ unlocked: ':'→ will unlock: ')}${U(ul.join(', '))}</div>`:'';
    if(!e)return sh+`<div class="lbrow">${U(F.label)}<br><span class="lbv lbu">${era===1?'???':'— NO DATA —'}</span> <span class="lbby">${U(F.hint)}</span>${un}</div>`;
    const hist=(e.hist||[]).map(v=>`<s>${F.fmt(v)}</s>`).join('');
    return sh+`<div class="lbrow">${U(F.label)}<br>${hist}<span class="lbv">${F.fmt(e.v)}</span> <span class="lbby">— ${e.by}, flight ${e.flight}, ${fmtDate(e.day)}${e.lvl?U(` · on ${LEVELS[e.lvl].name}`):''}</span>`+
      (e.stack?` <button data-lbload="${F.id}">${era===1?'copy this design':U('load design')}${e.tape?era===1?' + its flight':' + TAPE':''}</button>`:'')+un+`</div>`}).join('');
  el.innerHTML=`<span class="x" id="lbClose">✕</span><h3>${title}</h3>${rows}<div class="lbopt"><label><input type="checkbox" id="lbModern" ${modernUI()?'checked':''}> modern look</label></div>`;
  $('lbClose').onclick=()=>el.classList.add('hidden');
  $('lbModern').onchange=e=>{try{localStorage.setItem('launchpad-modern-ui',e.target.checked?'1':'0')}catch(x){}renderLog()}}
function toggleLog(){const el=$('logbook');if(el.classList.toggle('hidden'))return;renderLog()}
$('bLog').onclick=toggleLog;$('bLog2').onclick=toggleLog;
document.addEventListener('click',e=>{if(e.target.id==='lbHint')toggleLog();const id=e.target.dataset&&e.target.dataset.lbload;if(!id)return;const ent=logF(id);if(!ent||!ent.stack)return;
  go('assembly');BLD.load(JSON.parse(JSON.stringify(ent.stack)));
  // the record flight becomes this design's autopilot, unless the design already has one
  if(ent.tape)try{if(!localStorage.getItem(tapeKey()))localStorage.setItem(tapeKey(),JSON.stringify({v:ent.tape.v,stack:ent.stack,ops:ent.tape.ops,site:ent.tape.site}))}catch(x){}
  $('logbook').classList.add('hidden');HOOK.msg(`Loaded ${ent.by}${ent.tape?ent.tape.v===tapeV()?' with its record flight as the autopilot':' (its record flight is from older physics: it won\'t replay exactly)':''}`)});
// a record set by a flight keeps that flight's tape (from the pad), so the record can be flown again
HOOK.logged=ids=>{const T=player?tapeCut(player):recTape;if(!T||!T.ops||T.ops.length>40000)return;
  for(const id of ids){const e=(PROG.log||{})[id];if(e&&e.stack)e.tape={v:T.v,ops:JSON.parse(JSON.stringify(T.ops)),site:T.site}}HOOK.save()};
// ============================================================ program UI: the map by era (planning session)
// The map ages with the program like the logbook: pencil on graph paper (orbits sketched in ink, the planet a hand-drawn
// circle with its night side hatched), then a vector terminal (a glowing wireframe globe, phosphor-green orbits). Same
// simulation, same camera, same clicks and handles: only the drawing changes. "Modern look" keeps the rendered map.
let MAPSEGS=null,MAP_PUT=[];   // MAP_PUT: this frame's boxes of the marks' own labels (the X, its verdict, a node) (Q536: the powers' names keep off them)
const mapEra=()=>view==='map'&&mode==='flight'&&!modernUI()?eraOf():0;
const ERA_FONT={1:k=>`${15*k}px 'Segoe Print','Bradley Hand','Comic Sans MS',cursive`,2:k=>`${12*k}px ui-monospace,Consolas,monospace`};
const inkCache=new Map(),inkCv=document.createElement('canvas').getContext('2d');
function rgbOf(c){if(inkCache.has(c))return inkCache.get(c);inkCv.fillStyle='#000';inkCv.fillStyle=c;const f=inkCv.fillStyle;let r=0,g=0,b=0,a=1;
  if(f[0]==='#'){r=parseInt(f.slice(1,3),16);g=parseInt(f.slice(3,5),16);b=parseInt(f.slice(5,7),16)}else{const m=f.match(/[\d.]+/g)||[];[r,g,b]=m.map(Number);a=m[3]!=null?+m[3]:1}
  const v=[r,g,b,a];inkCache.set(c,v);return v}
// warm colours (impacts, warnings, encounters) become red pencil / bright phosphor; everything else, ink / green
// ---- the atlas on the map (terrain session): C cycles biomes → powers → off. The grid is baked by atlasBake (SIM);
// the rendered map tints the planet with a texture made from it, the notebook and terminal maps draw its lines in ink.
const BIOME_INK=['#2a5d8a','#eef3f6','#a9b49c','#47715a','#cdc386','#5b9a4e','#a3c45f','#bba98b','#2f7a3e','#d2b25c','#e6c47f','#9a948e','#6a4a42','#f4eee2','#5fa293'];
let atlasMode=(()=>{try{return(+localStorage.getItem('launchpad-atlas')||0)%3}catch(e){return 0}})();const ATLAS_GL={tex:null,mode:0};
function cycleAtlas(){atlasMode=(atlasMode+1)%3;try{localStorage.setItem('launchpad-atlas',atlasMode)}catch(e){}
  HOOK.msg(['Atlas off','Atlas: biomes','Atlas: powers'][atlasMode]+(atlasMode&&!ATLAS.lines?' (surveying…)':''))}
function atlasTick(){if(!atlasBake(6))return;if(atlasMode&&ATLAS_GL.mode!==atlasMode)atlasTex(atlasMode);
  if(mapShow('recovery')){const k=recZoneKey();if(ATLAS_GL.rkey!==k)recZoneTex(k)}}
// (flow, Q488; PLAYTEST #123) the recovery zones: the map's Recovery layer (app/map-layers.js) tints Tellus with them, in a
// texture of its own (C's atlas keeps its own, and shows under it): our land and no one's, and the sea our ships reach from
// the launch point, green; a friendly power's land green-hatched; a tense one's amber; a hostile one's red; the sea beyond
// reach grey. recoveryZone (sim/world.js, with landingVerdict) decides each point; rebuilt when the launch point, the ships'
// reach or a power's welcome changes (recZoneKey).
const REC_INK={home:[70,205,95,150],friend:[70,205,95,150],tense:[235,170,50,165],hostile:[225,60,50,170],reach:[60,200,170,120],far:[110,116,128,55]};
const recZoneKey=()=>[...recoveryFrom(S).map(x=>x.toFixed(4)),recoveryReach(),HOME,...POWERS.map(p=>p.i===HOME?'':recoveryRel(p.i))].join(',');
function recZoneTex(key){const A=ATLAS,W=A.W,H=A.H,d=new Uint8Array(W*H*4),from=recoveryFrom(S),reach=recoveryReach(),zc=['home'];
  for(const p of POWERS)zc[p.i+1]=recoveryZone(null,from,true,p,reach);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x,land=A.bio[k]>0,z=land?zc[A.pow[k]]:recoveryZone(atlasU(x,y),from,false,null,reach);let c=REC_INK[z],a=c[3];
    if(land){const nb=[y*W+(x+1)%W,y*W+(x+W-1)%W,y>0?k-W:k,y<H-1?k+W:k];if(nb.some(j=>!A.bio[j])){c=[22,26,34];a=230}else if(nb.some(j=>A.pow[j]!==A.pow[k])){c=[28,28,34];a=230}
      else if(z==='friend'&&(x+y)%6>2)a=35}   // the hatching: a friendly power's land, between ours and a tense one's
    d[k*4]=c[0];d[k*4+1]=c[1];d[k*4+2]=c[2];d[k*4+3]=a}
  if(!ATLAS_GL.rtex)ATLAS_GL.rtex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ATLAS_GL.rtex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);ATLAS_GL.rkey=key}
// colour + opacity per point: biome or power colour, coasts dark, borders light (biomes) or dark (powers)
function atlasTex(mode){const A=ATLAS,W=A.W,H=A.H,d=new Uint8Array(W*H*4),hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const bc=BIOME_INK.map(hex),pc=POWERS.map(p=>rgbOf(`hsl(${p.hue},50%,58%)`).slice(0,3)),edge=mode===1?[250,248,236]:[28,28,34];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;if(!A.bio[k])continue;const nb=[y*W+(x+1)%W,y*W+(x+W-1)%W,y>0?k-W:k,y<H-1?k+W:k];
    let c=mode===1?bc[A.bio[k]]:pc[A.pow[k]-1]||[200,200,200],a=mode===1?205:180;
    if(nb.some(j=>!A.bio[j])){c=[22,26,34];a=240}else if(nb.some(j=>A.pow[j]!==A.pow[k])){c=edge;a=240}
    d[k*4]=c[0];d[k*4+1]=c[1];d[k*4+2]=c[2];d[k*4+3]=a}
  if(!ATLAS_GL.tex)ATLAS_GL.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ATLAS_GL.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);ATLAS_GL.mode=mode}
// a planet-fixed unit vector on Tellus's surface, in world space, and whether it faces the camera
const atlasW=u=>add(bodyPos(TELLUS,simT),fromPF(TELLUS,mul(u,TELLUS.R),simT)),atlasVis=(w,camW)=>dot(sub(w,bodyPos(TELLUS,simT)),sub(camW,w))>0;
// the notebook and terminal maps: coasts in ink, borders dashed in the second ink
function atlasInk(era,camW,project,tanY,k){const L=ATLAS.lines;if(!L)return;const o=octx,cen=bodyPos(TELLUS,simT),d=len(sub(cen,camW));
  if(d<=TELLUS.R||(H/2)*Math.tan(Math.asin(TELLUS.R/d))/tanY<25)return;   // too small to carry a map
  const th=bodyTheta(TELLUS,simT),c=Math.cos(th)*TELLUS.R,s=Math.sin(th)*TELLUS.R,cp=toPF(TELLUS,sub(camW,cen),simT),
    Wd=(F,i)=>[cen[0]+c*F[i]+s*F[i+2],cen[1]+TELLUS.R*F[i+1],cen[2]-s*F[i]+c*F[i+2]];   // fromPF (rotY by θ), inlined: ~22k points a frame
  for(const[F,col,dash]of[[L.coast,era===1?'rgba(29,42,82,.75)':'rgba(57,255,110,.75)',null],[L.border,era===1?'rgba(176,54,42,.8)':'rgba(214,255,120,.85)',[4*k,3*k]]]){
    o.strokeStyle=col;o.lineWidth=(era===1?1.1:.9)*k;o.setLineDash(dash||[]);o.beginPath();
    for(let i=0;i<F.length;i+=6){if(F[i]*cp[0]+F[i+1]*cp[1]+F[i+2]*cp[2]<=TELLUS.R)continue;const p=project(Wd(F,i)),q=project(Wd(F,i+3));   // facing the camera: u·cam > R
      if(p&&q){o.moveTo(p[0],p[1]);o.lineTo(q[0],q[1])}}
    o.stroke()}
  o.setLineDash([])}
// (flow, Q536; from Q488's screenshots) the Recovery layer's legend: compact, bottom right like the biome legend, on a plate;
// sized in CSS pixels whatever the 3D view's resolution (ovPx(), app/render.js; since Q539 every map label is too, so on a slow GPU
// nothing grows) and smaller on a short window; a click on it folds it to its title (remembered). recLegLayout is pure, for tests.
const REC_LEG=()=>[['home','Ours, no one\'s: trucked'],['reach',`Sea ≤ ${(recoveryReach()/1e3).toFixed(0)} km: our ships`],['friend','Friendly: sent back'],['tense','Tense: back worn'],['hostile','Hostile: kept'],['far','Sea beyond: lost']];
let recLegShut=(()=>{try{return localStorage.getItem('launchpad-recleg')==='1'}catch(e){return false}})();
function recLegToggle(){recLegShut=!recLegShut;try{localStorage.setItem('launchpad-recleg',recLegShut?'1':'0')}catch(e){}}
// iw, ih: the window (CSS px); rows: the legend's lines; open; tw(text, font px): a text's width. The box in CSS px
function recLegLayout(iw,ih,rows,open,tw){const fs=Math.max(8.5,Math.min(10.5,ih/72)),row=Math.round(fs*1.3),pad=Math.round(fs*.6),sw=Math.round(fs*.8),
    title=`Recovery zones ${open?'▾':'▸'}`,w=Math.ceil(Math.max(tw(title,fs),...(open?rows.map(r=>sw+fs*.5+tw(r[1],fs)):[0])))+2*pad,h=row*(open?rows.length+1:1)+pad,
    x=iw-w-10,y=ih-h-10;return{fs,row,pad,sw,title,w,h,x,y}}
const recLegOn=era=>!era&&mapShow('recovery')&&atlasMode!==1&&!!ATLAS.lines;
// the legend's box in the 3D view's pixels (the overlay's drawing units), with its layout; mapUI.recLeg for the click
function recLegRect(){const c=ovPx(),o=octx,fo=o.font,rows=REC_LEG(),L=recLegLayout(innerWidth,innerHeight,rows,!recLegShut,(t,f)=>{o.font=`${f*c}px ui-sans-serif,system-ui,sans-serif`;return o.measureText(t).width/c});
  o.font=fo;const r={c,rows,L,x0:L.x*c,y0:L.y*c,x1:(L.x+L.w)*c,y1:(L.y+L.h)*c};mapUI.recLeg=[r.x0,r.y0,r.x1,r.y1];return r}
function recLegDraw(o,r){const{c,rows,L}=r,fo=o.font,ta=o.textAlign;o.fillStyle='rgba(8,12,18,.72)';o.fillRect(r.x0,r.y0,r.x1-r.x0,r.y1-r.y0);
  o.font=`${L.fs*c}px ui-sans-serif,system-ui,sans-serif`;o.textAlign='left';const x=r.x0+L.pad*c;let y=r.y0+(L.pad*.5+L.row*.75)*c;
  o.fillStyle='rgba(225,232,240,.9)';o.fillText(L.title,x,y);
  if(!recLegShut)for(const[z,l]of rows){y+=L.row*c;const C=REC_INK[z],s=L.sw*c;o.fillStyle=`rgb(${C[0]},${C[1]},${C[2]})`;o.fillRect(x,y-s,s,s);
    if(z==='friend'){o.fillStyle='rgba(8,12,18,.7)';o.fillRect(x+s*.25,y-s,s*.2,s);o.fillRect(x+s*.6,y-s,s*.2,s)}   // hatched, as on the map
    o.fillStyle='rgba(225,232,240,.9)';o.fillText(l,x+s+L.fs*.5*c,y)}
  o.font=fo;o.textAlign=ta}
// over every map look: the powers' names on their land, the biome legend (rendered map), and what's under the pointer
function atlasOverlay(era,camW,project,R,U,Fw,tanX,tanY){const A=ATLAS,o=octx,k=ovPx(),ink=c=>era?eraInk(era,c):c,fnt=o.font;
  if(!A.lines){o.textAlign='left';o.fillStyle=ink('#cfd8e3');o.fillText(`Atlas: surveying ${(100*A.y/A.H).toFixed(0)}%`,14*k,H-60*k);o.textAlign='center';return}
  o.font=`600 ${11*k}px ui-sans-serif,system-ui,sans-serif`;o.textAlign='center';
  for(const nm of A.names){if(!nm)continue;const w=atlasW(nm.u);if(!atlasVis(w,camW))continue;const s=project(w);if(!s)continue;const P=POWERS[nm.i];
    o.fillStyle=ink(`hsl(${P.hue},80%,${atlasMode===2?'92%':'78%'})`);o.strokeStyle=era===1?'rgba(246,240,222,.8)':'rgba(0,0,0,.65)';o.lineWidth=3*k;
    const t=P.root.toUpperCase().split('').join(' '),wd=o.measureText(t).width/2+2*k,rc=[s[0]-wd,s[1]-11*k,s[0]+wd,s[1]+(mapShow('recovery')?17:3)*k];
    if(MAP_PUT.some(q=>q[0]<rc[2]&&rc[0]<q[2]&&q[1]<rc[3]&&rc[1]<q[3]))continue;   // (Q536) the map's label rule: a name over the X's labels (the landing verdict) gives way
    o.strokeText(t,s[0],s[1]);o.fillText(t,s[0],s[1]);
    if(mapShow('recovery')){const z=nm.i===HOME?'home':recoveryRel(nm.i),w={home:'ours: trucked home',friend:'sends it back',tense:'sends it back worn',hostile:'keeps what lands'}[z],c=REC_INK[z],fo=o.font;   // (Q488) its welcome to what lands there
      o.font=`${10*k}px ui-sans-serif,system-ui,sans-serif`;o.fillStyle=ink(`rgb(${c[0]},${c[1]},${c[2]})`);o.strokeText(w,s[0],s[1]+13*k);o.fillText(w,s[0],s[1]+13*k);o.font=fo}}
  if(atlasMode===1&&!era){const ids=[...new Set(A.bio)].filter(i=>i).sort((a,b)=>a-b),x=W-150*k,y0=H-(ids.length*14+24)*k;o.font=`${10.5*k}px ui-sans-serif,system-ui,sans-serif`;o.textAlign='left';
    ids.forEach((id,j)=>{const y=y0+j*14*k;o.fillStyle=BIOME_INK[id];o.fillRect(x,y-8*k,10*k,10*k);o.fillStyle='rgba(225,232,240,.9)';o.fillText(BIOMES[id],x+15*k,y+1*k)})}
  else if(recLegOn(era))recLegDraw(o,recLegRect());   // (Q536) the Recovery layer's legend, compact
  // the readout: cast the pointer's ray at Tellus
  const m=mapUI.mouse&&[mapUI.mouse[0]*W/cv.clientWidth,mapUI.mouse[1]*H/cv.clientHeight];if(m){const dd=norm(add(Fw,add(mul(R,(2*m[0]/W-1)*tanX),mul(U,(1-2*m[1]/H)*tanY)))),cen=bodyPos(TELLUS,simT),oc=sub(camW,cen),b=dot(oc,dd),q=b*b-dot(oc,oc)+TELLUS.R*TELLUS.R;
    if(q>0&&-b-Math.sqrt(q)>0){const pf=toPF(TELLUS,madd(oc,dd,-b-Math.sqrt(q)),simT),a=atlasAt(pf),deg=(v,p,n)=>`${Math.abs(v).toFixed(1)}°${v>=0?p:n}`;
      const t=a.id?`${a.biome[0].toUpperCase()+a.biome.slice(1)} · ${a.power?a.power.name:'unclaimed'} · ${Math.round(a.h).toLocaleString('en')} m`:`Sea · ${Math.round(-a.h).toLocaleString('en')} m deep`;
      const t2=`${deg(a.lat,'N','S')} ${deg(a.lon,'E','W')}`,t3=mapShow('recovery')?`Landing here: ${landingVerdict(TELLUS,pf,{from:recoveryFrom(S)}).text}`:'';   // (Q488) what a landing here would mean
      o.font=`${11*k}px ui-monospace,Consolas,monospace`;o.textAlign='left';
      const wd=Math.max(o.measureText(t).width,o.measureText(t2).width,o.measureText(t3).width)+12*k,x=Math.min(m[0]+14*k,W-wd-4*k),y=m[1]+18*k;
      o.fillStyle=era===1?'rgba(246,240,222,.92)':'rgba(8,12,18,.82)';o.fillRect(x,y-12*k,wd,(t3?46:32)*k);o.fillStyle=ink('#e6edf5');o.fillText(t,x+6*k,y);o.fillText(t2,x+6*k,y+14*k);if(t3)o.fillText(t3,x+6*k,y+28*k)}}
  o.font=fnt;o.textAlign='center'}
function eraInk(era,c){const[r,g,b,a]=rgbOf(c),warm=r>g+40&&r>b+40;
  return era===1?(warm?`rgba(176,54,42,${Math.max(.6,a)})`:`rgba(29,42,82,${Math.max(.55,a)})`):(warm?`rgba(214,255,120,${Math.max(.7,a)})`:`rgba(57,255,110,${Math.max(.55,a)})`)}
// (Q546, PLAYTEST #152) a body's night side as the era map sees it: the visible arc of the terminator (the great circle
// square to SUN; screen points, its ends pushed out to the limb) closed round the limb the dark way. null: no night in view;
// {all:true}: the whole disc is night (the terminator hidden behind the limb, the camera over the dark side)
function eraNight(b,cen,c,rp,camW,project){const oc=norm(sub(camW,cen)),e1=norm(cross(SUN,Math.abs(SUN[1])<.9?[0,1,0]:[1,0,0])),e2=cross(SUN,e1),N=96,vs=[],ps=[];
  const none=()=>dot(oc,SUN)>0?null:{all:true,arc:[],poly:[]};
  for(let i=0;i<N;i++){const t=i/N*6.2832,p=add(cen,add(mul(e1,b.R*Math.cos(t)),mul(e2,b.R*Math.sin(t))));vs.push(dot(sub(p,cen),sub(camW,p))>0);ps.push(p)}
  const s=vs.findIndex((v,i)=>v&&!vs[(i+N-1)%N]);if(s<0)return none();
  const arc=[];for(let i=0;i<N&&vs[(s+i)%N];i++){const q=project(ps[(s+i)%N]);if(q)arc.push(q)}if(arc.length<2)return none();
  const ang=q=>Math.atan2(q[1]-c[1],q[0]-c[0]),rim=a=>[c[0]+rp*Math.cos(a),c[1]+rp*Math.sin(a)],aA=ang(arc[0]),aB=ang(arc[arc.length-1]);
  arc.unshift(rim(aA));arc.push(rim(aB));
  const ns=sub(mul(oc,dot(SUN,oc)),SUN),qn=len(ns)>1e-6?project(madd(cen,norm(ns),b.R)):null,an=qn?ang(qn):aB+Math.PI,T=6.2832,md=x=>(x%T+T)%T;
  const d1=md(aA-aB),up=md(an-aB)<d1,span=up?d1:T-d1,n=Math.max(2,Math.ceil(span/.08)),poly=arc.slice();
  for(let i=1;i<n;i++)poly.push(rim(aB+(up?1:-1)*span*i/n));
  return{all:false,arc,poly}}
const wob=(x,y,i)=>[x+Math.sin(i*1.7+y*.05)*.7,y+Math.cos(i*2.3+x*.05)*.7];   // a hand's tremor, steady from frame to frame
function drawEraMap(era,camW,project,tanY){const k=ovPx(),o=octx;
  // the sheet
  if(era===1){o.fillStyle='#f6f0de';o.fillRect(0,0,W,H);o.strokeStyle='rgba(120,160,210,.28)';o.lineWidth=k;o.beginPath();
    for(let x=0;x<W;x+=24*k){o.moveTo(x,0);o.lineTo(x,H)}for(let y=0;y<H;y+=24*k){o.moveTo(0,y);o.lineTo(W,y)}o.stroke()}
  else{o.fillStyle='#020a03';o.fillRect(0,0,W,H);o.fillStyle='rgba(255,255,255,.025)';for(let y=0;y<H;y+=3*k)o.fillRect(0,y,W,k)}
  const ink=era===1?'rgba(29,42,82,.85)':'rgba(57,255,110,.9)';
  // the bodies: limb circles; the terminal adds a wireframe of latitude and longitude; both mark the night side (Q546)
  for(const[b,cen]of BODIES.map(b=>[b,bodyPos(b,simT)])){const c=project(cen);if(!c)continue;const d=len(sub(cen,camW));if(d<=b.R)continue;
    const rp=bodyRadPx(b.R,d,H,tanY);if(rp<1.5){o.fillStyle=ink;o.beginPath();o.arc(c[0],c[1],2*k,0,7);o.fill();continue}
    o.strokeStyle=ink;o.lineWidth=(era===1?1.6:1.2)*k;if(era===2){o.shadowColor='rgba(57,255,110,.8)';o.shadowBlur=6*k*OV_K}   // shadowBlur ignores the transform (Q258)
    o.beginPath();for(let i=0;i<=72;i++){const t=i/72*6.2832,[x,y]=era===1?wob(c[0]+rp*Math.cos(t),c[1]+rp*Math.sin(t),i):[c[0]+rp*Math.cos(t),c[1]+rp*Math.sin(t)];i?o.lineTo(x,y):o.moveTo(x,y)}o.stroke();
    const th=bodyTheta(b,simT),vis=p=>dot(sub(p,cen),sub(camW,p))>0,P=(lat,lon)=>add(cen,rotY([b.R*Math.cos(lat)*Math.cos(lon),b.R*Math.sin(lat),b.R*Math.cos(lat)*Math.sin(lon)],th));
    const line=(fn,n)=>{let pv=null;for(let i=0;i<=n;i++){const w=fn(i/n);if(!vis(w)){pv=null;continue}const q=project(w);if(q&&pv){o.moveTo(pv[0],pv[1]);o.lineTo(q[0],q[1])}pv=q}};
    o.beginPath();o.lineWidth=(era===1?1:.8)*k;o.strokeStyle=era===1?'rgba(29,42,82,.35)':'rgba(57,255,110,.45)';
    if(era===2){for(let la=-60;la<=60;la+=30)line(t=>P(la*Math.PI/180,t*6.2832),64);for(let lo=0;lo<360;lo+=30)line(t=>P((t-.5)*Math.PI,lo*Math.PI/180),48)}
    else line(t=>P(0,t*6.2832),64);   // the notebook just pencils in the equator
    o.stroke();o.shadowBlur=0;
    // (Q546, PLAYTEST #152) the night side, clipped to where it really is (eraNight): the terminal dims its wireframe there,
    // lays scanlines in its own green and draws the terminator as a glowing line; the notebook hatches it in pencil
    // (diagonal strokes, as before Q546, but on the true night region, not a half-disc) and pencils the terminator in
    const nt=rp>=3*k?eraNight(b,cen,c,rp,camW,project):null;
    if(nt){o.save();o.beginPath();if(nt.all)o.arc(c[0],c[1],rp,0,7);else nt.poly.forEach((q,i)=>i?o.lineTo(q[0],q[1]):o.moveTo(q[0],q[1]));o.closePath();o.clip();
      if(era===2){o.fillStyle='rgba(2,10,3,.62)';o.fillRect(c[0]-rp-2,c[1]-rp-2,2*rp+4,2*rp+4);o.fillStyle='rgba(57,255,110,.16)';
        for(let y=Math.floor((c[1]-rp)/(3*k))*3*k;y<c[1]+rp;y+=3*k)o.fillRect(c[0]-rp-2,y,2*rp+4,k)}   // on the display's own scanline pitch
      else{o.strokeStyle='rgba(29,42,82,.22)';o.lineWidth=k;o.beginPath();
        for(let t=-rp*1.5;t<rp*1.5;t+=6*k){o.moveTo(c[0]+t,c[1]-rp*1.5);o.lineTo(c[0]+t+rp*1.2,c[1]+rp*1.5)}o.stroke()}   // diagonal strokes
      o.restore();
      if(nt.arc.length>1){o.beginPath();nt.arc.forEach((q,i)=>{const[x,y]=era===1?wob(q[0],q[1],i):q;i?o.lineTo(x,y):o.moveTo(x,y)});
        if(era===2){o.strokeStyle='rgba(57,255,110,.85)';o.lineWidth=1.1*k;o.shadowColor='rgba(57,255,110,.8)';o.shadowBlur=5*k*OV_K}else{o.strokeStyle='rgba(29,42,82,.4)';o.lineWidth=.9*k}
        o.stroke();o.shadowBlur=0}}}
  if(atlasMode)atlasInk(era,camW,project,tanY,k);   // coasts and borders (terrain session)
  else if(mapShow('recovery'))atlasInk(era,camW,project,tanY,k);   // (Q488) the Recovery layer in ink: the borders it follows (the welcome is under each name)
  // every line the map computed (orbits, plans, Selene, satellites, impact traces), in two inks
  const segs=MAPSEGS;if(!segs||!segs.length)return;const warm=[],cool=[];
  for(let i=0;i<segs.length;i+=14){const a=project(add([segs[i],segs[i+1],segs[i+2]],camW)),bb=project(add([segs[i+7],segs[i+8],segs[i+9]],camW));if(!a||!bb)continue;
    const r=segs[i+3],g=segs[i+4],bl=segs[i+5],al=segs[i+6];((r>g+.15&&r>bl+.15)?warm:cool).push(a,bb,al)}
  for(const[L,col]of[[cool,era===1?[29,42,82]:[57,255,110]],[warm,era===1?[176,54,42]:[214,255,120]]]){if(!L.length)continue;
    o.lineWidth=(era===1?1.3:1.1)*k;if(era===2){o.shadowColor=`rgba(${col},.9)`;o.shadowBlur=5*k*OV_K}
    for(const pass of[.35,.7,1]){o.strokeStyle=`rgba(${col},${era===1?pass*.9:pass})`;o.beginPath();   // three alpha bands keep faint lines faint
      for(let i=0;i<L.length;i+=3){const al=L[i+2];if(al>pass||al<=pass-.35&&pass>.35)continue;let[x0,y0]=L[i],[x1,y1]=L[i+1];if(era===1){[x0,y0]=wob(x0,y0,i);[x1,y1]=wob(x1,y1,i+1)}o.moveTo(x0,y0);o.lineTo(x1,y1)}o.stroke()}
    o.shadowBlur=0}}
function gateMsg(k){const T=TOOLS[k],F=LOGF.find(f=>f.id===T.fact);return`No ${T.name} yet: it needs "${F.label.toLowerCase()}" in the logbook`}
// encounter legs are only drawn once someone has been there; until then the map stops at the edge, with a question mark
const knownBody=b=>b!==NYX||!!(PROG.log&&PROG.log.nyx);   // Nyx's orbit and pull are unknown until it's weighed
function gateLegs(list,labels){if(!list||!list.length||toolOK('encounters')&&(!list[1]||knownBody(list[1].b)))return list;const p0=list[0];
  if(p0.endKind==='enc'&&p0.end){labels.push({p:add(p0.b.parent?(p0.off||bodyPos(p0.b,simT)):[0,0,0],p0.end),mark:'impact',t:`? ${list[1]?list[1].b.name:'another body'}: what its pull does next, no data yet`,c:'#ffb454'})}
  return[{...p0,endKind:null}]}
const unlocksOf=id=>Object.values(TOOLS).filter(T=>T.fact===id).map(T=>T.name);
function payloadRows(){const R=S.rec,out=[];if(!R)return out;
  if(R.bio){out.push(['Passenger',R.bioOK?`${R.pet} · <span class="${R.g>G_LIM*.8?'bad':R.g>G_LIM*.5?'warn':'ok'}">${R.g.toFixed(1)} g</span> <span class="dim">(max ${R.gMax.toFixed(1)}/${G_LIM})</span> · cabin <span class="${R.cabin>CABIN_MAX-10?'bad':'ok'}">${R.cabin.toFixed(0)} K</span> · air ${fmtT(AIR_S-simT)}`:`<span class="bad">${R.pet} ${R.bioWhy}</span>`])}
  if(S.parts.some(p=>p.on&&p.d.kind==='sci')){const b=Object.keys(R.bands).map(Number).sort((a,b)=>a-b);
    out.push(['Instruments',`telemetry live · ${term('maxq','max-q')} ${(R.sciQ/1000).toFixed(1)} kPa${b.length?` · air samples ${b[0]*10}–${(b[b.length-1]+1)*10} km`:''}`])}
  if((PROG.active&&PROG.active.length)||R.cdone.length)out.push(['Contracts',[...R.cdone.map(t=>`<span class="ok">✔ ${t}</span>`),...(PROG.active||[]).map(c=>`<span class="dim">${cTitle(c)}</span>`)].join(' · ')]);
  return out}
// ---- rendezvous UI: choosing a target, the closest-approach cache, the HUD rows
function setTarget(id,tv=null){S.target=id;S.tgtV=tv;caCache=null;if(id==null&&TGT_M.includes(S.sasMode))S.sasMode='stab';renderSAS();const T=tgtOf(S);HOOK.msg(T?`Target: ${T.q.name}`:'Target cleared')}
function cycleTarget(){const L=[...orbitsAt(S.body).map(q=>({id:q.id})),...landedUp().filter(x=>landedBody(x)===S.body).map(q=>({id:q.id})),...FLEET.filter(v=>v.alive).map(v=>({v}))];if(!L.length){HOOK.msg('Nothing in orbit to target');return}
  const i=L.findIndex(x=>x.v?x.v===S.tgtV:S.tgtV==null&&x.id===S.target),n=L[i+1];if(n)setTarget(n.id??null,n.v||null);else setTarget(null)}   // satellites, then this flight's vessels, then none
let caCache=null;   // recomputed at most 4× a second of real time, or at once when the target or the node changes
// (Q628, PLAYTEST #176) the next passes by the target, up to 3 over our next three orbits (passes, sim/space.js), on this
// orbit (now) and on the node's plan (plan); the relative nodes on this orbit (nodes) and the plan's tilt to the target's
// plane (planRi). Numbers only: nothing here places a node (Caio, 2026-11-18)
function tgtCA(){const T=tgtOf(S);if(!T||T.landed||S.landed||!S.alive)return null;const key=(T.ves?'v:'+T.q.name:S.target)+'|'+(S.node?S.node.t+','+S.node.dv.join():''),now=performance.now();
  if(caCache&&caCache.key===key&&now-caCache.at<250)return caCache;
  const T0=progT(S),B=S.body,Q=T.ves?{r:T.q.r,v:T.q.v,epoch:T0}:T.q,
    orbit=(r,v,t0)=>{const el=elements(r,v,B.mu);return el.e<1&&el.pe>B.R?passes(Q,r,v,t0,3*el.period,B.mu,3):null};
  let plan=null,planRi=null;if(S.node){const I=nodeInfo(S);if(I){const v=add(I.vN,I.rem);plan=orbit(I.rN,v,T0+I.t-simT);planRi=Math.acos(clamp(dot(norm(cross(I.rN,v)),norm(cross(T.r,T.v))),-1,1))}}
  return caCache={key,at:now,now:orbit(S.r,S.v,T0),plan,planRi,nodes:relNodes(S.r,S.v,T0,T.r,T.v,B.mu),meet:meetBurns(Q,S.r,S.v,T0,B,5)}}   // meet: Q629
// (Q629, PLAYTEST #176 slice 2) the Target card's "Meet" row: the burn at the next apoapsis for each pass, signed
// (+ prograde, − retrograde), information only; when the target's orbit passes far from that apoapsis, said first
const meetText=(M,T0)=>`<span class="dim">burn at Ap in ${fmtT(M.burn-T0)}${M.miss>5e3?`, its orbit ${fmtD(M.miss)} off`:''}:</span> `
  +M.rows.map(x=>`<span title="burn ${x.dv>=0?'prograde':'retrograde'} ${Math.abs(x.dv).toFixed(1)} m/s at apoapsis: you meet it ${x.n} orbit${x.n>1?'s':''} later, in ${fmtT(x.t-T0)}">pass ${x.n} ${x.dv>=0?'+':'−'}${Math.abs(x.dv)<10?Math.abs(x.dv).toFixed(1):Math.abs(x.dv).toFixed(0)}</span>`).join(' · ')+' m/s';
// the closest of a list of passes (the HUD's "Closest" and the qualification's green), with its number
const passBest=L=>(L||[]).reduce((b,x,i)=>!b||x.d<b.x.d?{x,i}:b,null);
// one pass as the map and the HUD say it: "2 · 840 m · 3.1 m/s · in 1 h 32 min"
const passText=(x,i,T0)=>`${i+1} · ${fmtD(x.d)} · ${x.vrel<10?x.vrel.toFixed(1):x.vrel.toFixed(0)} m/s · in ${fmtT(x.t-T0)}`;
function spinRows(){const Y=qrot(S.q,[0,1,0]),sp=dot(S.w,Y);if(!S.spun&&Math.abs(sp)<SPIN_MIN)return[];
  const wob=len(sub(S.w,mul(Y,sp)))/Math.max(Math.abs(sp),1e-9);
  return[['Spin',`${(Math.abs(sp)*60/2/Math.PI).toFixed(0)} rpm${wob>0.01?` · wobble ${(Math.atan(wob)*180/Math.PI).toFixed(1)}°`:''}${S.spun&&S.sas?' <span class="dim" title="SAS damps the wobble, not the spin; a roll key changes it">· SAS on the wobble</span>':''}`]]}
function wheelRows(){if(!(S.hmax>0)||!S.wH)return[];const f=len(S.wH)/S.hmax;if(f<0.05)return[];
  return[['Wheels',`<span class="${f>0.9?'bad':f>0.6?'warn':'ok'}" title="RCS, a burn or steerable fins unload them">${(f*100).toFixed(0)}% saturated</span>`]]}
// the RCS gas left (kg) and the Δv it gives (m/s): the Vehicle card's line and the RCS card's (Q633)
function rcsLeft(){const J=rcsJets(S);if(!J)return null;const g=rcsGas(S)*1000;return{g,dv:J.N[0].isp*G0*Math.log(S.mass/Math.max(1,S.mass-g))}}
function rcsRows(){const L=rcsLeft();if(!L)return[];
  return[['RCS',`${S.rcs?'<span class="ok">on</span>':'off'} · gas ${L.g.toFixed(1)} kg · Δv ${L.dv.toFixed(1)} m/s${S.rcsFire?` · ${S.rcsFire} firing`:''}`]]}
// the line-up: distance between the ports, angle between their axes, closing speed, and which RCS keys close the
// offset (the target port's position from ours in our body axes: L/J move us +X/−X, U/O +Z/−Z)
function armRows(){if(!S.parts.some(p=>p.on&&p.d.kind==='arm'))return[];const arm=armOf(S),a=arm&&armHeld(S,arm),bt=(op,l)=>` <button data-arm="${op}">${l}</button>`;
  if(!a)return[['Arm',`free${bt('grab','grapple')} <span class="dim">(within ${ARM_R} m, under ${ARM_V} m/s)</span>`]];
  if(a.goal){const g=a.goal,left=(g.stage===0?len(sub(g.stand.p,a.p))+(g.kind==='berth'?ARM_OFF:g.stand.p[1]-g.end.p[1]):len(sub(g.end.p,a.p)));
    return[['Arm',`${g.kind==='berth'?'berthing':'stowing'} ${a.e.name} · ${(100*(1-left/Math.max(g.d0,1e-9))).toFixed(0)}%`]]}
  return[['Arm',`holding ${a.e.name}${bt('berth','berth')}${bt('stow','stow in bay')}${bt('free','release')}`]]}
document.addEventListener('click',e=>{const op=e.target.dataset&&e.target.dataset.arm;if(!op||mode!=='flight'||!S)return;tapeArm(recTape,S,op)});
// (flow, Q527) a lander on its side (Q508): what is out under the hull and why, what the fall broke or damaged, and why it stays
function tipRows(){if(!S.alive||!S.landed||!S.tipped)return[];const T=tipState(S);
  return[...(T.under.length?[['Under it',T.under.join(' · ')]]:[]),...(T.broke.length?[['Broken',`<span class="bad">${T.broke.join(', ')}</span>`]]:[]),
    ...(T.hurt.length?[['Damaged',T.hurt.join(', ')]]:[]),['Righting','<span class="dim">thrust, RCS or the wheels</span>']]}
function bayRows(){const B=S.parts.filter(p=>p.on&&p.d.kind==='bay');if(!B.length)return[];const f=Math.min(...B.map(doorF)),op=B.some(b=>b.open),
    load=B.some(b=>b.children.some(c=>c.on&&c.inBay===b)),st=f===0?'shut':f===1?'open':`${op?'opening':'closing'} ${(f*100).toFixed(0)}%`;
  return[['Bay',`${st} <button data-bay="${op?'close':'open'}">${op?'close':'open'} [B]</button>${load&&f===1?' <button data-bay="rel">release payload</button>':load?'':' <span class="dim">empty</span>'}`]]}
document.addEventListener('click',e=>{const op=e.target.dataset&&e.target.dataset.bay;if(!op||mode!=='flight'||!S)return;tapeBay(recTape,S,op)});
// ] and [: the flight's other vessels, then flyable ones of yours nearby (loaded into the flight as you switch to them)
function cycleVessel(dir){if(rvCycle(dir))return;const near=nearbyFlyable(S);if(!FLEET.length&&!near.length)return;
  const pickNear=dir>0?!FLEET.length:near.length>0;if(!pickNear){tapeSwitch(recTape,S,dir>0?0:FLEET.length-1);return}
  const q=dir>0?near[0]:near[near.length-1],v=tapeLoad(recTape,S,q.id);if(v)tapeSwitch(recTape,S,FLEET.indexOf(v))}
function fleetRows(){const L=FLEET.filter(v=>v.alive),N=nearbyFlyable(S);return L.length||N.length?[['Vessels',[...L.map(v=>`${v.name} ${fmtD(len(sub(v.r,S.r)))}`),...N.map(q=>`${q.name} ${fmtD(len(sub(satAt(q,progT(S))[0],S.r)))}`)].join(' · ')+' <span class="dim">· [ ] switch</span>']]:[]}
// landing on a target on the surface: how far along the ground, which way, and how far the predicted impact point is from it
function landingRow(T){const b=S.body,f=localFrame(S.r),d=T.dr,brg=(Math.atan2(dot(d,f.e),dot(d,f.n))*57.29578+360)%360,ds=pfDist(b,toPF(b,S.r,simT),T.q.pf);
  const imp=impact&&impact.b===b?pfDist(b,impact.pf,T.q.pf):null;
  return['Landing',`${T.q.name}: ${fmtD(ds)} along the surface, bearing ${brg.toFixed(0)}°${imp!=null?` · impact point <span class="${imp<BASE_R?'ok':'warn'}">${fmtD(imp)}</span> from it`:''}`]}
// (Q630, PLAYTEST #176 slice 3) the approach inset: inside 20 km of a target in orbit, our path over the next orbit (or
// to two closest passes, whichever is shorter) drawn in the target's frame as an inline SVG: the target at the centre,
// ahead to the right, above up; solid on this orbit, dashed on the node's plan; our place now as a triangle. Under 200 m
// the Target card's docking rows take over. Recomputed at most twice a second
let apCache=null;
function approachOn(){const T=S&&S.alive&&!S.landed&&tgtOf(S);return!!T&&!T.landed&&len(T.dr)<APPROACH_IN&&len(T.dr)>APPROACH_OUT}
function approachRows(){const T=tgtOf(S);if(!T)return[];const now=performance.now(),key=(S.node?S.node.t+','+S.node.dv.join():'');
  if(!apCache||now-apCache.at>500||apCache.key!==key){const B=S.body,T0=progT(S),el=elements(S.r,S.v,B.mu);if(!(el.e<1))return[];
    const ca=tgtCA(),nx=ca&&ca.now&&ca.now[1],span=Math.min(el.period,nx?nx.t-T0+600:el.period);
    const now0=lvlhPath(S.r,S.v,T.r,T.v,T0,span,B.mu);let plan=null;
    if(S.node){const I=nodeInfo(S);if(I&&I.t>simT){const [rt1,vt1]=kepler(T.r,T.v,I.t-simT,B.mu),pre=lvlhPath(S.r,S.v,T.r,T.v,T0,I.t-simT,B.mu,40);
      plan=pre.concat(lvlhPath(I.rN,add(I.vN,I.rem),rt1,vt1,T0+I.t-simT,Math.max(60,span-(I.t-simT)),B.mu,80))}}
    apCache={at:now,key,now:now0,plan}}
  const P=apCache.now,L=apCache.plan,all=[...P,...(L||[])],m=Math.max(50,...all.map(x=>Math.max(Math.abs(x[0]),Math.abs(x[1])))),nice=[50,100,200,500,1e3,2e3,5e3,1e4,2e4,5e4,1e5].find(x=>x>=m)||m;
  const W=200,Hh=130,k=Math.min(W/2-8,Hh/2-8)/nice,X=x=>(W/2+x[0]*k).toFixed(1),Y=x=>(Hh/2-x[1]*k).toFixed(1),pl=Q=>Q.map(x=>X(x)+','+Y(x)).join(' ');
  const svg=`<svg width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" style="display:block"><rect x=".5" y=".5" width="${W-1}" height="${Hh-1}" fill="none" stroke="currentColor" stroke-opacity=".25"/>`
    +`<line x1="${W/2}" y1="4" x2="${W/2}" y2="${Hh-4}" stroke="currentColor" stroke-opacity=".15"/><line x1="4" y1="${Hh/2}" x2="${W-4}" y2="${Hh/2}" stroke="currentColor" stroke-opacity=".15"/>`
    +(L?`<polyline points="${pl(L)}" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-dasharray="4 3"/>`:'')
    +`<polyline points="${pl(P)}" fill="none" stroke="#7dffa8"/>`
    +`<circle cx="${W/2}" cy="${Hh/2}" r="4" fill="#ffb347"/><path d="M${X(P[0])},${(+Y(P[0])-5).toFixed(1)} l4,8 l-8,0 z" fill="#7dffa8"/>`
    +`<text x="${W-4}" y="${Hh/2-4}" font-size="9" text-anchor="end" fill="currentColor" fill-opacity=".6">ahead</text><text x="${W/2+4}" y="10" font-size="9" fill="currentColor" fill-opacity=".6">above</text>`
    +`<text x="4" y="${Hh-4}" font-size="9" fill="currentColor" fill-opacity=".6">±${fmtD(nice)}</text></svg>`;
  const c=P[0],side=Math.abs(c[2])>=1?` · ${fmtD(Math.abs(c[2]))} out of its plane`:'';
  return[['',svg],['Now',`${fmtD(Math.abs(c[0]))} ${c[0]>=0?'ahead':'behind'} · ${fmtD(Math.abs(c[1]))} ${c[1]>=0?'above':'below'}${side}`]]}
function dockRows(){const out=[],D=S.att||[];
  if(D.length)out.push(['Docked',D.map(a=>`${a.e.name}${a.load>0.5?` <span class="${a.load>0.9?'bad':'warn'}">${(a.load*100).toFixed(0)}%</span>`:''} ${a.kind==='arm'?' <span class="dim">(in the arm)</span>':`${a.kind==='bay'?' <span class="dim">(in the bay)</span>':''} <button data-undock="${a.e.id}">${a.kind==='claw'||a.kind==='bay'?'release':'undock'}</button>`}`).join(' · ')]);
  {const T=tgtOf(S);if(T&&T.landed)out.push(landingRow(T))}
  const T=tgtOf(S);if(!T||len(T.dr)>500)return out;const B=tgtBody(S,T),P=dockPair(S,T.q,B);
  const cw=S.parts.find(p=>p.on&&p.d.kind==='claw'&&clawFree(S,p));
  if(cw){const tip=add(S.r,qrot(S.q,sub(clawTip(cw),S.cm))),d=bodyDist(B,tip),u=norm(sub(B.r,tip)),vc=dot(sub(S.v,B.v),u);
    out.push(['Claw',`${d<10?d.toFixed(2)+' m':fmtD(d)} to ${T.q.name} · closing <span class="${vc<CLAW_V?'ok':'warn'}">${vc.toFixed(2)} m/s</span> <span class="dim">(grabs under ${CLAW_V} m/s)</span>`])}
  if(!P){if(!cw)out.push(['Port',`<span class="dim">${T.q.name} has no free docking port</span>`]);return out}
  const ang=Math.acos(clamp(-dot(P.Aa,P.Ab),-1,1))*57.29578,db=qrot(qconj(S.q),P.d),va=add(S.v,cross(S.w,sub(P.Pa,S.r))),vb=add(B.v,cross(B.w,sub(P.Pb,B.r))),
    cl=-dot(sub(vb,va),P.Aa),vr=qrot(qconj(S.q),sub(va,vb)),k=(v,a,b)=>Math.abs(v)<0.005?'':`${v>0?a:b} ${Math.abs(v).toFixed(2)}`,ok=(c,t)=>`<span class="${c?'ok':'warn'}">${t}</span>`;
  out.push(['Port',`${P.dl<10?P.dl.toFixed(2)+' m':fmtD(P.dl)} · ${ok(ang<10,ang.toFixed(1)+'°')} · closing ${ok(cl<PORT_V,cl.toFixed(2)+' m/s')}`],
    ['Line up',(()=>{const K=[['L','J'],['I','K'],['U','O']],av=P.a.av,ax=[0,1,2].sort((i,j)=>Math.abs(av[i])-Math.abs(av[j])).slice(0,2).sort();   // the two body axes across our port's axis
      return `offset ${ax.map(i=>k(db[i],...K[i])).filter(Boolean).join(' · ')||'centred'} m · drift ${ax.map(i=>k(-vr[i],...K[i])).filter(Boolean).join(' · ')||'none'} m/s`})()]);
  return out}
document.addEventListener('click',e=>{const id=e.target.dataset&&e.target.dataset.undock;if(id==null||mode!=='flight'||!S)return;tapeUndock(recTape,S,+id)});
function tgtRows(){const T=tgtOf(S);if(!T)return[];const d=len(T.dr),cl=dot(T.dv,T.dr)/Math.max(d,1e-9),ca=tgtCA(),T0=progT(S);
  const nb=ca&&passBest(ca.now),pb=ca&&passBest(ca.plan),ink=x=>passMeets(x)?'ok':'',N=ca&&ca.nodes,deg=r=>(r*180/Math.PI).toFixed(r<0.1745?2:1)+'°';
  const nx=N&&[N.an&&['AN',N.an],N.dn&&['DN',N.dn]].filter(Boolean).sort((a,b)=>a[1].t-b[1].t)[0];
  return[['Target',`${T.q.name} · ${fmtD(d)} · <span class="dim">rel</span> ${len(T.dv).toFixed(1)} m/s${Math.abs(cl)>0.05?` <span class="dim">${cl>0?'closing':'opening'}</span> ${Math.abs(cl).toFixed(1)}`:''}`],
    ['Closest',nb?`<span class="${ink(nb.x)}">${passText(nb.x,nb.i,T0)}</span>${pb?` · <span class="dim">plan</span> <span class="${ink(pb.x)}">${passText(pb.x,pb.i,T0)}</span>`:''}`:'—'],
    ...(ca&&ca.meet&&ca.meet.rows.length?[['Meet',meetText(ca.meet,T0)]]:[]),
    ...(N&&N.ri>=1.745e-4?[['Planes',`${deg(N.ri)} apart${nx?` · <span class="dim">${nx[0]} in ${fmtT(nx[1].t-T0)}</span> ${nx[1].dv.toFixed(1)} m/s to match`:''}${ca.planRi!=null?` · <span class="dim">plan</span> ${deg(ca.planRi)}`:''}`]]:[])]}
// (vehicle, Q454) the transfer to a stationary orbit over the capital: when to burn, how much, and a button that plans it as a
// node (the burn's middle at statXfer's place: measured, that lands within a degree; starting there lands ~2° short). Shown
// while the craft carries an antenna or TV for the capital is open and not flown; recomputed once a second (two orbits sampled)
let statXc={t:-9,s:null,x:null};
function statX(){if(!S)return null;if(statXc.s!==S||Math.abs(simT-statXc.t)>=1){const M=MISSIONS.find(m=>m.id==='tv'),want=S.parts.some(p=>p.on&&p.d.kind==='ant')||!!M&&!PROG.done.tv&&missionOpen(M);
    statXc={t:simT,s:S,x:want&&!(S.throttle>0)?statXfer(S):null}}const X=statXc.x;return X&&X.dt>simT-statXc.t?{...X,dt:X.dt-(simT-statXc.t)}:null}
function statRows(){const X=statX();if(!X)return[];
  return[['Transfer',`prograde ${X.dv.toFixed(0)} m/s · <b title="to the middle of the burn">in ${fmtT(X.dt)}</b>`],
    ['Arrives',`over ${X.city.name}, ${fmtD(STAT_R-TELLUS.R)} up · <button data-statx="1">${S.node?'move the node here':'plan it'}</button>`]]}
document.addEventListener('click',e=>{if(!(e.target.dataset&&e.target.dataset.statx)||mode!=='flight'||!S)return;const X=statX();if(!X||S.node&&S.node.burning)return;
  S.node={t:simT+X.dt,dv:[X.dv,0,0]};HOOK.msg(`Transfer planned: the far point comes round over ${X.city.name}`)});
// (flow, Q477; mockups/kit/flight.html round 2) read 1 on the main bezel: the clock; speed in the navball's frame (lit on
// the Surface / Orbit keys), Mach in the air or the throttle out of it; the altitude (the radar's over the ground low and
// falling), and under it the climb and Ap, or Ap and Pe once the orbit clears the air. Figures only: a caution is a lamp.
let navW=0;   // the navball's blend from surface to orbit (render.js), so the speed shown is the frame the ball flies
function altFig(m){const a=Math.abs(m);return a<1e4?[m.toFixed(0),'m']:a<1e6?[(m/1e3).toFixed(a<1e5?1:0),'km']:a<1e9?[(m/1e6).toFixed(a<1e8?2:1),'Mm']:[(m/1e9).toFixed(2),'Gm']}
function panelRead(b,h,el,vs,srf,radar){const set=(id,t)=>{const e=$(id);if(e&&e.textContent!==t)e.textContent=t},html=(id,t)=>{const e=$(id);if(e&&e._h!==t){e._h=t;e.innerHTML=t}};
  set('clock',`T+ ${fmtC(simT)}`);document.querySelector('#hud .tl').classList.toggle('plus',readPlus);$('bRead').classList.toggle('on',readPlus);
  const fr=S.navRef||(navW<0.5?'srf':'orb');set('spdV',(fr==='srf'?srf:len(S.v)).toFixed(0));
  for(const k of document.querySelectorAll('#navref [data-ref]'))k.classList.toggle('on',k.dataset.ref===fr);
  const air=!!b.atm&&h<b.atm&&!S.landed,row=(l,v,u)=>`<span class="lab">${l}</span><span class="glass r">${v}${u?`<span class="u">${u}</span>`:''}</span>`;
  html('spdRow',air?row('Mach',S.mach.toFixed(2)):row('Throttle',(S.throttle*100).toFixed(0),'%'));
  const[av,au]=altFig(radar?Math.max(0,groundGap(S)):h);set('altL',radar?'Radar':'Alt');set('altV',av);set('altU',au);
  const ap=el.e<1?altFig(el.ap-b.R):null,pe=el.pe>b.R?altFig(el.pe-b.R):null,orbit=!S.landed&&el.e<1&&el.pe-b.R>(b.atm||0);
  html('altRows',S.landed?'':orbit?row(term('ap','Ap'),...ap)+row(term('pe','Pe'),...pe)
    :row('Climb',`${vs>=0?'+':'−'}${Math.abs(vs).toFixed(0)}`,'m/s')+(ap?row(term('ap','Ap'),...ap):row(term('ap','Ap'),'escape')))}
$('navref').onclick=e=>{const k=e.target.dataset&&e.target.dataset.ref;if(!k||!S)return;e.target.blur();navRefSet(S.navRef===k?null:k);updateHUD()};   // the held one again: auto
function updateHUD(){
  const b=S.body,rl=len(S.r),h=rl-b.R,el=elements(S.r,S.v,b.mu),vs=dot(S.v,S.r)/rl,srf=len(sub(S.v,surfVel(b,S.r)));
  let sit;if(!S.alive)sit='<span class="bad">destroyed</span>';else if(S.landed)sit=S.tipped?'<span class="warn">on its side</span>':'landed';else if(b.atm&&h<b.atm)sit='flying';
  else if(el.pe<b.R+(b.atm||0))sit='sub-orbital';else if(el.e>=1||el.ap>soiAt(b,simT))sit=term('soi','escaping');else sit='<span class="ok">orbiting</span>';
  const thr=S.thrust,twr=thr/(S.mass*b.mu/(rl*rl)),dv=dvRemaining(S);
  const tAp=el.e<1&&!S.landed?timeToNu(el,Math.PI):NaN,tPe_=!S.landed&&el.hl>1e-3?timeToNu(el,0):NaN;
  // (flow, slice 4a) the core: never more than 6 lines; everything else is a card (app/hud.js, HUD_CARDS)
  const link=S.body===TELLUS&&!S.landed?(k=>k.ok?` · <span class="dim">link</span> <span class="ok">${k.st?k.st.name:k.why}</span>`:` · <span class="warn">${k.why}</span> <span class="dim">· recorder</span>`)(linkOf(S)):'';
  const radar=h<TERR_TOP+20000&&!S.landed&&vs<0,air=!!b.atm&&h<b.atm||S.landed,vsTxt=` <span class="dim">${vs>=0?'↑':'↓'} ${Math.abs(vs).toFixed(0)} m/s</span>`;
  const core=[['MET',`T+${fmtT(simT)} · ${b.name} · ${sit}${link}`],
    radar?['Radar alt',`${fmtD(Math.max(0,groundGap(S)))}${vsTxt} <span class="dim">above ${surfaceAt(S.body,toPF(S.body,S.r,simT)).name}</span>`]:['Altitude',`${fmtD(h)}${vsTxt}`],
    ['Speed',air?`${srf.toFixed(0)} m/s <span class="dim">surface</span>`:`${len(S.v).toFixed(0)} m/s <span class="dim">orbital</span>`],
    ...(S.landed?[]:[[`${term('ap','Ap')} · ${term('pe','Pe')}`,`${el.e<1?`${fmtD(el.ap-b.R)} <span class="dim">in ${fmtT(tAp)}</span>`:term('soi','escape')} · ${el.pe>b.R?fmtD(el.pe-b.R):'<span class="dim">under the surface</span>'}${isFinite(tPe_)&&tPe_>0&&el.pe>b.R?` <span class="dim">in ${fmtT(tPe_)}</span>`:''}`]]),   // (Q286) not landed; a Pe underground isn't a number
    [term('dv','Δv'),`stage ${dv.cur.toFixed(0)} · total ${dv.tot.toFixed(0)} m/s · ${term('twr','TWR')} ${twr.toFixed(2)}`],
    ...(b.atm&&h<b.atm&&!S.landed?[aeroRow()]:[])];
  // (flow, Q477) the core is Readout +'s now (under the clock, app/hud.js readPlus); the panel shows read 1
  if(readPlus)$('info').innerHTML=core.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  panelRead(b,h,el,vs,srf,radar);
  renderCards();gaugeSlot();if(typeof cockpit==='function')cockpit();   // (Q286) news held, master caution
  // the unfolding parts' button (vehicle, Caio 2026-10-13: "a button with P in parentheses"): what P does, shown when the craft has any
  {const u=S.alive&&S.parts.filter(p=>p.on&&unfolds(p.d)),bw=$('bWings');bw.classList.toggle('hidden',!(u&&u.length));
    if(u&&u.length){const wg=u.some(p=>p.d.wing),an=u.some(p=>!p.d.wing),nm=wg&&an?'Wings and antennas':wg?'Wings':'Antennas',out=wingsOut(S),f=u.filter(p=>!p.dep),
        pin=!out&&f.length&&f.every(p=>pinned(S,p)),t=pin?`${nm} pinned under it`:`${out?'Fold':'Unfold'} ${nm.toLowerCase()} (P)`;   // (Q540) all it could unfold lies under a toppled hull
      if(bw.textContent!==t)bw.textContent=t;bw.classList.toggle('on',out);bw.classList.toggle('no',!!pin)}}
  // legs and the cargo bay the same way (vehicle, Q400: PLAYTEST #97, "no visible way to deploy folded parts")
  {const tog=(id,has,on,txt)=>{const e=$(id);e.classList.toggle('hidden',!has);if(has){const t=txt(on);if(e.textContent!==t)e.textContent=t;e.classList.toggle('on',on)}};
    tog('bLegs',S.alive&&S.parts.some(p=>p.on&&p.d.kind==='leg'),S.alive&&legsDown(S),on=>on?'Legs up (Y)':'Legs down (Y)');
    tog('bBay',S.alive&&S.parts.some(p=>p.on&&p.d.kind==='bay'),S.alive&&S.parts.some(p=>p.on&&p.d.kind==='bay'&&p.open),on=>on?'Close bay (B)':'Open bay (B)')}
  // the warp readout (Q511): physics holds at every level, so the readout is just N×; the levels the loop won't take now are dimmed, and why
  {const w=WARPS[warpIdx],c=warpCap(),L=$('warpL'),k=`${warpIdx}/${c.max}/${c.why}`;$('warpN').textContent=`${w}×`;$('warp').classList.toggle('on',w>1);
    if(L.dataset.k!==k){L.dataset.k=k;const lock=c.max<WARPS.length-1,t=lock?`past ${WARPS[c.max]}×: locked (${c.why})`:'every level open';
      L.innerHTML=WARPS.map((x,i)=>`<i class="${i>c.max?'lock':i<=warpIdx?'at':''}" style="height:${4+i}px"></i>`).join('');L.title=t;
      const up=$('warpUp');up.classList.toggle('lock',lock&&warpIdx>=c.max);up.title=lock&&warpIdx>=c.max?`faster: locked (${c.why})`:'faster (.)'}}
  renderStages();updateNodePanel();updateAutoBtn();settleDrops();hudLayout();
  // the beeper: while an instrument package orbits, towns it passes over hear it (once each per flight)
  if(S.alive&&S.rec.orbitSci&&!S.landed&&S.body===TELLUS){const{city,dist}=nearestCity(toPF(TELLUS,S.r,simT));
    if(dist<350e3&&!heard.has(city.name)){heard.add(city.name);HOOK.news(heard.size===1?`Radio hams in ${city.name} pick up a faint beep-beep-beep from orbit`:`${city.name} hears the beeper pass overhead`,'ok')}}
  if(simT-impT>0.25||simT<impT){impT=simT;impact=predictImpact(S);
    // the atmosphere's unsampled bands: fly the same prediction with the air 25 % thinner and thicker there (once a second)
    if(!impact||impact.b!==TELLUS||(BANDS.every(k=>PROG.atm[k])&&!predErr(S)))impSpread=null;   // predErr: the compute era (economy)
    else if(simT-impST>1||simT<impST){impST=simT;const lo=predictImpact(S,-1),hi=predictImpact(S,1),gc=(a,b)=>Math.acos(clamp(dot(norm(a),norm(b)),-1,1))*TELLUS.R/1000;
      impSpread=lo&&hi?{lo,hi,km:Math.max(gc(lo.pf,impact.pf),gc(hi.pf,impact.pf))}:null;if(impSpread)for(const x of[lo,hi])x.verdict=fallVerdict(x,S)}
    if(impact)impact.verdict=fallVerdict(impact,S);   // (flow, Q488) the landing verdict: sim/world.js landingVerdict, read by impVerdict
    // range safety: while climbing under power, the impact point (the whole spread of it) must stay clear of cities
    const vs=impact&&S.thrust>0&&impact.b===TELLUS?[impact,...(impSpread?[impSpread.lo,impSpread.hi]:[])].map(x=>rangeVerdict(S.site,TELLUS,x.pf)):[],
      rs=vs.find(v=>v.kind==='city')||vs.find(v=>v.kind==='near')||null,warn=!!rs;
    if(warn&&!rangeWarned){rangeWarned=true;HOOK.msg(`RANGE SAFETY: impact point over ${rs.city.name}`);HOOK.news(`Range safety officer spills coffee as flight path crosses ${rs.city.name}`,'warn')}
    if(!warn)rangeWarned=false;S.rangeWarn=warn?rs:null}}
let rangeWarned=false,impSpread=null,impST=-1;const heard=new Set();
// (flow, Q488; PLAYTEST #123) the predicted landing's verdict in one line, for the map's X and the Descent card: where it
// comes down and who brings it back (landingVerdict), and, when an end of the spread would be judged otherwise, where that is
function verdictLine(v,spread){if(!v)return'';let alt=null;
  if(spread)for(const x of[spread.lo,spread.hi]){const w=x&&x.verdict;if(w&&(w.recovered!==v.recovered||w.where!==v.where))alt=w}
  return v.text+(alt?` · the spread reaches ${alt.where==='the sea'?'the sea':alt.where}${alt.recovered?'':` (${alt.kind==='kept'?'kept':'lost'})`}`:'')}
const impVerdict=()=>impact&&impact.verdict?{v:impact.verdict,t:verdictLine(impact.verdict,impSpread)}:null;
const verdictInk=v=>v.recovered?(v.refund<1?'#ffd27a':'#7dffa8'):'#ff8a6a';   // green: home whole; amber: worn; red: lost or kept

// ---- autopilot tapes in browser storage, one per exact design (and sim version: a tape only replays on the sim that made it)
const tapeKey=()=>'launchpad-tape:'+tapeV()+':'+JSON.stringify(stackDef,(k,v)=>k==='aim'?undefined:v);   // ticking a job (Q549) keeps the tape
function loadTape(){try{const t=JSON.parse(localStorage.getItem(tapeKey())||'null');return t&&t.v===tapeV()?t:null}catch(e){return null}}
const procsOf=stack=>{const k=procKey(stack),P=PROG.procs||{};return Object.keys(P).filter(x=>x===k||x.startsWith(k+'|')).map(x=>P[x])};
// (flow, Q62) the start buttons stay while the craft still sits on the pad unlaunched (time runs there; it used to be simT===0 only,
// gone a few frames after LAUNCH, before a landing site could be picked on the map)
const prelaunch=()=>mode==='flight'&&!!S&&(simT===0||S.landed&&!!S.rec&&!S.rec.launched);
function updateProcBtn(){const b=$('bProc');if(!b)return;const L=procsOf(stackDef),show=L.length&&prelaunch()&&!player&&!(S&&S.proc);
  document.querySelectorAll('.bProcX').forEach(e=>e.remove());b.classList.toggle('hidden',!show);if(!show)return;
  const label=pr=>pr.kind==='mission'?`▶ Procedure: ${pr.sig.replace(':',' ')} (${fmtDv(pr.dv)})${landPick&&procLandsOn(pr,landPick.body)?` → ${sitePlace(landPick.pf)}`:''}`:`▶ Procedure: orbit ${(pr.target.pe/1e3).toFixed(0)}×${(pr.target.ap/1e3).toFixed(0)} km (${fmtDv(pr.dv)})`;
  b.textContent=label(L[0]);b.dataset.i=0;
  L.slice(1).forEach((pr,i)=>{const x=b.cloneNode();x.id='';x.classList.add('bProcX');x.dataset.i=i+1;x.textContent=label(pr);x.onclick=b.onclick;b.after(x)})}
function updateAutoBtn(){updateProcBtn();const t=loadTape();$('bAuto').classList.toggle('hidden',!(t&&prelaunch()&&!player));if(t)$('bAuto').textContent=`▶ Autopilot (${fmtT(tapeDuration(t))})`}
$('bProc').onclick=e=>{const pr=procsOf(stackDef)[+(e.currentTarget.dataset.i||0)];if(!pr)return;if(pr.site&&siteById(pr.site))PROG.site=pr.site;resetShip();procStart(S,landPick?procWithSite(pr,landPick.body,landPick.pf):pr);if(recTape)recTape.byProc=true;updateAutoBtn();
  HOOK.msg(`Procedure: ${pr.by}, ${pr.kind==='mission'?pr.sig.replace(':',' '):'to orbit'}, the best flown so far · any control key takes over`)};
function takeOver(){if(!player)return;recTape=tapeCut(player);player=null;warpIdx=0;HOOK.msg('Autopilot off — you have control')}
$('bWings').onclick=e=>{e.currentTarget.blur();if(S.alive&&S.parts.some(p=>p.on&&unfolds(p.d)))tapeWings(recTape,S,wingsOut(S)?'in':'out')};
$('bLegs').onclick=e=>{e.currentTarget.blur();if(S.alive&&S.parts.some(p=>p.on&&p.d.kind==='leg'))tapeLegs(recTape,S,legsDown(S)?'up':'down')};
$('bBay').onclick=e=>{e.currentTarget.blur();if(S.alive&&S.parts.some(p=>p.on&&p.d.kind==='bay'))tapeBay(recTape,S,S.parts.some(p=>p.on&&p.d.kind==='bay'&&p.open)?'close':'open')};
$('bAuto').onclick=()=>{const t=loadTape();if(!t)return;if(t.site&&siteById(t.site))PROG.site=t.site;resetShip();S.rec.orbT0=t.orbT0??0;player={tape:t,i:0,n:0};updateAutoBtn();HOOK.msg('Autopilot: replaying your recorded flight · any control key takes over')};
$('bSaveTape').onclick=()=>{if(recTape&&recTape.byProc&&!player){HOOK.msg('This flight was flown by a procedure: it is already automated (the ▶ Procedure button)');return}if(recTape&&recTape.fromOrbit&&!player){HOOK.msg('Autopilot tapes start from the pad: this flight began in orbit');return}try{const T=player?tapeCut(player):recTape;localStorage.setItem(tapeKey(),JSON.stringify({v:T.v,stack:T.stack,ops:T.ops,site:T.site}));
  HOOK.msg(`Saved ${fmtT(tapeDuration(T))} of flight as this design's autopilot`)}catch(e){HOOK.msg('Could not save (browser storage unavailable)')}};
function nodeAtApoapsis(){if(!S.alive||S.landed)return;if(!toolOK('nodes')){HOOK.msg(gateMsg('nodes'));return}
  if(S.node){const n=nodeAddNext(S);if(n)HOOK.msg(`Node ${1+S.nodeQ.length} at the ${n.b!==S.body.name?n.b+' ':''}${n.b!==S.body.name?'periapsis':'next apoapsis'} after the last one`);return}   // a chain (vehicle, Q33)
  const el=elements(S.r,S.v,S.body.mu);
  const t=el.e<1&&el.hl>1e-3?simT+timeToNu(el,Math.PI):simT+300;S.node={t,dv:[0,0,0]};HOOK.msg(el.e<1?'Node at next apoapsis':'Node in 5 minutes')}
// which node of a chain the panel edits (vehicle, Q33): 0 the active one, k the k-th queued after it; ◀ ▶ in the summary
let ndSel=0;const ndNodes=()=>[S.node,...(S.nodeQ||[])].filter(Boolean);
$('nodep').addEventListener('click',e=>{const a=e.target.dataset&&e.target.dataset.a;if(!a||!S.node)return;if(player)takeOver();
  const L=ndNodes();if(a==='n-'||a==='n+'){ndSel=(ndSel+(a==='n+'?1:L.length-1))%L.length;return}ndSel=Math.min(ndSel,L.length-1);const n=L[ndSel];
  if(/^d[012][+-]$/.test(a)){if(n.burning)return;n.dv[+a[1]]+=(a[2]==='+'?1:-1)*ndStep}   // (Q255) not 'del': it matched here, so Delete did nothing
  else if(a[0]==='s'&&a!=='sas'){ndStep=+a.slice(1)}
  else if(a[0]==='t'&&!n.burning){const el=elements(S.r,S.v,S.body.mu),P=el.e<1?el.period:0,d=a==='t-o'?-P:a==='t+o'?P:+a.slice(1);
    const lo=ndSel?L[ndSel-1].t+1:simT+1,hi=L[ndSel+1]?L[ndSel+1].t-1:ndSel?Infinity:(predCache&&predCache.p[0]&&predCache.p[0].endT)||Infinity;n.t=clamp(n.t+d,lo,hi)}   // a chain stays in time order
  else if(a==='warp'){const dv=len(nodeInfo(S).rem),est=nodeBurnTime(S,dv);warpTo=S.node.t-(isFinite(est)?nodeLead(S,dv):0)-15;if(warpTo<=simT+1)warpTo=null}
  else if(a==='sas'){if(!sasModeOK(S,'node')){HOOK.msg(`${avOf(S).name}: it can't point at a maneuver; hold the burn attitude by hand (Stability)`);return}S.sas=true;S.sasMode='node';S.hold=null;renderSAS()}
  else if(a==='del')nodeDelSel();
  updateNodePanel()});
// delete the node the panel shows (flow, Q255; PLAYTEST #54): it used to drop the active one whichever was selected, so the
// node you were looking at stayed and nothing seemed to happen. The message says which went and what's left.
function nodeDelSel(){const L=ndNodes();if(!L.length)return;const k=Math.min(ndSel,L.length-1);
  if(k===0){S.node=null;nodeNext(S)}else S.nodeQ.splice(k-1,1);
  const left=ndNodes().length;ndSel=Math.max(0,Math.min(k,left-1));
  HOOK.msg(`Node ${L.length>1?k+1+' ':''}deleted${left?` · ${left} left${k===0?': the next is up':''}`:''}`);updateNodePanel()}
function updateNodePanel(){const el=$('nodep');if(!S.node||mode!=='flight'){el.classList.add('hidden');return}el.classList.remove('hidden');
  const L=ndNodes();ndSel=Math.min(ndSel,L.length-1);const I=nodeInfo(S);if(!I)return;S.node.est=nodeBurnTime(S,len(I.rem));
  const n=L[ndSel],dv=ndSel?len(n.dv):len(I.rem),est=ndSel?nodeBurnTime(S,dv):S.node.est,pick=L.length>1?`<button data-a="n-">◀</button> node ${ndSel+1} of ${L.length}${n.b&&n.b!==S.body.name?` (at ${n.b})`:''} <button data-a="n+">▶</button><br>`:'';
  for(let k=0;k<3;k++)$('nd'+k).textContent=n.dv[k].toFixed(1)+' m/s';
  const tt=n.t-simT,start=tt-(isFinite(est)?nodeLead(S,dv):0),more=(S.nodeQ||[]).length;   // the lead puts half the Δv before the node (vehicle, Q33)
  $('nd-sum').innerHTML=pick+(n.burning?`<b class="warn">BURNING</b> · ${dv.toFixed(1)} m/s to go`:
    `${term('dv','Δv')} <b>${dv.toFixed(1)} m/s</b> · burn ${isFinite(est)?fmtT(est):'<span class="bad">no engine</span>'}<br>node in ${fmtT(tt)} · <span class="${start<10?'warn':''}">start burn in ${fmtT(start)}</span>${more&&!ndSel?` · ${more} more node${more>1?'s':''} after it`:''}${warpTo!==null?' <span class="warn">(warping)</span>':''}`)
    +(planImp.f&&planCache&&planImp.key===planCache.key&&toolOK('impact')?`<br>lands: <span style="color:${verdictInk(planImp.v)}">${tipEsc(planImp.v.text)}</span>`:'');   // (Q488) where the plan comes down (the map works it out)
  for(const b of el.querySelectorAll('[data-a^="s"]'))b.classList.toggle('on',b.dataset.a==='s'+ndStep)}
renderEditor();go('title');   // (Q241 R3) the page opens on the title screen...
// (Q370) ...and a career under way goes on to the desk once every script has loaded (the desk reads later files: the file
// split's rule 1); a new career, and the tester, stay on the title. The Esc menu's Title screen brings it back
addEventListener('load',()=>{if(!needCharter()&&!TEST.on&&screenNow()==='title')go('program')});
// Ordered external scripts can span frames. Wait for settings and the rest of the page.
const startFrames=()=>requestAnimationFrame(frame);
if(document.readyState==='loading'||document.readyState==='interactive')addEventListener('load',startFrames);
else startFrames();
