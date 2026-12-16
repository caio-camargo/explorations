  if(visitor!=null){
    choose(visitor);
    const ship=node(root,(t,gap)=>chain(at([0,0,docked?4.18+gap*3.75:0]),rx(-PI/2),ry(docked&&visitor===2?-.94:0)));
    const tileBlack=rgb('232733',8),darkGlass=rgb('1c344a',4),iron=rgb('4b5866',1),bone=rgb('e0dad0'),blue=rgb('152968',3);
    const count=[3,4,2,4,3,2][n], span=[1,.85,1.2,1.05,.79,1.32][n];
    const tankColor=[IVORY,SILVER,GOLD,WHITE,BLANKET,STEEL][n];

    // y is the docking axis, z is dorsal. The common nose ring ends at y = 0.
    end(ship,0,1);
    function stripeAt(g,y,r,h,c=mark){band(g,r-.02,r+.009,y,h,c,steel,40)}
    function drum(g,a,b,r,c,r2=r,seg=40){disk(g,-b,b-a,r2,c,seg,r)}
    function skin(g,a,b,r,r2,c,start=0,end=TAU,seg=40){
      shell(g,[[r2,-b,c],[r,-a,null]],seg,start,end)
    }
    function nozzle(g,p,r,h){
      const a=place(g,p);
      disk(a,-.15*h,.19*h,r*.75,AL,20);
      shell(a,[[r,-h,iron],[r*.48,-h*.26,TI],[r*.6,-h*.14,BLACK],[r*.31,-h*.14,VOID],[r*.87,-h,AL]],24);
      for(let j=0;j<4;j++)band(a,r*(.53+j*.034),r*(.6+j*.034),-h*(.22+j*.095),h*.046,j===0?COPPER:TI,AL,24);
      band(a,r*.959,r*1.025,-h,.032,TI,AL,24);
    }
    function seam(g,y,r,num=12){
      stripeAt(g,y-.042,r,.075,iron);
      around(g,num,(a,i)=>{
        box(a,[0,y,r+.01],[.105,.078,.035],i%3?AL:mark);
        if(i%3===0)lug(a,0,y,r+.034,.012)
      })
    }
    function pod(g,p,r,h,c=tankColor){
      const a=place(g,p);
      disk(a,-h/2,h,r,c,20);
      for(const s of signs){
        ball(a,[0,s*h/2,0],r,c,16,[1,.73,1]);
        disk(a,s*h*.38-.036,.072,r*1.036,edge,20);
        disk(a,s*h*.38-.01,.02,r*1.05,AL,20);
        disk(a,s*(h*.5+r*.72)-.036,.072,.32*r,TI,12);
      }
    }
    function lights(g,y,r){
      for(const s of signs){
        const a=axis(g,s*1.11);
        box(a,[0,y,r],[.149,.088,.073],carb);
        box(a,[0,y,r+.043],[.091,.044,.025],s>0?LAMP:WARN);
      }
    }
    function louvers(a,y,z,w,h){
      plate(a,[0,y,z],w,h,edge,.036);
      for(let i=0;i<10;i++)box(a,[0,y+h*(i-4.5)*.088,z+.026],[w*.87,h*.068,.032],i===0?mark:AL,rx(-.19))
    }
    function nose(g,r=.75){
      drum(g,.123,.214,.493,iron,.535);
      drum(g,.21,.46,.532,tint,r);stripeAt(g,-.238,.55,.026);
      around(g,8,(a,i)=>{beam(a,[0,-.209,.538],[0,-.46,r+.002],.018,i%2?TI:mark)});
      seam(g,-.47,r)
    }
    function solar(g,side,y,r){
      const W=.94*span,H=[1.22,1.51,1.02,1.41,1.66,1.26][n],N=count;
      const a=place(g,[side*r,y,0]);
      rod(a,[-side*.1,0,0],[side*.46,0,0],.091,TI,12);
      rod(a,[side*.21,0,0],[side*.34,0,0],.127,mark,16);
      for(const d of signs)beam(a,[side*.26,0,0],[side*.52,d*.4,0],.033,AL);
      const joint=place(a,[side*.52,0,0],rx(-.13));
      for(let j=0;j<N;j++){
        const leaf=node(joint,t=>{
          const f=(1-smooth(t))*1.487;
          return chain(at([side*j*W*cos(f),0,j%2?W*sin(f):0]),ry(-side*(j%2?-f:f)));
        });
        leaf.panel=[side*W,j,N];
        const from=j===N-1&&C?.72:1;
        for(const s of signs){
          const P=(x,v)=>[side*x*W,v*H*.5,s*.014];
          quad(leaf,P(.025,-.965),P(.975,-from*.965),P(.975,from*.965),P(.025,.965),j%2?blue:CELL);
          beam(leaf,P(0,s),P(1,from*s),.022,GILT);
        }
        for(let k=0;k<=(j===N-1?1:0);k++){
          const h=H*.5*(k?from:1);
          beam(leaf,[side*k*W,-h,0],[side*k*W,h,0],.024,AL);
          for(const s of signs)box(leaf,[side*k*W,s*h*.81,0],[.057,.147,.056],iron)
        }
        beam(leaf,[0,0,.02],[side*W,0,.02],.01,AL)
      }
    }
    function ferry(g){
      const r=[.97,.935,.958,.992,1.023,.9][n],h=[2.05,1.87,1.78,2.14,1.96,2.24][n];
      drum(g,.122,.27,.506,edge,.546);stripeAt(g,-.246,.543,.045);
      if(B){
        drum(g,.266,.62,.546,tint,.741);drum(g,.62,1.15,.741,tint,.894);
        drum(g,1.15,h-.23,.894,tint,r);
        around(g,n===1?6:8,(a,j)=>{roundWindow(place(a,[0,-.88,.816],rx(-.29)),0,0,j%3?.142:.204);});
        around(g,12,a=>beam(a,[0,-1.17,.897],[0,-h+.23,r],.016,AL),PI/12);
      }else{
        const b=.556,d=1.09,R=.559,S=R+.414*(d-b)/(h-b);
        drum(g,.266,b,.546,tint,R);
        drum(g,b,d,R,edge,S);drum(g,d,h-.19,S,tint,r);
        // Dark wraparound band with individually framed trapezoidal panes.
        const N=n===5?5:n===3?3:4;
        for(let i=0;i<N;i++){
          const a=axis(g,(i-(N-1)/2)*2.69/N);
          for(const [inset,c,o] of [[0,AL,.013],[.024,BLACK,.018],[.051,darkGlass,.023]]){
            const radius=y=>R+(S-R)*(y-b)/(d-b)+o;
            // Curved glass follows the cabin instead of cutting into the conical hull.
            skin(a,b+.072+inset,d-.057-inset,radius(b+.072+inset),radius(d-.057-inset),c,-1.12/N+inset*.64,1.12/N-inset*.64,7)
          }
        }
        around(g,12,(a,i)=>{
          beam(a,[0,-d-.015,S],[0,-h+.193,r],.009,steel);
          if(i%3===0)box(a,[0,-h+.34,r-.018],[.141,.193,.032],edge,rx(-.21));
        },PI/12);
        skin(g,d,d+.079,S+.009,S+.034,mark);
      }
      drum(g,h-.23,h-.135,r,tint);stripeAt(g,-h+.157,r,.043);
      drum(g,h-.14,h,r+.005,tileBlack,r-.022);seam(g,-h+.018,r);
      const cabin=place(g,[0,-h+.524,r-.058],rx(B?-.1:-.244));
      plaque(place(cabin,O,rz(PI)),0,0,'C-0'+(n+1),.47);
      for(const s of signs)handleBar(cabin,s*.247,-.115,.115,.051);
      lights(g,-h+.117,r);
      g=node(g,(t,gap,k)=>at([0,-smooth(k)*1.17,0]));
      g.service=true;
      disk(g,-h-.055,.062,r*.692,edge,36);
      disk(g,-h-.021,.045,.322,SILVER,32);
      studRing(g,12,r*.746,-h,.021);
      drum(g,h,h+.145,r*.9,TI,r*.83);drum(g,h+.139,h+1.6,r*.83,B?BLANKET:tint);
      for(const b of [h+.19,h+1.504])seam(g,-b,r*.84);
      around(g,8,(a,i)=>{
        if(i===2||i===6)return;
        if(i%2)pod(a,[0,-h-.922,r*.837],.171,.845,n===5?AL:bone);
        else{louvers(a,-h-.87,r*.83,.47,1.104);
          for(const s of signs)handleBar(a,s*.274,-h-1.391,-h-.32,r*.844)}
      });
      for(const s of signs)solar(g,s,-h-.841,r*.83);
      drum(g,h+1.593,h+1.82,r*.83,edge,r*.69);
      nozzle(g,[0,-h-1.786,0],.366,.59);
      around(g,4,a=>nozzle(a,[0,-h-1.78,.513],.112,.25),PI/4);

    }
    function crate(g,p,w,h,d,c,tag){
      const a=place(g,p);
      box(a,O,[w,h,d],c);
      for(const s of signs){
        box(a,[s*w*.382,0,0],[.047,h+.026,d+.027],edge);
        box(a,[0,h*s*.465,d*.5],[w+.003,.039,.029],AL);
      }
      box(a,[0,0,d*.5],[w*.49,h*.454,.02],bone);
      if(tag)stencil(place(a,O,rz(PI)),[0,0,d*.5+.012],tag,.075,BLACK);
    }
    // Two independent leaves pivot about the long edges of the cargo opening.
    function doors(g,y,len,w,rise,coating,angle){
      for(const s of signs){
        const door=node(g,t=>chain(at([s*w,y,0]),ry(s*smooth(t)*angle)));
        door.hinge=true;
        const P=(u,v,h=0)=>[s*(w*cos(u)-w),v,(rise+h)*sin(u)];
        for(let i=0;i<8;i++){
          let a=i*PI/16,b=a+PI/16;
          for(const [h,c] of [[0,coating],[-.038,steel]])quad(door,P(a,0,h),P(b,0,h),P(b,-len,h),P(a,-len,h),c);
          for(let j=0;j<=5;j++){
            const v=-j*len/5;
            beam(door,P(a,v,-.046),P(b,v,-.046),.023,edge);
            beam(door,P(a,v,.004),P(b,v,.004),.011,j===1?mark:TI);
          }
        }
        for(let j=0;j<5;j++){
          const v=-len*(j+.5)/5;
          box(door,[-s*.428*w,v,rise*.59],[w*.62,len*.158,.028],IVORY,ry(s*.56));
          for(let k=-2;k<=2;k++)box(door,[-s*.428*w,v+k*.024*len,rise*.59-.019],[w*.56,len*.015,.024],AL,ry(s*.56));
          box(door,[0,v,0],[.084,.19,.091],mark)
        }
        beam(door,[-s*w,0,rise],[-s*w,-len,rise],.026,edge);
        beam(door,O,[0,-len,0],.043,iron);
      }
    }
    function hauler(g){
      const r=[.989,1.076,1.03,.946,1.09,.96][n],L=[2.32,2.88,2.68,3.07,2.04,2.58][n],A=1.68,B=A+L;
      nose(g,.746);drum(g,.46,.73,.739,edge,.8);drum(g,.73,1.24,.8,tint,.922);
      drum(g,1.24,A,.922,tankColor,r);
      stripeAt(g,-.691,.806,.081);
      around(g,8,(a,i)=>{
        beam(a,[0,-.737,.808],[0,-1.237,.932],.023,TI);
        if(i%2===0)roundWindow(place(a,[0,-.986,.862],rx(-.233)),0,0,.108);
        beam(a,[0,-1.21,.922],[0,-A,r],.029,AL)
      });
      seam(g,-1.25,.946);seam(g,-A+.035,r);lights(g,-.58,.786);
      skin(g,A,B,r,r,tint,PI/2,PI*1.5);
      box(g,[0,-A-L/2,-.29],[1.78*r,L,.146],iron);
      const N=n===4?2:n===3?5:4;
      for(let i=0;i<N;i++){
        const y=-A-L*(i+.5)/N;
        for(const s of signs)crate(g,[s*.373*r,y,.053],r*.683,L/N*.87,.53,[GOLD,WHITE,COPPER,AL,IVORY][(n+i+(s>0?2:0))%5],'P-'+(i+1));
      }
      doors(g,-A,L,r,r,tint,1.955);
      for(const s of signs){
        const a=axis(g,s*1.99);
        box(a,[0,-A-L*.5,r],[.396,L,.179],edge);
        for(let i=0;i<3;i++)louvers(a,-A-L*(i+.5)/3,r+.1,.358,L*.297);
        for(const j of signs)handleBar(a,j*.247,-B+.09,-A-.09,r+.084);
        const b=axis(g,s*2.72);
        pod(b,[0,-A-.5*L,r+.055],.246,L-.44,tint)
      }
      seam(g,-B-.033,r);drum(g,B,B+.326,r,tint);
      stripeAt(g,-B-.257,r,.087);
      plaque(place(g,[0,-B-.139,r],rz(PI)),0,0,'P-0'+(n+1));
      drum(g,B+.32,B+.93,r*.864,BLANKET,r*.688);
      const Q=[8,6,5,10,4,8][n];
      around(g,Q,(a,i)=>{
        pod(a,[0,-B-.746,r*.836],.177,.429,i%2?GOLD:AL);
        beam(a,[0,-B-.349,r*.987],[0,-B-.95,r*.62],.034,iron)
      });
      seam(g,-B-.963,r*.705);nozzle(g,[0,-B-.977,0],.478,.671);
      around(g,4,a=>nozzle(a,[0,-B-.984,r*.566],.114,.259),PI/4)
    }
    function tug(g){
      const R=[.74,.78,.82,.73,.84,.76][n],N=[6,5,4,8,4,6][n];
      nose(g,R);drum(g,.456,.826,R,edge);
      stripeAt(g,-.627,R,.084);lights(g,-.756,R);
      drum(g,.79,2.16,.51,BLANKET);
      for(const y of [-.82,-2.05]){disk(g,y-.065,.111,R+.016,iron,16);seam(g,y,R+.012,8)}
      around(g,N,(a,i)=>{
        const r=[.32,.351,.424,.257,.425,.346][n];
        pod(a,[0,-1.438,.83],r,.61,i%2? tankColor:GOLD);
        for(const s of signs){
          wire(a,[[s*r,-.812,R*.761],[s*r,-1.057,.878],[s*r,-1.868,.878],[s*r,-2.062,R*.744]],.04,s===1?AL:TI);
          beam(a,[s*r,-1.15,.902],[s*r,-1.798,.902],.048,mark);
          wire(a,[[s*.09,-.88,.68],[s*.086,-.905,.94],[s*.084,-1.225,r+.83]],.019,COPPER)
        }
      },PI/N);
      drum(g,2.08,2.298,R,tint,R*1.02,16);
      around(g,4,a=>{
        box(a,[0,-2.297,.563],[.574,.386,.571],edge);
        nozzle(a,[0,-2.478,.571],.275,.404);
        louvers(a,-2.318,.855,.43,.246);
      },PI/4);
      nozzle(g,[0,-2.288,0],.311,.47);
      for(const s of signs){
        const mount=place(g,[s*.983,-.661,0]);
        box(mount,[-s*.188,0,0],[.633,.329,.417],tint);
        function joint(a,r){
          rod(a,[0,0,-r],[0,0,r],r,edge,20);
          for(const side of signs){
            rod(a,[0,0,r*side*.94],[0,0,r*side*1.04],r*.842,mark,16);
            rod(a,[0,0,r*side*1.04],[0,0,r*side*1.11],r*.583,iron,16);
            rod(a,[0,0,r*side*1.11],[0,0,r*side*1.13],r*.26,AL,8)
          }
        }
        function link(a,h){
          box(a,[0,h*.5,0],[.197,h,.175],tint);
          for(const j of signs)beam(a,[j*.082,.02,.092],[j*.082,h-.02,.092],.024,j>0?AL:COPPER);
          for(let i=0;i<4;i++)box(a,[0,h*.45+i*.046,.091],[.107,.022,.018],i===0?mark:edge);
        }
        const shoulder=node(mount,t=>rz(-s*(2.72-smooth(t)*1.625)));
        joint(shoulder,.18);link(shoulder,1.099);
        const elbow=node(shoulder,t=>chain(at([0,1.099,0]),rz(s*(2.622-smooth(t)*.958))));
        joint(elbow,.159);link(elbow,.911);
        const hand=node(elbow,t=>chain(at([0,.911,0]),rz(-s*(-.098+smooth(t)*.667))));
        joint(hand,.106);box(hand,[0,.118,0],[.294,.167,.229],iron);
        for(const j of signs){
          const jaw=node(hand,t=>chain(at([j*.098,.186,0]),rz(-j*(.036+.46*smooth(t)))));
          box(jaw,[0,.109,0],[.063,.263,.13],mark);
          box(jaw,[-j*.042,.24,0],[.119,.076,.133],carb)
        }
      }
      const cam=place(g,[0,-.589,.924]);
      box(cam,O,[.622,.385,.441],tint);
      plaque(place(cam,O,rz(PI)),0,.227,'T-0'+(n+1));
      for(const s of signs){

        const eye=place(cam,[s*.147,.176,0]);disk(eye,0,.061,.132,TI,16);disk(eye,0,.108,.114,edge,20);
        disk(eye,.108,.021,.094,s<0?GLASS:aqua,20);
      }
      const mast=place(g,[0,-2.136,R+.022]);
      rod(mast,O,[0,0,.643],.049,TI);
      box(mast,[0,0,.609],[.46,.18,.141],tint);box(mast,[0,0,.701],[.22,.12,.045],WARN);
    }
    function shuttle(g){
      const w=[.952,.932,.899,.963,1.012,.923][n],L=[3.46,3.15,3,4.17,3.48,3.85][n];
      // Faceted sections leave the central cargo well open.
      const sections=[[.122,.51,.51,-.51],[.41,.549,.542,-.538],[.987,.699,.691,-.591],[1.59,.85,.951,-.624],[2.07,w,.984,-.644],[2.48,w,.855,-.657],[5.326,w,.855,-.657],[5.805,w,.747,-.649],[6.418,w*.894,.529,-.557]];
      function pt(i,j,s,offset=0){
        const [y,b,h,f]=sections[i],p=[[0,h],[b*.667,h*.836],[b*.942,h*.437],[b,0],[b*.985,f*.62],[b*.756,f],[0,f]][j];
        return [s*(p[0]+offset*j/4),-y,p[1]+offset*(1-j/3)]
      }
      for(const s of signs)for(let i=0;i<sections.length-1;i++)for(let j=0;j<6;j++){
        if(i===5&&j<3)continue;
        const c=j>=4?tileBlack:i===0?edge:i===2&&j<3||i===3&&j===1?carb:tint;
        const face=(a,b,u,v,o=0)=>{
          const P=(k,x)=>mix(pt(k,j,s,o),pt(k,j+1,s,o),x);
          return [mix(P(i,u),P(i+1,u),a),mix(P(i,v),P(i+1,v),a),mix(P(i,v),P(i+1,v),b),mix(P(i,u),P(i+1,u),b)]
        };
        quad(g,...face(0,1,0,1),c);
        if(i===2&&j<3||i===3&&j===1){
          quad(g,...face(.083,.929,.057,.935,.023),iron);
          quad(g,...face(.134,.882,.103,.879,.043),GLASS)
        }
        if(j===3&&i>1)quad(g,...face(0,1,.15,.45,.01),mark);
        if(j===4&&i>2)beam(g,pt(i,j,s),pt(i+1,j,s),.023,edge)
      }
      for(const i of [0,5,6,8])for(const s of [1])for(let j=0;j<6;j++)quad(g,pt(i,j,s),pt(i,j+1,s),pt(i,j+1,-s),pt(i,j,-s),i===8?iron:INSET);
      const bay=place(g,[0,-2.48,0]);
      box(bay,[0,-1.425,-.376],[1.875*w,2.846,.124],edge);
      for(const s of signs){
        beam(bay,[s*w*.83,0,-.026],[s*w*.83,-2.86,-.026],.061,AL);
        for(let j=0;j<7;j++)box(bay,[s*w*.839,-.208-j*.396,-.091],[.144,.077,.375],j%2?mark:TI)
      }
      doors(g,-2.48,2.846,w,.855,tint,2.12);
      for(let i=0;i<3;i++)for(const s of signs)crate(bay,[s*.352,-.465-i*.91,-.019],.639,.842,.554,[WHITE,GOLD,AL,IVORY][(i+(s>0?1:0))%4],'C-'+(i+1));
      for(const y of [-2.484,-5.326]){
        const a=fore(g,y);disk(a,-.025,.05,.524,iron,24);
        disk(a,-.029,.058,.392,AL,24);disk(a,-.032,.064,.352,edge,24)
      }
      function foil(p,h,c,sideColor,dir=Z){
        const down=p.map(x=>minus(x,times(dir,h)));
        quad(g,...p,c);quad(g,...down,tileBlack);
        for(let i=0;i<4;i++){const j=(i+1)%4;quad(g,p[i],p[j],down[j],down[i],i===1?mark:sideColor)}
      }
      for(const s of signs){
        const tip=[4.84,4.993,4.958,5.057,4.59,4.781][n];
        const A=[s*.776,-1.97,-.31],B=[s*L,-tip,-.136],D=[s*.776,-6.108,-.31],C=[s*L,-5.884,-.136];
        const P=(u,v,h=0)=>plus(mix(mix(A,B,u),mix(D,C,u),v),[0,0,h]);
        foil([A,B,C,D],.149,tint,edge);
        for(const [a,b,c] of [[0,.061,edge],[.064,.099,mark],[.76,.776,iron],[.949,1,edge]])quad(g,P(0,a,.012),P(1,a,.012),P(1,b,.012),P(0,b,.012),c);
        for(const u of [.23,.49,.812])beam(g,P(u,.112,.007),P(u,.761,.007),.006,STEEL);
        for(const u of [.3,.64,.93])beam(g,P(u,.761,.023),P(u,.962,.023),.014,TI);
        for(const [u,v,c] of [[.83,.96,mark],[.965,1,edge]])quad(g,P(u,.1,.015),P(v,.1,.015),P(v,.759,.015),P(u,.759,.015),c);
        const emblem=place(g,P(.625,.491,.026),ry(-s*.058));
        box(emblem,O,[.463,.243,.012],edge);
        stencil(place(emblem,O,rz(PI)),[0,0,.01],'S-0'+(n+1),.107,WHITE);
        box(g,P(1,.61,0),[.089,.203,.102],s<0?LAMP:WARN);
        if(n===3||n===5||n===2){
          const p=[B,plus(B,[s*.186,-.416,.497]),plus(C,[s*.186,-.018,.497]),C];
          foil(p,.059,edge,TI,times(X,s));beam(g,p[1],p[2],.034,mark)
        }
        const hatch=place(g,[s*(w*.987),-2.166,.185],ry(s*1.465));
        plate(hatch,O,.288,.332,edge,.035);
        plate(hatch,[0,0,.021],.239,.277,tint,.019);
        box(hatch,[0,.032,.037],[.083,.024,.014],mark);
        wire(g,[[s*w*.74,-5.449,.523],[s*w*.59,-5.682,.613],[s*w*.48,-6.103,.537]],.023,AL);
        const a=place(g,[s*.705,-6.323,-.067]);
        nozzle(a,O,.276,.519);
        rod(a,[0,-.048,0],[0,.905,0],.344,edge,22,true,.286);
      }
      const twins=n!==0&&n!==4;
      for(const s of twins?signs:[1]){
        const x=twins?w*.751*s:0,dx=twins?s*(n===5?.885:.585):0,H=twins?1.645:2.115;
        const a=[x,-5.413,.368],b=[x+dx,-6.218,H],c=[x+dx,-6.79,H],d=[x,-6.471,.368];
        const P=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
        foil([a,b,c,d],.091,tint,edge,X);
        for(const [u,v,col] of [[.603,.746,mark],[.75,1,edge]])for(const k of [-.096,.005]){
          const Q=(u,v)=>plus(P(u,v),[k,0,0]);
          quad(g,Q(u,0),Q(v,0),Q(v,1),Q(u,1),col)
        }
        beam(g,P(.1,.81),P(.97,.81),.021,TI)
      }
      nozzle(g,[0,-6.406,.001],.369,.686);
      function bogie(x,y,z,r,length,side){
        const a=place(g,[x,y,z]);
        const depth=side?.239:.191;
        // Fair the main wheel wells into the underside of the wing.
        if(side){
          for(const s of signs){
            box(a,[s*.252,-.42,.204],[.053,1.379,.424],tileBlack);
            box(a,[s*.233,-.42,.04],[.038,1.292,.054],TI)
          }
          for(const s of signs){
            const y0=s===1?.263:-1.103;
            box(a,[0,y0,.209],[.507,.064,.419],tileBlack);
            quad(a,[-.28,y0,0],[.28,y0,0],[.28,y0+s*.287,.423],[-.28,y0+s*.287,.423],iron);
            for(const j of signs){
              const x=j*.277;
              quad(a,[x,y0,0],[x,y0+s*.287,.423],[x,y0,.423],[x,y0,.001],tileBlack)
            }
          }
        }
        box(a,[0,-length*.5,depth+.17],[r*2.46,length+.36,.044],BLACK);
        for(const s of signs){
          const lid=node(a,(t,gap,k)=>chain(at([s*r*1.205,-length*.5,-.014]),ry(-s*1.92*smooth(k*3))));
          box(lid,[-s*r*.602,0,0],[r*1.2,length+r*2.24,.026],tileBlack)
        }
        const leg=node(a,(t,gap,k)=>chain(at([0,0,depth]),rx(-(1-smooth((k-.18)/.82))*PI/2)));
        leg.bogie=true;
        rod(leg,O,[0,0,-length],.049,AL,12);
        rod(leg,O,[0,0,-length*.69],.073,iron,12);
        wire(leg,[[0,0,-.14],[0,.142,-.396],[0,0,-length+.095]],.027,AL);
        const hub=place(leg,[0,0,-length],rz(-PI/2));
        for(const s of signs){
          const tire=fore(hub,s*r*.429);
          shell(tire,[[r*.55,-r*.35,RUBBER],[r*.831,-r*.35,RUBBER],[r,-r*.216,BLACK],[r,r*.216,RUBBER],[r*.831,r*.35,RUBBER],[r*.55,r*.35,TI]],20);
          disk(tire,-.34*r,.68*r,.56*r,AL,16);disk(tire,-.36*r,.72*r,.32*r,TI,12)
        }
      }
      bogie(0,-1.389,-.643,.141,.913,0);
      for(const s of signs)bogie(s*1.329,-4.444,-.819,.194,.732,s)
    }
    [ferry,hauler,tug,shuttle][visitor](ship);
    return {nodes,ship};
  }
