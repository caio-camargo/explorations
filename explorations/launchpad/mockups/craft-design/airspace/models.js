  const n=school,A=kind===2,B=kind===1,S=kind===0;
  const [paint,accent,ink]=reference.colors[n].map(h=>rgb(h));
  const carbon=rgb('252932',8),enamel=rgb('dbe0df'),stripe=n===5?ink:accent;
  const seam=rgb('465363'),glass=rgb('102d4b',4),sides=[-1,1];
  const root=node(null),body=node(root);
  const label=(g,key)=>{g.tag=key;return g};
  const step=(v,a,b)=>smooth((v-a)/(b-a));
  const signed=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
  const offset=(g,x,y,z,m=frame())=>node(g,chain(at([x,y,z]),m));
  const rt=(a,b,t)=>a+(b-a)*t;
  // Cross sections run nose to tail. Their half-width, height and centre vary independently.
  function section(rows,z){
    let i=0;
    while(i<rows.length-2&&z<rows[i+1][0])i++;
    const a=rows[i],b=rows[i+1];
    return mix(a,b,clamp((z-a[0])/(b[0]-a[0])));
  }
  function loft(g,rows,p,coat,N=48){
    const pos=(r,i)=>[r[1]*signed(sin(i*TAU/N),p),r[3]+r[2]*signed(cos(i*TAU/N),p),r[0]];
    const normal=(j,i)=>unit(cross(minus(pos(rows[j],i+1),pos(rows[j],i-1)),
      minus(pos(rows[Math.min(j+1,rows.length-1)],i),pos(rows[Math.max(0,j-1)],i))));
    const rings=rows.map((r,j)=>Array.from({length:N+1},(_,i)=>[pos(r,i),normal(j,i)]));
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){
      const v=[rings[j][i],rings[j][i+1],rings[j+1][i+1],rings[j+1][i]];
      const c=typeof coat==='function'?coat(j,cos((i+.5)*TAU/N),i,N):coat;
      quad(g,...v.map(q=>q[0]),c,v.map(q=>q[1]),[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]);
    }
    for(const j of [0,rows.length-1])for(let i=0;i<N;i++)
      for(const pt of [[0,rows[j][3],rows[j][0]],rings[j][i][0],rings[j][i+1][0]])
        vertex(g,pt,j?times(Z,-1):Z,j?INSET:carbon);
  }
  const w=(S?[1.19,1.34,1.56,1.09,1.35,.96]:B?[1.84,1.98,2.15,2.48,1.63,1.96]:[.55,.87,1.04,.83,.72,.52])[n];
  const h=(S?[1.1,1.21,1.23,.96,1.21,.87]:B?[.88,1.06,1.07,.7,1.1,.78]:[.61,.89,1.05,1.02,.81,.55])[n];
  const L=(S?[6.8,6.45,6.18,6.9,5.93,7.25]:B?[4.78,4.31,4.1,5.09,3.91,5.19]:[5.74,5.71,5.7,5.99,4.55,6.15])[n];
  const exponent=[.84,.97,.59,.78,.74,.72][n];
  const cabin=A&&n>0&&n<5;
  const nose=A&&n===4;
  const profile=S?[
    [1,.042,.05,-.23],[.983,.21,.19,-.21],[.94,.39,.36,-.173],[.895,.5,.46,-.135],
    [.745,.74,.68,-.078],[.56,.949,.92,0],[.38,1,1,0],[.29,1,1,0],
    [-.39,1,1,0],[-.56,1,.993,0],[-.69,1.02,.98,.015],[-.852,.963,.934,.034],[-.886,.93,.903,.038]
  ]:B?[
    [1,.04,.062,-.25],[.979,.16,.21,-.231],[.92,.294,.408,-.19],[.85,.36,.51,-.15],
    [.62,.494,.72,-.08],[.34,.63,.91,-.015],[.12,.718,1,0],[-.3,.876,.986,.003],
    [-.62,.97,.895,.015],[-.78,1,.8,.04],[-.904,.984,.706,.086],[-.942,.95,.665,.1]
  ]:[
    [1,nose?.63:.055,nose?.64:.065,-.13],[.971,nose?.73:.35,nose?.702:.341,-.116],
    [.89,nose?.78:.602,nose?.744:.56,-.076],[.78,.819,.773,-.04],[.615,.97,.958,0],[.49,1,1,0],
    [.36,1,1,0],[-.18,1,1,0],[-.34,.937,.934,.04],[-.48,.78,.76,.18],
    [-.71,.483,.466,.37],[-.93,.26,.255,.52],[-1.035,.069,.079,.58]
  ];
  const rows=profile.map(([z,x,y,b])=>[z*L,x*w,y*h,b*h]);
  loft(body,rows,exponent,(j,u)=>{
    if(!A&&j<3)return carbon;
    if(A&&j<2)return nose?stripe:ink;
    if(!A&&u<-.41)return carbon;
    if(u<-.26)return ink;
    if(u<-.13)return accent;
    if(A&&u<.001)return ink;
    if(!A&&j===rows.length-2)return TI;
    if(S&&j===9&&u>.14)return ink;
    return paint;
  });
  function skin(z,a,r=.01){
    const [,x,y,b]=section(rows,z);
    return [(x+r)*signed(sin(a),exponent),b+(y+r)*signed(cos(a),exponent),z];
  }
  function patch(g,z0,z1,a0,a1,c,r=.017){
    const zs=[z0,...rows.map(k=>k[0]).filter(z=>z<z0&&z>z1),z1];
    const count=Math.ceil(Math.abs(a1-a0)*13);
    for(let i=0;i<count;i++)for(let j=1;j<zs.length;j++){
      const a=rt(a0,a1,i/count),b=rt(a0,a1,(i+1)/count);
      quad(g,skin(zs[j-1],a,r),skin(zs[j-1],b,r),skin(zs[j],b,r),skin(zs[j],a,r),c);
    }
  }
  // Canopy with angled panes, dark sill, central windscreen bow and aft fairing.
  const zc=L*(S?.573:B?.395:.535),cw=w*(B?.366:cabin?.913:.788),ch=h*(cabin?.54:.632);
  const capRows=[[1,.095,.146],[.69,.766,.846],[.623,.814,.873],[.19,.96,1],[.134,.981,1],
    [-.31,1,.928],[-.379,.98,.912],[-.708,.914,.775],[-1.24,.55,.43],[-1.44,.16,.173]];
  if(n===1||n===4)capRows[0]=[1.06,.204,.304];
  if(n===2)capRows[0]=[.93,.426,.41];
  if(n===5)capRows[0]=[1.187,.108,.135];
  const canopy=capRows.map(([k,x,y])=>{
    const z=zc+k*L*(B?.245:.201),[,a,b,c]=section(rows,z);
    return [z,Math.min(a*.94,x*cw),y*ch,c+b*(k>.82?.838:k>.4?.722:k<-.77?.88:.719)];
  });
  loft(body,canopy,n===1||n===5?.9:.68,(j,u,i,N)=>{
    if(j>=7)return paint;
    if(u<-.08)return ink;
    if(u<.072)return stripe;
    if(j===1||j===3||j===5||i===0||i===N-1)return INSET;
    return glass;
  },40);
  for(const s of sides){
    // Recessed cabin windows and the split upper bay have independent trim.
    if(cabin||S&&n===1)for(let i=0;i<(n===2?6:4);i++){
      const z=L*(.24-i*(n===2?.103:.124));
      patch(body,z+.196,z-.196,1.042*s,1.496*s,ink);
      patch(body,z+.157,z-.157,1.092*s,1.438*s,glass,.028);
    }
    if(S){
      patch(body,.27*L,-.538*L,.008*s,.907*s,n===2?ink:seam);
      patch(body,.265*L,-.53*L,.024*s,.877*s,n===5?ink:paint,.03);
      for(let i=0;i<7;i++){
        const z=L*(.239-i*.12);
        patch(body,z+.062,z-.062,.806*s,.952*s,TI,.041);
        patch(body,z+.038,z-.038,.834*s,.91*s,AL,.055);
        patch(body,z,z-.014,.043*s,.765*s,seam,.041);
      }
    }
    if(A){
      patch(body,-.131*L,-.157*L,.02*s,1.716*s,accent);
      patch(body,-.18*L,-.192*L,.02*s,1.716*s,ink);
      if(cabin){
        patch(body,-.211*L,-.362*L,.77*s,1.795*s,ink);
        patch(body,-.217*L,-.356*L,.812*s,1.758*s,paint,.028);
        patch(body,-.244*L,-.328*L,.971*s,1.323*s,glass,.042);
        patch(body,-.23*L,-.274*L,1.466*s,1.518*s,AL,.042);
      }
    }
    if(B){
      // Twin banks of recessed heat exchangers follow the return vehicle's shoulders.
      patch(body,-.137*L,-.736*L,.227*s,.853*s,ink);
      patch(body,-.149*L,-.724*L,.253*s,.821*s,TI,.032);
      for(let j=0;j<11;j++){
        const z=L*(-.175-j*.049);
        patch(body,z,z-L*.029,.28*s,.794*s,INSET,.044);
      }
      patch(body,.067*L,-.831*L,1.267*s,1.518*s,ink);
      patch(body,.067*L,-.823*L,1.316*s,1.427*s,accent,.031);
      patch(body,-.775*L,-.811*L,.062*s,1.541*s,stripe,.033);
    }
    if(!A){
      patch(body,.32*L,.292*L,.35*s,1.644*s,accent);
      if(n!==1&&S)for(let j=0;j<5;j++){
        const z=L*(.165-j*.037);
        patch(body,z,z-.087,1.05*s,1.32*s,INSET);
      }
      for(let j=0;j<3;j++){
        const z=L*(.801-j*.026);
        patch(body,z,z-.058,1.27*s,1.476*s,TI);
      }
    }
  }

  // Each foil station specifies span, rise, leading edge, trailing edge and half thickness.
  const plans=[
    [[.64,-.31,2.56,-5.62,.36],[1.73,-.39,.87,-5.52,.284],[2.84,-.32,-1.56,-5.49,.222],[5.29,-.18,-3.43,-5.24,.123],[5.59,-.12,-3.82,-5.11,.079]],
    [[.68,-.38,2.15,-5.16,.386],[2.26,-.44,-.21,-5.21,.283],[4.28,-.29,-2.45,-5.18,.19],[5.61,-.13,-3.96,-4.94,.104],[5.84,-.08,-4.38,-4.76,.055]],
    [[1,-.26,1.49,-5.19,.39],[2,-.29,.52,-5.16,.327],[2.69,-.21,-1.07,-5.14,.285],[5.06,.14,-2.98,-5,.129]],
    [[.63,-.27,2.04,-5.75,.299],[2.62,-.33,-1.12,-5.21,.22],[4.41,-.47,-2.73,-4.93,.161],[5.83,.006,-3.82,-5.09,.075]],
    [[.83,-.29,1.17,-4.71,.385],[1.79,-.27,.23,-4.65,.286],[4.05,.17,-2.49,-4.87,.192],[4.73,.31,-3.37,-4.82,.119]],
    [[.51,-.16,3.58,-6.31,.27],[1.641,-.203,.14,-5.92,.206],[3.69,-.1,-2.78,-5.61,.129],[5.36,.25,-4.96,-5.8,.056]]
  ];
  const airPlans=[
    [[.24,.09,1.21,-1.022,.14],[4.4,.33,.896,-.875,.103],[8.8,.824,.36,-.742,.06],[10.1,1.15,-.3,-.72,.028]],
    [[.4,.372,1.54,-1.406,.221],[3.58,.426,1.1,-1.322,.18],[7.341,.8,-.163,-1.314,.094],[7.58,.866,-.639,-1.247,.06]],
    [[.44,.886,1.68,-1.6,.29],[3.41,.941,1.54,-1.54,.224],[7.141,1.256,.487,-1.381,.129]],
    [[.32,.43,1.43,-1.36,.25],[2.414,1.084,1.14,-1.29,.212],[4.6,.67,.625,-1.169,.151],[7.74,.907,-.42,-1.3,.072]],
    [[.24,.642,1.06,-1.253,.165],[3.45,.729,1.02,-1.196,.132],[5.927,.968,.56,-.846,.084],[6.135,1.015,.263,-.613,.043]],
    [[.24,.169,1.153,-1.265,.141],[5.85,.204,1.124,-1.256,.112],[9.61,.695,.49,-1.088,.073],[10.22,.941,-.174,-.984,.041]]
  ];
  const reach=[.92,.75,.51,1.38,.58,.94][n];
  const plan=A?airPlans[n]:S?plans[n]:[
    [w*.645,-.207,.413*L,-.921*L,.305],[w,-.144,-.247*L,-.963*L,.22],
    [w+reach,.084,-.633*L,-.984*L,.083]];
  const tip=plan.at(-1);
  const foilPoint=([x,y,front,back,d],u,v)=>[x,y+d*v,rt(front,back,u)];
  function foil(g,s,sections,type){
    const main=type==='wing',fin=type==='fin',solar=main&&A&&n===5;
    const line=[[0,0],[.039,.52],[.099,.744],[.284,1],[.542,.816],[.737,.503],
      [.75,.48],[.926,.174],[1,.06],[1,-.06],[.75,-.34],[.325,-.618],[.099,-.474],[.039,-.33],[0,0]];
    const P=(p,u,v)=>{const [x,y,z]=foilPoint(p,u,v);return [s*x,y,z]};
    const end=sections.length-1;
    for(let k=0;k<end;k++){
      const a=sections[k],b=sections[k+1];
      const cuts=k===end-1?[0,.057,.54,.574,.76,.793,.948,1]:[0,.041,.983,1];
      for(let j=1;j<cuts.length;j++){
        const lo=mix(a,b,cuts[j-1]),hi=mix(a,b,cuts[j]);
        for(let i=0;i<line.length-1;i++){
          const l=line[i],r=line[i+1];
          let c=paint;
          if(i>=9&&!A&&!fin)c=carbon;
          if(fin&&(i===10||i===6))c=ink;
          if(i===0||i===13)c=A?ink:carbon;
          if(i===5||i===8)c=INSET;
          if(i===6||i===7)c=n===2||n===5?ink:enamel;
          if(i===1&&!A)c=ink;
          if(main&&k===end-2&&j===3&&i<8)c=accent;
          if(main&&k===end-1&&j===4&&i<8)c=stripe;
          if(fin&&i===2)c=ink;
          if(fin&&n===5&&i===3)c=ink;
          if(solar&&i>=2&&i<=4)c=CELL;
          if(k===end-1&&i!==5&&i!==8){
            if(j===3||j===7)c=ink;
            if(j===5||j===6&&fin)c=accent;
          }
          quad(g,P(lo,...l),P(hi,...l),P(hi,...r),P(lo,...r),c);
        }
      }
      if(main){
        for(let j=1;j<=Math.floor((b[0]-a[0])*1.4);j++){
          const p=mix(a,b,j/((b[0]-a[0])*1.4+.27));
          wire(g,line.slice(2,8).map(([u,v])=>plus(P(p,u,v),[0,.002,0])),.006,seam);
        }
        // Flap fairings and inset navigation lights.
        const p=mix(a,b,.78),q=P(p,.739,-.36);
        ball(g,q,.066,ink,10,[.72,.85,3.2]);
      }
    }
    if(fin){
      // The fin flash sits on the skin, with a different number of bars for each series.
      const F=(u,v,sign,lift)=>{
        const p=mix(sections[0],sections[1],u);
        const rise=sign>0?rt(1,.816,(v-.284)/.258):-rt(.618,.34,(v-.325)/.425);
        return plus(P(p,v,rise),[0,sign*lift,0]);
      };
      for(const d of sides){
        const flash=(u0,u1,v0,v1,c,r=.009)=>quad(g,F(u0,v0,d,r),F(u1,v0,d,r),F(u1,v1,d,r),F(u0,v1,d,r),c);
        flash(.525,.947,.332,.546,ink);
        flash(.588,.892,.352,.512,accent,.018);
        for(let j=0;j<=kind;j++)flash(.484-j*.059,.517-j*.059,.336,.533,n===0?accent:WHITE);
      }
    }
    const cap=sections[end];
    for(let i=1;i<line.length;i++)for(const pt of [P(cap,.42,0),P(cap,...line[i-1]),P(cap,...line[i])])
      vertex(g,pt,times(X,s),ink);
    if(main){
      ball(g,P(cap,.124,.12),.066,s<0?rgb('ff3b26',6):LAMP,12,[.81,.99,1.52]);
      // A painted roundel sits on the broad upper surface of the inner panel.
      if(!solar&&!B){
        const j=A&&[1,2,3].includes(n)?1:A||n===3?0:1;
        const a=sections[j],b=sections[j+1],p=mix(a,b,.61);
        const center=P(p,.408,.948);
        const U=unit(minus(P(b,.408,.948),P(a,.408,.948)));
        const V=unit(minus(P(p,.542,.816),P(p,.284,1)));
        const N=times(unit(cross(U,V)),s);
        const R=Math.min(.318,(p[2]-p[3])*.11,(b[0]-a[0])*.246);
        const C=d=>plus(center,times(N,d));
        for(const [r,d,c] of [[1,.008,ink],[.75,.014,WHITE],[.48,.021,accent]])
          rod(g,C(d),C(d+.006),R*r,c,32);
      }
    }
  }
  const tailY=A?h*.49:S?.41:.137;
  const tailZ=A?-.884*L:S?-.762*L:-.754*L;
  function fin(x,y,z,height,chord,lean,s,sweep=.56){
    const g=offset(root,x,y,z,rz(PI*.5-s*lean));
    foil(g,1,[[0,0,chord*.69,-chord*.39,.132],[height*.65,0,chord*(.52-sweep*.65),-chord*(.34+sweep*.34),.084],
      [height,0,chord*(.43-sweep),-chord*(.217+sweep*.74),.049]],'fin');
  }
  for(const s of sides){
    foil(root,s,plan,'wing');
    if(B||S&&n===3)fin(s*(tip[0]-.085),tip[1]-.064,tip[2]*.33+tip[3]*.67,
      S?1.685:[1.06,1.469,1.976,.932,1.864,1.26][n],S?1.496:L*.382,[.21,.32,.058,.712,.188,.714][n],s,.417);
    if(S&&[1,2,5].includes(n))fin(s*w*.952,-.155,tailZ,[0,2.34,2.731,0,0,2.211][n],L*.472,[0,.348,.059,0,0,.574][n],s);
    if(A&&n===5)fin(s*.071,tailY-.048,tailZ,1.39,1.701,.662,s);
  }
  const high=S&&n===4||A&&[0,1,2].includes(n);
  const height=A?[1.51,1.9,2.392,1.986,1.51,1.39][n]:S?3.055:1.676;
  if(S&&(n===0||n===4)||B&&n===0||A&&n!==5)fin(0,tailY,tailZ,height,A?L*.331:S?L*.562:1.976,0,1,A?.457:.584);
  if(high||A&&n!==5){
    const span=A?[2.078,2.79,3.01,2.535,1.894][n]:2.239;
    const g=offset(root,0,tailY+(high?height-.065:.023),tailZ-(high?.409:.02));
    for(const s of sides)foil(g,s,[[0,0,.592,-.94,.111],[span,.098,-.119,-1.201,.06]],'tail');
  }

  // Annular collars keep the rear cavities open from every viewing angle.
  function outlet(x,y,z,r){
    const g=offset(root,x,y,z,rx(-PI*.5));
    shell(g,[[r*.97,-.161,TI],[r,.074,STEEL],[r*.795,r*.56,INSET],[r*.873,r*1.18,AL],
      [r*.83,r*1.18,BLACK],[r*.638,.103,VOID],[.001,.068,VOID]],36);
    band(g,r*.81,r*.873,r*1.018,r*.079,TI,TI,36);
  }
  if(S){
    for(const s of sides)outlet(s*w*.424,-h*.165,-.88*L,Math.min(w,h)*.408);
    outlet(0,h*.435,-.88*L,h*.274);
  }
  if(B)for(const s of sides){
    outlet(s*w*.433,.157,-.94*L,h*.325);
    box(root,[s*w*.412,-h*.478,-.981*L],[w*.804,.103,.535],carbon,rx(-.077));
  }
  if(A&&n===4)for(const s of sides)for(const z of [.66,-.83])
    rod(root,[s*.431,-.566,z],[s*3.73,.761,z*.742],.042,ink);
  if(A&&n!==0)for(const s of nose?[0]:sides){
    const x=[0,2.52,2.735,2.435,0,3.981][n];
    const r=nose?.523:n===5?.224:.46;
    const z=nose?L+.081:n===5?1.821:2.285;
    const g=offset(root,x*s,[0,.34,.804,1,-.106,.103][n],z);
    if(!nose){
      loft(g,[[0,.802],[ -.18,.94],[-.391,1],[-.721,1],[-1.47,.917],[-2.876,.741],[-3.83,.097]]
        .map(([q,f])=>[q*(n===5?.787:1),r*f,r*f,0]),.948,j=>[TI,ink,accent,paint,paint,ink][j],28);
    }
    rod(g,[0,0,-.1],[0,0,.029],r*.793,VOID,28);
    rod(g,[0,0,.037],[0,0,.478],r*.44,accent,28,true,.038);
    const rotor=label(node(g,(t,phase=0)=>rz(phase)),'propeller');
    for(let i=0;i<(n===5?2:3);i++){
      const blade=offset(rotor,0,0,.148,rz(.576+i*TAU/(n===5?2:3)));
      const l=n===5?1.036:nose?1.385:1.515;
      ball(blade,[0,l*.54,0],.113,BLACK,16,[1,l*4.41,.29]);
      box(blade,[0,l*.938,0],[.122,.084,.068],WARN);
    }
  }
  const floor=-h-(A?.968:B?.843:1.202);
  const drop=t=>step(t,.147,.851);
  const doors=t=>step(t,0,.147)-step(t,.851,1)*.274;
  // Pivot each leg into the fuselage longitudinally. The nose gear folds aft.
  for(const s of [0,-1,1]){
    const x=s*w*(B?.434:A?.513:.59),z=L*(s?(A?-.226:-.327):.548),y=-h*(s?.158:.268);
    const fold=s?-1:1;
    const R=(s?.255:.198)*(A?.904:1);
    const length=y-floor-R;
    const leg=label(node(root,t=>chain(at([x,y,z]),rx(fold*(1-drop(t))*PI*.5))),'leg');
    rod(leg,O,[0,-length,0],.073,AL,12);
    rod(leg,[0,-.064,0],[0,-length*.63,0],.108,TI,12);
    rod(leg,[0,-length*.494,0],[0,-length*.589,0],.114,accent,12);
    rod(leg,[0,-.03,.311],[0,-length*.71,0],.046,STEEL,10);
    rod(leg,[0,-length,-.021],[0,-length*.627,.137],.038,TI);
    rod(leg,[-.193,-length,0],[.193,-length,0],.053,STEEL);
    for(const d of sides){
      const wheel=label(offset(leg,d*.129,-length,0,rz(-PI*.5)),'tyre');
      wheel.radius=R;
      shell(wheel,[[R*.47,-.071,BLACK],[R*.77,-.081,RUBBER],[R*.949,-.06,RUBBER],[R,-.029,BLACK],
        [R,.029,BLACK],[R*.949,.06,RUBBER],[R*.77,.081,RUBBER],[R*.47,.071,BLACK]],24);
      disk(wheel,-.078,.156,R*.507,AL,20);disk(wheel,-.082,.164,R*.365,INSET,16);
      disk(wheel,-.087,.174,R*.227,STEEL,16);
    }
    const [,rw,rh,cy]=section(rows,z);
    const bottom=cy-rh*Math.pow(1-Math.pow(Math.abs(x/rw),2/exponent),exponent*.5);
    for(const d of sides){
      const flap=label(node(root,t=>chain(at([x+d*.232,bottom-.018,z-fold*length*.434]),rz(d*doors(t)*1.467))),'door');
      box(flap,[-d*.116,0,0],[.225,.043,length+.29],A?ink:carbon);
      box(flap,[-d*.12,-.023,.218],[.186,.012,.085],stripe);
    }
  }
  if(apron){
    const pad=label(node(null,t=>at([0,floor-1.19*(1-drop(t)),0])),'apron');
    disk(pad,-.138,.138,Math.max(L*1.18,tip[0]*1.051),rgb('636f7c',9),120);
  }
  return {nodes,floor,L,span:tip[0]*2};
}
