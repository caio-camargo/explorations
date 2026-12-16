// Launchpad · Cape · original scenery, +Y up, +Z south
'use strict';
const TAU=Math.PI*2,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];
const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]),times=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>times(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>plus(times(a,1-t),times(b,t));
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
const {sin,cos,PI}=Math;
const frame=(x=X,y=Y,z=Z,p=O)=>[x,y,z,p],at=p=>frame(X,Y,Z,p);
const rx=a=>frame(X,[0,cos(a),sin(a)],[0,-sin(a),cos(a)]);
const ry=a=>frame([cos(a),0,-sin(a)],Y,[sin(a),0,cos(a)]);
const rz=a=>frame([cos(a),sin(a),0],[-sin(a),cos(a),0],Z);
const vector=(m,v)=>[0,1,2].map(i=>m[0][i]*v[0]+m[1][i]*v[1]+m[2][i]*v[2]);
const point=(m,v)=>plus(m[3],vector(m,v));
const chain=(a,b,...rest)=>{const m=frame(...b.slice(0,3).map(v=>vector(a,v)),point(a,b[3]));return rest.length?chain(m,...rest):m};
const rgb=(s,m=0)=>[...s.match(/../g).map(c=>parseInt(c,16)/255),m];

const navy=rgb("23374a"),iron=rgb("475761",1),silver=rgb("a8b6ba",1),white=rgb("f5f1e5"),cream=rgb("e2ddc8"),rust=rgb("b84727"),orange=rgb("ec5531"),gold=rgb("ffb22e"),red=rgb("d9412a"),teal=rgb("16787c"),blue=rgb("28536a"),glass=rgb("214d63",2),black=rgb("1e272b"),tar=rgb("51585b",3),slab=rgb("c2bdb0",4),stone=rgb("948f82",4),rubber=rgb("282a2b"),yellow=rgb("ffbd3d"),lit=rgb("ffebc6",6),beacon=rgb("ff4523",7),grass=rgb("819947",8),siding=rgb("e7e6dc",9);
const pi=PI,side=[-1,1],tint=(c,k)=>c.map((v,i)=>i===3?v:v*k);
function buildCape(){
  const nodes=[];
  function group(p=O,rot=frame(),kind='fixed'){
    const g={halos:[],data:[],local:chain(at(p),rot),kind};nodes.push(g);return g;
  }
  const works=group(),pad=group(),tower=group(),rocket=group(O,frame(),'ship'),gantry=group(O,frame(),'gantry');
  let seed=76;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function vertex(g,p,n,c,u=0,v=0){g.data.push(...p,...n,...c,u,v)}
  function quad(g,a,b,c,d,col,normals=null,uv=[[0,0],[1,0],[1,1],[0,1]]){
    const n=unit(cross(minus(b,a),minus(d,a))),p=[a,b,c,d];
    for(const i of [0,1,2,0,2,3])vertex(g,p[i],normals?normals[i]:n,col,...uv[i]);
  }
  function box(g,p,size,c,rot=frame()){
    if(c===lit)g.halos.push([...p,Math.min(4,1.88*size[0]),0]);
    const h=size.map(x=>x*.5),B=rot.slice(0,3);
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const j=(i+1)%3,k=(i+2)%3,q=plus(p,times(B[i],sign*h[i]));
      const P=(a,b)=>plus(q,plus(times(B[j],a*sign*h[j]),times(B[k],b*h[k])));
      quad(g,P(-1,-1),P(1,-1),P(1,1),P(-1,1),c);
    }
  }
  function rod(g,a,b,r,c,seg=8,cap=true,end=r){
    const delta=minus(b,a),l=Math.hypot(...delta);if(l<1e-7)return;
    const D=times(delta,1/l),U=unit(cross(D,Math.abs(D[1])>.88?Z:Y)),V=cross(D,U);
    const axis=i=>plus(times(U,cos(i*TAU/seg)),times(V,sin(i*TAU/seg)));
    for(let i=0;i<seg;i++){
      const u=axis(i),v=axis(i+1),A=plus(a,times(u,r)),B=plus(a,times(v,r)),C=plus(b,times(v,end)),E=plus(b,times(u,end));
      const nu=unit(plus(u,times(D,(r-end)/l))),nv=unit(plus(v,times(D,(r-end)/l)));
      quad(g,A,B,C,E,c,[nu,nv,nv,nu]);
      if(cap){for(const p of [a,B,A])vertex(g,p,times(D,-1),c);for(const p of [b,E,C])vertex(g,p,D,c)}
    }
  }
  const disk=(g,y,h,r,c,n=32,r2=r)=>rod(g,[0,y,0],[0,y+h,0],r,c,n,true,r2);
  function ball(g,p,r,c,n=28,scale=[1,1,1]){
    const dir=(i,j)=>[cos(i*TAU/n)*cos(j*TAU/n-PI/2),sin(j*TAU/n-PI/2),sin(i*TAU/n)*cos(j*TAU/n-PI/2)];
    for(let i=0;i<n;i++)for(let j=0;j<n/2;j++){
      const ns=[dir(i,j),dir(i,j+1),dir(i+1,j+1),dir(i+1,j)];
      quad(g,...ns.map(v=>plus(p,v.map((q,k)=>q*r*scale[k]))),c,ns.map(v=>unit(v.map((q,k)=>q/scale[k]))));
    }
  }
  function arc(g,p,r,d,c,n=40){
    const P=i=>plus(p,[r*cos(TAU*i/n),0,r*sin(TAU*i/n)]);
    for(let i=0;i<n;i++)rod(g,P(i),P(i+1),d,c,6,false);
  }
  function wire(g,points,r,c){
    for(let i=1;i<points.length;i++)rod(g,points[i-1],points[i],r,c,6,false);
  }

  const B=(g,x,y,z,w,h,d,c,r)=>box(g,[x,y,z],[w,h,d],c,r);
  const C=(g,x,y,z,r,h,c,R=r,n=24)=>rod(g,[x,y,z],[x,y+h,z],r,c,n,true,R);
  const R=(g,a,b,r,c,n=6)=>rod(g,a,b,r,c,n,false);
  const dotLight=(g,x,y,z,r=.16,c=beacon)=>{ball(g,[x,y,z],r,c,8);g.halos.push([x,y,z,12*r,c===beacon?1:0])};
  function beam(g,a,b,w,h,c){
    const v=minus(b,a),u=unit(v),k=unit(cross(u,Math.abs(u[1])>.98?Z:Y));
    box(g,mix(a,b,.5),[w,Math.hypot(...v),h],c,frame(k,u,cross(k,u)));
  }
  function stripe(g,x,z,u,v,w,color=white,y=.112,h=.009){
    beam(g,[x,y,z],[u,y,v],w,h,color)
  }
  function pipe(g,path,r,c,n=8){
    for(let i=1;i<path.length;i++){
      R(g,path[i-1],path[i],r,c,n);
      if(i<path.length-1)ball(g,path[i],r,c,8);
    }
  }
  function fence(g,a,b,h=1.04,c=gold,r=.038,spacing=2.4){
    const n=Math.ceil(Math.hypot(...minus(b,a))/spacing);
    for(let i=0;i<=n;i++){
      const p=mix(a,b,i/n);R(g,p,plus(p,[0,h,0]),r,c,4);
    }
    for(const k of [.49,1])R(g,plus(a,[0,h*k,0]),plus(b,[0,h*k,0]),r,c,5);
  }
  function deck(g,x,y,z,w,d,c=iron,edge=gold,open=0){
    B(g,x,y-.114,z,w,.228,d,c);
    if(edge)for(const s of side){
      if(open!==s)fence(g,[x+s*w/2,y,z-d/2],[x+s*w/2,y,z+d/2],.98,edge);
      fence(g,[x-w/2,y,z+s*d/2],[x+w/2,y,z+s*d/2],.98,edge);
    }
  }
  function lattice(g,x,z,y,h,w,d,N,c,r=.15,band=false){
    for(const s of side)for(const t of side)B(g,x+s*w/2,y+h/2,z+t*d/2,r*2,h,r*2,c);
    for(let i=0;i<N;i++){
      const b=y+i*h/N,t=b+h/N,k=band&&i%4===2?white:c;
      for(const s of side){
        B(g,x+s*w/2,b,z,r*1.5,r*1.6,d,k);B(g,x,b,z+s*d/2,w,r*1.6,r*1.5,k);
        for(const q of side){
          beam(g,[x+s*w/2,b,z+q*d/2],[x+s*w/2,t,z-q*d/2],r*.76,r*.76,k);
          beam(g,[x+q*w/2,b,z+s*d/2],[x-q*w/2,t,z+s*d/2],r*.76,r*.76,k);
        }
      }
    }
  }
  // Stencil lettering on vertical panels or pavement.
  const letters={'0':'1245786301','1':'142-258-78','2':'012543678','3':'012543-5876','4':'0345-258','5':'210345876','6':'2103678543','7':'01247','8':'012587630-345','9':'54301258',
    'A':'6301258-345','B':'63012543-45876','C':'2103678','D':'63015-15876','E':'2103678-34','F':'21036-34','G':'210367854','H':'036-258-345','I':'012-147-678','K':'036-2348','L':'03678','M':'6304258','N':'63048-852','O':'012587630','P':'63012543','R':'63012543-48','S':'210345876','T':'012-147','U':'0367852','V':'03752','W':'0364852','X':'048-246','Y':'047-24','Z':'0124678','-':'345'};
  letters[0]='012587630';letters[1]='142-47-678';letters[2]='012543678';letters[3]='0125876-45';
  function text3(g,str,p,h,c=white,plane=frame()){
    const w=h*.632;
    for(let i=0;i<str.length;i++)for(const segment of (letters[str[i]]||'').split('-')){
      const atIndex=j=>plus(p,vector(plane,[(i-(str.length-1)/2)*w*1.45+(j%3-1)*w*.5,(1-Math.floor(j/3))*h*.5,0]));
      for(let j=1;j<segment.length;j++)beam(g,atIndex(+segment[j-1]),atIndex(+segment[j]),h*.124,Math.abs(plane[2][1])>.9?.035:h*.092,c);
    }
  }
  function insignia(g,x,y,z,r){
    rod(g,[x,y,z],[x,y,z+.05],r,teal,40);
    const path=[];
    for(let i=0;i<=36;i++){const a=i*TAU/36;path.push([x+r*1.23*cos(a),y+r*(.47*cos(a)+.32*sin(a)),z+.094])}
    wire(g,path,r*.056,white);ball(g,[x+r*.67,y+r*.58,z+.125],r*.19,gold,12);
  }

  function flight(){
    const g=rocket;
    // A painted civilian orbital stack for scale.
    const drum=(y,h,r,c,R=r)=>C(g,0,y,0,r,h,c,R,48);
    drum(3,1.48,1.52,iron,1.03);drum(4,1.46,2.08,navy,2.46);
    drum(5.43,1,2.48,teal);drum(6.42,15.05,2.45,white);
    for(let j=0;j<32;j++){
      const a=TAU*j/32,p=r=>[r*sin(a),0,r*cos(a)];
      if(j%4<2){
        const q=p(2.45);B(g,q[0],8.1,q[2],.49,3.3,.026,navy,ry(a));
      }
      if(j%4===0){
        const q=p(2.45);B(g,q[0],14,q[2],.11,15.2,.11,cream,ry(a));
      }
    }
    for(const y of [5.47,10,10.36,19.96,20.27,21.4])drum(y,.087,2.49,y<10.1?gold:silver);
    drum(21.43,1.92,2.46,navy);drum(23.32,2.04,2.456,cream,1.88);
    drum(25.34,6.81,1.89,white);drum(25.36,.45,1.91,orange);drum(31.67,.58,1.92,teal);
    drum(32.21,1.51,1.88,navy);drum(33.72,.33,1.95,silver);
    drum(34,3.84,1.92,white,.83);drum(37.81,.73,.83,navy,.69);
    drum(38.51,.82,.69,orange,.25);drum(39.28,.55,.24,white,.075);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      const p=(r,y)=>[r*sin(a),y,r*cos(a)];
      rod(g,p(1.212,36),p(1.412,36.06),.341,iron,16);
      rod(g,p(1.412,36.06),p(1.433,36.07),.274,glass,16);
    }
    for(const s of side){
      insignia(g,0,17.74,s*2.445,.972);
      for(let j=0;j<3;j++)B(g,0,15.5-j*.38,s*2.466,1.11-j*.23,.175,.031,j?navy:orange);
      C(g,s*3.259,4.08,0,.785,1.05,iron,1.032);
      C(g,s*3.259,5.1,0,1.057,11.66,cream);
      for(const y of [5.3,6,14.75,16.36])C(g,s*3.259,y,0,1.076,.252,y<6?teal:orange);
      C(g,s*3.259,16.76,0,1.057,3.34,white,.11);
      C(g,s*3.259,20,0,.125,.435,orange,0);
      B(g,s*3.259,11,1.044,.18,10.31,.046,white);
    }
  }
  function table(){
    const g=pad;
    B(g,0,.29,0,17,.58,15,stone);
    B(g,0,1.11,0,15,1.14,13,iron);
    for(const s of side){
      for(let j=-3;j<=3;j++){
        B(g,2.17*j,1.355,s*6.65,.334,1.65,.52,silver);
        B(g,7.62*s,1.33,1.89*j,.46,1.66,.27,silver);
      }
      B(g,0,2.27,6.84*s,16.35,.54,.29,orange);
      B(g,s*7.97,2.27,0,.25,.54,13.77,orange);
      B(g,s*5.38,1.33,6.63,2.34,.76,.6,black);
      for(let i=0;i<10;i++)B(g,s*5.38,.276+i*.237,10.798-.398*i,2.31,.21,.45,slab);
      for(const t of side){
        pipe(g,[[s*5.38+t*1.11,.24,11],[s*5.38+t*1.11,1.21,11],[s*5.38+t*1.11,3.42,7.34],[s*5.38+t*1.11,3.42,6.8]],.056,gold);
        for(let i=0;i<=3;i++)R(g,[s*5.38+t*1.11,.2+i*.56,10.91-i*.93],[s*5.38+t*1.11,1.25+i*.56,10.91-i*.93],.043,gold);
      }
      fence(g,[s*7.64,2.56,-6.39],[s*7.64,2.56,6.47]);
      fence(g,[s*4.01,2.56,6.44],[s*2.9,2.56,6.44]);
      B(g,s*3.3,.739,20,.624,1.42,26.2,stone);
      B(g,s*3.3,1.46,20,.667,.1,26.26,iron);
      for(let j=0;j<11;j++)B(g,s*3.71,.7,7.8+j*2.42,.4,1.37,.39,stone);
      for(const t of side){
        const x=s*2.04,z=t*2.23;
        B(g,x,3.43,z,.83,1.76,.81,orange);B(g,x,4.23,z,1.11,.34,.93,iron);
        beam(g,[x,3.83,z],[s*3.21,2.57,t*3.27],.33,.36,silver);
      }
    }
    B(g,0,2.28,0,16,.563,13.49,iron);
    C(g,0,2.56,0,4.2,.091,silver);C(g,0,2.65,0,3.89,.041,black);
    B(g,0,.15,19.94,6,.165,26.63,tint(tar,.51));
    for(let j=0;j<16;j++)B(g,0,.241,7.57+j*1.59,5.97,.026,.054,iron);
    for(const s of side)for(let j=0;j<16;j++)B(g,4.24*s,.144,14+j*1.14,.823,.01,.298,yellow,ry(s*.68));
  }
  function service(){
    const g=tower,x=10;
    B(g,x,.48,0,6.7,.97,6.3,stone);
    lattice(g,x,0,.89,42,4.06,4.31,12,orange,.205,true);
    B(g,x,21.86,0,1.61,42,1.69,iron);
    for(const s of side)for(let j=0;j<3;j++)C(g,x+1.47*s,.84,-1.05+j*.47,.146,42,[silver,white,rust][j],.146,10);
    for(let i=0;i<=6;i++){
      const y=.91+7*i;
      deck(g,x,y,0,5.52,5.51,i%3===0?white:iron,gold,-1);
      if(i<6){
        for(let j=0;j<12;j++){
          const off=j%6,dir=j<6?1:-1;
          B(g,x+dir*(-1.61+off*.58),y+.254+j*.58,1.475,.69,.13,.86,cream);
        }
        for(let j=0;j<2;j++){
          const t=j===0?1:-1;
          for(const z of [1.02,1.932])beam(g,[x-1.74*t,y+j*3.49+.12,z],[x+1.74*t,y+(j+1)*3.49+.12,z],.096,.156,rust);
          beam(g,[x-1.74*t,y+j*3.49+1.01,1.93],[x+1.74*t,y+(j+1)*3.49+1.01,1.93],.061,.071,yellow);
        }
      }
      if(i===2||i===4||i===5){
        const a=group([x-2.46,y,0],frame(),'bridge');
        const w=i===2?5.08:i===5?6.025:5.604;
        deck(a,-w/2,0,0,w,1.69,white,gold,-1);
        for(const s of side){
          for(let j=0;j<4;j++)beam(a,[-w*j/4,0,s*.8],[-w*(j+1)/4,-.69,s*.8],.107,.107,orange);
          B(a,-w/2,-.689,s*.8,w,.117,.107,orange);
          pipe(a,[[0,-.33,s*.57],[-w,-.33,s*.57],[-w,-.91,s*.57]],.105,silver);
        }
        B(a,-w+.674,1.09,0,1.61,2.18,1.81,cream);B(a,-w+.674,1.358,0,1.671,.78,1.86,glass);
        B(a,-w+.674,2.23,0,1.86,.18,2.07,white);
      }
    }
    deck(g,x,43.26,0,6.47,6.42,white,gold);
    B(g,x,44.49,.34,3.943,2.45,3.411,orange);B(g,x,44.77,.34,4,.92,3.47,glass);
    for(const s of side)for(let i=-1;i<=1;i++)B(g,x+i*1.4,44.76,.34+s*1.774,.094,1.06,.093,white);
    B(g,x,45.74,.34,4.42,.25,3.912,white);
    C(g,x,45.82,0,1.26,.67,iron);
    for(const s of side){
      B(g,7.6,46.67,s*.511,18,.25,.18,orange);
      B(g,7.6,47.89,s*.511,18,.18,.18,orange);
      for(let j=0;j<16;j++)beam(g,[-1.4+1.125*j,46.68,s*.51],[-.275+1.125*j,47.89,s*.51],.13,.12,j%4===0?cream:orange);
      R(g,[-1.391,48,s*.51],[10,51.131,s*.39],.069,iron);
      R(g,[16.45,48,s*.51],[10,51.131,s*.39],.069,iron);
    }
    B(g,x,49.29,0,1.216,4.225,.86,orange);B(g,15.71,46.55,0,2.105,2.401,2.25,stone);
    C(g,x,51,0,.107,4.17,white);dotLight(g,x,55.27,0,.227);
    R(g,[-.47,46.55,0],[-.47,43.96,0],.058,black);B(g,-.47,43.75,0,.484,.621,.43,yellow);
    for(const s of side){
      B(g,x,39.51,s*2.411,3.58,4,.166,rust);
      text3(g,'07',[x,39.51,s*2.544],1.815,white,ry(s<0?PI:0));
      dotLight(g,x+s*2.7,44.31,2.7,.151);
    }
    for(const s of side){
      const x=8.34*s;
      B(gantry,x,1.09,0,2.81,1.68,11,blue);
      lattice(gantry,x,0,1.94,33,3.54,7.55,8,teal,.236);
      for(let i=0;i<5;i++)deck(gantry,x,2.22+i*7.88,0,4.72,9.11,white,yellow);
      for(let j=-2;j<=2;j++)rod(gantry,[x-1.55,.782,j*2],[x+1.55,.782,j*2],.58,iron,12);
      B(gantry,x,36.23,0,3.811,2.76,8.44,siding);B(gantry,x,36.81,0,3.856,.91,8.471,glass);
    }
    B(gantry,0,35.31,0,20.13,1.34,8.33,teal);B(gantry,0,37.93,0,21.12,.47,9.04,white);
    B(gantry,0,36.77,0,12.66,1.88,7.9,siding);B(gantry,0,36.83,4,12.67,.883,.1,glass);
    for(const s of side){
      beam(gantry,[8.34*s,27.7,3.6],[3.1*s,34.67,3.6],.43,.49,teal);
      dotLight(gantry,s*10,38.37,3.84,.2);
    }
  }
