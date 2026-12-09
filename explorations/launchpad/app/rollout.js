// app/rollout.js — the Rollout screen (flow session, UI slice 5, QUEUE Q4; NOTES § "UI: screens and navigation"). Part of
// index.html's script: a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// The checkpoint between Assembly and the launch: a panel beside the ship on the pad with the launch site (the picker,
// renderSites, moved here from Assembly), the checks, what the flight costs and how long it takes to stack, what's in
// play, and LAUNCH (still #launch, with its own checks in editor.js). ⛔ blocks the launch, ⚠ is worth a look, ✔ is fine.
// (Q193, with look & sound) the rollout lying down: on a Steppe pad (no tower) the Rollout opens with the rocket on its
// side on the transporter-erector at the assembly hall's door; the car rolls it down the rails to the pit (ROLL_S[0] s),
// the boom raises it (ROLL_S[1] s), then the support arms and cable masts close on it (ROLL_S[2] s). rollPhase() is the
// clock gl.js draws from (drawSteppeRig, rollTilt): null when not rolling out on a Steppe pad. It restarts on entering
// the Rollout or on picking another site. LAUNCH isn't held back: launching early stands the rocket up at once.
const ROLL_S=[7,5,1.5];let rollT0=0,rollSite=null;
function rollPhase(){if(!atRoll||mode!=='editor'||padSchoolOf(curSite())!==1)return null;const now=performance.now();
  if(curSite()!==rollSite){rollSite=curSite();rollT0=now}const t=(now-rollT0)/1000,u=(a,d)=>sstep(0,1,clamp((t-a)/d,0,1));
  return{t,roll:u(0,ROLL_S[0]),up:u(ROLL_S[0],ROLL_S[1]),arms:u(ROLL_S[0]+ROLL_S[1],ROLL_S[2])}}
