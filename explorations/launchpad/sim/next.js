// sim/next.js — what to do next (flow session, QUEUE Q40). Part of index.html's script (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ---- one suggestion for the Program screen, with why. Pure: it only reads the program. In order: a decision waiting for
// an answer (the soonest deadline); an accepted contract (the soonest deadline); an open mission, preferring the ones a
// preset is known to fly (NEXT_PRESET, measured by the robot runs) within one epoch of the earliest open one, then the
// earliest epoch, then the smallest pay (the easiest step); otherwise the best offer on the board.
const NEXT_PRESET={weather:'Sounding',loads:'Sounding',beeper:'Beeper',hop:'Passenger',orbiter:'Passenger Orbiter'};   // Beeper, Passenger Orbiter: vehicle, Q74
const NEXT_HOW={};
function nextStep(){const day=PROG.day||0,left=t=>`${Math.max(0,t-day).toFixed(0)} days`;
  const d=(PROG.decisions||[]).slice().sort((a,b)=>a.expires-b.expires)[0];
  if(d)return{kind:'decision',title:d.title,why:`waiting for your answer: ${left(d.expires)} left`,tab:'inbox'};
  const c=(PROG.active||[]).slice().sort((a,b)=>a.deadline-b.deadline)[0];
  if(c)return{kind:'contract',title:cTitle(c),why:`accepted, pays ${fmtM(c.p.pay)}: ${left(c.deadline)} left`,tab:'contracts'};
  const open=MISSIONS.filter(M=>!PROG.done[M.id]&&missionOpen(M));
  if(open.length){const M=missionsInOrder(open)[0],after=MISSIONS.filter(x=>!PROG.done[x.id]&&(x.req||[]).includes(M.id)),opens=after.map(x=>x.name);
    // (Q580) a mission that also waits for another says so: since the unlock map the beeper and the hop wait for the weather and the structural test both
    const also=[...new Set(after.flatMap(x=>x.req.filter(r=>r!==M.id&&!PROG.done[r])))].map(r=>(MISSIONS.find(x=>x.id===r)||{}).name).filter(Boolean);
    const race=RACE.includes(M.id)&&raceLost(M.id)==null?'; nobody has done it yet: be first':'';
    return{kind:'mission',id:M.id,title:M.name,why:`pays ${fmtM(M.pay)}${opens.length?`, opens ${opens.join(' and ')}${also.length?` (${after.length>1?'they also need':'it also needs'} ${also.join(' and ')})`:''}`:''}${race}`,
      how:NEXT_HOW[M.id]||(NEXT_PRESET[M.id]?`the ${NEXT_PRESET[M.id]} preset`:''),preset:NEXT_PRESET[M.id]||null,tab:'missions'}}
  const o=(PROG.offers||[]).slice().sort((a,b)=>b.p.pay-a.p.pay)[0];
  if(o)return{kind:'offer',title:cTitle(o),why:`the best offer on the board, pays ${fmtM(o.p.pay)}`,tab:'inbox'};
  return null}
// missions in NEXT's order: a preset known to fly them (within one epoch of the earliest), then the epoch, then the pay
function missionsInOrder(L){if(!L.length)return[];const ep0=Math.min(...L.map(M=>M.ep)),hint=M=>NEXT_PRESET[M.id]&&M.ep<=ep0+1?0:1;
  return L.slice().sort((a,b)=>hint(a)-hint(b)||a.ep-b.ep||a.pay-b.pay)}

// ---- the Mission card's jobs (flow, QUEUE Q548; notes/flow.md § "Plan: the aim and the mission card", slice 2). Until
// the aim (Q549) says what a flight is for: every accepted contract judged on a flight (a cond that isn't "judged at
// home") whose needs this vessel carried when first asked (at the pad: a dropped stage doesn't take the job off the
// card), then the missions open at launch (rec.open0, W11) it could meet, in NEXT's order (all of them, Q600); first, what
// this flight has done (rec.paid). Each {key, k:'contract'|'mission', title, pay, done, conds: jobConds (Q547)}.
const MC_HOME=['rec','safe','home'];   // the conds that bring it home: recovered, home safe, landed at home
const MC_FIT=new WeakMap();   // rec → {job key: carries its needs}, decided once per flight
function cardJobs(s){const R=s&&s.rec;if(!R)return[];const J=[];if(!MC_FIT.has(R))MC_FIT.set(R,{});const fit=MC_FIT.get(R);
  for(const p of R.paid||[])if(p.k==='mission'||p.k==='contract')J.push({key:p.k+':'+(p.id??p.l),k:p.k,title:p.l,pay:p.pay,done:true,conds:[]});
  const live=(key,x)=>{const C=jobConds(x,R,s);if(!C.some(c=>!c.home))return null;if(!(key in fit))fit[key]=jobNeeds(x,s).every(n=>n.ok);return fit[key]?C:null};
  for(const c of PROG.active||[]){const key='contract:'+c.id,C=live(key,c);if(C)J.push({key,k:'contract',title:cTitle(c),pay:c.p.pay,done:false,conds:C})}
  for(const M of missionsInOrder(MISSIONS.filter(M=>!PROG.done[M.id]&&missionOpen(M)&&(!R.open0||R.open0.includes(M.id))))){   // (Q600) all of them, not three
    const key='mission:'+M.id,C=live(key,M);if(C)J.push({key,k:'mission',title:M.name,pay:M.pay,done:false,conds:C})}
  return J}
