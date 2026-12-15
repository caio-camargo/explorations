// Original Launchpad pressure suits. Metres, +Z forward, articulated around local joint axes.
'use strict';
const SUIT_ART=(()=>{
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
const AL=rgb('b6c0cb',1),TI=rgb('555f6b',1),STEEL=rgb('778897',1),BLACK=rgb('151c24'),VOID=rgb('070c14'),
  GOLD=rgb('e4a23a',2),SILVER=rgb('bbc5d1',2),WHITE=rgb('e9e7dd'),IVORY=rgb('cbc9be'),COPPER=rgb('bf7541',1),
  GLASS=rgb('153962',4),CELL=rgb('17356b',3),GILT=rgb('e0ac50',1),BLANKET=rgb('292e35',2),RED=rgb('f35826'),MIRROR=rgb('d7e2ed',5);
const LAMP=rgb('4ff5ce',6),WARN=rgb('ffb648',6),RUBBER=rgb('28292b'),INSET=rgb('293440',1);
const suits=[
 ['Relay','Cape','First flights','Launch','d6ad68','Silver pressure fabric, a narrow gold face seal and a pair of lights on the glove. The overboots lace up the instep.'],
 ['Lark','Steppe','Selene era','Launch','76afff','Royal blue lacing joins the canvas hood and torso. A portable ventilator travels with the crew to the hatch.'],
 ['Signal','Cape','Later flights','Launch','ff884a','A heavy orange coverall under a black restraint harness. The wide white helmet and wrist mirror stand out from the pad.'],
 ['Traverse','Cape','Selene era','EVA','ff735c','The chest controls sit within reach of both gloves. Paired work lights, a camera and a tall service pack widen the silhouette.'],
 ['Boreal','Steppe','Selene era','EVA','6bc9df','A single rigid body runs from helmet to waist. Crew enter through the hinged rear shell. A tether carries the controls below the visor.']
];
const fabric=s=>rgb(s,7),CLOTH=fabric('eceae2'),CORD=fabric('232a35'),SLATE=fabric('414956'),SEAM=fabric('a6a79e'),
  WEAVE=rgb('c0c7ce',8),BLUE=fabric('295cae'),RUBY=fabric('cd3d32'),ORANGE=fabric('ec5b1c'),LEATHER=fabric('2e3337'),
  BRONZE=rgb('dea14b',9),ONYX=rgb('142438',10),BEACON=rgb('ffedca',6),CYAN=rgb('84f4f0',6);
function suitModel({id,pose,raised,person,lights,compact=false}){
  const nodes=[];
  let owner=0;
  function node(parent,local=frame()){
    const g={parent,local,owner,data:[],world:frame()};nodes.push(g);return g;
  }
  function vertex(g,p,n,c,u=0,v=0){g.data.push(...p,...n,...c,u,v)}
  function quad(g,a,b,c,d,col,normals=null,uv=[[0,0],[1,0],[1,1],[0,1]]){
    const n=unit(cross(minus(b,a),minus(d,a))),p=[a,b,c,d];
    for(const i of [0,1,2,0,2,3])vertex(g,p[i],normals?normals[i]:n,col,...uv[i]);
  }
  function box(g,p,size,c,rot=frame()){
    const h=size.map(x=>x*.5),B=rot.slice(0,3);
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const j=(i+1)%3,k=(i+2)%3,q=plus(p,times(B[i],sign*h[i]));
      const P=(a,b)=>plus(q,plus(times(B[j],a*sign*h[j]),times(B[k],b*h[k])));
      quad(g,P(-1,-1),P(1,-1),P(1,1),P(-1,1),c);
    }
  }
  function rod(g,a,b,r,c,seg=8,cap=true,end=r){
    if(compact)seg=seg>18?12:Math.min(seg,5);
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
    if(compact)n=n>18?10:6;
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
  const relay=id===0,lark=id===1,signal=id===2,trek=id===3,polar=id===4,eva=trek||polar;
  const main=[WEAVE,fabric('e4dfcb'),ORANGE,CLOTH,fabric('d9ded8')][id];
  const accent=[GILT,BLUE,BLACK,RUBY,BLUE][id],trim=[STEEL,BLUE,CORD,SEAM,TI][id];
  const glove=[WEAVE,BLUE,LEATHER,CLOTH,CLOTH][id],boots=[WEAVE,SLATE,LEATHER,CLOTH,IVORY][id];
  const bulk=[.94,1,1.07,1.15,1.11][id];
  const sides=[-1,1],off=(g,p,...rot)=>node(g,rot.length?chain(at(p),...rot):at(p));
  const signpow=(v,e)=>Math.sign(v)*Math.abs(v)**e;
  function grid(g,R,C,pos,c,close=false){
    if(compact&&C>=20){
      C=C>=48?24:10;
      if(R>=10)R=Math.ceil(R*.44);
    }
    const pp=[],normals=[];
    for(let j=0;j<=R;j++)pp.push(Array.from({length:C+1},(_,i)=>pos(close&&i===C?0:i/C,j/R)));
    for(let j=0;j<=R;j++){
      const row=pp[j],nn=[];
      for(let i=0;i<=C;i++){
        const du=minus(row[i<C?i+1:close?1:C],row[i?i-1:close?C-1:0]);
        const dv=minus(pp[Math.min(R,j+1)][i],pp[Math.max(j-1,0)][i]);
        nn.push(unit(cross(du,dv)));
      }
      normals.push(nn);
    }
    for(let j=0;j<R;j++)for(let i=0;i<C;i++)quad(g,pp[j][i],pp[j][i+1],pp[j+1][i+1],pp[j+1][i],c,
      [normals[j][i],normals[j][i+1],normals[j+1][i+1],normals[j+1][i]]);
  }
  // A shaped cloth panel. Each row gives height, half width, half depth and optional forward offset.
  function loft(g,rows,c,e=.88,wrinkle=0,seed=0,N=24){
    const R=rows.length-1;
    grid(g,wrinkle?Math.max(36,R):R,N,(u,v)=>{
      const j=Math.min(R-1,Math.floor(v*R)),w=v*R-j,a=TAU*u;
      const m=rows[j],n=rows[j+1],sample=i=>(m[i]||0)*(1-w)+(n[i]||0)*w;
      const f=wrinkle*Math.sin(PI*v)**.5;
      const s=seed+v*39+1.8*cos(a*2+seed)+.8*sin(v*9+a*3);
      const rumple=f*(.48*sin(s)+.23*sin(1.8*s+1.4*a)+.2*cos(a*6+v*13)+.26*sin(a*4-v*5));
      return [signpow(sin(a),e)*(sample(1)+rumple),sample(0),sample(3)+signpow(cos(a),e)*(sample(2)+rumple)];
    },c,true);
  }
  function pad(g,p,size,c,e=.45,rot=null){
    const root=rot?off(g,p,rot):off(g,p),[x,y,z]=size.map(s=>s*.5);
    grid(root,10,20,(u,v)=>{
      const t=(v-.5)*(PI-.003),a=u*TAU,rad=signpow(cos(t),e);
      return [x*signpow(sin(a),e)*rad,y*signpow(sin(t),e),z*signpow(cos(a),e)*rad];
    },c,true);return root;
  }
  function band(g,y,r,h,c,depth=r,e=1,z=0){
    const l=y-h/2,b=Math.min(.003,h*.2);
    loft(g,[[l,r*.87,depth*.87,z],[l,r-b,depth-b,z],[l+b,r,depth,z],[y+h/2-b,r,depth,z],[y+h/2,r-b,depth-b,z],[y+h/2,r*.87,depth*.87,z]],c,e,0,0,32);
  }
  const ring=(g,y,r,h,c)=>disk(g,y-h/2,h,r,c,28);
  function curve(points,n=6){
    const v=[];
    for(let i=0;i<points.length-1;i++){
      const p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
      for(let j=0;j<n;j++){
        const t=j/n;
        v.push(p1.map((x,k)=>x+.5*t*((p2[k]-p0[k])+t*(2*p0[k]-5*x+4*p2[k]-p3[k]+t*(3*(x-p2[k])+p3[k]-p0[k])))));
      }
    }
    v.push(points.at(-1));return v;
  }
  function hose(g,path,r,c,ribs=false){
    const pts=curve(path,compact?3:ribs?9:4);
    let ax=unit(cross(minus(pts[1],pts[0]),Math.abs(unit(minus(pts[1],pts[0]))[1])>.9?X:Y));
    const axes=pts.map((p,i)=>{
      const d=unit(minus(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]));
      const b=unit(cross(d,ax));ax=unit(cross(b,d));return [ax,b];
    });
    grid(g,pts.length-1,10,(u,v)=>{
      const j=Math.round(v*(pts.length-1)),[a,b]=axes[j];
      return plus(pts[j],times(plus(times(a,sin(TAU*u)),times(b,cos(TAU*u))),r));
    },c,true);
    if(ribs)for(let j=1;j<pts.length;j+=2)rod(g,pts[j-1],mix(pts[j-1],pts[j],.45),r*1.09,TI,9,false);
  }
  function strap(g,path,w,c){
    const p=curve(path,compact?2:4);
    for(let j=1;j<p.length;j++){
      const A=p[j-1],B=p[j],ux=unit(cross(minus(B,A),Z)),v=unit(minus(B,A));
      box(g,mix(A,B,.5),[w,Math.hypot(...minus(B,A))+.0018,.008],c,frame(ux,v,unit(cross(ux,v))));
    }
  }
  function plate(g,p,w,h,d,c){
    box(g,p,[w,h,d],c);
    for(const a of sides)for(const b of sides){
      const [x,y,z]=p;rod(g,[x+a*w*.39,y+b*h*.36,z+.5*d],[x+a*w*.39,y+b*h*.36,z+.5*d+.0019],.0025,AL,6);
    }
  }
  function socket(g,x,y,z,r,c){
    const P=k=>[x,y,z+k*r];
    rod(g,P(-.26),P(.22),r,TI,20);
    rod(g,P(.22),P(.48),r*.91,c,16);
    rod(g,P(.48),P(.55),r*.75,AL,20);
    rod(g,P(.55),P(.61),r*.61,VOID,16);
    rod(g,P(.61),P(.64),r*.29,STEEL,12);
  }
  function patch(g,p,k=1){
    const b=off(g,p);
    const P=z=>[0,0,z];
    rod(b,P(-.002),P(.002),.037*k,GILT,24);
    rod(b,P(.002),P(.004),.033*k,INSET,24);
    ball(b,[.003,.003,.004],.019*k,BLUE,16,[1,1,.12]);
    const pts=Array.from({length:25},(_,i)=>[.029*k*cos(i*TAU/24),k*(.009*sin(i*TAU/24)+.011*cos(i*TAU/24)),.009]);
    wire(b,pts,.0018,WHITE);ball(b,[.017*k,.019*k,.008],.004*k,WARN,8);
  }
  // Parent frames live at the actual joints. Changes of pose rotate the entire distal chain.
  const seat=pose===2,wave=pose===1,float=pose===3;
  const root=node(null,at([0,seat?-1.17:-.92,0]));
  const hip=off(root,[0,.895,0]),spine=off(hip,O,rx(seat?-.19:float?.11:.012));
  const H=[.164,.18,.186,.211,.209][id],headY=[.756,.767,.766,.793,.799][id];
  const W=[.184,.188,.202,.219,.233][id],D=[.127,.132,.145,.162,.178][id];
  function folds(g,atY,r,num,step,light=main){
    for(let i=0;i<num;i++){
      const y=atY+step*(i-(num-1)*.5);
      ring(g,y,r*.994,step*1.05,INSET);
      band(g,y,r*1.065,step*.75,i===0||i===num-1?trim:light);
    }
  }
  function laces(g,p,q,r,num,c){
    for(let j=0;j<num;j++){
      const y=p+(q-p)*j/num,n=y+(q-p)/num;
      for(const s of sides){
        rod(g,[s*r*.36,y,r*.96],[-s*r*.36,n,r*.96],.0024,c,5);
        ball(g,[s*r*.36,y,r*.954],.004,AL,8);
      }
    }
  }
  function leg(s){
    const lift=seat?1.47:float?(s<0?.69:.26):s*.042;
    const bend=seat?1.43:float?(s<0?1.13:.64):.09;
    const spread=s*(seat?.108:float?.19:.052);
    const thigh=off(hip,[s*.101*bulk,-.013,0],rz(spread),rx(-lift-.044));
    const shin=off(thigh,[0,-.39,0],rx(bend));
    const ankle=off(shin,[0,-.384,0],rx(float?.23:lift+.044-bend),rz(-spread),ry(s*.125));
    thigh.bone=s>0?1:2;shin.bone=s>0?3:4;ankle.bone=s>0?9:10;
    const r=.098*bulk,k=.083*bulk,a=.073*bulk;
    loft(thigh,[[-.402,k*.8,k],[-.363,k,k*1.04],[-.32,k*1.03,k*1.14],[-.263,r*.99,r*1.04],
      [-.199,r,r*1.1],[-.121,r*1.06,r*1.1],[-.062,r*1.06,r*1.18],[.008,r*.96,r*1.09],[.06,r*.79,r*.9]],main,.85,.008,s*1.25);
    // Seat of the suit, pockets sewn around the outer thigh, knee articulation.
    ball(thigh,[0,-.02,-.014],r,main,20,[1,1.17,1.16]);
    if(trek||polar||signal||lark){
      band(thigh,-.105,r*1.124,polar?.043:.034,trek?RUBY:signal?CORD:polar?(s<0?BLUE:RUBY):BLUE,r*1.227,.85);
      if(eva)band(thigh,-.142,r*1.117,.011,polar?trim:RUBY,r*1.197,.86);
    }
    const bag=off(thigh,[s*r*.64,-.21,r*.724],ry(s*.705));
    if(!relay){
      pad(bag,O,[r*1.38,.149,.046],signal?fabric('c64a1a'):main,.32);
      pad(bag,[0,.043,.023],[r*1.4,.058,.018],main,.31);
      box(bag,[0,.013,.029],[r*1.24,.006,.006],trim);
      box(bag,[.028*s,.041,.038],[.026,.029,.005],lark?BLUE:signal?BLACK:IVORY);
      if(eva)for(let j=-1;j<=1;j++)box(bag,[j*.029,-.027,.026],[.015,.051,.01],SEAM);
    }else{
      band(thigh,-.23,r*1.03,.023,STEEL,r*1.1);
      hose(thigh,[[0,-.08,r*1.14],[0,-.17,r*1.1],[0,-.3,r*1.03]],.004,IVORY);
    }
    if(lark)laces(thigh,-.336,-.267,k*1.12,4,BLUE);
    if(relay)pad(thigh,[0,-.319,0],[k*2.23,.118,k*2.36],main,.72);
    ball(shin,O,k,eva?trim:main,20,[1.01,1.06,1.04]);
    if(eva)folds(shin,-.009,k*1.016,5,.022);
    const pc=signal?fabric('a64322'):lark?BLUE:relay?STEEL:main;
    pad(shin,[0,-.018,k*.894],[k*1.61,.115,.057],pc,.57);
    for(let j=0;j<3;j++)box(shin,[0,.01-.025*j,k*.89+.029],[k*1.07,.005,.005],signal?ORANGE:relay?AL:lark?CLOTH:SEAM);
    loft(shin,[[-.347,a*.77,a*.9],[-.302,a,a],[-.217,k*.93,k],[-.154,k*1.02,k*1.11,-.009],[-.104,k*1.04,k*1.09],[-.056,k,k],[-.013,k*.9,k*.96]],main,.91,.008,3*s);
    band(shin,-.085,k*1.115,.026,relay?STEEL:lark?BLUE:trek?RUBY:polar?accent:main,k*1.24,.9,-.004);
    if(eva||lark)band(shin,-.232,k*1.053,.021,lark?BLUE:trim,k*1.08);
    if(lark)laces(shin,-.227,-.102,k*1.04,6,BLUE);
    if(signal||polar)pad(shin,[0,-.173,k*.95],[.122,.121,.037],signal?ORANGE:IVORY,.34);
    // The toe and arch are shaped independently. The sole has a raised heel and tread blocks.
    const bootZ=.061,br=a*1.15;
    loft(ankle,[[-.093,br*.85,.149,bootZ],[-.077,br,.164,bootZ],[-.046,br*1.02,.169,bootZ],
      [-.009,br,.155,.05],[.026,br*.97,.118,.024],[.067,br*.96,.089,0],[.121,a*1.08,.086]],boots,.54,.002,s);
    pad(ankle,[0,-.084,bootZ],[br*2.13,.038,.34],BLACK,.32);
    for(let j=0;j<8;j++)box(ankle,[0,-.107,-.075+.038*j],[br*1.85,.012,.022],RUBBER);
    for(let j=0;j<3;j++)box(ankle,[0,-.066+j*.015,.223-j*.005],[br*1.34,.008,.009],TI);
    band(ankle,.088,a*1.16,.033,eva?STEEL:trim,.095,.77);
    band(ankle,.112,a*1.11,.012,eva?IVORY:accent,.093,.77);
    if(relay||lark){
      for(let j=0;j<5;j++)for(const d of sides)
        rod(ankle,[d*.041,.011+j*.013,.154-j*.012],[-d*.041,.021+j*.013,.144-j*.012],.0031,relay?BLACK:AL,6);
    }else{
      for(let j=0;j<3;j++)rod(ankle,[-.06,-.001+j*.017,.184-j*.021],[.06,-.001+j*.017,.184-j*.021],.008,signal?SLATE:SEAM);
    }
  }
  function hand(w,s,open){
    const palm=off(w,[0,-.014,0],rx(open?-.08:.04),ry(open?s*1.42:s*.12));
    pad(palm,[0,-.048,.005],[.072,.106,.103],glove,.65);
    pad(palm,[s*.029,-.045,.005],[.025,.067,.077],eva?IVORY:trim,.44);
    for(let i=0;i<4;i++){
      const z=.041-i*.024,L=[.074,.081,.075,.061][i];
      const p=off(palm,[0,-.078,z],rx(open?(i-1.4)*.145:0),rz(-s*(open?.085:.19)));
      const a=[0,-L*.51,0],b=[-s*L*(open?.027:.248),-L*(open?.96:.89),0];
      rod(p,O,a,.014,glove,10,true,.0135);ball(p,a,.0136,glove,10);
      rod(p,a,b,.0135,glove,10,true,.011);ball(p,b,.0114,relay&&i<2?BEACON:eva?SLATE:glove,10);
    }
    const thumb=[-s*.032,-.052,.073];
    rod(palm,[0,-.018,.035],thumb,.021,glove,10,true,.017);
    rod(palm,thumb,[-s*.048,-.08,.077],.017,glove,10,true,.013);ball(palm,[-s*.048,-.08,.077],.013,glove,10);
    return palm;
  }
  function arm(s){
    const open=wave&&s===-1;
    const b=.077*bulk,t=.071*bulk;
    const upper=off(spine,[s*(W+.034),.484,0],rz(s*(open?1.06:seat?.14:float?.56:lark&&s===1?.26:.201)),rx(open?-.21:seat?-.78:float?-.47:.083));
    const forearm=off(upper,[0,-.299,0],rx(open?-.24:seat?-.67:float?-.64:lark&&s===1?-.15:-.32),rz(s*(open?1.79:-.136)));
    const wrist=off(forearm,[0,-.265,0],rx(open?.12:.08),rz(open?s*.13:0));
    upper.bone=s>0?5:6;forearm.bone=s>0?7:8;wrist.bone=s>0?11:12;
    // Sleeve caps roll into the shoulder ring, leaving room for the raised arm.
    ball(upper,O,b*1.11,eva?IVORY:main,24,[1.11,1.13,1.14]);
    loft(upper,[[-.302,t*.91,t],[-.248,t*1.04,t*1.06],[-.178,b,b*1.01],[-.128,b*1.065,b*1.1],[-.082,b*1.08,b*1.15],[-.032,b*1.13,b*1.14],[.011,b*1.06,b*1.075]],main,.92,.0071,s*.77);
    if(eva){
      ring(upper,-.056,b*1.198,.041,TI);ring(upper,-.054,b*1.21,.02,AL);
      band(upper,-.123,b*1.159,.046,trek?RUBY:s>0?RUBY:BLUE,b*1.185,.88);
    }else if(lark||relay)band(upper,-.089,b*1.165,.018,accent,b*1.215,.9);
    else band(upper,-.107,b*1.175,.029,BLACK,b*1.2,.89);
    const shoulder=off(upper,[s*b*.59,-.174,b*.776],ry(s*.63));
    if(s<0)patch(shoulder,[0,0,.003],1);
    else{
      plate(shoulder,[0,0,.004],.085,.055,.009,CORD);
      for(const j of [-1,0,1])box(shoulder,[0,j*.013,.009],[.071,.011,.003],j===-1?RUBY:j?WHITE:BLUE);
      ball(shoulder,[-.018,0,.012],.009,GILT,10,[1,1,.32]);
    }
    ball(forearm,O,t*1.03,trim,18);
    if(eva)folds(forearm,0,t*1.04,5,.018);
    else if(lark)band(forearm,-.001,t*1.127,.024,BLUE);
    else pad(forearm,[0,0,-.006],[t*2.11,.103,t*2.18],main,.74);
    loft(forearm,[[-.248,t*.79,t*.76],[-.221,t*.88,t*.87],[-.183,t,t],[-.12,t*1.072,t*1.09],[-.072,t*1.08,t*1.06],[-.028,t*.92,t*.95]],main,.94,.006,1.3*s);
    if(lark){
      laces(forearm,-.194,-.069,t*1.066,6,BLUE);
      band(forearm,-.078,t*1.177,.016,BLUE);
      band(forearm,-.19,t*1.086,.015,BLUE);
    }
    if((eva||signal)&&s===1){
      const dial=off(forearm,[.026,-.136,t*.974],ry(.35));
      pad(dial,O,[.094,.111,.026],TI,.36);
      plate(dial,[0,0,.016],.083,.099,.01,signal?MIRROR:BLACK);
      if(eva)for(let j=0;j<5;j++)box(dial,[-.004,.032-j*.015,.022],[.054-j*.004,.005,.002],j?WHITE:CYAN);
    }
    ring(forearm,-.219,t*.995,.032,TI);ring(forearm,-.229,t*.998,.012,AL);
    ring(forearm,-.247,t*.925,.024,relay?GILT:signal?BLACK:lark?BLUE:trek?(s>0?BLUE:RUBY):accent);
    ring(forearm,-.269,t*.848,.023,glove);
    hand(wrist,s,open);
    if(lark&&s===1&&!seat&&!float){
      // Rigid handle hanging vertically from a gripped hand.
      const bag=off(wrist,[0,-.117,0],rz(-.124),rx(.067));
      for(const j of sides)rod(bag,[0,-.061,.082*j],[0,0,.067*j],.008,TI);
      rod(bag,[0,0,-.071],[0,0,.071],.011,BLACK);
      pad(bag,[0,-.166,0],[.157,.227,.301],BLUE,.26);
      pad(bag,[0,-.158,0],[.161,.183,.305],IVORY,.26);
      for(let j=-3;j<=3;j++)box(bag,[.081,-.147+j*.015,0],[.005,.008,.175],TI);
      socket(bag,0,-.14,.155,.039,AL);
      for(const j of sides)box(bag,[0,-.168,.112*j],[.166,.232,.022],CORD);
    }
  }

function consoleBox(g,p,k){
    const b=off(g,p,rx(k?-.18:-.08));
    pad(b,O,[.229,.129,.094],k?BLUE:IVORY,.29);
    plate(b,[0,0,.048],.212,.109,.008,TI);
    plate(b,[-.04,.016,.054],.11,.059,.007,BLACK);
    for(let j=0;j<3;j++){
      box(b,[-.055,.032-.013*j,.058],[.059-j*.012,.004,.002],j===2?WARN:CYAN);
      socket(b,.027+.029*j,.018,.056,.012,j===2?RED:WHITE);
    }
    for(let i=0;i<7;i++)box(b,[-.081+.027*i,-.032,.059],[.015,.019,.012],i===5?RUBY:i===1?GILT:IVORY);
    for(const s of sides){
      hose(b,[[s*.095,-.046,.051],[s*.105,-.015,.069],[s*.105,.041,.069],[s*.094,.05,.035]],.005,AL);
      box(b,[s*.073,.066,0],[.046,.008,.04],BLACK);
    }
  }
  function torso(){
    const g=spine;
    loft(g,[[-.076,W*.41,D*.41],[-.042,W*.86,D*.84],[.015,W*1.024,D],[.087,W*1.013,D*1.03],[.148,W*.93,D*.92],[.213,W*.9,D*.98],[.31,W*.976,D],[.421,W*1.051,D*1.05],[.497,W*1.082,D],[.55,W*.944,D*.942],[.592,W*.628,D*.87],[.607,W*.37,D*.51]],main,.81,.0085,1,36);
    const belt=signal?CORD:lark?BLUE:relay?TI:STEEL;
    band(g,.107,W*1.067,signal?.074:.04,belt,D*1.112,.8);
    band(g,.128,W*1.063,.01,relay?GILT:lark?BLUE:AL,D*1.108,.8);
    pad(g,[0,.11,D*1.08],[.091,.056,.029],AL,.32);
    box(g,[0,.11,D*1.08+.015],[.065,.039,.005],signal?RED:BLACK);
    if(!eva){
      for(const s of sides){
        const x=s*W;
        if(signal){
          strap(g,[[x*.69,.548,.04],[x*.66,.492,.125],[x*.51,.42,.149],[x*.34,.324,.154],[x*.36,.249,.148],[x*.61,.11,.138],[x*.8,.028,.1]],.052,BLACK);
          const b=off(g,[x*.59,.455,.145],rz(-s*.29));
          plate(b,O,.067,.062,.013,AL);box(b,[0,0,.009],[.044,.044,.01],CORD);
          box(b,[0,.004,.016],[.051,.012,.005],STEEL);
          strap(g,[[x*.69,.548,.039],[x*.63,.556,-.062],[x*.41,.438,-.156],[-x*.34,.253,-.144],[-x*.57,.1,-.131]],.052,BLACK);
          socket(g,s*.061,.202,.146,.036,s>0?GILT:AL);
          hose(g,[[x*.8,.151,.093],[x*.87,.092,.12],[x*.705,.052,.152],[x*.47,.115,.168]],.009,GILT);
        }else if(lark){
          hose(g,[[x*.8,.541,.062],[x*.6,.463,.128],[x*.42,.385,.135],[x*.137,.272,.14],[x*.11,.12,.144]],.011,BLUE);
          for(let j=0;j<8;j++){
            const w=.021+.008*j,y=.272+.016*j;
            rod(g,[s*w,y,.145],[-s*(w+.008),y+.016,.145],.0029,BLUE);
            ball(g,[s*w,y,.145],.005,STEEL,8);
          }
          socket(g,s*.081,.194,.127,.042,s>0?BLUE:RED);
          hose(g,[[s*.081,.194,.153],[s*.088,.184,.205],[s*.17,.135,.204],[s*.227,.101,.104],[s*.221,.124,-.057],[s*.125,.204,-.128]],.017,IVORY,true);
          strap(g,[[x*.72,.541,.054],[x*.64,.549,-.097],[x*.51,.466,-.135],[x*.41,.305,-.136],[x*.57,.18,-.123],[x*.76,.096,-.114]],.034,BLUE);
        }else{
          hose(g,[[x*.61,.529,.095],[x*.83,.424,.086],[x*.92,.29,.068],[x*.865,.111,.074]],.006,STEEL);
          socket(g,s*.106,.29,.112,.041,GILT);
          hose(g,[[x*.64,.292,.133],[x*.705,.28,.165],[x*1.09,.186,.114],[x*1.025,.136,-.062],[x*.658,.168,-.117]],.011,CORD,true);
          band(g,.187,W*.975,.025,TI,D*1.02,.83);
        }
      }
      if(signal){plate(g,[0,.342,.161],.158,.034,.009,CORD);socket(g,0,.342,.167,.027,AL)}
      if(relay)strap(g,[[.041,.555,.112],[.012,.429,.144],[-.009,.256,.135],[-.034,.131,.135]],.019,SLATE);
      const x=lark?.133:signal?.138:.083;
      patch(off(g,[x,lark?.371:.397,lark?.109:signal?.126:.129],ry(lark||signal?.53:.26)),O,lark?.89:1);
      const tag=off(g,[-x,lark?.371:.386,lark?.11:signal?.125:.126],ry(lark||signal?-.55:-.26));
      plate(tag,O,.078,.033,.011,lark?BLUE:BLACK);
      for(let i=0;i<6;i++)box(tag,[-.022+.009*i,0,.007],[.005,.011,.002],i?WHITE:GILT);
    }else{
      if(polar){
        pad(g,[0,.408,-.037],[.483,.544,.419],IVORY,.38);
        pad(g,[0,.392,.047],[.458,.447,.327],main,.48);
        band(g,.189,.247,.038,TI,.232,.48,-.025);
        band(g,.203,.25,.012,AL,.236,.48,-.025);
        for(const s of sides){
          box(g,[s*.191,.417,.162],[.022,.332,.043],TI);
          hose(g,[[s*.167,.51,.192],[s*.164,.466,.229],[s*.122,.289,.277],[s*.098,.229,.279]],.006,CORD);
          socket(g,s*.136,.345,.21,.032,s<0?BLUE:RUBY);
        }
        patch(g,[0,.443,.218],1.23);
        consoleBox(g,[0,.202,.248],true);
        hose(g,[[.076,.164,.253],[.156,.069,.245],[.218,.084,.131],[.247,.172,0]],.012,BLACK,true);
      }else{
        pad(g,[0,.415,0],[.463,.394,.374],WHITE,.66);
        loft(g,[[.237,.163,.148],[.286,.216,.182],[.436,.226,.185],[.535,.209,.17],[.573,.173,.154]],WHITE,.7);
        band(g,.25,.218,.026,TI,.184,.68);
        consoleBox(g,[0,.411,.211],false);
        for(const s of sides){
          socket(g,s*.077,.304,.185,.038,s>0?BLUE:RUBY);
          socket(g,s*.151,.333,.159,.023,AL);
          hose(g,[[s*.077,.304,.207],[s*.074,.256,.271],[s*.155,.17,.234],[s*.225,.133,.124],[s*.238,.167,-.063],[s*.187,.24,-.201]],.021,WHITE,true);
          hose(g,[[s*.169,.487,.13],[s*.184,.476,.178],[s*.184,.398,.179],[s*.166,.38,.134]],.01,AL);
        }
      }
    }
    const collar=H*(polar?1.083:eva?.899:.868);
    if(polar){
      pad(g,[0,.602,0],[.46,.078,.431],TI,.52);
      pad(g,[0,.628,0],[.454,.048,.432],AL,.57);
      return;
    }
    for(const [y,f,h,m] of [[.559,.94,.042,trim],[.581,1,.029,relay?GILT:STEEL],[.598,.986,.014,BLACK],[.611,1,.017,lark?BLUE:AL]])
      ring(g,y,collar*f,h,m);
  }
  function pack(){
    if(!eva)return;
    const g=off(spine,[0,.453,polar?-.29:-.247],ry(PI));
    if(polar){
      pad(g,[0,.015,-.048],[.516,.715,.264],TI,.34);
      pad(g,[0,.015,.006],[.51,.703,.264],IVORY,.34);
      pad(g,[0,.017,.064],[.479,.654,.165],main,.34);
      pad(g,[0,.036,.102],[.416,.574,.113],SEAM,.32);
      pad(g,[0,.036,.129],[.392,.55,.087],main,.32);
      patch(g,[0,.094,.177],1.63);
      for(let j=0;j<6;j++)box(g,[0,-.115-j*.014,.174],[.219,.007,.006],TI);
      plate(g,[0,.226,.174],.228,.055,.008,BLUE);
      for(let j=0;j<3;j++){
        const y=j*.228-.213;
        rod(g,[-.252,y-.06,.066],[-.252,y+.06,.066],.027,TI,16);
        box(g,[-.219,y,.096],[.067,.06,.055],AL);
        pad(g,[.242,y,.049],[.059,.093,.106],STEEL);
        box(g,[.254,y,.096],[.042,.068,.026],RUBY);
      }
      for(const s of sides)hose(g,[[s*.151,-.111,.166],[s*.151,-.084,.201],[s*.151,.136,.201],[s*.151,.165,.166]],.012,BLUE);
    }else{
      pad(g,[0,.007,0],[.482,.676,.282],IVORY,.29);
      pad(g,[0,.299,0],[.501,.171,.301],CLOTH,.31);
      pad(g,[0,.214,0],[.493,.027,.293],STEEL,.28);
      pad(g,[0,-.284,0],[.489,.121,.299],CLOTH,.26);
      for(const s of sides){
        box(g,[s*.208,-.003,.143],[.032,.62,.022],SEAM);
        box(g,[s*.21,.3,.152],[.031,.167,.023],WHITE);
        for(let j=0;j<3;j++){
          box(g,[s*.21,.173-j*.2,.16],[.049,.064,.019],TI);
          box(g,[s*.21,.173-j*.2,.173],[.037,.031,.009],AL);
        }
        socket(g,s*.154,-.28,.154,.037,s>0?BLUE:RUBY);
        hose(g,[[s*.227,.161,.064],[s*.274,.128,.063],[s*.274,-.104,.064],[s*.228,-.135,.065]],.013,WHITE);
      }
      pad(g,[0,-.007,.134],[.356,.389,.079],CLOTH,.29);
      plate(g,[0,.041,.174],.243,.156,.007,TI);
      pad(g,[0,.041,.18],[.222,.136,.01],BLUE,.25);
      box(g,[0,-.004,.188],[.216,.024,.005],RUBY);
      patch(g,[0,.053,.187],1.31);
      for(let j=0;j<6;j++)box(g,[0,-.083-j*.012,.176],[.212,.006,.005],SLATE);
      plate(g,[0,.297,.153],.279,.09,.008,IVORY);
      for(let j=-6;j<=6;j++)box(g,[j*.017,.297,.159],[.009,.056,.004],INSET);
      rod(g,[.215,.368,0],[.216,.44,0],.017,BLACK);
      rod(g,[.216,.44,0],[.231,.585,0],.004,TI);
      ball(g,[.231,.585,0],.009,RUBY,12);
    }
  }

  function face(g){
    const idx=person??id;
    const skin=rgb(['cf8b62','e6ae85','995738','b87047','e8b389'][idx],11);
    const shade=skin.map((v,i)=>i===3?0:v*.74);
    const hair=rgb(['472c21','583524','241512','30201d','38241d'][idx]),lip=rgb(['7f4331','a65245','5e3029','78332d','ac5d4a'][idx]);
    const a=off(g,[0,.002,.045],ry(wave?.09:0));
    grid(a,22,48,(u,v)=>{
      const t=u*TAU,front=.965+.19*cos(t)+.17*Math.abs(cos(t));
      const q=front+v*(PI-.001-front);
      return [.102*sin(q)*sin(t),.132*cos(t)*sin(q),.113*cos(q)-.012];
    },CORD,true);
    ball(a,[0,.003,-.038],.098,CORD,28,[1,1.31,.83]);
    // The padded communications cap wraps over the hairline and beneath the chin.
    loft(a,[[.06,.093,.092,-.023],[.078,.09,.094,-.023],[.099,.079,.084,-.021],[.121,.063,.066,-.015],[.136,.036,.043,-.01],[.141,.001,.001,0]],CORD,.92,0,0,36);
    ball(a,[0,-.121,-.004],.082,CORD,28,[1,.72,1.04]);
    const jaw=[.075,.064,.076,.069,.065][idx];
    loft(a,[[-.112,.0001,.0001,.039],[-.108,.03,.03,.032],[-.098,jaw*.75,.054,.019],[-.081,jaw*.9,.064,.014],[-.064,jaw,.074,.007],[-.044,.08,.079,.005],[-.027,.086,.083,.004],[.004,.088,.082,.002],[.042,.089,.084,0],[.081,.078,.066,0],[.094,.059,.046,0],[.116,.0001,.0001,0]],skin,.87,0,0,48);
    for(const s of sides){
      ball(a,[s*.092,0,-.011],.034,BLACK,22,[.68,2.55,1.77]);
      hose(a,[[s*.094,-.053,.015],[s*.085,.036,.038],[s*.061,.069,.058],[-s*.002,.073,.069]],.012,lark?BLUE:IVORY);
      const eye=off(a,[s*.034,.002,.078],ry(s*.267));
      ball(eye,O,.016,WHITE,24,[1.16,.622,.362]);
      ball(eye,[-s*.001,.0005,.0041],.0094,hair,20,[1,1,.41]);
      ball(eye,[-s*.001,.0005,.0074],.0057,VOID,16,[1,1,.31]);
      ball(eye,[-.003,.004,.009],.0024,WHITE,10);
      hose(eye,[[-s*.018,.001,.001],[-s*.008,.009,.004],[s*.007,.01,.004],[s*.019,.004,.001]],.00195,hair);
      hose(eye,[[-s*.018,.023,.001],[-s*.006,.025,.004],[s*.009,.025+.001*(idx%2),.004],[s*.023,.019,.001]],.0039,hair);
      hose(a,[[0,-.059,.083],[s*.014,-.058,.082],[s*.025,-.054,.08]],.00225,lip);
    }
    loft(a,[[-.038,.007,.007,.083],[-.034,.013,.011,.088],[-.029,.013,.014,.089],[-.024,.011,.015,.088],[-.016,.009,.012,.086],[.012,.01,.008,.08],[.026,.013,.007,.075]],skin);
    for(const s of sides)ball(a,[s*.008,-.034,.096],.0028,shade,10,[1,.66,1]);
    hose(a,[[.099,.012,.013],[.098,-.037,.064],[.068,-.064,.096],[.042,-.068,.105]],.0035,TI);
    pad(a,[.042,-.068,.105],[.032,.019,.018],CORD,.69);
  }
  function helmet(){
    const g=off(spine,[0,headY,.006],ry(eva||seat?0:wave?-.16:.053));
    const shell=relay?AL:lark?main:polar?IVORY:WHITE;
    const ex=[.82,.93,.67,.78,.57][id],ax=[.955,1.018,1.24,1.15,1.013][id],ay=[.787,.91,.766,.982,.794][id];
    const size=[H,H*(polar?.998:1.074),H*(signal?1.103:1.041)];
    // An angular aperture cut into an ellipsoid. The visor, gasket and rim share its boundary.
    const edge=a=>Math.pow((Math.abs(sin(a))/ax)**(2/ex)+(Math.abs(cos(a))/ay)**(2/ex),-ex*.5);
    function surface(a,b,f){
      const d=[sin(a)*sin(b),cos(a)*sin(b),cos(b)];
      return d.map((v,i)=>size[i]*f*(polar?signpow(v,.827):v));
    }
    function cap(j,from,to,c){
      grid(g,j,64,(u,v)=>{
        const a=TAU*u,t=edge(a),p=from(t),q=to(t);
        const f=p[1]*(1-v)+q[1]*v;
        return surface(a,p[0]*(1-v)+q[0]*v,f);
      },c,true);
    }
    cap(26,t=>[t,1],t=>[PI-.0001,1],shell);
    cap(23,t=>[t-.036,.945],t=>[PI-.001,.945],BLACK);
    const rings=[[-.061,.932],[-.061,1.018],[-.033,1.043],[.003,1.043],[.014,1.056],[.055,1.056],[.07,1.012],[.089,1.011],[.097,.991]];
    const colors=[CORD,BLACK,TI,BLACK,relay?GILT:lark?BLUE:trek?WHITE:AL,TI,signal?BLACK:lark?BLUE:INSET,TI];
    for(let j=0;j<colors.length;j++){
      const f=i=>t=>[t+rings[i][0],rings[i][1]];
      cap(2,f(j),f(j+1),colors[j]);
    }
    if(raised){if(!compact)face(g);ball(g,[0,-.135,-.011],H*.74,BLACK,26,[.98,.52,.94]);}
    else cap(24,t=>[.0001,1.009],t=>[t-.045,1.003],eva?BRONZE:ONYX);
    for(const s of sides){
      const atEar=(v,y=.004,z=0)=>[v*s*H,y,z];
      rod(g,atEar(.876),atEar(1.055),H*.309,lark?BLUE:signal?BLACK:TI,32);
      rod(g,atEar(1.055),atEar(1.078),H*.251,relay?GILT:AL,32);
      rod(g,atEar(1.078),atEar(1.103),H*.168,lark?BLUE:WHITE,24);
      rod(g,atEar(1.103),atEar(1.125),H*.069,TI,12);
      if(lark||relay){
        const seam=Array.from({length:31},(_,i)=>[s*H*.49,H*.946*cos(i*.079+.58),-H*.926*sin(i*.079+.58)]);
        hose(g,seam,.004,lark?BLUE:STEEL);
      }
      if(eva){
        const lamp=off(g,[s*H*(polar?1.044:.831),polar?.069:.124,.069],ry(s*.12),rx(.084));
        pad(lamp,O,[polar?.078:.094,polar?.147:.079,.151],polar?TI:WHITE,.41);
        plate(lamp,[0,0,.076],polar?.069:.081,polar?.129:.065,.009,INSET);
        for(const i of polar?[-1,1]:[0]){
          const p=[0,i*.031,.079];
          rod(lamp,p,plus(p,[0,0,.012]),.029,AL,24);
          rod(lamp,plus(p,[0,0,.012]),plus(p,[0,0,.016]),.024,lights?BEACON:GLASS,24);
        }
        if(trek&&s>0){
          pad(lamp,[0,.063,-.005],[.079,.065,.123],TI,.33);
          socket(lamp,0,.063,.057,.029,BLACK);
          ball(lamp,[0,.063,.076],.015,GLASS,18,[1,1,.48]);
          ball(lamp,[.027,.084,.058],.004,RUBY,10);
        }
      }
    }
    if(signal||trek){
      const g2=off(g,[0,H*.88,.069],rx(-.965));
      plate(g2,O,.094,.033,.017,signal?BLACK:IVORY);
    }
  }
  torso();
  owner=1;helmet();
  owner=2;sides.forEach(arm);
  owner=3;sides.forEach(leg);
  owner=4;pack();
  return {nodes,H,headY,W,D,hip,spine};
}

// Game adapter. Preserve the local origin of each joint for the EVA lab.
// PV writes nine floats per vertex in the lab and VX in the game.
function figure(id,wave,person){
  const {nodes,H,headY,W,D,hip,spine}=suitModel({id,pose:wave?1:0,raised:id<3,lights:true,compact:true});
  const out=[],bones=[],joints=[],shift=[0,.92,0];
  const world=g=>plus(g.world[3],shift);
  const materials=[0,1,5,0,4,4,0,2,1,5,4,0];
  for(const g of nodes){
    g.world=g.parent?chain(g.parent.world,g.local):g.local;
    const b=g.bone??g.parent?.bone??0;
    if(g.bone)joints[b]=world(g);
    g.bone=b;
    const a=g.data;
    for(let i=0;i<a.length;i+=12){
      const m=a[i+9],c=[a[i+6],a[i+7],a[i+8],materials[m]||0];
      pv(out,plus(point(g.world,[a[i],a[i+1],a[i+2]]),shift),vector(g.world,[a[i+3],a[i+4],a[i+5]]),c);
      if(id>=3)bones.push(b>8?b-6:b);
    }
  }
  if(id<3){
    // Live roster and expression geometry, independent of the studio mannequins.
    const centre=plus(point(spine.world,[0,headY,.036]),shift);
    crewHead(out,centre,Math.min(.128,H*.72),CREW_PEOPLE[person%CREW_PEOPLE.length],CREW_EX.neutral,true);
  }else{
    const legs=[],arms=[];
    for(const k of [0,1]){
      const sx=k?-1:1;
      legs.push({sx,h:joints[1+k],kn:joints[3+k],an:joints[9+k]});
      arms.push({sx,a:joints[5+k],e:joints[7+k],g:joints[11+k]});
    }
    out.rig={hip:world(hip)[1],sh:joints[5][1],neck:1.49,legs,arms,TW:W,TD:D,LR:.104,AR:.088,bones};
  }
  return out;
}
function launch(sch,gen,k){
  const id=sch===0&&gen===0?0:sch===1&&gen===1?1:sch===0&&gen===2?2:-1;
  return id<0?null:figure(id,!!k,k);
}
return {figure,launch,studio:{suits,suitModel,chain,X,Y,Z,O,plus,minus,times,dot,cross,unit,mix,clamp,smooth,sin,cos,PI,TAU,frame,at,rx,ry,rz,vector,point,rgb}};
})();
