// Cape tank studies. Replacement meshes for standard 1.25 m stock tanks only.
// The shell uses studio kinds 21 and 22. Metalwork keeps the ordinary fittings material.
'use strict';
function tankStudy(parts,id){
  const body=partBody,detail=greebles;
  const tank=p=>/^t[1248]$/.test(p.d.key);
  try{
    partBody=(a,p)=>{
      if(!tank(p))return body(a,p);
      const open=side=>!parts.some(q=>q!==p&&q.pos[0]===p.pos[0]&&q.pos[2]===p.pos[2]&&
        Math.abs(side?p.y0+p.h-q.y0:q.y0+q.h-p.y0)<.001);
      const style=id===3?(p.h>3?2:1):id;
      const mark=!parts.some(q=>tank(q)&&q!==p&&Math.abs(p.y0+p.h-q.y0)<.001);
      drawTank(a,PK.o,p.h,style,[open(0),open(1)],mark);
    };
    greebles=(a,p,all)=>{if(!tank(p))detail(a,p,all)};
    return partsMesh(parts);
  }finally{partBody=body;greebles=detail;PK=PK0}
}
function drawTank(out,o,h,id,open,mark){
  const amber=id===2,long=h>3,short=h<1.5;
  const chalk=[.887,.876,.83],foam=[.82,.425,.19,2],ink=[.091,.118,.148],
    carbon=[.045,.054,.066,2],slate=[.22,.253,.275,1],steel=[.685,.706,.728,1],
    safety=[.96,.32,.065],gold=[.86,.59,.23,1],ceramic=[.75,.755,.735];
  const skin=amber?foam:chalk,collar=amber?chalk:ink;
  const edge=short?.147:long?.285:.203,rad=.615;
  const pt=(a,y,r,t=0)=>[o[0]+r*Math.sin(a)+t*Math.cos(a),o[1]+y,o[2]+r*Math.cos(a)-t*Math.sin(a)];
  const block=(a,y,r,w,l,d,c,t=0)=>rbox(out,pt(a,y,r,t),d/2,l/2,w/2,c,Math.PI/2-a);
  const lat=(pr,seg=56)=>lathe(out,pr,o,seg,[false,false]);
  const band=(y,z,r,c)=>lat([[r,y,c],[r,z,c]]);
  const pipe=(A,B,r,c,n=10,cap=false)=>tube(out,A,B,r,c,n,cap);
  const socket=(a,y,t,r,c)=>pipe(pt(a,y,.635,t),pt(a,y,.653,t),r,c,10,true);
  // Thin weld beads on the long barrels. Interrupt the finish where the shell turns into each skirt.
  PK.k=20+id+(mark?0:2);
  lat([[rad-.019,edge-.03,skin],[rad-.005,edge-.01,skin],[rad,edge+.023,skin],
       [rad,h-edge-.023,skin],[rad-.005,h-edge+.01,skin],[rad-.019,h-edge+.03,skin]]);
  PK.k=GREEBLE_K;
  const bays=Math.max(1,Math.round((h-2*edge)/1.18));
  for(let j=1;j<bays;j++){
    const y=edge+(h-2*edge)*j/bays;
    lat([[rad,y-.013,skin],[rad+.003,y-.008,skin],[rad+.004,y+.005,amber?[.68,.313,.13]:ceramic],[rad,y+.011,skin]]);
  }
  for(const top of [false,true]){
    const Y=u=>top?h-u:u;
    const rim=pr=>lat(top?pr.reverse().map(([r,y,c])=>[r,Y(y),c]):pr);
    // Bevelled mating ring. On a connected stack, omit the hidden end hardware.
    rim([[.54,0,slate],[.616,0,steel],[.625,.009,steel],[.625,.028,slate],
      [.615,.034,carbon],[.615,.047,carbon],[.62,.051,collar],[.62,edge-.031,collar],
      [.623,edge-.026,steel],[.623,edge-.014,steel],[.615,edge-.008,ink],[.605,edge+.002,carbon]]);
    if(open[+top]){
      rim([[0,.022,slate],[.124,.022,steel],[.19,.025,steel],[.33,.042,ceramic],
        [.424,.072,ceramic],[.517,.121,slate],[.526,.121,carbon],[.535,.027,carbon],[.54,0,slate]]);
      rim([[.095,.022,slate],[.098,.012,steel],[.126,.012,steel],[.133,.023,slate]]);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12;
        pipe(pt(a,Y(0),.581),pt(a,Y(.01),.581),.015,carbon,6,true);
      }
    }else rim([[0,0,slate],[.54,0,slate]]);
    const n=amber?24:44,strip=amber?.051:.023;
    for(let i=0;i<n;i++){
      const a=(i+.5)*Math.PI*2/n;
      const c=amber?ceramic:[.154,.179,.195];
      block(a,Y((edge+.017)/2),.62,strip,edge-.094,.012,c);
      if(i%2===0)block(a,Y(.058),.623,.019,.014,.009,amber?slate:steel);
    }
    // Indexing stripes, with a break at the raceway.
    if(!amber)band(Y(edge-.025),Y(edge-.014),.624,top?safety:steel);
    for(const a of [0,Math.PI]){
      block(a,Y((edge+.017)/2),.624,.082,edge-.091,.009,amber?ink:chalk);
      block(a,Y((edge+.017)/2),.63,.02,edge-.09,.004,safety);
    }
  }
  // Removable service plate with two recessed couplers, labels and a pull tab.
  const plate=-.55,sy=edge+(short?.165:.243);
  block(plate,sy,.614,.23,.247,.024,carbon);
  block(plate,sy,.629,.21,.226,.009,steel);
  block(plate,sy,.634,.186,.197,.008,ink);
  for(const t of [-.046,.046]){
    socket(plate,sy+.016,t,.039,t<0?gold:steel);
    pipe(pt(plate,sy+.016,.651,t),pt(plate,sy+.016,.659,t),.028,carbon,10,true);
    pipe(pt(plate,sy+.016,.655,t),pt(plate,sy+.016,.662,t),.013,slate,8,true);
    block(plate,sy-.057,.64,.059,.016,.006,t<0?safety:chalk,t);
  }
  for(const t of [-.084,.084])for(const s of [-1,1])block(plate,sy+s*.091,.641,.009,.009,.006,steel,t);
  // A dark inset and a narrow painted fairing on one side, a metal pipe and clipped
  // conduit on the other. Brackets follow the length, never stretched along with it.
  const a=.97;
  const y0=edge+.035,y1=h-y0,steps=Math.max(1,Math.ceil((y1-y0)/.89));
  if(amber){
    block(a,h/2,.611,.181,y1-y0,.028,ink);
    block(a,h/2,.63,.149,y1-y0-.018,.034,chalk);
    block(a,h/2,.649,.086,y1-y0-.061,.006,ceramic);
    for(let i=0;i<=steps;i++)block(a,y0+.036+i*(y1-y0-.072)/steps,.643,.167,.031,.022,slate);
  }else{
    block(a,h/2,.611,.148,y1-y0,.023,ink);
    for(const t of [-.037,.037]){
      const r=t<0?.026:.015;
      const path=[[y0,.591],[y0+.034,.64],[y0+.068,.656],[y1-.068,.656],[y1-.034,.64],[y1,.591]];
      for(let i=0;i<path.length-1;i++){
        const [b,u]=path[i],[c,v]=path[i+1];
        pipe(pt(a,b,u,t),pt(a,c,v,t),r,t<0?steel:gold,12);
      }
    }
    for(let i=0;i<=steps;i++){
      const y=y0+.119+i*(y1-y0-.238)/steps;
      block(a,y,.648,.155,.031,.065,slate);
      block(a,y,.681,.147,.024,.006,steel);
    }
  }
  const back=a+Math.PI;
  block(back,h/2,.614,.105,h-.12,.024,slate);
  block(back,h/2,.63,.082,h-.166,.016,amber?chalk:ceramic);
  for(let i=0;i<=steps;i++)block(back,.14+i*(h-.28)/steps,.637,.095,.031,.009,steel);
}
// Keep the existing Cape roundel and the paint grain. The new insulation has a
// sprayed texture and subtle horizontal passes, all filtered at distance.
function tankShader(fs){
  const start='if(k==1&&side){';
  if(!fs.includes(start))throw Error('Tank material entry changed');
  return fs.replace(start,`if(k>=21&&k<=24&&side){
    float fd=1.-smoothstep(.007,.025,fp);
    float noise=vn2(vec2(s*80.,v*90.))-.5;
    if(k==22||k==24){
      float lap=lin(v,.185,.005,fv);
      alb*=(1.-.09*lap)*(1.+.32*noise*fd+.08*(vn2(vec2(s*9.,v*26.))-.5));
      nO+=T*.135*noise*fd;
    }else{
      float seam=lin(s,.785398,.002,fs);
      alb*=1.-.27*seam*fd;
      float d=abs(fract(vU.x*2.+.39)-.5);
      float bar=1.-smoothstep(.145,.145+fu*3.,d);
      float span=h>3.?min(h*.18,.95):.0;
      if(span>0.)alb=mix(alb,vec3(.009,.013,.02),bar*max(band(v,.15,span,fv),band(v,h-span,h-.15,fv)));
    }
    float y=h>6.?h*.576:h>3.?h*.5:h*.55;
    float size=h>3.?.243:h>1.5?.186:.13;
    if(k<=22)rdl=roundel(vec2(s-1.5708*R,v-y)/size,sch,fp/size,hue);
    float dx=s-1.5708*R;
    if(k<=22&&abs(dx)<.18&&v<y-size-.025&&v>y-size-.102){
      vec3 label=k==21?vec3(.027,.033,.044):vec3(.8,.75,.68);
      float mark=band(dx,-.119,-.067,fs)*band(v,y-size-.086,y-size-.034,fv);
      mark=max(mark,band(dx,-.046,.118,fs)*max(band(v,y-size-.051,y-size-.037,fv),band(v,y-size-.078,y-size-.064,fv)));
      alb=mix(alb,label,mark);
    }
  } else `+start);
}
