// app/editor.js — the editor UI. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ============================================================ editor UI
const $=id=>document.getElementById(id);
// the construction screen lives in builder.js (BLD)
function renderEditor(){BLD.init();editorChanged();renderSites()}
function renderProgram(){const el=$('program');if(!el)return;let html='';
  // (Q576) the missions by chapter (CHAPTERS, sim/program.js): its question, its finish and what it grants where the epoch
  // heading was; a chapter with nothing open or done, beyond the first one with work left, is a count (Q286, UI.md § 3)
  const MN=id=>(MISSIONS.find(m=>m.id===id)||{}).name||id,live=C=>C.missions.some(id=>{const M=MISSIONS.find(m=>m.id===id);return M&&(PROG.done[id]||missionOpen(M))});
  const cNow=CHAPTERS.findIndex(c=>!chapterDone(c));
  CHAPTERS.forEach((C,ci)=>{const Ms=C.missions.map(id=>MISSIONS.find(m=>m.id===id)).filter(Boolean),fin=chapterDone(C);
    html+=`<div class="ep chap${fin?' fin':''}">${fin?'✔ ':''}Chapter ${C.n} · ${C.name}</div>`;
    if(!fin&&!live(C)&&ci>cNow){html+=`<div class="ms lock">🔒 ${Ms.length} mission${Ms.length>1?'s':''}, once chapter ${CHAPTERS[ci-1].n} is under way</div>`;return}
    html+=`<div class="sub chq">${C.question} <span class="dim">Finish: ${MN(C.capstone)} → ${C.grants.join(', ')}</span></div>`;
    for(const M of Ms){const done=PROG.done[M.id],open=missionOpen(M),cap=M.id===C.capstone?' <span class="cap" title="the chapter’s finish">◆</span>':'';
      if(done)html+=`<div class="ms done"><b>✔ ${M.name}</b>${cap}</div>`;
      else if(!open)html+=`<div class="ms lock">🔒 ${M.name}${cap} <span>· after ${M.req.filter(r=>!PROG.done[r]).map(MN).join(', ')}</span></div>`;
      else html+=`<div class="ms"><b>${M.name}</b>${cap} <span class="ok">+${fmtM(M.pay)}</span>${stageNote(M)}${M.prog?` <span class="acc">${M.prog()}</span>`:''}<div class="sub">${M.brief}</div>${(o=>o?`<div class="sub dim">opens: ${o}</div>`:'')(opensLine(opensNames([M.id]),true))}</div>`}});   // (Q570) what it opens
  const bands=BANDS.map(k=>PROG.atm[k]?'■':'□').join(''),ks=Object.keys(PARTS).filter(k=>!PARTS[k].radialOnly),full=ks.filter(k=>certOf(k)>=.999).length,tested=ks.filter(k=>certOf(k)>CERT0+.005).length;
  html=`<div class="ep">${fmtDate(PROG.day)} · Funds <b class="acc" style="font-size:13px">${fmtM(PROG.funds)}</b>${PROG.bailouts?` <span class="dim">· ${PROG.bailouts} top-up${PROG.bailouts>1?'s':''}</span>`:''}</div>`+html;
  const pc=p=>`hsl(${p.hue},70%,68%)`,H=POWERS[HOME];
  const F=flav(HOME),pris=Object.entries(F.pri).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(', ');
  html+=`<div class="ep">The world</div><div class="sub">Home: ${typeof flagSVG==='function'?flagSVG(H,24):''}<b style="color:${pc(H)}">${H.name}</b> · opinion of us ${opOf(HOME).toFixed(0)}<br>`+
    `<span class="dim">${F.name}: answers to ${F.open>=.6?'the public (elections)':F.open>=.4?'a mix of public and leadership':'the leadership'} · money: ${{tax:'taxes',commodity:'commodity revenue',patronage:'patronage',military:'the military budget'}[F.money]}${F.grow?', growing':''} · wants ${pris} · nationalism ${natWord(natOf(HOME))}</span>`+
    `<br><span class="dim">Industry: makes ${TIER_NAME.filter((_,t)=>indOf(HOME)>=IND_TH[t]).join(', ')}${[0,1,2].some(t=>indOf(HOME)<IND_TH[t])?`; imports ${[0,1,2].filter(t=>indOf(HOME)<IND_TH[t]).map(t=>{const k={1:'sparrow',2:'condor'}[t],x=sourceOf(k);return `${TIER_NAME[t]} ${x.how==='grey'?'<span class="bad">via intermediaries ×3</span>':`from ${POWERS[x.from].root}`}`}).join(', ')}`:''}</span>`+
    `${PROG.demand?`<br><span class="warn">The leadership expects a spectacular within ${(PROG.demand.by-PROG.day).toFixed(0)} days</span>`:''}${F.open>=.6&&PROG.nextElection!=null?`<br><span class="dim">Next election in ${(PROG.nextElection-PROG.day).toFixed(0)} days</span>`:''}<br>`+
    POWERS.filter(p=>p.i!==HOME).map(p=>{const r=relOf(HOME,p.i);return`${typeof flagSVG==='function'?flagSVG(p,18):''}<span style="color:${pc(p)}">${p.name}</span> <span class="dim">(${ARCH[archOf(p.i)].name.toLowerCase()})</span> · <span class="${r>.2?'ok':r<-.2?'bad':'dim'}">${relWord(r)}</span> · opinion ${opOf(p.i).toFixed(0)}`}).join('<br>')+`</div>`;
  {const used=Object.keys(PROG.kh||{}).sort((a,b)=>khBar(b)-khBar(a)),bar=k=>`<span class="acc">${'▮'.repeat(Math.round(khBar(k)*8))}${'▯'.repeat(8-Math.round(khBar(k)*8))}</span>`,
     prod=k=>{const x=sourceOf(k);return x.how==='line'?`${x.line.lic!=null?'licensed':'own'} line, maturity ${(x.line.m*100).toFixed(0)}%`:x.how==='home'?'home-made':x.how==='grey'?'<span class="bad">grey market</span>':x.how==='giant'?`from ${x.name} (${POWERS[x.from].root})`:`from ${POWERS[x.from].root}`};
   if(used.length)html+=`<div class="ep">${term('kh','Know-how')}</div><div class="sub">${used.slice(0,10).map(k=>`${bar(k)} ${PARTS[k].name} <span class="dim">· ${prod(k)}</span>`).join('<br>')}</div>`}
  {const S2=PROG.stand2,ks=[...new Set([...(S?S.parts.map(p=>p.d.key):[]),...Object.keys(PROG.kh||{})])].filter(k=>PARTS[k]&&partOpen(k).ok);   // (D34) a closed part isn't offered
   html+=`<div class="ep">Test stand</div><div class="sub">`+(!S2?`<button data-stand="build" ${PROG.funds>=STAND_COST?'':'disabled'} title="ground tests: know-how and certification without flying">Build a test stand ${fmtM(STAND_COST)}, ${STAND_DAYS} d</button>`:
     PROG.day<S2.ready?`Under construction, ready in ${(S2.ready-PROG.day).toFixed(0)} days`:S2.job?`Testing the ${PARTS[S2.job.k].name} (${S2.job.mode==='destroy'?'to destruction':'qualification'}), ${(S2.job.end-PROG.day).toFixed(0)} days left`:
     ks.slice(0,8).map(k=>{const q=testQuote(k,'qual'),r=testQuote(k,'destroy');return`${PARTS[k].name} <button data-test="${k}:qual" ${PROG.funds>=q.cost?'':'disabled'}>Qualify ${fmtM(q.cost)}, ${q.days} d</button> <button data-test="${k}:destroy" ${PROG.funds>=r.cost&&certOf(k)<1?'':'disabled'}>To destruction ${fmtM(r.cost)}, ${r.days} d</button>`}).join('<br>'))+`</div>`}
  html+=facilitiesHTML();   // economy: self-contained section (UI session: move freely)
  html+=computeHTML();   // economy: self-contained section (UI session: move freely)
  html+=timelineHTML();   // economy: self-contained section (UI session: move freely)
  {const J=PROG.devJob,ks=[...new Set([...(S?S.parts.map(p=>p.d.key):[]),...Object.keys(PROG.kh||{})])].filter(k=>PARTS[k]&&(()=>{const x=sourceOf(k);return x.how==='home'||(x.how==='line'&&x.line.lic==null)})());
   if(J||ks.length)html+=`<div class="ep">Development</div><div class="sub">`+(J?`Design bureau: ${DEV_GOALS[J.g].toLowerCase()} ${PARTS[J.k].name}, ${(J.end-PROG.day).toFixed(0)} days left`:
     ks.slice(0,8).map(k=>`${PARTS[k].name}${Object.keys(PROG.dev?.[k]||{}).length?` <span class="dim">(${Object.entries(PROG.dev[k]).map(([g,v])=>`${DEV_GOALS[g].toLowerCase()} ×${v}`).join(', ')})</span>`:''}<br>`+
       Object.keys(DEV_GOALS).map(g=>{const q=devQuote(k,g);return`<button data-dev="${k}:${g}" ${q.ok&&PROG.funds>=q.cost?'':'disabled'} title="${q.why}">${DEV_GOALS[g]} ${fmtM(q.cost)}, ${q.days} d</button>`}).join(' ')+
       (devQuote(k,'cheap').why&&devQuote(k,'rel').why?`<br><span class="dim">${devQuote(k,'rel').why}</span>`:'')).join('<br>'))+`</div>`}
  {const L=PROG.lines||{},mine=Object.keys(L).filter(k=>L[k].power===HOME),cand=S?[...new Set(S.parts.map(p=>p.d.key))].filter(k=>{const x=sourceOf(k);return(x.how==='import'||x.how==='grey'||x.how==='giant')&&!(L[k]&&L[k].power===HOME)}):[];
   if(mine.length||cand.length){html+=`<div class="ep">Production</div><div class="sub">`+mine.map(k=>{const l=L[k];return PROG.day<l.ready?`${PARTS[k].name}: tooling up, ready in ${(l.ready-PROG.day).toFixed(0)} days`:`${PARTS[k].name}: ${l.lic!=null?`licensed from ${POWERS[l.lic].root}`:'own line'} · maturity ${(l.m*100).toFixed(0)}% · ${l.units} built · ×${prodLineK(l).toFixed(2)} per unit`}).join('<br>')+
     cand.map(k=>{const q=prodQuote(k),b=(m,o,lbl)=>`<button data-line="${k}:${m}" ${o.ok&&PROG.funds>=o.cost?'':'disabled'} title="${o.why||''}">${lbl} ${fmtM(o.cost)}, ${o.days} d</button>`;
       return `<div style="margin-top:3px">${PARTS[k].name} <span class="dim">(bought abroad)</span><br>${b('own',q.own,'Own line')} ${b('lic',q.lic,q.lic.from!=null?`License from ${POWERS[q.lic.from].root}`:'License')}${!q.own.ok?`<br><span class="dim">${q.own.why}</span>`:''}</div>`}).join('')+`</div>`}}
  html+=`<div class="ep">What we know</div><div class="sub">Atmosphere 0–${(TELLUS.atm/1e3).toFixed(0)} km <span class="acc">${bands}</span> (sampled bands)<br>Parts: ${tested} with flight data, ${full} fully proven, of ${ks.length}<br>Flights ${PROG.flights}${PROG.streak?` · clean-range streak ${PROG.streak}`:''}${selKnowHTML()}</div>
    <button id="progReset" style="margin-top:6px;font-size:10.5px">reset program</button>`;
  el.innerHTML=html.replace(/^(<div class="ep">.*?<\/div>)/,m=>m+ownershipHTML()+contractsHTML()+satsHTML()+crewHTML());$('progReset').onclick=()=>{if(confirm('Forget all missions and everything the program has learned?')){resetProgram();go('title')}};
  if(typeof unlockDesk==='function')unlockDesk()}   // (Q572) missions done between flights: their cards, at the desk
