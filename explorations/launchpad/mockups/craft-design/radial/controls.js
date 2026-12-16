const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const schools=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const paint=['#ff9e63','#c0d7ac','#ffce7b','#65def7','#ffb969','#84f0d0'];
const names=['Twin yoke','Cross pin','Open truss','Swept arch','Fork brace','Split rail'];
const details=['Paired hinges with orange pivot caps','Crossed links on a common pivot','Open lattice with a central sleeve','Swept white arches with blue edges','Twin diagonal links on a single foot','Copper ribs and a narrow waist'];
let mode=clamp(+(query.get('view')??1)|0,0,2),compare=1,school=0,t=0,target=0,rotating=false,drag,request=0,last=0;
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
 c.onpointerup=()=>{if(drag&&drag[3]<5&&compare===2){school=panes[i].school;layout(0)}drag=null};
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
 t+=clamp(target-t,-dt*1.09,dt*1.09);draw();
 if(rotating||Math.abs(target-t)>.0001)soon()
}
function draw(){
 for(const a of panes){
  if(a.el.hidden)continue;
  if(!a.studio)a.studio=makeStudio(a.c);
  const key=[!!mode,a.school,a.stock].join('/');
  if(a.key!==key){a.studio.upload({mounted:!!mode,school:a.school,stock:a.stock});a.key=key}
  const h=a.c.clientHeight,w=a.c.clientWidth,aspect=w/h;
  const span=mode===2?Math.max(1.02,(1.56+t*.354)/aspect):mode===1?Math.max(.375,(.302+t*.37)/aspect):Math.max(.333,.306/aspect);
  a.studio.draw({...cam,focus:O,span:span*Math.max(1,462/h),t:mode?t:0,gap:0,sky:false,radius:mode?1.97:.365});
  a.find('.zoom').textContent=cam.zoom.toFixed(1)+'×';
 }
 $('range').value=Math.round(t*1000);$('value').value=Math.round(t*100)+'%';
 $('play').textContent=target>.5?'Fit tanks':'Spread';
}
function reset(){
 const [yaw,pitch]=[[.335,.235],[.108,.11],[.195,.244]][mode];
 Object.assign(cam,{yaw,pitch,dx:0,dy:0,zoom:1});soon()
}
function update(reframe=true){
 rotating=false;mark($('turn'),false);
 $('stage').classList.toggle('compare',!!compare);setBar('modes',mode);setBar('compare',compare);
 $('action').hidden=mode===0;
 for(const a of panes){
  a.el.hidden=a.i>compare;
  if(a.el.hidden)continue;
  const k=a.school=compare===2?Math.floor(school/3)*3+a.i:school;
  a.stock=compare===1&&a.i===0;
  a.el.style.setProperty('--tone',a.stock?'#e0c064':paint[k]);
  a.find('code').textContent=a.stock?'Legacy / Radial decoupler':schools[k]+' / Design 0'+(k+1);
  a.find('h2').textContent=a.stock?'Original mount':names[k];
  a.find('.desc').textContent=a.stock?'Single box with painted hazard stripes':details[k];
  a.find('.details').innerHTML='RADIAL DECOUPLER<br>0.40 m HIGH';
  a.el.title=compare===2?'Click to inspect '+schools[k]:'';
  a.c.setAttribute('aria-label',a.stock?'Original mount':schools[k]+' '+names[k])
 }
 for(const [k,b] of [...$('catalog').children].entries()){
  mark(b,k===school);
  b.classList.toggle('grouped',compare===2&&k!==school&&Math.floor(k/3)===Math.floor(school/3));
 }
 if(reframe)reset();else soon();
}
function view(v){mode=v;t=target=0;update()}
function layout(v){compare=v;update(false)}
function select(n){school=n;update(false)}
for(const [i,name] of schools.entries()){
 const b=document.createElement('button');b.style.setProperty('--tone',paint[i]);html(b,'<i style="background:var(--tone)"></i>'+name);
 b.onclick=()=>select(i);$('catalog').appendChild(b);
}
for(const [i,b] of [...$('modes').children].entries())b.onclick=()=>view(i);
for(const [i,b] of [...$('compare').children].entries())b.onclick=()=>layout(i);
$('front').onclick=()=>{reset();cam.yaw=cam.pitch=0;rotating=false;mark($('turn'),false)};
$('turn').onclick=()=>{rotating=!rotating;mark($('turn'),rotating);soon()};
$('play').onclick=()=>{target=target>.5?0:1;soon()};
$('range').oninput=e=>{target=t=+e.target.value/1000;soon()};
$('reset').onclick=()=>{rotating=false;mark($('turn'),false);reset()};
window.addEventListener('resize',soon);
window.addEventListener('error',e=>{$('err').hidden=false;$('err').textContent=e.message});
update();
