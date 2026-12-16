// app/render.js — render(). Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ============================================================ render
let W=1,H=1;
// (flow, Q539) the overlay's size unit: its drawing units (the 3D view's pixels, W across) per CSS pixel, so N*ovPx() is N CSS px
// whatever the adaptive resolution RS does. Every overlay mark and text is sized by it: min(dpr,1.5) alone grew them by 1/RS
// on a slow GPU (x2.9 at RS 0.35). At RS 1 it is min(dpr,1.5), as before
function ovPx(w=W,iw=innerWidth){return w/iw}
// (flow, Q541) a body's limb radius on the view, in drawing units: its angular radius seen from d away, on a view h tall whose
// half-height is tanY at unit depth (0 from inside). The map's body names sit just over it, their dot on the centre; the
// notebook's and terminal's limb circles use it too
function bodyRadPx(R,d,h,tanY){return d>R?(h/2)*Math.tan(Math.asin(R/d))/tanY:0}
// ---- adaptive resolution: GPU timer queries (async, never stall) drive a render-scale multiplier
const TQ=gl.getExtension('EXT_disjoint_timer_query_webgl2'),tqPending=[];let tqCur=null,gpuMs=null,RS=1,rsT=0,slowAvg=0,RS_MAX=1;   // RS_MAX: the graphics quality's resolution cap (Settings, flow)
const GPU_NAME=(()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');const r=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const m=/ANGLE \([^,]*, ([^(,]*?)\s*(\(|,|Direct|$)/.exec(r);return (m?m[1]:r).replace(/(NVIDIA|AMD|Intel\(R\)) /,'$1 ').trim()})();
// (Q313) a pass profiler for refset.mjs (REF_PROF=1): GPU time per stretch of render(), one timer query per stretch,
// chained by profMark(name) (profMark(null) closes the last and collects). The frame's own timer is off meanwhile, since
// timer queries can't nest. Off (PROF.on false), each mark costs one test.
const PROF={on:false,cur:null,name:'',pend:[],ms:{},n:{}};
function profMark(name){if(!PROF.on||!TQ)return;if(PROF.cur){gl.endQuery(TQ.TIME_ELAPSED_EXT);PROF.pend.push([PROF.name,PROF.cur]);PROF.cur=null}
  if(name){PROF.cur=gl.createQuery();PROF.name=name;gl.beginQuery(TQ.TIME_ELAPSED_EXT,PROF.cur);return}
  const dis=gl.getParameter(TQ.GPU_DISJOINT_EXT);PROF.pend=PROF.pend.filter(([k,q])=>{if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))return true;
    if(!dis){PROF.ms[k]=(PROF.ms[k]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;PROF.n[k]=(PROF.n[k]||0)+1}gl.deleteQuery(q);return false})}
// (G4, GROUND.md) what stands on Selene is in the relief's shadow too: the sun's disc past the ground (selSunLit, its
// walk toward the sun), remembered per half metre and per 0.003° of sun, so a craft at rest walks it once. Above the
// shell's top nothing of the ground can stand in the sun's way (Selene itself: lit's sphere test)
const SEL_LIT_MEMO=new Map();
function selPartLit(p){const B=SELENE;if(B.ground!==SELENE_GROUND)return 1;const pf=toPF(B,sub(p,bodyPos(B,simT)),simT);if(len(pf)>B.R+SELENE_GROUND.top)return 1;
  const s=toPF(B,SUN,simT),k=pf.map(x=>Math.round(x*2)).join()+'|'+s.map(x=>Math.round(x*2e4)).join();let v=SEL_LIT_MEMO.get(k);
  if(v===undefined){if(SEL_LIT_MEMO.size>256)SEL_LIT_MEMO.clear();v=selSunLit(pf,s);SEL_LIT_MEMO.set(k,v)}return v}
function gpuTimerBegin(){if(!TQ||PROF.on)return;if(tqPending.length<4){tqCur=gl.createQuery();gl.beginQuery(TQ.TIME_ELAPSED_EXT,tqCur)}else tqCur=null}
function gpuTimerEnd(){if(!TQ)return;if(tqCur){gl.endQuery(TQ.TIME_ELAPSED_EXT);tqPending.push(tqCur);tqCur=null}
  while(tqPending.length&&gl.getQueryParameter(tqPending[0],gl.QUERY_RESULT_AVAILABLE)){const q=tqPending.shift();
    if(!gl.getParameter(TQ.GPU_DISJOINT_EXT)){const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gpuMs=gpuMs==null?ms:gpuMs*.85+ms*.15}gl.deleteQuery(q)}}
// (Q559, PLAYTEST: "a lot of pixelation") the scaler. It used to aim at 7 ms of a 16.7 ms frame and grow back only under
// 3.85 ms, so one heavy moment left the view at 45-55 % with half the GPU idle. Now: a budget of GPU_BUDGET ms (60 fps with
// room for the CPU's share and the compositor), and steps sized by what they will cost. GPU time goes as the pixel count
// (rs squared), so a step's load is predicted: shrink to land at 0.9 of the budget (at most 30 % a step), grow 12 % only
// when the grown frame would still be under 0.92. The two can't chase each other: a shrink lands at 0.9, and growing
// from there predicts 1.13. resNext is pure (tests/look.mjs, res-1).
// (v1.366) Above 100 % (High's cap is 1.5: the view drawn finer than the screen and brought down after the grade, which
// is what smooths things a pixel wide) the scaler grows only while the grown frame stays under SS_ROOM of the budget:
// the extra pixels are a nicety, not worth a GPU held at its limit; and it steps back toward 100 % once the frame passes
// SS_OVER of it (a step back from 0.85 lands at 0.68, over SS_ROOM, so the two can't chase each other). A step from
// below 100 % stops at 100 % first.
const RS_MIN=0.35,GPU_BUDGET=11,SS_ROOM=.6,SS_OVER=.85;
function resNext(rs,load,cap){
  if(rs>cap)return cap;if(load>1.05)return Math.max(RS_MIN,rs*Math.max(.7,Math.sqrt(.9/load)));
  if(rs>1&&load>SS_OVER)return Math.max(1,rs/1.12);
  const up=Math.min(cap,rs<1?Math.min(1,rs*1.12):rs*1.12);
  return up>rs&&load*(up/rs)**2<(up>1?SS_ROOM:.92)?up:rs}
// Without timer queries the only signal is the frame interval, and under vsync that never says how much room is left.
// So: shrink when frames run long (over 1.3 refresh periods), and when they have held the refresh for a while, try one
// step up; a probe that makes frames run long is taken back and the wait before the next one doubles (4 s to 64 s).
const RSP={per:1/60,dt:1/60,wait:4,t:0,up:false};
function adaptRes(dtR){
  rsT+=dtR;
  if(gpuMs!=null){slowAvg=slowAvg*.9+gpuMs/GPU_BUDGET*.1;if(rsT<0.6)return;rsT=0;
    const r=resNext(RS,slowAvg,RS_MAX);if(r!==RS){slowAvg*=(r/RS)**2;RS=r}return}
  if(dtR<0.1){RSP.dt=RSP.dt*.9+dtR*.1;RSP.per=Math.min(RSP.per*1.0005,Math.max(dtR,1/240))}   // the refresh period: the shortest frame lately
  RSP.t+=dtR;if(rsT<0.6)return;rsT=0;const late=RSP.dt>RSP.per*1.3;
  if(late&&RS>RS_MIN){RS=Math.max(RS_MIN,RS*.82);if(RSP.up)RSP.wait=Math.min(64,RSP.wait*2);RSP.up=false;RSP.t=0}
  else if(!late&&RS<Math.min(1,RS_MAX)&&RSP.t>RSP.wait){RS=Math.min(1,RS_MAX,RS*1.12);RSP.up=true;RSP.t=0}   // never above 100 % here: without GPU times there is no telling how much room is left
  else if(!late&&RSP.up&&RSP.t>2){RSP.up=false;RSP.wait=4}}   // the probe held: the next one comes soon