function resetProgram(){programNew();HOOK.save();editorChanged()}   // (also the title screen's New program, Q241 R3; one reset for the game and career.mjs, R1b)
// how much sideways drift it stands at touchdown, legs down (Q264, PLAYTEST #64: a tall stack on its bell tips past ~1 m/s). Q325:
// for what lands (after its drops) on the body it lands on: a landing procedure's body and staging, else Tellus, and Selene
// too for a design with legs (the moon's weaker pull stands it ~0.4× the drift)
// trim (vehicle, Q337; PROBES § 4): the steering spent holding course against an off-centre thrust, the worst stage
function trimHTML(s){const T=trimOf(s);if(!T)return'';const p=Math.round(T.f*100),cl=T.f<0.2?'ok':T.f<0.6?'warn':'bad',cm=(T.miss*100).toFixed(T.miss<0.1?1:0);
  const W={t:`Stage ${T.k}: the thrust misses the centre of mass by ${cm} cm`,d:isFinite(T.f)?`Holding straight against the off-centre push takes ${p}% of its gimbal and wheels.${T.f>1?' Over 100%: it turns while it burns.':''}`:'Nothing on it can steer against the off-centre push: it turns as soon as the engine lights.',
    fix:['balance it: the same part on the other side (radial mounts ×2)','a counterweight opposite the heavy side part','deploy what unfolds after the burn, not before','more steering: an engine that gimbals, or a reaction wheel']};
  return`<div style="margin-top:4px">${term('trim','Trim')} ${whyMark(cl,isFinite(T.f)?p+'%':'no steering',W)} <span class="dim">${T.miss<0.005?'thrust through the centre of mass':`stage ${T.k}: thrust ${cm} cm off the centre of mass`}</span></div>`}
// fit (Q340, PROBES § 8): what stands on a fairing's ring, under its nose, but isn't inside the shell. Only when something pokes out
function fitHTML(s){const out=[];for(const f of s.parts){if(!f.on||f.d.kind!=='fair'||!f.profF)continue;const top=f.y0+f.profF[f.profF.length-1][1];
    for(const q of s.parts)if(q.on&&q!==f&&!q.inFair&&q.y0>=f.y0+f.h-1e-6&&q.y0<top&&Math.hypot(q.pos[0]-f.pos[0],q.pos[2]-f.pos[2])<1.6*f.d.r&&!out.includes(q))out.push(q)}
  if(!out.length)return'';const nm=[...new Set(out.map(q=>q.d.name))],dep=out.some(q=>q.dep||q.open);
  const W={t:`${nm.join(', ')} ${out.length>1?'poke':'pokes'} out of the fairing`,d:'What sticks out of the shell meets the air and the heat of the climb, and can tear off.',
    fix:[dep?'fold it for launch (retract all)':'','a longer fairing (right-click it: length)','a narrower part, or one moved lower inside the shell'].filter(Boolean)};
  return`<div style="margin-top:4px">Fairing ${whyMark('bad',`${out.length} part${out.length>1?'s':''} outside the shell`,W)}</div>`}
