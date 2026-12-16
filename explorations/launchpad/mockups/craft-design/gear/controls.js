'use strict';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
const info=[
 ['Heron','Cape','#ffa16f','Single strut · circular foot','Gold thermal wrap and a pair of slim braces.'],
 ['Cricket','Steppe','#dbbb79','Twin struts · stamped foot','An exposed red spring wraps the twin rails.'],
 ['Skate','Coastal','#6edcec','Enclosed strut · long runner','A white fairing and a curved, blue-edged shoe.'],
 ['Original leg','Legacy mesh','#adbed2','Original geometry · both end poses','The stowed block changes to a round pad on deployment.']
];
let active=Q.has('id')?clamp(+Q.get('id')|0,0,3):-1,ship=Q.has('lander'),angle=0,t=Q.has('fold')?0:1,anim=0,redraw=0,drag;
const view={zoom:1,dx:0,dy:0,lit:-1,sky:true,cut:false};
const cards=info.map(([name,school,tone,main,text],i)=>{
 const box=document.createElement('article');box.style.setProperty('--tone',tone);
 box.innerHTML='<canvas aria-label="'+school+' landing leg"></canvas><div class="label"><div class="num">'+(i===3?'—':'0'+(i+1))+'</div><div><code>'+school+'</code><strong>'+name+'</strong></div></div><button class="expand" title="Inspect design" aria-label="Inspect '+name+'">↗</button><div class="note"><b>'+main+'</b>'+text+'</div>';
 $('row').append(box);
 const c=box.querySelector('canvas');box.querySelector('button').onclick=()=>select(active===-1?i:-1);
 c.ondblclick=()=>orientation(0);
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId]};
 c.onpointerup=c.onpointercancel=()=>drag=null;
 c.onpointermove=e=>{if(!drag||e.pointerId!==drag[2])return;view.yaw+=(e.clientX-drag[0])*.009;view.pitch=clamp(view.pitch+(e.clientY-drag[1])*.008,-1.54,1.54);drag=[e.clientX,e.clientY,e.pointerId];drawSoon()};
 c.onwheel=e=>{e.preventDefault();const q=c.getBoundingClientRect(),z=clamp(view.zoom*Math.exp(-e.deltaY*.0012),.55,5),m=z/view.zoom;
   view.dx=m*view.dx+(m-1)*(2*(e.clientX-q.left)-q.width)/q.height;
   view.dy=m*view.dy+(m-1)*(1-2*(e.clientY-q.top)/q.height);view.zoom=z;drawSoon()};
 return {i,c,box,studio:null};
});
function drawSoon(){if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;paint()})}
function paint(){
 const f=smooth(t),pose=active===3?(t===0?0:1):f;
 for(const a of cards){
   if(a.box.hidden)continue;
   if(!a.studio){a.studio=makeStudio(a.c)}
   if(a.loaded!==ship){a.studio.upload({id:a.i,ship});a.loaded=ship}
   const aspect=a.c.clientWidth/a.c.clientHeight;
   const pivot=ship?[0,1.1,0]:[.152+.704*pose,.479-.455*pose,0];
   const span=ship?Math.max(2.46,(1.22+1.45*pose)/aspect):Math.max(1.045+.527*pose,(.57+.63*pose)/aspect);
   const visibleSpan=span*Math.max(1,405/a.c.clientHeight);
   a.studio.draw({...view,focus:pivot,t,span:visibleSpan});
 }
 $('range').value=Math.round(t*1000);$('amount').value=Math.round(t*100)+'%';
 $('play').textContent=anim?'Ⅱ Pause':t>.5?'▶ Retract':'▶ Deploy';
}
function mark(s,k){for(const b of $(s).children){const on=+b.dataset.k===k;b.classList.toggle('sel',on);b.setAttribute('aria-pressed',on)}}
function stop(){cancelAnimationFrame(anim);anim=0}
function set(v){stop();t=clamp(v);drawSoon()}
function select(i){
 stop();active=i;
 for(const a of cards){a.box.hidden=i<0?a.i===3:a.i!==i;
 const b=a.box.querySelector('button');b.textContent=i===-1?'↗':'↙';b.title=i===-1?'Inspect design':'Show all designs';b.setAttribute('aria-label',b.title)}
 mark('design',i);if(i===3)t=Math.round(t);$('range').disabled=i===3;$('play').hidden=i===3;
 $('caption').textContent=i===3?'Stock mesh · select either end pose':ship?'Reference lander · Pod / Tank 1 t / Wren · Four legs':'1.6 s deployment · Shared attachment and touchdown points';
 orientation(0);
}
function orientation(k){
 angle=k;mark('angle',k);
 [view.yaw,view.pitch]=[ship?[-.17,.20]:[-.61,.205],[0,.026],[ship?-.36:-.59,-.95]][k];
 Object.assign(view,{zoom:1,dx:0,dy:0});drawSoon()
}
function scene(i){ship=!!i;mark('scene',+ship);select(active)}
function play(){
 if(active===3){set(1-t);return}
 if(anim){stop();drawSoon();return}
 const dir=t>.5?-1:1,start=t,begin=performance.now();
 const tick=now=>{t=clamp(start+dir*(now-begin)/1000/reference.time);anim=(t===0&&dir<0||t===1&&dir>0)?0:requestAnimationFrame(tick);paint()};
 anim=requestAnimationFrame(tick);
}
for(const [name,fn] of [['angle',orientation],['design',select],['scene',scene]])for(const b of $(name).children)b.onclick=()=>fn(+b.dataset.k);
$('stow').onclick=()=>set(0);$('down').onclick=()=>set(1);$('range').oninput=e=>set(+e.target.value/1000);
$('reset').onclick=()=>orientation(0);$('play').onclick=play;
window.addEventListener('resize',drawSoon);
window.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)play()}});
window.addEventListener('error',e=>{$('issue').hidden=false;$('issue').textContent=e.message});
scene(+ship);
