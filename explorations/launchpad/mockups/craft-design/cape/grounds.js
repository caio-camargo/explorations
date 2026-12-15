function road(points,w=7,mark=true){
    for(let j=1;j<points.length;j++){
      const [x,z]=points[j-1],[u,v]=points[j],d=Math.hypot(u-x,v-z),dx=(v-z)/d,dz=(x-u)/d;
      stripe(works,x,z,u,v,w+1.54,stone,.046,.042);
      stripe(works,x,z,u,v,w,tar,.073,.042);
      C(works,x,.044,z,w*.5,.048,tar,w*.5,20);
      if(mark){
        for(const s of side){
          const X=dx*s*(w/2-.38),Z=dz*s*(w/2-.38);
          stripe(works,x+X,z+Z,u+X,v+Z,.119,cream,.101);
        }
        for(let i=3;i<d-1;i+=6)stripe(works,x+dz*-i,z+dx*i,x-dz*(i+2.9),z+dx*(i+2.9),.169,yellow,.104);
      }
    }
  }
  function apron(){
    const g=works;
    B(g,0,.002,-13,91,.1,101,slab);
    C(g,0,.052,0,21,.043,tint(stone,1.09),21,64);
    for(let i=0;i<64;i++){
      const a=TAU*i/64,b=a+TAU/64;
      for(const r of [20.15,21.88])stripe(g,r*cos(a),r*sin(a),r*cos(b),r*sin(b),r>21?.27:.36,r>21?white:yellow,.114);
      if(i%2===0)stripe(g,20.7*cos(a),20.7*sin(a),21.5*cos(b),21.5*sin(b),.39,yellow,.121)
    }
    for(const s of side){
      const x=s*8.34;
      stripe(g,x,-7,x,-108,3.18,stone,.091,.042);
      for(let j=0;j<81;j++)B(g,x,.152,-7.51-j*1.239,2.71,.099,.298,iron);
      for(const t of side)B(g,x+t*.766,.235,-57.56,.143,.202,101,silver);
      B(g,x,.58,-7,2.4,.77,.5,orange);
      stripe(g,s*11,-8,s*11,-106,.18,yellow,.155);
    }
    B(g,0,.012,-105,47,.082,101,slab);
    B(g,-56,.006,-106,64,.088,67,slab);
    B(g,-51,.019,-27,26,.083,47,slab);
    B(g,52,.016,6,25,.075,48,slab);
    road([[-124,71],[-69,71],[-57,63],[-57,49],[-48,40],[-28,40],[-24,33],[-24,13],[-20,9],[-12,9]]);
    road([[-57,47],[-57,15],[-48,6],[-40,6],[-24,9],[-24,-48],[-32,-56],[-92,-56],[-103,-45],[-103,60],[-92,71]]);
    road([[-34,-56],[-34,-83],[-25,-92],[-18,-92],[-18,-62],[-24,-56]]);
    road([[-56,-56],[-56,-88]],6,false);
    road([[-24,-47],[-16,-39],[40,-39],[53,-26],[53,-11],[49,-7],[24,-7],[19,-12]],6,false);
    road([[-115,71],[-256,71],[-320,16],[-320,-411]],9);
    road([[-103,-27],[-168,-27],[-186,-45],[-186,-82]]);
    road([[25,10],[25,37],[36,48],[81,48]],5,false);
    for(let i=0;i<10;i++)stripe(g,-28,-3+i*.7,-20,-3+i*.7,.33,white,.115);
    for(const s of side)for(let i=0;i<9;i++)stripe(g,s*12,27+i*.511,s*19,27+i*.511,.2,i%2?white:yellow,.098);
    for(let j=0;j<8;j++)stripe(g,-49-3.59*j,-75,-49-3.59*j,-81,.134,white,.103);
    text3(g,'07',[-12,.144,11.7],4.15,white,rx(-PI/2));
    for(const z of [-34,-64,-88])text3(g,'07',[0,.139,z],3.644,white,rx(-PI/2));
  }
  function workshop(x,z,w,h,d,large=false,c=teal){
    const g=works;
    B(g,x,h*.5,z,w,h,d,siding);
    B(g,x,h*.81,z,w+.18,h*.087,d+.18,c);
    B(g,x,h*.084,z,w+.15,h*.168,d+.19,stone);
    B(g,x,h+.17,z,w+.87,.447,d+.96,cream);
    B(g,x,h+.414,z,w+.4,.15,d+.54,silver);
    for(const s of side){
      for(let j=0;j<Math.round(d/4);j++){
        const v=z-d*.5+(j+.5)*d/Math.round(d/4);
        B(g,x+s*(w/2+.106),h*.62,v,.137,h*.14,3.18,glass);
        B(g,x+s*(w/2+.165),h*.646,v,.18,.09,3.2,cream);
        if(large)B(g,x+s*(w/2+.147),h*.47,v+1.8,.485,h*.94,.349,silver);
      }
      B(g,x+s*w*.345,h+.84,z,w*.14,.91,d*.537,iron);
      for(let j=-1;j<=1;j++)B(g,x+s*w*.345,h+1.41,z+d*.144*j,w*.132,.28,d*.08,silver);
    }
    const f=z+d/2;
    if(large){
      for(const s of side){
        B(g,x+w*.145*s,h*.376,f+.161,w*.29,h*.76,.348,iron);
        B(g,x+w*.141*s,h*.38,f+.386,w*.276,h*.731,.133,blue);
        for(let j=0;j<9;j++)B(g,x+w*.145*s,h*.082*(j+1),f+.5,w*.29,.108,.129,silver);
        B(g,x+w*.3*s,h*.385,f+.602,.493,h*.77,1.36,orange);
        B(g,x+w*.396*s,h*.37,f+.109,w*.134,h*.452,.14,glass);
        dotLight(g,x+s*w*.485,h+.836,z,.255);
      }
      for(const s of side){
        for(let j=1;j<12;j++)B(g,x+w*.396*s,h*(.139+.0384*j),f+.205,w*.14,.351,.11,cream);
        for(let j=1;j<4;j++)B(g,x+w*s*(.329+.034*j),h*.37,f+.203,.209,h*.458,.132,iron);
        B(g,x+s*(w*.5+.14),h*.86,z,.29,h*.095,d*.54,teal);
        B(g,x+s*(w*.5+.14),h*.746,z,.25,.65,d,orange);
      }
      text3(g,h>18?'CAPE 07':'BAY 02',[x,h*.899,f+.237],h*.077,blue);
      insignia(g,x-w*.395,h*.722,f+.233,w*.065);
    }else{
      for(let i=0;i<3;i++){
        const u=x+w*(i-1)*.284;
        B(g,u,h*.355,f+.15,w*.245,h*.693,.291,c);
        for(let j=1;j<5;j++)B(g,u,h*.126*j,f+.326,w*.232,.135,.067,j===4?glass:silver);
        B(g,u,h*.714,f+.338,1.193,.227,.27,lit);
      }
    }
  }
  function van(x,z,a=0,c=cream,bus=false){
    const g=group([x,.1,z],ry(a)),l=bus?8.21:4.47;
    B(g,0,.66,0,2.13,.651,l,iron);
    B(g,0,1.46,0,2.178,1.56,l,c);
    B(g,0,1.333,0,2.199,.297,l+.024,bus?teal:orange);
    B(g,0,2.31,0,2.19,.167,l,white);
    B(g,0,1.858,l/2,2,.694,.083,glass);
    B(g,0,.69,l/2,2.156,.15,.217,silver);
    B(g,0,1.01,l/2,1.224,.326,.097,black);
    for(const s of side){
      B(g,s*.841,1.05,l/2,.36,.24,.11,lit);
      for(const t of side){
        const v=t*(l*.5-.9);
        rod(g,[s*.88,.45,v],[s*1.147,.45,v],.451,rubber,12);
        rod(g,[s*1.15,.45,v],[s*1.17,.45,v],.247,silver,12);
      }
      for(let i=0;i<(bus?6:1);i++)B(g,s*1.096,1.883,l*.5-.717-i*1.286,.05,.609,1.04,glass);
      B(g,s*.771,.934,-l/2,.282,.34,.102,beacon);
    }
    B(g,0,2.462,1.11,1.16,.153,.4,bus?cream:yellow);
  }
  function vessels(){
    const g=works;
    for(const [x,z,r] of [[37,8,5.42],[51,9,4.16]]){
      const y=r+2;
      C(g,x,.084,z,r+1.6,.18,stone);
      ball(g,[x,y,z],r,white,32);
      C(g,x,y-.26,z,r+.063,.52,teal,r+.063,36);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        R(g,[x+cos(a)*(r+.37),.2,z+sin(a)*(r+.37)],[x+cos(a)*r*.922,y,z+sin(a)*r*.922],.174,iron);
      }
      C(g,x,y+r-.285,z,1.39,.578,silver);C(g,x,y+r+.29,z,.378,1.47,iron);
      arc(g,[x,y+r+1.14,z],1.388,.051,yellow,24);
      for(let i=0;i<8;i++)R(g,[x+1.39*cos(i*PI/4),y+r+.27,z+1.39*sin(i*PI/4)],[x+1.39*cos(i*PI/4),y+r+1.14,z+1.39*sin(i*PI/4)],.05,yellow);
      pipe(g,[[x,y+r+.91,z],[x,y+r+.91,z-r-1],[x,.91,z-r-1],[x,.91,1],[15,.91,1]],.169,silver);
    }
    for(let j=0;j<3;j++){
      const z=19+j*4.59;
      rod(g,[35,2.57,z],[53,2.57,z],1.815,cream,24);
      for(const s of side)ball(g,[44+s*9,2.57,z],1.82,cream,16,[.51,1,1]);
      for(const x of [36,41,47,52]){
        B(g,x,.719,z,.6,1.438,3.237,stone);
        rod(g,[x-.13,2.57,z],[x+.13,2.57,z],1.848,x===36?orange:iron,24,false);
      }
      pipe(g,[[34.12,2.57,z],[31-j*.553,2.57,z],[31-j*.553,.65+j*.444,4],[11,.65+j*.444,4]],.16,j?white:orange);
    }
    for(const z of [-12,-21,-30]){
      for(let i=0;i<4;i++)for(let j=0;j<2;j++)rod(g,[-59,.722+j*1.167,z+i*1.25],[-39,.722+j*1.167,z+i*1.25],.563,j?white:silver,12);
      for(const x of [-58,-52,-46,-40]){
        for(const s of side)B(g,x,1.46,z+1.865+s*2.59,.215,2.92,.198,teal);
        B(g,x,2.856,z+1.864,.279,.19,5.41,teal);
      }
    }
    B(g,-46,.19,24,20,.29,17,slab);
    C(g,-46,.34,24,6.511,8.72,white,6.511,40);C(g,-46,9.06,24,6.511,1.31,cream,1.61,40);
    for(const y of [1,6.5,8.8])C(g,-46,y,24,6.55,.27,y===6.5?teal:silver,6.55,40);
    arc(g,[-46,10.09,24],6.47,.066,orange);
    for(let j=0;j<20;j++)R(g,[-46+6.47*sin(j*PI/10),9,24+6.47*cos(j*PI/10)],[-46+6.47*sin(j*PI/10),10.09,24+6.47*cos(j*PI/10)],.055,orange);
    pipe(g,[[-39.5,3,24],[-36.27,3,24],[-36.27,.81,24],[-26.3,.81,24]],.385,teal);
    // Elevated water tank, a second skyline beyond the yard.
    const x=-62,z=-40;
    C(g,x,0,z,6.47,.44,stone);
    for(const s of side)for(const t of side){
      const p=[x+s*4.02,.22,z+t*4.02];
      R(g,p,[x+s*3.22,20,z+t*3.22],.406,white,10);
      for(let i=0;i<3;i++){
        const a=4.02-i*.26,b=a-.26;
        R(g,[x+s*a,i*6,z+t*a],[x+s*b,(i+1)*6,z-t*b],.124,iron);
        R(g,[x+s*a,i*6,z+t*a],[x-s*b,(i+1)*6,z+t*b],.124,iron);
      }
    }
    C(g,x,.4,z,.84,19.5,teal);C(g,x,17,z,1,3.7,cream,6.58);C(g,x,20.7,z,6.58,6.27,white);
    C(g,x,22,z,6.61,1.133,teal);C(g,x,26.91,z,6.77,2.22,teal,.46);
    C(g,x,29,z,.112,2.29,silver);dotLight(g,x,31.47,z,.257);
  }

  function detail(){
    const g=works;
    // Pier and a small harbour tender.
    B(g,108,.443,48,60,.586,6,stone);B(g,141,.493,48,9,.722,29,slab);
    for(const s of side){
      for(let j=0;j<14;j++){
        const x=81+j*4.23;
        C(g,x,-1,48+s*2.73,.24,2.44,iron,.24,8);
        C(g,x,1.27,48+s*2.73,.276,.194,cream,.276,8);
      }
      fence(g,[81,.77,48+s*2.78],[136,.77,48+s*2.78],.948,white,.087,4.2);
      C(g,144.64,.74,48+s*13,.237,4.43,iron);
      dotLight(g,144.64,5.38,48+s*13,.253);
      for(let j=0;j<6;j++)C(g,145.36,.61,35+j*5,.321,.78,black);
    }
    B(g,139.66,2.297,40,4.99,3.07,7.54,siding);
    B(g,139.66,2.52,40,5.16,1.043,7.56,glass);
    B(g,139.66,3.899,40,5.41,.31,8.36,teal);
    for(let i=0;i<12;i++){
      const z=-10.4-i*8.84;
      for(const s of side){
        C(g,s*11.84,.12,z,.116,.514,iron,.116,6);
        dotLight(g,s*11.84,.71,z,.128,lit);
      }
    }
    for(const s of side)for(let i=0;i<6;i++)dotLight(g,81+8.46*i,1.741,48+s*2.78,.169,lit);
    const boat=group([150,0,53],ry(.048));
    for(const [y,h,x,z,c] of [[.027,.65,5.52,13.45,navy],[.727,.53,5.71,13.78,rust],[1.248,.36,5.93,14.04,navy],[1.65,1.71,4.1,6.19,white],[3.42,1.17,4.47,4.67,glass],[4.67,.26,4.82,4.93,white]])B(boat,0,y+h*.5,0,x,h,z,c);
    for(const s of side){
      fence(boat,[s*2.7,1.62,-6.75],[s*2.7,1.62,6.75],.72,white,.044);
      for(let j=-2;j<=2;j++)rod(boat,[s*2.86,1.071,j*2.66],[s*3.177,1.071,j*2.66],.713,rubber,12);
      C(boat,s*1.24,1.59,-4.08,.503,2.46,orange);
      C(boat,s*1.24,4.05,-4.08,.525,.5,black);
    }
    C(boat,0,4.9,0,.131,2.71,white);B(boat,0,7,0,3.27,.25,.29,white);
    dotLight(boat,0,7.71,0,.164);
    for(const [x,z] of [[176,32],[184,69],[225,-42],[216,11],[265,-98]]){
      C(g,x,0,z,1.37,1.39,orange,.533);C(g,x,1.32,z,.176,2.052,white);
      dotLight(g,x,3.42,z,.25);
    }
    // Low shoreline beyond the bay.
    for(let i=0;i<90;i++){
      const x=576+rand()*344,z=rand()*1077-816,h=13+rand()*49;
      ball(g,[x,-3,z],1,rgb(i%3?'34665c':'4b7660'),10,[67+rand()*113,h,48+rand()*122]);
    }
    for(let j=0;j<5;j++){
      const x=452+rand()*28,z=-165-j*41;
      for(let i=0;i<13;i++){
        const u=x+rand()*42,v=z+rand()*64,w=4+rand()*8,h=4+rand()**2*32+(j===2?7:0);
        B(g,u,h*.5,v,w,h,w*.94,i%3?cream:blue);
        for(let k=2;k<h;k+=2.66)B(g,u-w*.5,k,v,.098,.93,w*.88,glass);
        if(i===0){B(g,u,h+.6,v,w*.62,1.2,w*.7,iron);C(g,u,h,v,.188,4,white)}
      }
    }
    // Marked walkways, scrub edge and service paths.
    for(const s of side){
      stripe(g,-39,-32+s*.511,-28,-32+s*.511,.158,gold,.143);
      for(let j=0;j<4;j++)B(g,-40-6*j,.85,11,.62,1.55,.62,j%2?cream:orange);
      pipe(g,[[-40,1.5,-16+s*.38],[-34,1.5,-16+s*.38],[-34,1.5,-6+s*.38],[-29,1.5,-6+s*.38],[-29,.24,-4+s*.38]],.238,s<0?teal:silver);
    }
    for(const [x,z] of [[-16,1],[-15,-26],[29,-17],[-13,-27],[-33,12],[62,5],[65,5],[68,5],[-30,-15],[-33,-15]]){
      B(g,x,.765,z,2.21,1.32,1.66,iron);
      B(g,x,.91,z,2.27,.79,1.74,x%2===0?teal:orange);
      B(g,x,1.518,z,2.37,.12,1.81,silver);
      for(const s of side)B(g,x+s*.68,.881,z,.106,1.47,1.81,cream);
    }
    // People near the crew bus and garage give the apron a scale reference.
    for(const [x,z,c] of [[-21,16,white],[-20,15.5,white],[-18,15.2,orange],[-19,14.3,teal],[37,-13.5,white],[37.8,-12.4,orange],[-39,6,orange],[-38,6,white],[-23,-78,white]]){
      for(const s of side){
        R(g,[x+s*.145,.109,z],[x+s*.091,.973,z],.09,navy,6);
        R(g,[x+s*.216,1.41,z],[x+s*.28,.919,z+.121],.077,c,6);
      }
      C(g,x,.91,z,.213,.622,c,.26,8);
      ball(g,[x,1.66,z],.152,rgb('b57855'),8);
      C(g,x,1.736,z,.187,.169,yellow,.11,8);
    }
    for(const [x,z,a] of [[-17,8.1,0],[-59,26,.27],[21,-34,-1.2]]){
      const sign=group([x,0,z],ry(a));
      B(sign,0,1.7,0,4.6,1.8,.18,blue);text3(sign,'PAD 07',[0,1.71,.137],.671,white);
      for(const s of side)B(sign,s*1.62,.6,0,.123,1.21,.13,iron);
    }
  }

  function grounds(){
    apron();vessels();table();service();flight();
    workshop(0,-133,41,43,39,true);workshop(-48,-108,36,13,29,true,orange);
    workshop(-72,-91,19,6,14);workshop(34,-24,19,6,13,false,orange);
    workshop(-36,-45,13,5,10);workshop(-35,29,8,4,7);
    for(let i=0;i<6;i++)van(-49-i*3.59,-78,0,[white,teal,cream,orange,iron,cream][i]);
    van(-25.7,17,.01,white,true);van(-28.14,18,0,orange);van(-36.4,5,1.45);van(40,-14,.12,orange);
    van(-46,-57,-1.57,white,true);van(-14,-19,.09,teal);
    const g=works;
    // Low observation dome and covered entrance.
    C(g,-181,0,-90,23,.159,slab);
    C(g,-181,.16,-90,12,3.5,stone);C(g,-181,2.29,-90,12.16,.93,glass);
    ball(g,[-181,3.36,-90],11.96,slab,28,[1,.66,1]);
    B(g,-181,1.75,-77,8,3.5,6,blue);
    C(g,-181,10,-90,.167,7,iron);dotLight(g,-181,17.21,-90,.288);
    for(const [x,z,h] of [[-16,-24,22],[23,-20,21],[-32,12,17],[22,24,17],[-21,-95,20],[27,-64,19],[-76,-63,16],[-83,56,14]]){
      C(g,x,.04,z,.91,1.24,stone);
      C(g,x,1.18,z,.25,h-1.18,iron,.125,10);
      const a=Math.atan2(-x,-z);
      B(g,x,h,z,2.95,1.56,.458,navy,ry(a));
      for(let j=-1;j<=1;j++)for(const s of side)B(g,x+j*.92*cos(a)+.261*sin(a),h+s*.36,z-j*.92*sin(a)+.261*cos(a),.816,.61,.104,lit,ry(a));
      dotLight(g,x,h+1,z,.169);
    }
    for(const [x,z] of [[-20,-6],[18,-8]]){
      C(g,x,0,z,1.01,1.94,stone);
      for(let i=0;i<5;i++)C(g,x,1.7+i*10,z,.34-.044*i,10,i%2?orange:white,.296-.044*i,8);
      C(g,x,51.67,z,.116,6.16,silver,.06,6);dotLight(g,x,57.92,z,.189);
    }
    for(let i=0;i<32;i++){
      const p=t=>[-20+38*t,57.57-1.31*sin(t*PI),-6-2*t];
      R(g,p(i/32),p((i+1)/32),.041,iron,4);
    }
    for(const [x,z] of [[-81,31],[53,-63],[-74,-18],[63,36]]){
      lattice(g,x,z,0,7.8,1.91,1.9,3,iron,.094);
      B(g,x,8.48,z,3.208,1.853,3.033,white);B(g,x,8.87,z,3.29,.57,3.11,glass);
      B(g,x,9.511,z,3.56,.26,3.55,teal);dotLight(g,x,9.77,z,.14);
    }
    for(const z of [-35,-5,31,51])for(let i=0;i<4;i++){
      B(g,-98,.191,z+i*2.28,1.09,.443,1.8,white);
      B(g,-98,.37,z+i*2.28,1.1,.22,.99,orange);
    }
    for(const s of side){
      for(let i=0;i<4;i++)B(g,-57+s*4,.99,20+i*1.663,.5,1.86,.5,i%2?white:orange);
      B(g,-57+s*6.24,1.716,18,4.31,3.4,4.91,cream);
      B(g,-57+s*6.24,2.11,18,4.37,1.17,5,glass);
      B(g,-57+s*6.24,3.53,18,5,.28,5.63,teal);
    }
    fence(g,[-52,0,17.4],[-31,0,17.4],2.06,silver,.067,3.72);
    fence(g,[-62,0,17.4],[-86,0,17.4],2.06,silver,.067,3.72);
    for(let i=0;i<10;i++)B(g,-58.8+.4*i,1.27,21,.411,.218,.127,i%2?orange:white);
    for(let j=0;j<6;j++){
      const c=[teal,rust,cream,teal,blue,orange][j];
      B(g,23+3.13*j,1.49,-52,2.8,2.91,8.8,c);
      for(let i=0;i<6;i++)B(g,23+3.13*j,1.49,-47.55,2.6,.062,.07,silver);
    }
    for(let i=0;i<12;i++){
      const x=-39+i*2.54;
      B(g,x,.493,36.1,2.36,.901,.474,cream);B(g,x,.548,36.1,1.166,.845,.491,orange);
    }
  }
  function vegetation(){
    // Clustered pines and wind-pruned scrub, with low facets and warm leaf tips.
    let g=group();
    const greens=['345943','41603b','396345','55713e','697f40','416744','3f6641','4e744d'].map(v=>rgb(v,10));
    function crown(x,y,z,r,h,c){
      const rings=[];
      for(let j=0;j<4;j++){
        const ring=[],a0=rand()*.5;
        for(let i=0;i<6;i++){
          const a=TAU*i/6+a0,w=r*[.54,1,.76,.123][j]*(.84+.3*rand());
          ring.push([x+cos(a)*w,y+h*([0,.26,.705,1][j]+rand()*.096),z+sin(a)*w]);
        }
        rings.push(ring)
      }
      for(let j=0;j<3;j++)for(let i=0;i<6;i++){
        const k=(i+1)%6,A=rings[j],b=rings[j+1];
        quad(g,A[i],b[i],b[k],A[k],tint(c,(.88+rand()*.23)*[.635,.93,1.18][j]));
      }
      const a=rings[3];quad(g,a[0],a[5],a[4],a[3],c);quad(g,a[0],a[3],a[2],a[1],c);
    }
    for(let j=0;j<176;j++){
      const cx=rand()*440-371,cz=rand()*545-291;
      const count=j<110?18:9;
      for(let i=0;i<count;i++){
        const x=cx+rand()*47-23,z=cz+rand()*39-19;
        if(z>94||z>62&&x>-65||x>46||x<-304||x>-93&&x<66&&z>-167&&z<52||x>-207&&x<-82&&z>-119&&z<-10||z>55&&x>-58||
          Math.abs(x+103)<8||Math.abs(z-71)<9||x<-239&&z<82&&z>-4)continue;
        if(g.data.length>1600000)g=group();
        const h=2.9+rand()*8.1,r=h*(.27+.17*rand());
        R(g,[x,-.1,z],[x,h*.5,z],r*.115,rubber,4);
        crown(x,h*.168,z,r,h*.814,greens[Math.floor(rand()*greens.length)]);
      }
    }
    for(let i=0;i<465;i++){
      const x=rand()*157-88,z=rand()*219-153;
      if(x>59||z>50&&x>-53||z<41&&x>-67&&z>-133||Math.abs(z+56)<6||Math.abs(x+57)<7||z<-70&&x<-30||z>42&&x>15&&z<55)continue;
      const k=rand()*.99+.51;crown(x,0,z,k*1.51,k*1.1,greens[i%8]);
    }
    const windbreak=(x,z,u,v,n,width,scale)=>{
      for(let j=0;j<n;j++){
        const t=rand(),a=x+(u-x)*t+width*(rand()-.5),b=z+(v-z)*t+width*(rand()-.5);
        if(g.data.length>1600000)g=group();
        const h=(2.6+rand()*6.1)*scale,r=h*(.29+.25*rand());
        if(scale>.57)R(g,[a,-.06,b],[a,h*.48,b],r*.103,rubber,4);
        crown(a,h*.112,b,r,h*.887,greens[j%8]);
      }
    };
    windbreak(10,-174,84,-156,90,16,1);
    windbreak(69,-154,68,-75,96,19,.89);
    windbreak(72,-74,70,15,74,12,.64);
    windbreak(35,-100,40,-75,36,13,.6);
    windbreak(-88,-152,-16,-164,110,16,1.16);
    windbreak(-157,-156,-116,-84,136,24,1.24);
    windbreak(-156,-5,-117,60,132,15,1.06);
    windbreak(-87,-44,-83,38,85,12,.78);
    windbreak(-44,52,-31,51,23,5,.58);
    windbreak(-12,54,45,55,75,5,.43);
    windbreak(49,36,75,29,48,8,.4);
    windbreak(39,-62,50,-53,31,8,.39);
  }
  grounds();detail();vegetation();
  return nodes;
}
function transform(g,cam){
  if(g.kind==='gantry')return at([0,0,-74+61*cam.service]);
  if(g.kind==='bridge')return chain(g.local,ry(cam.release*1.49));
  return g.local;
}