// where the flight stands (Q548; Caio 2026-11-11: "a hard time understanding when I have finished a mission"). Jobs with a
// cond lost don't count. 'home': a job wants only bringing home (all else met); 'todo': a job under way (a cond met, one
// still open: "pending" waits on the program, as the air bands' analysis, and doesn't hold the flight); 'done': this
// flight did something and nothing above is left: end it when you like; null: nothing done or under way yet.
function jobsLeft(J){let home=null,todo=null;
  for(const j of J){if(j.done||j.conds.some(c=>c.state==='lost'))continue;const H=j.conds.filter(c=>MC_HOME.includes(c.id)&&!c.home),W=j.conds.filter(c=>!H.includes(c));
    if(H.length&&W.every(c=>c.state==='met')){const c=H.find(c=>c.state!=='met');if(c&&!home)home={j,c}}
    else if(W.some(c=>c.state==='met')&&W.some(c=>c.state==='open')&&!todo)todo={j,c:W.find(c=>c.state==='open')}}
  if(home)return{k:'home',j:home.j,c:home.c,t:`bring it home: ${home.j.title}, ${home.c.t}`};
  if(todo)return{k:'todo',j:todo.j,c:todo.c,t:`still to do for ${todo.j.title}: ${todo.c.t}`};
  return J.some(j=>j.done)?{k:'done',t:'done: end the flight when you like'}:null}

// ---- "This flight is for" (flow, QUEUE Q549; notes/flow.md § "Plan: the aim and the mission card", slice 3). The jobs
// the Assembly lists: every accepted contract, then the next open mission in NEXT's order. A design's aim is
// stack.aim = {jobs: ['c:'+contract id | 'm:'+mission id, …]} in the order ticked (procKey, designKey, designName and the
// tape's key skip it). With no aim saved, what the design already carries the needs of is ticked (Caio's default,
// question 1: today's silent pick, made visible). A preset (an array) carries its aim in memory only.
function aimJobs(){const L=[],mk=(key,k,x,title,pay)=>{const T=jobT(x),p=jobP(x),C=T&&T.conds?T.conds(p):[];
    L.push({key,k,x,title,pay,legs:T&&T.legs?T.legs(p)||[]:[],home:C.length>0&&C.every(c=>c.home),conds:C.filter(c=>!c.home).map(c=>c.t)})};
  for(const c of PROG.active||[])mk('c:'+c.id,'contract',c,cTitle(c),c.p.pay);
  const M=missionsInOrder(MISSIONS.filter(M=>!PROG.done[M.id]&&missionOpen(M)))[0];if(M)mk('m:'+M.id,'mission',M,M.name,M.pay);
  return L}
// an orbit leg as {alt (km, 0 = the lowest safe), inc (degrees, or null for any)}; two orbits one flight can't both make
const aimInc=i=>i==null||i==='pad'?null:i==='polar'?90:i==='stat'?0:+i;
const aimClash=(a,b)=>a.alt&&b.alt&&Math.abs(a.alt-b.alt)>25||a.inc!=null&&b.inc!=null&&Math.abs(a.inc-b.inc)>3;
// the aim of a design: {rows: [job + {on, needs:[{id,t,ok}], clash}], jobs: the ticked keys, dropped: saved jobs no longer
// open (done or expired), saved: whether the player has ticked}. v: the ship (newShip(stack)) if one is built already;
// with no stack nothing can be checked, so every need reads met
function aimOf(stack,v){const L=aimJobs(),A=stack&&stack.aim&&Array.isArray(stack.aim.jobs)?stack.aim.jobs:null;
  const ship=v!==undefined?v:stack&&!(Array.isArray(stack)?!stack.length:isV2(stack)&&!stack.root)?newShip(stack):null;
  for(const r of L){r.needs=jobNeeds(r.x,ship||{parts:[]});if(!ship)r.needs.forEach(n=>n.ok=true)}
  const want=A?A.filter(k=>L.some(r=>r.key===k)):L.filter(r=>r.needs.every(n=>n.ok)&&(r.needs.length||r.conds.length)).map(r=>r.key);
  let first=null;
  for(const k of want){const r=L.find(r=>r.key===k);r.on=true;const o=r.legs.find(l=>l.k==='orbit'&&(l.b||'Tellus')==='Tellus');
    if(o){const g={alt:o.alt||0,inc:aimInc(o.inc)};if(!first)first={r,g};else if(aimClash(first.g,g))r.clash={by:first.r.title,g}}}
  L.forEach(r=>r.on=!!r.on);
  return{rows:L,jobs:want,dropped:A?A.length-want.length:0,saved:!!A}}
// what orbitNeed reads (the plan's aimGoals): each ticked job's orbit about Tellus, but not one that clashes with the first
function aimGoals(aim){const G=[];for(const k of aim.jobs){const r=aim.rows.find(r=>r.key===k);if(!r||r.clash)continue;
    for(const l of r.legs)if(l.k==='orbit'&&(l.b||'Tellus')==='Tellus')G.push({name:r.title,alt:l.alt||0,inc:aimInc(l.inc),key:k})}
  return G}
// tick or untick a job on a design: writes stack.aim.jobs from what is ticked now (the default's ticks become the player's)
function aimToggle(stack,key,on){const a=aimOf(stack),J=a.jobs.filter(k=>k!==key);if(on)J.push(key);stack.aim={jobs:J};return stack.aim}
// the Rollout's and the Assembly's checks for what is ticked: a need the design lacks, an orbit another ticked job sets
function aimWarnings(aim){const out=[];
  for(const k of aim.jobs){const r=aim.rows.find(r=>r.key===k);if(!r)continue;
    for(const n of r.needs)if(!n.ok)out.push(['warn',`${r.title} needs ${n.t}: none aboard`]);
    if(r.clash)out.push(['warn',`${r.title} needs a different orbit from ${r.clash.by}: another flight`])}
  return out}