function render(){spoolFrame();
  if(self.bodyViewDraw&&self.bodyViewDraw())return;   // the tester's go-to-body view (app/bodyview.js) owns the frame while open
  gpuTimerBegin();profMark('setup');
  const dpr=Math.min(devicePixelRatio||1,1.5)*RS,w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
  // (Q560) the canvas stays at device pixels and the frame is brought up to it by the upscale pass (gl.js, UPS_FS), unless
  // the scene target failed (then the frame is drawn straight to the canvas, at the view's size, as before). W and H are
  // the 3D view's pixels, as ever: a page position is x*W/cv.clientWidth, never cv.width
  {const d1=dpr/RS,up=UPSCALE&&sceneTarget(w,h).ok,cw=up?Math.round(innerWidth*d1):w,ch=up?Math.round(innerHeight*d1):h;   // d1: the capped device ratio
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}}W=w;H=h;
  // (flow, Q258; PLAYTEST #58) the overlay (labels, the era maps, the gauges) is drawn at device pixels, not at the 3D view's
  // adaptive resolution: it's cheap 2D, and upscaled it read as low-res. Drawing stays in the 3D view's pixels (OV_K scales).
  {const od=Math.min(devicePixelRatio||1,2),ow=Math.round(innerWidth*od),oh=Math.round(innerHeight*od);if(ov.width!==ow||ov.height!==oh){ov.width=ow;ov.height=oh}}
  // ---- camera, in float64 world coordinates
  let camW,R,U,Fw,fov,terrainClearance=Infinity;
  if(view==='map'&&mode==='flight'){
    const foc=mapFocusPos();   // (Q262) the ship, a body or one of our craft: app/map-layers.js
    const off=[Math.cos(cam.mPitch)*Math.sin(cam.mYaw),Math.sin(cam.mPitch),Math.cos(cam.mPitch)*Math.cos(cam.mYaw)];
    camW=madd(foc,off,cam.mDist);Fw=mul(off,-1);R=norm(cross(Fw,[0,1,0]));U=cross(R,Fw);fov=0.9}
  else{
    let tgt;const CB=mode==='drive'&&RV?RV.body:mode==='flight'&&RVA?RVA.body:S.body;if(mode==='drive'&&RV)tgt=rvWorld(RV);else if(mode==='flight'&&RVA)tgt=rvPoseW(RVA).p;else if(S.alive){tgt=shipWorld();if(mode==='flight')tgt=add(tgt,camLag())}else{const bm=booms.find(e=>e.own)||booms[0];tgt=bm?add(bodyPos(bm.b,simT),fromPF(bm.b,bm.pf,simT)):shipWorld()}
    if(HOOK.aeroFocus&&mode==='flight')tgt=madd(tgt,qrot(S.q,[0,1,0]),HOOK.aeroFocus);
    if(HOOK.selSite&&mode==='flight'&&CB===SELENE)tgt=add(bodyPos(CB,simT),fromPF(CB,HOOK.selSite,simT));
    if(mode==='editor'&&!HOOK.edStill)cam.yaw+=0.002;
    const f=localFrame(sub(tgt,bodyPos(CB,simT)));if(mode==='editor'&&cam.edY)tgt=madd(tgt,f.up,cam.edY);
    const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),off=add(add(mul(f.n,-cp*Math.cos(cam.yaw)),mul(f.e,cp*Math.sin(cam.yaw))),mul(f.up,sp));
    camW=madd(tgt,off,cam.dist);
    const bc=bodyPos(CB,simT),rc=sub(camW,bc),ra=len(rc);{const gR=CB.R+1.5+(CB.ground&&ra<CB.R+bodyTop(CB)+10?groundAlt(CB,toPF(CB,rc,simT)):0);
      if(CB===TELLUS)terrainClearance=Math.max(ra-gR,0)+1.5;
      if(ra<gR)camW=add(bc,mul(rc,gR/ra))}
    // (flow, Q405; PLAYTEST #101) the right-hand vector from the yaw, not Fw × up: the same view at any other angle, and
    // still defined looking straight down or up (pitch ±90°), where Fw × up vanishes and the view would flip or spin
    const hz=add(mul(f.n,-Math.cos(cam.yaw)),mul(f.e,Math.sin(cam.yaw))),R0=cross(f.up,hz),rgt=F=>norm(sub(R0,mul(F,dot(R0,F))));
    Fw=norm(sub(tgt,camW));R=rgt(Fw);U=cross(R,Fw);fov=1.0;
    {const sh=camShake();if(sh){Fw=norm(add(Fw,add(mul(R,sh[0]),mul(U,sh[1]))));R=rgt(Fw);U=cross(R,Fw)}}}
  const rehearsal=mode==='editor'&&BLD.bench()&&BLD.st.orbitTest;
  if(rehearsal)({camW,R,U,Fw}=rehearsal.camera(W,H));
  const tanY=Math.tan(fov/2),tanX=tanY*W/H;HOOK.view={camW,R,U,Fw,tanX,tanY,W,H};
  const desk=deskScene();   // (Q242) the Assembly: the design as a scale model on a drafting table, not on the pad
  if(desk)gl.clearColor(...(rehearsal?[.055,.11,.17]:DESK_BG).map(x=>x**2.2),1);bloomBegin(W,H);gl.viewport(0,0,W,H);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearStencil(0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);if(desk)gl.clearColor(0,0,0,0);
  // ---- near clouds: the volume fades in below ~20 km over Tellus; bake its coverage first (covBake)
  profMark('cloud bake');const camAlt=len(camW)-TELLUS.R,VK=CLOUD_VOL&&PSLAB&&mode!=='editor'?1-sstep(15000,22000,camAlt):0;if(VK>0){covBake(camW);shdBake()}
  if(!desk&&SKY_B5)galBake();   // (Q321) once per program seed and setting
  // (Q488) the Recovery layer's zones are baked from the atlas too
  if(view==='map'&&mode==='flight'&&(atlasMode||mapShow('recovery')))atlasTick();
  // ---- sky / planets: one full-screen ray-cast (not in the desk room)
  // (Q394) the city whose ground the sky pass draws: the nearest within CITY_FAR, its plan and texture built before the pass
  const wind=!desk&&view!=='map'&&windNear(camW);
  const links=!desk&&view!=='map'&&highwayNear(camW);
  let CIT=null;const cityFr=(render.cityFr=(render.cityFr||0)+1);if(!desk&&CITY_FX&&len(camW)<TELLUS.R+CITY_ALT){let bd=CITY_FAR;for(const c of CITIES){const d=len(sub(fromPF(TELLUS,mul(c.u,TELLUS.R),simT),camW))-c.rad;if(d<bd){bd=d;CIT=c}}
    if(CIT)try{CIT=cityInst(CIT);CIT.used=cityFr}catch(e){CITY_FX=false;CIT=null;console.error('city: '+e.message)}}
  if(!desk){selNear(camW);selCacheTick(camW)}   // (G3.5) Selene's near-field cache, baked before the passes that read it
  if(!desk){const selD=!!(PSELD&&selTex());SELD_RT.on=false;for(const prog of PDEPTH?[PDEPTH,...(VK>0?[PSLAB]:[]),...(selD?[PSELD]:[]),PSKY]:[PSKY]){gl.useProgram(prog.p);const u=prog.u;
  gl.uniform3fv(u.uR,R);gl.uniform3fv(u.uU,U);gl.uniform3fv(u.uF,Fw);gl.uniform3fv(u.uSun,SUN);gl.uniform2f(u.uTan,tanX,tanY);gl.uniform1f(u.uFc,FC);
  if(u.uRockHi)gl.uniform1f(u.uRockHi,quality==='high'?1:0);
  if(u.uHorizon)gl.uniform1f(u.uHorizon,HORIZON_FX?sstep(100,12,terrainClearance):0);
  // Unit 7 is free in the Tellus sky pass. The moon and plume passes have their own bindings.
  if(u.uRock){gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,ROCK_TEX);gl.uniform1i(u.uRock,7);gl.activeTexture(gl.TEXTURE0);}
  {const Cp=mul(camW,-1),d=len(Cp),th=bodyTheta(TELLUS,simT),c=Math.cos(th),s=Math.sin(th);
   gl.uniform3fv(u.uPc,Cp);gl.uniform1f(u.uPcc,(d-TELLUS.R)*(d+TELLUS.R));gl.uniform1f(u.uPR,TELLUS.R);gl.uniform1f(u.uAR,TELLUS.R+TELLUS.atm);if(u.uTrL)gl.uniform1i(u.uTrL,13);   // (Q322) the air's transmittance table (TRL_TEX)
   gl.uniformMatrix3fv(u.uProt,false,[c,0,s,0,1,0,-s,0,c]);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,CITY_TEX);gl.uniform1i(u.uCity,0);
   if(u['uCityTiles[0]'])gl.uniform4fv(u['uCityTiles[0]'],CITY_CENTRES);
   if(u.uHousing)gl.uniform1f(u.uHousing,HOUSING_FX?1:0);
   const cpf=toPF(TELLUS,camW,simT);gl.uniform3fv(u.uPdet,cpf.map(x=>x-Math.round(x/1000)*1000));
   if(u.uRimEye){const eye=rotY(cpf,-WORLD.lon0);gl.uniform4f(u.uRimEye,...eye,1)}
   if(u.uFjordCraft){
    const craft=S?.body===TELLUS?rotY(toPF(TELLUS,S.r,simT),-WORLD.lon0):[0,0,0];
    gl.uniform4f(u.uFjordCraft,...craft,FJORD_FX?1:0);
   }
   {const ns=sitesNear(norm(cpf),4),t=ns[0],f=siteFrame(t.u),a=new Float32Array(16);ns.forEach((x,i)=>a.set([x.u[0],x.u[1],x.u[2],x.h],i*4));
    gl.uniform4fv(u['uSites[0]'],a);gl.uniform1i(u.uNS,ns.length);gl.uniform3fv(u.uPadE,f.e);gl.uniform3fv(u.uPadS,f.s);gl.uniform3f(u.uPadK,t.kind==='pad'?padSchoolOf(t):0,shapeLo(t),siteWet(t)?1:0);   // (Q105) the nearest pad's own ground
    gl.uniform3fv(u.uPadL,mul(t.u,TELLUS.R+t.h).map((x,i)=>x-Math.round(cpf[i]/1000)*1000));
    if(u.uRdN){const rd=siteRoad(t),A=new Float32Array(64);if(rd)rd.pts.forEach((p,i)=>A.set(p,i*2));gl.uniform2fv(u['uRd[0]'],A);gl.uniform1i(u.uRdN,rd?rd.pts.length:0);   // (Q404) the road out, the town, the fence
     gl.uniform4fv(u.uTown,rd&&rd.town?rd.town:[0,0,0,0]);gl.uniform3f(u.uGate,0,0,rd?rd.rf:0)}}   // the nearest pad, in the same re-centred frame as loc
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,WORLD_TEX.w);gl.uniform1i(u.uWorld,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,WORLD_TEX.c);gl.uniform1i(u.uClim,2);gl.activeTexture(gl.TEXTURE0);
   {const RT=TELLUS.R+TERR_TOP;gl.uniform2f(u.uGen,Math.cos(-WORLD.lon0),Math.sin(-WORLD.lon0));gl.uniform1f(u.uTcc,(d-RT)*(d+RT))}
   const mp=moonPos(simT),Cm=sub(mp,camW),dm=len(Cm);
   gl.uniform3fv(u.uMc,Cm);gl.uniform1f(u.uMcc,(dm-SELENE.R)*(dm+SELENE.R));gl.uniform1f(u.uMR,SELENE.R);   // (Q322) only where Selene is: the moon pass shades it
   selUniforms(u,camW);if(u.uSelPre)gl.uniform1f(u.uSelPre,prog===PDEPTH?1:0);   // (Q91) Selene's relief, once its map is on the GPU (app/gl.js); the pre-pass only finds a start
   const RC=TELLUS.R+3000;gl.uniform1f(u.uCR,RC);gl.uniform1f(u.uCcc,(d-RC)*(d+RC));gl.uniform1f(u.uCT,((tNow()+CLOUD_DT)*2e-4)%500);gl.uniform1f(u.uPix,2*tanY/H);if(u.uSPx)gl.uniform1f(u.uSPx,2*tanY/H*Math.max(1,W/cv.width));   // clouds drift ~20 m/s; uSPx: the stars' pixel is the screen's when the view is drawn above it
   if(u.uNPl){const P=planetSky(tNow()).slice(0,6),D=new Float32Array(24),C=new Float32Array(24);P.forEach((x,i)=>{D.set([...x.u,x.br],i*4);C.set([...x.c,x.px],i*4)});   // (Q374) the planets as points
    gl.uniform1i(u.uNPl,P.length);gl.uniform4fv(u['uPlnD[0]'],D);gl.uniform4fv(u['uPlnC[0]'],C)}
   galaxy();gl.uniform3fv(u.uGx,GAL.gx);gl.uniform3fv(u.uGc,GAL.gc);gl.uniform3fv(u.uGt,GAL.gt);gl.uniform4fv(u.uGp,GAL.p);gl.uniform4fv(u.uGs,GAL.s);gl.uniform4fv(u.uGn,GAL.n);
   if(u.uGalC){gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_CUBE_MAP,GALC.tex);gl.uniform1i(u.uGalC,12);gl.activeTexture(gl.TEXTURE0);gl.uniform1f(u.uGalE,GALC.enc);   // (Q321) the baked sky on unit 12
    gl.uniform1f(u.uStT,(fxNow()/1000)%1000);gl.uniform1f(u.uStK,Math.max(1,1.2/EXPO.E))}   // the twinkle's clock; the stars' floor under a low exposure
   {const mp=view==='map'&&mode==='flight',rz=mp&&mapShow('recovery')&&!!ATLAS_GL.rtex&&!!ATLAS_GL.rkey,on=rz||mp&&atlasMode&&ATLAS_GL.mode===atlasMode;gl.uniform1f(u.uAtl,on?1:0);   // (Q488) the recovery zones over C's atlas
    if(on){gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,rz?ATLAS_GL.rtex:ATLAS_GL.tex);gl.uniform1i(u.uAtlas,3);gl.activeTexture(gl.TEXTURE0)}
    if(u.uCiP){if(CIT&&!on){const c=CIT.c;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,CIT.tex);gl.uniform1i(u.uAtlas,3);gl.activeTexture(gl.TEXTURE0);   // (Q394) the atlas's unit is free outside the map: the city's texture
      gl.uniform3fv(u.uCiL,mul(c.u,TELLUS.R).map((x,i)=>x-Math.round(cpf[i]/1000)*1000));gl.uniform3fv(u.uCiX,CIT.ex);gl.uniform3fv(u.uCiZ,CIT.ez);gl.uniform3fv(u.uCiU,c.u);
      gl.uniform4f(u.uCiP,CIT.Ru,CIT.lay==='grid'?1:2,CIT.par[0],CIT.par[1]);gl.uniform4f(u.uCiQ,CIT.E,CIT.N,CIT.ox,CIT.par[2]);gl.uniform1f(u.uCiK,c.rad*1.05+2.3*Math.PI*TELLUS.R/1024);gl.uniform1f(u.uCiF,1-sstep(.7*CITY_ALT,CITY_ALT,len(camW)-TELLUS.R))}else gl.uniform4f(u.uCiP,0,0,0,0)}}   // uCiK: how far the city-lights texture's glow reaches (its radius there, .7 + 1.6 texels more)
   gl.uniform1f(u.uVk,VK);gl.uniform1f(u.uVs,CLOUD_SHADOW_V?1:0);gl.uniform1f(u.uIv,ICE_VARY?1:0);gl.uniform1f(u.uVv,CLOUD_VARY?1:0);gl.uniform1f(u.uVD,COV.vd);if(VK>0){gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,COV.tex);gl.uniform1i(u.uCov,6);if(u.uShd){gl.activeTexture(gl.TEXTURE14);gl.bindTexture(gl.TEXTURE_2D,SHD.tex);gl.uniform1i(u.uShd,14)}gl.activeTexture(gl.TEXTURE0);
    gl.uniform3fv(u.uCv0,COV.c0);gl.uniform3fv(u.uCvE,COV.e);gl.uniform3fv(u.uCvN,COV.n);gl.uniform1f(u.uCvX,COV.ext)}}}
  gl.bindVertexArray(quadVAO);
  profMark('sky depth');if(PDEPTH){const D=depthTarget(Math.ceil(W/2),Math.ceil(H/2));gl.useProgram(PDEPTH.p);gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.viewport(0,0,D.w,D.h);
    gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3);
    if(VK>0){profMark('cloud slab');const Sb=slabTarget(D.w,D.h);gl.useProgram(PSLAB.p);gl.bindFramebuffer(gl.FRAMEBUFFER,Sb.fb);   // (Q313) the deck, at half resolution
      gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.uniform1i(PSLAB.u.uDepth,5);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.useProgram(PSKY.p);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,Sb.a);gl.uniform1i(PSKY.u.uSlabA,10);gl.activeTexture(gl.TEXTURE11);gl.bindTexture(gl.TEXTURE_2D,Sb.b);gl.uniform1i(PSKY.u.uSlabB,11);gl.activeTexture(gl.TEXTURE0)}
    if(selD){profMark('selene ground');const T=seldTarget(W,H);gl.useProgram(PSELD.p);gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb);gl.viewport(0,0,W,H);   // (Q91) Selene's ground, marched once at full resolution
      gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.uniform1i(PSELD.u.uDepth,5);gl.uniform1f(PSELD.u.uUseDepth,1);gl.drawArrays(gl.TRIANGLES,0,3);SELD_RT.on=true;
      gl.useProgram(PSKY.p);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,T.tex);gl.uniform1i(PSKY.u.uSelD,4);gl.activeTexture(gl.TEXTURE0)}
    gl.useProgram(PSKY.p);gl.uniform1f(PSKY.u.uSelDOn,SELD_RT.on?1:0);
    gl.enable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFB());gl.viewport(0,0,W,H);
    gl.useProgram(PSKY.p);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.uniform1i(PSKY.u.uDepth,5);gl.activeTexture(gl.TEXTURE0)}
  profMark('sky');gl.useProgram(PSKY.p);gl.uniform1f(PSKY.u.uUseDepth,PDEPTH?1:0);
  // The sky uses unit 9 for the delta array. Selene's depth pass uses its 2D binding.
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D_ARRAY,TIDAL_TEX);
  gl.uniform1i(PSKY.u.uTidal,9);gl.activeTexture(gl.TEXTURE0);
  gl.uniform1f(PSKY.u.uPolar,POLAR_FX?1:0);
  gl.uniform1f(PSKY.u.uReefs,REEF_FX?1:0);
  gl.uniform1f(PSKY.u.uVolcano,VOLCANO_FX?1:0);
  uploadHighways(PSKY.u,links,camW);
  gl.uniform1f(PSKY.u.uFringe,FRINGE_FX?1:0);
  if(wind){
    gl.uniform4f(PSKY.u.uWindO,...wind.local,wind.f.half);
    gl.uniform4f(PSKY.u.uWindX,...wind.f.X,wind.spin);
    gl.uniform4f(PSKY.u.uWindZ,...wind.f.Z,wind.scale);
  }else gl.uniform4f(PSKY.u.uWindO,0,0,0,0);
  gl.depthFunc(gl.ALWAYS);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthFunc(gl.LESS);
  profMark('moons');drawMoons(camW,R,U,Fw,tanX,tanY)}
  const V=[R[0],U[0],-Fw[0],0,R[1],U[1],-Fw[1],0,R[2],U[2],-Fw[2],0,0,0,0,1],P=[1/tanX,0,0,0,0,1/tanY,0,0,0,0,-1,-1,0,0,-.2,0],VP=mmul(P,V);
  const project=p=>{const q=sub(p,camW),z=dot(q,Fw);if(z<=0)return null;return[W/2*(1+dot(q,R)/(z*tanX)),H/2*(1-dot(q,U)/(z*tanY))]};
  // ---- meshes
  gl.useProgram(PMESH.p);const m=PMESH.u;gl.uniformMatrix4fv(m.uVP,false,VP);gl.uniform3fv(m.uSun,SUN);gl.uniform1f(m.uFc,FC);gl.uniform1f(m.uGlow,0);gl.uniform1f(m.uShadow,0);gl.uniform1f(m.uSeam,0);
  {const E=lightEnv(camW);gl.uniform3fv(m.uSunCol,E.sun);gl.uniform3fv(m.uSky,E.sky);gl.uniform3fv(m.uGnd,E.gnd);gl.uniform3fv(m.uUp,E.up);gl.uniform4fv(m.uDsk,E.dsk);gl.uniform3fv(m.uLimb,E.limb)}
  const DF=desk&&deskFrame(camW);if(DF){
    if(rehearsal){DF.lamp=qrot(S.q,rehearsal.env.s);DF.up=qrot(S.q,mul(rehearsal.env.g,-1))}
    deskLight(m,DF);
    if(rehearsal){
      gl.uniform3fv(m.uSunCol,rehearsal.env.lit?[2.8,2.7,2.5]:[0,0,0]);
      gl.uniform3fv(m.uSky,[.44,.53,.65]);gl.uniform3fv(m.uGnd,[.28,.42,.6])}}
  const lit=DF?()=>1:p=>{for(const b of BODIES){const q=sub(p,bodyPos(b,simT)),d=dot(q,SUN);if(d<0&&dot(q,q)-d*d<b.R*b.R)return 0}return selPartLit(p)};   // (G4) and Selene's relief
  marksTick();padSync();padLights(m,camW);if(DF)gl.uniform1f(m.uFlI,0);plumeLight(camW);plasmaLight(camW);boomLight(camW);gl.uniform4fv(m.uPl,PLT.p);gl.uniform4fv(m.uPl2,PLT.p2);gl.uniform3fv(m.uPlC2,PLT.c2);gl.uniform3fv(m.uPlC,PLT.c);
  const drawMesh=(mesh,M,p)=>{gl.uniformMatrix4fv(m.uM,false,M);gl.uniform1f(m.uLit,lit(p));if(mesh.nMain!=null)meshLod(mesh,Math.hypot(M[12],M[13],M[14]));gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.n)};   // (Q316) a ship far away is drawn without its greebles
  const near=view!=='map'||mode==='editor';
  profMark('pads');if(DF&&!rehearsal)deskDraw(drawMesh,m,DF);
  if(!DF&&near&&quality==='high'&&SCREE_FX){
    try{drawScree(camW,VP)}catch(e){SCREE_FX=false;gl.useProgram(PMESH.p);console.error('scree: '+e.message)}
  }
  if(!DF){const th=bodyTheta(TELLUS,simT);for(const t of SITES){const site=fromPF(TELLUS,mul(t.u,TELLUS.R+t.h),simT);if(len(sub(site,camW))>3e5)continue;   // every pad nearby, in its own frame
   const f=siteFrame(t.u),M=mat4(rotY(f.e,th),rotY(f.up,th),rotY(f.s,th),sub(site,camW));if(t.kind==='sea')drawMesh(seaHull(),M,site);gl.uniform1f(m.uPadM,1);drawMesh(padFor(t),M,site);const sm=siteMesh(t);if(sm)drawMesh(sm,M,site);gl.uniform1f(m.uPadM,0);   // (each site in its owner's school, Q159)
   if(GROVE_FX&&near&&t.kind==='pad'&&len(sub(site,camW))<1100&&quality==='high'&&[0,3].includes(padSchoolOf(t))){
     try{drawGrove(t,M,VP,site)}catch(e){GROVE_FX=false;gl.useProgram(PMESH.p);console.error('grove: '+e.message)}
   }
  }}
  if(wind)drawWind(wind,camW,drawMesh);
  profMark('rig');if(!DF){gl.uniform1f(m.uPadM,1);drawPadRig(drawMesh,camW);gl.uniform1f(m.uPadM,0);drawPadCrew(drawMesh,camW);}   // (Q242) not on the desk: the crew wait at the arm in the Rollout   // the pad's moving parts, at the current site (visuals session)
  profMark('cities');const nightCities=[];
  if(!DF&&view!=='map'){
    if(links)drawBridge(links,camW,drawMesh,nightCities);
    drawHarbour(camW,drawMesh,nightCities);
    drawAirport(camW,drawMesh,nightCities);
  }
  // cities within 60 km of the camera get their buildings (the tangent frame at the city, turned with the planet)
  // (Q394) each city's buildings are one instanced draw in their own program (cityInst, app/gl.js), out to CITY_FAR, the
  // low ones dropped with distance (cityLod); lit by the sun and sky at the city, not at the camera. CITY_FX false: the old boxes
  if(!DF&&len(camW)<TELLUS.R+CITY_ALT){const th=bodyTheta(TELLUS,simT),near=[];for(const c of CITIES){const cp=fromPF(TELLUS,mul(c.u,TELLUS.R),simT),dc=len(sub(cp,camW));if(dc>(CITY_FX?CITY_FAR:6e4))continue;
    const up=rotY(c.u,th),ref=Math.abs(c.u[1])<.9?[0,1,0]:[1,0,0],ex=norm(cross(ref,up)),ez=cross(ex,up),M=mat4(ex,up,ez,sub(cp,camW)),night=1-Math.min(1,Math.max(0,(dot(up,SUN)+.12)/.17));
    if(CITY_FX){near.push([c,M,cp,dc,night]);continue}
    drawMesh(cityMesh(c),M,cp);if(night>0)nightCities.push([cityMesh(c),M,night])}
   if(near.length){let P=null;try{P=cityProg()}catch(e){CITY_FX=false;console.error('city shader: '+e.message)}
    if(P){const u=P.u;gl.useProgram(P.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);gl.uniform3fv(u.uSun,SUN);gl.uniform3fv(u.uCam,camW);gl.uniform1f(u.uPR,TELLUS.R);gl.uniform1f(u.uAR,TELLUS.R+TELLUS.atm);gl.uniform1i(u.uTrL,13);   // (the air's transmittance table stays on unit 13)
     for(const[c,M,cp,dc,night]of near){const I=cityInst(c),k=I.count(cityLod(Math.max(0,dc-c.rad)));I.used=cityFr;if(!k)continue;const E=lightEnv(madd(cp,norm(cp),30));
      gl.uniformMatrix4fv(u.uM,false,M);gl.uniform3fv(u.uSky,E.sky);gl.uniform3fv(u.uGnd,E.gnd);gl.uniform1f(u.uLit,lit(cp));gl.uniform1f(u.uNight,night);
      gl.uniform1f(u.uCityDetail,CITY_DETAIL?1:0);gl.uniform1f(u.uHousing,HOUSING_FX?1:0);
      if(CIT===I){gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,I.tex);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uCiT,3);gl.uniform3f(u.uSh,I.E,1,I.E/I.N)}else gl.uniform3f(u.uSh,1,0,1);
      gl.bindVertexArray(I.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,42,k);
      if(CIT===I&&HOUSING_FX&&quality==='high'&&terrainClearance<900&&I.rows&&dc<I.E*.55+1500)drawStreetTrees(I,M,VP,E);
     }
     gl.useProgram(PMESH.p);cityTrim(cityFr)}}}
  {const k=bayKey(S)+'|'+depKey(S);if(k!==S._bayK){S._bayK=k;if(S._bayK0!==undefined)HOOK.rebuild();S._bayK0=k}}   // bay doors moving: rebuild the ship's mesh
  {const k=mode==='editor'&&!atRoll&&S.parts.some(p=>p.on&&p.profF&&!p.fj)&&(typeof BLD!=='undefined'&&BLD.fairHidden()?'hid':'cut');   // hidden while building inside (Q512)
  if(k!==S._cutK){const was=S._cutK;S._cutK=k;if(was!==undefined)HOOK.rebuild()}}   // a payload fairing: cut away at the design table, whole on the pad (vehicle, Q337)
  // (Q316, BEAUTY B1.3) the ship's shadow map, High only: the ship and what is docked to it, from the sun (the lamp on the desk)
  let SH=null;profMark('ship shadow');if(SHIP_SHADOW&&PSSM&&near&&S.alive&&shipMesh&&shipMesh.bb){const p=shipWorld();meshLod(shipMesh,len(sub(p,camW)));if(lit(p)){
    const L=[[shipMesh,rollTilt(camW,modelQ(S.q,sub(p,camW),mul(S.cm,-1))),S.parts]];for(const a of S.att||[]){const am=satMesh(a.e);if(am.mesh.bb)L.push([am.mesh,modelQ(qmul(S.q,a.q),sub(add(p,qrot(S.q,sub(a.p,S.cm))),camW),mul(a.e.cm,-1)),am.parts])}
    SH=shipShadow(L,DF?DF.lamp:SUN);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFB());gl.viewport(0,0,W,H);gl.useProgram(PMESH.p)}}
  else if(!SHIP_SHADOW&&SSM.n>1)ssmTarget(1);   // Low: the map's memory back
  profMark('ship');
  if(near&&S.alive&&shipMesh){const p=shipWorld(),bc=bodyPos(S.body,simT),up=norm(sub(p,bc)),gA=groundAlt(S.body,toPF(S.body,sub(p,bc),simT)),hb=len(sub(p,bc))-S.body.R-gA+S.yBot,Mship=rollTilt(camW,modelQ(S.q,sub(p,camW),mul(S.cm,-1)));   /* (rollTilt: lying on the erector in a Steppe rollout, Q193) */
    if(DF&&!rehearsal){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);   // (Q242) the model's shadow on the drawing, along the lamp
      gl.uniform1f(m.uShadow,.5);gl.uniformMatrix4fv(m.uM,false,deskShadowM(DF,camW,Mship));gl.bindVertexArray(shipMesh.vao);gl.drawArrays(gl.TRIANGLES,0,shipMesh.n);
      gl.uniform1f(m.uShadow,0);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LESS)}
    else if(!rehearsal&&hb<150&&dot(up,SUN)>0.05&&lit(p)){const gn=S.body.ground?groundNormal(S.body,toPF(S.body,sub(p,bc),simT)):up;   // the shadow lies on the ground's own plane (slopes)
      const P0=sub(madd(bc,up,S.body.R+gA+0.04),camW),L=SUN,ln=dot(L,gn),d0=dot(P0,gn)/ln;
      const Pr=[1-L[0]*gn[0]/ln,-L[1]*gn[0]/ln,-L[2]*gn[0]/ln,0, -L[0]*gn[1]/ln,1-L[1]*gn[1]/ln,-L[2]*gn[1]/ln,0, -L[0]*gn[2]/ln,-L[1]*gn[2]/ln,1-L[2]*gn[2]/ln,0, L[0]*d0,L[1]*d0,L[2]*d0,1];
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
      gl.uniform1f(m.uShadow,.55*(1-hb/150));gl.uniformMatrix4fv(m.uM,false,mmul(Pr,Mship));gl.bindVertexArray(shipMesh.vao);gl.drawArrays(gl.TRIANGLES,0,shipMesh.n);
      gl.uniform1f(m.uShadow,0);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LESS)}
    if(SH){gl.uniformMatrix4fv(m.uShM,false,SH.m);gl.uniform4fv(m.uShB,SH.b)}
    setMarks(m,S.parts);gl.uniform1f(m.uSeam,1);drawMesh(shipMesh,Mship,p);
    for(const a of S.att||[]){const am=satMesh(a.e);setMarks(m,am.parts);drawMesh(am.mesh,modelQ(qmul(S.q,a.q),sub(add(p,qrot(S.q,sub(a.p,S.cm))),camW),mul(a.e.cm,-1)),p)}   // docked bodies
    gl.uniform1f(m.uSeam,0);if(SH)gl.uniform4f(m.uShB,0,0,0,0);
    if(S.chute&&S.chuteA>0)shipCanopy(S,p,camW,drawMesh)}
  profMark('others');
  // the other vessels in this flight (and whatever they have docked)
  if(near&&mode==='flight')for(const v of FLEET){if(!v.alive)continue;const p=add(bodyPos(v.body,simT),v.r);if(len(sub(p,camW))>1e5)continue;
    setMarks(m,v.parts);gl.uniform1f(m.uSeam,1);drawMesh(fleetMesh(v),modelQ(v.q,sub(p,camW),mul(v.cm,-1)),p);
    for(const a of v.att||[]){const am=satMesh(a.e);setMarks(m,am.parts);drawMesh(am.mesh,modelQ(qmul(v.q,a.q),sub(add(p,qrot(v.q,sub(a.p,v.cm))),camW),mul(a.e.cm,-1)),p)}
    gl.uniform1f(m.uSeam,0);setMarks(m,[])}
  if(mode==='flight'||mode==='editor')for(const v of[S,...(mode==='flight'?FLEET:[])]){if(!v||!v.alive)continue;const vp=add(bodyPos(v.body,simT),v.r);if(len(sub(vp,camW))>2e3)continue;
    for(const arm of v.parts){if(!arm.on||arm.d.kind!=='arm')continue;const B=armBase(arm),W=x=>sub(add(vp,qrot(v.q,sub(x,v.cm))),camW),a=armHeld(v,arm);
      const sh=W(B.P),L=ARM_R/2,nw=qrot(v.q,B.n),yw=qrot(v.q,[0,1,0]);let el,end,u;
      if(a){const tgt=W(armGrip(a)),d=Math.min(Math.max(len(sub(tgt,sh)),0.05),2*L-1e-3),bend0=sub(nw,mul(norm(sub(tgt,sh)),dot(nw,norm(sub(tgt,sh)))));u=norm(sub(tgt,sh));
        const bend=len(bend0)>1e-6?norm(bend0):norm(cross(u,[0,1,0]));el=add(add(sh,mul(u,d/2)),mul(bend,Math.sqrt(Math.max(0,L*L-d*d/4))));end=add(sh,mul(u,d))}
      else{el=add(add(sh,mul(yw,-L*0.97)),mul(nw,0.18));end=add(add(sh,mul(nw,0.36)),mul(yw,-0.25));u=norm(sub(end,el))}   // free: folded along the hull
      const buf=[],{coat,edge,accent,metal}=VEHICLE_ART.palette(partSchool(arm));
      // Align the bearing drums with the elbow plane even as the camera orbits.
      const axis=cross(sub(el,sh),sub(end,el)),ax=len(axis)>.00001?norm(axis):norm(cross(nw,yw));
      const jt=(P,r)=>{
        tube(buf,madd(P,ax,-.12),madd(P,ax,.12),r,edge,12,true);
        for(const s of [-1,1]){
          tube(buf,madd(P,ax,.12*s),madd(P,ax,.14*s),r*.83,metal,12,true);
          tube(buf,madd(P,ax,.14*s),madd(P,ax,.146*s),r*.52,accent,10,true);
        }
      };
      const bm=(A,B,r)=>{
        const d=sub(B,A);
        tube(buf,A,B,r,coat,10,true);
        for(const f of [.12,.88])tube(buf,madd(A,d,f-.025),madd(A,d,f+.025),r*1.12,edge,10,true);
        tube(buf,madd(A,d,.16),madd(A,d,.18),r*1.02,accent,10,true);
      };
      bm(sh,el,.085);bm(el,end,.075);jt(sh,.13);jt(el,.11);
      tube(buf,end,madd(end,u,.32),.12,metal,12,true);
      tube(buf,madd(end,u,.32),madd(end,u,.36),.13,edge,12,true);
      const side=norm(cross(u,ax));
      for(let j=0;j<3;j++){
        const t=j*2*Math.PI/3,dir=madd(mul(ax,Math.cos(t)),side,Math.sin(t));
        const jaw=madd(end,dir,.122);
        tube(buf,madd(jaw,u,.18),madd(jaw,u,.35),.024,accent,6,true);
      }
      const mm=makeMesh(buf);drawMesh(mm,mat4([1,0,0],[0,1,0],[0,0,1],[0,0,0]),vp);mm.free()}}
  if(mode==='editor'&&HOOK.edDraw)HOOK.edDraw(drawMesh,m,modelQ(S.q,sub(shipWorld(),camW),mul(S.cm,-1)),shipWorld());
  gl.uniform1f(m.uSeam,1);for(const d of debris){const p=add(bodyPos(d.body,simT),d.r);if(len(sub(p,camW))<1e5)setMarks(m,d.parts),drawMesh(d.mesh,modelQ(d.q,sub(p,camW),mul(d.cm,-1)),p)}
  for(const d of debris)if(d.chA>0&&!d.float)debrisCanopies(d,camW,drawMesh);   // (Q335) a falling stage under its chutes
  gl.uniform1f(m.uSeam,0);setMarks(m,[]);
  // satellites left in orbit by earlier flights, on the map's Kepler rails (the one this flight just registered is still S)
  if(mode==='flight'||mode==='drive')for(const q of landedUp()){const b=landedBody(q);if(!b||!q.shape||S.rec&&S.rec.satId===q.id)continue;const lp=add(bodyPos(b,simT),fromPF(b,q.pf,simT));if(len(sub(lp,camW))>1e5)continue;
    const lq=qmul(qBody(b,simT),q.ql),lc=satCM(q),lm=satMesh(q);setMarks(m,lm.parts);gl.uniform1f(m.uSeam,1);drawMesh(lm.mesh,modelQ(lq,sub(lp,camW),mul(lc,-1)),lp);
    for(const a of q.attached||[]){const am=satMesh(a.e);setMarks(m,am.parts);drawMesh(am.mesh,modelQ(qmul(lq,a.q),sub(add(lp,qrot(lq,sub(a.p,lc))),camW),mul(a.e.cm,-1)),lp)}
    gl.uniform1f(m.uSeam,0);setMarks(m,[])}   // landed objects, in their body's frame
  if(mode==='flight')for(const q of[...satsUp(),...moonSats()]){if(!q.shape||S.rec&&S.rec.satId===q.id)continue;const[r0,v]=satAt(q,tNow()),r=add(bodyPos(orbBody(q),simT),r0);if(len(sub(r,camW))>1e5)continue;   // r: absolute
    const sq=satSpin(q,tNow(),r0,v).q,cc=satCM(q),sm=satMesh(q);setMarks(m,sm.parts);gl.uniform1f(m.uSeam,1);drawMesh(sm.mesh,modelQ(sq,sub(r,camW),mul(cc,-1)),r);
    for(const a of q.attached||[]){const am=satMesh(a.e);setMarks(m,am.parts);drawMesh(am.mesh,modelQ(qmul(sq,a.q),sub(add(r,qrot(sq,sub(a.p,cc))),camW),mul(a.e.cm,-1)),r)}
    gl.uniform1f(m.uSeam,0);setMarks(m,[])}
  profMark('smoke');if(near)drawSmoke(VP,camW,R,U);
  finTipTick();debrisHeat();
  if(near&&(mode==='drive'||mode==='flight'))drawRoverScene(drawMesh,camW);
  profMark('vapor');if(near&&mode==='flight')drawVapor(VP,camW);
  // ---- map: orbit lines + labels
  const labels=[];
  if(view==='map'&&mode==='flight')drawMap(VP,camW,labels);
  profMark('glow');
  // ---- additive glow: plumes, fireballs
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.useProgram(PMESH.p);
  gl.depthFunc(gl.LEQUAL);   // same geometry again at the same depth
  for(const[mesh,M,k]of nightCities){gl.uniformMatrix4fv(m.uM,false,M);gl.uniform1f(m.uGlow,.22*k);gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.n)}   // lit windows, roughly
  if(!DF)drawPadGlow(m,camW);   // the pad's floodlights
  gl.depthFunc(gl.LESS);
  profMark('plume pool');if(near)drawPlumePool(VP);profMark('plumes');
  const PE=near&&S.alive&&mode==='flight'?plumeEngines():[];HAZE.n=0;
  if(PE.length){const p=shipWorld(),pa=pressure(S.body,len(S.r)-S.body.R),pu=PPLUME.u;gl.useProgram(PPLUME.p);
    gl.uniformMatrix4fv(pu.uVP,false,VP);gl.uniform1f(pu.uFc,FC);gl.uniform1f(pu.uT,fxNow()/1000%1000);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.CULL_FACE);gl.bindVertexArray(PLUME.vao);
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(pu.uN,7);gl.activeTexture(gl.TEXTURE0);
    const GF=groundFrame(camW),hits=[],PSUN=lightEnv(p).sun.map(x=>x*lit(p));
    for(const[e,on]of PE){const sp=spoolOf(e,on);
      const f=pfxOf(e.d),P=PROPS[f.prop]||PROPS.kerolox,ig=ignOf(e,P),thr=sp.tg>0?Math.max(sp.k,.6*ig[3]*(.25+.75*sstep(0,.08,pa))):sp.k,[n,tn,L,R]=plumeShape(e.d,thr,pa);if(thr<.01&&simT-sp.ig>.5)continue;
      const pf=plumeFrame(e),qt=pf.qt,sh=[pf.ex[0]-S.cm[0],pf.ex[1]-S.cm[1]+0.02,pf.ex[2]-S.cm[2]],Q=qt?qmul(S.q,qt):S.q,
        o=add(sub(p,camW),qrot(S.q,sh)),cl=qrot(qconj(Q),mul(o,-1)),inside=cl[1]<.01&&cl[1]>-L-.01&&Math.hypot(cl[0],cl[2])<R*1.01+.05;
      gl.uniformMatrix4fv(pu.uM,false,qt?modelQ(Q,sub(p,camW),qrot(qconj(qt),sh)):modelQ(S.q,sub(p,camW),sh));
      {const qi=qconj(Q),n=qrot(qi,GF.Y);gl.uniform4f(pu.uGp,n[0],n[1],n[2],dot(qrot(qi,sub(GF.O,o)),n));   // the ground plane, plume-local
        const dW=qrot(Q,[0,-1,0]),dn=dot(dW,GF.Y);if(dn<-.2){const sg=dot(sub(GF.O,o),GF.Y)/dn,w=thr*sstep(L*1.15,L*.35,sg);
          if(sg>0&&(w>.01||!S.body.atm))hits.push({P:add(o,mul(dW,sg)),w,re:e.d.exit,P2:P,ig,sg,thr})}}
      gl.uniform3f(pu.uB,R,L,e.d.exit);gl.uniform3fv(pu.uCam,cl);gl.uniform1f(pu.uIn,inside?1:0);gl.cullFace(inside?gl.BACK:gl.FRONT);
      gl.uniform3fv(pu.uCo,P.co);gl.uniform3fv(pu.uDi,P.di);gl.uniform3fv(pu.uMa,P.ma);gl.uniform3fv(pu.uVa,P.va);gl.uniform3fv(pu.uSo,P.so);gl.uniform4fv(pu.uK,P.K);
      gl.uniform4f(pu.uIg,ig[0],ig[1],ig[2],ig[3]);
      gl.uniform3fv(pu.uSunL,qrot(qconj(Q),SUN));gl.uniform3fv(pu.uSunC,PSUN);   // (Q319) sunlight on the exhaust, plume-local
      gl.uniform4f(pu.uS,n,tn,sstep(.02,.25,pa)*sstep(8,2,n),pa);const tt=simT*7+e.i*1.7;gl.uniform1f(pu.uI,plumeGain(thr)*(.94+.03*Math.sin(tt*9.1)+.03*Math.sin(tt*23.7)));gl.uniform1f(pu.uOp,P.op);gl.uniform1f(pu.uPf,P.pf||0);gl.uniform1f(pu.uLn,P.len||1);gl.uniform1f(pu.uLm,P.lum||1);gl.uniform2f(pu.uSc,P.sc??1,P.hot||0);gl.drawArrays(gl.TRIANGLES,0,PLUME.n);
      if(S.body.atm)hazeAdd(VP,o,qrot(Q,[0,-1,0]),L,e.d.exit,R,thr*Math.min(1,pa*3),W/H,tanY)}   // (Q319) heat haze in air
    if(hits.length&&IMPACT_FX){if(S.body.atm)drawImpact(GF,hits,VP);else if(S.body!==SELENE||!SEL_DUST_FX)drawDust(GF,hits,VP)}
    gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(PMESH.p)}
  // fin-tip vapor after the plumes: the trails don't write depth, so drawn before they'd vanish behind the exhaust even
  // where they're in front of it (they run beside it, a fin span out)
  profMark('fins, plasma');if(near){drawFinTips(VP,camW,R,U);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false)}
  // re-entry plasma: the PLASMA volume (shock layer, wake streaks), its heat level from the stagnation heat flux faded in
  // by airspeed (plasmaHeat, PLAYTEST #17); on
  // the ship and on spent stages falling back (debrisHeat)
  if(PLASMA_FX&&near){const qS=S.alive?plasmaHeat(S.body,S.r,S.v,S.qHeat):0;if(qS>1.5e4)drawPlasma(VP,camW,S,shipWorld(),qS,false);
    for(const d of debris){const g=DEBH.get(d),qd=g?plasmaHeat(d.body,d.r,d.v,g.q):0;if(qd>1.5e4){const p=add(bodyPos(d.body,simT),d.r);if(len(sub(p,camW))<2e4)drawPlasma(VP,camW,g.geo,p,qd,true)}}}
  if(near&&mode==='flight')fragDraw(VP,camW,lit);   // (Q302) an incoming fragment's glint, and its strike
  // (Q634) RCS: a cold-gas jet at each nozzle that fired in the last RCS_JET.T seconds (so a single 20 ms pulse is seen),
  // lit by the sun where the craft is (lit(p): nothing in a body's shadow but the fill)
  if(near&&S.alive&&S.rcsJ){const J=S.rcsJ,p=shipWorld(),u=PJET.u;let on=false;for(const j of S.rcsShots||[])rcsSeen[j]=simT;
    for(const j in rcsSeen){const z=J.N[j],jt=z&&rcsJet(z.F,simT-rcsSeen[j]);if(!jt)continue;
      if(!on){on=true;gl.useProgram(PJET.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);gl.uniform3fv(u.uCol,rcsJetCol(lightEnv(p),lit(p)));
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.CULL_FACE);gl.bindVertexArray(VBOX.vao)}
      const Y=qrot(S.q,mul(z.d,-1)),X=norm(cross(Y,Math.abs(Y[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,Y),O=madd(sub(add(p,qrot(S.q,sub(z.at,S.cm))),camW),Y,RCS_JET.off),
        Rm=3*(RCS_JET.r0+.75*jt.L*RCS_JET.tan),lo=[-Rm,0,-Rm],hi=[Rm,jt.L,Rm],cl=[-dot(O,X),-dot(O,Y),-dot(O,Z)],
        inside=cl[0]>lo[0]&&cl[0]<hi[0]&&cl[1]>lo[1]&&cl[1]<hi[1]&&cl[2]>lo[2]&&cl[2]<hi[2];
      gl.uniformMatrix4fv(u.uM,false,mat4(X,Y,Z,O));gl.uniform3fv(u.uLo,lo);gl.uniform3fv(u.uHi,hi);gl.uniform3fv(u.uCam,cl);gl.uniform3f(u.uSunL,dot(SUN,X),dot(SUN,Y),dot(SUN,Z));
      gl.uniform4f(u.uJ,jt.L,jt.a,jt.gone,RCS_JET.op);gl.cullFace(inside?gl.FRONT:gl.BACK);gl.drawArrays(gl.TRIANGLES,0,VBOX.n)}
    if(on){gl.cullFace(gl.BACK);gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(PMESH.p)}}
  selDust=near&&mode==='flight'&&SEL_DUST_FX&&IMPACT_FX?selDustStep(S,selDust):null;
  drawSelDust(selDust,VP,camW,R,U,lit);
  const nowMs=fxNow();   // the effects clock (Q393: stops with the pause); reference views pin it (HOOK.fxT, Q312)
  profMark('booms');if(near&&mode==='flight'&&(splashes.length||booms.length))drawBursts(VP,camW,R,U,nowMs);
  if(booms.length){const u=PBOOM.u,E=lightEnv(camW);gl.useProgram(PBOOM.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
    gl.uniform3fv(u.uLight,E.sun.map(x=>x*.45));gl.uniform3fv(u.uAmb,E.sky.map((x,i)=>x+E.gnd[i]));
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(u.uN,7);gl.activeTexture(gl.TEXTURE0);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.CULL_FACE);gl.bindVertexArray(VBOX.vao);
    for(let i=booms.length-1;i>=0;i--){const bm=booms[i],a=(nowMs-bm.t0)/1000,life=bm.air>.05?14:3;if(a>life){if(S.alive||a>60)booms.splice(i,1);continue}
      const ps=fromPF(bm.b,bm.pf,simT),p=add(bodyPos(bm.b,simT),ps),Y=norm(ps),X=norm(cross(Y,Math.abs(Y[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,Y),
        R=bm.size*(2+12*Math.sqrt(Math.min(a,1.2)))*(1.4-.4*bm.air)+bm.size*2.5*bm.air*Math.max(0,a-1.2),rise=bm.air*bm.size*3.5*Math.pow(a,1.2),
        lo=[-1.6*R,rise-1.6*R,-1.6*R],hi=[1.6*R,rise+1.6*R,1.6*R],O=sub(p,camW),cl=[-dot(O,X),-dot(O,Y),-dot(O,Z)];
      gl.uniformMatrix4fv(u.uM,false,mat4(X,Y,Z,O));gl.uniform3fv(u.uLo,lo);gl.uniform3fv(u.uHi,hi);gl.uniform3fv(u.uCam,cl);
      gl.uniform3f(u.uSunL,dot(SUN,X),dot(SUN,Y),dot(SUN,Z));gl.uniform1f(u.uA,a);gl.uniform1f(u.uR,R);gl.uniform1f(u.uRise,rise);gl.uniform1f(u.uAir,bm.air);gl.uniform1f(u.uSeed,bm.seed);gl.uniform1f(u.uGround,bm.ground);
      gl.cullFace(gl.FRONT);gl.drawArrays(gl.TRIANGLES,0,VBOX.n)}
    gl.cullFace(gl.BACK);gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(PMESH.p)}
  gl.disable(gl.BLEND);gl.depthMask(true);
  profMark('bloom');bloomEnd();profMark(null);
  // ---- 2D overlay
  OV_K=ov.width/W;octx.setTransform(OV_K,0,0,ov.height/H,0,0);octx.clearRect(0,0,W,H);mapUI.node=null;mapUI.handles=[];mapUI.pick=[];mapUI.sats=[];mapUI.qnodes=[];mapUI.recLeg=null;
  if(mode==='flight'&&view!=='map'){const gr=gaugeRect();if(gr)drawGauges(gr.x,gr.y,gr.s)}
  if(view==='map'&&mode==='flight'){
    for(const q of mapUI.pickW||[]){const p=project(q.p);if(p)mapUI.pick.push({x:p[0],y:p[1],t:q.t})}
    octx.font=`${12*ovPx()}px ui-monospace,Consolas,monospace`;octx.textAlign='center';
    const era=mapEra();if((era===1)!==document.body.classList.contains('paper'))document.body.classList.toggle('paper',era===1);   // the notebook's paper: the HUD switches to ink (flow, evergreen)
    if(era){drawEraMap(era,camW,project,tanY);octx.font=ERA_FONT[era](ovPx());for(const L of labels){L.c=eraInk(era,L.c);if(L.c2)L.c2=eraInk(era,L.c2)}}
    const texts=[],k=ovPx();   // (flow, PLAYTEST #31) label texts are placed after the marks, most useful first, and one that would overlap a placed one is skipped
    for(const L of labels){const s=project(L.p);if(!s)continue;octx.fillStyle=L.c;if(L.mark==='sat')mapUI.sats.push({x:s[0],y:s[1],id:L.id});
      if(L.mark==='ship'){octx.beginPath();octx.moveTo(s[0],s[1]-7*k);octx.lineTo(s[0]+6*k,s[1]);octx.lineTo(s[0],s[1]+7*k);octx.lineTo(s[0]-6*k,s[1]);octx.closePath();octx.fill()}
      else if(L.mark==='qnode'){mapUI.qnodes.push({x:s[0],y:s[1],k:L.k});octx.strokeStyle=L.c;octx.lineWidth=2*k;octx.beginPath();octx.arc(s[0],s[1],5.5*k,0,7);octx.stroke();octx.beginPath();octx.arc(s[0],s[1],2*k,0,7);octx.fill()}   // (flow, Q157) a queued node
      else if(L.mark==='node'){const HC=['#d8f05a','#e07cff','#5fd0ff'];mapUI.node=L.k?null:s;mapUI.handles=[];
        for(const[d,axis,sign]of L.axes){const q=project(add(L.p,mul(d,cam.mDist*0.06)));let ux=q?q[0]-s[0]:0,uy=q?q[1]-s[1]:0,ul=Math.hypot(ux,uy);
          if(ul<1e-3){ux=sign;uy=0;ul=1}ux/=ul;uy/=ul;const hx=s[0]+ux*40*k,hy=s[1]+uy*40*k;mapUI.handles.push({x:hx,y:hy,ux,uy,axis,sign});
          let dx=hx,dy=hy;if(hDrag&&hDrag.h.axis===axis&&hDrag.h.sign===sign){const off=(hDrag.cur[0]-hDrag.h.x)*ux+(hDrag.cur[1]-hDrag.h.y)*uy;dx=hDrag.h.x+ux*off;dy=hDrag.h.y+uy*off}
          octx.strokeStyle=HC[axis];octx.lineWidth=1.5*k;octx.beginPath();octx.moveTo(s[0],s[1]);octx.lineTo(dx,dy);octx.stroke();
          octx.fillStyle=HC[axis];octx.beginPath();octx.arc(dx,dy,(sign>0?6:4.5)*k,0,7);sign>0?octx.fill():(octx.lineWidth=2*k,octx.stroke())}
        octx.fillStyle=L.c;octx.strokeStyle='#fff';octx.lineWidth=1.5*k;octx.beginPath();octx.arc(s[0],s[1],7*k,0,7);octx.fill();octx.stroke()}
      else if(L.mark==='city'){octx.beginPath();octx.arc(s[0],s[1],2.2*k,0,7);octx.fill()}
      else if(L.mark==='gs'){octx.strokeStyle=L.c;octx.lineWidth=1.5*k;octx.strokeRect(s[0]-3.5*k,s[1]-3.5*k,7*k,7*k)}
      else if(L.mark==='sat'){octx.beginPath();octx.moveTo(s[0],s[1]-4*k);octx.lineTo(s[0]+4*k,s[1]);octx.lineTo(s[0],s[1]+4*k);octx.lineTo(s[0]-4*k,s[1]);octx.closePath();octx.fill()}
      else if(L.mark==='rnode'){octx.strokeStyle=L.c;octx.lineWidth=2*k;octx.beginPath();octx.moveTo(s[0],s[1]-6*k);octx.lineTo(s[0]+5*k,s[1]+4*k);octx.lineTo(s[0]-5*k,s[1]+4*k);octx.closePath();octx.stroke()}   // (Q628) a relative node: a triangle
      else if(L.mark==='ca'){octx.strokeStyle=L.c;octx.lineWidth=2*k;octx.beginPath();octx.arc(s[0],s[1],5*k,0,7);octx.stroke()}
      else if(L.mark==='impact'){octx.strokeStyle=L.c;octx.lineWidth=2.5*k;octx.beginPath();octx.moveTo(s[0]-6*k,s[1]-6*k);octx.lineTo(s[0]+6*k,s[1]+6*k);octx.moveTo(s[0]+6*k,s[1]-6*k);octx.lineTo(s[0]-6*k,s[1]+6*k);octx.stroke()}
      else if(L.mark==='planet'){const r=L.px*k;octx.beginPath();octx.arc(s[0],s[1],r,0,7);octx.fill();
        if(L.sun){octx.strokeStyle=L.c;octx.lineWidth=1.5*k;octx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;octx.moveTo(s[0]+Math.cos(a)*r*1.5,s[1]+Math.sin(a)*r*1.5);octx.lineTo(s[0]+Math.cos(a)*r*2.2,s[1]+Math.sin(a)*r*2.2)}octx.stroke()}}
      else if(L.mark==='txt'){}
      else if(L.mark==='ghost'){const e=project(L.edge);if(e){octx.strokeStyle=L.c;octx.lineWidth=k;octx.setLineDash([4*k,4*k]);octx.beginPath();octx.arc(s[0],s[1],Math.hypot(e[0]-s[0],e[1]-s[1]),0,7);octx.stroke();octx.setLineDash([])}}
      else{octx.beginPath();octx.arc(s[0],s[1],3*k,0,7);octx.fill()}
      if(L.t)texts.push({t:L.t,x:s[0],y:s[1]-(L.mark==='planet'?(L.px*1.6+8)*k:L.mark==='body'?bodyRadPx(L.R,len(sub(L.p,camW)),H,tanY)+8*k:10*k),c:L.c,o:{node:0,qnode:0,planet:5,city:4,gs:3,sat:3,ship:2}[L.mark]??1})
      if(L.t2)texts.push({t:L.t2,x:s[0],y:s[1]+22*k,c:L.c2||L.c,o:0,plate:1})}   // (Q488) a second line under the mark: the landing verdict
    mergePlanetTexts(texts,t=>octx.measureText(t).width+4*k,13*k);
    // (flow, Q536) the Recovery legend's box is taken first, so labels keep off it (and the powers' names keep off the marks'
    // own labels, MAP_PUT); the landing verdict (plate) is never skipped: it takes the first free spot (under the X, lower,
    // above its title; slid aside) and sits on a plate
    {const put=[],h=13*k,hit=r=>put.some(q=>q[0]<r[2]&&r[0]<q[2]&&q[1]<r[3]&&r[1]<q[3]);texts.sort((a,b)=>a.o-b.o);
      MAP_PUT=[];if(recLegOn(era)){const g=recLegRect();put.push([g.x0,g.y0,g.x1,g.y1])}
      for(const T of texts){const w=octx.measureText(T.t).width+4*k,box=(x,y)=>[x-w/2,y-h+3*k,x+w/2,y+3*k];let r=box(T.x,T.y);
        if(T.plate){const fit=x=>Math.max(w/2+2,Math.min(W-w/2-2,x)),C=[[T.x,T.y],[T.x,T.y+h*1.2],[T.x,T.y-h*3.7],[T.x,T.y+h*2.4]],P=[];
          for(const[x,y]of C)P.push([fit(x),y],[fit(x-w/2-8*k),y],[fit(x+w/2+8*k),y]);const f=P.find(([x,y])=>!hit(box(x,y)))||P[0];T.x=f[0];T.y=f[1];r=box(T.x,T.y);
          octx.fillStyle=era===1?'rgba(246,240,222,.85)':'rgba(8,12,18,.62)';octx.fillRect(r[0]-2*k,r[1]-1*k,r[2]-r[0]+4*k,r[3]-r[1]+2*k)}
        else if(hit(r))continue;put.push(r);if(T.o<=1)MAP_PUT.push(r);octx.fillStyle=T.c;octx.fillText(T.t,T.x,T.y)}}
    if(atlasMode||mapShow('recovery'))atlasOverlay(era,camW,project,R,U,Fw,tanX,tanY)}
  const building=screenNow()==='assembly';   // (flow) the builder's markers only on the Assembly: not behind the Program, Debrief or title (R28)
  if(building&&S.ana&&!BLD.st.orbitTest){const pw=shipWorld(),mk=(y,c,t,dx,true3)=>{const s=project(add(pw,qrot(S.q,true3?[0,y-S.cm[1],0]:[-S.cm[0],y-S.cm[1],-S.cm[2]])));if(!s)return;   // true3: at the real centre of mass, off the axis if it is (vehicle, Q337)
      const k=ovPx(),x=s[0]+dx*k*3.2;
      octx.lineWidth=2*k;octx.strokeStyle=c;octx.beginPath();octx.moveTo(s[0],s[1]);octx.lineTo(x,s[1]);octx.stroke();
      octx.fillStyle='#000';octx.beginPath();octx.arc(s[0],s[1],8*k,0,7);octx.fill();octx.strokeStyle=c;octx.lineWidth=3*k;octx.beginPath();octx.arc(s[0],s[1],6*k,0,7);octx.stroke();
      octx.fillStyle=c;octx.beginPath();octx.arc(s[0],s[1],2.2*k,0,7);octx.fill();
      octx.font=`bold ${13*k}px ui-monospace,Consolas,monospace`;octx.textAlign=dx>0?'left':'right';octx.lineWidth=4*k;octx.strokeStyle='rgba(0,0,0,.8)';
      octx.strokeText(t,x+dx*k*.3,s[1]+4*k);octx.fillText(t,x+dx*k*.3,s[1]+4*k)};
    mk(S.ana.ful.ycm,'#ffd84a','CoM',12,true);if(isFinite(S.ana.ful.ycp))mk(S.ana.ful.ycp,'#5fd0ff','CoP',-12)}
  if(building&&HOOK.edOverlay)HOOK.edOverlay(octx);
  if(mode==='flight'&&view!=='map'&&S.alive&&impact&&toolOK('impact')){const ip=add(bodyPos(impact.b,simT),fromPF(impact.b,impact.pf,simT)),q=project(ip);
    if(q){const k=ovPx(),d=len(sub(ip,shipWorld()));octx.strokeStyle='#ff6b5a';octx.fillStyle='#ff6b5a';octx.lineWidth=2.5*k;
      octx.beginPath();octx.moveTo(q[0]-8*k,q[1]-8*k);octx.lineTo(q[0]+8*k,q[1]+8*k);octx.moveTo(q[0]+8*k,q[1]-8*k);octx.lineTo(q[0]-8*k,q[1]+8*k);octx.stroke();
      octx.font=`${12*k}px ui-monospace,Consolas,monospace`;octx.textAlign='center';octx.fillText(`impact · ${fmtD(d)}`,q[0],q[1]-12*k)}}
  if(mode==='flight'&&view!=='map'){const k=ovPx(),me=shipWorld();
    for(const q of[...satsUp(),...moonSats()]){if(S.rec&&S.rec.satId===q.id)continue;const p=add(bodyPos(orbBody(q),simT),satAt(q,tNow())[0]),d=len(sub(p,me)),s=project(p),tg=q.id===S.target;if(!s||d>2e5&&!tg)continue;
      octx.fillStyle=tg?'#ffb347':q.cam?'#9fe8ff':'#aab4c0';octx.beginPath();octx.moveTo(s[0],s[1]-5*k);octx.lineTo(s[0]+5*k,s[1]);octx.lineTo(s[0],s[1]+5*k);octx.lineTo(s[0]-5*k,s[1]);octx.closePath();
      if(d<300)continue;octx.fill();octx.font=`${12*k}px ui-monospace,Consolas,monospace`;octx.textAlign='center';octx.fillText(`${q.name} · ${fmtD(d)}`,s[0],s[1]-10*k)}}
  if(mode==='flight'&&view!=='map'){const T=tgtOf(S);if(T&&T.landed){const k=ovPx(),q=project(add(bodyPos(S.body,simT),T.r));
    if(q){octx.fillStyle='#ffb347';octx.beginPath();octx.moveTo(q[0],q[1]-6*k);octx.lineTo(q[0]+6*k,q[1]);octx.lineTo(q[0],q[1]+6*k);octx.lineTo(q[0]-6*k,q[1]);octx.closePath();octx.fill();
      octx.font=`${12*k}px ui-monospace,Consolas,monospace`;octx.textAlign='center';octx.fillText(`${T.q.name} · ${fmtD(len(T.dr))}`,q[0],q[1]-10*k)}}}
  if(mode==='drive')rvLabels(octx,project);
  if(mode==='flight'&&view!=='map'&&FLEET.length){const k=ovPx(),me=shipWorld();octx.font=`${12*k}px ui-monospace,Consolas,monospace`;octx.textAlign='center';
    for(const v of FLEET){if(!v.alive)continue;const p=add(bodyPos(v.body,simT),v.r),q=project(p),d=len(sub(p,me));if(!q)continue;
      octx.fillStyle='#c9e86a';octx.beginPath();octx.arc(q[0],q[1],4*k,0,7);octx.fill();if(d>30)octx.fillText(`${v.name} · ${fmtD(d)}`,q[0],q[1]-10*k)}}
  if(view!=='map'&&document.body.classList.contains('paper'))document.body.classList.remove('paper');
  {const mv=mode==='flight'&&view==='map';if(mv!==document.body.classList.contains('mapv')){document.body.classList.toggle('mapv',mv);if(mv)renderMapFocus();hudLayout()}}   // (flow, slice 4c) the map trims the navball to a heading line
  if(mode==='flight'&&S.alive)drawNavball();
  gpuTimerEnd()}
// (flow, Q192; v1.99's open end) two planets close on the map's ring: their labels would overlap and the overlap rule would
// drop one (the dot stays), so they become one label with both names, `Hesper, Astraea`, over the first; three in a row
// merge the same way. Labels are {t,x,y,o}; planets are o 5, and the name is what comes before ' · '. w(t) is a text's
// width, h its height. Changes texts in place.
function mergePlanetTexts(texts,w,h){const P=texts.filter(T=>T.o===5&&T.t);for(const T of P)T.names=[T.t.split(' · ')[0]];
  const box=T=>{const a=w(T.t)/2;return[T.x-a,T.y-h,T.x+a,T.y]},hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
  for(let again=true;again;){again=false;
    for(const A of P)if(!A.gone)for(const B of P)if(B!==A&&!B.gone&&hit(box(A),box(B))){A.names.push(...B.names);B.gone=true;A.t=A.names.join(', ');A.x=(A.x+B.x)/2;again=true}}
  for(let i=texts.length-1;i>=0;i--)if(texts[i].gone)texts.splice(i,1)}
function nuToT(el,nu,t0){let dt=tPe(el,nu)-tPe(el,el.nu);if(el.e<1)dt=((dt%el.period)+el.period)%el.period;return t0+dt}
function patchRange(pt){const el=pt.el;
  if(pt.end){let n1=Math.atan2(dot(pt.end,el.Q),dot(pt.end,el.P));if(el.e<1)while(n1<=el.nu)n1+=6.2832;return[el.nu,n1]}
  if(el.e<1)return[0,6.2832];
  const rc=pt.b.parent?pt.b.soi:Math.max(...pt.b.children.map(c=>c.rMax))*2.5,c=(el.p/rc-1)/el.e,nm=c>=-1&&c<=1?Math.acos(c):Math.acos(-1/el.e)*.98;return[el.nu,Math.max(el.nu,nm)]}
// a perturbed (numeric) leg: its integrated path from now on, the closest pass to the body, and how it ends
function drawPath(pt,k,off,col,dash,tag,seg,labels,list){const P=pt.path,bR=pt.b.R,hc=`rgb(${col.slice(0,3).map(x=>x*255|0)})`;let pv=null,lo=null,cut=false;
  // (flow, Q260; PLAYTEST #60) with the impact predictor drawing the fall, the leg stops where it enters the air: one arc, one X
  // (climbing through the air, the arc is drawn; falling inside it, only the predictor's path is)
  const top=bR+(pt.b.atm||0),fallIn=k===0&&!dash&&pt.b.atm&&impact&&toolOK('impact')&&impact.b===pt.b;if(fallIn&&len(S.r)<top&&dot(S.r,S.v)<0)return;let up=false;
  for(let i=0;i<P.length;i++){const[r,t]=P[i];if(t<simT&&i<P.length-1&&P[i+1][1]<=simT)continue;const p=add(off,r),rl=len(r);
    if(i===pt.gap)pv=null;   // (space, Q487) the break between a moon orbit's first revolution and its last one before the end
    if(fallIn&&t>=simT&&rl<top&&up){cut=true;if(pv)seg(pv,p,col);break}if(rl>=top)up=true;
    if(pv&&(!dash||i%4<2))seg(pv,p,col);pv=p;
    if(t>=simT&&(!lo||rl<lo.rl))lo={rl,p}}
  if(lo&&pt.endKind!=='impact'&&!cut)labels.push({p:lo.p,t:'Pe '+fmtD(lo.rl-bR)+tag,c:hc});
  if(pt.endKind==='impact'&&!fallIn)labels.push({p:add(off,pt.end),t:`Impact in ${fmtT(pt.endT-simT)}${pt.gap&&pt.el.e<1?` · after ~${Math.round((pt.endT-simT)/pt.el.period)} orbits`:''}${pt.b.pert?' (perturbed)':''}`+tag,c:'#ff6b5a'});   // (Q260) the predictor's X says it
  if(pt.endKind==='enc'){const nx=list[k+1];labels.push({p:add(off,pt.end),t:`${nx.b.name} encounter in ${fmtT(pt.endT-simT)}${tag}`,c:'#ffb454'});
    labels.push({p:pt.off||nx.off,mark:'ghost',edge:add(nx.off,[soiAt(nx.b,pt.endT),0,0]),c:'rgba(255,180,84,.6)'})}
  if(pt.endKind==='esc')labels.push({p:add(off,pt.end),t:`${pt.b.name} escape in ${fmtT(pt.endT-simT)}`+tag,c:'#cc8cff'})}
function drawPatches(list,camW,out,labels,cols,dash,tag){
  const seg=(a,b,c)=>out.push(a[0]-camW[0],a[1]-camW[1],a[2]-camW[2],...c,b[0]-camW[0],b[1]-camW[1],b[2]-camW[2],...c);
  list.forEach((pt,k)=>{
    const el=pt.el,off=pt.b.parent?(pt.off||bodyPos(pt.b,simT)):[0,0,0],col=cols[k];if(el.hl<1e-3)return;
    if(pt.path){drawPath(pt,k,off,col,dash,tag,seg,labels,list);return}
    // (flow, Q260; PLAYTEST #60) falling into the air with the impact predictor on: the predictor draws the fall (drag and all),
    // so the conic stops at the top of the air and has no Impact label of its own: one arc, one X
    const top=pt.b.R+(pt.b.atm||0),fallIn=k===0&&!dash&&impact&&toolOK('impact')&&impact.b===pt.b&&el.pe<top&&!pt.end;
    if(fallIn&&len(S.r)<=top+1&&dot(S.r,S.v)<0)return;
    let[n0,n1]=patchRange(pt);if(fallIn){const c=(el.p/top-1)/el.e;if(c>=-1&&c<=1){n0=el.nu;n1=-Math.acos(c);while(n1<=n0)n1+=6.2832}}
    // (Q489) climbing inside the air to an apoapsis still in it: the predictor's line is the whole flight; no arc through the planet
    const N=fallIn&&el.e<1&&el.ap<top&&len(S.r)<=top+1?-1:Math.max(64,Math.min(720,Math.round(Math.abs(n1-n0)*90)));let pv=null;
    for(let i=0;i<=N;i++){const nu=n0+(n1-n0)*i/N,den=1+el.e*Math.cos(nu);if(den<=1e-6){pv=null;continue}const rr=el.p/den;
      const p=add(off,add(mul(el.P,rr*Math.cos(nu)),mul(el.Q,rr*Math.sin(nu))));if(pv&&(!dash||i%4<2))seg(pv,p,col);pv=p}
    const inArc=nu=>{if(!pt.end&&el.e<1&&!fallIn)return true;let a=nu;while(a<n0)a+=6.2832;return a<=n1};
    const bR=pt.b.R,hc=`rgb(${col.slice(0,3).map(x=>x*255|0)})`;
    if(inArc(0)&&el.e>1e-4&&!fallIn)labels.push({p:add(off,mul(el.P,el.pe)),t:(el.pe<bR?'Impact':'Pe '+fmtD(el.pe-bR))+tag,c:hc});
    if(el.e<1&&el.e>1e-4&&inArc(Math.PI))labels.push({p:add(off,mul(el.P,-el.ap)),t:'Ap '+fmtD(el.ap-bR)+tag,c:hc});
    if(pt.endKind==='enc'){const nx=list[k+1];labels.push({p:add(off,pt.end),t:`${nx.b.name} encounter in ${fmtT(pt.endT-simT)} · Pe ${nx.el.pe<nx.b.R?'impact':fmtD(nx.el.pe-nx.b.R)}${tag}`,c:'#ffb454'});
      labels.push({p:pt.off||nx.off,mark:'ghost',edge:add(nx.off,[soiAt(nx.b,pt.endT),0,0]),c:'rgba(255,180,84,.6)'})}
    if(pt.endKind==='esc')labels.push({p:add(off,pt.end),t:`${pt.b.name} escape`+tag,c:'#cc8cff'})})}
// A numeric (perturbed) prediction costs milliseconds, so it isn't redone every frame: it stands while the craft is where it
// said the craft would be (within a km or 0.1 % of the radius); while thrusting, it's redone at most four times a second.
function predStill(){const c=predCache,p0=c&&c.p[0];if(!p0||!p0.path||c.body!==S.body||S.landed)return false;
  const P=p0.path,thr=S.throttle>0&&activeEngines(S).length>0;if(thr)return performance.now()-c.wall<250;
  if(simT>(p0.tDrawn||p0.endT||p0.tEnd||-Infinity))return false;let i=1;while(i<P.length-1&&P[i][1]<simT)i++;   // (Q487) tDrawn: past the revolution it drew, a new one
  const[a,ta]=P[i-1],[b,tb]=P[i],f=tb>ta?clamp((simT-ta)/(tb-ta),0,1):0,q=add(a,mul(sub(b,a),f));
  return len(sub(q,S.r))<Math.max(1000,1e-3*len(S.r))*(1+len(sub(b,a))/2e4)}
// the map's link lines (space session, QUEUE Q173): from each satellite with a link home right now, green to the station
// that hears it (or toward Tellus, from a moon), cyan to the relay it goes through; none when out of contact. Kept for
// 5 s of program time, so a frame doesn't redo every link.
let mapLinkMemo={t:NaN,n:-1,v:[]};
function mapLinks(seg){const T=tNow(),n=(PROG.sats||[]).length;if(!(Math.abs(T-mapLinkMemo.t)<5)||n!==mapLinkMemo.n){const v=[];
    for(const q of[...satsUp(),...moonSats()]){if(q.junk)continue;const L=entryLink(q,T);if(!L.ok)continue;const P=add(bodyPos(orbBody(q),simT),satAt(q,T)[0]);
      if(L.viaId!=null){const p=(PROG.sats||[]).find(x=>x.id===L.viaId);if(p)v.push([P,add(bodyPos(orbBody(p),simT),satAt(p,T)[0]),[.4,.85,1,.55]]);continue}
      v.push([P,L.st?add(bodyPos(TELLUS,simT),rotY(mul(L.st.u,TELLUS.R),absTh(T))):add(bodyPos(TELLUS,simT),mul(norm(sub(P,bodyPos(TELLUS,simT))),TELLUS.R)),[.45,1,.55,.45]])}
    mapLinkMemo={t:T,n,v}}
  for(const[a,b,c]of mapLinkMemo.v)seg(a,b,c)}
let planImp={key:null,wall:-1e9,f:null,v:null};   // (Q488) where the node's plan lands, cached by planCache's key
function drawMap(VP,camW,labels){const nm=mapShow('names');   // (Q261) each pass below belongs to a layer: mapShow, app/map-layers.js
  if(!predCache||predCache.t!==simT&&!predStill())predCache={t:simT,p:predict(S),wall:performance.now(),body:S.body};
  const out=[],seg=(a,b,c)=>out.push(a[0]-camW[0],a[1]-camW[1],a[2]-camW[2],...c,b[0]-camW[0],b[1]-camW[1],b[2]-camW[2],...c);
  // the moons' orbits + SOI rings
  if(mapShow('moons'))for(const b of BODIES){if(!b.parent||!knownBody(b))continue;const pp=bodyPos(b.parent,simT),T=2*Math.PI/b.n;let prev=null;
    for(let i=0;i<=256;i++){const p=add(pp,bodyRel(b,simT+T*i/256)[0]);if(prev)seg(prev,p,[.5,.5,.55,.6]);prev=p}
    const bp=bodyPos(b,simT),so=soiAt(b,simT);prev=null;for(let i=0;i<=96;i++){const f=i/96*6.2832,p=add(bp,[so*Math.cos(f),0,so*Math.sin(f)]);if(prev)seg(prev,p,[.5,.5,.55,.25]);prev=p}}
  for(const fv of FLEET){if(!fv.alive||fv.body!==TELLUS||fv.landed)continue;const el=elements(fv.r,fv.v,TELLUS.mu);if(!(el.e<1))continue;let pv=null;   // the other vessels' orbits
    for(let i=0;i<=96;i++){const nu=i/96*6.2832,rr=el.p/(1+el.e*Math.cos(nu)),p=add(mul(el.P,rr*Math.cos(nu)),mul(el.Q,rr*Math.sin(nu)));if(pv)seg(pv,p,[.79,.91,.42,.5]);pv=p}}
  for(const q of[...satsUp(),...moonSats()]){if(q.id!==S.target&&!mapShow(q.junk?'debris':'sats'))continue;const B=orbBody(q),o=bodyPos(B,simT),[r,v]=satAt(q,tNow()),el=elements(r,v,B.mu);let pv=null;for(let i=0;i<=96;i++){const nu=i/96*6.2832,rr=el.p/(1+el.e*Math.cos(nu)),p=add(o,add(mul(el.P,rr*Math.cos(nu)),mul(el.Q,rr*Math.sin(nu))));if(pv)seg(pv,p,q.id===S.target?[1,.7,.3,.9]:q.cam?[.55,.9,1,.35]:[.6,.65,.7,.25]);pv=p}}
  if(mapShow('links'))mapLinks(seg);   // space Q173: each satellite's link home right now
  if(!S.landed)drawPatches(gateLegs(predCache.p,labels),camW,out,labels,{0:[.45,.85,1,1],1:[1,.6,.25,1],2:[.8,.55,1,1]},false,'');   // (Q527) landed: no path of its own (its ground's turning drew a line and "Impact in 1s")
  // where a click lands on the current leg: world points with their times (projected in the overlay pass)
  mapUI.pickW=[];const p0=predCache.p[0];
  if(p0&&p0.path&&!S.landed){const off=bodyPos(p0.b,simT);for(const[r,t]of p0.path)if(t>=simT)mapUI.pickW.push({p:add(off,r),t})}
  else if(p0&&p0.el.hl>1e-3&&!S.landed){const el=p0.el,off=bodyPos(p0.b,simT),[n0,n1]=patchRange(p0);
    for(let i=0;i<=360;i++){const nu=n0+(n1-n0)*i/360,den=1+el.e*Math.cos(nu);if(den<=1e-6)continue;const rr=el.p/den,t=nuToT(el,nu,simT);
      if(p0.endT&&t>p0.endT)continue;mapUI.pickW.push({p:add(off,add(mul(el.P,rr*Math.cos(nu)),mul(el.Q,rr*Math.sin(nu)))),t})}}
  // the planned trajectory after the node (after the last node of a chain: nodePlanEnd, vehicle Q33), dashed
  if(S.node){const I=nodeInfo(S),off=bodyPos(S.body,simT),key=JSON.stringify([S.body.name,I.t,I.rN.map(x=>Math.round(x/100)),add(I.vN,I.rem).map(x=>Math.round(x*100)),(S.nodeQ||[]).map(n=>[n.t,n.dv])]);
    if(!planCache||planCache.key!==key&&!(planCache.num&&performance.now()-planCache.wall<250)){const p=predictFrom(nodePlanEnd(S)||{b:S.body,r:I.rN,v:add(I.vN,I.rem),t:I.t});planCache={key,p,num:p.some(x=>x.path),wall:performance.now()}}
    const plan=planCache.p;
    drawPatches(gateLegs(plan,labels),camW,out,labels,{0:[1,1,1,.9],1:[1,.75,.4,.9],2:[.85,.7,1,.9]},true,' ▸plan');
    // (flow, Q488; PLAYTEST #123) a node that brings it down: where the plan lands, and its verdict (the X's, fallVerdict).
    // Flown from the node's state at most 5 times a second while the node is dragged
    if(planImp.key!==planCache.key&&performance.now()-planImp.wall>200){const f=predictImpact(S,0,nodePlanEnd(S)||{b:S.body,r:I.rN,v:add(I.vN,I.rem),t:I.t});planImp={key:planCache.key,wall:performance.now(),f,v:fallVerdict(f,S)}}
    if(planImp.f&&toolOK('impact')){const f=planImp.f;labels.push({p:add(bodyPos(f.b,simT),fromPF(f.b,f.pf,f.t)),mark:'impact',t:`▸plan lands in ${fmtT(f.t-simT)}`,c:'#ffffff',t2:planImp.v.text,c2:verdictInk(planImp.v)})}
    // (flow, Q157) every node of a chain: the one the node panel has selected (◀ node k of n ▶) gets the drag handles, the
    // others a marker with its Δv and time (a click on one selects it). Places from nodePlan; a node on another body's leg is
    // drawn by that body where it will be then, as the plan's legs are.
    const NP=nodePlan(S),sel=clamp(typeof ndSel==='number'?ndSel:0,0,Math.max(0,NP.length-1)),axes=f=>[[f.pro,0,1],[mul(f.pro,-1),0,-1],[f.nrm,1,1],[mul(f.nrm,-1),1,-1],[f.rad,2,1],[mul(f.rad,-1),2,-1]];
    if(!NP.length){labels.push({p:add(off,I.rN),mark:'node',k:0,axes:axes(nodeFrame(I.rN,I.vN)),c:'#5f9dff'})}
    NP.forEach((P,k)=>{const p=add(k===0||P.b===S.body?off:bodyPos(P.b,P.t),P.rN),t=NP.length>1?`node ${k+1} · ${(k===0?len(I.rem):len(P.n.dv)).toFixed(0)} m/s · in ${fmtT(P.t-simT)}`:'';
      labels.push(k===sel?{p,mark:'node',k,t,axes:axes(nodeFrame(P.rN,P.vN)),c:'#5f9dff'}:{p,mark:'qnode',k,t,c:'#8fb6ff'})})}
  // (Q628, PLAYTEST #176) the target's next passes, numbered 1 2 3 with separation, relative speed and time, on this orbit
  // and on the node's plan (▸plan); green when close and slow enough to call a rendezvous (passMeets); a line from where
  // we'll be to where it will be. And the relative nodes on this orbit: AN/DN, the planes' angle and the burn to match them
  {const ca=tgtCA();if(ca){const T0=progT(S),off=bodyPos(S.body,simT);
    for(const[L,tag,c,cl]of[[ca.now,'','#7dffa8',[.5,1,.65,.8]],[ca.plan,' ▸plan','#ffffff',[1,1,1,.8]]])for(const[i,x]of(L||[]).entries()){const g=passMeets(x),p=add(off,x.p),pt=add(off,x.pt);
      seg(p,pt,g?[.35,1,.45,.95]:cl);labels.push({p,mark:'ca',t:passText(x,i,T0)+tag,c:g?'#4dff6a':c},{p:pt,mark:'ca',t:'',c:'#ffb347'})}
    const N=ca.nodes;if(N)for(const[k,x]of[['AN',N.an],['DN',N.dn]])if(x)labels.push({p:add(off,x.p),mark:'rnode',t:`${k} · ${(N.ri*180/Math.PI).toFixed(N.ri<0.1745?2:1)}° · ${x.dv.toFixed(1)} m/s · in ${fmtT(x.t-T0)}`,c:'#c9a6ff'})}}
  // (vehicle, Q454) the transfer to a stationary orbit over the capital: the stationary ring, the capital's slot on it (turning
  // with the planet) and where the burn's middle falls on this orbit
  {const X=statX();if(X){const o=bodyPos(TELLUS,simT),c=X.city.u,u=norm([c[0],0,c[2]]);let pv=null;
    for(let i=0;i<=128;i++){const f=i/128*6.2832,p=add(o,[STAT_R*Math.cos(f),0,STAT_R*Math.sin(f)]);if(pv&&i%2)seg(pv,p,[1,.85,.45,.35]);pv=p}
    labels.push({p:add(o,fromPF(TELLUS,mul(u,STAT_R),simT)),mark:'ca',t:nm?`${X.city.name}'s slot`:'',c:'#ffd27a'},{p:add(o,X.r),mark:'ca',t:`transfer burn · in ${fmtT(X.dt)}`,c:'#ffd27a'})}}
  // (Q286, UI.md § 3: no TU) a planet's label says how long the trip takes, half a transfer orbit from Tellus's, in days
  const xferDays=nm=>{const B=SYSTEM_BODIES.find(b=>b.name===nm);if(!B)return'';const t=0.5*YEAR_D*((1+B.a)/2)**1.5;return`~${t<1000?Math.round(t/10)*10:Math.round(t/100)*100} days there`};
  // (flow, Q175) Helios and the planets, from epoch 1: on a ring in the ecliptic around the map's centre, at their ecliptic
  // longitude today (at their real places they'd be at infinity, mostly behind this camera); hidden behind Tellus
  if(mapShow('planets')){const E=eclFrame(),o=[Math.cos(cam.mPitch)*Math.sin(cam.mYaw),Math.sin(cam.mPitch),Math.cos(cam.mPitch)*Math.cos(cam.mYaw)],c0=madd(camW,o,-cam.mDist),moons=1.25*Math.max(...TELLUS.children.map(c=>c.rMax)),rr=moons<2.5*cam.mDist?Math.max(cam.mDist*.3,moons):cam.mDist*.3;let pv=null;   // (flow, Q256; PLAYTEST #55) outside the moons' orbits whenever they're in view: a compass, not a distance
    for(let i=0;i<=144;i++){const a=i/144*6.2832,p=add(c0,add(mul(E.X,rr*Math.cos(a)),mul(E.Y,rr*Math.sin(a))));if(pv&&i%2)seg(pv,p,[.62,.6,.5,.3]);pv=p}
    for(const m of planetMarks(tNow())){const p=madd(c0,m.u,rr),q=sub(p,camW),dq=len(q),tc=-dot(camW,q)/dq;
      if(tc>0&&tc<dq&&dot(camW,camW)-tc*tc<TELLUS.R*TELLUS.R)continue;
      labels.push({p,mark:'planet',px:m.px,sun:m.name==='Helios',t:!nm?'':m.name==='Helios'?'Helios':`${m.name} · ${xferDays(m.name)}`,c:m.color})}
    labels.push({p:add(c0,mul(E.Y,-rr)),mark:'txt',t:'the planets: direction only, not to scale',c:'rgba(214,206,170,.75)'})}
  // (flow, Q489; PLAYTEST #126) the fall: one line on from where the orbit line stops, through the air to the X on the ground,
  // each point where it will be then (fallLine), in the orbit line's frame; drawn before the lines go to the GPU (it was pushed
  // after, so only the notebook map ever showed it)
  if(impact&&toolOK('impact')){const b=impact.b,bp=bodyPos(b,simT),top=b.R+(b.atm||0),P=2*Math.PI*Math.sqrt(top**3/b.mu),FL=fallLine(impact,impact.t-1.05*P);
    // (flow, Q266; PLAYTEST #66) a slow decay goes round many times inside the air: draw only the last revolution, and say how many
    let pv=null;for(const r of FL.pts){const q=add(bp,r);if(pv)seg(pv,q,[1,.35,.25,.9]);pv=q}
    const ip=add(bp,FL.end),revs=(impact.t-simT)/P;
    const V=impVerdict();   // (flow, Q488; PLAYTEST #123) under the X, its verdict: who brings it back, or who keeps it (impact.verdict: FL.pf at FL.tEnd)
    labels.push({p:ip,mark:'impact',t:`impact in ${fmtT(impact.t-simT)}${revs>1.5?` · after ~${Math.round(revs)} orbits`:''}`,c:'#ff6b5a',t2:V?V.t:'',c2:V?verdictInk(V.v):''})}
  // (flow, Q488) the Recovery layer's edge at sea: our ships' reach, a ring round the launch point on the ground
  if(mapShow('recovery')){const from=recoveryFrom(S),a=recoveryReach()/TELLUS.R,o=bodyPos(TELLUS,simT);let pv=null;
    for(let i=0;i<=120;i++){const u=alongAz(from,i/120*6.2832,a),w=fromPF(TELLUS,mul(u,TELLUS.R+200),simT),p=add(o,w),vis=dot(w,sub(camW,p))>0;if(pv&&vis)seg(pv,p,[.35,.9,.75,.8]);pv=vis?p:null}}
  MAPSEGS=mapEra()?out:null;   // an era map draws these on the overlay, in its own hand
  if(out.length&&!MAPSEGS){gl.useProgram(PLINE.p);gl.uniformMatrix4fv(PLINE.u.uVP,false,VP);gl.uniform1f(PLINE.u.uFc,FC);gl.uniform1f(PLINE.u.uLk,1/EXPO.E);
    gl.bindVertexArray(lineVAO);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.LINES,0,out.length/7);gl.disable(gl.BLEND)}
  if(mapShow('cities'))for(const c of CITIES){const cp=fromPF(TELLUS,mul(c.u,TELLUS.R),simT);if(dot(sub(camW,cp),rotY(c.u,bodyTheta(TELLUS,simT)))<0)continue;   // far side of the planet
    labels.push({p:cp,mark:'city',t:nm&&len(camW)<TELLUS.R*4.3?c.name:'',c:c.power?`hsl(${c.power.hue},75%,66%)`:'#ffd27a'})}   // cities in their power's colour
  if(mapShow('targets'))for(const c of PROG.active||[])if(c.type==='ballistic'){const tp=fromPF(TELLUS,mul(c.p.u,TELLUS.R),simT);if(dot(sub(camW,tp),rotY(c.p.u,bodyTheta(TELLUS,simT)))>0)labels.push({p:tp,mark:'impact',t:'target',c:'#ff4fd8'})}
  if(mapShow('stations'))for(const g of stationsAll()){const gp=fromPF(TELLUS,mul(g.u,TELLUS.R),simT);if(dot(sub(camW,gp),rotY(g.u,bodyTheta(TELLUS,simT)))>=0)labels.push({p:gp,mark:'gs',t:'',c:'#9fe8ff'})}
  for(const q of[...satsUp(),...moonSats()]){const tg=q.id===S.target;if(!tg&&!mapShow(q.junk?'debris':'sats'))continue;labels.push({p:add(bodyPos(orbBody(q),simT),satAt(q,tNow())[0]),mark:'sat',id:q.id,t:tg||nm&&len(sub(camW,bodyPos(orbBody(q),simT)))<TELLUS.R*10?q.name:'',c:tg?'#ffb347':q.cam?'#9fe8ff':'#aab4c0'})}
  if(impSpread&&impact&&toolOK('impact'))for(const[i,x]of[impSpread.lo,impSpread.hi].entries())labels.push({p:add(bodyPos(x.b,simT),fromPF(x.b,x.pf,x.t)),mark:'ca',t:i?'':`spread ±${impSpread.km.toFixed(0)} km`,c:'rgba(255,107,90,.55)'});   // (Q260) circles, not more X's
  for(const d of pendingDrops){const ip=fromPF(d.impact.b,d.impact.pf,simT);labels.push({p:add(bodyPos(d.impact.b,simT),ip),mark:'impact',t:d.verdict.kind==='city'?`${d.name} → ${d.verdict.city.name}!`:`${d.name} falls`,c:d.verdict.kind==='city'||d.verdict.kind==='near'?'#ff5a5a':'#ff9f5a'})}
  for(const q of landedUp()){const b=landedBody(q);if(!b||q.id!==S.target&&!mapShow('sats'))continue;labels.push({p:add(bodyPos(b,simT),fromPF(b,q.pf,simT)),mark:'gs',t:q.id===S.target||nm&&q.beacon?q.name:'',c:q.id===S.target?'#ffb347':'#e0c070'})}
  if(landPick){const b=BODIES.find(x=>x.name===landPick.body),u=b&&fromPF(b,landPick.pf,simT);if(u&&dot(sub(camW,add(bodyPos(b,simT),u)),u)>0)labels.push({p:add(bodyPos(b,simT),u),mark:'impact',t:'landing site',c:'#ffb347'})}   // (Q62)
  for(const v of FLEET)if(v.alive)labels.push({p:add(bodyPos(v.body,simT),v.r),mark:'ship',t:v.name,c:'#c9e86a'});
  labels.push({p:shipWorld(),mark:'ship',t:'',c:'#7dffa8'},...BODIES.map(b=>({p:bodyPos(b,simT),mark:'body',R:b.R,t:!nm?'':knownBody(b)?b.name:'?',c:'#9ab'})))}   // (Q541) at the centre; the name over the limb (was 1.3 R above in world y: off the disc when zoomed in)

// (flow, Q435; PLAYTEST #110) the navball's frame: surface low down, orbit higher up, blended between (auto), or the one the
// player holds. (Q477) Two keys under the speed, the frame in use lit (program-ui.js panelRead); a click holds one, the
// held one again goes back to auto. navRefLabel says it in words, on the keys' title
function navRefLabel(s,sr){return s.navRef?`${s.navRef==='srf'?'Surface':'Orbit'} (held)`:sr.w<=0?'Surface (auto)':sr.w>=1?'Orbit (auto)':'Surface ▸ orbit (auto)'}
function navRefSet(k){if(!S)return;S.navRef=k;
  HOOK.msg(S.navRef?`Navball: ${S.navRef==='srf'?'speed against the ground':'orbital speed'}, held`:'Navball: surface speed low down, orbital higher up (auto)')}
// (flow, Q436; PLAYTEST #111) the navball's marks, one drawing for the ball (Path2D) and the SAS buttons (SVG, sasIcon):
// SVG path data in a ±14 box, stroked. Prograde and retrograde are aviation's flight-path vector; the rest are KSP's, which
// players know. Target marks are prograde's and retrograde's shapes in orange, relative velocity's in pink.
const MK_O=r=>`M${r},0A${r},${r} 0 1 1 -${r},0A${r},${r} 0 1 1 ${r},0`,MK_PRO=MK_O(7)+'M-12,0H-7M7,0H12M0,-7V-12',MK_RET=MK_O(7)+'M-5,-5L5,5M5,-5L-5,5',
  MK_DOT=MK_O(1.2),MK_D=(a,b)=>[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,y])=>`M${x*a},${y*a}L${x*b},${y*b}`).join('');