function standHTML(s){const g=b=>b.mu/b.R**2,f=v=>v>9.95?'10+':v.toFixed(1),
  to=p=>((p.phases||[]).find(x=>x.k==='transfer')||{}).to,pr=(typeof procsOf==='function'?procsOf(stackDef):[]).find(p=>procLandsOn(p,to(p))),ph=pr&&pr.phases.find(x=>x.k==='land'),B=pr&&BODIES.find(b=>b.name===to(pr))||TELLUS,
  L=landStance(s,g(B),ph?ph.ev:undefined),moon=!pr&&L.legs?landStance(s,g(SELENE)):null,on=L.legs?'its legs':L.on?`its ${L.on}`:'its base',
  what=L.n===L.of?'as built':`after its drops (${L.n} of ${L.of} parts)`,cl=L.legs&&Math.min(L.v,moon?moon.v:9)<1.5?'warn':'';   // a warning for a lander only: every tall rocket tips past ~1 m/s
  const W={t:`Tips over drifting faster than ${f(Math.min(L.v,moon?moon.v:9))} m/s sideways`,d:'A tall lander on a narrow stance tips if it lands drifting; under 1.5 m/s is hard to fly.',
    fix:['wider legs: legs on a wider part, or more of them','a lower stack: drop what it doesn\'t need before landing','kill the sideways drift before touchdown, and come down slower']};
  return`<div style="margin-top:4px">Touchdown ${whyMark(cl,`stands drifting up to ${f(L.v)} m/s`,W)} <span class="dim">sideways on ${B.name}${moon?`, ${f(moon.v)} on ${SELENE.name}`:''}: ${what}, on ${on}</span></div>`}
// the Control block of the assembly readout (control session): kN·m per source against the need; turn times in vacuum
// later stages in the air (Q342): each one that lights while there's air, against what it takes to hold its course there
function airHTML(A){if(!A||!A.length)return'';return A.map(a=>{const ok=a.holds,cl=ok?(a.vane||a.tau<=0.7*a.auth?'ok':'warn'):'bad',k=x=>(x/1000).toFixed(x<9500?1:0);
  if(a.vane)return`<div>Stage ${a.k} in the air ${whyMark(cl,'holds')} <span class="dim">lights at ~${(a.h/1000).toFixed(0)} km, ${(a.q/1000).toFixed(1)} kPa · stable</span></div>`;
  const W={t:`Stage ${a.k} lights in the air, at ~${(a.h/1000).toFixed(0)} km`,d:ok?`It holds, with little to spare: ${airWhy(a).replace(/^h/,'H')}. A gust or a steeper turn takes the rest.`:`${airWhy(a).replace(/^h/,'H')}: it can't, and goes off its path.`,fix:airFix(a)};
  return`<div>Stage ${a.k} in the air ${whyMark(cl,ok?'holds':'flips off its path',W)} <span class="dim">lights at ~${(a.h/1000).toFixed(0)} km, ${(a.q/1000).toFixed(1)} kPa · ${ok?`need ${k(a.tau)} kN·m, has ${k(a.auth)}`:airWhy(a)}${a.cal<0?` · unstable by ${(-a.cal).toFixed(1)} calibers${a.fair?' (the fairing)':''}`:''}</span>${ok?(a.cal<0&&a.q>3000?'<div class="sub">Unstable there: separate pointing prograde. '+(a.lim<30?`Held more than ~${a.lim.toFixed(0)}° off its path it may go over${a.lim<7.5*a.auth/a.tau-0.4?' (its reaction wheels fill)':''}.`:'Ten degrees off, it needs twice the steering.')+'</div>':''):`<div class="sub">${airFix(a)}</div>`}</div>`}).join('')}
function controlHTML(c,stable){if(!c)return'';const k=x=>(x/1000).toFixed(x<9500?1:0),sec=t=>isFinite(t)?`${t.toFixed(1)} s`:'never',
  src=(r,rcs)=>[['wheels',r.wheel],['gimbal',r.gim],['fins',r.fin],['RCS',rcs]].filter(x=>x[1]>0.5).map(([n,x])=>`${n} ${k(x)}`).join(' + ')||'nothing',
  // short of authority, a stable design just turns into the wind; an unstable one goes over
  row=(lbl,r)=>{const have=r.auth+c.rcs,ok=r.tau<=have,cl=ok?(r.tau<=0.7*have?'ok':'warn'):stable?'warn':'bad';
    const W={t:`${lbl.replace(/^./,c=>c.toUpperCase())} at max-q: needs ${k(r.tau)} kN·m, has ${k(have)}`,d:ok?'It holds 5° off the airflow at max-q, with under 30% to spare.':stable?'It can\'t hold 5° off the airflow there, but it\'s stable: it flies on into the wind until the air thins.':'It can\'t hold 5° off the airflow there, and it\'s unstable: once it slips, the air turns it over.',
      fix:['fins at the tail: a stable rocket lets the air do the holding','more steering: steerable fins, an engine that gimbals, reaction wheels','a gentler turn through max-q']};
    return`<div>${lbl} ${whyMark(cl,ok?'holds':stable?'weathervanes':'flips',W)} <span class="dim">need ${k(r.tau)} kN·m · ${src(r,c.rcs)}</span></div>`};
  const A=AV[avNow()],nx=AV[avNow()+1];
  return`<h2>Control</h2><div>SAS <b>${A.name}</b> <span class="dim">${A.modes?A.modes.length===1?'attitude hold only':'hold and the velocity-vector modes':'every mode'}${nx?` · ${nx.name.toLowerCase()} with ${COMP_ERAS[nx.era].name.toLowerCase()}`:''}</span></div>
    <div class="dim">Holding 5° off the airflow at ${term('maxq','max-q')} (25 kPa, M1.2):</div>
    ${row('burning',c.burn)}${row('coasting',c.coast)}
    <div>Roll <span class="dim">${src(c.roll,c.rcs)}${src(c.roll,c.rcs)==='nothing'?'':' kN·m'}</span></div>
    <div>90° turn in vacuum <b>${sec(c.turn.wheels)}</b> <span class="dim">wheels${c.rcs?' + RCS':''}</span> · <b>${sec(c.turn.burn)}</b> <span class="dim">first stage lit</span></div>
    ${c.spin&&c.spin.length?`<div>Spin motors <b>${c.spin.map(r=>r.toFixed(0)).join(', ')} rpm</b> <span class="dim">when their stage lights${c.spin.some(r=>r<60)?' · under 60 rpm the axis wanders':''}</span></div>`:''}`}
