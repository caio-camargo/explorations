// Basic hardware studies for the studio only. Mesh space follows the stock parts.
// Each family uses the same two face planes as the existing part.
'use strict';
const craftEngines=['kestrel','petrel','sparrow','wren','condor'];
function kitMesh(parts,style,canopy=false){
  const body=partBody;
  if(!style&&!canopy)return partsMesh(parts);
  try{
    partBody=(out,p)=>{
      const k=p.d.key;
      if(canopy&&k==='chute'){
        if(style){
          PK.k=GREEBLE_K;
          kitTools(out,PK.o,style===2).chute(true);
        }else body(out,p);
        PK.k=GREEBLE_K;
        drawSilk(out,PK.o,style);
        return;
      }
      if(!style)return body(out,p);
      if(!craftEngines.includes(k)&&!['fins','dec','shield','chute'].includes(k))return body(out,p);
      PK.k=GREEBLE_K;
      const art=kitTools(out,PK.o,style===2);
      if(craftEngines.includes(k))art.thruster(p);
      else art[k]();
    };
    // Apply the earlier tank and capsule proposals to the assembled views.
    // These wrappers unwind synchronously. The original mesh functions are
    // restored even when a study fails to render.
    if(!style)return partsMesh(parts);
    const draw=partBody;
    partBody=(out,p)=>{
      if(p.d.key==='pod'||p.d.key==='crew'){
        PK.k=GREEBLE_K;
        drawCabin(out,PK.o,p.d.key==='crew');
      }else draw(out,p);
    };
    const detail=greebles;
    try{
      greebles=(out,p,all)=>{if(p.d.kind!=='pod')detail(out,p,all)};
      return tankStudy(parts,3);
    }finally{greebles=detail}
  }finally{partBody=body;PK=PK0}
}
function kitTools(out,o,closed){
  const tau=Math.PI*2;
  const white=[.89,.876,.825],grey=[.6,.638,.66],dark=[.125,.155,.192,2],
    joint=[.035,.042,.052,2],alloy=[.73,.76,.79,1],steel=[.4,.43,.48,1],
    brass=[.84,.56,.25,1],copper=[.73,.349,.175,1],orange=[.98,.32,.078];
  const P=(a,r,y,t=0)=>[o[0]+r*Math.sin(a)+t*Math.cos(a),o[1]+y,o[2]+r*Math.cos(a)-t*Math.sin(a)];
  const boxAt=(a,r,y,w,h,d,c,t=0)=>rbox(out,P(a,r,y,t),d/2,h/2,w/2,c,Math.PI/2-a);
  const rod=(A,B,r,c,n=8)=>tube(out,A,B,r,c,n,true);
  const spin=(pr,n=48,caps=[false,false])=>lathe(out,pr,o,n,caps);
  const band=(r,b,t,c,n=48)=>spin([[r,b,c],[r,t,c]],n);
  const each=(n,f,offset=0)=>{for(let j=0;j<n;j++)f((j+offset)*tau/n,j)};
  function tri(A,B,D,c){
    const n=norm(cross(sub(B,A),sub(D,A)));
    for(const p of [A,B,D])pv(out,p,n,c);
  }
  function quad(A,B,D,E,c){tri(A,B,D,c);tri(A,D,E,c)}
  // A sector with a lip, separate side edges and a curved face.
  function plate(a,w,profile,c,n=5){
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
    spin([[0,b-.006,joint],...inner,[R,0,alloy],...outer],56);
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
  function fins(){
    spin([[.56,0,alloy],[.604,0,alloy],[.625,.018,steel],[.625,.06,dark],[.61,.075,dark],
      [.61,.075,closed?white:dark],[.61,.821,closed?white:dark],[.61,.821,steel],[.625,.84,steel],[.625,.89,dark],[.611,.9,alloy],[.565,.9,steel],[.554,.876,steel],[.554,.024,dark],[.56,0,steel]],48);
    band(.626,.845,.858,orange);
    each(24,a=>{
      for(const y of [.038,.872])rod(P(a,.623,y),P(a,.63,y),.009,alloy,6);
    },.5);
    each(4,(a,j)=>{
      const face=closed?white:j%2?dark:white;
      const V=(r,y,t)=>P(a,r,y,t);
      // Stations cut the swept outline into real tapered faces with a
      // distinct top chamfer, tip cap and a visible trailing bevel.
      const stations=closed?[[.613,.02,.885,.06],[.712,.038,.811,.045],
        [1.19,.127,.59,.025],[1.452,.221,.442,.015],[1.525,.292,.371,.008]]:
        [[.613,.015,.877,.049],[.704,.015,.83,.036],[1.225,.015,.563,.022],
         [1.461,.015,.442,.014],[1.525,.055,.364,.008]];
      const ring=([r,l,u,w])=>[V(r,l,0),V(r,l+.045,w*.75),V(r,u-.14*(u-l),w),
        V(r,u,0),V(r,u-.14*(u-l),-w),V(r,l+.045,-w*.75)];
      const rings=stations.map(ring);
      for(let i=1;i<rings.length;i++){
        const x=rings[i-1],y=rings[i];
        for(let k=0;k<6;k++){
          const l=(k+1)%6;
          const c=i===4?orange:(k===2||k===3)?alloy:(k===0||k===5)?steel:i===1?dark:i===3&&closed?dark:face;
          quad(x[k],x[l],y[l],y[k],c);
        }
      }
      const end=rings.at(-1);
      for(let i=1;i<5;i++)tri(end[0],end[i],end[i+1],orange);
      for(const sign of [-1,1]){
        const t=sign*.064;
        quad(V(.606,.04,t),V(.771,.05,t*.64),V(.676,.763,t*.78),V(.606,.837,t),steel);
        for(let i=0;i<5;i++){
          const q=V(.65,.112+.133*i,sign*.053);
          rod(q,add(q,mul([Math.cos(a),0,-Math.sin(a)],sign*.012)),.011,alloy,6);
        }
      }
      if(!closed)boxAt(a,.621,.197,.122,.187,.058,dark);
      else plate(a+Math.PI/4,.334,[[.614,.078],[.614,.82]],dark);
    });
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
      [.3,.194,steel],[.301,.214,alloy],[.268,.22,dark],[.25,.171,joint],[0,.171,joint]],48,[true,false]);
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
  return {thruster,fins,dec,shield,chute};
}
// Static silhouette comparison. The original is the game's simple canopy
// profile, scaled for the same illustration. New cloth has raised gores.
function drawSilk(out,o,id){
  const greySilk=[.667,.617,.56,2];
  const R=2.36,b=3.94,H=1.416,origin=add(o,[0,b,0]);
  if(!id){
    lathe(out,[[R,0,C.O],[.92*R,.35*H,C.O],[.92*R,.35*H,C.W],[.7*R,.7*H,C.W],
      [.7*R,.7*H,C.O],[.38*R,.92*H,C.O],[0,H,C.W]],origin,24,[false,false]);
    return;
  }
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
    const mid=add(o,[.258*Math.sin(a),.604,.258*Math.cos(a)]);
    cord(edge,mid,.006,silk);
    cord(mid,add(o,[.234*Math.sin(a),.167,.234*Math.cos(a)]),.01,dark);
    for(let k=0;k<10;k++){
      const t=k/10,v=(k+1)/10;
      const c=id===1?(j%4<2?flame:silk):k<1?dark:k===1||k>=8||j%8===0?flame:silk;
      for(let i=0;i<6;i++){
        const u=i/6,w=(i+1)/6,A=point(j,u,t),B=point(j,w,t),D=point(j,w,v),E=point(j,u,v);
        const N=norm(cross(sub(B,A),sub(E,A)));
        for(const p of [A,B,D,A,D,E])pv(out,p,N,c);
        if(k===0)cord(A,B,.009,dark);
        if(k===9)cord(D,E,.012,dark);
      }
      cord(point(j,0,t),point(j,0,v),.006,greySilk);
    }
  }
}