function rollChecks(){let stn='';const out=[],ok=t=>out.push(['ok',t,null,stn]),warn=(t,W)=>out.push(['warn',t,W,stn]),bad=(t,W)=>out.push(['bad',t,W,stn]);   // (Q477) each check carries its station, the poll's lamp label   // (Q391) a warning or a stop can carry its explanation, W={t, d, fix} as whyMark takes it (app/terms.js): hover the check
  const t=curSite(),a=siteAccessOf(t),fz=siteFits(t,S.parts),c=vesselCost(S.parts).cost,fee=a.fee||0,ops=opsOf(c),w=siteWeather(t,(PROG.day||0)*DAY_S);
  stn='Budget';if(c+fee>PROG.funds+1e-9)bad(`Over budget: ${fmtM(c)}${fee?` + ${fmtM(fee)} site fee`:''}, the program has ${fmtM(PROG.funds)}`,{t:'Over budget',d:'The launch is refused until the program can pay for the hardware and the site.',fix:['cheaper parts: fewer or smaller engines and tanks','a site of our own (no fee)','wait for money: contracts and the budget fill the account']});
  else if(c+fee+ops>PROG.funds+1e-9)warn(`The ops fee (${fmtM(ops)}) takes the program below zero`,{t:'The account goes below zero',d:'It flies, but into the red; below the floor the government or the investors step in, at a price.',fix:['cheaper parts','wait for money first']});else ok(`Affordable: ${fmtM(c+fee+ops)} of ${fmtM(PROG.funds)}`);
  stn='Parts';{const lk=partLaunchWhy(S.parts);if(lk)bad(lk,{t:'A part that isn\'t open yet',d:'A part opened by a mission or an era can be designed with, not launched.',fix:['an open part in its place','fly the mission that opens it (the parts list says which)']})}   // a part not open yet (vehicle, Q190)
  stn='Site';{const W={t:"This site won't take it",d:"A site has its owner's terms and its own pads.",fix:'another launch site (the site line under the Assembly).'};if(!a.ok)bad(a.why,W);if(!fz.ok)bad(fz.why,W)}if(a.ok&&fz.ok)ok(`${t.name}: open to us, the stages fit`);
  stn='Downrange';const dw=downrangeWarning(t);if(dw)warn(dw,{t:'Stages may fall on people',d:'Spent stages fall downrange; over towns they cost damages and opinion, abroad more.',fix:['a site with sea downrange','fewer stages dropped low over land']});
  stn='Weather';if(w.scrub)warn(`Weather at ${t.name}: ${w.word}; the launch may wait`,{t:'Bad weather at the site',d:'Wind and storms scrub a launch: it waits for a clear day, and the days count.',fix:['launch and let it wait','another site with clearer weather']});else ok(`${w.word[0].toUpperCase()+w.word.slice(1)}`);
  stn='Liftoff';const st=stageStats(stackDef).stages[0],tw={fix:['a stronger engine, or boosters on the side','less propellant in stage 1','a lighter upper stage or payload']};
  if(st)st.twr<1?bad(`Stage 1 can't lift off: ${term('twr','TWR')} ${st.twr.toFixed(2)}`,{...tw,t:`Thrust ${st.twr.toFixed(2)}× its weight`,d:'Under 1 it sits on the pad with its engines running.'})
    :st.twr<1.15?warn(`Stage 1 is sluggish: ${term('twr','TWR')} ${st.twr.toFixed(2)}`,{...tw,t:`A slow climb: thrust ${st.twr.toFixed(2)}× its weight`,d:'A slow climb burns propellant just holding the rocket up.'}):ok(`Liftoff TWR ${st.twr.toFixed(2)}`);
  stn='Air';const A=S.ana;if(A){const cal=r=>(r.ycm-r.ycp)/(2*S.radius),m=Math.min(cal(A.ful),cal(A.sup));
    if(m<0)(A.ctl&&A.ctl.steer?warn:bad)(`Aerodynamically unstable (${m.toFixed(2)} calibers)${A.ctl&&A.ctl.steer?': only steering holds it':', and nothing steers it'}`,{t:'Unstable in the air',d:'The air pushes ahead of the balance point: it wants to fly tail-first, and only steering holds it.',fix:['fins at the bottom, or bigger ones','heavier parts higher up the stack','keep an engine burning through the thick air']});
    stn='Joints';const j=Math.max(A.lift.cert.frac,A.mq.cert.frac);if(j>1){const w=A.mq.cert.frac>=A.lift.cert.frac?A.mq.cert:A.lift.cert,at=w===A.mq.cert?`max-q, ${(A.mq.q/1000).toFixed(0)} kPa`:'liftoff';warn(`A joint is past its certified rating (${(j*100).toFixed(0)}% at ${at}: ${w.p?`${w.p.d.name} / ${w.p.parent.d.name}, ${w.kind}`:''}). ${jointFix(w,w===A.mq.cert&&A.mq.own)}`,{t:'A joint past its rating',d:'Ratings start at 70% of what the part takes: it may hold; the further past, the likelier it breaks.',fix:jointFix(w,w===A.mq.cert&&A.mq.own)})}}
  stn='Safety';if(S.parts.some(p=>p.on&&p.d.kind==='bio')&&!safetyReview(newShip(stackDef)).ok)warn('Flight safety won\'t approve a passenger on this design');
  stn='Recovery';if(S.parts.some(p=>p.on&&p.d.kind==='chute'))ok(recoveryRule());   // (flow, Q488; PLAYTEST #123) what comes back under a chute: where it's recovered
  stn='Flight';for(const[k,x]of launchWarnings(stackDef))(k==='ok'?ok:warn)(x);   // Δv for the flight's aim, a parachute for whoever rides (vehicle, Q48)
  stn='Crew';if(requalHolds()&&PROG.done.maxqabort&&S.parts.some(p=>p.on&&p.d.crew))warn(`${PROG.requal.rule==='open'?'An inquiry grounds crews':'Crews stand down'}: the capsule flies dummies. To requalify, ${requalWhat(PROG.requal)}`,{t:'Requalification after a loss',d:`${(PROG.requal.names||[]).join(' and ')||'The crew'} ${PROG.requal.why} on ${PROG.requal.design}. Until a real flight shows the cause fixed, capsules carry dummies; this flight can be that one.`,fix:['fix what killed them (the Debrief of that flight says how)','fly this capsule as far, and bring it home']});   // (Q183)
  {const q=PROG.requal,cr=PROG.done.maxqabort&&S.parts.some(p=>p.on&&p.d.crew);   // (Q624) a company flies people unrequalified, and pays for it; an open government's one ordered flight
    if(q&&cr&&q.rule==='company'&&q.skip)warn(`Insurance: ${fmtM(REQ.ins)} more for a crew, no qualification flight since the loss`,{t:'Crews fly unrequalified',d:`Nobody grounds a company: crews fly on, and insurers charge for it until a capsule flies the lost flight's distance with dummies. A second loss brings the families' lawsuits.`,fix:'the Program\'s Astronauts: Requalify (the next crew capsule flies dummies)'});
    if(q&&cr&&q.once)warn('The government\'s flight: a crew goes up before the inquiry reports',{t:'Ordered before the inquiry',d:'Home, it is a triumph; lost, a catastrophe. After it the inquiry goes on.'})}
  stn='Inbox';const nd=(PROG.decisions||[]).length;if(nd)warn(`${nd} decision${nd>1?'s':''} waiting in the Program's Inbox`,{t:'Decisions waiting',d:'They expire if nobody answers, and some change what this flight is worth.',fix:'answer them in the Program\'s Inbox (P) first.'});
  return out}
