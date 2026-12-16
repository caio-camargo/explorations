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
function restore(from,to){if(!from.length)return;to.push(JSON.stringify({u:1,d:stackDef,gap:st.gap||0}));const e=JSON.parse(from.pop()),aim=stackDef.aim;stackDef=e&&e.u?e.d:e;if(aim)stackDef.aim=aim;else delete stackDef.aim;st.hang=e&&e.u?e.gap:null;st.held=null;st.sel=null;st.hover=null;editorChanged()}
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
  snapshot();const D=design(),h=st.held;delete h.at;(D.park||(D.park=[])).push({n:h,p:[+(f.v[0]-r.pos[0]).toFixed(3),+(f.v[1]-r.y0).toFixed(3),+(f.v[2]-r.pos[2]).toFixed(3)]});
  st.held=null;st.ghostKey='';st.parkKey='';editorChanged();note(`${name(h.k)} parked: not attached`)}

// ---- geometry: vessel frame (y along the stack, the ship's own coordinates) ↔ world ↔ screen
const V=()=>HOOK.view;
function toWorld(v){return add(shipWorld(),qrot(S.q,sub(v,S.cm)))}
function proj(v){const w=V();if(!w)return null;const q=sub(toWorld(v),w.camW),z=dot(q,w.Fw);if(z<=0)return null;
  return[w.W/2*(1+dot(q,w.R)/(z*w.tanX)),w.H/2*(1-dot(q,w.U)/(z*w.tanY))]}
function mouseRay(m=st.mouse){const w=V();if(!w||!m)return null;const x=(2*m[0]/w.W-1)*w.tanX,y=(1-2*m[1]/w.H)*w.tanY;
  const dw=norm(add(w.Fw,add(mul(w.R,x),mul(w.U,y)))),qi=qconj(S.q);return{o:add(qrot(qi,sub(w.camW,shipWorld())),S.cm),d:qrot(qi,dw)}}
// a ray against one part's surface of revolution: each profile segment is a cone frustum around the part's axis
function hitPart(p,o,d){if(p.pose){const qi=qconj(p.pose.q);return hitPart({...p,pose:null,pos:[0,0,0],y0:p.pose.sf?-p.h/2:0,phi:0},qrot(qi,sub(o,p.pose.f)),qrot(qi,d))}   // mounted (Q618): in its own frame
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
  if(st.stick){if(Math.hypot(m[0]-st.stick[0],m[1]-st.stick[1])<7*k)return last();st.stick=null}
  const r=mouseRay(st.grab?[m[0]+st.grab[0],m[1]+st.grab[1]]:m),hit=rayHit(r);
  if(hit&&hit.p.d.fr&&!hit.p.dn.payOf&&!hit.p.inst.mount){const P=hit.p,G=frameGeo(P.d),fh=frameRay(G,sub(r.o,[P.pos[0],P.y0,P.pos[2]]),r.d);
    if(fh){const at=mountSnap(G,fh.f,fh.p,st.snap);if(st.sym>1&&G.N%st.sym===0)at.n=st.sym;st.lastM={n:P.dn,at};return{p:P,at}}}
  if(!hit||hit.p.inst.mount||hit.p.d.fr)return last()||null;return undefined}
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
function benchViews(){if(!st.bench||isEmpty(stackDef))return null;const D=dView(),att=viewAtt(D),h=st.held,sl=st.slot,on=h&&sl&&sl.p&&mountAt(sl.at)&&!sl.bad;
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
  for(const ev of W.act){const c=VW_COL[ev.st]||VW_COL.ok,L=isFinite(ev.far)?ev.far:Math.max(0.5,S.len*0.6),E=proj(lift(ev.eye));if(!E)continue;
    const rim=ev.rays.filter(r=>r.ring===3),P=rim.map(r=>proj(lift(add(ev.eye,mul(r.d,L))))).filter(Boolean);
    if(P.length>2){o.fillStyle=`rgba(${c},.13)`;o.beginPath();o.moveTo(P[0][0],P[0][1]);for(const q of P)o.lineTo(q[0],q[1]);o.closePath();o.fill();
      o.strokeStyle=`rgba(${c},.55)`;o.lineWidth=1.2*k;o.stroke();o.beginPath();for(let i=0;i<P.length;i+=5){o.moveTo(E[0],E[1]);o.lineTo(P[i][0],P[i][1])}o.stroke()}
    o.strokeStyle='rgba(255,107,91,.9)';o.fillStyle='rgba(255,107,91,.95)';o.lineWidth=1.5*k;
    for(const r of ev.rays){if(!r.hit)continue;const H=proj(lift(r.hit));if(!H)continue;o.beginPath();o.moveTo(E[0],E[1]);o.lineTo(H[0],H[1]);o.stroke();o.beginPath();o.arc(H[0],H[1],2*k,0,7);o.fill()}
    if(ev===W.act[0]){const t=`${ev.p.d.name.replace(/ \(.*\)$/,'')}: ${ev.line}`;o.font=`${11*k}px ui-monospace,Consolas,monospace`;o.lineWidth=3*k;o.strokeStyle='rgba(0,0,0,.8)';
      o.fillStyle=`rgb(${c})`;o.strokeText(t,E[0]+10*k,E[1]-10*k);o.fillText(t,E[0]+10*k,E[1]-10*k)}}}
