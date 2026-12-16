  const type=[0,1,1,2,0,2][school],A=type===0,B=type===1,C=type===2;
  const hull=rgb(['ece9df','889e83','838758','e6f1f2','be633a','2b3140'][school]);
  const dark=rgb(['293341','303e39','363633','194566','4a3434','101621'][school]);
  const ink=rgb(['ff692d','ff522f','fbc45a','21c7e3','ffc552','57e1c2'][school]);
  const lining=rgb(['cd7340','b1b7b1','9385aa','a5c9d4','66586c','d68b58'][school],1);
  const brass=rgb('c79950',1),slate=rgb('3e4b57',1),carbon=rgb('1d222b'),pearl=rgb('e8e6db',1),net=rgb('9c7b49',2);
  const signs=[-1,1],root=node(null),movements=[];
  function slice(g,p,v,r,h,c,n=16,top=r){rod(g,p,plus(p,times(v,h)),r,c,n,true,top)}
  function stud(g,p,v,r){
    slice(g,p,v,r*1.35,r*.29,BLACK,12);
    slice(g,plus(p,times(v,r*.29)),v,r,r*.6,AL,6);
    slice(g,plus(p,times(v,r*.89)),v,r*.43,r*.04,INSET,6);
  }
  function bracket(g,p,size,c,r){
    box(g,p,size,c);
    for(const s of signs)for(const t of signs)stud(g,plus(p,[size[0]*.5,s*(size[1]*.5-r*2),t*(size[2]*.5-r*2)]),X,r);
  }
  function panel(g,p,w,h,col=ink){
    const q=(x,y,z)=>plus(p,[x,y,z]);
    box(g,p,[w*.032,h,w],BLACK);
    box(g,q(w*.023,0,-w*.36),[w*.018,h*.83,w*.15],col);
    for(let k=0;k<4;k++)box(g,q(.022*w,h*(k*.18-.29),.095*w),[w*.018,h*.065,w*(k===3?.33:.56)],k?IVORY:STEEL);
  }
  function beam(g,a,b,w,d,c){
    const y=unit(minus(b,a)),x=unit(cross(y,Math.abs(y[2])>.92?Y:Z)),z=cross(x,y);
    box(g,mix(a,b,.5),[w,Math.hypot(...minus(b,a)),d],c,frame(x,y,z));
  }
  const polar=(a,r,y)=>[r*sin(a),y,r*cos(a)];
  function plume(g,p,r,h,hot,strength){
    const fire=node(g,t=>{
      const v=strength(t);
      return frame(times(X,.9+.1*v),times(Y,Math.max(.005,v)),times(Z,.9+.1*v),p);
    });
    fire.glow=true;fire.visible=t=>strength(t)>.028;
    const mat=hot?rgb('818bff',8):rgb('adf0ff',7);
    for(let i=0;i<18;i++)for(let k=0;k<7;k++){
      const uv=[[i/18,k/7],[(i+1)/18,k/7],[(i+1)/18,(k+1)/7],[i/18,(k+1)/7]];
      const P=uv.map(([u,t])=>polar(u*TAU,r*(.9+(hot?1.1:1.55)*t)*(hot?1-.6*t:1),h*t));
      quad(fire,...P,mat,uv.map(([u])=>polar(u*TAU,1,0)),uv);
    }
  }
  const motion=(g,name)=>{movements.push({g,name});return g};
  // RCS quad. The four outlets share the existing in-game axes and centres.
  function quadPod(g,index=0){
    const h=.1,x=reference.offset;
    bracket(g,[.006,h,0],[.016,.16,.118],dark,.006);
    bracket(g,[.018,h,0],[.01,.124,.082],hull,.004);
    if(A){
      box(g,[.06,h,0],[.079,.07,.061],GOLD);
      for(const s of signs)for(const v of signs)
        rod(g,[.025,h+.049*s,.032*v],[.094,h+.028*s,.027*v],.0047,STEEL,8);
      for(let i=0;i<4;i++)box(g,[.034+.014*i,h,0],[.003,.073,.065],i===1?dark:brass);
    }else if(B){
      for(const s of signs){
        slice(g,[.023,h+s*.022,0],X,.018,.076,hull,16);
        for(const l of [.03,.073])slice(g,[l,h+s*.022,0],X,.019,.008,l<.05?ink:TI);
        wire(g,[[.02,h+s*.056,.024],[.049,h+s*.056,.028],[.074,h+s*.031,.028],[.088,h+s*.027,.021]],.004,COPPER);
      }
    }else{
      box(g,[.062,h,0],[.076,.069,.078],hull);
      for(const s of signs){
        beam(g,[.024,h+s*.055,0],[.096,h+s*.034,0],.015,.075,hull);
        box(g,[.051,h,s*.039],[.043,.062,.004],dark);
        for(let j=0;j<4;j++)box(g,[.039+.008*j,h,s*.042],[.003,.042,.002],ink);
      }
    }
    const nose=node(g,at([x,h,0]));
    if(B){
      slice(nose,[-.036,0,0],X,.038,.072,dark,8);
      slice(nose,[.033,0,0],X,.035,.008,hull,8);
      slice(nose,[.041,0,0],X,.024,.003,ink,20);
      slice(nose,[.044,0,0],X,.019,.004,STEEL,12);
      stud(nose,[.048,0,0],X,.008);
    }else{
      bracket(nose,O,[.065,.064,.068],C?hull:dark,.004);
      if(C){
        slice(nose,[.032,0,0],X,.03,.008,dark,6);
        slice(nose,[.04,0,0],X,.024,.003,ink,6);
        slice(nose,[.043,0,0],X,.021,.004,hull,6);
        for(let j=-1;j<2;j++)box(nose,[.048,.006*j,0],[.002,.002,.022],dark);
      }else panel(nose,[.033,0,0],.04,.033);
    }
    for(let j=0;j<4;j++){
      const head=node(nose,rx(j*PI/2));
      const phase=t=>Math.max(0,cos(TAU*(t-(j+index)*.25)))**3;
      const lip=C?.0235:B?.019:.021;
      disk(head,.029,.013,.015,TI,12);
      disk(head,.037,.005,.016,ink,16);
      disk(head,.042,.007,.012,AL,16);
      const n=B?12:24;
      shell(head,[[.01,.048,carbon],[lip-.002,.07,lining],[lip,.074,AL],[lip,.077,lining],[lip-.002,.077,BLACK],[.008,.052,VOID],[.001,.051,VOID],[.001,.048,carbon]],n);
      if(A||B)band(head,.014,.0175,.06,.003,TI,TI,n);
      if(C){
        shell(head,[[.019,.031,hull],[.023,.049,hull],[.024,.064,ink],[.022,.067,TI],[.018,.067,dark],[.015,.041,dark]],8);
      }else{
        wire(head,[[-.03,.023,.022],[-.023,.04,.022],[0,.043,.013]],.0021,B?brass:AL);
      }
      const lamp=node(head);lamp.visible=t=>phase(t)>.08;
      disk(lamp,.052,.001,.008,LAMP,16);
      motion(head,'port');plume(head,[0,.074,0],lip,.107,false,phase);
    }
  }
  function wheel(g){
    const n=B?12:64;
    disk(g,0,.027,.625,dark,64);
    disk(g,.027,.024,.61,STEEL,64);
    disk(g,.051,.016,.512,INSET,48);
    band(g,.487,.604,.048,.194,A?net:dark,TI,n);
    band(g,.478,.619,.235,.028,hull,AL,64);
    band(g,.48,.625,.263,.037,dark,TI,64);
    for(const y of [.061,.201])band(g,.581,.614,y,.018,ink,hull,64);
    around(g,24,(a,i)=>{
      stud(a,[0,.3,.57],Y,.012);
      if(i%2===0)box(a,[0,.142,.608],[.028,.154,.026],B?STEEL:dark);
      if(B&&i%2)for(const y of [.095,.125,.155,.185])box(a,[0,y,.59],[.186,.017,.038],hull);
    },PI/24);
    around(g,A?4:B?3:6,(a,i)=>{
      if(A){
        box(a,[0,.144,.607],[.16,.173,.082],dark);
        box(a,[0,.151,.655],[.127,.128,.03],hull);
        for(let j=0;j<4;j++)box(a,[0,.106+.024*j,.672],[.08,.012,.006],j===3?ink:TI);
        for(const s of signs)wire(a,[[s*.058,.124,.636],[s*.103,.124,.659],[s*.148,.128,.625],[s*.175,.154,.569]],.008,s===1?COPPER:BLACK);
      }else if(B){
        rod(a,[-.102,.144,.606],[.102,.144,.606],.062,dark,16);
        for(const s of signs)rod(a,[s*.049,.144,.606],[s*.084,.144,.606],.063,ink,16);
        box(a,[0,.141,.663],[.081,.054,.024],hull);
      }else{
        band(a,.593,.635,.077,.128,hull,hull,12,-.481,.481);
        band(a,.63,.637,.105,.019,ink,ink,12,-.482,.482);
        for(let j=-2;j<3;j++)box(a,[j*.026,.165,.635],[.013,.041,.007],dark);
        slice(a,[.138,.158,.617],Z,.014,.014,i%2?LAMP:STEEL);
      }
    },B?.25:0);
    const rotor=motion(node(g,t=>ry(t*TAU*(B?-1:1))),'rotor');
    band(rotor,.339,.469,.078,.155,TI,A?brass:B?STEEL:dark,64);
    band(rotor,.381,.427,.229,.016,B?dark:TI,hull,64);
    disk(rotor,.071,.167,.118,AL,32);
    disk(rotor,.232,.019,.138,dark,40);
    disk(rotor,.251,.016,.094,lining,40);
    disk(rotor,.267,.015,.056,TI,12);
    const count=A?6:B?8:3;
    around(rotor,count,(a,i)=>{
      const s=B?0:C?.087:.028;
      beam(a,[0,.16,.089],[s,.16,.365],C?.109:.079,.068,hull);
      beam(a,[0,.192,.096],[s,.192,.352],C?.064:.047,.02,C?ink:dark);
      stud(a,[s,.232,.353],Y,.012);
      const ang=PI/count;
      band(a,.428,.464,.232,.007,TI,i===0?WHITE:ink,10,-ang*.84,ang*.84);
      box(a,[0,.25,.401],[.022,.01,.035],i===0?ink:BLACK);
      stud(a,[0,.251,.115],Y,.012);
    });
    if(!open||ship){
      disk(g,.27,.019,.498,hull,64);
      band(g,.358,.372,.289,.006,TI,dark,48);
      disk(g,.285,.014,.133,dark,32);
      around(g,8,(a,i)=>{box(a,[0,.29,.249],[.044,.013,.199],i%2?AL:dark);stud(a,[0,.29,.406],Y,.012)});
    }else{
      around(g,4,(a,i)=>{
        const mark=node(a,at([0,.292,.506]));
        box(mark,[0,.009,0],[.102,.016,.045],i===0?ink:dark);
        for(let j=0;j<3;j++)box(mark,[(j-1)*.021,.019,0],[.009,.005,.032],WHITE);
      });
    }
  }
  // A purely visual side pod. The game has no corresponding vernier part.
  function vernier(g,j=0){
    bracket(g,[.015,.347,0],[.055,.394,.271],dark,.018);
    for(const s of signs){
      beam(g,[.048,.476,s*.106],[.213,.338,s*.087],.047,.033,hull);
      beam(g,[.048,.199,s*.107],[.212,.322,s*.081],.036,.029,STEEL);
    }
    const P=[.213,.324,0];
    if(A){
      box(g,[.153,.455,0],[.139,.139,.171],GOLD);
      for(const s of signs){
        wire(g,[[.085,.466,s*.059],[.119,.543,s*.072],[.214,.543,s*.073],[.256,.479,s*.077],[.231,.35,s*.062]],.012,s>0?STEEL:COPPER);
        box(g,[.156,.45,s*.091],[.12,.021,.015],dark);
      }
    }else if(B){
      for(const s of signs){
        disk(node(g,at([.168,0,.061*s])),.396,.142,.051,hull,18);
        ball(g,[.168,.539,.061*s],.051,hull,12);
        slice(g,[.168,.485,.061*s],Y,.052,.031,ink);
        wire(g,[[.168,.542,.06*s],[.217,.547,.06*s],[.272,.518,.058*s],[.255,.354,.051*s]],.012,brass);
      }
    }else{
      const cap=node(g,at([.188,0,0]));
      disk(cap,.36,.139,.138,hull,10,.111);disk(cap,.499,.049,.111,dark,10,.073);
      disk(cap,.402,.029,.135,ink,10,.13);disk(cap,.546,.021,.075,hull,10,.048);
      for(const s of signs)box(g,[.129,.349,s*.124],[.179,.126,.022],hull);
    }
    rod(g,[P[0],P[1],-.159],[P[0],P[1],.159],.057,dark,24);
    for(const s of signs){
      const p=[P[0],P[1],s*.147];
      slice(g,p,times(Z,s),.048,.022,ink,24);stud(g,plus(p,[0,0,.022*s]),times(Z,s),.022);
    }
    const joint=motion(node(g,t=>chain(at(P),rz(.285*sin(t*TAU+j*PI)),rx(PI))),'swivel');
    ball(joint,O,.077,TI,18);
    const heads=B?[-.069,.069]:[0];
    for(const z of heads){
      const scaled=node(joint,at([0,.023,z]));
      const k=B?.62:1;
      const head=node(scaled,frame([k,0,0],[0,B?.93:1,0],[0,0,k]));
      disk(head,.016,.077,.063,dark,18);
      for(let i=0;i<5;i++)disk(head,.03+i*.014,.006,.066,i===1?ink:AL,24);
      disk(head,.094,.028,.046,brass,20);
      shell(head,[[.046,.11,lining],[.058,.152,lining],[.101,.226,lining],[.116,.271,TI],[.117,.289,AL],[.11,.289,carbon],[.094,.229,carbon],[.05,.153,VOID],[.039,.11,BLACK]],C?16:32);
      band(head,.043,.06,.116,.012,INSET,AL,24);
      for(let i=0;i<3;i++)band(head,.092+i*.005,.103+i*.005,.224+i*.014,.005,C?ink:STEEL,TI,32);
      disk(head,.106,.006,.043,slate,20);
      plume(head,[0,.275,0],.108,.39,true,t=>.04+.96*Math.max(0,sin(t*TAU+j*PI))**.66);
    }
  }
  function fin(g,j){
    const H=reference.flap;
    // Span stations on the existing outline. Upper skin and flap are separate rigid meshes.
    const lead=x=>.9-.53*x-(x>.801?.07*((x-.801)/.099)**2:0);
    function blade(parent,lo,hi,rows,steps){
      const p=(x,v,s)=>[x,lo(x)+(hi(x)-lo(x))*v,s*(.007+.029*sin(v*PI)**.74)*(1-.36*x)];
      for(let k=1;k<steps.length;k++){
        const a=steps[k-1],b=steps[k],m=(a+b)/2;
        for(const s of signs){
          for(let w=1;w<rows.length;w++){
            const [v,col]=rows[w-1],end=rows[w][0];
            quad(parent,p(a,v,s),p(b,v,s),p(b,end,s),p(a,end,s),typeof col==='function'?col(m):col);
            if(s===1)for(const x of [a,b])if(x===steps[0]||x===steps.at(-1))quad(parent,p(x,v,-1),p(x,end,-1),p(x,end,1),p(x,v,1),TI);
          }
        }
        for(const z of [0,1])quad(parent,p(a,z,-1),p(a,z,1),p(b,z,1),p(b,z,-1),z?AL:dark);
      }
    }
    const edge=x=>x>.834?ink:x>.789?dark:hull;
    blade(g,()=>H+.012,lead,[[0,TI],[.041,edge],[.178,edge],[.38,edge],[.59,edge],[.764,edge],[.812,B?ink:edge],[.863,edge],[.944,STEEL],[1,null]],
      [.029,.17,.33,.535,.709,.79,.835,.866,.886,.9]);
    const foot=(v)=>[.028,v,0];
    box(g,foot(.442),[.066,.848,.155],dark);
    bracket(g,[.051,.533,0],[.044,.628,.184],hull,.011);
    box(g,[.087,.109,0],[.088,.211,.114],hull);
    for(let i=0;i<5;i++)for(const s of signs)stud(g,[.052,.295+i*.118,s*.092],times(Z,s),.012);
    const flap=motion(node(g,t=>chain(at([0,H,0]),rx((j%2?-1:1)*reference.limit*PI/180*sin(TAU*t)),at([0,-H,0]))),'flap');
    blade(flap,()=>.005,()=>H-.012,[[0,TI],[.066,dark],[.19,x=>x>.79?ink:dark],[.41,x=>x>.79?ink:dark],[.64,x=>B?ink:dark],[.705,dark],[.919,TI],[1,null]],
      [.139,.31,.529,.72,.794,.895]);
    rod(g,[.103,H,0],[.901,H,0],.016,AL,12);
    for(const x of [.172,.467,.809]){
      slice(g,[x-.038,H,0],X,.027,.079,STEEL);
      slice(g,[x-.012,H,0],X,.028,.028,ink);
      box(g,[x,H+.057,0],[.053,.077,.074],TI);
      box(flap,[x,H-.048,0],[.045,.084,.051],hull);
    }
    for(const s of signs){
      const z=s*.036;
      const bar=(a,b,c,w=.01)=>beam(g,[...a,z],[...b,z],w,.009,c);
      if(B){
        for(let i=0;i<3;i++){
          const x=.289+.143*i;
          bar([x,.262],[x-.11,lead(x)-.04],dark,.016);
        }
        bar([.09,.71],[.64,.429],STEEL,.026);
      }else if(C){
        bar([.092,.638],[.631,.334],dark,.054);
        bar([.092,.595],[.629,.299],ink,.014);
        for(let i=0;i<5;i++)bar([.348+.037*i,.285],[.338+.037*i,.323],TI,.013);
      }else{
        for(let i=0;i<3;i++)bar([.434+.052*i,.304],[.468+.052*i,.447],i===0?ink:dark,.023);
        bar([.109,.701],[.709,.388],TI,.01);
      }
      for(let i=0;i<7;i++)stud(g,[.188+i*.086,.255,s*.019],times(Z,s),.005);
    }
    // Visible link follows the flap's moving clevis throughout the cycle.
    for(const s of signs){
      const x=B?.298:.255,base=[x,.538,s*.063],tip=[x,.125,s*.088];
      box(g,[x,.536,s*.049],[.081,.103,.051],C?dark:hull);
      box(flap,[x,.124,s*.05],[.062,.057,.081],STEEL);
      stud(flap,[x,.122,s*.089],times(Z,s),.014);
      const target=t=>point(flap.local(t),tip);
      function face(a,b){
        const y=unit(minus(b,a));return frame(X,y,cross(X,y),a);
      }
      const barrel=node(g,t=>face(base,target(t))),piston=node(g,t=>face(target(t),base));
      disk(barrel,0,.228,.026,B?ink:dark,16);
      disk(barrel,.178,.036,.027,ink,16);
      disk(barrel,.216,.021,.029,AL,14);
      disk(piston,0,.239,.013,AL,12);
      disk(piston,.014,.04,.023,dark,12);
    }
  }
  function decode(i){
    const packed=new Int16Array(Uint8Array.from(atob(reference.parts[i]),c=>c.charCodeAt(0)).buffer);
    const out=new Float32Array(packed.length*1.2);
    for(let j=0,l=0;j<packed.length;j+=10,l+=12)for(let k=0;k<10;k++)out[l+k]=packed[j+k]/4096;
    return out;
  }
  const raw=(g,i)=>{g.data=decode(i)};
  const group=(g,k,j=0)=>{
    if(stock){if(k!==2)raw(g,[0,1,-1,3][k]);return}
    if(k===0)quadPod(g,j);
    if(k===1)wheel(g);
    if(k===2)vernier(g,j);
    if(k===3)fin(g,j);
  };
  if(ship){
    raw(root,school+4);
    const y=k=>reference.mounts.find(m=>m[0]===k)[1];
    group(fore(root,y('rwheel')),1);
    const belt=fore(root,y('cfins'));
    if(stock)raw(belt,3);
    else{
      disk(belt,0,.9,.624,dark,48);
      for(const h of [.034,.82])disk(belt,h,.041,.627,TI,48);
      disk(belt,.737,.033,.626,ink,48);
      around(belt,4,(a,j)=>group(node(a,at([.625,0,0])),3,j));
      if(kind===2)around(belt,4,(a,j)=>group(node(a,at([.625,-.135,0])),2,j),-PI*.25);
    }
    reference.mounts.filter(m=>m[0]==='rcs').forEach(([,y,h,x,z,phi],j)=>group(node(root,chain(at([x,y,z]),ry(-phi))),0,j));
  }else if(stock&&kind===3)raw(root,2);
  else group(root,kind);
  return {nodes,movements};
}
