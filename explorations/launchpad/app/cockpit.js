// app/cockpit.js — the flight's dark cockpit (flow session, QUEUE Q286 slice 1; UI.md § 3 Flight row, D16). A classic
// script sharing one global scope with the others; index.html loads it after hud.js. 'use strict';
'use strict';
// While something critical is happening (the climb through the air, a burn, a landing) the screen keeps quiet: the news
// ticker is held (it comes back, with what arrived meanwhile, once things are quiet), the cards that aren't the phase's
// fold away unless pinned, and the lamps (Q477) say what needs action. Hold modes the vessel can't fly
// aren't shown (editor.js renderSAS); Ap · Pe isn't shown landed, and reads "under the surface" when it is (program-ui.js).
// updateHUD calls cockpit() after the cards.
// the phase: 'ascent' (in the air, climbing or burning), 'burn' (an engine lit out of the air), 'landing' (coming down
// through the air or low over an airless body), or null (quiet)
function cpPhase(){if(mode!=='flight'||!S||!S.alive||S.landed||!S.rec||!S.rec.launched)return null;
  const low=ascentOn(),down=dot(S.v,S.r)<0;
  if(S.thrust>0)return low&&!down?'ascent':low?'landing':'burn';
  return low?(down?'landing':'ascent'):null}
const CP_CARDS=['mission','target','approach'];   // the phase's cards: everything else folds away in a critical phase unless pinned. (Q600) The Mission card stays, short (missionRows). (Q477) Ascent, Descent and Δv are the phase card now
// (QUEUE Q271, PLAYTEST #71) the hottest part against its limit and the most loaded joint against its certified rating;
// (Q477) read by the lamps and the phase card
function hlFracs(){if(mode!=='flight'||!S||!S.alive)return{heat:0,load:0};const p=S.maxLoadP;
  return{heat:S.hot?S.hot.T/S.hot.d.Tmax:0,hp:S.hot&&S.hot.d.name,load:p&&p.on&&p.sk1&&p.parent?S.maxLoad/Math.min(certOf(p.sk1),certOf(p.sk2)):0,lp:p&&p.parent?`${p.d.name} / ${p.parent.d.name}`:'',lj:p&&p.parent?jointWord(p):''}}
// (Q477) a joint in a word or two, for a lamp's fix: the adapter or decoupler in it, else the upper part's joint
function jointWord(p){const k=[p.d,p.parent.d].find(d=>d.kind==='adapt'||d.kind==='dec');return k?(k.kind==='adapt'?'adapter':'decoupler'):`${p.d.name.split(' ')[0].toLowerCase()} joint`}
// (flow, Q477; ELEMENTS.md § 6.1, D51) The cautions as lamps: a strip of tiles along the bottom of the main bezel, dark
// until it matters, the master first. Amber: it will need action; red: act now (white-framed, so it differs without
// colour). Each lit tile has a row of the same name on the phase card: its gauge, its figure and, under it in the
// readout's own colour, the fix (UI.md rule 14). 
// lampsNow is pure on S (and dryKey, the spent stage cockpit's dryHint lit): {Heat: {lv, row}, …}. Test flow-66.
const LAMPS=['Heat','Structure','Path','Link','Power','Fuel'];
function lampsNow(){const out={};if(mode!=='flight'||!S||!S.alive||!S.rec||!S.rec.launched)return out;
  const F=hlFracs(),up=S.thrust>0&&dot(S.v,S.r)>0;
  if(F.heat>=.8)out.Heat={lv:F.heat>=.9?'red':'amber',row:{l:'Heat',v:S.hot.T.toFixed(0),u:'K',g:Math.min(1,F.heat),t:.8,fix:`${F.hp} is hottest${up?': throttle down':''}`}};
  if(F.load>=.8)out.Structure={lv:F.load>=1?'red':'amber',row:{l:'Structure',v:(F.load*100).toFixed(0),u:'%',g:Math.min(1,F.load),t:.8,
    fix:`At the ${F.lj}: ${S.maxLoadKind==='bending'?'nose onto the path':'throttle down'}`}};
  {const R=S.rangeWarn&&S.rangeWarn.city,T=S.proc?null:turnFlat(S);
    if(R)out.Path={lv:'red',row:{l:'Path',v:'city',fix:`The impact point is over ${R.name}: turn away from it`}};
    else if(T)out.Path={lv:'amber',row:{l:'Path',v:`${T.def.toFixed(0)}°`,u:'flat',fix:T.why==='turn'?'Too flat this low: nose up to the ◇':'Levelling off in the air: nose up to the ◇'}}}
  if(S.body===TELLUS&&!S.landed){const k=linkOf(S);if(!k.ok)out.Link={lv:'amber',row:{l:'Link',v:'none',fix:`${k.why[0].toUpperCase()+k.why.slice(1)}: the recorder keeps the data`}}}
  if(S.Emax>0){const f=S.E/S.Emax;if(S.pwrOut||f<.2&&S.pGen<S.pUse)out.Power={lv:S.pwrOut?'red':'amber',row:{l:'Power',v:(f*100).toFixed(0),u:'%',g:f,t:.2,fix:S.pwrOut?'Flat: turn the panels to the sun':'Draining: turn the panels to the sun'}}}
  if(dryKey){const d=spentStage(S);if(d)out.Fuel={lv:'amber',row:{l:'Fuel',v:'0',u:'%',g:0,fix:`${d.what[0].toUpperCase()+d.what.slice(1)} empty: drop ${d.many?'them':'it'} (Space)`}}}
  return out}