const SAS_MARK={stab:{c:'#d8dde8',d:MK_O(8)+'M8,0A8,3.5 0 1 1 -8,0A8,3.5 0 1 1 8,0'+MK_DOT},
  pro:{c:'#d8f05a',d:MK_PRO},retro:{c:'#d8f05a',d:MK_RET},
  normal:{c:'#c88cff',d:'M0,-9L8.5,6H-8.5Z'+MK_DOT},anti:{c:'#c88cff',d:'M0,9L8.5,-6H-8.5Z'+MK_DOT},
  radout:{c:'#5fe0f0',d:MK_O(5)+MK_D(3.6,8.5)},radin:{c:'#5fe0f0',d:MK_O(9)+MK_D(6.4,2.5)},
  node:{c:'#5f9dff',d:MK_O(8)+'M-13,0H13M0,-13V13'},
  tgt:{c:'#ffb347',d:MK_PRO},antitgt:{c:'#ffb347',d:MK_RET},rpro:{c:'#ff7ad9',d:MK_PRO},rretro:{c:'#ff7ad9',d:MK_RET},
  dock:{c:'#7dffa8',d:MK_O(8)+'M-4,-4H4V4H-4Z'}};
const MK_P={};const mkPath=k=>MK_P[k]||(MK_P[k]=new Path2D(SAS_MARK[k].d));
function sasIcon(k){const m=SAS_MARK[k];return m?`<svg viewBox="-14 -14 28 28" width="18" height="18" aria-hidden="true"><path d="${m.d}" fill="none" stroke="${m.c}" stroke-width="2.2" stroke-linecap="round"/></svg>`:''}
// ---- navball: per-pixel into a small ImageData (32k pixels, trivial on the CPU)
const NBc=$('nav'),nctx=NBc.getContext('2d'),NS=180,nimg=nctx.createImageData(NS,NS),D32=new Uint32Array(nimg.data.buffer);
function drawNavball(){
  const f=localFrame(S.r),X=qrot(S.q,[1,0,0]),Y=qrot(S.q,[0,1,0]),Z=qrot(S.q,[0,0,1]);
  const au=[dot(X,f.up),dot(Y,f.up),dot(Z,f.up)],an=[dot(X,f.n),dot(Y,f.n),dot(Z,f.n)],ae=[dot(X,f.e),dot(Y,f.e),dot(Z,f.e)];
  // (flow, Q254; PLAYTEST #57) degree marks: pitch every 10° (30° and 60° stronger), heading every 30° (the four
  // quarters stronger), fading out near the poles where the meridians crowd; one asin and one atan2 per pixel (~0.5 ms)
  const D=nimg.data,Rr=NS/2-1,w=0.012,R2D=57.2958;
  for(let py=0;py<NS;py++)for(let px=0;px<NS;px++){const i=(py*NS+px)*4,u=(px-NS/2+.5)/Rr,v=-(py-NS/2+.5)/Rr,rr=u*u+v*v;
    if(rr>1){D32[i>>2]=0;continue}const y=Math.sqrt(1-rr);
    const el=au[2]*u+au[1]*y-au[0]*v,dn=an[2]*u+an[1]*y-an[0]*v,de=ae[2]*u+ae[1]*y-ae[0]*v,ab=el<0?-el:el;
    let r,g,b,k=1;if(el>0){r=46;g=110;b=190}else{r=140;g=88;b=48}
    if(ab<0.012){r=g=b=235}
    else{const ed=Math.asin(ab>1?1:ab)*R2D,pm=ed%10,pd=pm<5?pm:10-pm,ce=Math.sqrt(dn*dn+de*de);
      if(pd<.7)k=(Math.round(ed)%30===0)?1.4:1.2;
      else if(ab<.97){const hd=(Math.atan2(de,dn)*R2D+360)%30,hm=hd<15?hd:30-hd;if(hm/R2D*ce<w){const q=Math.round((Math.atan2(de,dn)*R2D+360)/30)%3===0;k=q?1.4:1.22}}}
    const sh=k*(.45+.55*Math.sqrt(y));D32[i>>2]=(255<<24)|(Math.min(255,b*sh)<<16)|(Math.min(255,g*sh)<<8)|Math.min(255,r*sh)}
  nctx.putImageData(nimg,0,0);
  // each mark from SAS_MARK (Q436): the same drawing as its SAS button; normal and radial ones thinner and only once the frame
  // turns orbital (speedRef's w > 0): they come from the orbit, so low down they aren't square to the surface prograde shown
  const mark=(dir,k,lw=2)=>{if(dot(dir,Y)<0)return;nctx.save();nctx.translate(NS/2+dot(dir,Z)*Rr,NS/2+dot(dir,X)*Rr);nctx.strokeStyle=SAS_MARK[k].c;nctx.lineWidth=lw;nctx.lineCap='round';nctx.stroke(mkPath(k));nctx.restore()};
  const sr=speedRef(S),V=velFrame(S);navW=sr.w;
  if(V){if(V.nrm&&sr.w>0){mark(V.nrm,'normal',1.6);mark(mul(V.nrm,-1),'anti',1.6);mark(V.rad,'radout',1.6);mark(mul(V.rad,-1),'radin',1.6)}mark(V.pro,'pro');mark(mul(V.pro,-1),'retro')}
  {const T=tgtOf(S);if(T){const u=norm(T.dr);mark(u,'tgt');mark(mul(u,-1),'antitgt');   // the target, and our velocity relative to it
    if(len(T.dv)>0.05){const w=norm(T.dv);mark(w,'rpro');mark(mul(w,-1),'rretro')}}}
  if(S.node){const I=nodeInfo(S);if(len(I.rem)>1e-3)mark(norm(I.rem),'node',3)}
  // (flow, Q434; PLAYTEST #109) the turn marker: an open diamond where the nose should be on the standard ascent, until the
  // apoapsis is out of the air (turnGuide, sim/flight.js); the heading line says its pitch. (Q485, PLAYTEST #121) Then dashed
  // on the horizon while coasting to the apoapsis, solid again for the burn there: the heading line says when and how much
  // (Q483) red, with a chevron toward the sky, while the climb is too flat this low (turnFlat; the master caution says why)
  const tg=S.rec&&S.rec.launched?turnGuide(S):null,fl=tg&&!S.proc&&turnFlat(S),gc=fl?'#ff5a3a':'#fff1c8';
  if(tg&&dot(tg.u,Y)>0){const sx=NS/2+dot(tg.u,Z)*Rr,sy=NS/2+dot(tg.u,X)*Rr;nctx.lineWidth=2;
    for(const[c,w]of[['rgba(0,0,0,.6)',4],[gc,2]]){nctx.strokeStyle=c;nctx.lineWidth=w;nctx.setLineDash(tg.ph==='coast'?[4,3]:[]);nctx.beginPath();nctx.moveTo(sx,sy-9);nctx.lineTo(sx+9,sy);nctx.lineTo(sx,sy+9);nctx.lineTo(sx-9,sy);nctx.closePath();nctx.stroke()}
    nctx.setLineDash([]);if(tg.ph!=='coast'){nctx.fillStyle=gc;nctx.fillRect(sx-1.5,sy-1.5,3,3)}
    if(fl){const ux=dot(f.up,Z),uy=dot(f.up,X),ul=Math.hypot(ux,uy)||1,a=ux/ul,c=uy/ul,cx=sx+a*17,cy=sy+c*17,P=(k,l)=>[cx+a*k-c*l,cy+c*k+a*l];   // a chevron pointing skyward
      for(const[cl,w]of[['rgba(0,0,0,.6)',5],[gc,2.5]]){nctx.strokeStyle=cl;nctx.lineWidth=w;nctx.beginPath();nctx.moveTo(...P(-4,-7));nctx.lineTo(...P(3,0));nctx.lineTo(...P(-4,7));nctx.stroke()}}}
  // the compass points on the horizon: N marked in red (Q254)
  nctx.font='bold 13px ui-monospace,Consolas,monospace';nctx.textAlign='center';nctx.textBaseline='middle';
  // (flow, Q507; PLAYTEST #140, Caio's (a)) east stays at the bottom at launch (the belly faces east, W leans that way, the
  // ground comes in from below), and says so: on the pad and up the climb while the nose is within 15° of vertical, the E
  // is bigger and amber. Near vertical every point sits on the rim, where the letters were cut in half: pulled inside it.
  // Leaning the wrong way (west) puts E just behind the ball: it stays on the rim then, up to the 15°, saying where east is
  const eL=dot(Y,f.up)>0.966&&(S.landed||!!tg&&tg.ph==='climb');
  for(const[l,d,c]of[['N',f.n,'#ff4a3a'],['E',f.e,eL?'#ffb000':'#f4f4f4'],['S',mul(f.n,-1),'#f4f4f4'],['W',mul(f.e,-1),'#f4f4f4']]){const big=eL&&l==='E',sy=dot(d,Y);if(sy<(big?-0.27:-0.02))continue;
    const ix=dot(d,Z),iy=dot(d,X),ir=Math.hypot(ix,iy),rIn=(Rr-(big?11:8))/Rr,k=ir>rIn||sy<0?rIn/Math.max(ir,1e-3):1,x=NS/2+ix*k*Rr,y=NS/2+iy*k*Rr;
    nctx.font=`bold ${big?18:13}px ui-monospace,Consolas,monospace`;nctx.lineWidth=big?4:3;nctx.strokeStyle='rgba(0,0,0,.7)';nctx.strokeText(l,x,y);nctx.fillStyle=c;nctx.fillText(l,x,y)}
  nctx.strokeStyle='#ffb000';nctx.lineWidth=3;nctx.beginPath();nctx.moveTo(NS/2-26,NS/2);nctx.lineTo(NS/2-9,NS/2);nctx.lineTo(NS/2,NS/2+8);nctx.lineTo(NS/2+9,NS/2);nctx.lineTo(NS/2+26,NS/2);nctx.stroke();
  const hdg=(Math.atan2(dot(Y,f.e),dot(Y,f.n))*57.2958+360)%360,pit=Math.asin(clamp(dot(Y,f.up),-1,1))*57.2958;
  const ht=`HDG ${pit>89.5?'—':hdg.toFixed(0).padStart(3,'0')+'°'}  PITCH ${Math.round(pit)+0}°${tg?` ${guideTxt(tg)}${fl?' ▲':''}`:''}${view==='map'?`  THR ${(S.throttle*100).toFixed(0)}%`:''}`,rt=navRefLabel(S,sr);
  if($('navhdg').textContent!==ht)$('navhdg').textContent=ht;{const n=$('navref'),t=`The navball's speed: ${rt}. Lit: the one shown; click the other to hold it, the held one to go back to auto`;if(n.title!==t)n.title=t}
  $('thrf').style.height=(S.throttle*100)+'%'}

