// Cape 07. Dimensions here follow the existing site frame and moving rig.
// The world's site generator supplies the shoreline, town, vegetation and gate road.
'use strict';
const CAPE_ART=(()=>{
  const teal=[.115,.433,.452],navy=[.132,.212,.275],glass=[.173,.315,.404,4],
    ivory=[.9,.884,.826],gold=[.992,.688,.18],steel=[.46,.53,.58,1],red=[.865,.267,.122],
    slab=[.54,.54,.5,2],asphalt=[.211,.221,.23,2],sides=[-1,1],tau=Math.PI*2;
  const B=(a,x,y,z,w,h,d,c)=>box(a,[x,y,z],w*.5,h*.5,d*.5,c);
  const pipe=(a,p,q,r,c)=>tube(a,p,q,r,c,6,true);
  function rail(a,x,z,u,v,y,n=4){
    for(let j=0;j<=n;j++){
      const t=j/n,X=x+(u-x)*t,Z=z+(v-z)*t;
      pipe(a,[X,y,Z],[X,y+.89,Z],.036,gold);
    }
    for(const k of [.47,.89])pipe(a,[x,y+k,z],[u,y+k,v],.04,gold);
  }
  function circle(a,x,z,y,r,c,n=24){
    for(let j=0;j<n;j++){
      const p=t=>[x+r*Math.sin(t),y,z+r*Math.cos(t)];
      pipe(a,p(j*tau/n),p((j+1)*tau/n),.064,c);
    }
  }
  function road(a,points){
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],d=Math.hypot(p[0]-q[0],p[1]-q[1]);
      const at=t=>[p[0]+(q[0]-p[0])*t/d,p[1]+(q[1]-p[1])*t/d];
      // Round each junction, with an unbroken inner lane and concrete shoulder.
      strip(a,p,q,7.7,.052,slab);strip(a,p,q,6.8,.074,asphalt);
      for(const [x,z] of i===1?[p,q]:[q]){
        lathe(a,[[3.85,.051,slab],[3.85,.055,slab]],[x,0,z],16);
        lathe(a,[[3.4,.071,asphalt],[3.4,.077,asphalt]],[x,0,z],16);
      }
      for(let t=1;t<d-2;t+=5.7)strip(a,at(t),at(t+2.76),.159,.094,gold);
    }
  }
  function garage(a,x,z,w,h,d,high,ink){
    const f=z+d/2;
    B(a,x,h/2,z,w,h,d,ivory);
    B(a,x,h*.814,z,w+.1,h*.084,d+.1,ink);
    B(a,x,h+.18,z,w+.92,.38,d+.87,steel);
    for(const s of sides){
      B(a,x+s*w*.35,h+.71,z,w*.149,.72,d*.55,navy);
      B(a,x+s*w*.35,h+1.13,z,w*.154,.16,d*.548,steel);
      for(let j=0;j<7;j++){
        const v=z+d*((j+.5)/7-.5);
        B(a,x+s*(w/2+.049),h*.602,v,.12,h*.149,d*.107,glass);
        B(a,x+s*(w/2+.12),h*.449,v-d/14,.33,h*.898,.26,steel);
      }
      if(high){
        B(a,x+s*w*.30,h*.376,f+.23,.58,h*.752,.54,red);
        for(let j=1;j<=10;j++)B(a,x+s*w*.4,j*h*.063,f+.068,w*.108,h*.043,.16,glass);
      }
    }
    const count=high?2:3;
    for(let i=0;i<count;i++){
      const u=x+w*(i-(count-1)*.5)*(high?.29:.31),W=w*(high?.285:.27);
      B(a,u,h*.376,f+.12,W,h*.752,.255,high?navy:ink);
      for(let j=1;j<8;j++)B(a,u,h*.09*j,f+.27,W,.092,.062,steel);
    }
    if(high)padText(a,'CAPE 07',[x,h*.909,f+.08],h*.079,w*.676,navy);
  }
  function van(a,x,z,c,bus=false){
    const d=bus?7.85:4.43;
    B(a,x,1.44,z,2.1,1.9,d,c);
    B(a,x,1.39,z,2.132,.25,d+.042,bus?teal:red);
    B(a,x,1.926,z+d/2,1.93,.667,.12,glass);
    B(a,x,2.4,z,2.24,.149,d+.12,ivory);
    B(a,x,.724,z+d/2,2.13,.232,.162,steel);
    for(const s of sides){
      for(const t of sides){
        const v=z+t*(d/2-.74);
        tube(a,[x+.9*s,.512,v],[x+1.122*s,.512,v],.43,navy,10,true);
        tube(a,[x+1.12*s,.512,v],[x+1.16*s,.512,v],.216,steel,8,true);
      }
      for(let j=0;j<(bus?6:1);j++)B(a,x+s*1.063,1.926,z+d/2-.7-j*1.23,.075,.62,1.02,glass);
    }
  }
  function site(a,H){
    // Service tower. Nothing extends toward the capsule past the live arm hinge.
    for(let y=4.8;y<H-.81;y+=5){
      B(a,7.29,y,0,3.49,.176,3.85,steel);
      for(const s of sides)rail(a,5.6,s*1.926,8.98,s*1.926,y+.08,2);
      for(let j=0;j<7&&y+.33*j<H-.51;j++)B(a,6.11+j*.329,y+.331*j,1.183,.396,.131,.57,ivory);
    }
    for(const s of sides){
      pipe(a,[8.28,0,s*.88],[8.28,H,s*.88],.109,ivory);
      B(a,7,H-1.66,1.64*s,2.85,2.94,.126,red);
      rail(a,5.11,s*2.04,8.97,s*2.04,H+.31,3);
    }
    padText(a,'07',[7,H-1.66,1.723],1.421,2.31,ivory);
    B(a,7.38,H+1.26,0,2.72,1.89,2.98,red);
    B(a,7.38,H+1.46,0,2.751,.8,3.02,glass);
    B(a,7.38,H+2.3,0,3.12,.22,3.23,ivory);
    B(a,5,H+3.82,0,9.66,.196,.94,red);
    B(a,5,H+2.87,0,9.66,.188,.94,red);
    for(let j=0;j<12;j++)pipe(a,[.247+j*.8,H+2.88,0],[1.046+j*.8,H+3.81,0],.102,j%4?red:ivory);
    pipe(a,[.25,H+3.84,0],[7,H+5.24,0],.065,steel);
    B(a,9.25,H+3.12,0,1.44,1.83,1.45,slab);
    B(a,1.7,H-.93,0,.46,.5,.48,gold);
    // The rails, crew arm, clamp motion and launch datum stay in game coordinates.
    for(let j=0;j<66;j++){
      const p=t=>[16*Math.cos(t),16*Math.sin(t)];
      if(Math.abs(p(j*tau/66)[0])>4)strip(a,p(j*tau/66),p((j+1)*tau/66),.26,.081,j%3?gold:ivory);
    }
    for(const s of sides){
      for(let j=0;j<46;j++)B(a,s*10.5,.089,-6-j*2.45,2.07,.075,.295,navy);
      for(let j=0;j<10;j++)strip(a,[s*3.86,10+j*2.24],[s*4.84,11+j*2.24],.273,.089,gold);
      for(let j=0;j<9;j++)B(a,s*3.74,.62,7.4+j*3.4,.54,1.24,.44,slab);
    }
    B(a,0,.004,-125,46,.052,61,slab);
    garage(a,0,-134,38,37,32,true,teal);
    B(a,-46,.003,-90,42,.055,47,slab);
    garage(a,-47,-101,32,10.5,18,false,red);
    road(a,[[-20,-36],[-20,-73],[-30,-81],[-64,-81]]);
    road(a,[[-20,-36],[-20,-16],[-29,-7],[-52,-7]]);
    road(a,[[19,-12],[19,-19],[29,-19],[41,-8],[41,4]]);
    for(let j=0;j<5;j++)van(a,-53+j*3.63,-88,j===1?red:ivory);
    van(a,-22,-23,ivory,true);van(a,-18,-22,teal);van(a,24,-23,ivory);
    B(a,20,2.34,-26.924,8.32,.967,.196,glass);
    B(a,20,3.38,-30,9.24,.358,6.17,red);
    B(a,-19,2.29,27.063,4.61,.88,.177,glass);
    circle(a,33,13,6,4.52,teal);circle(a,-28,30,7.1,6.03,teal);
    for(let j=0;j<6;j++){
      const x=34+2*j,z=24-(x-33)/6;
      pipe(a,[x-.146,2.3,z+.025],[x+.146,2.3,z-.025],2.033,j%2?steel:red);
    }
    const x=-51,z=-44;
    for(const s of sides)for(const t of sides){
      pipe(a,[x+s*3.96,0,z+t*3.96],[x+s*2.75,17,z+t*2.75],.34,ivory);
      pipe(a,[x+s*3.96,0,z+t*3.96],[x+s*2.75,17,z-t*2.75],.13,steel);
    }
    lathe(a,[[6.9,0,slab],[6.9,.098,slab]],[x,0,z],24);
    pipe(a,[x,0,z],[x,17,z],.7,teal);
    lathe(a,[[1,14,ivory],[5.84,17,ivory],[5.84,19,teal],[5.84,19,ivory],[5.84,20,ivory],[5.84,20,teal],[5.84,23,teal],[.12,25,teal]],[x,0,z],24);
    pipe(a,[x,25,z],[x,27.71,z],.084,steel);
  }
  function gantry(a,H,X){
    B(a,0,H+.887,0,2*X+2.42,1.37,12,ivory);
    B(a,0,H+1.37,0,2*X+2.5,.728,12.11,glass);
    B(a,0,H+1.85,0,2*X+2.77,.265,12.54,ivory);
    for(const s of sides){
      for(let y=5;y<H-2;y+=6){
        B(a,s*X,y,0,3.11,.246,13,ivory);
        rail(a,s*(X+1.52),-6.42,s*(X+1.52),6.42,y+.12,6);
      }
      for(const t of sides)for(const j of [-1,0,1])pipe(a,[s*(X-1.45),.506,t*6+j],[s*(X+1.45),.506,t*6+j],.413,navy);
    }
  }
  return {site,gantry};
})();