// the master: amber or red as the worst lit tile; it blinks when a tile lights, until it is pressed (acknowledged)
let mcAck='';
function lampsHTML(L){const v=Object.values(L),worst=v.some(x=>x.lv==='red')?'red':v.length?'amber':'',lit=LAMPS.filter(t=>L[t]),key=lit.map(t=>t+L[t].lv).join();
  return`<span class="lamp master ${worst}${key&&key!==mcAck?' new':''}" data-mcack="${key}" title="${lit.length?`Lit: ${lit.join(', ')}. Press to acknowledge`:'Master caution: dark'}">Master ${worst==='red'?'warning':'caution'}</span>`
    +LAMPS.map(t=>`<span class="lamp ${L[t]?L[t].lv:''}">${t}</span>`).join('')}
document.addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.mcack;if(k==null)return;mcAck=k;if(typeof cockpit==='function'&&mode==='flight'&&S)cockpit()});
// (Q477) The phase card, bottom right (ELEMENTS.md § 6.1 read 2): what the phase needs, a row each on one line (label,
// gauge, figure), then a row for each lit lamp, and the screen's one prompt. Ascent: q and the structure (and the burn to
// orbit once the climb is done); Burn: Δv to go, ignition in, burn time (the node's, or the circularization's); Descent:
// when and how fast it comes down, and who brings it back. Quiet, with a lamp lit: the lamps' rows alone; quiet and dark:
// no card. Pure on S: {name, rows: [{l, v, u, g (0–1), t (a tick, 0–1), fix, term}], pmt}. Test flow-66.
function phaseCard(){if(mode!=='flight'||!S||!S.alive)return null;const ph=cpPhase(),L=lampsNow(),rows=[];let name=null,pmt='';
  const g=S.rec&&S.rec.launched?turnGuide(S):null,I=S.node?nodeInfo(S):null;
  if(ph==='ascent'){name='Ascent';const F=hlFracs();
    rows.push({l:'Q',term:'maxq',v:((S.qdyn||0)/1000).toFixed(1),u:'kPa',g:Math.min(1,(S.qdyn||0)/40000)});
    rows.push({l:'Structure',v:(F.load*100).toFixed(0),u:'%',g:Math.min(1,F.load),t:.8});
    if(g&&g.ph!=='climb')rows.push({l:'To orbit',term:'dv',v:g.dv.toFixed(0),u:'m/s'},{l:'Burn time',v:fmtC(g.tb)})}
  else if(I&&(ph==='burn'||ph==null)){name='Burn';const dv=len(I.rem),est=nodeBurnTime(S,dv),tt=S.node.t-simT,start=tt-(isFinite(est)?nodeLead(S,dv):0);
    rows.push({l:'Δv to go',term:'dv',v:dv.toFixed(dv<10?1:0),u:'m/s'});
    if(!S.node.burning&&start>0)rows.push({l:'Ignition in',v:fmtC(start)});
    rows.push({l:'Burn time',v:isFinite(est)?fmtC(est):'no engine'});
    pmt=S.node.burning?'Burning: on the node marker':start<10?'Burn at the node marker':''}
  else if(g&&g.ph!=='climb'&&(ph==='burn'||ph==null)){name='Burn';
    rows.push({l:'Δv to go',term:'dv',v:g.dv.toFixed(0),u:'m/s'});
    if(g.ph==='coast')rows.push({l:'Ignition in',v:fmtC(g.tAp-g.tb/2)});
    rows.push({l:'Burn time',v:fmtC(g.tb)});pmt=g.ph==='burn'?'Burn now, full throttle, on the ◇':''}
  else if(ph==='burn'){name='Burn';const c=dvPlan(S,0)[0];if(c)rows.push({l:'This stage',term:'dv',v:c.dv.toFixed(0),u:'m/s'},{l:'Burn time',v:fmtC(c.burn)})}
  else if(ph==='landing'||!S.landed&&dot(S.v,S.r)<0&&impact&&toolOK('impact')){name='Descent';
    if(impact&&toolOK('impact'))rows.push({l:'Impact in',v:fmtC(impact.t-simT)},{l:'At',v:impact.v.toFixed(0),u:'m/s'});
    const V=toolOK('impact')&&impVerdict();if(V)pmt=V.t}
  for(const t of LAMPS)if(L[t]){const i=rows.findIndex(r=>r.l===t);if(i>=0)rows[i]={...rows[i],...L[t].row};else rows.push(L[t].row)}
  if(!name&&!rows.length)return null;
  return{name:name||'Caution',rows,pmt}}
