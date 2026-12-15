'use strict';
const $=id=>document.getElementById(id);
window.addEventListener('error',e=>$('error').textContent=e.message);
const docs=[
  ['Iris','Cape','Petal-guided collar','#ff9257',
   'Three curved guides slip between the matching guides opposite. The sprung ring then draws both pressure faces together.',
   ['Service band','Wheel and transfer hatch','Pressure seals','Guide petals and springs','Locking pins']],
  ['Needle','Steppe','Probe and cone','#fabb61',
   'A narrow probe meets a broad receiving cone. The shaft retracts into the port as the two collars close. Switch to Receiver to inspect the funnel.',
   ['Insulated casing','Hatch plate','Contact ring','Probe and receiving cone','Overlapping locks']],
  ['Quay','Coastal','External clamp collar','#65dae0',
   'Four levers sweep over the rim of the other port. Moving the locks outside leaves a clear passage through the center.',
   ['Rail and casing','Wheel and transfer hatch','Pressure seals','Sliding collar','External clamps']]
];
const canvas=document.querySelector('canvas'),studio=makeStudio(canvas);
const opts=new URLSearchParams(location.search);
const design={id:0,mode:0,hatch:false};
const cam={dy:0,dx:0,t:0,zoom:1,pitch:.72,yaw:-.45,cut:false,lit:-1,sky:true,pair:false};
let direction=1,moving=0,spin=false,last=0,raf=0,selection=-1;
const pressed=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
const mark=(id,i)=>[...$(id).children].forEach((el,j)=>pressed(el,i===j));
function redraw(){if(!raf)raf=requestAnimationFrame(paint)}
function paint(now){
  const dt=Math.min(100,now-last);last=now;raf=0;
  if(spin)cam.yaw+=dt*.00037;
  if(moving){
    cam.t=clamp(cam.t+moving*dt/5250);
    if(cam.t<=0||cam.t>=1)moving=0;
  }
  $('progress').value=Math.round(cam.t*1000);
  $('phase').textContent=cam.t>=1?'Hard lock':cam.t>=.83?'Locking':cam.t>.535?'Drawing in':cam.t>=.48?'Soft capture':'Approach';
  $('play').textContent=moving?'Ⅱ Pause':cam.t>=1?'↶ Separate':cam.t>0?'▶ Continue':'▶ Dock pair';
  studio.draw(cam);
  if(spin||moving)redraw();
}
function orient(){
  spinning(false);
  Object.assign(cam,{dx:0,dy:0,zoom:1,pitch:cam.pair?.28:design.id===1?.55:.81,yaw:cam.pair?-.59:-.44});
  redraw();
}
function spinning(on){spin=on;pressed($('spin'),on);redraw()}
function highlight(i){cam.lit=i;mark('parts',i);redraw()}
function select(i){selection=selection===i?-1:i;highlight(selection)}
function rebuild(){studio.upload(design);redraw()}
function view(mode){
  moving=0;design.mode=mode;cam.pair=mode===2;
  mark('modes',mode);orient();rebuild();highlight(selection);
  $('front').textContent=cam.pair?'Side':'Face';
}
function choose(id){
  design.id=id;design.hatch=false;selection=-1;
  const [name,school,kind,color,text,components]=docs[id];
  document.documentElement.style.setProperty('--signal',color);
  $('name').textContent=name;$('school').textContent=school+' school';$('kind').textContent=kind;
  $('index').textContent='Study 0'+(id+1)+' / 03';$('copy').textContent=text;
  $('parts').replaceChildren();
  components.forEach((n,i)=>{
    const b=document.createElement('button');b.innerHTML='<span>0'+(i+1)+'</span>'+n;
    b.onclick=()=>select(i);b.onmouseenter=()=>highlight(i);b.onmouseleave=()=>highlight(selection);
    $('parts').append(b);
  });
  $('hatch').hidden=id===1;pressed($('hatch'),false);$('hatch').textContent='Remove hatch';
  mark('types',id);view(design.mode);
}
docs.forEach(([name],i)=>{
  const b=document.createElement('button');b.innerHTML='<span>0'+(i+1)+'</span>'+name;
  b.onclick=()=>choose(i);$('types').append(b);
});
[...$('modes').children].forEach((b,i)=>b.onclick=()=>view(i));
function seek(t){
  if(!cam.pair)view(2);
  moving=0;direction=1;cam.t=t;redraw();
}
$('progress').oninput=e=>seek(+e.target.value/1000);
document.querySelectorAll('#track button').forEach((b,i)=>b.onclick=()=>seek([0,.51,.83,1][i]));
$('play').onclick=()=>{
  if(!cam.pair)view(2);
  if(moving)moving=0;
  else {direction=cam.t>=1?-1:cam.t<=0?1:direction;moving=direction}
  last=performance.now();redraw();
};
$('spin').onclick=()=>spinning(!spin);
$('hatch').onclick=()=>{
  design.hatch=!design.hatch;pressed($('hatch'),design.hatch);
  $('hatch').textContent=design.hatch?'Fit hatch':'Remove hatch';rebuild();
};
$('reset').onclick=()=>{
  orient();cam.cut=false;pressed($('cut'),false);selection=-1;highlight(-1);
};
$('front').onclick=()=>{orient();cam.pitch=cam.pair?0:PI/2;cam.yaw=0;redraw()};
$('cut').onclick=()=>{cam.cut=!cam.cut;pressed($('cut'),cam.cut);redraw()};
const clean=()=>{document.body.classList.toggle('clean');redraw()};
$('clean').onclick=$('return').onclick=clean;
window.onkeydown=e=>{if(e.key==='Escape')$('sheet').hidden?clean():closeSheet()};
let drag;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);spinning(false);
  drag={...cam,x:e.clientX,y:e.clientY,pan:e.shiftKey};
};
canvas.onpointermove=e=>{
  if(!drag)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(drag.pan){cam.dx=drag.dx-x*2/canvas.clientHeight;cam.dy=drag.dy+y*2/canvas.clientHeight}
  else{cam.yaw=drag.yaw+x*.009;cam.pitch=clamp(drag.pitch+y*.009,-PI/2,PI/2)}
  redraw();
};
canvas.onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
    const hit={x:e.offsetX,y:e.offsetY};studio.draw(cam,hit);select(hit.id);
  }
  drag=null;
};
canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{
  e.preventDefault();const prev=cam.zoom;
  cam.zoom=clamp(prev*Math.exp(-e.deltaY*.001),.45,5);cam.dx*=cam.zoom/prev;cam.dy*=cam.zoom/prev;redraw();
};
new ResizeObserver(redraw).observe(canvas);
design.mode=[0,1,2][+opts.get('view')]||0;
cam.t=clamp(+opts.get('t')||0);cam.cut=opts.has('section');pressed($('cut'),cam.cut);
choose([0,1,2][+opts.get('port')]||0);
if(opts.has('clean'))clean();
if(opts.has('side'))$('front').click();
paint(performance.now());

