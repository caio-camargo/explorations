// Standalone studio. Use the production meshes, creases, materials and shadow map.
// Add a studio reflection to glass and a display curve for the default framebuffer.
'use strict';
(()=>{
const $=id=>document.getElementById(id), panes=[...document.querySelectorAll('article')];
const studio=document.documentElement.dataset.study||location.search.slice(1);
const families=studio==='families',kit=studio==='parts'||families,tanks=studio==='tanks';
const kitItems=[
  // Selector label, stack, horizontal framing and starting pitch.
  ...['Kestrel','Petrel','Sparrow','Wren','Condor'].map(s=>[s,[s.toLowerCase()],1.52,.21]),
  ['Fins',['fins'],3.36,-.47],['Decoupler',['dec'],1.54,-.44],
  ['Shield',['shield'],1.56,.54],['Chute',['chute'],.725,-.3],
  ['Deployed',['chute','pod','shield'],5.94,-.08],['Return',['chute','pod','shield'],1.67,-.14],
  ['Base',['t1','fins','kestrel'],3.36,.17],['Orbiter',null,3.6,-.085]
];
const kitCopy=[
  ['The current bell, mount and exposed fittings.','A copper finish, raised ribs and an open frame.','Ivory panels wrap the upper section. The dark bell has a bright rolled edge.'],
  ['Four alternating dark and white fins.','Squared tips, orange end caps and a visible reinforcing plate.','A swept lower edge and a dark band near each tip.'],
  ['The stock striped separation ring.','Separated metal blocks expose a gold band at the joint.','Bright arc panels and four orange catches mark the split.'],
  ['A flat face with a fine honeycomb texture.','A shallow, rust-coloured dish with broad radial seams.','Smaller graphite sectors with a pale upper rim.'],
  ['A silver canister and an orange cap.','A segmented orange cover and dark straps with metal clasps.','A pale domed cover with orange inserts over a dark case.'],
  ['The current canopy shape at the same display size.','Alternating orange and ivory fabric, with raised seams and visible lines.','A pale canopy with a dark hem and an orange crown.'],
  ['The stock pod, heat shield and parachute.','The ribbed command pod with a clay-coloured shield and orange cap.','The same pod with a graphite shield and a white cap.'],
  ['The bottom of the stack with a short tank for comparison.','The painted tank, square fins and copper Kestrel.','The same tank with swept fins and a covered Kestrel.'],
  ['The original Orbiter in the Cape finish.','An amber first stage, ribbed pod, square fins and copper bell.','The same tank and pod choices with the panelled set.']
];
function caption(i){
  if(!kit||families)return;
  const label=kitItems[i][0],row=kitCopy[Math.max(0,i-4)];
  const titles=i<5?[label,'Open frame','Panelled mount']:[
    ['Fin ring','Clipped tips','Swept tips'],['Separation ring','Exposed joint','Covered joint'],
    ['Heat shield','Clay sectors','Graphite tiles'],['Parachute','Strapped pack','Domed pack'],
    ['Original canopy','Striped gores','Crown & hem'],['Return assembly','Ribbed capsule','Ivory cap'],
    ['Lower stack','Open frame','Panelled base'],['Orbiter','Open set','Panelled set']
  ][i-5];
  panes.forEach((p,j)=>{
    p.querySelector('small').textContent='0'+j+'  /  '+['Current','Open','Panelled'][j];
    p.querySelector('h2').textContent=titles[j];
    p.querySelector('p').textContent=row[j];
  });
}
const choices=[0,1,3];
let comparison=0;
function makerPair(id){
  if(comparison===2)return id===1?[choices[0],choices[2]]:[choices[id],choices[id]];
  const n=comparison===1?choices[id]:id;
  return [n,n];
}
function makerLayout(){
  const all=comparison===0,imports=comparison===2;
  const options=FAMILIES.map(f=>'<option>'+f.name+'</option>').join('');
  const count=all?6:3,rows=all&&![9,12,13].includes(scale)?2:1;
  const main=cv.parentElement;
  main.style.gridTemplateColumns='repeat('+(count/rows)+',1fr)';
  main.style.gridTemplateRows='repeat('+rows+',1fr)';
  main.classList.toggle('grid',rows>1);
  main.classList.toggle('lineup',all&&rows===1);
  panes.forEach((pane,i)=>{
    pane.hidden=i>=count;
    if(pane.hidden)return;
    const [base,top]=makerPair(i),f=FAMILIES[base],g=FAMILIES[top];
    pane.style.setProperty('--accent',f.trim);
    pane.style.setProperty('--second',g.trim);
    const mixed=imports&&i===1;
    pane.innerHTML='<small>'+(mixed?'Combined':imports?(i?'Upper maker':'Lower maker'):('0'+(base+1)+' / School'))+'</small>'+
      (all?'<h2>'+f.name+'</h2>':mixed?'<h2>'+f.name+' + '+g.name+'</h2>':'<select aria-label="School '+(i+1)+'">'+options+'</select>')+
      '<p>'+(mixed?g.name+' above, '+f.name+' below':f.paint)+'</p>';
    const drop=pane.querySelector('select');
    if(drop){drop.selectedIndex=base;drop.onchange=()=>{choices[i]=drop.selectedIndex;makerLayout();invalidate()}}
  });
  select('mode',comparison);select('scale',scale);
  for(const [i,b] of [...$('scale').children].entries()){
    b.disabled=imports&&i!==12;
  }
}
function setupFamilies(){
  document.documentElement.dataset.study='families';
  document.title='Launchpad · Hardware schools';
  document.querySelector('header b').textContent='Launchpad  /  Design study 04';
  document.querySelector('h1').textContent='Hardware schools';
  $('mode').innerHTML='<button>All six</button><button>Compare three</button><button>Imports</button>';
  kitItems.push(['Tank',['t2'],1.56,-.22],['Crew',['crew'],1.56,-.18]);
  $('scale').innerHTML=kitItems.map(([name])=>'<button>'+name+'</button>').join('');
  $('angle').children[1].textContent='Below';
  $('angle').children[2].textContent='Above';
  while(panes.length<6){
    const pane=document.createElement('article');cv.parentElement.appendChild(pane);panes.push(pane);
  }
}
if(families)setupFamilies();
if(kit&&!families){
  document.title='Launchpad · Basic parts';
  document.querySelector('header b').textContent='Launchpad  /  Design study 03';
  document.querySelector('h1').textContent='Basic parts';
  $('mode').children[2].textContent='Open';
  $('mode').children[3].textContent='Panelled';
  const buttons=kitItems.map(([name])=>'<button>'+name+'</button>');
  $('scale').innerHTML=buttons.join('');
  $('angle').children[1].textContent='Below';
  $('angle').children[2].textContent='Above';
  caption(0);
}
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
const fragment=families?familyShader(MESH_FS):tanks||kit?tankShader(MESH_FS):MESH_FS;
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
  const pair=families?makerPair(id):null;
  const key=(pair?pair.join('-'):id)+':'+scale;
  if(cache.has(key))return cache.get(key);
  const names=kit?[...(kitItems[scale][1]||PRESETS.Orbiter)]:tanks?(scale>=4?[...PRESETS.Orbiter]:['t'+2**scale]):scale===2?[...PRESETS.Orbiter]:scale===1?['chute','pod']:['pod'];
  if(!kit&&!tanks&&id===2)names[names.indexOf('pod')]='crew';
  const parts=assemble(names).parts.filter(p=>p.on);
  const mesh=families?familyMesh(parts,...pair,scale===9):kit?kitMesh(parts,id,scale===9):id?(tanks?tankStudy:capsuleStudy)(parts,tanks&&scale===5&&id===2?3:id):partsMesh(parts);
  const bottom=Math.min(...parts.map(p=>p.y0)),top=Math.max(...parts.map(p=>p.y0+p.h));
  const low=kit?mesh.bb[1]:bottom,high=kit?mesh.bb[4]:top;
  const model={mesh,parts,mid:(low+high)/2,height:high-low};
  if(families&&cache.size>=12){
    const first=cache.keys().next().value;
    cache.get(first).mesh.free();
    cache.delete(first);
  }
  cache.set(key,model);
  return model;
}
const initialYaw=families?-.24:kit?-.52:tanks?-.23:.33,initialPitch=families?-.085:kit?kitItems[0][3]:tanks?-.24:-.22;
let mode=0,scale=families?12:tanks?1:0,yaw=initialYaw,pitch=initialPitch,zoom=1,light=-1,spin=false,frame=0;
function draw(){
  frame=0;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(cv.clientWidth*dpr),H=Math.round(cv.clientHeight*dpr);
  if(!W||!H)return;
  if(W!==cv.width||H!==cv.height){cv.width=W;cv.height=H}
  const ids=families?(comparison===0?[0,1,2,3,4,5]:[0,1,2]):mode?[mode-1]:[0,1,2];
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const lowLight=kit&&(scale===7||pitch>.65);
  const L=norm([light*.82,lowLight?-.9:.92,.76]),sy=Math.sin(pitch),cy=Math.cos(pitch);
  const V=[1,0,0,0,0,cy,-sy,0,0,sy,cy,0,0,0,0,1];
  for(const [col,id] of ids.entries()){
    const rect=families?panes[id].getBoundingClientRect():null;
    const canvasBox=families?cv.getBoundingClientRect():null;
    const w=rect?Math.round(rect.width*dpr):W/ids.length,viewH=rect?Math.round(rect.height*dpr):H;
    const vx=rect?Math.round((rect.left-canvasBox.left)*dpr):Math.round(w*col);
    const vy=rect?Math.round((canvasBox.bottom-rect.bottom)*dpr):0;
    const {mesh,parts,mid,height}=sample(id,scale);
    const aspect=w/viewH,ty=.19,tx=ty*aspect;
    const avail=families?Math.max(.29,1-(rect.height<310?74:135)/rect.height):Math.max(.26,1-(cv.clientHeight<400?86:kit?161:tanks?186:180)/cv.clientHeight);
    const span=kit?kitItems[scale][2]:scale>=(tanks?4:2)?3.6:1.56;
    const length=kit?Math.max(height+.1,Math.abs(cy)*height+Math.abs(sy)*span*.89+.105):height+.18;
    const dist=Math.max(length/avail/ty,span/tx)*.5/zoom;
    const a=yaw-(tanks||kit?0:Math.PI/4),q=[0,Math.sin(a/2),0,Math.cos(a/2)];
    const M=modelQ(q,[0,sy*dist,-cy*dist],[0,-mid,0]);
    const P=[1/tx,0,0,0,0,1/ty,0,0,0,0,-1,-1,0,0,-.1,0];
    const sh=PSSM&&shipShadow([[mesh,M,parts]],L);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(vx,vy,Math.round(w),viewH);
    gl.useProgram(prog.p);
    const u=prog.u;
    gl.uniformMatrix4fv(u.uVP,false,mmul(P,V));gl.uniform1f(u.uFc,2/Math.log2(dist+height+4));
    gl.uniformMatrix4fv(u.uM,false,M);
    gl.uniform3fv(u.uSun,L);gl.uniform3fv(u.uUp,[0,1,0]);
    gl.uniform3fv(u.uSunCol,[3.9,3.6,3.18]);gl.uniform3fv(u.uSky,[.38,.54,.76]);
    gl.uniform3fv(u.uGnd,kit?[.23,.214,.19]:[.14,.13,.12]);gl.uniform4fv(u.uDsk,[1,0,.12,0]);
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
  if(families){makerLayout();return}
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
group('mode',i=>{
  if(families){
    comparison=i;zoom=1;
    if(i===2){scale=12;pitch=initialPitch;yaw=initialYaw}
  }else mode=i;
  layout();
});
group('scale',i=>{scale=i;zoom=1;
  if(kit){stop();yaw=initialYaw;pitch=kitItems[i][3];caption(i)}
  if(tanks&&scale>=4)pitch=-.09;layout()});
function stop(){spin=false;$('spin').textContent='Rotate'}
group('angle',i=>{stop();yaw=[0,tanks?-.42:Math.PI/2,Math.PI,initialYaw][i];pitch=i===3?initialPitch:tanks&&i===1?-1.23:-.045;if(kit){yaw=i===0?0:initialYaw;pitch=[0,1.15,-1.15,kitItems[scale][3]][i]}
  zoom=1;layout()});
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
