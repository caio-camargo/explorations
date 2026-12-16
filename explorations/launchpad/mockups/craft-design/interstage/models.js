  const root=node(null),sides=[-1,1],nodesByRole={},n=school;
  const coat=rgb(['e9e7de','899e84','787d54','f2f5f2','b75b35','323e50'][n]),
    dark=rgb(['283340','2e403d','353535','234669','493531','141c28'][n]),
    accent=rgb(['ff6928','ed5137','f6b237','4cbde5','ffbc45','57dfcb'][n]),
    alloy=n===5?COPPER:AL,rail=rgb('475564',1),pewter=rgb('8996a2',1),bone=rgb('d7d8d1'),
    nearBlack=rgb('121922'),pad=rgb('232c37'),seal=rgb('18212d'),light=rgb('f3f1e9'),foil=rgb('685840',2),
    shadow=rgb('394654'),burnt=rgb('9e5324',1);
  const pt=(a,y,r)=>[sin(a)*r,y,cos(a)*r];
  const local=(g,p,m=frame())=>node(g,chain(at(p),m));
  const step=(role,base,travel=0)=>{
    const a=node(root,t=>at([0,base+travel*t,0]));
    a.role=role;nodesByRole[role]=a;return a
  };
  function game(g,key){
    const src=reference.find(e=>e.key===key&&(!e.school&&!['T32','petrel','t4'].includes(key)||e.school===n));
    const decode=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer;
    const vs=new Int16Array(decode(src.data)),ix=new Uint16Array(decode(src.index));
    for(const j of ix){
      const i=j*10;
      for(let k=0;k<9;k++)g.data.push(vs[i+k]/4096);
      g.data.push(key==='istage'?9:key==='adapt'?10:vs[i+9]/4096,n,0)
    }
  }
  function rim(g,y,h,r,ri,c,top=alloy){
    const d=Math.min(.007,h*.19,(r-ri)*.21);
    shell(g,[[ri,y,rail],[r-d,y,c],[r,y+d,c],[r,y+h-d,top],[r-d,y+h,top],[ri,y+h,rail]],64)
  }
  function boltFace(g,x,y,z,r=.011,c=AL){
    rod(g,[x,y,z],[x,y,z+.003],r*1.22,BLACK,8);
    rod(g,[x,y,z+.003],[x,y,z+.009],r,c,6,true,r*.87);
    rod(g,[x,y,z+.009],[x,y,z+.01],r*.38,TI,6)
  }
  function bolts(g,r,y,N=32,w=.01){around(g,N,a=>boltFace(a,0,y,r-.002,w,alloy),PI/N)}
  function label(g,str,w,h,c){
    const chars={'0':'75557','1':'26227','2':'71747','3':'71717','4':'55711','5':'74717','6':'74757','A':'25755','C':'74447','L':'44447','M':'57755','S':'74617','I':'72227','R':'65765','T':'72222','-':'00700'};
    box(g,O,[w,h,.013],pad);
    box(g,[-.407*w,0,.007],[.067*w,h*.79,.004],accent);
    const u=Math.min(h*.127,w*.74/(str.length*4));
    for(let k=0;k<str.length;k++)for(let i=0;i<5;i++)for(let j=0;j<3;j++)
      if((+chars[str[k]][i])&(4>>j))box(g,[(k*4+j-2*str.length+1)*u+w*.047,(2-i)*u,.008],[u*1.01,u*1.01,.003],c)
  }
  // A flush octagonal cover, a separate recessed gasket and raised clips.
  function plaque(g,w,h,d,c){
    const r=Math.min(h,w)*.15,x=w/2,y=h/2,
     corners=[[-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r],[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r]];
    for(let i=0;i<8;i++){
      const a=corners[i],b=corners[(i+1)%8];
      quad(g,[...a,0],[...b,0],[...b,d],[...a,d],c);
      for(const p of [[0,0,d],[...a,d],[...b,d]])vertex(g,p,Z,c)
    }
  }
  function panel(g,w,h,inscription){
    plaque(g,w,h,.018,nearBlack);
    plaque(local(g,[0,0,.018]),w-.018,h-.018,.009,pewter);
    plaque(local(g,[0,0,.027]),w-.032,h-.032,.006,coat);
    for(const s of sides)for(const q of sides)boltFace(g,s*(w/2-.032),q*(h/2-.031),.033,.008);
    label(local(g,[0,h*.188,.038]),inscription,w*.63,h*.272,WHITE);
    box(g,[0,-.132*h,.035],[.65*w,.241*h,.009],pad);
    for(let j=0;j<3;j++)box(g,[0,h*(-.201+j*.07),.045],[w*.57,.04*h,.012],AL,rx(-.292));
    for(const s of sides)box(g,[s*w*.48,0,.023],[.024,h*.236,.021],s<0?accent:rail)
  }
  function rib(g,y,h,r,w,c){
    box(g,[0,y,r],[w,h,.024],c);
    box(g,[0,y,r+.013],[w*.48,h-.012,.008],c);
  }
  function ring(g,base){
    if(base){
      rim(g,0,.04,.629,.554,rail);
      rim(g,.04,.075,.648,.568,dark);
      rim(g,.115,.018,.633,.554,nearBlack,rail);
      rim(g,.133,.041,.666,.574,coat);
      rim(g,.174,.076,.66,.593,rail);
      band(g,.638,.65,.071,.013,accent,accent,64);
      around(g,16,(a,i)=>{
        box(a,[0,.133,.661],[.079,.107,.029],dark);
        box(a,[0,.152,.679],[.061,.046,.015],i%4===0?accent:alloy);
        boltFace(a,0,.103,.677,.012);
        for(let j=0;j<4;j++)rib(axis(a,.094+j*.071),.207,.054,.66,.023,alloy);
      });
      studRing(g,32,.625,.242,.008,PI/32);
      bolts(g,.627,.024,40,.007);
      around(g,8,a=>box(a,[0,.05,.645],[.102,.03,.016],accent),PI/16);
    }else{
      rim(g,1.158,.022,.679,.641,rail);
      rim(g,1.18,.05,.663,.641,dark);
      rim(g,1.23,.02,.666,.641,alloy);
      around(g,24,(a,i)=>{
        box(a,[0,1.201,.664],[.064,.036,.012],i%6===0?accent:pewter);
        boltFace(a,0,1.199,.668,.009)
      })
    }
  }
  function enclosed(g){
    const bays=[12,10,8,12,10,16][n],angle=TAU/bays;
    rim(g,.25,.055,.678,.64,dark);
    rim(g,.305,.024,.665,.641,accent,accent);
    rim(g,.329,.763,.657,.642,coat);
    rim(g,1.092,.066,.669,.642,dark);
    band(g,.653,.671,1.104,.014,accent,accent,64);
    bolts(g,.666,1.139,40,.007);
    // Cover sectors and a thin contrasting ledge leave real vertical seams.
    for(let i=0;i<bays;i++){
      const theta=i*angle,mark=n===0?i===3||i===4||i===9||i===10:n===3?i%6===3:n===5?i%4===2:false;
      const color=mark?dark:coat;
      shell(g,[[.659,.341,color],[.659,1.084,null]],8,theta-angle*.489,theta+angle*.489);
      const b=axis(g,theta+angle*.5);
      rib(b,.712,.756,.663,n===3?.016:.028,n===2||n===1?rail:color);
      for(const y of [.374,1.05]){
        box(b,[0,y,.675],[.041,.057,.011],pewter);
        boltFace(b,0,y,.681,.006)
      }
      const a=axis(g,theta);
      if(i===1||i===1+bays/2){
        panel(local(a,[0,.729,.652]),Math.min(.295,.57*angle),.347,'I-0'+(n+1));
        for(const s of sides)box(a,[0,.728+s*.273,.659],[.07,.013,.007],accent)
      }else if(i===bays-1||i===bays/2-1){
        box(a,[0,.706,.661],[.106,.764,.024],dark);
        for(const s of sides)rod(a,[s*.026,.316,.684],[s*.026,1.106,.684],.016,s<0?alloy:COPPER);
        for(const y of [.438,.795,1.009])box(a,[0,y,.695],[.115,.036,.022],y===.795?accent:rail);
      }else if(i%3===0){
        const b=local(a,[0,.509,.659],rx(PI/2));
        disk(b,0,.009,.069,dark,20);disk(b,.009,.008,.061,alloy,20);
        disk(b,.017,.005,.05,nearBlack,20);
        for(let k=-2;k<=2;k++)box(a,[0,.509+k*.017,.683],[.094-.011*Math.abs(k),.006,.004],TI);
      }else if(n!==3){
        const m=n===0?4:n===2?6:3;
        for(let j=0;j<m;j++)rib(axis(a,angle*(j-(m-1)/2)*.78/m),.71,.721,.66,.013,color)
      }
      for(const s of sides){
        const side=axis(a,s*.325*angle);
        boltFace(side,0,.367,.657,.007,rail);boltFace(side,0,1.057,.657,.007,rail)
      }
    }
    around(g,bays,a=>box(a,[0,.71,.639],[.018,.748,.008],rail),angle/2);
    bolts(g,.677,.279,40,.009)
  }
  function lattice(g){
    const N=[8,6,7,8,6,9][n],step=TAU/N,r=.686;
    rim(g,.25,.048,.682,.641,dark);
    rim(g,.298,.028,.688,.641,coat);
    rim(g,1.092,.042,.689,.641,coat);
    rim(g,1.134,.024,.686,.641,rail);
    function strut(a,b,theta,c){
      const tangent=unit(minus(b,a)),normal=[sin(theta),0,cos(theta)],side=unit(cross(tangent,normal));
      const basis=frame(side,tangent,normal),L=Math.hypot(...minus(a,b)),mid=mix(a,b,.5);
      const P=(k,h,z)=>plus(mix(a,b,k),plus(times(side,h),times(normal,z)));
      if(n===1||n===4||n===5){
        const R=n===5?.019:.027;
        rod(g,a,b,R,c,12);
        for(const s of sides){
          const t=s<0?0:1;
          rod(g,P(t,0,0),P(t-s*.117,0,0),R*1.39,rail,12,true,R*1.13);
          rod(g,P(t-s*.114,0,0),P(t-s*.145,0,0),R*1.184,accent,12);
          rod(g,P(t-s*.151,0,0),P(t-s*.167,0,0),R*1.056,alloy,12)
        }
      }else{
        box(g,mid,[.063,L,.024],c,basis);
        for(const s of sides)box(g,P(.5,s*.029,.003),[.011,L,.044],c,basis);
        box(g,P(.5,0,.014),[.025,L*.704,.006],n===3?dark:rail,basis);
        for(const u of [.139,.843])box(g,P(u,0,.016),[.05,.035,.019],accent,basis)
      }
    }

    for(let j=0;j<N;j++){
      const a=step*j;
      for(const s of sides){
        strut(pt(a,.311,r),pt(a+s*step/2,1.112,r),a+s*step/4,s<0?(n===4?bone:coat):n===1?pewter:n===3?bone:alloy);
      }
      for(const hi of [0,1]){
        const b=axis(g,a+hi*step/2),y=hi?1.107:.315,q=hi?-1:1;
        box(b,[0,y,r],[.176,.058,.05],dark);
        const cover=local(b,[0,y+q*.021,r+.025]);
        plaque(cover,.159,.089,.016,n===3?coat:rail);
        for(const s of sides)boltFace(cover,.052*s,0,.016,.013,alloy);
        box(cover,[0,0,.017],[.041,.075,.005],accent)
      }
      if((n===2||n===5)&&j%2===0){
        const b=axis(g,a);
        rod(b,[0,.313,.663],[0,1.108,.663],.013,alloy,10);
        for(const y of [.5,.927])disk(local(b,[0,y,.663]),0,.038,.018,rail,10)
      }
    }
    // A single narrow service chase leaves the bell visible from the front.
    for(let j=0;j<(n===4?2:1);j++){
      const a=axis(g,PI+PI*j);
      for(const s of sides)rod(a,[s*.029,.291,.711],[s*.029,1.149,.711],.017,s<0?COPPER:AL,10);
      for(const y of [.318,.71,1.11])box(a,[0,y,.707],[.108,.037,.068],dark);
      label(local(a,[0,.71,.741]),'L-0'+(n+1),.162,.068,WHITE)
    }
    bolts(g,.68,.272,32,.008)
  }
  function adapter(base,g,top){
    const slope=.625/1.2,L=Math.hypot(.625,1.2),tilt=rx(-Math.atan(slope)),N=[24,20,16,24,20,24][n],d=TAU/N;
    rim(base,0,.042,1.25,1.155,rail);
    rim(base,.042,.079,1.246,1.174,dark);
    rim(base,.121,.029,1.254,1.152,alloy);
    band(base,1.23,1.249,.06,.017,accent,accent,80);
    bolts(base,1.244,.1,64,.012);
    studRing(base,48,1.19,.138,.012,0,rail);
    rim(top,1.35,.035,.651,.555,rail);
    rim(top,1.385,.075,.633,.562,dark);
    rim(top,1.46,.04,.63,.546,pewter);
    band(top,.614,.635,1.42,.019,accent,accent,64);
    bolts(top,.631,1.403,32,.0085);
    studRing(top,28,.592,1.492,.008,0,rail);
    // Sloping skin and separate inside lining with exposed longitudinal frames.
    shell(g,[[1.241,.15,dark],[.623,1.35,alloy],[.576,1.35,n===5?foil:rail],[1.193,.15,rail]],96);
    const tangent=(a,u,o)=>local(a,[0,.15+u*1.2,1.25-.625*u+o],tilt);
    for(let i=0;i<N;i++){
      const a=i*d,quarter=i%(N/2),marker=n===0?quarter>=4&&quarter<7:n===3?quarter===4||quarter===5:n===5?i%6<2:n===4?i%5===3:false;
      const c=marker?dark:coat;
      shell(g,[[1.25,.15,c],[.625,1.35,null]],5,a-d*.492,a+d*.492);
      const v=axis(g,a),b=axis(g,a+d/2),p=tangent(b,.5,.004);
      const color=n===1?rail:n===2?alloy:n===4?bone:marker?dark:coat;
      const w=n===2?.056:n===3?.022:.036;
      rib(p,0,L-.017,0,w,color);
      for(const q of sides){
        const y=q*(L*.5-.061);
        box(p,[0,y,.014],[w+.021,.092,.021],n===5?alloy:color);
        boltFace(p,0,y,.022,.009,pewter)
      }
      const inner=tangent(b,.5,-.067);
      box(inner,O,[.028,L-.051,.026],pewter);
      if(i===2||i===2+N/2){
        const f=tangent(v,.43,-.009);
        panel(f,.227,.34,'A-0'+(n+1));
        box(f,[0,.266,.013],[.084,.034,.012],accent);
        box(f,[0,.315,.013],[.084,.023,.012],accent)
      }else if(i===0||i===N/2){
        const f=tangent(v,.5,.006);
        box(f,[0,0,0],[.133,L-.009,.034],dark);
        for(const s of sides){
          const x=s*.031;
          wire(f,[[x,-L/2,.016],[x,-.599,.057],[x,.574,.057],[x,L/2,.016]],.021,s<0?alloy:COPPER,10)
        }
        for(let k=-2;k<=2;k++){
          const y=k*.265;
          box(f,[0,y,.055],[.159,.036,.069],rail);
          box(f,[0,y,.092],[.11,.02,.01],k===0?accent:alloy)
        }
      }else if(i%3===1){
        const f=tangent(v,.109,.007);
        box(f,[0,0,0],[.12,.082,.014],dark);
        for(let j=-1;j<2;j++)box(f,[0,.021*j,.012],[.094,.012,.014],pewter,rx(-.25))
      }
      if(n===1||n===2||n===4){
        if(i%2===1)rib(tangent(v,.52,0),0,L*.865,0,.021,coat)
      }
    }
    for(const u of n===3?[.075,.112,.881]:n===4?[.114,.848]:[.055]){
      const y=.15+1.2*u,r=1.25-.625*u;
      shell(g,[[r+.004,y,accent],[r-.006,y+.0192,null]],96)
    }
    around(base,16,(a,i)=>{
      box(a,[0,.084,1.25],[.088,.123,.027],i%4?rail:accent);
      boltFace(a,0,.117,1.264,.012);boltFace(a,0,.052,1.264,.012)
    },PI/16)
  }
  const hasStage=stack||kind!==2,hasAdapter=stack||kind===2;
  const B=stack?1.5:0;
  if(hasAdapter){
    if(stock)game(step('adapter',0),'adapt');
    else adapter(step('skirt',0,stack?-.38:-.324),step('cone',0),step('throat',0,stack?.29:.353))
  }
  if(hasStage){
    const lift=stack?.69:0;
    if(stock)game(step('interstage',B,lift),'istage');
    else{
      ring(step('ring',B,lift+(stack?0:-.224)),true);
      (kind===1?lattice:enclosed)(step('body',B,lift+.227));
      ring(step('cap',B,lift+.458),false)
    }
    if(engine||stack)game(step('engine',B+.25,lift+1.698),'petrel')
  }
  if(stack){
    game(step('lower',-7.6,-.784),'T32');
    game(step('upper',B+1.25,2.388),'t4')
  }
  return {nodes,nodesByRole}
}
