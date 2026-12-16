// Launchpad — the construction screen (v1.17). Loaded before the main script and driven by it (renderEditor →
// BLD.init, editorChanged → BLD.panel, render → HOOK.edDraw / HOOK.edOverlay); nothing here runs at load time.
//
// The design is a v2 part tree (toV2 / layoutDesign in index.html). A held part, with whatever hangs from it, snaps to
// a free stack node near the cursor (its bottom onto a top node, or its top under a bottom node), otherwise to the
// surface of the part under the cursor: a radial attachment at that height and angle, with ×1–8 symmetry around the
// host's axis and an optional radial decoupler. Parts never tilt — a radial part starts a new vertical stack line,
// which is exactly what the physics already knows how to fly.
//
// Mouse: left = pick up / place (Ctrl-click picks up a copy, Shift-click places and keeps holding a copy), right =
// part options, or drop what you hold; drag = orbit, middle-drag or Shift+wheel = move the view up and down.
// Keys: X / Shift+X symmetry, C angle/height snap, R radial decoupler, Del delete, Ctrl+Z / Ctrl+Y, Esc.
'use strict';
const BLD=(()=>{
const SYM=[1,2,3,4,6,8],SNAP_A=Math.PI/12,SNAP_Y=0.35,NODE_PX=34;
const st={held:null,heldRoot:false,sym:2,snap:true,dec:true,loads:true,hover:null,slot:null,sel:null,undo:[],redo:[],
  fairHide:false,mouse:null,press:null,pan:false,ghost:null,ghostKey:'',hi:null,hiKey:'',inited:false,reframe:true,msg:''};
const el=id=>document.getElementById(id);
const cl=x=>JSON.parse(JSON.stringify(x));
const kids=n=>n.c||(n.c=[]);
const nodes=n=>n?[n,...kids(n).flatMap(nodes)]:[];
const isEmpty=d=>Array.isArray(d)?!d.length:!d||!d.root;
const parentOf=(n,t)=>{for(const c of kids(n)){if(c===t)return n;const r=parentOf(c,t);if(r)return r}return null};
// a payload block (Q416) isn't a part: it lays out as an adapter and the payload's own parts, each pointing back at it (payOf)
const PAYDEF={key:'pay',kind:'pay',name:'Payload',m:0,h:0},pdef=k=>PARTS[k]||PAYDEF,name=k=>pdef(k).name;
const dnOf=p=>p&&p.dn?(p.dn.payOf||p.dn):null;   // the design node a part answers to: its payload block, else its own
const DPR=()=>ovPx();   // (flow, Q539) CSS px in the 3D view's pixels, whatever RS (app/render.js)
// deployable parts (Q328): set out or put away here, and the craft rolls out that way (n.dep on the design node)
const DEPW={leg:['down','up'],wing:['out','in'],bay:['open','shut']},depOf=k=>{const d=PARTS[k];return d.kind==='leg'?'leg':unfolds(d)?'wing':d.kind==='bay'?'bay':null};
// how a part deploys in flight (flow, QUEUE Q400): the part panel's line and the part card's row
const DEP_HOW={leg:'Y, or Legs down on the flight bar: before touchdown',
  wing:'P, or Unfold on the flight bar: in thin air only, or it tears off',
  bay:'B, or Open bay on the flight bar: in thin air only'};
const depNodes=()=>isEmpty(stackDef)?[]:[...new Set(S.parts.filter(p=>p.on&&!p.inst.rdec&&!p.dn.payOf&&depOf(p.dn.k)).map(p=>p.dn))];   // a payload's are set on the bench

// ---- design access. A preset stays in the old array format (so its saved autopilot tape still matches) until the
// first edit; then the tree that the current ship was assembled from becomes the design, so S.parts[].dn are its nodes.
function design(){
  if(!isV2(stackDef)){const aim=stackDef.aim;if(isEmpty(stackDef))stackDef={v:2,root:null};else{const r=S.parts.map(p=>p.dn).find(n=>!n.at);stackDef={v:2,root:r}}if(aim)stackDef.aim=aim}   // a preset's ticks (Q549) carry over
  ensureIds(stackDef);return stackDef}
// the design to read without making it one (Q498, PLAYTEST #132): a preset's nodes as the ship was assembled from them, the
// array left alone, so drawing the panel doesn't turn a preset into a custom design (its name, its tape); design() in edit()s
function dView(){return isV2(stackDef)?stackDef:isEmpty(stackDef)?{v:2,root:null}:{v:2,root:S.parts.map(p=>p.dn).find(n=>!n.at)}}
// every node gets a small id, unique in the design: a custom staging order refers to decouplers by it
function ensureIds(D){const all=nodes(D.root);let m=0;const seen=new Set();for(const n of all)if(n.id!=null){if(seen.has(n.id))delete n.id;else{seen.add(n.id);m=Math.max(m,n.id)}}
  for(const n of all)if(n.id==null)n.id=++m}
const noIds=n=>{delete n.id;kids(n).forEach(noIds);return n};
// an undo step keeps the design's height over the plate too (Q327): {u, d, gap}; not in the design, whose JSON keys its procedures
function snapshot(){st.undo.push(JSON.stringify({u:1,d:design(),gap:st.gap||0}));if(st.undo.length>80)st.undo.shift();st.redo.length=0}
function restore(from,to){if(moving){if(from===st.undo)cancelMove();return}if(!from.length)return;to.push(JSON.stringify({u:1,d:stackDef,gap:st.gap||0}));const e=JSON.parse(from.pop()),aim=stackDef.aim;stackDef=e&&e.u?e.d:e;if(aim)stackDef.aim=aim;else delete stackDef.aim;st.hang=e&&e.u?e.gap:null;st.held=null;st.sel=null;st.hover=null;editorChanged()}
function loadDesign(d){st.held=null;st.sel=null;st.hover=null;stackDef=cl(d);st.reframe=true;editorChanged()}
// The cant (degrees, −30…30) that balances the thrust: the engines burning when this one fires — this node's copies at
// cant θ, the rest as they are — push with zero net torque about the centre of mass of what is still attached then (full
// tanks). Pointing one engine through the CoM is the wrong target: a lone booster beside an equal core engine is already
// nearly balanced uncanted (measured: aiming it through the CoM multiplied the torque by 4.5 and flipped the rocket).
// Symmetric copies balance at any angle, so ties go to the smallest |θ|.
function aimCant(p,s=S){const on=s.parts.map(()=>true),ign=new Set();
  for(const e of s.events){for(const k of e.decouple)s.parts.forEach((q,i)=>{if(q.seg===k)on[i]=false});for(const k of e.ignite)ign.add(k);if(e.ignite.includes(p.seg))break}
  let m=0,C=[0,0,0];s.parts.forEach((q,i)=>{if(!on[i])return;const w=partMass(q),c=partC(q);m+=w;C=[C[0]+w*c[0],C[1]+w*c[1],C[2]+w*c[2]]});C=C.map(x=>x/m);
  const E=s.parts.filter((q,i)=>on[i]&&q.d.kind==='engine'&&ign.has(q.seg)),mine=q=>dnOf(q)===p.dn&&q.phi!=null;
  const tau=th=>{let L=[0,0,0];for(const q of E){const d=mine(q)?cantDir(th,q.phi):tdirOf(q),f=q.d.thrust,r=sub(thrustPt(q),C);L=add(L,cross(r,[d[0]*f,d[1]*f,d[2]*f]))}return len(L)};
  let best=0,bt=tau(0);for(let th=-30;th<=30+1e-9;th+=0.05){const t=tau(th);if(t<bt-1e-6*Math.max(1,bt)||Math.abs(t-bt)<=1e-6*Math.max(1,bt)&&Math.abs(th)<Math.abs(best)){bt=t;best=th}}
  return Math.round(best*100)/100}
// root → n along the tree, or null
function rootPath(r,n){if(r===n)return[r];for(const c of kids(r)){const p=rootPath(c,n);if(p)return[r,...p]}return null}
// reverse every joint on a root→n path of stack joints: each child takes its parent as a child, flipped ('u' ↔ 'd'),
// and the joint's reinforcement moves with the joint. Geometry and the assembled vessel are unchanged.
function reroot(path){const D=design();for(let i=0;i<path.length-1;i++){const p=path[i],c=path[i+1],at=c.at,j=c.j;
    p.c.splice(p.c.indexOf(c),1);kids(c).push(p);p.at=at==='u'?'d':'u';if(j)p.j=j;else delete p.j}
  const r=path[path.length-1];delete r.at;delete r.j;D.root=r}
function detachNode(n){const D=design();if(n===D.root){D.root=null;delete D.park;return}
  const k=(D.park||[]).findIndex(e=>e.n===n);if(k>=0){D.park.splice(k,1);if(!D.park.length)delete D.park;return}
  for(const r of[D.root,...(D.park||[]).map(e=>e.n)]){const p=r&&parentOf(r,n);if(p){p.c.splice(p.c.indexOf(n),1);return}}}
// ---- parts parked in the air (Q246, PLAYTEST #43). A held part (with whatever hangs from it) clicked where no node or
// surface takes it stays there, unattached: design.park = [{n, p}], p = where its bottom centre sits from the root part's
// bottom centre (so parked parts stay still with the pin, Q247). They are drawn faint, can be picked up, copied and
// deleted like any part, and are not the rocket: assemble, costs and launch ignore them (Rollout says they stay behind).
function parkedInst(){const D=stackDef;if(!isV2(D)||!D.park||!D.park.length||isEmpty(D))return[];const r=rootPart();if(!r)return[];
  const out=[];for(const e of D.park){const L=layoutDesign({v:2,root:e.n});
    for(const q of L.inst)out.push({d:q.d,pos:[r.pos[0]+e.p[0]+q.x,0,r.pos[2]+e.p[2]+q.z],y0:r.y0+e.p[1]+q.y0,h:q.d.h,phi:q.phi,rdec:q.rdec||q.surf,pose:q.pose&&{...q.pose,f:[r.pos[0]+e.p[0]+q.pose.f[0],r.y0+e.p[1]+q.pose.f[1],r.pos[2]+e.p[2]+q.pose.f[2]]},
      inst:{surf:q.surf,rdec:q.rdec},dn:q.nd,park:e,on:true})}
  return out}
// where the floating ghost is drawn: the held group's bottom centre in vessel coordinates (see draw: g.float)
function floatAt(){const r=mouseRay(),w=V();if(!r||!w||!st.held)return null;const G=trial({root:true}),c=G.reduce((a,g)=>a+g.y0+g.h/2,0)/G.length,
  T=add(r.o,mul(r.d,len(sub(w.camW,shipWorld())))),sh=isEmpty(stackDef)?0:S.parts[0].y0-S.parts[0].inst.y0;
  return{v:[T[0],sh+T[1]-c,T[2]],G:G.map(g=>({...g,pos:[g.pos[0]+T[0],0,g.pos[2]+T[2]],y0:g.y0+T[1]-c,pose:g.pose&&{...g.pose,f:[g.pose.f[0]+T[0],g.pose.f[1]+T[1]-c,g.pose.f[2]+T[2]]}}))}}
// (Q327, PLAYTEST #78) with nothing built, a held part (or the whole rocket, picked up by its root) is put down where it
// floats, its bottom that high over the plate, as in KSP's VAB; the camera stays where it was unless a new start reframes
const HANG_MAX=20;   // m over the plate
const plateY=()=>S&&S.cm&&isFinite(S.cm[1])?S.cm[1]+S.yBot-(st.gap||0):0;   // the plate, in the last ship's vessel coordinates
function placeRoot(keep){const f=floatAt(),h=st.held;if(!f||!h)return;
  if(PARTS[h.k].surf){note(`${name(h.k)} goes on the side of a part: start with something else`);return}
  const pl=plateY(),t=S&&S.cm?S.cm[1]+(cam.edY||0)-pl:null,fresh=st.reframe;
  st.hang=clamp(Math.min(...f.G.map(g=>g.y0))-pl,0,HANG_MAX);place({root:true},keep);
  if(!fresh&&t!=null&&isFinite(t))cam.edY=t+S.yBot-st.gap}   // the camera's target keeps its height over the plate
function parkHeld(keep){if(isEmpty(stackDef))return placeRoot(keep);const f=floatAt(),r=rootPart();if(!f||!r)return;if(collides(f.G)){note('Blocked: it would overlap a part');return}
  beforePlace();const D=design(),h=st.held;delete h.at;(D.park||(D.park=[])).push({n:h,p:[+(f.v[0]-r.pos[0]).toFixed(3),+(f.v[1]-r.y0).toFixed(3),+(f.v[2]-r.pos[2]).toFixed(3)]});
  st.held=null;st.ghostKey='';st.parkKey='';editorChanged();note(`${name(h.k)} parked: not attached`)}

// ---- geometry: vessel frame (y along the stack, the ship's own coordinates) ↔ world ↔ screen
const V=()=>HOOK.view;
function toWorld(v){return add(shipWorld(),qrot(S.q,sub(v,S.cm)))}
function proj(v){const w=V();if(!w)return null;const q=st.bench&&w.frameEye?qrot(S.q,sub(v,localEye(w))):sub(toWorld(v),w.camW),z=dot(q,w.Fw);if(z<=0)return null;
  return[w.W/2*(1+dot(q,w.R)/(z*w.tanX)),w.H/2*(1-dot(q,w.U)/(z*w.tanY))]}
function mouseRay(m=st.mouse){const w=V();if(!w||!m)return null;const x=(2*m[0]/w.W-1)*w.tanX,y=(1-2*m[1]/w.H)*w.tanY;
  const dw=norm(add(w.Fw,add(mul(w.R,x),mul(w.U,y)))),qi=qconj(S.q);return{o:st.bench?localEye(w):add(qrot(qi,sub(w.camW,shipWorld())),S.cm),d:qrot(qi,dw)}}
// a ray against one part's surface of revolution: each profile segment is a cone frustum around the part's axis
function hitPart(p,o,d){
  if(st.bench){
    if(!st.held&&typeof partShape==='function')return benchHit(p,o,d);
    if(p.d.fr)return frameRay(frameGeo(p.d),sub(o,[p.pos[0],p.y0,p.pos[2]]),d)}
  if(p.pose){const qi=qconj(p.pose.q);return hitPart({...p,pose:null,pos:[0,0,0],y0:p.pose.sf?-p.h/2:0,phi:0},qrot(qi,sub(o,p.pose.f)),qrot(qi,d))}   // mounted (Q618): in its own frame
  const I=p.inst||{},sf=I.surf,sw=p.d.span??Math.max(.3,(p.d.off||0)+p.d.r),pr=I.rdec?[[.2,0],[.2,p.h]]:sf?[[sw/2,0],[sw/2,p.h]]:typeof drawnProf==='function'?drawnProf(p.d):p.d.prof;   // sw: a surface part's outward extent; an engine's bell as drawn (Q350; app/gl.js, absent in the review harness)
  const cx=sf?p.pos[0]+Math.cos(p.phi)*sw/2:p.pos[0],cz=sf?p.pos[2]+Math.sin(p.phi)*sw/2:p.pos[2],ax=o[0]-cx,az=o[2]-cz;let best=null;
  for(let i=0;i<pr.length-1;i++){let[r0,ya]=pr[i],[r1,yb]=pr[i+1];ya+=p.y0;yb+=p.y0;if(yb-ya<1e-6)continue;
    const k=(r1-r0)/(yb-ya),c=r0+k*(o[1]-ya),A=d[0]*d[0]+d[2]*d[2]-k*k*d[1]*d[1],B=2*(ax*d[0]+az*d[2]-c*k*d[1]),C=ax*ax+az*az-c*c;
    const ts=[];if(Math.abs(A)<1e-12){if(Math.abs(B)>1e-12)ts.push(-C/B)}else{const D=B*B-4*A*C;if(D>=0){const s=Math.sqrt(D);ts.push((-B-s)/(2*A),(-B+s)/(2*A))}}
    for(const t of ts){if(t<=0)continue;const y=o[1]+t*d[1];if(y<ya-1e-6||y>yb+1e-6||c+k*t*d[1]<0)continue;if(!best||t<best.t)best={t,y}}}
  return best}
function rayHit(r){let best=null;if(!r||isEmpty(stackDef))return null;
  for(const p of S.parts){if(!p.on)continue;const h=hitPart(p,r.o,r.d);if(h&&(!best||h.t<best.t))best={p,t:h.t,pt:add(r.o,mul(r.d,h.t))}}
  if(!st.held)for(const p of parkedInst()){const h=hitPart(p,r.o,r.d);if(h&&(!best||h.t<best.t))best={p,t:h.t,pt:add(r.o,mul(r.d,h.t))}}   // parked: to pick up, never to attach to
  return best}

// ---- where the held part would go. Stack nodes near the cursor win; else the surface under it; else nowhere.
function heldNeeds(h){const k=kids(h);return{top:!k.some(c=>c.at==='u'),bot:!k.some(c=>c.at==='d')}}
function stackSlots(){const out=[];if(isEmpty(stackDef))return out;
  for(const p of S.parts){if(!p.on||p.inst.rdec||p.inst.surf||p.inst.mount||p.dn.payOf)continue;const n=p.dn,k=kids(n);   // nothing attaches to a payload's parts
    const topFree=n.at!=='d'&&!k.some(c=>c.at==='u'),botFree=n.at!=='u'&&!k.some(c=>c.at==='d');
    if(topFree)out.push({p,side:'u',v:[p.pos[0],p.y0+p.h,p.pos[2]]});if(botFree)out.push({p,side:'d',v:[p.pos[0],p.y0,p.pos[2]]})}
  return out}
function findSlot(){const h=st.held;if(!h||!st.mouse)return null;
  const surf=!isPay(h)&&!!PARTS[h.k].surf;
  if(isEmpty(stackDef))return null;   // nothing built: the part floats with the cursor and is put down where clicked (placeRoot)
  const need=heldNeeds(h),m=st.mouse;let best=null,bd=NODE_PX*DPR();
  // (Q618) on the bench, a part that pushes nothing goes on the frame's face, edge or corner under the pointer; a stack node
  // takes it only at the middle of the top or the bottom (the stack's own place)
  const mnt=!isPay(h)&&!!st.bench&&!kids(h).length&&mountOK(nodeDef(h)),M=mnt?mountSlot():undefined;
  if(M&&!((M.at.f==='top'||M.at.f==='bot')&&!M.at.s&&!M.at.t))return M;
  if(!surf)for(const s of stackSlots()){if(s.side==='u'&&!need.bot||s.side==='d'&&!need.top)continue;const q=proj(s.v);if(!q)continue;
    const dd=Math.hypot(q[0]-m[0],q[1]-m[1]);if(dd<bd){bd=dd;best=s}}
  if(best)return{p:best.p,at:best.side};if(isPay(h))return null;   // a payload block goes on a stack node only
  if(M!==undefined)return M;
  const hit=rayHit(mouseRay());if(!hit||hit.p.inst.rdec||hit.p.inst.surf||hit.p.inst.mount||hit.p.dn.payOf)return null;
  const p=hit.p,I=p.inst;let a=Math.atan2(hit.pt[2]-p.pos[2],hit.pt[0]-p.pos[0])-I.rot,y=clamp(hit.pt[1]-p.y0,0,p.h);
  if(st.snap)a=Math.round(a/SNAP_A)*SNAP_A;a=((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
  const cy=nodeDef(h).h/2;
  if(st.snap){ // align the held line's bottom or top with a part boundary on the host's line, when close
    const L=lineOf(h),lo=Math.min(...L.map(q=>q.y)),hi=Math.max(...L.map(q=>q.y+nodeDef(q.nd).h)),yb=p.y0+y-cy;let bestD=SNAP_Y,dy=0;
    for(const q of S.parts)if(q.on&&!q.inst.rdec&&q.inst.line===I.line)for(const b of[q.y0,q.y0+q.h])for(const e of[yb+lo,yb+hi])if(Math.abs(b-e)<bestD){bestD=Math.abs(b-e);dy=b-e}
    y=clamp(y+dy,0,p.h)}
  const at={y:+y.toFixed(3),a:+a.toFixed(5),n:st.sym,cy};if(st.dec&&!surf)at.dec=true;
  return{p,at}}
// (Q618, bench slice 2) a mount on a frame under the pointer, the held part's base kept where it was grabbed (st.grab, a
// screen offset); it waits at its place until the pointer has moved a little (st.stick), and at its last place while the
// pointer is off the frame (st.lastM). undefined: no frame under the pointer, so the side of another part, as before
function mountSlot(){const m=st.mouse,k=DPR(),last=()=>{const L=st.lastM;if(!L)return undefined;const P=S.parts.find(q=>q.on&&q.dn===L.n&&!q.inst.mount);return P?{p:P,at:L.at}:undefined};
  if(st.stick){if(Math.hypot(m[0]-st.stick[0],m[1]-st.stick[1])<7*k)return last();st.stick=st.stickCSS=null}
  const r=mouseRay(st.grab?[m[0]+st.grab[0],m[1]+st.grab[1]]:m),hit=rayHit(r);
  if(hit&&hit.p.d.fr&&!hit.p.dn.payOf&&!hit.p.inst.mount){const P=hit.p,G=frameGeo(P.d),fh=frameRay(G,sub(r.o,[P.pos[0],P.y0,P.pos[2]]),r.d);
    if(fh){const at=mountSnap(G,fh.f,fh.p,st.snap);if(st.sym>1&&G.N%st.sym===0)at.n=st.sym;st.lastM={n:P.dn,at};return{p:P,at}}}
  if(!hit||hit.p.inst.mount||hit.p.d.fr)return null;return undefined}
// lay the design out with the held part tentatively attached; returns the held instances in vessel coordinates
// Looking at a part from an unlock card must leave the preset intact on cancel (Q238).
function trial(slot){const h=st.held,old=h.at,D=dView();let L;
  if(slot.root||!slot.p){delete h.at;L=layoutDesign({v:2,root:h})}
  else{const host=slot.p.dn;h.at=slot.at;kids(host).push(h);try{L=layoutDesign(D)}finally{host.c.pop()}}
  if(old===undefined)delete h.at;else h.at=old;
  const set=new Set(nodes(h)),sh=isEmpty(stackDef)?0:S.parts[0].y0-S.parts[0].inst.y0;
  return L.inst.filter(q=>set.has(q.nd)||set.has(q.nd.payOf)).map(q=>({d:q.d,pos:[q.x,0,q.z],y0:q.y0+sh,h:q.d.h,phi:q.phi,rdec:(q.rdec||q.surf)&&!q.mount,inst:{surf:q.surf,mount:q.mount},
    pose:q.pose&&{f:[q.pose.f[0],q.pose.f[1]+sh,q.pose.f[2]],q:q.pose.q,sf:q.pose.sf,bk:q.pose.bk}}))}
// (Q618) a mounted part as a row of spheres along its axis: against an upright part's cylinder exactly, against another
// mounted part sphere by sphere; a frame never blocks what stands on it
function balls(g){const d=g.d,r=Math.max(.02,d.r),sf=g.pose.sf,a=add(g.pose.f,qrot(g.pose.q,sf?[d.off||0,-g.h/2,0]:[0,r<g.h/2?r:g.h/2,0])),
    b=add(g.pose.f,qrot(g.pose.q,sf?[d.off||0,g.h/2,0]:[0,Math.max(g.h-r,g.h/2),0])),n=Math.min(12,Math.ceil(len(sub(b,a))/r)+1),out=[];
  for(let i=0;i<n;i++)out.push(n>1?add(a,mul(sub(b,a),i/(n-1))):a);return{r,out}}
function poseHit(a,b){if(a.d.fr||b.d.fr)return false;if(!a.pose)[a,b]=[b,a];const A=balls(a);
  if(b.pose){const B=balls(b);return A.out.some(p=>B.out.some(q=>len(sub(p,q))<A.r+B.r-.01))}
  return A.out.some(p=>{const dr=Math.max(0,Math.hypot(p[0]-b.pos[0],p[2]-b.pos[2])-b.d.r),dy=Math.max(0,b.y0-p[1],p[1]-(b.y0+b.h));return Math.hypot(dr,dy)<A.r-.01})}
function collides(G){const ex=isEmpty(stackDef)?[]:S.parts.filter(p=>p.on&&!p.inst.rdec&&(!p.inst.surf||p.inst.mount));const all=[...G.filter(g=>!g.rdec)];
  const hit=(a,b)=>{if(a.pose||b.pose)return poseHit(a,b);if(a.inst&&a.inst.surf||b.inst&&b.inst.surf)return false;const dx=Math.hypot(a.pos[0]-b.pos[0],a.pos[2]-b.pos[2]),oy=Math.min(a.y0+a.h,b.y0+b.h)-Math.max(a.y0,b.y0);
    return dx<1e-3?oy>1e-3:dx<a.d.r+b.d.r-0.02&&oy>0.02};
  for(let i=0;i<all.length;i++){for(const e of ex)if(hit(all[i],e))return true;for(let j=i+1;j<all.length;j++)if(hit(all[i],all[j]))return true}
  return false}
// ---- (Q620, bench slice 4) views on the bench: the cone of the part in hand (held, or selected) and of every copy of it,
// tinted by how it fares, its blocked rays in red to where they stop, what blocks it tinted on the craft; the desk globe,
// the lamp and the painted arrow for the ground, the sun and the way of travel round the declared attitude (sim/views.js)
const VW_COL={ok:'127,208,255',warn:'255,184,74',bad:'255,107,91'};
// the views with the held part where it would go (a craft with it attached), else the design's own; dy lifts them onto S
function benchViews(){if(st.orbitTest)return st.orbitTest.view;if(!st.bench||isEmpty(stackDef))return null;const D=dView(),att=viewAtt(D),h=st.held,sl=st.slot,on=h&&sl&&sl.p&&mountAt(sl.at)&&!sl.bad;
  const key=JSON.stringify([D,att,on?[sl.p.i,sl.at,h.k,h.ti]:null]);if(key===st.vwKey&&st.vwSel===st.sel)return st.vw;st.vwKey=key;st.vwSel=st.sel;
  let s=S,node=h&&on?h:st.sel;
  if(on){const old=h.at,host=sl.p.dn;h.at=sl.at;kids(host).push(h);try{s=newShip(JSON.parse(JSON.stringify(D)))}finally{host.c.pop();if(old===undefined)delete h.at;else h.at=old}
    node=null}   // the copy is a new tree: the held part's parts are the ones the original design doesn't have
  const V=viewsOf(s,att),dy=s===S?0:S.parts[0].y0-s.parts[0].y0;
  const mine=on?V.list.filter(e=>!S.parts.some(q=>q.on&&q.dn&&q.dn.id!=null&&q.dn.id===e.p.dn.id)):V.list.filter(e=>node&&dnOf(e.p)===node);
  st.vw={V,s,dy,act:mine,blk:[...new Set(mine.flatMap(e=>e.by.map(b=>b[2])))]};if(st.vwM){st.vwM.free();st.vwM=null}return st.vw}
// what blocks the cones in hand, as a red glow over those parts (draw)
function viewBlockMesh(){const W=benchViews();if(!W||!W.blk.length)return null;if(!st.vwM)st.vwM=meshOf(W.blk,[1,.32,.22]);return st.vwM}
function viewCones(o){const W=benchViews();if(!W)return;const k=DPR(),lift=v=>[v[0],v[1]+W.dy,v[2]];
  for(const ev of W.act){const c=VW_COL[ev.st]||VW_COL.ok,L=st.orbitTest?.coneLength??(isFinite(ev.far)?ev.far:Math.max(0.5,S.len*0.6)),E=proj(lift(ev.eye));if(!E)continue;
    const rim=ev.rays.filter(r=>r.ring===3),P=rim.map(r=>proj(lift(add(ev.eye,mul(r.d,L))))).filter(Boolean);
    if(P.length>2){o.fillStyle=`rgba(${c},.13)`;o.beginPath();o.moveTo(P[0][0],P[0][1]);for(const q of P)o.lineTo(q[0],q[1]);o.closePath();o.fill();
      o.strokeStyle=`rgba(${c},.55)`;o.lineWidth=1.2*k;o.stroke();o.beginPath();for(let i=0;i<P.length;i+=5){o.moveTo(E[0],E[1]);o.lineTo(P[i][0],P[i][1])}o.stroke()}
    o.strokeStyle='rgba(255,107,91,.9)';o.fillStyle='rgba(255,107,91,.95)';o.lineWidth=1.5*k;
    for(const r of ev.rays){if(!r.hit)continue;const H=proj(lift(r.hit));if(!H)continue;o.beginPath();o.moveTo(E[0],E[1]);o.lineTo(H[0],H[1]);o.stroke();o.beginPath();o.arc(H[0],H[1],2*k,0,7);o.fill()}
    if(ev===W.act[0]&&!st.orbitTest){
      // The check panel carries the details. Keep the selected part's reading between the panels.
      const name=ev.p.d.name.replace(/ \(.*\)$/,'');
      const line=ev.need==='power'?'avg '+Math.round(ev.pw*100)+'% of peak'+
        (ev.shade>0?' · '+vPct(Math.max(ev.shade,.01))+' shaded by '+ev.shBy:''):ev.line;
      const t=name+' · '+line,w=V(),px=w.W/innerWidth;
      const side=(el('edPane').offsetWidth||0)*px+8*k,room=w.W-2*side;
      if(room<=0)continue;
      o.save();o.font=`${11*k}px ui-monospace,Consolas,monospace`;o.textAlign='left';
      const width=Math.min(room,o.measureText(t).width);
      const x=clamp(E[0]+10*k,side,w.W-side-width);
      const y=clamp(E[1]-10*k,(el('pbHeader').offsetHeight||0)*px+18*k,w.H-(el('pbFoot').offsetHeight||0)*px-8*k);
      o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';o.fillStyle=`rgb(${c})`;
      o.strokeText(t,x,y,room);o.fillText(t,x,y,room);o.restore()}}}
// the bench models: where the ground, the sun and travel are from the craft at st.vth of the way round its orbit (spinning,
// st.vth's turns of the spin too). A globe, a lamp (dark in the planet's shadow) and an arrow, set round the craft
function viewModels(o){if(!st.bench||isEmpty(stackDef))return;const att=viewAtt(dView()),th=st.vth||0,E=st.orbitTest?.env||attEnv(att,th,att==='spin'?th*7:0),k=DPR();
  let R=0.5;for(const p of S.parts)if(p.on){const b=partBox(p);R=Math.max(R,b.reach,(b.hi-S.cm[1]),(S.cm[1]-b.lo))}R+=0.45;
  if(st.orbitTest)R=st.orbitTest.radius;const C=st.orbitTest?st.orbitTest.center:[0,S.cm[1],0],at=u=>proj(add(C,mul(u,R)));o.save();o.lineWidth=1.5*k;o.font=`${10*k}px ui-monospace,Consolas,monospace`;o.textAlign='center';
  const lab=(q,t)=>{o.fillStyle='rgba(220,226,235,.85)';o.fillText(t,q[0],q[1]+22*k)};
  {const q=st.orbitTest?proj(st.orbitTest.target):at(E.g);if(q){const r=11*k;o.fillStyle='#2b6c98';o.beginPath();o.arc(q[0],q[1],r,0,7);o.fill();o.fillStyle='#6f9a5a';
    for(const[a,b,s]of[[-.4,-.3,.35],[.3,.1,.4],[-.1,.45,.3]]){o.beginPath();o.ellipse(q[0]+a*r,q[1]+b*r,s*r,s*r*.6,0,0,7);o.fill()}
    o.strokeStyle='#b8933c';o.beginPath();o.arc(q[0],q[1],r+3*k,0,7);o.stroke();lab(q,'ground')}}
  {const q=at(E.s);if(q&&(!st.orbitTest||E.lit)){const r=7*k;o.fillStyle=E.lit?'#ffe9a0':'#4a4536';o.strokeStyle=E.lit?'rgba(255,233,160,.7)':'rgba(120,110,90,.6)';o.beginPath();o.arc(q[0],q[1],r,0,7);o.fill();
    if(E.lit)for(let i=0;i<8;i++){const a=i*Math.PI/4;o.beginPath();o.moveTo(q[0]+Math.cos(a)*(r+3*k),q[1]+Math.sin(a)*(r+3*k));o.lineTo(q[0]+Math.cos(a)*(r+8*k),q[1]+Math.sin(a)*(r+8*k));o.stroke()}
    lab(q,E.lit?'sun':'sun (in shadow)')}}
  {const a=at(mul(E.v,0.75)),b=at(E.v);if(a&&b){const d=norm([b[0]-a[0],b[1]-a[1],0]),n=[-d[1],d[0]];o.strokeStyle='#e9e4d6';o.fillStyle='#e9e4d6';o.lineWidth=3*k;
    o.beginPath();o.moveTo(a[0],a[1]);o.lineTo(b[0],b[1]);o.stroke();o.beginPath();o.moveTo(b[0]+d[0]*8*k,b[1]+d[1]*8*k);o.lineTo(b[0]+n[0]*6*k,b[1]+n[1]*6*k);o.lineTo(b[0]-n[0]*6*k,b[1]-n[1]*6*k);o.fill();lab(b,'travel')}}
  o.restore()}
// (Q619, bench slice 3) the part the tilt keys and buttons turn: the held part when it may go on a frame, else the selected
// mounted part. A D left and right, W S up and down (as seen from outside a side), Q E about the way out, 15° a press (a boom: 45°); straight undoes all three
function tiltNode(){if(!st.bench)return null;const h=st.held;if(h)return!isPay(h)&&!kids(h).length&&mountOK(nodeDef(h))?h:null;return st.sel&&mountAt(st.sel.at)?st.sel:null}
function tilt(i,dir){const n=tiltNode();if(!n)return;const go=()=>{const t=i<0?null:mountTiltStep(n.ti,nodeDef(n),i,dir);if(t)n.ti=t;else delete n.ti};
  if(n===st.held){go();st.ghostKey='';refresh()}else edit(go);note(`${name(n.k)}: ${mountTiltName(n.ti,nodeDef(n))}`)}
function place(slot,keep){const h=st.held;beforePlace();if(!keep)st.grab=st.stick=st.lastM=null;const D=design(),put=keep?noIds(cl(h)):h;
  if(slot.root){delete put.at;D.root=put;if(st.hang==null)st.reframe=true}else{put.at=cl(slot.at);kids(slot.p.dn).push(put)}
  ensureIds(D);if(!keep){st.held=null;st.sel=put}st.ghostKey='';editorChanged()}
  // CSS coordinates survive resolution changes, zoom and window resizing.
  let stage;
  let lastPoint=null,lastView='',moving=null;
  // A fast drag may detach and place before the renderer produces a new frame.
  // Keep the eye relative to the frame, independent of that temporary mass change.
  function anchor(){
    const r=!isEmpty(stackDef)&&rootPart();
    return r&&[r.pos[0],r.y0+r.h/2,r.pos[2]];
  }
  function pinView(w){
    const a=anchor();
    if(a)w.frameEye=sub(add(qrot(qconj(S.q),sub(w.camW,shipWorld())),S.cm),a);
  }
  function localEye(w){
    const a=w.frameEye&&st.bench&&anchor();
    return a?add(a,w.frameEye):add(qrot(qconj(S.q),sub(w.camW,shipWorld())),S.cm);
  }
  function screenPoint(x,y){
    const v=V(),r=stage.getBoundingClientRect();
    if(!v||!r.width||!r.height)return null;
    return [(x-r.left)*v.W/r.width,(y-r.top)*v.H/r.height];
  }
  function track(e){
    lastPoint=e?.target===stage?[e.clientX,e.clientY]:null;
    st.mouse=lastPoint?screenPoint(...lastPoint):null;
  }
  function followView(){
    if(!V()||!lastPoint)return;
    const v=V(),key=[v.W,v.H,innerWidth,innerHeight,...v.camW,...v.Fw,...v.R].join(',');
    if(key===lastView)return;
    lastView=key;
    st.mouse=screenPoint(...lastPoint);
    if(st.stickCSS)st.stick=screenPoint(...st.stickCSS);
    update();
  }
  // Pick the same triangles the user sees, including end caps and the outer edges of thin parts.
  const partMeshes=new WeakMap();
  function benchHit(p,o,d){
    if(!partMeshes.has(p)){
      const vertices=[];partShape(vertices,p);
      const tri=new Float64Array(vertices.length/VX*3);
      for(let n=0,i=0;n<vertices.length;n+=VX){tri[i++]=vertices[n];tri[i++]=vertices[n+1];tri[i++]=vertices[n+2]}
      partMeshes.set(p,tri);
    }
    const t=partMeshes.get(p);
    let best=Infinity;
    for(let i=0;i<t.length;i+=9){
      const ax=t[i],ay=t[i+1],az=t[i+2],bx=t[i+3]-ax,by=t[i+4]-ay,bz=t[i+5]-az;
      const cx=t[i+6]-ax,cy=t[i+7]-ay,cz=t[i+8]-az;
      const px=d[1]*cz-d[2]*cy,py=d[2]*cx-d[0]*cz,pz=d[0]*cy-d[1]*cx;
      const det=bx*px+by*py+bz*pz;if(Math.abs(det)<1e-11)continue;
      const x=o[0]-ax,y=o[1]-ay,z=o[2]-az;
      const a=(x*px+y*py+z*pz)/det;if(a<0||a>1)continue;
      const qx=y*bz-z*by,qy=z*bx-x*bz,qz=x*by-y*bx;
      const b=(qx*d[0]+qy*d[1]+qz*d[2])/det;if(b<0||a+b>1)continue;
      const h=(qx*cx+qy*cy+qz*cz)/det;if(h>0&&h<best)best=h;
    }
    return best===Infinity?null:{t:best};
  }
  function pickUp(p,copy){
    if(!st.bench)return takeOff(p,copy);
    const n=dnOf(p),snapshotBefore={redo:st.redo.slice(),sym:st.sym};
    st.sym=n.at?.n||1;
    if(!copy)moving=snapshotBefore;
    takeOff(p,copy);
    st.stickCSS=st.stick&&lastPoint?lastPoint.slice():null;
  }
  function pickListed(p){
    if(!st.bench||!p||st.held)return;
    track(null);st.press=null;
    pickUp(p,false);
    update();
  }
  // A move is a single undo step. Escape must restore the full tree, including sibling order.
  function beforePlace(){
    if(!moving)return snapshot();
    moving=null;st.stickCSS=null;
  }
  function cancelMove(){
    if(!moving)return false;
    const old=moving;moving=null;
    st.sym=old.sym;st.grab=st.stick=st.stickCSS=st.lastM=null;
    st.press=null;restore(st.undo,[]);st.redo=old.redo;
    refresh();return true;
  }
  function activePoint(slot){
    if(!slot?.p)return null;
    const p=slot.p,a=slot.at;
    if(mountAt(a)){
      const f=mountPlace(frameGeo(p.d),a);
      return f&&proj(add([p.pos[0],p.y0,p.pos[2]],f.p));
    }
    if(a==='u'||a==='d')return proj([p.pos[0],p.y0+(a==='u'?p.h:0),p.pos[2]]);
    if(radAt(a)){
      const phi=a.a+(p.inst.rot||0);
      return proj([p.pos[0]+p.d.r*Math.cos(phi),p.y0+a.y,p.pos[2]+p.d.r*Math.sin(phi)]);
    }
    return null;
  }
  function markMount(o,k){
    if(!st.bench||!st.mouse||!st.held)return;
    const s=st.slot,m=st.mouse,p=activePoint(s)||m;
    o.save();
    o.beginPath();o.moveTo(...m);o.lineTo(...p);
    o.moveTo(p[0]+7*k,p[1]);o.arc(...p,7*k,0,Math.PI*2);
    for(const x of [-1,1])for(const y of [0,1]){
      o.moveTo(p[0]+x*4*k*y,p[1]+x*4*k*(1-y));
      o.lineTo(p[0]+x*11*k*y,p[1]+x*11*k*(1-y));
    }
    o.strokeStyle='#162430';o.lineWidth=4*k;o.stroke();
    o.strokeStyle=!s?'#f0e7cb':s.bad?'#ff9469':'#74ffbd';o.lineWidth=2*k;o.stroke();
    o.restore();
  }
  // Tolerate minor jitter. On a deliberate drag, lift only the instance hit on press.
  function pointerHandlers(){
    const cvs=stage=el('gl');
    const lift=p=>{
      if(st.held||!st.bench||!p.part||p.b!==0)return;
      track({target:cvs,clientX:p.x,clientY:p.y});
      pickUp(p.part,p.mod.ctrl);p.lifted=true;
    };
    addEventListener('mousedown',e=>{
      if(!here()||!st.bench||e.target!==cvs)return;
      track(e);update();
      if(e.button===1||e.button===0&&e.shiftKey&&!st.held){st.pan=[e.clientY];e.preventDefault();e.stopPropagation();return}
      const part=!st.held&&st.mouse?rayHit(mouseRay())?.p:null;
      st.press={x:e.clientX,y:e.clientY,b:e.button,part,held:st.held,mod:{ctrl:e.ctrlKey||e.metaKey||e.altKey,shift:e.shiftKey}};
      if(e.button===0&&(st.held||part))e.stopPropagation();
    },true);
    addEventListener('mousemove',e=>{
      if(!here()||!st.bench)return;
      if(st.pan){const dy=e.clientY-st.pan[0];st.pan[0]=e.clientY;cam.edY=clamp((cam.edY||0)+dy*cam.dist*.0016,-S.len,S.len);return}
      const p=st.press;
      if(p&&!p.drag&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>5){p.drag=true;lift(p)}
      track(e);update();
    });
    addEventListener('mouseup',e=>{
      if(!st.bench)return;
      const p=st.press;st.press=null;
      if(!here()||st.pan){st.pan=false;return}
      if(!p)return;
      if(e.target!==cvs){
        if(p.lifted&&st.held)drop();
        track(null);update();return;
      }
      if(p.drag&&!p.lifted&&!(p.held&&st.bench))return;
      track(e);update();
      if(p.b===0){
        if(st.held){
          const s=st.slot;
          if(s)s.bad=collides(trial(s));
          if(s&&!s.bad)place(s,p.mod.shift);
          else if(s?.bad)note('Blocked: it would overlap a part');
          else parkHeld(p.mod.shift);
        }else if(p.part&&!p.held)pickUp(p.part,p.mod.ctrl);
        else if(st.sel){st.sel=null;refresh()}
      }else if(p.b===2){
        if(st.held)drop();
        else if(p.part){st.sel=dnOf(p.part);payload.review('tools');refresh()}
        else if(st.sel){st.sel=null;refresh()}
      }
      update();
    });
    addEventListener('blur',()=>{
      if(!here()||!st.bench)return;
      if(st.press?.lifted)cancelMove();
      st.pan=false;st.press=null;track(null);update();
    });
  }
function takeOff(p,copy){const n=dnOf(p),D=design();
  if(!copy&&n===D.root&&kids(n).length){snapshot();const pk=D.park;D.root=null;if(pk)D.park=pk;st.held=n;st.sel=null;st.ghostKey='';editorChanged();   // the whole rocket (Q327); parked parts wait, placed relative to the root
    note('Holding the whole rocket · right-click drops it');return}
  if(copy){st.held=noIds(cl(n));delete st.held.at;st.sel=null;st.ghostKey='';refresh();return}
  st.grab=st.stick=st.lastM=null;
  if(mountAt(n.at)&&p.pose&&st.mouse){const fp=proj(p.pose.f),par=parentOf(D.root,n);   // (Q618) its base stays under the pointer, and it waits where it was until moved
    if(fp&&!st.bench)st.grab=[fp[0]-st.mouse[0],fp[1]-st.mouse[1]];st.stick=st.mouse.slice();if(par)st.lastM={n:par,at:cl(n.at)}}
  snapshot();detachNode(n);st.held=n;st.sel=null;st.ghostKey='';editorChanged()}
function grab(k,fromList=false){if(moving)return payload.say('Place or cancel the move');
  if(!st.bench){showLibrary(false);clearView(false)}
  if(!fromList)el('partFind').value='';
  st.lastPick=k;markSeen(k);
  st.grab=st.stick=st.lastM=null;st.held={k,c:[]};if(PARTS[k].kind==='rover'&&typeof rvPack==='function')st.held.rvd=rvPack();st.sel=null;st.ghostKey='';refresh();partFocus(k);note(`${name(k)}: ${st.bench&&mountOK(PARTS[k])?'click a side, edge or corner of a frame, or a glowing node':'click a glowing node or the side of a part'}`)}
// Q679. Keep the workbench on the real payload tree and inventory. A shortcut
// is only a proposed slot. A player can always choose a different mount.
const payload=(()=>{
  const kit=['frame','core6','scam','whip','bpanel'];
  const fits={frame:'Place frame',core6:'Fit core on top',scam:'Fit flush on side',whip:'Fit whip on rim',bpanel:'Fit two cells'};
  const editor=()=>el('editor');
  let parts=[],timer;
  const pics={
    frame:`<path fill="#9babb1" d="M6 15L16 6h23l11 9v23L39 47H16L6 38Z"/><path fill="#d8e4e6" d="M6 15L16 6h23l11 9-11 8H16Z"/><path fill="#345269" d="M12 15l7-5h17l7 5-7 4H19Z"/><path fill="#d6c8a6" d="M16 23h23v24H16Z"/><path fill="#5b7889" d="M39 23l11-8v23l-11 9Z"/><path d="M16 26h23M16 43h23M19 27l17 15m0-15L19 42M8 20l6 18m33-15-5 17" fill="none"/>`,
    core6:`<path fill="#8095a4" d="M5 21h46v13c0 11-46 11-46 0Z"/><path fill="#c2914e" d="M5 25c0 11 46 11 46 0v5c0 11-46 11-46 0Z"/><ellipse cx="28" cy="21" rx="23" ry="9" fill="#e0e6e4"/><ellipse cx="28" cy="21" rx="14" ry="5" fill="#6c8997"/><ellipse cx="28" cy="21" rx="8" ry="2.5" fill="#d8e6e4"/><path d="M12 27v12m29-10v12m-20-11v12" stroke="#22374b"/>`,
    scam:`<path fill="#6e8291" d="M6 13l13-7 24 7v21l-14 8L6 35Z"/><path fill="#d7c495" d="M6 13l23 7v22L6 35Z"/><path fill="#e5e5d9" d="M6 13l13-7 24 7-14 7Z"/><path fill="#647a86" d="M37 17l12 7-9 19-14-6c-7-4 2-23 11-20Z"/><ellipse cx="44" cy="34" rx="8" ry="11" fill="#dce3da" transform="rotate(26 44 34)"/><ellipse cx="44" cy="34" rx="5.3" ry="8.3" fill="#204869" transform="rotate(26 44 34)"/><path stroke="#9be5ff" d="M42 34l2-3M9 19l10 3M9 23l10 3"/>`,
    whip:`<ellipse fill="#b2c3c5" cx="23" cy="44" rx="16" ry="5"/><path fill="#e1bc77" d="M14 43l5-10h10l4 10q-9 6-19 0Z"/><path d="M24 35L39 4" stroke="#b7d1df" stroke-width="3"/><path d="M25 34l6-13" stroke="#657a8a" stroke-width="4"/><circle cx="39" cy="4" r="2.5" fill="#eeb669"/>`,
    bpanel:`<g transform="matrix(1 -.25 0 1 0 7)"><rect x="10" y="6" width="34" height="40" fill="#e1d8b5"/><rect x="13" y="9" width="28" height="34" fill="#30527e"/><path fill="none" stroke="#96b7d3" stroke-width=".9" d="M20 9v34m7-34v34m7-34v34M13 16h28m-28 7h28m-28 7h28m-28 7h28"/></g>`
  };
  const svg=k=>`<svg viewBox="0 0 56 54" width="54" height="52" stroke="#132333" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">${pics[k]||""}</svg>`;
  // Orthogonal dimensions on an axonometric drawing. The placed frame uses these exact settings.
  function diagram(shape){
    const {n,w,h}=shape,scale=Math.min(245,272/w,210/h),r=scale*w/2,l=scale*h/2;
    const project=(i,top)=>{
      const a=(i-.32)*Math.PI*2/n;
      return [Math.round(243+r*Math.cos(a)),Math.round(179+(top?-l:l)+r*.37*Math.sin(a))];
    };
    const pt=(x,y)=>x+','+y,lines=(a,b,c,d)=>`<path d="M${pt(a,b)}L${pt(c,d)}"/>`;
    let m='',cap=[];
    for(let i=0;i<n;i++){
      const A=project(i,true),U=project(i+1,true),B=project(i,false),V=project(i+1,false);
      cap.push(A);
      m+=`<g ${A[0]<U[0]?'stroke-dasharray="4 5" opacity=".55"':''}><path d="M${A}L${B}L${V}"/><path d="M${A}L${V}M${B}L${U}" opacity=".44"/></g>`;
    }
    const w1=Math.round(243-r),w2=Math.round(243+r),h1=Math.round(179-l),h2=Math.round(179+l);
    return `<svg viewBox="0 0 500 396" font-family="Courier Prime,monospace" fill="none" stroke="#afd7df" stroke-width="1.5" aria-label="Frame preview, ${w} meters across by ${h} meters tall">
    <g opacity=".42" stroke-dasharray="10 5 2 5"><path d="M243 4V350M58 179H415"/></g>
    <g stroke="#91b9cb" opacity=".54"><path d="M21 42V20H43M457 20H479V42M21 336V358H43M457 358H479V336"/></g>
    ${m}<polygon points="${cap.join(' ')}" fill="#376484" stroke-width="2.5"/>
    <polygon points="${cap.map(([x,y])=>pt(243+.8*(x-243),h1+.8*(y-h1))).join(' ')}" fill="#1f435e"/>
    ${cap.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.4" fill="#d5e3dd"/>`).join('')}
    <g stroke="#f7c87b" stroke-width="1.1"><path d="M${w1} 338v28m0-11H${w2}m0 11v-28M402 ${h1}h36m-10 0V${h2}m-26 0h36"/>
    ${lines(w1-4,360,w1+4,350)}${lines(w2-4,360,w2+4,350)}${lines(423,h1+5,433,h1-5)}${lines(423,h2+5,433,h2-5)}</g>
    <g fill="#f9d391" stroke="none" text-anchor="middle" font-size="18"><text x="243" y="381">${w.toFixed(1)} m</text><text transform="translate(451 179) rotate(90)">${h.toFixed(1)} m</text></g>
    </svg>`;
  }

  function panels(show){
    editor().classList.toggle('pbClear',!show);
    el('pbPanelLabel').textContent=show?'Hide panels':'Show panels';
    el('pbPanels').setAttribute('aria-expanded',String(show));
    if(!show)el('pbTip').textContent='';
  }
  function shelf(tab){
    editor().dataset.shelf=tab;
    for(const b of el('pbShelf').querySelectorAll('[data-shelf]'))b.setAttribute('aria-pressed',String(tab===b.dataset.shelf));
    panels(true);
  }
  function review(tab){
    editor().dataset.review=tab;
    for(const b of el('pbReview').querySelectorAll('[data-review]'))b.setAttribute('aria-pressed',String(tab===b.dataset.review));
    panels(true);
  }
  function open(e){
    el('pbName').value=e.name;st.vth=0;st.bench.shape={...FR0};
    el('partFind').value='';el('pbToast').textContent=el('pbTip').textContent='';
    shelf('kit');review('checks');
  }
  function close(){
    if(st.orbitTest)st.orbitTest.close();
    parts=[];panels(true);el('gl').style.cursor='';
    el('pbList').innerHTML=el('pbDraft').innerHTML=el('pbActions').innerHTML='';
    delete editor().dataset.shelf;delete editor().dataset.review;
  }
  function say(text){
    clearTimeout(timer);el('pbToast').textContent=text;
    timer=setTimeout(()=>el('pbToast').textContent='',3200);
  }
  function nextPart(){
    if(isEmpty(stackDef))return 'frame';
    const kind=k=>parts.some(p=>p.d.kind===k);
    if(!kind('core'))return 'core6';
    if(!kind('cam'))return 'scam';
    if(!kind('ant'))return 'whip';
    if(!kind('solar')&&!kind('rtg'))return 'bpanel';
  }
  function choose(k){
    if(moving)return say('Place or cancel the move');
    if(st.held?.k===k){drop();return}
    if(isEmpty(stackDef)&&PARTS[k].surf)return say('This part needs a surface');
    grab(k);
    if(k==='frame'&&isEmpty(stackDef))st.held.fr={...st.bench.shape};
  }
  function fit(k){
    if(moving||st.held&&st.held.k!==k||k!=='frame'&&!partOpen(k).ok)return;
    if(!st.held)choose(k);
    if(!st.held||st.held.k!==k)return;
    if(k==='frame'&&isEmpty(stackDef)){
      st.held.fr={...st.bench.shape};place({root:true},false);center();return}
    const p=!isEmpty(stackDef)&&rootPart();
    if(!p||p.d.key!=='frame')return;
    const f=frOf(p.dn.fr),at={core6:'u',scam:{f:'s1',s:.5,t:.5,n:1},
      whip:{f:'top',s:.5,t:-.72,n:1},bpanel:{a:0,y:f.h/2,cy:.4,n:2}}[k];
    if(!at)return;
    const slot={p,at};
    if(k==='core6'&&kids(p.dn).some(n=>n.at==='u')||collides(trial(slot)))return say('Mount occupied. Choose another spot.');
    place(slot,false);
  }
  function center(){
    if(isEmpty(stackDef))return;
    if(topPrev)topView();st.reframe=true;frameCam();cam.pitch=.3;cam.yaw=.68;cam.dist=Math.max(3.65,cam.dist*.92);render();
  }
  function tile(k,i){
    const lock=partOpen(k),installed=parts.filter(p=>p.d.key===k).length;
    const p=parts[i],data=p?'data-inspect="'+i+'"':'data-kit="'+k+'"',copies=p?p.dn.at?.n||1:0;
    const active=p?st.sel===p.dn:st.held?.k===k;
    const hint=p?(copies>1?'×'+copies+' · ':'')+Math.round(partMass(p)*1000)+' kg':
      (installed?installed+' fitted · ':'')+Math.round(PARTS[k].m*1000)+' kg';
    const title=p?'Inspect '+p.d.name:lock.ok?'Pick up '+name(k):'Design only · '+lock.why;
    return '<div class="pbTile"><button '+data+' title="'+esc(title)+'" aria-pressed="'+!!active+'">'+
      (pics[k]?svg(k):'')+'<span>'+esc(p?p.d.name:name(k))+'<em>'+hint+'</em>'+
      (lock.ok?'':'<em class="pbLock">Locked · '+esc(lock.short)+'</em>')+'</span></button>'+
      (p&&!st.held?'<button data-lift="'+i+'" title="Move '+esc(p.d.name)+'">Move</button>':'')+'</div>';
  }
  function render(){
    const b=st.bench;if(!b)return;
    const empty=isEmpty(stackDef),h=st.held,held=h?.k,tab=editor().dataset.shelf;
    parts=empty?[]:S.parts.filter(p=>p.on&&p.dn&&!p.inst.rdec);
    const unique=new Set(),fitted=parts.map((p,i)=>{
      if(unique.has(p.dn))return '';unique.add(p.dn);return tab==='fitted'?tile(p.d.key,i):''});
    el('pbList').innerHTML=tab==='kit'?kit.map(k=>tile(k)).join(''):tab==='fitted'?(fitted.join('')||'No parts fitted'):'';
    el('pbMass').innerHTML=(empty?'0':Math.round(S.mass*10)/10)+' kg <span>'+parts.length+' fitted · '+(empty?fmtM(0):fmtM(vesselCost(S.parts).cost))+'</span>';
    el('pbUndo').disabled=!st.undo.length;el('pbRedo').disabled=moving||!st.redo.length;
    el('pbCenter').disabled=el('pbTop').disabled=empty;
    el('pbTop').setAttribute('aria-pressed',String(!!topPrev));
    el('pbCarry').disabled=empty||!!h;
    el('pbSave').disabled=!!moving;
    el('pbOrbit').disabled=!!h||!parts.some(p=>p.d.view?.need==='ground');
    el('pbPhase').value=Math.round((st.vth||0)*360);el('pbPhase').disabled=empty;
    for(const a of el('pbOrient').querySelectorAll('[data-att]')){
      a.disabled=empty||!!moving;
      a.setAttribute('aria-pressed',String(a.dataset.att===viewAtt(dView())))}
    const draft=empty&&!moving&&(!h||held==='frame'),shape=b.shape;
    el('pbDraft').innerHTML=draft?'<div id="pbDrawing"><small>Frame · Preview</small><button id="pbPlace" title="Place frame" aria-label="Place frame">'+diagram(shape)+'</button><div>'+
      FR_N.map(([n,t])=>'<button data-shape="'+n+'" aria-pressed="'+(shape.n===n)+'">'+t+'</button>').join('')+'</div></div>':'';
    const k=held||nextPart(),suggest=k&&fits[k]&&!moving&&partOpen(k).ok&&!parts.some(p=>p.d.key===k)&&
      (k==='frame'?empty:!empty&&stackDef.root.k==='frame');
    const park=stackDef.park?.length||0;
    el('pbMode').textContent=held?'In hand':suggest?'Suggested mount':park?'Parked':'Payload';
    el('pbAction').textContent=held||suggest?name(k):park?park+' unattached':empty?'Choose a starting part':payById(b.id)?.name||'Payload';
    const cam=tiltNode();
    el('pbActions').innerHTML=(held?'<button data-put="1">'+(moving?'Cancel move':'Put back')+'</button>':'')+
      (cam?.k==='scam'?'<button data-angle="0">Mount flush</button><button data-angle="90">Tilt 90°</button>':'')+
      (suggest?'<button class="pbPrimary" data-fit="'+k+'">'+fits[k]+'</button>':'')+
      (!empty?'<button data-review="tools">'+(st.sel?'Edit part':'Tools')+'</button>':'')+
      (empty&&!h&&!partOpen('frame').ok?'<button data-shelf="starters">Starters</button>':'');
  }
  function init(){
    const ed=editor(),nameField=el('pbName');
    nameField.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Escape')nameField.blur()};
    nameField.oninput=()=>{const e=payById(st.bench.id);if(e&&nameField.value.trim()){e.name=nameField.value.trim();HOOK.save?.()}};
    nameField.onblur=()=>{if(st.bench)nameField.value=payById(st.bench.id).name};
    el('pbSave').onclick=()=>benchClose(false,true);el('pbCarry').onclick=()=>benchClose(true);
    el('pbUndo').onclick=()=>restore(st.undo,st.redo);el('pbRedo').onclick=()=>restore(st.redo,st.undo);
    el('pbTop').onclick=()=>{topView();render()};el('pbCenter').onclick=center;
    el('pbPanels').onclick=()=>panels(ed.classList.contains('pbClear'));
    el('pbPhase').oninput=e=>{st.vth=+e.target.value/360};
    el('pbPhase').onkeydown=e=>e.stopPropagation();
    el('pbOrbit').onclick=()=>{
      const lenses=parts.filter(p=>p.d.view?.need==='ground');
      openOrbitPreview(Math.max(0,lenses.findIndex(p=>p.dn===st.sel)))};
    ed.addEventListener('click',e=>{
      if(!st.bench||st.orbitTest)return;
      const target=e.target.closest('button');if(!target)return;
      const a=target.dataset;
      if(a.shelf){shelf(a.shelf);render();return}
      if(a.review){review(a.review);return}
      if(a.att&&!moving){edit(()=>{const d=design();if(a.att==='ground')delete d.att;else d.att=a.att});return}
      if(a.shape){st.bench.shape.n=+a.shape;if(st.held?.k==='frame'){st.held.fr={...st.bench.shape};st.ghostKey=''}render();return}
      if(target.id==='pbPlace'){fit('frame');return}
      if(a.kit){choose(a.kit);return}
      if(a.fit){fit(a.fit);return}
      if(a.put){drop();return}
      if(a.angle){
        const n=tiltNode();if(!n)return;
        const apply=()=>{if(a.angle==='0')delete n.ti;else n.ti=[6,0,18]};
        if(n===st.held){apply();st.ghostKey='';refresh()}else edit(apply);
      }
      if(a.inspect!=null&&!st.held){st.sel=parts[+a.inspect].dn;review('tools');refresh()}
      if(a.lift!=null&&!st.held)pickListed(parts[+a.lift]);
    });
    const tip=el('pbTip');
    const show=e=>{
      if(!st.bench)return;
      const button=e.target.closest?.('button[title]');if(!button)return;
      const r=button.getBoundingClientRect();tip.textContent=button.title;
      tip.style.left=clamp(r.left,4,innerWidth-tip.offsetWidth-6)+'px';
      tip.style.top=(r.bottom+tip.offsetHeight+12<innerHeight?r.bottom+5:r.top-tip.offsetHeight-5)+'px';
    };
    for(const event of ['focusin','pointerover'])ed.addEventListener(event,show);
    for(const event of ['focusout','pointerout','click'])ed.addEventListener(event,()=>{if(st.bench)tip.textContent=''});
  }
  return {open,close,render,init,panels,review,shelf,say};
})();

// Body-space preview of one ideal, orbit-relative pointing direction.
// Tilt moves the base-down vector toward the lens. Roll about nadir to look
// for better sunlight without losing the target. No mounting or attitude edits.
function orbitReading(ship,index,tilt,roll,phase){
  const lenses=ship.parts.filter(p=>p.on&&p.d.view?.need==='ground');
  const target=lenses[index];
  if(!target)throw Error('Choose a mounted camera');
  const bore=norm(viewEye(target).bore),down=[0,-1,0],rad=Math.PI/180;
  const arc=cross(down,bore),axis=len(arc)>1e-9?norm(arc):[0,0,1];
  const aim=Math.acos(clamp(dot(down,bore),-1,1))/rad;
  tilt=tilt??aim;
  const turn=qmul(qaxis(axis,tilt*rad),qaxis(down,-roll*rad));
  const where={turn},V=viewsOf(ship,'ground',where),ev=V.list.find(e=>e.p===target);
  const env=attEnv('ground',phase,0,where),watts=viewPower(V)?.W||0;
  const angle=Math.acos(clamp(dot(norm(ev.bore),env.g),-1,1))/rad;
  return {V,ev,angle,env,watts,tilt,turn,aim};
}

function sunnyRoll(ship,index){
  let best={watts:-1,roll:0};
  for(let step=0;step<24;step++){
    const roll=step>12?step*15-360:step*15;
    const {watts}=orbitReading(ship,index,null,roll,0);
    if(watts>best.watts+.005)best={watts,roll};
  }
  return best;
}
function openOrbitPreview(index=0){
  const ship=S,cameras=ship.parts.filter(p=>p.on&&p.d.view?.need==='ground');
  if(!st.bench||st.held||st.orbitTest||!cameras[index])return;
  const dialog=document.createElement('dialog');
  dialog.id='wb-rehearsal';dialog.setAttribute('aria-labelledby','wr-title');
  dialog.innerHTML=`
    <header><div><small>Payload bench &nbsp; / &nbsp; ${TELLUS.name} · ${VIEW_ALT/1000} km</small><h2 id="wr-title">Orbit preview</h2></div>
      <button id="wr-close" autofocus>← Back to bench</button></header>
    <section class="wr-left">
      <small>Point the satellite</small>
      <label id="wr-choose">Camera<select id="wr-lens"></select></label>
      <div class="wr-pair"><button id="wr-base">Base down</button><button id="wr-aim">Camera down</button></div>

      <label>Turn <output id="wr-degrees"></output><input type="range" id="wr-tilt" min="-180" max="180" step="1"></label>
      <label>Roll <output id="wr-bank"></output><input type="range" id="wr-roll" min="-180" max="180" step="1"></label>
      <button id="wr-best" title="Test camera down at 15° steps"></button>
      <p id="wr-suggest"></p>
      <div class="wr-note">Preview only · Flight controls unchanged</div>
    </section>
    <section class="wr-right" aria-live="polite">
      <small>Camera test</small>
      <div><span>Point directly below</span><strong id="wr-target"></strong><p id="wr-offset"></p></div>
      <div><span>Lens clearance</span><strong id="wr-clear"></strong><p id="wr-block"></p></div>
      <div><span>Preview average</span><strong id="wr-watts"></strong><p id="wr-compare"></p><p id="wr-flight"></p></div>
      <p id="wr-steer"></p>
    </section>
    <div id="wr-space" aria-label="Satellite and camera cone. Drag to look around.">
      <span>Drag to orbit</span>
    </div>
    <footer><div><label for="wr-phase">Orbit position</label><b id="wr-light"></b></div>
      <input type="range" id="wr-phase" min="0" max="360" value="0" step="1">
      <div class="wr-times"><span>Noon</span><span>Midnight</span><span>Noon</span></div>
    </footer>`;
  el('editor').appendChild(dialog);
  const $r=k=>dialog.querySelector('#wr-'+k),place=(k,text)=>{$r(k).textContent=text};
  const deg=v=>Math.round(v)+'°',W=v=>Number(v.toFixed(1))+' W';
  const say=(k,t,ok)=>{place(k,t);$r(k).className=ok?'good':'caution'};
  const root=rootPart(),center=[root.pos[0],root.y0+root.h/2,root.pos[2]];
  const radius=Math.max(.86,...ship.parts.filter(p=>p.on).map(p=>{
    const b=partBox(p);return Math.max(b.reach,b.hi-center[1],center[1]-b.lo)+.25;
  }));
  const power=powerBudget(ship,{r:TELLUS.R+VIEW_ALT,beta:VIEW_BETA});
  let best=null;
  place('flight','Flight estimate · '+W(power.avg));
  let yaw=.64,pitch=.17,phase=0,roll=0,tilt=null,base,read,drag;
  const orbit={close,
    center,radius,
    camera(width,height){
      const q=qmul(ship.q,read.turn);
      const right=[Math.cos(yaw),0,-Math.sin(yaw)],horizontal=[Math.sin(yaw),0,Math.cos(yaw)];
      const Fw=qrot(q,add(mul(horizontal,-Math.cos(pitch)),[0,-Math.sin(pitch),0]));
      const R=qrot(q,right),U=cross(R,Fw);
      const pivot=add(shipWorld(),qrot(ship.q,sub(center,ship.cm)));
      const space=$r('space').getBoundingClientRect();
      const fraction=Math.min(space.width,space.height)/innerHeight;
      const distance=radius*(2.45/fraction+.44);
      const camW=add(sub(pivot,mul(Fw,distance)),mul(U,-.055*distance));
      return {camW,Fw,R,U};
    }
  };
  cameras.forEach((p,i)=>{
    const opt=document.createElement('option');
    opt.value=String(i);opt.textContent=(i+1)+' · '+p.d.name;
    $r('lens').appendChild(opt)});
  $r('lens').value=String(index);$r('choose').hidden=cameras.length<2;
  function clearMesh(){
    if(st.vwM){st.vwM.free();st.vwM=null}
    st.vwKey=null;
  }
  function light(){
    const env=orbit.env=attEnv('ground',phase,0,read.V.where);
    place('light',deg(phase*360)+' · '+(env.lit?'Sunlit':'In shadow'));
  }
  function update(){
    read=orbitReading(ship,index,tilt,roll,phase);
    const {ev,angle,watts}=read;
    const depth=Math.max(.44,radius-dot(sub(ev.eye,center),read.env.g));
    orbit.target=add(ev.eye,mul(read.env.g,depth));
    orbit.coneLength=Math.min(depth,radius)/Math.cos(.97*ev.half);
    orbit.view={V:read.V,s:ship,dy:0,act:[ev],blk:ev.by.map(b=>b[2])};
    clearMesh();light();
    st.orbitTest=orbit;
    $r('tilt').value=read.tilt;$r('roll').value=roll;
    const baseSelected=tilt===0&&roll===0;
    $r('base').setAttribute('aria-pressed',baseSelected);
    $r('aim').setAttribute('aria-pressed',!baseSelected&&angle<.001);
    place('degrees',deg(read.tilt));place('bank',deg(roll));
    const inside=angle<=ev.p.d.view.cone+1e-6;
    say('target',angle<.001?'Centered':inside?'Inside the shot':'Outside the shot',inside);
    place('offset',deg(angle)+' off center · '+deg(ev.p.d.view.cone)+' to the edge');
    say('clear',ev.blocked>0?Math.max(1,Math.round(ev.blocked*100))+'% blocked':'Clear',ev.blocked===0);
    place('block',ev.blocked?'Blocked by '+ev.by[0][0]:'');
    const avg=watts+(power.rtg||0),original=base.watts+(power.rtg||0);
    say('watts',W(avg)+' in · '+W(power.use)+' used',avg>=power.use);
    place('compare','Base down · '+W(original));
    place('steer',ship.torque>0?'Steering available':'No steering fitted');
  }
  function select(i){
    index=i;tilt=null;roll=0;
    base=orbitReading(ship,index,0,0,phase);
    best=power.peak>0?sunnyRoll(ship,index):null;
    $r('best').hidden=!best;
    if(best)place('best','Camera down · Roll '+deg(best.roll)+' ↗');
    place('suggest',best?'Best of 24 rolls · '+W(best.watts+power.rtg):'');
    clearMesh();update();
  }
  function close(){
    clearMesh();st.orbitTest=null;
    window.removeEventListener('keydown',keys,true);
    dialog.close();dialog.remove();refresh();
  }
  function keys(e){
    e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
    else if(e.shiftKey&&e.target.type==='range'&&/^Arrow/.test(e.key)){
      e.preventDefault();e.target.value=+e.target.value+(/Right|Up/.test(e.key)?15:-15);
      e.target.dispatchEvent(new Event('input'));
    }
  }
  $r('close').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  $r('lens').onchange=e=>select(+e.target.value);
  $r('base').onclick=()=>{tilt=0;roll=0;update()};
  $r('aim').onclick=()=>{tilt=null;update()};
  $r('best').onclick=()=>{tilt=null;roll=best.roll;update()};
  $r('tilt').oninput=e=>{tilt=+e.target.value;update()};
  $r('roll').oninput=e=>{roll=+e.target.value;update()};
  $r('phase').oninput=e=>{phase=+e.target.value/360;light()};
  const space=$r('space');
  space.onpointerdown=e=>{space.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
  space.onlostpointercapture=()=>drag=null;
  space.onpointermove=e=>{
    if(!drag)return;
    yaw-=(e.clientX-drag[0])*.008;pitch=clamp(pitch+(e.clientY-drag[1])*.008,-1.4,1.4);
    drag=[e.clientX,e.clientY];
  };
  window.addEventListener('keydown',keys,true);
  dialog.showModal();select(index);
}

// ---- the payload bench (Q416, D24, PROBES § 6.1): the same builder, editing a payload design instead of the rocket. Opening it
// puts the rocket aside (with its undo); Done writes the payload back to PROG.payloads, brings the rocket back and brings its
// blocks up to date (paySync); "Done, and pick it up" hands you the block to put on the rocket
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function grabPay(e){if(!e||!e.d||!e.d.root){note('An empty payload: open it on the bench and build it first');return}
  st.held=payNode(e);st.sel=null;st.ghostKey='';refresh();note(`${e.name}: place it on a glowing node`)}
function benchOpen(e){if(st.bench)return;if(!e)e=payNew(null,null);
  st.bench={id:e.id,back:{def:stackDef,undo:st.undo,redo:st.redo,gap:st.gap,pin:st.pin,sym:st.sym}};st.sym=1;st.undo=[];st.redo=[];st.held=null;st.sel=null;st.pin=null;st.gap=0;   // sym: symmetry off on the bench (Q618, D47)
  stackDef=cl(e.d&&e.d.root?e.d:{v:2,root:null});st.reframe=true;payload.open(e);editorChanged()}
function benchSave(explicit){if(!st.bench)return null;const e=payById(st.bench.id);if(!e)return null;
  // Leaving Assembly also saves. Only a deliberate save may empty a linked payload.
  if(isEmpty(stackDef)&&e.d?.root&&(!explicit||!confirm(`Save “${e.name}” empty? Linked rockets will lose its parts.\nCancel keeps the saved parts.`)))return e;
  e.d=isEmpty(stackDef)?{v:2,root:null}:cl(design());e.m=isEmpty(stackDef)?0:S.mass/1000;HOOK.save&&HOOK.save();return e}
function benchClose(pick,explicit=false){if(!st.bench)return;cancelMove();payload.close();lastPoint=null;const e=benchSave(explicit),b=st.bench.back;st.bench=null;
  stackDef=b.def;st.undo=b.undo;st.redo=b.redo;st.gap=b.gap||0;st.pin=b.pin;if(b.sym)st.sym=b.sym;st.held=null;st.sel=null;st.reframe=true;st.grab=st.stick=st.lastM=null;
  const n=isV2(stackDef)?paySync(stackDef):0;if(pick&&e&&e.d.root)st.held=payNode(e);editorChanged();palette();
  note(pick&&st.held?`${e.name}: click a glowing node to put it on`:n?`${e.name} updated on the rocket`:'Back to the rocket')}
// one click from the bench's balance check (Caio's round-2 note): a balance weight opposite the centre of mass's offset, on the
// widest part of the main stack (the longest lever), just heavy enough to bring it back
function addBalance(){if(!st.bench||moving||isEmpty(stackDef))return;const D=design(),off=Math.hypot(S.cm[0],S.cm[2]);if(off<0.005){note('Already balanced');return}
  const host=S.parts.filter(p=>p.on&&p.core&&!p.inst.surf&&!p.inst.rdec).sort((x,y)=>y.d.r-x.d.r)[0];if(!host)return;const B=host.dn;   // the widest part on the main stack: the longest lever, the lightest weight
  const rw=Math.hypot(host.pos[0],host.pos[2])+host.d.r+PARTS.bwt.off,kg=Math.ceil(S.mass*off/(rw-0)),a=Math.atan2(-S.cm[2],-S.cm[0])-(host.inst.rot||0);
  edit(()=>{kids(B).push({k:'bwt',at:{y:+(host.h/2).toFixed(3),a:+a.toFixed(5),n:1,cy:PARTS.bwt.h/2},wk:kg,c:[]});ensureIds(D)});note(`A ${kg} kg balance weight opposite the offset`)}
// a block whose bench copy is gone gets a new one from what it carries
function payFromBlock(n){const e=payNew(n.name,n.pd);n.pid=e.id;n.name=e.name;return e}
// the parts a fairing encloses, lifted onto the bench as a new payload: the design re-hung from the fairing, whose top child (the
// enclosed stack and everything on it) becomes the block
function makePay(f){const D=design(),path=rootPath(D.root,f);if(!path||!path.slice(1).every(x=>x.at==='u'||x.at==='d')){note('Only for a fairing on the main stack');return}
  const top0=kids(f).find(c=>c.at==='u')||(path.length>1&&path[path.length-1]===f&&f.at==='d'?path[path.length-2]:null);if(!top0||isPay(top0)){note('Nothing on top of the fairing to lift');return}
  snapshot();if(path.length>1)reroot(path);const top=kids(f).find(c=>c.at==='u');if(!top){note('Nothing on top of the fairing to lift');return}
  const sub=noIds(cl(top));delete sub.at;const e=payNew(null,{v:2,root:sub});e.m=0;const blk={...payNode(e),at:'u'};if(top.j)blk.j=top.j;f.c[f.c.indexOf(top)]=blk;
  ensureIds(D);st.sel=blk;editorChanged();e.m=S.parts.filter(p=>p.on&&p.dn.payOf===blk&&!isAdapter(p.d)).reduce((a,p)=>a+partMass(p),0);HOOK.save&&HOOK.save();palette();note(`Made ${e.name}: open it on the bench to change it`)}
function drop(){if(!st.held||cancelMove())return;st.held=null;st.grab=st.stick=st.lastM=null;if(isEmpty(stackDef)&&stackDef&&stackDef.park)delete stackDef.park;st.ghostKey='';refresh();if(st.lastPick&&here())partFocus(st.lastPick)}
function del(n){if(!n)return;snapshot();detachNode(n);if(st.sel&&nodes(n).includes(st.sel))st.sel=null;editorChanged()}
let noteT=0;function note(t){if(st.bench&&/^(Blocked|Already balanced|.*parked:|.*goes on the side)/.test(t))payload.say(t);st.msg=t;noteT=performance.now();const e=el('target');if(e)e.innerHTML=statusHTML()}
// (Q236, PLAYTEST #39) how many copies a radial placement makes, in plain sight while a part is held: on the side of a
// part it goes on ×n around it (stack nodes take one). The same choice as the toolbar's and X / Shift+X.
function mountsHTML(){return`<div class="bmounts"><span>radial mounts</span>${SYM.map(n=>`<button data-sym="${n}" class="${st.sym===n?'on':''}">×${n}</button>`).join('')}<span class="dim">[X]</span></div>`}
function statusHTML(){
  if(st.msg&&performance.now()-noteT<6000)return`<span class="acc">${st.msg}</span>`+(st.held?mountsHTML():'');
  if(st.held)return`holding <b>${name(st.held.k)}</b>${nodes(st.held).length>1?` +${nodes(st.held).length-1}`:''} · right-click drops it`+mountsHTML();
  const pk=parkedInst().length;if(pk&&!isEmpty(stackDef))return`<span class="warn">${pk} part${pk>1?'s':''} not attached</span> · left behind at launch`;
  return isEmpty(stackDef)?'pick a part to start':''}

// the builder acts only on the Assembly (R28): mode 'editor' is also the title, the Rollout, the Program, the Mission card and the
// Debrief, where a click on the rocket had picked parts up and the keys had edited the design unseen. Headless (no screens) it's on.
const here=()=>mode==='editor'&&(typeof screenNow!=='function'||screenNow()==='assembly');
// ---- per-frame: hover and ghost. Recomputed on mouse move; meshes cached by a key so they rebuild only on change.
function update(){
  {const b=el('bldbin');if(b)b.style.display=st.held&&st.bench&&here()?'block':'none'}   // (Q618) the bench's bin
  {const t=el('bldtilt');if(t)t.style.display=st.bench?'inline':'none'}   // (Q619) the tilt keys, on the bench only
  if(!here())return;
  if(st.held){st.slot=findSlot();st.hover=null}
  else{st.slot=null;const h=st.mouse&&!st.press?rayHit(mouseRay()):null;st.hover=h?dnOf(h.p):null}
  if(st.bench&&stage)stage.style.cursor=st.held?'crosshair':st.hover?'grab':'default';
  tooltip()}
function meshOf(list,tint){const a=[];for(const p of list)partShape(a,p);if(tint)for(let i=0;i<a.length;i+=VX){a[i+6]=tint[0];a[i+7]=tint[1];a[i+8]=tint[2];a[i+9]=0}return a.length?makeMesh(a):null}
function ghostMeshes(){const s=st.slot,key=st.held?JSON.stringify([st.held,s&&s.root,s&&s.p&&s.p.i,s&&s.at]):'';
  if(key===st.ghostKey){if(st.bench&&s&&st.ghost)s.bad=st.ghost.bad;return st.ghost}st.ghostKey=key;if(st.ghost){st.ghost.solid&&st.ghost.solid.free();st.ghost.glow&&st.ghost.glow.free()}st.ghost=null;
  if(!st.held)return null;
  if(!s){st.ghost={float:true,G:trial({root:true})};const G=st.ghost.G;st.ghost.glow=meshOf(G,[.5,.6,.7]);st.ghost.c=G.reduce((c,g)=>c+g.y0+g.h/2,0)/G.length;return st.ghost}
  const G=trial(s),bad=collides(G);st.ghost={G,bad,solid:bad?null:meshOf(G),glow:meshOf(G,bad?[1,.15,.1]:[.2,1,.45])};s.bad=bad;return st.ghost}
function parkMeshes(){const P=parkedInst(),key=JSON.stringify(stackDef.park||null)+'|'+P.map(q=>q.pos.concat(q.y0).map(v=>v.toFixed(3))).join();
  if(key===st.parkKey)return st.parkM;st.parkKey=key;if(st.parkM){st.parkM.s&&st.parkM.s.free();st.parkM.g&&st.parkM.g.free()}
  st.parkM=P.length?{s:meshOf(P),g:meshOf(P,[.35,.55,1])}:null;return st.parkM}
// Use the same part meshes as the editor, including its cutaway. The fairing base
// is the prefix drawn with fj=true and stays behind when only the shell separates.
function previewMesh(effect){
  const a=[];
  for(const [ids,tint] of [[effect.release,[.26,.8,1]],[effect.light,[1,.68,.16]],[effect.deploy,[.23,1,.57]]]){
    for(const id of ids){
      const p=S.parts[id],start=a.length;partShape(a,p);
      if(effect.fair.includes(id)){
        const ring=[];partShape(ring,{...p,fj:true});a.splice(start,ring.length)}
      for(let j=start;j<a.length;j+=VX){a[j+6]=tint[0];a[j+7]=tint[1];a[j+8]=tint[2];a[j+9]=0}}}
  return a.length?makeMesh(a):null}
function hiMesh(){
  const step=!st.held&&st.preview;
  const sel=!step&&st.sel&&!st.held?S.parts.filter(p=>p.on&&dnOf(p)===st.sel):[];
  const hov=!step&&st.hover?[...S.parts,...parkedInst()].filter(p=>p.on&&dnOf(p)===st.hover):[];
  const key=step?'step|'+st.fairHide:'part|'+sel.map(p=>p.i)+'|'+hov.map(p=>p.i)+'|'+(st.hover?S.parts.findIndex(p=>dnOf(p)===st.hover):'');
  if(st.hiKey===key&&st.hi?.step===step)return st.hi;
  st.hiKey=key;
  if(st.hi){st.hi.h?.free();st.hi.s?.free()}
  st.hi={step,h:step?previewMesh(step):meshOf(hov,[.5,.8,1]),s:meshOf(sel,[1,.75,.3])};return st.hi}
// called from render() after the ship is drawn, with the mesh program bound
function draw(drawMesh,m,Mship,pw){
  if(!here())return;
  if(st.bench&&!st.orbitTest&&V()){pinView(V());followView()}
  const g=st.held?ghostMeshes():null,hi=st.orbitTest?{}:hiMesh(),pm=st.orbitTest||isEmpty(stackDef)?null:parkMeshes();
  if(pm)drawMesh(pm.s,Mship,pw);
  if(g&&g.solid){gl.uniform1f(m.uSeam,1);drawMesh(g.solid,Mship,pw);gl.uniform1f(m.uSeam,0)}
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);
  const pulse=.5+.5*Math.sin(performance.now()/180);
  if(pm){gl.uniform1f(m.uGlow,.1);drawMesh(pm.g,Mship,pw)}
  if(hi.step&&hi.h){
    // Give lit and shadowed hardware the same readable tint without washing out the hull.
    gl.blendColor(0,0,0,.58);gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);
    gl.uniform1f(m.uGlow,1);drawMesh(hi.h,Mship,pw);gl.blendFunc(gl.ONE,gl.ONE);gl.blendColor(0,0,0,0)}
  else if(hi.h){gl.uniform1f(m.uGlow,.22);drawMesh(hi.h,Mship,pw)}
  if(hi.s){gl.uniform1f(m.uGlow,.16+.1*pulse);drawMesh(hi.s,Mship,pw)}
  {const vm=st.bench?viewBlockMesh():null;if(vm){gl.uniform1f(m.uGlow,.3+.12*pulse);drawMesh(vm,!st.orbitTest&&st.vw.dy?mmul(Mship,mat4([1,0,0],[0,1,0],[0,0,1],[0,st.vw.dy,0])):Mship,pw)}}   // (Q620) what blocks the cones in hand
  if(g&&g.glow&&(!st.bench||!g.float||st.mouse)){let M=Mship;
    if(g.float){const r=mouseRay();if(r){const w=V(),dist=len(sub(w.camW,shipWorld())),T=add(r.o,mul(r.d,dist));M=mmul(Mship,mat4([1,0,0],[0,1,0],[0,0,1],[T[0],T[1]-g.c,T[2]]))}}
    gl.uniform1f(m.uGlow,g.float?.35:g.bad?.55:.18+.12*pulse);drawMesh(g.glow,M,pw)}
  gl.uniform1f(m.uGlow,0);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND)}
// called from render() on the 2D overlay
// the thrust line (Q337; PROBES § 4): stage 1's push, from the engines' thrust centre along its direction, drawn when it misses
// the centre of mass by a centimetre or more, so the miss the Trim line counts can be seen
function thrustLine(o){if(isEmpty(stackDef)||!S.events.length)return;const ig=new Set((S.events.find(e=>e.ignite.length)||{ignite:[]}).ignite),E=S.parts.filter(p=>p.on&&p.d.kind==='engine'&&ig.has(p.seg));if(!E.length)return;
  let F=[0,0,0],P=[0,0,0],f=0;for(const p of E){const d=tdirOf(p),t=p.d.thrust;F=madd(F,d,t);P=madd(P,thrustPt(p),t);f+=t}P=mul(P,1/f);const u=norm(F);
  const T=trimOf(S);if(!T||T.k!==1||T.miss<0.01)return;const a=proj(P),b=proj(madd(P,u,S.len*1.1));if(!a||!b)return;const k=DPR();
  o.save();o.setLineDash([7*k,5*k]);o.lineWidth=2*k;o.strokeStyle=T.f>.6?'#ff6b6b':T.f>.2?'#ffb454':'#ff9a3c';o.beginPath();o.moveTo(a[0],a[1]);o.lineTo(b[0],b[1]);o.stroke();o.restore();
  o.font=`bold ${12*k}px ui-monospace,Consolas,monospace`;o.fillStyle=o.strokeStyle;o.textAlign='left';o.fillText(`thrust · misses CoM ${(T.miss*100).toFixed(T.miss<.1?1:0)} cm`,b[0]+6*k,b[1])}
function overlay(o){
  if(!here()||isEmpty(stackDef))return;thrustLine(o);if(st.bench){
    if(st.orbitTest){viewCones(o);viewModels(o);return}
    viewModels(o);viewCones(o)}const k=DPR();   // not on the Program screen: S there is the flown vessel (PLAYTEST #27)
  o.save();o.font=`${11*k}px ui-monospace,Consolas,monospace`;o.textAlign='left';
  if(st.preview&&!st.held){
    // Small target rings keep a hidden upper engine or the far-side copy findable when rotating.
    for(const [ids,color] of [[st.preview.light,'#ffbd53'],[st.preview.deploy,'#6dffae'],[st.preview.release,'#67d4ff']]){
      for(const id of ids){
        const p=S.parts[id],shell=st.preview.fair.includes(id);
        if(ids===st.preview.release&&!shell&&!['dec','rdec','istage'].includes(p.d.kind))continue;
        const y=p.y0+(shell?p.profF.at(-1)[1]*.6:p.h/2);
        const q=proj(p.pose?.f||[p.pos[0],y,p.pos[2]]);if(!q)continue;
        o.beginPath();o.arc(q[0],q[1],6*k,0,2*Math.PI);
        o.lineWidth=4*k;o.strokeStyle='#0b111b';o.stroke();o.lineWidth=2*k;o.strokeStyle=color;o.stroke()}}
  }
  if(st.loads&&!st.held&&!st.preview){const seen=[];
    for(const p of S.parts){if(!p.on||!p.parent)continue;const f=certFrac(p);if(f==null||!isFinite(f))continue;const q=proj(p.jP);if(!q)continue;
      const c=f>1?'#ff6b6b':f>.7?'#ffb454':'#7dffa8';o.fillStyle=c;o.beginPath();o.arc(q[0],q[1],(f>.7?3.5:2.5)*k,0,7);o.fill();
      if(f<.3||seen.some(s=>Math.hypot(s[0]-q[0],s[1]-q[1])<26*k))continue;seen.push(q);
      o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';const t=(f*100).toFixed(0)+'%';o.strokeText(t,q[0]+6*k,q[1]+4*k);o.fillText(t,q[0]+6*k,q[1]+4*k)}}
  {const P=parkedInst(),seen=new Set();for(const q of P){if(seen.has(q.park))continue;seen.add(q.park);const G=P.filter(x=>x.park===q.park),top=Math.max(...G.map(x=>x.y0+x.h)),
    c=proj([G.reduce((a,x)=>a+x.pos[0],0)/G.length,top+.3,G.reduce((a,x)=>a+x.pos[2],0)/G.length]);if(!c)continue;
    o.fillStyle='rgba(127,170,255,.95)';o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';o.textAlign='center';o.strokeText('parked',c[0],c[1]);o.fillText('parked',c[0],c[1]);o.textAlign='left'}}
  if(st.held){const need=heldNeeds(st.held),s=st.slot;
    for(const n of stackSlots()){if(n.side==='u'&&!need.bot||n.side==='d'&&!need.top)continue;const q=proj(n.v);if(!q)continue;
      const on=s&&s.p===n.p&&s.at===n.side;o.strokeStyle=on?(s.bad?'#ff6b6b':'#7dffa8'):'rgba(127,209,255,.75)';o.lineWidth=(on?2.5:1.5)*k;
      o.beginPath();o.arc(q[0],q[1],(on?8:5)*k,0,7);o.stroke()}
    if(st.bench&&st.mouse)markMount(o,k);
    if(s&&mountAt(s.at)){const m=st.mouse;o.fillStyle=s.bad?'#ff6b6b':'#7dffa8';o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';
      const ti=st.held.ti?` · ${mountTiltName(st.held.ti,nodeDef(st.held))}`:'',t=`${s.bad?'no room here · ':''}${mountName(s.at)} of the ${name(s.p.d.key).toLowerCase()}${ti} · C snap ${st.snap?'on':'off'} · WASD QE tilt`;
      o.strokeText(t,m[0]+16*k,m[1]+28*k);o.fillText(t,m[0]+16*k,m[1]+28*k)}
    else if(s&&radAt(s.at)){const m=st.mouse;o.fillStyle=s.bad?'#ff6b6b':'#7dffa8';o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';
      const t=`${s.bad?'blocked · ':''}radial mounts ×${s.at.n} [X] · ${(s.at.a*180/Math.PI).toFixed(0)}° · ${s.at.y.toFixed(2)} m up ${name(s.p.d.key)}${s.at.dec?' · decoupler':''}`;
      o.strokeText(t,m[0]+16*k,m[1]+28*k);o.fillText(t,m[0]+16*k,m[1]+28*k)}
    else if(s&&s.bad){const m=st.mouse;o.fillStyle='#ff6b6b';o.fillText('blocked: it would overlap a part',m[0]+16*k,m[1]+28*k)}
    else if(!s&&st.mouse){const m=st.mouse,t=`click to park it here · radial mounts ×${st.sym} · X changes`;o.fillStyle='rgba(127,209,255,.85)';o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';o.strokeText(t,m[0]+16*k,m[1]+28*k);o.fillText(t,m[0]+16*k,m[1]+28*k)}}
  o.restore()}

// ---- what each part does (Q248, PLAYTEST #46): one sentence, then a small spec sheet from the part's own numbers, on a
// card beside the palette and in the tooltip on the design. A part with no sentence here gets its kind's; a 2.5 m part
// (big(): d.base) its 1.25 m sibling's. New parts: add a line, or the kind's sentence stands in.
const PART_INFO={
  cone:'A pointed nose: less drag, and it shields what is under it from heat.',
  chute:'Slows a fall to a safe touchdown. Opens only in air, low and slow.',
  pod:'A one-seat pod with small reaction wheels: a pilot steers it.',
  crew:'A two-seat capsule for longer flights.',
  les:'Solid motors that pull the capsule off a failing rocket.',
  tank:'Propellant for the engines below it. Empty, it is dead weight to drop.',
  shield:'Burns away slowly so the part above survives coming home fast.',
  dec:'Splits the rocket when its stage fires: what is below falls away.',
  istage:'A decoupler whose skirt covers the engine above it until it drops.',
  fair:'A shell that shields the payload on the climb, then drops in two halves.',
  scam:'The imaging camera as a side box: no stack height, but off balance.',
  oct:'An octagonal frame, 0.8 m across, to build a satellite around.',
  octl:'The octagonal frame, 1 m long.',
  frame:'A frame you shape: its sides, width, height and taper.',
  ssci:'The instrument package as a box on the side.',
  sbatt:'A 1 kWh battery as a box on the side.',
  scomp:'The onboard computer as a box on the side.',
  whip:'A plain whip antenna, tough enough for the climb.',
  bant:'A folding boom antenna: five times a whip\'s gain. Unfold (P) in thin air.',
  adapt:'Joins a 2.5 m stack below to a 1.25 m stack above.',
  padapt:'The ring a payload stands on. Staging it releases the payload.',
  bwt:'A side weight that puts a lopsided payload back on balance.',
  kick30:'A small solid motor for a light satellite. Once lit, it burns out.',
  kick80:'A solid kick motor for a few hundred kilos of satellite. It fires once.',
  kick200:'The biggest kick motor, for a mid-size satellite. One shot: point it first.',
  hthr:'Four small restartable thrusters to trim an orbit or hold a station.',
  apogee:'A small restartable engine for a satellite\'s own big burns.',
  sph4:'A small propellant sphere for thrusters or an apogee engine.',
  sph7:'A larger propellant sphere: enough to climb to a stationary orbit.',
  pay:'A satellite from the payload bench, carried as one block.',
  rdec:'Holds a side part on and lets it go when its stage fires.',
  fins:'Fixed fins at the tail: they keep the rocket pointing into the airflow.',
  rfin:'One fin for a part\'s side: place several. Right-click for a bigger one.',
  cfin:'A fin with a flap: it steers in air. Right-click for a bigger one.',
  cfins:'A ring of fins with flaps: it steers and steadies the rocket in air.',
  rcs:'Cold-gas thrusters for fine turns and nudges in space.',
  gas:'Compressed gas for the RCS thrusters.',
  rwheel:'Wheels that turn the craft without fuel, up to their top speed.',
  spin:'Small solids that spin a stage so it holds its direction unsteered.',
  core:'The brain of a craft with nobody aboard: it lets a probe be flown.',
  sci:'Instruments that send the flight home. Recovered, they bring back air samples.',
  bio:'A sealed capsule for a living passenger, with limits on g and heat.',
  ballast:'A block of known mass, to prove what a rocket can lift.',
  cam:'Takes pictures of the ground from orbit. They pay once sent down.',
  ant:'Sends data home while a ground station is in view.',
  engine:'Burns propellant from the tanks above it to push the rocket.',
  wren:'A small, efficient engine for landers and upper stages. Too weak for liftoff.',
  sparrow:'A small engine that works well in air: sounding rockets and early hops.',
  petrel:'An upper-stage engine: efficient in vacuum, nearly useless at sea level.',
  kestrel:'A strong first-stage engine: the workhorse off the pad.',
  condor:'A heavy first-stage engine for big rockets.',
  albatross:'A 2.5 m first-stage engine for the heaviest rockets.',
  port:'Locks to another port when they meet slowly and lined up.',
  rport:'A docking port on the side of a part, facing outward.',
  claw:'Grabs whatever it touches slowly: for things with no docking port.',
  arm:'A robotic arm that can grab and move things near the craft.',
  hab:'Living quarters for three, with two months of supplies for one person.',
  lab:'A laboratory module where a crew does science in orbit.',
  bay:'A bay with doors: payloads ride inside, shielded on the climb.',
  leg:'Folds flat for launch and swings out for landing (Y).',
  rover:'Carries a rover to the surface. Pick the rover in its options.',
  beacon:'Marks a landing site as a base that later flights can return to.',
  comp:'An onboard computer: it runs the guidance modes on a craft without crew.',
  batt:'Stores electricity for the night side and for peaks.',
  solar:'Makes electricity in sunlight.',
  wpanel:'A solar wing that follows the sun. Unfold it (P) in thin air only.',
  bpanel:'Solar cells fixed on the skin: a little power, always there.',
  rtg:'Steady power from decaying isotopes, day or night, wherever it is: costly.'};
const partInfo=d=>PART_INFO[d.key]||d.base&&PART_INFO[d.base]||PART_INFO[d.kind]||'';
// what a part pairs with (flow, QUEUE Q340; PROBES § 8): the part card's last line, on the palette card and on the craft's hover
const PART_PAIRS={
  cone:'the top of a stack: a blunt top costs drag and heat',
  chute:'a capsule or a probe coming home; a heat shield if from orbit',
  pod:'a heat shield and a parachute; an escape tower on an unproven rocket',
  les:'a crew capsule on top of an unproven rocket',
  tank:'an engine under it; a decoupler to drop it once empty',
  shield:'a capsule above it and a parachute to finish the landing',
  dec:'an engine on each side of the split: one stage below, the next above',
  istage:'an upper-stage engine sitting inside its skirt',
  fair:'a payload on its ring; a longer shell if anything pokes out',
  frame:'side boxes, an antenna and solar panels on its faces',
  adapt:'a 2.5 m stage below, a 1.25 m stack above',
  padapt:'a payload block, inside a fairing',
  bwt:'the payload bench\'s balance check',
  kick30:'a payload released in a transfer orbit, pointed by its wheels',
  kick80:'a payload released in a transfer orbit, pointed by its wheels',
  kick200:'a payload released in a transfer orbit, pointed by its wheels',
  hthr:'propellant spheres, and a reaction wheel to point it',
  apogee:'propellant spheres, and a reaction wheel to point it',
  sph4:'hydrazine thrusters or an apogee engine',
  sph7:'an apogee engine, or hydrazine thrusters',
  pay:'a fairing over it, and a stage under it',
  rdec:'a booster or a side tank, with a nose cone on top',
  fins:'heavy parts high up, so the balance point sits well ahead of them',
  rfin:'three or four around the tail (radial mounts), heavy parts high up',
  rcs:'a gas bottle; a probe core or a pilot to fire it',
  gas:'RCS thrusters',
  rwheel:'RCS for the big turns: wheels stop helping at their top speed',
  spin:'an upper stage with no steering of its own',
  core:'a battery, and an antenna to hear home',
  comp:'a probe core and a battery; on a satellite, it runs the pointing',
  sci:'an antenna to send readings, or a parachute to bring samples back',
  bio:'a parachute and a heat shield: the passenger must come back alive',
  cam:'an antenna, solar panels, and a battery for the night side',
  ant:'power to run it, and a ground station in view (the Network)',
  bant:'power; open it (P) after the fairing drops',
  engine:'tanks above it; a decoupler under it unless it is the bottom stage',
  wren:'landing legs and a lander\'s tanks: it throttles low enough to hover',
  petrel:'an upper stage over a first stage that does the climbing',
  kestrel:'big tanks above it, boosters on the side for heavier loads',
  port:'a matching port on the other craft, and RCS for the last metres',
  claw:'RCS for a slow, lined-up approach',
  arm:'a station to work on; power',
  hab:'a docking port, and a crew capsule to get there and home',
  lab:'a crew aboard, power, and a docking port',
  bay:'a payload on its floor; doors shut until the air is thin',
  leg:'a lander engine (the Wren), and a wide part to spread them around',
  rover:'landing legs, so it stands to roll off',
  beacon:'a lander that stays on the surface',
  ballast:'a test flight, in the payload\'s place',
  batt:'solar panels or an RTG to fill it',
  solar:'a battery for the night side',
  wpanel:'a battery for the night side',
  rtg:'anything that draws power day and night; no battery needed'};
const partPairs=d=>PART_PAIRS[d.key]||d.base&&PART_PAIRS[d.base]||PART_PAIRS[d.kind]||'';
function partSpecs(d){const L=[],n=(v,u,f=2)=>`${+v.toFixed(f)} ${u}`;
  if(d.kind==='tank')L.push(['propellant',n(d.wet-d.dry,'t')],['mass',`${n(d.wet,'t')} full, ${n(d.dry,'t')} empty`]);else L.push(['mass',n(d.m,'t',3)]);
  if(d.kind==='engine')L.push(['thrust',`${d.thrust} kN`],['Isp',`${d.ispA} s sea level · ${d.ispV} s vacuum <span class="dim">(higher: more Δv from a tank)</span>`]   /* (Q384) the card is itself the tooltip: a gloss, not a term */);
  if(d.thrust&&d.kind!=='engine')L.push(['thrust',`${d.thrust} kN for ${d.burn} s`]);
  if(d.crew)L.push(['seats',d.crew]);if(d.berths)L.push(['berths',d.berths]);
  if(d.torque)L.push(['turning',`${d.torque/1000} kN·m`]);if(d.Wp)L.push(['power',`${d.Wp} W in full sun`]);if(d.Wg)L.push(['power',`${d.Wg} W always`]);
  if(d.kind==='ant')L.push(['radio',`${d.gain||1}× a whip's gain${d.fold?' once unfolded':''}`]);if(d.qMax)L.push(['out in air',`torn off past ${(d.qMax/1000).toFixed(1)} kPa`]);
  if(d.kWh)L.push(['stores',`${d.kWh} kWh`]);if(d.W)L.push(['draws',`${d.W} W`]);
  if(d.fm)L.push(['shell',`${d.fls[0]}–${d.fls[d.fls.length-1]} m long, ${n(d.fm,'t',3)} a metre, dropped at its stage`]);
  L.push(['size',`${+(2*d.r).toFixed(2)} m wide · ${+d.h.toFixed(2)} m tall`],['heat limit',`${d.Tmax} K`]);
  {const w=depOf(d.key);if(w)L.push(['deploys',DEP_HOW[w].split(':')[0]])}   // (Q400) the key and the button
  try{const pr=partPrice({d,jr:0})+((d.res0&&d.res0.fuel)||0)*FUEL_PRICE;if(isFinite(pr))L.push(['price',fmtM(pr)+(d.kind==='tank'?' with its propellant':'')])}catch(e){}
  return L}
function partCardHTML(k){const d=PARTS[k],lk=typeof partOpen==='function'?partOpen(k):{ok:true};
  return`<b>${d.name}</b><div class="pcs">${partInfo(d)}</div>`+(lk.ok?'':`<div class="warn">Not open yet: it ${lk.why}.</div>`)+
    `<table>${partSpecs(d).map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}${d.era!=null&&typeof COMP_ERAS!=='undefined'&&COMP_ERAS[d.era]?`<tr><td>era</td><td>${COMP_ERAS[d.era].name}</td></tr>`:''}</table>`+
    (partPairs(d)?`<div class="pcp"><span class="dim">Pairs with</span> ${partPairs(d)}</div>`:'')}
// the part's card beside the parts list, and the hover over a part on the craft: both in the one tooltip (#termTip,
// tipShow in app/terms.js; flow, QUEUE Q391)
const tipOK=()=>typeof tipShow==='function';
function cardAt(b,k){if(!tipOK())return;if(!b){tipHide('card');return}tipShow('card',partCardHTML(k),{r:b.getBoundingClientRect(),side:true})}

// ---- tooltip and panels
function tooltip(){if(!tipOK())return;
  const n=st.hover;if(!n||!here()||st.held||!st.mouse){tipHide('craft');return}
  const ps=S.parts.filter(p=>p.on&&dnOf(p)===n),w=ps.reduce((a,p)=>{const f=certFrac(p);return f!=null&&f>(a?a.f:-1)?{f,p}:a},null);
  const cp=ps.filter(p=>!p.inst.rdec).length,html=`<b>${isPay(n)?`Payload: ${String(n.name||'').replace(/</g,'&lt;')}`:name(n.k)}${cp>1?` <span class="dim">×${cp}</span>`:''}</b>`+
    (partInfo(pdef(n.k))?`<div class="pcs">${partInfo(pdef(n.k))}</div>`:'')+(partPairs(pdef(n.k))?`<div class="pcp"><span class="dim">Pairs with</span> ${partPairs(pdef(n.k))}</div>`:'')+(w?`<div>joint <span class="${w.f>1?'bad':w.f>.7?'warn':'ok'}">${(w.f*100).toFixed(0)}%</span> <span class="dim">${w.p.anaKind||''}</span></div>`:'')+
    (ps.length?'':`<div class="warn">parked: not attached</div>`)+`<div class="dim">click: pick up${ps.length?' · right-click: options':' · Del: delete'}</div>`;
  const k=V()?V().W/innerWidth:1;tipShow('craft',html,{x:st.mouse[0]/k,y:st.mouse[1]/k})}
// (flow, Q405; PLAYTEST #101) T: the camera straight down at the design and back (the CoM's offset from the axis shows)
let topPrev=null;function topView(){if(topPrev==null){topPrev={p:cam.pitch,s:HOOK.edStill};cam.pitch=Math.PI/2;HOOK.edStill=true;note('Top view: straight down the axis (T again: back)')}else{cam.pitch=topPrev.p;HOOK.edStill=topPrev.s;topPrev=null}}   // (still while it's on: a turning top view spins)
// (Q235, PLAYTEST #42) start from scratch: one undo step; the palette, presets and saved designs are untouched
function clearDesign(){if(isEmpty(stackDef)||moving)return;snapshot();stackDef={v:2,root:null};st.held=null;st.sel=null;st.reframe=true;editorChanged();note('Cleared: pick a part to start (Ctrl+Z brings the design back)')}
function btn(parent,label,on,fn,tip){const b=document.createElement('button');b.textContent=label;if(on)b.className='on';if(tip)b.title=tip;b.onclick=e=>{e.stopPropagation();fn()};parent.appendChild(b);return b}
function edit(fn){if(moving)return payload.say('Place or cancel the move');snapshot();fn();editorChanged()}
// Q663. Supply the builder's part definition and optionally its catalog key.
// Static tables below are generated offline from 03ce95ae. No WebGL or DOM reads.
const partPicture = (() => {
  const {outlines,profiles} = {"outlines":{"fins":{"w":3.05,"h":0.9,"paths":[[[0.2958,0],[0.7042,0],[0.9875,0.5417],[1,1],[0,1],[0.0125,0.5417]]]},"cfins":{"w":3.05,"h":0.9,"paths":[[[0.2958,0],[0.7042,0],[0.9708,0.4917],[1,0.7292],[0.7458,0.725],[0.7458,1],[0.2542,1],[0.2542,0.725],[0,0.7292],[0.0292,0.4917]],[[0.1792,0.7375],[0.25,0.7375],[0.25,1],[0,1],[0,0.7458]],[[0.75,0.7375],[1,0.7458],[1,1],[0.75,1]]]},"fins25":{"w":6.1,"h":1.8,"paths":[[[0.2958,0],[0.7042,0],[0.9875,0.5417],[1,1],[0,1],[0.0125,0.5417]]]},"cfins25":{"w":6.1,"h":1.8,"paths":[[[0.2958,0],[0.7042,0],[0.9708,0.4917],[1,0.7292],[0.7458,0.725],[0.7458,1],[0.2542,1],[0.2542,0.725],[0,0.7292],[0.0292,0.4917]],[[0.1792,0.7375],[0.25,0.7375],[0.25,1],[0,1],[0,0.7458]],[[0.75,0.7375],[1,0.7458],[1,1],[0.75,1]]]},"rfin":{"w":0.93,"h":0.9,"paths":[[[0,0],[0.0958,0.0333],[0.9167,0.5042],[0.9667,0.5542],[1,0.6542],[1,1],[0,1]]]},"cfin":{"w":0.93,"h":0.9,"paths":[[[0,0],[0.0958,0.0333],[0.9,0.4917],[0.9667,0.5542],[1,0.6542],[1,0.7292],[0.1667,0.725],[0.1667,1],[0,1]],[[0.1792,0.7375],[1,0.7458],[1,1],[0.1792,1]]]},"leg":{"w":1.72,"h":1.97,"paths":[[[0,0],[0.0583,0],[0.0583,0.025],[0.5,0.5208],[0.5167,0.5625],[0.8958,0.9625],[0.9917,0.975],[0.9875,1],[0.7542,1],[0.7458,0.9792],[0.8458,0.95],[0.5333,0.6208],[0.05,0.4458],[0,0.4583],[0,0.4042],[0.0458,0.4042],[0.05,0.4292],[0.475,0.5792],[0.0458,0.0708],[0,0.0708]]]},"bpanel":{"w":0.4259,"h":0.8,"paths":[[[0,0],[1,0],[1,1],[0,1]]]},"wpanel":{"w":2.98,"h":0.604,"paths":[[[0.1958,0],[1,0],[1,1],[0.175,0.9958],[0.175,0.5417],[0,0.5417],[0,0.4583],[0.175,0.4583],[0.175,0.0042]]]},"whip":{"w":0.064,"h":1.014,"paths":[[[0.5625,0],[1,0],[1,0.0292],[0.8417,0.0292],[0.6917,0.4625],[0.7333,0.475],[0.5958,0.8708],[0.7167,0.8833],[0.5875,0.8917],[0.7167,0.9042],[0.5792,0.9125],[0.7167,0.925],[0.2208,0.925],[0.3667,0.9083],[0.2208,0.9042],[0.3708,0.8917],[0.2208,0.8708],[0.3792,0.8708],[0.5125,0.475],[0.5625,0.4583],[0.7083,0.0333],[0.5625,0.0292]],[[0,0.9292],[0.9375,0.9292],[0.9375,1],[0,1]]]},"bant":{"w":3.0975,"h":1.1915,"paths":[[[0.9875,0],[0.9917,0.5042],[0.975,0.2792],[0.0542,0.7083],[0.0333,0.725],[0.0333,1],[0,1],[0,0.4958],[0.0333,0.4958],[0.0417,0.6833],[0.9792,0.2458]]]},"scam":{"w":0.14,"h":0.45,"paths":[[[0.1417,0],[0.6792,0],[0.6792,0.2792],[1,0.2792],[1,0.5208],[0.6792,0.5208],[0.6792,0.7125],[0.7375,0.7125],[0.7375,0.8458],[0.6792,0.8458],[0.6792,1],[0.1417,1],[0.1417,0.8458],[0,0.8458],[0,0.7958],[0.1417,0.7958],[0.1417,0.2042],[0,0.2042],[0,0.1542],[0.1417,0.1542]]]},"ssci":{"w":0.3,"h":0.4,"paths":[[[0,0],[1,0],[1,1],[0,1]]]},"sbatt":{"w":0.204,"h":0.33,"paths":[[[0.2708,0],[0.3417,0],[0.3417,0.0917],[0.6625,0.0917],[0.6625,0],[0.7333,0],[0.7333,0.0917],[0.9917,0.0917],[0.9917,1],[0.0083,1],[0.0083,0.0917],[0.2708,0.0917]]]},"scomp":{"w":0.2,"h":0.3,"paths":[[[0,0],[1,0],[1,1],[0,1]]]},"rcs":{"w":0.154,"h":0.154,"paths":[[[0.3583,0],[0.6417,0],[0.6292,0.175],[0.7917,0.175],[0.7917,0.4375],[0.825,0.4375],[0.825,0.3708],[1,0.3583],[1,0.6417],[0.825,0.6292],[0.825,0.5625],[0.7917,0.5625],[0.7917,0.825],[0.6292,0.825],[0.6417,1],[0.3583,1],[0.3708,0.825],[0.2083,0.825],[0.2083,0.5625],[0.175,0.5625],[0.175,0.6292],[0,0.6417],[0,0.3583],[0.175,0.3708],[0.175,0.4375],[0.2083,0.4375],[0.2083,0.175],[0.3708,0.175]]]},"gas":{"w":0.367,"h":0.7,"paths":[[[0.4375,0],[0.6,0],[0.6,0.0583],[0.5708,0.0583],[0.5708,0.15],[0.8167,0.1833],[1,0.3292],[1,0.3708],[0.9792,0.3708],[0.9792,0.7125],[1,0.7125],[0.9792,0.8333],[0.8167,0.9583],[0.5333,1],[0.2167,0.9583],[0.0542,0.8292],[0.0542,0.7583],[0.0375,0.7583],[0.0375,0.7125],[0.0542,0.7125],[0.0542,0.3708],[0.0375,0.3708],[0.0375,0.3292],[0.2208,0.1833],[0.4625,0.15],[0.4625,0.0583],[0.4375,0.0583],[0.4375,0.0375],[0,0.0375],[0,0.0167],[0.4375,0.0167]]]},"rtg":{"w":0.5,"h":0.55,"paths":[[[0.3583,0],[0.8417,0],[0.8417,0.1125],[0.9958,0.5958],[1,1],[0.7792,1],[0.7792,0.9083],[0.6083,0.9083],[0.6042,1],[0.5917,0.9083],[0.4208,0.9083],[0.4208,1],[0.2,1],[0.2,0.6542],[0.2292,0.5],[0,0.5],[0,0.4083],[0.2625,0.4042],[0.3583,0.1125]]]},"arm":{"w":0.36,"h":0.64,"paths":[[[0,0],[0.5542,0],[0.5542,0.3],[0.6667,0.3],[0.6667,0.2792],[0.7792,0.2792],[0.7792,0.3],[1,0.3],[1,0.7],[0.7792,0.7],[0.7792,0.7208],[0.5542,0.7],[0.5542,1],[0,1]]]},"rvfold":{"w":1.08,"h":1.8,"paths":[[[0,0],[0.075,0],[0.075,1],[0,1]],[[0.925,0],[1,0],[1,1],[0.925,1]]]},"rport":{"w":0.3,"h":1,"paths":[[[0,0],[0.5375,0],[0.6625,0.1],[1,0.1],[1,0.9],[0.6625,0.9],[0.5375,1],[0,1]]]},"bwt":{"w":0.12,"h":0.2,"paths":[[[0,0],[1,0],[1,1],[0,1]]]},"beacon":{"w":0.6,"h":0.61,"paths":[[[0.4333,0],[0.5667,0],[0.5667,0.1292],[0.5333,0.1333],[0.5875,0.2083],[0.6333,0.8375],[1,0.8667],[1,1],[0,1],[0,0.8667],[0.3667,0.8375],[0.4125,0.2083],[0.4667,0.1333],[0.4333,0.1292]]]},"fair":{"w":1.644,"h":3.2131,"paths":[[[0.4833,0],[0.6042,0.0167],[0.7833,0.0917],[0.9375,0.2167],[1,0.3708],[1,0.9375],[0.9208,0.9833],[0.8792,0.9833],[0.8792,1],[0.1208,1],[0.1208,0.9833],[0.0792,0.9833],[0,0.9375],[0,0.3708],[0.0667,0.2083],[0.2167,0.0917]]]},"fair25":{"w":3.288,"h":6.4262,"paths":[[[0.4833,0],[0.6042,0.0167],[0.7833,0.0917],[0.9375,0.2167],[1,0.3708],[1,0.9375],[0.9208,0.9833],[0.8792,0.9833],[0.8792,1],[0.1208,1],[0.1208,0.9833],[0.0792,0.9833],[0,0.9375],[0,0.3708],[0.0667,0.2083],[0.2167,0.0917]]]}},"profiles":{"fair":[[0.625,0],[0.8,0.2],[0.8,2],[0.688,2.54],[0.448,2.9],[0.16,3.14],[0,3.2]],"kick30":[[0.1,0],[0.04,0.08],[0.13,0.14],[0.15,0.22],[0.13,0.3],[0.06,0.35]],"kick80":[[0.14,0],[0.06,0.11],[0.19,0.2],[0.22,0.32],[0.19,0.43],[0.09,0.5]],"kick200":[[0.2,0],[0.08,0.16],[0.28,0.3],[0.32,0.48],[0.28,0.64],[0.13,0.75]],"hthr":[[0.2,0],[0.2,0.12]],"apogee":[[0.1,0],[0.04,0.18],[0.08,0.25],[0.12,0.35]],"wren":[[0.25,0],[0.2398,0.0388],[0.2258,0.0765],[0.2081,0.1133],[0.1867,0.149],[0.1615,0.1837],[0.1326,0.2173],[0.1,0.25],[0.35,0.35],[0.625,0.5],[0.625,0.55]],"sparrow":[[0.3,0],[0.2847,0.0753],[0.2659,0.1469],[0.2436,0.2149],[0.2179,0.2792],[0.1887,0.3398],[0.1561,0.3967],[0.12,0.45],[0.3,0.55],[0.625,0.72],[0.625,0.8]],"petrel":[[0.6,0],[0.5735,0.1377],[0.5344,0.2629],[0.4827,0.3754],[0.4184,0.4754],[0.3415,0.5629],[0.252,0.6377],[0.15,0.7],[0.3,0.8],[0.625,0.9],[0.625,1]],"kestrel":[[0.55,0],[0.5258,0.1255],[0.494,0.2449],[0.4545,0.3582],[0.4073,0.4653],[0.3525,0.5663],[0.2901,0.6612],[0.22,0.75],[0.4,0.9],[0.625,1.15],[0.625,1.3]],"condor":[[0.62,0],[0.5926,0.1895],[0.5581,0.3682],[0.5165,0.5361],[0.468,0.6932],[0.4124,0.8396],[0.3497,0.9752],[0.28,1.1],[0.45,1.3],[0.625,1.65],[0.625,1.9]],"fair25":[[1.25,0],[1.6,0.4],[1.6,4],[1.376,5.08],[0.896,5.8],[0.32,6.28],[0,6.4]],"albatross":[[1.1,0],[1.0516,0.251],[0.9879,0.4898],[0.909,0.7163],[0.8147,0.9306],[0.7051,1.1327],[0.5802,1.3224],[0.44,1.5],[0.8,1.8],[1.25,2.3],[1.25,2.6]]}};
  const n = x => +x.toFixed(2);
  const line = pts => 'M'+pts.map(([x,y])=>n(x)+' '+n(y)).join('L')+'Z';
  const ring = (x,y,r) => 'M'+n(x-r)+' '+n(y)+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0';
  const fitted = {fins:[17,7],fins25:[22,9],cfins:[17,7],cfins25:[22,9],rfin:[11,11],cfin:[11,11],
    bpanel:[8,14],wpanel:[22,6],bant:[20,9],whip:[4,16],rcs:[12,12],scam:[8,12],ssci:[9,11],leg:[14,16],
    gas:[8,14],sbatt:[8,12],scomp:[8,11],arm:[6,9],rvfold:[12,10],rport:[8,14],rtg:[12,13],bwt:[6,8],beacon:[12,14]};
  // A mark can extend above a shallow ring. Keep the size of the ring itself.
  function kindMark(k,type,w,h){
    const x=12,y=9,l=n(x-w/2),r=n(x+w/2),t=n(y-h/2),b=n(y+h/2);
    if (k==='hthr') return 'M8 11l-1 2h3l-1-2m6 0l-1 2h3l-1-2';
    if (k==='crew') return 'M10 9h4';
    switch(type){
      case 'core':return 'M10 6.7V4h4v2.7M12 4V2.5';
      case 'batt':return 'M9 4.5h5M11.5 2v5M10 9h4';
      case 'rwheel':return ring(12,9,3.4)+'M12 6v6';
      case 'comp':return 'M8 5.5h8M8 12.5h8';
      case 'spin':return 'M3 5h5m-5 0 2-2m16 10h-5m5 0-2 2';
      case 'dec':return k==='istage'?'M7 6V3h10v3M7 12v3h10v-3':'M10 5l2-2 2 2M10 13l2 2 2-2';
      case 'frame':return 'M'+l+' '+t+'L'+r+' '+b+'M'+l+' '+b+'L'+r+' '+t;
      case 'tank':return k.startsWith('sph')?'':'M'+(l+1)+' '+(t+2.4)+'H'+(r-1)+'M'+(l+1)+' '+(b-2.4)+'H'+(r-1);
      case 'sci':return 'M9 8v2m3-2v2m3-2v2';
      case 'ballast':return 'M8 '+b+'l4 -'+h+'M12 '+b+'l4 -'+h;
      case 'hab':return 'M8 8h1m2 0h1m2 0h1M6 12h12';
      case 'lab':return 'M10 6h4m-3 0v2l-2 4h6l-2-4V6';
      case 'cam':return ring(12,9,3.1);
      case 'ant':return 'M9 4q3 4 6 0M12 6v2';
      case 'port':return 'M9 7V5h6v2';
      case 'claw':return 'M8 7 6 4l1-1m9 4 2-3-1-1';
      case 'bay':return 'M6 7V3l2 1m10 3V3l-2 1';
      case 'chute':return 'M8 8q4-5 8 0';
      case 'shield':return 'M7 6h10';
      default:return '';
    }
  }
  function picture(d,k=d?.key??d?.k,large=false){
    if(!d?.prof?.length)return '';
    const prof=profiles[k]||d.prof,mesh=outlines[k],side=mesh&&fitted[k],type=d.kind;
    const dia=2*Math.max(...prof.map(p=>p[0])),height=Math.max(...prof.map(p=>p[1]),d.h);
    if(!(dia>0&&height>0))return '';
    const step=dia<.75?0:dia<=1.65?1:2;
    let w=[9,14,22][step],h=Math.max(3,Math.min(16,16*Math.log(height/dia/.14)/Math.log(5.9/.14)));
    let body='',mark='';
    if(side){
      [w,h]=side;
      const x=(24-w)/2,y=(18-h)/2;
      body=mesh.paths.map(p=>line(p.map(([u,v])=>[x+u*w,y+v*h]))).join('');
      if(type==='fins')mark='M'+n(x+.3*w)+' '+n(y)+'v'+h+'M'+n(x+.7*w)+' '+n(y)+'v'+h;
      if(k==='cfins'||k==='cfins25'||k==='cfin')mark+='M'+n(x)+' '+n(y+.76*h)+'h'+w;
      if(k==='bpanel')mark='M12 2v14M8 6h8M8 11h8';
      if(k==='wpanel')mark='M10 6v6m4-6v6m4-6v6';
      if(k==='sbatt')mark='M10 7h4m-2-2v4m-2 3h4';
      if(k==='scomp')mark='M10 6h4m-4 3h4m-4 3h4';
      if(k==='ssci')mark='M10 6h4v3h-4zM10 12h4';
      if(k==='scam')mark='M16 7l3-2v7l-3-2';
      if(k==='rcs')mark=ring(12,9,1.5);
      if(k==='rvfold')mark='M7 6h10v5H7z'+ring(9,13,2)+ring(15,13,2);
      if(k==='arm')mark='M15 8l3-5h3m0-1v3';
      if(k==='rport')mark='M16 6h3v6h-3';
      if(k==='gas')mark='M10 2V1h4v1';
    }else{
      if(large){const f=Math.min(22/dia,16/height);w=dia*f;h=f*height}
      const point=([r,y],sign)=>[12+sign*w*r/dia,9+h*(.5-y/height)];
      body=line([...prof.map(v=>point(v,1)),...prof.slice().reverse().map(v=>point(v,-1))]);
      if(type==='fair')mark='M12 '+n(9-h/2)+'v'+n(h)+'M'+n(12-w/2)+' '+n(9+h*.32)+'h'+n(w);
      else if(type==='engine'&&prof.length>2){
        const neck=prof.reduce((a,p)=>a[0]<p[0]?a:p);
        mark=line([point(neck,1),point(neck,-1)]);
      }else if(!large)mark=kindMark(k,type,w,n(h));
    }
    const weight=large?.33:1.13;
    return '<svg class="part-picture" aria-hidden="true" focusable="false" width="24" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="'+weight+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+body+'"/>'+(mark?'<path d="'+mark+'" stroke-width="'+(large?.29:1)+'"/>':'')+'</svg>';
  }
  return picture;
})();

// Q680. Reuse the builder actions, including the keyboard path and undo stacks.
// The bench owns its own tools. Rocket-only view preferences never touch the save.
let optionsOpen=false;
function showLibrary(on){
  el('editor').classList.toggle('designsOpen',on);
  el('edPartsBtn').ariaPressed=String(!on);
  el('edDesignsBtn').ariaPressed=String(on)}
function showOptions(on){
  optionsOpen=on;
  el('editor').classList.toggle('toolOptions',on);
  const menu=el('edToolMenu');if(menu)menu.ariaExpanded=String(on)}
function clearView(on){
  el('editor').classList.toggle('clearView',on);
  const panelButton=el('edView');if(panelButton)panelButton.ariaPressed=String(on)}
function assemblyBar(bar,history){
  const editor=el('editor'),strip=document.createElement('div');
  strip.className='deskCommands';
  const icon=(b,label,path,key,caption='')=>{
    b.title=label;b.ariaLabel=label;b.dataset.cmd=key;
    b.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'+caption;
    return b};
  const action=(name,path,id,fn,caption='')=>icon(btn(strip,'',false,fn),name,path,id,caption);
  const [undo,redo,save,clear]=history.children;
  icon(undo,'Undo · Ctrl+Z','M7 3L2 8l5 5M2 8h10a4.5 4.5 0 0 1 0 9H9','undo');
  icon(redo,'Redo · Ctrl+Y','M13 3l5 5-5 5M18 8H8a4.5 4.5 0 0 0 0 9h3','redo');
  strip.appendChild(undo);strip.appendChild(redo);
  const menu=action('Mounts, snap and joint loads','M2 5h4m4 0h8M2 10h9m4 0h3M2 15h3m4 0h9M6 3v4h4V3zM11 8v4h4V8zM5 13v4h4v-4z','tools',()=>showOptions(!optionsOpen),'Tools ×'+st.sym);
  menu.id='edToolMenu';menu.ariaLabel='Tools ×'+st.sym+' · Mounts, snap and loads';menu.setAttribute?.('aria-controls','deskOptions');menu.ariaExpanded=String(optionsOpen);
  bar.id='deskOptions';
  action('Top view · T','M2 10Q10-2 18 10Q10 22 2 10ZM13 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0','top',()=>{topView();refresh()}).ariaPressed=String(!!topPrev);
  action('Fit rocket in view','M2 7V2h5m6 0h5v5m0 6v5h-5m-6 0H2v-5M10 5l2 3v6H8V8z','fit',()=>{
    topPrev=null;cam.edY=0;cam.pitch=-.05;st.reframe=true;frameCam();refresh()}).disabled=isEmpty(stackDef);
  icon(save,'Save design','M3 2h11l3 3v13H3ZM6 2v6h7V2M6 18v-6h8v6','save','Save');
  strip.appendChild(save);
  icon(clear,'Clear rocket · Undo restores it','M2 5h16M7 5V2h6v3M5 5l1 13h8l1-13M8 8v7m4-7v7','clear');
  strip.appendChild(clear);
  const panelButton=action('Hide or show panels','M2 3h16v14H2ZM6 3v14M14 3v14','view',()=>{
    showOptions(false);clearView(!editor.classList.contains('clearView'))});
  panelButton.id='edView';panelButton.ariaPressed=String(editor.classList.contains('clearView'));
  // Tab order follows the visible controls. A focused tool survives its own redraw.
  const box=el('edTools');box.innerHTML='';box.appendChild(strip);box.appendChild(bar)}
function initAssembly(){
  const editor=el('editor');
  el('edPartsBtn').onclick=()=>showLibrary(false);
  el('edDesignsBtn').onclick=()=>showLibrary(true);
  el('edFold').onclick=()=>{
    PROG.partList={...partList(),open:[]};st.lastPick=null;
    HOOK.save?.();el('partFind').value='';partRows()};
  addEventListener('pointerdown',e=>{
    if(optionsOpen&&!el('edTools').contains(e.target))showOptions(false)});
  addEventListener('keydown',e=>{
    if(!here()||st.bench||e.key!=='Escape')return;
    if(optionsOpen||editor.classList.contains('clearView')){
      e.preventDefault();e.stopImmediatePropagation();
      if(optionsOpen){showOptions(false);el('edToolMenu')?.focus()}
      else clearView(false)}
  },true);
  showLibrary(false)}
function panel(){
  const box=el('stack');if(!box)return;box.innerHTML='';
  const command=document.activeElement?.dataset?.cmd;
  const tools=el('edTools'),sequence=el('edSequence');tools.innerHTML=sequence.innerHTML='';
  const bar=document.createElement('div');bar.className='bbar';(st.bench?box:tools).appendChild(bar);
  const sy=document.createElement('div');sy.className='bgrp';sy.innerHTML='<span class="dim">radial mounts</span>';for(const n of SYM)btn(sy,'×'+n,st.sym===n,()=>{st.sym=n;st.ghostKey='';refresh()},'copies of a side part, evenly around [X]');bar.appendChild(sy);
  const t2=document.createElement('div');t2.className='bgrp';bar.appendChild(t2);
  btn(t2,'snap',st.snap,()=>{st.snap=!st.snap;refresh()},'snap side parts to 15° and to part edges [C]');
  btn(t2,'radial decoupler',st.dec,()=>{st.dec=!st.dec;refresh()},'side parts go on a decoupler, to drop as a stage [R]');
  if(!st.bench&&S.parts.some(p=>p.on&&p.profF))btn(t2,'hide fairing',st.fairHide,()=>{st.fairHide=!st.fairHide;refresh()},'hide the fairing shell to see inside [V]');   // Q512
  btn(t2,'loads',st.loads,()=>{st.loads=!st.loads;refresh()},'the load on every joint, against its rating');
  const t3=document.createElement('div');t3.className='bgrp';bar.appendChild(t3);
  if(!st.bench){btn(t3,'↶ undo',false,()=>restore(st.undo,st.redo),'Ctrl+Z').disabled=!st.undo.length;
  btn(t3,'↷ redo',false,()=>restore(st.redo,st.undo),'Ctrl+Y').disabled=!st.redo.length;
  btn(t3,'save design…',false,()=>{showLibrary(true);showOptions(false);clearView(false);const i=el('blName');if(!i)return;i.scrollIntoView({block:'center'});i.focus()},'keep it under Your designs').disabled=isEmpty(stackDef)}
  btn(t3,'✕ clear design',false,clearDesign,'remove every part (Ctrl+Z undoes)').disabled=isEmpty(stackDef);
  const dn=depNodes();if(dn.length){const t4=document.createElement('div');t4.className='bgrp';t4.innerHTML='<span class="dim">deploy</span>';bar.appendChild(t4);
    const all=on=>edit(()=>{design();for(const n of dn)if(on)n.dep=true;else delete n.dep});
    btn(t4,'extend all',dn.every(n=>n.dep),()=>all(true),'legs down, solar wings out, bay doors open, as they will roll out');
    btn(t4,'retract all',!dn.some(n=>n.dep),()=>all(false),'everything stowed for launch')}
  clearStage();st.inspect=null;st.hiKey='';
  if(!st.bench){assemblyBar(bar,t3);if(command)tools.querySelector('[data-cmd="'+command+'"]')?.focus()}
  if(!isEmpty(stackDef))staging(st.bench?box:sequence);
  else sequence.textContent='Add parts to plan the stages.';
  const n=st.sel;const sel=document.createElement('div');sel.className='bsel';box.appendChild(sel);
  if(!n||isEmpty(stackDef)||!nodes(dView().root).includes(n)){st.sel=null;sel.innerHTML='<div class="sub">Right-click a part for its options.</div>';if(typeof edSelection==='function')edSelection(null);return}
  if(typeof edSelection==='function')edSelection(n);
  const D=dView(),par=parentOf(D.root,n),ps=S.parts.filter(p=>p.on&&dnOf(p)===n),copies=ps.filter(p=>!p.inst.rdec).length;
  const where=!par?'root part':n.at==='u'?`on top of ${name(par.k)}`:n.at==='d'?`under ${name(par.k)}`:mountAt(n.at)?`on the ${name(par.k).toLowerCase()}: ${mountName(n.at)}`:`radial on ${name(par.k)}, ${n.at.y.toFixed(2)} m up, ${(n.at.a*180/Math.PI).toFixed(0)}°`;
  const sub=nodes(n).length-1;
  sel.innerHTML=`<div class="bhd"><b>${name(n.k)}</b>${copies>1?` <span class="dim">×${copies}</span>`:''}</div><div class="sub">${where}${sub?` · carries ${sub} part${sub>1?'s':''}`:''}</div>`;
  const row=(label)=>{const r=document.createElement('div');r.className='brow';r.innerHTML=`<span class="dim">${label}</span>`;sel.appendChild(r);return r};
  if(isPay(n)){const e=payById(n.pid),m=ps.filter(p=>!isAdapter(p.d)).reduce((a,p)=>a+partMass(p),0),fair=S.parts.some(f=>f.on&&f.profF),out=fair?ps.filter(p=>!isAdapter(p.d)&&!p.inFair).length:0;
    sel.querySelector('.bhd').innerHTML=`<b>Payload: ${esc(n.name||'')}</b>`;
    {const r=row('carries'),i=document.createElement('span');i.className=out||!fair?'warn':'dim';i.textContent=` ${Math.round(m*1000)} kg in ${ps.length-1} parts, on its adapter${!fair?' · no fairing over it':out?` · ${out} outside the fairing`:''}`;r.appendChild(i)}
    {const r=row('');btn(r,'open on the bench',false,()=>benchOpen(e||payFromBlock(n)),e?'change it on the payload bench: every block of it follows':'its bench copy is gone: opening makes a new one from this block')}
    {const r=row('');btn(r,'pick up',false,()=>{const p=ps[0];if(p)pickUp(p,false)});btn(r,'copy',false,()=>{const p=ps[0];if(p)pickUp(p,true)});btn(r,'delete',false,()=>del(n))}
    return}
  if(PARTS[n.k].kind==='fair'&&!st.bench){const top=kids(n).find(c=>c.at==='u'),pr=parentOf(D.root,n);if(top&&!isPay(top)||!top&&pr&&n.at==='d'&&!isPay(pr)){const r=row('payload');
    btn(r,'make the parts inside a payload',false,()=>makePay(n),'move what this fairing holds to the payload bench: one block, for any rocket')}}
  if(par){const w=ps.reduce((a,p)=>{const f=certFrac(p);return f!=null&&f>(a?a.f:-1)?{f,p}:a},null),r=row('joint');
    if(w){const s=document.createElement('span');s.className=w.f>1?'bad':w.f>.7?'warn':'ok';s.textContent=` ${(w.f*100).toFixed(0)}% ${w.p.anaKind||''} `;r.appendChild(s)
      if(w.f>.7&&w.p.parent&&typeof fixText==='function'){s.classList.add('term');Object.assign(s.dataset,{wt:`The joint ${w.p.d.name} / ${w.p.parent.d.name} at ${(w.f*100).toFixed(0)}% of its rating`,   // (Q391) the chip explains itself
        wd:w.f>1?'Past its certified rating: it may hold; the further past, the likelier it breaks.':'Near its certified rating: a turn or a gust adds to it.',wf:fixText(jointFix({p:w.p},false))})}}
    btn(r,JR[n.j||0].name,!!n.j,()=>edit(()=>{n.j=((n.j||0)+1)%3;if(!n.j)delete n.j}),'cycle: standard → reinforced (2× strength) → heavy (4×), each adds mass')}
  if(PARTS[n.k].kind==='fair'){const d=PARTS[n.k],L=n.fl&&d.fls.includes(n.fl)?n.fl:d.fl0,f=ps.find(p=>p.profF),inn=f?S.parts.filter(q=>q.on&&q.inFair===f).length:0,r=row('length');
    for(const v of d.fls)btn(r,v+' m',v===L,()=>edit(()=>{if(v===d.fl0)delete n.fl;else n.fl=v}),`a ${v} m shell (${(d.fm*v).toFixed(2)} t)`);
    const i=document.createElement('span');i.className='dim';i.textContent=` encloses ${inn} part${inn===1?'':'s'}`;r.appendChild(i)}
  if(PARTS[n.k].sized){const f=frOf(n.fr),set=(k,v)=>edit(()=>{n.fr=frOf({...f,[k]:v});const G=frameGeo(nodeDef(n));for(const c of kids(n))if(mountAt(c.at))c.at=mountFix(G,c.at)});   // the frame's shape (Q617)
    {const r=row('shape');FR_N.forEach(([N,nm])=>btn(r,nm,f.n===N,()=>set('n',N),`${N} sides`))}
    const step=(label,k,d,txt,tip)=>{const r=row(label);btn(r,'−',false,()=>set(k,f[k]-d),tip+' less');const i=document.createElement('span');i.className='dim';i.textContent=` ${txt} `;r.appendChild(i);btn(r,'+',false,()=>set(k,f[k]+d),tip+' more')};
    step('width','w',.1,f.w.toFixed(1)+' m','0.1 m');step('height','h',.1,f.h.toFixed(1)+' m','0.1 m');step('top','top',.05,f.top>=1?'straight':Math.round(f.top*100)+' %','5 %');
    {const r=row('weighs'),i=document.createElement('span');i.className='dim';i.textContent=` ${Math.round(frameDef(PARTS[n.k],f).m*1000)} kg`;r.appendChild(i)}}
  if(PARTS[n.k].kind==='rfin'){const r=row('size');   // fin sizes (Q348)
    FIN_SZ.forEach((z,i)=>{const d=finDef(PARTS[n.k],i);btn(r,z.n,(n.fz||0)===i,()=>edit(()=>{if(i)n.fz=i;else delete n.fz}),`${z.n} span × ${d.chord.toFixed(2)} m chord, ${(d.m*1000).toFixed(0)} kg each`)})}
  if(PARTS[n.k].kind==='dec'){const r=row('crossfeed');btn(r,n.x?'on':'off',!!n.x,()=>edit(()=>{if(n.x)delete n.x;else n.x=true}),'the stage below feeds the engines above it, and drains first')}
  {const w=depOf(n.k);if(w){const r=row('deployed');btn(r,n.dep?DEPW[w][0]:DEPW[w][1],!!n.dep,()=>edit(()=>{if(n.dep)delete n.dep;else n.dep=true}),'set it out or put it away here: the craft rolls out the way you leave it');
    const h=document.createElement('div');h.className='sub';h.textContent=`In flight: ${DEP_HOW[w]}.`;sel.appendChild(h)}}   // (Q400) how it deploys
  if(agKind(PARTS[n.k])&&!st.bench){const r=row('groups'),L=D.ag||[];   // its action groups (Q329): in or out of each
    L.forEach((g,i)=>btn(r,`${i+1} ${g.name}`,(g.n||[]).includes(n.id),()=>edit(()=>{const x=design().ag[i],k=x.n||(x.n=[]),j=k.indexOf(n.id);if(j<0)k.push(n.id);else k.splice(j,1)}),'in this action group or not (its key in flight)'));
    if(L.length<AG_MAX)btn(r,'+ new group',false,()=>agNew(n),'a new action group with this part in it')}
  if(mountAt(n.at)&&par&&nodeDef(par).fr){const a=n.at,N=frameGeo(nodeDef(par)).N,r=row('copies');   // (Q618) round the frame's axis: only as many as its sides divide into
    for(const k of SYM)if(N%k===0)btn(r,'×'+k,(a.n||1)===k,()=>edit(()=>{if(k>1)a.n=k;else delete a.n}),k>1?`${k} of it, evenly round the frame`:'just this one')
    {const d=nodeDef(n),t=mountTilt(n.ti,d),st15=d.tiS?'45°':'15°',r=row('tilt');   // (Q619) the tilt: buttons beside the keys
      btn(r,'◄ A',false,()=>tilt(0,-1),`tilt it left, ${st15} · A`);btn(r,'D ►',false,()=>tilt(0,1),`tilt it right, ${st15} · D`);
      btn(r,'▲ W',false,()=>tilt(1,1),`tilt it up, ${st15} · W`);btn(r,'S ▼',false,()=>tilt(1,-1),`tilt it down, ${st15} · S`);
      btn(r,'⟲ Q',false,()=>tilt(2,-1),'turn it about the way out, 15° · Q');btn(r,'E ⟳',false,()=>tilt(2,1),'turn it about the way out, 15° · E');
      btn(r,'straight',!t[0]&&!t[1]&&!t[2],()=>tilt(-1,0),'stand it straight again');
      const i=document.createElement('div');i.className='sub';i.textContent=mountTiltName(n.ti,d)+(t[0]||t[1]?` · on a ${Math.round(len(ps[0]&&ps[0].pose&&ps[0].pose.bk||[0,0,0])*100)} cm bracket`:'');sel.appendChild(i)}}
  else if(radAt(n.at)){const a=n.at;
    {const r=row('copies');for(const k of SYM)btn(r,'×'+k,a.n===k,()=>edit(()=>{a.n=k}))}
    if(!PARTS[n.k].surf){const r=row('decoupler');btn(r,a.dec?'radial decoupler':'fixed',!!a.dec,()=>edit(()=>{if(a.dec){delete a.dec;delete a.x}else a.dec=true}),'on a decoupler they drop as a stage; fixed, they stay on');
      if(a.dec)btn(r,a.x?'crossfeed ✓':'no crossfeed',!!a.x,()=>edit(()=>{if(a.x)delete a.x;else a.x=true}),'the radial parts feed the engines they hang on too, and run dry first')}
    {const r=row('move');const hp=nodeDef(par).h;
      btn(r,'▲',false,()=>edit(()=>{a.y=+Math.min(hp,a.y+.1).toFixed(3)}),'up 0.1 m');btn(r,'▼',false,()=>edit(()=>{a.y=+Math.max(0,a.y-.1).toFixed(3)}),'down 0.1 m');
      btn(r,'⟲',false,()=>edit(()=>{a.a=+(a.a-SNAP_A).toFixed(5)}),'rotate −15°');btn(r,'⟳',false,()=>edit(()=>{a.a=+(a.a+SNAP_A).toFixed(5)}),'rotate +15°')}}
  // cant: only an engine on a radial line has an outward direction to tilt toward
  const eng=PARTS[n.k].kind==='engine'?ps.find(p=>p.phi!=null):null;
  if(eng){const r=row('cant'),c=n.cant||0,v=document.createElement('span');v.textContent=` ${c.toFixed(2)}° `;
    if(c)v.title=`${((1-Math.cos(c*Math.PI/180))*100).toFixed(1)}% of each engine's thrust goes sideways`;
    const set=x=>edit(()=>{x=Math.round(clamp(x,-30,30)*100)/100;if(x)n.cant=x;else delete n.cant});
    btn(r,'−',false,()=>set(c-1),'cant 1° less (below 0 the nozzle tilts inward)');r.appendChild(v);btn(r,'+',false,()=>set(c+1),'cant 1° more: the nozzle tilts outward, the thrust leans in toward the axis');
    btn(r,'balance',false,()=>{const a=aimCant(eng);if(Math.abs(a-c)<0.01)note('Balanced already');else set(a)},
      'cant these engines to push through the centre of mass')}
  // a rover mount: which rover is packed on it (a copy of the design as it is now; the Rover yard makes the designs)
  if(PARTS[n.k].kind==='rover'&&typeof rvDesigns==='function'){const r=row('rover'),L=rvDesigns(),s=document.createElement('select');
    s.style.cssText='font:inherit;background:rgba(0,0,0,.3);color:inherit;border:1px solid rgba(127,209,255,.22);max-width:160px';
    s.innerHTML='<option value="">— none —</option>'+L.map((d,i)=>`<option value="${i}">${String(d.name).replace(/</g,'&lt;')}</option>`).join('');
    s.value=n.rvd?String(Math.max(-1,L.findIndex(d=>d.name===n.rvd.name))):'';
    s.onchange=()=>{s.blur();edit(()=>{if(s.value===''||s.value==='-1')delete n.rvd;else{const d=JSON.parse(JSON.stringify(L[+s.value]));delete d.test;n.rvd=d}})};r.appendChild(s);
    const why=n.rvd&&ps[0]?rvMountWhy(ps[0],n.rvd):'',w=document.createElement('div');w.className=why?'warn':'sub';
    w.textContent=why||(n.rvd?`${Math.round(rvGeom(n.rvd).m)} kg, as packed: pack it again after changes in the Rover yard`:'nothing packed');sel.appendChild(w)}
  const path=rootPath(D.root,n);if(par&&path&&path.slice(1).every(x=>x.at==='u'||x.at==='d'))
    {const r=row('root');btn(r,'make root',false,()=>edit(()=>reroot(path)),'re-hang the design from this part (the rocket does not change)')}
  {const r=row('');btn(r,'pick up',false,()=>{const p=ps.find(p=>!p.inst.rdec)||ps[0];if(p)pickUp(p,false)});btn(r,'copy',false,()=>{const p=ps[0];if(p)pickUp(p,true)});
    btn(r,'delete'+(sub?` (+${sub})`:''),false,()=>{if(n===D.root&&!confirm('Delete the root part and everything on it?'))return;del(n)})}}
// ---- staging editor. Stages in firing order (1 fires first, with Space in flight); each chip is one action — a drop (a
// decoupling placement, all its copies), an ignition, or the chute — and a stage fires all of its chips in one press.
// (Q249, PLAYTEST #47) Drag a chip onto a stage to fire it there, or between stages (or past either end) for a stage of
// its own; drag a stage by its number onto another to merge them, or between two to move it. ⤵ splits a chip off, ⇣
// merges a stage with the next. The first edit freezes the automatic order into the design (stg); "automatic" drops it
// again. Parts added later slot in where the automatic order would put them.
// stgEdit: the pure move on a list of stages (atom ids). from {atom:[i,j]} or {stage:i}; to {row:k} (into stage k) or
// {gap:k} (a new place before stage k; k = L.length: after the last). Returns the new list, empty stages removed.
// An action group (Q329) comes as {group: id} (it leaves any stage it was in: one place at a time); to {out: true} takes a
// chip out of the order (a group's: it no longer fires with a stage).
function stgEdit(L,from,to){L=L.map(s=>s.slice());if(from.stage!=null&&to.row===from.stage)return L;let moved;   // indices stay put until the end
  if(from.group!=null){const id='g:'+from.group;L=L.map(s=>s.filter(a=>a!==id));moved=[id]}
  else if(from.atom){const[i,j]=from.atom;moved=[L[i][j]];L[i].splice(j,1)}else{moved=L[from.stage];L[from.stage]=[]}
  if(to.out);
  else if(to.row!=null)L[to.row].push(...moved)
  else L.splice(to.gap,0,moved.slice());
  return L.filter(s=>s.length)}
// Q343. Q661 numbers the actual Space presses, including commands with no burn.
// Keep physical copies distinct. Spin motors are implicit in stage(), not ignition atoms.
function stageEffects(ship,steps){
  const live=ship.parts.filter(p=>p.on),spent=new Set();
  return steps.map(step=>{
    const e=ship.events[step.eventIndex],spin=[];
    for(let i=live.length-1;i>=0;i--)if(step.drop.includes(live[i].i))live.splice(i,1);
    if(!e.radial&&live.length){
      const bottom=live.reduce((a,p)=>p.y0<a.y0?p:a).seg;
      if(e.decouple.length||e.ignite.includes(bottom))for(const p of live)
        if(p.seg===bottom&&p.d.kind==='spin'&&!p.spinT&&!p.spent&&!spent.has(p.i)){spin.push(p.i);spent.add(p.i)}}
    const {drop,ignite,fair,chute,group}=step;
    const light=[...ignite,...spin],release=[...drop,...fair],deploy=[...new Set([...chute,...group])];
    const words=[],say=(ids,cl,verb,noun)=>{if(ids.length)words.push(`<span class="${cl}">${verb} ${ids.length} ${noun}${ids.length===1?'':'s'}</span>`)};
    say(drop,'release','Drop','part');say(ignite,'fire','Light','engine');say(spin,'fire','Fire','spin motor');
    if(fair.length)words.push('<span class="release">Shed fairing shell'+(fair.length>1?'s':'')+' · base stays</span>');
    say(chute,'deploy','Arm','chute');say(group,'deploy','Command','group part');
    return {light,release,deploy,fair,caption:words.join(' · ')||'No attached hardware responds.'}})}
function clearStage(){st.inspect?.clear();st.preview=null}
function stageInspector(rows,steps){
  let pin=-1,hover=-1,focus=-1,current=-1;
  const action=el('edAction');
  function show(){
    const i=hover>=0?hover:focus>=0?focus:pin;
    if(i===current)return;
    rows[current]?.classList.remove('inspecting');
    rows[i]?.classList.add('inspecting');
    current=i;st.preview=steps[i]||null;
    action.innerHTML=st.preview?'<b>Space '+(i+1)+'</b> · '+st.preview.caption:'Select a stage to preview Space.'}
  function pick(i){
    if(pin>=0)rows[pin].children[0].ariaPressed='false';
    pin=i;if(pin>=0)rows[pin].children[0].ariaPressed='true';show()}
  function clear(){hover=focus=-1;pick(-1)}
  action.innerHTML='Select a stage to preview Space.';
  return {clear,select(i){hover=-1;focus=i;pick(i);rows[i].children[0].focus()},
    bind(r,h,i,move){
      rows.push(r);h.ariaPressed='false';
      h.onclick=()=>{focus=i;pick(pin===i?-1:i)};
      r.onmouseenter=()=>{hover=i;show()};
      r.onmouseleave=()=>{hover=-1;show()};
      r.addEventListener('focusin',()=>{hover=-1;focus=i;show()});
      r.addEventListener('focusout',e=>{if(!r.contains(e.relatedTarget)){focus=-1;show()}});
      r.onkeydown=e=>{
        if(e.key==='Escape'){clear();el('tabStages').focus();e.stopPropagation();return}
        if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
        e.preventDefault();e.stopPropagation();
        const next=i+(e.key==='ArrowUp'?-1:1);
        if(e.altKey)move(next);else rows[next]?.children[0].focus()};
      r.onclick=e=>{if(e.target.closest('button,details'))return;h.focus();pick(i)}
    }}}
function staging(box){
  const A=assemble(stackDef),S0=A.stages,wrap=document.createElement('div');wrap.className='bstg';box.appendChild(wrap);
  const plan=!st.bench&&typeof edPlan!=='undefined'&&edPlan;
  const inspect=plan?stageInspector([],stageEffects(S,plan.steps)):null;
  st.inspect=inspect;
  wrap.innerHTML=`<div class="bhd2">Staging <span class="dim">${A.custom?'custom':'automatic'}</span></div>`;
  if(A.custom)btn(wrap.firstChild,'automatic',false,()=>edit(()=>{delete design().stg}),'forget the custom order and stage automatically again');
  // Assign real node IDs before reading the order (including namespaced payload IDs).
  // Snapshot only real changes. A row or chip drop inserts, only Merge combines presses.
  function go(from,to){
    const src=from.stage??from.atom?.[0],single=from.stage!=null||from.atom&&S0[src].length===1;
    if(single&&(to.gap===src||to.gap===src+1))return;
    let dest=-1;
    edit(()=>{
      const D=design(),L=assemble(D).stages.map(row=>row.map(a=>a.id));
      const id=from.group!=null?'g:'+from.group:L[src][from.atom?.[1]??0];
      D.stg=stgEdit(L,from,to);dest=D.stg.findIndex(row=>row.includes(id))});
    if(dest>=0)st.inspect?.select(dest)}
  const move=(i,j)=>{if(j>=0&&j<S0.length)go({stage:i},{gap:j+(j>i?1:0)})};
  let drag=null;
  function clearDrag(){
    drag=null;wrap.classList.remove('dragging');
    wrap.querySelectorAll('.over,.moving').forEach(x=>x.classList.remove('over','moving'))}
  const zone=(node,k,row=false)=>{
    node.addEventListener('dragover',e=>{if(!drag)return;e.preventDefault();e.dataTransfer.dropEffect='move';node.classList.add('over')});
    node.addEventListener('dragleave',e=>{if(!node.contains(e.relatedTarget))node.classList.remove('over')});
    node.addEventListener('drop',e=>{
      if(!drag)return;e.preventDefault();const from=drag;clearDrag();
      const src=from.stage??from.atom?.[0];
      if(row&&src===k)return;
      // Land at the target row's position in either direction. A split chip leaves its old row behind.
      go(from,{gap:k+(row&&src<k?1:0)})})};
  const gap=k=>{const g=document.createElement('div');g.className='sgap';zone(g,k);wrap.appendChild(g)};
  const start=(node,what)=>{
    node.draggable=true;
    node.addEventListener('dragstart',e=>{
      drag=what;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','stage');
      wrap.classList.add('dragging');node.classList.add('moving');e.stopPropagation()});
    node.addEventListener('dragend',clearDrag)};
  S0.forEach((s,i)=>{
    gap(i);const r=document.createElement('div');r.className='srow';wrap.appendChild(r);zone(r,i,true);
    start(r,{stage:i});
    if(inspect){
      const h=btn(r,String(i+1),false,()=>{},'Inspect stage '+(i+1)+' · drag to move · Alt + ↑ / ↓');
      h.className='snum';h.ariaLabel='Inspect stage '+(i+1);h.ariaKeyShortcuts='Alt+ArrowUp Alt+ArrowDown';h.setAttribute?.('aria-describedby','edStageHelp');
      inspect.bind(r,h,i,j=>move(i,j))
    }else{
      const h=document.createElement('span');h.className='snum';h.textContent=String(i+1);r.appendChild(h)}
    const chips=document.createElement('div');chips.className='sactions';r.appendChild(chips);
    s.forEach((a,j)=>{
      const c=document.createElement('span');c.className='schip '+a.kind;c.innerHTML=`<span>${esc(a.label)}</span>`;
      if(s.length>1){
        c.title='Drag this action to a separate press, or split it out immediately below';start(c,{atom:[i,j]});
        const split=btn(c,'⤵',false,()=>go({atom:[i,j]},{gap:i+1}),'Split into its own stage below');
        split.ariaLabel='Split '+a.label+' out of stage '+(i+1)}
      if(a.kind==='g')btn(c,'✕',false,()=>go({atom:[i,j]},{out:true}),'take the group out of this stage (it still has its key)');
      chips.appendChild(c)});
    const controls=document.createElement('div');controls.className='smoves';r.appendChild(controls);
    for(const [dir,word] of [[-1,'earlier'],[1,'later']]){
      const b=btn(controls,dir<0?'↑':'↓',false,()=>move(i,i+dir),'Move stage '+(i+1)+' '+word);
      b.ariaLabel=b.title;b.disabled=!S0[i+dir]}
    if(i<S0.length-1){
      const m=btn(controls,'Merge ↓',false,()=>go({stage:i+1},{row:i}),'Merge stages '+(i+1)+' and '+(i+2)+' into one press');
      m.className='smerge';m.ariaLabel=m.title}
    if(inspect){
      const reading=document.createElement('div');reading.className='edStageData';reading.innerHTML=edBurn(i);r.appendChild(reading)}});
  if(S0.length)gap(S0.length);
  if(st.bench)return;
  // action groups (vehicle, Q329, PLAYTEST #80): the design's own (keys 1–9 in flight, in this order) and the stock two;
  // a part joins one from its options (right-click it); drag a group onto a stage and it fires with that stage too
  const AG=A.ag||[],gw=document.createElement('div');gw.className='bstg';box.appendChild(gw);
  gw.innerHTML=`<div class="bhd2"><span title="One key, or one stage, moves every part in a group (legs, wings, antennas, bay doors, chutes).">action groups</span></div>`;
  btn(gw.firstChild,'+ group',false,()=>agNew(st.sel),'new action group; add parts from their right-click options').disabled=(dView().ag||[]).length>=AG_MAX;
  const O={tog:'toggle',out:'extend',in:'retract'},NX={tog:'out',out:'in',in:'tog'};
  for(const g of AG){const r=document.createElement('div');r.className='agrow';gw.appendChild(r);
    const c=document.createElement('span');c.className='schip g';c.innerHTML=`<span>${g.key.toUpperCase()}${g.stock?' · '+esc(g.name):' ⠿'}</span>`;c.title=`${g.name}: its key in flight · drag to insert a press, then Merge to combine`;start(c,{group:g.id});r.appendChild(c);
    const np=S.parts.filter(p=>p.on&&agKind(p.d)&&(g.id==='sol'?unfolds(p.d):g.id==='legs'?p.d.kind==='leg':!!p.dn&&!p.dn.payOf&&g.n.includes(p.dn.id))).length,cnt=document.createElement('span');
    cnt.className=np?'dim':'warn';cnt.textContent=` ${np} part${np===1?'':'s'}${g.stock?' · stock':''}`;
    if(g.stock){r.appendChild(cnt);continue}
    const G=()=>(design().ag||[]).find(x=>String(x.id)===g.id),inp=document.createElement('input');
    inp.value=g.name;inp.maxLength=24;inp.title='its name';inp.onkeydown=e=>e.stopPropagation();inp.onchange=()=>edit(()=>{const x=G();if(x)x.name=inp.value.trim()||x.name});r.appendChild(inp);
    btn(r,O[g.op],false,()=>edit(()=>{const x=G();if(x)x.op=NX[x.op||'tog']}),'toggle · extend · retract: click to change');r.appendChild(cnt);
    btn(r,'✕',false,()=>edit(()=>{const D=design();D.ag=(D.ag||[]).filter(x=>String(x.id)!==g.id);if(!D.ag.length)delete D.ag;if(D.stg)D.stg=D.stg.map(s=>s.filter(a=>a!=='g:'+g.id)).filter(s=>s.length)}),'delete the group')}
}
// a new action group (Q329), with the node n in it if it deploys
function agNew(n){edit(()=>{const D=design(),L=D.ag||(D.ag=[]),id=L.reduce((m,g)=>Math.max(m,+g.id||0),0)+1;
  L.push({id,name:`Group ${L.length+1}`,op:'tog',n:n&&!isPay(n)&&agKind(pdef(n.k))?[n.id]:[]})})}
// Q238. The fold choices and seen parts belong to this program. Filtering and the
// current pickup are temporary. Never infer a grant from a tester unlock or a flown part.
function partList(){const p=PROG.partList;
  return {open:Array.isArray(p?.open)?p.open:[],seen:Array.isArray(p?.seen)?p.seen:[]}}
function grantName(k){const id=PART_GATE[k];return id&&PROG.done[id]?MISSIONS.find(m=>m.id===id)?.name:''}
function markSeen(k){
  const p=partList();if(!grantName(k)||p.seen.includes(k)||!partOpen(k).ok)return false;
  PROG.partList={...p,seen:[...p.seen,k]};HOOK.save?.();return true}
function partFocus(k){el('palette').querySelector(`[data-part="${k}"]`)?.focus()}
let hoverTimer;
function stopReading(){clearTimeout(hoverTimer);hoverTimer=null}
function partRows(){
  stopReading();
  const pal=el('palette'),find=el('partFind'),prefs=partList();
  if(!here()){st.lastPick=null;find.value=''}
  const query=(find.value||'').trim().toLowerCase();
  pal.innerHTML='';cardAt(null);
  const purpose={pod:'Capsules, probes and instruments',les:'Pull the crew clear',tank:'Store propellant',engine:'Provide thrust',
    dec:'Fairings, supports and separators',hab:'Build and equip a station',rover:'Explore the surface',comp:'Generate and store electricity',
    rcs:'Turn and steady the rocket',cone:'Fins, nose cones and parachutes',locked:'Available to design with'};
  const heading=(id,label,unseen=0)=>{
    const h=document.createElement(query?'div':'button'),open=!!query||prefs.open.includes(id);
    h.className='pcat';h.dataset.cat=id;
    const title=()=>{
      const marker=query?'':open?'▾ ':'▸ ',parts=label.match(/^(.+) \((\d+)\)$/);
      if(st.bench||!parts){h.textContent=marker+label+(unseen?' · '+unseen+' new':'');return}
      h.innerHTML='<span>'+marker+'</span><b>'+esc(parts[1])+'</b><span>'+parts[2]+'</span>'+
        (unseen?'<em>'+unseen+' new</em>':'');
      if(purpose[id]&&!query){h.title=purpose[id];h.setAttribute?.('aria-description',purpose[id])}};
    title();
    if(!query){h.ariaExpanded=String(open);
      h.onclick=()=>{
        const p=partList();p.open=open?p.open.filter(x=>x!==id):[...p.open,id];PROG.partList=p;
        st.lastPick=null;HOOK.save?.();partRows();pal.querySelector(`[data-cat="${id}"]`)?.focus()}}
    pal.appendChild(h);return {h,open,seen:()=>{unseen--;title()}}};
  if(!st.bench&&!query){const h=document.createElement('div');h.className='pcat';h.textContent='Payloads';pal.appendChild(h);
    for(const e of payDesigns()){const r=document.createElement('div'),b=document.createElement('button'),ed=document.createElement('button');r.className='blrow';
      b.innerHTML=`${esc(e.name)}<span>${e.d&&e.d.root?Math.round((e.m||0)*1000)+' kg':'empty'}</span>`;b.title='pick it up: put it on top of a stage, inside a fairing';b.onclick=()=>grabPay(e);
      if(st.held&&isPay(st.held)&&st.held.pid===e.id)b.classList.add('on');
      ed.textContent='Edit';ed.title='open it on the payload bench';ed.onclick=()=>benchOpen(e);r.appendChild(b);r.appendChild(ed);pal.appendChild(r)}
    const nb=document.createElement('button');nb.className='newPayload';nb.textContent='+ New payload';nb.title='design a satellite on the payload bench, apart from the rocket';nb.onclick=()=>benchOpen(null);pal.appendChild(nb)}
  const CAT=[['Command & payload',['pod','core','bio','sci','cam','ant','ballast']],['Crew escape',['les']],['Tanks',['tank']],['Engines',['engine']],['Structure',['dec','fair','frame','adapt','port','claw','bay','bwt']],['Station',['hab','lab','arm','beacon']],['Surface',['rover','leg']],['Power',['comp','batt','solar','rtg']],['Control',['rcs','gas','rwheel','spin']],['Aero & recovery',['cone','fins','rfin','chute','shield']]];
  // a part kind no category names still shows up, under "Other" — new parts from other sessions must not vanish
  const named=new Set(CAT.flatMap(c=>c[1])),rest=[...new Set(Object.values(PARTS).filter(d=>!d.radialOnly&&!d.payOnly&&!named.has(d.kind)).map(d=>d.kind))];
  if(rest.length)CAT.push(['Other',rest]);
  const listed=d=>!d.radialOnly&&!d.payOnly&&(!st.bench||benchPart(d));   // the bench lists a satellite's parts only (Q506)
  // A search temporarily shows all matches, including the locked section with its reasons.
  const grouped=CAT.map(([name,kinds])=>({name,id:kinds[0],keys:Object.keys(PARTS).filter(k=>{
    const d=PARTS[k];return listed(d)&&kinds.includes(d.kind)&&(!query||
      [d.name,k,name,grantName(k)].some(t=>t&&t.toLowerCase().includes(query)))})}));
  const keys=grouped.flatMap(g=>g.keys),fresh=k=>grantName(k)&&!prefs.seen.includes(k);
  function partBtn(k,group,isNew=false,lock=false){
    const d=PARTS[k],b=document.createElement('button'),mission=grantName(k);
    const spec=d.kind==='engine'?`${d.thrust} kN · ${d.ispV}s`:d.kind==='tank'?`${d.wet} t`:`${d.m} t`;
    b.dataset.part=k;b.className='pitem'+(lock?' lock':'');
    const figure=st.bench?'':partPicture(d,k);
    b.innerHTML=`<b>${figure}${esc(d.name)}</b><span>${spec}</span>`+
      (mission?`<small>${isNew?'<strong>NEW</strong> ':''}${esc(mission)}</small>`:'');
    if(isNew){
      // Wait for movement on this button. A list redrawn under a still cursor isn't a visit.
      b.onmousemove=()=>{if(hoverTimer!=null)return;
        hoverTimer=setTimeout(()=>{hoverTimer=null;
          if(!here()||!pal.contains(b)||!b.matches(':hover')||!markSeen(k))return;
          b.onmousemove=null;b.querySelector('strong').remove();group.seen();
          // Leave the row in place until the next redraw, so the pointer can still pick it.
        },1000)}}
    b.onmouseenter=b.onfocus=()=>cardAt(b,k);b.onblur=()=>cardAt(null);
    b.onmouseleave=()=>{stopReading();cardAt(null)};
    const held=st.held&&st.held.k===k&&!kids(st.held).length;
    if(held)b.classList.add('on');
    b.onclick=()=>held?drop():grab(k,true);pal.appendChild(b)}
  for(const g of grouped){
    const available=g.keys.filter(k=>partOpen(k).ok);if(!available.length)continue;
    const group=heading(g.id,`${g.name} (${available.length})`,available.filter(fresh).length);
    for(const k of available)if(group.open||fresh(k)||k===st.lastPick)partBtn(k,group,fresh(k))}
  const shut=closedParts(keys),n=shut.reduce((a,c)=>a+c.groups.reduce((b,g)=>b+g.keys.length,0),0);
  if(n){
    const group=heading('locked',`Not open yet (${n})`);st.lockOpen=group.open;
    group.h.classList.add('plock');group.h.title='Opened by a mission or an era. You can design with these parts, but cannot launch yet.';
    if(st.lockOpen)for(const c of shut){const ch=document.createElement('div');ch.className='pch';ch.textContent=c.name;pal.appendChild(ch);
      for(const g of c.groups){const r=document.createElement('div');r.className='pwhy';r.textContent=g.line;pal.appendChild(r);for(const k of g.keys)partBtn(k,group,false,true)}}}
  el('partCount').textContent=!query?(st.bench?'':(keys.length-n)+' parts'):!keys.length?'No parts found. Clear the search to see all categories.':
    `${keys.length} match${keys.length===1?'':'es'} · ${n} locked`}
function palette(){partRows();
  const pre=el('presets');pre.innerHTML='';
  if(st.bench){const h=document.createElement('div');h.className='pcat';h.textContent='Starters';pre.appendChild(h);
    for(const k in PAY_STARTERS){const b=document.createElement('button');b.textContent=k;b.style.margin='0 4px 4px 0';const waiting=stackWaits(PAY_STARTERS[k]);if(waiting.length){b.className='lock';b.textContent+=' · '+waiting[0].short}
      b.title=waiting.length?'Design only · '+waiting[0].why:'Load starter (Ctrl+Z to undo)';b.disabled=!!moving;
      b.onclick=()=>{snapshot();loadDesign(PAY_STARTERS[k]);payload.review('checks')};pre.appendChild(b)}
    return}
  {const b=document.createElement('button');b.textContent='✕ Empty';b.title='start from scratch: clear the design (Ctrl+Z brings it back)';b.style.margin='0 4px 4px 0';b.disabled=isEmpty(stackDef);b.onclick=clearDesign;pre.appendChild(b)}
  // (Q578) a preset with a part not open yet is dimmed and says the first mission it waits for (the Hopper waits for the hop)
  for(const k in PRESETS){const b=document.createElement('button'),W=typeof stackWaits==='function'?stackWaits(PRESETS[k]):[];b.style.margin='0 4px 4px 0';
    if(W.length){b.classList.add('lock');b.innerHTML=`${k} <span class="pw">🔒 ${W[0].short}${W.length>1?` +${W.length-1}`:''}</span>`;
      b.title=`Waits for ${W.map(w=>w.era!=null?`the ${w.short.toLowerCase()} era`:`“${w.short}”`).join(', ')}: it loads, but cannot launch until they open`}
    else b.textContent=k;
    b.onclick=()=>{snapshot();loadDesign(PRESETS[k])};pre.appendChild(b)}
  const heading=document.createElement('div');heading.className='pcat';heading.textContent='Presets';pre.appendChild(heading);
  library(pre)}
// ---- your designs: save the one on the stand under a name; every launch files its design under "Launched" (designLaunched)
function library(box){if(typeof designLib!=='function'||typeof PROG==='undefined')return;const L=designLib(),w=document.createElement('div');w.className='blib';box.appendChild(w);
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  w.innerHTML=`<div class="pcat">Your designs</div><div class="blsave"><input id="blName" maxlength="40" placeholder="name this design" value="${esc(st.libName||'')}"><button id="blSave" ${isEmpty(stackDef)?'disabled':''}>Save</button></div>`+
    (L.saved.length?L.saved.map((e,i)=>`<div class="blrow"><button data-lib="s${i}" title="load it (Ctrl+Z goes back)">${esc(e.name)}</button><span class="dim">day ${Math.floor(e.day||0)}</span><button data-libdel="${i}" title="forget this design">✕</button></div>`).join(''):'<div class="sub">Nothing saved yet.</div>')+
    `<div class="pcat">Launched</div>`+(L.launched.length?L.launched.slice(0,8).map((e,i)=>`<div class="blrow"><button data-lib="l${i}" title="load it (Ctrl+Z goes back)">${esc(e.name)}</button><span class="dim">day ${Math.floor(e.day||0)}${e.n>1?` · ×${e.n}`:''}</span></div>`).join('')+(L.launched.length>8?`<div class="sub">and ${L.launched.length-8} older</div>`:''):'<div class="sub">Every launch keeps its design here.</div>');
  const inp=w.querySelector('#blName');inp.oninput=()=>{st.libName=inp.value};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')w.querySelector('#blSave').click()};
  w.querySelector('#blSave').onclick=()=>{if(isEmpty(stackDef))return;const e=designSave(inp.value,design());st.libName='';HOOK.save&&HOOK.save();palette();note(`Saved as “${e.name}”`)};
  w.onclick=ev=>{const b=ev.target.closest('[data-lib],[data-libdel]');if(!b)return;
    if(b.dataset.libdel!=null){const e=L.saved[+b.dataset.libdel];if(!e)return;L.saved.splice(+b.dataset.libdel,1);HOOK.save&&HOOK.save();palette();note(`Forgot “${e.name}”`);return}
    const id=b.dataset.lib,e=(id[0]==='s'?L.saved:L.launched)[+id.slice(1)];if(!e)return;snapshot();loadDesign(e.stack);if(id[0]==='s')st.libName=e.name;note(`Loaded “${e.name}” (Ctrl+Z goes back)`)}}
// light refresh (no reassembly): the toolbar, palette highlight, status line
function refresh(){panel();palette();if(st.bench)payload.render();const t=el('target');if(t)t.innerHTML=statusHTML();update()}
// after editorChanged has rebuilt S from the design
const LIFT=3;   // in the editor the ship hangs this far above the pad (as in a VAB), so parts can go under its bottom
// (Q247, PLAYTEST #44) The design stays where it was while it is edited: the root part keeps its place on screen and
// above the pad (or the desk's base plate). Removing parts underneath leaves the rest hanging, `gap` above the plate;
// building below the plate pushes the plate down, never the rocket up. A preset or a saved design starts on the plate;
// since Q327 (PLAYTEST #78) the first part, or the whole rocket moved by its root, hangs where it is put down (placeRoot),
// another root keeps the height, and undo brings the height back with the design. pin = {id, y: the root's bottom above the design's bottom, c: … above the CoM}
const rootPart=()=>S.parts.find(p=>p.core&&p.dn&&!p.dn.at);
function pinTo(){const r=!isEmpty(stackDef)&&rootPart(),old=st.pin;
  if(!r){st.pin=null;st.gap=0;return}
  const p={id:isV2(stackDef)?r.dn.id:'preset',y:r.y0,c:r.y0-S.cm[1]};st.pin=p;   // a preset's first edit keeps its root (design())
  if(st.hang!=null){st.gap=st.hang;st.hang=null;return}   // put down at a height (placeRoot) or undone to one (Q327)
  if(st.reframe||!old){st.gap=0;return}
  if(old.id!==p.id&&old.id!=='preset')return;   // another part made the root: the design itself didn't move (Q327)
  st.gap=Math.max(0,old.y+(st.gap||0)-p.y);   // the plate stays put unless the design now reaches below it
  cam.edY=(cam.edY||0)+p.c-old.c}             // the camera looks at the CoM: follow the shift so the root stays still
function changed(){
  if(isEmpty(stackDef)){shipMesh&&shipMesh.free();shipMesh=null;if(S)S.ana=null;st.pin=null}   // the plate stays put while it's empty (Q327)
  else{pinTo();const up=typeof screenNow==='function'&&screenNow()!=='assembly'?0:LIFT+st.gap;S.pf=mul(S.site.u,TELLUS.R+S.site.h-S.yBot+up);syncLanded(S)}   // above the chosen launch site's levelled pad; it hangs there only in the Assembly: the Rollout, the Program's backdrop and the rest stand it on the pad (Q346, PLAYTEST #83)
  if(st.bench||!here()){showLibrary(false);showOptions(false);clearView(false)}
  st.hover=null;st.ghostKey='';st.hiKey='';refresh()}
// the plate the design stands on, in the ship's frame (y from the CoM): its bottom, or lower while parts below were removed
const foot=()=>S.yBot-(mode==='editor'&&st.gap||0);
function frameCam(){if(!st.reframe||isEmpty(stackDef))return;st.reframe=false;
  let w=0;for(const p of S.parts)w=Math.max(w,Math.hypot(p.pos[0],p.pos[2])+p.d.r);cam.dist=Math.max(st.bench?4:14,S.len*(st.bench?2.5:1.5),w*(st.bench?5:12));cam.pitch=topPrev?Math.PI/2:-0.05;cam.edY=0}   // the bench works at satellite scale (Q416)

// ---- input. Capture-phase on window, so the main script's camera drag only sees what we let through.
function init(){if(st.inited)return;st.inited=true;initAssembly();HOOK.edStill=true;HOOK.edDraw=draw;HOOK.edOverlay=overlay;
  const css=document.createElement('style');css.textContent=`
.bmounts{display:flex;gap:2px;align-items:center;flex-wrap:wrap;margin-top:4px;color:var(--fg)}.bmounts button{padding:0 4px;font-size:11px}.bmounts button.on{background:var(--acc);color:#000}
.blsave{display:flex;gap:4px;margin:2px 0 4px}.blsave input{flex:1;min-width:0;font:inherit;font-size:11px;background:rgba(0,0,0,.3);color:inherit;border:1px solid var(--line);padding:1px 4px}
.blrow{display:flex;gap:4px;align-items:center;margin:2px 0}.blrow button:first-child{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.blrow .dim{font-size:10.5px;white-space:nowrap}.blrow button[data-libdel]{padding:0 5px}
.pcat{color:var(--acc);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;margin:8px 0 2px}
#palette button.lock{opacity:.5}#palette button.lock span{color:var(--warn)}#presets button.lock{opacity:.6}#presets button.lock .pw{color:var(--warn);font-size:10.5px}
.plock{cursor:pointer;color:var(--warn)}.plock:hover{filter:brightness(1.3)}.pch{color:var(--dim);font-size:10.5px;letter-spacing:.08em;margin:8px 0 1px;border-bottom:1px solid var(--line)}.pwhy{color:var(--dim);font-size:10.5px;margin:3px 0 1px}
.bbar{display:flex;flex-direction:column;gap:4px;margin-bottom:6px}.bgrp{display:flex;gap:3px;flex-wrap:wrap;align-items:center}.bgrp .dim{margin-right:3px}
.bbar button,.bsel button{padding:1px 6px;font-size:11px}.bbar button:disabled{opacity:.35;cursor:default}
.bsel{border-top:1px solid var(--line);padding-top:6px}.bhd{font-size:13px}.brow{display:flex;gap:3px;align-items:center;flex-wrap:wrap;margin-top:4px}.brow>.dim{min-width:70px}
.bstg{border-top:1px solid var(--line);padding:6px 0 4px;margin-bottom:4px}.bhd2{display:flex;gap:6px;align-items:center;color:var(--acc);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:3px}.bhd2 button{margin-left:auto;text-transform:none;letter-spacing:0;padding:0 6px;font-size:10.5px}
.shint{font-size:10.5px;margin-bottom:3px}.snum{cursor:grab}.schip{cursor:grab}.srow.over{background:rgba(127,209,255,.14)}.sgap{height:3px;border-radius:3px}.bstg.dragging .sgap{height:8px}.sgap.over{height:16px;border:1px dashed var(--acc);background:rgba(127,209,255,.1)}.smerge{margin-left:auto;padding:0 5px;font-size:10.5px}
.srow{display:flex;flex-wrap:wrap;gap:3px;align-items:center;padding:2px 0;border-bottom:1px solid rgba(255,255,255,.05)}.srow>b{color:var(--warn);min-width:16px}
.schip{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--line);border-radius:3px;padding:0 2px 0 5px;font-size:11px}.schip.d{border-color:rgba(255,180,84,.5)}.schip.i{border-color:rgba(125,255,168,.45)}.schip.c{border-color:rgba(127,209,255,.5)}.schip.f{border-color:rgba(230,230,230,.55)}.schip.g{border-color:rgba(214,160,255,.6)}.agrow{display:flex;gap:3px;align-items:center;flex-wrap:wrap;margin:2px 0}.agrow input{width:90px;font:inherit;font-size:11px;background:rgba(0,0,0,.3);color:inherit;border:1px solid var(--line);padding:0 3px}.agrow button{padding:0 5px;font-size:10.5px}.schip button{padding:0 3px;font-size:10px;border:0;background:none}.schip button:hover{background:rgba(127,209,255,.2)}
#termTip.card{width:270px}#termTip.card b{color:var(--fg)}   /* (flow, Q391) the part cards and the craft hover in the one tooltip */
#termTip table{border-collapse:collapse;margin-top:4px;width:100%}#termTip td{padding:1px 0;vertical-align:top;text-align:left}#termTip td:first-child{color:var(--dim);padding-right:8px;white-space:nowrap}
.pcs{color:var(--fg);margin:2px 0;line-height:1.35}
.pcp{margin-top:5px;line-height:1.35}   /* (flow, Q340) what a part pairs with */
#bldhelp{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);font-size:11px;color:var(--dim);background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:3px 10px;pointer-events:none;white-space:nowrap}
#bldhelp b{color:var(--fg);font-weight:normal}
#bldbin{position:fixed;left:50%;transform:translateX(-50%);bottom:58px;font-size:13px;padding:8px 14px;border:1px dashed var(--warn);color:var(--warn);background:var(--panel)}#bldbin:hover{background:rgba(255,107,107,.18)}`;document.head.appendChild(css);
  const help=document.createElement('div');help.id='bldhelp';help.innerHTML='<b>click</b> pick/place (in the air: park) · <b>right-click</b> options/drop · <b>X</b> radial mounts · <b>C</b> snap · <b>R</b> decoupler · <b>T</b> top view · <b>Del</b> delete · <b>Ctrl+Z</b> undo · <b>drag</b> orbit · <b>Shift+wheel</b> up/down<span id="bldtilt" style="display:none"> · <b>A D W S Q E</b> tilt</span>';
  el('editor').appendChild(help);
  {const b=document.createElement('button');b.id='bldbin';b.textContent='🗑 bin';b.title='throw the held part away (Ctrl+Z brings it back)';b.style.display='none';   // (Q618) on the bench while a part is held
    b.onclick=e=>{e.stopPropagation();const h=st.held;if(!h)return;drop();note(`${name(h.k)} in the bin (Ctrl+Z brings it back)`);update()};el('editor').appendChild(b)}
  payload.init();pointerHandlers();
  const cvs=el('gl'),cpos=e=>[e.clientX*cvs.width/cvs.clientWidth,e.clientY*cvs.height/cvs.clientHeight];
  addEventListener('mousedown',e=>{if(st.bench||!here()||e.target!==cvs)return;st.mouse=cpos(e);update();
    if(e.button===1||e.button===0&&e.shiftKey&&!st.held){st.pan=[e.clientY];e.preventDefault();e.stopPropagation();return}
    st.press={x:e.clientX,y:e.clientY,b:e.button,mod:{ctrl:e.ctrlKey||e.metaKey||e.altKey,shift:e.shiftKey}};
    if(e.button===0&&(st.held||st.hover))e.stopPropagation()},true);   // left on a part or while holding: ours; elsewhere: orbit
  addEventListener('mousemove',e=>{if(st.bench||!here())return;
    if(st.pan){const dy=e.clientY-st.pan[0];st.pan[0]=e.clientY;cam.edY=clamp((cam.edY||0)+dy*cam.dist*.0016,-S.len,S.len);return}
    st.mouse=e.target===cvs?cpos(e):null;if(st.press&&Math.hypot(e.clientX-st.press.x,e.clientY-st.press.y)>5)st.press.drag=true;update()});
  addEventListener('mouseup',e=>{if(st.bench)return;const p=st.press;if(!here()){st.press=null;st.pan=false;return}st.press=null;if(st.pan){st.pan=false;return}
    if(!p||p.drag||e.target!==cvs)return;
    if(p.b===0){if(st.held){const s=st.slot;if(s&&!s.bad)place(s,p.mod.shift);else if(s&&s.bad)note('Blocked: it would overlap a part');else if(!s)parkHeld(p.mod.shift)}
      else if(st.hover){const pp=S.parts.find(q=>q.on&&dnOf(q)===st.hover&&!q.inst.rdec)||S.parts.find(q=>dnOf(q)===st.hover)||parkedInst().find(q=>dnOf(q)===st.hover);if(pp)pickUp(pp,p.mod.ctrl)}
      else if(st.sel){st.sel=null;refresh()}}
    else if(p.b===2){if(st.held)drop();else if(st.hover){st.sel=st.hover;refresh()}else if(st.sel){st.sel=null;refresh()}}
    update()});
  cvs.addEventListener('contextmenu',e=>{if(here())e.preventDefault()});
  addEventListener('wheel',e=>{if(!here()||e.target!==cvs||!e.shiftKey)return;e.preventDefault();e.stopPropagation();
    const d=(e.deltaY||e.deltaX)*(e.deltaMode===1?33:e.deltaMode===2?400:1);   // pixels; one mouse notch ≈ 100
    cam.edY=clamp((cam.edY||0)-clamp(d,-150,150)/100*cam.dist*.015,-S.len,S.len)},{capture:true,passive:false});
  addEventListener('keydown',e=>{if(!here()||e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.shiftKey?restore(st.redo,st.undo):restore(st.undo,st.redo);return}
    if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();restore(st.redo,st.undo);return}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    {const T={a:[0,-1],d:[0,1],w:[1,1],s:[1,-1],q:[2,-1],e:[2,1]}[k];if(T&&tiltNode()){e.preventDefault();tilt(T[0],T[1]);return}}   // (Q619) the bench's tilt keys
    if(st.bench&&k==='u'&&!e.repeat&&!ovTop()){
      e.preventDefault();const ed=el('editor');if(ed.querySelector('.panel :focus'))el('pbPanels').focus();
      payload.panels(ed.classList.contains('pbClear'));return}
    if(k==='/'&&!(typeof ovTop==='function'&&ovTop())){e.preventDefault();if(st.bench){payload.shelf('all');payload.render()}else{showLibrary(false);clearView(false)}const f=el('partFind');f.focus();f.select();return}
    if(k==='x'){const i=SYM.indexOf(st.sym);st.sym=SYM[(i+(e.shiftKey?SYM.length-1:1))%SYM.length];st.ghostKey='';refresh()}
    else if(k==='c'){st.snap=!st.snap;refresh()}
    else if(k==='r'){st.dec=!st.dec;refresh()}
    else if(k==='v'){st.fairHide=!st.fairHide;refresh()}   // the payload fairing's shell hidden (Q512)
    else if(k==='t'){topView();if(st.bench)payload.render();else refresh()}   // (flow, Q405) straight down at the design, to see the CoM off the axis
    else if(k==='escape'){if(st.held)drop();else if(st.sel){st.sel=null;refresh()}}
    else if(k==='delete'||k==='backspace'){e.preventDefault();if(st.held){const h=st.held;moving=null;drop();note(`${name(h.k)} discarded (undo brings it back)`)}else if(st.hover)del(st.hover);else if(st.sel)del(st.sel)}});
  const find=el('partFind'),pal=el('palette');
  find.oninput=()=>{st.lastPick=null;partRows()};
  find.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();find.value='';find.oninput();find.blur()}
    if(e.key==='ArrowDown'||e.key==='Enter'&&find.value.trim()){
      e.preventDefault();const first=pal.querySelector('[data-part]')||pal.querySelector('button');
      if(e.key==='Enter')first?.click();else first?.focus()}};
  pal.onkeydown=e=>{
    // One press, one activation, even when the list rebuilds under a held key.
    if(e.key==='Enter'&&e.target.tagName==='BUTTON'){
      e.preventDefault();e.stopPropagation();if(!e.repeat)e.target.click();return}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    const rows=[...pal.querySelectorAll('button')],i=rows.indexOf(e.target);if(i<0)return;
    e.preventDefault();(e.key==='ArrowDown'?rows[i+1]:rows[i-1]||find)?.focus()};
  el('target').addEventListener('click',e=>{const b=e.target.closest('[data-sym]');if(!b)return;st.sym=+b.dataset.sym;st.ghostKey='';refresh()});
  palette()}
// the payload fairing's shell at the design table (vehicle, Q512, PLAYTEST #147): hidden while a part is held, or by the
// player's toggle (V); the ring stays. The Rollout and flight draw it whole
const fairHidden=()=>!st.bench&&(st.fairHide||!!st.held);
return{partCardHTML,clearStage,hitPart,fairHidden,addBalance,bench:()=>st.bench,benchOpen,benchClose,grabPay,makePay,stgEdit,parkedInst,proj,aimCant,ensureIds,reroot,rootPath,init,panel:changed,palette,frameCam,isEmpty,design,draw,overlay,grab,drop,cancel:drop,load:loadDesign,foot,partInfo,partSpecs,st};
})();
