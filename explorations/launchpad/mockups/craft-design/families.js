// Fictional hardware schools. Only the study imports this file. Each row mixes the
// earlier designs by part, with the game keeping the school of the seller on imports.
'use strict';
const FAMILIES=[
  {key:'cape',name:'Cape',paint:'Ivory & charcoal',trim:'#ed793b',hue:2,
   hull:'#ebe8dc',rim:'#262c36',bell:'#aa6646',tank:1,engine:1,dec:1,shield:1,chute:1},
  {key:'steppe',name:'Steppe',paint:'Sage enamel',trim:'#ec563e',hue:0,
   hull:'#82937c',rim:'#364b46',bell:'#6d7665',tank:1,engine:1,dec:1,shield:2,chute:1},
  {key:'arsenal',name:'Arsenal',paint:'Olive & aluminium',trim:'#e0b147',hue:4,
   hull:'#646a42',rim:'#322e29',bell:'#695777',tank:1,engine:2,dec:1,shield:2,chute:2},
  {key:'coastal',name:'Coastal',paint:'Porcelain & blue',trim:'#76bfe0',hue:20,
   hull:'#eef0ef',rim:'#96bed1',bell:'#c3cbd4',tank:2,engine:2,dec:2,shield:2,chute:2},
  {key:'mountain',name:'Mountain',paint:'Terracotta & saffron',trim:'#f6ae35',hue:3,
   hull:'#ac5531',rim:'#efe7d2',bell:'#55443a',tank:2,engine:2,dec:2,shield:1,chute:1},
  {key:'isle',name:'Isle',paint:'Carbon & copper',trim:'#53cfc0',hue:17,
   hull:'#212635',rim:'#10121b',bell:'#d37640',tank:2,engine:1,dec:2,shield:2,chute:2}
];
const swatch=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255);
function familyMesh(parts,lower,upper=lower,deployed=false){
  const body=partBody,detail=greebles,school=partSchool,colour=partHue;
  const high=upperOf(parts);
  const maker=p=>high.has(p)?upper:lower;
  const tank=p=>/^t[1248]$/.test(p.d.key);
  try{
    partSchool=maker;
    partHue=p=>FAMILIES[maker(p)].hue;
    greebles=(a,p,all)=>{if(!tank(p)&&p.d.kind!=='pod')detail(a,p,all)};
    partBody=(a,p)=>{
      const k=p.d.key,n=maker(p),f=FAMILIES[n],start=a.length,o=PK.o,up=high.has(p);
      const engine=craftEngines.includes(k);
      if(tank(p)){
        const open=side=>!parts.some(q=>q!==p&&Math.abs(side?p.y0+p.h-q.y0:q.y0+q.h-p.y0)<.001);
        const mark=!parts.some(q=>tank(q)&&q!==p&&Math.abs(p.y0+p.h-q.y0)<.001);
        drawTank(a,o,p.h,f.tank,[open(false),open(true)],mark);
      }else{
        // Use the shared fin section and projected area. The differently
        // swept sketch stays in the original study, outside the school set.
        PK.sch=0;
        if(k==='fins'){
          PK.k=25;PK.sch=n;
          body(a,p);
        }else if(k==='pod'||k==='crew'){
          PK.k=GREEBLE_K;
          drawCabin(a,o,k==='crew');
        }else if(engine||['shield','dec','chute'].includes(k)){
          PK.k=GREEBLE_K;
          const art=kitTools(a,o,(engine?f.engine:f[k])===2);
          if(engine)art.thruster(p);
          else if(k==='chute'&&deployed){art.chute(true);drawSilk(a,o,f.chute)}
          else art[k]();
        }else return body(a,p);
      }
      const coat=swatch(up&&n===2?'#b6bcc2':up&&n===4?'#ece7d9':f.hull);
      const accent=swatch(f.trim),rim=swatch(f.rim),bell=swatch(f.bell);
      const muted=rim.map(v=>v*.79),shade=coat.map(v=>v*(n===0?.25:.85));
      const warm=swatch('#c1ad7a'),ice=swatch('#d9e9e6');
      const bellTop=engine?p.d.prof[1][1]:0;
      for(let j=start;j<a.length;j+=VX){
        const x=a[j]-o[0],y=a[j+1]-o[1],z=a[j+2]-o[2];
        const R=a[j+6],G=a[j+7],B=a[j+8],m=a[j+9],kind=Math.round(a[j+14])%32;
        const bright=R>.76&&G>.76&&B>.7;
        let paint=null;
        if(tank(p)){
          if(kind>=21)continue; // shader handles panels, school, roundel and upper-stage flag
          // Metalwork and coloured markings already carry the chosen palette.
          a[j+14]-=32*n;
          if(bright||R===.091)paint=rim;
          if(R===.82&&G===.425||R===.68&&G===.313)paint=coat;
          if(R===.154||R===.75)paint=muted;
        }else if(k==='fins'){
          const u=Math.max(Math.abs(x),Math.abs(z));
          if(u>.65&&m!==1){
            paint=n===0?(Math.abs(x)>Math.abs(z)?coat:rim):coat;

          }else if(u<=.65&&m!==1)paint=n===0?rim:coat;
        }else if(engine){
          if(y<bellTop&&((R===.73&&G===.349)||R===.4||R===.225||R===.284))paint=bell;
          if(bright)paint=coat;
          if(R===.125&&y>bellTop)paint=rim;
          if(n===5&&R===.84)paint=bell;
          if(n===1&&R===.84)paint=warm;
        }else if(k==='chute'){
          if(bright&&y<.42)paint=coat;
          if(R===.125&&y<.42)paint=rim;
          if(R===.957)paint=accent;
          if(R===.92&&n===5)paint=ice;
        }else if(k==='pod'||k==='crew'){
          if(R===.135&&G===.162)paint=n===0?rim:coat;
          if(R===.21&&G===.232)paint=shade;
          if(bright)paint=coat;
        }else if(k==='shield'){
          if(bright)paint=coat;
          if(R===.125)paint=rim;
        }else if(k==='dec'){
          if(bright||R===.4&&G===.43)paint=coat;
          if(R===.125)paint=rim;
        }
        if(R>.9&&G<.39&&B<.11)paint=accent;
        if(paint){a[j+6]=paint[0];a[j+7]=paint[1];a[j+8]=paint[2]}
      }
    };
    return partsMesh(parts);
  }finally{
    partBody=body;greebles=detail;partSchool=school;partHue=colour;PK=PK0;
  }
}
// Carry school-specific surface treatments over to the new mesh kinds. The
// roundel is composited by the game shader after this pass.
function familyShader(source){
  const marker='alb=mix(alb,rdl.rgb,rdl.a);';
  if(!source.includes(marker))throw Error('Review the school paint pass');
  return tankShader(source).replace(marker,`
  if(k==25){
    float span=max(abs(vO.x),abs(vO.z));
    float w=max(fwidth(span),.0001);
    vec3 ink=sch==0?vec3(.9,.19,.038):sch==1?vec3(.85,.098,.042):sch==2?vec3(.83,.58,.14):sch==3?vec3(.21,.59,.82):sch==4?vec3(.97,.46,.028):vec3(.063,.676,.53);
    float tipStart=sch==3?1.28:sch==4?1.345:1.448;
    if(sch==2)alb=mix(alb,vec3(.037),band(span,1.31,1.367,w));
    alb=mix(alb,ink,smoothstep(tipStart-w,tipStart+w,span));
  }
  if(k>=21&&k<=24&&side){
    float t=clamp(v/h,0.,1.),gran=vn2(vec2(s*44.,v*43.))-.5;
    float joint=max(1.-smoothstep(.10,.105,t),smoothstep(.895,.90,t));
    vec3 accent=pow(hsv(hue,.62,.84),vec3(2.2));
    if(sch==0){
      float roll=sqw(vU.x*2.,fu*2.);
      float b=min(h*.17,.86);
      float dark=max(roll*(1.-smoothstep(b,b+fv,v)),(1.-roll)*smoothstep(h-b-fv,h-b,v));
      alb=mix(vec3(.808,.801,.759),vec3(.015,.02,.03),dark);rough=.38;
    }else if(sch==1){
      float seam=max(lin(v,1.3,.005,fv),lin(s,.491,.004,fs));
      alb=vec3(.204,.269,.177)*(1.-.44*seam)*(1.+.12*(hh(vec2(floor(s/.491),floor(v/1.3)))-.5));
      alb=mix(alb,vec3(.08,.136,.107),joint*.55);rough=.51;
    }else if(sch==2){
      alb=up?vec3(.46,.5,.54):vec3(.118,.137,.05);metal=up?.64:0.;rough=.78;
      float mark=serial(vec2(1.17-s,v-h*.33)/.021,pi)*smoothstep(.034,.009,fp);
      alb=mix(alb,up?vec3(.09):vec3(.77),mark);
      alb=mix(alb,vec3(.32),lin(v,.77,.005,fv)*.38);
    }else if(sch==3){
      float stripe=band(t,.338,.443,fv/h);
      alb=mix(vec3(.831,.851,.84),vec3(.29,.61,.824),stripe);
      alb=mix(alb,accent,band(t,.308,.318,fv/h));rough=.43;
    }else if(sch==4){
      alb=(up?vec3(.857,.84,.795):vec3(.438,.103,.038))*(1.+gran*.19);
      alb=mix(alb,vec3(.91,.43,.035),joint);rough=.73;
    }else{
      float w=sqw((s+v)*42.,(fs+fv)*42.);
      alb=vec3(.011,.016,.024)*(1.+.34*(w-.5));rough=.44;
      alb=mix(alb,accent,band(t,.794,.829,fv/h));
      float patchMask=1.-smoothstep(.07,.07+fp,length(vec2(s-1.20,v-h*.389)));
      alb=mix(alb,vec3(.82,.5,.068),patchMask);
      alb=mix(alb,vec3(.77),serial(vec2(1.18-s,v-h*.28)/.018,pi)*smoothstep(.035,.009,fp));
    }
  }
  `+marker);
}
