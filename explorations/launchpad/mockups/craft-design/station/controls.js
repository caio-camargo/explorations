const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const schools=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const paint=['#ff9e63','#c0d7ac','#ffce7b','#65def7','#ffb969','#84f0d0'];
const catalog=[
 ['Habitat','Three berths, a window belt and paired radiators.','Crew quarters','M9 3h10v4l3 2v12l-3 2v3H9v-3l-3-2V9l3-2z M6 12h16M6 17h16M11 12v5m6-5v5'],
 ['Laboratory','External experiment racks on a thermal blanket, with a dedicated observation port.','Research','M9 3h10v4l3 2v12l-3 2v3H9v-3l-3-2V9l3-2z M4 13h6v7H4z M18 13h6v7h-6z M12 9h4v3h-4z'],
 ['Node','Six docking faces connect the pressurized modules and the two power trusses.','Junction','M10 2h8v5l3 3h5v8h-5l-3 3v5h-8v-5l-3-3H2v-8h5l3-3z M10 12l2-2h4l2 2v4l-2 2h-4l-2-2z'],
 ['Cupola','A ring of hinged shutters opens around the sloping windows.','Lookout','M4 22h20v4H4z M6 22v-6l5-9h6l5 9v6M6 16h16M10 16l3-9m5 9-3-9M10 5h8'],
 ['Airlock','An outward-opening hatch, external canisters and handholds.','Crew access','M8 25V11l3-5h6l3 5v14z M10 3h8M8 11h12M5 13v9M23 13v9M12 14h4v5h-4z'],
 ['Solar truss','Four solar blankets unfold in linked sections along the lattice.','Power','M2 13h24v2H2z M5 3h7v22H5zM16 3h7v22h-7zM5 8h7m4 0h7M5 20h7m4 0h7'],
 ['Robotic arm','An articulated shoulder, elbow and wrist carry a three-finger gripper.','Handling','M2 25h9l-2-4H4z M6 21l5-14 11 7M19 15l2 5 4-2 1-4-4-1M9 5l2-2 3 2-2 4-4-1z']
];
const built=[0,1,6],motion=['','','','Shutters','Hatch','Arrays','Reach'],cameras=[
 [[0,1.6,0],2.28,1.17,-.51,.208],[[0,1.6,0],2.28,1.17,-.52,.242],[[0,0,0],1.61,1.31,-.58,.48],
 [[0,.69,0],1.42,1.46,-.427,.37],[[0,1.146,0],1.812,1.05,-.635,.35],[[0,3.86,0],5.55,5.49,-.15,.13],
 [[.24,1.65,0],2.72,2.24,-.32,.175]
];
let mode=clamp(+query.get('mode')|0,0,2),part=clamp(+query.get('part')|0,0,6),school=-1,old=false,other=false,sky=mode===0;
let t=1,gap=0,rotating=false,running=false,separate=0,drag,request=0,last=0,dir=-1;
const cam={yaw:0,pitch:0,roll:0,dx:0,dy:0,zoom:1,lit:-1};
function mark(b,on){b.classList.toggle('sel',on);b.setAttribute('aria-pressed',on)}
function setBar(id,v){for(const [i,b] of [...$(id).children].entries())mark(b,i===v)}
function html(el,s){el.innerHTML=s}
const panes=[0,1,2].map(i=>{
 const el=document.createElement('article');
 html(el,'<canvas></canvas><div class="title"><code></code><h2></h2></div><div class="details"></div><div class="desc"></div><div class="zoom"></div>');
 $('stage').append(el);const c=el.querySelector('canvas');
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId,0];rotating=false;mark($('turn'),false)};
 c.onpointermove=e=>{if(!drag||e.pointerId!==drag[2])return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];cam.yaw+=dx*.008;cam.pitch=clamp(cam.pitch+dy*.008,-1.56,1.56);drag=[e.clientX,e.clientY,e.pointerId,drag[3]+Math.abs(dx)+Math.abs(dy)];soon()};
 c.onpointercancel=()=>drag=null;
 c.onpointerup=e=>{
   if(drag&&drag[3]<5&&!mode){
    const rect=c.getBoundingClientRect(),pick={x:e.clientX-rect.x,y:e.clientY-rect.y};
    draw(pick);
    if(pick.id>=0&&pick.id<catalog.length)choose(pick.id);
   }
   drag=null;
 };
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
 gap+=clamp(separate-gap,-dt*1.35,dt*1.35);draw();
 if(rotating||running||Math.abs(gap-separate)>.001)soon()
}
function draw(pick=null){
 for(const a of panes){
  if(a.el.hidden)continue;
  if(!a.studio)a.studio=makeStudio(a.c);
  const key=[mode,part,a.school,old].join('/');
  if(a.key!==key){a.studio.upload({kind:mode?part:-1,school:a.school,stock:old});a.key=key}
  const aspect=a.c.clientWidth/a.c.clientHeight;
  const [focus,v,h]=mode?cameras[part]:[[0,0,0],5.22+gap*.93,9.48+gap*2.21];
  const span=Math.max(v,h/aspect)*Math.max(1,417/a.c.clientHeight);
  a.studio.draw({...cam,focus,span,t,gap,sky,radius:mode?[3.6,3.6,1.32,1.8,2.74,9.35,4.1][part]:12.4},pick);
  a.find('.zoom').textContent=cam.zoom.toFixed(1)+'×';
 }
 $('range').value=Math.round(t*1000);$('value').value=Math.round(t*100)+'%';
 $('play').textContent=running?'Ⅱ Pause':mode&&part===4?dir<0?'Close hatch':'Open hatch':dir<0?'Retract':'Deploy';
}
function reset(){
 const [yaw,pitch,roll]=mode?[...cameras[part].slice(3),part===5&&mode===1?-.5:0]:[-.56,.727,.336];
 Object.assign(cam,{yaw,pitch,roll,dx:0,dy:0,zoom:1});soon();
}
function update(resetView=true){
 running=false;rotating=false;mark($('turn'),false);
 if(mode!==1||part>1)old=false;
 if(mode)separate=gap=0;

 $('split').textContent=separate?'Assemble':'Separate';
 $('stage').classList.toggle('compare',mode===2);setBar('modes',mode);setBar('sky',sky?0:1);
 setBar('catalog',mode?part:-1);
 $('original').hidden=mode!==1||part>1;mark($('original'),old);
 $('original').textContent=old?'Redesign':'In game';
 $('split').hidden=mode!==0;
 $('action').hidden=!!mode&&!motion[part];$('label').textContent=mode?motion[part]:'Deployables';
 $('family').innerHTML=mode===2?'<option value="0">Cape · Steppe · Coastal</option><option value="1">Mountain · Arsenal · Isle</option>':
   (mode?'':'<option value="-1">International</option>')+schools.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');
 if(mode===1&&school<0)school=[0,1,3,5,4,2,0][part];
 $('family').value=mode===2?+other:school;$('family').disabled=old;
 for(const a of panes){
  const i=a.i;a.el.hidden=mode!==2&&i>0;if(a.el.hidden)continue;
  const n=a.school=mode===2?(other?[4,2,5]:[0,1,3])[i]:school;
  const title=mode===0?'Meridian':mode===2?schools[n]:catalog[part][0];
  a.el.style.setProperty('--tone',old?'#cbd5df':paint[n]||'#ffa573');
  a.find('h2').textContent=title;
  a.find('code').textContent=mode===0?(schools[n]||'International')+' / Station 01':mode===2?catalog[part][0]+' / '+(i+1):old?'In game / Original':schools[n]+' / '+catalog[part][2];
  a.find('.details').innerHTML=mode?(old?'ORIGINAL':built.includes(part)?'REDESIGN':'NEW CONCEPT')+(part<=1?'<br>3.2 m × Ø 1.25 m':''):'07 MODULE TYPES<br>08 ASSEMBLIES';
  a.find('.desc').textContent=mode===0?'Select a module to inspect it.':mode===2?(built.includes(part)?'Redesign':'New concept')+' · '+catalog[part][2]:old?'Original mesh in studio lighting.':catalog[part][1];
  a.c.setAttribute('aria-label',title+' interactive 3D view');
 }
 if(resetView)reset();else soon();
}
function switchMode(k){if(k===0){school=-1;sky=true}else sky=false;mode=k;old=false;update()}
function choose(k){part=k;if(!mode){if(school===-1)school=[0,1,3,5,4,2,0][k];mode=1;sky=false}old=false;update()}
for(const [i,[name,,,d]] of catalog.entries()){
 const b=document.createElement('button');
 html(b,'<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="'+d+'"/></svg>'+name);
 b.onclick=()=>choose(i);$('catalog').appendChild(b);
}
for(const [i,b] of [...$('modes').children].entries())b.onclick=()=>switchMode(i);
for(const [i,b] of [...$('sky').children].entries())b.onclick=()=>{sky=!i;setBar('sky',i);soon()};
$('family').onchange=e=>{if(mode===2)other=!!+e.target.value;else school=+e.target.value;update(false)};
$('split').onclick=()=>{separate=1-separate;$('split').textContent=separate?'Assemble':'Separate';soon()};
$('turn').onclick=()=>{rotating=!rotating;mark($('turn'),rotating);soon()};
$('play').onclick=()=>{if(t>=1)dir=-1;if(t<=0)dir=1;running=!running;soon()};
$('range').oninput=e=>{running=false;t=+e.target.value/1000;dir=t>.5?-1:1;soon()};
$('original').onclick=()=>{old=!old;update(false)};
$('reset').onclick=reset;
window.addEventListener('resize',soon);
window.addEventListener('error',e=>{$('err').hidden=false;$('err').textContent=e.message});
update();