// the bench models: where the ground, the sun and travel are from the craft at st.vth of the way round its orbit (spinning,
// st.vth's turns of the spin too). A globe, a lamp (dark in the planet's shadow) and an arrow, set round the craft
function viewModels(o){if(!st.bench||isEmpty(stackDef))return;const att=viewAtt(dView()),th=st.vth||0,E=attEnv(att,th,att==='spin'?th*7:0),k=DPR();
  let R=0.5;for(const p of S.parts)if(p.on){const b=partBox(p);R=Math.max(R,b.reach,(b.hi-S.cm[1]),(S.cm[1]-b.lo))}R+=0.45;
  const C=[0,S.cm[1],0],at=u=>proj(add(C,mul(u,R)));o.save();o.lineWidth=1.5*k;o.font=`${10*k}px ui-monospace,Consolas,monospace`;o.textAlign='center';
  const lab=(q,t)=>{o.fillStyle='rgba(220,226,235,.85)';o.fillText(t,q[0],q[1]+22*k)};
  {const q=at(E.g);if(q){const r=11*k;o.fillStyle='#2b6c98';o.beginPath();o.arc(q[0],q[1],r,0,7);o.fill();o.fillStyle='#6f9a5a';
    for(const[a,b,s]of[[-.4,-.3,.35],[.3,.1,.4],[-.1,.45,.3]]){o.beginPath();o.ellipse(q[0]+a*r,q[1]+b*r,s*r,s*r*.6,0,0,7);o.fill()}
    o.strokeStyle='#b8933c';o.beginPath();o.arc(q[0],q[1],r+3*k,0,7);o.stroke();lab(q,'ground')}}
  {const q=at(E.s);if(q){const r=7*k;o.fillStyle=E.lit?'#ffe9a0':'#4a4536';o.strokeStyle=E.lit?'rgba(255,233,160,.7)':'rgba(120,110,90,.6)';o.beginPath();o.arc(q[0],q[1],r,0,7);o.fill();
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
function place(slot,keep){const h=st.held;snapshot();if(!keep)st.grab=st.stick=st.lastM=null;const D=design(),put=keep?noIds(cl(h)):h;
  if(slot.root){delete put.at;D.root=put;if(st.hang==null)st.reframe=true}else{put.at=cl(slot.at);kids(slot.p.dn).push(put)}
  ensureIds(D);if(!keep){st.held=null;st.sel=put}st.ghostKey='';editorChanged()}
function pickUp(p,copy){const n=dnOf(p),D=design();
  if(!copy&&n===D.root&&kids(n).length){snapshot();const pk=D.park;D.root=null;if(pk)D.park=pk;st.held=n;st.sel=null;st.ghostKey='';editorChanged();   // the whole rocket (Q327); parked parts wait, placed relative to the root
    note('Holding the whole rocket · right-click drops it');return}
  if(copy){st.held=noIds(cl(n));delete st.held.at;st.sel=null;st.ghostKey='';refresh();return}
  st.grab=st.stick=st.lastM=null;
  if(mountAt(n.at)&&p.pose&&st.mouse){const fp=proj(p.pose.f),par=parentOf(D.root,n);   // (Q618) its base stays under the pointer, and it waits where it was until moved
    if(fp)st.grab=[fp[0]-st.mouse[0],fp[1]-st.mouse[1]];st.stick=st.mouse.slice();if(par)st.lastM={n:par,at:cl(n.at)}}
  snapshot();detachNode(n);st.held=n;st.sel=null;st.ghostKey='';editorChanged()}
function grab(k,fromList=false){
  if(!fromList)el('partFind').value='';
  st.lastPick=k;markSeen(k);
  st.grab=st.stick=st.lastM=null;st.held={k,c:[]};if(PARTS[k].kind==='rover'&&typeof rvPack==='function')st.held.rvd=rvPack();st.sel=null;st.ghostKey='';refresh();partFocus(k);note(`${name(k)}: ${st.bench&&mountOK(PARTS[k])?'click a side, edge or corner of a frame, or a glowing node':'click a glowing node or the side of a part'}`)}
// ---- the payload bench (Q416, D24, PROBES § 6.1): the same builder, editing a payload design instead of the rocket. Opening it
// puts the rocket aside (with its undo); Done writes the payload back to PROG.payloads, brings the rocket back and brings its
// blocks up to date (paySync); "Done, and pick it up" hands you the block to put on the rocket
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function grabPay(e){if(!e||!e.d||!e.d.root){note('An empty payload: open it on the bench and build it first');return}
  st.held=payNode(e);st.sel=null;st.ghostKey='';refresh();note(`${e.name}: place it on a glowing node`)}
function benchOpen(e){if(st.bench)return;if(!e)e=payNew(null,null);
  st.bench={id:e.id,back:{def:stackDef,undo:st.undo,redo:st.redo,gap:st.gap,pin:st.pin,sym:st.sym}};st.sym=1;st.undo=[];st.redo=[];st.held=null;st.sel=null;st.pin=null;st.gap=0;   // sym: symmetry off on the bench (Q618, D47)
  stackDef=cl(e.d&&e.d.root?e.d:{v:2,root:null});st.reframe=true;editorChanged();palette();note(`Payload bench: ${e.name}. Build it here; Done takes it back to the rocket`)}
function benchSave(){if(!st.bench)return null;const e=payById(st.bench.id);if(!e)return null;
  e.d=isEmpty(stackDef)?{v:2,root:null}:cl(design());e.m=isEmpty(stackDef)?0:S.mass/1000;HOOK.save&&HOOK.save();return e}
function benchClose(pick){if(!st.bench)return;const e=benchSave(),b=st.bench.back;st.bench=null;
  stackDef=b.def;st.undo=b.undo;st.redo=b.redo;st.gap=b.gap||0;st.pin=b.pin;if(b.sym)st.sym=b.sym;st.held=null;st.sel=null;st.reframe=true;st.grab=st.stick=st.lastM=null;
  const n=isV2(stackDef)?paySync(stackDef):0;if(pick&&e&&e.d.root)st.held=payNode(e);editorChanged();palette();
  note(pick&&st.held?`${e.name}: click a glowing node to put it on`:n?`${e.name} updated on the rocket`:'Back to the rocket')}
// one click from the bench's balance check (Caio's round-2 note): a balance weight opposite the centre of mass's offset, on the
// widest part of the main stack (the longest lever), just heavy enough to bring it back
function addBalance(){if(!st.bench||isEmpty(stackDef))return;const D=design(),off=Math.hypot(S.cm[0],S.cm[2]);if(off<0.005){note('Already balanced');return}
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
function drop(){if(!st.held)return;st.held=null;st.grab=st.stick=st.lastM=null;if(isEmpty(stackDef)&&stackDef&&stackDef.park)delete stackDef.park;st.ghostKey='';refresh();if(st.lastPick&&here())partFocus(st.lastPick)}
function del(n){if(!n)return;snapshot();detachNode(n);if(st.sel&&nodes(n).includes(st.sel))st.sel=null;editorChanged()}
let noteT=0;function note(t){st.msg=t;noteT=performance.now();const e=el('target');if(e)e.innerHTML=statusHTML()}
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
  tooltip()}
function meshOf(list,tint){const a=[];for(const p of list)partShape(a,p);if(tint)for(let i=0;i<a.length;i+=VX){a[i+6]=tint[0];a[i+7]=tint[1];a[i+8]=tint[2];a[i+9]=0}return a.length?makeMesh(a):null}
function ghostMeshes(){const s=st.slot,key=st.held?JSON.stringify([st.held,s&&s.root,s&&s.p&&s.p.i,s&&s.at]):'';
  if(key===st.ghostKey)return st.ghost;st.ghostKey=key;if(st.ghost){st.ghost.solid&&st.ghost.solid.free();st.ghost.glow&&st.ghost.glow.free()}st.ghost=null;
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
  const g=st.held?ghostMeshes():null,hi=hiMesh(),pm=isEmpty(stackDef)?null:parkMeshes();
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
  {const vm=st.bench?viewBlockMesh():null;if(vm){gl.uniform1f(m.uGlow,.3+.12*pulse);drawMesh(vm,st.vw.dy?mmul(Mship,mat4([1,0,0],[0,1,0],[0,0,1],[0,st.vw.dy,0])):Mship,pw)}}   // (Q620) what blocks the cones in hand
  if(g&&g.glow){let M=Mship;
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
  if(!here()||isEmpty(stackDef))return;thrustLine(o);if(st.bench){viewModels(o);viewCones(o)}const k=DPR();   // not on the Program screen: S there is the flown vessel (PLAYTEST #27)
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
function clearDesign(){if(isEmpty(stackDef))return;snapshot();stackDef={v:2,root:null};st.held=null;st.sel=null;st.reframe=true;editorChanged();note('Cleared: pick a part to start (Ctrl+Z brings the design back)')}
function btn(parent,label,on,fn,tip){const b=document.createElement('button');b.textContent=label;if(on)b.className='on';if(tip)b.title=tip;b.onclick=e=>{e.stopPropagation();fn()};parent.appendChild(b);return b}
function edit(fn){snapshot();fn();editorChanged()}
function panel(){
  const box=el('stack');if(!box)return;box.innerHTML='';
  const tools=el('edTools'),sequence=el('edSequence');tools.innerHTML=sequence.innerHTML='';
  if(st.bench){const e=payById(st.bench.id),bn=document.createElement('div');bn.className='bstg';box.appendChild(bn);
    bn.innerHTML=`<div class="bhd2">Payload bench</div><div class="blsave"><input id="pbName" maxlength="40" value="${esc(e?e.name:'')}" title="its name"></div>`;
    const inp=bn.querySelector('#pbName');inp.onkeydown=ev=>ev.stopPropagation();inp.oninput=()=>{if(e){e.name=inp.value.trim()||e.name;HOOK.save&&HOOK.save()}};
    const g=document.createElement('div');g.className='bgrp';bn.appendChild(g);
    btn(g,'✓ done',false,()=>benchClose(false),'save it and go back to the rocket');
    btn(g,'✓ done, and pick it up',false,()=>benchClose(true),'save it and hold it, ready to place on the rocket').disabled=isEmpty(stackDef);
    // (Q620) the attitude it will hold (the Checks and the cones read it; nothing in flight holds it yet: Q338), and a slider
    // round its orbit for the globe, the lamp and the arrow
    const ag=document.createElement('div');ag.className='bgrp';ag.innerHTML='<span class="dim">holds</span>';bn.appendChild(ag);const att=viewAtt(dView());
    for(const[v,t,tip]of[['ground','facing the ground','its bottom toward the ground, +X leading'],['sun','facing the sun','its top toward the sun'],['spin','spinning','turning about its long axis, held across its orbit']])
      btn(ag,t,att===v,()=>edit(()=>{const D=design();if(v==='ground')delete D.att;else D.att=v}),tip+'. The Checks and the views are for this attitude (a promise: the autopilot that holds it comes later)');
    const sl=document.createElement('input');sl.type='range';sl.min=0;sl.max=1;sl.step=.01;sl.value=st.vth||0;sl.title='round its orbit: where the ground, the sun and travel are';sl.style.width='120px';
    sl.oninput=()=>{st.vth=+sl.value};sl.onkeydown=ev=>ev.stopPropagation();const sw=document.createElement('div');sw.className='bgrp';sw.innerHTML='<span class="dim">round the orbit</span>';sw.appendChild(sl);bn.appendChild(sw)}
  const bar=document.createElement('div');bar.className='bbar';tools.appendChild(bar);
  const sy=document.createElement('div');sy.className='bgrp';sy.innerHTML='<span class="dim">radial mounts</span>';for(const n of SYM)btn(sy,'×'+n,st.sym===n,()=>{st.sym=n;st.ghostKey='';refresh()},'copies of a side part, evenly around [X]');bar.appendChild(sy);
  const t2=document.createElement('div');t2.className='bgrp';bar.appendChild(t2);
  btn(t2,'snap',st.snap,()=>{st.snap=!st.snap;refresh()},'snap side parts to 15° and to part edges [C]');
  btn(t2,'radial decoupler',st.dec,()=>{st.dec=!st.dec;refresh()},'side parts go on a decoupler, to drop as a stage [R]');
  if(!st.bench&&S.parts.some(p=>p.on&&p.profF))btn(t2,'hide fairing',st.fairHide,()=>{st.fairHide=!st.fairHide;refresh()},'hide the fairing shell to see inside [V]');   // Q512
  btn(t2,'loads',st.loads,()=>{st.loads=!st.loads;refresh()},'the load on every joint, against its rating');
  const t3=document.createElement('div');t3.className='bgrp';bar.appendChild(t3);
  btn(t3,'↶ undo',false,()=>restore(st.undo,st.redo),'Ctrl+Z').disabled=!st.undo.length;
  btn(t3,'↷ redo',false,()=>restore(st.redo,st.undo),'Ctrl+Y').disabled=!st.redo.length;
  if(!st.bench)btn(t3,'save design…',false,()=>{const i=el('blName');if(!i)return;i.scrollIntoView({block:'center'});i.focus()},'keep it under Your designs').disabled=isEmpty(stackDef);
  btn(t3,'✕ clear design',false,clearDesign,'remove every part (Ctrl+Z undoes)').disabled=isEmpty(stackDef);
  const dn=depNodes();if(dn.length){const t4=document.createElement('div');t4.className='bgrp';t4.innerHTML='<span class="dim">deploy</span>';bar.appendChild(t4);
    const all=on=>edit(()=>{design();for(const n of dn)if(on)n.dep=true;else delete n.dep});
    btn(t4,'extend all',dn.every(n=>n.dep),()=>all(true),'legs down, solar wings out, bay doors open, as they will roll out');
    btn(t4,'retract all',!dn.some(n=>n.dep),()=>all(false),'everything stowed for launch')}
  clearStage();st.inspect=null;st.hiKey='';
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
    action.innerHTML=st.preview?'<b>Space '+(i+1)+'</b> · '+st.preview.caption:'Select a stage to see what Space does.'}
  function pick(i){
    if(pin>=0)rows[pin].children[0].ariaPressed='false';
    pin=i;if(pin>=0)rows[pin].children[0].ariaPressed='true';show()}
  function clear(){hover=focus=-1;pick(-1)}
  action.innerHTML='Select a stage to see what Space does.';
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
    const h=btn(r,String(i+1),false,()=>{},'Inspect stage '+(i+1)+' · drag to move · Alt + ↑ / ↓');
    h.className='snum';h.ariaLabel='Inspect stage '+(i+1);h.ariaKeyShortcuts='Alt+ArrowUp Alt+ArrowDown';
    start(r,{stage:i});inspect?.bind(r,h,i,j=>move(i,j));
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
  const heading=(id,label,unseen=0)=>{
    const h=document.createElement(query?'div':'button'),open=!!query||prefs.open.includes(id);
    h.className='pcat';h.dataset.cat=id;
    const title=()=>{h.textContent=(query?'':open?'▾ ':'▸ ')+label+(unseen?' · '+unseen+' new':'')};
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
      ed.textContent='✎';ed.title='open it on the payload bench';ed.onclick=()=>benchOpen(e);r.append(b,ed);pal.appendChild(r)}
    const nb=document.createElement('button');nb.innerHTML='+ New payload<span>bench</span>';nb.title='design a satellite on the payload bench, apart from the rocket';nb.onclick=()=>benchOpen(null);pal.appendChild(nb)}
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
    b.innerHTML=`<b>${esc(d.name)}</b><span>${spec}</span>`+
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
  el('partCount').textContent=!query?'':!keys.length?'No parts found. Clear the search to see all categories.':
    `${keys.length} match${keys.length===1?'':'es'} · ${n} locked`}
function palette(){partRows();
  const pre=el('presets');pre.innerHTML='';
  if(st.bench){const h=document.createElement('div');h.className='pcat';h.textContent='Starters';pre.appendChild(h);
    for(const k in PAY_STARTERS){const b=document.createElement('button');b.textContent=k;b.style.margin='0 4px 4px 0';b.title='start from this one and change it (Ctrl+Z goes back)';b.onclick=()=>{snapshot();loadDesign(PAY_STARTERS[k])};pre.appendChild(b)}
    return}
  {const b=document.createElement('button');b.textContent='✕ Empty';b.title='start from scratch: clear the design (Ctrl+Z brings it back)';b.style.margin='0 4px 4px 0';b.disabled=isEmpty(stackDef);b.onclick=clearDesign;pre.appendChild(b)}
  // (Q578) a preset with a part not open yet is dimmed and says the first mission it waits for (the Hopper waits for the hop)
  for(const k in PRESETS){const b=document.createElement('button'),W=typeof stackWaits==='function'?stackWaits(PRESETS[k]):[];b.style.margin='0 4px 4px 0';
    if(W.length){b.classList.add('lock');b.innerHTML=`${k} <span class="pw">🔒 ${W[0].short}${W.length>1?` +${W.length-1}`:''}</span>`;
      b.title=`Waits for ${W.map(w=>w.era!=null?`the ${w.short.toLowerCase()} era`:`“${w.short}”`).join(', ')}: it loads, but cannot launch until they open`}
    else b.textContent=k;
    b.onclick=()=>{snapshot();loadDesign(PRESETS[k])};pre.appendChild(b)}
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
function refresh(){panel();palette();const t=el('target');if(t)t.innerHTML=statusHTML();update()}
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
  st.hover=null;st.ghostKey='';st.hiKey='';refresh()}
// the plate the design stands on, in the ship's frame (y from the CoM): its bottom, or lower while parts below were removed
const foot=()=>S.yBot-(mode==='editor'&&st.gap||0);
function frameCam(){if(!st.reframe||isEmpty(stackDef))return;st.reframe=false;
  let w=0;for(const p of S.parts)w=Math.max(w,Math.hypot(p.pos[0],p.pos[2])+p.d.r);cam.dist=Math.max(st.bench?4:14,S.len*(st.bench?2.5:1.5),w*(st.bench?5:12));cam.pitch=topPrev?Math.PI/2:-0.05;cam.edY=0}   // the bench works at satellite scale (Q416)

// ---- input. Capture-phase on window, so the main script's camera drag only sees what we let through.
function init(){if(st.inited)return;st.inited=true;HOOK.edStill=true;HOOK.edDraw=draw;HOOK.edOverlay=overlay;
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
  const cvs=el('gl'),cpos=e=>[e.clientX*cvs.width/cvs.clientWidth,e.clientY*cvs.height/cvs.clientHeight];
  addEventListener('mousedown',e=>{if(!here()||e.target!==cvs)return;st.mouse=cpos(e);update();
    if(e.button===1||e.button===0&&e.shiftKey&&!st.held){st.pan=[e.clientY];e.preventDefault();e.stopPropagation();return}
    st.press={x:e.clientX,y:e.clientY,b:e.button,mod:{ctrl:e.ctrlKey||e.metaKey||e.altKey,shift:e.shiftKey}};
    if(e.button===0&&(st.held||st.hover))e.stopPropagation()},true);   // left on a part or while holding: ours; elsewhere: orbit
  addEventListener('mousemove',e=>{if(!here())return;
    if(st.pan){const dy=e.clientY-st.pan[0];st.pan[0]=e.clientY;cam.edY=clamp((cam.edY||0)+dy*cam.dist*.0016,-S.len,S.len);return}
    st.mouse=e.target===cvs?cpos(e):null;if(st.press&&Math.hypot(e.clientX-st.press.x,e.clientY-st.press.y)>5)st.press.drag=true;update()});
  addEventListener('mouseup',e=>{const p=st.press;if(!here()){st.press=null;st.pan=false;return}st.press=null;if(st.pan){st.pan=false;return}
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
    if(k==='/'&&!(typeof ovTop==='function'&&ovTop())){e.preventDefault();const f=el('partFind');f.focus();f.select();return}
    if(k==='x'){const i=SYM.indexOf(st.sym);st.sym=SYM[(i+(e.shiftKey?SYM.length-1:1))%SYM.length];st.ghostKey='';refresh()}
    else if(k==='c'){st.snap=!st.snap;refresh()}
    else if(k==='r'){st.dec=!st.dec;refresh()}
    else if(k==='v'){st.fairHide=!st.fairHide;refresh()}   // the payload fairing's shell hidden (Q512)
    else if(k==='t'){topView()}   // (flow, Q405) straight down at the design, to see the CoM off the axis
    else if(k==='escape'){if(st.held)drop();else if(st.sel){st.sel=null;refresh()}}
    else if(k==='delete'||k==='backspace'){e.preventDefault();if(st.held){const h=st.held;drop();note(`${name(h.k)} discarded (undo brings it back)`)}else if(st.hover)del(st.hover);else if(st.sel)del(st.sel)}});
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