// (flow, Q477; mockups/kit/flight.html "Rollout", ELEMENTS.md § 6.2) the same panel as the flight: the poll is a column of
// lamps, GO (green), HOLD (amber), NO-GO (red, white-framed), each with its station engraved beside it and its reason lit
// on glass (hover a HOLD or NO-GO for what it means and the fix); LAUNCH is the one primary command, in the power's
// colour (D50), dark while any lamp is NO-GO (it still says why when pressed: editor.js's own checks)
const ROLL_WORD={ok:['go','Go'],warn:['amber','Hold'],bad:['red','No-go']};
function powerInk(){const P=typeof POWERS!=='undefined'&&POWERS[HOME],h=P?P.hue:215;return h<70||h>320?`hsl(${h},30%,30%)`:`hsl(${h},58%,41%)`}   // near red or amber: darker and greyer, so LAUNCH never reads as an alarm (ELEMENTS § 4)
function renderRollout(){const el=$('rollBody');if(!el||BLD.isEmpty(stackDef))return;
  const t=curSite(),c=vesselCost(S.parts),fee=siteAccessOf(t).fee||0,ops=opsOf(c.cost),
    days=(TEST.fast?0:stackDays(c.cost,S))+studyWait(S)+padWait(),   // as missionTick reckons it at liftoff
    ck=rollChecks(),nx=nextStep(),lab=x=>`<span class="lab">${x}</span>`,g=(v,u,w)=>`<span class="glass r${w?' w':''}">${v}${u?`<span class="u">${u}</span>`:''}</span>`;
  $('rollDesign').textContent=designName(stackDef);
  // a check's closing parenthesis (where a number comes from) folds into an ⓘ tooltip, so each check stays a line or two (Q151)
  const fold=x=>{const i=x.indexOf(' (');return i>0&&x.endsWith(')')?`${x.slice(0,i)} <i class="ri" title="${x.slice(i+2,-1).replace(/"/g,'&quot;')}">ⓘ</i>`:x};
  let prev='';$('rollChecks').innerHTML=ck.map(([k,x,W,st])=>{const[cl,w]=ROLL_WORD[k],first=st!==prev;prev=st;
    return`<span class="lamp ${cl}">${w}</span>${first?lab(st):'<span></span>'}<span class="glass rc ${k}">${W&&typeof whyMark==='function'?whyMark(k,fold(x),W,'span'):fold(x)}</span>`}).join('');   // (Q391) a check with W explains itself on hover
  const after=PROG.funds-c.cost-ops-fee;
  $('rollBooks').innerHTML=`<div class="kv4">${lab('Hardware')}${g(fmtM(c.cost))}${lab('Operations')}${g(fmtM(ops))}${fee?`${lab('Site fee')}${g(fmtM(fee))}`:''}${lab('Funds after')}${g(`${after<0?'−':''}${fmtM(Math.abs(after))}`)}${lab('Today')}${g(fmtDate(PROG.day||0))}${lab('Ready in')}${g(days.toFixed(1),'days')}${lab('Back intact')}${g(fmtM(c.dry*REFURB))}</div>`;
  $('rollPlay').innerHTML=(nx?`<div class="kv">${lab('Next')}<span class="glass">${nx.title} <span class="lb">· ${nx.why}</span></span></div>`:'')+
    `<div class="kv" style="margin-top:5px">${lab('Flies for')}<span class="glass" style="white-space:normal">${(PROG.active||[]).map(x=>`${cTitle(x)} <span class="lb">pays</span> ${fmtM(x.p.pay)} <span class="lb">· ${Math.max(0,x.deadline-(PROG.day||0)).toFixed(0)} days left</span>`).join('<br>')||'<span class="lb">no contract accepted</span>'}</span></div>`;
  const blocked=ck.some(x=>x[0]==='bad'),L=$('launch');L.classList.toggle('dark',blocked);L.style.opacity='';L.title=blocked?'a NO-GO lamp above holds the launch':'';
  if(!blocked)L.style.setProperty('--power',powerInk())}
