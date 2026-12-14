// Standalone studio. Use the production meshes, creases, materials and shadow map.
// Add a studio reflection to glass and a display curve for the default framebuffer.
'use strict';
(()=>{
const $=id=>document.getElementById(id), panes=[...document.querySelectorAll('article')];
const prog=mkProg(MESH_VS,MESH_FS.replace('o=vec4(max(c,vec3(0.)),1.);',
  `if(m==4){
    float stripe=Rr.y+.36*Rr.x;
    float box=smoothstep(.39,.42,stripe)*(1.-smoothstep(.5,.54,stripe));
    float sheen=pow(max(0.,dot(normalize(vec3(-.4,.68,.57)),Rr)),8.);
    c=c*.33+vec3(.025,.095,.17)*sheen+vec3(.11,.16,.23)*box;
  }
  c=max(c,vec3(0.))*1.12; o=vec4(pow(c/(1.+c),vec3(.4545)),1.);`));
SCHOOL_FORCE=0;
const cache=new Map();
function sample(id,scale){
  const key=id+':'+scale;
  if(cache.has(key))return cache.get(key);
  const names=scale===2?[...PRESETS.Orbiter]:scale===1?['chute','pod']:['pod'];
  if(id===2)names[names.indexOf('pod')]='crew';
  const parts=assemble(names).parts.filter(p=>p.on);
  const mesh=id?capsuleStudy(parts,id):partsMesh(parts);
  const bottom=Math.min(...parts.map(p=>p.y0)),top=Math.max(...parts.map(p=>p.y0+p.h));
  const model={mesh,parts,mid:(bottom+top)/2,height:top-bottom};
  cache.set(key,model);
  return model;
}
let mode=0,scale=0,yaw=.33,pitch=-.22,zoom=1,light=-1,spin=false,frame=0;
function draw(){
  frame=0;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(cv.clientWidth*dpr),H=Math.round(cv.clientHeight*dpr);
  if(!W||!H)return;
  if(W!==cv.width||H!==cv.height){cv.width=W;cv.height=H}
  const ids=mode?[mode-1]:[0,1,2],w=W/ids.length;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const L=norm([light*.82,.92,.76]),sy=Math.sin(pitch),cy=Math.cos(pitch);
  const V=[1,0,0,0,0,cy,-sy,0,0,sy,cy,0,0,0,0,1];
  for(const [col,id] of ids.entries()){
    const {mesh,parts,mid,height}=sample(id,scale);
    const aspect=w/H,ty=.19,tx=ty*aspect;
    const avail=Math.max(.26,1-(cv.clientHeight<400?86:180)/cv.clientHeight);
    const dist=Math.max((height+.18)/avail/ty,(scale===2?3.6:1.56)/tx)*.5/zoom;
    const a=yaw-Math.PI/4,q=[0,Math.sin(a/2),0,Math.cos(a/2)];
    const M=modelQ(q,[0,sy*dist,-cy*dist],[0,-mid,0]);
    const P=[1/tx,0,0,0,0,1/ty,0,0,0,0,-1,-1,0,0,-.1,0];
    const sh=PSSM&&shipShadow([[mesh,M,parts]],L);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(Math.round(col*w),0,Math.round(w),H);
    gl.useProgram(prog.p);
    const u=prog.u;
    gl.uniformMatrix4fv(u.uVP,false,mmul(P,V));gl.uniform1f(u.uFc,2/Math.log2(dist+height+4));
    gl.uniformMatrix4fv(u.uM,false,M);
    gl.uniform3fv(u.uSun,L);gl.uniform3fv(u.uUp,[0,1,0]);
    gl.uniform3fv(u.uSunCol,[3.9,3.6,3.18]);gl.uniform3fv(u.uSky,[.38,.54,.76]);
    gl.uniform3fv(u.uGnd,[.14,.13,.12]);gl.uniform4fv(u.uDsk,[1,0,.12,0]);
    gl.uniform3fv(u.uLimb,[1.6,1.85,2.2]);gl.uniform1f(u.uLit,1);gl.uniform1f(u.uSeam,1);
    if(sh){gl.uniformMatrix4fv(u.uShM,false,sh.m);gl.uniform4fv(u.uShB,sh.b)}
    setMarks(u,parts);gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.n);
  }
  $('wait').hidden=true;
}
function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
function select(id,n){[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))}
function group(id,fn){[...$(id).children].forEach((b,i)=>b.onclick=()=>{fn(i);invalidate()})}
function layout(){
  panes.forEach((p,i)=>{p.hidden=!!mode&&mode!==i+1;p.querySelector('p').hidden=zoom>1.15});
  select('mode',mode);select('scale',scale);
}
group('mode',i=>{mode=i;layout()});
group('scale',i=>{scale=i;zoom=1;layout()});
function stop(){spin=false;$('spin').textContent='Rotate'}
group('angle',i=>{stop();yaw=[0,Math.PI/2,Math.PI,.33][i];pitch=i===3?-.22:-.045;zoom=1;layout()});
$('light').onclick=()=>{light=-light;$('light').textContent='Light from '+(light<0?'right':'left');invalidate()};
let last=0;
function turn(now){if(!spin)return;yaw+=Math.min(now-last,80)*.00048;last=now;invalidate();requestAnimationFrame(turn)}
$('spin').onclick=()=>{if(spin)stop();else{spin=true;$('spin').textContent='Pause';last=performance.now();requestAnimationFrame(turn)}};
cv.onpointerdown=e=>{stop();cv.setPointerCapture(e.pointerId)};
cv.onpointermove=e=>{if(!cv.hasPointerCapture(e.pointerId))return;yaw+=e.movementX*.009;pitch=clamp(pitch+e.movementY*.009,-1.5,1.5);invalidate()};
cv.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.6,3);layout();invalidate()};
window.addEventListener('resize',invalidate);
layout();draw();
})();