const certFrac=p=>p&&p.sk1?p.anaFrac/Math.min(certOf(p.sk1),certOf(p.sk2)):null;   // the builder only ever shows loads vs certified ratings
// the power budget (vehicle session, Q34a): only for a design with something that draws or makes power. The steady state in
// the orbit the flight is aimed at (an accepted satellite contract's altitude, else low Tellus orbit; Q131), the sun in its
// plane (the longest shadow): the panels' and RTGs' average against the load, and the battery against one pass through the shadow
const powerAim=()=>{const a=aimGoals(aimOf(stackDef,S)).filter(x=>x.alt).sort((x,y)=>y.alt-x.alt)[0];return a?{r:TELLUS.R+a.alt*1000}:{}};
// the payload bench's Checks (Q416, PROBES § 6.1): payChecks against the rocket it was opened from, if that carries it
function benchHTML(empty){
  const b=BLD.bench(),back=b.back.def,goals=aimOf(back).rows.filter(r=>r.on);
  const row=(kind,title,info='',detail='')=>{
    const [status,mark]=({ok:['Good','✓'],warn:['Warn','!'],bad:['Bad','×']})[kind]||['','·'];
    return '<div class="pbCheck pb'+status+'"><i>'+mark+'</i><div><b>'+tipEsc(title)+'</b>'+tipEsc(info)+detail+'</div></div>'};
  let out=goals.length?'<small>Flight aim</small>'+goals.map(g=>row('',g.title+' · '+fmtM(g.pay),g.conds.join(' · '))).join(''):'';
  out+='<small>Payload checks</small>';
  if(empty)return out+row('','Empty payload','Choose a frame or starter');
  const C=payChecks(stackDef,isV2(back)?back:null,b.id),V=viewsOf(S,viewAtt(stackDef));
  const names={turn:'Steering',power:'Power',link:'Radio',bal:'Balance',cams:'Camera',dv:'Propulsion',fit:'Fairing'};
  const locks=new Set(S.parts.filter(p=>p.on&&!partOpen(p.d.key).ok).map(p=>p.d.key));
  for(const k of locks)out+=row('bad',PARTS[k].name,'Locked · '+partOpen(k).short);
  if(stackDef.park?.length)out+=row('warn','Unattached',stackDef.park.length+' parked');
  for(const r of C.rows){
    let t=r.t,kind=r.cl,fix=r.fix||'',more='';
    if(r.k==='cams'){
      const cameras=V.list.filter(e=>e.need==='ground');
      const lens=cameras.find(e=>e.blocked>0)||cameras.find(e=>e.g===0)||cameras[0];
      if(lens){
        t='Straight down in view · '+Math.round(lens.g*100)+'% of orbit';
        if(lens.blocked)t+=' · '+Math.max(1,Math.round(lens.blocked*100))+'% blocked by '+lens.by[0][0];
        if(!lens.g&&!lens.blocked){kind='warn';fix='Try Camera down in Orbit preview.'}

      }
    }
    if(r.k==='turn')t=kind==='ok'?'Wheel torque · '+(S.torque/1000).toFixed(1)+' kN·m':'No attitude control';
    if(r.k==='link')t=kind==='ok'?t.replace('Talks home: ',''):'No antenna';
    if(r.k==='fit'&&t.startsWith('The fairing fit')){t='Fit pending on rocket';kind=''}
    if(r.k==='bal'){
      t='Mass offset · '+(Math.hypot(S.cm[0],S.cm[2])*100).toFixed(1)+' cm';
      if(kind!=='ok')more='<button data-bal="1">Add balance weight</button>';
    }
    if(r.k==='power'){
      const B=powerBudget(S),pv=viewPower(V),avg=pv?(pv.W+B.rtg):B.avg;
      t=avg.toFixed(1)+' W in · '+B.use.toFixed(1)+' W used';
      if(B.use>0)t+=' · Shadow '+B.needWh.toFixed(1)+' / '+B.battWh.toFixed(1)+' Wh';
      if(pv)t+=' · Flight at '+(VIEW_ALT/1000)+' km '+powerBudget(S,{r:TELLUS.R+VIEW_ALT,beta:VIEW_BETA}).avg.toFixed(1)+' W';
      if(pv?.shade>0)t+=' · '+Math.max(1,Math.round(pv.shade*100))+'% shaded by '+pv.by;
      if(!B.peak&&!B.rtg&&B.battWh&&B.use)t+=' · '+(B.battWh/B.use).toFixed(1)+' h on battery';
    }
    if(fix)more+='<details><summary>Options</summary>'+tipEsc(fix)+'</details>';
    out+=row(kind,names[r.k]||r.k,t,more)
  }
  return out}
function powerLine(s){if(!s.parts.some(p=>p.d.W||p.d.Wg||p.d.kind==='solar'||p.d.kind==='batt'))return'';const B=powerBudget(s,powerAim()),f=x=>x.toFixed(0);
  const okA=B.avg>=B.use,okB=B.battWh>=B.needWh,c=x=>x?'ok':'bad';
  const WA={t:`The panels can't keep up: +${f(B.avg)} W against −${f(B.use)} W`,d:'Over a whole orbit it makes less than it uses: the battery drains until the craft goes quiet.',fix:['more solar panels, or a solar wing','an RTG, which works day and night','fewer parts drawing power']},
    WB={t:`The battery can't last the night: ${f(B.needWh)} Wh needed, ${f(B.battWh)} Wh aboard`,d:`Behind the planet the panels make nothing for ${f(B.tE/60)} minutes: the battery carries the load.`,fix:['a bigger battery, or a second one','an RTG, which keeps working in the dark','fewer parts drawing power']};
  return`<div style="margin-top:6px">Power ${whyMark(c(okA),`+${f(B.avg)} W`,WA)} / −${f(B.use)} W <span class="dim">(${B.alt>(TELLUS.atm+10000)/1000+1?`${f(B.alt)} km orbit`:'low orbit'} average, the sun in its plane)</span> · shadow ${f(B.tE/60)} min needs ${whyMark(c(okB),`${f(B.needWh)} Wh`,WB)} <span class="dim">(battery ${f(B.battWh)} Wh)</span>${satPowLine(B)}</div>`}
// (Q212) the same, as a satellite left here between flights (v1.108): how long the battery lasts, then what it can still do
function satPowLine(B){const F=satPowFuture(B),pc=Math.round(F.duty*100);if(F.days===Infinity&&F.duty>=1)return'';
  const then=F.duty<=0?'then it goes quiet (no cells)':`then it works in sunlight only, ${pc} % of the time`;
  return`<div class="warn">As a satellite here: ${F.days===Infinity?`its battery runs out in every shadow, so it works ${pc} % of the time`:`its battery lasts ${daysS(F.days)}, ${then}`}</div>`}
// a satellite's lifetime (vehicle session, Q141): for a design carrying an antenna, a camera or instruments, at the orbit the
// flight is aimed at (else low Tellus orbit): what holding it costs a day, how long the Δv left pays for it, then what happens
function lifeLine(s){if(!s.parts.some(p=>['ant','cam','sci'].includes(p.d.kind)))return'';const a=aimGoals(aimOf(stackDef,s)).filter(x=>x.alt).sort((x,y)=>y.alt-x.alt)[0],
    alt=a?a.alt:Math.round((TELLUS.atm+10000)/1000),L=satLife(stackDef,alt),fall=L.fall<Infinity?`the air brings it down in ${daysS(L.fall)}`:null;
  let t;if(!(L.rate>0))t=fall?`nothing worth burning against but the air: it comes down in ${daysS(L.fall)}`:'holds its orbit for good';
  else if(!(L.spare>0))t=`holding it costs ${L.rate.toFixed(2)} m/s a day and it has none to spare: ${fall||'it drifts off its slot (its service pauses)'}`;
  else if(L.tv!=null)t=`holding it costs ${L.rate.toFixed(2)} m/s a day, and its tilt a trim; ~${Math.round(L.spare)} m/s left there keeps it on the capital's screens ${daysS(L.tv)}, then its tanks are dry`;   // Q520
  else t=`holding it costs ${L.rate.toFixed(2)} m/s a day; ~${Math.round(L.spare)} m/s left there holds it ${L.days>=20*YEAR_D?'past 20 years':daysS(L.days)}, then ${fall||'it drifts off its slot (its service pauses)'}`;
  const c=(L.tv??L.days)<YEAR_D&&L.rate>0||!(L.rate>0)&&fall&&L.fall<YEAR_D?'warn':'dim';
  const W={t:`Short-lived at ${alt} km: under a year`,d:'Its service ends when it comes down or drifts off its slot; a longer contract counts it lost.',fix:['a higher orbit: the air thins fast with height','more propellant left once it\'s there: a bigger last stage or a lighter payload']};
  return`<div style="margin-top:4px">Lifetime at ${alt} km ${c==='warn'?whyMark('warn',t,W,'span'):`<span class="${c}">${t}</span>`}</div>`}
