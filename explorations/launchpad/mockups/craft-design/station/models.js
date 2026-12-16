  // All pressurized parts have their base at y=0. Both original modules keep the 3.2 end planes.
  const full=kind<0,parts=[],ports=[],signs=[-1,1],root=node(null);
  const names=['Cape','Steppe','Arsenal','Coastal','Mountain','Isle'];
  const paint=['efece2','95a987','878953','edf4ef','c26841','333947'];
  const edges=['252f3e','33483e','373837','234966','4a3730','161f2c'];
  const stripe=['ff672e','ee4825','f9c851','39bbdb','ffbd48','67e3cc'];
  const mixSchool=[0,1,3,5,4,2,0];
  const beacon=rgb('ffbe72',7),aqua=rgb('a0edff',6),steel=rgb('748493',1),strap=rgb('5a6872'),carb=rgb('252f3b'),char=rgb('10141a'),silver=rgb('d4dbe0',1),brass=rgb('dba342',1);
  const sail=rgb('122969',3),sail2=rgb('263777',3),tile=rgb('c9d1d2'),tea=rgb('282b30',2);
  let tint,edge,mark,A,B,C,n;
  function choose(k){
    owner=k;n=school<0?mixSchool[k]:school;A=n===0||n===4;B=n===1||n===2;C=!A&&!B;
    tint=rgb(paint[n]);edge=rgb(edges[n]);mark=rgb(stripe[n]);
  }
  const place=(g,p,r=frame())=>node(g,chain(at(p),r));
  function beam(g,p,q,r,c=AL,seg=8){rod(g,p,q,r,c,seg,true)}
  function lug(g,x,y,z,r=.017){
    rod(g,[x,y,z],[x,y,z+r*.51],r*1.3,TI,9);rod(g,[x,y,z+r*.51],[x,y,z+r],r,AL,6);
  }
  function plate(g,p,w,h,c,depth=.04){
    box(g,p,[w,h,depth],c);
    if(w<.145||h<.116)return;
    const [x,y,z]=p;
    for(const s of signs)for(const v of signs)lug(g,x+s*(w*.5-.027),y+v*(h*.5-.026),z+depth*.5,.009);
  }
  function cable(g,p,q,r,c){
    const a=mix(p,q,.26),b=mix(p,q,.72);
    a[2]+=.041;b[2]+=.041;wire(g,[p,a,b,q],r,c)
  }
  function grille(g,p,w,h,num=8){
    const [x,y,z]=p;plate(g,p,w,h,edge);
    for(let i=0;i<num;i++)box(g,[x,y-h*.38+i*h*.76/(num-1),z+.03],[w*.8,h*.43/num,.027],i===0?mark:silver,rx(.22));
  }
  function handleBar(g,x,y0,y1,z,c=GILT,r=.014){
    for(const y of [y0,y1]){box(g,[x,y,z-.037],[.042,.054,.078],TI);beam(g,[x,y,z-.028],[x,y,z+.011],r,c)}
    beam(g,[x,y0-.016,z],[x,y1+.016,z],r,c);
    for(const t of [.15,.82])beam(g,[x,y0+(y1-y0)*t,z],[x,y0+(y1-y0)*t+.034,z],r*1.07,BLACK);
  }
  function stencil(g,p,str,h,c){
    const font={H:'55755',L:'44447',N:'57775',A:'25755',C:'74447',P:'75744',S:'74617',R:'65765',U:'55557',T:'72222',B:'65656',D:'65556',0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71111','-':'00700'};
    const u=h/5;
    for(let i=0;i<str.length;i++){
      const letter=font[str[i]];if(!letter)continue;
      for(let j=0;j<5;j++)for(let k=0;k<3;k++)if((+letter[j])&(4>>k))
        box(g,plus(p,[(i-(str.length-1)/2)*4*u+(k-1)*u,(2-j)*u,0]),[u*1.01,u*1.01,.003],c);
    }
  }
  function plaque(g,y,z,text,w=.44){
    plate(g,[0,y,z],w,.151,edge,.025);
    box(g,[-w*.377,y,z+.015],[.037,.115,.006],mark);
    stencil(g,[.022,y,z+.017],text,.084,WHITE);
  }
  function flange(g,y,r,c){
    band(g,r*.926,r,y,.046,c,steel,40);
    band(g,r*.947,r*1.005,y+.046,.017,TI,silver,40);
  }
  function collar(g,wide=1,detail=true){
    // Recessed hatch and concentric seal, with the active face on the local origin.
    const b=node(g,frame(times(X,wide),Y,times(Z,wide),O));
    disk(b,-.13,.058,.522,edge,40);
    disk(b,-.072,.041,.488,AL,40,.467);
    disk(b,-.031,.018,.465,TI,48);
    band(b,.32,.432,-.026,.026,AL,steel,40);
    band(b,.299,.336,-.021,.021,BLACK,INSET,40);
    disk(b,-.019,.012,.299,tint,40);
    band(b,.234,.25,-.008,.007,TI,edge,32);
    around(b,12,(a,i)=>{
      box(a,[0,-.015,.446],[.069,.025,.034],i%3===0?mark:edge);
      if(detail&&i%2===0)bolt(a,0,-.008,.382,.009);
    });
    if(detail){
      disk(b,-.008,.007,.064,TI,16);
      for(let i=0;i<3;i++){const a=axis(b,i*TAU/3);box(a,[0,-.005,.126],[.023,.009,.14],edge)}
    }
  }
  function end(g,y,sign,wide=1,detail=true){collar(place(g,[0,y,0],sign<0?rx(PI):frame()),wide,detail)}
  function roundWindow(g,y,z,r,lit=false){
    const a=place(g,[0,y,z],rx(PI/2));
    disk(a,0,.033,r,edge,24,r*.958);disk(a,.033,.012,r*.9,silver,24);
    disk(a,.045,.01,r*.797,BLACK,24);
    disk(a,.055,.006,r*.7,lit?beacon:GLASS,24);
    if(lit)box(g,[0,y,z+.062],[.015,r*1.355,.006],edge);
    if(!full)studRing(a,8,r*.936,.028,.006);
  }
  function body(g,lab){
    const h=reference[+lab].h;
    end(g,0,-1);end(g,h,1);
    const core=lab?(B?tea:GOLD):tint;
    disk(g,.124,.16,.506,steel,40,.575);
    disk(g,.28,h-.56,.59,core,48);
    disk(g,h-.284,.164,.575,steel,40,.506);
    for(const s of signs){
      const a=s>0?g:place(g,[0,h,0],rx(PI));
      disk(a,.126,.041,.518,carb,40);
      disk(a,.175,.097,.521,tint,B?16:48,.615);
      flange(a,.262,.624,edge);
      band(a,.594,.62,.329,.049,mark,tint,48);
      around(a,B?12:16,(u,i)=>{
        box(u,[0,.224,.567],[.041,.135,.022],i%4?TI:mark,rx(.72));
        if(i%2===0)box(u,[0,.301,.623],[.05,.018,.012],AL);
      });
    }
    const bounds=lab?[[.383,1.076],[2.109,2.819]]:[[.383,1.248],[1.267,1.696],[2.168,2.819]];
    const count=B?12:C?8:16;
    for(const [j,[lo,hi]] of bounds.entries()){
      around(g,count,(a,i)=>{
        const w=PI/count-.008;
        band(a,.588,.619,lo,hi-lo,i%4===3&&B?edge:tint,AL,B?1:4,-w,w);
        if((i+j)%3===1)box(a,[0,lo+.043,.623],[.12,.027,.008],j===0?mark:steel);
        if(!full)for(const s of signs)lug(a,s*.069,hi-.041,.616,.009);
      });
    }
    for(const a of [1.31,4.49]){
      const q=axis(g,a);for(const k of [0,1,2])handleBar(q,0,.437+.794*k,1.122+.794*k,.682,brass);
      for(const s of signs)beam(q,[s*.079,.38,.625],[s*.079,2.815,.625],.016,steel);
    }
    if(!lab){
      disk(g,1.703,.454,.61,edge,48);band(g,.606,.619,1.719,.032,mark,mark,48);
      around(g,6,(a,i)=>{
        if(C){
          plate(a,[0,1.93,.613],.397,.287,AL);
          box(a,[0,1.93,.637],[.352,.251,.018],BLACK);
          box(a,[0,1.93,.649],[.309,.207,.012],i===1?beacon:GLASS);
          box(a,[0,1.93,.658],[.019,.217,.013],edge);
        }else roundWindow(a,1.937,.594,B?.171:.153,i===1||i===4);
        box(a,[0,2.12,.625],[.213,.024,.037],TI);
      });
      plaque(g,1.492,.623,'H-01');
      for(const a of [0,PI]){
        const front=axis(g,a);grille(front,[0,.788,.628],.396,.448,9);
        for(const s of signs)handleBar(front,s*.236,.635,1.034,.65);
        for(let i=0;i<6;i++)box(front,[(i-2.5)*.062,2.516,.621],[.043,.413,.012],i===1?mark:tile);
      }
      for(const s of signs){
        const a=axis(g,s*1.76);for(const y of [.616,1.209])box(a,[0,y,.679],[.175,.089,.184],TI);
        plate(a,[0,.921,.754],.48,1.064,tile);
        for(let k=0;k<6;k++)box(a,[(k-2.5)*.073,.921,.784],[.057,.99,.019],WHITE);
      }
    }else{
      for(const y of [1.077,2.048])flange(g,y,.625,edge);
      around(g,12,(a,i)=>{
        box(a,[0,1.588,.592],[.022,.925,.026],i%3===0?brass:TI);
      },PI/12);
      around(g,4,(a,i)=>{
        const z=.655;
        box(a,[0,1.581,.61],[.475,.739,.079],edge);
        plate(a,[0,1.586,z],.394,.659,i%2?tint:TI,.079);
        if(i%2===0){
          grille(a,[0,1.413,.707],.328,.25,5);
          for(const s of signs){
            box(a,[s*.093,1.736,.712],[.148,.222,.054],tint);
            roundWindow(place(a,[s*.093,0,0]),1.75,.742,.061);
          }
        }else{
          for(let k=0;k<4;k++)box(a,[0,1.389+k*.138,.717],[.324,.116,.059],k===1?mark:carb);
        }
        for(const s of signs)cable(a,[s*.182,1.853,.704],[s*.244,1.165,.57],.012,s===1?AL:COPPER);
      });
      plaque(g,.77,.627,'L-02');roundWindow(g,2.458,.611,.219);
      for(const s of signs)handleBar(g,s*.255,2.26,2.639,.648);
      for(const angle of [1.79,4.3])grille(axis(g,angle),[0,2.463,.64],.31,.422,6);
    }
  }
  function junction(g){
    const axes=[frame(),rx(PI),rz(-PI/2),rz(PI/2),rx(PI/2),rx(-PI/2)];
    ball(g,O,.879,tint,24);
    for(const r of axes){
      const f=node(g,r);
      disk(f,.506,.199,.65,edge,B?12:32,.583);
      flange(f,.685,.609,steel);
      disk(f,.739,.113,.546,tint,24,.51);
      band(f,.5,.553,.767,.039,mark,mark,32);
      collar(fore(f,.98),1,!full);
      around(f,4,(a,k)=>{
        box(a,[0,.715,.605],[.213,.11,.084],edge);
        box(a,[0,.724,.653],[.133,.056,.022],k%2?mark:LAMP);
        if(!full)handle(a,.537,.773,.102,brass);
      });
    }
    for(const s of signs)for(const t of signs)for(const k of signs){
      const p=[s*.516,t*.516,k*.516];
      ball(g,p,.092,steel,10);
      for(let i=0;i<3;i++)beam(g,p,p.map((v,j)=>i===j?v*1.264:v*.69),.03,brass);
    }
  }
  function cupola(g){
    end(g,0,-1);disk(g,.117,.159,.506,edge,40,.668);
    flange(g,.256,.692,steel);disk(g,.314,.25,.666,tint,40);
    band(g,.658,.676,.482,.059,mark,edge,48);
    const count=B?6:8;
    disk(g,.56,.115,.682,edge,count,.738);
    const pt=(r,y,a)=>[r*sin(a),y,r*cos(a)],w=PI/count;
    const low=.68,hi=1.309,R=.739,r=.387;
    for(let i=0;i<count;i++){
      const a=(i+.5)*TAU/count,q=axis(g,a);
      const b0=pt(R,low,-w),b1=pt(R,low,w),t0=pt(r,hi,-w),t1=pt(r,hi,w);
      quad(q,b0,b1,t1,t0,GLASS);
      beam(q,b0,t0,.039,tint);beam(q,b0,b1,.037,TI);beam(q,t0,t1,.031,tint);
      for(const s of signs){
        const poly=mix(b0,b1,s>0?.934:.066),cap=mix(t0,t1,s>0?.894:.106);
        beam(q,poly,cap,.016,edge);
      }
      const width=R*sin(w);
      const hinge=[0,low,R*cos(w)+.029];
      rod(q,plus(hinge,[-width,0,0]),plus(hinge,[width,0,0]),.029,TI,12);
      for(const s of signs)box(q,[width*.7*s,low,hinge[2]],[.066,.076,.09],mark);
      // These shutters pivot as rigid leaves around the lower sill.
      const lid=node(q,t=>chain(at(hinge),rx(-.414+smooth(t)*2.925)));
      const top=.702;
      for(const side of signs){
        const z=side*.012;
        quad(lid,[-width*.867,.01,z],[width*.867,.01,z],[width*.469,top,z],[-width*.469,top,z],side>0?tint:edge);
        beam(lid,[side*width*.867,.009,0],[side*width*.469,top,0],.014,steel);
      }
      for(const u of signs){
        beam(lid,[u*width*.581,.08,-.015],[u*width*.351,.632,-.015],.01,AL);
      }
      box(lid,[0,.181,-.016],[width*.973,.036,.012],mark);
      box(lid,[0,top,0],[width*.938,.036,.028],TI);
      box(lid,[0,.628,.015],[width*.944,.056,.009],mark);
      box(lid,[0,.252,.018],[.071,.36,.009],tile);
    }
    disk(g,1.29,.044,.39,edge,count);disk(g,1.334,.016,.326,GLASS,32);
    band(g,.313,.355,1.332,.024,AL,silver,48);studRing(g,12,.334,1.354,.009);
  }
  function lock(g){
    end(g,0,-1);
    disk(g,.125,.157,.528,TI,32,.602);
    flange(g,.263,.61,edge);
    disk(g,.31,.894,.581,B?tea:tint,B?12:40);
    for(const y of [.421,1.075])band(g,.56,.59,y,.043,mark,mark,40);
    around(g,6,(a,i)=>{
      if(i===0||i===3){roundWindow(a,.842,.576,.141);plaque(a,.566,.592,'A-03',.378)}
      else{
        const b=place(a,[0,.589,.616]);disk(b,0,.344,.094,steel,16);
        for(const y of [0,.345])ball(b,[0,y,0],.095,AL,12);
        for(const y of [.049,.261])disk(b,y,.037,.1,edge,16);
        disk(b,.139,.066,.096,mark,16);
      }
      for(const s of signs)handleBar(a,s*.211,.535,.987,.593,brass);
    });
    disk(g,1.188,.335,.58,TI,36,.425);
    around(g,12,(a,i)=>beam(a,[0,1.224,.57],[0,1.543,.425],.029,i%3?AL:mark));
    flange(g,1.196,.599,edge);disk(g,1.517,.167,.431,tint,32);
    disk(g,1.666,.044,.475,edge,40);disk(g,1.71,.011,.357,BLACK,40);
    band(g,.374,.47,1.704,.042,silver,TI);studRing(g,18,.419,1.748,.012);
    for(const s of signs){
      const a=axis(g,s*PI*.5);handleBar(a,0,1.535,1.944,.545,GILT,.022);
      box(a,[0,1.63,.457],[.092,.08,.173],TI);
    }
    disk(g,1.721,.006,.316,INSET,40);disk(g,1.727,.007,.278,VOID,36);
    for(const s of signs)box(g,[s*.181,1.738,0],[.023,.013,.143],beacon);
    const door=node(g,t=>chain(at([0,1.756,-.372]),rx(-1.76*smooth(t)),at([0,0,.372])));
    disk(door,0,.064,.369,tint,40);
    band(door,.311,.351,-.018,.019,edge,TI,40);
    disk(door,-.029,.031,.125,edge,24);
    disk(door,-.032,.01,.092,GLASS,24);
    around(door,6,a=>{box(a,[0,-.012,.215],[.047,.021,.139],TI);box(a,[0,-.026,.277],[.072,.026,.044],mark)});
    arc(door,[0,-.036,0],.209,.014,brass,32);
    band(door,.287,.322,.064,.017,TI,mark);
    disk(door,.065,.033,.126,edge,32);disk(door,.098,.008,.101,GLASS,28);
    around(door,6,(a,k)=>{box(a,[0,.083,.221],[.055,.04,.159],k%2?AL:edge);bolt(a,0,.102,.236,.016)});
    rod(g,[-.195,1.772,-.372],[.195,1.772,-.372],.038,mark,16);
  }
  function truss(g){
    end(g,0,-1,.96,false);
    disk(g,.125,.293,.434,edge,16,.345);
    flange(g,.201,.441,mark);
    // Keep the first lattice bays clear of the central berths.
    const W=.218,L=7.214;
    for(const s of signs)for(const t of signs){
      const pos=(j,f=1)=>[s*W*f,.384+L*j/16,t*W];
      beam(g,pos(0),pos(16),.031,s===t?AL:tint);
      for(let j=0;j<16;j++){
        const b=pos(j+1);
        if(j%2)b[0]*=-1;else b[2]*=-1;
        beam(g,pos(j),b,.016,j%4===0?brass:STEEL,6);
        if(j%2===0)beam(g,pos(j),pos(j,-1),.014,AL,6);
      }
    }
    beam(g,[0,.369,0],[0,7.648,0],.069,tea,10);
    for(const y of [.466,2.270,4.741,7.533]){
      box(g,[0,y,0],[.544,.143,.538],edge);
      box(g,[0,y,.272],[.383,.141,.016],mark);
      box(g,[0,y,.286],[.143,.068,.015],BLACK);
    }
    disk(g,7.629,.082,.203,TI);disk(g,7.711,.039,.16,tint);
    const service=place(g,[0,1.353,0]);
    box(service,[0,0,0],[.552,1.193,.544],edge);
    for(const s of signs){
      const a=axis(service,s===1?0:PI);
      plate(a,[0,0,.28],.529,1.165,tint);
      for(const k of [-1,0,1]){box(a,[0,k*.368,.303],[.469,.342,.021],tile);
        for(let j=0;j<6;j++)box(a,[(j-2.5)*.074,k*.368,.321],[.059,.311,.014],WHITE)}
      box(a,[.285,0,0],[.021,1.112,.429],GOLD);
      handleBar(a,.295,-.51,.51,.312);
    }
    for(const s of signs){
      const turn=node(g,t=>ry(.27*sin(1.7*t)));
      for(let j=0;j<2;j++){
        const y=2.496+j*2.647;
        const start=place(turn,[s*.421,y,0]);
        for(const b of [.15,1.96])rod(start,[-s*.347,b,0],[0,b,0],.1,TI,12);
        box(start,[0,1.05,0],[.094,2.198,.171],silver);
        // Rigid alternating folds, linked at their common panel edge.
        const h=.61;
        for(let k=0;k<6;k++){
          const leaf=node(start,t=>{
            const a=(1-smooth(t))*(PI/2-.06),z=h*sin(a);
            return chain(at([s*k*h*cos(a),0,k%2?z:0]),ry(-s*(k%2?-a:a)));
          });
          leaf.fold={k,width:s*h};
          const Q=(x,y,z)=>[s*x,y,z];
          for(const dy of [0,1.079]){
            const z=.014,Y0=dy,Y1=dy+1.036;
            const face=[Q(.015,Y0,z),Q(h-.015,Y0,z),Q(h-.015,Y1,z),Q(.015,Y1,z)];
            quad(leaf,...face,j?sail2:sail);
            box(leaf,Q(h*.5,Y0+.518,-.003),[h-.017,1.034,.017],edge);
            box(leaf,Q(h*.5,Y0+.518,-.017),[.016,1.037,.012],AL);
            for(let row=1;row<4;row++)box(leaf,Q(h*row/4,Y0+.518,.017),[.005,1.035,.005],brass);
          }
          for(const y0 of [-.014,1.057,2.131])box(leaf,Q(h*.5,y0,0),[h,.035,.037],y0>1.2?brass:AL);
          box(leaf,Q(0,1.061,0),[.022,2.15,.033],k===0?mark:TI);
          if(k===5)box(leaf,Q(h,1.061,0),[.042,2.15,.048],mark);
        }
      }
    }
  }
  function arm(g){
    disk(g,0,.094,.28,edge,20);disk(g,.092,.11,.227,tint,24);
    disk(g,.18,.06,.24,mark,24);
    function bearing(a,r){
      rod(a,[0,0,-r*.86],[0,0,r*.86],r,edge,20);
      for(const s of signs){
        rod(a,[0,0,s*r*.86],[0,0,s*r*.95],r*.736,tint,16);
        rod(a,[0,0,s*r*.95],[0,0,s*r*.99],r*.446,mark,16);
        rod(a,[0,0,s*r*.99],[0,0,s*r*1.025],r*.221,TI,8);
      }
    }
    function link(a,h,r){
      disk(a,0,h,r,tint,12);
      for(const y of [.132,h-.251]){
        disk(a,y,.091,r*1.1,edge,12);disk(a,y+.045,.038,r*1.12,mark,12);
      }
      for(let i=0;i<4;i++)box(a,[0,h*.45+i*.046,r],[r*.885,.019,.014],i===0?mark:edge);
      for(const s of signs)wire(a,[[0,.124,s*r],[0,.208,s*r*1.3],[0,h-.212,s*r*1.3],[0,h-.134,s*r]],.012,s<0?COPPER:AL);
    }
    const shoulder=node(g,t=>chain(at([0,.311,0]),ry(-.39+.32*t),rz(-1.228+t*.71)));
    bearing(shoulder,.163);link(shoulder,1.457,.087);
    const elbow=node(shoulder,t=>chain(at([0,1.457,0]),rz(2.68-t*1.49)));
    bearing(elbow,.146);link(elbow,1.385,.079);
    const wrist=node(elbow,t=>chain(at([0,1.385,0]),rz(-.925+.21*t)));
    bearing(wrist,.113);disk(wrist,.03,.257,.072,AL,16);
    disk(wrist,.251,.144,.127,carb,16);disk(wrist,.327,.043,.129,mark,16);
    const hand=node(wrist,t=>chain(at([0,.385,0]),ry(t*PI*.7)));
    around(hand,3,a=>{
      const jaw=node(a,t=>chain(at([0,0,.089]),rx(.059+.454*smooth(t))));
      beam(jaw,O,[0,.21,0],.024,silver);
      beam(jaw,[0,.21,0],[0,.266,-.064],.026,edge);
      ball(jaw,[0,0,0],.039,TI,8);
    });
  }
  function part(k,transform){
    choose(k);
    const g=node(root,transform);parts.push([k,g,n]);
    if(stock&&k<2){
      const packed=new Int16Array(Uint8Array.from(atob(reference[k].data),v=>v.charCodeAt(0)).buffer);
      for(let i=0;i<packed.length;i+=10)g.data.push(...Array.from(packed.slice(i,i+10),v=>v/4096),0,0);
      return;
    }
    if(k<=1)body(g,k===1);
    else [junction,cupola,lock,truss,arm][k-2](g);
  }
  if(full){
    part(2,frame());
    const joins=[
      [0,Z,rx(PI/2)],[1,[0,0,-1],rx(-PI/2)],[3,Y,frame()],[4,[0,-1,0],rx(PI)],
      [5,X,rz(-PI/2)],[5,[-1,0,0],rz(PI/2)]
    ];
    for(const [k,dir,r] of joins){
      const g=(t,gap)=>chain(at(times(dir,.98+gap*(k===5?1.95:1.48))),r);
      part(k,g);ports.push([k,dir,g]);
    }
    part(6,(t,gap)=>frame(Z,X,Y,[.591+gap*1.51,0,3.365+gap*1.48]));
  }else part(kind,frame());
  return {nodes,parts,ports};
}
