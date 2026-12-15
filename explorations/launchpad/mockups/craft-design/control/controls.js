const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
const [,jetY,jetH,jetX,jetZ,jetPhi]=reference.mounts.find(m=>m[0]==='rcs');
const names=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
const palette=['#ffaa70','#b2d5a6','#ddc478','#62dbf9','#f2b86e','#7ae2d8'];
const titles=['RCS quad','Reaction wheel','Vernier','Steerable fin'];
const schools=[[0,1,3],[4,2,5]];
const styles=[
 [['Foil saddle','Metallic rims and a wrapped support.'],['Open frame','Twin cylinders and exposed copper lines.'],['Recessed cluster','A vented cradle with shrouded outlets.']],
 [['Spoke rotor','Six swept spokes and a brass rim.'],['Ribbed drum','Eight spokes inside a faceted casing.'],['Annular drive','A low rotor with three wide spokes.']],
 [['Single bell','A foil jacket with external lines.'],['Twin bell','Two narrow bells on one moving yoke.'],['Fairing pod','A tapered cover and a faceted bell.']],
 [['Striped panel','A metal leading edge and side actuator.'],['Exposed ribs','Three raised ribs above a two-tone flap.'],['Swept stripe','A diagonal stripe above the flap.']]
];
const help=['Cold gas · Four alternating jets','Open housing · Illustrative rotor','<em>New concept</em> &nbsp; Pivoting side pod','Hinged flap · Moving actuator'];
const initial=[.74,.065,.178,.25];
let kind=clamp(+Q.get('kind')|0,0,3),set=Q.has('other')?1:0,mounted=Q.has('mounted'),ship=Q.has('craft')||mounted,open=true,stock=false,single=-1,t=initial[kind],drag,loop=0,queued=0;
const cam={zoom:1,dx:0,dy:0,lit:-1,sky:true};
function mark(el,sel){el.classList.toggle('sel',sel);el.setAttribute('aria-pressed',sel)}
function buttons(id,sel){for(const b of $(id).children)mark(b,+b.dataset.k===sel)}
const cards=[0,1,2].map(i=>{
 const box=document.createElement('article');
 box.innerHTML='<canvas></canvas><div class="label"><div class="num"></div><div><code></code><strong></strong></div></div><button class="expand">↗</button><div class="note"><b></b><span></span></div>';
 $('row').append(box);
 const c=box.querySelector('canvas');box.querySelector('button').onclick=()=>{single=single<0?i:-1;refresh()};
 c.ondblclick=()=>angle(0);
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId]};
 c.onpointerup=c.onpointercancel=()=>drag=null;
 c.onpointermove=e=>{if(!drag||e.pointerId!==drag[2])return;cam.yaw+=(e.clientX-drag[0])*.009;cam.pitch=clamp(cam.pitch+(e.clientY-drag[1])*.008,-1.565,1.565);drag=[e.clientX,e.clientY,e.pointerId];soon()};
 c.onwheel=e=>{e.preventDefault();const q=c.getBoundingClientRect(),z=clamp(cam.zoom*Math.exp(-e.deltaY*.0012),.55,8),m=z/cam.zoom;
 cam.dx=m*cam.dx+(m-1)*(2*(e.clientX-q.left)-q.width)/q.height;cam.dy=m*cam.dy+(m-1)*(1-2*(e.clientY-q.top)/q.height);cam.zoom=z;soon()};
 return {i,c,box};
});
function soon(){if(!queued)queued=requestAnimationFrame(()=>{queued=0;draw()})}
function draw(){
 for(const a of cards){
  if(a.box.hidden)continue;
  if(!a.studio)a.studio=makeStudio(a.c);
  const school=stock?0:schools[set][a.i],key=[school,kind,ship,open,stock].join('/');
  if(key!==a.key){a.studio.upload({school,kind,ship,open,stock});a.key=key}
  const aspects=a.c.clientWidth/a.c.clientHeight;
  const [focus,vertical,horizontal]=mounted?
   [[[jetX+reference.offset*cos(jetPhi),jetY+jetH*.5,jetZ+reference.offset*sin(jetPhi)],.225,.204],[[0,4.05,0],.81,.765],[[.593,1.136,.593],.683,.528],[[1.072,1.439,.01],.762,.744]][kind]:ship?[[0,2.67,0],3.73,1.88]:
   [[[.082,.1,0],.173,.141],[[0,.15,0],.961,.8],[[.174,.257,0],.567,.432],[[.439,.414,0],.747,.632]][kind];
  const span=Math.max(vertical,horizontal/aspects)*Math.max(1,425/a.c.clientHeight);
  a.studio.draw({...cam,focus,span,t,radius:ship?6.1:[.29,.746,.8,1.12][kind]});
 }
 $('range').value=Math.round(t*1000);
 $('amount').value=stock?'Still':kind===3?Math.round(reference.limit*sin(TAU*t))+'°':Math.round(t*100)+'%';
 $('play').textContent=loop?'Ⅱ Pause':!stock&&kind===1&&(!open||ship)?'▶ See rotor':'▶ Play';
}
function stop(){cancelAnimationFrame(loop);loop=0}
function scrub(v){stop();t=v;soon()}
function play(){
 if(stock)return;
 if(kind===1&&(!open||ship)){open=true;ship=mounted=false;refresh()}
 if(loop){stop();soon();return}
 const start=performance.now(),u=t;
 function tick(now){t=(u+(now-start)/[3150,3650,3180,3800][kind])%1;loop=requestAnimationFrame(tick);draw()}
 loop=requestAnimationFrame(tick);
}
function angle(k){
 buttons('angle',k);
 const orbit=mounted?[[jetPhi-1.17,.235],[-.387,.198],[-.278,-.11],[-.413,.095]][kind]:ship?[-.49,.185]:[[-1.005,.37],[-.39,.8],[-.668,-.2],[-.425,.159]][kind];
 [cam.yaw,cam.pitch]=[orbit,[(kind===0&&!ship)?-PI/2:0,0],[0,1.565]][k];
 Object.assign(cam,{dx:0,dy:0,zoom:1});soon();
}
function refresh(){
 stop();buttons('parts',kind);buttons('scene',mounted?2:+ship);$('row').classList.toggle('mounted',mounted);
 if(kind===2)stock=false;
 mark($('first'),!stock&&!set&&single<0);mark($('second'),!stock&&!!set&&single<0);mark($('stock'),stock);
 $('stock').disabled=kind===2;$('stock').title=kind===2?'No existing vernier in the game':'Show original geometry';
 $('cover').hidden=kind!==1||ship||stock;$('cover').textContent=open?'Fit cover':'Lift cover';
 $('play').disabled=$('range').disabled=stock;
 $('desc').innerHTML=stock?'Original game geometry':kind===1&&(ship||!open)?'Closed housing · Flight view':help[kind];
 $('caption').textContent=mounted?'Mounted detail · '+titles[kind]:ship?'Reference craft · Pod / Reaction wheel / Tank 2 t / Fin ring / Petrel':stock?'Game model in studio lighting':'3D study · '+['Pulse sequence',open?'Display rotation':'Closed housing','Concept motion','Flap deflection'][kind];
 for(const a of cards){
  a.box.hidden=stock?a.i!==0:single>=0&&a.i!==single;if(a.box.hidden)continue;
  const el=s=>a.box.querySelector(s),n=schools[set][a.i],desc=styles[kind][a.i];
  a.box.style.setProperty('--tone',stock?'#bfd1db':palette[n]);el('.num').textContent=stock?'—':'0'+(set*3+a.i+1);
  el('code').textContent=stock?'In game':titles[kind];el('strong').textContent=stock?titles[kind]:names[n];
  el('b').textContent=stock?'Current model':desc[0];el('.note span').textContent=stock?'Static mesh from the current game.':desc[1];
  a.c.setAttribute('aria-label',el('strong').textContent+' '+titles[kind]);
  const b=el('button');b.hidden=stock;b.textContent=single<0?'↗':'↙';b.title=single<0?'Inspect '+names[n]:'Compare all three';b.setAttribute('aria-label',b.title);
 }
 angle(0);
}
function choose(k){kind=k;t=initial[kind];refresh()}
function group(i){set=i;stock=false;single=-1;refresh()}
function scene(v){mounted=v===2;ship=!!v;refresh()}
for(const [id,fn] of [['parts',choose],['angle',angle],['scene',scene]])for(const b of $(id).children)b.onclick=()=>fn(+b.dataset.k);
$('stock').onclick=()=>{stock=!stock;single=-1;refresh()};
$('first').onclick=()=>group(0);$('second').onclick=()=>group(1);
$('play').onclick=play;$('cover').onclick=()=>{open=!open;refresh()};
$('range').oninput=e=>scrub(+e.target.value/1000);$('reset').onclick=()=>angle(0);
window.addEventListener('resize',soon);
window.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)play()}});
window.addEventListener('error',e=>{$('issue').hidden=false;$('issue').textContent=e.message});
refresh();
