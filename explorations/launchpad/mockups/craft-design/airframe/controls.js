const $=id=>document.getElementById(id);
const {slots,variants,colors,schools,presets,codes,decode,encode}=reference;
const state={...(decode(location.hash.slice(1))||decode(codes[0])),solo:-1};
const cam={zoom:1,t:0,dx:0,dy:0,phase:0,sun:.714,lit:-1,gap:0,radius:15};
const canvas=$('stage'),past=[],future=[],selectors=[];
let chosen=0,view=0,studio,queued=false,last=0,spin=false,gear=0,gap=0,flash=0;
const press=(el,v)=>el.setAttribute('aria-pressed',!!v);
function draw(){if(!queued){queued=true;requestAnimationFrame(render)}}
function render(time){
  queued=false;
  const dt=last?Math.min(.1,(time-last)/1000):0;last=time;
  if(spin){cam.yaw+=dt*.209;cam.phase=(cam.phase+dt*6.3)%TAU}
  const approach=(v,target,speed)=>v+clamp(target-v,-dt*speed,dt*speed);
  cam.t=approach(cam.t,gear,.486);
  cam.gap=approach(cam.gap,gap,1.17);
  const percent=Math.round(cam.gap*100);
  $('gap').value=percent;$('amount').textContent=percent+'%';
  $('gear').textContent=gear?'Gear up':'Gear down';
  $('explode').textContent=gap?'Assemble':'Explode';
  press($('explode'),gap>0);
  $('status').textContent=state.solo>=0?'Part view':(cam.gap>0?'Exploded view':'Assembled')+'  /  '+(cam.t===1?'Gear down':cam.t===0?'Gear up':'In transit');
  studio.draw(cam);
  if(spin||cam.t!==gear||cam.gap!==gap)draw();
}
function reset(k=0){
  view=k;spin=false;press($('spin'),false);
  Object.assign(cam,{yaw:[-.868,0,-Math.PI/2][k],pitch:[.405,Math.PI/2,0][k],dx:0,dy:0,zoom:1});
  [...$('views').children].forEach((b,i)=>press(b,i===k));
  draw();
}
function notify(s){$('tip').textContent=s}
function title(){
  const n=codes.indexOf(encode(state)),id=state.solo;
  $('tag').textContent=id>=0?slots[id]+'  /  '+schools[state.school]:schools[state.school]+'  /  '+(n<0?'Custom build':'Strata series');
  $('subject').textContent=id>=0?variants[id][state.parts[id]]:n<0?'Assembly '+encode(state):presets[n];
}
function indicate(id){
  clearTimeout(flash);cam.lit=state.solo<0?id:-1;draw();
  flash=setTimeout(()=>{cam.lit=-1;draw()},640);
}
function select(id,show=true){
  chosen=id;
  selectors.forEach((el,i)=>el.closest('.part').classList.toggle('active',i===id));
  $('solo').disabled=id===5&&state.parts[5]===6;
  if(state.solo>=0&&state.solo!==id){
    state.solo=$('solo').disabled?-1:id;
    sync();
  }
  if(show)indicate(id);
}
function sync(){
  const code=encode(state),scheme=state.school;
  if(state.solo===4)cam.t=gear=1;
  if(state.solo===5&&state.parts[5]===6)state.solo=-1;
  $('code').value=code;
  if(location.hash.slice(1)!==code)location.replace('#'+code);
  $('preset').value=String(codes.indexOf(code));
  document.documentElement.style.setProperty('--mark','#'+colors[scheme][1]);
  $('maker').textContent=schools[scheme];
  [...$('colors').children].forEach((b,i)=>press(b,i===scheme));
  selectors.forEach((el,i)=>el.value=state.parts[i]);
  $('solo').disabled=chosen===5&&state.parts[5]===6;
  $('solo').textContent=state.solo>=0?'Show assembly':'Isolate part';
  $('explode').disabled=$('gap').disabled=state.solo>=0;
  $('gear').disabled=state.solo>=0&&state.solo!==4;
  $('undo').disabled=!past.length;$('redo').disabled=!future.length;
  cam.clouds=state.parts[2]!==0;
  title();studio.upload(state);draw();
}
function change(next){
  if(encode(next)!==encode(state)){
    past.push(encode(state));if(past.length>100)past.shift();future.length=0;
    Object.assign(state,next);
  }
  notify('Keep the seven digits to rebuild this aircraft.');sync();
}
function restore(from,to){
  if(!from.length)return;
  to.push(encode(state));Object.assign(state,decode(from.pop()));sync();
}
$('undo').onclick=()=>restore(past,future);
$('redo').onclick=()=>restore(future,past);
function loadBuild(code){
  const next=decode(code);
  if(!next){notify('Use 1–6 for each digit. Nacelles also accept 7.');return}
  state.solo=-1;change(next);reset();
}
$('load').onclick=()=>loadBuild($('code').value);
$('code').onkeydown=e=>{if(e.key==='Enter')$('load').click()};
$('copy').onclick=async()=>{
  $('code').value=encode(state);
  try{await navigator.clipboard.writeText(encode(state));notify('Copied the current aircraft code.')}
  catch{$('code').select();notify('Code selected. Press Ctrl+C to copy.')}
};
$('preset').add(new Option('Custom build',-1));$('preset').options[0].disabled=true;
presets.forEach((name,i)=>$('preset').add(new Option(name,i)));
$('preset').onchange=e=>loadBuild(codes[e.target.value]);
['3D','Plan','Side'].forEach((label,i)=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>reset(i);$('views').append(b);
});
const icons=['M2 19L5 14L13 11L17 6H23L29 10V19ZM13 11H29M21 6L20 11','M3 7H29V19H3ZM7 7V19M25 7V19M11 10H14M18 10H21M3 15H29','M2 19L10 12L14 5H18L22 12L30 19H24L16 15L8 19ZM16 5V14','M3 17L13 12L20 4H25L23 14L29 19L15 17L6 21ZM13 12L23 14','M6 4H25M14 4L16 17M20 4L17 12M13 17a4 4 0 1 0 0 .1M27 17a4 4 0 1 0 0 .1M13 16H19','M7 7H20L29 10V16L20 19H7C1 19 1 7 7 7ZM8 7C13 7 13 19 8 19M23 8V18'];
slots.forEach((name,i)=>{
  const row=document.createElement('div');row.className='part';
  row.innerHTML='<div class="side"><svg viewBox="0 0 32 26" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg><label><small>'+name+'</small><select aria-label="'+name+'"></select></label></div>';
  const el=row.querySelector('select');selectors.push(el);
  variants[i].forEach((text,j)=>el.add(new Option(text,j)));
  const choose=j=>{
    const parts=state.parts.slice();parts[i]=j;
    if(state.solo>=0)state.solo=i;
    change({parts,school:state.school});select(i);
  };
  el.onchange=e=>choose(+e.target.value);
  row.querySelector('.side').onpointerdown=()=>select(i);
  el.onfocus=()=>select(i,false);
  for(const d of [-1,1]){
    const b=document.createElement('button');b.textContent=d<0?'‹':'›';
    b.setAttribute('aria-label',(d<0?'Previous ':'Next ')+name);
    b.onclick=()=>choose((state.parts[i]+el.length+d)%el.length);row.append(b);
  }
  $('parts').append(row);
});
colors.forEach(([base,band,trim],i)=>{
  const b=document.createElement('button');b.title=schools[i];b.setAttribute('aria-label',schools[i]);
  b.style.cssText='--base:#'+base+';--band:#'+band+';--trim:#'+trim;
  b.onclick=()=>change({parts:state.parts,school:i});$('colors').append(b);
});
$('solo').onclick=()=>{
  state.solo=state.solo<0?chosen:-1;
  gap=cam.gap=0;
  if(state.solo===4)gear=cam.t=1;
  cam.lit=-1;reset();sync();
};
$('explode').onclick=()=>{gap=gap?0:1;draw()};
$('gap').oninput=e=>{gap=cam.gap=e.target.value/100;draw()};
$('gear').onclick=()=>{gear=1-gear;draw()};
$('spin').onclick=()=>{spin=!spin;press($('spin'),spin);draw()};
$('sky').onclick=()=>{cam.sky=!cam.sky;press($('sky'),cam.sky);draw()};
$('reset').onclick=()=>reset();
$('sun').oninput=e=>{cam.sun=Math.tan(e.target.value*PI/180)*.913;draw()};
$('save').onclick=()=>{
  cam.lit=-1;studio.draw(cam);
  const a=document.createElement('a');a.download='Strata-'+encode(state)+'.png';
  a.href=canvas.toDataURL('image/png');a.click();
};

let drag=null,down=null;
canvas.onpointerup=e=>{
  if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4||e.button!==0)return;
  const box=canvas.getBoundingClientRect(),pick={x:e.clientX-box.left,y:e.clientY-box.top};
  studio.draw(cam,pick);if(pick.id>=0&&pick.id<6)select(pick.id);
};
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);down=drag=[e.clientX,e.clientY];spin=false;press($('spin'),false);
};
canvas.onlostpointercapture=()=>{drag=down=null};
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
  studio=makeStudio(canvas);reset();sync();select(0,false);
  new ResizeObserver(draw).observe(canvas);
}catch(e){$('alert').textContent=e.message;throw e}
