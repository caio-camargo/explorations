  // Selene surface equipment. Metres. +Y up, +Z forward. Angles in radians.
  const root=node(null),n=school,S=[-1,1],camp=kind===0;
  const hull=rgb(['ebe6d7','92a28b','86855c','eaeff2','bb603c','363c4e'][n]);
  const edge=rgb(['293444','344d42','3e4235','315778','573733','111624'][n]);
  const paint=rgb(['ff6527','e53e2e','ffc249','38bcec','ffbb38','32e4ce'][n]);
  const metal=n===5?COPPER:AL,foil=n===5?rgb('b96e35',2):n===3?SILVER:GOLD;
  const soft=rgb('dfdbca'),rubber=rgb('343941'),blue=rgb('9cdbff',6);
  const loc=(g,p,R=frame())=>node(g,chain(at(p),R));
  const bar=(g,a,b,r,c,end=r)=>rod(g,a,b,r,c,10,true,end);
  const pin=(g,p,D,r,h,c,N=16,r2=r)=>rod(g,plus(p,times(D,-h/2)),plus(p,times(D,h/2)),r,c,N,true,r2);
  const hatch=(g,p,r,glass=false)=>{
    for(const [z,f,c] of [[0,1,edge],[.04,.918,metal],[.074,.805,BLACK],[.102,.704,glass?GLASS:soft]])
      pin(g,plus(p,[0,0,z]),Z,r*f,.05,c,24);
    if(!glass){
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        pin(g,plus(p,[.857*r*cos(a),.857*r*sin(a),.075]),Z,.023,.03,TI,6);
      }
      for(const s of S)box(g,plus(p,[s*.35*r,0,.145]),[.045,r*.59,.048],TI);
      box(g,plus(p,[0,0,.179]),[r*.89,.055,.052],paint);
      pin(g,plus(p,[0,0,.176]),Z,.088,.08,edge);
    }
  };
  // Extrude a bevelled polygon in its local XY plane. Widths are half-extents.
  function panel(g,p,x,y,d,ch,c,R=frame(),taper=0){
    const pts=[[-x+ch,-y],[x-ch,-y],[x,-y+ch],[x,y-ch],[x-ch-taper,y],[-x+ch+taper,y],[-x,y-ch],[-x,-y+ch]];
    const v=(i,s)=>plus(p,vector(R,[...pts[i],s*d*.5]));
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      quad(g,v(i,-1),v(j,-1),v(j,1),v(i,1),c);
      for(const s of S)for(const q of [plus(p,times(R[2],s*d*.5)),v(i,s),v(j,s)])vertex(g,q,times(R[2],s),c);
    }
  }
  function pane(g,p,x,y,c=.07,R=frame()){
    for(const [z,k,col] of [[0,1,edge],[.032,.9,metal],[.048,.85,BLACK],[.063,.77,GLASS]])
      panel(g,plus(p,times(R[2],z)),x*k,y*k,.046,c*k,col,R);
  }
  function vents(g,p,w,h){
    box(g,p,[w,h,.038],BLACK);
    for(let i=0;i<6;i++)box(g,plus(p,[0,h*((i+.5)/6-.5),.026]),[w*.92,h*.094,.051],STEEL,rx(.19));
  }
  function badge(g,p,r){
    pin(g,p,Z,r,.018,edge,24);pin(g,plus(p,[0,0,.012]),Z,r*.82,.013,paint,24);
    for(let i=0;i<=n%3;i++)box(g,plus(p,[(i-n%3*.5)*r*.4,0,.025]),[r*.216,r*.92,.023],WHITE,rz(-.31));
  }
  function antenna(g,p,h){
    const b=loc(g,p);
    disk(b,0,.1,.114,TI,12);disk(b,.1,h,.024,AL,8);
    disk(b,h,.13,.034,paint,8);disk(b,h+.13,.045,.043,WARN,8);
  }
  function dish(g,p,r,yaw){
    const b=loc(g,p,ry(yaw));
    disk(b,0,.31,.053,TI,10);pin(b,[0,.31,0],X,.079,.29,metal);
    const d=node(b,t=>chain(at([0,.34,0]),rx(.08+1.02*t)));
    const ring=[[.016,.02,edge],[r*.4,r*.07,soft],[r,r*.31,WHITE],[r,r*.35,WHITE],[r*.56,r*.165,WHITE],[.016,.058,TI]];
    shell(d,ring,30);disk(d,0,r*.64,.019,BLACK,8);disk(d,r*.61,r*.16,r*.111,foil,10);
    around(d,3,b=>bar(b,[0,r*.32,r*.91],[0,r*.634,0],.009,TI));
  }
  function solar(g,p,w,h,dir,fold=false){
    const base=loc(g,p);
    const b=fold?node(base,t=>rz(dir*(-1.47+1.62*t))):base;
    if(fold)b.tag='array';
    const q=loc(b,[dir*w*.5,0,0],rx(.31));
    box(q,O,[w,.067,h],AL);
    box(q,[0,.041,0],[w-.072,.028,h-.066],CELL);
    for(const s of S)box(q,[s*(w*.5-.035),.036,0],[.04,.05,h],edge);
    box(q,[0,.056,0],[.04,.015,h],TI);
    box(q,[0,-.067,0],[w,.09,.088],STEEL);
    pin(base,O,Z,.075,h+.02,metal,12);
  }
  function stairs(g,p,L,angle,w,fold){
    const base=loc(g,p);
    pin(base,O,X,.071,w+.16,TI);
    const a=fold?node(base,t=>rx(-.015-(angle-.015)*t)):node(base,rx(-angle));
    const steps=Math.ceil(L/.27);
    for(const s of S){
      bar(a,[s*w/2,0,0],[s*w/2,-L,0],.036,AL);
      wire(a,[[s*w/2,-.23,0],[s*w/2,.28,0],[s*w/2,.49,-.2]],.031,paint);
    }
    for(let i=0;i<=steps;i++)box(a,[0,-L*i/steps,0],[w,.048,.117],i===steps?paint:STEEL,rx(angle));
  }
  function stencil(g,p,k){
    // Two stamped digits on an enamel plate.
    const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc'];
    const z=.024;
    box(g,p,[.262,.208,.036],edge);
    for(const s of S){
      const d=digits[s<0?k:n+1],a=plus(p,[s*.055,0,z]);
      for(let i=0;i<3;i++)if(d.includes('agd'[i]))box(g,plus(a,[0,.072*(1-i),0]),[.062,.013,.009],soft);
      for(let i=0;i<4;i++)if(d.includes('fbec'[i]))box(g,plus(a,[(i%2?.035:-.035),i<2?.036:-.036,0]),[.012,.054,.009],soft);
    }
  }
  function grip(g,p,w){
    wire(g,[[-w/2,0,0],[-w/2,0,.071],[-w/2+.028,0,.092],[w/2-.028,0,.092],[w/2,0,.071],[w/2,0,0]].map(q=>plus(q,p)),.017,paint);
    for(const s of S)box(g,plus(p,[s*w*.5,0,0]),[.05,.065,.033],TI);
  }
  function leg(g,a,R,T,h,pad){
    const q=axis(g,a),end=[0,.19,T],base=[0,h,R];
    const k=mix(base,end,.62),r=n===3?.112:.084;
    const A=(y,z,x=0)=>[x,y,z];
    box(q,base,[.45,.35,.24],edge);pin(q,base,X,.12,.55,metal);
    bar(q,base,k,r,hull);bar(q,k,end,r*.61,AL);
    for(const f of [.13,.55,.62])bar(q,mix(base,end,f-.025),mix(base,end,f+.025),r*1.16,f>.6?metal:paint);
    for(const s of S){
      const b=A(h*.49,R-.15,s*.49),e=plus(k,[s*.05,0,0]);
      bar(q,b,e,.034,AL);bar(q,b,mix(b,e,.52),.055,n===1?edge:GILT);
      bar(q,A(h,R-.2,s*.43),mix(base,end,.28),.039,TI);
      pin(q,[s*.285,h,R],X,.074,.032,paint);
    }
    const foot=loc(q,A(0,T)),N=[16,8,8,16,10,6][n];
    foot.tag='sole';
    disk(foot,0,.055,pad,TI,N);disk(foot,.055,.035,pad*1.03,paint,N);
    disk(foot,.09,.105,pad,metal,N,.103);pin(foot,[0,.204,0],X,.086,.22,edge);
  }

  function lander(g){
    // The flight deck sits above an insulated lower stage. Cabin geometry varies independently.
    const count=[4,3,4,4,5,6][n],R=[1.29,1.2,1.36,1.43,1.28,1.26][n],N=[8,24,8,32,10,6][n];
    const H=[4.18,4.37,3.97,3.89,4.54,4.09][n];
    const skirt=axis(g,PI/N-PI/2);
    shell(g,[[.155,1.31,TI],[.48,.39,BLACK],[.524,.39,COPPER],[.516,.448,TI],[.228,1.31,TI]],26);
    for(let i=0;i<5;i++)disk(g,.51+i*.073,.022,.502-i*.024,STEEL,24);
    disk(skirt,.83,.164,R*.88,edge,N,R);disk(skirt,.994,.92,R,foil,N);
    disk(skirt,1.87,.128,R*1.02,edge,N);disk(skirt,1.998,.087,R,metal,N);
    around(g,N>16?12:N,(a,i)=>{
      const z=R*cos(PI/N);
      box(a,[0,1.425,z],[.065,.86,.077],metal);
      if(i%2&&n!==1){
        box(a,[0,1.46,z],[.47,.61,.14],edge);
        box(a,[0,1.46,z+.083],[.419,.53,.067],hull);
        vents(a,[0,1.47,z+.127],.323,.311);
      }
      for(const y of [1.052,1.825])box(a,[0,y,z+.024],[.12,.072,.096],TI);
    });
    for(let j=0;j<count;j++)leg(g,(j+.5)*TAU/count,R-.08,[2.72,2.6,2.81,2.93,2.69,2.58][n],1.86,n===3?.358:.316);
    if(n===1){
      ball(g,[0,3.08,0],1.225,hull,36,[1,.989,1]);
      disk(g,2.94,.092,1.238,edge);disk(g,3.023,.043,1.236,paint);
      for(const y of [2.36,3.83])arc(g,[0,y,0],.979,.038,metal,36);
      for(const s of S){
        const q=axis(g,s*.72);
        hatch(q,[0,3.408,1.116],.304,true);
        wire(q,[[0,2.33,.973],[0,2.65,1.19],[0,2.94,1.233]],.025,GILT);
      }
    }else if(n===3){
      shell(g,[[.1,2.03,edge],[1.1,2.03,WHITE],[1.49,2.29,hull],[1.49,2.64,paint],[1.46,2.77,edge],
        [1.43,2.84,GLASS],[1.315,3.379,edge],[1.39,3.388,hull],[1.24,3.58,hull],[.78,H,hull],[.01,H,hull]],40);
      around(g,10,b=>bar(b,[0,2.815,1.44],[0,3.414,1.319],.037,WHITE));
      around(g,4,b=>box(b,[0,2.52,1.489],[.47,.132,.049],edge),PI/4);
    }else if(n===2){
      panel(g,[0,2.95,0],1.187,.914,1.865,.235,hull);
      panel(g,[0,3.226,.916],1.081,.483,.268,.131,edge);
      for(const s of S){
        pane(g,[s*.61,3.328,1.069],.389,.305,.103);
        box(g,[s*1.025,2.893,.96],[.062,1.2,.129],GILT);
        box(g,[s*.696,2.319,.949],[.409,.47,.114],edge);
        vents(g,[s*.696,2.31,1.016],.31,.3);
      }
      box(g,[0,3.883,0],[1.98,.175,1.63],edge);
      for(let i=-2;i<=2;i++)box(g,[i*.38,3.996,0],[.305,.057,1.47],hull);
    }else{
      const core=axis(g,PI/N-PI/2),b=n===4?1.16:1.195,k=n===5?.799:n===4?.685:.898;
      disk(core,2.075,.37,b*.8,edge,N,b);
      disk(core,2.445,.55,b,hull,N);disk(core,2.995,.105,b,paint,N);
      disk(core,3.10,H-3.31,b,hull,N,k);
      disk(core,H-.21,.21,k,metal,N,k*.8);
      const slope=Math.atan((b-k)/(H-3.31));
      for(const s of S){
        const q=axis(g,s*TAU/N);
        pane(q,[0,3.441,(b-.341*Math.tan(slope))*cos(PI/N)+.032],n===5?.476:.339,.313,n===5?.137:.091,rx(-slope));
        box(q,[0,2.78,b*cos(PI/N)],[.527,.368,.097],edge);
        vents(q,[0,2.786,b*cos(PI/N)+.075],.41,.242);
      }
      const brow=loc(g,[0,3.51,(b-.41*Math.tan(slope))*cos(PI/N)+.043],rx(-slope));
      pane(brow,[0,0,0],n===5?.475:.303,.262,.103);
      if(n===5)for(const s of S)bar(g,[s*.622,2.21,.946],[s*.434,3.905,.706],.039,COPPER);
    }
    for(const s of S){
      const q=axis(g,s*PI/2),z=n===3?1.53:1.23;
      const h=n===4?1.63:n===1?1.14:.906;
      const r=n===1?.32:.308;
      box(q,[0,2.621,z-.156],[.607,.555,.427],edge);
      if(n===2||n===5){
        panel(q,[0,2.849,z+.17],.603,.665,.53,.148,n===2?hull:edge);
        for(const j of [-1,0,1])box(q,[j*.324,2.84,z+.441],[.106,1.116,.086],metal);
        box(q,[0,3.13,z+.49],[1.124,.114,.043],paint);
      }else{
        for(const x of [-.328,.328]){
          const b=loc(q,[x,2.04,z+.085]);
          const c=n===1?SILVER:n===4?foil:soft;
          disk(b,0,h,r,c,18);
          for(const y of [0,h])ball(b,[0,y,0],r,c,16,[1,.73,1]);
          for(const y of [.14,h-.14])disk(b,y,.065,r+.013,edge,18);
          wire(b,[[-r*.72,0,r*.718],[-r*.72,h,r*.718],[0,h+.251,0]],.022,metal);
        }
      }
      const b=loc(q,[0,1.99,z+.375]);
      box(b,O,[.42,.285,.248],edge);
      for(const t of S)bar(b,[t*.126,0,.102],[t*.18,0,.316],.048,TI,.095);
      box(b,[0,.169,0],[.208,.071,.113],s<0?WARN:blue);
    }
    const face=n===3?1.51:n===2?1.12:n===1?1.2:1.087;
    panel(g,[0,2.657,face-.168],.443,.543,.408,.125,hull);
    hatch(g,[0,2.64,face+.056],.394);
    box(g,[0,2.104,face+.304],[1.014,.102,.858],edge);
    stairs(g,[0,2.113,face+.714],2.047,.326,.541,true);
    for(const s of S)bar(g,[s*.491,2.108,face+.62],[s*.491,1.586,1.058],.027,metal);
    for(const s of S){
      const a=axis(g,s*.23);
      const z=(R-.03)*cos(PI/N);
      wire(a,[[0,1.85,z+.081],[0,1.986,z+.157],[0,2.016,face+.71]],.021,metal);
      pin(g,[s*.419,2.044,face+.741],Z,.043,.058,blue,10);
      for(const y of [2.28,2.949])pin(g,[s*.316,y,face+.047],Z,.024,.042,metal,6);
      const b=axis(g,s*(n===5?.48:n===4?.302:.385));
      bar(b,[0,1.158,z],[0,1.158,z+.075],.048,TI);
      bar(b,[0,1.158,z+.075],[0,1.766,z+.075],.023,metal);
      bar(b,[0,1.766,z+.075],[0,1.766,z],.048,TI);
    }
    stencil(g,[-.302,1.434,R*cos(PI/N)+.043],1);
    disk(g,H-.112,.172,.586,TI,24);disk(g,H+.06,.093,.482,hull,24);disk(g,H+.153,.029,.412,edge,24);
    dish(g,[-.461,H+.021,-.07],n===1?.517:.414,-.54);
    for(const s of S){
      box(g,[s*.235,H+.204,.225],[.184,.093,.159],metal);
      box(g,[s*.235,H+.202,.309],[.141,.057,.035],BLACK);
    }
    antenna(g,[.419,H+.033,-.138],n===4?.917:.663);
    badge(g,[.312,1.433,R*cos(PI/N)+.015],.138);
  }

  function habitat(g){
    const tall=n===1||n===4,vault=n===2||n===5;
    const R=tall?1.843:1.384,H=tall?3.745:3.207,L=tall?1.76:2.698;
    for(const s of S){
      const x=s*(L-.527);
      box(g,[x,.43,0],[.326,.267,2.39],TI);
      for(const t of S){
        const foot=loc(g,[x,0,t*1.364]);
        disk(foot,0,.079,.296,metal,10);disk(foot,.079,.066,.22,edge,10);
        disk(foot,.145,.41,.094,AL,10);disk(foot,.341,.322,.131,paint,10);
        bar(g,[x,.863,t*.837],[x,.483,t*1.361],.101,TI);
        bar(g,[x,.469,t*1.361],[x-s*.428,1.321,t*1.132],.057,AL);
      }
    }
    if(tall){
      const m=n===1?32:10,b=axis(g,PI/m-PI/2);
      disk(b,.379,.483,R*.713,edge,m,R);
      disk(b,.862,1.8,R,hull,m);
      disk(b,2.662,.113,R+.021,paint,m);
      disk(b,2.775,.611,R,edge,m,R*.97);
      disk(b,3.386,.364,R*.994,soft,m,R*.724);
      if(n===1){
        ball(g,[0,3.59,0],1.5,soft,32,[1,.46,1]);
        for(const y of [1.022,2.341,3.398])arc(g,[0,y,0],R+.014,.044,AL);
      }else{
        disk(b,3.75,.151,1.351,edge,m);
        disk(b,3.901,.218,1.229,hull,m,.944);
      }
      around(g,10,(q,j)=>{
        const z=R*(n===1?1:.951);
        if(j!==0){
          panel(q,[0,1.697,z],.459,.78,.103,.066,j%2?soft:hull);
          if(j%3===0)vents(q,[0,1.882,z+.086],.643,.708);
          else hatch(q,[0,1.795,z+.084],.292,true);
        }
        pane(q,[0,3.062,z-.011],.449,.269,.087);
        const rail=axis(q,PI/10);
        bar(rail,[0,.765,R+.067],[0,3.424,R+.067],.029,metal);
      });
    }else if(vault){
      const v=loc(g,[0,1.806,0],ry(PI/2));
      panel(v,O,1.396,1.384,5.24,n===2?.404:.696,hull);
      for(let i=-2;i<=2;i++){
        const x=i*1.031;
        for(const s of S){
          const q=axis(g,s===1?0:PI);
          if(i!==0){
            panel(q,[x,1.752,1.408],.482,.814,.105,.104,i%2?edge:hull);
            if(Math.abs(i)===1)pane(q,[x,1.963,1.479],.412,.451,.125);
            else{vents(q,[x,1.592,1.492],.668,.729);badge(q,[x,2.248,1.485],.147)}
          }
        }
        box(g,[x,3.212,0],[.87,.11,1.531],n===2?SILVER:CELL);
      }
      for(let i=0;i<=5;i++){
        const x=-2.59+i*1.036,j=n===2?.382:.668;
        for(const s of S)wire(g,[[x,.477,s*(1.409-j)],[x,.457+j,s*1.423],[x,3.214-j,s*1.423],[x,3.211,s*(1.412-j)],[x,3.211,0]],.062,metal);
      }
    }else{
      // Ribbed pressure barrel on two saddles, with end caps and a shaded window belt.
      pin(g,[0,1.811,0],X,R,5.187,n===3?soft:WHITE,36);
      for(const s of S)ball(g,[s*2.567,1.811,0],R,hull,32,[.376,1,1]);
      for(let i=-3;i<=3;i++){
        const x=.843*i;
        pin(g,[x,1.811,0],X,1.417,.061,i%2?metal:edge,32);
        if(i===0)continue;
        const a=x-Math.sign(i)*.421;
        if(n===3){
          for(let j=0;j<4;j++)pin(g,[a+(j-1.5)*.193,1.811,0],X,1.41,.182,WHITE,32,1.393);
        }
        if(Math.abs(i)===1)continue;
        for(const s of S){
          const q=axis(g,s===1?0:PI);
          if(n===0)hatch(q,[a,1.977,1.362],.331,true);
          else pane(q,[a,1.992,1.408],.37,.343,.126);
          box(q,[a,1.276,1.303],[.702,.09,.064],paint);
        }
      }
    }
    if(!tall)for(const s of S){
      const side=axis(g,s===1?0:PI);
      const z=vault?1.475:1.153,y=vault?.909:.957;
      for(const u of S){
        wire(side,[[u*.742,y,z-.178],[u*.835,y,z+.034],[u*2.394,y,z+.034],[u*2.463,y,z-.164]],.032,metal);
        for(const x of [1.124,1.899,2.286])bar(side,[u*x,y,z+.051],[u*x,y,z-.153],.036,TI);
      }
      const q=loc(g,[s*(vault?2.639:3.052),1.81,0],ry(s*PI/2));
      hatch(q,O,.724,n===3);badge(q,[0,.91,-.006],.153);
      for(const t of S)bar(q,[t*.82,-.56,vault?.092:-.182],[t*.82,.557,vault?.092:-.182],.037,paint);
    }
    const air=loc(g,[0,1.606,R]);
    panel(air,[0,0,.091],.797,1.012,1.46,.225,edge);
    panel(air,[0,.014,.54],.734,.967,.64,.185,hull);
    panel(air,[0,0,.866],.568,.842,.098,.155,metal);
    panel(air,[0,0,.934],.507,.783,.073,.131,edge);
    panel(air,[0,0,.982],.457,.726,.065,.126,soft);
    hatch(air,[0,.301,1.036],.23,true);
    vents(air,[0,-.444,1.031],.488,.26);
    stencil(air,[.281,-.146,1.038],2);
    grip(air,[-.219,-.179,1.028],.233);
    for(const s of S){
      const a=loc(air,[s*.805,.056,.356],ry(PI*s*.5));
      panel(a,O,.385,.655,.069,.094,hull);
      vents(a,[0,-.239,.046],.533,.446);badge(a,[0,.286,.046],.169);
      for(const x of [-.308,.308])bar(a,[x,-.586,.076],[x,.571,.076],.022,metal);
    }
    box(air,[0,.874,.915],[.693,.078,.086],blue);
    for(const s of S){
      bar(air,[s*.612,-.584,.977],[s*.612,.588,.977],.029,paint);
      for(const y of [-.56,.56])bar(air,[s*.612,y,.853],[s*.612,y,.976],.035,TI);
    }
    box(air,[0,-.904,1.109],[1.472,.128,.83],TI);
    stairs(g,[0,.709,R+1.468],.834,.735,1.23,false);
    for(const s of S){
      wire(air,[[s*.686,-.922,.939],[s*.686,-.233,.939],[s*.686,-.233,1.509],[s*.686,-.91,2.113],[s*.686,-1.512,2.113]],.029,paint);
      const base=[s*(L-.058),H-.362,-.26],end=[s*(L+.568),H+.054,-.26];
      bar(g,base,end,.082,TI);bar(g,[s*(L-.65),H-.11,-.26],end,.059,metal);
      // The inner array stays overhead when this port has a passage attached.
      const linked=(kind===4||kind===7)&&s===1;
      solar(g,end,n===1?1.32:1.55,1.327,s,!linked);
    }
    const roof=tall?(n===1?4.243:4.109):3.189;
    dish(g,[-.35,roof,-.135],.482,.773);
    antenna(g,[.381,roof,-.097],.762);
    for(const x of [-1,1])box(g,[x*.757,roof-.021,.084],[.227,.181,.693],TI);
  }
  function wheel(parent,p,side,route){
    const w=route?.correction?node(parent,t=>at(plus(p,route.correction(t,p[2])))):loc(parent,p);
    // The wheel spins about the axle, independently of the suspension.
    const b=node(w,t=>rx(route?route.roll(t,p[2]):(t-1)*travel/reference.wheel));b.tag='wheel';
    const u=loc(b,O,rz(-PI/2));
    shell(u,[[.254,-.091,TI],[.312,-.112,rubber],[.367,-.112,STEEL],[.396,-.085,rubber],
      [.396,.085,STEEL],[.367,.112,rubber],[.312,.112,TI],[.254,.091,TI]],32);
    for(let i=0;i<28;i++){
      const a=i*TAU/28;
      for(const s of S){
        const R=chain(rx(a),ry(s*.295));
        box(b,[s*.05,.402*cos(a),.402*sin(a)],[.125,.016,.046],i%2?STEEL:AL,R);
      }
    }
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      bar(b,[side*.101,.094*cos(a),.094*sin(a)],[side*.041,.274*cos(a+.166),.274*sin(a+.166)],.026,metal);
    }
    pin(b,O,X,.129,.235,edge);pin(b,[side*.127,0,0],X,.102,.063,paint);
    pin(b,[side*.161,0,0],X,.058,.022,AL,8);
    pin(w,[-side*.173,0,0],X,.095,.153,TI);
  }
  function rover(origin,route){
    const g=node(origin,route?route.pose:t=>at([0,0,(t-1)*travel]));
    g.tag='deck';
    const enclosed=n===3||n===5,robot=n===1||n===2;
    const axles=n===0||n===3?[-1.063,1.063]:[-1.089,0,1.089];
    panel(g,[0,.703,0],.95,.15,reference.deck,.087,edge);
    box(g,[0,.851,0],[1.912,.109,3.03],metal);
    for(const s of S){
      box(g,[s*.91,.73,0],[.142,.102,2.765],paint);
      for(const z of axles){
        for(const t of S){
          const b=[s*.793,.712,z+t*.294],a=[s*1.092,.41,z];
          if(route?.correction)liftLine(g,()=>b,u=>plus(a,route.correction(u,z)),.049,metal);
          else bar(g,b,a,.049,metal);
        }
        if(route?.correction)liftLine(g,()=>[s*.935,.786,z-.22],t=>plus([s*1.06,.423,z],route.correction(t,z)),.066,edge);
        else bar(g,[s*.935,.786,z-.22],[s*1.06,.423,z],.066,edge);
        wheel(g,[s*1.135,.41,z],s,route);
        const f=loc(g,[s*1.135,.41,z],rz(-PI/2));
        shell(f,[[.481,-.166,hull],[.481,.166,edge],[.447,.166,TI],[.447,-.166,edge]],12,-PI/2-.95,-PI/2+.95);
        for(const edgeY of [-.153,.153]){
          shell(f,[[.487,edgeY-.013,paint],[.487,edgeY+.013,paint],[.447,edgeY+.013,TI],[.447,edgeY-.013,TI]],12,-PI/2-.96,-PI/2+.96);
        }
        bar(g,[s*.91,.693,z],[s*1.131,.875,z],.036,TI);
      }
    }
    if(enclosed){
      panel(g,[0,1.496,.431],.941,.637,1.825,n===3?.228:.311,hull);
      const face=loc(g,[0,1.615,1.395],rx(-.171));
      pane(face,O,.857,.416,n===3?.173:.081);
      box(face,[0,0,.087],[.057,.783,.046],edge);
      for(const s of S){
        const q=loc(g,[s*.955,1.535,.421],ry(s*PI/2));
        pane(q,[0,.083,0],.71,.312,.103);box(q,[0,-.359,0],[1.56,.102,.093],paint);
        stencil(q,[-.564,-.361,.072],3);
        grip(q,[.327,-.261,.051],.29);
        box(q,[.451,-.19,.086],[.256,.045,.043],AL);
      }
      box(g,[0,2.168,.403],[1.514,.071,1.463],edge);
      box(g,[0,2.214,.403],[1.426,.028,1.383],CELL);
    }else if(robot){
      panel(g,[0,1.112,.056],.806,.278,2.606,.129,hull);
      for(const s of S){
        const b=loc(g,[s*.826,1.115,.356],ry(s*PI/2));
        vents(b,O,1.167,.322);badge(b,[.858,0,0],.127);
        solar(g,[s*.495,1.424,-.079],.733,1.83,s);
      }
      box(g,[0,1.305,.074],[.859,.257,2.249],foil);
      vents(g,[-.339,1.147,1.384],.579,.242);
      stencil(g,[.111,1.125,1.387],3);
      const elbow=loc(g,[.486,1.188,1.354]);
      const forearm=node(elbow,t=>ry(-.94+.797*t));
      pin(forearm,O,Z,.123,.161,TI);
      bar(forearm,O,[0,-.181,.618],.075,metal);
      bar(forearm,[0,-.181,.618],[0,-.694,.835],.055,paint);
      wire(forearm,[[0,.034,.061],[.071,-.086,.538],[.082,-.214,.681],[.036,-.609,.848]],.022,BLACK);
      pin(forearm,[0,-.181,.618],X,.115,.24,edge);
      for(const s of S)pin(forearm,[s*.132,-.181,.618],X,.075,.036,metal);pin(forearm,[0,-.716,.859],Y,.103,.181,TI);
    }else{
      for(const s of S){
        const b=loc(g,[s*.447,.952,.127]);
        panel(b,[0,.107,0],.367,.104,.71,.071,edge);
        panel(b,[0,.524,-.313],.355,.485,.127,.121,hull,rx(-.115));
        panel(b,[0,.499,-.234],.31,.357,.071,.092,BLANKET,rx(-.115));
        panel(b,[0,.904,-.351],.241,.157,.188,.074,edge);
        wire(b,[[s*.372,.01,.229],[s*.372,.391,.229],[s*.372,.391,-.301]],.025,paint);
        bar(b,[0,0,.646],[0,.504,.509],.038,AL);pin(b,[0,.515,.503],X,.041,.303,edge);
      }
      for(const s of S)wire(g,[[s*.85,.831,-.563],[s*.85,1.947,-.639],[s*.609,2.139,-.639],[0,2.139,-.639]],.038,AL);
      box(g,[0,1.119,1.124],[1.704,.482,.473],hull);
      vents(g,[-.029,1.133,1.376],.625,.228);
      stencil(g,[.574,1.111,1.385],3);badge(g,[-.597,1.119,1.378],.147);
      for(const s of S){
        const c=loc(g,[s*.857,1.123,1.124],ry(s*PI/2));
        vents(c,O,.324,.198);grip(c,[0,.17,0],.245);
        const loop=loc(g,[s*.941,.637,0],ry(s*PI/2));
        wire(loop,[[-.432,.103,0],[-.432,-.211,.31],[.432,-.211,.31],[.432,.103,0]],.024,TI);
        box(loop,[0,-.208,.283],[.861,.047,.173],AL);
      }
      box(g,[0,1.376,1.123],[1.488,.04,.372],edge,rx(-.19));
    }
    for(const s of S){
      box(g,[s*.446,1.083,-1.061],[.79,.364,.704],s<0?foil:hull);
      for(const z of [-1.282,-.851])box(g,[s*.446,1.282,z],[.806,.047,.063],edge);
      const bay=loc(g,[s*.856,1.081,-1.071],ry(s*PI/2));
      panel(bay,O,.297,.143,.043,.043,edge);
      grip(bay,O,.317);
      for(const z of [-1.276,-.86])box(bay,[z+1.067,0,.033],[.049,.211,.029],metal);
      box(g,[s*.708,.817,1.531],[.373,.199,.123],edge);
      for(const x of [-.078,.078])pin(g,[s*.708+x,.81,1.614],Z,.06,.056,blue,12);
    }
    badge(g,[0,.723,1.523],.119);
    wire(g,[[-.842,.66,1.489],[-.842,.584,1.69],[.842,.584,1.69],[.842,.66,1.489]],.046,metal);
    const mast=loc(g,robot?[0,1.4,.872]:[-.552,1.245,-1.021]);
    disk(mast,0,.111,.113,edge,12);pin(mast,[0,.117,0],X,.068,.239,metal,12);
    const head=node(mast,t=>rx(-.9*(1-t)));
    disk(head,0,1.129,.047,metal,10);disk(head,.917,.27,.085,paint,12);
    panel(head,[0,1.232,0],.337,.135,.245,.061,soft);
    for(const s of S)hatch(head,[s*.171,1.229,.127],.104,true);
    dish(g,[.518,1.308,-1.127],.342,.72);
    antenna(g,[-.867,.895,-1.392],1.57);
  }

  function crew(p,yaw){
    const suit=SUIT_ART.studio.suitModel({id:n===1||n===4?4:3,pose:0,raised:false,lights:true,compact:true});
    const m=loc(root,p,ry(yaw)),finish=[0,1,5,0,4,4,0,2,1,5,4,0];
    let low=Infinity;
    for(const g of suit.nodes){
      g.world=g.parent?chain(g.parent.world,g.local):g.local;
      for(let i=0;i<g.data.length;i+=12){
        const d=g.data,v=point(g.world,d.slice(i,i+3));
        low=Math.min(low,v[1]);
        vertex(m,v,vector(g.world,d.slice(i+3,i+6)),[...d.slice(i+6,i+9),finish[d[i+9]]||0]);
      }
    }
    m.tag='person';
    for(let i=1;i<m.data.length;i+=12)m.data[i]-=low;
  }
  function terrain(g,r){
    // Keep a level bearing surface. Craters and boulders start outside the work area.
    const rock=rgb('656974',8),dust=rgb('797a84',8);
    let seed=763;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    disk(g,-.168,.166,r,dust,112);
    disk(g,-.228,.056,r*.998,TI,112);
    disk(g,-.311,.082,r*.984,BLACK,112);
    const pits=[];
    for(let i=0;i<12;i++){
      const a=(i+rnd()*.6)*TAU/12,x=r*.89*sin(a),z=r*.89*cos(a),R=r*(.015+rnd()*.061);
      if(kind===5&&Math.abs(x)<3.6||!camp&&x<-.72&&z>1.17||kind===3&&z<-1.39)continue;
      pits.push([x,z,R]);
      const b=loc(g,[x,0,z]);
      shell(b,[[R*.46,.003,dust],[R*.71,R*.125,rock],[R*.819,R*.148,dust],[R*1.26,-.004,dust]],23);
    }
    for(let i=0;i<230;i++){
      const a=rnd()*TAU,d=r*(.745+rnd()*.224),x=d*sin(a),z=d*cos(a);
      if(kind===5&&Math.abs(x)<3.6||!camp&&x<-.99&&z>1.42||kind===3&&z<-1.39)continue;
      if(pits.some(([u,v,w])=>Math.hypot(u-x,v-z)<w))continue;
      const w=.013+.017*r*rnd()**5;
      const b=loc(g,[x,0,z],chain(ry(rnd()*TAU),rz(rnd()*.49)));
      disk(b,-w*.39,w*1.028,w,rock,5,w*.69);
      disk(b,w*.638,w*.257,w*.689,dust,5,w*.237);
    }
  }
  // Stop short of the forward stairs even with the longer airlock on the round habitats.
  const travel=camp?1.85:1.41;
  if(kind>=4)return operations();
  if(camp||kind===1)lander(camp?loc(root,[-4.11,0,-.87],ry(.382)):root);
  if(camp||kind===2)habitat(camp?loc(root,[3.42,0,-2.31],ry(-.15)):root);
  if(camp||kind===3)rover(camp?loc(root,[1.648,0,4.406],ry(-.947)):root);
  if(person)crew(camp?[-1.53,0,2.682]:[kind===3?-1.676:-1.32,0,[0,3.035,3.652,1.925][kind]],camp?-.76:1.214);
  if(surface)terrain(root,[9.197,4.134,5.723,3.877][kind]);
  return {nodes,travel};
}