// Contact sheet rendered from the live assemblies. Reuse one context and copy each
// completed frame to a canvas, so comparing six poses needs no extra WebGL contexts.
function closeSheet(){
  $('sheet').hidden=true;$('sheet').replaceChildren();redraw();
  $('lineup').focus();
}
function compare(){
  const sheet=$('sheet');
  moving=0;spinning(false);
  const header=document.createElement('header');
  header.innerHTML='<b>Docking ports &amp; collars</b><span class="spacer"></span><small>Launchpad · Design studies</small>';
  const back=document.createElement('button');back.textContent='Return to 3D';back.onclick=closeSheet;
  header.append(back);sheet.replaceChildren(header);sheet.hidden=false;if(!opts.has('compare'))back.focus();
  for(let id=0;id<3;id++){
    const [name,school,kind,color]=docs[id],article=document.createElement('article');
    article.style.setProperty('--signal',color);
    article.innerHTML='<div><small>0'+(id+1)+'</small><b>'+name+'</b><span>'+kind+'</span><span class="spacer"></span><small>'+school+'</small></div>';
    sheet.append(article);
    for(let row=0;row<2;row++){
      const mode=row?[2,1,2][id]:0,t=row?[.28,0,1][id]:0;
      if(row){
        const bar=document.createElement('div');
        bar.innerHTML='<small>'+['Approach','Receiving cone','Clamps locked'][id]+'</small>';
        article.append(bar);
      }
      const tile=document.createElement('button'),preview=document.createElement('canvas');
      tile.setAttribute('aria-label','Inspect '+name+' in 3D');
      tile.onclick=()=>{closeSheet();cam.t=t;cam.cut=false;pressed($('cut'),false);design.mode=mode;choose(id)};
      tile.append(preview);article.append(tile);
      canvas.style.width='486px';canvas.style.height=row?'273px':'385px';
      studio.upload({id,mode,hatch:false});
      studio.draw({dx:0,dy:0,zoom:row?1.025:1.065,pitch:row?[.2,.91,.15][id]:[.92,.51,.82][id],yaw:row?[-.55,-.46,-.26][id]:[-.43,-.55,-.52][id],pair:mode===2,t,cut:false,sky:true,lit:-1});
      preview.width=canvas.width;preview.height=canvas.height;
      preview.getContext('2d').drawImage(canvas,0,0);
    }
  }
  canvas.style.removeProperty('width');canvas.style.removeProperty('height');
  rebuild();
}
$('lineup').onclick=compare;
if(opts.has('compare'))compare();
