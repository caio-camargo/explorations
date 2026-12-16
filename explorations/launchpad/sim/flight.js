// sim/flight.js — SOI changes, ground contact, abort, trajectory legs, maneuver nodes, impact prediction. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// Patched conics: leave the current body's SOI for its parent, or enter one of its moons'.
function soiSwitch(s,to,how){const from=s.body;s.body=to;s.hold=null;HOOK.msg(`${how} SOI`);
  // the nodes placed on the old body's leg are gone with it (untagged, or tagged with it and already past); those tagged
  // for this body or a later leg stay, a later return to the old body included (Q33)
  const keep=n=>n&&n.b&&(n.b!==from.name||n.t>simT);let drop=0;if(s.node&&!keep(s.node)){s.node=null;drop++}
  if(s.nodeQ){const k=s.nodeQ.filter(keep);drop+=s.nodeQ.length-k.length;s.nodeQ=k}if(!s.node&&s.nodeQ&&s.nodeQ.length)nodeNext(s);
  if(drop)HOOK.msg(`${how} SOI — ${drop>1?drop+' maneuver nodes':'maneuver node'} cleared${s.node?'; the next is up':''}`)}
function checkSOI(s){const b=s.body;
  if(b.parent&&len(s.r)>soiAt(b,simT)){const[p,v]=bodyRel(b,simT);s.r=add(s.r,p);s.v=add(s.v,v);soiSwitch(s,b.parent,`Escaping ${b.name}`);return}
  for(const c of b.children){const[p,v]=bodyRel(c,simT),d=sub(s.r,p);if(len(d)<soiAt(c,simT)){s.r=d;s.v=sub(s.v,v);soiSwitch(s,c,`Entering ${c.name}`);return}}}
// ---- ground contact (terrain session). The vessel meets the ground through contact points on its base: the foot of
// every part whose bottom is within 0.5 m of the lowest point (the core's base, side boosters' bases), 4 per part
// around its own axis. Each point pushes back with a spring-damper along the ground's normal (2 cm of static
// deflection at Earth gravity on every body, ζ 0.6) and drags with Coulomb friction (μ from the surface). Tipping,
// sliding and bouncing follow from those forces, which also load the joints like any other force. The speed verdict
// (surfaces, boulders) happens at the first touch; a vessel at rest for C_REST s is landed, pinned in the attitude it
// came to rest in; tilting past C_TOPPLE while touching is toppling. The sea is its own section below (Q274).
const C_DEFL=0.02,C_ZETA=0.6,C_REST=0.5,C_TOPPLE=1.05,C_GREF=9.81;
// Landing legs (vehicle session, Q31): a deployed leg is one point, at its foot; a stowed one lies on the skin and is none.
// The lowest point counts the feet too, so with legs down (their feet a metre below the rims) the stack stands on its feet.
const legFoot=p=>{const a=p.phi||0;return[p.pos[0]+p.d.reach*Math.cos(a),p.y0-p.d.drop,p.pos[2]+p.d.reach*Math.sin(a)]};
function footPoints(s){const key=s.parts.map(p=>p.on?(p.dep?2:1):0).join('');if(s.foot&&s.foot.key===key)return s.foot.pts;
  let yb=Infinity;for(const p of s.parts)if(p.on&&(p.d.kind!=='leg'||p.dep))yb=Math.min(yb,p.d.kind==='leg'?legFoot(p)[1]:p.y0);const pts=[];
  for(const p of s.parts){if(!p.on)continue;if(p.d.kind==='leg'){if(p.dep){const f=legFoot(p);if(f[1]<=yb+0.5)pts.push({p,pt:f})}continue}
    if(p.y0>yb+0.5)continue;const r=Math.max(p.d.r*0.95,0.05);
    for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;pts.push({p,pt:[p.pos[0]+r*Math.cos(a),p.y0,p.pos[2]+r*Math.sin(a)]})}}
  s.foot={key,pts:pts.slice(0,32)};return s.foot.pts}
