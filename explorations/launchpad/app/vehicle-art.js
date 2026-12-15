// Close-range hardware for the six makers. The study meshes in mockups/craft-design are the full-detail originals.
'use strict';
const VEHICLE_ART=(()=>{
const FAMILIES=[
  {key:'cape',name:'Cape',paint:'Ivory & charcoal',trim:'#ed793b',hue:2,
   hull:'#ebe8dc',rim:'#262c36',bell:'#aa6646',tank:1,engine:1,dec:1,shield:1,chute:1},
  {key:'steppe',name:'Steppe',paint:'Sage enamel',trim:'#ec563e',hue:0,
   hull:'#82937c',rim:'#364b46',bell:'#6d7665',tank:1,engine:1,dec:1,shield:2,chute:1},
  {key:'arsenal',name:'Arsenal',paint:'Olive & aluminium',trim:'#e0b147',hue:4,
   hull:'#646a42',rim:'#322e29',bell:'#695777',tank:1,engine:2,dec:1,shield:2,chute:2},
  {key:'coastal',name:'Coastal',paint:'Porcelain & blue',trim:'#76bfe0',hue:20,
   hull:'#eef0ef',rim:'#96bed1',bell:'#c3cbd4',tank:2,engine:2,dec:2,shield:2,chute:2},
  {key:'mountain',name:'Mountain',paint:'Terracotta & saffron',trim:'#f6ae35',hue:3,
   hull:'#ac5531',rim:'#efe7d2',bell:'#55443a',tank:2,engine:2,dec:2,shield:1,chute:1},
  {key:'isle',name:'Isle',paint:'Carbon & copper',trim:'#53cfc0',hue:17,
   hull:'#212635',rim:'#10121b',bell:'#d37640',tank:2,engine:1,dec:2,shield:2,chute:2}
];
const swatch=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255);

const craftEngines=['kestrel','petrel','sparrow','wren','condor'];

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

  const ring=(pr,n=32,caps=[false,false])=>lathe(out,pr,o,n,caps);
  const band=(y,h,d,c)=>ring([[radius(y)+d,y,c],[radius(y+h)+d,y+h,c]]);
  function pin(a,y,h,r,c,base=0){
    tube(out,point(a,y,base),point(a,y,h),r,c,5,true);
  }
  function pipe(a,y,b,z,r,c,d=.015,e=d){tube(out,point(a,y,d),point(b,z,e),r,c,5,true)}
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

function drawTank(out,o,h,id,open,mark){
  const amber=id===2,long=h>3,short=h<1.5;
  const chalk=[.887,.876,.83],foam=[.82,.425,.19,2],ink=[.091,.118,.148],
    carbon=[.045,.054,.066,2],slate=[.22,.253,.275,1],steel=[.685,.706,.728,1],
    safety=[.96,.32,.065],gold=[.86,.59,.23,1],ceramic=[.75,.755,.735];
  const skin=amber?foam:chalk,collar=amber?chalk:ink;
  const edge=short?.147:long?.285:.203,rad=.615;
  const pt=(a,y,r,t=0)=>[o[0]+r*Math.sin(a)+t*Math.cos(a),o[1]+y,o[2]+r*Math.cos(a)-t*Math.sin(a)];
  const block=(a,y,r,w,l,d,c,t=0)=>rbox(out,pt(a,y,r,t),d/2,l/2,w/2,c,Math.PI/2-a);
  const lat=(pr,seg=28)=>lathe(out,pr,o,seg,[false,false]);
  const band=(y,z,r,c)=>lat([[r,y,c],[r,z,c]]);
  const pipe=(A,B,r,c,n=6,cap=false)=>tube(out,A,B,r,c,n,cap);
  const socket=(a,y,t,r,c)=>pipe(pt(a,y,.635,t),pt(a,y,.653,t),r,c,6,true);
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
    pipe(pt(plate,sy+.016,.651,t),pt(plate,sy+.016,.659,t),.028,carbon,6,true);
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

function kitTools(out,o,closed){
  const tau=Math.PI*2;
  const white=[.89,.876,.825],grey=[.6,.638,.66],dark=[.125,.155,.192,2],
    joint=[.035,.042,.052,2],alloy=[.73,.76,.79,1],steel=[.4,.43,.48,1],
    brass=[.84,.56,.25,1],copper=[.73,.349,.175,1],orange=[.98,.32,.078];
  const P=(a,r,y,t=0)=>[o[0]+r*Math.sin(a)+t*Math.cos(a),o[1]+y,o[2]+r*Math.cos(a)-t*Math.sin(a)];
  const boxAt=(a,r,y,w,h,d,c,t=0)=>rbox(out,P(a,r,y,t),d/2,h/2,w/2,c,Math.PI/2-a);
  const rod=(A,B,r,c,n=5)=>tube(out,A,B,r,c,n,true);
  const spin=(pr,n=24,caps=[false,false])=>lathe(out,pr,o,n,caps);
  const band=(r,b,t,c,n=24)=>spin([[r,b,c],[r,t,c]],n);
  const each=(n,f,offset=0)=>{for(let j=0;j<n;j++)f((j+offset)*tau/n,j)};
  function tri(A,B,D,c){
    const n=norm(cross(sub(B,A),sub(D,A)));
    for(const p of [A,B,D])pv(out,p,n,c);
  }
  function quad(A,B,D,E,c){tri(A,B,D,c);tri(A,D,E,c)}
  // A sector with a lip, separate side edges and a curved face.
  function plate(a,w,profile,c,n=3){
    for(let i=1;i<profile.length;i++){
      const [r,y]=profile[i-1],[s,z]=profile[i];
      for(let j=0;j<n;j++){
        const u=a+w*(j/n-.5),v=u+w/n;
        quad(P(u,r,y),P(v,r,y),P(v,s,z),P(u,s,z),c);
      }
      for(const u of [a-w/2,a+w/2])
        quad(P(u,r-.016,y),P(u,r,y),P(u,s,z),P(u,s-.016,z),steel);
    }
  }
  function rim(y,r,h,c){
    spin([[r-.016,y,c],[r,y+h*.23,c],[r,y+h*.77,c],[r-.016,y+h,c]]);
  }
  function thruster(p){
    const pr=drawnProf(p.d),i=pr.reduce((j,v,k)=>v[0]<pr[j][0]?k:j,0);
    const h=p.d.h,[R]=pr[0],[neck,b]=pr[i],m=h-b;
    const tint=closed?[.225,.255,.31,1]:[.284,.241,.225,1];
    const wall=pr.slice(0,i+1);
    const at=y=>{
      const j=Math.max(1,wall.findIndex(q=>q[1]>=y)),[r0,y0]=wall[j-1],[r1,y1]=wall[j];
      return r0+(r1-r0)*(y-y0)/(y1-y0);
    };
    // Double surface with a rolled edge and a dark interior that remains
    // readable when the camera is below the model.
    const outer=wall.map(([r,y],j)=>[r,y,j<2?tint:closed?steel:copper]);
    const inner=wall.slice().reverse().map(([r,y],j)=>[r-.014,y,j<3?joint:[.15,.134,.127,2]]);
    PK.k=KIND.bell;PK.h=b;
    spin([[0,b-.006,joint],...inner,[R,0,alloy],...outer],32);
    PK.k=FIT_K;
    for(const [f,width,c] of [[.013,.033,alloy],[.082,.018,closed?grey:brass],[.37,.04,steel],[.71,.025,alloy]]){
      const l=f*b,u=l+width*b;
      spin([[at(l),l,c],[at(l)+.012,l+.003,c],[at(u)+.012,u-.003,c],[at(u),u,c]]);
    }
    // Dark ceramic lining and a restrained reflection along the inner lip.
    each(32,(a,j)=>{
      for(let k=1;k<wall.length;k++){
        const [r,y]=wall[k-1],[s,z]=wall[k];
        const d=.009;
        quad(P(a-d,r-.016,y),P(a-d,s-.016,z),P(a+d,s-.016,z),P(a+d,r-.016,y),j%4?joint:dark);
      }
    });
    each(closed?24:36,(a,j)=>{
      for(let k=1;k<wall.length;k++){
        const [r,y]=wall[k-1],[s,z]=wall[k];
        const d=closed?.008:.014;
        quad(P(a-d,r+.002,y),P(a+d,r+.002,y),P(a+d,s+.002,z),P(a-d,s+.002,z),closed?dark:j%3===0?brass:steel);
      }
    });
    PK.k=GREEBLE_K;PK.h=h;
    const r=neck+.025;
    spin([[r,b-.012,steel],[r+.03,b+.03*m,steel],[r+.03,b+.33*m,dark],
      [r,b+.4*m,brass],[r,h-.175*m,steel],[.595,h-.175*m,dark],[.625,h-.13*m,alloy],
      [.625,h-.035*m,closed?white:dark],[.608,h,steel],[0,h,dark]]);
    rim(b+.1*m,r+.049,.075*m,closed?alloy:brass);
    rim(b+.51*m,r+.04,.085*m,alloy);
    if(closed){
      // A petalled fairing with cutaways exposing the dark inner surface.
      spin([[r+.014,b+.26*m,dark],[.39,b+.36*m,dark],[.597,h-.144*m,dark]]);
      each(12,(a,j)=>{
        plate(a,.493,[[.393,b+.34*m],[.428,b+.36*m],[.588,h-.24*m],[.601,h-.168*m]],j%3===0?dark:white);
        if(j%3===0){
          for(let k=0;k<3;k++){
            const v=.48+.079*k;
            boxAt(a,.428+.4*(v-.36),b+v*m,.119,m*.033,.024,grey);
          }
        }
      },.5);
      rim(b+.309*m,.425,m*.063,orange);
      band(.629,h-.117*m,h-.079*m,orange);
    }else{
      // Open bays, alternating single and paired diagonals.
      each(8,(a,j)=>{
        const A=P(a,r+.018,b+.235*m);
        for(const side of [-1,1]){
          const B=P(a+side*.275,.557,h-.157*m);
          rod(A,B,.021,j%2?alloy:grey);
          rod(A,madd(A,sub(B,A),.19),.03,steel);
        }
        boxAt(a,.555,h-.184*m,.143,.085*m,.089,steel);
        if(j%2===0){
          const q=a+.37;
          const path=[[.505,.838],[.505,.69],[.462,.59],[r+.08,.54],[r+.03,.45]];
          for(let k=1;k<path.length;k++)rod(P(q,path[k-1][0],b+path[k-1][1]*m),
            P(q,path[k][0],b+path[k][1]*m),.027,brass,10);
        }
      });
      each(32,a=>boxAt(a,.625,h-.085*m,.033,.073*m,.012,steel));
    }
    // Broad accents distinguish the open cage from the ceramic fairing.
    each(4,a=>{
      const A=P(a,at(.46*b)+.012,.46*b),B=P(a,.553,h-.16*m);
      const M=madd(A,sub(B,A),.52);
      rod(A,B,.012,alloy);
      rod(M,B,.024,closed?dark:steel);
      rod(M,madd(M,sub(B,M),.16),.026,closed?orange:brass);
      boxAt(a,at(.46*b)+.012,.46*b,.068,.049,.034,dark);
    },.5);
  }
  function dec(){
    spin([[.562,.25,steel],[.562,0,steel],[.62,0,alloy],[.625,.012,alloy],
      [.625,.042,dark],[.589,.057,steel],[.589,.194,joint],[.625,.208,steel],
      [.625,.239,alloy],[.62,.25,steel],[.562,.25,steel]]);
    if(closed){
      each(12,(a,j)=>{
        plate(a,.495,[[.595,.055],[.626,.071],[.626,.177],[.594,.198]],j%3===0?orange:white);
        if(j%3===0)boxAt(a,.63,.123,.073,.048,.02,dark);
      });
      band(.628,.113,.134,dark);
    }else{
      each(16,(a,j)=>{
        boxAt(a,.608,.125,.142,.147,.045,j%4?steel:orange);
        boxAt(a,.631,.125,.09,.081,.009,dark);
        rod(P(a,.636,.125),P(a,.646,.125),.024,j%4?alloy:brass,6);
      });
      band(.592,.107,.144,brass);
    }
    each(36,a=>{for(const y of [.025,.225])boxAt(a,.624,y,.013,.012,.007,joint)},.5);
  }
  function shield(){
    // A gently dished underside, brighter rim and a stepped, inset back.
    const c=closed?[.246,.246,.25,2]:[.563,.306,.161,2];
    PK.k=11;
    spin([[0,0,c],[.21,.004,c],[.398,.017,c],[.534,.038,c],[.614,.062,c],
      [.652,.087,c],[.66,.109,c],[.659,.129,c]],72);
    PK.k=GREEBLE_K;
    spin([[.659,.129,dark],[.653,.144,dark],[.642,.156,steel],[.626,.159,alloy],
      [.626,.191,closed?white:dark],[.61,.2,alloy],[.567,.2,steel],
      [.554,.164,dark],[.47,.135,steel],[.26,.11,dark],[0,.11,dark]]);
    each(closed?24:12,(a,j)=>{
      const v=closed?.005:.008;
      const arc=[[.164,.0027],[.21,.004],[.398,.017],[.534,.038],[.614,.062],[.652,.087],[.66,.109],[.659,.129]];
      for(let i=1;i<arc.length;i++){
        const [r,y]=arc[i-1],[s,z]=arc[i];
        quad(P(a-v,r,y-.002),P(a+v,r,y-.002),P(a+v,s,z-.002),P(a-v,s,z-.002),joint);
      }
      boxAt(a,.626,.175,.035,.024,.008,j%3?steel:orange);
      rod(P(a,.23,.116),P(a,.547,.167),.009,steel,6);
    });
    rim(.111,.236,.023,alloy);
    spin([[.129,.11,steel],[.131,.118,alloy],[.104,.12,steel],[.097,.115,dark],[0,.115,joint]]);
    each(8,a=>rod(P(a,.116,.116),P(a,.116,.122),.007,brass,6));

  }
  function chute(deployed=false){
    const cover=closed?white:orange;
    spin([[.288,0,dark],[.301,.013,alloy],[.301,.04,dark],[.288,.05,dark],
      [.288,.05,closed?dark:white],[.288,.182,closed?dark:white],[.288,.182,steel],
      [.3,.194,steel],[.301,.214,alloy],[.268,.22,dark],[.25,.171,joint],[0,.171,joint]],24,[true,false]);
    const n=closed?8:12;
    each(n,(a,j)=>{
      const c=closed?(j%4===0?orange:cover):(j%3?cover:white);
      if(!deployed)plate(a,tau/n-.022,closed?[[.289,.22],[.286,.244],[.218,.334],[.114,.396],[.036,.412]]:
        [[.283,.228],[.265,.27],[.216,.322],[.137,.371],[.043,.398]],c);
      if(j%2===0){
        boxAt(a,.289,.117,.034,.148,.018,closed?alloy:dark);
        boxAt(a,.299,.104,.054,.041,.016,steel);
        boxAt(a,.308,.104,.023,.016,.008,brass);
      }
    });
    if(!deployed){
      spin([[.266,.215,dark],[.2,.304,dark],[.128,.35,dark],[.045,.391,dark]]);
      spin([[.046,.389,dark],[.044,.414,alloy],[.035,.42,dark],[0,.42,steel]],24);
    }
    band(.291,.166,.177,closed?orange:steel);

  }
  // Local X faces the side stack. All six saddles use the same two attachment faces.
  function saddle(n,g,{coat,edge,accent,metal}){
    const at=(x,y,z)=>[x*g,.2+y,z];
    const pin=(x,y,r,c)=>{
      rod(at(x,y,-.156),at(x,y,.156),r,c,10);
      for(const s of [-1,1])rod(at(x,y,.156*s),at(x,y,.168*s),r*.61,accent,8);
    };
    for(const s of [-1,1]){
      box(out,at(.121*s,0,0),.021,.19,.142,edge);
      for(const y of [-.129,.129]){
        box(out,at(.107*s,y,0),.028,.052,.157,coat);
        for(const z of [-.127,.127])rod(at(.075*s,y,z),at(.145*s,y,z),.015,metal,6);
      }
    }
    for(const z of [-.102,.102]){
      const link=(x,y,u,v,r,c)=>rod(at(x,y,z),at(u,v,z),r,c,8);
      for(const s of [-1,1]){
        const y=s*.122;
        if(n===0){
          link(-.095,y,.095,y,.033,coat);
          link(-.09,y,0,0,.021,steel);
        }else if(n===1||n===5){
          link(-.094,y,0,0,.026,coat);
          link(0,0,.094,n===5?y*.65:y,.024,metal);
        }else{
          const a=n===4?-1:1;
          link(-a*.095,y,a*.074,0,n===3?.042:.028,coat);
          if(n===4)link(-.07,y*.3,.097,y,.021,brass);
          if(n===2)link(-.09,y,.093,y,.016,steel);
        }
      }
    }
    if(n===0)for(const y of [-.122,.122])pin(0,y,.043,steel);
    else if(n===5){
      pin(0,0,.037,copper);
      for(const y of [-.079,.079])pin(.084,y,.026,edge);
    }else pin([0,0,.066,.061,-.066][n],0,n===3?.067:.051,n===4?brass:edge);
  }
  function landing(p,n,{coat,edge,accent,metal}){
    const f=p.motion,t=sstep(0,1,f),swing=Math.sin(Math.PI*t);
    const ankle=[.23+(p.d.reach-.23)*t+.19*swing,.065+(.14-p.d.drop-.065)*t+.09*swing,0];
    const theta=Math.PI/2*(1-sstep(.12,.87,f)),axis=[-Math.sin(theta),Math.cos(theta),0];
    const foot=h=>madd(ankle,axis,h-.14),twin=n===1||n===2,shell=n===3||n===5;
    const H=[.13,.9,0],strut=(a,b,k)=>madd(a,sub(b,a),k);
    for(const y of [.17,.9]){
      box(out,[.053,y,0],.072,.077,.144,edge);
      rod([.123,y,-.155],[.123,y,.155],.052,steel,10);
      for(const s of [-1,1])rod([.123,y,s*.155],[.123,y,s*.169],.034,accent,8);
    }
    for(const z of twin?[-.084,.084]:[0]){
      const A=add(H,[0,0,z]),B=add(ankle,[0,0,z*.46]),m=k=>strut(A,B,k),r=twin?.037:.063;
      rod(A,m(.6),r,coat,10);rod(m(.6),B,r*.63,alloy,8);
      rod(m(.49),m(.54),r*1.08,accent,10);rod(m(.58),m(.64),r*1.09,metal,10);
      if(shell)rod(m(.08),m(.43),.082,coat,6);
      if(twin)for(const k of [.18,.24,.30,.36])rod(m(k),m(k+.032),.044,steel,8);
    }
    for(const s of [-1,1]){
      const a=[.12,.17,s*.119],b=add(strut(H,ankle,.54),[0,0,s*.069]);
      rod(a,b,.02,metal,6);rod(a,strut(a,b,.47),.032,shell?edge:brass,8);
    }
    rod(add(ankle,[0,0,-.09]),add(ankle,[0,0,.09]),.049,edge,10);
    const sides=twin?8:shell?6:16;
    rod(foot(.04),ankle,.063,steel,8);rod(foot(.032),foot(.072),.155,metal,sides);
    rod(foot(0),foot(.038),.211,edge,sides);rod(foot(.027),foot(.048),.216,accent,sides);
  }
  function sleeve(n,H,R){
    const {coat,edge,accent,metal}=palette(n),r=R*1.048,b=Math.min(H*.13,R*.14);
    const open=lattice(n),count=[24,8,10,12,16,6][n];
    for(const y of [0,H-b]){
      spin([[R*.95,y,edge],[r,y,edge],[r,y+b,edge],[R*.95,y+b,edge]]);
      band(r+.005,y+b*.32,y+b*.69,metal);
    }
    if(open){
      each(count,a=>{
        const step=Math.PI/count;
        for(const s of [-1,1])rod(P(a,r,b*.86),P(a+s*step,r,H-b*.86),R*.039,n===5?metal:coat,7);
        for(const [u,y] of [[a,b],[a+step,H-b]]){
          boxAt(u,r,y,R*.153,b,R*.073,edge);
          rod(P(u,r,y),P(u,r+R*.05,y),R*.038,accent,6);
        }
      });
    }else{
      band(r-.014,b,H-b,coat);
      each(count,(a,i)=>{
        if(n===3)plate(a,.50,[[r,b],[r,H-b]],coat);
        else boxAt(a,r,b+(H-2*b)/2,R*.045,H-2*b,R*.043,n===4?metal:grey);
      });
      band(r+.021,H-b*2,H-b*1.45,accent);
      for(const a of [0,Math.PI]){
        boxAt(a,r+.028,H*.52,.39*R,H*.47,.055,edge);
        boxAt(a,r+.056,H*.52,.32*R,H*.41,.018,coat);
        for(let j=0;j<4;j++)boxAt(a,r+.071,H*(.45+j*.05),.23*R,H*.022,.018,steel);
      }
    }
    for(const x of [-.033,.033])rod(P(1.57,r+.03,b*.5,x),P(1.57,r+.03,H-b*.5,x),.022,metal,7);
  }
  function moduleHull(lab,n,{coat,edge,accent,metal}){
    const shell=n===0||n===3?coat:white;
    spin([[.51,0,steel],[.51,.12,steel],[.609,.29,shell],[.609,2.91,shell],[.51,3.08,shell],[.51,3.2,steel]],24,[true,true]);
    for(const y of [.05,3.06])rim(y,.567,.09,metal);
    for(const y of [.29,2.82]){
      band(.627,y,y+.09,edge);
      band(.63,y+.028,y+.053,accent);
    }
    const low=lab?1.14:1.55,high=lab?1.96:2.08;
    band(.613,low,high,lab?C.AU:edge);
    each(8,(a,i)=>{
      plate(a,.737,[[.612,.41],[.623,.46],[.623,low-.08],[.612,low-.034]],i%4?shell:coat);
      plate(a,.737,[[.614,high+.045],[.624,high+.08],[.624,2.78]],shell);
      if(lab){
        boxAt(a,.615,1.55,.344,.64,.084,dark);
        boxAt(a,.666,1.55,.306,.58,.033,i%2?metal:coat);
        for(let j=0;j<5;j++)boxAt(a,.689,1.37+.06*j,.218,.028,.021,joint);
        boxAt(a,.689,1.765,.135,.039,.023,accent);
      }
      if(lab&&i%4!==0)return;
      const y=lab?2.38:1.81;
      if(n===3||n===5){
        boxAt(a,.62,y,.37,.355,.077,metal);
        boxAt(a,.666,y,.306,.29,.029,dark);boxAt(a,.686,y,.25,.231,.014,C.GL);
      }else{
        rod(P(a,.58,y),P(a,.658,y),.186,metal,14);
        rod(P(a,.658,y),P(a,.679,y),.15,dark,14);
        rod(P(a,.679,y),P(a,.682,y),.118,C.GL,14);
      }
    });
    each(4,a=>{
      rod(P(a,.713,.46),P(a,.713,2.74),.017,lab?brass:accent,6);
      for(const y of [.46,1.13,2.06,2.74])rod(P(a,.597,y),P(a,.713,y),.021,steel,5);
    },.25);
  }
  function hardware(p,n){
    const d=p.d,k=d.key,h=d.h,M=palette(n),{coat,edge,accent,metal}=M;
    switch(k){
      case 'rdec':saddle(n,p.gap,M);break;
      case 'leg':landing(p,n,M);break;
      case 'hab':case 'lab':moduleHull(k==='lab',n,M);break;
      case 'arm':{
        box(out,[.058,.3,0],.088,.278,.236,edge);
        const X=x=>[x,.3,0];
        rod(X(.12),X(.219),.239,coat,12);rod(X(.219),X(.258),.215,metal,16);
        rod(X(.258),X(.3),.163,edge,12);rod(X(.3),X(.35),.125,accent,12);
        each(8,a=>{const A=[.211,.3+Math.cos(a)*.185,Math.sin(a)*.185];rod(A,add(A,[.059,0,0]),.016,steel,6)});
        break;
      }
      case 'rcs':{
        const e=[RCS_OFF,h/2,0];
        box(out,[.014,h/2,0],.021,.079,.067,edge);
        rod([.033,h/2,0],e,.046,metal,8);
        box(out,e,.038,.038,.038,coat);
        rod(e,add(e,[.044,0,0]),.027,accent,8);
        for(const dir of [[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
          const q=t=>madd(e,dir,t);
          rod(q(.036),q(.055),.014,steel,8);rod(q(.053),q(.074),.02,dark,8);
          rod(q(.071),q(.076),.023,copper,8);rod(q(.076),q(.077),.018,joint,8);
        }
        break;
      }
      case 'cfins':case 'cfin':{
        const ring=k==='cfins',w=d.span/.9;
        if(ring){
          spin([[.612,0,edge],[.612,.9,edge]],24,[true,true]);
          for(const y of [.035,.795])rim(y,.628,.067,metal);
        }
        each(ring?4:1,(a,i)=>fin(out,o,a,ring?.625:0,d.span,d.chord,.035*Math.min(w,1.4),
          i%2?edge:coat,{fl:1,shoe:true,rib:w>1.2,flap:true,fcol:accent}));
        break;
      }
      case 'istage':{
        spin([[.55,.25,steel],[.55,0,steel],[.625,0,edge],[.625,.25,edge],[.55,.25,steel]]);
        for(const y of [0,.195])rim(y,.65,.055,metal);
        each(12,(a,i)=>{
          plate(a,.462,[[.634,.063],[.644,.078],[.644,.177],[.634,.19]],i%3?coat:accent);
          boxAt(a,.643,.123,.091,.045,.024,edge);
        });
        break;
      }
      case 'adapt':{
        spin([[1.25,0,edge],[1.25,.15,edge],[1.25,.15,coat],[.625,1.35,coat],[.625,1.35,edge],[.625,1.5,edge]],32,[true,true]);
        rim(.039,1.266,.062,metal);rim(1.389,.64,.064,metal);
        each(16,(a,i)=>{
          rod(P(a,1.25,.139),P(a,.625,1.36),.017,metal,6);
          if(i%4===0){
            plate(a+.196,.33,[[1.238,.196],[.67,1.288]],edge);
            plate(a+.196,.27,[[1.194,.299],[1.14,.40]],accent);
          }
        });
        for(const t of [-.045,.045])rod(P(1,1.257,.16,t),P(1,.641,1.355,t),.029,steel,8);
        break;
      }
      case 'rwheel':case 'ballast':{
        const wheel=k==='rwheel';
        spin([[.598,0,dark],[.598,h,dark]],24,[true,true]);
        for(const y of [0,h-.054])rim(y,.625,.054,metal);
        each(wheel?12:8,(a,i)=>{
          plate(a,wheel?.462:.733,[[.602,.059],[.622,.085],[.622,h-.085],[.602,h-.059]],wheel?coat:steel);
          if(wheel){
            boxAt(a,.628,h/2,.156,.077,.024,edge);
            boxAt(a,.645,h/2,.096,.026,.013,i%3?brass:accent);
          }else{
            boxAt(a,.628,h/2,.124,.337,.031,edge);
            for(const y of [.132,.368])rod(P(a,.636,y),P(a,.662,y),.032,alloy,6);
          }
        });
        if(!wheel)band(.629,.218,.282,accent);
        break;
      }
      case 'cone':{
        const pr=ogive(.625,h,1.25,coat,edge);
        spin(pr,32,[true,false]);rim(0,.635,.062,metal);
        band(.625,.08,.132,accent,32);
        each(n===3?3:4,a=>{
          const profile=pr.slice(1,6).map(([r,y])=>[r+.006,y]);
          plate(a,n===1||n===4?.25:.105,profile,n===3?accent:edge,2);
        });
        break;
      }
      case 'bay':{
        const top=h+d.bayL,r=d.r;
        spin([[r,0,coat],[r,top,coat],[r,top,metal],[d.bayIn,top,metal],[d.bayIn,h,dark],[0,h,dark]],32,[true,false]);
        for(const sd of [-1,1])bayDoor(out,o,r,top,d.roofH,sd,p.motion*1.75,coat,M);
        for(const y of [.039,top-.134])rim(y,r+.023,.09,edge);
        each(8,(a,i)=>{
          plate(a,.739,[[.801,.203],[.81,.236],[.81,top-.254],[.801,top-.219]],i%4?coat:edge,4);
          for(const y of [.33,top-.41])boxAt(a,.815,y,.194,.096,.031,i%4?metal:accent);
          if(i%4===0)for(let j=0;j<7;j++)boxAt(a,.819,.69+.091*j,.325,.045,.035,steel);
          rod(P(a,.694,h),P(a,.694,top-.018),.018,brass,6);
        });
        break;
      }
    }
  }
  return {thruster,dec,shield,chute,hardware,sleeve};
}
// Flight-size versions of the Iris, Needle and Quay collars. Attachment planes
// stay at y=0 and d.h (depth on a radial port), including the stowed guides.
function port(out,p,n){
  const d=p.d,radial=d.key==='rport',h=radial?d.depth:d.h,R=d.r||.625;
  const form=[0,1,1,2,0,2][n],A=[[.98,.33,.102],[.9,.57,.117],[.178,.676,.745]][form];
  const metal=[.69,.73,.765,1],dark=[.115,.132,.16,2],steel=[.31,.362,.42,1],gold=[.85,.575,.167,1],paper=[.84,.83,.78];
  const ring=(r,y,w,z,c)=>lathe(out,[[r,y,c],[w,z,c]],PK.o,24,[false,false]);
  const polar=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];
  const boxAt=(a,r,y,w,t,l,c)=>rbox(out,polar(a,r,y),l,t,w,c,Math.PI/2-a);
  lathe(out,[[0,0,dark],[R,0,dark],[R,.026,metal],[R*.947,.039,metal],[R*.936,.153,form===1?steel:paper],[R*.948,.177,steel],[R*.928,.191,steel],[R*.77,.199,dark],[R*.76,h-.023,metal],[R*.721,h,metal],[R*.56,h,dark],[R*.545,h-.014,dark],[R*.542,.18,steel],[0,.18,dark]],PK.o,32,[false,false]);
  ring(R*.95,.07,R*.95,.094,A);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    boxAt(a,.944*R,.106,.024,.066,.018,steel);
    boxAt(a,.815*R,.207,.021,.017,.027,i%3===0?A:metal);
  }
  if(form===1){
    ring(.52*R,.254,.148*R,.191,metal);
    tube(out,[0,.179,0],[0,.279,0],.043,gold,12,true);
    tube(out,[0,.279,0],[0,.297,0],.062,metal,12,true);
  }else{
    lathe(out,[[0,.184,steel],[.46*R,.184,steel],[.448*R,.21,paper],[0,.21,paper]],PK.o,24,[false,false]);
    tube(out,[0,.209,0],[0,.259,0],.096,steel,14,true);
    ring(.095,.244,.095,.26,A);
    for(let i=0;i<3;i++)tube(out,[0,.235,0],polar(i*Math.PI*2/3,.31*R,.235),.018,metal,6,true);
  }
  const count=form===2?4:3;
  for(let j=0;j<count;j++){
    const a=(j+.5)*Math.PI*2/count;
    if(form===0){
      for(let k=-2;k<=2;k++)boxAt(a+k*.152,R*.775,.234,.062*R/.5,.059-.007*k*k,.031,k===0?A:metal);
    }else if(form===2){
      boxAt(a,.911*R,.18,.098,.091,.041,dark);
      boxAt(a,.909*R,.209,.068,.074,.044,gold);
      boxAt(a,.83*R,.269,.051,.018,.068,metal);
    }else boxAt(a,.856*R,.225,.084,.027,.031,gold);
  }
}

// Cache unscaled meshes in their part frame. The live part owns the hue,
// stage flag, pick index, orientation and scale, even for a mixed stack.
const cache=new Map();
const tank=p=>/^t[1248]$/.test(p.d.base||p.d.key);
const extra=new Set(['rdec','istage','adapt','leg','rcs','rwheel','cfin','cfins','hab','lab','arm','cone','ballast','bay']);
const outward=new Set(['rdec','leg','rcs','arm','cfin']);
const lattice=n=>n===1||n===2||n===5;
function palette(n){
  const f=FAMILIES[n];
  return {coat:swatch(f.hull),edge:swatch(f.rim),accent:swatch(f.trim),
    metal:n===5?[.76,.39,.226,1]:[.705,.737,.755,1]};
}
// One cover per joint, including explicit interstages enclosing a non-engine part.
function cover(out,p,H){
  const saved=PK,n=partSchool(p),o=[p.pos[0],p.y0+p.h,p.pos[2]];
  try{
    PK={o,k:GREEBLE_K,R:p.d.r,h:H,i:p.i??-1,hq:partHue(p)};
    kitTools(out,o,false).sleeve(n,H,p.d.r);
  }finally{PK=saved}
}
// The adjacent stack can be wider than the tank this mount is attached to.
function spread(p){
  if(!p.parent||!p.parent.pos)return 1;
  const q=p.parent;
  return Math.max(1,2*(Math.hypot(p.pos[0]-q.pos[0],p.pos[2]-q.pos[2])-q.d.r)/RGAP);
}
function eligible(p){
  const k=p.d.base||p.d.key;
  return extra.has(k)||tank(p)||craftEngines.includes(k)||['pod','crew','dec','chute','shield','port','rport','fins'].includes(k);
}
function template(p,n,top,below,above){
  const a=[],o=PK.o,k=p.d.key,f=FAMILIES[n],engine=craftEngines.includes(k);
  const up=top,start=0;
  if(extra.has(k)){
    PK.sch=0;PK.k=GREEBLE_K;
    kitTools(a,o,false).hardware(p,n);
    return a;
  }
  if(k==='port'||k==='rport'){
    PK.sch=0;PK.k=GREEBLE_K;port(a,p,n);
    return a;
  }
  if(tank(p)){
    drawTank(a,o,p.d.h,f.tank,[!below,!above],above!==2);
  }else{
    PK.sch=0;PK.k=GREEBLE_K;
    if(k==='fins'){PK.sch=n;PK.k=25;partBody(a,p)}
    else if(k==='crew'||k==='pod')drawCabin(a,o,k==='crew');
    else{
      const art=kitTools(a,o,(engine?f.engine:f[k])===2);
      if(engine)art.thruster(p);else art[k]();
    }
  }
  const coat=swatch(up&&n===2?'#b6bcc2':up&&n===4?'#ece7d9':f.hull);
  const accent=swatch(f.trim),rim=swatch(f.rim),bell=swatch(f.bell);
  const muted=rim.map(v=>v*.79),shade=coat.map(v=>v*(n===0?.25:.85));
  const warm=swatch('#c1ad7a'),ice=swatch('#d9e9e6');
  const bellTop=engine?p.d.prof[1][1]:0;
  for(let j=start;j<a.length;j+=VX){
    const x=a[j]-o[0],y=a[j+1]-o[1],z=a[j+2]-o[2];
    const R=a[j+6],G=a[j+7],B=a[j+8],m=a[j+9],kind=Math.round(a[j+14])%32;
    const bright=R>.76&&G>.76&&B>.7;
    let paint=null;
    if(tank(p)){
      if(kind>=21)continue; // shader handles panels, school, roundel and upper-stage flag
      // Metalwork and coloured markings already carry the chosen palette.
      a[j+14]-=32*n;
      if(bright||R===.091)paint=rim;
      if(R===.82&&G===.425||R===.68&&G===.313)paint=coat;
      if(R===.154||R===.75)paint=muted;
    }else if(k==='fins'){
      const u=Math.max(Math.abs(x),Math.abs(z));
      if(u>.65&&m!==1){
        paint=n===0?(Math.abs(x)>Math.abs(z)?coat:rim):coat;

      }else if(u<=.65&&m!==1)paint=n===0?rim:coat;
    }else if(engine){
      if(y<bellTop&&((R===.73&&G===.349)||R===.4||R===.225||R===.284))paint=bell;
      if(bright)paint=coat;
      if(R===.125&&y>bellTop)paint=rim;
      if(n===5&&R===.84)paint=bell;
      if(n===1&&R===.84)paint=warm;
    }else if(k==='chute'){
      if(bright&&y<.42)paint=coat;
      if(R===.125&&y<.42)paint=rim;
      if(R===.957)paint=accent;
      if(R===.92&&n===5)paint=ice;
    }else if(k==='pod'||k==='crew'){
      if(m===4)a[j+14]=26;
      if(R===.135&&G===.162)paint=n===0?rim:coat;
      if(R===.21&&G===.232)paint=shade;
      if(bright)paint=coat;
    }else if(k==='shield'){
      if(bright)paint=coat;
      if(R===.125)paint=rim;
    }else if(k==='dec'){
      if(bright||R===.4&&G===.43)paint=coat;
      if(R===.125)paint=rim;
    }
    if(R>.9&&G<.39&&B<.11)paint=accent;
    if(paint){a[j+6]=paint[0];a[j+7]=paint[1];a[j+8]=paint[2]}
  }
  return a;
}
function emit(out,p,parts){
  if(!eligible(p))return false;
  const n=partSchool(p);if(!FAMILIES[n])return false;
  const d=p.d.sc?PARTS[p.d.base]:p.d,up=!!(UPPER&&UPPER.has(p));
  if(d.key==='cone'&&!OGIVE_FX)return false;
  let below=0,above=0;
  if(tank(p)&&!p.pose&&!p.tdir)for(const q of parts){
    if(q===p||q.pose||q.tdir||!q.pos||Math.hypot(q.pos[0]-p.pos[0],q.pos[2]-p.pos[2])>.001)continue;
    if(Math.abs(q.y0+q.d.h-p.y0)<.001)below=1;
    if(Math.abs(q.y0-p.y0-p.d.h)<.001)above=tank(q)?2:1;
  }
  // Cache only stationary endpoints. Keep intermediate poses out of the shared template cache.
  const motion=d.key==='leg'?depF(p):d.key==='bay'?doorF(p):0;
  const gap=d.key==='rdec'?spread(p):1;
  const key=[d.key,n,up,below,above,BELL_FX,d.fz||0,motion,gap,FIN_FX].join('/');
  let mesh=cache.get(key);
  if(!mesh){
    const saved=PK;
    try{
      PK={o:[0,0,0],k:0,sch:n,R:d.r,h:d.h,i:0};
      mesh=template({d,h:d.h,pos:PK.o,y0:0,phi:0,motion,gap},n,up,below,above);
      if(motion===0||motion===1){
        if(cache.size>=72)cache.delete(cache.keys().next().value);
        cache.set(key,mesh);
      }
    }finally{PK=saved}
  }
  const sc=p.d.sc||1,id=p.i??-1,paint=256*partHue(p)+(up&&n>=2?16384:0);
  const radial=d.key==='rport',rot=radial?qFromTo([0,1,0],[Math.cos(p.phi||0),0,Math.sin(p.phi||0)]):null;
  const phi=outward.has(d.key)?p.phi||0:0,ca=Math.cos(phi),sa=Math.sin(phi);
  const offset=[p.pos[0],p.y0+(radial?p.d.h*.5:0),p.pos[2]];
  for(let i=0;i<mesh.length;i+=VX){
    let x=mesh[i]*sc,y=mesh[i+1]*sc,z=mesh[i+2]*sc,u=mesh[i+3],v=mesh[i+4],w=mesh[i+5];
    if(phi){
      [x,z]=[x*ca-z*sa,x*sa+z*ca];[u,w]=[u*ca-w*sa,u*sa+w*ca];
    }
    if(rot){
      [x,y,z]=qrot(rot,[x,y,z]);[u,v,w]=qrot(rot,[u,v,w]);
    }
    out.push(x+offset[0],y+offset[1],z+offset[2],u,v,w,mesh[i+6],mesh[i+7],mesh[i+8],mesh[i+9],mesh[i+10],mesh[i+11]*sc,mesh[i+12]*sc,mesh[i+13]*sc,mesh[i+14]+paint,id);
  }
  return true;
}
// A unit canopy in the flight renderer's existing inflation transform.
const canopies=[];
function canopy(p){
  const id=p&&FAMILIES[partSchool(p)]?.chute;
  if(!id)return CANOPY;
  if(canopies[id])return canopies[id];
  const out=[],greySilk=[.667,.617,.56,2],R=1,H=1,origin=[0,0,0];
  const tau=2*Math.PI,n=id===1?20:16;
  const silk=[.92,.89,.8,2],flame=[.957,.324,.09,2],dark=[.16,.188,.219,2];
  const point=(j,u,t)=>{
    const a=(j+u)*tau/n,x=t*1.467+.033,bow=Math.sin(u*Math.PI);
    const r=R*Math.cos(x)*(1+bow*.045);
    return add(origin,[r*Math.sin(a),H*(Math.sin(x)+.064*bow*(1-t)-.049*Math.cos(tau*u)*(1-t)**8),r*Math.cos(a)]);
  };
  const cord=(a,b,r,c)=>tube(out,a,b,r,c,5);
  for(let j=0;j<n;j++){
    const edge=point(j,0,0),a=tau*j/n;
    const mid=[.11*Math.sin(a),-1.77,.11*Math.cos(a)];
    cord(edge,mid,.0025,silk);
    cord(mid,[.08*Math.sin(a),-2,.08*Math.cos(a)],.004,dark);
    for(let k=0;k<10;k++){
      const t=k/10,v=(k+1)/10;
      const c=id===1?(j%4<2?flame:silk):k<1?dark:k===1||k>=8||j%8===0?flame:silk;
      for(let i=0;i<6;i++){
        const u=i/6,w=(i+1)/6,A=point(j,u,t),B=point(j,w,t),D=point(j,w,v),E=point(j,u,v);
        const N=norm(cross(sub(B,A),sub(E,A)));
        for(const p of [A,B,D,A,D,E])pv(out,p,N,c);
        if(k===0)cord(A,B,.004,dark);
        if(k===9)cord(D,E,.005,dark);
      }
      cord(point(j,0,t),point(j,0,v),.0025,greySilk);
    }
  }
  return canopies[id]=makeMesh(out);
}
return {emit,eligible,canopy,cover,lattice,spread,palette};
})();
