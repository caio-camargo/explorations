// Standalone studio. Use the production meshes, creases, materials and shadow map.
// Add a studio reflection to glass and a display curve for the default framebuffer.
'use strict';
(()=>{
const $=id=>document.getElementById(id), panes=[...document.querySelectorAll('article')];
const tanks=document.documentElement.dataset.study==='tanks'||location.search.includes('tanks');
if(tanks){
  document.title='Launchpad · Fuel tanks';
  document.querySelector('header b').textContent='Launchpad  /  Design study 02';
  document.querySelector('h1').textContent='Fuel tanks';
  $('mode').children[2].textContent='Painted';
  $('mode').children[3].textContent='Insulated';
  $('scale').innerHTML=['1 t','2 t','4 t','8 t','Orbiter','Mixed'].map(s=>'<button>'+s+'</button>').join('');
  $('angle').children[1].textContent='Top';
  const copy=[
    ['Current','Cape standard','The original tank, with the game’s existing paint and fittings.'],
    ['Painted','Ribbed collars','Satin white panels, dark end rings and two exposed lines on the side.'],
    ['Insulated','Amber shell','Textured insulation between light skirts, with a covered service channel.']
  ];
  panes.forEach((p,i)=>{
    const [label,name,notes]=copy[i];
    p.querySelector('small').textContent='0'+i+'  /  '+label;
    p.querySelector('h2').textContent=name;
    p.querySelector('p').textContent=notes;
  });
}
const fragment=tanks?tankShader(MESH_FS):MESH_FS;
const prog=mkProg(MESH_VS,fragment.replace('o=vec4(max(c,vec3(0.)),1.);',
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
  const names=tanks?(scale>=4?[...PRESETS.Orbiter]:['t'+2**scale]):scale===2?[...PRESETS.Orbiter]:scale===1?['chute','pod']:['pod'];
  if(!tanks&&id===2)names[names.indexOf('pod')]='crew';
  const parts=assemble(names).parts.filter(p=>p.on);
  const mesh=id?(tanks?tankStudy:capsuleStudy)(parts,tanks&&scale===5&&id===2?3:id):partsMesh(parts);
  const bottom=Math.min(...parts.map(p=>p.y0)),top=Math.max(...parts.map(p=>p.y0+p.h));
  const model={mesh,parts,mid:(bottom+top)/2,height:top-bottom};
  cache.set(key,model);
  return model;
}
const initialYaw=tanks?-.23:.33,initialPitch=tanks?-.24:-.22;
let mode=0,scale=tanks?1:0,yaw=initialYaw,pitch=initialPitch,zoom=1,light=-1,spin=false,frame=0;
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
    const avail=Math.max(.26,1-(cv.clientHeight<400?86:tanks?186:180)/cv.clientHeight);
    const dist=Math.max((height+.18)/avail/ty,(scale>=(tanks?4:2)?3.6:1.56)/tx)*.5/zoom;
    const a=yaw-(tanks?0:Math.PI/4),q=[0,Math.sin(a/2),0,Math.cos(a/2)];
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
  if(tanks){
    const mixed=scale===5;
    $('mode').children[3].textContent=mixed?'Mixed':'Insulated';
    panes[2].querySelector('small').textContent=mixed?'02  /  Mixed':'02  /  Insulated';
    panes[2].querySelector('h2').textContent=mixed?'Amber first stage':'Amber shell';
    panes[2].querySelector('p').textContent=mixed?'Amber on the lower stage, painted white above it.':'Textured insulation between light skirts, with a covered service channel.';
  }
  select('mode',mode);select('scale',scale);
}
group('mode',i=>{mode=i;layout()});
group('scale',i=>{scale=i;zoom=1;if(tanks&&scale>=4)pitch=-.09;layout()});
function stop(){spin=false;$('spin').textContent='Rotate'}
group('angle',i=>{stop();yaw=[0,tanks?-.42:Math.PI/2,Math.PI,initialYaw][i];pitch=i===3?initialPitch:tanks&&i===1?-1.23:-.045;zoom=1;layout()});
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
