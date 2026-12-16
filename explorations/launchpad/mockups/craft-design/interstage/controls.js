const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const schools=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const paint=['#ff9e63','#c0d7ac','#ffce7b','#65def7','#ffb969','#84f0d0'];
const names=['Enclosed','Open lattice','Adapter'];
const captions=['Ribbed panels and a bolted access cover','Petrel engine behind the open frame','Tapered panels and twin service lines'];
const icons=['M5 5h18v18H5z M5 8h18M5 19h18M8 8v11M11 8v11M17 8v11M20 8v11','M4 5h20v3H4z M4 20h20v3H4z M4 8l5 12 5-12 5 12 5-12','M9 4h10v3l6 13v4H3v-4L9 7z M9 7h10M3 20h22M12 7l-2 13M16 7l2 13'];
let mode=clamp(+query.get('view')|0,0,3),school=-1,kind=1,t=0,target=0,rotating=false,drag,request=0,last=0,engine=true;
const home=[0,5,3];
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
 c.onpointerup=()=>{if(drag&&drag[3]<5&&mode===0){kind=i;view(1)}drag=null};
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
 t+=clamp(target-t,-dt*.692,dt*.692);draw();
 if(rotating||Math.abs(target-t)>.0001)soon()
}
function draw(){
 for(const a of panes){
  if(a.el.hidden)continue;
  if(!a.studio)a.studio=makeStudio(a.c);
  const stack=mode===3;
  const key=[stack,a.kind,a.school,a.stock,engine].join('/');
  if(a.key!==key){a.studio.upload({stack,kind:a.kind,school:a.school,stock:a.stock,engine});a.key=key}
  const h=a.c.clientHeight,w=a.c.clientWidth,aspect=w/h,f=smooth(t);
  const adapter=a.kind===2;
  const y=stack?1.375+.8*f:adapter?.75:.625+(engine?.734:.117)*f;
  const span=stack?Math.max(2.16+1.57*f,1.45/aspect):
     adapter?Math.max(1.40+.35*f,1.493/aspect):Math.max(1.095+(engine?1.221:.432)*f,.875/aspect);
  const room=Math.max(1,(mode===1?396:488)/h);
  const offset=mode===1||stack?0:.027*span;
  a.studio.draw({...cam,focus:[0,y+offset,0],span:span*room,t:f,sky:false,radius:stack?8.9:adapter?2.38:3.34});
  a.find('.zoom').textContent=cam.zoom.toFixed(1)+'×';
 }
 $('range').value=Math.round(t*1000);$('value').value=Math.round(t*100)+'%';
 $('play').textContent=target>.5?'Assemble':'Explode';
}
function reset(){
 const [yaw,pitch]=mode===3?[-.478,.124]:[-.407,.245];
 Object.assign(cam,{yaw,pitch,roll:0,dx:0,dy:0,zoom:1});soon()
}
function update(reframe=true){
 rotating=false;mark($('turn'),false);
 $('stage').classList.toggle('compare',mode!==1);setBar('modes',mode);
 $('school').value=school;
 $('engine').disabled=mode===3||mode!==0&&kind===2;
 mark($('engine'),mode===3||engine&&(mode===0||kind!==2));
 $('engine').title='Show or hide the Petrel engine';
 $('catalog').hidden=mode===3;
 setBar('catalog',mode===0?-1:kind);
 for(const a of panes){
  const i=a.i;
  a.el.hidden=i>=[3,1,2,3][mode];
  if(a.el.hidden)continue;
  const k=a.kind=mode===0?i:mode===3?(i===2?1:0):kind;
  const n=a.school=school<0?home[k]:school;
  a.stock=(mode===2||mode===3)&&i===0;
  a.el.style.setProperty('--tone',a.stock?'#c3d0e1':paint[n]);
  const title=a.stock?mode===3?'Original stack':k===2?'Original adapter':'Original interstage':names[k];
  const subtitle=mode===3?'Lunar':k===2?'2.5 → 1.25 m':'Interstage';
  a.find('code').textContent=(a.stock?'Legacy':schools[n])+' / '+subtitle;
  a.find('h2').textContent=title;
  a.find('.desc').textContent=mode===3?(a.stock?'Original interstage and adapter':k?'Lattice and tapered adapter':'Ribbed shell and tapered adapter'):a.stock?(k===2?'Original tapered shell':'Original shell and separation band'):!engine&&k===1?'Open frame with alternating braces':captions[k];
  a.find('.details').innerHTML=k===2?'Ø 2.50 → 1.25 m<br>1.50 m HIGH':'Ø 1.25 m CLASS<br>1.25 m HIGH';
  a.el.title=mode===0?'Click to inspect '+names[k]:'';
  a.c.setAttribute('aria-label',title+' · '+schools[n]);
 }
 if(reframe)reset();else soon();
}
function view(v){mode=v;update()}
function choose(k){kind=k;if(mode===0)mode=1;update()}
for(const [i,name] of names.entries()){
 const b=document.createElement('button');
 html(b,'<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+['Enclosed shell','Open lattice','Adapter'][i]);
 b.onclick=()=>choose(i);$('catalog').appendChild(b)
}
for(const [i,b] of [...$('modes').children].entries())b.onclick=()=>view(i);
for(const [i,name] of schools.entries())$('school').add(new Option(name,i));
$('school').onchange=e=>{school=+e.target.value;update(false)};
$('engine').onclick=()=>{engine=!engine;update(false)};
$('front').onclick=()=>{reset();cam.yaw=cam.pitch=0;rotating=false;mark($('turn'),false)};
$('turn').onclick=()=>{rotating=!rotating;mark($('turn'),rotating);soon()};
$('play').onclick=()=>{target=target>.5?0:1;soon()};
$('range').oninput=e=>{target=t=+e.target.value/1000;soon()};
$('reset').onclick=()=>{rotating=false;mark($('turn'),false);reset()};
window.addEventListener('resize',soon);
window.addEventListener('error',e=>{$('err').hidden=false;$('err').textContent=e.message});
update();
