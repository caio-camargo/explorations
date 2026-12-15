const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
const {schools,colors:palettes,types:views,names,briefs}=reference;
const state={school:clamp(+Q.get('school')|0,0,5),kind:clamp(+Q.get('view')|0,0,2),apron:Q.has('apron')};
const canvas=$('stage'),cam={zoom:1,t:state.apron?1:0,dx:0,dy:0,phase:0,sun:.663,lit:-1};
let studio,playing=false,orbit=false,queued=false,last=0,direction=1,planView=false;
const press=(el,v)=>el.setAttribute('aria-pressed',!!v);
function reset(){
  const k=state.kind;
  const span=k===2?[10.1,7.58,7.141,7.74,6.135,10.22][state.school]:k===1?4:5.83;
  const w=k===2?Math.max(span*1.08,7.14):k===1?5.79:8.05;
  Object.assign(cam,{yaw:planView?0:k===2?-.693:-.927,pitch:planView?PI/2:.472,
    radius:Math.max(w*1.36,9),dx:0,dy:0,zoom:1});
  orbit=false;press($('spin'),false);draw();
}
function draw(){if(!queued){queued=true;requestAnimationFrame(render)}}
function render(now){
  queued=false;
  const step=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(orbit)cam.yaw+=.193*step;
  const propellers=state.kind===2&&state.school>0&&(playing||orbit);
  if(propellers)cam.phase=(cam.phase+step*6.6)%TAU;
  if(playing){cam.t=clamp(cam.t+direction*step/4);if(cam.t===1||cam.t===0)playing=false}
  $('play').textContent=playing?'Pause':cam.t===1?'Retract':cam.t===0?'Extend':'Resume';
  $('motion').value=cam.t*1000;$('amount').value=Math.round(cam.t*100)+'%';
  $('status').textContent=cam.t===0?'Gear up':cam.t===1?'Gear down':cam.t<.147||cam.t>.851?'Bay doors':'Gear in transit';
  studio.draw(cam);
  if(orbit||playing)draw();
}
function update(){
  const {school:n,kind:k}=state;
  document.documentElement.style.setProperty('--mark','#'+palettes[n][1]);
  $('tag').textContent=schools[n]+'   /   '+views[k];
  $('subject').textContent=names[k][n];
  $('index').textContent='0'+(n+1)+' / 06';
  $('note').textContent='Flight series   /   '+String(6*k+n+1).padStart(2,'0');
  [$('name').textContent,$('caption').textContent]=briefs[k*6+n];
  for(const [id,v] of [['makers',n],['views',k]])[...$(id).children].forEach((b,i)=>press(b,i===v));
  cam.clouds=k===2;
  $('sky').textContent=k===2?'Clouds':'Orbit sky';
  press($('sky'),cam.sky);press($('terrain'),state.apron);
  studio.upload(state);draw();
}
for(const [id,list] of [['makers',schools],['views',views]])list.forEach((label,i)=>{
  const b=document.createElement('button');
  if(id==='makers'){
    b.innerHTML='<i></i>'+label+'<span class="counter">0'+(i+1)+'</span>';
    b.style.setProperty('--coat','#'+palettes[i][0]);b.style.setProperty('--accent','#'+palettes[i][1]);
    b.onclick=()=>{if(state.school!==i){state.school=i;reset();update()}};
  }else{b.textContent=label;b.onclick=()=>{changeView(i)} }
  $(id).append(b);
});
function changeView(k){
  state.kind=k;reset();update();
}
$('mode').onclick=()=>{planView=!planView;press($('mode'),planView);$('mode').textContent=planView?'3D view':'Plan view';reset()};
$('reset').onclick=reset;
$('motion').oninput=e=>{playing=false;cam.t=e.target.value/1000;draw()};
$('play').onclick=()=>{if(cam.t===1)direction=-1;else if(cam.t===0)direction=1;playing=!playing;last=0;draw()};
$('sun').oninput=e=>{cam.sun=Math.tan(e.target.value*PI/180)*.913;$('degrees').value=e.target.value+'°';draw()};
$('spin').onclick=()=>{orbit=!orbit;press($('spin'),orbit);last=0;draw()};
$('terrain').onclick=()=>{state.apron=!state.apron;if(state.apron){cam.sky=false;cam.t=1;playing=false}update()};
$('sky').onclick=()=>{cam.sky=!cam.sky;if(cam.sky){state.apron=false;cam.t=0;playing=false}update()};
$('save').onclick=()=>{
  studio.draw(cam);
  const a=document.createElement('a');a.download=schools[state.school]+'-'+views[state.kind]+'.png';
  a.href=canvas.toDataURL('image/png');a.click();
};
let drag=null;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];orbit=false;press($('spin'),false);
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onpointermove=e=>{
  if(!drag)return;
  const x=e.clientX-drag[0],y=e.clientY-drag[1];drag=[e.clientX,e.clientY];
  if(e.shiftKey||e.buttons===2){cam.dx-=x*2/canvas.clientHeight;cam.dy+=y*2/canvas.clientHeight}
  else{cam.yaw+=x*.009;cam.pitch=clamp(cam.pitch+y*.008,-1.48,1.48)}
  draw();
};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();cam.zoom=clamp(cam.zoom*Math.exp(-e.deltaY*.0013),.44,5.6);draw()};
canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='Home')reset();
  cam.yaw+=e.key==='ArrowRight'?.14:e.key==='ArrowLeft'?-.14:0;
  cam.pitch=clamp(cam.pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0),-1.48,1.48);
  cam.zoom=clamp(cam.zoom*(e.key==='+'?1.16:e.key==='-'?.86:1),.44,5.6);draw();
};
try{
  studio=makeStudio(canvas);changeView(state.kind);
  new ResizeObserver(draw).observe(canvas);
}catch(e){$('alert').textContent=e.message;throw e}