// the Δv budget to orbit (vehicle session, Q475; PLAYTEST #119): what the flight it's aimed at needs flown well and with a
// pilot's margin (orbitNeed), against the stages' Δv in the air. Aimed nowhere it reads low orbit, and dim when it can't get
// there (a sounding rocket isn't short of anything)
function orbitLine(){const O=orbitNeed(stackDef,aimGoals(aimOf(stackDef,S))),f=x=>Math.round(x).toLocaleString('en-US'),to=O.goal?O.goal.name:'low orbit',
    c=O.air>=O.hand?'ok':O.vac>=O.need?'warn':O.goal?'bad':'dim',has=`${f(O.air)} m/s in the air`;
  const W=c==='warn'?{t:`Enough for ${to} flown well, not by hand`,d:`A perfect ascent takes ~${f(O.need)} m/s; flown by hand, ~${f(O.margin)} more.`,fix:['a bigger tank on the upper stage','a lighter payload','fly the ◇ on the navball: it is the well-flown turn']}
    :c==='bad'?{t:`Short of ${to}: ${has} against ~${f(O.need)}`,d:'Even flown perfectly it falls back before it reaches orbital speed.',fix:['more propellant, or another stage','boosters on the side','a lighter payload']}:null;
  return`<div style="margin-top:4px">To ${to} ~${f(O.need)} m/s flown well, ~${f(O.hand)} by hand · ${W?whyMark(c,has,W,'span'):`<span class="${c}">${has}</span>`}</div>`}
// "This flight is for" (flow, QUEUE Q549; plan slice 3): one row per accepted contract and the next mission, ticked
// into stackDef.aim (aimOf, sim/next.js): the title and pay, what the design must carry (✓ / ✗), what the flight must do.
// The Δv line, the power and lifetime lines and the Rollout's checks answer for what is ticked
function aimHTML(){const a=aimOf(stackDef,S),offers=(PROG.offers||[]).length;
  if(!a.rows.length)return`<div class="dim">nothing accepted: ${offers?`${offers} offer${offers>1?'s':''} on the Program's contract board`:'take a contract on the Program screen'}</div>`;
  const chip=n=>`<span class="${n.ok?'ok':'bad'}">${n.t.replace(/^an? /,'')} ${n.ok?'✓':'✗'}</span>`;
  return a.rows.map(r=>`<label class="aimRow" style="display:block;margin:3px 0;cursor:pointer"><input type="checkbox" data-aim="${r.key}"${r.on?' checked':''} style="vertical-align:-2px;margin:0 5px 0 0">`+
    `<b>${r.title}</b> <span class="dim">${r.k==='mission'?'mission':'contract'} · ${fmtM(r.pay)}</span>`+
    `<div class="sub" style="margin-left:19px">${[...r.needs.map(chip),...r.conds.slice(0,2).map(t=>`<span class="dim">${t}</span>`),r.home?'<span class="dim">judged at home</span>':''].filter(Boolean).join(' · ')}`+
    `${r.on&&r.clash?`<div class="warn">needs a different orbit from ${r.clash.by}: another flight</div>`:''}</div></label>`).join('')+
    (a.dropped?`<div class="dim">${a.dropped} ticked job${a.dropped>1?'s':''} done or expired since</div>`:'')+
    (offers?`<div class="dim">${offers} more offer${offers>1?'s':''} on the Program's contract board</div>`:'')}
// Q237: tabs and the launch poll are presentation only. Rollout owns the checks.
const ED_TABS=['Checks','Stages','Part'];
let edPlan=null,edTab='Checks',edSelected=null;
function edShowTab(name,focus=false){
  const pane=$('edPane'),bench=!!BLD.bench();
  if(name!=='Stages')BLD.clearStage();
  edTab=name;pane.dataset.tab=name;pane.classList.toggle('bench',bench);$('editor').classList.toggle('bench',bench);
  for(const key of ED_TABS){
    const t=$('tab'+key),on=key===name;
    t.ariaSelected=String(on);t.tabIndex=on?0:-1;
    $('ed'+key).classList.toggle('hidden',bench?key==='Stages':!on)}
  if(focus)$('tab'+name).focus()}
for(const name of ED_TABS){
  const t=$('tab'+name);
  t.onclick=()=>edShowTab(name);
  t.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const i=ED_TABS.indexOf(name),n=ED_TABS.length;
    edShowTab(ED_TABS[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:-1)+n)%n],true)}}
// A right-click also changes the selection without reassembling the craft.
function edSelection(n){
  if(n!==edSelected&&!BLD.bench()){
    $('edPart').scrollTop=0;
    if(n)edShowTab('Part',ED_TABS.some(key=>document.activeElement===$('tab'+key)))}
  $('edHandling').classList.toggle('hidden',!!n);
  edSelected=n}
function edPoll(checks){
  const bad=checks.filter(c=>c[0]==='bad'),warn=checks.filter(c=>c[0]==='warn');
  const groups=bad.some(c=>c[3]==='Parts')?closedParts([...new Set(S.parts.map(p=>p.d.key))]).flatMap(c=>c.groups):[];
  const locked=groups.map(g=>({name:partOpen(g.keys[0]).short,parts:g.keys.map(k=>PARTS[k].name)}));
  const label=bad.length?'NO-GO':'GO';
  const line=([v,t,W,station])=>{
    // A long repair suggestion is already in the why-card and the expanded row.
    if(station==='Joints'&&typeof W?.fix==='string'&&t.endsWith(W.fix))t=t.slice(0,-W.fix.length).trimEnd();
    const info=station==='Parts'&&locked.length
      ?'Locked · '+locked.map(g=>`${tipEsc(g.name)} ×${g.parts.length}`).join(' · '):t;
    return `<div class="edIssue ${v}">${v==='bad'?'■':'▲'} ${W?whyMark(v,info,W,'span'):info}</div>`};
  $('edPoll').innerHTML=`<div class="edVerdict"><b class="${bad.length?'bad':'ok'}">${label}</b>
    <span>${bad.length} to fix · ${warn.length} to watch</span></div>`+bad.map(line).join('')+(warn.length?line(warn[0]):'');
  return locked}

// Q661: no burn on a command-only press. A drop can start the next burn with no new ignition.
function edBurn(i){
  const step=edPlan?.steps[i];if(!step)return'';
  const burn=edPlan.stages.find(s=>s.eventIndex===i);
  if(!burn)return '<div class="edBurn dim">No planned burn</div>';
  const count=burn.engines.length,continuing=burn.engines.filter(p=>!step.ignite.includes(p)).length;
  return `<details class="edBurn"><summary>Δv ${burn.dvV.toFixed(0)} m/s · Sea-level TWR ${burn.twrSeaLevel.toFixed(2)}</summary>
    <div>${count} engine${count===1?'':'s'}${continuing?' · '+continuing+' continuing':''} · ${burn.burn.toFixed(0)} s</div>
    <div>Δv in vacuum / sea level<br>${burn.dvV.toFixed(0)} / ${burn.dvA.toFixed(0)} m/s</div>
    <div>Mass ${burn.m0.toFixed(2)} → ${burn.mf.toFixed(2)} t</div></details>`}
