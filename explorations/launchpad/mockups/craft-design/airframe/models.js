  const [cockpit,core,wing,tail,gear,pods]=parts;
  const [coat,accent,ink]=reference.colors[school].map(h=>rgb(h));
  const sides=[-1,1],carbon=rgb('232932',8),glass=rgb('13325a',4),enamel=rgb('d5dce0');
  const length=[2.42,2.64,2.92,2.39,1.99,2.49][core];
  const mount=[],joints=[];
  function module(id,p,travel){
    owner=id;
    const g=node(null,(t,r,gap=0)=>at(plus(p,times(travel,gap))));
    mount.push(g);return g;
  }
  function link(g,p,id){joints.push({g,p,id})}
  const put=(g,p,m=frame())=>node(g,chain(at(p),m));
  const tag=(g,key)=>{g.tag=key;return g};
  const sig=(x,e)=>Math.sign(x)*Math.abs(x)**e;
  const step=(x,a,b)=>smooth((x-a)/(b-a));
  const lerp=(a,b,t)=>a+t*(b-a);

  // A section is [longitudinal station, half breadth, half depth, waterline].
  function hull(g,rows,color,p=.79,N=48){
    const pointAt=(r,a,h=0)=>[(r[1]+h)*sig(sin(a),p),r[3]+(r[2]+h)*sig(cos(a),p),r[0]];
    const pos=(j,i)=>pointAt(rows[j],i*TAU/N);
    const last=rows.length-1;
    const rings=rows.map((r,j)=>Array.from({length:N+1},(_,i)=>{
      const u=minus(pos(j,i+1),pos(j,i-1)),v=minus(pos(Math.min(last,j+1),i),pos(Math.max(0,j-1),i));
      return [pos(j,i),unit(cross(u,v))];
    }));
    for(let j=0;j<last;j++)for(let i=0;i<N;i++){
      const vs=[rings[j][i],rings[j][i+1],rings[j+1][i+1],rings[j+1][i]];
      const c=typeof color==='function'?color(j,cos((i+.5)*TAU/N),i,N):color;
      quad(g,...vs.map(q=>q[0]),c,vs.map(q=>q[1]));
    }
    for(const j of [0,last])for(let i=0;i<N;i++){
      for(const pt of [[0,rows[j][3],rows[j][0]],pos(j,i),pos(j,i+1)])vertex(g,pt,j?times(Z,-1):Z,INSET);
    }
    function slice(z){
      let i=0;
      while(i<last-1&&z<rows[i+1][0])i++;
      return mix(rows[i],rows[i+1],clamp((rows[i][0]-z)/(rows[i][0]-rows[i+1][0])));
    }
    // Follow changes of section so a trim strip never cuts through the skin.
    return function stripe(z1,z2,a,b,c,h=.018){
      const cuts=[z1,...rows.map(r=>r[0]).filter(z=>z>z2&&z<z1),z2].map(slice);
      if(Math.abs(cuts[0][0]-cuts.at(-1)[0])<.001)throw Error('Collapsed trim at '+z1);
      const num=Math.ceil(Math.abs(b-a)*13);
      for(let i=0;i<num;i++){
        const u=lerp(a,b,i/num),v=lerp(a,b,(i+1)/num);
        for(let j=1;j<cuts.length;j++){
          const at=(k,d)=>pointAt(cuts[k],d,h);
          quad(g,at(j-1,u),at(j-1,v),at(j,v),at(j,u),c);
        }
      }
    };
  }
  // All three longitudinal modules share a rounded bulkhead, a key and a ring.
  function joint(g,z,s,id){
    link(g,[0,0,z],id);
    const ring=put(g,[0,0,z+s*.01],rx(s*PI/2));
    disk(ring,0,.03,.779,TI,48);
    band(ring,.561,.642,.028,.038,BLACK,AL,40);
    disk(ring,.033,.035,.448,INSET,32);
    studRing(ring,12,.691,.03,.033,0,AL);
    box(ring,[0,.056,.695],[.167,.043,.078],accent);
  }
  const base=(j,u)=>u<-.56?(wing===0?carbon:ink):u<-.28?ink:u<-.14?accent:coat;
  const join=z=>[z,1.06,.977,0];
  const head=module(0,[0,0,length],[0,0,2.12]);
  const L=[3.91,3.3,2.97,3.65,2.913,4.41][cockpit];
  const blunt=[.32,.482,.592,.428,.533,.24][cockpit];
  const nose=hull(head,[[L,.042,.051,-.167],[L*.974,blunt*.536,blunt*.542,-.16],
    [L*.919,blunt,blunt*.9,-.131],[L*.796,blunt+.174,blunt+.032,-.08],
    [L*.52,.864,.771,-.006],[L*.27,1.015,.934,0],join(.211),join(0)],
    (j,u)=>j===0||j===1&&cockpit!==3?cockpit===0||cockpit===5?carbon:ink:base(j,u));
  joint(head,0,-1,'front');
  const wide=[.768,.849,.91,.91,.8,.575][cockpit],top=[1.283,1.448,1.385,1.361,1.359,1.237][cockpit];
  const dome=cockpit===1,bridge=cockpit===2;
  hull(head,[[.81*L,[.175,.28,.394,.229,.306,.086][cockpit],.143,[.33,.444,.496,.418,.531,.258][cockpit]],[L*.661,wide*.738,.426,.668],
    [L*.635,wide*.79,.463,.685],[L*.489,wide,top-.714,.714],[L*.464,wide,top-.706,.706],
    [L*.285,wide,.494,.734],[L*.259,wide*.988,.475,.743],[L*.172,wide*.819,.359,.763],
    [.161,.356,.21,.784]],(j,u,i,N)=>{
      if(j>=7)return coat;
      if(u<-.031)return ink;
      if(u<.087)return accent;
      if(i===0||i===N-1||j===1||j===3&&!dome||j===5)return INSET;
      return glass;
    },dome?.986:bridge?.49:cockpit===5?.94:.71,40);
  for(const s of sides){
    nose(.19,.028,.065*s,1.761*s,ink);
    nose(.344,.246,.056*s,1.741*s,accent);
    for(let j=0;j<3;j++)nose(L*.787-j*.091,L*.787-j*.091-.053,1.29*s,1.487*s,TI);
    if(cockpit===3||cockpit===4){
      nose(1.28,.596,1.066*s,1.49*s,ink);
      nose(1.228,.648,1.115*s,1.445*s,glass,.029);
    }
  }
  if(cockpit===3)ball(head,[0,-.588,L*.69],.217,glass,20,[1,1,1.431]);
  if(cockpit===5)rod(head,[0,-.163,L-.1],[0,-.163,L+.571],.035,AL,12,true,.009);
  const middle=module(1,O,O);
  const panel=hull(middle,[join(length),join(-length)],base);
  joint(middle,length,1,'front');joint(middle,-length,-1,'aft');
  const l=length;
  // Keep the window band clear of the root fillet when the wing moves.
  const high=wing===2||wing===4;
  const [upper,lower]=high?[1.414,1.736]:[.579,.94];
  for(const s of sides){
    for(const z of [l,-l+.114])panel(z,z-.114,0,2.99*s,ink);
    if(core===0||core===2){
      panel(l-.207,-l+.207,0,.975*s,INSET);
      const qty=core===2?6:2;
      for(let j=0;j<qty;j++){
        const z=l-.247-j*(2*l-.494)/qty;
        panel(z,z-(2*l-.494)/qty+.034,.021*s,.933*s,core===2&&j%2?enamel:coat,.036);
        if(core===2)panel(z-.052,z-.125,.094*s,.913*s,TI,.054);
      }
      for(let j=0;j<8;j++){
        const z=l-.304-j*(2*l-.784)/7;
        panel(z,z-.136,.873*s,1.029*s,TI,.058);
        panel(z-.017,z-.106,.897*s,.985*s,AL,.079);
      }
    }else{
      const count=[0,8,0,4,3,0][core];
      for(let j=0;j<count;j++){
        const z=l-.4-j*(2*l-1.23)/(count-1),width=core===1?.39:.605;
        panel(z,z-width,upper*s,lower*s,ink);
        panel(z-.046,z-width+.046,(upper+.037)*s,(lower-.039)*s,glass,.031);
      }
      if(core===5){
        for(let i=0;i<8;i++){
          const z=l-.296-i*.557;
          panel(z,z-.535,.044*s,.864*s,CELL,.031);
        }
      }else{
        panel(l-.27,-l+.27,.409*s,.48*s,accent);
        panel(-l+.372,-l+.251,.061*s,1.71*s,ink);
      }
    }
    if(!high||core===0||core===2)for(let j=0;j<5;j++)panel(l-.312-j*.114,l-.372-j*.114,1.412*s,1.621*s,INSET);
  }
  if(core===3||core===4){
    const pos=put(middle,[0,.966,-.558]);
    disk(pos,0,.097,.399,ink);
    ball(pos,[0,.073,0],.388,core===3?glass:coat,24,[1,.763,1.27]);
  }

  // The second station of each wing is the common nacelle socket.
  const plan=[
    [[.91,.05,1.85,-2.78,.262],[2.81,.038,.116,-2.863,.211],[4.85,.181,-1.363,-2.648,.13],[5.436,.398,-1.999,-2.528,.064]],
    [[.91,.218,1.313,-1.354,.213],[2.99,.303,1.025,-1.199,.168],[6.61,.716,.094,-1.074,.09],[7.458,.885,-.502,-.936,.06]],
    [[.91,.714,1.625,-1.497,.287],[3.16,.643,1.351,-1.41,.205],[6.83,.979,.501,-1.177,.133]],
    [[.91,.268,1.376,-1.431,.231],[2.977,.958,1.155,-1.367,.207],[5.017,.445,.572,-1.386,.139],[7.324,.703,-.15,-1.16,.083]],
    [[.91,.722,1.066,-1.324,.198],[2.744,.582,1.009,-1.147,.171],[5.364,.832,.729,-.921,.101],[5.893,.921,.296,-.74,.062]],
    [[.91,.167,1.087,-1.091,.16],[3.84,.245,1.05,-1.062,.138],[8.891,.697,.524,-.964,.082],[10.23,1.061,-.237,-.793,.051]]
  ][wing];
  const seam=rgb('526375');
  const foilPoint=([x,y,front,back,d],u,v)=>[x,y+d*v,lerp(front,back,u)];
  function foil(g,s,sections,type){
    const main=type==='wing',fin=type==='fin',solar=main&&wing===5;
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
          let c=coat;
          if(i>=9&&wing===0&&!fin)c=carbon;
          if(fin&&(i===10||i===6))c=ink;
          if(i===0||i===13)c=wing!==0?ink:carbon;
          if(i===5||i===8)c=INSET;
          if(i===6||i===7)c=school===2||school===5?ink:enamel;
          if(i===1&&wing===0)c=ink;
          if(main&&k===end-2&&j===3&&i<8)c=accent;
          if(main&&k===end-1&&j===4&&i<8)c=accent;
          if(fin&&i===2)c=ink;
          if(fin&&school===5&&i===3)c=ink;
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
        const rise=sign>0?lerp(1,.816,(v-.284)/.258):-lerp(.618,.34,(v-.325)/.425);
        return plus(P(p,v,rise),[0,sign*lift,0]);
      };
      for(const d of sides){
        const flash=(u0,u1,v0,v1,c,r=.009)=>quad(g,F(u0,v0,d,r),F(u1,v0,d,r),F(u1,v1,d,r),F(u0,v1,d,r),c);
        flash(.525,.947,.332,.546,ink);
        flash(.588,.892,.352,.512,accent,.018);
        for(let j=0;j<=tail%3;j++)flash(.484-j*.059,.517-j*.059,.336,.533,school===0?accent:WHITE);
      }
    }
    const cap=sections[end];
    for(let i=1;i<line.length;i++)for(const pt of [P(cap,.42,0),P(cap,...line[i-1]),P(cap,...line[i])])
      vertex(g,pt,times(X,s),ink);
    if(main){
      ball(g,P(cap,.124,.12),.066,s<0?rgb('ff3b26',6):LAMP,12,[.81,.99,1.52]);
      // A painted roundel sits on the broad upper surface of the inner panel.
      if(!solar){
        const j=1;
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

  const socket=plan[1];
  for(const s of sides){
    const g=module(2,O,[s*2.169,.516,0]);
    foil(g,s,plan,'wing');
    const h=plan[0][1],key=[s*.943,h,0];
    link(g,key,'wing'+s);link(middle,key,'wing'+s);
    // Close the wing root where the spar crosses the fuselage.
    const p=put(g,[s*.978,h,0],rz(-s*PI/2));
    for(const z of [-.85,0,.85]){
      rod(p,[0,-.143,z],[0,.145,z],.106,STEEL,12);
      disk(put(p,[0,-.156,z]),0,.033,.122,ink,16);
    }
    ball(g,[s*.973,h*(high?.92:.81),-.183],.396,coat,24,[.557,.877,3.467]);
    if(wing===4)for(const z of [-.59,.69])rod(g,[s*1.021,-.349,z],[s*3.42,.623,z*.84],.048,ink);
    if(pods!==6)link(g,[s*socket[0],socket[1]-.05,socket[2]-.173],'pod'+s);
  }
  const rear=module(3,[0,0,-l],[0,0,-2.073]);
  joint(rear,0,1,'aft');
  const broad=tail===0||tail===2;
  const aft=hull(rear,[join(0),join(-.134),[-.576,.984,.926,.032],[-1.47,broad?.9:.707,broad?.794:.701,.157],
    [-2.585,broad?.783:.366,broad?.682:.383,.384],[-3.261,broad?.751:.172,broad?.628:.151,.525]],
    (j,u)=>j===0?ink:base(j,u));
  for(const s of sides){
    aft(-.166,-.282,.019*s,1.913*s,accent);
    for(let j=0;j<4;j++)aft(-.67-j*.119,-.736-j*.119,.816*s,1.211*s,INSET);
    if(broad){
      const g=put(rear,[s*.326,.475,-3.234],rx(-PI*.5));
      shell(g,[[.321,0,STEEL],[.323,.152,TI],[.264,.312,AL],[.276,.558,TI],
        [.233,.555,BLACK],[.19,.146,VOID],[.002,.129,VOID]],36);
      band(g,.265,.281,.46,.042,AL,TI,32);
    }
  }
  function fin(x,y,z,height,chord,lean,s,sweep=.56){
    const g=put(rear,[x,y,z],rz(PI*.5-s*lean));
    foil(g,1,[[0,0,chord*.69,-chord*.39,.132],[height*.65,0,chord*(.52-sweep*.65),-chord*(.34+sweep*.34),.084],
      [height,0,chord*(.43-sweep),-chord*(.217+sweep*.74),.049]],'fin');
  }
  if([0,1,4].includes(tail))fin(0,.548,-2.375,[2.815,2.158,0,0,1.857][tail],tail===0?2.846:1.993,0,1,.481);
  for(const s of sides){
    if(tail===5)fin(s*.087,.486,-2.547,2.667,1.983,.956,s,.481);
    if(tail===3)fin(s*.19,.44,-2.561,1.81,1.953,.574,s);
    if(tail===2)fin(s*.696,.448,-2.176,2.134,2.554,.123,s);
    if([1,3,4].includes(tail)){
      const y=tail===1?2.663:.456;
      foil(put(rear,[0,y,tail===1?-2.842:-2.585]),s,[[0,0,.773,-.766,.113],
        [tail===4?1.964:2.348,.088,.106,-1.02,.053]],'tail');
    }
  }

  // The three gear units hang from the centre section. Model the side fairings as
  // part of the gear so the larger wheels always bring a matching well with them.
  const floor=-[2.219,2.116,2.304,2.097,2.26,1.967][gear];
  const drop=t=>step(t,.151,.847),open=t=>step(t,0,.151)-.245*step(t,.847,1);
  for(const s of [0,1,-1]){
    const x=s*1.053,y=s?-.548:-.554,z=s?-1.354:1.608;
    const g=module(4,[x,y,z],[s*.86,-2.12,0]);
    link(middle,[x,y,z],'leg'+s);link(g,O,'leg'+s);
    const r=s?[.237,.299,.216,.19,.342,.187][gear]:gear===4?.232:.177;
    const paired=gear===0||gear===2||gear===3;
    const reach=y-floor-r,fold=s?-1:1;
    const well=put(g,[0,0,-fold*.565]);
    const lip=s?.362:.439;
    if(s)hull(well,[[1.71,.06,.06,0],[1.288,.274,.272,0],[.687,.39,.371,.002],
      [-.63,.397,.37,0],[-.93,.314,.328,0],[-1.129,.083,.122,.033]],
      (j,u)=>u<-.35?ink:u<.09?accent:coat,.785,32);
    else{
      box(well,[0,-.218,0],[.47,.431,1.91],TI);
      box(well,[0,-.036,0],[.497,.083,1.836],INSET);
      for(const z of [-.653,.641])box(well,[0,-.04,z],[.501,.09,.076],accent);
    }
    box(well,[0,-lip,0],[.487,.031,1.905],INSET);
    for(const d of sides){
      const flap=tag(node(well,t=>chain(at([d*.251,-lip-.019,0]),rz(d*open(t)*1.403))),'door');
      box(flap,[-d*.124,0,0],[.244,.046,1.917],ink);
      box(flap,[-d*.124,-.027,.416],[.216,.009,.116],accent);
    }
    const leg=tag(node(g,t=>rx(fold*(1-drop(t))*PI*.5)),'leg');
    rod(leg,O,[0,-reach,0],.063,AL,12);
    rod(leg,[0,-.052,0],[0,-reach*.61,0],.104,TI,12);
    rod(leg,[0,-reach*.515,0],[0,-reach*.607,0],.109,accent,12);
    rod(leg,[0,-.296,-.242],[0,-reach*.814,0],.043,STEEL,10);
    rod(leg,[0,-.183,-.26],[0,-.26,0],.052,AL);
    const tandem=gear===2&&s!==0;
    // Compensating truck rotation keeps both axles level as the oleo swings.
    const truck=node(leg,t=>chain(at([0,-reach,0]),rx(-fold*(1-drop(t))*PI*.5)));
    if(tandem)box(truck,O,[.103,.126,.683],TI);
    for(const dz of tandem?[-.276,.276]:[0]){
      rod(truck,[-.178,0,dz],[.178,0,dz],.057,STEEL);
      for(const d of paired?sides:[0]){
        const tyre=tag(put(truck,[d*.124,0,dz],rz(-PI/2)),'tyre');
        tyre.radius=r;
        const b=paired?.076:gear===4?.159:.109;
        shell(tyre,[[r*.43,-b*.913,BLACK],[r*.738,-b,RUBBER],[r*.939,-b*.703,RUBBER],[r,-b*.37,BLACK],
          [r,b*.37,BLACK],[r*.939,b*.703,RUBBER],[r*.738,b,RUBBER],[r*.43,b*.913,BLACK]],24);
        disk(tyre,-b,b*2,r*.491,AL,20);disk(tyre,-b-.006,b*2+.012,r*.343,INSET,16);
        disk(tyre,-b-.011,b*2+.022,r*.184,STEEL,16);
      }
    }
  }
  if(pods!==6)for(const s of sides){
    const seat=[s*socket[0],socket[1]-.05,socket[2]-.173];
    const g=module(5,seat,[s*2.169,-1.594,.887]);
    link(g,O,'pod'+s);
    const fan=pods===0||pods===2;
    const r=[.427,.414,.529,.373,.474,.261][pods];
    const y=fan?-r-.231:-r*.721;
    const axis=put(g,[0,y,0]);
    box(g,[0,y*.5,-.29],[.196,-y+.042,1.06],TI);
    box(g,[0,-.12,-.228],[.267,.161,1.14],coat);
    box(g,[0,-.037,-.217],[.228,.101,.835],accent);
    if(fan){
      const tube=put(axis,O,rx(PI*.5));
      shell(tube,[[r*.701,-1.829,STEEL],[r*.77,-1.499,TI],[r*.756,-1.121,ink],
        [r*.951,-.85,coat],[r,.624,accent],[r,.763,ink],[r*.987,.952,AL],[r*.887,1.019,STEEL],
        [r*.799,.951,INSET],[r*.765,.631,VOID],[r*.53,-1.732,BLACK],[r*.596,-1.829,AL]],40);
      disk(tube,.548,.046,r*.823,VOID,32);
      for(let i=0;i<21;i++){
        const blade=put(tube,O,ry(i*TAU/21));
        box(blade,[0,.66,r*.486],[.042,.037,r*.579],STEEL,rz(.611));
      }
      disk(tube,.581,.321,r*.284,TI,24,.046);
      disk(tube,-1.784,.074,r*.555,BLACK,28);
    }else{
      hull(axis,[[1.243,r*.79,r*.79,0],[1.161,r*.968,r*.968,0],[.948,r,r,0],
        [.797,r,r,0],[-.314,r*.867,r*.867,0],[-1.389,r*.579,r*.579,0],[-1.918,.032,.032,0]],
        j=>[TI,ink,accent,coat,coat,ink][j],1,32);
      const hub=put(axis,[0,0,1.244],rx(PI/2));
      disk(hub,0,.058,r*.758,INSET,28);
      disk(hub,.053,.337,r*.492,accent,24,.059);
      const spin=tag(node(axis,(t,phase=0)=>chain(at([0,0,1.393]),rz(s*phase))),'rotor');
      const count=pods===5?2:pods===1?4:3,bladeLength=pods===5?.931:1.219;
      for(let i=0;i<count;i++){
        const blade=put(spin,O,rz(.314+i*TAU/count));
        ball(blade,[0,bladeLength*.528,0],.103,BLACK,16,[1,bladeLength*4.51,.277]);
        box(blade,[0,bladeLength*.932,0],[.112,.089,.046],WARN);
      }
    }
  }
  return {nodes:solo<0?nodes:nodes.filter(g=>g.owner===solo),mount,joints,floor};
}
