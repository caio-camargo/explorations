  const cape=id===0,steppe=id===1,coast=id===2,old=id===3;
  const base=[WHITE,rgb('92a586'),rgb('f1f2e9'),STEEL][id],dark=[INSET,rgb('303e36'),rgb('163756'),TI][id];
  const color=[rgb('ff6327'),rgb('e1422c'),rgb('18c1d5'),AL][id];
  const brass=rgb('d49b46',1),foil=rgb('da9937',2),char=rgb('212931'),darkblue=rgb('132841',1);
  const sides=[-1,1],hinge=[.135,.912,0],start=[.231,.064,0],end=[1.5,-.86,0],pads=[];
  const decode=i=>{
    const packed=new Int16Array(Uint8Array.from(atob(reference.parts[i]),c=>c.charCodeAt(0)).buffer);
    const out=new Float32Array(packed.length*1.2);
    for(let j=0,l=0;j<packed.length;j+=10,l+=12)for(let k=0;k<10;k++)out[l+k]=packed[j+k]/5000;
    return out;
  };
  const hull=node(null);if(ship)hull.data=decode([2,3,4,2][id]);
  // A common ankle path stays registered with legFoot at the end of the stroke.
  let J,normal,sole,padAngle;
  function pose(t){
    const f=smooth(t);
    padAngle=PI*.5*(1-smooth((t-.12)/.75));normal=[-sin(padAngle),cos(padAngle),0];
    J=mix(start,end,f);
    J[0]+=(steppe?.22:coast?.16:.125)*sin(PI*f);
    J[1]+=.089*sin(PI*f);
    sole=minus(J,times(normal,.14));
  }
  const distance=(a,b)=>Math.hypot(...minus(a,b));
  function along(a,b,offset=0){
    const y=unit(minus(b,a)),x=unit(cross(y,Z)),z=cross(x,y);
    return frame(x,y,z,plus(a,times(y,offset)));
  }
  function collar(g,y,r,w,c){disk(g,y,w,r,c,24)}
  function pin(g,p,r,w,c){
    const A=z=>plus(p,[0,0,z]);
    rod(g,A(-w),A(w),r,c,20);
    for(const s of sides){
      rod(g,A(w*s),A((w+.012)*s),r*.8,INSET,18);
      rod(g,A((w+.012)*s),A((w+.021)*s),r*.55,AL,6);
      rod(g,A((w+.021)*s),A((w+.023)*s),r*.27,BLACK,8);
    }
  }
  function fasten(g,p,r=.014){
    const A=x=>plus(p,[x,0,0]);
    rod(g,A(0),A(.007),r*1.32,TI,12);rod(g,A(.007),A(.014),r,AL,6);
  }
  function ring(g,y,r,w,c,n=20){
    for(let j=0;j<n;j++){
      const a=TAU*j/n;
      const b=TAU*(j+1)/n;
      rod(g,[r*cos(a),y,r*sin(a)],[r*cos(b),y,r*sin(b)],w,c,6,false);
    }
  }
  function mount(g){
    for(const s of sides){
      box(g,[-.008,.548,.113*s],[.054,.735,.043],dark);
      box(g,[.022,.548,.113*s],[.012,.564,.024],base);
    }
    for(const y of [.912,.185]){
      const high=y>.5,w=high?.17:.22;
      box(g,[.006,y,0],[.081,.179,w*2],dark);
      box(g,[.053,y,0],[.033,.16,w*2-.02],base);
      for(const s of sides)for(const v of sides)fasten(g,[.07,y+s*.052,(w-.036)*v]);
      for(const s of sides){
        const z=high?.107:.144;
        box(g,[.104,y,z*s],[.103,.116,.032],high?base:dark);
        rod(g,[.152,y,s*z-.016],[.152,y,s*z+.016],.057,base,16);
      }
      pin(g,[high?.135:.125,y,0],high?.059:.042,high?.134:.179,high?color:STEEL);
    }
    if(coast){
      box(g,[.029,.55,0],[.084,.637,.274],base);
      for(const z of [-.123,.123])box(g,[.079,.55,z],[.017,.628,.018],dark);
      for(let j=0;j<4;j++)box(g,[.078,.481+j*.046,0],[.042,.018,.196],darkblue);
    }else{
      for(const s of sides)rod(g,[.044,.251,s*.118],[.044,.827,s*.099],.018,TI,10);
      wire(g,[[.039,.185,.17],[.08,.32,.125],[.078,.77,.115],[.121,.9,.132]],.01,steppe?RED:brass);
    }
  }
  // A sleeve on each end and a sliding centre tube. End lugs follow the joint axes.
  function damper(parent,A,B,r,skin,detail,side=0){
    const outer=node(parent,()=>along(A(),B()));
    const inner=node(parent,()=>along(B(),A()));
    const mid=node(parent,()=>along(A(),B(),distance(A(),B())*.5));
    const L=detail?.787:side?.308:.742;
    const D=(g,a,b,k,c,n=16)=>disk(g,a,b-a,r*k,c,n);
    D(outer,.022,L,1,skin,24);
    D(mid,-L*.49,L*.49,.785,detail?TI:AL);
    D(inner,.012,L,.61,AL);
    // With the short braces, hide the sliding tube ends inside their sockets.
    if(detail){
      D(outer,.064,.106,1.1,dark);D(outer,.11,.157,1.085,color);
      D(outer,.162,.178,1.08,WHITE);
      D(outer,L-.11,L-.038,1.04,dark);
      D(outer,L-.052,L-.025,1.095,color);
      D(outer,L-.025,L+.005,1.015,AL);
      D(mid,L*.36,L*.44,.87,brass);
      D(mid,L*.44,L*.49,.9,INSET);
      D(inner,.029,.152,.88,dark);D(inner,.04,.068,.978,color);
      if(cape){
        D(outer,.192,.568,1.044,foil);
        for(let i=0;i<7;i++)D(outer,.203+.055*i,.219+.055*i,1.088,i===3?BLACK:brass);
        for(const s of sides)rod(outer,[s*r,.159,.038],[s*r,L-.09,.038],.008,AL);
        for(let i=0;i<9;i++)D(inner,.169+i*.027,.186+i*.027,.748,INSET);
      }else if(steppe){
        for(let i=0;i<8;i++)D(outer,.19+i*.041,.203+i*.041,1.07,TI);
        D(outer,.538,.596,1.04,WHITE);D(outer,.598,.645,1.04,color);
      }
      box(outer,[0,.36,r*1.044],[r*1.23,.154,.008],char);
      for(let j=0;j<4;j++)box(outer,[0,.335+j*.019,r*1.044+.006],[r*(j===3?.66:.95),.006,.003],WHITE);
    }else{
      D(outer,.035,.061,1.16,color);D(outer,L-.062,L-.018,1.115,INSET);
      D(outer,L-.038,L-.021,1.143,AL);
      D(inner,.017,.042,1.15,TI);
    }
    return {outer,inner,mid};
  }
  function pan(g){
    const r=steppe?.304:.265;
    if(coast){
      // A low boat-shaped runner, rolled up at each end.
      const crossSection=[[.31,.102,.136],[.269,.049,.174],[.186,.008,.189],[.125,0,.175]];
      const left=crossSection.map(([x,y,w])=>[-x,y,w]),profile=left.concat(crossSection.slice().reverse());
      for(let i=1;i<profile.length;i++){
        let [x,y,w]=profile[i-1],[X0,Y0,W]=profile[i];
        for(const s of sides){
          quad(g,[x,y+.011,0],[X0,Y0+.011,0],[X0,Y0+.011,s*W],[x,y+.011,s*w],INSET);
          quad(g,[x,y+.046,0],[X0,Y0+.046,0],[X0,Y0+.046,s*W],[x,y+.046,s*w],WHITE);
          quad(g,[x,y+.011,s*w],[X0,Y0+.011,s*W],[X0,Y0+.046,s*W],[x,y+.046,s*w],dark);
          rod(g,[x,y+.044,s*w],[X0,Y0+.044,s*W],.01,color);
        }
      }
      for(const s of sides){
        box(g,[s*.31,.125,0],[.015,.046,.27],dark);
        for(let i=0;i<3;i++)box(g,[0,.056,s*(.064+i*.045)],[.351,.019,.018],steelTone(i));
        rod(g,[s*.202,.068,0],[s*.04,.111,0],.026,base);
      }
      for(const s of sides){
        for(let j=-2;j<=2;j++)box(g,[j*.05,.007,s*.089],[.024,.014,.134],STEEL,ry(-s*.34));
        box(g,[0,.009,s*.169],[.236,.013,.014],color);
        for(const t of sides){
          const rail=node(g,chain(at([.211*s,.029,t*.118]),rz(.43*s)));
          box(rail,O,[.164,.013,.033],AL);
          box(rail,[0,-.007,0],[.127,.004,.018],dark);
        }
      }
      function steelTone(i){return i===1?color:STEEL}
    }else{
      const n=steppe?12:32;
      disk(g,.012,.006,r*.62,INSET,n,r*.74);
      disk(g,0,.015,.055,TI,18);
      disk(g,0,.004,.034,steppe?base:brass,12);
      disk(g,0,.002,.021,INSET,6);
      ring(g,.009,r*.592,.009,steppe?TI:AL,n);
      for(let j=0;j<(steppe?12:16);j++){
        const a=j*TAU/(steppe?12:16);
        const tread=node(g,chain(ry(a),at([0,.007,r*.403]),ry(steppe?.29:0)));
        box(tread,O,[steppe?.034:.023,.014,r*.293],steppe?STEEL:AL);
        if(j%2===0)box(tread,[0,-.006,0],[.013,.002,.041],dark);
      }
      disk(g,.016,.046,r*.74,steppe?dark:TI,n,r);
      disk(g,.062,.012,r,color,n,r*.998);
      disk(g,.074,.01,r*.945,steppe?base:foil,n,r*.92);
      disk(g,.084,.017,r*.42,dark,n,r*.333);
      ring(g,.081,r*.952,.009,steppe?AL:brass,n);
      for(let i=0;i<12;i++){
        const a=TAU*i/12,p=(rho,y)=>[rho*cos(a),y,rho*sin(a)];
        rod(g,p(r*.26,.096),p(r*.881,.083),.009,steppe?dark:AL,6);
        rod(g,p(r*.782,.083),p(r*.782,.096),.012,TI,6);

        if(!steppe&&i%3===0)rod(g,p(r*.71,.089),p(r*.71,.098),.016,RED);
      }
    }
    disk(g,.065,.046,.086,TI,20,.061);
    ball(g,[0,.14,0],.058,AL,14);
    pin(g,[0,.14,0],.037,.104,dark);
    for(const s of sides)rod(g,[0,.084,s*.073],[0,.14,s*.073],.024,base,10);
  }
  function cladding(g){
    const stations=[[.042,.063,.074],[.103,.104,.119],[.178,.109,.137],[.634,.084,.119],[.76,.057,.086],[.789,.042,.069]];
    const section=([y,w,d])=>[[-.6,-1],[.6,-1],[1,-.52],[1,.52],[.6,1],[-.6,1],[-1,.52],[-1,-.52]].map(([u,v])=>[w*u,y,d*v]);
    for(let j=1;j<stations.length;j++){
      const m=section(stations[j-1]),n=section(stations[j]);
      for(let i=0;i<8;i++){
        const k=(i+1)%8;
        quad(g,m[i],n[i],n[k],m[k],j===4?color:j===5||i===2?dark:i===6?IVORY:base);
      }
    }
    for(const s of sides){
      for(let k=0;k<5;k++)box(g,[0,.218+k*.039,s*(.137-k*.0015)],[.111,.019,.006],dark,rz(-.29));
      rod(g,[-.06,.146,s*.132],[-.044,.606,s*.121],.006,color);
    }
    for(let i=0;i<3;i++)box(g,[-.101+i*.002,.229+i*.047,0],[.015,.021,.119],i===2?dark:color);
  }
  function stay(g,s){
    const A=[.125,.185,.146*s],B=()=>plus(mix(hinge,J,.46),[0,0,.117*s]);
    damper(g,()=>A,B,.031,steppe?RED:dark,false,true);
    const fork=node(g,()=>at(B()));
    pin(fork,O,.032,.037,base);
    rod(fork,[0,0,-.016*s],[0,0,-.107*s],.019,TI,10);
  }
  function gear(g){
    mount(g);
    for(const s of sides)stay(g,s);
    if(steppe){
      for(const s of sides){
        const m=damper(g,()=>plus(hinge,[0,0,s*.075]),()=>plus(J,[0,0,s*.049]),.049,base,true);
        for(let i=0;i<4;i++){
          const y=.18+i*.118;
          rod(m.outer,[0,y,.014*s],[0,y+.101,-.076*s],.011,base);
        }
      }
      const bridge=node(g,()=>along(hinge,J));
      for(let j=0;j<4;j++)rod(bridge,[0,.218+.12*j,-.067],[0,.218+.12*j,.067],.014,TI);
      const spring=node(g,()=>along(J,hinge));
      const coil=t=>[.081*cos(t*TAU*9),.169+t*.399,.081*sin(t*TAU*9)];
      for(let k=0;k<126;k++)rod(spring,coil(k/126),coil((k+1)/126),.012,RED,6,false);
      for(const y of [.157,.574])collar(spring,y,.103,.028,dark);
    }else{
      const m=damper(g,()=>hinge,()=>J,coast?.063:.077,base,true);
      if(coast){
        cladding(m.outer);
        for(let k=0;k<6;k++)disk(m.inner,.198+k*.042,.023,.049,darkblue,16);
        disk(m.inner,.459,.047,.046,color,20);
      }else{
        const line=[[-.04,.117,.074],[-.093,.198,.082],[-.094,.587,.072],[-.047,.674,.06]];
        wire(m.outer,line,.012,BLACK);for(const y of [.25,.49])box(m.outer,[-.074,y,.068],[.057,.023,.038],AL);
      }
    }
    const shoe=node(g,()=>chain(at(sole),rz(padAngle)));pads.push(shoe);pan(shoe);
  }
  function stock(g){
    // Direct in-game endpoints. The stock art swaps pad shape on the first moving frame.
    const small=node(g);small.data=decode(0);
    const down=node(g);down.data=decode(1);
    small.visible=t=>t<=0;down.visible=t=>t>0;
  }
  for(const [x,y,z,a] of ship?reference.feet:[[0,0,0,0]]){
    const root=node(null,chain(at([x,y,z]),ry(-a)));
    if(old)stock(root);else gear(root);
  }
  return {nodes,pose,pads};
}
