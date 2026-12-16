// Two replacement shells for the studio. All dimensions are in the game's mesh units.
// Keep the stack faces and envelope height. The side profiles are design proposals.
'use strict';
function capsuleStudy(parts,id){
  const body=partBody,detail=greebles;
  const isCabin=p=>p.d.key==='pod'||p.d.key==='crew';
  try{
    partBody=(out,p)=>{
      if(!isCabin(p))return body(out,p);
      PK.k=GREEBLE_K; // preserve the part index, skip the original painted window
      const start=out.length;
      drawCabin(out,PK.o,id===2);
      // Keep the stock window and access arm azimuths, so the rest of the
      // vehicle is viewed from precisely the same angle in all three columns.
      for(let i=start;i<out.length;i+=VX){
        const x=out[i]-PK.o[0],z=out[i+2]-PK.o[2],nx=out[i+3],nz=out[i+5],k=Math.SQRT1_2;
        out[i]=PK.o[0]+(x+z)*k; out[i+2]=PK.o[2]+(z-x)*k;
        out[i+3]=(nx+nz)*k; out[i+5]=(nz-nx)*k;
        out[i+10]=(out[i+10]+.875)%1;
      }
    };
    greebles=(out,p,all)=>{if(!isCabin(p))detail(out,p,all)};
    return partsMesh(parts);
  }finally{partBody=body;greebles=detail;PK=PK0}
}
function drawCabin(out,o,crew){
  const tau=Math.PI*2;
  const graphite=[.135,.162,.19,2],carbon=[.06,.07,.085],rubber=[.033,.041,.045,2],
    nickel=[.74,.76,.77,1],gun=[.32,.36,.4,1],brass=[.83,.55,.23,1],
    enamel=[.89,.87,.79],orange=[.95,.305,.076],glass=[.035,.105,.155,4];
  const shell=crew?enamel:graphite;
  const curve=crew?[[0,.625],[.1,.625],[.18,.61],[.35,.59],[.54,.55],[.83,.445],
    [.925,.4],[1.025,.33],[1.07,.294],[1.2,.3]]:
    [[0,.625],[.1,.625],[.16,.605],[.84,.318],[.89,.298],[.94,.29],[1.2,.3]];
  function radius(y){
    for(let i=1;i<curve.length;i++){
      const [a,r]=curve[i-1],[b,t]=curve[i];
      if(y<=b)return r+(t-r)*(y-a)/(b-a);
    }
    return .3;
  }
  const point=(a,y,d=0)=>[o[0]+Math.sin(a)*(radius(y)+d),o[1]+y,o[2]+Math.cos(a)*(radius(y)+d)];

  const ring=(pr,n=64,caps=[false,false])=>lathe(out,pr,o,n,caps);
  const band=(y,h,d,c)=>ring([[radius(y)+d,y,c],[radius(y+h)+d,y+h,c]]);
  function pin(a,y,h,r,c,base=0){
    tube(out,point(a,y,base),point(a,y,h),r,c,8,true);
  }
  function pipe(a,y,b,z,r,c,d=.015,e=d){tube(out,point(a,y,d),point(b,z,e),r,c,8,true)}
  function quad(A,B,D,E,col){
    const n=norm(cross(sub(B,A),sub(E,A)));
    for(const P of [A,B,D,A,D,E]){
      if(col!==glass){pv(out,P,n,col);continue}
      const x=P[0]-o[0],y=P[1]-o[1],z=P[2]-o[2],r=Math.hypot(x,z);
      pv(out,P,norm([x/r,(crew?.37:.42)+(y-(crew?.678:.583))*.68,z/r]),col);
    }
  }
  // An annular, bevelled face between two contours, wrapped over the curved skin.
  function bezel(a,y,shape,layers){
    let prev;
    for(const [scale,off,c] of layers){
      const next=shape.map(([u,v])=>point(a+u*scale,y+v*scale,off));
      if(prev)for(let j=0;j<next.length;j++){
        const k=(j+1)%next.length;
        quad(prev[j],prev[k],next[k],next[j],c);
      }
      prev=next;
    }
  }
  // A clipped rectangle with intermediate stations to follow the tapered hull.
  function outline(w,h,r,lean=0){
    const loop=[[-w+r,-h],[w-r,-h],[w,-h+r*.5],[w,h-r*.5],[w-r,h],[-w+r,h],[-w,h-r*.5],[-w,-h+r*.5]];
    return loop.flatMap(([x,y],i)=>{
      const [X,Y]=loop[(i+1)%8],count=Math.ceil(Math.max(Math.abs(X-x)/.09,Math.abs(Y-y)/.06));
      return Array.from({length:count},(_,j)=>{
        const v=y+(Y-y)*j/count;
        return [(x+(X-x)*j/count)*(1+lean*v/h),v];
      });
    });
  }
  function patch(a,b,y,z,off,c,count=6){
    for(let i=0;i<count;i++){
      const l=a+(b-a)*i/count,r=a+(b-a)*(i+1)/count;
      quad(point(l,y,off),point(r,y,off),point(r,z,off),point(l,z,off),c);
    }
  }
  // Flanged base, shell, dark neck and flush cap.
  ring(curve.map(([y,r])=>[y<.11?.61:y===1.2?.247:r,y,y<.11?carbon:shell]),80,[true,false]);
  ring([[.61,0,rubber],[.626,.012,gun],[.626,.031,carbon],[.618,.038,carbon],
    [.618,.085,carbon],[.63,.092,nickel],[.63,.112,gun],[.602,.135,gun]]);
  ring([[.618,.034,carbon],[.627,.039,graphite],[.627,.084,graphite],[.618,.088,carbon]]);
  band(.104,.008,.009,nickel);
  for(let j=0;j<24;j++){
    const a=j*tau/24;
    pin(a,.063,.008,.009,nickel);
    if(j%3===0){
      rbox(out,point(a,.067,.003),.014,.04,.038,gun,Math.PI/2-a);
      pin(a,.067,.022,.018,brass,.015);
      pin(a,.067,.026,.009,carbon,.021);
    }
  }
  const shoulder=crew?1.045:.874;
  band(shoulder,.036,.006,gun);
  band(shoulder+.03,.014,.007,nickel);
  band(shoulder+.044,1.18-shoulder-.044,.002,carbon);
  ring([[.3,1.15,gun],[.305,1.159,nickel],[.305,1.187,gun],[.3,1.2,nickel],
        [.257,1.2,gun],[.25,1.196,carbon]],56);
  ring([[.25,1.196,gun],[.23,1.198,gun],[.217,1.198,carbon],[.16,1.199,carbon],
        [.15,1.2,nickel],[.142,1.2,gun],[0,1.2,graphite]],48);
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    pin(a,1.174,.008,.006,carbon);
    if(!crew)pipe(a,.927,a,1.141,.007,gun,.005);
  }
  // There is a low stack joint above this cap. Keep its hardware inside
  // the 1.2 m face so the separate parachute never intersects it.
  if(!crew){
    band(.915,.03,.013,brass);band(1.108,.026,.014,nickel);
    for(let i=0;i<84;i++){
      const a=tau*i/84;
      if(Math.abs(Math.sin(a/2))<.24||Math.cos(a+Math.PI/2)>.88)continue;
      const p=(u,y,d)=>point(a+u,y,d);
      for(const s of [-1,1])
        quad(p(.026*s,.16,.003),p(0,.16,.015),p(0,.843,.015),p(.026*s,.843,.003),s<0?graphite:[.21,.232,.24,1]);
    }
    for(const y of [.165,.41,.825])band(y,.015,.016,gun);
    band(.123,.035,.01,orange);
  }else{
    band(.113,.041,.007,carbon);band(.155,.056,.005,orange);
    band(.212,.008,.004,gun);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      for(let j=3;j<9;j++){
        const y=curve[j-1][0],z=curve[j][0];
        patch(a-.004,a+.004,y,z,.002,gun,1);
      }
      pin(a,.255,.007,.009,gun);
      pin(a,.934,.007,.008,gun);
    }
    band(.345,.006,.003,gun);band(.923,.008,.003,gun);
  }
  // Recessed panes with a dark gasket, brushed reveal and a second inner lip.
  function windowAt(a,w,h,y){
    const shape=outline(w,h,.081,crew?-.035:-.08);
    bezel(a,y,shape,[[1.16,.004],[1.13,.017,carbon],[1,.026,gun],[.94,.044,nickel],
      [.87,.047,gun],[.84,.045,brass],[.8,.043,carbon],[.74,.023,rubber],
      [.72,.021,nickel],[.7,.021,glass],[.48,.021,glass],[.22,.021,glass],[.001,.021,glass]]);
    for(const u of [-1,1])for(const v of [-1,0,1])pin(a+u*w*.99,y+h*v*.68,.041,.007,nickel,.03);
  }
  if(crew){for(const s of [-1,1])windowAt(.41*s,.298,.137,.678)}
  else windowAt(0,.36,.163,.583);
  // A curved hatch, two hinge barrels, a latch and a pair of stand-off rails.
  const A=-Math.PI/2,Y=crew?.565:.49;
  bezel(A,Y,outline(.42,.225,.105),[[1.1,.001],[1.05,.019,carbon],[.99,.022,nickel],
    [.96,.022,gun],[.915,.011,rubber],[.885,.022,carbon],[.84,.024,gun],[.6,.023,shell],[.001,.023,shell]]);
  for(const s of [-1,1]){
    const a=A+s*.546;
    const top=Y+.176,bot=Y-.176;
    pipe(a,bot,a,top,.013,orange,.062);
    for(const y of [top,bot])pin(a,y,.066,.017,gun);
    pipe(A-.402,Y+.116*s-.044,A-.402,Y+.116*s+.044,.019,nickel,.028);
  }
  pin(A+.25,Y,.042,.042,gun,.022);
  pipe(A+.25,Y,A+.072,Y,.012,orange,.05);
  for(let j=0;j<3;j++)patch(A-.21,A-.065,Y+.03*j-.082,Y+.03*j-.068,.028,crew?carbon:nickel,3);
  // Alignment marks and a small inventory plate below the windows.
  for(const s of [-1,1]){
    const a=s*(crew?.84:.49);
    patch(a-.032,a+.032,crew?.155:.124,crew?.211:.155,.012,enamel);
    for(let j=0;j<3;j++)patch(a-.05,a+.05,.254+j*.022,.263+j*.022,.018,crew?gun:nickel,3);
  }
  patch(-.16,.16,.226,.318,.018,carbon);
  patch(-.135,-.092,.247,.297,.021,orange);
  for(const [j,w] of [.124,.09,.06].entries())
    patch(-.065,w,.29-j*.018,.297-j*.018,.021,nickel);
  // Aft service panel and plug sockets.
  const back=Math.PI;
  bezel(back,.442,outline(.34,.173,.07),[[1.1,.001],[1,.024,gun],[.93,.027,nickel],[.88,.028,carbon],[.001,.028,graphite]]);
  for(const u of [-1,1]){
    const a=back+.143*u;
    pin(a,.445,.053,.064,gun,.028);pin(a,.445,.059,.049,brass,.052);
    pin(a,.445,.061,.036,rubber,.058);
    for(let i=0;i<4;i++)pin(a+.034*Math.sin(i*tau/4),.445+.016*Math.cos(i*tau/4),.063,.005,nickel,.061);
  }
  for(const a of [1.33,1.78]){
    for(let j=0;j<5;j++){
      const y=.415+j*.037;
      patch(a-.135,a+.135,y,y+.029,.016,carbon);
      pipe(a-.135,y+.03,a+.135,y+.03,.009,gun,.026);
    }
  }
}
