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
const views=['Outpost','Lander','Habitat','Rover','Base','Unload','Power','Link','Field'];
const methods=['Ramps','Rack','Crane'];
const titles=['Surface operations','Cargo handling','Power station','Passage','Survey station'];
const text=[
 'Power, communications and living quarters around a common work area. Replay the sequence to see the base deploy.',
 '',
 'The array unfolds above the battery bank. The compact power unit opens its radiator fins alongside it.',
 'A telescoping tunnel reaches the transfer hub. The second airlock gives the crew another route to the surface.',
 'The dish slews into position as the floodlights rise. A cable runs to the science package beside the sample cases.'
];
const motionText=[
 'Twin 6 m ramps extend from the deck. Watch the front and rear wheels as they cross the lip and reach the ground.',
 'The side rack swings a nose-up rover into a level position. The cradle lowers before the rover rolls clear.',
 'A travelling gantry lifts the rover over the edge, lowers it to the surface and draws the lifting bars clear.'
];
const stages=[
 [[.18,'Swing rails'],[.43,'Extend ramps'],[.64,'Leave deck'],[.84,'Descend'],[.985,'Roll clear']],
 [[.58,'Pivot rack'],[.754,'Lower cradle'],[.998,'Roll clear']],
 [[.215,'Lift load'],[.58,'Traverse'],[.79,'Lower load'],[.88,'Release'],[.999,'Roll clear']]
];
const Q=new URLSearchParams(location.search);
const state={school:clamp(+Q.get('school')|0,0,5),kind:clamp(+(Q.get('view')??4)|0,0,8),unloader:clamp(+Q.get('method')|0,0,2),person:!Q.has('solo'),surface:!Q.has('studio')};
const canvas=$('stage'),cam={zoom:1,t:1,dx:0,dy:0,sun:.663,lit:-1};
let preview=false,studio,playing=false,orbit=false,queued=false,last=0;
const press=(el,v)=>el.setAttribute('aria-pressed',!!v);
function reset(){
  const k=state.kind;
  Object.assign(cam,{yaw:[-.274,-.55,-.561,-.626][k],pitch:[.407,.235,.292,.3][k],
    focus:[0,[1.347,2.42,2.009,1.204][k],0],radius:[10,5.9,6.39,4.5][k],
    span:[5.574,3.616,3.55,2.341][k],width:[9.604,4.252,5.58,3.625][k],dx:0,dy:0,zoom:1});
  if(k>=4){
    const m=state.unloader;
    const [yaw,pitch,focus,radius,span,width]=[
      [-.194,.535,1.09,14.86,8.147,14.264],
      [[-1.045,.374,1.115,9.32,4.44,8.104],[-.846,.344,1.286,7.532,4.151,6.031],[-1.052,.331,1.869,9.24,5.199,7.921]][m],
      [-.542,.39,1.225,6.012,3.386,5.461],
      [-.292,.301,1.352,10.55,4.674,9.877],
      [-.349,.334,1.417,6.08,3.246,5.114]
    ][k-4];
    Object.assign(cam,{yaw,pitch,focus:[0,focus,0],radius,span,width});
  }
  orbit=false;press($('spin'),false);draw();
}
function draw(){
  if(!queued){queued=true;requestAnimationFrame(render)}
}
function render(now){
  queued=false;
  const step=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(orbit)cam.yaw+=.188*step;
  if(playing){cam.t=Math.min(1,cam.t+step/(state.kind===5?reference.seconds[state.unloader]:state.kind>=4?6:4.2));if(cam.t===1)playing=false}
  $('play').textContent=playing?'Pause':preview||cam.t>=1?'Replay':'Play';
  $('motion').value=cam.t*1000;$('amount').value=Math.round(cam.t*100)+'%';
  if(state.kind===5){
    const m=state.unloader,stage=stages[m].find(([end])=>cam.t<end);
    $('status').textContent=(stage?stage[1]:'Unloaded')+'  ·  '+(reference.seconds[m]*cam.t).toFixed(1)+' s';
  }else $('status').textContent='';
  studio.draw(cam);
  if(orbit||playing)draw();
}
function update(){
  const {school:n,kind:k}=state;
  document.documentElement.style.setProperty('--mark','#'+palettes[n][1]);
  $('tag').textContent=schools[n]+'   /   '+views[k];
  $('subject').textContent=k<4?fleet[n][k]:[fleet[n][0],fleet[n][3],titles[2],fleet[n][2],titles[4]][k-4];
  $('mode').textContent=k<4?'Operations':'Vehicles';
  $('methods').replaceChildren();
  if(k===5)methods.forEach((label,i)=>{
    const b=document.createElement('button');b.textContent=label;press(b,i===state.unloader);
    b.onclick=()=>{state.unloader=i;cam.t=[.684,.334,.398][i];preview=true;playing=false;reset();update()};$('methods').append(b);
  });
  $('index').textContent='0'+(n+1)+' / 06';
  $('note').textContent=['Surface team','Descent stage','Living quarters','Surface transport'][k];
  $('name').textContent=['Surface expedition','Crew lander','Surface habitat',n===1||n===2?'Survey rover':'Crew rover'][k];
  $('caption').textContent=notes[n][k];
  if(k>=4){
    $('note').textContent=k===5?methods[state.unloader]+'  /  '+reference.seconds[state.unloader]+' s':fleet[n][0];
    $('name').textContent=k===5?['Drive-off deck','Folding side rack','Gantry crane'][state.unloader]:['Surface operations','','Solar and storage','Habitat link','Communications'][k-4];
    $('caption').textContent=k===5?motionText[state.unloader]:text[k-4];
  }
  for(const [i,b] of [...$('views').children].entries())b.hidden=(i<4)!==(k<4);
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
  }else{b.textContent=label;b.onclick=()=>{changeView(i)} }
  $(id).append(b);
});
function changeView(k){
  state.kind=k;preview=k===5;cam.t=preview?[.684,.334,.398][state.unloader]:1;playing=false;reset();update();
}
$('mode').onclick=()=>changeView(state.kind<4?4:0);
$('reset').onclick=reset;
$('motion').oninput=e=>{preview=false;playing=false;cam.t=e.target.value/1000;draw()};
$('play').onclick=()=>{if(cam.t>=1||preview)cam.t=0;preview=false;playing=!playing;last=0;draw()};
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
  studio=makeStudio(canvas);changeView(state.kind);
  new ResizeObserver(draw).observe(canvas);
}catch(e){$('alert').textContent=e.message;throw e}
