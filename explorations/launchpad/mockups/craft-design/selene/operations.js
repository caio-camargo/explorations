  // Surface operations share the metre-scale models and component helpers in models.js.
  function phase(t,a,b){return smooth((t-a)/(b-a))}
  function liftLine(parent,A,B,r,c){
    // A cable follows its two attachment points. Only its paid-out length changes.
    const q=node(parent,t=>{
      const a=A(t),b=B(t),v=minus(b,a),y=unit(v);
      const x=unit(cross(y,Math.abs(y[2])>.92?X:Z));
      return frame(x,v,cross(x,y),a);
    });
    q.tag='cable';
    rod(q,O,Y,r,c,8,false);
  }
  function frameBeam(g,a,b,w,c){
    const d=minus(b,a),length=Math.hypot(...d),D=unit(d);
    const side=unit(cross(D,Math.abs(D[1])>.9?Z:Y));
    box(g,mix(a,b,.5),[w,w,length],c,frame(side,cross(D,side),D));
  }
  function beamTruss(g,a,b,width,count,dir=Y){
    const d=times(dir,width*.5);
    for(const s of S)frameBeam(g,plus(a,times(d,s)),plus(b,times(d,s)),.077,edge);
    for(let i=0;i<count;i++){
      const u=mix(a,b,i/count),v=mix(a,b,(i+1)/count),p=i%2?d:times(d,-1);
      frameBeam(g,plus(u,p),minus(v,p),.046,metal);
    }
  }
  function stand(g,p,r){
    const q=loc(g,p);
    disk(q,0,.046,r,TI,10);disk(q,.046,.064,r*.93,metal,10,r*.55);
    disk(q,.11,.09,r*.37,paint,10);disk(q,.2,.18,r*.23,AL,10);
  }
  function cargo(g,p,id=4,angle=0){
    const q=loc(g,p,ry(angle));
    panel(q,[0,.313,0],.452,.294,.659,.056,id===5?foil:hull);
    for(const y of [.046,.593]){
      box(q,[0,y,0],[.943,.077,.701],edge);
      box(q,[0,y+.021,0],[.952,.018,.711],metal);
    }
    for(const s of S){
      box(q,[s*.348,.333,0],[.037,.616,.686],paint);
      box(q,[s*.348,.483,.353],[.087,.115,.048],TI);
      box(q,[s*.348,.483,.383],[.053,.07,.017],metal);
      grip(loc(q,[s*.464,.34,0],ry(s*PI/2)),O,.264);
    }
    stencil(q,[0,.32,.34],id);
  }
  function cargoPad(g){
    const H=reference.drop;
    box(g,[0,H-.154,0],[3.19,.285,3.196],edge);
    box(g,[0,H-.046,0],[3.223,.077,3.22],metal);
    box(g,[0,H-.563,0],[2.671,.599,2.704],foil);
    for(const s of S){
      box(g,[s*1.135,H-.012,0],[.451,.024,3.205],TI);
      for(const d of S){
        const x=s*1.399,z=d*1.36;
        stand(g,[x,0,z],.267);
        bar(g,[x,.243,z],[x,H-.215,z],.096,metal);
        bar(g,[x,.531,z],[x,H-.204,z],.135,hull);
        bar(g,[x,.28,z],[x*.52,H-.27,z],.049,TI);
        box(g,[x,H-.251,z],[.355,.256,.377],paint);
      }
      const a=loc(g,[s*1.398,H-.568,0],ry(s*PI/2));
      panel(a,O,1.086,.288,.207,.074,hull);
      for(const k of S)vents(a,[k*.562,.01,.117],.608,.342);
      badge(a,[0,.014,.123],.175);
      box(g,[s*1.603,H-.191,0],[.063,.085,3.198],paint);
    }
    for(let j=-5;j<=5;j++)box(g,[0,H-.002,j*.278],[1.631,.013,.03],STEEL);
    beamTruss(g,[-1.31,.533,1.37],[1.31,.533,1.37],.305,10);
    box(g,[0,.91,1.48],[.76,.358,.253],edge);
    stencil(g,[0,.906,1.619],5);
  }
  function rampScene(g){
    const H=reference.drop,D=reference.ramp,R=reference.wheel;
    const a=Math.asin(H/D),lip=1.6,end=lip+D*cos(a),run=end+2.17;
    cargoPad(g);
    for(const s of S){
      const hinge=loc(g,[s*1.135,H,lip]);
      pin(hinge,[0,-.049,0],X,.086,.577,metal);
      for(const k of S)pin(hinge,[k*.324,-.049,0],X,.091,.076,paint);
      for(const z of [-1.22,-.55,.55,1.22]){
        box(g,[s*1.628,H-.217,z],[.061,.166,.295],edge);
        box(g,[s*1.663,H-.217,z],[.026,.047,.181],blue);
      }
      const rail=node(hinge,t=>rx(-1.416+(1.416+a)*phase(t,.025,.186)));
      for(let j=0;j<3;j++){
        const tip=node(rail,t=>at([0,0,j*2*phase(t,.18,.414)]));
        const w=.651-.094*j;
        // Each nested rail ends before the tapered shoe at the foot of the ramp.
        const len=j===2?1.478:2;
        for(const d of S){
          box(tip,[d*w/2,-.039,len/2],[.042,.118,len],j===2?paint:metal);
          box(tip,[d*w/2,-.105,len/2],[.062,.037,len],edge);
        }
        for(let k=0;k<12;k++){
          const z=(k+.5)/6;
          box(tip,[0,-.017,z],[w,.034,.115],k%4===0?hull:STEEL);
          box(tip,[0,.002,z],[w*.75,.012,.019],TI);
        }
        if(j===2){
          tip.tag='rampTip';
          for(const s of S)bar(tip,[s*w/2,-.063,1.44],[s*w/2,0,1.973],.034,paint,.012);
          box(tip,[0,-.003,1.944],[.547,.031,.122],paint);
        }
      }
    }
    // The axle centre follows a circular arc at the lip and a tangent offset on the incline.
    function axleY(z){
      const x=z-lip;
      if(x<=0)return H+R;
      if(x<R*sin(a))return H+Math.sqrt(R*R-x*x);
      return Math.max(R,H-x*Math.tan(a)+R/cos(a));
    }
    const wheelbase=n===0||n===3?1.063:1.089;
    let last;
    function road(t){
      if(last?.t===t)return last;
      const z=run*phase(t,.43,.985);
      let tilt=0,back,front;
      for(let i=0;i<6;i++){
        const reach=wheelbase*cos(tilt);
        back=axleY(z-reach);front=axleY(z+reach);
        tilt=Math.asin((back-front)/(2*wheelbase));
      }
      const y=(back+front)*.5;
      const pose=chain(at([0,y,z]),rx(tilt),at([0,-R,0]));
      return last={t,z,y,tilt,pose};
    }
    const route={
      pose:t=>road(t).pose,
      roll:(t,b)=>{
        const {z,tilt}=road(t),u=z+b*cos(tilt);
        const slope=Math.max(0,Math.min(u,end)-lip);
        return (z+slope*(1/cos(a)-1))/R-tilt;
      },
      correction:(t,b)=>{
        const {z,y,tilt}=road(t);
        return vector(rx(-tilt),[0,axleY(z+b*cos(tilt))-y+b*sin(tilt),0]);
      }
    };
    rover(g,route);
  }
  function rackScene(g){
    // The open rack carries a nose-up rover. The pivot moves down after the rack clears its cradle.
    for(const s of S){
      stand(g,[s*1.615,0,-1.941],.287);stand(g,[s*1.615,0,.021],.236);
      box(g,[s*1.615,.386,-.945],[.217,.24,2.321],edge);
      beamTruss(g,[s*1.615,.492,-.094],[s*1.615,3.647,-.094],.36,9,Z);
      frameBeam(g,[s*1.615,.507,-1.966],[s*1.615,3.516,-.256],.124,metal);
      box(g,[s*1.615,3.591,-.088],[.315,.276,.532],paint);
      const b=loc(g,[s*1.556,.457,-1.561]);
      disk(b,0,1.422,.25,foil,14);
      for(const y of [.11,1.255])disk(b,y,.073,.267,TI,14);
      ball(b,[0,1.427,0],.247,hull,16,[1,.73,1]);
    }
    beamTruss(g,[-1.58,.443,-2.724],[1.58,.443,-2.724],.24,12);
    for(const s of S){
      const x=1.615*s;
      stand(g,[x,0,-2.728],.221);
      box(g,[x,.388,-2.32],[.162,.178,.947],edge);
      frameBeam(g,[x,.481,-2.724],[x,3.554,-2.724],.094,edge);
      beamTruss(g,[x,3.554,-2.724],[x,3.554,-.096],.262,9);
      bar(g,[x,.438,.32],[x,.914,.32],.064,AL);
      box(g,[x,.635,.118],[.154,.797,.31],edge);
      bar(g,[x,.09,.291],[x,.918,.291],.057,AL);
    }
    beamTruss(g,[-1.611,3.554,-2.724],[1.611,3.554,-2.724],.282,12);
    box(g,[0,3.554,-2.724],[.779,.434,.414],hull);stencil(g,[0,3.546,-2.50],4);
    const angle=t=>-PI/2*(1-phase(t,.07,.578));
    const pivot=t=>[0,.711-.659*phase(t,.586,.741),.296];
    const rack=node(g,t=>chain(at(pivot(t)),rx(angle(t))));
    rack.tag='rack';
    for(const s of S){
      box(rack,[s*1.135,-.026,1.522],[.481,.052,3.058],metal);
      for(const d of S)box(rack,[s*1.135+d*.235,.004,1.518],[.028,.038,3.071],edge);
      for(let j=0;j<12;j++)box(rack,[s*1.135,.002,.126+j*.251],[.414,.009,.069],TI);
      pin(rack,[s*1.491,0,0],X,.077,.314,paint);
      box(rack,[s*1.356,.018,.047],[.145,.086,.171],TI);
      const anchor=[s*1.615,3.372,.024];
      const hook=t=>point(chain(at(pivot(t)),rx(angle(t))),[s*1.396,0,2.91]);
      liftLine(g,()=>anchor,hook,.018,AL);
      pin(g,anchor,X,.167,.202,edge);
      pin(g,plus(anchor,[s*.111,0,0]),X,.123,.061,paint);
      box(rack,[s*1.362,.02,2.91],[.121,.066,.24],paint);
    }
    for(const z of [.208,1.494,2.898])box(rack,[0,-.024,z],[2.53,.048,.087],paint);
    const drive=t=>3.49*phase(t,.754,1);
    rover(g,{
      pose:t=>chain(at(pivot(t)),rx(angle(t)),at([0,-.052*phase(t,.815,.973),1.512+drive(t)])),
      correction:(t,b)=>[0,.052*(phase(t,.815,.973)-phase(1.512+drive(t)+b,3.039,3.267)),0],
      roll:t=>drive(t)/reference.wheel
    });
  }
  function craneScene(g){
    cargoPad(g);
    const length=4.692;
    for(const s of S){
      const x=1.764*s;
      for(const z of [-1.471,5.737]){
        stand(g,[x,0,z],.285);
        box(g,[x,.873,z],[.288,1.233,.272],hull);
        box(g,[x,1.408,z],[.307,.186,.301],paint);
        for(const y of [.422,1.221])box(g,[x,y,z],[.322,.058,.305],metal);
        const ctrl=loc(g,[x+s*.15,.854,z],ry(s*PI/2));
        vents(ctrl,[0,0,0],.215,.309);
        pin(g,[x,5.254,z],Y,.057,.134,WARN,12);
        beamTruss(g,[x,1.467,z],[x,4.841,z],.212,10,X);
        bar(g,[x,3.984,z],[x,4.815,z+(z<0?.815:-.815)],.067,metal);
      }
      beamTruss(g,[x,4.989,-1.82],[x,4.989,6.192],.357,19);
      box(g,[x,4.745,2.165],[.163,.113,8.141],paint);
    }
    for(const z of [-1.47,5.74])beamTruss(g,[-1.76,4.991,z],[1.76,4.991,z],.32,11);
    const slide=t=>length*phase(t,.217,.559);
    const height=t=>reference.drop+.389*phase(t,.04,.193)-(reference.drop+.389)*phase(t,.581,.774);
    const trolley=node(g,t=>at([0,4.561,slide(t)]));
    const sling=node(g,t=>at([0,height(t)+.813+2.846*phase(t,.791,.93),slide(t)]));
    sling.tag='sling';
    for(const s of S){
      const x=s*1.436;
      box(trolley,[s*1.731,0,0],[.323,.323,2.721],hull);
      box(trolley,[s*1.731,-.101,0],[.341,.05,2.741],paint);
      for(const z of [-.551,.551]){
        box(trolley,[0,0,z],[3.396,.198,.171],edge);
        pin(trolley,[x,0,z],X,.173,.329,metal);
        const A=t=>[x,4.47,slide(t)+z],B=t=>[x,height(t)+.833+2.846*phase(t,.791,.93),slide(t)+z];
        liftLine(g,A,B,.026,metal);
        for(const k of S)pin(trolley,[x+k*.176,0,z],X,.194,.058,paint);
        box(sling,[x,.074,z],[.164,.14,.157],edge);
        box(sling,[x,0,z],[.143,.128,.164],paint);
        const hook=node(sling,t=>at([s*(1.162+.466*phase(t,.774,.793)),0,z]));
        box(hook,O,[.578,.063,.094],metal);
      }
      box(sling,[x,0,0],[.09,.127,1.672],paint);
      for(const z of [-.703,0,.703])box(sling,[x,0,z],[.11,.146,.109],edge);
      const motor=loc(trolley,[s*1.933,0,0],ry(s*PI/2));
      panel(motor,O,.385,.176,.192,.045,hull);
      vents(motor,[0,0,.104],.532,.203);
    }
    const drive=t=>2.756*phase(t,.877,1);
    rover(g,{pose:t=>at([0,height(t),slide(t)+drive(t)]),roll:t=>drive(t)/reference.wheel});
  }

  function accumulator(g,p,angle=0){
    const unit=loc(g,p,ry(angle));
    for(const s of S){
      box(unit,[s*.678,.064,0],[.145,.128,1.161],TI);
      box(unit,[s*.678,.146,0],[.116,.056,1.209],paint);
    }
    panel(unit,[0,.641,0],.871,.473,1.056,.107,hull);
    box(unit,[0,.978,0],[1.736,.054,1.085],edge);
    for(let j=-2;j<=2;j++){
      const x=.31*j;
      panel(unit,[x,.589,.538],.137,.309,.061,.054,edge);
      for(let k=0;k<4;k++)box(unit,[x,.444+.081*k,.578],[.197,.039,.052],TI);
      box(unit,[x,.79,.581],[.093,.029,.048],j===2?WARN:LAMP);
      box(unit,[x,1.121,0],[.263,.043,.87],STEEL);
      for(const s of S)box(unit,[x,1.153,s*.299],[.2,.035,.082],metal);
    }
    for(const s of S){
      const a=loc(unit,[s*.883,.645,0],ry(s*PI/2));
      vents(a,[0,.034,0],.749,.367);grip(a,[0,.317,0],.424);
    }
  }
  function cablePath(g,pts,r=.029,c=TI){
    for(let j=1;j<pts.length;j++){
      const a=pts[j-1],b=pts[j];
      const path=[];
      for(let i=0;i<=9;i++){
        const t=i/9,p=mix(a,b,t);
        path.push([p[0]+.042*sin(PI*t),r+.005,p[1]+.066*sin(t*PI)]);
      }
      wire(g,path,r,c);
    }
  }
  function fieldPower(g){
    const petals=n===1||n===4,compact=n===2||n===5;
    const count=petals?8:2;
    const h=petals?2.084:compact?2.342:2.559;
    around(g,4,a=>{
      stand(a,[0,0,1.108],.177);
      bar(a,[0,.339,1.116],[0,.944,.106],.066,TI);
      bar(a,[0,.381,1.061],[0,.569,.117],.033,metal);
    },PI/4);
    disk(g,.2,.728,.506,edge,12);disk(g,.33,.458,.527,hull,12);
    disk(g,.78,.129,.542,paint,12);disk(g,.9,h-.901,.155,metal,12);
    for(const y of [1.02,h-.201])disk(g,y,.155,.242,edge,16);
    for(let i=0;i<3;i++)disk(g,1.241+i*.106,.041,.188,paint,16);
    badge(g,[0,.541,.539],.168);
    const head=loc(g,[0,h,0],petals?frame():rx(.268));
    disk(head,-.105,.215,petals?.54:.353,edge,16);
    disk(head,.11,.093,petals?.436:.309,hull,16);
    disk(head,.203,.029,.224,paint,16);
    for(let i=0;i<count;i++){
      const spoke=axis(head,i*TAU/count+(petals?PI/8:PI/2));
      const rootZ=petals?.505:.327,L=petals?1.633:compact?1.924:2.125;
      const b=node(spoke,t=>chain(at([0,0,rootZ]),rx((1-phase(t,.086+.021*i,.741+.021*i))*(petals?.694:1.342)-.118)));
      b.tag='panel';
      pin(spoke,[0,0,rootZ],X,.102,petals?.309:.78,metal);
      if(petals){
        const f=(x,z)=>[x*(.159+z*.353),.027,z];
        for(let j=0;j<3;j++){
          const lo=j*L/3+.028,hi=(j+1)*L/3-.019;
          quad(b,f(-1,lo),f(-1,hi),f(1,hi),f(1,lo),CELL);
          bar(b,f(-1,hi),f(1,hi),.024,AL);
        }
        for(const s of S){
          bar(b,f(s,0),f(s,L),.026,metal);
          pin(b,f(s,L),Y,.031,.067,paint,8);
        }
        box(b,[0,0,L/2],[.042,.067,L],TI);
        bar(b,[0,-.255,.016],[0,-.05,L*.691],.028,edge);
        bar(b,[0,-.255,.016],[0,.028,.017],.031,edge);
      }else{
        const span=compact?2.412:1.93;
        for(let j=0;j<3;j++){
          const x=span*(j-1)/3;
          box(b,[x,0,L*.5],[span/3-.018,.069,L],metal);
          for(let k=0;k<2;k++)box(b,[x,.043,(k+.5)*L/2],[span/3-.074,.033,L*.5-.053],CELL);
          box(b,[x,-.061,L*.5],[.065,.067,L],edge);
        }
        for(const x of [-.46,.46])frameBeam(b,[x,-.294,0],[x,-.072,L*.775],.051,metal);
        box(b,[0,.003,L],[span,.083,.05],paint);
      }
    }
  }
  function powerPack(g){
    const legs=n===0||n===3?4:3;
    around(g,legs,q=>{
      stand(q,[0,0,.747],.151);
      frameBeam(q,[0,.303,.747],[0,.787,.312],.083,metal);
    },PI/legs);
    disk(g,.381,1.046,.426,edge,18);
    for(const y of [.381,1.342])disk(g,y,.113,.529,hull,20);
    around(g,14,q=>{
      const a=node(q,t=>chain(at([0,.933,.421]),ry(1.17*(1-phase(t,.267,.928)))));
      panel(a,[0,0,.174],.042,.379,.433,.018,TI);
      box(a,[0,0,.391],[.05,.719,.028],metal);
    });
    disk(g,1.455,.068,.429,paint,16);
    disk(g,1.523,.078,.266,metal,16);
    for(const s of S)bar(g,[s*.271,1.521,0],[s*.271,1.692,0],.028,edge);
    bar(g,[-.271,1.692,0],[.271,1.692,0],.024,metal);
  }
  function lamp(g,p,angle=0){
    const b=loc(g,p,ry(angle));
    around(b,3,q=>{
      bar(q,[0,.091,.56],[0,.777,0],.042,metal);
      pin(q,[0,.055,.56],Y,.117,.103,edge,8);
    });
    disk(b,.204,1.633,.084,edge,10);disk(b,1.693,.201,.112,paint,10);
    const q=node(b,t=>at([0,1.812+1.073*phase(t,.163,.763),0]));
    disk(q,-1.22,1.239,.046,metal,10);
    pin(q,O,X,.083,.929,edge);
    for(const s of S){
      const head=loc(q,[s*.231,.104,0],chain(ry(s*.247),rx(.521)));
      panel(head,O,.219,.19,.152,.05,hull);
      panel(head,[0,0,.091],.193,.156,.037,.032,edge);
      for(const x of [-1,0,1])for(const y of S)pin(head,[x*.111,y*.067,.113],Z,.049,.029,x?blue:WARN,10);
      for(let k=-2;k<=2;k++)box(head,[k*.073,0,-.104],[.028,.278,.065],TI);
    }
  }
  function surveyStation(g){
    const count=n===0||n===2?4:3;
    around(g,count,q=>{
      stand(q,[0,0,1.063],.192);
      bar(q,[0,.28,1.069],[0,1.505,.222],.082,metal);
      bar(q,[0,.28,1.069],[0,.802,.262],.042,paint);
    },PI/count);
    disk(g,.684,1.033,.367,hull,12);disk(g,1.544,.171,.45,edge,16);
    disk(g,1.715,.072,.429,paint,16);disk(g,1.787,.312,.26,metal,12);
    badge(g,[0,1.189,.373],.166);
    for(const ph of [0,PI/2,PI,3*PI/2]){
      const q=axis(g,ph);
      wire(q,[[0,.824,.337],[0,.748,.452],[0,.487,.359],[0,.153,.198],[0,.021,0]],.029,edge);
    }
    const head=node(g,t=>chain(at([0,2.14,0]),ry(.21+1.024*phase(t,.61,.978)),rx(.128+.959*phase(t,.031,.668))));
    const r=n===1?1.341:1.219;
    pin(head,O,X,.195,1.051,edge);
    for(const s of S)pin(head,[s*.547,0,0],X,.132,.067,paint);
    disk(head,.016,.386,.289,metal,16);
    const b=loc(head,[0,.344,0]);
    shell(b,[[.129,-.069,edge],[.622,.037,soft],[r,.337,hull],[r,.396,hull],[.938,.258,soft],[.47,.093,WHITE],[.129,.057,metal]],48);
    arc(b,[0,.364,0],r,.031,metal,48);
    around(b,16,q=>{
      bar(q,[0,-.073,.173],[0,.028,.617],.022,edge);
      bar(q,[0,.028,.617],[0,.341,r],.022,edge);
    });
    around(b,4,q=>bar(q,[0,.321,r*.89],[0,1.149,.055],.019,TI),PI/4);
    disk(b,.933,.318,.128,foil,12);disk(b,1.251,.122,.088,edge,12);
    disk(b,1.373,.035,.067,LAMP,10);
  }
  function sensor(g){
    disk(g,.101,.287,.38,foil,12);disk(g,.396,.079,.422,edge,12);
    disk(g,.475,.16,.323,hull,12,.21);
    disk(g,.639,.112,.117,metal,12);disk(g,.752,.049,.082,blue,10);
    around(g,3,q=>{
      bar(q,[0,.31,.24],[0,.085,.55],.037,edge);
      pin(q,[0,.036,.55],Y,.091,.069,metal);
    });
    around(g,6,q=>box(q,[0,.299,.379],[.105,.093,.051],TI));
    antenna(g,[-.227,.437,0],.832);
  }
  // An expandable pressure passage reaches a small transfer node with a separate airlock.
  function linkHub(g){
    const r=1.301;
    disk(g,.291,.268,1.063,edge,16,r);disk(g,.559,2.454,r,hull,16);
    disk(g,3.013,.264,r,metal,16,.962);
    for(const y of [.594,2.817]){
      disk(g,y,.115,r+.038,edge,16);disk(g,y+.047,.056,r+.053,paint,16);
    }
    disk(g,3.277,.098,.732,edge,24);disk(g,3.375,.085,.622,metal,24);
    around(g,4,q=>{
      stand(q,[0,0,1.115],.207);
      bar(q,[0,.19,1.115],[0,.708,1.013],.097,TI);
      pane(q,[0,2.248,1.291],.347,.278,.1);
      vents(q,[0,1.344,1.33],.621,.566);
    },PI/4);
    for(const a of [0,PI,PI/2]){
      const q=axis(g,a);
      hatch(q,[0,1.727,1.245],.783,a===PI/2);
      if(a===0){
        box(q,[0,.884,1.541],[1.539,.164,.731],edge);
        stairs(q,[0,.939,1.897],1.217,.748,1.252,false);
        for(const s of S)wire(q,[[s*.773,.901,1.274],[s*.773,1.827,1.274],[s*.773,1.827,1.897],[s*.773,.904,2.746],[s*.773,.049,2.746]],.027,paint);
      }
    }
    for(const s of S){
      const q=axis(g,s*PI*.5);
      for(const y of [.657,2.947])box(q,[0,y,1.307],[.521,.049,.074],metal);
      for(const x of [-.874,.874])bar(q,[x,.698,.988],[x,2.848,.988],.031,metal);
    }
    stencil(g,[0,2.689,1.305],7);
    antenna(g,[.463,3.398,.026],.886);
  }
  function passage(g){
    const tall=n===1||n===4,vault=n===2||n===5;
    const offset=tall?1.997:vault?2.804:3.236;
    const a=loc(g,[-offset-1.571,0,0]);
    habitat(a);
    linkHub(loc(g,[2.956,0,0]));
    const q=loc(g,[-1.573,1.809,0],rz(-PI/2));
    for(const [y,d] of [[0,-1],[3.19,1]]){
      disk(q,y-.129,.258,1.013,edge,24);
      disk(q,y-.06,.12,1.048,metal,24);
      disk(q,y-.056,.112,.838,BLACK,24);
      disk(q,y-d*.153,.094,.928,paint,24);
    }
    // Sliding sections are nested, with a rigid compression ring on each leading edge.
    for(let i=0;i<8;i++){
      const b=node(q,t=>at([0,.091+i*(.07+.285*phase(t,.062,.824)),0]));
      b.tag='passage';
      const r=.795-i*.013;
      disk(b,0,.463,r,i%2?IVORY:soft,28);
      disk(b,.39,.077,r+.023,TI,28);
      if(i===7)disk(b,.444,.103,.869,metal,28);
    }
    for(const s of S){
      stand(g,[s*.838,0,0],.224);
      bar(g,[s*.838,.274,0],[s*.838,.901,0],.088,metal);
      box(g,[s*.838,.946,0],[.259,.129,1.037],edge);
    }
    box(g,[0,.963,0],[3.161,.119,1.146],TI);
    for(const z of S){
      box(g,[0,1.027,z*.527],[3.161,.058,.071],paint);
      for(let j=-3;j<=3;j++)box(g,[j*.411,.973,z*.583],[.159,.034,.033],blue);
    }
  }

  function operations(){
    const place=(x,z,angle=0)=>loc(root,[x,0,z],ry(angle));
    const radius=[13.716,[8.68,6.204,7.82][unloader],5.53,9.859,5.38][kind-4];
    function crewAt(x,z,a){if(person)crew([x,0,z],a)}
    if(kind===4){
      lander(place(-6.436,-3.21,.489));
      const offset=n===1||n===4?1.997:n===2||n===5?2.804:3.236;
      passage(place(1.327+offset,-4.96));
      fieldPower(place(6.574,2.697,-.291));
      accumulator(root,[4.886,0,.128],.149);
      powerPack(place(8.461,.311));
      surveyStation(place(-8.209,2.668,-.546));
      sensor(place(-6.395,5.441));
      lamp(root,[-3.64,0,.686],.51);lamp(root,[3.761,0,3.024],-.941);
      for(let i=0;i<3;i++)cargo(root,[-3.622+i*1.143,0,2.813],i+4);
      cablePath(root,[[6.56,2.7],[6.31,1.11],[5,.12],[5,-1.217],[5.582,-2.82],[5.63,-4.96]]);
      cablePath(root,[[-8.21,2.67],[-6.468,2.314],[-4.48,.966],[-3.64,.686],[-1.6,-1.344],[-1.16,-4.8]]);
      cablePath(root,[[-8.21,2.67],[-7.85,4.5],[-6.395,5.441]],.019,edge);
      cablePath(root,[[4.896,.128],[6.378,-.355],[8.46,.311]]);
      rover(place(.415,6.084,-.912));
      crewAt(-4.722,2.638,.906);crewAt(2.082,.364,-.59);
    }else if(kind===5){
      const z=[-4.642,-1.754,-3.437][unloader];
      [rampScene,rackScene,craneScene][unloader](place(0,z));
      lamp(root,[-2.636,0,z-.44],.913);
      cargo(root,[-2.877,0,z+1.032],4);
      crewAt(2.654,z+.259,-1.842);
    }else if(kind===6){
      fieldPower(place(-.722,-1.14));
      accumulator(root,[-.61,0,1.542]);
      powerPack(place(2.254,1.409));
      cablePath(root,[[-.722,-1.143],[-1.445,-.093],[-1.213,1.074]]);
      cablePath(root,[[.031,1.539],[.973,1.842],[2.205,1.472]],.033,edge);
      cargo(root,[2.487,0,-.704],5,.33);
      crewAt(-2.731,1.593,1.181);
    }else if(kind===7){
      const offset=n===1||n===4?1.997:n===2||n===5?2.804:3.236;
      const x=offset-.818;
      passage(place(x,-.899));
      lamp(root,[x+4.998,0,1.683],-.427);
      cablePath(root,[[x+4.998,1.683],[x+4.219,.535],[x+3.72,-.451]]);
      crewAt(x-.768,1.281,-.709);
    }else{
      surveyStation(place(-.971,-.873,-.704));
      sensor(place(.963,1.742));
      lamp(root,[2.174,0,-.747],-.344);
      cargo(root,[-.424,0,1.685],6,-.146);cargo(root,[-1.497,0,1.545],5,-.146);
      cablePath(root,[[-.96,-.902],[-.17,.269],[.856,.644],[.96,1.732]],.026,edge);
      cablePath(root,[[2.171,-.746],[.706,-1.298],[-.966,-.966]],.027,TI);
      crewAt(-2.892,.713,1.329);
    }
    if(surface)terrain(root,radius);
    return {nodes,travel};
  }