// the turn marker's words on the heading line: its pitch in the climb, then when to burn, then how much is left
function guideTxt(g){const n=x=>x.replace(/ /g,'\u00a0');return g.ph==='climb'?`◇${g.p.toFixed(0)}°`:n(g.ph==='coast'?`◇ BURN IN ${fmtT(g.tAp-g.tb/2)}`:`◇ BURN ${Math.round(g.dv)} m/s`)}   // coasting till then; one unbroken piece
// ---- HUD text
function fmtD(m){const a=Math.abs(m);return a<1e4?m.toFixed(0)+' m':a<1e7?(m/1e3).toFixed(1)+' km':(m/1e6).toFixed(2)+' Mm'}
// (flow, Q477) a time as the panel's clocks show it: m:ss, h:mm:ss, Nd hh:mm
function fmtC(s){if(!isFinite(s))return'—';s=Math.max(0,Math.round(s));const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60,p=n=>String(n).padStart(2,'0');
  return d?`${d}d ${p(h)}:${p(m)}`:h?`${h}:${p(m)}:${p(x)}`:`${m}:${p(x)}`}
function fmtT(s){if(!isFinite(s))return'—';s=Math.max(0,s);const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=Math.floor(s%60);
  return(d?d+'d ':'')+(d||h?h+'h ':'')+(d||h||m?m+'m ':'')+x+'s'}
