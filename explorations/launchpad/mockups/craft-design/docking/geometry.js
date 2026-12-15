// Original docking study. Radius is normalized, local +Y faces the approaching craft.
// All node transforms are rigid. The model is rebuilt only after a design change.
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
const AL=rgb('b6c0cb',1),TI=rgb('555f6b',1),STEEL=rgb('778897',1),BLACK=rgb('151c24'),VOID=rgb('070c14'),
  GOLD=rgb('e4a23a',2),SILVER=rgb('bbc5d1',2),WHITE=rgb('e9e7dd'),IVORY=rgb('cbc9be'),COPPER=rgb('bf7541',1),
  GLASS=rgb('153962',4),CELL=rgb('17356b',3),GILT=rgb('e0ac50',1),BLANKET=rgb('292e35',2),RED=rgb('f35826'),MIRROR=rgb('d7e2ed',5);
const LAMP=rgb('4ff5ce',6),WARN=rgb('ffb648',6),RUBBER=rgb('28292b'),INSET=rgb('293440',1);
function hardware({id,mode,hatch}){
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

  const ice=id===0,post=id===1,wide=id===2;
  const body=rgb(['e4e4dc','829781','e2ebed'][id]),dark=rgb(['3e4955','354d42','224761'][id]);
  const accent=rgb(['ff6530','ffac45','45c6df'][id]);
  const axis=(g,a)=>node(g,ry(a));
  const fore=(g,y)=>node(g,at([0,y,0]));
  const around=(g,n,draw,offset=0)=>{for(let j=0;j<n;j++)draw(axis(g,j*TAU/n+offset),j)};
  const shift=(g,y)=>node(g,t=>at([0,y(t),0]));
  // Profile loops form genuinely hollow rings. Faces may leave a gap for a slot or key.
  function shell(g,profile,n=80,from=0,to=TAU){
    const pt=(p,a)=>[p[0]*sin(a),p[1],p[0]*cos(a)];
    for(let j=0;j<profile.length;j++){
      const a=profile[j],b=profile[(j+1)%profile.length],c=a[2];
      if(!c)continue;
      const normal=t=>unit([(b[1]-a[1])*sin(t),a[0]-b[0],(b[1]-a[1])*cos(t)]);
      for(let i=0;i<n;i++){
        const t=from+(to-from)*i/n,u=from+(to-from)*(i+1)/n;
        quad(g,pt(a,t),pt(a,u),pt(b,u),pt(b,t),c,[normal(t),normal(u),normal(u),normal(t)]);
      }
    }
    if(to-from<TAU-.001&&profile.length===4)for(const t of [from,to])quad(g,...profile.map(p=>pt(p,t)),profile[0][2]);
  }
  function band(g,a,b,y,h,c,top=c,n=80,start=0,end=TAU){
    shell(g,[[b,y,c],[b,y+h,top],[a,y+h,c],[a,y,c]],n,start,end);
  }
  function bolt(g,x,y,z,r=.015,col=AL){
    const P=h=>[x,y+r*h,z];
    rod(g,P(0),P(.32),r*1.25,INSET,8);
    rod(g,P(.32),P(.87),r,col,6);
    rod(g,P(.87),P(.91),r*.45,BLACK,6);
  }
  function studRing(g,n,r,y,w=.015,a=0,c=AL){
    for(let i=0;i<n;i++){const t=TAU*i/n+a;bolt(g,r*sin(t),y,r*cos(t),w,c)}
  }
  function handle(g,r,y,w,c=GILT){
    for(const z of [-1,1]){
      box(g,[z*w,y,r],[.06,.025,.065],TI);
      rod(g,[z*w,y,r],[z*w,y+.075,r],.017,c);
    }
    rod(g,[-w-.014,y+.076,r],[w+.014,y+.076,r],.017,c,10);
    rod(g,[-w*.62,y+.076,r],[w*.62,y+.076,r],.018,BLACK,10);
  }
  function tag(g,r,y,w){
    box(g,[0,y,r],[w,.006,.07],BLACK);
    for(let j=0;j<5;j++)box(g,[(j-2)*w*.16,y+.004,r],[.014,.003,.042],j===0?accent:WHITE,ry(.34));
  }
  function common(g,receiver){
    owner=0;
    const base=node(g);
    shell(base,[[.945,-.65,TI],[1.01,-.61,body],[1.01,-.555,AL],[.966,-.544,BLACK],
      [.946,-.522,dark],[.946,-.302,TI],[.982,-.26,STEEL],[.982,-.214,TI],[.8,-.197,BLACK],
      [.556,-.197,STEEL],[.556,-.653,TI]]);
    band(base,.56,1.017,-.645,.036,INSET,AL);
    band(base,.553,.96,-.505,.094,INSET);
    band(base,.76,.97,-.5,.012,AL);
    band(base,.76,.974,-.435,.013,TI);
    band(base,.55,.612,-.663,.5,BLACK,AL);
    band(base,.546,.562,-.67,.035,AL,STEEL);
    // Twelve independent equipment bays and axial ribs. The index marks meet across the seam.
    const count=post?16:12;
    around(base,count,(f,i)=>{
      const w=TAU/count;
      const shade=post&&i%2?rgb('738875'):body;
      band(f,.935,.987,-.534,.245,shade,TI,8,-w*.466,w*.466);
      box(f,[0,-.412,.977],[w*.69,.164,.038],wide&&i%3===0?dark:shade);
      box(f,[0,-.409,1.001],[w*.72,.116,.014],i%4===0?INSET:shade);
      if(i%4===0){
        box(f,[-.104,-.409,1.012],[.035,.078,.009],accent);
        for(let j=0;j<3;j++)box(f,[.034,-.387-j*.023,1.012],[.145-j*.023,.008,.009],IVORY);
      }else{
        for(let a of [-1,1])for(let b of [-1,1]){
          const x=a*w*.29,y=-.41+b*.035;
          rod(f,[x,y,1.007],[x,y,1.014],.009,TI,7);
        }
        if(i%4===2)for(let k=-3;k<=3;k++)box(f,[k*.023,-.414,1.011],[.011,.076,.01],dark);
      }
      const rib=axis(f,w/2);
      box(rib,[0,-.408,.979],[.021,.255,.052],AL);
      if(wide&&i%3===1){
        for(const k of [-1,1])box(f,[k*.115,-.39,1.038],[.052,.05,.095],TI);
        rod(f,[-.139,-.39,1.094],[.139,-.39,1.094],.016,GILT,10);
      }
    });
    band(base,.91,1.005,-.288,.035,TI,AL);
    band(base,.915,1.007,-.279,.016,accent);
    // Recessed transfer hatch, lock wheel and pressure rim.
    owner=1;
    const door=node(g);
    for(const y of [-.62,-.575,-.525,-.483])band(door,.538,.56,y,.02,STEEL,TI);
    if(!hatch||post){
      disk(door,-.473,.087,.555,TI,64);
      disk(door,-.389,.029,.526,INSET,64);
      disk(door,-.366,.037,.483,post?dark:body,64);
      band(door,.452,.49,-.33,.023,AL,STEEL);
      studRing(door,16,.47,-.307,.01);
      if(!post){
        const window=fore(door,-.319);
        const bezel=node(window,at([0,0,-.218]));
        disk(bezel,0,.041,.153,BLACK);
        disk(bezel,.041,.014,.129,AL);
        disk(bezel,.055,.005,.112,VOID);
        ball(bezel,[0,.059,0],.099,GLASS,32,[1,.27,1]);
        studRing(bezel,8,.141,.041,.007);
        const crank=node(door,at([0,-.314,.119]));
        disk(crank,-.022,.049,.095,STEEL);
        disk(crank,.026,.05,.061,TI,12);
        arc(crank,[0,.078,0],.158,.014,wide?GILT:RED,40);
        around(crank,3,f=>rod(f,[0,.073,0],[0,.078,.159],.012,AL));
        disk(crank,.075,.017,.045,AL,6);
        for(const x of [-1,1]){
          box(door,[x*.374,-.311,.01],[.099,.043,.227],TI);
          rod(door,[x*.401,-.284,-.102],[x*.401,-.284,.102],.025,AL);
          for(const k of [-1,1])box(door,[x*.342,-.294,k*.058],[.093,.026,.038],AL);
        }
      }
    }
    owner=2;
    const rim=node(g);
    band(rim,.84,1.01,-.251,.166,wide?dark:TI,STEEL);
    shell(rim,[[1.009,-.109,AL],[1.037,-.079,STEEL],[1.037,-.036,AL],[1.015,-.012,IVORY],
      [.861,-.012,TI],[.839,-.043,TI],[.839,-.204,BLACK],[.996,-.204,TI]]);
    band(rim,.878,.906,-.013,.013,BLACK);
    band(rim,.912,.921,-.013,.012,COPPER);
    studRing(rim,wide?32:40,.963,-.014,.013,PI/(wide?32:40));
    around(rim,4,(f,i)=>{
      box(f,[0,-.144,1.003],[.221,.127,.037],INSET);
      box(f,[-.036,-.145,1.025],[.109,.04,.016],BLACK);
      box(f,[-.036,-.145,1.034],[.09,.021,.009],receiver?WARN:LAMP);
      box(f,[.063,-.14,1.027],[.027,.103,.014],accent);
      for(const s of [-1,1])box(f,[s*.064,-.01,.974],[.024,.009,.088],i===0?accent:dark,ry(-s*.52));
      if(i===0)box(f,[0,-.008,.965],[.042,.01,.085],RED);
    },PI/4);
  }

  function iris(g,receiver){
    const phase=receiver?PI/3:0;
    owner=3;
    const socket=node(g);
    band(socket,.55,.837,-.242,.036,INSET,BLACK);
    // A thin inner sleeve telescopes inside the guide roots. The opposite three sectors are clear.
    band(socket,.548,.58,-.222,.171,TI,AL);
    around(socket,6,f=>{
      rod(f,[0,-.231,.788],[0,-.051,.788],.036,BLACK,10);
      for(let j=0;j<5;j++)rod(f,[0,-.195+j*.029,.788],[0,-.181+j*.029,.788],.043,COPPER,10);
    },PI/6);
    const ring=shift(g,t=>receiver?0:.215*(1-drawIn(t)));
    band(ring,.577,.638,-.242,.23,STEEL,AL);
    for(let j=0;j<5;j++)band(ring,.586,.654,-.212+j*.035,.018,RUBBER,TI);
    band(ring,.553,.659,-.042,.04,AL,IVORY);
    band(ring,.581,.594,-.01,.01,BLACK);
    studRing(ring,30,.622,-.009,.009);
    around(ring,6,f=>{
      rod(f,[0,-.29,.788],[0,-.054,.788],.022,AL,12);
      box(f,[0,-.036,.71],[.066,.058,.219],TI);
      bolt(f,0,-.012,.787,.012,GILT);
    },PI/6);
    around(ring,3,f=>{
      band(f,.631,.819,-.099,.098,TI,STEEL,14,-.405,.405);
      // Curved, narrowing guide blades, faceted shoulders and a replaceable nose strip.
      function blade(rows){
        const P=(row,k,side)=>[(k*2-1)*row[1],row[0],row[2]+side*row[3]-.09*(2*k-1)**2*row[1]];
        for(let j=0;j<rows.length-1;j++){
          const a=rows[j],b=rows[j+1];
          for(let i=0;i<10;i++){
            const l=i/10,r=(i+1)/10;
            for(const s of [-1,1])quad(f,P(a,l,s),P(a,r,s),P(b,r,s),P(b,l,s),j===rows.length-2?accent:s===1?a[4]:STEEL);
            if(j===rows.length-2)quad(f,P(b,l,1),P(b,r,1),P(b,r,-1),P(b,l,-1),accent);
          }
          for(const s of [0,1])quad(f,P(a,s,-1),P(a,s,1),P(b,s,1),P(b,s,-1),j===rows.length-2?accent:AL);
        }
      }
      blade([[-.038,.238,.72,.033,WHITE],[.036,.212,.723,.032,IVORY],
        [.113,.142,.739,.027,WHITE],[.16,.082,.756,.021,accent],[.186,.059,.765,.018,accent]]);
      for(const k of [-1,1]){
        bolt(f,k*.196,-.011,.759,.011);
        box(f,[k*.139,.034,.75],[.03,.08,.024],TI,rz(k*.21));
      }
      box(f,[0,.059,.763],[.072,.067,.009],dark);
      box(f,[0,.061,.771],[.015,.041,.005],WHITE);
      for(const s of [-1,1])rod(f,[s*.203,-.061,.785],[s*.115,.119,.761],.009,GILT);
    },phase);
    owner=4;
    around(g,6,f=>{
      box(f,[0,-.166,1.011],[.176,.129,.077],dark);
      box(f,[0,-.135,1.059],[.137,.077,.029],IVORY);
      for(const s of [-1,1])box(f,[s*.051,-.134,1.079],[.012,.054,.009],TI);
      if(receiver){
        for(const s of [-1,1])box(f,[s*.058,-.065,1.057],[.033,.099,.055],STEEL);
        box(f,[0,-.082,1.056],[.089,.014,.048],GILT);
      }else{
        const catchPin=shift(f,t=>.098*lock(t));
        box(catchPin,[0,-.117,1.056],[.061,.171,.026],GILT);
        box(catchPin,[0,-.035,1.057],[.062,.024,.034],TI);
      }
    },PI/6);
  }
  function needle(g,receiver){
    owner=2;
    const ring=node(g);
    band(ring,.541,.86,-.235,.193,dark,body);
    band(ring,.551,.57,-.065,.064,AL);
    band(ring,.577,.596,-.055,.055,BLACK);
    band(ring,.61,.839,-.06,.052,STEEL,body);
    band(ring,.781,.828,-.035,.032,TI,INSET);
    studRing(ring,24,.803,-.009,.009,PI/24,GILT);
    around(ring,8,(f,i)=>{
      if(i%2)tag(f,.689,-.009,.183);
      else{
        box(f,[0,-.017,.685],[.168,.023,.096],TI);
        for(const s of [-1,1])bolt(f,s*.058,-.011,.687,.011,AL);
      }
    });
    around(g,6,(f,i)=>{
      band(f,.998,1.056,-.529,.225,dark,body,7,-.161,.161);
      box(f,[0,-.41,1.054],[.243,.158,.016],dark);
      for(let j=-2;j<=2;j++)box(f,[0,-.41+j*.027,1.066],[.201,.012,.012],i%2?TI:body);
      for(const s of [-1,1]){
        box(f,[s*.123,-.425,1.05],[.032,.184,.05],GILT);
        for(const b of [-1,1])rod(f,[s*.123,-.425+b*.074,1.072],[s*.123,-.425+b*.074,1.086],.011,TI,6);
      }
      wire(f,[[-.136,-.214,1.01],[-.138,-.257,1.088],[-.133,-.493,1.085],[-.125,-.568,1.006]],.014,COPPER);
    },PI/12);
    owner=3;
    if(receiver){
      const bowl=node(g);
      shell(bowl,[[.09,-.286,TI],[.175,-.198,STEEL],[.399,-.07,AL],[.504,-.029,GILT],
        [.54,-.021,TI],[.539,-.135,BLACK],[.28,-.31,BLACK],[.09,-.311,TI]]);
      band(bowl,.066,.106,-.312,.04,TI,GILT);
      disk(bowl,-.27615,.005,.065,BLACK);
      disk(bowl,-.328,.008,.107,VOID);
      around(bowl,12,(f,i)=>{
        rod(f,[0,-.194,.175],[0,-.051,.438],.007,i%3?AL:GILT,6);
      });
    }else{
      const base=node(g);
      around(base,3,f=>{
        rod(f,[0,-.248,.491],[0,-.025,.127],.043,dark,10);
        rod(f,[0,-.241,.466],[0,-.029,.119],.021,AL,8);
        rod(f,[-.069,-.264,.493],[.069,-.264,.493],.041,TI,10);
        box(f,[0,-.279,.472],[.155,.091,.111],GILT);
      });
      disk(base,-.298,.269,.143,TI,20,.112);
      disk(base,-.12,.07,.179,body,20,.136);
      disk(base,-.047,.046,.116,BLACK,24);
      disk(base,-.059,.021,.141,GILT,32);
      studRing(base,10,.121,-.038,.009);
      for(let k=0;k<4;k++)disk(base,-.267+.015*k,.008,.16,dark,20);
      for(let j=0;j<5;j++)disk(base,-.213+j*.017,.009,.151,AL);
      const plunger=shift(g,t=>.452*(1-drawIn(t)));
      // The nested shaft withdraws into its barrel after the tip finds the socket.
      disk(plunger,-.287,.446,.045,AL,22);
      const sleeve=shift(g,t=>.205*(1-drawIn(t)));
      disk(sleeve,-.215,.232,.056,STEEL,18);
      disk(sleeve,.007,.017,.064,COPPER,18);
      disk(plunger,.111,.04,.058,GILT,18);
      disk(plunger,.151,.049,.041,INSET,16,.034);
      ball(plunger,[0,.209,0],.055,AL,24,[1,1.13,1]);
      around(plunger,3,f=>box(f,[0,.182,.04],[.019,.038,.016],dark));
    }
    owner=4;
    around(g,4,f=>{
      const dog=node(f,t=>at([0,.071*lock(t),0]));
      box(f,[0,-.154,1.035],[.269,.168,.096],dark);
      for(let s of [-1,1])box(f,[s*.109,-.144,1.099],[.031,.139,.061],STEEL);
      box(dog,[0,-.103,1.105],[.131,.211,.043],GILT);
      box(dog,[0,-.123,1.128],[.091,.079,.012],BLACK);
      rod(f,[-.153,-.183,1.128],[.153,-.183,1.128],.029,TI,10);
    },receiver?PI/4:0);
  }
  function quay(g,receiver){
    owner=3;
    const hub=node(g);
    band(hub,.555,.855,-.218,.109,TI,INSET);
    band(hub,.552,.617,-.135,.124,AL);
    band(hub,.551,.564,-.032,.032,BLACK);
    const slider=shift(g,t=>receiver?0:.126*(1-drawIn(t)));
    band(slider,.613,.78,-.164,.151,dark,AL);
    band(slider,.626,.662,-.02,.019,BLACK);
    band(slider,.681,.694,-.014,.014,accent);
    around(slider,8,(f,i)=>{
      box(f,[0,-.014,.738],[.12,.022,.05],i%2?GILT:INSET);
      for(const s of [-1,1])bolt(f,s*.097,-.013,.733,.011);
    });
    around(hub,8,(f,i)=>{
      const seg=PI/8-.023;
      band(f,.787,.864,-.158,.147,dark,STEEL,8,-seg,seg);
      for(const s of [-1,1])box(f,[s*.196,-.109,1.013],[.051,.145,.081],AL);
      box(f,[0,-.127,1.033],[.333,.163,.057],i%2?dark:body);
      if(i%2){
        tag(f,.82,-.008,.184);
        box(f,[0,-.124,1.071],[.26,.08,.036],TI);
        for(const s of [-1,1])box(f,[s*.071,-.124,1.092],[.09,.038,.009],s===1?LAMP:IVORY);
      }else{
        box(f,[0,-.075,1.036],[.338,.114,.142],GILT);
        for(let j=-2;j<=2;j++)box(f,[.054*j,-.016,1.044],[.027,.009,.106],BLACK,ry(.29));
      }
    });
    owner=4;
    around(g,4,f=>{
      for(const s of [-1,1])box(f,[s*.144,-.211,1.08],[.07,.254,.143],dark);
      if(receiver){
        box(f,[0,-.142,1.091],[.218,.05,.085],STEEL);
        return;
      }
      for(const s of [-1,1]){
        box(f,[s*.144,-.212,1.169],[.072,.154,.09],AL);
        rod(f,[s*.185,-.203,1.19],[s*.21,-.203,1.19],.065,INSET,12);
        rod(f,[s*.21,-.203,1.19],[s*.226,-.203,1.19],.038,GILT,6);
      }
      rod(f,[-.2,-.203,1.19],[.2,-.203,1.19],.047,AL,16);
      const lever=node(f,t=>chain(at([0,-.203,1.19]),rx(.97*(1-lock(t)))));
      for(const s of [-1,1]){
        box(lever,[s*.068,.191,0],[.045,.39,.059],GILT);
        box(lever,[s*.068,.193,.032],[.031,.29,.009],WHITE);
      }
      box(lever,[0,.408,-.043],[.182,.048,.144],TI);
      rod(lever,[-.094,.402,-.097],[.094,.402,-.097],.031,STEEL,12);
      box(lever,[0,.12,.013],[.153,.056,.038],accent);
      box(lever,[0,.285,.007],[.14,.045,.039],STEEL);
      for(const s of [-1,1])for(const a of [.12,.285,.374])rod(lever,[.067*s,a,.032],[.067*s,a,.044],.011,TI,6);
      rod(lever,[-.14,0,0],[.14,0,0],.054,TI,16);
    });
  }
  const drawIn=t=>smooth((t-.51)/.32),lock=t=>smooth((t-.83)/.17);
  const reach=ice?.215:post?.452:.126;
  function half(receiver){
    const g=node(null,t=>{
      if(mode!==2)return frame();
      const gap=reach*(1-drawIn(t))+(1.53-reach)*(1-smooth(t/.51));
      return chain(at([(receiver?1:-1)*gap/2,0,0]),rz((receiver?1:-1)*PI/2));
    });
    common(g,receiver);
    [iris,needle,quay][id](g,receiver);
  }
  if(mode!==1)half(false);
  if(mode!==0)half(true);
  return {nodes};
}