// Keep just the first caution in the pinned poll. The matching sections carry the full reasons.
function edChecksHTML(checks,locked,c){
  const{stages,mass}=edPlan,total=stages.reduce((sum,s)=>sum+s.dvV,0);
  const row=(id,title,value,stations,details)=>{
    const list=checks.filter(c=>stations.includes(c[3]));
    const level=list.some(x=>x[0]==='bad')?'bad':list.some(x=>x[0]==='warn')?'warn':'';
    const reasons=list.map(([v,t,W,station])=>{
      if(station==='Parts'&&locked.length)return locked.map(g=>`<div class="edWhy bad"><b>${tipEsc(g.name)}</b><br>${g.parts.map(tipEsc).join(', ')}</div>`).join('');
      return `<div class="edWhy ${v}">${W?whyMark(v,t,W,'span'):t}</div>`}).join('');
    return `<details name="edReading" id="check-${id}"><summary>${title}<em class="${level}">${level==='bad'?'No-go':level?'Watch':''}</em>
      <small>${value}</small></summary>${reasons}${details}</details>`};
  const a=S.ana,cal=r=>(r.ycm-r.ycp)/(2*S.radius),cc=v=>v<0?'bad':v<0.5?'warn':'ok',lc=f=>f>1?'bad':f>.7?'warn':'ok';
  const stW=(v,when)=>({t:v<0?`Unstable ${when}: ${(-v).toFixed(2)} calibers the wrong way`:`Barely stable ${when}: ${v.toFixed(2)} calibers`,
      d:v<0?'The air pushes ahead of the balance point: it wants to fly tail-first, and only steering holds it.':'It flies nose-first, but a gust or a turn can tip it past recovery.',
      fix:['fins at the bottom, or bigger ones (right-click a fin)','heavier parts higher up the stack, light ones lower','keep an engine burning through the thick air']}),
    stM=(v,when)=>whyMark(cc(v),v.toFixed(2),stW(v,when));
  const jn=w=>w.p?`${w.kind} · ${w.p.d.name} / ${w.p.parent.d.name}`:'';
  const jW=(w,when,own)=>({t:`${w.p?`The joint ${w.p.d.name} / ${w.p.parent.d.name}`:'A joint'} at ${(w.frac*100).toFixed(0)}% of its rating ${when}`,
    d:w.frac>1?'Past its certified rating: it may hold; the further past, the likelier it breaks.':'Near its certified rating: a turn or a gust on the way up adds to it.',fix:jointFix(w,own)});
  const stability=`
    <div>${term('stab','Stability')} <span class="dim">in calibers</span><br>
    full ${stM(cal(a.ful),'full on the pad')} · stage-1 dry ${stM(cal(a.emp),'with stage 1 burned out')} · M1.6 ${stM(cal(a.sup),'at M1.6, past the speed of sound')}</div>
    ${trimHTML(S)}${airHTML(a.air)}
    ${Math.min(cal(a.ful),cal(a.emp),cal(a.sup))<0?'<div class="sub">Unstable: it flips unless something steers it.</div>':''}`;
  const joints=`
    <div style="margin-top:4px">Liftoff ${whyMark(lc(a.lift.cert.frac),`${(a.lift.cert.frac*100).toFixed(0)}%`,jW(a.lift.cert,'at liftoff',false))} <span class="dim">${jn(a.lift.cert)}</span></div>
    <div>${term('maxq','Max-q')} ${(a.mq.q/1000).toFixed(0)} kPa · M${a.mq.M.toFixed(1)} · 5° ${whyMark(lc(a.mq.cert.frac),`${(a.mq.cert.frac*100).toFixed(0)}%`,jW(a.mq.cert,'at max-q, 5° off the airflow',a.mq.own))} <span class="dim">${a.mq.own?'its own peak · ':''}${jn(a.mq.cert)}</span>${a.mq.cert.frac>0.7?`<div class="sub">${a.mq.cert.frac>1?jointFix(a.mq.cert,a.mq.own):'Near its rating (a turn or a gust adds to it): '+jointFix(a.mq.cert,a.mq.own).replace(/^./,c=>c.toLowerCase())}</div>`:''}
</div>`;
  let steering='';
  if(!S.parts.some(p=>p.d.torque))steering+=S.ana&&S.ana.ctl.steer?whyMark('warn','No reaction wheels: no steering on a coast.',{t:'Nothing turns it on a coast in space',d:'Engines steer only while burning, fins only in air: on a coast it can\'t point for the next burn.',fix:['a reaction wheel','RCS thrusters and a gas bottle']},'div'):whyMark('warn','No steering at all.',{t:'It can\'t steer at all',d:'It flies wherever the air and the thrust send it: no turn toward orbit, no pointing for a burn.',fix:['an engine that gimbals','a reaction wheel','steerable fins for the climb','RCS thrusters and a gas bottle']},'div');
  $('edHandling').innerHTML=`<h2>Whole craft</h2>${mass.toFixed(2)} t · ${S.parts.length} parts
    ${controlHTML(a.ctl,Math.min(cal(a.ful),cal(a.sup))>0)}${standHTML(S)}`;
  const fee=siteAccessOf(curSite()).fee||0;
  const budget=`<div>Hardware ${fmtM(c.cost)} + ops ${fmtM(opsOf(c.cost))}${fee?' + site '+fmtM(fee):''}</div>
    <div class="dim">${fmtM(c.dry*REFURB)} back if it all lands intact</div>
    <div class="dim">${prepDays(c.cost).toFixed(1)} days to stack</div>`+
    studyLine(S)+importsLine(S.parts)+knowhowLine(S.parts);
  const lockedCount=locked.reduce((n,g)=>n+g.parts.length,0),power=powerLine(S),life=lifeLine(S),fit=fitHTML(S);
  const payload=power||life||fit,first=stages[0],m=Math.min(cal(a.ful),cal(a.sup));
  const joint=Math.max(a.lift.cert.frac,a.mq.cert.frac);
  const target=aimOf(stackDef,S).rows.filter(x=>x.on);
  $('edGoal').textContent=target.length?target[0].title+(target.length>1?' +'+(target.length-1):''):'Choose flight aim';
  $('edTotals').textContent=`Total Δv in vacuum · ${total.toFixed(0)} m/s`;
  return row('reach','Flight target',`Δv in vacuum · ${total.toFixed(0)} m/s`,['Flight'],orbitLine()+'<div class="sub">'+logHintHTML()+'</div>')+
    row('pad','Liftoff',first?'Sea-level TWR · '+first.twrSeaLevel.toFixed(2):'No planned burn',
      ['Liftoff','Site','Weather','Downrange'],`Launch mass · ${mass.toFixed(2)} t`)+
    row('loads','Structure',`Peak joint load · ${(100*joint).toFixed(0)}% of rating`,['Joints'],joints)+
    row('air','Stability',`Margin · ${m.toFixed(2)} calibers`,['Air'],stability+steering)+
    (payload||checks.some(x=>['Recovery','Crew','Safety'].includes(x[3]))?
      row('payload','Payload & recovery',power?`Power use · ${powerBudget(S,powerAim()).use.toFixed(0)} W`:
        S.parts.some(p=>p.d.kind==='chute')?'Parachute fitted':'No parachute fitted',['Safety','Recovery','Crew'],power+life+fit):'')+
    row('budget','Budget & time',`Hardware · ${fmtM(c.cost)}`+(lockedCount?` · ${lockedCount} locked`:''),
      ['Budget','Parts','Inbox'],budget)}

function editorChanged(){
  const empty=BLD.isEmpty(stackDef),bench=BLD.bench();
  $('editor').classList.toggle('assemblyDesign',!bench);
  if(!bench&&isV2(stackDef))paySync(stackDef);   // blocks follow their payload's bench copy (Q416)
  if(!empty){resetShip();S.ana=bench?null:analyze(S)}
  edPlan=bench||empty?null:stageStats(stackDef);
  BLD.panel();edShowTab(edTab);
  $('edAim').classList.toggle('hidden',!!bench||empty);
  {const r=$('bRoll');if(r){r.disabled=!!bench||empty;r.style.opacity=r.disabled?.45:'';r.textContent=bench?'ON THE PAYLOAD BENCH':'Review rollout →';r.title=bench?'on the payload bench: Done goes back to the rocket':'build it for real: the launch site, the checks, then LAUNCH'}}
  if(!bench&&!empty){
    const aim=document.activeElement?.dataset?.aim;
    $('aimBox').innerHTML=aimHTML();
    if(aim)Array.from($('aimBox').querySelectorAll('input')).find(b=>b.dataset.aim===aim)?.focus()}
  if(bench||empty){
    $('edPoll').innerHTML=$('edHandling').innerHTML=$('edAction').innerHTML=$('edTotals').textContent='';
    $('edGoal').textContent='Flight aim';
    $('stats').innerHTML=bench?benchHTML(empty):'<h2>Start a design</h2>Pick a part and click the table to place it. Open Designs to load a rocket.';
    if(bench){BLD.frameCam();renderProgram()}return}
  BLD.frameCam();
  const cost=vesselCost(S.parts),ok=cost.cost<=PROG.funds+1e-9;
  {const t=ok?'Launch<span class="kbd">L</span>':'Over budget';if($('launch').innerHTML!==t)$('launch').innerHTML=t}$('launch').style.opacity=ok?1:.55;
  const checks=rollChecks();
  for(const c of checks)if(c[3]==='Liftoff')c[1]=c[1].replace('TWR','Sea-level TWR');
  const locked=edPoll(checks),open=$('stats').querySelector('details[open]')?.id;
  $('stats').innerHTML=edChecksHTML(checks,locked,cost);
  if(open&&$(open))$(open).open=true;
  renderProgram();if(atRoll)renderRollout()}