// (vehicle, QUEUE Q545) a craft woken on the ground (s.roused: thrust, RCS or its wheels moved it, landed) meets it with its
// whole outline too: every stack line's profile sampled <= 0.5 m apart, 8 points round each ring, and the fins' tips. Cached
// per shape; groundContact takes the ones within reach of the ground. A point's anchor (fp.a) is its friction's, as a foot's.
function hullPts(s){if(s.hullP&&s.hullP.lines===s.lines)return s.hullP.pts;const pts=[],seen=new Set();
  const put=(p,x,y,z)=>{const k=`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;if(!seen.has(k)){seen.add(k);pts.push({p,pt:[x,y,z],hull:true})}};
  for(const ln of s.lines)for(const e of ln.E){const n=Math.max(1,Math.ceil(e.L/0.5));
    for(let i=0;i<=n;i++){const f=i/n,r=e.r0+(e.r1-e.r0)*f,y=e.y0+(e.y1-e.y0)*f;if(r<0.03){put(e.p,ln.ox,y,ln.oz);continue}
      for(let j=0;j<8;j++){const a=j*Math.PI/4;put(e.p,ln.ox+r*Math.cos(a),y,ln.oz+r*Math.sin(a))}}}
  for(const p of s.fins){const d=p.d,one=d.kind==='rfin';for(const[ax,az]of one?[[Math.cos(p.phi||0),Math.sin(p.phi||0)]]:FIN4){const rr=one?d.span:d.r+d.span;
    for(const y of[p.y0,p.y0+d.chord])put(p,p.pos[0]+ax*rr,y,p.pos[2]+az*rr)}}
  s.hullP={lines:s.lines,pts};return pts}
// how fast it may drift sideways at touchdown and still stand (vehicle, Q264 / PLAYTEST #64): the feet stop, it pivots on
// the edge of its stance, and the swing (angular momentum m·v·h about that edge) must lift the centre of mass over it.
// h: centre of mass above the feet; b: the stance's half-width in its narrowest direction. The Hopper (5.8 m on its bell,
// h 2.7 m, b 0.42 m) tips past ~0.9 m/s, which the contact model reproduces (stands at 0.7, topples at 1.0)
function tipSpeed(s,g){const pts=footPoints(s);if(!pts.length)return Infinity;let yb=Infinity;for(const f of pts)yb=Math.min(yb,f.pt[1]);const h=s.cm[1]-yb;if(h<=0)return Infinity;
  let b=Infinity;for(let k=0;k<16;k++){const dx=Math.cos(k*Math.PI/8),dz=Math.sin(k*Math.PI/8);let m=-Infinity;for(const f of pts)m=Math.max(m,(f.pt[0]-s.cm[0])*dx+(f.pt[2]-s.cm[2])*dz);b=Math.min(b,m)}
  if(b<=0)return 0;const Ip=Math.min(s.I[0],s.I[2])+s.mass*(h*h+b*b);return Math.sqrt(2*g*(Math.hypot(b,h)-h)*Ip/s.mass)/h}
// the same with any legs down: what the construction screen quotes for the stack as built (Q264)
function standSpeed(s,g){const L=s.parts.filter(p=>p.on&&p.d.kind==='leg'&&!p.dep);for(const p of L)p.dep=true;s.foot=null;const v=tipSpeed(s,g);for(const p of L)p.dep=false;s.foot=null;return v}
// the same for what lands (Q325): the stack after its drops, or with legs, after the drops before the one that leaves the
// legs behind (a lander's descent stage stays on the surface when its ascent stage lifts off). Tanks full or dry, whichever
// tips sooner; nev: how many staging events fire before touchdown, when a landing procedure recorded it. Leaves s as it
// was. {v, n parts that land of `of`, legs, on: the part it stands on}
function landStance(s,g,nev){const on0=s.parts.map(p=>p.on),fu0=s.parts.map(p=>p.res.fuel),L=new Set(s.parts.filter(p=>p.on&&p.d.kind==='leg').map(p=>p.seg));
  for(const e of s.events.slice(0,nev??Infinity)){if(nev==null&&e.decouple.some(k=>L.has(k)))break;for(const k of e.decouple)for(const p of s.parts)if(p.seg===k)p.on=false}
  geom(s);const full=standSpeed(s,g);for(const p of s.parts)if(p.res.fuel)p.res.fuel=0;geom(s);const dry=standSpeed(s,g);
  const ft=footPoints(s)[0],out={v:Math.min(full,dry),n:s.parts.filter(p=>p.on).length,of:on0.filter(Boolean).length,legs:s.parts.some(p=>p.on&&p.d.kind==='leg'),on:ft&&ft.p.d.name};
  s.parts.forEach((p,i)=>{p.on=on0[i];if(fu0[i]!==undefined)p.res.fuel=fu0[i]});geom(s);s.foot=null;return out}
// a lost vessel keeps its cause (Q264): s.lossWhy, a clause for the Debrief's outcome and the message that stays on screen
function lose(s,why,boom){s.alive=false;s.lossWhy=why;if(boom)HOOK.boom(s.body,s.r,simT,boom);logEv('loss',why);HOOK.msg(why[0].toUpperCase()+why.slice(1))}
// legs down (op 'down') or up ('up'): instant for now (the look beat can animate the swing); returns how many moved
function legOp(s,op){const dn=op==='down';let n=0;const pin=[];for(const p of s.parts)if(p.on&&p.d.kind==='leg'&&!!p.dep!==dn){if(dn&&pinned(s,p))pin.push(p);else{p.dep=dn;p.depT=simT;n++}}
  if(n){s.foot=null;HOOK.rebuild();HOOK.msg((dn?'Legs down':'Legs up')+(pin.length?` (${pinNote(pin)})`:''))}else if(pin.length)HOOK.msg(pinMsg(pin));return n}
const legsDown=s=>s.parts.some(p=>p.on&&p.d.kind==='leg'&&p.dep);
// ---- action groups (vehicle, QUEUE Q329, PLAYTEST #80). A design carries ag: [{id, name, op, n: [node ids]}]: the
// deployable parts it moves (legs, folding wings and antennas, bay doors, the chute; every copy of each node) and how:
// 'out' (legs down, unfold, open, arm the chute), 'in' (put away) or 'tog' (away if any of them is out, else out, as P and Y
// do). Two stock groups come with the parts: Solar panels ('sol', all that unfolds: P) and Landing legs ('legs': Y). Fired by
// a key (1–9, the design's groups in order), the flight's Action groups card, or a stage (a 'g:<id>' atom in the design's
// staging order); on the tape as ['K', id]. A payload's own parts answer to the stock groups only (their node ids are the bench's).
const AG_MAX=9,agKind=d=>d.kind==='leg'?'leg':unfolds(d)?'wing':d.kind==='bay'?'bay':d.kind==='chute'?'chute':null;
function agList(des,parts){const out=[];
  if(parts.some(p=>unfolds(p.d)))out.push({id:'sol',name:'Solar panels',op:'tog',stock:true,key:'p'});
  if(parts.some(p=>p.d.kind==='leg'))out.push({id:'legs',name:'Landing legs',op:'tog',stock:true,key:'y'});
  ((des&&des.ag)||[]).slice(0,AG_MAX).forEach((g,i)=>out.push({id:String(g.id),name:g.name||`Group ${i+1}`,op:g.op||'tog',n:(g.n||[]).slice(),key:String(i+1)}));
  return out}
function agParts(s,g){return s.parts.filter(p=>p.on&&agKind(p.d)&&(g.id==='sol'?unfolds(p.d):g.id==='legs'?p.d.kind==='leg':!!p.dn&&!p.dn.payOf&&g.n.includes(p.dn.id)))}
const agOut=(s,p)=>p.d.kind==='bay'?!!p.open:p.d.kind==='chute'?!!s.chute:!!p.dep;
function agFire(s,id){const g=(s.ag||[]).find(x=>x.id===String(id));if(!g||!s.alive)return 0;
  if(g.stock&&g.op==='tog')return g.id==='sol'?wingOp(s,wingsOut(s)?'in':'out'):legOp(s,legsDown(s)?'up':'down');   // exactly P and Y
  const P=agParts(s,g);if(!P.length){HOOK.msg(`${g.name}: nothing on board to move`);return 0}
  const out=g.op==='out'?true:g.op==='in'?false:!P.some(p=>agOut(s,p));let n=0,k=0,leg=false,shape=false;const bays=[],pin=[];
  for(const p of P){if(agOut(s,p)===out)continue;
    if(p.d.kind==='chute'){if(out){s.chute=true;s.chuteA=0;n++}continue}   // armed, as by its stage; it isn't packed again
    if(p.d.kind==='bay'){bays.push(p);continue}
    if(out&&(unfolds(p.d)||p.d.kind==='leg')&&pinned(s,p)){pin.push(p);continue}   // (Q540) under a toppled hull
    if(out&&unfolds(p.d)&&encased(s,p)){k++;continue}
    p.dep=out;p.depT=simT;n++;if(p.d.kind==='leg')leg=true;else shape=true}
  if(bays.length&&bayDoors(s,out,bays))n+=bays.length;
  if(leg)s.foot=null;if(n||shape)HOOK.rebuild();
  logEv('stage',`action group ${g.name}: ${n} part(s) ${out?'out':'in'}`);
  if(n)HOOK.msg(`${g.name}: ${out?'out':'in'}${k?` (${k} still inside the fairing)`:''}${pin.length?` (${pinNote(pin)})`:''}`);else if(k)HOOK.msg(`${g.name}: inside the fairing: jettison it first (stage), then unfold`);
  else if(pin.length)HOOK.msg(`${g.name}: ${pinMsg(pin)}`);
  return n}
// a procedure puts the legs down by itself (vehicle, Q121): descending within 1.5 km of the ground
function autoLegs(s){if(!s.proc||s.landed||!s.alive||!s.parts.some(p=>p.on&&p.d.kind==='leg'&&!p.dep))return;
  if(dot(sub(s.v,surfVel(s.body,s.r)),norm(s.r))<0&&aglAt(s.body,s.r,simT)<1500)legOp(s,'down')}
// the ground's upward normal at a planet-fixed point, in the inertial frame (finite differences over ±1 m)
function groundNormal(b,pf){if(!b.ground)return norm(fromPF(b,pf,simT));const u=norm(pf),f=siteFrame(u),d=1/b.R,h0=groundAlt(b,u);
  const he=groundAlt(b,norm(add(u,mul(f.e,d)))),hn=groundAlt(b,norm(add(u,mul(f.n,d))));
  return norm(fromPF(b,norm(sub(u,add(mul(f.e,(he-h0)/b.R/d),mul(f.n,(hn-h0)/b.R/d)))),simT))}
// the touchdown verdict at first contact, judged under the vessel's centre (the base spans more than one boulder cell):
// the ground forgives TOUCH_MAX + its softness; boulders or trees add to the speed
function touchdown(s){const b=s.body,pfC=toPF(b,s.r,simT),vS=sub(s.v,surfVel(b,s.r)),sp=len(vS),up=norm(s.r),su=surfaceAt(b,pfC),hit=surfaceHit(su,pfC,b),vE=sp+hit,lim=TOUCH_MAX+su.soft;
  s.landSurface={name:su.name,id:su.id??null,hit};s.touchV=sp;s.touchHit=hit;s.restT=0;
  s.touchDrift=len(sub(vS,mul(up,dot(vS,up))));s.touchTilt=Math.acos(clamp(dot(qrot(s.q,[0,1,0]),up),-1,1));   // for a topple's cause
  logEv('contact',`touchdown on ${b.name} (${su.name}) at ${sp.toFixed(1)} m/s, limit ${lim.toFixed(1)}${hit?` (−${hit.toFixed(1)} for ${su.id===8||su.id===5||su.id===3?'trees':'boulders'})`:''}`);
  const among=hit?`, among ${su.id===8||su.id===5||su.id===3?'trees':'boulders'}`:'';
  if(vE>=lim){s.crashSpeed=sp;lose(s,`destroyed: hit ${b.name} (${su.name}) at ${sp.toFixed(0)} m/s${among}, over the ${lim.toFixed(0)} m/s it can take`,3);return false}
  return true}
// Visual history in Selene-fixed metres. A zero radius is a footpad. Repeated
// contact on the same spot strengthens one patch instead of saving every step.
function selImprint(pf,radius,amount){
  const marks=PROG.selMarks||(PROG.selMarks=[]);
  for(let i=marks.length-1;i>=0;i--){
    const m=marks[i];
    if(!!m.r!==!!radius||len(sub(m.p,pf))>(radius ? .4*radius:.12))continue;
    if(radius){m.k=Math.min(1,m.k+amount);m.r=Math.max(m.r,radius)}
    return
  }
  marks.push({p:pf.slice(),r:radius,k:Math.min(1,amount)});
  if(marks.length>96)marks.shift()
}
// A short, close burn brushes the regolith. Use the actual thrust axis even when
// graphics are off. Skip distant exhaust that lifts only loose grains.
function selBrush(s,dt){
  for(const e of activeEngines(s)){
    const origin=add(s.r,qrot(s.q,sub(thrustPt(e),s.cm))),
      dir=qrot(s.q,mul(norm(add(tdirOf(e),e.gv||[0,0,0])),-1)),down=-dot(norm(origin),dir);
    if(down<.35)continue;
    const travel=aglAt(SELENE,origin,simT)/down,h=travel-.8*e.h;
    if(h<-.1||h>=4)continue;
    const power=Math.sqrt(s.throttle*e.d.thrust/5)*down*sstep(4,.2,h);
    if(power>.1)selImprint(toPF(SELENE,madd(origin,dir,travel),simT),clamp(1.4+power,1.5,4.5),power*dt*.85)
  }
}
function groundContact(s,dt){const b=s.body;
  if(s.landed||!s.alive||len(s.r)-b.R>bodyTop(b)+s.len+50||aglAt(b,s.r,simT)>s.len+20){s.inContact=false;if(!s.landed)s.roused=null;return}   // well clear: an ordinary flight again (Q545)
  if(b===SELENE&&s===S&&s.thrust>0&&aglAt(b,s.r,simT)<s.len+5)selBrush(s,dt);
  let pts=s.wet?footPoints(s).concat(seaPts(s).hull):footPoints(s),n=pts.length;const hits=s.roused?new Map():null;
  // (Q545) woken on the ground: the hull's points near the ground join the feet; n counts the ones touching, generously
  // (sloped ground), since each point's gains are capped as one of n sharing the craft's effective mass
  if(s.roused){const up=norm(s.r),hc=len(s.r)-groundR(b,toPF(b,s.r,simT)),H=[];let m=0;
    for(const fp of hullPts(s)){const rw=qrot(s.q,sub(fp.pt,s.cm)),z=hc+dot(rw,up),o=len(sub(rw,mul(up,dot(rw,up))));
      if(z>0.4+0.5*o){fp.a=null;continue}H.push(fp);if(z<0.1+0.3*o)m++}
    pts=pts.concat(H);n+=m}
  const mPer=s.mass/n,k=mPer*C_GREF/C_DEFL,c=2*C_ZETA*Math.sqrt(k*mPer),qi=qconj(s.q);let any=false;
  for(const fp of pts){const rb=sub(fp.pt,s.cm),rw=qrot(s.q,rb),P=add(s.r,rw),pf=toPF(b,P,simT),sea=seaAt(b,pf),gA=sea?bodyH(b,pf):groundAlt(b,pf),pen=b.R+gA-len(P);
    if(pen<=0){fp.a=null;continue}   // over the sea the ground is the seabed (Q301): deep, it's out of reach and the water holds the craft (seaForces)
    if(!s.inContact){if(!(sea&&s.wet)&&!touchdown(s))return;s.inContact=true}   // a splash was judged on the way in (seaCheck)
    any=true;const su=surfaceAt(b,pf),nW=groundNormal(b,pf),vP=add(sub(s.v,surfVel(b,P)),cross(s.w,rw)),vn=dot(vP,nW);
    const nb=qrot(qi,nW),cn=cross(rb,nb),mN=1/(n*(1/s.mass+cn[0]*cn[0]/s.I[0]+cn[1]*cn[1]/s.I[1]+cn[2]*cn[2]/s.I[2]));   // its effective mass along the normal
    // the spring and damper are capped by it (vehicle, Q31): legs put points ~2 m off a light lander's axis, where a quarter of the
    // mass is ~8× too much, and the damper then overshot every step (the lander chattered until it toppled on the flat). The caps
    // are halved because the normal and the friction forces below a tall stack push on the same pitch: each alone at full gain
    // was stable, together they rang at two steps' period.
    const Fn=Math.max(0,Math.min(k,0.5*mN/(dt*dt))*pen-Math.min(c,0.5*mN/dt)*vn),vt=sub(vP,mul(nW,vn));let Fw=mul(nW,Fn);
    // (Q545) a woken craft's hull striking the ground: at the speed it comes down onto it; sliding, at its slide speed in a
    // boulder field (the cells that add to a touchdown) and at SKID of it on open ground. Damage as a topple's (groundHits)
    if(hits&&fp.hull){const vs=len(vt),vh=Math.max(fp.a?0:-vn,vs>TIP_SAFE&&surfaceHit(su,pf,b)>0?vs:0,SKID*vs);
      if(vh>TIP_SAFE){const h=hits.get(fp.p);if(!h||vh>h.v)hits.set(fp.p,{v:vh,lim:TIP_BREAK+(su.soft||0)})}}
    // friction (vehicle, Q31): a tangential spring to where the point first touched (stiction: it holds on a slope instead of
    // creeping, which a velocity-only cap can't do), plus a damper; both capped by the point's effective mass along the slip,
    // rotation included. Past μ·Fn the point slides and its anchor follows, so a slide is Coulomb as before.
    if(!fp.a){
      fp.a=pf;
      if(b===SELENE&&s===S&&fp.p.d.kind==='leg'&&!fp.hull)selImprint(pf,0,1)
    }
    let d=sub(P,fromPF(b,fp.a,simT));d=sub(d,mul(nW,dot(d,nW)));const dl=len(d),vtl=len(vt);
    const u=dl>1e-9?mul(d,1/dl):vtl>1e-9?mul(vt,1/vtl):null;
    if(u){const cc=cross(rb,qrot(qi,u)),mT=1/(n*(1/s.mass+cc[0]*cc[0]/s.I[0]+cc[1]*cc[1]/s.I[1]+cc[2]*cc[2]/s.I[2])),kt=Math.min(k,0.25*mT/(dt*dt)),ct=Math.min(c,0.5*mT/dt);
      let Ft=add(mul(d,-kt),mul(vt,-ct));const fl=len(Ft),cap=su.mu*Fn;
      if(fl>cap){Ft=mul(Ft,cap/fl);if(dl>1e-9)fp.a=toPF(b,sub(P,mul(d,Math.min(1,cap/(kt*dl)))),simT)}
      Fw=add(Fw,Ft)}
    const fb=qrot(qi,Fw);addF(fp.p,fb[0],fb[1],fb[2],fp.pt[0],fp.pt[1],fp.pt[2])}
  if(any)s.touchT=simT;
  if(s.roused){if(hits.size)groundHits(s,hits);   // (Q545) off the ground 0.3 s: the next touch is judged as a touchdown again
    if(!any&&s.inContact&&simT-(s.touchT??-1e9)>0.3){s.inContact=false;if(s.thrust>0&&!s.roused.off){s.roused.off=true;HOOK.msg('Takeoff')}}}}
// (vehicle, Q545) parts of a woken craft that hit the ground: damage as a topple's (TIP_SAFE to broken at TIP_BREAK plus the
// ground's softness); the craft is lost only when its root breaks
function groundHits(s,hits){const b=s.body;
  for(const[p,h]of hits){const d=clamp((h.v-TIP_SAFE)/(h.lim-TIP_SAFE),0,1),d0=p.dmg||0;if(d<=d0+0.02)continue;p.dmg=d;
    const nm=p.d.name.toLowerCase(),why=`the ${nm} hit ${b.name} at ${h.v.toFixed(1)} m/s: ${d>=1?'broken':`${Math.round(d*100)} % damaged`}`;logEv('contact',why);
    if(p===s.root&&d>=1){s.crashSpeed=h.v;debFail(s,'topple',why);lose(s,`destroyed: its ${nm} hit ${b.name} at ${h.v.toFixed(0)} m/s`,2);return}
    if(d>=1||simT-(p.hitT??-1e9)>2){p.hitT=simT;HOOK.msg(why[0].toUpperCase()+why.slice(1))}}}   // one line per part per 2 s (a slide hits it again and again)
// after each step: the nose in the ground, toppling, coming to rest; and splashdowns (seaCheck)
function groundCheck(s){
  const b=s.body,Y=qrot(s.q,[0,1,0]);if(s.landed||!s.alive||len(s.r)-b.R>bodyTop(b)+s.len)return;   // well above the highest ground: nothing to hit
  const pT=madd(s.r,Y,s.yTop),hT=len(pT)-groundR(b,toPF(b,pT,simT)),up=norm(s.r),tilt=Math.acos(clamp(dot(Y,up),-1,1)),pf0=toPF(b,s.r,simT);
  if(seaAt(b,pf0)){seaCheck(s);return}   // the sea: a fluid since Q274 (seaForces pushes; seaCheck judges the splash, the rest and a sinking)
  if(hT<0&&!s.roused){const sp=len(sub(s.v,surfVel(b,s.r)));s.crashSpeed=sp;lose(s,`destroyed: the nose hit ${b.name} at ${sp.toFixed(0)} m/s`,3);return}
  if(!s.inContact)return;
  if(tilt>C_TOPPLE&&!s.roused){const F=tipFall(s,tilt,pf0);if(F.lost){s.crashSpeed=F.v;lose(s,`${toppleWhy(s,pf0)}; its ${F.root} hit the ground at ${F.v.toFixed(0)} m/s`,2)}else tipOver(s,F,pf0);return}   // a slow fall lies on its side (Q508)
  const vr=len(sub(s.v,surfVel(b,s.r))),wr=len(sub(s.w,[0,bodyOmega(b),0]));
  if(vr<0.15&&wr<0.03&&!(s.thrust>0)&&!(s.roused&&ctlKeys(s))){s.restT=(s.restT||0)+DT}else s.restT=0;   // not while the engines push (a slow liftoff is not a landing), nor (woken) while the keys turn or push it (SAS alone may fire RCS at rest)
  if(s.restT>=C_REST){if(s.roused){settle(s,tilt);return}
    s.landed=true;s.inContact=false;s.water=false;s.pf=toPF(b,s.r,simT);s.qLocal=qmul(qconj(qBody(b,simT)),s.q);syncLanded(s);s.landedAt=simT;HOOK.msg(landMsg(s,tilt))}}
function landMsg(s,tilt){const b=s.body,ls=s.landSurface||{name:'?',hit:0},tv=s.touchV||0;
  return`Landed on ${b.name} (${ls.name}) at ${tv.toFixed(1)} m/s${ls.hit?`, among ${ls.id===8||ls.id===5||ls.id===3?'trees':'boulders'} (like ${(tv+ls.hit).toFixed(1)} m/s)`:''}${tilt>0.05?`, leaning ${(tilt*57.3).toFixed(0)}°`:''}`}
// ---- thrust on the ground moves the craft (vehicle, QUEUE Q545; PLAYTEST #151). A landed craft is pinned where it came to
// rest (s.landed: no forces, so no jitter). Thrust on one lying on its side, or the keys turning it with its wheels or RCS
// (any craft landed away from its pad; also thrust leaning 15° or more), wakes it (rouse): a free body again, held by the
// ground's contact at its feet and its whole outline (hullPts), with friction, so it pivots about the edge it rests on,
// slides, rights itself or tumbles as the forces say. Parts break only by the sim's rules: a hull point striking the ground
// (groundHits), the joints' loads (structLoads), a touchdown's verdict once it has left the ground. Still again for C_REST
// (no thrust, no RCS, no keys) it sleeps (settle): upright, landed; past C_TOPPLE, on its side (s.tipped, p.buried anew).
const ctlKeys=s=>{const I=inpOf(s);return!!((s.torque>0||s.rcs)&&(I.pitch||I.yaw||I.roll)||s.rcs&&(I.tx||I.ty||I.tz))};
function rouse(s){const b=s.body,up=norm(s.r);s.landed=false;s.float=null;s.roused={t:simT};s.inContact=true;s.touchT=simT;s.restT=0;s.foot=null;
  s.v=surfVel(b,s.r);s.w=[0,bodyOmega(b),0];const P=footPoints(s).concat(hullPts(s));for(const fp of P)fp.a=null;
  // seated: the lowest of its feet and hull points just touching (the pose a topple left it in lies on its widest body)
  let c=Infinity;for(const fp of P){const X=add(s.r,qrot(s.q,sub(fp.pt,s.cm)));c=Math.min(c,len(X)-groundR(b,toPF(b,X,simT)))}
  if(isFinite(c)&&(c>0.01||c<-0.05))s.r=madd(s.r,up,-c);
  logEv('contact',`moving on ${b.name}${s.tipped?' from its side':''}`)}
function settle(s,tilt){const b=s.body,was=s.tipped;s.roused=null;s.landed=true;s.inContact=false;s.water=false;s.restT=0;s.foot=null;
  s.pf=toPF(b,s.r,simT);s.qLocal=qmul(qconj(qBody(b,simT)),s.q);syncLanded(s);s.landedAt=simT;
  if(tilt>C_TOPPLE){buryParts(s);s.tipped=tipNote(s,was?was.v:0);const T=s.tipped,why=`at rest on its side on ${b.name}${T.broke.length?`; broken: the ${T.broke.join(', ').toLowerCase()}`:''}${T.hurt?`; ${T.hurt} part${T.hurt>1?'s':''} damaged`:''}`;
    logEv('contact',why);HOOK.msg(why[0].toUpperCase()+why.slice(1));return}
  for(const p of s.parts)p.buried=false;s.tipped=null;
  if((s.touchV||0)<QUAL_LAND_V&&s.parts.some(p=>p.on&&p.d.kind==='leg'))crewDid(s,'land');   // (Q458) upright on its legs under 4 m/s: a landing, for the people aboard
  if(was){const why=`standing again on ${b.name}${tilt>0.05?`, leaning ${(tilt*57.3).toFixed(0)}°`:''}`;logEv('contact',why);HOOK.msg(why[0].toUpperCase()+why.slice(1))}else HOOK.msg(landMsg(s,tilt))}
// why it fell over (Q264): the drift or the lean it came down with, against what this stack can stand; legs if it has none
function toppleWhy(s,pf0){const b=s.body,su=s.landSurface||{name:'the ground'},sl=terrainSlope(b,pf0),vt=tipSpeed(s,b.mu/(b.R*b.R)),dr=s.touchDrift||0,ti=(s.touchTilt||0)*57.3;
  const how=dr>0.6*vt?`it touched down drifting ${dr.toFixed(1)} m/s sideways, and it tips over past ${vt.toFixed(1)} m/s`
    :ti>3?`it touched down leaning ${ti.toFixed(0)}° at ${(s.touchV||0).toFixed(1)} m/s`:sl>0.03?'':`it came down at ${(s.touchV||0).toFixed(1)} m/s, drifting ${dr.toFixed(1)} sideways`;
  const legs=!s.parts.some(p=>p.on&&p.d.kind==='leg'&&p.dep)&&vt<2?'; landing legs widen its stance':'';
  return`toppled over on ${sl>0.03?`a ${(sl*57.3).toFixed(0)}° slope of `:''}${su.name}${how?`: ${how}`:''}${legs}`}
// ---- a slow topple lies on its side (vehicle, QUEUE Q508; PLAYTEST #142). Past C_TOPPLE the stack swings down about its
// stance's edge; energy gives its turn rate when it lands flat (from the rate it has and its centre of mass dropping
// h·cos(tilt)), and each part hits at that rate times its height over the base. A part takes damage from TIP_SAFE m/s and
// breaks (dmg 1: no thrust, no signal, no power) at TIP_BREAK plus the ground's softness; the craft is lost only when its
// root (the pod, the probe core) breaks. Otherwise it is landed, s.tipped, at rest on its side: the parts mounted round the
// side that now faces down are p.buried, so a buried antenna has no sky and a buried wing no sun. A rover's deploy waits
// until it stands. Since Q545 nothing else is refused: thrust, RCS or the wheels move it (rouse), and it may right itself.
const TIP_SAFE=2,TIP_BREAK=6,SKID=0.1;   // SKID (Q545): a hull sliding on open ground strikes it at this share of its slide speed (breaks from ~60 m/s)
function tipFall(s,tilt,pf0){const b=s.body,g=b.mu/dot(s.r,s.r),up=norm(s.r),Y=qrot(s.q,[0,1,0]),su=surfaceAt(b,pf0),lim=TIP_BREAK+(su.soft||0);
  let yb=Infinity;for(const f of footPoints(s))yb=Math.min(yb,f.pt[1]);if(!isFinite(yb))yb=Math.min(...s.parts.filter(p=>p.on).map(p=>p.y0));
  const h=Math.max(0.05,s.cm[1]-yb),k=norm(cross(up,Y)),w0=Math.max(0,dot(sub(s.w,[0,bodyOmega(b),0]),k)),Ip=Math.min(s.I[0],s.I[2])+s.mass*h*h;
  let rl=0.3;for(const p of s.parts)if(p.on&&p.d.kind!=='leg'&&!unfolds(p.d))rl=Math.max(rl,Math.min(p.d.r||0,3));   // what it lies on: its widest body
  const w1=Math.sqrt(w0*w0+2*s.mass*g*h*Math.cos(tilt)/Ip),hit=new Map();for(const p of s.parts)if(p.on)hit.set(p,w1*Math.max(0,partC(p)[1]-yb));
  const top=Math.max(0,...hit.values()),root=s.root&&s.root.on?s.root:null,vr=root?hit.get(root):top;
  return{yb,rl,w1,hit,lim,v:vr,top,root:(root?root.d.name:'top').toLowerCase(),lost:vr>=lim}}
function tipOver(s,F,pf0){const b=s.body,up=norm(s.r),Y=qrot(s.q,[0,1,0]);let H=sub(Y,mul(up,dot(Y,up)));H=len(H)>1e-6?norm(H):norm(cross(up,Math.abs(up[1])<0.9?[0,1,0]:[1,0,0]));
  const B=add(s.r,qrot(s.q,sub([0,F.yb,0],s.cm)));s.q=qnorm(qmul(qFromTo(Y,H),s.q));
  const P=add(B,qrot(s.q,sub(s.cm,[0,F.yb,0]))),pf=toPF(b,P,simT);s.r=fromPF(b,mul(norm(pf),groundR(b,pf)+F.rl),simT);
  const broke=[],hurt=[];
  for(const[p,v]of F.hit){const d=clamp((v-TIP_SAFE)/(F.lim-TIP_SAFE),0,1);if(d>0){p.dmg=Math.max(p.dmg||0,d);(p.dmg>=1?broke:hurt).push(p)}}
  buryParts(s);s.tipped={v:F.top,t:simT,broke:[...new Set(broke.map(p=>p.d.name))],hurt:hurt.length,buried:s.parts.filter(p=>p.on&&p.buried).length};s.inContact=false;s.restT=0;   // the throttle stays: thrust moves it (Q545)
  s.landed=true;s.water=false;s.pf=toPF(b,s.r,simT);s.qLocal=qmul(qconj(qBody(b,simT)),s.q);syncLanded(s);s.landedAt=simT;s.foot=null;
  const T=s.tipped,why=`toppled over on ${b.name}, its top hitting at ${F.top.toFixed(1)} m/s: it lies on its side${T.broke.length?`; broken: the ${T.broke.join(', ').toLowerCase()}`:''}${T.hurt?`; ${T.hurt} part${T.hurt>1?'s':''} damaged`:''}`;
  s.tipWhy=why;logEv('contact',why);debFail(s,'topple',why);HOOK.msg(why[0].toUpperCase()+why.slice(1))}
// the parts mounted round the side that faces down (off-axis, outward within 60° of straight down) are under the hull
function buryParts(s){const up=norm(s.r);for(const p of s.parts){if(!p.on)continue;const o=Math.hypot(p.pos[0],p.pos[2]),u=o>0.05?[p.pos[0]/o,0,p.pos[2]/o]:p.inst&&p.inst.surf&&p.phi!=null?[Math.cos(p.phi),0,Math.sin(p.phi)]:null;
  p.buried=!!u&&dot(qrot(s.q,u),up)<-0.5}}
// what a craft at rest on its side carries (Q545's settle; tipOver's own counts only that fall's damage)
const tipNote=(s,v)=>{const on=s.parts.filter(p=>p.on);return{v,t:simT,broke:[...new Set(on.filter(p=>p.dmg>=1).map(p=>p.d.name))],hurt:on.filter(p=>p.dmg>0&&p.dmg<1).length,buried:on.filter(p=>p.buried).length}};
// (flow, QUEUE Q540) on its side, a deployable pressed under the hull (p.buried: a wing, a boom antenna, a leg) stays folded:
// P, Y, the Unfold button, an action group or a staged group leave it and say why; the others move. (Staging and thrust on
// the ground are Q545's: Caio, 2026-11-07, the simulation should decide what thrust does to a craft on its side.)
const pinned=(s,p)=>!!(s.tipped&&s.landed&&p.buried);
function pinNote(P){const n=P.length,a=[...new Set(P.map(p=>p.d.name.toLowerCase()))];return n===1?`the ${a[0]} is pinned under it`:`${n} ${a.length===1?a[0]+'s':'parts'} are pinned under it`}
const pinMsg=P=>{const t=pinNote(P);return t[0].toUpperCase()+t.slice(1)+`: ${P.length>1?'they stay':'it stays'} folded`};
// (flow, Q527) what the fall left out of use, for the flight's "On its side" card: the antennas, wings and cameras pressed
// under the hull (and why each is out), the parts broken, the parts damaged (how much). Alike ones grouped: "2 × whip antenna"
const TIP_OUT={ant:'no sky',solar:'no sun',cam:'no view'};
function tipState(s){const on=s.parts.filter(p=>p.on),nm=p=>p.d.name.toLowerCase(),grp=a=>[...new Set(a)].map(x=>{const n=a.filter(y=>y===x).length;return n>1?`${n} × ${x}`:x});
  return{under:grp(on.filter(p=>p.buried&&!(p.dmg>=1)&&TIP_OUT[p.d.kind]).map(p=>`${nm(p)}: ${TIP_OUT[p.d.kind]}`)),broke:grp(on.filter(p=>p.dmg>=1).map(nm)),
    hurt:grp(on.filter(p=>p.dmg>0&&p.dmg<1).map(p=>`${nm(p)} ${Math.round(p.dmg*100)} %`))}}
// ---- the sea (world session, Q274; NOTES § v1.122). Water is a fluid. Every stack line's outer profile (s.lines, the
// aero's) is cut into slices up to SEA_DY tall; each slice is a disc sampled at SEA_N points on the ring of radius r/√2,
// which keeps the disc's waterplane moment, so the righting moment comes out right. A point under the water pushes up
// with ρ·g times its share of the volume (smoothed over its own vertical extent, so the force doesn't step) and drags
// against the water: quadratic, plus a linear term standing for the waves it makes, capped like the ground's contact.
// An engine is an open bell: SEA_KEEP of its outline holds air. A capsule's flotation bags (d.float m³ on top, Apollo's
// uprighting bags) inflate at splashdown. At rest the vessel is afloat: landed, s.water, riding a kinematic swell and
// drifting with the wind (seaPose), until its parts flood one by one (SEA_FLOOD hours): sinkAt is when what stays dry
// can no longer hold it up. Sinking while still moving (too dense even fully under) is judged at once. The liquid's
// density is the body's (a recipe's rho: Tethys's methane, 450 kg/m³), else sea water's.
// Q301: a splash over SEA_HOLE of the sea's limit holes the parts that hit the water first: they flood in SEA_HOLE_H
// hours at that speed, falling to 3 minutes at the limit. The seabed holds a craft up in shallow water (groundContact):
// at rest on it, the craft is aground (no swell, no drift, no sinking); afloat, it runs aground where it drifts into
// water shallower than its draft.
const RHO_SEA=1025,SEA_DY=0.5,SEA_N=8,SEA_CD=0.5,SEA_LIN=500,SEA_REST=2,SEA_SWELL=0.8,SEA_SWELL_T=8,SEA_DRIFT=0.25,SEA_HOLE=0.75,SEA_HOLE_H=1;
const SEA_KEEP={engine:0.35},SEA_FLOOD={engine:0,dec:2,adapt:6,tank:24,pod:72,bio:72,sci:24,core:24};   // hours; others 12
const seaFloodH=(s,p)=>Math.min(SEA_FLOOD[p.d.kind]??12,s.holed&&s.holed.get(p)||Infinity),seaRho=b=>b.ground&&b.ground.rho||RHO_SEA;
const seaHoleH=(v,lim)=>v<=SEA_HOLE*lim?0:Math.max(0.05,SEA_HOLE_H*(lim-v)/(lim*(1-SEA_HOLE)));   // hours, or 0: not holed
const seaDepth=(b,pf)=>b.ground.sea-bodyH(b,pf);
// the sample points, cached per shape: {pts:[{p,b,V,dy,w}], V (whole hull, m³), byPart (m³ per part)}
function seaPts(s){if(s.seaP&&s.seaP.lines===s.lines&&s.seaP.bags===!!s.bags)return s.seaP;const pts=[],hull=[],byPart=new Map();let V=0;
  const put=(p,v)=>{byPart.set(p,(byPart.get(p)||0)+v);V+=v};
  for(const ln of s.lines)for(const e of ln.E){const dy=e.y1-e.y0;if(dy<=1e-6)continue;const k=SEA_KEEP[e.p.d.kind]??1,n=Math.ceil(dy/SEA_DY),h=dy/n;
    for(let i=0;i<n;i++){const ra=e.r0+(e.r1-e.r0)*i/n,rb=e.r0+(e.r1-e.r0)*(i+1)/n,v=Math.PI/3*h*(ra*ra+ra*rb+rb*rb)*k,rm=(ra+rb)/2,y=e.y0+h*(i+.5);
      if(v<=0)continue;put(e.p,v);for(let j=0;j<4;j++){const a=j*Math.PI/2;hull.push({p:e.p,pt:[ln.ox+rm*Math.cos(a),y,ln.oz+rm*Math.sin(a)]})}
      for(let j=0;j<SEA_N;j++){const a=(j+.5)/SEA_N*2*Math.PI;pts.push({p:e.p,b:[ln.ox+rm*Math.SQRT1_2*Math.cos(a),y,ln.oz+rm*Math.SQRT1_2*Math.sin(a)],V:v/SEA_N,dy:h,w:rm})}}}
  if(s.bags)for(const p of s.parts)if(p.on&&p.d.float){const r=p.d.r*0.7,y=p.y0+p.h+0.35;put(p,p.d.float);
    for(let j=0;j<4;j++){const a=j*Math.PI/2;pts.push({p,b:[p.pos[0]+r*Math.cos(a),y,p.pos[2]+r*Math.sin(a)],V:p.d.float/4,dy:0.7,w:0.4})}}
  s.seaP={lines:s.lines,bags:!!s.bags,pts,V,byPart,hull};return s.seaP}   // hull: points on the outline, for the seabed (Q301)
// in the step, before integrating: buoyancy and the water's drag on every point under the (flat) sea
function seaForces(s,dt){const b=s.body;s.seaSub=0;if(!s.landed&&s.float)s.float=null;
  if(s.landed||!s.alive||!b.ground||b.ground.sea==null)return;
  const h=len(s.r)-b.R-b.ground.sea;if(h>s.len+5||!seaAt(b,toPF(b,s.r,simT)))return;
  const qi=qconj(s.q),up=qrot(qi,norm(s.r)),g=b.mu/dot(s.r,s.r),c=s.cm,P=seaPts(s),vB=qrot(qi,sub(s.v,surfVel(b,s.r))),wB=qrot(qi,s.w),
    ca=Math.abs(up[1]),sa=Math.sqrt(Math.max(0,1-ca*ca)),rho=seaRho(b),cap=0.3*s.mass/Math.max(1,s.seaN||1)/dt;let V=0,n=0;
  for(const pt of P.pts){const rx=pt.b[0]-c[0],ry=pt.b[1]-c[1],rz=pt.b[2]-c[2],z=h+rx*up[0]+ry*up[1]+rz*up[2],e=0.5*(pt.dy*ca+pt.w*sa)+0.02,f=clamp(0.5-z/(2*e),0,1);
    if(f<=0)continue;const v=pt.V*f;V+=v;n++;const Fb=rho*g*v;if(!s.wet)(s.seaHit||(s.seaHit=new Set)).add(pt.p);   // the parts that hit first (Q301)
    const vx=vB[0]+wB[1]*rz-wB[2]*ry,vy=vB[1]+wB[2]*rx-wB[0]*rz,vz=vB[2]+wB[0]*ry-wB[1]*rx,sp=Math.hypot(vx,vy,vz),kd=Math.min(cap,0.5*rho*SEA_CD*Math.cbrt(v*v)*sp+SEA_LIN*v);
    addF(pt.p,up[0]*Fb-kd*vx,up[1]*Fb-kd*vy,up[2]*Fb-kd*vz,pt.b[0],pt.b[1],pt.b[2])}
  s.seaSub=V;s.seaN=n}
// after the step, over the sea: the splash (the touchdown verdict, bags out, the main chute cut), then rest or sinking
function seaCheck(s){const b=s.body;
  if(!(s.seaSub>0))return;
  if(!s.wet){if(!touchdown(s))return;s.wet=true;s.restT=0;
    if(s.parts.some(p=>p.on&&p.d.float)){s.bags=true;s.seaP=null}
    if(s.chute){s.chute=false;s.chuteA=0}
    const P=seaPts(s),hh=seaHoleH(s.touchV,TOUCH_MAX+surfaceAt(b,toPF(b,s.r,simT)).soft),hit=[...(s.seaHit||[])].filter(p=>hh&&hh<(SEA_FLOOD[p.d.kind]??12));s.seaHit=null;   // an open bell floods anyway
    if(hit.length)s.holed=new Map(hit.map(p=>[p,hh]));
    const holed=s.holed?`; holed: the ${[...new Set(hit.map(p=>p.d.name.toLowerCase()))].join(', ')} flood${hit.length>1?'':'s'} in ${hh<1?`${Math.round(hh*60)} min`:`${hh.toFixed(1)} h`}`:'';
    logEv('contact',`splashdown at ${s.touchV.toFixed(1)} m/s; the hull holds up ${(P.V*seaRho(b)/1000).toFixed(2)} t, the vessel is ${(s.mass/1000).toFixed(2)} t${holed}`);
    HOOK.msg(`Splashdown at ${s.touchV.toFixed(1)} m/s${holed?` — the hull is holed${holed.slice(holed.indexOf(':'))}`:''}`);return}
  if(s.seaSub>=0.97*seaPts(s).V&&seaRho(b)*s.seaSub<s.mass&&len(s.r)-b.R-b.ground.sea<-s.len){seaSink(s,'went straight to the bottom');return}
  const vr=len(sub(s.v,surfVel(b,s.r))),wr=len(sub(s.w,[0,bodyOmega(b),0]));
  if(vr<0.3&&wr<0.05&&!(s.thrust>0))s.restT=(s.restT||0)+DT;else s.restT=0;
  if(s.restT>=SEA_REST){if(simT-(s.touchT??-1e9)<0.5)aground(s);else afloat(s)}}   // resting on the seabed, or afloat
function seaSink(s,how){s.alive=false;s.sunk=true;s.crashSpeed=0;s.float=null;s.lossWhy=`sank: ${how}`;logEv('contact',`sank: ${how}`);HOOK.msg(`Sank — ${how}`)}
// how long after coming to rest the parts that stay dry longest can no longer hold the vessel up (s), or Infinity
function sinkTime(s){const P=seaPts(s),ps=[...P.byPart.entries()].map(([p,v])=>({v,h:seaFloodH(s,p)})).sort((a,b)=>a.h-b.h);let V=P.V;
  for(const x of ps){V-=x.v;if(seaRho(s.body)*V<s.mass)return x.h*3600}return Infinity}
function afloat(s){const b=s.body,Y=qrot(s.q,[0,1,0]),up=norm(s.r),tilt=Math.acos(clamp(dot(Y,up),-1,1)),T=sinkTime(s),P=seaPts(s);
  s.landed=true;s.water=true;s.inContact=false;s.wet=false;s.pf=toPF(b,s.r,simT);s.qLocal=qmul(qconj(qBody(b,simT)),s.q);
  const az=(Math.sin(s.pf[0]*1e-3+s.pf[2]*7e-4)*0.5+0.5)*2*Math.PI;   // the wind's heading here, steady per spot (tapes replay)
  s.float={pf:s.pf.slice(),q:s.qLocal.slice(),t:simT,az,sinkAt:simT+T,dry:1-s.seaSub/P.V,tilt,draft:seaDraft(P,s.cm,qrot(qconj(s.q),up),len(s.r)-b.R-b.ground.sea)};s.landedAt=simT;syncLanded(s);
  const att=tilt<0.35?'upright':tilt>2.8?'upside down':`on its side (${(tilt*57.3).toFixed(0)}°)`;
  logEv('contact',`afloat ${att}, ${(s.float.dry*100).toFixed(0)} % of the hull above the water; ${isFinite(T)?`floods in ${(T/3600).toFixed(0)} h`:'stays afloat'}`);
  HOOK.msg(`Afloat on ${b.name}'s sea, ${att}, splashdown ${s.touchV.toFixed(1)} m/s${isFinite(T)?` — sinks in ~${T<5400?`${Math.round(T/60)} min`:`${(T/3600).toFixed(0)} h`}`:''}`)}
// how deep the hull reaches below the water (m): its lowest wet point, for running aground (P: seaPts; up in the body frame)
function seaDraft(P,c,up,h){let z=0;for(const pt of P.pts)z=Math.min(z,h+(pt.b[0]-c[0])*up[0]+(pt.b[1]-c[1])*up[1]+(pt.b[2]-c[2])*up[2]-0.5*pt.dy);return-z}
// resting on the seabed in shallow water (Q301): landed in the sea, held by the ground, so no swell, no drift and nothing
// left to sink into; under the water entirely, it has sunk where it lies
function aground(s){const b=s.body,P=seaPts(s),pf=toPF(b,s.r,simT),d=seaDepth(b,pf),Y=qrot(s.q,[0,1,0]),tilt=Math.acos(clamp(dot(Y,norm(s.r)),-1,1));
  if(s.seaSub>=0.97*P.V){seaSink(s,`settled on the bottom under ${d.toFixed(1)} m of water`);return}
  s.landed=true;s.water=true;s.inContact=false;s.wet=false;s.float=null;s.pf=pf;s.qLocal=qmul(qconj(qBody(b,simT)),s.q);s.landedAt=simT;syncLanded(s);
  logEv('contact',`aground in ${d.toFixed(1)} m of water, ${((1-s.seaSub/P.V)*100).toFixed(0)} % of the hull dry`);
  HOOK.msg(`Aground in ${d.toFixed(1)} m of water${tilt>0.35?`, leaning ${(tilt*57.3).toFixed(0)}°`:''}, splashdown ${s.touchV.toFixed(1)} m/s`)}
// the afloat pose: the rest pose, heaving on two crossing swells, rocking with their slope (less for a long hull) and
// drifting downwind; it sinks at sinkAt. Called from syncLanded, so it holds on rails and at warp.
function seaPose(s){const F=s.float;if(simT>=F.sinkAt){seaSink(s,'flooded and went down');return}
  const was=F.ag,o=seaBob(F,s.body,s.len);s.pf=o.pf;s.qLocal=o.q;
  if(F.ag&&!was){logEv('contact',`drifted aground ${((simT-F.t)/3600).toFixed(1)} h after splashdown`);HOOK.msg('Drifted aground')}}
// the pose itself (a vessel's or a spent stage's), from the rest pose F; it latches where the drift runs it aground
function seaBob(F,b,L){if(F.ag)return F.ag;const t=simT-F.t;
  const ramp=Math.min(1,t/20),w1=2*Math.PI/SEA_SWELL_T,w2=w1*1.37,k=w1*w1/9.81,A=SEA_SWELL*ramp,rock=Math.min(1,8/Math.max(L,1));
  const u0=norm(F.pf),f=siteFrame(u0),dir=add(mul(f.e,Math.sin(F.az)),mul(f.n,Math.cos(F.az)));
  const heave=A*(0.6*Math.sin(w1*t)+0.4*Math.sin(w2*t+1.3)),u=norm(add(u0,mul(dir,SEA_DRIFT*t/b.R)));
  const pe=A*k*rock*0.6*Math.cos(w1*t),pn=A*k*rock*0.4*Math.cos(w2*t+1.3);   // the wave slopes: rocking about the local north and east
  const o={pf:mul(u,len(F.pf)+heave),q:qmul(qmul(qaxis(f.n,pe),qaxis(f.e,pn)),F.q)};
  if(F.draft!=null&&t>1&&seaDepth(b,u)<F.draft){F.ag={pf:mul(u,len(F.pf)),q:F.q};F.sinkAt=Infinity;return F.ag}
  return o}
// ---- abort (bodies session): the escape tower pulls the crew capsule off a failing rocket. Everything below the capsule
// is dropped, the tower burns for its 3 s, then it's jettisoned and the chute armed. On a nominal flight the tower goes at
// the first staging above 30 km.
const LES_JET_ALT=3e4,CREW_AIR=10*86400;
function abort(s){if(!s.alive)return false;const les=s.parts.find(p=>p.on&&p.d.kind==='les'),cap=s.parts.find(p=>p.on&&p.d.crew);
  if(!les||!cap){HOOK.msg(les?'Abort: no crew capsule aboard':'Abort: no escape tower');return false}
  const drop=s.parts.filter(p=>p.on&&p.y0<cap.y0-1e-6),b=s.body;s.throttle=0;
  if(s.rec&&!s.rec.abort)s.rec.abort={t:simT,q:s.qdyn||0,alt:len(s.r)-b.R-groundAlt(b,toPF(b,s.r,simT))};
  if(drop.length)detach(s,drop,[0,-2,0],0.3);s.lesT=les.d.burn;s.kickN=(s.kickN||0)+1;HOOK.msg('ABORT: escape tower firing');HOOK.rebuild();return true}
function lesJettison(s,chute){const les=s.parts.find(p=>p.on&&p.d.kind==='les');if(!les)return;detach(s,[les],[0,4,0],0.5);s.lesT=0;
  if(chute&&s.chutePart){s.chute=true;s.chuteA=0}HOOK.msg(chute?'Tower jettisoned, chute armed':'Escape tower jettisoned')}
function stage(s){
  // a procedure being recorded notes staging done before the tank ran dry
  if(!s.alive)return;if(s.procRec&&!s.procRec.cut&&!s.landed&&dvRemaining(s).cur>0.5)s.procRec.early.push(len(s.r)-s.body.R);if(s.procRec&&s.procRec.m&&s.landed)s.procRec.m.surfStage++;{const les=s.parts.find(p=>p.on&&p.d.kind==='les');if(les&&!(s.lesT>0)&&len(s.r)-s.body.R>LES_JET_ALT)lesJettison(s,false)}s.kickN=(s.kickN||0)+1;const ev=s.events[s.evIdx];if(!ev)return;s.evIdx++;
  for(const k of ev.decouple){const list=s.parts.filter(p=>p.on&&p.seg===k);if(!list.length)continue;
    const rd=list.find(p=>p.d.kind==='rdec');   // side boosters are pushed outward, stages backward
    detach(s,list,rd?[Math.cos(rd.phi)*2.5,-0.5,Math.sin(rd.phi)*2.5]:[0,-1.5,0],rd?0.6:0.3)}
  if(ev.decouple.length)HOOK.msg(ev.radial?'Booster separation':'Stage separation');
  let retry=false;for(const k of ev.ignite){if(!igniteOK(s,k)){if(!ev.decouple.length){s.evIdx--;retry=true;break}continue}s.segs[k].ignited=true}   // know-how: an unfamiliar engine can fail to light (a pure ignition can be retried)
  if(ev.ignite.length&&!ev.decouple.length)HOOK.msg('Ignition');
  logEv('stage',`event ${s.evIdx}: ${ev.decouple.length} group(s) dropped, ${ev.ignite.filter(k=>s.segs[k].ignited).length} of ${ev.ignite.length} lit; ${(len(s.r)-s.body.R)/1000|0} km, ${len(sub(s.v,surfVel(s.body,s.r))).toFixed(0)} m/s`);
  if(retry){HOOK.rebuild();return}   // R22: a pure ignition that failed stays the next event: its spin motors, fairing, chute and groups wait for the retry
  spinFire(s,ev);
  if(ev.fair)fairJettison(s,ev.fair);   // the payload fairing's shell (Q337)
  if(ev.chute){s.chute=true;s.chuteA=0;HOOK.msg(s.body.atm?'Chute armed — drogue below 20 km and 400 m/s, main below 3 km':'Chute deployed (no air here)')}
  for(const id of ev.ag||[])agFire(s,id);   // action groups put in this stage (Q329)
  HOOK.rebuild()}
// spin-up motors fire with the event that lights their stage, or that releases it when it has no engines: whichever leaves
// it the bottom stage. SAS then leaves the roll alone (s.spun, ctrlAccel).
function spinFire(s,ev){if(ev.radial)return;const on=s.parts.filter(p=>p.on);if(!on.length)return;
  const lo=on.reduce((a,p)=>p.y0<a.y0?p:a).seg,M=on.filter(p=>p.d.kind==='spin'&&!p.spinT&&!p.spent&&p.seg===lo&&(ev.decouple.length||ev.ignite.includes(p.seg)));
  if(!M.length)return;let J=0;for(const p of M){p.spinT=p.d.burn;J+=p.d.spinJ}geom(s);s.spun=true;
  HOOK.msg(`Spin motors firing: ~${(J/s.I[1]*60/2/Math.PI).toFixed(0)} rpm`)}
// why the craft can't go on rails ('' when it can): the warp control shows it on the levels past 100× (Q511)
function railsWhy(s){
  if(!s.alive)return'the flight is over';if(s.throttle>0&&activeEngines(s).length>0)return'engines running';
  if(s.landed)return'';
  if(len(s.r)-s.body.R<=physAlt(s.body))return s.body.atm?'in the air':'near the ground';
  if(hitNear(s)||fleetNear(s))return'near another craft';   // near a satellite: physics, so contact is checked
  return rcsBusy(s)?'RCS working':armBusy(s)?'the arm is moving':''}
function railsOK(s){return!railsWhy(s)}
// Advance on rails. Kepler is exact, so the only reasons to sub-step are SOI changes, the atmosphere edge, and (near Nyx)
// the perturbation, which is integrated in kick–drift–kick steps.
function rails(s,dt){
  coolOnRails(s,dt);
  if(s.landed){simT+=dt;syncLanded(s);return true}
  let rem=dt,guard=0;
  while(rem>1e-9&&guard++<4000){
    const b=s.body,el=elements(s.r,s.v,b.mu),{lim,sp,pa,hP}=coastPlan(b,s.r,s.v,simT,el,b.R+physAlt(b));
    const h=Math.min(rem,Math.max(dt/2000,0.25*lim/sp),hP);
    const[r,v]=coastStep(b,s.r,s.v,simT,h,pa);s.r=r;s.v=v;simT+=h;rem-=h;
    checkSOI(s);
    if(len(s.r)-s.body.R<physAlt(s.body))return rem<=1e-9}
  return true}
function stepDebris(dt){
  for(let i=debris.length-1;i>=0;i--){const d=debris[i],b=d.body;d.t+=dt;
    if(d.float){if(simT>=d.float.sinkAt){logEv('contact',`a spent stage sank, ${((simT-d.float.t)/3600).toFixed(1)} h after it came down`);d.dead=true}
      else{const o=seaBob(d.float,b,d.len);d.r=fromPF(b,o.pf,simT);d.q=qmul(qBody(b,simT),o.q);d.v=surfVel(b,d.r);d.w=[0,0,0]}}
    else{
    const rl=len(d.r),h=rl-b.R;let a=mul(d.r,-b.mu/(rl*rl*rl));if(b.pert||b.children.some(c=>c.pert)){const pa=pertAcc(b,d.r,simT,true);if(pa)a=add(a,pa)}   // the moons' tides, as on the craft
    const rho=density(b,h);if(rho>0){const va=sub(d.v,surfVel(b,d.r)),sp=len(va);if(sp>0.1){let ad=0.5*rho*sp*2.5/d.mass;if(ad*dt>0.9)ad=0.9/dt;a=madd(a,va,-ad)}}
    if(d.chutes==null)d.chutes=d.parts.filter(p=>p.d.kind==='chute').length;
    if(d.chutes&&rho>0.03){const va=sub(d.v,surfVel(b,d.r)),sp=len(va),tgt=d.chutes*(sp<250&&mainChuteOK(b,h,d.r,simT)?600:sp<400?6:0),cap=Math.min(tgt,CHUTE_G*G0*d.mass/Math.max(0.5*rho*sp*sp,1));   // the vessel's rules (physStep)
      if(tgt)d.chA=(d.chA||0)<cap?Math.min(cap,(d.chA||0)+dt*(tgt>6*d.chutes?140:3)*d.chutes):cap;if(d.chA&&sp>0.1){let ad=0.5*rho*sp*d.chA/d.mass;if(ad*dt>0.9)ad=0.9/dt;a=madd(a,va,-ad)}}
    d.v=madd(d.v,a,dt);d.r=madd(d.r,d.v,dt);
    const q=d.q,dq=qmul([d.w[0],d.w[1],d.w[2],0],q);d.q=qnorm([q[0]+.5*dt*dq[0],q[1]+.5*dt*dq[1],q[2]+.5*dt*dq[2],q[3]+.5*dt*dq[3]]);
    if(d.chA)d.w=mul(d.w,Math.max(0,1-dt));   // under a canopy it stops tumbling
    if(h<bodyTop(b)){const pf=toPF(b,d.r,simT);if(h<groundAlt(b,pf)&&!(seaAt(b,pf)&&debAfloat(d,pf))){HOOK.boom(b,d.r,simT,1);d.dead=true}}}
    if(d.dead||(!d.float&&d.t>(d.chutes?3600:240))||(S&&S.body===b&&len(sub(d.r,S.r))>40000)){d.mesh&&d.mesh.free&&d.mesh.free();debris.splice(i,1)}}}
// ---- spent stages at sea (world session, Q300; NOTES § v1.142). A stage that falls in the sea is judged as a splash: at
// the sea's limit (14 m/s) or faster it breaks up, which is what a bare stage always does (tumbling, it falls at 95–165
// m/s). Slower, it floats on the hull a vessel would have (shapeLines, seaPts), lying the way Archimedes puts it
// (debRest), holed past SEA_HOLE as a vessel is, riding the swell (seaBob) until its parts have flooded (sinkTime). What
// brings a stage down slowly is parachutes among its parts: they open by themselves (a barometric switch, as on the
// Shuttle's boosters) on the vessel's rules, one canopy per chute part. True if it's handled (afloat, or sunk at once).
// the hull of a stage hitting the water at sp (its sea limit lim), coming down along up0 (body frame): which parts are holed,
// its rest pose (null: too dense to float) and how long it floats (s)
function debSea(d,b,sp,lim,up0){const sh={parts:d.parts,body:b,mass:d.mass,lines:shapeLines(d.parts)},P=seaPts(sh),z=pt=>dot(sub(pt.b,d.cm),up0);
  const hh=seaHoleH(sp,lim);if(hh){const zl=Math.min(...P.pts.map(z));sh.holed=new Map(P.pts.filter(pt=>z(pt)<zl+1&&hh<(SEA_FLOOD[pt.p.d.kind]??12)).map(pt=>[pt.p,hh]))}   // the parts that hit first
  const R=debRest(P,d.cm,d.mass,seaRho(b),up0);return{sh,P,R,hh,T:R?sinkTime(sh):0}}
function debAfloat(d,pf){const b=d.body,sp=len(sub(d.v,surfVel(b,d.r))),lim=TOUCH_MAX+surfaceAt(b,pf).soft;
  if(sp>=lim){if(d.drop)d.drop.sea={fate:'broke',sp};return false}
  const{sh,P,R,hh,T}=debSea(d,b,sp,lim,qrot(qconj(d.q),norm(d.r))),up=norm(d.r);
  if(!R){logEv('contact',`a spent stage came down in the sea at ${sp.toFixed(1)} m/s and sank`);if(d.drop)d.drop.sea={fate:'sank',sp,afloat:0};d.dead=true;return true}
  if(d.drop)d.drop.sea={fate:'afloat',sp,afloat:T};
  const u=norm(pf),q=qmul(qFromTo(qrot(d.q,R.up),up),d.q),pfc=mul(u,b.R+b.ground.sea+R.H),tilt=Math.acos(clamp(R.up[1],-1,1));
  let y0=Infinity,y1=-Infinity;for(const pt of P.pts){y0=Math.min(y0,pt.b[1]);y1=Math.max(y1,pt.b[1])}d.len=y1-y0;
  d.float={pf:pfc,q:qmul(qconj(qBody(b,simT)),q),t:simT,az:(Math.sin(pfc[0]*1e-3+pfc[2]*7e-4)*0.5+0.5)*2*Math.PI,sinkAt:simT+T,dry:R.dry,tilt,draft:seaDraft(P,d.cm,R.up,R.H)};
  d.r=fromPF(b,pfc,simT);d.q=q;d.v=surfVel(b,d.r);d.w=[0,0,0];d.chA=0;
  const att=tilt<0.35?'upright':tilt>2.8?'upside down':`on its side (${(tilt*57.3).toFixed(0)}°)`;
  logEv('contact',`a spent stage came down in the sea at ${sp.toFixed(1)} m/s${hh?', holed,':''} and floats ${att}, ${(R.dry*100).toFixed(0)} % dry; ${isFinite(T)?`sinks in ${(T/3600).toFixed(1)} h`:'stays afloat'}`);
  HOOK.msg(`Spent stage afloat, ${att}`);return true}
// (Q332) what the flight records of a dropped stage (app/state.js, at the drop): where it falls (dropVerdict at the
// predicted impact) and, for one with chutes coming down at sea, its fate there, judged now so that it survives the
// stage leaving the scene (culled at 40 km): it hangs nose up under its canopies at their sea-level sink rate, and floats
// or not as debAfloat would judge it. debAfloat overwrites it if the stage does come down in view.
function dropRecord(d){const v={...d.verdict,pf:d.impact.pf,parts:d.parts};d.drop=v;
  const n=d.chutes??d.parts.filter(p=>p.d.kind==='chute').length;if(v.kind!=='sea'||!n||d.impact.b!==TELLUS)return v;
  const b=TELLUS,lim=TOUCH_MAX+surfaceAt(b,v.pf).soft,sp=Math.sqrt(2*d.mass*G0/(density(b,0)*n*600));
  if(sp>=lim){v.sea={fate:'broke',sp};return v}
  const o=debSea(d,b,sp,lim,[0,1,0]);v.sea=o.R?{fate:'afloat',sp,afloat:o.T}:{fate:'sank',sp,afloat:0};return v}
// the rest pose at sea: over the tilt of the hull (in the vertical plane it came down in), the pose of least potential
// energy, m·g·z_G − ρ·g·∫z dV, each with the waterline where buoyancy equals weight. {up (body frame), H (the centre of
// mass above the water), dry (share of the hull)}, or null: too dense to float.
function debRest(P,c,m,rho,up0){if(rho*P.V<m)return null;let hx=up0[0],hz=up0[2],hl=Math.hypot(hx,hz);if(hl<1e-6){hx=1;hz=0;hl=1}hx/=hl;hz/=hl;
  let best=null;
  for(let k=0;k<=180;k++){const th=k*Math.PI/180,up=[hx*Math.sin(th),Math.cos(th),hz*Math.sin(th)],ca=Math.abs(up[1]),sa=Math.sqrt(Math.max(0,1-ca*ca));
    const Z=P.pts.map(pt=>(pt.b[0]-c[0])*up[0]+(pt.b[1]-c[1])*up[1]+(pt.b[2]-c[2])*up[2]),E=P.pts.map(pt=>0.5*(pt.dy*ca+pt.w*sa)+0.02);
    const sub_=H=>{let V=0,M=0;for(let i=0;i<Z.length;i++){const f=clamp(0.5-(H+Z[i])/(2*E[i]),0,1);V+=P.pts[i].V*f;M+=P.pts[i].V*f*(H+Z[i])}return[V,M]};
    let lo=-1e3,hi=1e3;for(const zz of Z){lo=Math.min(lo,-zz-5);hi=Math.max(hi,-zz+5)}lo=Math.max(lo,-200);hi=Math.min(hi,200);
    for(let it=0;it<50;it++){const H=(lo+hi)/2;if(rho*sub_(H)[0]>m)lo=H;else hi=H}
    const H=(lo+hi)/2,[V,M]=sub_(H),U=m*H-rho*M;if(!best||U<best.U)best={U,up,H,dry:1-V/P.V}}
  return best}
// Where does the current trajectory go? Up to three patched-conic legs, e.g. orbit → Selene encounter → escape back to Tellus.
// Each leg ends at the earliest of: entering one of the body's moons' SOIs (found by scanning, then bisection) or leaving
// the body's own SOI. `off` is the leg body's absolute position at the leg's start (null for the root).
function predict(s){return predictFrom({b:s.body,r:s.r,v:s.v,t:simT})}
const absOff=(b,t)=>b.parent?bodyPos(b,t):null;
// A perturbed leg can't be a conic: integrate it with the rails stepper, keeping a path (positions relative to the leg's body,
// with times) for the map. It ends at an SOI change, at the ground ('impact'), or at a horizon: two of the moon's orbits when
// inside its SOI (long enough to see an orbit wrecked or stripped), one revolution or the way out otherwise. Returns the next
// leg's start, or null.
// (space, Q487; PLAYTEST #127) The long horizon is for finding how the orbit ends; it is not what the map draws. Around a
// moon that horizon is hundreds of a low orbit's revolutions, which the old path drew on top of each other at ~6 points a
// turn: a mess. A bound orbit around a moon now keeps its path for one of its own revolutions (as a bound orbit round
// Tellus draws one), at 360 points a turn. If it ends (impact, stripped, an encounter) within three revolutions the path runs
// on to the end unbroken; later than that it keeps the first revolution and the last one before the end, with a break
// between (pt.gap: the index where the second piece starts), so the X or the escape still sits on a line.
// pt.tDrawn: the time up to which the path follows the craft unbroken. minR/maxR still cover the whole integration.
function numLeg(st,el,pt){const b=st.b;let r=st.r,v=st.v,t=st.t;const t0=t;
  const H=b.pert?2*2*Math.PI/b.n:el.e<1?Math.min(el.period,40*86400):(timeToR(el,Math.max(...b.children.map(c=>c.rMax))*1.6)||40*86400);
  const P=b.pert&&el.e<1&&el.period>0?el.period:0,tEnd=t+H,every=P?Math.min(P/360,H/1500):H/1500;
  let path=[[r,t]],head=null,i0=0,tLast=t,minR=len(r),maxR=minR,guard=0;
  const ring=()=>{let k=-1,d=Infinity;for(let i=1;i<path.length;i++){const ti=path[i][1]-t0;if(ti<0.9*P)continue;if(ti>1.1*P)break;   // one revolution: it ends where it comes
      const di=len(sub(path[i][0],path[0][0]));if(di<d){d=di;k=i}}return k<0?path:path.slice(0,k+1)};   // closest to its start (the tide moves the ring a little)
  const fin=(kind)=>{if(head){const tail=path.slice(i0).filter(x=>x[1]>head[head.length-1][1]);
      if(kind){pt.gap=head.length;path=head.concat(tail)}else path=head;pt.tDrawn=head[head.length-1][1]}
    else if(P&&!kind){path=ring();pt.tDrawn=path[path.length-1][1]}
    pt.path=path;pt.minR=minR;pt.maxR=maxR};
  while(t<tEnd-1e-6&&guard++<60000){
    const{lim,sp,pa,hP}=coastPlan(b,r,v,t,elements(r,v,b.mu),b.R),h=Math.min(tEnd-t,Math.max(0.5,0.25*lim/sp),hP);
    [r,v]=coastStep(b,r,v,t,h,pa);t+=h;const rl=len(r);minR=Math.min(minR,rl);maxR=Math.max(maxR,rl);
    if(t-tLast>=every){path.push([r,t]);tLast=t;
      if(P){if(!head&&t>t0+3*P)head=ring();   // the first revolution
        if(head){while(path[i0][1]<t-P)i0++;if(i0>4096){path=path.slice(i0);i0=0}}}}   // and a rolling last one
    if(rl<b.R){path.push([r,t]);pt.end=r;pt.endV=v;pt.endKind='impact';pt.endT=t;break}
    if(b.parent&&rl>soiAt(b,t)){path.push([r,t]);const[bp,bv]=bodyRel(b,t);pt.end=r;pt.endKind='esc';pt.endT=t;fin('esc');
      return{b:b.parent,r:add(r,bp),v:add(v,bv),t,off:absOff(b.parent,t)}}
    for(const c of b.children){const[cp,cv]=bodyRel(c,t);if(len(sub(r,cp))<soiAt(c,t)){path.push([r,t]);pt.end=r;pt.endKind='enc';pt.endT=t;fin('enc');
      return{b:c,r:sub(r,cp),v:sub(v,cv),t,off:absOff(c,t)}}}}
  if(!pt.endKind)path.push([r,t]);fin(pt.endKind);pt.tEnd=pt.endKind?t:pt.tDrawn??t;return null}
// When does this leg leave its body's SOI? A fixed SOI is a radius crossing (exact). A breathing one is scanned, then
// bisected: an outbound leg up to where it crosses the largest SOI; a bound orbit that reaches past the smallest SOI over
// three of the moon's orbits (it is stripped when the moon swings in and its SOI shrinks below the apoapsis).
function escTime(st,el){const b=st.b;if(!b.parent)return NaN;
  if(el.e<1&&el.ap<b.soiMin)return NaN;
  if(!b.orb.e)return timeToR(el,b.soi*0.99999);
  const out=dt=>len(kepler(st.r,st.v,dt,b.mu)[0])>=soiAt(b,st.t+dt);
  let span=el.e<1&&el.ap<b.soi?3*2*Math.PI/b.n:timeToR(el,b.soi*1.00001);if(!(span>0))span=el.e<1?el.period:NaN;if(!(span>0))return NaN;
  const h=Math.min(span/400,el.e<1?el.period/48:Infinity,2*Math.PI/b.n/96),N=Math.ceil(span/h);
  let tPrev=0,found=-1;for(let i=1;i<=N;i++){const dt=Math.min(span,i*h);if(out(dt)){found=dt;break}tPrev=dt}
  if(found<0)return NaN;let lo=tPrev,hi=found;for(let j=0;j<40;j++){const m=(lo+hi)/2;if(out(m))hi=m;else lo=m}return hi}
function predictFrom(st0){
  const out=[];let st={...st0,off:null};
  for(let k=0;k<3;k++){
    const el=elements(st.r,st.v,st.b.mu),pt={...st,el,end:null,endKind:null};out.push(pt);
    if(el.hl<1e-3||k===2&&!pertNear(st.b,el))break;
    if(pertNear(st.b,el)){const nx=numLeg(st,el,pt);if(!nx||k===2)break;st=nx;continue}
    const b=st.b,tEsc=escTime(st,el);
    let enc=null;
    for(const c of b.children){
      if(el.e<1&&el.ap<c.rMin-c.soi)continue;if(el.pe>c.rMax+c.soi)continue;
      let span=el.e<1?Math.min(el.period,40*86400):timeToR(el,c.rMax*1.6);if(tEsc>0)span=Math.min(span,tEsc);if(!(span>0))continue;
      const inC=dt=>len(sub(kepler(st.r,st.v,dt,b.mu)[0],bodyRel(c,st.t+dt)[0]))<soiAt(c,st.t+dt);
      const N=400;let tPrev=0,found=-1;
      for(let i=1;i<=N;i++){const dt=span*i/N;if(enc&&dt>=enc.dt)break;if(inC(dt)){found=dt;break}tPrev=dt}
      if(found<0)continue;
      let lo=tPrev,hi=found;for(let j=0;j<40;j++){const m=(lo+hi)/2;if(inC(m))hi=m;else lo=m}
      if(!enc||hi<enc.dt)enc={c,dt:hi}}
    if(enc){const te=st.t+enc.dt,[p,v]=kepler(st.r,st.v,enc.dt,b.mu),[cp,cv]=bodyRel(enc.c,te);pt.end=p;pt.endKind='enc';pt.endT=te;
      st={b:enc.c,r:sub(p,cp),v:sub(v,cv),t:te,off:absOff(enc.c,te)}}
    else if(tEsc>0){const[p,v]=kepler(st.r,st.v,tEsc,b.mu),tx=st.t+tEsc,[bp,bv]=bodyRel(b,tx);pt.end=p;pt.endKind='esc';pt.endT=tx;
      st={b:b.parent,r:add(p,bp),v:add(v,bv),t:tx,off:absOff(b.parent,tx)}}
    else break}
  return out}
// ---- maneuver node: one planned impulse {t, dv:[prograde, normal, radial]} on the current leg of the trajectory.
// Before the burn the node's world-frame Δv is recomputed from the orbit (so it follows any correction you make);
// once thrust starts inside the burn window it freezes, and every m/s the engines deliver is subtracted from it.
function nodeFrame(r,v){const pro=norm(v),h=cross(r,v),nrm=len(h)>1e-9?norm(h):[0,1,0];return{pro,nrm,rad:norm(cross(v,nrm))}}
function nodeInfo(s){const n=s.node;if(!n)return null;
  if(!n.burning&&n.b&&n.b!==s.body.name){const legs=predictFrom({b:s.body,r:s.r,v:s.v,t:simT}),x=legState(legs,n.t);if(!x)return null;   // past an SOI change (Q33)
    const[b,r,v]=x,f=nodeFrame(r,v),dvW=add(add(mul(f.pro,n.dv[0]),mul(f.nrm,n.dv[1])),mul(f.rad,n.dv[2]));return{rem:dvW,dvW,rN:r,vN:v,t:n.t,b,f}}
  if(n.burning){const rem=sub(n.dvW,n.applied);return{rem,dvW:n.dvW,rN:s.r,vN:s.v,t:simT,b:s.body}}
  let r,v;
  // on a perturbed orbit the node's state is integrated (same stepper as rails), and kept until something other than
  // gravity changes the craft's motion (kickN) or the node moves; otherwise it's the exact Kepler state
  if(pertNear(s.body,elements(s.r,s.v,s.body.mu))){const k=`${n.t}|${s.body.name}|${s.kickN||0}`;
    if(!n._c||n._c.k!==k||simT<n._c.t0){[r,v]=coastTo(s.body,s.r,s.v,simT,n.t);n._c={k,r,v,t0:simT}}else{r=n._c.r;v=n._c.v}}
  else[r,v]=kepler(s.r,s.v,n.t-simT,s.body.mu);
  const f=nodeFrame(r,v),dvW=add(add(mul(f.pro,n.dv[0]),mul(f.nrm,n.dv[1])),mul(f.rad,n.dv[2]));
  return{rem:dvW,dvW,rN:r,vN:v,t:n.t,b:s.body,f}}
function burnThrust(s){ // full throttle, vacuum, on the engines burning now (or the next stage's): {F: N, md: kg/s}, or null
  let E=activeEngines(s);if(!E.length){const ev=s.events[s.evIdx];if(ev)E=s.parts.filter(p=>p.on&&p.d.kind==='engine'&&ev.ignite.includes(p.seg)&&groupFuel(s,s.grp[p.i])>0)}
  if(!E.length)return null;const Fv=[0,0,0];let md=0;for(const p of E){const d=tdirOf(p),f=p.d.thrust*1000*engK(p);Fv[0]+=f*d[0];Fv[1]+=f*d[1];Fv[2]+=f*d[2];md+=engineMdot(p.d)*engK(p)*1000}return{F:len(Fv),md}}
function nodeBurnTime(s,dv){const B=burnThrust(s);if(!B)return NaN;const{F,md}=B;return s.mass*(1-Math.exp(-dv/(F/md)))/md}
// (flow, Q515) the same through the stages: full throttle, vacuum, each stage of the Δv plan in turn (a strong stage running dry
// into a weak one: the Lunar's 0.16 g upper stage takes ~10× its booster's time for the same m/s). All of them if dv is more
function stagedBurnTime(s,dv){let t=0,rem=dv;for(const x of dvPlan(s,0)){if(!(x.dv>0.5)||!(x.burn>0))continue;
    if(x.dv<rem){t+=x.burn;rem-=x.dv;continue}
    const m1=x.m1||x.m0,ve=x.dv/Math.log(x.m0/m1);return t+x.burn*(1-Math.exp(-rem/ve))/(1-m1/x.m0)}
  return t}
function nodeBurn(s,Y,T,dt){const n=s.node;
  if(!n.burning){if(simT<n.t-(n.est||0)-60)return;n.dvW=nodeInfo(s).dvW;n.applied=[0,0,0];n.burning=true}
  n.applied=madd(n.applied,Y,T/s.mass*dt);const rem=sub(n.dvW,n.applied);
  if(dot(rem,n.dvW)<=0||len(rem)<0.1){s.node=null;s.throttle=0;nodeNext(s);HOOK.msg(s.node?'Maneuver complete — throttle cut; next node is up':'Maneuver complete — throttle cut')}}
// ---- node chains (vehicle session, Q33). s.node is the node being flown (as before); s.nodeQ holds the ones after it, in
// time order. Each node carries the body whose leg it sits on (b, a name; none means the vessel's body when it was placed),
// so a capture burn can be planned before the encounter: the SOI switch keeps the nodes for the new body and drops the old
// body's. nodePlan chains them: coast along the patched-conic legs (predictFrom) to each node, add its Δv in that node's
// frame, carry on from there. The map's dashed plan starts where the last node leaves the craft (nodePlanEnd).
const nodeBody=(s,n)=>n.b?BODIES.find(x=>x.name===n.b)||s.body:s.body;
function nodeNext(s){const q=s.nodeQ||[];s.node=q.length?q.shift():null;if(s.node){s.node.burning=false;s.node._c=null}}
// where the craft is at time t on legs from predictFrom: [body, r, v] in that body's frame (null past the last leg)
function legState(legs,t){for(let i=legs.length-1;i>=0;i--){const L=legs[i];if(t<L.t-1e-6)continue;if(L.endT&&t>L.endT+1e-6)return null;
    const[r,v]=kepler(L.r,L.v,t-L.t,L.b.mu);return[L.b,r,v]}return null}
function nodePlan(s){const all=[s.node,...(s.nodeQ||[])].filter(Boolean);if(!all.length)return[];
  const key=JSON.stringify(all.map(n=>[n.t,n.dv,n.b||null]))+'|'+s.body.name+'|'+(s.kickN||0)+'|'+Math.floor(simT);
  if(s._np&&s._np.key===key)return s._np.out;
  const out=[];let st=null;
  for(let i=0;i<all.length;i++){const n=all[i];let b,r,v;
    if(i===0){const I=nodeInfo(s);if(!I)break;out.push({n,b:I.b,rN:I.rN,vN:I.vN,dvW:I.dvW,t:I.t});st={b:I.b,r:I.rN,v:add(I.vN,I.rem),t:I.t};continue}
    const legs=predictFrom(st),x=legState(legs,n.t);if(!x)break;[b,r,v]=x;if(!n.b)n.b=b.name;
    const f=nodeFrame(r,v),dvW=add(add(mul(f.pro,n.dv[0]),mul(f.nrm,n.dv[1])),mul(f.rad,n.dv[2]));
    out.push({n,b,rN:r,vN:v,dvW,t:n.t});st={b,r,v:add(v,dvW),t:n.t}}
  s._np={key,out};return out}
function nodePlanEnd(s){const P=nodePlan(s);if(!P.length)return null;const L=P[P.length-1];return{b:L.b,r:L.rN,v:add(L.vN,L.dvW),t:L.t}}
// add a node at the next apoapsis of the trajectory after the last node, or, on a leg that ends in an encounter or an
// escape, at the next leg's periapsis (the capture point); the first node goes where nodeAtApoapsis puts it
function nodeAddNext(s){if(!s.node)return null;const e=nodePlanEnd(s);if(!e)return null;const legs=predictFrom(e),L0=legs[0];
  let L=L0;if(L0.endKind&&legs[1])L=legs[1];const el=L.el,b=L.b;
  const t=L===L0?(el.e<1?e.t+timeToNu(el,Math.PI):e.t+300):L.t+Math.max(0,timeToNu(el,0));
  const n={t,dv:[0,0,0],b:b.name};(s.nodeQ=s.nodeQ||[]).push(n);s.nodeQ.sort((a,c)=>a.t-c.t);return n}
// the finite burn: the craft gets lighter as it burns, so it accelerates harder at the end, and the first half of the Δv
// takes more than half the burn time. Starting this long before the node puts the burn's centroid (in Δv) on the node
const nodeLead=(s,dv)=>nodeBurnTime(s,dv/2);
function dvRemaining(s){ // current stage (until the next staging event) and total, vacuum Isp
  const plan=dvPlan(s,0);return{cur:plan.length?plan[0].dv:0,tot:plan.reduce((a,x)=>a+x.dv,0)}}
function analyze(s){ // the what-if cases; each joint keeps its worst load across liftoff and max-q
  const ls=launchSegs(s),saved=fuelArr(s);s.parts.forEach(p=>{p.anaFrac=0;p.anaKind=''});
  const rec=r=>{let cw={frac:0,p:null,kind:''};for(const p of s.parts){if(p.parent&&p.sk1&&p.pfrac>0){const f=p.pfrac/Math.min(certOf(p.sk1),certOf(p.sk2));if(f>cw.frac)cw={frac:f,p,kind:p.pkind}}
    if(p.pfrac>p.anaFrac){p.anaFrac=p.pfrac;p.anaKind=p.pkind}p.pfrac=0}r.cert=cw;return r};
  s.parts.forEach(p=>p.pfrac=0);
  const ful=probe(s,{M:0.6,aoa:4,q:5000,h:3000}),sup=probe(s,{M:1.6,aoa:4,q:5000,h:12000});s.parts.forEach(p=>p.pfrac=0);
  const A=ascentEst(s.stack),own=A.qMax>25000,lift=rec(probe(s,{thr:1})),mq=rec(probe(s,own?{M:Math.max(0.8,A.MQ),aoa:5,q:A.qMax,h:A.hQ,thr:1}:{M:1.2,aoa:5,q:25000,h:9000,thr:1}));mq.q=own?A.qMax:25000;mq.M=own?A.MQ:1.2;mq.own=own;   // Q347: a fast rocket's own max-q
  s.parts.forEach(p=>{if(ls.includes(p.seg)&&p.res.fuel!=null)p.res.fuel=0});const emp=probe(s,{M:0.6,aoa:4,q:5000,h:3000});s.parts.forEach((p,i)=>{if(p.res.fuel!=null)p.res.fuel=saved[i]});
  geom(s);return{ful,emp,sup,lift,mq,ctl:controlReport(s),air:airSep(s.stack)}}
// Later stages in the air (vehicle, QUEUE Q342 / PLAYTEST #82): a stage that lights while there's still air must hold its own
// course there. A small first stage drops the upper one at 30-odd km and 10+ kPa, and an upper stage with a wide fairing up
// front (centre of pressure well ahead of its centre of mass) goes end over end. Where each stage starts comes from a point
// mass flown on the standard ascent (vertical to 200 m, flat by 38 km, the procedures' and the hand-flown profile) with
// dvPlan's stages and the ship's drag; then that stage, as it flies (what's dropped gone, a fairing jettisoned before it
// gone), is probed holding 5° off the airflow at that q, burning: it flips if that needs more than AUTH_MAX × the steering it
// has (wheels, gimbals, steerable fins at that q). Measured by flying (notes/vehicle.md § v1.152, v1.164, v1.165): separated
// pointing prograde it sits near 0° and almost anything holds; held 6–11° off its path (the pitch program in attitude hold)
// the steering decides. Since the SAS cancels the air's torque as it comes (v1.165), going over "too fast to catch" is gone.
// Only a fresh stage: boosters dropping off a core that's already lit and steering don't count. It also flips if holding 5°
// off fills its wheels before the air thins (airStore), unless it's stable there (vane: it turns into the airflow instead).
// [{k, h, q, M, holds, vane, why: 'auth' | 'store', tau, auth, cal, lam, load,
// lp, hmax, need, fill, lim}].
const AUTH_MAX=1.5;
// The standard ascent as a point mass (vehicle, Q342/Q347): vertical to 200 m, flat by 38 km (the procedures' and the
// hand-flown profile), dvPlan's steps with thrust from each step's vacuum and sea-level exhaust speeds by pressure, the
// ship's drag table. {qMax, hQ, MQ: the peak dynamic pressure and where, starts: [{ev, h, q, M}] each fresh stage lighting
// above 1 kPa}. Cached on the design (the Assembly asks on every edit, the Rollout again).
// (flow, Q434; PLAYTEST #109) its pitch, degrees above the horizon at height h: the 200 m and 38 km scale with the air
// (Tellus's 100 km: 286 m and 54 km)
function ascentPitch(b,h){const AS=(b.atm||7e4)/7e4,f=clamp((h-200*AS)/(38000*AS-200*AS),0,1);return 90*(1-Math.pow(f,0.6))}
// The navball's turn marker: where the nose should be now on the standard ascent, while climbing through the air until the
// apoapsis is 10 % above it. Toward where the craft already goes over the ground (from 20 m/s across), else where the nose
// leans, else east. (Q485, PLAYTEST #121) Then the rest of the way to orbit: coast to the apoapsis, the marker waiting on the
// horizon, and from half the burn before it (through the stages: stagedBurnTime), burn there toward a circular orbit (the
// procedure's 'circ' aim, lifted to hold the height for a weak stage, Q515) until the periapsis is out of the air. null when there's nothing to fly. {ph: 'climb' | 'coast' | 'burn', p: pitch (deg), u: the
// direction, nose: the nose's pitch now (deg), dv: m/s to a circular orbit at the apoapsis (coast) or here (burn), tAp: s to
// the apoapsis, tb: the burn's length (s)}
const GUIDE_BURN=new WeakSet(),GUIDE_COAST=new WeakSet();   // craft past the climb (until the apoapsis sinks back into the air,
// drag low in it) and craft whose burn has begun (it stays a burn: the apoapsis wanders as the orbit rounds out)
// the ◇'s angle-of-attack budget (flow, Q482): from Mach GUIDE_M (faded in from half a Mach below) it keeps q·α under GUIDE_QA (Pa·degrees: 36 kPa·°, 3° at
// 12 kPa). Swept on every orbital preset (notes/flow.md § v1.241): gated lower, it pins the ◇ to a near-vertical prograde and
// the turn never starts (the Heavy, TV Satellite, Beeper); from Mach 3 it costs ~15–30 m/s and keeps every stage pointed
const GUIDE_M=3,GUIDE_QA=36000;
// (flow, Q515) the burn's height hold: the height it steers to (GUIDE_H, per craft: the apoapsis when it began, at least the
// air's top), burns paused for a coast (GUIDE_REST) and the spare time (s) a low burn needs to pause, within GUIDE_DV m/s of
// circular the ◇'s across part fades, the hold's time constant (s), the fastest climb or sink it asks (m/s), the steepest aim
const GUIDE_H=new WeakMap(),GUIDE_REST=new WeakSet(),GUIDE_TW=20,GUIDE_DV=50,GUIDE_TAU=40,GUIDE_VR=150,GUIDE_PMAX=60*Math.PI/180;
function turnGuide(s){const b=s.body;if(!b.atm||s.landed||!s.alive)return null;const h=len(s.r)-b.R,f=localFrame(s.r),el=elements(s.r,s.v,b.mu),
  flat=x=>sub(x,mul(f.up,dot(x,f.up))),Y=qrot(s.q,[0,1,0]),nose=Math.asin(clamp(dot(Y,f.up),-1,1))*180/Math.PI;
  const burning=GUIDE_BURN.has(s);   // (Q515) a begun burn stays a burn: its apoapsis dips into the air and back as the orbit rounds out
  if(!burning&&el.ap-b.R<=b.atm*(GUIDE_COAST.has(s)?1:1.1)){GUIDE_COAST.delete(s);if(dot(s.v,f.up)<=0&&!(s.thrust>0))return null;   // past the profile's end, level until then; sinking under power (a turn too flat, Q483) it stays
    const va=sub(s.v,surfVel(b,s.r)),vs=flat(va),ny=flat(Y),hd=len(vs)>20?norm(vs):len(ny)>0.02?norm(ny):f.e,r=ascentPitch(b,h)*Math.PI/180;
    let u=add(mul(hd,Math.cos(r)),mul(f.up,Math.sin(r)));
    // (Q515) levelling off in the air under power (Q483's 'level'), the profile's flat end says nothing: the ◇ lifts to the
    // burn's height hold, steering to 10 % over the air. On a climb that turned in time the path rises faster than it asks
    if(h>0.4*b.atm){const ph=guideHold(s,f,h,b.atm*1.1);if(ph>r)u=add(mul(hd,Math.cos(ph)),mul(f.up,Math.sin(ph)))}
    // (Q482, PLAYTEST #120) past Mach 3 the ◇ stays within GUIDE_QA / q degrees of the surface prograde: the profile ran ~7°
    // below it at 35 km, and a stage lit there (the Passenger Orbiter's, no fins) flipped. q·α is what turns a craft
    const q=0.5*density(b,h)*dot(va,va),sp=len(va),w=clamp((sp/SND(h)-GUIDE_M+0.5)/0.5,0,1),lim=q>0&&w>0?GUIDE_QA/(q*w)*Math.PI/180:Infinity;   // faded in over Mach 2.5–3: the ◇ never jumps
    if(lim<Math.PI){const pr=mul(va,1/sp),a=Math.acos(clamp(dot(u,pr),-1,1));if(a>lim)u=norm(add(mul(pr,Math.sin(a-lim)),mul(u,Math.sin(lim))))}
    return{ph:'climb',p:Math.asin(clamp(dot(u,f.up),-1,1))*180/Math.PI,u,nose}}
  if(el.e>=1||el.pe-b.R>b.atm||!(len(flat(s.v))>1)){if(el.pe-b.R>b.atm){GUIDE_BURN.delete(s);GUIDE_COAST.delete(s);GUIDE_REST.delete(s);GUIDE_H.delete(s)}return null}   // in orbit (done: a later fall is a climb's again), or not going round
  const vr=dot(s.v,f.up);if(burning&&vr<=0&&!(s.thrust>0)&&h<b.atm)return null;   // a burn given up, falling back into the air
  GUIDE_COAST.add(s);
  const vAp=Math.sqrt(b.mu*(2/el.ap-1/el.a)),need=Math.sqrt(b.mu/el.ap)-vAp,tb=stagedBurnTime(s,need)||0,tAp=timeToNu(el,Math.PI),
    hz=norm(flat(s.v)),d=sub(mul(hz,Math.sqrt(b.mu/len(s.r))),s.v);
  // a burn begun low (in the air, under 90 % of the height it steers to) that has put the apoapsis there and 10 % over the
  // air, with time to spare, waits again to burn at the top, until drag pulls the apoapsis back into the air; never back to the climb
  const H0=GUIDE_H.get(s),rest=GUIDE_REST.has(s),apH=el.ap-b.R,
    wait=vr>0&&tAp>tb/2&&(!burning||rest&&apH>b.atm||h<0.9*H0&&apH>=Math.max(H0,1.1*b.atm)&&tAp>tb/2+GUIDE_TW);
  if(wait){if(burning)GUIDE_REST.add(s);return{ph:'coast',p:0,u:hz,nose,dv:need,tAp,tb}}
  if(!burning||rest){GUIDE_BURN.add(s);GUIDE_REST.delete(s);GUIDE_H.set(s,Math.max(el.ap-b.R,b.atm))}
  // (Q515) the burn holds the height: the 'circ' aim's pitch, or, when that isn't enough, the pitch whose thrust upward
  // offsets the sink (gravity less the centripetal part) and steers to the height the burn began at (its apoapsis, at
  // least the air's top): on a strong stage the 'circ' aim already holds and stays; a weak one (the Lunar's, 0.16 g) noses up
  // instead of sinking back into the air. Never more than GUIDE_PMAX: some of the thrust always goes across
  // across: forward, less within GUIDE_DV m/s of circular here (it toggled forward / back there), back past it; still at most GUIDE_PMAX
  const pd=Math.asin(clamp(dot(norm(d),f.up),-1,1)),ph=guideHold(s,f,h,GUIDE_H.get(s)),k=clamp(dot(d,hz)/GUIDE_DV,-1,1),
    pu=clamp(Math.atan2(Math.sin(ph),Math.abs(k)*Math.cos(ph)),-GUIDE_PMAX,GUIDE_PMAX),u=ph>pd?add(mul(hz,(k<0?-1:1)*Math.cos(pu)),mul(f.up,Math.sin(pu))):norm(d);
  return{ph:'burn',p:Math.asin(clamp(dot(u,f.up),-1,1))*180/Math.PI,u,nose,dv:len(d),tAp,tb}}
// (Q515) the pitch (rad) whose thrust upward, at full throttle, offsets the sink (gravity less the centripetal part) and steers
// toward height H (climbing or sinking at most GUIDE_VR m/s), at most GUIDE_PMAX; -Infinity with no engine to burn
function guideHold(s,f,h,H){const b=s.body,B=burnThrust(s),A=B?B.F/s.mass:0;if(!(A>0))return -Infinity;
  const vr=dot(s.v,f.up),rr=len(s.r),vh=len(sub(s.v,mul(f.up,vr))),
    aV=b.mu/(rr*rr)-vh*vh/rr+(clamp((H-h)/GUIDE_TAU,-GUIDE_VR,GUIDE_VR)-vr)/(GUIDE_TAU/2);
  return Math.asin(clamp(aV/A,-1,Math.sin(GUIDE_PMAX)))}
// (flow, Q483; PLAYTEST #119, Q474's sweep) too flat, too low: a hand climb that levels off inside the air builds orbital
// speed there and the pod cooks (flat by 43 km instead of 54 the Orbiter and the Lunar burn up at 45–60 km, Mach 9), or it
// sinks back. Two signs, burning, fast (Mach 1.5+) and below 65 % of the air, not yet in orbit: 'turn', the path's pitch
// more than TURN_FLAT° under the standard profile's (ascentPitch) at this height (the turn itself too flat, seen from ~10
// km); 'level', the apoapsis still in the air and under FLAT_TAP s away from Mach 3 (levelling off in it: what a slower
// upper stage shows instead). On the standard climb of the Orbiter, Lunar, Satellite and Heavy the path stays within 0.1°
// and the apoapsis in the air never comes nearer than 52 s; every climb that fell or burned up passed under 25 s with the
// pod at 58–84 %. Each clears under half its threshold (the time: over 45 s). null, or {why, def: degrees under the
// profile, tAp: s to an apoapsis in the air}
const TURN_FLAT=4,FLAT_TAP=35,FLAT_ON=new WeakMap();
function turnFlat(s){const b=s.body;if(!b||!b.atm||s.landed||!s.alive||!(s.thrust>0)){if(s)FLAT_ON.delete(s);return null}
  const h=len(s.r)-b.R,f=localFrame(s.r),va=sub(s.v,surfVel(b,s.r)),sp=len(va),M=sp/SND(h),el=elements(s.r,s.v,b.mu);
  if(h>0.65*b.atm||M<1.5||el.pe-b.R>b.atm){FLAT_ON.delete(s);return null}
  const def=ascentPitch(b,h)-Math.asin(clamp(dot(va,f.up)/sp,-1,1))*180/Math.PI,
    tAp=el.e<1&&el.ap-b.R<b.atm&&M>=3?(dot(s.v,s.r)>0?timeToNu(el,Math.PI):0):Infinity;
  const was=FLAT_ON.get(s),why=def>TURN_FLAT?'turn':tAp<FLAT_TAP?'level':was==='turn'&&def>TURN_FLAT/2||was==='level'&&tAp<45?was:null;
  if(why)FLAT_ON.set(s,why);else FLAT_ON.delete(s);
  return why?{why,def,tAp}:null}
// (flow, QUEUE Q538; from Q537) a spent stage still attached: the next staging event is a drop, and everything it would drop
// is dry (an engine there was lit, none of them can draw fuel, no fuel left in its tanks). Nothing still burning goes with
// it, and a stage never lit (fuel in it) isn't "spent". A hand flight, launched and off the ground. null, or {i: the event,
// what: the staging list's name for it, many: them / it}. Q537: the Crewed Lunar's four dry boosters (~10 t) kept through
// the core's last 62 s level the climb off in the air.
function spentStage(s){if(!s||!s.alive||s.landed||s.proc||!s.rec||!s.rec.launched)return null;const ev=s.events[s.evIdx];
  if(!ev||!ev.decouple.length)return null;const drop=s.parts.filter(p=>p.on&&ev.decouple.includes(p.seg));if(!drop.length)return null;
  const eng=drop.filter(p=>p.d.kind==='engine'&&s.segs[p.seg].ignited);if(!eng.length)return null;
  if(eng.some(p=>groupFuel(s,s.grp[p.i])>1e-9)||drop.some(p=>(p.res.fuel||0)>1e-6))return null;
  return{i:s.evIdx,what:s.segs[ev.decouple[0]].label.split(' (')[0],many:ev.radial||ev.decouple.length>1}}
// the cue: dry for DRY_WAIT s of flight time (a pilot staging at burnout never sees it), then lit until staged; say: the
// first time for this event on this ship (the one line in the message area, once per stage)
const DRY_WAIT=2,DRY_C=new WeakMap();
function spentCue(s){const d=spentStage(s);let c=DRY_C.get(s);if(!c)DRY_C.set(s,c={i:-1,t0:0,said:[]});
  if(!d){c.i=-1;return null}if(d.i!==c.i){c.i=d.i;c.t0=simT}if(simT-c.t0<DRY_WAIT)return null;
  const say=!c.said.includes(d.i);if(say)c.said.push(d.i);return{...d,say}}
let ASC_C={key:null,v:null};
function ascentEst(stack){const key=JSON.stringify(stack);if(ASC_C.key===key)return ASC_C.v;const v=ascentRun(stack);ASC_C={key,v};return v}
function ascentRun(stack){const out={qMax:0,hQ:0,MQ:0,starts:[]};if(!stack)return out;
  const s0=newShip(stack),P0=dvPlan(s0,0),P1=dvPlan(newShip(stack),1),P=P0.map((x,i)=>({...x,dvA:(P1[i]||x).dv})).filter(x=>x.dv>0.5);if(!P.length)return out;
  const fresh=(a,b)=>s0.events.slice(a,b).some(e=>e.ignite.length);   // a stage newly lit between plan steps a and b
  const tab=dragTable(s0,0),mu=TELLUS.mu,R=TELLUS.R,starts=out.starts;let x=0,h=0,vx=0,vh=0,cur=null,tq=0;
  // thrust from each stage's mass flow and its exhaust speed in vacuum and at sea level (from the two plans), by the pressure
  for(let i=0;i<P.length;i++){const st=P[i],m1=st.m1||st.m0,T=st.burn,lr=Math.log(st.m0/m1),md=1000*(st.m0-m1)/T;if(!(T>0)||!(lr>0))break;
    const veV=st.dv/lr,veA=st.dvA/lr,dt=Math.max(0.2,T/600);
    for(let t=0;t<T;t+=dt){const m=1000*(st.m0+(m1-st.m0)*t/T),Fn=md*(veV+(veA-veV)*density(TELLUS,h)/TELLUS.rho0),pit=ascentPitch(TELLUS,h)*Math.PI/180,sp=Math.hypot(vx,vh),
      rho=density(TELLUS,h),Mc=sp/SND(h),cda=tab[Math.min(tab.length-1,Math.round(Mc*2))],D=0.5*rho*sp*sp*cda,g=mu/((R+h)*(R+h));
      vx+=(Fn*Math.cos(pit)-(sp>0?D*vx/sp:0))/m*dt;vh+=(Fn*Math.sin(pit)-(sp>0?D*vh/sp:0))/m*dt-g*dt+vx*vx/(R+h)*dt;h=Math.max(0,h+vh*dt);x+=vx*dt;
      const qq=0.5*density(TELLUS,h)*(vx*vx+vh*vh);if(qq>out.qMax){out.qMax=qq;out.hQ=h;out.MQ=Math.hypot(vx,vh)/SND(h)}
      if(cur){tq+=dt;if(tq>=1){tq-=1;if(qq<300)cur=null;else cur.qs.push(qq)}}}   // a fresh stage's q, each second until the air thins (airStore)
    const sp=Math.hypot(vx,vh),q=0.5*density(TELLUS,h)*sp*sp;if(q<1000||i===P.length-1)break;cur=null;if(fresh(P[i].ev,P[i+1].ev)){cur={ev:P[i+1].ev,h,q,M:sp/SND(h),qs:[]};tq=0;starts.push(cur)}}
  return out}
// The wheels' storage over the stage's time in thick air (vehicle, Caio's satellites, 2026-10-13). Held off its path an unstable
// stage needs a steady torque; the wheels give it and the gimbal and steerable fins only unload them, up to half of what they
// can give (physStep's dump), so a torque past that fills the wheels. Flown: a fairing satellite on a 4 t upper stage that
// lights at 25 km went over 5° below prograde when its wheels filled (~70 s in), though its torque was in hand; on a 2 t stage
// lighting at 33 km the same satellite held 10° below prograde and went over at ~10.5° off on the pitch program. Taken here: the
// air's torque and the fins' authority go with q along the standard ascent after it lights (ascentRun's qs, each second); the
// gimbal's stays. need(α): the momentum the wheels take holding α° off the airflow until the air thins; fill: seconds to fill
// them at 5° (Infinity if they don't); lim: the most it holds off its path (this and AUTH_MAX), degrees, ≤ 30.
function airStore(r,S1,hmax){const qs=S1.qs&&S1.qs.length?S1.qs:[S1.q],g=0.5*r.gim;
  const run=a=>{let H=0,t=Infinity;for(let i=0;i<qs.length;i++){const k=qs[i]/S1.q;H+=Math.max(0,(r.tau*a/5-0.5*r.fin)*k-g);if(H>hmax&&t===Infinity)t=i+1}return{H,t}};
  let lim=0;for(let a=0.5;a<=30;a+=0.5){if(run(a).H>hmax||r.tau*a/5>AUTH_MAX*r.auth)break;lim=a}
  return{need:a=>run(a).H,lim,fill:run(5).t}}
function airSep(stack){if(!stack)return[];const starts=ascentEst(stack).starts;
  if(!starts.length)return[];
  const out=[];for(const S1 of starts){const s=newShip(stack),on=s.parts.map(()=>true),lit=[];let k=0;
    for(const e of s.events.slice(0,S1.ev)){for(const g of e.decouple)s.parts.forEach((p,i)=>{if(p.seg===g)on[i]=false});
      for(const i of e.fair||[]){const p=s.parts[i];if(p&&p.profF){p.fj=true;p.xm=0}}
      if(e.ignite.length){k++;lit.push(...e.ignite)}}
    S1.k=S1.ev;s.parts.forEach((p,i)=>p.on=on[i]);geom(s);rebuildShape(s);   // k: the staging list's number for the event that lights it
    const segs=lit.filter(g=>s.parts.some(p=>p.on&&p.seg===g&&p.d.kind==='engine'));s.parts.forEach(p=>p.pfrac=0);
    const r=probe(s,{M:S1.M,aoa:5,q:S1.q,h:S1.h,thr:1,segs});let lp=null,load=0;for(const p of s.parts)if(p.on&&p.parent&&p.pfrac>load){load=p.pfrac;lp=p}
    const c=probe(s,{M:S1.M,aoa:4,q:5000,h:S1.h});
    // how fast it would go over if nothing steered: an unstable airframe's divergence rate, √(dM/dα / I) (1/s)
    const cal=(c.ycm-c.ycp)/(2*s.radius),lam=cal<0?Math.sqrt(r.tau/(5*Math.PI/180)/Math.max(s.I[0],s.I[2])):0;
    // a stable stage there (Q439) can't go over: short of steering, or its wheels full, the air turns it back along its path
    // (it weathervanes, as the Control block says). Flown: 2 m fins low on the fairing satellite's 2 t stage, +0.16 calibers,
    // holding 5° off needs 12 kN·m, has 5.3: 4° off after separating; the same fins higher, −0.19, end over end
    const st=airStore(r,S1,s.hmax),over=r.tau>AUTH_MAX*r.auth||st.need(5)>s.hmax,vane=cal>=0&&over,short=!vane&&r.tau>AUTH_MAX*r.auth,full=!vane&&!short&&over;
    out.push({...S1,holds:!short&&!full,vane,why:short?'auth':full?'store':'',tau:r.tau,auth:r.auth,cal,lam,load,lp:lp&&`${lp.d.name} / ${lp.parent.d.name}`,fair:s.parts.some(p=>p.on&&p.profF&&!p.fj),wheel:s.torque,
      hmax:s.hmax,need:st.need(5),fill:st.fill,lim:st.lim,fin:r.fin})}
  return out}

// ---- impact prediction: a point mass with this vessel's real drag, flown forward from now. Vacuum legs are exact Kepler; in
// the air it integrates drag from a CdA(Mach) table measured by the aero pass at the angle the vessel is holding to the
// airflow right now (5° bins), plus the parachute rules. The path is kept in the planet's rotating frame.
// R21: the cache holds while the outline aeroPass reads is the same object: rebuildShape makes a new s.lines whenever it
// changes (a fairing jettisoned, bay doors opening or done closing, a stage dropped); the part count alone missed the first two
function dragTable(s,aoa){const A=Math.round(aoa/5)*5,key=s.parts.filter(p=>p.on).length+':'+A;if(s.dragTab&&s.dragTab.key===key&&s.dragTab.lines===s.lines)return s.dragTab.tab;const ar=A*Math.PI/180;
  const tab=[],ca=s.chuteA,saved=s.parts.map(p=>[p.F.slice(),p.L.slice(),p.Q]);s.chuteA=0;geom(s);
  for(let M=0;M<=12.01;M+=0.5){for(const p of s.parts){p.F=[0,0,0];p.L=[0,0,0]}const v=Math.max(M,0.05)*SND(5000),rho=0.5;
    const vb=[v*Math.sin(ar),v*Math.cos(ar),0];aeroPass(s,vb,[0,0,0],rho,M,false);let F=[0,0,0];for(const p of s.parts)if(p.on)F=add(F,p.F);
    tab.push(Math.max(0,-dot(F,vb)/v)/(0.5*rho*v*v))}   // the drag component only; lift from a trim angle is not modelled
  s.chuteA=ca;s.parts.forEach((p,i)=>{p.F=saved[i][0];p.L=saved[i][1];p.Q=saved[i][2]});s.dragTab={key,lines:s.lines,tab};return tab}
// generic fall: a point mass from (r,v,t) with drag rate per unit speed kdrag(h,sp,rho,r,t) (1/m), to the ground or never
function fall(b,r,v,t,kdrag){
  const mu=b.mu,top=b.R+(b.atm||bodyTop(b)),path=[],pathT=[],keep=(r,t)=>{path.push(toPF(b,r,t));pathT.push(t)},r0=r,v0=v,t0=t;r=r.slice();v=v.slice();let dt0=0,tAir=null;   // pathT: each point's time (Q266); tAir: when it enters the air, falling (Q489)
  const el=elements(r,v,mu);if(el.pe>top)return null;
  if(len(r)>top+1){const c=(el.p/top-1)/el.e;if(!(c>=-1&&c<=1))return null;const dt=timeToNu(el,-Math.acos(c));if(!(dt>=0))return null;dt0=dt;   // R22: outbound on an escape the crossing is behind it (cruiseStep's guard)
    for(let k=1;k<=24;k++){const[rr]=kepler(r,v,dt*k/24,mu);keep(rr,t+dt*k/24)}[r,v]=kepler(r,v,dt,mu);t+=dt;tAir=t}
  else keep(r,t);   // (Q489) already in the air: the path starts at the ship
  if(!b.atm&&pertNear(b,el)){const tEnd=t+2*(dt0>0?dt0:0)+600;r=r0.slice();v=v0.slice();t=t0;path.length=0;pathT.length=0;let k=0;   // perturbed: the same stepper as rails
    const up=(r,t)=>len(r)-b.R>(len(r)<top?groundAlt(b,toPF(b,r,t)):-Infinity);   // (Q91) above the ground, not the sphere
    while(t<tEnd&&up(r,t)){const{lim,sp,pa,hP}=coastPlan(b,r,v,t,elements(r,v,mu),b.R),h=Math.min(Math.max(0.05,0.25*lim/sp),hP,tEnd-t);[r,v]=coastStep(b,r,v,t,h,pa);t+=h;if(++k%8===0)keep(r,t)}
    if(up(r,t))return null;return{t,pf:toPF(b,r,t),v:len(sub(v,surfVel(b,r))),path,pathT,b,tAir:t}}   // (Q489) no air: the map's orbit line goes to the ground itself
  if(!b.atm&&b.ground){   // (Q91) relief: down the exact arc from the shell to where it meets the ground (slopes up to ~50°), then bisected
    const r1=r,v1=v,gap=tt=>{const[rr]=kepler(r1,v1,tt,mu);return len(rr)-b.R-groundAlt(b,toPF(b,rr,t+tt))},sp=len(v1);let lo=0,g=gap(0),hi=null;
    if(g<=0)return{t,pf:toPF(b,r,t),v:len(sub(v,surfVel(b,r))),path,pathT,b,tAir:t};
    for(let k=0,tt=0;k<20000;k++){tt+=Math.max(0.02,g/(1.2*sp));const[rr,vv]=kepler(r1,v1,tt,mu);if(len(rr)>top+1&&dot(rr,vv)>0)return null;g=len(rr)-b.R-groundAlt(b,toPF(b,rr,t+tt));
      if(g<=0){hi=tt;break}lo=tt;if(k%4===0)keep(rr,t+tt)}
    if(hi==null)return null;for(let k=0;k<30;k++){const m=(lo+hi)/2;if(gap(m)>0)lo=m;else hi=m}
    [r,v]=kepler(r1,v1,hi,mu);t+=hi;keep(r,t);return{t,pf:toPF(b,r,t),v:len(sub(v,surfVel(b,r))),path,pathT,b,tAir:t}}
  if(!b.atm)return{t,pf:toPF(b,r,t),v:len(sub(v,surfVel(b,r))),path,pathT,b,tAir:t};
  let kd=0;   // drag rate (1/s) at the last evaluation: the step must stay well under its time constant, or a chute makes it ring
  const acc=(r,v)=>{const rl=len(r),h=rl-b.R,rho=density(b,h),va=sub(v,surfVel(b,r)),sp=len(va);let a=mul(r,-mu/(rl*rl*rl));kd=0;
    if(rho>0&&sp>0.1){kd=0.5*rho*sp*kdrag(h,sp,rho,r,t);a=madd(a,va,-kd)}return a};
  let i=0;for(;i<40000;i++){const h=len(r)-b.R;if(h<=0||h<bodyTop(b)&&h<=groundAlt(b,toPF(b,r,t)))break;acc(r,v);const sp=len(v),dt=Math.min(clamp(h/Math.max(sp,1)/40,0.02,2),0.3/Math.max(kd,1e-9));
    const a1=acc(r,v),rm=madd(r,v,dt/2),vm=madd(v,a1,dt/2),a2=acc(rm,vm);r=madd(r,vm,dt);v=madd(v,a2,dt);t+=dt;
    if(i%8===0)keep(r,t);
    if(len(r)>top+10&&dot(r,v)>0){ // climbing out of the air: coast the vacuum arc exactly and come back in (or never)
      const e2=elements(r,v,mu);if(e2.pe>top)return null;const c=(e2.p/(top-1)-1)/e2.e;if(!(c>=-1&&c<=1))return null;const dt=timeToNu(e2,-Math.acos(c));
      for(let k=1;k<=24;k++){const[rr]=kepler(r,v,dt*k/24,mu);keep(rr,t+dt*k/24)}[r,v]=kepler(r,v,dt,mu);t+=dt;if(tAir==null)tAir=t}}
  return{t,pf:toPF(b,r,t),v:len(sub(v,surfVel(b,r))),path,pathT,b,tAir:tAir??t0,capped:i>=40000}}   // capped: still up when the steps ran out (a slow decay), not an impact
function predictImpact(s,sg=0,st=null){   // st: {b, r, v, t} to fall from instead of now (flow, Q488: where a node leads)
  if(s.landed||!s.alive)return null;const b=st?st.b:s.body;
  const Y=qrot(s.q,[0,1,0]),va0=sub(s.v,surfVel(b,s.r)),aoa=len(va0)>1?Math.acos(clamp(dot(va0,Y)/len(va0),-1,1))*57.2958:0,tab=b.atm?dragTable(s,aoa):[0,0],m=s.mass;
  const cdA=M=>{const x=clamp(M/0.5,0,tab.length-1.001),i=Math.floor(x);return tab[i]+(tab[i+1]-tab[i])*(x-i)},pe=sg&&b===TELLUS?predErr(s):0;
  const f=fall(b,st?st.r:s.r,st?st.v:s.v,st?st.t:simT,(h,sp,rho,r,t)=>{let A=cdA(sp/SND(h));if(s.chute&&s.chutePart&&s.chutePart.on&&rho>0.03)A+=Math.min(sp<250&&mainChuteOK(b,h,r,t)?600:sp<400?6:0,CHUTE_G*G0*m/(0.5*rho*sp*sp+1));return A/m*(b===TELLUS?1+sg*(atmU(h)+pe):1)});
  return f&&f.capped?null:f}   // (flow, Q266) a slow decay that outlasts the steps isn't an impact: no X, no path round the planet   // pe: the compute era's prediction error (economy)
// (flow, Q489; PLAYTEST #126) the fall as the map draws it: one line on from where the orbit line stops (the top of the air,
// falling; or the ship, already falling in it) to the ground, each point where it will be at its own time (pathT), in the
// planet's non-rotating frame like the orbit line, not "over the ground as it is now" (toPF), which repeated the vacuum arc
// and bent away from it as the planet turned. Ends at the impact point on the ground as the ground will be then. Points are
// relative to the body's centre. tMin: drop what comes before (a slow decay's earlier turns). end/tEnd/pf: where Q488's
// landing verdict goes.
function fallLine(f,tMin=-Infinity){if(!f||!f.path)return null;const b=f.b,T=f.pathT,t0=Math.max(f.tAir??-Infinity,tMin),pts=[],ts=[];
  for(let i=0;i<f.path.length;i++)if(T[i]>=t0-1e-6&&T[i]<f.t){pts.push(fromPF(b,f.path[i],T[i]));ts.push(T[i])}
  const end=fromPF(b,f.pf,f.t);pts.push(end);ts.push(f.t);return{b,pts,ts,end,tEnd:f.t,pf:f.pf}}
// debris falls with the same simple drag stepDebris gives it (2.5 m² tumbling)
const debrisImpact=d=>fall(d.body,d.r,d.v,simT,()=>2.5/d.mass);

