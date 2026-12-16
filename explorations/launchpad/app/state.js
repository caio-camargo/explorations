// app/state.js — app state. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ============================================================ app state
let player=null,recTape=null,impact=null,impT=0,mode='editor',view='flight',warpIdx=0,physAcc=0,predCache=null,planCache=null,warpTo=null,ndStep=10,mapUI={pick:[],handles:[],node:null};
const WARPS=[1,2,4,10,50,100,1000,10000,100000];
let stackDef=JSON.parse(JSON.stringify(PRESETS.Orbiter)),shipMesh=null;
// smoke puffs, anchored to the planet (they hang in the air the rocket flew through). Visual only: not part of the sim or tapes.
const smoke=[];let smokeAcc=0;const WIND=[3.5,0,-2];   // planet-fixed m/s: a light breeze that shears the column as it ages
// the ground cloud: while a plume reaches the ground, puffs at a steady rate (∝ how much jet arrives). On the pad they
// pour out of the flame channel's mouth (and a few spill over the deck); elsewhere they ring the impact point.
let gSmokeAcc=0;
function emitGroundSmoke(dt){const t=curSite(),F=siteFrame(t.u),pp=padPF(),spf=toPF(TELLUS,S.r,simT),onPad=len(sub(spf,pp))<300,pa=pressure(TELLUS,len(S.r)-TELLUS.R);
  for(const e of activeEngines(S)){const sp=SPOOL.get(e),thr=sp?sp.k:S.throttle,L=plumeShape(e.d,thr,pa)[2],
      nz=toPF(TELLUS,add(S.r,qrot(S.q,[e.pos[0]-S.cm[0],e.y0-S.cm[1],e.pos[2]-S.cm[2]])),simT),hn=len(nz)-groundR(TELLUS,nz),w=thr*sstep(L*1.15,L*.35,hn);
    if(w<.02)continue;gSmokeAcc+=dt*30*w*Math.max(.6,e.d.exit/.55);
    while(gSmokeAcc>1){gSmokeAcc-=1;if(smoke.length>2500)smoke.shift();const R=Math.random;let pf,s0=2.5+2*R();
      if(onPad&&R()<.8)pf=add(pp,add(add(mul(F.e,(R()-.5)*7),mul(F.up,1+R()*3)),mul(F.s,26+R()*14)));
      else{const up=norm(nz),X=norm(cross(up,Math.abs(up[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,up),a=R()*6.283,rr=e.d.exit*(5+6*R())+(onPad?3:0);
        pf=add(mul(up,len(nz)-hn+1+R()*1.5),add(mul(X,Math.cos(a)*rr),mul(Z,Math.sin(a)*rr)));s0*=.7}
      smoke.push({pf,t0:simT,s0,grow:6+4*R(),a0:.5,life:40+30*R(),rise:1+1.5*R(),seed:R()*97})}}}
// (Q566; PLAYTEST #161, Caio: "the player should be able to see the full smoke trail from the launch pad as the rocket
// leaves the atmosphere") The trail's puffs live TRAIL_LIFE (7–9 min: an ascent leaves the air in 3–5), and the list
// can hold the whole trail because old puffs are thinned as they widen: laid 0.9 m apart off the pad, a puff is 30 m
// across half a minute later and most of its neighbours add nothing. trailThin walks the trail in the order it was laid
// and retires (q.kt: a 3 s fade, drawSmoke) a puff when its two neighbours are within TRAIL_GAP of a puff's radius of
// each other, so no step along the trail ever grows past that (dropping against the last one kept left holes of 2 radii).
const TRAIL_LIFE=420,TRAIL_GAP=.6,SMOKE_MAX=6000;let thinAcc=0;
function trailThin(list,t){let L=null,Ls=0,P=null,Ps=0,n=0;for(const q of list){if(!q.tr||q.kt)continue;const sz=q.s0+q.grow*Math.sqrt(Math.max(0,t-q.t0));
    if(!L){L=q;Ls=sz;continue}if(P){const dx=q.pf[0]-L.pf[0],dy=q.pf[1]-L.pf[1],dz=q.pf[2]-L.pf[2],m=TRAIL_GAP*Math.min(sz,Ls,Ps);
      if(dx*dx+dy*dy+dz*dz<m*m){P.kt=t;n++}else{L=P;Ls=Ps}}   // P goes only if the step it leaves (L to q) is still under the gap
    P=q;Ps=sz}return n}
// a full list gives up a puff that is already fading before it gives up the oldest, which is the trail's pad end
function smokeDrop(list){const i=list.findIndex(q=>q.kt);if(i<0)list.shift();else list.splice(i,1)}
function emitSmoke(dt){thinAcc+=dt;if(thinAcc>=.5){thinAcc=0;trailThin(smoke,simT)}if(mode==='flight'&&S.alive&&S.lesT>0)emitLesSmoke(dt);if(mode!=='flight'||!S.alive||S.thrust<=0||S.body!==TELLUS)return;const h=len(S.r)-TELLUS.R,rho=density(TELLUS,h);if(rho<0.006)return;   // (Q319, B2.6) a longer contrail: to ~33 km (was 0.02, ~26 km); (Q645) fading out from ~24 km: at full strength to the last, the fast ship's huge puffs were a wide pale cloud under the plume just before space
  emitGroundSmoke(dt);
  // spaced by distance, not time: puffs born bigger the faster we go and laid ~70 % of a width apart, so the column stays solid
  const sp=len(sub(S.v,surfVel(TELLUS,S.r))),s0=2.5+sp*.035,gap=Math.max(.008,.35*s0/Math.max(sp,1));smokeAcc+=dt;
  while(smokeAcc>gap){smokeAcc-=gap;for(const e of activeEngines(S)){if(smoke.length>SMOKE_MAX)smokeDrop(smoke);
    const off=qrot(S.q,[e.pos[0]-S.cm[0],e.y0-S.cm[1]-plumeShape(e.d,S.throttle,rho/TELLUS.rho0)[2]*.7,e.pos[2]-S.cm[2]]),   // born where the plume fades
      jit=[Math.random()-.5,Math.random()-.5,Math.random()-.5];
    const pw=add(add(S.r,off),mul(jit,s0*.45)),pf=toPF(TELLUS,pw,simT);if(len(pf)-groundR(TELLUS,pf)<s0*.4)continue;   // underground: the ground cloud covers it
    smoke.push({pf,t0:simT,s0:s0*(.8+.4*Math.random())*Math.max(.5,e.d.exit/.55)*.5,grow:4+Math.random()*3,a0:.45*clamp(rho*1.1,.12,1)*sstep(.006,.03,rho),life:TRAIL_LIFE*(1+.3*Math.random()),rise:Math.random()*0.6,seed:Math.random()*97,tr:1})}}}
// Built allocation-free into reused typed arrays: the naive version (vector temporaries per puff and per corner) cost ~3 ms
// of CPU a frame with ~1000 puffs.
let smokeV=new Float32Array(0),smokeK=new Float64Array(0),smokeI=new Uint32Array(0),smokeP=new Float64Array(0);
const QC=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
function drawSmoke(VP,camW,R,U){
  let w=0;for(let i=0;i<smoke.length;i++){const q=smoke[i],age=simT-q.t0;if(age<=q.life&&age>=0&&!(q.kt&&simT-q.kt>3))smoke[w++]=q}smoke.length=w;
  const n=w;if(!n)return;const th=bodyTheta(TELLUS,simT),c=Math.cos(th),sn=Math.sin(th),pxa=.82/H;   // pxa: three quarters of a pixel, in radians (fov 1.0)
  if(smokeK.length<n){smokeK=new Float64Array(n*2);smokeI=new Uint32Array(n*2);smokeP=new Float64Array(n*12);smokeV=new Float32Array(n*96)}
  for(let i=0;i<n;i++){const q=smoke[i],age=simT-q.t0;
    let rx,ry,rz;const o=i*6;
    if(q.iv){rx=q.r0[0]+q.v[0]*age-camW[0];ry=q.r0[1]+q.v[1]*age-camW[1];rz=q.r0[2]+q.v[2]*age-camW[2];if(q.g){const h=.5*age*age;rx+=q.g[0]*h;ry+=q.g[1]*h;rz+=q.g[2]*h}}   // fxPuff: inertial, ballistic
    else{if(q.ux===undefined){const L=len(q.pf),u=[q.pf[0]/L,q.pf[1]/L,q.pf[2]/L],h=L-TELLUS.R;q.ux=u[0];q.uy=u[1];q.uz=u[2];
        // (Q319, B2.6) the wind at the puff's height: it turns with height and peaks in a jet stream near 11 km, so a
        // contrail kinks and shears as it drifts (was one step at 8 km)
        const m=(h<20000?1:.4)+1.6*Math.exp(-(((h-11000)/4000)**2)),th=h/6000+.8*Math.sin(h/2300),c0=Math.cos(th),s0=Math.sin(th),uw=dot(u,WIND),x=cross(u,WIND);
        q.wx=m*(WIND[0]*c0+x[0]*s0+u[0]*uw*(1-c0));q.wy=m*(WIND[1]*c0+x[1]*s0+u[1]*uw*(1-c0));q.wz=m*(WIND[2]*c0+x[2]*s0+u[2]*uw*(1-c0))}
      const ra=q.rise*age,x=q.pf[0]+q.ux*ra+q.wx*age,y=q.pf[1]+q.uy*ra+q.wy*age,z=q.pf[2]+q.uz*ra+q.wz*age;
      rx=c*x+sn*z-camW[0];ry=y-camW[1];rz=-sn*x+c*z-camW[2]}
    smokeP[o]=rx;smokeP[o+1]=ry;smokeP[o+2]=rz;{let sz=q.s0+q.grow*Math.sqrt(age),al=q.a0*(1-age/q.life);if(q.kt)al*=Math.max(0,1-(simT-q.kt)/3);
      // a puff under 1.5 px wide is drawn at 1.5 px and thinner by the same ratio: the far end of a trail is a steady line, not a flicker
      const mn=Math.sqrt(rx*rx+ry*ry+rz*rz)*pxa;if(sz<mn){al*=sz/mn;sz=mn}smokeP[o+3]=sz;smokeP[o+4]=al}smokeP[o+5]=q.hot?q.hot*Math.max(0,1-age/q.life):Math.max(0,1-age/.35);
    smokeK[i]=rx*rx+ry*ry+rz*rz;smokeI[i]=i}
  const idx=smokeI.subarray(0,n).sort((a,b)=>smokeK[b]-smokeK[a]),v=smokeV;let k=0;
  for(let m=0;m<n;m++){const i=idx[m],o=i*6,sz=smokeP[o+3],seed=smoke[i].seed;
    for(let j=0;j<12;j+=2){const cx=QC[j],cy=QC[j+1],a=cx*sz,b=cy*sz;
      v[k]=smokeP[o]+R[0]*a+U[0]*b;v[k+1]=smokeP[o+1]+R[1]*a+U[1]*b;v[k+2]=smokeP[o+2]+R[2]*a+U[2]*b;
      v[k+3]=cx;v[k+4]=cy;v[k+5]=smokeP[o+4];v[k+6]=smokeP[o+5];v[k+7]=seed;k+=8}}
  const E=lightEnv(camW),su=PSMOKE.u;gl.useProgram(PSMOKE.p);gl.uniformMatrix4fv(su.uVP,false,VP);gl.uniform1f(su.uFc,FC);gl.uniform3fv(su.uLight,E.sun.map(x=>x*.45));gl.uniform3fv(su.uAmb,E.sky.map((x,i)=>x+E.gnd[i]));
  const Fz=cross(R,U);gl.uniform3f(su.uSq,dot(SUN,R),dot(SUN,U),dot(SUN,Fz));gl.uniform4fv(su.uPl,PLT.p);gl.uniform3fv(su.uPlC,PLT.c);gl.uniform4fv(su.uPl2,PLT.p2);gl.uniform3fv(su.uPlC2,PLT.c2);
  gl.bindVertexArray(smokeVAO);gl.bindBuffer(gl.ARRAY_BUFFER,smokeBuf);gl.bufferData(gl.ARRAY_BUFFER,v.subarray(0,k),gl.DYNAMIC_DRAW);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,n*6);gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(PMESH.p)}
const rcsSeen={};   // RCS nozzle index → when it last fired (render-side, for the puffs)
const booms=[],cam={yaw:0.35,pitch:0.12,dist:28,mYaw:0.7,mPitch:0.45,mDist:TELLUS.R*5,focus:0};
const keys=new Set();
let msgTimer=0;
const headlines=[];HOOK.news=(t,cls='')=>{headlines.unshift({t,cls,at:simT});headlines.length=Math.min(headlines.length,3);
  const n=$('news');n.classList.remove('hidden');n.innerHTML=headlines.map((h,i)=>`<div class="${i?'old':h.cls}">${h.t}</div>`).join('');hudLayout()};
// Results off the ticker (Q99): what a flight's settlement announces (refurbishment, telemetry, records, missions completed
// at the end) is on the Debrief, so it skips the #news ticker. Every headline is still kept (NEWS, the last 40, with the
// day) and the Program's Inbox lists them under "News", marking the ones since your last visit. (Here, not in debrief.js:
// the Program's layout runs at start-up, before the later files load.)
let settling=false;const NEWS=[];let newsSeen=0;
let landPick=null;   // a landing site picked on the map ({body, pf}; Q62): ▶ Procedure lands there
{const raw=missionEnd;missionEnd=function(s){settling=true;try{return raw(s)}finally{settling=false}}}
{const raw=HOOK.news;HOOK.news=(t,cls='',big=null)=>{NEWS.unshift({t,cls,day:PROG.day||0,...(big?{big}:{})});newsSeen++;if(NEWS.length>40)NEWS.length=40;if(!settling)raw(t,cls)}}
function newsHTML(){if(!NEWS.length)return'';const fresh=Math.min(newsSeen,NEWS.length);
  return `<div class="ep">News</div>`+NEWS.slice(0,Math.max(6,fresh)).slice(0,12).map((n,i)=>`<div class="nw${i<fresh?' new':''}"><span class="dim">day ${Math.floor(n.day)+1}</span> ${typeof newsMark==='function'?newsMark(n.t):''}<span class="${n.cls}">${n.t}</span></div>`).join('')}
// Two placements the flight HUD keeps (fixes session, PLAYTEST #15, #16), run on every screen change, each HUD update and
// each headline. The TESTER badge is the last item of the flight toolbar; elsewhere it sits at the top centre, which no
// other screen uses (Program, Assembly, Rover yard).
// The news keeps its own lane: centred if it fits, but never over the flight readout (however wide its rows make it),
// the toolbar, or a panel on the right (maneuver node, rover); with no room beside the readout, it goes under it.
function hudLayout(){const b=$('testerBadge'),tr=document.querySelector('#hud .tr'),fl=mode==='flight';if(typeof debEndBtn==='function')debEndBtn();msgLayout();bldLayout();   // (flow: End flight once it's over; #msg and the key strip get lanes)
  if(b&&tr){const home=fl?tr:document.body;if(b.parentNode!==home)home.appendChild(b)}
  panelLayout();cardsLayout();
  const n=$('news');if(!n||n.classList.contains('hidden'))return;const st=n.style;
  if(!fl){st.left=st.top=st.maxWidth=st.transform='';return}
  const box=sel=>{const e=document.querySelector(sel);if(!e||!e.offsetParent)return null;const r=e.getBoundingClientRect();return r.width&&r.height?r:null},
    info=box('#hud .tl'),bar=box('#hud .tr'),W=innerWidth;
  let L=info?info.right+10:12,R=W-12;for(const sel of['#nodep','#rvFHud','#cards']){const r=box(sel);if(r&&r.left>L)R=Math.min(R,r.left-10)}
  let top=46;if(R-L<240&&info){L=12;top=info.bottom+8}   // no room beside the readout: under it
  st.transform='none';st.left='0px';st.maxWidth=Math.max(120,Math.min(560,R-L))+'px';if(n.offsetWidth>R-L)st.maxWidth=Math.max(120,Math.min(560,R-L)-(n.offsetWidth-(R-L)))+'px';const w=n.offsetWidth,x=Math.min(Math.max(W/2-w/2,L),Math.max(L,R-w));
  if(bar&&bar.left<x+w&&bar.right>x)top=Math.max(top,bar.bottom+6);
  st.left=Math.round(x)+'px';st.top=Math.round(top)+'px';msgLayout()}   // (flow) #msg again, now that the news has its place
// (flow, slice 4a) the cards column (app/hud.js): under the toolbar, and under the maneuver node panel or the rover's
// flight panel when one is open on the right; capped at the window's height
function cardsLayout(){const c=$('cards');if(!c||c.classList.contains('hidden'))return;
  let top=52;for(const sel of['#hud .tr','#nodep','#rvFHud']){const e=document.querySelector(sel);if(!e||e.closest('.hidden')||!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.height&&r.right>innerWidth-300)top=Math.max(top,r.bottom+8)}
  let bot=innerHeight-12;{const r=shown('#phase');if(r&&r.left<innerWidth-12&&r.right>innerWidth-330)bot=Math.min(bot,r.top-8)}   // (Q477) down to the phase card
  c.style.top=Math.round(top)+'px';c.style.maxHeight=Math.max(60,bot-top)+'px'}
// (flow, Q477) the panel's bottom row: Stages left, the main bezel centred, the phase card right. Where the window is too
// narrow for the three side by side (under ~1215 px), a side bezel that would meet the main one stands on top of it
// instead
function panelLayout(){if(mode!=='flight')return;const m=shown('#navwrap');
  for(const id of['stages','phase']){const e=$(id);if(!e)continue;e.style.bottom='';const r=shown('#'+id);if(!m||!r)continue;
    if(r.left<m.right+2&&r.right>m.left-2)e.style.bottom=Math.round(innerHeight-m.top+8)+'px'}}
// Lanes for two more boxes (flow session; PLAYTEST #25, #26), each kept clear of the panels beside it:
// #msg ("Mission complete: …") in flight: centred between the readout and the right-hand panels, under the toolbar and the
// news where they overlap, or under the readout when there's no room beside it. Elsewhere its CSS place.
const shown=sel=>{const e=document.querySelector(sel);if(!e||e.closest('.hidden'))return null;const r=e.getBoundingClientRect();return r.width&&r.height?r:null};
function msgLayout(){const m=$('msg');if(!m)return;const st=m.style;
  if(mode!=='flight'){st.left=st.top=st.maxWidth=st.transform='';return}
  const info=shown('#hud .tl'),W=innerWidth;let L=info?info.right+10:12,R=W-12,top=Math.round(innerHeight*.18);
  for(const sel of['#nodep','#rvFHud','#cards']){const r=shown(sel);if(r&&r.left>L)R=Math.min(R,r.left-10)}
  if(R-L<200&&info){L=12;R=W-12;top=Math.max(top,info.bottom+8)}
  st.transform='none';st.left='0px';st.maxWidth=Math.round(R-L)+'px';const w=m.offsetWidth,h=m.offsetHeight,x=Math.min(Math.max(W/2-w/2,L),Math.max(L,R-w));
  for(const r of[shown('#hud .tr'),shown('#news')])if(r&&r.left<x+w&&r.right>x&&r.bottom+6>top&&r.top<top+h)top=Math.round(r.bottom+6);
  st.left=Math.round(x)+'px';st.top=top+'px'}
// the builder's key strip (builder.js #bldhelp) between the two assembly panels, wrapping, instead of under both
function bldLayout(){const h=$('bldhelp'),a=shown('#editor .left'),b=shown('#editor .right');if(!h||!a||!b)return;const st=h.style,L=a.right+10,R=b.left-10;
  st.transform='none';st.whiteSpace='normal';st.textAlign='center';st.left=Math.round(L)+'px';st.width=Math.max(0,Math.round(R-L))+'px';st.boxSizing='border-box';st.visibility=R-L<160?'hidden':''}
addEventListener('resize',()=>{msgLayout();bldLayout()});
let evt=false;   // set by any in-flight event message; used to drop out of warp
HOOK.msg=t=>{const m=document.getElementById('msg');m.textContent=t;m.style.opacity=1;msgTimer=3;evt=true;msgLayout()};
HOOK.boom=(b,r,t,sz)=>{const h=len(r)-b.R,air=b.atm&&h<b.atm?clamp(density(b,h)/b.rho0*3,0,1):0,pf=toPF(b,r,t),
    own=S&&S.body===b&&r===S.r&&!S.alive,crash=own&&S.crashSpeed!=null,
    gap=len(r)-groundR(b,pf),surface=crash||gap<=0,water=surface&&seaAt(b,pf);
  // Place a crash near the first contact, even for a tall stack or a step ending below the surface.
  // Keep the original size for sound, and scale only the visible radius of the destroyed craft.
  const size=(water?.38:1)*(crash?sz*clamp(Math.cbrt(S.mass/18000)*(.75+.25*Math.sqrt(S.crashSpeed/60)),.35,1.35):sz),
    height=surface?clamp(gap,0,size*1.5):gap;
  booms.push({b,pf:surface?mul(norm(pf),groundR(b,pf)+height):pf,t0:fxNow(),sz,air,seed:Math.random()*40,
    size,ground:height,water,own});
  // A fatal sea hit never sets wet. Displace the water as well as playing the explosion.
  if(water&&b===TELLUS&&!(own&&S.mkSplash))waterImpact(b,r,crash?S.radius:sz,crash?2.5:1.5)};
HOOK.rebuild=()=>{shipMesh&&shipMesh.free();shipMesh=partsMesh(S.parts.filter(p=>p.on));renderStages();renderSAS()};
HOOK.sas=()=>renderSAS();   // (Q544) retrograde handed over to stability near the ground: the buttons follow
HOOK.debris=d=>{d.mesh=partsMesh(d.parts);debris.push(d);sepFx(d);d.impact=d.body.atm||d.body.parent?debrisImpact(d):null;
  if(d.impact){d.verdict=dropVerdict(d.impact.b,d.impact.pf);if(S)missionDrop(S,dropRecord(d));d.name=d.parts.find(p=>p.d.kind==='engine')?.d.name.split(' ')[0]||d.parts[0].d.name;pendingDrops.push(d)}};
// (Q294, PLAYTEST #75) a structural failure, at the broken joint (p's base): a crack of sparks and dark shards; a tank on
// either side breaks open and vents its propellant as a white plume until it is gone (VENTS, ventTick); a tank that
// still holds over a fifth of its load, in air, bursts into a fireball sized by what it holds. Render-side: the sim keeps
// the propellant where it was.
const VENTS=[];
// one-shot sounds for the sound block (Q363): {k: 'crack' | 'splash', b, r (body-relative), sz, own}; sndTick plays and clears them
const FXSND=[];
HOOK.crack=(s,p)=>{const b=s.body,J=add(s.r,qrot(s.q,sub([p.pos[0],p.y0,p.pos[2]],s.cm))),R=Math.random,h=len(s.r)-b.R,air=b.atm&&h<b.atm?density(b,h)/b.rho0:0;
  FXSND.push({k:'crack',b,r:J,sz:Math.min(2,Math.sqrt(s.mass/5000)),own:s===S});
  for(let i=0;i<45;i++){const u=norm([R()-.5,R()-.5,R()-.5]);fxPuff(J,add(s.v,mul(u,6+24*R())),i<25?{s0:.03+.04*R(),grow:0,a0:.9,life:.3+.9*R(),hot:1.7}:{s0:.06+.1*R(),grow:0,a0:.8,life:1+2*R()})}
  for(const[t,up]of[[p,-1],[p.parent,1]]){if(!t||t.d.kind!=='tank'||!t.cap.fuel)continue;const m=t.res.fuel||0;if(m<1)continue;
    if(air>.05&&m>.2*t.cap.fuel)HOOK.boom(b,J,simT,clamp(Math.cbrt(m/500),.5,3));
    VENTS.push({t,up,m0:m,m,air})}};
function ventTick(dt){for(let i=VENTS.length-1;i>=0;i--){const V=VENTS[i],t=V.t,v=S&&S.parts.includes(t)?S:debris.find(d=>d.parts.includes(t));
    if(!v||!dt){if(!v)VENTS.splice(i,1);continue}const R=Math.random,out=Math.min(V.m,dt*V.m0/6);V.m-=out;if(V.m<1){VENTS.splice(i,1);continue}
    const e=qrot(v.q,[0,V.up,0]),J=add(v.r,qrot(v.q,sub([t.pos[0],t.y0+(V.up>0?t.h:0),t.pos[2]],v.cm))),n=Math.min(12,dt*40*Math.sqrt(V.m/V.m0)+R());
    for(let k=0;k<n;k++){const u=norm([R()-.5,R()-.5,R()-.5]);fxPuff(madd(J,e,.2),add(v.v,add(mul(e,15+25*R()),mul(u,6*R()))),V.air>.02?{s0:.25+.25*R(),grow:2+2*R(),a0:.45,life:4+4*R()}:{s0:.3,grow:9,a0:.35,life:1+R()})}}}
// Splashdowns use the same pause-aware clock as blasts. Anchor the event to the water, independent of hull drift.
const splashes=[];
// Sample the seabed once per shallow splash, along the same axes used by drawBursts.
// Positive depth points into the water. Over a few metres the slope also gives the
// local shoreline direction. A steep beach and a thin sheet of water behave differently.
function splashBed(b,P){
  const depth=seaDepth(b,toPF(b,P,simT));if(depth>25)return [depth,0,0];
  const Y=norm(P),X=norm(cross(Y,Math.abs(Y[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,Y);
  const slope=d=>(seaDepth(b,toPF(b,madd(P,d,3),simT))-seaDepth(b,toPF(b,madd(P,d,-3),simT)))/6;
  return [Math.max(0,depth),slope(X),slope(Z)]}
function waterImpact(b,r,radius,k,craft=null){
  const P=mul(norm(r),b.R+b.ground.sea);
  if(splashes.length>=12)splashes.shift();
  splashes.push({b,pf:toPF(b,P,simT),t0:fxNow(),radius:radius||1,k,seed:Math.random()*40,
    bed:splashBed(b,P),craft,entry:simT,bottom:null});
  return P}
// groundContact stamps the start of the step. seaCheck runs at its end. Catch
// same-step contact too, but never the touch left over from the launch pad.
function splashContact(s){
  if(s.touchT==null)return;
  for(const e of splashes)if(e.craft===s&&e.bottom==null&&s.touchT>=e.entry-DT-1e-6)
    e.bottom=Math.max(0,s.touchT+DT-e.entry)}
function splashFx(s){const b=s.body;if(b!==TELLUS)return;
  const k=clamp((s.touchV||5)/8*Math.sqrt(s.mass/3000),.3,2.5),P=waterImpact(b,s.r,s.radius,k,s===S?s:null);
  FXSND.push({k:'splash',b,r:P,sz:k,own:s===S})}
// Q678. Seat the riser just below the open pack floor (y=.171). Mounted packs use the closed
// mesh, whose centre already includes the mount pose. Only the canopy follows the airflow on debris.
function chuteSeat(s,p){return sub(p.pose?partC(p):[p.pos[0],p.y0+.13,p.pos[2]],s.cm)}
function drawCanopy(p,q,P,k,seat,camW,drawMesh){
  const CANOPY=canopyFor(p);
  drawMesh(CANOPY,modelQ(q,sub(P,camW),0,[k,k*.6,k]),P);
  const D=add(sub(P,seat),qrot(q,mul(CHUTE_EYE,k*.6))),L=len(D);
  if(L<1e-6)return;
  const Y=mul(D,1/L),X=norm(cross(Math.abs(Y[1])<.9?[0,1,0]:[1,0,0],Y));
  drawMesh(CHUTE_RISER,mat4(X,D,cross(X,Y),sub(seat,camW)),seat);
}
function shipCanopy(s,world,camW,drawMesh){
  const p=s.chutePart;if(!p?.on)return;
  const k=Math.sqrt(s.chuteA/Math.PI),seat=chuteSeat(s,p);
  const P=add(world,qrot(s.q,[seat[0],s.yTop+1+k*1.2,seat[2]]));
  drawCanopy(p,s.q,P,k,add(world,qrot(s.q,seat)),camW,drawMesh);
}
// (Q335, from Q300 v1.142) a spent stage under its chutes: one canopy per chute part (the sim's d.chA is their total
// area), trailing up the airflow from the chute on risers ~1.3 canopy diameters long, spread a little apart when there are several
function debrisCanopies(d,camW,drawMesh){const b=d.body,va=sub(d.v,surfVel(b,d.r)),sp=len(va);if(sp<.5)return;const up=mul(va,-1/sp),q=qFromTo([0,1,0],up),
    ch=d.parts.filter(p=>p.d.kind==='chute');if(!ch.length)return;const k=Math.sqrt(d.chA/ch.length/Math.PI),side=norm(cross(up,Math.abs(up[1])<.9?[0,1,0]:[1,0,0])),B=bodyPos(b,simT);
  ch.forEach((p,i)=>{const a=i/ch.length*6.2832,off=ch.length>1?add(mul(side,Math.cos(a)*k*.9),mul(cross(up,side),Math.sin(a)*k*.9)):[0,0,0],
    world=add(B,d.r),P=add(add(world,qrot(d.q,sub(partC(p),d.cm))),add(mul(up,k*2.6+2),off));
    drawCanopy(p,q,P,k,add(world,qrot(d.q,chuteSeat(d,p))),camW,drawMesh)})}
// (Q335) anything afloat (the ship, or a spent stage) laps the sea along its waterline: small white puffs half sunk round
// the hull, ~12 a second, living ~2 s, as the splash's ring does. On its side, the hull's length lies along the sea.
function surfFx(o,b,r,q,L0,rad,dt){if(b!==TELLUS||!dt)return;o.mkSurf=(o.mkSurf||0)+dt*12;const R=Math.random,up=norm(r),ax=qrot(q,[0,1,0]),ah=sub(ax,mul(up,dot(ax,up))),hl=len(ah)*L0/2,
    a=hl>.3?norm(ah):norm(cross(up,Math.abs(up[1])<.9?[0,1,0]:[1,0,0])),c=cross(up,a),sea=b.R+((b.ground&&b.ground.sea)||0);
  for(;o.mkSurf>1;o.mkSurf--){const t=R()*2-1,s=R()<.5?-1:1,e=Math.sqrt(Math.max(0,1-t*t)),P=add(add(mul(up,sea+.1),mul(a,t*(hl+rad*.6))),mul(c,s*rad*(.35+.65*e)*(1.05+.15*R())));
    fxPuff(P,surfVel(b,P),{s0:.1+.12*R()*Math.min(rad,2),grow:.5,a0:.45,life:1.5+R()})}}
// staging: at the separating joint, a ring of pyro/vent gas and a spray of sparks, carried with the ship (render-side).
// The joint: a stack decoupler's top face, a radial decoupler's mount; breakups (no decoupler) get nothing here (booms).
// (Q564; PLAYTEST #159, #160) Staging. The camera looks at the centre of mass, and dropping parts moves it in one step:
// detach reports the jump (HOOK.cmShift), the camera keeps looking where it was and closes the gap as a critically
// damped spring (no jerk at the start, there within about a second). camLagStep is the spring's exact step.
const CAML={x:[0,0,0],v:[0,0,0],t:0,s:null},CAML_W=4.5;
function camLagStep(L,dt){const e=Math.exp(-CAML_W*dt);for(let i=0;i<3;i++){const A=L.x[i],B=L.v[i]+CAML_W*A;L.x[i]=(A+B*dt)*e;L.v[i]=(B-CAML_W*(A+B*dt))*e}return L.x}
HOOK.cmShift=(s,d)=>{if(s===S&&CAML.s===S)CAML.x=sub(CAML.x,d)};
function camLag(){if(CAML.s!==S){CAML.s=S;CAML.x=[0,0,0];CAML.v=[0,0,0]}const n=performance.now(),dt=clamp((n-CAML.t)/1000,0,.1);CAML.t=n;return camLagStep(CAML,dt)}
// The separation itself: a flash at the seam, gas venting from it in a ring (a slow thick one and a fast thin one),
// sparks, and in thin air a cloud of flecks that drift off slowly and glint in the sun. Everything falls with the craft
// (g, scaled by how thin the air is): without it the puffs slid 4 m off the seam in the first second in orbit.
function sepFx(d){if(!S||d.body!==TELLUS)return;const dec=d.parts.find(p=>p.d.kind==='dec'||p.d.kind==='rdec');if(!dec)return;
  const rad=dec.d.kind==='rdec',J=rad?[dec.pos[0],dec.y0+dec.h/2,dec.pos[2]]:[dec.pos[0],dec.y0+dec.h,dec.pos[2]],
    at=add(d.r,qrot(d.q,sub(J,d.cm))),Y=qrot(d.q,[0,1,0]),X=qrot(d.q,[1,0,0]),Z=qrot(d.q,[0,0,1]),r=rad?.4:(dec.d.r||R0),
    pa=clamp(pressure(TELLUS,len(d.r)-TELLUS.R),0,1),vac=1-pa,rl=len(d.r),g=mul(d.r,-TELLUS.mu/(rl*rl*rl)*vac),lit=!inShadow(TELLUS,d.r),R=Math.random;
  fxPuff(at,S.v,{s0:r*.9,grow:3,a0:.9,life:.14,hot:3,g});   // the charge
  for(let i=0;i<28;i++){const a=i/28*6.283+R()*.3,u=add(mul(X,Math.cos(a)),mul(Z,Math.sin(a))),sp=4+6*R()+8*vac;   // gas vents radially from the seam
    fxPuff(add(at,mul(u,r)),add(S.v,add(mul(u,sp),mul(Y,(R()-.5)*2))),{s0:.3+.3*R(),grow:1.5+2*R()+3*vac,a0:.45*(.4+.6*pa),life:1.5+2.5*R()*(.4+.6*pa),hot:.25,g})}
  for(let i=0;i<20;i++){const a=i/20*6.283+R()*.3,u=add(mul(X,Math.cos(a)),mul(Z,Math.sin(a))),sp=16+14*R();   // and a fast thin ring ahead of it
    fxPuff(add(at,mul(u,r)),add(S.v,mul(u,sp)),{s0:.15,grow:4+2*R(),a0:.1+.08*vac,life:.6+.4*R(),hot:.3,g})}
  for(let i=0;i<26;i++){const u=norm([R()-.5,R()-.5,R()-.5]),sp=8+18*R();   // sparks: small, hot, fast, short-lived
    fxPuff(add(at,mul(u,r*.8)),add(S.v,mul(u,sp)),{s0:.05+.05*R(),grow:0,a0:.9,life:.25+.45*R(),hot:1.6,g})}
  for(let i=0,n=Math.round(36*clamp((vac-.85)/.15,0,1));i<n;i++){const u=norm([R()-.5,R()-.5,R()-.5]);   // flecks (frost, paint, foil): only where no wind takes them
    fxPuff(add(at,mul(u,r*R())),add(S.v,mul(u,.4+3*R())),{s0:.015+.03*R(),grow:0,a0:.85,life:3+5*R(),hot:lit?.55+.5*R():.08,g})}}
HOOK.sep=sepFx;
// the program persists in browser storage (best effort: a private window just starts fresh each time)
// tester mode (?tester in the URL) keeps its own program, so cheats never reach the career (TEST: the SIM tester block)
TEST.on=(()=>{try{return new URLSearchParams(location.search).has('tester')}catch(e){return false}})();
if(TEST.on)try{Object.assign(TEST,JSON.parse(localStorage.getItem('launchpad-tester-flags')||'{}'),{on:true})}catch(e){}
// a program begun from a chapter start (Q571, app/title.js) lives in a slot of its own, so the career is never read or
// written: 'launchpad-slot' says which one the page opens ('chapter', else the career's)
const PROG_SLOT=(()=>{try{return localStorage.getItem('launchpad-slot')==='chapter'}catch(e){return false}})();
const CHAPTER_KEY='launchpad-program-chapter',PROG_KEY=TEST.on?'launchpad-program-tester':PROG_SLOT?CHAPTER_KEY:'launchpad-program-v1';
// Save versions (QUEUE Q57). A save carries `ver`; a save without one is version 0. MIGRATE[n] takes a save from version n
// to n+1, pure (the parsed JSON in, the same object out), and migrateSave runs the chain from the save's version up to
// SAVE_V. When a change to PROG would break an old save, bump SAVE_V and add the step here, with a fixture in test.mjs
// (section platform-2). A save from a newer game than this one is loaded as it is, with a warning, not guessed at.
const SAVE_V=3,MIGRATE=[
  j=>{for(const q of j.sats||[])delete q.docked;j.rel=j.rel||{};j.op=j.op||{};if(!isFinite(j.funds))delete j.funds;if(!isFinite(j.day))j.day=0;return j},   // 0 → 1: the loader's old fix-ups
  j=>typeof selReseat==='function'?selReseat(j):j,   // 1 → 2 (Q91): what stood on Selene's sphere goes onto its relief (sim/ground.js)
  j=>typeof stationRename==='function'?stationRename(j):j];   // 2 → 3 (Q631): a station named "Object N" becomes "Station N" (sim/space.js)
function migrateSave(j){if(!j||typeof j!=='object')return null;let v=Number.isInteger(j.ver)?j.ver:0;
  if(v>SAVE_V){j.newerSave=true;return j}for(;v<SAVE_V;v++)j=MIGRATE[v](j);j.ver=SAVE_V;return j}
// Loading (R10): progLoad (sim/program.js) repairs, derives and probes the save, and starts a new program if it can't. A
// save that won't parse or load is first copied to PROG_BAD, so the new program's first save can't destroy it; with no
// room for that copy, this tab never saves (progHeld). Nothing here throws: a bad save no longer bricks the page.
// A flight in progress doesn't survive a reload; a flight from orbit's vessel is put back or lost by the level (flyHeldLoad, R29b).
const PROG_BAD=PROG_KEY+'-bad',bootSay=(t,cls)=>setTimeout(()=>{HOOK.msg(t);if(cls)HOOK.news(t,cls)},1500);
let progLoaded=false,progHeld=false,storeOK=true;
{let raw=null,why=null;try{raw=localStorage.getItem(PROG_KEY)}catch(e){storeOK=false}
  if(raw){let j=null;try{j=migrateSave(JSON.parse(raw))}catch(e){why='it is not readable'}
    if(j){const e=progLoad(j),newer=PROG.newerSave;delete PROG.newerSave;
      if(e){why=`it stops the game: ${e.message}`;console.error('launchpad: the saved program failed to load',e)}
      else{progLoaded=true;{const h=flyHeldLoad();if(h){bootSay(h.say,h.cls);setTimeout(()=>HOOK.save(),0)}}   // (R29b) a flight from orbit open at the save
        if(newer)bootSay('This program was saved by a newer version of the game: some of it may not load right');
        if(PROG_REPAIRED.length)bootSay(`Parts of the saved program were damaged and are reset: ${PROG_REPAIRED.join(', ')}`,'warn')}}
    else if(!why)why='it is not a program';
    if(why){try{localStorage.setItem(PROG_BAD,raw)}catch(e){progHeld=true}
      bootSay(progHeld?`The saved program can't be loaded (${why}), and there is no room to keep a copy: this tab won't save over it`
        :`The saved program can't be loaded (${why}). A new program has started; the old one is kept in browser storage as "${PROG_BAD}"`,'bad')}}
  if(!progLoaded&&!why){PROG.wseed=freshSeed();progDerive()}}   // no save: a world of its own (Q529), not 12345 for every first career
// Saving (R10): a failed write is said (once a minute at most; quota is the likely one), not swallowed. Two tabs on one
// program: the browser tells every other tab when one writes the save; from then on those tabs stop saving (they would
// write their older program over it) and say so. Whichever tab saves first keeps the program.
let saveSaidAt=-1e9;
HOOK.save=()=>{if(progHeld)return;try{PROG.ver=Math.max(PROG.ver|0,SAVE_V);localStorage.setItem(PROG_KEY,progJSON())}
  catch(e){const n=performance.now();if(storeOK&&n-saveSaidAt>60e3){saveSaidAt=n;
    HOOK.msg(/quota/i.test(`${e.name} ${e.message}`)?'Could not save: browser storage is full. Free some (old autopilot tapes, other sites\' data) or progress is lost on reload':`Could not save the program (${e.message})`)}}};
addEventListener('storage',e=>{if(e.key!==PROG_KEY||progHeld)return;progHeld=true;
  const t='This program was saved in another tab: this tab no longer saves. Reload it to carry on here';HOOK.msg(t);HOOK.news(t,'bad')});
// Importing a save file (R9's follow-up; Settings › Saved program, app/settings.js). The file goes through the boot's path:
// migrated, then progLoad repairs, derives and probes it. One that isn't a program or stops the game leaves the program as
// it was (reloaded from its own text). One that loads replaces this slot's save: the program it replaces is kept as
// PROG_PREV when there is room, and this tab stops saving, so nothing writes the old program back before the page reloads.
const PROG_PREV=PROG_KEY+'-before-import';
function importSave(text){let j=null;try{j=JSON.parse(text)}catch(e){}   // (a program has a day: asked before migrating, which sets one)
  if(!j||typeof j!=='object'||Array.isArray(j)||!('day' in j))return{ok:false,why:'the file is not a saved program'};j=migrateSave(j);
  const keep=progJSON(),e=progLoad(j),newer=!!PROG.newerSave;delete PROG.newerSave;
  if(e){progLoad(keep);return{ok:false,why:`it stops the game: ${e.message}`}}
  const out=progJSON(),rep=PROG_REPAIRED.slice(),day=PROG.day;let kept=true;
  try{localStorage.setItem(PROG_PREV,keep)}catch(_){kept=false}
  try{localStorage.setItem(PROG_KEY,out)}catch(x){progLoad(keep);return{ok:false,why:/quota/i.test(`${x.name} ${x.message}`)?'browser storage is full':x.message}}
  progHeld=true;return{ok:true,rep,newer,kept,day}}
// dropped stages leave the simulation long before they land; their predicted landing is settled when its time comes
const pendingDrops=[];
function settleDrops(){for(let i=pendingDrops.length-1;i>=0;i--){const d=pendingDrops[i];if(simT<d.impact.t)continue;pendingDrops.splice(i,1);
  const v=d.verdict,stg=`${d.name} stage`;
  if(v.kind==='city')HOOK.news(`💥 ${stg} comes down IN ${v.city.name} — residents not amused`,'bad');
  else if(v.kind==='near')HOOK.news(`${stg} lands ${(v.dist/1000-v.city.rad/1000).toFixed(0)} km outside ${v.city.name}; mayor "would like a word"`,'warn');
  else if(v.kind==='sea')HOOK.news(`${stg} splashes down safely at sea`,'ok');
  else if(v.kind==='land')HOOK.news(`${stg} lands in open country, ${(v.dist/1000).toFixed(0)} km from ${v.city.name}`,'ok')}}
const revertOK=()=>!(S&&S.rec&&(S.rec.noRevert||S.rec.launched&&!S.rec.sim&&!S.rec.tester&&!lvl().revert));   // Hard (Q476): a flight that lifted off is flown to its end; the simulator still resets
function revertFlight(){if(S&&S.rec&&S.rec.noRevert){HOOK.msg('No revert: this flight was handed over from a dispatch');return}
  if(!revertOK()){HOOK.msg('No revert on Hard: end the flight (Enter) for its debrief');return}
  if(S&&S.rec&&S.rec.tester){const sp=S.rec.tester;missionDiscard(S);testStart(sp);HOOK.msg('Reverted: the same tester start again');return}   // (Q542)
  if(S&&S.rec&&S.rec.fromOrbit&&S.rec.flyId!=null){const id=S.rec.flyId;missionDiscard(S);flyEntry(id);HOOK.msg('Reverted to when you took control');return}   // (R29) a flight from orbit goes back to its own start, not to the pad
  if(BLD.isEmpty(stackDef)){HOOK.msg('No revert: the design table is empty');return}   // (R29) resetShip would build nothing and leave the flight half reset
  if(S)missionDiscard(S);resetShip();HOOK.save();go('flight');HOOK.msg('Reverted to launch')}   // the flight is discarded, not settled (Q257)
// the tape of the flight in progress: the autopilot's played part while it flies, else the pilot's (Q275, the recorder)
const recTapeNow=()=>player?tapeCut(player):recTape;
function resetShip(){if(S){recFlightEnd(S,recTapeNow());missionEnd(S)}FLEET.length=0;heard.clear();impSpread=null;warpTo=null;player=null;impact=null;pendingDrops.length=0;smoke.length=0;simT=0;debris.forEach(d=>d.mesh.free());debris.length=0;booms.length=0;splashes.length=0;S=newShip(stackDef);recTape=tapeNew(stackDef,S.site);recFlightStart(S,recTape);HOOK.rebuild();warpIdx=0;physAcc=0}