$('aimBox').addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.aim;if(!k)return;aimToggle(stackDef,k,e.target.checked);editorChanged()});   // Q549
$('stats').addEventListener('click',e=>{if(e.target.dataset&&e.target.dataset.bal){BLD.addBalance();return}if(e.target.dataset&&e.target.dataset.study){if(!orderStudy(S))HOOK.msg('Not possible right now');editorChanged()}});   // economy: trajectory studies
$('launch').onclick=()=>{if(BLD.isEmpty(stackDef))return;BLD.drop();{const fee=siteAccessOf(curSite()).fee||0;if(vesselCost(S.parts).cost+fee>PROG.funds+1e-9){HOOK.msg(`Over budget: this design costs ${fmtM(vesselCost(S.parts).cost)}${fee?` plus ${fmtM(fee)} for the site`:''}, the program has ${fmtM(PROG.funds)}`);return}}
  {const t=curSite(),a=siteAccessOf(t),fz=siteFits(t,S.parts),rv=rvLaunchWhy(S.parts)||partLaunchWhy(S.parts);if(rv){HOOK.msg(rv);return}if(!a.ok){HOOK.msg(a.why);renderSites();return}if(!fz.ok){HOOK.msg(fz.why);renderSites();return}const w=downrangeWarning(t);if(w)HOOK.news(w,'warn')}resetShip();go('flight');cam.dist=Math.max(18,S.len*1.6);cam.pitch=0.12;HOOK.msg('Space to ignite · Z for full throttle')};
// ---- the launch-site picker (terrain session): ours first, then abroad (refused until economy's siteAccess allows it).
// Picking a site moves the ship in the construction screen onto that pad.
const fmtLat=l=>`${Math.abs(l).toFixed(1)}°${l>=0?'N':'S'}`;
function renderSites(){const el=$('sitePick');if(!el)return;const cur=curSite(),pn=i=>i==null?'open sea':POWERS[i].root,bad=t=>`<br><span style="color:#ff8a7a">${t}</span>`;
  const opt=t=>`<option value="${t.id}"${t===cur?' selected':''}>${siteAccessOf(t).ok?'':'⛔ '}${t.name} · ${fmtLat(t.lat)}</option>`;
  const own=SITES.filter(t=>t.power===HOME),abroad=SITES.filter(t=>t.power!==HOME),dr=cur.downrange,forn=dr.over.filter(i=>i!==cur.power);
  const a=siteAccessOf(cur),fz=S&&S.parts?siteFits(cur,S.parts):{ok:true};
  el.innerHTML=`<select id="siteSel" style="width:100%">${own.length?`<optgroup label="ours">${own.map(opt).join('')}</optgroup>`:''}<optgroup label="abroad">${abroad.map(opt).join('')}</optgroup></select>
    <div class="dim" style="margin:4px 0 8px">${fmtLat(cur.lat)} · ${term('spin','free')} ${cur.rot.toFixed(0)} m/s east · ${term('inc','lowest inclination')} ${cur.minInc.toFixed(1)}° · pad at ${cur.h.toFixed(0)} m<br>
    downrange ${dr.az}°: ${(dr.sea*100).toFixed(0)}% water${forn.length?`, over ${forn.map(pn).join(', ')}`:''} · polar corridor ${cur.polar||'none'}<br>
    ${cur.kind==='sea'?'a floating platform: stages of any size come by ship':cur.coastal?'coastal: stages of any size come by barge':`inland: stages up to ${cur.maxDia} m come by rail`}<br>
    weather today: ${siteWeather(cur,(PROG.day||0)*DAY_S).word}${downrangeWarning(cur)?`<br><span style="color:#ffc46b">${downrangeWarning(cur)}</span>`:''}${forn.filter(i=>i!=null&&i!==HOME).map(i=>{const q=overQuote(i);   // (economy, Q380) overflight rights; flow: restyle freely
      return q.ok?`<br>${pn(i)} minds low overflight: <button data-overbuy="${i}" ${PROG.funds>=q.fee?'':'disabled'}>A year's consent · ${fmtM(q.fee)}</button>`:q.have||/refuses|sanctions/.test(q.why)?`<br><span class="dim">Overflight: ${q.why}</span>`:''}).join('')}${a.ok?(a.fee?`<br>${a.how}: ${fmtM(a.fee)} a launch`:''):bad(a.why)}${fz.ok?'':bad(fz.why)}</div>`;
  $('siteSel').onchange=e=>{PROG.site=e.target.value;HOOK.save();editorChanged();renderSites()};
  for(const b of el.querySelectorAll('[data-overbuy]'))b.onclick=()=>{buyOver(+b.dataset.overbuy);renderSites()};
  // the one-line summary pinned above LAUNCH (PLAYTEST #20): the full picker above scrolls with the panel
  const sl=$('siteLine');if(sl)sl.innerHTML=`${a.ok&&fz.ok?'':'<span style="color:#ff8a7a">⛔</span> '}${cur.name} · ${fmtLat(cur.lat)} · ${siteWeather(cur,(PROG.day||0)*DAY_S).word}${downrangeWarning(cur)?' · <span style="color:#ffc46b">downrange warning</span>':''}`;sl&&(sl.title=a.ok?fz.ok?'':fz.why:a.why)}
$('bEditor').onclick=()=>go('assembly');
$('bRevert').onclick=revertFlight;
$('bMap').onclick=()=>toggleMap();
$('bHelp').onclick=()=>toggleHelp();$('bMenu').onclick=()=>ovToggle('escm');
const SASM_TERM={pro:'pro',retro:'retro',normal:'nrm',anti:'nrm',radout:'rad',radin:'rad'};   // (Q384) hover a mode for what it points at
const SASM=[['stab','Stability'],['pro','Prograde'],['retro','Retrograde'],['node','Maneuver'],['normal','Normal'],['anti','Anti-normal'],['radout','Radial out'],['radin','Radial in'],['tgt','Target'],['antitgt','Anti-target'],['rpro','Relative prograde'],['rretro','Relative retrograde'],['dock','Docking']];
// (Q436) the marks and their names, for Help (H): the buttons show only the mark
const sasLegend=()=>SASM.map(([k,n])=>`<span class="mkl">${sasIcon(k)} ${n}</span>`).join(' ');
// (Q477) keys on the panel: SAS and RCS name their state and light their legend when on (D55), their key beside them
function renderSAS(){const el=$('sas');el.innerHTML='';
  const t=document.createElement('button');t.className='wide'+(S.sas?' on':'');t.innerHTML='SAS<span class="kbd">T</span>';t.setAttribute('aria-pressed',!!S.sas);t.setAttribute('aria-label','SAS');t.onclick=()=>{S.sas=!S.sas;S.hold=null;renderSAS()};el.appendChild(t);
  if(rcsJets(S)){const b=document.createElement('button');b.className='wide'+(S.rcs?' on':'');b.innerHTML='RCS<span class="kbd">V</span>';b.setAttribute('aria-pressed',!!S.rcs);b.setAttribute('aria-label','RCS');b.onclick=()=>{S.rcs=!S.rcs;renderSAS()};el.appendChild(b)}
  const P=pilotOf(S),M0=avOf(S).modes,byP=k=>!!(M0&&!M0.includes(k)&&P&&P.modes.includes(k)),crewed=S.parts.some(p=>p.on&&p.d.crew);   // (Q625) the modes the pilot flies
  t.title=avOf(S).name+(P&&SASM.some(([k])=>byP(k))?`; ${P.a.name} flies the rest by hand`:'');const no=[];
  for(const[k,n]of SASM){if(TGT_M.includes(k)&&S.target==null)continue;const b=document.createElement('button');b.innerHTML=sasIcon(k);b.className='mk';b.setAttribute('aria-label',n);if(SASM_TERM[k])b.dataset.term=SASM_TERM[k];else b.title=n;   // (Q436) the navball's mark; the word on hover
    if(S.sas&&S.sasMode===k)b.classList.add('on');
    if(!sasModeOK(S,k)){const g=avNext(k),pn=crewed&&pilotNeeds(k);no.push(`${n.toLowerCase()} (${g.name}, ${COMP_ERAS[g.era].name.toLowerCase()}${pn?`, or ${pn}`:''})`);continue}
    if(byP(k)){b.title=`${n}: flown by ${P.a.name}, pilot`;delete b.dataset.term}   // (Q286) a mode it can't fly isn't shown: SAS's title says when it comes
    b.onclick=()=>{S.sas=true;S.sasMode=k;S.hold=null;renderSAS()};el.appendChild(b)}
  if(no.length)t.title=`${t.title}. Not yet: ${no.join(', ')}`}
