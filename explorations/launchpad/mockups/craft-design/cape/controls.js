const views=[
  ['Pad','Launch complex 07',[0,23,0],-.734,.224,112,39],
  ['Aerial','The Cape peninsula',[-8,5,-27],-.83,.581,284,43],
  ['Tower','Access bridges',[4,31,0],-.76,.139,33,46],
  ['Yard','Service yard',[-15,14,-23],-1.89,.36,145,44],
  ['Ground','From the apron',[1,19,0],-.367,-.336,52,62],
  ['Hangar','Assembly & rollout',[-7,17,-97],.62,.34,114,43],
  ['Pier','Harbour approach',[53,13,2],1.84,.288,209,43]
];
function start(){
  const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
  const params=new URLSearchParams(location.search),has=k=>params.has(k),clean=has('clean');
  let cur=clamp(+params.get('view')||0,0,views.length-1)|0,pan=null,spin=false,request=0,last=0;
  const cam={mode:clamp(+params.get('mode')||0,0,2)|0,ship:!has('empty'),service:has('near')?1:0,release:has('clear')||has('empty')?1:0};
  const studio=capeStudio(canvas);
  const add=(id,text,cb)=>{const b=document.createElement('button');b.textContent=text;b.onclick=cb;$(id).append(b)};
  function selected(b,on){b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
  function refresh(){
    [...$('cams').children].forEach((b,i)=>selected(b,cur===i));
    [...$('light').children].forEach((b,i)=>selected(b,cam.mode===i));
    selected($('arms'),cam.release===0);selected($('vehicle'),cam.ship);selected($('turn'),spin);
    $('rail').value=cam.service*100;
    $('caption').textContent=views[cur][1];$('number').textContent='CAPE   /   VIEW 0'+(cur+1);
  }
  function setView(i){
    cur=i;const [,,center,yaw,pitch,distance,fov]=views[i];
    Object.assign(cam,{center:center.slice(),yaw,pitch,distance,fov});spin=false;refresh();update()
  }
  function update(){if(!request)request=requestAnimationFrame(draw)}
  function draw(t){
    request=0;
    if(spin){cam.yaw+=Math.min((t-last)*.000153,.026);last=t;update()}
    cam.pitch=clamp(cam.pitch,Math.asin(clamp((1.66-cam.center[1])/cam.distance,-.992,.997)),1.55);
    studio.draw(cam);
  }
  views.forEach(([name],i)=>add('cams',name,()=>setView(i)));
  ['Day','Sunset','Night'].forEach((v,i)=>add('light',v,()=>{cam.mode=i;refresh();update()}));
  $('reset').onclick=()=>setView(cur);
  $('turn').onclick=()=>{spin=!spin;last=performance.now();refresh();update()};
  $('vehicle').onclick=()=>{cam.ship=!cam.ship;cam.release=+!cam.ship;refresh();update()};
  $('arms').onclick=()=>{cam.release=1-cam.release;refresh();update()};
  $('rail').oninput=e=>{cam.service=e.target.value/100;update()};
  function hide(on){document.body.classList.toggle('clean',on);$('clear').textContent=on?'Show UI':'Hide UI';update()}
  $('clear').onclick=()=>hide(!document.body.classList.contains('clean'));
  window.onkeydown=e=>{if(e.key==='Escape')hide(false);if(e.key==='h')$('clear').click()};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pan=[e.clientX,e.clientY,e.shiftKey||e.button===2];spin=false;refresh()};
  canvas.onpointermove=e=>{
    if(!pan)return;
    const dx=e.clientX-pan[0],dy=e.clientY-pan[1];pan[0]=e.clientX;pan[1]=e.clientY;
    if(pan[2]){
      const a=cam.yaw,v=cam.pitch,k=cam.distance*.88/canvas.clientHeight;
      cam.center=plus(cam.center,times([-cos(a)*dx-sin(a)*sin(v)*dy,cos(v)*dy,sin(a)*dx-cos(a)*sin(v)*dy],k));
      cam.center[1]=clamp(cam.center[1],1.7,124);
    }else{cam.yaw-=dx*.006;cam.pitch+=dy*.005}
    update()
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>pan=null;
  canvas.onwheel=e=>{e.preventDefault();cam.distance=clamp(cam.distance*Math.exp(e.deltaY*.001),6,560);update()};
  canvas.ondblclick=()=>setView(cur);
  new ResizeObserver(update).observe(canvas);
  hide(clean);setView(cur);
}
try{start()}catch(e){document.getElementById('err').textContent=e.message;throw e}
