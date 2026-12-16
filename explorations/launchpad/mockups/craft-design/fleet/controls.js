const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const schools=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const paint=['#ff9e63','#c0d7ac','#ffce7b','#65def7','#ffb969','#84f0d0'];
const catalog=[
 ['Crew ferry','Kestrel','Solar wings','M9 3h10l4 9-2 3v9H7v-9l-2-3z M6 12h16M7 16h14M10 7h8M11 21h6'],
 ['Cargo freighter','Bison','Cargo doors','M10 3h8l4 5v14l-4 3h-8l-4-3V8z M6 10h16M6 20h16M10 10v10M18 10v10M12 6h4'],
 ['Orbital tug','Crab','Graspers','M9 10h10v14H9z M9 12l-5 4-2-7 4-5m13 8 5 4 2-7-4-5M12 6h4v4h-4z M9 19h10M4 3l3 1v3m17-4-3 1v3'],
 ['Reusable shuttle','Petrel','Bay doors','M14 2l3 5v4l9 8v3l-9-2v5h-6v-5l-9 2v-3l9-8V7z M11 9h6M14 21v-6']
];
const home=[0,1,2,3],variants=[['Kestrel','Lark','Rook','Tern','Condor','Swift'],['Mule','Bison','Ox','Marlin','Yak','Orca'],['Weaver','Mantis','Crab','Lobster','Beetle','Wasp'],['Peregrine','Saker','Kite','Petrel','Osprey','Skimmer']];
let mode=clamp(+query.get('mode')|0,0,3),part=clamp(+query.get('ship')|0,0,3),school=home[part],other=false,sky=mode<2;
let t=1,gap=0,rotating=false,running=false,separate=0,drag,request=0,last=0,dir=-1,gear=0,landing=0;
const cam={yaw:0,pitch:0,roll:0,dx:0,dy:0,zoom:1,lit:-1};
function mark(b,on){b.classList.toggle('sel',on);b.setAttribute('aria-pressed',on)}
function setBar(id,v){for(const [i,b] of [...$(id).children].entries())mark(b,i===v)}
function html(el,s){el.innerHTML=s}
const panes=[0,1,2,3].map(i=>{
 const el=document.createElement('article');
 html(el,'<canvas></canvas><div class="title"><code></code><h2></h2></div><div class="details"></div><div class="desc"></div><div class="zoom"></div>');
 $('stage').append(el);const c=el.querySelector('canvas');
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId,0];rotating=false;mark($('turn'),false)};
 c.onpointermove=e=>{if(!drag||e.pointerId!==drag[2])return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];cam.yaw+=dx*.008;cam.pitch=clamp(cam.pitch+dy*.008,-1.56,1.56);drag=[e.clientX,e.clientY,e.pointerId,drag[3]+Math.abs(dx)+Math.abs(dy)];soon()};
 c.onpointercancel=()=>drag=null;
 c.onpointerup=()=>drag=null;
 c.onwheel=e=>{
   e.preventDefault();const r=c.getBoundingClientRect(),z=clamp(cam.zoom*Math.exp(-e.deltaY*.0013),.48,9),m=z/cam.zoom;
   cam.dx=cam.dx*m+(m-1)*(2*(e.clientX-r.left)-r.width)/r.height;
   cam.dy=cam.dy*m+(m-1)*(1-2*(e.clientY-r.top)/r.height);cam.zoom=z;soon();
 };
 return {el,c,i,find:s=>el.querySelector(s)};
});
function soon(){if(!request)request=requestAnimationFrame(frameTick)}
function frameTick(now){
 request=0;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
 if(rotating)cam.yaw+=dt*.236;
 if(running){t=clamp(t+dir*dt*.27);if(t===0||t===1){running=false;dir*=-1}}
 gap+=clamp(separate-gap,-dt*.486,dt*.486);
 gear+=clamp(landing-gear,-dt*.684,dt*.684);
 draw();
 if(rotating||running||Math.abs(gap-separate)>.0001||Math.abs(gear-landing)>.0001)soon();
}
function draw(){
 for(const a of panes){
  if(a.el.hidden)continue;
  if(!a.studio)a.studio=makeStudio(a.c);
  const k=mode===3?a.i:part;
  const key=[k,a.school,mode===1].join('/');
  if(a.key!==key){a.studio.upload({visitor:k,school:a.school,docked:mode===1});a.key=key}
  const h=a.c.clientHeight,w=a.c.clientWidth,aspect=w/h;
  const span=mode===1?Math.max(6.07,9.97/aspect):Math.max([2.47,2.04,1.97,2.48][k],[3.25,3.73,2.44,4.29][k]/aspect);
  const [yaw,pitch,roll]=mode===3?[[2.6,.72,.01],[2.096,.714,.049],[2.604,.65,.03],[2.156,.716,-.065]][k]:[0,0,0];
  a.studio.draw({...cam,yaw:cam.yaw+yaw,pitch:cam.pitch+pitch,roll:cam.roll+roll,span,t,gap:smooth(gap),gear,sky,padding:mode===3?1.12:Math.max(mode===2?1.2:1.116,1+58/h),radius:mode===1?19:[7.55,7.5,4.4,8.3][k]});
  a.find('.zoom').textContent=cam.zoom.toFixed(1)+'×';
 }
 $('range').value=Math.round(t*1000);$('value').value=Math.round(t*100)+'%';
 $('play').textContent=running?'Pause':mode===3?(dir<0?'Stow all':'Deploy all'):part%2?dir<0?'Close':'Open':dir<0?'Retract':'Deploy';
}
function reset(){
 const [yaw,pitch,roll]=mode===3?[0,0,0]:mode===1?[.61,.683,-.223]:mode===2?[[2.67,.64,.1],[2.784,.68,-.09],[2.794,.716,-.205],[2.947,.789,.135]][part]:
 [[2.55,.679,.031],[2.102,.7,.088],[2.53,.646,-.254],[2.255,.731,.014]][part];
 Object.assign(cam,{yaw,pitch,roll,dx:0,dy:0,zoom:1});soon();
}
function update(resetView=true){
 running=rotating=false;mark($('turn'),false);
 if(mode!==1)separate=gap=0;
 if(mode===1||mode===3)landing=gear=0;
 $('family').hidden=mode===3;
 $('stage').classList.toggle('fleet',mode===3);
 $('stage').classList.toggle('compare',mode===2);setBar('modes',mode);setBar('sky',sky?0:1);
 setBar('catalog',mode===3?-1:part);
 $('gear').hidden=mode===1||mode===3||![0,3].includes(part);$('gear').textContent=gearLabel();
 $('split').hidden=mode!==1;$('split').textContent=separate?'Dock':'Undock';
 $('label').textContent=mode===3?'Mechanisms':catalog[part][2];
 $('family').innerHTML=mode===2?'<option value="0">Cape · Steppe · Arsenal</option><option value="1">Coastal · Mountain · Isle</option>':
   schools.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');
 $('family').value=mode===2?+other:school;
 for(const a of panes){
  const i=a.i,k=mode===3?i:part;a.el.hidden=i>=[1,1,3,4][mode];if(a.el.hidden)continue;
  const n=a.school=mode===3?home[i]:mode===2?i+(other?3:0):school;
  const title=variants[k][n];
  a.el.style.setProperty('--tone',paint[n]);
  a.find('h2').textContent=title;
  a.find('code').textContent=schools[n]+' / '+catalog[k][0];
  a.find('.details').innerHTML=mode===1?'MERIDIAN<br>HABITAT PORT':'VEHICLE 0'+(part+1)+' / 04';
  a.find('.desc').textContent=mode===2?'':mode===1?'Meridian  ·  International station':[
   'Return capsule with a detachable service module.',
   'Pressurized forward hold and an exposed freight deck.',
   'Twin articulated graspers for moving station modules.',
   'Swept wings, a split cargo bay and retractable gear.'
  ][part];
  a.c.setAttribute('aria-label',title+' interactive 3D view');
 }
 if(resetView)reset();else soon();
}
function gearLabel(){return part===3?(landing?'Raise gear':'Lower gear'):(landing?'Reattach':'Separate')}
function switchMode(k){if(k===2)other=school>=3;sky=k<2;mode=k;update()}
function choose(k){part=k;landing=gear=0;if(mode===3){mode=0;sky=true}if(mode!==2)school=home[k];t=1;dir=-1;update()}
for(const [i,[name,,,d]] of catalog.entries()){
 const b=document.createElement('button');
 html(b,'<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="'+d+'"/></svg>'+name);
 b.onclick=()=>choose(i);$('catalog').appendChild(b);
}
for(const [i,b] of [...$('modes').children].entries())b.onclick=()=>switchMode(i);
for(const [i,b] of [...$('sky').children].entries())b.onclick=()=>{sky=!i;setBar('sky',i);soon()};
$('family').onchange=e=>{if(mode===2)other=!!+e.target.value;else school=+e.target.value;update(false)};
$('split').onclick=()=>{separate=1-separate;$('split').textContent=separate?'Dock':'Undock';soon()};
$('gear').onclick=()=>{landing=1-landing;$('gear').textContent=gearLabel();soon()};
$('turn').onclick=()=>{rotating=!rotating;mark($('turn'),rotating);soon()};
$('play').onclick=()=>{if(t>=1)dir=-1;if(t<=0)dir=1;running=!running;soon()};
$('range').oninput=e=>{running=false;t=+e.target.value/1000;dir=t>.5?-1:1;soon()};

$('reset').onclick=reset;
window.addEventListener('resize',soon);
window.addEventListener('error',e=>{$('err').hidden=false;$('err').textContent=e.message});
update();