let dryKey='';   // (Q538) the event whose row is lit as spent (cockpit.js dryHint; declared here, renderStages runs first)
// (flow, Q477; mockups/kit/flight.html round 2, D53) Stages, bottom left: each stage its own box of glass, stacked as the
// rocket is (the one flying at the bottom). Its number is the large figure. The stage flying (started by the last event):
// its engines, thrust to weight, the fuel gauge (the tanks its engines draw on), Δv at this air's exhaust speed and the time
// left at this throttle. A stage waiting: its events as tokens, then what it will give (Δv, burn time, TWR, in vacuum: they
// burn high); the next carries the Space key. Further ones are dimmer, and past the next three only their tokens.
function stageEvTok(e,s){const t=[];
  if(e.decouple.length)t.push(['drop',e.radial?'drop '+s.segs[e.decouple[0]].label.split(' (')[0]:'decouple']);
  if(e.ignite.length){const nm={};s.parts.filter(p=>p.on&&e.ignite.includes(p.seg)&&p.d.kind==='engine').forEach(p=>{const n=p.d.name.split(' ')[0];nm[n]=(nm[n]||0)+1});
    if(Object.keys(nm).length)t.push(['ign','ignite '+Object.entries(nm).map(([n,c])=>c>1?`${n}×${c}`:n).join(' + ')])}
  if(e.chute)t.push(['chute','chute']);
  for(const id of e.ag||[]){const g=(s.ag||[]).find(x=>x.id===id);if(g)t.push(['ag',tipEsc(g.name)])}   // action groups (Q329)
  return t}
// a waiting stage's TWR in vacuum (the plan's is at sea level): scaled by its new engines' exhaust speeds there and here
function twrVac(x,e,s){let a=0,v=0;for(const p of s.parts)if(p.on&&p.d.kind==='engine'&&e.ignite.includes(p.seg)){const m=engineMdot(p.d);a+=m*p.d.ispA;v+=m*p.d.ispV}return a>0?x.twr*v/a:x.twr}
// stageBoxes is pure on S (and dryKey): the boxes bottom first, [{n, fly: {name, twr, fuel, dv, burn} | null (nothing lit),
// cur}, {n, next, later, one, tok: [[kind, text]], dv, burn, twr, dry}]. Test flow-40
function stageBoxes(s){const ev=s.events,b=s.body,live=s.alive,out=[];
  const pr=live&&b.atm&&b.rho0?density(b,len(s.r)-b.R)/b.rho0:0,P=live?dvPlan(s,pr):[],V=live&&pr>0.01?dvPlan(s,0):P,step=(A,k)=>A.find(x=>x.ev===k);
  // the stage flying: its engines lit, and the plan's step that starts now
  const lit=live?s.parts.filter(p=>p.on&&p.d.kind==='engine'&&s.segs[p.seg].ignited&&groupFuel(s,s.grp[p.i])>1e-9):[],c=step(P,s.evIdx);
  if(s.evIdx>0||lit.length){const nm={};for(const p of lit){const n=p.d.name.split(' ')[0];nm[n]=(nm[n]||0)+1}
    const G=new Set(lit.map(p=>s.grp[p.i]));let f=0,fm=0;for(const p of s.parts)if(p.on&&p.cap.fuel&&G.has(s.grp[p.i])){f+=p.res.fuel||0;fm+=p.cap.fuel}
    out.push({n:s.evIdx||1,cur:true,fly:lit.length&&c?{name:Object.entries(nm).map(([n,k])=>k>1?`${n}×${k}`:n).join(' + '),twr:c.twr,fuel:fm>0?f/fm:0,dv:c.dv,burn:c.burn}:null})}
  for(let i=s.evIdx;i<ev.length;i++){const k=i-s.evIdx,x=ev[i].ignite.length?step(V,i+1):null,dry=k===0&&dryKey===`${i}`?spentStage(s):null;   // (Q538) a spent stage still attached: lit, and why
    out.push({n:i+1,next:k===0,later:k>0,one:k>2,tok:stageEvTok(ev[i],s),dv:x?x.dv:null,burn:x?x.burn:null,twr:x?twrVac(x,ev[i],s):null,dry})}
  return out}
function renderStages(){if(!S)return;const el=$('stages'),lb=t=>`<span class="lb">${t}</span>`,u=t=>`<span class="u">${t}</span>`;
  const box=stageBoxes(S).map(x=>{if(x.cur){const f=x.fly;return`<div class="glass stg cur"><span class="ix">${x.n}</span>`+(f
      ?`<div class="ln"><span>${f.name}</span><span>${lb(term('twr','TWR'))} ${f.twr.toFixed(1)}</span></div><div class="ln"><div class="gz"><i style="width:${(100*f.fuel).toFixed(0)}%"></i></div><span>${(100*f.fuel).toFixed(0)}${u('%')}</span></div>`
        +`<div class="ln"><span>${lb(term('dv','Δv'))} ${f.dv.toFixed(0)}${u('m/s')}</span><span>${S.throttle>0?`${fmtC(f.burn/S.throttle)} ${lb('left')}`:`${lb('burn')} ${fmtC(f.burn)}`}</span></div>`
      :`<div class="ln">${lb(S.landed?'on the ground':'no engine lit')}</div>`)+'</div>'}
    const toks=x.tok.map(([kind,t])=>`<span class="tok ${kind}">${t}</span>`).join('');
    return`<div class="glass stg${x.later?' later':''}${x.one?' one':''}${x.dry?' dry':''}"><span class="ix">${x.n}</span><div class="ln"><span>${toks}</span>${x.next?'<span class="kbd">Space</span>':''}</div>`
      +(x.dry?`<div class="ln dryc">empty: drop ${x.dry.many?'them':'it'} (Space)</div>`:x.one||x.dv==null?'':`<div class="ln"><span>${lb(term('dv','Δv'))} ${x.dv.toFixed(0)}${u('m/s')}</span><span>${lb('burn')} ${fmtC(x.burn)} ${lb(term('twr','TWR'))} ${x.twr.toFixed(1)}</span></div>`)+'</div>'});
  if(!box.length)box.push(`<div class="glass none">${lb('no stages left')}</div>`);
  const h=`<h2>Stages</h2>${box.reverse().join('')}`;if(el._h!==h){el._h=h;el.innerHTML=h}}

