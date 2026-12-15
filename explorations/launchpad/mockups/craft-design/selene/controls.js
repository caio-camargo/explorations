const $=id=>document.getElementById(id);
const schools=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const palettes=[['eae5da','ff8753'],['93a189','ff6954'],['818257','ffc249'],['f1f4f2','64c7f9'],['b85c36','ffb641'],['343b4c','49d6ca']];
const fleet=[
 ['Tranquility','Peregrine','Hearth','Scout'],
 ['Dawn','Bellflower','Meadow','Marmot'],
 ['Bastion','Anvil','Foundry','Badger'],
 ['Tideland','Ray','Lagoon','Skiff'],
 ['High Pass','Kite','Cairn','Ibex'],
 ['Nightfall','Moth','Obsidian','Swift']
];
const notes=[
 ['Ivory shells, exposed gold insulation and orange handholds tie the three vehicles together.','An octagonal cabin overlooks a narrow porch. Four splayed legs leave the forward ladder clear.','Round windows run between the barrel ribs. Two folding solar wings flank the roof dish.','Two open seats, a roll bar and four wire wheels keep the deck easy to climb onto.'],
 ['Rounded shells and sage enamel carry from the lander to the circular shelter.','The spherical cabin sits on a tripod. Twin portholes, a red waist and exposed tanks mark the upper deck.','A low dome caps a drum of repeated portholes. The airlock projects past the window ring.','A six-wheel survey platform carries stereo cameras and a jointed sampling arm.'],
 ['Olive equipment boxes, heavy frames and yellow fittings make a modular field camp.','Twin front windows sit under a flat equipment roof. Boxed side racks shield the tanks.','External frames arch over a low, flat-roofed shelter with its service panels facing out.','Six wheels support the instrument deck. A short arm folds across the front bumper.'],
 ['Pale shells and blue glass give this compact camp a broad, low profile.','A panoramic window wraps around the shallow cabin. Broad pads support the four legs.','A ribbed white pressure barrel carries a central airlock and glazed end caps.','A wide windscreen wraps around the enclosed cab. Four outboard wheels leave the sides accessible.'],
 ['A tall lander and a two-level silhouette distinguish this terracotta and brass camp.','A narrow crown sits above long foil-wrapped tanks and a five-point stance.','A ring of high windows tops a ten-sided shelter with exposed vertical rails.','Six wheels and an open driving position give the crew a view of nearby rocks.'],
 ['Carbon cladding, copper frames and bright teal fittings stand out under low light.','A faceted cabin rests on six slender braces. The copper side racks repeat the taper of the upper deck.','Deep chamfers and copper frames divide the dark shell into equipment bays.','The six-wheel cab pairs a dark, split windscreen with an independent camera mast.']
];
const views=['Outpost','Lander','Habitat','Rover'];
const Q=new URLSearchParams(location.search);
const state={school:clamp(+Q.get('school')|0,0,5),kind:clamp(+Q.get('view')|0,0,3),person:!Q.has('solo'),surface:!Q.has('studio')};
const canvas=$('stage'),cam={zoom:1,t:1,dx:0,dy:0,sun:.663,lit:-1};
let studio,playing=false,orbit=false,queued=false,last=0;
const press=(el,v)=>el.setAttribute('aria-pressed',!!v);
function reset(){
  const k=state.kind;
  Object.assign(cam,{yaw:[-.274,-.55,-.561,-.626][k],pitch:[.407,.235,.292,.3][k],
    focus:[0,[1.347,2.42,2.009,1.204][k],0],radius:[10,5.9,6.39,4.5][k],
    span:[5.574,3.616,3.55,2.341][k],width:[9.604,4.252,5.58,3.625][k],dx:0,dy:0,zoom:1});
  orbit=false;press($('spin'),false);draw();
}
function draw(){
  if(!queued){queued=true;requestAnimationFrame(render)}
}
function render(now){
  queued=false;
  const step=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(orbit)cam.yaw+=.188*step;
  if(playing){cam.t=Math.min(1,cam.t+step/4.2);if(cam.t===1)playing=false}
  $('play').textContent=playing?'Pause':cam.t>=1?'Replay':'Play';
  $('motion').value=cam.t*1000;$('amount').value=Math.round(cam.t*100)+'%';
  studio.draw(cam);
  if(orbit||playing)draw();
}
function update(){
  const {school:n,kind:k}=state;
  document.documentElement.style.setProperty('--mark','#'+palettes[n][1]);
  $('tag').textContent=schools[n]+'   /   '+views[k];
  $('subject').textContent=fleet[n][k];
  $('index').textContent='0'+(n+1)+' / 06';
  $('note').textContent=['Surface team','Descent stage','Living quarters','Surface transport'][k];
  $('name').textContent=['Surface expedition','Crew lander','Surface habitat',n===1||n===2?'Survey rover':'Crew rover'][k];
  $('caption').textContent=notes[n][k];
  for(const [id,v] of [['makers',n],['views',k]])[...$(id).children].forEach((b,i)=>press(b,i===v));
  press($('crew'),state.person);press($('terrain'),state.surface);
  studio.upload(state);draw();
}
for(const [id,list] of [['makers',schools],['views',views]])list.forEach((label,i)=>{
  const b=document.createElement('button');
  if(id==='makers'){
    b.innerHTML='<i></i>'+label+'<span class="counter">0'+(i+1)+'</span>';
    b.style.setProperty('--coat','#'+palettes[i][0]);b.style.setProperty('--accent','#'+palettes[i][1]);
    b.onclick=()=>{if(state.school!==i){state.school=i;update()}};
  }else{b.textContent=label;b.onclick=()=>{state.kind=i;reset();update()} }
  $(id).append(b);
});
$('reset').onclick=reset;
$('motion').oninput=e=>{playing=false;cam.t=e.target.value/1000;draw()};
$('play').onclick=()=>{if(cam.t>=1)cam.t=0;playing=!playing;last=0;draw()};
$('sun').oninput=e=>{cam.sun=Math.tan(e.target.value*PI/180)*.913;$('degrees').value=e.target.value+'°';draw()};
$('spin').onclick=()=>{orbit=!orbit;press($('spin'),orbit);last=0;draw()};
$('terrain').onclick=()=>{state.surface=!state.surface;update()};
$('crew').onclick=()=>{state.person=!state.person;update()};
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
  studio=makeStudio(canvas);reset();update();
  new ResizeObserver(draw).observe(canvas);
}catch(e){$('alert').textContent=e.message;throw e}