const phaseRowHTML=r=>`<div class="grow"><span class="lab">${r.term?term(r.term,r.l):r.l}</span>${r.g!=null?`<div class="gz"><i style="width:${(r.g*100).toFixed(1)}%"></i>${r.t?`<b style="left:${r.t*100}%"></b>`:''}</div>`:'<span></span>'}<span class="glass">${r.v}${r.u?`<span class="u">${r.u}</span>`:''}</span>${r.fix?`<span class="glass fix">${tipEsc(r.fix)}</span>`:''}</div>`;
function phaseHTML(P){return P?`<h2>${P.name}</h2>${P.rows.map(phaseRowHTML).join('')}${P.pmt?`<span class="glass pmt">&gt; ${tipEsc(P.pmt)}</span>`:''}`:''}
// (flow, QUEUE Q538) a spent stage still attached (spentCue, sim/flight.js): the staging list's next row lit, "empty: drop
// it (Space)", and one line in the message area, once per stage. Amber, not the master caution: it will need action, it
// isn't burning the craft (UI.md § 2.4). Never stages by itself.
function dryHint(){const c=S&&mode==='flight'?spentCue(S):null,k=c?`${c.i}`:'';if(k!==dryKey){dryKey=k;renderStages()}
  if(c&&c.say){HOOK.msg(`${c.what[0].toUpperCase()+c.what.slice(1)} empty — Space drops ${c.many?'them':'it'} (stage ${c.i+1})`);msgTimer=6}}
function cockpit(){const ph=cpPhase(),n=$('news');if(n)n.classList.toggle('held',!!ph);depHint();turnHint();circHint();dryHint();missionWatch();
  // (Q477) the lamps and the phase card; the master's acknowledgement is forgotten once every tile is dark
  const L=lampsNow();if(!Object.keys(L).length)mcAck='';
  const lm=$('lamps'),lh=lampsHTML(L);if(lm&&lm._h!==lh){lm._h=lh;lm.innerHTML=lh}
  const pc=$('phase'),P=phaseCard(),phh=phaseHTML(P);if(pc){if(pc._h!==phh){pc._h=phh;pc.innerHTML=phh}pc.classList.toggle('hidden',!P)}}
// (QUEUE Q400, PLAYTEST #97) the first time a craft with folded parts is out of the thick air and nothing critical is
// happening, say once how they deploy, and light the button for a few seconds. Once per browser (a convenience).
const DEP_HINT_KEY='launchpad-hint-deploy';let depHinted=(()=>{try{return localStorage.getItem(DEP_HINT_KEY)==='1'}catch(e){return false}})(),depHintT=0;
function depHintDue(){if(depHinted||mode!=='flight'||!S||!S.alive||S.landed||!S.rec||!S.rec.launched||cpPhase())return null;const b=S.body,h=len(S.r)-b.R;
  if(b.atm&&h<b.atm)return null;
  const fold=S.parts.some(p=>p.on&&unfolds(p.d)&&!p.dep&&!(p.inFair&&!p.inFair.fj)),bay=S.parts.some(p=>p.on&&p.d.kind==='bay'&&!p.open);
  return fold?{id:'bWings',t:'P unfolds the folded parts.'}:bay?{id:'bBay',t:'B opens the bay.'}:null}
