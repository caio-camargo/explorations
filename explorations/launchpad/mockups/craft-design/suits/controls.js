const el=id=>document.getElementById(id);
function start(){
  const params=new URLSearchParams(location.search),has=k=>params.has(k),num=(k,max,fallback)=>has(k)?clamp(Math.floor(+params.get(k)||0),0,max):fallback;
  const stage=el('stage'),studio=makeStudio(stage);
  let small=has("small"),id=num('suit',4,3),pose=num('pose',3,0),raised=has('open'),lights=true,all=has('compare'),back=has('back'),spinning=false,cam,drag=null,request=0;
  const button=(to,label,cb)=>{
    const b=document.createElement('button');b.textContent=label;b.onclick=cb;el(to).append(b);return b;
  };
  const init=(angle=-.34)=>({dx:0,dy:0,zoom:1,pitch:.055,yaw:angle,focus:0,sky:true,lit:-1});
  function refresh(){
    const [title,origin,era,type,color,description]=suits[id];
    for(const [k,val] of Object.entries({title,origin:origin+'   /   '+(id>2?'Spacewalk':'Launch & entry'),era,story:description,
      num:'0'+(id+1)+'   /   05    ·    '+type,visor:raised?'Lower visor':'Lift visor',lamp:lights?'Lights off':'Lights on',spin:spinning?'Stop rotation':'Turntable',compare:all?'Single suit':'Compare suits',mini:small?'Large scale':'Small scale',sheetFlip:back?'Front view':'Rear view',sheetVisor:raised?'Lower visors':'Lift visors'}))el(k).textContent=val;
    document.body.style.setProperty('--accent',all?'#e6bd78':'#'+color);
    el('lamp').disabled=id<3;el('lamp').hidden=id<3;
    for(const [k,sel] of [['names',all?-1:id],['poses',pose],['views',cam.focus?2:Math.abs(Math.atan2(sin(cam.yaw),cos(cam.yaw)))>2?1:0]])
      [...el(k).children].forEach((b,i)=>b.classList.toggle('on',i===sel));
    el('spin').classList.toggle('on',spinning);
    el('scale').textContent=Math.round(cam.zoom*100)+'%';
  }
  function draw(){studio.draw(cam);refresh()}
  function upload(){studio.upload({id,pose,raised,lights});draw()}
  function single(i){
    all=false;spinning=false;id=i;
    document.body.classList.remove('all');el('sheet').hidden=true;
    stage.removeAttribute('style');cam=init(back?PI-.44:-.34);upload();
    window.scrollTo(0,0);
  }
  function sheet(){
    all=true;spinning=false;document.body.classList.add('all');el('sheet').hidden=false;
    el('cards').classList.toggle('scaled',small);
    el('cards').replaceChildren();refresh();
    for(const [i,[name,school,era,type,color]] of suits.entries()){
      const b=button('cards','',()=>single(i));b.className='card';
      b.innerHTML='<canvas></canvas><h2><i style="color:#'+color+'">0'+(i+1)+'</i>'+name+'</h2><small>'+school+' &nbsp; / &nbsp; '+type+'</small>';
      const cv=b.firstChild;
      stage.style.width=(small?340:cv.clientWidth)+'px';stage.style.height=(small?540:cv.clientHeight)+'px';
      studio.upload({id:i,pose:0,raised,lights});
      studio.draw({...init(back?PI-.32:-.24),sky:false,sheet:true,zoom:1.065});
      cv.width=stage.width;cv.height=stage.height;cv.getContext('2d').drawImage(stage,0,0);
      if(small){
        const group=document.createElement('div');group.className='scales';cv.after(group);
        for(const pixels of [144,80,48]){
          const tile=document.createElement('canvas');tile.width=pixels/2;tile.height=pixels;
          const c=tile.getContext('2d');c.imageSmoothingQuality='high';
          c.drawImage(stage,(stage.width-stage.height/2)/2,0,stage.height/2,stage.height,0,0,pixels/2,pixels);
          group.append(tile);
        }
      }
    }
  }
  function view(i){
    spinning=false;cam=init(i===1?PI-.46:i===2?-.24:-.34);if(i===2){cam.focus=1;cam.dy=-.19}draw();
  }
  suits.forEach(([name],i)=>button('names',name,()=>single(i)));
  ['Stand','Wave','Seated','Float'].forEach((v,i)=>button('poses',v,()=>{pose=i;cam=init();upload()}));
  ['Full suit','Rear','Helmet'].forEach((v,i)=>button('views',v,()=>view(i)));
  el('compare').onclick=()=>all?single(id):sheet();
  el('mini').onclick=()=>{small=!small;sheet()};
  el('sheetFlip').onclick=()=>{back=!back;sheet()};
  el('sheetVisor').onclick=()=>{raised=!raised;back=false;sheet()};
  el('visor').onclick=()=>{raised=!raised;upload()};
  el('lamp').onclick=()=>{lights=!lights;upload()};
  el('reset').onclick=()=>view(0);
  function tick(t){
    request=0;if(!spinning||all)return;
    cam.yaw+=Math.min(.055,(t-tick.last)*.00049);tick.last=t;draw();
    request=requestAnimationFrame(tick);
  }
  el('spin').onclick=()=>{
    spinning=!spinning;refresh();
    if(spinning&&!request){tick.last=performance.now();request=requestAnimationFrame(tick)}
  };
  stage.onpointerdown=e=>{
    spinning=false;stage.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.shiftKey||e.button===2];refresh();
  };
  stage.oncontextmenu=e=>e.preventDefault();
  stage.onpointermove=e=>{
    if(!drag)return;
    const x=e.clientX-drag[0],y=e.clientY-drag[1];
    if(drag[2]){cam.dx-=2*x/stage.clientHeight;cam.dy+=2*y/stage.clientHeight}
    else{cam.yaw+=x*.008;cam.pitch=clamp(cam.pitch+y*.008,-1.55,1.55)}
    drag[0]=e.clientX;drag[1]=e.clientY;draw();
  };
  stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=()=>drag=null;
  stage.onwheel=e=>{
    e.preventDefault();const z=clamp(cam.zoom*Math.exp(-e.deltaY*.001),.6,6),r=z/cam.zoom,q=stage.getBoundingClientRect();
    cam.dx=r*cam.dx+(r-1)*(2*(e.clientX-q.left)-q.width)/q.height;
    cam.dy=r*cam.dy-(r-1)*(2*(e.clientY-q.top)/q.height-1);cam.zoom=z;draw();
  };
  stage.ondblclick=()=>view(0);
  let resize;
  window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>all?sheet():draw(),130)});
  cam=init();
  if(all)sheet();else{single(id);if(has('portrait'))view(2)}
}
try{start()}catch(e){document.querySelector('main').hidden=true;document.body.classList.remove('all');el('sheet').hidden=true;el('message').hidden=false;el('message').textContent=e.message;throw e}