function depHint(){const H=depHintDue();if(H){depHinted=true;try{localStorage.setItem(DEP_HINT_KEY,'1')}catch(e){}HOOK.msg(H.t);const b=$(H.id);if(b){b.classList.add('hint');depHintT=performance.now()}}
  if(depHintT&&performance.now()-depHintT>6000){depHintT=0;for(const id of['bWings','bBay']){const b=$(id);if(b)b.classList.remove('hint')}}}
// (QUEUE Q434, PLAYTEST #109) teach the gravity turn. On a hand-flown climb through the air by a rocket that could make orbit
// (2.5 km/s or more in vacuum), once it's moving: how to turn; if the nose is still straight up when the profile is past 75°,
// once more. Until a flight from this browser has flown it (apoapsis out of the air with 1 km/s across the ground).
const TURN_HINT_KEY='launchpad-hint-turn';let turnLearnt=(()=>{try{return localStorage.getItem(TURN_HINT_KEY)==='1'}catch(e){return false}})(),turnHintS=null,turnHintN=0;
function turnHintDue(){if(turnLearnt||mode!=='flight'||!S||!S.alive||S.proc||!S.rec||!S.rec.launched)return null;
  if(turnHintS!==S){turnHintS=S;turnHintN=dvPlan(S,0).reduce((a,x)=>a+x.dv,0)<2500?2:0}   // a sounding rocket: no turn to teach
  const b=S.body,f=localFrame(S.r),vs=sub(S.v,surfVel(b,S.r)),across=len(sub(vs,mul(f.up,dot(vs,f.up))));
  if(b.atm&&elements(S.r,S.v,b.mu).ap-b.R>b.atm&&across>1000){turnLearnt=true;try{localStorage.setItem(TURN_HINT_KEY,'1')}catch(e){}return null}
  const g=turnGuide(S);if(!g||g.ph!=='climb'||turnHintN>=2)return null;
  const pro=sasModeOK(S,'pro');   // the gyro autopilot (a new program's) has no Prograde: the player flies the ◇ with W
  if(turnHintN===0&&len(vs)>30)return pro?'To reach orbit, turn: at 100 m/s tap W to lean east, then SAS Prograde. Keep the nose near the ◇.'
    :'To reach orbit, turn: at 100 m/s tap W to lean east, and keep tapping W to stay on the ◇.';
  if(turnHintN===1&&g.nose>85&&g.p<75)return pro?'Still straight up: tap W toward the ◇, then Prograde.':'Still straight up: tap W to bring the nose down to the ◇.';
  return null}
function turnHint(){const t=turnHintDue();if(t){turnHintN++;HOOK.msg(t);msgTimer=10}}   // ten seconds to read it
// (QUEUE Q485, PLAYTEST #121) and the end of the climb: once the apoapsis is out of the air, coast to it; at it, burn on the ◇.
// One message for each per flight, until a flight from this browser has made orbit by hand (its periapsis out of the air).
const CIRC_HINT_KEY='launchpad-hint-circ';let circLearnt=(()=>{try{return localStorage.getItem(CIRC_HINT_KEY)==='1'}catch(e){return false}})(),circS=null,circSaid='';
function circHintDue(){if(circLearnt||mode!=='flight'||!S||!S.alive||S.proc||!S.rec||!S.rec.launched)return null;
  if(circS!==S){circS=S;circSaid=''}const b=S.body;if(!b.atm)return null;const g=turnGuide(S);
  if(!g){if(circSaid&&circSaid!=='done'&&!S.landed){const el=elements(S.r,S.v,b.mu);if(el.e<1&&el.pe-b.R>b.atm){circLearnt=true;try{localStorage.setItem(CIRC_HINT_KEY,'1')}catch(e){}circSaid='done';
    return'In orbit. X cuts the engine.'}}return null}
  if(g.ph==='coast'&&!circSaid){circSaid='coast';return S.thrust>0?'Apoapsis out of the air: cut the engine (X) and coast. The navball says when to burn.'
    :'Apoapsis out of the air: coast, nose on the ◇. The navball says when to burn.'}
  if(g.ph==='burn'&&circSaid!=='burn'){circSaid='burn';return`Burn now: full throttle (Z) on the ◇, about ${Math.round(g.dv)} m/s.`}
  return null}
function circHint(){const t=circHintDue();if(t){HOOK.msg(t);msgTimer=10}}
