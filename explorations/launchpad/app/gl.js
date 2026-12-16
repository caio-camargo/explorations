// app/gl.js — WebGL2 setup, shaders, meshes. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ============================================================ rendering (raw WebGL2)
const cv=document.getElementById('gl'),ov=document.getElementById('ov'),octx=ov.getContext('2d');let OV_K=1;   // OV_K: overlay pixels per 3D-view pixel (Q258)
// The game reuses index.html's context. Standalone art previews open their own here.
const gl=cv.getContext('webgl2',{antialias:true,depth:true,stencil:true,powerPreference:'high-performance'});
// The sky and shaders derived from it share this uniform block on
// binding zero. WebGL validates it even before the first road upload.
const highwayBuffer=gl.createBuffer();
gl.bindBuffer(gl.UNIFORM_BUFFER,highwayBuffer);
gl.bufferData(gl.UNIFORM_BUFFER,12800,gl.DYNAMIC_DRAW);
gl.bindBufferBase(gl.UNIFORM_BUFFER,0,highwayBuffer);
const SUN=norm([1,0.12,0.05]),FAR=1e12,FC=2/Math.log2(FAR+1);
const QUAD_VS=`#version 300 es
layout(location=0) in vec2 aV;out vec2 vNdc;void main(){vNdc=aV;gl_Position=vec4(aV,0.,1.);}`;
// The space sky (QUEUE Q321, BEAUTY B5, W39; mock-up mockups/sky/): the galaxy, a nebula and a neighbour spiral are baked
// once per program into a cube map (galBake, GAL_FS), so SKY_FS's main only samples it; the stars are sharp discs by a
// power law with a floor under the exposure and a deliberate twinkle (Caio: keep it); the sun is a tiny blinding disc
// with no spikes. SKY_B5 = false compiles the old galaxy, stars and sun back in (an A/B; the shader recompiles).
const SKY_B5=true;
// (Q395) the stars' contrast against the sky behind them: a star loses SKY_CK × the sky's luminance (0 = the old look)
const SKY_CK=30;
// (Q401) farmland in tellus(); false compiles the old look (an A/B)
const FARM_FX=true;
// (Q447) how bright the villages' and the site town's lamps are at night, against the city texture's (0 = dark, the old look)
const NIGHT_VIL=3.0;
// (Q91, GROUND.md G3) Selene's relief in the shaders: sim/ground.js's crater bands as constants (each band's cells per
// face edge, largest and smallest crater, the presence threshold λ as the float32 the CPU compares with, the face-skip
// cosine, and the highest a crater's rim can stand, which bounds the march), injected into SKY_FS's selBands.
const SELC_N=512;   // (G3.5) the near-field cache's texels a side, per level
const SEL_GL=(()=>{const R=SELENE.R,Dt=GR_DT/(SELENE.mu/(R*R)),B=grBands(R,GR_C),f=x=>{const s=String(x);return/[.e]/.test(s)?s:s+'.'};
  const rim=D=>(D<Dt?.036*D:.042*Dt*(D/Dt)**.399)*1.55,rims=B.map(b=>rim(b.Dhi));   // a crater's rim is at most its fresh rim × the lob's 1.55
  return{R,Dt,B,rims,all:rims.reduce((a,b)=>a+b,0)*1.3,   // all six bands' rims, with room for ejecta overlapping in a band
    glsl:`const float SR=${f(R)},SDT=${f(Dt)};const int SBN[6]=int[6](${B.map(b=>b.n).join(',')});
const float SBHI[6]=float[6](${B.map(b=>f(b.Dhi)).join(',')}),SBLO[6]=float[6](${B.map(b=>f(b.Dlo)).join(',')}),SBLAM[6]=float[6](${B.map(b=>f(b.lam)).join(',')}),
 SBUA[6]=float[6](${B.map(b=>f(Math.min(.5,Math.cos(.9553+b.Dhi/R)))).join(',')}),SBRIM[6]=float[6](${rims.map(f).join(',')});const float SBUA0=${f(Math.min(...B.map(b=>Math.min(.5,Math.cos(.9553+b.Dhi/R)))))};
const float SBREL[6]=float[6](${B.map((b,i)=>f(+((b.Dhi<Dt?.2*b.Dhi:.138*Dt*(b.Dhi/Dt)**.301)+rims[i]).toFixed(1))).join(',')});   // (G4) each band's largest crater, floor to rim: how high it can stand in a shadow ray's way`}})();
// ==== REEF SURVEY BEGIN
// Warm basins ringed by existing islands. Centres and radii are in
// generator texels. Passes use 30° sectors starting along +i and
// turning toward +j. Each list holds the main pass, its width multiplier,
// then any smaller cuts. The twelve remaining values are radii in percent.
const REEF_SITES=[
  [583.28,210.23,2.35,2.16, [7.5,0.91],  108,99,92,100,116,104,89,86,99,116,113,108], // Isquel
  [297,266.65,2.81,2.14, [2.3,1.34,10.2],  98,90,108,118,97,104,88,96,106,108,115,87], // Kaos Beach
  [739,243.18,4.5,4.14, [4.1,1.08,10.4,0.2],  98,96,91,112,96,118,106,93,104,96,114,84], // Selhav
  [768.62,288.12,1.6,1.33, [4.7,1.38,6.4],  87,94,120,115,107,98,79,91,107,110,96,81], // Gorlo
  [135.2,287.85,1.41,1.9, [8.6,0.74,4.8],  96,106,115,90,112,99,86,94,119,100,79,93], // Paan
  [828.4,204.55,2.68,2.67, [10.3,1.66,7.5,4.6],  119,105,94,99,115,94,86,80,92,94,84,108], // Kari
  [946.5,203.18,2.72,2.9, [9.9,1.13,1.3],  84,96,114,104,112,101,87,103,108,120,96,79], // Goral Beach
  [306,322.33,1.8,2.3, [6.1,0.69],  109,96,89,86,99,117,95,80,92,111,83,119]  // Ortel
];
// ==== REEF SURVEY END

// ==== TIDAL CHANNELS BEGIN
// Surveyed on the generator grid, with (12,12) at the named texel and
// one division = 1/4 texel (~1.95 km north to south). Y runs south.
// Each reach has a half-width, spline knots and, at an outlet, the drift
// of the plume beyond the last knot. Negative widths taper in at a spring.
const TIDAL_SITES=[
  // Paan. A broad alluvial plain with distributaries spilling into two bays.
  [217,303,[
    [-.24,[10,-3, 9,-1, 10,1, 9.4,2.5, 11,4, 13,4.3, 12,6, 12.5,7, 11,8.4, 10.6,9.3, 9.5,11.6],[-2.3,8]],
    [.16,[11,4, 9,4.2, 8,5.8, 7.5,7, 7,8.6],[-6,4]],
    [.095,[8,5.8, 9,6.5, 8.5,8.5, 7.6,10.4],[-4,5]],
    [.155,[13,4.3, 14.2,3.8, 15.5,5, 17,5.4, 17.4,7.4],[.2,2]],
    [.13,[15.5,5, 15.1,6.7, 16.4,8.6, 16,10.3, 15.3,12.8],[3,9]],
    [.095,[16,10.3, 17.5,10, 18.3,11.8],[5,4]],
    [.105,[12,6, 10.6,6.6, 11,8.4, 12.2,9, 11.5,10.4, 12,12.6],[.8,6]],
    [.08,[11,8.4, 9.3,8, 8.1,10.6],[-3.7,4]]
  ]],
  // Gorka Bay region. Sinuous temperate estuary and a long offshore current.
  [4,125,[
    [-.28,[-3,9, .5,9.3, 2.2,10.5, 3.7,9.8, 5,11.5, 6.4,12, 8,13.6, 10.2,13.6, 11.5,15.8],[4,8]],
    [.15,[5,11.5, 4,12.7, 5.2,14, 4.8,15.6, 6.2,18.2],[2,6]],
    [.18,[8,13.6, 7,15, 8.3,15.7, 9.3,17.2],[3,9]],
    [.09,[7,15, 5.2,14, 3,15, 5.6,19.8],[3,3]],
    [.15,[10.2,13.6, 11.4,12.6, 13,13, 15,13.7, 17.6,15.4],[5,4]],
    [.095,[13,13, 13.2,14, 14,15.6],[4,6]]
  ]],
  // Fenka. An equatorial river fans out along a sheltered coast.
  [743,266,[
    [-.27,[-3,12, .5,12.5, 2,11, 4,12.3, 5.6,10.8, 7.5,11.6, 9,10.5, 11,11.8, 12.3,11.5, 13.4,12.2, 15.4,11.7],[10,-2]],
    [.16,[7.5,11.6, 7.5,13.1, 9.7,13, 11,14.3, 13.5,14, 16.1,15.3],[8,1.8]],
    [.10,[11,14.3, 12.7,15.6, 14.1,15.5, 15.3,16.8, 17.5,16.9],[6,-.6]],
    [.12,[11,11.8, 11.5,13, 13.1,13.6, 15.5,13.1],[8,1.8]],
    [.15,[9,10.5, 10,9.4, 12.8,10.2, 15,9.8, 16.1,11.2],[7,-3]],
    [.09,[12.8,10.2, 14.5,11, 15.4,11.7]]
  ]],
  // Alal. Short, sheltered plumes, with creeks draining both sides of the lagoon.
  [625,148,[
    [-.22,[1,11, 3,13, 5,13, 6.8,15.5, 8.2,16.7, 10.4,16, 11.6,17, 13.8,16.4],[4,1]],
    [.14,[6.8,15.5, 8.5,14.4, 10.4,14.7, 12.2,14.5, 14.8,14.7],[1,-4]],
    [.11,[10.4,16, 9.8,17.2, 11,18.5, 13.7,18.3],[.6,4]],
    [-.17,[26,12, 23.3,11.5, 21,12.8, 18.1,12.1],[-4,-2]],
    [.095,[21,12.8, 20,14.3, 18.6,14, 17.2,16.7],[-2,1.6]]
  ]]
];
// The four channels store open channel, marsh, dispersed sediment and
// suspended silt at the head of the plume. Mips preserve narrow branches.
const TIDAL_N=768;
function tidalTile(index){
  const n=TIDAL_N,scale=n/32,data=new Uint8Array(n*n*4),rnd=rng(759+index);
  function dab(x,y,r,spread,silt){
    const plume=silt!==undefined;
    x=(x+4)*scale-.5;y=(y+4)*scale-.5;r*=scale;spread*=scale;
    // Scan each disk row by row, leaving a one-pixel gutter for bilinear taps.
    const endY=Math.min(n-2,y+spread);
    const wash=plume?255*silt:0,core=plume?wash*silt:0;
    for(let j=Math.max(1,Math.ceil(y-spread));j<=endY;j++){
      const dy2=(y-j)**2,span=Math.sqrt(spread*spread-dy2),endX=Math.min(n-2,x+span);
      for(let i=Math.max(1,Math.ceil(x-span));i<=endX;i++){
        const d=Math.sqrt((x-i)**2+dy2);
        const p=4*(j*n+i);
        if(plume){
          data[p+2]=Math.max(data[p+2],wash*sstep(spread,0,d));
          if(d<r)data[p+3]=Math.max(data[p+3],core*sstep(r,0,d));
        }else{
          data[p]=Math.max(data[p],255*sstep(r+.85,r-.85,d));
          data[p+1]=Math.max(data[p+1],255*sstep(spread,r,d));
        }
      }
    }
  }
  // Smooth each reach through its junctions. Build small blind creeks off
  // the banks, tapering upstream so they can end among the reeds.
  for(const [width,path,current] of TIDAL_SITES[index][2]){
    const w=Math.abs(width),last=path.length-2;
    for(let k=0;k<last;k+=2){
      const steps=Math.ceil(Math.hypot(path[k+2]-path[k],path[k+3]-path[k+1])*scale*1.5);
      const at=(axis,t)=>{
        const a=path[k+axis],b=path[k+axis+2];
        const m=(b-path[Math.max(k-2,0)+axis])*.5,l=(path[Math.min(k+4,last)+axis]-a)*.5;
        return a+(b-a)*t*t*(3-2*t)+t*(1-t)*(m*(1-t)-l*t);
      };
      for(let j=0;j<=steps;j++){
        const t=j/steps,x=at(0,t),y=at(1,t),r=w*(width<0?sstep(0,6,k+2*t):1);
        dab(x,y,r*(.93+.17*Math.sin(3*x+y)),j%6===0?r*5+.19:r*1.2+.05);
        if(j===Math.floor(steps/2)&&r>.075){
          let a=Math.atan2(at(1,.55)-y,at(0,.55)-x)+(rnd()<.5?-1:1)*(1.25+rnd());
          let u=x,v=y;
          for(let q=0;q<38;q++){
            a+=.54*(rnd()-.5);u+=.038*Math.cos(a);v+=.038*Math.sin(a);
            dab(u,v,.068*(1-q/38),.32);
          }
        }
      }
    }
    if(!current)continue;
    const [dx,dy]=current,len=Math.hypot(dx,dy),turn=(rnd()-.5)*.93;
    // Minor outflows disperse sooner. A cross-current sweeps the suspended
    // fraction sideways as the narrow stream fans out over the shelf.
    const reach=.32+2.5*w,drift=.24+index*.06;
    for(let i=0;i<28;i++){
      const t=i/28,bend=turn*t*(1-t)+drift*t*t,size=w*3+.39*len*t;
      dab(path[last]+(dx*t-dy*bend)*reach,path[last+1]+(dy*t+dx*bend)*reach,size*.49,size*1.54,1-sstep(0,1,t));
    }
  }
  return data;
}
// ==== TIDAL CHANNELS END
// ==== LAVA FIELDS BEGIN
// Nine cones from hgtGen, in generator cell coordinates. The centre is the
// radial projection of the actual vent, including its sub-cell jitter.
const LAVA_VENTS=[
  [6,-26,-125],[5,-44,-120],[-5,3,127],[-8,13,126],[-17,34,121],
  [-75,97,-35],[-56,107,39],[-32,79,94],[67,-89,-62]
].map(([i,j,k])=>norm([78,79,80].map((s,a)=>[i,j,k][a]+.25+.5*ih3(i,j,k+s))));

// Bake a 3 × 3 atlas in the last layer of the estuary texture array.
// Each tile spans 16 km in a local tangent plane. An uphill step
// ends a branch. On gentle ground the front spreads and can split.
function lavaAtlas(n){
  const data=new Uint8Array(n*n*4),size=n/3,scale=size/16000;
  LAVA_VENTS.forEach((g,index)=>{
    const {e,n:north}=siteFrame(g),rnd=rng(601+index);
    const cx=(index%3+.5)*size,cy=(Math.floor(index/3)+.5)*size;
    const height=(x,y)=>hgtGen(norm(add(g,add(mul(e,x/TELLUS.R),mul(north,y/TELLUS.R)))));
    function spread(x,y,width,young){
      const u=cx+x*scale,v=cy+y*scale,r=width*scale;
      for(let j=Math.floor(v-r);j<=v+r;j++)for(let i=Math.floor(u-r);i<=u+r;i++){
        const d=((i+.5-u)**2+(j+.5-v)**2)/(r*r);
        if(d>=1)continue;
        const k=4*(j*n+i),a=1-d;
        // Weathered apron, fresh basalt, channel and a diffuse ash margin.
        data[k]=Math.max(data[k],Math.min(255,Math.max(0,a-.34)*530));
        if(young){
          data[k+1]=Math.max(data[k+1],Math.max(0,a-.47)*480);
          data[k+2]=Math.max(data[k+2],a**5*255);
        }
        data[k+3]=Math.max(data[k+3],a*255);
      }
    }
    function run(x,y,angle,width,young,steps,split){
      let h=height(x,y);
      for(let s=0;s<steps;s++){
        let best=Infinity,next;
        const drift=(rnd()-.5)*.49;
        for(let k=-2;k<=2;k++){
          const a=angle+drift+k*.38,xx=x+125*Math.sin(a),yy=y+125*Math.cos(a);
          const z=height(xx,yy),score=z+k*k*7;
          if(score<best){best=score;next=[xx,yy,a,z]}
        }
        const [xx,yy,a,z]=next;
        if(z>=h||Math.hypot(xx,yy)>7100)break;
        const w=width*(.60+.65*sstep(130,12,h-z))*(.76+.41*rnd())*sstep(steps+4,steps*.53,s);
        spread(xx,yy,Math.max(104,w),young);
        if(z<=0)break;
        if(split&&s>7&&h-z<84&&rnd()<.22){
          split=false;
          run(xx,yy,a+(rnd()<.5?-1:1)*1.12,width*.58,young,steps-s-1,false);
        }
        x=xx;y=yy;angle=a;h=z;
      }
    }
    for(let f=0;f<10;f++){
      const a=(f+rnd())*Math.PI/5;
      run(350*Math.sin(a),350*Math.cos(a),a,195+192*rnd(),f%2===0,20+Math.floor(39*rnd()),true);
    }
  });
  return data;
}
// ==== LAVA FIELDS END
// Recovery after a stalled shader build. Keep terrain geometry and flight physics
// identical, but compile a simpler surface material and derive slopes from the hit points.
const SKY_FS=`#version 300 es
${cv.dataset?.simpleSky==='1'?'#define SIMPLE_SKY':''}
precision highp float;
in vec2 vNdc;layout(location=0) out vec4 o;
uniform vec3 uR,uU,uF,uSun;uniform vec2 uTan;uniform float uFc;
uniform vec3 uPc;uniform float uPcc,uPR,uAR;uniform mat3 uProt;uniform vec3 uPdet;uniform sampler2D uCity;
uniform vec4 uCityTiles[${CITIES.length}];
uniform highp sampler2D uWorld;uniform sampler2D uClim;uniform vec2 uGen;uniform float uTcc;uniform vec4 uSites[4];uniform int uNS;uniform vec3 uPadE,uPadS,uPadK;uniform highp sampler2D uDepth;uniform float uUseDepth;
uniform float uIv;uniform vec3 uMc;uniform float uMcc,uMR;uniform vec3 uMdet;uniform vec2 uMrot;uniform float uCcc,uCR,uCT,uPix,uSPx;uniform vec3 uPadL;
uniform highp sampler2D uSelM,uSelD,uSelE;uniform float uSelOn,uMtcc,uSelDOn,uSelPre;uniform highp sampler2DArray uCache,uZmax;uniform float uCacheOn,uShOn;uniform vec3 uCq[7],uCc[7],uCe[7],uCn[7],uZA[7],uZs[7];uniform vec4 uCl[7];   // (Q91) Selene's map (E, M, U); its relief is drawn when on; uMtcc = |C|²−(R+top)², in float64
uniform sampler2D uCov,uShd;uniform vec3 uCv0,uCvE,uCvN;uniform float uCvX,uVk,uVD,uVs,uVv;uniform highp sampler2D uSlabA,uSlabB;
uniform sampler2D uAtlas;uniform float uAtl;   // the map's atlas overlay (terrain session): colour + opacity, equirectangular like uCity
uniform vec3 uGx,uGc,uGt;uniform vec4 uGp,uGs,uGn;uniform samplerCube uGalC;uniform float uGalE,uStT,uStK;uniform sampler2D uTrL;uniform vec4 uPlnD[6],uPlnC[6];uniform int uNPl;
const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6);const float BM=5e-6,HR=${TELLUS.H.toFixed(1)},HM=${(TELLUS.H*1200/5600).toFixed(1)},SUNI=22.;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float hp(vec3 i,float P){return h3(mod(i,P));}
float pn(vec3 x,float P){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hp(i,P),hp(i+vec3(1,0,0),P),f.x),mix(hp(i+vec3(0,1,0),P),hp(i+vec3(1,1,0),P),f.x),f.y),
            mix(mix(hp(i+vec3(0,0,1),P),hp(i+vec3(1,0,1),P),f.x),mix(hp(i+vec3(0,1,1),P),hp(i+vec3(1,1,1),P),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
// near-field detail: periods divide 1000 m, so the CPU can re-centre the origin every km without a seam
float detail(vec3 l){return .4*pn(l/25.,40.)+.3*pn(l/5.,200.)+.2*pn(l,1000.)+.1*pn(l*4.,4000.);}
float crat(vec3 p){vec3 i=floor(p),f=fract(p);float r=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),c=i+o;
  vec3 j=vec3(h3(c),h3(c+17.3),h3(c+41.9));float rad=.18+.3*h3(c+5.1),k=length(o+j-f)/rad;
  r+=k<1.?(k*k-.75)*.6:(k<1.4?(1.4-k)*.5:0.);}return r;}
// ray from the camera (origin) vs sphere centred at C; cc=|C|^2-R^2 comes from the CPU in float64
vec2 sph(vec3 C,float cc,vec3 d){float b=dot(d,C),D=b*b-cc;if(D<0.)return vec2(-1.,-2.);float s=sqrt(D),t0,t1;
 if(b>0.){t1=b+s;t0=cc/t1;}else{t0=b-s;t1=abs(t0)>1e-9?cc/t0:0.;}return vec2(t0,t1);}
// (Q322, BEAUTY B6.2) the air's transmittance from radius r along a direction of cosine mu to the top of the air, baked
// once (TRL_TEX, Bruneton's (r, mu) layout: rho = the distance to the horizon, d = to the top of the air). It replaces six
// steps per call in sunTrans and scatter's 12 × 4 inner loop, and is far more exact at grazing sun (the six steps spanned
// up to 1,100 km): the terminator's reds. Below the horizon the ground hides the sun, faded over the sun's half-width.
vec3 trL(float r,float mu){if(r>=uAR)return vec3(1.);float H=sqrt((uAR-uPR)*(uAR+uPR)),rho=sqrt(max((r-uPR)*(r+uPR),0.)),c=(uAR-r)*(uAR+r),s=sqrt(max(c+r*r*mu*mu,0.));
 float d=mu>=0.?c/max(r*mu+s,1e-3):s-r*mu,dn=uAR-r,dx=rho+H,xm=clamp((d-dn)/max(dx-dn,1e-3),0.,1.),xr=rho/H;
 return textureLod(uTrL,vec2(.5/256.+xm*(255./256.),.5/64.+xr*(63./64.)),0.).rgb*smoothstep(-rho/r-.005,-rho/r,mu);}
vec3 sunTrans(vec3 p){if(uAR<=0.)return vec3(1.);float r=length(p);return trL(r,dot(p,uSun)/r);}
vec3 scatter(vec3 d,float tMax,out vec3 trans){
 trans=vec3(1.);if(uAR<=0.)return vec3(0.);
 vec2 ta=sph(uPc,dot(uPc,uPc)-uAR*uAR,d);if(ta.y<0.||ta.x>ta.y)return vec3(0.);
 float t0=max(ta.x,0.),t1=min(ta.y,tMax);if(t1<=t0)return vec3(0.);
 // (Q352, PLAYTEST #87) each pixel's 12 steps start at its own offset (interleaved gradient noise): with the same offset
 // everywhere, the count of steps in the planet's shadow changed one at a time across the terminator and drew bands.
 // (Q250) Only from high up: from low in the air the first step (tens of km) spans most of the air's density, so the
 // offset drew a fixed diagonal hatch over the whole day sky; under 15 km every pixel starts mid-step as before.
 // (Q392, PLAYTEST #89) And only on rays that cross the planet's shadow (its start, middle and end not all lit or all
 // dark): elsewhere the offset only added noise to the haze (the limb from orbit: std 3.9 → 1.4 grey levels)
 vec3 q0=d*t0-uPc,q1=d*(.5*(t0+t1))-uPc,q2=d*t1-uPc;float b0=dot(q0,uSun),b1=dot(q1,uSun),b2=dot(q2,uSun);
 float s0=b0<0.&&dot(q0,q0)-b0*b0<uPR*uPR?1.:0.,s1=b1<0.&&dot(q1,q1)-b1*b1<uPR*uPR?1.:0.,s2=b2<0.&&dot(q2,q2)-b2*b2<uPR*uPR?1.:0.;
 float ds=(t1-t0)/12.,odR=0.,odM=0.,jt=mix(.5,fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),smoothstep(15e3,50e3,length(uPc)-uPR)*step(.5,abs(s0-s1)+abs(s1-s2)));vec3 sR=vec3(0.),sM=vec3(0.);
 for(int i=0;i<12;i++){float t=t0+(float(i)+jt)*ds;vec3 p=d*t-uPc;float r=length(p),h=r-uPR;
  float dR=exp(-h/HR)*ds,dM=exp(-h/HM)*ds;odR+=dR;odM+=dM;
  float b=dot(p,uSun);if(b<0.&&r*r-b*b<uPR*uPR)continue;
  vec3 att=exp(-(BR*odR+BM*1.1*odM))*trL(r,b/r);sR+=att*dR;sM+=att*dM;}   // (Q322) toward the sun from the table
 trans=exp(-(BR*odR+BM*1.1*odM));
 float mu=dot(d,uSun),g=.76,pR=3./(16.*3.14159)*(1.+mu*mu),pM=3./(8.*3.14159)*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
 // (Q322, BEAUTY B6.2; Q407, PLAYTEST #103: a quarter as bright, a faint line) airglow: oxygen's green line from a thin layer ~85 km up, only where the layer is in the night. A
 // ray grazing the layer looks along ~20× its thickness (a line on the night limb); one that looks down crosses it once
 float tc=dot(d,uPc),ag;vec3 pt=d*clamp(tc,t0,t1)-uPc;float hm=length(pt)-uPR;
 if(tc>t1)ag=.05;else ag=hm>=85e3?exp(-pow((hm-85e3)/5e3,2.)):mix(.05,1.,exp(-(85e3-hm)/3e3));
 vec3 glow=vec3(.3,1.,.4)*.003*ag*smoothstep(.05,-.2,dot(normalize(pt),uSun))*trans;
 return SUNI*(sR*BR*pR+sM*BM*pM)+glow;}
// ---- the ground (terrain session): the same height the physics uses. A baked 512×256 map (uWorld: base height,
// ruggedness, volcanism, salt), read with texelFetch and our own bilinear so the arithmetic matches the CPU's, plus
// procedural detail on an integer hash (bit-identical lattice values on both sides). uClim: temperature and wetness.
// sst is smoothstep that allows reversed edges (GLSL's smoothstep is undefined for edge0 >= edge1; the CPU's isn't).
float sst(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
uint ihu(ivec3 p){uint h=uint(p.x)*0x8da6b343u^uint(p.y)*0xd8163841u^uint(p.z)*0xcb1ab31fu;h^=h>>16u;h*=0x7feb352du;h^=h>>15u;h*=0x846ca68bu;h^=h>>16u;return h;}
float ih(ivec3 p){return float(ihu(p)>>8u)/16777216.;}
float tn(vec3 x){vec3 fl=floor(x),f=x-fl;ivec3 i=ivec3(fl);f=f*f*(3.-2.*f);
 float a=ih(i),b=ih(i+ivec3(1,0,0)),c=ih(i+ivec3(0,1,0)),d=ih(i+ivec3(1,1,0)),e=ih(i+ivec3(0,0,1)),g=ih(i+ivec3(1,0,1)),h=ih(i+ivec3(0,1,1)),k=ih(i+ivec3(1,1,1));
 float x1=a+(b-a)*f.x,x2=c+(d-c)*f.x,x3=e+(g-e)*f.x,x4=h+(k-h)*f.x,y1=x1+(x2-x1)*f.y;return y1+(x3+(x4-x3)*f.y-y1)*f.z;}
// the quarter-resolution pre-pass marched the terrain already: start just short of the nearest hit among this pixel's
// coarse neighbours (3×3 covers a silhouette edge), so the full-resolution march only has the last few metres to do.
// (Q445, Q419) none of them hit: −1, and the march returns sky at once. Marching from 0 there, a ray grazing the horizon
// ran out of steps and was called a hit: 1-px lines of far ground in the sky (black at night, grey lenses by day)
float coarseStart(){if(uUseDepth<.5)return 0.;ivec2 c=ivec2(gl_FragCoord.xy)/2,sz=textureSize(uDepth,0);float m=1e30;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)m=min(m,texelFetch(uDepth,clamp(c+ivec2(x,y),ivec2(0),sz-ivec2(1)),0).x);return m>1e29?-1.:max(m*.985-1.,0.);}   // (Q91) a hit within a metre is a start at 0, not the −1 of no hit
// atan2 to ~1e-7 rad: the built-in is an approximation good to ~1e-5, which moves the texel lookup enough to put the GPU's
// ground tens of centimetres (metres, on steep slopes) off the CPU's. Range-reduced to |a| ≤ tan(π/8), then the series.
float patan(float y,float x){float ax=abs(x),ay=abs(y),a=min(ax,ay)/max(max(ax,ay),1e-30),off=0.;if(a>.41421356){a=(a-1.)/(a+1.);off=.78539816;}
 float q=a*a,r=a*(1.+q*(-.33333333+q*(.2+q*(-.14285714+q*(.11111111+q*(-.09090909+q*(.07692308-q*.06666667)))))))+off;
 if(ay>ax)r=1.5707963-r;if(x<0.)r=3.1415927-r;return y<0.?-r:r;}
vec2 wUV(vec3 g){return vec2(patan(g.z,g.x)/6.2831853+.5,patan(g.y,length(g.xz))/3.1415927+.5);}
// quadratic B-spline over 3×3 texels, as wSpl on the CPU (continuous slope: no lighting facets at texel edges); unrolled
vec4 wRow(int j,int ix,vec3 w){return texelFetch(uWorld,ivec2((ix+${WTW*2-1})%${WTW},j),0)*w.x+texelFetch(uWorld,ivec2((ix+${WTW*2})%${WTW},j),0)*w.y+texelFetch(uWorld,ivec2((ix+${WTW*2+1})%${WTW},j),0)*w.z;}
vec4 wTexUV(vec2 u0){vec2 uv=u0*vec2(${WTW}.,${WTH}.)-.5,c=floor(uv+.5),t=uv-c;int ix=int(c.x),iy=int(c.y);
 vec3 wx=vec3(.5*(.5-t.x)*(.5-t.x),.75-t.x*t.x,.5*(.5+t.x)*(.5+t.x)),wy=vec3(.5*(.5-t.y)*(.5-t.y),.75-t.y*t.y,.5*(.5+t.y)*(.5+t.y));
 return wRow(clamp(iy-1,0,${WTH-1}),ix,wx)*wy.x+wRow(clamp(iy,0,${WTH-1}),ix,wx)*wy.y+wRow(clamp(iy+1,0,${WTH-1}),ix,wx)*wy.z;}
vec4 wTex(vec3 g){return wTexUV(wUV(g));}
vec3 toGen(vec3 pf){return vec3(uGen.x*pf.x+uGen.y*pf.z,pf.y,-uGen.y*pf.x+uGen.x*pf.z);}
// k = how many octaves (fractional: the last one fades in). The CPU always uses all 9; the GPU drops the ones finer
// than a pixel, and while marching high above the ground it uses fewer still and pays for them with a height bound.
uniform float uRockHi;
// Same offset as hgtGen. Reuse the cone direction when shading the flanks.
vec3 ventOffset(vec3 x){
 ivec3 i=ivec3(floor(x));
 return fract(x)-.25-.5*vec3(ih(i+ivec3(0,0,78)),ih(i+ivec3(0,0,79)),ih(i+ivec3(0,0,80)));
}
// At flying distances replace the circular step with two slopes meeting in a broken crest.
// The fade uses a continuous estimate of distance, so it never inherits the old step.
// Within the boulder field the terrain matches the original landing and tape surface.
uniform vec4 uRimEye; // camera in the generator frame, w = enabled (off in terrainProbe)
float ventProfile(vec3 g,vec3 x,vec3 offset,float d,float ground,float rise){
 float side=(1.-d)*(1.-d);
 float legacy=side*(d<.12?.6+3.*d:1.);
 if(d>=.36||uRimEye.w==0.)return legacy;
 float dist=length(g*(uPR+ground+rise*min(side,.6+1.48*d))-uRimEye.xyz);
 float fade=sst(170.,840.,dist)*sst(.36,.175,d);
 if(fade==0.)return legacy;
 // Per-vent bends, smaller cuts across the crest, and a breach on one side.
 vec3 p=offset*4.,phase=floor(x)*.71;
 vec3 fold=sin(phase+mat3(22.,-37.,57.,-31.,19.,41.,9.,28.,-32.)*p);
 float cut=.5+.29*sin(dot(p,vec3(108.,-74.,85.))+phase.x+fold.y)
              +.21*sin(dot(p,vec3(68.,153.,-92.))+phase.y);
 float bend=.013*fold.x+.009*fold.y+.005*fold.z+.005*(cut-.5);
 float rim=sst(.018,.095,d);
 float radius=d+.48*rim*bend;
 float flank=(1.-radius)*(1.-radius);
 float bowl=.60+1.48*radius;
 float notch=sst(.15,.92,fold.y)*sst(-.35,.65,fold.x);
 float crest=min(flank,bowl)-.012*pow(max(0.,1.-abs(flank-bowl)/.048),2.);
 crest+=rim*(.007*fold.z+.006*(cut-.5)-.014*notch);
 return mix(legacy,crest,fade);
}
// The painted ice stream and the cut in the height field share a centreline.
// x is signed across the valley, y is the broad meander.
vec2 fjordField(vec3 g){
 const float F1=${FJ1.toFixed(5)},F2=${FJ2.toFixed(5)};
 float wv=tn(vec3(g.x*F1,g.y*F1+5.,g.z*F1))-.5;
 return vec2(tn(vec3(g.x*F2+wv*3.,g.y*F2,g.z*F2+wv*3.))-.5,wv);
}
// Break the smooth lip of a drowned glacial trough. Deepen the banks,
// leaving the original channel and any deeper water open. Separate
// scales pick out coves, resistant fins and narrow joints in those fins.
uniform vec4 uFjordCraft; // craft in generator metres, w zero in probes and A/B
float fjordCut(float bank,float strength,float h,float reach,float broad,float block,float crack){
 float edge=sst(.012,.034,bank)*sst(.091,.066,bank);
 float shore=sst(760.,230.,h)*sst(-205.,-40.,h);
 float cove=sst(.24,.85,broad+.21*(block-.5));
 float joint=sst(.22,.018,abs(block-.46+.16*(crack-.5)));
 float bite=20.+168.*cove+115.*joint*(.12+.88*sst(426.,230.,h))+49.*(crack-.5);
 return strength*edge*reach*shore*max(bite,0.);
}
float hgtG(vec3 g,vec2 uv,float k,out float m){vec4 w=wTexUV(uv);m=w.y;float e0=w.x,v=w.z,sf=w.w,lat=abs(g.y);
 float e=e0>3500.?3500.+(e0-3500.)*.5:e0,f=${HF0.toFixed(5)},a=1.,rid=0.,hil=0.,wgt=1.;
 // Fade the ridge itself. Interpolating n toward .5 first created a full ridge just before an octave vanished.
 for(int i=0;i<9;i++){float q=clamp(k-float(i),0.,1.);if(q<=0.)break;float n=tn(g*f+vec3(11.3,3.7,7.1)),r=1.-abs(2.*n-1.);r*=r*wgt;wgt=clamp(r*1.6,0.,1.);rid+=a*q*r;hil+=a*q*(n-.5);f*=2.03;a*=.5;}
 const float AN=1.99609375;
 e+=((m*${RIDGE_A}.+120.)*rid/AN*1.3-m*${VALLEY}.+(380.+500.*sst(900.,0.,abs(e0)))*hil/AN*(1.-m*.5))*(1.-.9*sf);
 float gl=sst(.66,.82,lat)*sst(.08,.35,m)*sst(1800.,400.,e0);
 float bank=0.;
 if(gl>0.){
  bank=abs(fjordField(g).x);
  e-=gl*1500.*(1.-sst(.01,.06,bank));
 }
 if(v>.15){vec3 x=g*${VOLF.toFixed(5)},fl=floor(x);ivec3 i=ivec3(fl);
  if(ih(i+ivec3(0,0,77))<.55){
   vec3 offset=ventOffset(x);float dd=length(offset)*4.;
   if(dd<1.){
    float rise=v*(1800.+1600.*ih(i+ivec3(0,0,81)));
    e+=rise*ventProfile(g,x,offset,dd,e,rise);
   }
  }
 }
 // The coarse search can skip a subtractive cut. Resolve it at the
 // surface, after adding the cone, to protect the actual contact point.
 if(uFjordCraft.w>.5&&k>3.&&bank>.012&&bank<.091&&e<760.&&e> -205.){
  vec3 p=g*uPR,surface=p+g*max(e,0.);
  float dist=min(length(surface-uRimEye.xyz),length(surface-uFjordCraft.xyz));
  float reach=sst(460.,1450.,dist)*sst(280000.,96000.,length(p-uRimEye.xyz));
  if(reach>0.){
   float broad=tn(p/534.),block=tn(p/211.),crack=tn(p/79.);
   e-=fjordCut(bank,gl,e,reach*sst(3.,4.,k),broad,block,crack);
   m=max(m,.94); // shorten march steps at the cliff face
  }
 }
 return e;}
// the nearest pad's own ground (QUEUE Q105): sim/world.js siteShape, term for term (change both). q = (east, south) in
// metres in the pad's frame; uPadK = its school, how far the ground falls (m, negative), wet (1: the fall reaches the sea)
float siteShapeG(vec2 q){float x=q.x,z=q.y,ax=abs(x),r=length(q),k=uPadK.x,lo=uPadK.y,H=0.;if(r>=${SHAPE_R}.||k<1.5)return 0.;
 if(k<2.5){float we=x<0.?1.:0.,A=max((1.-sst(17.,mix(110.,44.,we),ax))*max(1.-sst(15.,mix(80.,32.,we),ax),sst(-11.2,-45.,z)),sst(-45.,-140.,z))*sst(-10.5,-11.2-24.*sst(16.,30.,ax),z);
  H=(4.6+8.*sst(-11.,-34.,z)+30.*sst(-40.,-260.,z))*A*(1.-sst(-700.,-1400.,z));}
 else if(k<3.5){if(uPadK.z>.5)H=lo*sst(0.,90.,z-380.+10.*sin(x*.019));}
 else if(k<4.5)H=(9.*sst(-12.,-64.,z)+28.*sst(-64.,-280.,z))*(1.-sst(-700.,-1400.,z))+lo*sst(0.,160.,max(z-45.,x-70.));
 else{float w=10.*sin(z*.021)+7.*sin(x*.033+z*.017);H=lo*sst(0.,70.,length(max(vec2(ax,z)-110.+w,0.))-40.);}
 return H*(1.-sst(1100.,${SHAPE_R}.,r));}
vec2 padXZ(vec3 pf){vec3 d=pf-uSites[0].xyz;return vec2(dot(d,uPadE),dot(d,uPadS))*uPR;}
// height at a planet-fixed direction, with the pad levelled (as terrainH on the CPU)
// the launch pads near the camera (up to 4, xyz = unit vector, w = pad height) are levelled as terrainH levels them all;
// the nearest (uSites[0]) also gets its own ground (siteShapeG), which can rise above the climate texel's bound (ub)
// and is steeper than lowland (m = 1: the march takes shorter steps there)
float terr(vec3 pf,float k,out float m,out float ub){m=0.;vec3 g=toGen(pf);vec2 uv=wUV(g);ub=textureLod(uClim,uv,0.).z;
 float dmin=1e30,hs=0.;int ni=0;for(int i=0;i<4;i++){if(i>=uNS)break;float dd=length(pf-uSites[i].xyz)*uPR;if(dd<dmin){dmin=dd;hs=uSites[i].w;ni=i;}}
 if(ni==0&&dmin<${SHAPE_R}.&&uPadK.x>1.5){ub=max(ub,hs+50.);m=1.;return hs+siteShapeG(padXZ(pf));}
 if(dmin<2000.)return hs;float h=hgtG(g,uv,k,m);return dmin>4500.?h:h+(hs-h)*(1.-sst(2000.,4500.,dmin));}
float terr(vec3 pf,float k){float m,ub;return terr(pf,k,m,ub);}
// octaves worth drawing at a footprint fw (m per pixel): the finest kept has a wavelength of at least two pixels
float octF(float fw){return clamp(log2(25000./(2.*max(fw,.5)))/1.0215+1.,1.,9.);}
// On High let a narrow field of view resolve distant crags. Keep the cheaper distance
// cap on Low and when each pixel already spans a hillside.
float octT(float t,float fw){
 float cap=clamp(9.-1.2*log2(max(t,1.)/2000.),5.,9.);
 return min(octF(fw),mix(cap,9.,uRockHi*sst(135.,20.,fw)));}
// A grazing ray may follow the near slope for hundreds of metres.
// Keep the first samples conservative. Raise the minimum stride with
// distance, using a slower rate of growth over distant terrain.
uniform float uHorizon;
// One centre and two offsets. A uniform bound keeps the D3D compiler
// from expanding the entire terrain function once per slope sample.
uniform int uSlopeSamples;
float terrainStride(float t,int i,float boost){
 float base=.004*t+.25;
 if(i<10||boost<=0.)return base;
 float advance=max(min(55.,1.6+.053*t),.026*t);
 return max(base,advance*boost);
}
// march the ray through the shell of possible terrain (sea level to R+uTop). Returns the hit distance (1e30 = none)
// and the height there (negative: the sea surface over that depth). Altitude along the ray uses cc from the CPU in
// float64, (t²−2tb+cc)/(|p|+R), so it stays centimetre-accurate even a few metres above the ground.
float march(vec3 d,out float hh,float tS){hh=0.;if(tS<0.)return 1e30;vec2 sh=sph(uPc,uTcc,d);if(sh.y<0.||sh.x>sh.y||(uTcc>0.&&sh.x<0.))return 1e30;
 float b=dot(d,uPc),t=max(max(sh.x,0.),tS),t1=sh.y,tp=t,k=2.;vec2 sea=sph(uPc,uPcc,d);float ts=(uPcc>0.&&sea.x>0.)?sea.x:1e30;t1=min(t1,ts);
 // Without the depth pre-pass one march has to cover the whole distance.
 float boost=uHorizon*(uSelPre<.5&&uUseDepth<.5?2.:1.);
 float ub=0.,m=0.;
 // At a silhouette the nearest depth neighbour can be the foreground,
 // even when this ray has to cross the whole valley. Let those rays
 // continue. Most rays exit well before the original 64 steps.
 int budget=64+int(uHorizon*(uSelPre>.5?32.:88.));
 // Keep the search, terminal sample and five bisections at one terrain call site.
 // D3D inlines the entire height field at each site, even for mutually exclusive exits.
 int refine=0;bool crossed=false;
 for(int i=0;i<budget+5;i++){
  bool bis=refine>0,last=!bis&&(crossed||i>=budget),atSea=last&&t>=t1;
  if(atSea&&ts>=1e29)return 1e30;
  float tt=bis?.5*(tp+t):(atSea?ts:t);
  vec3 p=d*tt-uPc;float rl=length(p),alt=(tt*tt-2.*tt*b+uPcc)/(rl+uPR);
  vec3 up=p/rl,pf=uProt*(last?normalize(p):up);float cs=max(-dot(d,up),0.);
  // Skip terrain while clearly above the local climate bound.
  if(!bis&&!last&&alt>ub&&i>0){
   tp=t;t+=(alt-ub)/(cs+.7)+.002*t+.5;k=2.;vec3 pq=uProt*normalize(d*t-uPc),g=toGen(pq);
   ub=textureLod(uClim,wUV(g),0.).z;
   if(uPadK.x>1.5&&uNS>0&&length(pq-uSites[0].xyz)*uPR<${SHAPE_R}.)ub=max(ub,uSites[0].w+50.);
   crossed=t>=t1;continue;
  }
  float kF=octT(tt,(bis||last)?tt*uPix:tt*uPix/max(cs,.08)),kk=(bis||last)?kF:min(k,kF);
  float h=terr(pf,kk,m,ub);
  if(last){
   // Keep coarse seeds and rays headed for the sea, reject clear misses above the limb.
   if(!atSea&&uSelPre<.5&&ts>1e29&&alt-h>max(5.,2.*tt*uPix))return 1e30;
   hh=h;return tt;
  }
  if(bis){
   if(alt<h){t=tt;hh=h;}else tp=tt;
   refine--;if(refine==0){if(t<ts&&hh<0.)hh=0.;return t;}
   continue;
  }
  float bnd=kk<kF-.01?(m*${(RIDGE_A*1.3/2).toFixed(0)}.+300.)*exp2(1.-kk):0.,dh=alt-h-bnd;
  if(alt>ub){tp=t;t+=(alt-ub)/(cs+.7)+.002*t+.5;}
  else if(dh<0.){if(bnd>0.)k=kF;else{refine=5;hh=h;}continue;}
  else{tp=t;t+=max(dh/(cs+.22+.8*m),terrainStride(t,i,boost));k=clamp(log2((m*${(RIDGE_A*1.3/2).toFixed(0)}.+300.)/max(dh,.5))+2.,2.,9.);}
  crossed=t>=t1;
 }
 return 1e30;}
// ---- (Q91, GROUND.md G3) Selene's ground: sim/ground.js's seleneH term for term, on the same integer hash (change
// both; terrain-probe.js's selProbe checks it on the GPU). The map: uSelE (E the base height, alone, so the spline's nine
// fetches are 4 bytes each) read as mapSpl reads it, and uSelM (x M the mare mask, y U a bound: E's max over ±2 texels)
// read at the nearest texel as mapNear; then the crater bands as craterBands: the same cube cells, the
// same dice, the same profile (craterProf). ptanG is the CPU's ptan, so the craters sit where the physics has them.
${SEL_GL.glsl}
vec3 selF(vec3 v){return vec3(uMrot.x*v.x-uMrot.y*v.z,v.y,uMrot.y*v.x+uMrot.x*v.z);}   // inertial → Selene's own frame (toPF)
vec3 selI(vec3 v){return vec3(uMrot.x*v.x+uMrot.y*v.z,v.y,-uMrot.y*v.x+uMrot.x*v.z);}   // and back (fromPF)
vec2 sUV(vec3 u){return vec2(patan(u.z,u.x)/6.2831853+.5,patan(u.y,length(u.xz))/3.1415927+.5)*vec2(1024.,512.)-.5;}
float sRow(int j,int ix,vec3 w){return texelFetch(uSelE,ivec2((ix+2047)%1024,j),0).x*w.x+texelFetch(uSelE,ivec2((ix+2048)%1024,j),0).x*w.y+texelFetch(uSelE,ivec2((ix+2049)%1024,j),0).x*w.z;}
float sSpl(vec3 u){vec2 uv=sUV(u),c=floor(uv+.5),t=uv-c;int ix=int(c.x),iy=int(c.y);
 vec3 wx=vec3(.5*(.5-t.x)*(.5-t.x),.75-t.x*t.x,.5*(.5+t.x)*(.5+t.x)),wy=vec3(.5*(.5-t.y)*(.5-t.y),.75-t.y*t.y,.5*(.5+t.y)*(.5+t.y));
 return sRow(clamp(iy-1,0,511),ix,wx)*wy.x+sRow(clamp(iy,0,511),ix,wx)*wy.y+sRow(clamp(iy+1,0,511),ix,wx)*wy.z;}
vec4 sNear(vec3 u){vec2 uv=sUV(u);return texelFetch(uSelM,ivec2((int(floor(uv.x+.5))+1024)%1024,clamp(int(floor(uv.y+.5)),0,511)),0);}   // (M, U, M's max near) at the texel u falls in
float ptanG(float x){float q=x*x;return x*(135135.-17325.*q+(378.-q)*q*q)/(135135.-62370.*q+(3150.-28.*q)*q*q);}
float gcProf(float k,float d,float rim,float p,float kf,float pk,float w){float kk=k<=kf?0.:(k-kf)/(1.-kf),a=-d+(d+rim)*(kk>0.?pow(kk,p):0.);
 if(pk>0.&&k<.18){float q=1.-(k/.18)*(k/.18);a+=pk*q*q;}
 float kc=max(k,.3),b=rim/(kc*kc*kc)*(1.-sst(1.3,${GR_REACH},k));if(w<=0.)return min(a,b);
 float t=clamp(.5+.5*(b-a)/w,0.,1.);return b+(a-b)*t-w*t*(1.-t);}
float gcH(float r,float D,float Dt,float fr,float lob){if(r>=${GR_REACH})return 0.;bool s=D<Dt;
 float d=(s?.2*D:.138*Dt*pow(D/Dt,.301))*(.5+.5*fr),rim=(s?.036*D:.042*Dt*pow(D/Dt,.399))*(.35+.65*fr)*lob;
 return gcProf(r,d,rim,s?${GR_EXP}:2.,s?0.:.35,D>1.4*Dt?.5*d:0.,rim*(.1+1.4*(1.-fr)));}
float sFresh;   // set by selBands: how fresh the freshest crater under the point is, by how far inside its rim (shading)
// nb bands, fractional: the last one counts by its fraction (level of detail; the CPU always has all six). A face is
// worked in its own coordinates q (q.x along the face's axis, q.y and q.z its two in-plane axes, GR_FACE's order) by
// swizzles, not by indexing a vector with a loop variable: the D3D compiler unrolls every loop that does that
float selBands(vec3 u,float nb){float h=0.,mx=sNear(u).z;sFresh=0.;   // mx: no mare near, no thinning for bands 2 and finer
 for(int ax=0;ax<3;ax++){vec3 q=ax==0?u:ax==1?u.yxz:u.zxy;if(abs(q.x)<SBUA0)continue;float sg=q.x>0.?1.:-1.;int f=ax*2+(q.x>0.?0:1);
  float A=1.2732395*patan(q.y,abs(q.x)),B=1.2732395*patan(q.z,abs(q.x));   // the face's cell coordinates, once for all bands
  for(int b=0;b<6;b++){float wb=clamp(nb-float(b),0.,1.);if(wb<=0.)break;int n=SBN[b];float fn=float(n),mg=3./fn;if(abs(q.x)<SBUA[b]||abs(A)>1.+mg||abs(B)>1.+mg)continue;
   float Dhi=SBHI[b],Dlo=SBLO[b],iL=1./(Dlo*Dlo),iH=1./(Dhi*Dhi),lam=SBLAM[b];int ci=int(floor((A+1.)*.5*fn)),cj=int(floor((B+1.)*.5*fn));
   for(int c=0;c<9;c++){int i=ci+c/3-1,j=cj+c%3-1;if(i<0||j<0||i>=n||j>=n)continue;
    int key=f*65536+i,zz=j*8+b*131072;if(ih(ivec3(key,zz,7001))>=lam)continue;
    vec3 cq=normalize(vec3(sg,ptanG(((float(i)+ih(ivec3(key,zz,7002)))/fn*2.-1.)*.78539816),ptanG(((float(j)+ih(ivec3(key,zz,7003)))/fn*2.-1.)*.78539816)));
    vec3 dv=q-cq;float D=1./sqrt(iL-ih(ivec3(key,zz,7004))*(iL-iH)),l2=dot(dv,dv),rr=${GR_REACH*.5}*D/SR;if(l2>=rr*rr)continue;
    float th=ih(ivec3(key,zz,7005));if(th<${GR_MARE_THIN}&&(b<2||mx>.05)&&th<${GR_MARE_THIN}*sst(.05,.5,sNear(ax==0?cq:ax==1?cq.yxz:cq.yzx).x))continue;   // fewer on the young plains (selThin)
    float e=ih(ivec3(key,zz,7007)),ea=ih(ivec3(key,zz,7008))-.5,eb=ih(ivec3(key,zz,7009))-.5,en=length(vec2(ea,eb)),sq=(dv.y*ea+dv.z*eb)/(en>0.?en:1.),
     r=sqrt(l2+.69*e*e*sq*sq)*SR/(D*.5),la=ih(ivec3(key,zz,7010))-.5,lb=ih(ivec3(key,zz,7011))-.5,ln=length(vec2(la,lb)),sl=sqrt(l2),
     x=(dv.y*la+dv.z*lb)/((ln>0.?ln:1.)*(sl>0.?sl:1.)),fr=ih(ivec3(key,zz,7006));fr=fr*fr*fr;
    h+=wb*gcH(r,D,SDT,fr,1.+.35*x+.2*(2.*x*x-1.));if(r<1.2)sFresh=max(sFresh,wb*fr*(1.-r/1.2));}}}
 return h;}
// Selene's height above R at a point in its own frame (any length), with nb bands
float selH(vec3 pf,float nb){vec3 u=normalize(pf);return sSpl(u)+selBands(u,nb);}
// (G3.5) the near-field cache: selH with all six bands baked around the camera into three levels of a clipmap (SELC: 512²
// at 0.5, 2 and 8 m: 256 m, 1 km, 4 km across), each on its own gnomonic grid (centre direction uCc, axes uCe, uCn, all in
// Selene's frame; uCq the camera from that centre's ground point, in float64 on the CPU). v: a point relative to the
// camera, in Selene's frame. Read bilinear by texelFetch: x the height, y the freshness (sFresh). The finest level that
// holds the point (a texel of margin) answers; none does: false
bool selCache(vec3 v,out vec2 hf){hf=vec2(0.);if(uCacheOn<.5)return false;
 for(int k=0;k<3;k++){if(uCl[k].y<.5)continue;vec3 P=uCq[k]+v;vec2 g=SR*vec2(dot(P,uCe[k]),dot(P,uCn[k]))/(SR+dot(P,uCc[k]))/uCl[k].x+${SELC_N/2-.5};
  if(g.x>1.&&g.y>1.&&g.x<${SELC_N-2}.&&g.y<${SELC_N-2}.){vec2 f=floor(g),t=g-f;ivec2 i=ivec2(f);
   vec2 a=texelFetch(uCache,ivec3(i,k),0).xy,b=texelFetch(uCache,ivec3(i.x+1,i.y,k),0).xy,c=texelFetch(uCache,ivec3(i.x,i.y+1,k),0).xy,e=texelFetch(uCache,ivec3(i.x+1,i.y+1,k),0).xy;
   hf=mix(mix(a,b,t.x),mix(c,e,t.x),t.y);return true;}}
 return false;}
bool sInC;   // set by selHc: the height came from the cache (all six bands)
// Selene's height at a point given relative to the camera (inertial): from the cache when it holds it, else selH
float selHc(vec3 v,float nb){vec2 hc;sInC=selCache(selF(v),hc);if(sInC){sFresh=hc.y;return hc.x;}return selH(selF(v-uMc),nb);}
// (G4, GROUND.md) Selene's cast shadows, from the shadow clipmap (SELZ, unit 7). A ray toward the sun keeps its distance z
// from the line through Selene's centre along the sun (z = |P × s|), and a ground point ahead of it on its great circle
// blocks it when that point stands farther from the line. So per texel of each level the bake keeps Zmax, the largest z
// of the ground from a texel ahead to the level's edge (a running max along the great circle toward the sun: straight
// lines on the gnomonic grid, log₂ N passes), and a point is lit where its own z is larger. z is kept relative to the
// level's centre point (uZA = (c R) × s, uCl.z its length; s the sun at the level's sweep, uZs), so float32 holds centimetres.
// Each level answers with its own ground (its heights, bilinear, where the point is), so a coarse level's shadow isn't
// cast on the point's finer relief; the finest levels have every band. The darkest level's answer wins; a level fades
// out over the outer 15 % of its half-width. v: the point from the camera, up: its direction from the centre, hS: its
// height (both Selene's frame)
float zRel(vec3 B,int k){vec3 A=uZA[k];return(2.*dot(A,B)+dot(B,B))/(length(A+B)+uCl[k].z);}
float selShadow(vec3 v,vec3 up,float hS){float lit=1.;if(uShOn<.5)return 1.;
 for(int k=0;k<7;k++){if(uCl[k].y<.5)continue;vec3 P=uCq[k]+v;vec2 g=SR*vec2(dot(P,uCe[k]),dot(P,uCn[k]))/(SR+dot(P,uCc[k]))/uCl[k].x+${SELC_N/2-.5};
  float ed=min(min(g.x,g.y),${SELC_N-1}.-max(g.x,g.y));if(ed<1.)continue;
  vec2 f=floor(g),t=g-f;ivec2 i=ivec2(f);
  float h=mix(mix(texelFetch(uCache,ivec3(i,k),0).x,texelFetch(uCache,ivec3(i.x+1,i.y,k),0).x,t.x),mix(texelFetch(uCache,ivec3(i.x,i.y+1,k),0).x,texelFetch(uCache,ivec3(i.x+1,i.y+1,k),0).x,t.x),t.y),
   Z=mix(mix(texelFetch(uZmax,ivec3(i,k),0).x,texelFetch(uZmax,ivec3(i.x+1,i.y,k),0).x,t.x),mix(texelFetch(uZmax,ivec3(i.x,i.y+1,k),0).x,texelFetch(uZmax,ivec3(i.x+1,i.y+1,k),0).x,t.x),t.y);
  float z=zRel(cross(P+up*(h-hS),uZs[k]),k),w=.5*uCl[k].x*(max(dot(up,uZs[k]),0.)+.02)+.01;
  lit=min(lit,mix(1.,smoothstep(-w,w,z-Z),smoothstep(.02,.15,ed/${SELC_N/2}.)));}
 return lit;}
// the bands worth drawing at distance t and footprint fw (m per px): a band fades out as its largest crater shrinks from
// 6 to 3 px; all six within 2 km of the camera (the physics' ground), easing to 3 by 20 km
float selNb(float t,float fw){float k=0.;for(int b=0;b<6;b++)k+=clamp(SBHI[b]/(3.*max(fw,.01))-1.,0.,1.);return min(k,clamp(6.-.9*log2(max(t,1.)/2000.),3.,6.));}
// march the ray through Selene's shell (to R + its top), as march() does Tellus's: above the map's bound it skips; below
// it, it steps on the height with only the bands whose rims could reach the ray (the others' rims as a bound), then
// secant steps (Illinois) between the last point above the ground and the first below: two, or one in the pre-pass
// (uSelPre), whose answer only seeds this pass's start (coarseStartS). tS: that start (−1: nothing near; trusted unless
// Selene is only a few pixels across); from it, all the bands from the first step (the ground is near)
float marchS(vec3 d,out float hh,float tS){hh=0.;if(uSelOn<.5)return 1e30;
 if(tS<0.){if(uMR>uPix*4.*length(uMc))return 1e30;tS=0.;}
 vec2 sh=sph(uMc,uMtcc,d);if(sh.y<0.||sh.x>sh.y)return 1e30;
 float b=dot(d,uMc),t=max(max(sh.x,0.),tS),t1=sh.y,tp=t,k=0.,lo=0.,hi=0.,glo=0.,ghi=0.,gp=1e9,hl=0.,kc=6.;int sec=0,ns=uSelPre>.5?1:2;if(tS>0.)k=kc;
 for(int i=0;i<100;i++){float tt=sec>0?hi-ghi*(hi-lo)/min(ghi-glo,-1e-6):t;vec3 p=d*tt-uMc;float rl=length(p),alt=(tt*tt-2.*tt*b+uMcc)/(rl+SR);vec3 up=p/rl,pf=selF(up);float cs=max(-dot(d,up),0.);
  float ub=1e9;if(sec==0)ub=sNear(pf).y+${SEL_GL.all.toFixed(1)};
  if(alt>ub){tp=t;gp=1e9;t+=(alt-ub)/(cs+.7)+.001*t+.5;k=0.;if(t>=t1)break;continue;}
  float kL=selNb(tt,tt*uPix/max(cs,.08)),kF=min(kL,kc),kk=sec>0?kF:min(k,kF),h=selHc(d*tt,kk);hl=h;if(sInC){kL=6.;kF=6.;kk=6.;}   // (G3.5) a cached height has every band
  if(sec>0){float g=alt-h;if(g<0.){hi=tt;ghi=g;glo*=.5;hh=h;}else{lo=tt;glo=g;ghi*=.5;}if(++sec>ns)break;continue;}
  float bnd=0.;for(int j=0;j<6;j++)bnd+=SBRIM[j]*(clamp(kL-float(j),0.,1.)-clamp(kk-float(j),0.,1.));
  float dh=alt-h-bnd;
  if(dh<0.){if(kk<kF){k=kF;continue;}
   hh=h;lo=tp;glo=min(gp,max(t-tp,.01));hi=t;ghi=dh;sec=1;continue;}
  tp=t;gp=dh;t+=max(dh/(cs+.25),max(.006*t+.15,.5*t*uPix/max(cs,.05)));   // over-relaxed (slopes past 14° can be stepped into: the secant finds the ground between), and never under half the pixel's footprint along the ground
  k=0.;float acc=0.;for(int j=5;j>=0;j--){acc+=SBRIM[j];if(acc>.5*dh){k=float(j+1);break;}}   // the bands whose rims could reach the ray next
  if(t>=t1)break;}
 if(sec>0)return clamp(hi-ghi*(hi-lo)/min(ghi-glo,-1e-6),lo,hi);
 // A grazing ray can exhaust its steps well above a basin. Only accept
 // a near miss within a pixel of the ground, or a conservative pre-pass seed.
 if(t>=t1||(uSelPre<.5&&gp>max(1.,tp*uPix)))return 1e30;hh=hl;return t;}
// Selene's hit on this pixel's ray (x the distance, hs the height there): read from the full-resolution pass (PSELD) when
// it ran, so the sky and the moon pass don't march it (without it, as without float targets, Selene is the sphere)
// the pre-pass's start for Selene's full-resolution march: as coarseStart, but 1 % short (the pre-pass ends on a secant estimate)
float coarseStartS(){float m=coarseStart();return m<0.?m:(m+1.)/.985*.99-.5;}
float selHit(out float hs){vec2 v=texelFetch(uSelD,ivec2(gl_FragCoord.xy),0).xy;hs=v.y;return v.x;}
// near field, filtered by the pixel footprint fw (metres): octaves finer than a pixel fade to their mean instead of
// aliasing into streaks at grazing angles
float detailF(vec3 l,float fw){return .4*pn(l/25.,40.)+.3*mix(.5,pn(l/5.,200.),smoothstep(10.,2.5,fw))
 +.2*mix(.5,pn(l,1000.),smoothstep(2.,.5,fw))+.1*mix(.5,pn(l*4.,4000.),smoothstep(.5,.12,fw));}
float sdSeg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
float gline(vec2 x,float per,float w,float fw){vec2 g=abs(fract(x/per)-.5)*per;float e=max(w,fw*.7);return (1.-smoothstep(e*.5,e,min(g.x,g.y)))*min(1.,w/e*1.6);}
// (Q426, Q404) the launch complex, painted onto the ground in the pad's own frame (x east, y south, metres), each school
// its own ground plan under its own buildings (gl.js buildPad): Cape's concrete apron with expansion joints and slabs
// under the tanks (Steppe shares it, with a slab under the assembly hall and its spur); Arsenal's packed-earth yard and
// concrete-slab roads; Coastal's white plaza, the paved rail corridor and the assembly building's forecourt; Mountain's
// asphalt yard below the terraces; Isle's gravel. Then the road out (uRd, uRdN: the site's drive, then the route
// siteRoad found over the ground, out through the fence uGate.z m from the pad to the town that serves the site, uTown:
// x, y, radius, the street grid's angle) and the town itself. Shaped ground (siteShapeG) takes no apron, but the road
// may climb it. Lines filter by the footprint fw, so from the air a road thins to its share of the pixel.
float sdBoxR(vec2 p,vec2 c,vec2 h,float r){vec2 d=abs(p-c)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float fln(float d,float w,float fw){float e=max(w,.5*fw);return (1.-sst(e,e+max(.5*fw,.15),d))*min(1.,w/e);}   // a line of half-width w at distance d, box-filtered
// (Q447) what's lit at night besides the city texture: the villages (farmland) and the site's town (townG) add their
// lamps here, as pools ~5 m across on the streets up close and their mean (~.2 of a lit village) from afar; the night
// term in main adds it with the city lights' warm colour. Reset in main before tellus
float gLit=0.;
float lampPools(vec2 x,float sp,float fw){vec2 f=fract(x/sp)-.5;float p=exp(-dot(f,f)*sp*sp/50.);return mix(p,157./(sp*sp),sst(.15*sp,.6*sp,fw));}
uniform vec2 uRd[32];uniform int uRdN;uniform vec4 uTown;uniform vec3 uGate;
// the road: distance, and the coordinate along it (m) for its markings
float roadD(vec2 x,out float al,out vec2 dir){float d=1e9,acc=0.;al=0.;dir=vec2(1,0);
 for(int i=0;i<31;i++){if(i+1>=uRdN)break;vec2 a=uRd[i],b=uRd[i+1],ba=b-a;float L=length(ba),t=clamp(dot(x-a,ba)/(L*L),0.,1.),e=length(x-a-ba*t);
  if(e<d){d=e;al=acc+t*L;dir=ba/L;}acc+=L;}
 return d;}
vec3 townG(vec2 x,vec3 alb,float fw,int k,out float tm){tm=0.;vec2 d=x-uTown.xy;float R=uTown.z;if(R<=0.||dot(d,d)>2.3*R*R)return alb;
 float ca=cos(uTown.w),sa=sin(uTown.w);vec2 g=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y);
 float rr=length(d)+.5*R*(vn(vec3(x/(.45*R),11.))-.5);tm=sst(1.05*R,.85*R,rr);if(tm<=0.)return alb;
 float B=k==1?110.:k==3?55.:k==5?45.:70.;vec2 c=floor(g/B),f=g-c*B;float hs=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.55);
 float sd=min(min(f.x,B-f.x),min(f.y,B-f.y)),st=fln(sd,4.,fw);   // the streets, 8 m between the blocks
 vec3 r0=k==0?vec3(.09,.085,.08):k==1?vec3(.1,.1,.095):k==2?vec3(.085,.08,.065):k==3?vec3(.14,.06,.04):k==4?vec3(.06,.06,.065):vec3(.15,.15,.145),
  r1=k==0?vec3(.12,.115,.11):k==1?vec3(.085,.09,.085):k==2?vec3(.08,.095,.065):k==3?vec3(.2,.2,.19):k==4?vec3(.14,.065,.045):vec3(.06,.06,.065),gdn=vec3(.06,.09,.035)*(.8+.4*vn(vec3(x/9.,13.)));
 vec3 c2=gdn;float roof=0.,rc=0.;
 if(k==1){vec2 q=f-B*.5;float sl=hs<.5?step(abs(q.y)-8.,0.)*step(abs(q.x),B*.38):step(abs(q.x)-8.,0.)*step(abs(q.y),B*.38);   // Steppe: long apartment slabs
  float sl2=step(abs(abs(hs<.5?q.y:q.x)-30.),6.)*step(abs(hs<.5?q.x:q.y),B*.3);roof=max(sl,sl2);rc=fract(hs*7.);}
 else{vec2 lc=floor(f/(B/3.)),lf=f-lc*(B/3.);float lh=fract(sin(dot(c*3.+lc,vec2(4.1,1.3)))*475.5),hw=B/3.*(.22+.12*lh);   // houses: a roof on most of 3×3 lots
  roof=step(abs(lf.x-B/6.),hw)*step(abs(lf.y-B/6.),hw*1.3)*step(.2,lh);rc=lh;}
 float dens=sst(R,.35*R,rr);if(hs<.1||length(c+.5)<.8||fract(hs*53.7)>dens)roof=0.;   // a park here and there, the square in the middle, fewer houses toward the edge
 c2=mix(gdn,rc<.5?r0:r1,roof);if(length(c+.5)<.8)c2=vec3(.1,.095,.09);
 c2=mix(c2,mix(gdn,mix(r0,r1,hs),k==1?.3:.45)*(.75+.5*hs),sst(.15*B,.5*B,fw));   // from afar: each block's mean (roofs and gardens), so the town is a mottle, not a disc
 c2=mix(c2,vec3(.075,.075,.08),st*mix(.6,1.,dens));
 gLit+=tm*dens*(length(c+.5)<.8?1.6:hs<.1?.15:.4+1.2*fract(hs*31.3))*mix(st,1.,sst(.1*B,.4*B,fw))*lampPools(g,25.,fw)*.2;   // (Q447) street lamps: dim in the parks, brighter on the square, a little brighter or dimmer by block
 return mix(alb,c2,tm);}
// (Q394, PLAYTEST #91) the ground under a city, in the city's own frame (q: metres along its two tangent axes, where
// its buildings stand: cityInst, app/gl.js). The streets are found from the same rules that placed the buildings
// (cityPlan; the constants and ciH, ciN, ciW, the sectors' cuts are its twins): a grid's blocks and avenues, or an old
// core's bent rings, sectors and boulevards. What each block is comes from a table in the city's texture (uAtlas's
// unit, free outside the map: g = class, b = how far out, fetched by block), which also carries the buildings' heights
// (r, 2 m a step) and where the city is (a), both filtered. So: asphalt and pavements, then per class paving, yards,
// roofs and gardens on lots, parks, sheds' yards; the buildings' shadows by a march toward the sun over the heights;
// street lamps at night. From afar the blocks give way to the city's mean, and the lamps to the old glow.
uniform vec3 uCiL,uCiX,uCiZ,uCiU;uniform vec4 uCiP,uCiQ;uniform float uCiK,uCiF;
uniform float uHousing;
uniform vec4 uWindO,uWindX,uWindZ; // local origin + half count, row + spin, cross row + scale
uniform float uFringe;
uniform vec3 uWayBase,uWayX,uWayZ;
uniform int uWayN;
layout(std140) uniform Highway {vec4 uPath[800];};
void highwayGround(vec3 v,float fw,inout vec3 alb,inout float lamps){
 vec2 p=uPR*vec2(dot(v,uWayX),dot(v,uWayZ))/(uPR+dot(v,cross(uWayZ,uWayX)));
 float best=1e9,w=0.,al=0.;
 for(int i=0;i<uWayN;i++){
  int j=i*10;
  vec4 bb=uPath[j];
  if(any(lessThan(p,bb.xy-55.))||any(greaterThan(p,bb.zw+55.)))continue;
  vec4 a=uPath[j+1];
  for(int k=2;k<10;k++){
   vec4 b=uPath[j+k];if(b.w==0.)break;
   vec2 s=b.xy-a.xy,h=p-a.xy;
   float t=clamp(dot(h,s)/max(dot(s,s),.001),0.,1.);
   vec2 r=h-t*s;
   float d=dot(r,r);
   if(d<best){best=d;w=b.w;al=mix(a.z,b.z,t);}
   a=b;
  }
 }
 if(w==0.||best>3025.)return;
 float d=sqrt(best),fade=1.-sst(32.,67.,fw),road=fln(d,w,fw)*fade;
 float edge=fln(abs(d-w+1.),.16,fw),dash=step(.61,fract(al/13.));
 vec3 c=vec3(.076,.081,.086);
 if(w>=11.){
   c=mix(c,vec3(.19,.2,.135),fln(d,w-9.8,fw));
   edge+=fln(abs(d-w+9.75),.13,fw)+fln(abs(d-w+5.4),.14,fw)*dash;
 }else c=mix(c,vec3(.65,.48,.14),fln(abs(d-.18),.12,fw));
 c=mix(c,vec3(.71,.7,.62),min(1.,edge)*(1.-sst(.45,2.5,fw)));
 alb=mix(alb,vec3(.24,.216,.169),fln(d,w+3.,fw)*fade*.78);
 alb=mix(alb,c,road);
 float lamp=abs(fract(al/52.)-.5)*52.;
 lamps+=fade*fln(abs(d-w+1.),3.,fw)*mix(.07,.52*fln(lamp,5.,fw),1.-sst(4.,24.,fw));
}
float windLine(vec2 p,vec2 v){return length(p-v*clamp(dot(p,v)/max(.0001,dot(v,v)),0.,1.));}
void windGround(vec3 p,vec3 sun,float fw,inout vec3 alb,inout float light){
 vec3 X=uWindX.xyz,Z=uWindZ.xyz,Y=cross(Z,X);
 vec2 q=vec2(dot(p,X),dot(p,Z))*uPR/(uPR+dot(p,Y));
 float n=uWindO.w,k=uWindZ.w,j=clamp(floor(q.y/532.+.5),0.,1.);
 vec2 row=q-j*vec2(134.,532.);
 float i=clamp(floor(row.x/346.+.5),-n,n);
 vec2 d=row-vec2(i*346.,0.);
 float road=min(length(vec2(max(0.,abs(row.x)-346.*n),row.y)),windLine(q,vec2(134.,532.)));
 float grit=vn(vec3(q/3.,8.));
 float pad=fln(length(d),12.,fw),track=fln(road,2.45,fw);
 alb=mix(alb,mix(vec3(.205,.17,.127),vec3(.21,.21,.2),pad)*(.72+.5*grit),k*max(pad,track));
 vec2 slope=-vec2(dot(sun,X),dot(sun,Z))/max(.67,dot(sun,Y));
 vec2 hub=k*(90.*slope-vec2(0.,6.));
 float shadow=fln(windLine(d,hub),2.35*k,fw);
 if(length(d-hub)<85.&&fw<6.){
  float a=uWindX.w+i*1.87+j*.73;
  for(int l=0;l<3;l++){
   vec2 endPt=47.*k*(vec2(sin(a),0.)+cos(a)*slope);
   shadow=max(shadow,fln(windLine(d-hub,endPt),1.32*k,fw)*(1.-sst(3.,6.,fw)));
   a+=2.0943951;
  }
 }
 light*=1.-k*.73*shadow;
}
const float CITY_P=125.,CITY_SP=150.,CITY_WA=700.,CITY_WF=1./2200.,CITY_RA=45.,CITY_RL=260.;
const vec2 CITY_SPOKE[7]=vec2[7](vec2(.2,9.),vec2(1.05,9.),vec2(1.7,.55),vec2(2.75,9.),vec2(3.5,.7),vec2(4.45,9.),vec2(5.35,.5));
uint ciHu(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13u))*1274126177u;return h^(h>>16u);}
float ciH(ivec2 p){return float(ciHu(p))/4294967296.;}
float ciN(vec2 x){vec2 f=floor(x),t=x-f,u=t*t*(3.-2.*t);ivec2 i=ivec2(f);float a=ciH(i),b=ciH(i+ivec2(1,0)),c=ciH(i+ivec2(0,1)),d=ciH(i+ivec2(1,1));return a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y;}
vec2 ciW(vec2 q){float ox=uCiQ.z;vec2 s=q*CITY_WF;
 return CITY_WA*(vec2(.6*ciN(vec2(s.x+3.1+ox,s.y))+.4*ciN(vec2((s.x+3.1)*2.1+5.3+ox,s.y*2.1)),.6*ciN(vec2(s.x+ox,s.y+7.7))+.4*ciN(vec2(s.x*2.1+5.3+ox,(s.y+7.7)*2.1)))-.5);}
float ciCut(int k,int q,int ns){return float(q)+(ciH(ivec2(k*13+5,(q+ns)%ns))-.5)*.7;}
// At a grazing angle the pixel footprint alone would project an entire
// neighbourhood over a nearby hillside. Keep the local plan on approach.
float cityOrbit(){return sst(12000.,34000.,length(uPc)-uPR);}
vec3 cityG(vec2 q,vec3 alb,float fw,vec3 sl,out float kp,out float sh,out float lamp){float cm=0.;kp=1.;sh=1.;lamp=0.;float E=uCiQ.x,Ru=uCiP.x;
 // of the old glow at night (the world's city-lights texture, a blur 4 km a texel that reaches uCiK m from the centre):
 // suppress it close to the lamps and keep it inside the local plan on approach
 float kin=1.-sst(uCiK-2500.,uCiK,length(q)),kfar=sst(120.,500.,fw);kp=mix(1.,kfar,kin);
 if(max(abs(q.x),abs(q.y))>=.5*E)return alb;
 vec2 uv=q/E+.5;float tex=E/uCiQ.y,lod=max(0.,log2(fw/tex));
 // the buildings' shadows: ten samples toward the sun, close ones first; a soft edge that widens with distance
 if(sl.z>.03){float ct=sl.z/max(length(sl.xy),1e-3),reach=min(1600.,470./ct);vec2 dir=normalize(sl.xy);
  for(int i=1;i<=10;i++){float f=float(i)*.1,dS=reach*f*f+2.,hh=textureLod(uAtlas,(q+dir*dS)/E+.5,lod).r*510.;sh=min(sh,1.-sst(0.,3.+.12*dS*ct,hh-dS*ct));}}
 vec4 tf=textureLod(uAtlas,uv,max(lod,2.5));
 // (once a texel of the heights is several buildings it is their mean, which shades nothing: then the streets' share in shadow, by how tall the mean is)
 sh=mix(sh,1.-.3*sst(2.,30.,tf.r*510.),sst(.8,2.2,lod));float far=sst(.25,.6,tf.a),near=1.-sst(25.,90.,fw);
 // from afar: the sprawl's roofs and gardens, greyer and darker where the buildings stand tall
 vec3 cF=mix(vec3(.09,.092,.07),vec3(.085,.08,.078),sst(1.,9.,tf.r*510.))*(.85+.3*vn(vec3(q/700.,3.)));
 kp=mix(1.,mix(mix((1.-near)*.3*far,1.,kfar),1.-near,cityOrbit()),kin);
 if(near<=0.){cm=far;return mix(alb,cF,cm);}
 ivec2 cell;float sd,road=1e9;vec2 g,lp;bool in0=true;
 float across,along,halfW,major=0.,junction=10.;
 if(uCiP.y<1.5){float ca=cos(uCiP.z),sa=sin(uCiP.z);vec2 p=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y),f=floor(p/CITY_P),l=p-f*CITY_P;ivec2 ij=ivec2(f);
  vec2 s0=vec2((ij.x+6000)%6==0?18.:7.,(ij.y+6000)%6==0?18.:7.),d2=min(l-s0,CITY_P-7.-l);sd=min(d2.x,d2.y);g=l-s0;lp=p;
  // A grid avenue has extra width on just one side of its axis.
  vec2 hi=step(vec2(CITY_P*.5),l),rel=l-hi*CITY_P;
  vec2 width=mix(vec2(7.),vec2(12.5),1.-step(vec2(.5),mod(f+hi,6.)));
  rel-=width-7.;
  vec2 margin=abs(rel)-width;
  bool nsRoad=margin.x<margin.y;
  across=nsRoad?rel.x:rel.y;along=nsRoad?p.y:p.x;halfW=nsRoad?width.x:width.y;
  junction=max(margin.x,margin.y);major=step(9.,halfW);
  int M=int(uCiP.w);cell=ij+M;in0=cell.x>=0&&cell.y>=0&&cell.x<2*M&&cell.y<2*M;}
 else{vec2 p=q+ciW(q);float r=length(p),th=atan(p.y,p.x),rho=r+CITY_RA*sin(r/CITY_RL+uCiQ.w);int k=int(floor(rho/CITY_SP));
  float rm=(float(k)+.5)*CITY_SP;int ns=max(5,int(floor(6.2832*rm/(rm<.15*Ru?70.:130.)+.5)));float fns=float(ns);
  float u=mod(th-6.2832*ciH(ivec2(k,911)),6.2832)/6.2832*fns;int q0=int(floor(u)),sec;
  float c0=ciCut(k,q0,ns),c1=ciCut(k,q0+1,ns),lo,hi;
  if(u<c0){sec=q0-1;lo=ciCut(k,q0-1,ns);hi=c0;}else if(u>c1){sec=q0+1;lo=c1;hi=ciCut(k,q0+2,ns);}else{sec=q0;lo=c0;hi=c1;}
  float arc=6.2832/fns*r,dr=min(rho-float(k)*CITY_SP,float(k+1)*CITY_SP-rho)-6.;
  sd=k==0?CITY_SP-6.-rho:min(min(u-lo,hi-u)*arc-3.5,dr);cell=ivec2((sec+ns)%ns,k);g=vec2((u-lo)*arc-3.5,rho-float(k)*CITY_SP-6.);lp=vec2(u*arc,rho);
  in0=k<int(uCiP.w);
  // Bent side roads run along arcs and radial sector boundaries.
  float edge=(u-lo<hi-u?u-lo:u-hi)*arc,ring=rho-(float(k)+.5)*CITY_SP;
  bool ringRoad=dr<abs(edge)-3.5;
  across=ringRoad?ring-sign(ring)*.5*CITY_SP:edge;
  along=ringRoad?th*rm:r;halfW=ringRoad?6.:3.5;
  for(int i=0;i<7;i++){vec2 S=CITY_SPOKE[i];if(r>S.y*Ru||r<60.)continue;
   float v=(mod(th-uCiP.z-S.x+9.4248,6.2832)-3.1416)*r,w=S.y>1.?18.:13.;
   if(abs(v)-w<road){road=abs(v)-w;if(road<0.){across=v;halfW=w;along=r;major=1.;}}}
  for(int i=0;i<2;i++){
   float rr=i==0?.13*Ru:.45*Ru,w=i==0?20.:22.5;
   if(abs(r-rr)-w<road){road=abs(r-rr)-w;if(road<0.){across=r-rr;halfW=w;along=th*rr;major=1.;}}}
  if(k==0)cell=ivec2(-1);}
 vec4 cd=in0&&cell.x>=0?texelFetch(uAtlas,cell,0):vec4(0.);int cls=cell.x<0&&in0?6:int(cd.g*255.+.5);float tt=cd.b*1.275;
 if(cls==0){cm=far*(1.-near);return mix(alb,cF,cm);}
 float hb=ciH(cell*7+3),hb2=fract(hb*61.7),n1=vn(vec3(q/9.,5.)),n2=vn(vec3(q/2.3,7.));vec3 c;float lit=0.;
 if(cls==1){vec2 j=abs(fract(g/6.)-.5)*6.;c=vec3(.15,.145,.14)*(.9+.2*n1)*(1.-.2*fln(min(j.x,j.y),.12,fw));lit=.3;}   // downtown: paving in 6 m slabs
 else if(cls==2){c=mix(vec3(.1,.094,.088),vec3(.045,.075,.03),sst(.55,.7,vn(vec3(q/16.,hb*9.))))*(.85+.3*n2);lit=.1;}   // inner blocks: yards, a tree here and there
 else if(cls==6){c=vec3(.14,.12,.1)*(.85+.3*n2);lit=.14;}   // the old town's stone
 else if(cls==4){float tr=sst(.45,.62,vn(vec3(q/11.,2.))+.4*(n2-.5));c=mix(vec3(.05,.095,.03),vec3(.018,.045,.015),tr)*(.9+.2*n1);   // a park: lawns, tree clumps, a path
  c=mix(c,vec3(.2,.18,.14),fln(abs(vn(vec3(q/40.,hb*5.))-.5)*80.,1.2,fw)*.8);}
 else if(cls==5){c=mix(vec3(.13,.13,.125),vec3(.055,.055,.06),sst(.5,.6,vn(vec3(q/23.,hb*7.))))*(.85+.3*n2);lit=.12;}   // industry: concrete yards and tarmac
 else{vec2 L=vec2(19.,27.),lc=floor(g/L),lf=g-lc*L;float lh=ciH(ivec2(lc)+cell*31),lh2=fract(lh*37.3),dens=clamp(1.25-tt*.75,.25,1.);   // the sprawl: a house and a garden on each lot, fewer toward the edge
  vec2 hs=vec2(4.5+2.5*lh2,5.+3.*fract(lh*91.7)),hd=abs(lf-L*.5-vec2(0.,(lh2-.5)*6.))-hs;float roof=(1.-sst(-.3,.3+.5*fw,max(hd.x,hd.y)))*step(lh,dens);
  vec3 rc=lh2<.4?vec3(.2,.085,.055):lh2<.7?vec3(.15,.15,.145):lh2<.88?vec3(.065,.07,.08):vec3(.3,.29,.27),gdn=mix(vec3(.05,.085,.03),vec3(.03,.06,.022),sst(.4,.6,n1))*(.85+.3*n2);
  gdn=mix(gdn,vec3(.018,.045,.015),sst(.62,.75,vn(vec3(q/5.,lh*9.))));gdn=mix(gdn,alb,sst(.72,.95,tt));   // garden trees; the last blocks out are the land itself, with houses on it
  c=mix(gdn,rc*(.85+.3*hb2),roof);c=mix(c,mix(gdn,vec3(.15,.12,.1),.42*dens)*(.85+.3*hb),sst(3.,14.,fw));lit=.05+.5*roof*step(.6,fract(lh*17.1));}
 // a contact shade where buildings stand close, the pavement round the block, then the street itself
 float hN=textureLod(uAtlas,uv,max(lod,1.)).r*510.;c*=1.-.3*sst(3.,40.,hN);
 if(cls!=4)c=mix(c,vec3(.19,.185,.175)*(.9+.2*n2),(1.-sst(2.2,2.8+fw,sd))*sst(-.2,.2+fw,sd)*.8*(cls==3?1.-sst(.72,.95,tt):1.));
 float st=1.-sst(-.5*fw-.1,.5*fw+.1,min(sd,road)),wide=road<0.?1.:0.;
 vec3 asph=mix(vec3(.042,.042,.047),vec3(.15,.13,.1),cls==3?sst(.8,1.,tt):0.)*(.85+.3*n2);   // dirt roads at the very edge
 c=mix(c,asph,st);
 // lamps every ~31 m along the streets (pools up close, their mean from afar), brighter on the boulevards and downtown
 if(uHousing<.5){
 lamp=near*(st*lampPools(lp+(uCiP.y<1.5?15.625:18.75),uCiP.y<1.5?31.25:37.5,fw)*(cls==1?2.2:wide>0.?2.:cls==3?.5+.5*hb2:1.)*1.5+(1.-st)*lit*.2);
 }else{
  // In street coordinates across is zero on the centre line. Avenues
  // have two rows of lamps, narrower residential roads have one.
  float paint=(1.-sst(.4,2.,fw))*st*sst(-.1,1.,junction);
  float dash=1.-sst(1.45,1.65+fw,abs(mod(along,9.)-4.5));
  float centre=fln(abs(across),.11,fw),edge=fln(abs(abs(across)-halfW+1.1),.13,fw);
  float lane=fln(abs(abs(across)-halfW*.47),.1,fw)*dash;
  float crossing=sst(.6,1.,junction)*(1.-sst(3.6,4.,junction))*(1.-sst(.32,.46+fw,abs(mod(across,1.4)-.7)));
  float mark=max(max(centre*mix(dash,1.,major),edge*.63),major*max(lane,crossing));
  c=mix(c,vec3(.38,.355,.28),paint*mark*(cls==3?.48:.76));
  // A softened curb and seams in the pavement break up long empty strips.
  c*=1.-(1.-sst(.15,1.,fw))*fln(abs(sd),.19,fw)*.4;
  float spacing=major>.5?32.:cls==3?47.:35.;
  float y=mod(along+spacing*.5,spacing)-spacing*.5;
  float x=mix(across-.42*halfW,abs(across)-.65*halfW,major);
  float pools=exp(-(x*x+y*y)/40.);
  float mean=125.66*(1.+major)/(2.*halfW*spacing);
  pools=mix(pools,mean,sst(2.,14.,fw));
  float power=major>.5?1.58:cls==1?1.28:cls==3?.16+.19*hb2:cls==4?.16:.62;
  lamp=near*(st*pools*power+(1.-st)*lit*(cls==3?.09:.16));
 }
 // Minor streets become gravel tracks and scattered gardens give way
 // to the original terrain. Preserve the through roads.
 if(cls==3&&uFringe>.5){
  float outskirts=sst(.59,.99,tt+.29*(vn(vec3(q/155.,23.))-.5));
  float rural=outskirts*(1.-major*st);
  float verge=sst(.47,.74,vn(vec3(q/29.,11.))+.18*(n1-.5));
  vec3 field=mix(alb,vec3(.031,.066,.023)*(.72+.46*n1),.48*verge);
  c=mix(c,field,rural*(.66+.34*verge));
  lamp*=1.-rural;
 }
 cm=mix(far,1.,near);return mix(alb,mix(cF,c,near),cm);}
vec3 padGround(vec2 x,vec3 alb,float fw,out float paved){
 int k=int(uPadK.x+.5);float r=length(x),n=vn(vec3(x/7.,1.)),n2=vn(vec3(x*.9,3.)),un=sst(.3,1.5,abs(siteShapeG(x)));
 vec3 conc=vec3(.19,.185,.175)*(.82+.3*n+.1*n2),asph=vec3(.055,.055,.06)*(.85+.3*n2),gravel=vec3(.17,.16,.14)*(.8+.4*n2),earth=vec3(.16,.135,.1)*(.8+.35*n+.15*n2);
 float apron=0.,yard=0.,joint=6.,soot=0.;
 if(k<=1){   // Cape (Steppe shares its buildings): the apron r 40, slabs under the tanks, the gas racks and the compressor
  apron=1.-sst(40.,42.+3.*n,r);apron=max(apron,1.-sst(14.,15.,length(x-vec2(36.,18.))));apron=max(apron,1.-sst(16.,17.,length(x-vec2(-45.,-25.))));apron=max(apron,1.-sst(6.,6.5,length(x-vec2(20.,-30.))));
  if(k==1)apron=max(apron,1.-sst(0.,1.,sdBoxR(x,vec2(0.,-152.),vec2(18.,34.),3.)));   // Steppe: the slab round the assembly hall
  soot=exp(-max(r-6.,0.)/11.)*(.5+.5*vn(vec3(x/2.5,7.)))+.3*exp(-r/28.)*n;}
 else if(k==2){   // Arsenal: a packed-earth yard below the hill, concrete under the tanks' revetment and the hall
  yard=1.-sst(0.,4.+3.*n,sdBoxR(x,vec2(-10.,10.),vec2(58.,23.),12.));conc*=.95;
  apron=max(1.-sst(0.,1.,sdBoxR(x,vec2(36.,17.),vec2(11.,9.),2.)),1.-sst(0.,1.,sdBoxR(x,vec2(-45.,-25.),vec2(10.,12.),2.)));
  soot=.6*exp(-max(length(x-vec2(0.,30.))-4.,0.)/9.)*(.5+.5*vn(vec3(x/2.5,7.)));}   // where the chute spits
 else if(k==3){   // Coastal: a white plaza round the slab, the rail corridor paved, the assembly building's forecourt
  conc=vec3(.3,.295,.28)*(.9+.15*n+.05*n2);joint=8.;
  apron=1.-sst(0.,1.,sdBoxR(x,vec2(0.,-4.),vec2(52.,37.),12.));apron=max(apron,1.-sst(0.,1.,sdBoxR(x,vec2(0.,-84.),vec2(9.,47.),1.)));apron=max(apron,1.-sst(0.,1.,sdBoxR(x,vec2(0.,-140.),vec2(26.,20.),4.)));
  soot=.7*exp(-max(length(x-vec2(0.,22.))-3.,0.)/10.)*(.5+.5*vn(vec3(x/2.5,7.)));}
 else if(k==4){   // Mountain: an asphalt yard below the terraces, out to the control house and the motor stores
  apron=1.-sst(0.,1.,sdBoxR(x,vec2(-20.,4.),vec2(52.,14.),6.));conc=asph*1.4;joint=0.;soot=.5*exp(-max(length(x-vec2(0.,15.))-3.,0.)/8.);}
 else{   // Isle: gravel round the pad, before the hangar, by the shed
  yard=max(1.-sst(12.,14.+2.*n,r),1.-sst(0.,2.,sdBoxR(x,vec2(0.,-68.),vec2(16.,6.),3.)));yard=max(yard,1.-sst(0.,1.5,sdBoxR(x,vec2(14.,-20.),vec2(5.,4.5),1.)));earth=gravel;
  soot=.4*exp(-max(length(x-vec2(0.,4.))-2.,0.)/5.);}
 apron*=1.-un;yard*=1.-un;
 if(joint>0.)conc*=1.-.3*gline(x,joint,.06,fw)*smoothstep(1.5,.3,fw);
 // the drives inside the complex (besides the main road): Cape's spur to the gas racks, Steppe's to the hall, Arsenal's
 // to the hall, Coastal's service loop round the plaza
 float sp=1e9;
 if(k<=1)sp=sdSeg(x,vec2(-20.,-36.),vec2(-45.,-25.));if(k==1)sp=min(sp,sdSeg(x,vec2(-19.,-165.),vec2(-191.,-165.)));
 if(k==2)sp=sdSeg(x,vec2(-45.,-13.),vec2(-45.,2.));if(k==3)sp=abs(sdBoxR(x,vec2(0.,-4.),vec2(58.,43.),16.))+(x.y<-46.&&abs(x.x)<12.?1e9:0.);
 // the road (the drive, then out through the gate to the town), in each school's style: Cape's asphalt with a yellow
 // centre dash; Steppe's and Arsenal's concrete slabs with their joints; Coastal's with white edge lines and dashes;
 // Mountain's narrow, white-edged; Isle's gravel lane inside the fence, a single-track tarmac beyond
 float al;vec2 dir;float rd=uRdN>1?roadD(x,al,dir):1e9,W=k==4?2.6:k==5?(r<uGate.z?1.8:2.1):k==3?3.6:3.5;
 float road=fln(rd,W,fw),spr=fln(sp,3.,fw),shoulder=(1.-sst(W+2.5,W+4.+n*2.,min(rd,sp)))*(1.-max(road,spr))*sst(30.,8.,fw);
 vec3 rc=k==1||k==2?conc*.95:k==5&&r<uGate.z?gravel:asph;
 if(k==1||k==2)rc*=1.-.35*fln(abs(fract(al/6.)-.5)*6.,.05,fw)*sst(1.5,.4,fw);   // the slabs' joints across
 float mk=sst(2.,.5,fw);
 if(k==0)rc=mix(rc,vec3(.5,.45,.2),fln(rd,.12,fw)*step(.5,fract(al/9.))*mk);
 if(k==3){rc=mix(rc,vec3(.6),fln(abs(rd-W+.4),.1,fw)*mk);rc=mix(rc,vec3(.6),fln(rd,.1,fw)*step(.6,fract(al/8.))*mk);}
 if(k==4)rc=mix(rc,vec3(.6),fln(abs(rd-W+.3),.09,fw)*mk);
 float fen=uGate.z>0.?.3*fln(abs(r-uGate.z),1.5,fw)*sst(20.,4.,fw)*(1.-max(road,shoulder)):0.;   // the fence's mown strip
 vec3 c=mix(alb,gravel,shoulder*.9+.35*fen);c=mix(c,earth,yard);c=mix(c,conc,apron);
 c=mix(c,k==3?asph:rc,spr*(1.-apron));c=mix(c,rc,road*(1.-max(apron,yard*.5)));
 float tm;c=townG(x,c,fw,k,tm);
 paved=max(max(apron,yard),max(road,spr));paved=max(paved,.9*tm);return c*(1.-.85*min(soot,1.));}
// biome colours from the climate map (temperature with a 6.5 K/km lapse, wetness), blended across the same thresholds
// biomeAt uses on the CPU; then rock on steep slopes, snow where it's cold and not too steep, salt pans, basalt,
// wetlands, beaches. Albedos roughly physical (forest ~.1, grass ~.2, desert ~.35).
// (Q401, PLAYTEST #95) farmland round settled land: how much of the ground is farmed (settlement from a blurred read of
// the city texture plus each pad's town, times the climate: green, mild, flat, not high or rugged), and the fields
// themselves: two grid orientations meeting along wandering lines, irregular fields and strips in greens, ochres, ripe
// yellow and ploughed brown (drier with less rain), hedgerows, country roads, woods and villages. Everything fades by the
// footprint fw (m) toward its mean, so from orbit farmland is a mottled regional tint, not a shimmer. FARM_FX = false: off
float farmSettle(vec3 pf){vec2 eq=vec2(atan(pf.z,pf.x)/6.2831853+.5,asin(clamp(pf.y,-1.,1.))/3.1415927+.5);
 float s=textureLod(uCity,eq,5.).r*6.+textureLod(uCity,eq,7.).r*14.;
 for(int i=0;i<4;i++){if(i>=uNS)break;float dd=length(uSites[i].xyz-pf)*uPR;s+=.8*sst(40e3,8e3,dd);}   // each pad's town (both planet-fixed)
 return clamp(.35+s,0.,1.);}
float fline(float d,float w,float fw,float sz){return mix(1.-sst(w-.5*fw,w+.5*fw,d),min(2.*w/sz,1.),sst(.15*sz,.5*sz,fw));}   // a line of half-width w, filtered
// (Q509) Vary the edge of farmland woods and shade them with the same canopy as the surrounding hills.
float gStand,gCrown;
vec3 farmland(vec3 pf,vec2 gx,float W,float fw,float frac,vec3 nat,float det,float fade){
 float sw=vn(pf*180.)+.35*vn(pf*900.);vec2 q=sw>.62?mat2(.799,.602,-.602,.799)*gx:gx;   // two orientations, switching on a ~7 km noise
 vec2 wq=q+vec2(vn(pf*1500.),vn(pf*1500.+7.))*120.;float sz=sw>.62?430.:300.;   // fields a little wobbly; a size per orientation (a size varying in place would shear a grid this far from its origin)
 vec2 g=wq/vec2(sz,sz*.62),c=floor(g),f=fract(g);float hs=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.55),hs2=fract(hs*91.7);
 if(hs2<.45){f.x=fract(f.x*2.);c.x+=step(.5,fract(g.x))*.5;hs=fract(hs*13.1+step(.5,fract(g.x))*.37);}   // some fields split in strips
 float dry=sst(.55,.3,W);
 vec3 c0=vec3(.075,.13,.035),c1=vec3(.11,.16,.055),c2=vec3(.25,.21,.085),c3=vec3(.21,.16,.085),c4=vec3(.10,.075,.045);
 vec3 crop=hs<.3-.15*dry?c0:hs<.52-.12*dry?c1:hs<.72?c2:hs<.87?c3:c4,mean=mix(vec3(.13,.15,.06),vec3(.17,.15,.075),dry);
 float fz=min(sz,sz*.62);crop=mix(crop,mean,sst(.25*fz,.8*fz,fw));
 crop*=mix(1.,.9+.2*sin(f.y*fz*2.0944),sst(4.,1.,fw)*fade);   // crop rows, 3 m apart, close up
 float de=min(min(f.x,1.-f.x)*sz*(hs2<.45?.5:1.),min(f.y,1.-f.y)*sz*.62),hedge=fline(de,3.,fw,fz)*step(.3,fract(hs*7.3));
 vec3 col=mix(crop,vec3(.03,.06,.025),hedge*.8);
 // woods in patches (~3 km), more where it's wetter
 float woods=vn(pf*400.)*.7+vn(pf*1300.)*.3+.15*(min(W,1.)-.5);
 float wd=sst(.62,.68,woods+gStand*.19);
 col=mix(col,(nat*.55+vec3(.02,.045,.018))*gCrown,wd);
 // country roads: a coarse warped grid (~3 km) and the line where the orientations meet
 vec2 rq=(gx+vec2(vn(pf*300.),vn(pf*300.+3.))*900.)/3000.;vec2 rf=abs(fract(rq)-.5)*3000.;float rd=fline(1500.-max(rf.x,rf.y),4.,fw,3000.);rd=max(rd,fline(abs(sw-.62)*9000.,4.,fw,3000.));col=mix(col,vec3(.17,.155,.13),rd*.85);
 // villages: one in some ~5 km cells, more where it's settled; roofs on a 14 m grid, grey and red
 vec2 vc=floor(gx/5000.),vo=(vec2(fract(sin(dot(vc,vec2(3.1,7.7)))*4375.5),fract(sin(dot(vc,vec2(5.3,1.9)))*3758.5))*.6+.2)*5000.;
 float vr=180.+200.*fract(sin(dot(vc,vec2(9.1,2.3)))*1375.5),vd=length(gx-vc*5000.-vo),vil=sst(vr,vr*.6,vd)*step(fract(sin(dot(vc,vec2(1.7,4.1)))*2375.5),frac*.9);
 if(vil>0.){vec2 rg=fract(gx/14.);float roof=1.-sst(.35,.45,max(abs(rg.x-.5),abs(rg.y-.5)));vec3 rc=fract(sin(dot(floor(gx/14.),vec2(4.1,1.3)))*475.5)<.5?vec3(.2,.085,.05):vec3(.14,.13,.12);
  col=mix(col,mix(mix(vec3(.09,.1,.06),rc,roof),vec3(.12,.115,.1),sst(5.,20.,fw)),vil*.75);
  gLit+=vil*mix(1.-roof,1.,sst(5.,20.,fw))*lampPools(gx+7.,28.,fw);}   // (Q447) the village's lamps, between the roofs
 return col;}
// A 3D relief lookup so ledges wrap around steep faces. The alpha channel also drives the
// snow line: frost collects in recesses, with dark stone visible through the thinner patches.
uniform highp sampler3D uRock;
float gRockFill;
vec4 bedrock(vec3 q,float texels){
 return textureLod(uRock,q,max(0.,log2(max(texels,1.))))-.5;
}
void rockFace(vec3 pf,vec3 loc,float h,float fw,float v,float k,
              inout vec3 npf,inout vec3 col,inout vec3 snow,inout float sn,inout float ice){
 // The coarse folds and beds are in planet-fixed metres. Below 1 km use loc for precision,
 // with periods that divide the kilometre by which the origin can move.
 vec3 p=pf*(uPR+h);
 vec4 fold=bedrock(p/3870.,fw*(64./3870.));
 vec4 ledge=bedrock((p+fold.xyz*26.)/730.,fw*(64./730.));
 vec4 chips=bedrock(loc/125.,fw*(64./125.));
 vec4 fine=vec4(0.);
 if(uRockHi>.5&&fw<2.)fine=(bedrock(loc/20.,fw*3.2)+.72*bedrock(loc/4.,fw*16.))*sst(2.,.65,fw);
 // A tilting bed cut into the slope. The phase follows altitude, distorted by folds.
 float z=h*.035+dot(p,vec3(.006,-.004,.008))+9.*fold.w+3.*ledge.w;
 float beds=sin(z)*sin(.39*z+fold.w*6.)*sst(40.,8.,fw)*(1.-.85*v);
 vec4 grain=fold+.82*ledge+.68*chips+.62*fine;
 vec3 bump=.54*fold.xyz+.47*ledge.xyz+.41*chips.xyz+.36*fine.xyz;
 // Ash gullies fan out from a vent. Sample across the slope more often than down it.
 // Their width grows with distance from the rim and they dissolve toward the foot.
 float ash=0.;
 if(v>.15&&fw<54.){
  vec3 g=toGen(pf),x=g*${VOLF.toFixed(5)},r=ventOffset(x);
  float d=length(r)*4.;
  if(d<1.&&ih(ivec3(floor(x))+ivec3(0,0,77))<.55){
   vec3 planar=r-g*dot(g,r);
   float radius=max(length(planar),.004);
   vec3 ray=planar/radius;
   vec3 q=ray*(.36+.09*d)+floor(x)*.31+fold.xyz*.021;
   float lod=fw*.0033/radius;
   vec4 channel=bedrock(q,lod)+.6*bedrock(q*3.7+ledge.xyz*.018,lod*3.7);
   float flow=sst(.045,.13,d)*sst(1.,.51,d)*sst(54.,14.,fw)*sst(.15,.55,v);
   vec3 side=cross(g,ray);
   vec3 axis=vec3(uGen.x*side.x-uGen.y*side.z,side.y,uGen.y*side.x+uGen.x*side.z);
   bump+=axis*dot(side,channel.xyz)*flow*1.32;
   ash=flow*clamp(2.6*channel.w+.08,-.85,.85);
   grain.w+=ash*.34;
  }
 }
 bump-=npf*dot(npf,bump);
 vec3 broken=normalize(npf+bump);
 float rake=1.-dot(pf,broken),slope=1.-dot(pf,npf);
 float rough=mix(slope,rake,.5)+.16*grain.w+.012*beds;
 float exposed=sst(.038,.19,rough+.027*v);
 float cap=max(sn,ice);
 float deposit=sst(.3,.8,cap+.13-grain.w*.6-1.1*rough);
 float hold=mix(cap,deposit,.82)*(1.-.93*exposed);
 // Warm talus on shallower ledges, cold slate on cliffs and charcoal on volcanic arcs.
 vec3 stone=mix(vec3(.184,.151,.121),vec3(.081,.087,.099),sst(.05,.31,rough-.12*beds));
 stone=mix(stone,mix(vec3(.052,.049,.051),vec3(.15,.084,.054),sst(.05,.67,ash)),sst(.22,.85,v)*.84);
 stone*=clamp(.94+1.12*grain.w+.105*beds,.32,1.64);
 float outcrop=max(exposed,max(cap,.83*v));
 col=mix(col,stone,k*outcrop);
 snow=mix(snow,vec3(.46,.53,.61)*clamp(1.+.45*grain.w,.75,1.18),k*.7);
 sn=mix(sn,hold,k);ice=mix(ice,hold,k);
 float detail=k*mix(.35,1.,outcrop)*(1.-.70*hold);
 npf=normalize(mix(npf,broken,detail));
 gRockFill=k*(.65+.35*clamp(grain.w+.5,0.,1.));
}
// Salt polygons a few metres across. The two nearest crystal cells meet
// along a raised white lip. Wrap the hash at loc's 1000 m origin shift.
float saltLip(vec3 loc,float fw){
 vec4 warp=bedrock(loc/20.,fw*3.2);
 vec2 p=loc.xz*.25+.19*warp.xy+.043*bedrock(loc/5.,fw*12.8).yz;
 vec2 f=fract(p),cell=floor(p);
 vec2 ds=vec2(8.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 d=vec2(x,y),id=mod(cell+d,250.);
  vec2 r=d+.17+.66*vec2(h3(vec3(id,2.)),h3(vec3(id,8.)))-f;
  float s=dot(r,r);
  ds=vec2(min(ds.x,s),min(ds.y,max(ds.x,s)));
 }
 float edge=sqrt(ds.y)-sqrt(ds.x);
 float width=.044+.018*warp.z+.22*fw;
 return sst(width,.003,edge)*sst(.95,.14,fw)*(.72+.52*warp.w);
}
// Sand accumulates on dry low slopes. Larger dunes bend around exposed
// ground, with finer crests crossing their flanks at an angle.
void dryGround(vec3 pf,vec3 loc,float h,float level,float sf,float strength,float fw,float hw,
               inout vec3 npf,inout vec3 col){
 vec3 p=pf*uPR;
 float basin=vn(p/32000.+17.),drift=vn(p/8400.),gust=vn(p/1650.);
 float sediment=.62*basin+.38*drift+.15*(gust-.5)*sst(1500.,350.,fw);
 float iron=sst(.25,.72,sediment+.16*(vn(p/67000.)-.5));
 vec3 sand=mix(vec3(.46,.315,.16),vec3(.333,.154,.059),iron);
 float field=sst(.28,.57,sediment)*sst(.42,.06,sf);
 vec3 rock=mix(col,vec3(.20,.112,.068),.63*iron+.22);
 vec3 dry=mix(rock,sand,field)*(.83+.30*drift+.11*gust);
 vec3 bump=vec3(0.);
 if(field>.01&&fw<630.){
  // Integral wave counts round the globe keep the date line continuous.
  vec2 uv=wUV(pf);
  vec3 e=normalize(vec3(-pf.z,0.,pf.x)),n=cross(e,pf);
  float curl=vn(p/3300.+3.)-.5;
  vec2 q=vec2(uv.x*6400.,uv.y*3200.);
  float a=6.2831853*fract(q.x+.35*q.y+2.8*drift+1.45*curl+.45*gust);
  float b=6.2831853*fract(1.25*q.x-.19*q.y+1.6*curl+1.4*gust);
  // The steeper lee face ends in a narrow crest. Where winds cross, the
  // shorter wave breaks it into forks and isolated arcs.
  float crossWind=sst(.21,.78,drift);
  float slip=a+.51*sin(a-.62)+(.39+.58*crossWind)*sin(b);
  float bank=sin(slip)+.42*sin(2.*slip);
  float fan=sst(.18,.63,gust+.24*curl);
  float resolved=field*sst(510.,115.,fw)*(.38+.62*fan);
  bump+=resolved*(.28*bank*(e+.35*n)+.17*crossWind*sin(b)*(e-.19*n));
  dry*=1.+resolved*(.14*cos(slip)+.06*cos(b));
  if(fw<90.){
   float c=6.2831853*fract(q.x*5.-1.7*q.y+3.5*gust+vn(p/480.));
   float small=field*sst(90.,15.,fw)*(.48+.52*fan);
   bump+=.095*small*sin(c+.37*sin(c))*(e-.34*n);
   dry*=1.+.062*small*cos(c);
  }
 }
 if(sf>.055){
  // Real elevation relative to the pan, with wind-blown sediment breaking
  // up the bands. Widen the transitions when a pixel spans several metres.
  vec4 wash=bedrock(p/4100.,fw*(64./4100.));
  float delta=vn(p/470.)-.5;
  float z=h-level+48.*(gust-.5)+26.*(drift-.5)+36.*wash.w+17.*delta*sst(540.,140.,fw);
  float blur=min(hw*.5,75.);
  float pan=sst(.055,.51,sf+.16*(gust-.5)*sst(.055,.19,sf))*sst(230.+blur,85.-blur,z);
  vec3 clay=mix(vec3(.19,.111,.075),vec3(.41,.204,.119),drift);
  vec3 crust=mix(vec3(.67,.64,.55),vec3(.81,.80,.73),gust);
  vec3 silt=mix(vec3(.102,.189,.164),vec3(.35,.195,.127),sst(.35,.64,basin));
  silt*=.93+.28*(gust-.5)+.29*wash.w;
  vec3 salt=mix(clay,crust,sst(119.+blur,63.-blur,z));
  salt=mix(salt,silt,sst(-13.+blur,-49.-blur,z));
  // Discontinuous deposits left by successive retreats. Lose the narrow
  // traces before the main salt apron as a pixel covers more ground.
  float line=sst(11.+blur,1.,abs(z+69.))+.73*sst(9.+blur,1.,abs(z-138.));
  float stain=sst(15.+blur,2.,abs(z-39.));
  float trace=sst(38.,5.,hw)*sst(570.,120.,fw);
  salt=mix(salt,crust,.67*line*trace*sst(.15,.66,gust+.4*wash.w));
  salt=mix(salt,clay,.52*stain*trace);
  salt*=1.+.33*wash.w;
  if(uRockHi>.5&&fw<.95){
   float rough=bedrock(loc/20.,fw*3.2).w;
   salt*=1.+sst(.95,.32,fw)*(-.074+.36*rough+.35*saltLip(loc,fw));
  }
  dry=mix(dry,salt,pan);
  bump*=1.-pan;
 }
 if(fw<19.){
  vec4 grit=bedrock(loc/125.,fw*.512);
  bump+=.13*grit.xyz*sst(19.,5.,fw);
  dry*=1.+.24*grit.w;
 }
 col=mix(col,dry,strength);
 // Limit extra tilt where crossing slip faces would turn black at low sun.
 bump*=inversesqrt(1.+6.*dot(bump,bump));
 npf=normalize(npf+strength*(bump-pf*dot(pf,bump)));
}
// Coastal wetlands are planet-fixed. The channel atlas covers only the
// surveyed inlets. Its knots use the generator grid before the site rotation.
uniform highp sampler2DArray uTidal;
// The lava atlas shares the estuaries' sampler. Keep the mip footprint
// inside its tile, then fade out before the nine tiles can bleed together.
uniform float uVolcano;
vec3 lavaTile(vec3 g){
 const vec3 vent[${LAVA_VENTS.length}]=vec3[](${LAVA_VENTS.map(g=>'vec3('+g.map(x=>x.toFixed(9)).join(',')+')').join(',')});
 for(int i=0;i<${LAVA_VENTS.length};i++){
  vec3 c=vent[i],d=(g-c)*uPR;
  if(dot(d,d)>7800.*7800.)continue;
  vec3 east=normalize(cross(vec3(0.,1.,0.),c));
  return vec3(dot(d,east),dot(d,cross(c,east)),float(i));
 }
 return vec3(0.,0.,-1.);
}
// Cooled flows and iron-stained ash. At all real cones, pick out the
// mineral bands inside the bowl using the same 3D vent radius as hgtGen.
void volcanicRock(vec3 g,vec3 pf,vec3 loc,float v,float fw,inout vec3 col){
 vec3 x=g*${VOLF.toFixed(5)},p=pf*uPR;
 vec3 off=ventOffset(x);
 float d=length(off)*4.;
 float rim=sst(.17,.10,d)*sst(155.,42.,fw);
 if(rim>0.&&ih(ivec3(floor(x))+ivec3(0,0,77))>=.55)rim=0.;
 vec3 tile=lavaTile(g);
 if(tile.z<0.&&rim==0.)return;
 vec4 folds=bedrock(p/14700.,fw*(64./14700.));
 vec4 chips=bedrock(p/2120.,fw*(64./2120.));
 vec4 a=vec4(0.);
 if(tile.z>=0.){
  vec2 xy=tile.xy+folds.xy*420.+chips.xy*119.;
  vec2 uv=vec2(mod(tile.z,3.),floor(tile.z/3.))+.5+xy/16000.;
  float lod=clamp(log2(max(1.,fw*${TIDAL_N}./48000.)),0.,3.);
  a=textureLod(uTidal,vec3(uv/3.,${TIDAL_SITES.length}.),lod)*sst(7750.,7200.,length(xy));
 }
 if(a.a+rim==0.)return;
 vec4 grit=bedrock(loc/250.,fw*(64./250.));
 float grain=chips.w+.65*grit.w;
 float land=sst(920.,235.,fw);
 float patchiness=folds.y+.74*chips.x+.36*grain;
 float flow=sst(.01,.69,a.r+.57*grain);
 float fresh=sst(.045,.70,a.g+.32*grain);
 float margin=sst(.035,.64,a.a*(1.+.95*patchiness));
 vec3 rust=mix(vec3(.092,.044,.026),vec3(.205,.079,.032),sst(-.21,.24,folds.z+chips.y));
 vec3 cinder=mix(vec3(.048,.042,.043),rust,.65*sst(.0,.35,patchiness));
 vec3 stone=mix(cinder,vec3(.043,.038,.037),flow);
 stone=mix(stone,mix(vec3(.010,.012,.016),vec3(.038,.043,.051),a.b),fresh);
 float cover=margin*mix(.56,1.,max(fresh,sst(-.26,.17,folds.w+.7*grain)));
 if(rim>0.){
  float phase=ih(ivec3(floor(x))+ivec3(0,0,81));
  float r=d+.024*chips.y+.014*grit.y+.032*folds.z;
  float band=sst(.038,.006,abs(r-.099))*sst(-.20,.14,folds.x+chips.z+.36*grit.z);
  vec3 ochre=mix(vec3(.33,.143,.028),vec3(.45,.336,.144),sst(-.21,.26,grain+folds.w));
  vec3 basin=mix(vec3(.045,.027,.024),vec3(.018,.157,.137),sst(.32,.68,phase));
  vec3 inner=mix(rust,ochre,band);
  inner=mix(inner,basin,sst(.093,.064,r));
  stone=mix(stone,inner,rim);
  cover=max(cover,rim);
 }
 cover*=land*sst(.15,.34,v);
 col=mix(col,stone*clamp(1.+1.47*grain+1.06*folds.w,.44,1.75),cover);
 gLit*=1.-cover;
}
vec4 tidalSample(vec3 g,vec3 p,float fw){
 const vec2 site[${TIDAL_SITES.length}]=vec2[](${TIDAL_SITES.map(([i,j])=>'vec2('+i+'.,'+j+'.)').join(',')});
 vec2 grid=wUV(g)*vec2(${WTW}.,${WTH}.)-.5;
 for(int i=0;i<${TIDAL_SITES.length};i++){
  vec2 d=grid-site[i];
  d.x-=round(d.x/${WTW}.)*${WTW}.;
  float edge=max(abs(d.x),abs(d.y));
  if(edge>=4.)continue;
  float lod=log2(max(1.,fw*float(textureSize(uTidal,0).x)/(8.*6.2831853*uPR/${WTW}.)));
  // Deflect both banks together. Break up the offshore front on a wider scale.
  vec2 s=vec2(vn(p/1830.),vn(p/1920.+7.))-.5;
  vec2 f=vec2(vn(p/470.+3.),vn(p/450.))-.5;
  vec2 uv=.5+d*vec2(.125,-.125);
  vec4 a=textureLod(uTidal,vec3(uv+(.46*s+.12*f)/32.,float(i)),lod);
  vec2 flow=textureLod(uTidal,vec3(uv+(1.1*s+.39*f)/32.,float(i)),lod).ba;
  return vec4(a.rg,flow)*sst(4.,3.35,edge)*sst(2900.,850.,fw);
 }
 return vec4(0.);
}
// Fringing reefs and submerged atolls. The survey is in the same frame
// as the islands. The colour stays inside the ocean branch of tellus().
uniform float uReefs;
vec3 reefWater(vec3 pf,float dp,float fw,vec3 sea){
 vec2 grid=wUV(toGen(pf))*vec2(${WTW}.,${WTH}.)-.5;
 const vec4 site[${REEF_SITES.length}]=vec4[](${REEF_SITES.map(s=>'vec4('+s.slice(0,4).map(x=>x.toFixed(2)).join(',')+')').join(',')});
 const vec4 passes[${REEF_SITES.length}]=vec4[](${REEF_SITES.map(s=>'vec4('+[...s[4],-1,-1].slice(0,4).map(x=>x.toFixed(2)).join(',')+')').join(',')});
 const float rim[${REEF_SITES.length*12}]=float[](${REEF_SITES.flatMap(s=>s.slice(5).map(x=>(x/100).toFixed(2))).join(',')});
 int index=-1;
 vec2 q=vec2(0.);
 for(int i=0;i<${REEF_SITES.length};i++){
  vec2 d=(grid-site[i].xy)/site[i].zw;
  if(dot(d,d)<3.24){index=i;q=d;break;}
 }
 if(index<0)return sea;
 vec3 p=pf*uPR;
 // A periodic cubic curve follows the island chain without corners where
 // two sectors meet. The pass cuts right through the wall to the lagoon.
 float radius=length(q);
 float a=radius>.001?mod(atan(q.y,q.x)*1.9098593,12.):0.;
 int k=int(floor(a)),j=index*12;
 float t=fract(a);
 float b0=rim[j+(k+11)%12],b1=rim[j+k%12],b2=rim[j+(k+1)%12],b3=rim[j+(k+2)%12];
 float r=mix(b1,b2,t*t*(3.-2.*t))+.5*t*(1.-t)*((b2-b0)*(1.-t)-(b3-b1)*t);
 float sizeM=(3.14159265*uPR/${WTW}.)*(site[index].z+site[index].w);
 float px=fw/sizeM;
 vec4 shoal=bedrock(p/8400.,fw*(64./8400.));
 vec4 heads=bedrock((p+63.*shoal.xyz)/1360.,fw*(64./1360.));
 float bank=vn(p/4100.+5.)-.5;
 float patchy=vn(p/890.)-.5;
 float d=radius-r+.125*bank+.067*shoal.w+.037*patchy+.017*heads.w;
 // Narrow passes curve with the bank. Keep a clear path at their centres.
 vec4 cuts=passes[index];
 float arc=a+.27*bank+.082*patchy+.051*shoal.x;
 vec3 angles=abs(mod(arc-cuts.xzw+6.,12.)-6.);
 float cut=sst(.076,.33,angles.x/cuts.y+.07*shoal.w);
 if(cuts.z>=0.)cut*=sst(.035,.21,angles.y);
 if(cuts.w>=0.)cut*=sst(.02,.14,angles.z);
 float live=sst(.18,.48,vn(p/5700.+17.)+.27*shoal.y+.12*heads.w);
 float wall=cut*(.075+.925*live)*sst(.5,.78,radius);
 float shallows=sst(260.,38.,dp);
 float coral=sst(.34,.70,.5+.65*shoal.w+.57*heads.w+.59*patchy);
 float rubble=bedrock((p+heads.xyz*22.)/290.,fw*(64./290.)).w;
 coral=clamp(coral+.64*rubble,0.,1.);
 // Pale sand inside the lagoon, deeper blue cuts and dark coral heads.
 float shelf=sst(.31+px,.03,abs(d+.06))*wall;
 float light=clamp(.15+.4*shallows+.44*bank+.27*shoal.w+.57*shelf,0.,1.);
 vec3 lagoon=mix(vec3(.005,.083,.134),vec3(.025,.34,.305),sst(.02,.64,light));
 lagoon=mix(lagoon,vec3(.259,.405,.304),sst(.62,1.,light+.15*heads.z));
 lagoon=mix(lagoon,vec3(.008,.088,.071),coral*sst(.19,.71,light)*.86);
 float pool=sst(.06+px,-.16,d)*mix(1.,cut,sst(.48,.9,radius));
 float apron=sst(.30+px,.04,d)*wall;
 vec3 col=mix(sea,lagoon,max(pool,apron)*sst(850.,480.,dp));
 // The crest breaks into cream sand cays, blue holes and a narrow outer
 // line of white water. Average subpixel bands over the ground footprint.
 float width=.083+.061*shoal.x+.05*patchy+.041*bank;
 float ridge=sst(width+px,.014,abs(d))*wall*min(1.,width/max(px,.001));
 vec3 crest=mix(vec3(.32,.45,.325),vec3(.026,.129,.084),coral);
 crest=mix(crest,vec3(.61,.54,.323),sst(.47,.79,.43+.52*shoal.x+.42*heads.z+.44*patchy)*sst(.07,.0,abs(d+.024)));
 col=mix(col,crest,ridge);
 float w=.009+96./sizeM;
 float foam=sst(w+px,0.,abs(d-width*.86+.013*rubble))*min(1.,w/max(px,.001));
 col=mix(col,vec3(.69,.78,.73),foam*wall*sst(.16,.6,.5+.72*heads.x+.35*patchy+.48*rubble));
 // Light, broken fringes around real beaches continue beyond the ring.
 float fringe=sst(135.,6.,dp)*sst(1.8,1.28,radius);
 col=mix(col,mix(vec3(.056,.29,.251),vec3(.23,.38,.297),shallows),fringe*(.78-.44*coral));
 return mix(sea,col,sst(1.8,1.46,radius)*sst(960.,645.,dp)*sst(3800.,970.,fw));
}

// Polar seas. Project onto the polar plane so that leads cross the date
// line and the pole. Return the gap to the next floe and the age of this one.
uniform float uPolar;
float gPack;
vec2 floe(vec2 q){
 vec2 cell=floor(q),uv=fract(q);
 float nearD=4.,nextD=4.,age=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 off=vec2(i,j),c=cell+off;
  vec3 seed=vec3(c,3.7);
  vec2 d=off+.5+.78*(vec2(h3(seed),h3(seed+9.1))-.5)-uv;
  // Vary the size of each plate as well as its centre.
  float weight=h3(seed+28.);
  float r=dot(d,d)+.48*weight*weight;
  if(r<nearD){nextD=nearD;nearD=r;age=weight;}
  else nextD=min(nextD,r);
 }
 return vec2(sqrt(nextD)-sqrt(nearD),age);
}
vec3 packIce(vec3 pf,float h,float fw,vec3 ocean){
 vec3 p=pf*uPR;
 // The ice edge follows long lobes of cold water, with landfast ice over
 // the shallows. All distances are planet-fixed, independent of the camera.
 float drift=vn(p/92000.)-.5,wind=vn(p/24800.+5.)-.5;
 float cold=sst(.921,.981,abs(pf.y)+.044*drift+.015*wind);
 if(cold<.001)return ocean;
 float shelf=sst(-570.,-65.,h+190.*wind+85.*drift)*sst(.22,.74,cold);
 float cover=clamp(cold+.22*wind+.12*drift,0.,1.);
 vec4 warp=bedrock(p/18000.,fw*(64./18000.));
 vec4 grain=bedrock(p/1500.,fw*(64./1500.));
 // A broad shear bends whole groups of floes. Compression joins some
 // of their seams, leaving long leads through the consolidated pack.
 vec2 shear=vec2(vn(p/35500.+8.),vn(p/30700.+31.))-.5;
 vec2 q=p.xz+shear*18600.+warp.xz*1280.+grain.xz*177.;
 vec2 slab=floe(mat2(.73,.46,-.38,1.24)*q/8250.);
 float rough=vn(p/3250.)-.5;
 float strain=vn(p/12600.+37.)+.36*wind+.26*warp.w+.19*rough;
 float weld=sst(.67,.35,strain)*sst(.52,.87,cover);
 float split=(1.-cover)*.24+.018+.064*slab.y+.094*rough+.12*(strain-.5);
 float margin=slab.x-mix(split,-.035,shelf);
 float aa=.01+fw/5700.;
 float mainIce=sst(-aa,aa,margin)*sst(.32,.68,cover-.49*slab.y+.26*rough+.19*warp.w);
 // The sheet is continuous at the coast. Smaller fragments fill part of
 // the open water between detached plates, with a dark blue lip at the edge.
 float area=max(max(weld,shelf),mainIce);
 float edge=sst(.083+aa,.0,abs(margin))*(1.-max(weld,shelf));
 if(fw<680.){
  vec2 bits=floe(mat2(.9,.55,-.5,.74)*q/990.);
  float d=bits.x-.072-.28*bits.y+.18*rough+.17*grain.w;
  float small=sst(-.035-fw/970.,.035+fw/970.,d)*sst(.24,.59,cover+.67*rough-.61*bits.y-.28*strain+.31*grain.z);
  float closeUp=sst(680.,180.,fw);
  area=max(area,small*closeUp);
  edge=max(edge,closeUp*sst(.12,.0,abs(d))*(1.-mainIce)*(1.-max(weld,shelf)));
 }
 float avg=mix(cover*.76,1.,max(shelf,weld));
 gPack=mix(area,avg,sst(750.,3700.,fw))*sst(0.,.3,cold);
 float chalk=clamp(.52+.31*mix(slab.y,.5,max(weld,shelf))+.47*rough+.41*warp.w+.39*grain.w+.32*shelf,0.,1.);
 vec3 ice=mix(vec3(.125,.273,.356),vec3(.67,.76,.79),chalk);
 ice=mix(ice,vec3(.036,.175,.23),edge*sst(900.,80.,fw)*.86);
 float fissure=sst(.032+aa,.0,slab.x)*sst(640.,60.,fw)*sst(.38,.74,strain);
 // A few long rifts traverse both the coastal shelf and the floes.
 float rift=abs(shear.x+.11*warp.y+.026*grain.z);
 float mouth=sst(.021+fw/29000.,.0,rift)*sst(1200.,240.,fw)*sst(.15,.54,strain);
 ice=mix(ice,vec3(.026,.144,.21),mouth*.91);
 ice*=1.-.49*fissure;
 gPack*=1.-.85*mouth*sst(.26,.78,cover);
 if(fw<25.)ice*=1.+.36*bedrock(p/210.,fw*(64./210.)).w*sst(25.,3.,fw);
 return mix(ocean,ice,gPack);
}
// Old blue ice pools in the low troughs. The dark lateral moraines follow
// the same bends as the fjords, while fractures break across the flow.
void glacier(vec3 g,vec3 pf,vec3 loc,float fw,float slope,float T,float m,float e,
             inout vec3 snow,inout float ice,inout vec3 npf){
 float cold=sst(.83,.897,abs(pf.y))*sst(-.5,-7.,T)*sst(.18,.036,slope)*sst(2600.,580.,fw);
 if(cold<.001)return;
 vec3 p=pf*uPR;
 vec4 scour=bedrock(p/7600.,fw*(64./7600.));
 vec4 seam=bedrock(p/890.,fw*(64./890.));
 vec2 valley=fjordField(g);
 float side=abs(valley.x+.005*scour.w+.0016*seam.w);
 float width=.040+.019*scour.z;
 float trough=sst(.09,.34,m)*sst(2020.,660.,e)*sst(width+.008,width-.014,side);
 float sheet=sst(-9.,-16.,T)*sst(.77,.32,vn(p/17000.+6.)+.29*scour.w);
 float flow=cold*max(trough,.68*sheet);
 float bands=sst(.022,.002,abs(side-.019))+.38*scour.y;
 vec3 blue=mix(vec3(.033,.166,.271),vec3(.25,.48,.602),clamp(.45+.39*bands+.4*scour.w+.22*seam.w,0.,1.));
 float debris=sst(.0037,.0004,abs(side-.010-.003*scour.y-.002*seam.y))*sst(440.,60.,fw);
 blue=mix(blue,vec3(.066,.095,.105),.77*debris*trough);
 ice=max(ice,cold*trough);
 snow=mix(snow,blue,flow);
 // Fractured zones. The low-frequency field bows the cracks, with a raised
 // sunlit rim on one side. Suppress the small gaps before they alias.
 if(fw<145.){
  float ripple=vn(p/3290.+12.)-.5;
  float line=valley.y*71.+9.*ripple+.61*scour.x+.24*seam.y+min(side,.04)*14.;
  line+=.28*sin(4.1*line+2.7*scour.w);
  float r=fract(line)-.5,aa=.018+.0018*fw;
  float stress=sst(.33,.66,vn(p/1570.)+.38*scour.z+.36*seam.z);
  float cracks=stress*sst(145.,30.,fw)*flow*max(trough,.4*sheet);
  float fork=abs(r-.135+.21*seam.z+.12*scour.y);
  float gap=max(sst(.076+aa,.009,abs(r)),.76*sst(.044+aa,.0,fork)*sst(.49,.76,stress))*cracks;
  snow=mix(snow,vec3(.009,.052,.099),gap);
  snow+=vec3(.17,.16,.12)*sst(.08+aa,.0,abs(r+.117))*cracks;
 }
 if(fw<30.){
  vec4 drift=bedrock(loc/250.,fw*.256);
  float crust=drift.w+.55*bedrock(loc/25.,fw*2.56).w;
  // Wind crust. The texture repeats over whole rebasing intervals.
  float frost=cold*sst(30.,4.,fw);
  vec4 ripple=bedrock(loc/vec3(125.,50.,25.)+.022*drift.xyz,fw*2.56);
  snow*=1.+frost*(.39*crust+.27*ripple.w);
  vec3 bump=.13*drift.xyz+.16*ripple.xyz;
  npf=normalize(npf+frost*(bump-pf*dot(pf,bump)));
 }
}

float gMarsh; // Warm, wet lowlands from the climate sample in tellus().
vec3 estuary(vec3 pf,vec3 base,float sea,float h,float fw,float slope){
 if(fw>=2900.||h>245.||h< -760.)return base;
 vec3 p=pf*uPR;
 vec4 a=tidalSample(toGen(pf),p,fw);
 float cover=gMarsh*sst(.023,.003,slope)*(1.-sea);
 if(cover>.001)for(int k=0;k<4;k++){
  if(k>=uNS)break;
  cover*=sst(2500.,4800.,length(pf-uSites[k].xyz)*uPR);
 }
 if(max(max(a.g,a.b),cover)<.002)return base;
 float braid=vn(p/1350.),pool=vn(p/340.+4.)-.5;
 float grain=bedrock(p/2200.,fw*(64./2200.)).w;
 float mottled=braid+.61*pool*sst(460.,85.,fw)+.72*grain;
 if(sea>0.&&max(a.b,a.g)>.001){
  // Deeper water carries a wider, cooler suspension beyond the ochre shoals.
  float silt=clamp(a.b*(1.+.51*grain+.19*pool)+.53*a.g,0.,1.);
  float core=clamp(a.a+.28*a.r,0.,1.);
  vec3 plume=mix(vec3(.012,.125,.132),vec3(.068,.136,.105),sst(.25,.77,silt+.12*pool));
  plume=mix(plume,vec3(.171,.132,.063),sst(.13,.88,core+.24*grain));
  plume=mix(plume,vec3(.037,.118,.117),a.r*sst(-48.,0.,h));
  base=mix(base,plume,sea*sst(-760.,-280.,h)*sst(.015,.68,silt)*.82);
 }
 if(sea>=1.)return base;
 float fan=sst(245.,118.,h)*sst(.064,.016,slope);
 float marsh=max(cover*.76,a.g*fan)*sst(2900.,850.,fw);
 // Reeds on the natural levees, darker backwaters and bright silt bars.
 vec3 reeds=mix(vec3(.016,.047,.026),vec3(.098,.142,.043),sst(.21,.78,mottled));
 reeds=mix(reeds,vec3(.042,.084,.066),sst(29.,3.,h)*sst(.59,.25,mottled));
 float bank=sst(.53,.91,a.g+.27*grain)*fan;
 vec3 flood=mix(base,reeds,marsh);
 flood=mix(flood,vec3(.199,.16,.073),bank*sst(.54,.86,mottled)*.68);
 float stream=a.r*fan;
 vec3 channel=mix(vec3(.006,.033,.046),vec3(.037,.118,.117),sst(76.,1.,h));
 channel=mix(channel,vec3(.166,.137,.067),sst(.55,.88,mottled)*sst(58.,0.,h)*.64);
 gLit*=1.-stream*(1.-sea);
 return mix(base,mix(flood,channel,stream),1.-sea);
}
// (Q403, PLAYTEST #99) hw: how much the height changes across this pixel (fwidth in main). The coast was a hard h < 0
// per pixel, a staircase from afar; now sea and land blend over ±hw/2 (sharp close up, soft from orbit), and the
// shallow fringe and the beach widen with it
// Use the same glacial belt on the two sides of the waterline.
// Steep banks expose tilted beds. Wet toes are dark, sheltered ledges
// keep a little vegetation, and the surf breaks up around the skerries.
float fjordBank(vec3 g,vec4 w,float fw){
 float belt=sst(.66,.82,abs(g.y))*sst(.08,.35,w.y)*sst(1800.,400.,w.x);
 if(belt<=0.)return 0.;
 float r=abs(fjordField(g).x);
 return belt*sst(.005,.026,r)*sst(.107,.061,r)*sst(730.,210.,fw);
}
void fjordRock(vec3 pf,vec3 loc,float h,float fw,float slope,float bank,inout vec3 col,inout vec3 npf){
 vec3 p=pf*uPR;
 vec4 fault=bedrock(p/11400.,fw*(64./11400.));
 vec4 joint=bedrock((p+fault.xyz*19.)/1600.,fw*.04);
 vec4 chip=bedrock(loc/250.,fw*.256);
 float face=sst(.024,.176,slope+.036*joint.w);
 float veil=bank*sst(960.,380.,h)*max(face,.88*sst(77.,8.,h));
 float cut=sst(39.,6.,fw);
 float phase=h*.087+dot(p,vec3(.009,-.013,.006))+fault.w*2.9+joint.y*1.15+chip.y*.51;
 float beds=sin(phase)+.52*sin(phase*2.67+chip.w)*sst(14.,2.,fw);
 float seam=sst(-.64,-1.21,beds)*cut;
 float vein=sst(.55,1.34,beds)*cut;
 vec3 stone=mix(vec3(.046,.053,.063),vec3(.19,.149,.107),sst(-.33,.45,fault.y+.54*joint.x));
 stone*=clamp(1.+1.35*joint.w+1.09*chip.w-.32*seam+.21*vein,.29,1.76);
 stone=mix(stone,vec3(.047,.072,.032),sst(.23,.045,slope)*sst(29.,78.,h)*sst(.04,.27,joint.y+fault.x));
 stone*=mix(.39,1.,sst(1.,19.,h+chip.w*9.));
 col=mix(col,stone,veil);
 vec3 bump=joint.xyz*.49+chip.xyz*.36+pf*(.11*beds*cut);
 npf=normalize(npf+(bump-npf*dot(npf,bump))*veil);
 gRockFill=max(gRockFill,.85*veil);
 gLit*=1.-veil;
}
vec3 fjordSurf(vec3 pf,vec3 loc,float dp,float fw,float bank,vec3 sea){
 vec4 shoal=bedrock(pf*(uPR/7900.),fw*(64./7900.));
 vec4 spray=bedrock(loc/500.,fw*.128);
 float shelf=sst(208.,30.,dp+86.*shoal.w);
 float wash=sst(26.,1.,abs(dp-7.+18.*shoal.z+11.*spray.y));
 float lace=sst(-.24,.23,shoal.y+spray.x+.44*spray.w);
 vec3 water=mix(vec3(.008,.047,.074),vec3(.019,.107,.121),shelf);
 water=mix(water,vec3(.34,.49,.47),wash*(.07+.83*lace));
 return mix(sea,water,bank*sst(310.,119.,dp));
}
vec3 tellus(vec3 pf,inout vec3 npf,float h,vec2 gx,float det,float fade,float fw,float hw,out float ocean,vec3 loc){
 gRockFill=0.;gMarsh=0.;
 gPack=0.;
 float sea=hw>1.?sst(.5*hw,-.5*hw,h):step(h,0.);vec3 seaC=vec3(0.);ocean=sea;
 if(sea>0.){float dp=max(-h,0.);vec3 col=mix(vec3(.007,.04,.11),vec3(.003,.016,.06),sst(200.,3000.,dp));col=mix(col,vec3(.006,.03,.045),.45*sst(.55,.85,abs(pf.y)));   // (Q323) greener cold seas
  seaC=mix(col,vec3(.02,.11,.12),pow(sst(70.+.5*hw,0.,dp),2.));                      // shallow turquoise over the shelf
  // Fractured basalt shores on the active island arcs. Break the surf
  // into strands across the shallow shelf, filtering out the finer spray.
  if(uVolcano>.5&&dp<110.&&fw<430.){
   float coast=sst(.41,.75,wTex(toGen(pf)).z)*sst(430.,105.,fw);
   if(coast>0.){
    vec4 rock=bedrock(pf*(uPR/5200.),fw*(64./5200.));
    vec4 spray=bedrock(loc/500.,fw*(64./500.));
    float breakers=sst(36.,4.,abs(dp-14.+22.*rock.y+10.*spray.w));
    float lace=sst(-.13,.23,rock.x+spray.z+.4*rock.w);
    vec3 surf=mix(vec3(.015,.143,.172),vec3(.43,.58,.56),breakers*(.14+.86*lace));
    seaC=mix(seaC,surf,coast*sst(110.,21.,dp));
   }
  }
  if(uReefs>.5&&abs(pf.y)<.50&&dp<960.&&fw<3800.)seaC=reefWater(pf,dp,fw,seaC);
  if(uFjordCraft.w>.5&&abs(pf.y)>.66&&dp<310.&&fw<730.){
   vec3 fg=toGen(pf);float bank=fjordBank(fg,wTex(fg),fw);
   if(bank>.001)seaC=fjordSurf(pf,loc,dp,fw,bank,seaC);
  }
  if(uPolar>.5&&abs(pf.y)>.891)seaC=packIce(pf,h,fw,seaC);
  if(sea>=1.)return seaC;}
 vec3 g=toGen(pf);vec4 w=wTex(g),cl=texture(uClim,wUV(g));
 float T=cl.x-6.5*max(h-max(w.x,0.),0.)/1000.,W=cl.y,m=w.y,v=w.z,sf=w.w,slope=1.-dot(npf,pf);
 vec3 rainf=vec3(.022,.065,.02),sav=vec3(.19,.16,.075),hdes=vec3(.36,.26,.14),tfor=vec3(.035,.085,.028),grass=vec3(.10,.16,.045),cdes=vec3(.27,.23,.16),
  taiga=vec3(.026,.05,.034),stp=vec3(.17,.15,.085),tund=vec3(.18,.17,.13),rock=vec3(.16,.14,.12),snow=vec3(.6,.64,.68);   // fresh snow is ~.8, but at .8 the tone curve flattens it and the relief disappears
 vec3 hot=mix(mix(hdes,sav,sst(.3,.42,W)),rainf,sst(.64,.8,W)),tmp=mix(mix(cdes,grass,sst(.24,.36,W)),tfor,sst(.5,.62,W)),cld=mix(stp,taiga,sst(.3,.42,W));
 vec3 col=mix(cld,tmp,sst(4.,10.,T));col=mix(col,hot,sst(15.,21.,T));col=mix(tund,col,sst(-4.,1.,T));
 col=mix(col,vec3(.045,.07,.035),sst(.7,.85,W)*sst(80.,20.,h)*sst(.15,.05,m)*sst(3.,8.,T));   // wetlands
 gMarsh=sst(.67,.91,W)*sst(76.,24.,h)*sst(3.,8.,T);
 float mid=fbm(pf*90.+2.);col*=.72+.56*mid;col=mix(col,tfor,sst(.56,.7,fbm(pf*420.))*.4*sst(.3,.5,W)*sst(0.,6.,T));
 col=mix(col,vec3(.62,.6,.55)*(.9+.2*mid),sst(.3,.7,sf));                                    // salt pans
 // On arid plains, keep dunes away from the sea, mountains and launch ranges.
 float arid=sst(.345,.235,W)*sst(6.,15.,T)*sst(.23,.084,m)*sst(.42,.09,v);
 float dry=max(arid,sst(.07,.38,sf))*sst(.067,.013,slope)*sst(9.,42.,h)*sst(4700.,1250.,fw);
 if(dry>.001)for(int i=0;i<4;i++){
  if(i>=uNS)break;
  dry*=sst(2500.,4800.,length(pf-uSites[i].xyz)*uPR);
 }
 if(dry>.001)dryGround(pf,loc,h,cl.w,sf,dry,fw,hw,npf,col);
 col=mix(col,vec3(.06,.055,.05),sst(.3,.6,v)*sst(200.,700.,h));                              // basalt on the volcanic arcs
 col=mix(col,vec3(.17,.15,.10),sst(12.+.3*hw,3.,h)*.8);                                     // beaches (wider from afar, Q403)
 col=mix(col,rock*(.8+.4*mid),max(sst(.06,.2,slope),sst(1.,-3.,T)*.55));                    // cliffs, and bare ground above the trees
 // (Q509) Break up the smooth hills with stands, glades and a sunward rim on the crowns.
 // Planet-fixed metres, with each scale gone before its features shrink to a pixel.
 gStand=0.;gCrown=1.;
 float green=sst(.28,.55,W)*sst(-1.,5.,T)*sst(5.,24.,h)*sst(.16,.045,slope)*(1.-sf)*(1.-v);
 // The launch ranges have their own scrub, with a glade around each pad.
 if(uNS>0)green*=sst(350.,1500.,length(pf-uSites[0].xyz)*uPR);
 if(fw<160.&&green>.01){
  vec3 p=pf*uPR;
  float broad=vn(p/310.)-.5,small=sst(62.,14.,fw)*(vn(p/81.)-.5);
  gStand=sst(160.,40.,fw)*(broad+.62*small);
  float close=sst(12.,2.,fw);
  if(close>0.){
   vec3 q=p/7.,sun=uProt*uSun;
   float crown=vn(q),rim=vn(q+.44*(sun-pf*dot(pf,sun)));
   gCrown=max(.32,1.+close*(1.05*(crown-.5)+.68*(crown-rim)+.35*(det-.5)));
   gStand+=.32*close*(crown-.5);
  }
  float cover=sst(.59,.79,vn(p/840.)+.55*gStand+.22*(W-.6))*green*sst(160.,35.,fw);
  col*=1.+green*(.38*gStand+.21*(gCrown-1.));
  col=mix(col,col*vec3(.46,.60,.53)*mix(1.,gCrown,.69),cover);
 }
 // (Q401) farmland where it's green, mild, flat and settled (it replaced v1.x's faint close-up tint of 260 m squares)
 if(${FARM_FX?1:0}==1){float suit=sst(.22,.35,W)*mix(1.,.55,sst(.9,1.3,W))*sst(.08,.03,slope)*sst(4.,9.,T)*sst(31.,26.,T)*(1.-sf)*sst(2200.,1200.,h)*sst(.7,.45,m)*sst(5.,25.,h);
  // (Q651, PLAYTEST #189) fields keep to plains: the slope above is the pixel's own (it let fields up 14° and changed as
  // the normal smoothed with distance); this one is over a fixed 300 m of the five coarse octaves: all the fields under
  // 4°, none past 8.5°. This world is steep (round Kamar the median over 300 m is 6°, a fifth of the land under 3°), so
  // gentler limits left almost no fields
  if(suit>.01){vec3 f1=normalize(cross(vec3(0,1,0),pf)+vec3(1e-6,0,0)),f2=cross(pf,f1);vec3 fh;
   for(int j=0;j<uSlopeSamples;j++)fh[j]=terr(j==0?pf:normalize(pf+(j==1?f1:f2)*(300./uPR)),5.);
   suit*=sst(.15,.07,length(fh.yz-fh.x)/300.);}
  if(suit>.01){float frac=suit*farmSettle(pf),k=clamp(fw/4000.,0.,.3),fm=sst(1.-frac-.06-k,1.-frac+.06+k,vn(pf*220.)*.65+vn(pf*700.)*.35);
   float dS=1e9;for(int i=0;i<4;i++){if(i>=uNS)break;dS=min(dS,length(uSites[i].xyz-pf)*uPR);}
   fm*=sst(2500.,4000.,dS);   // a cleared range round each pad, no fields
   if(fm>.001){col=mix(col,farmland(pf,gx,W,fw,frac,col,det,fade),fm);gLit*=fm;}}}
 // (Q401) the range round a pad is cleared scrub, not lawn: dark brush and dry pale grass in patches (~20–80 m),
 // their contrast fading with the footprint
 {float dS=1e9;for(int i=0;i<4;i++){if(i>=uNS)break;dS=min(dS,length(uSites[i].xyz-pf)*uPR);}
  if(dS<6000.){vec3 pp=pf*uPR;float n=vn(pp/70.)*.6+vn(pp/19.)*.4,k=sst(6000.,2500.,dS)*sst(60.,8.,fw);
   vec3 sc=col*mix(vec3(.62,.75,.6),vec3(1.45,1.2,.78),sst(.3,.7,n))*vec3(1.05,.95,.85);sc=mix(sc,vec3(dot(sc,vec3(.3,.55,.15)))*vec3(1.05,1.,.85),.35);   // muted: a range, not a lawn
   col=mix(col,sc,k*.9);}}
 col*=mix(1.,.85+.3*det,fade);   // ×1 at fade 0: the old .85 floor made a visible ring where fade starts
 // snow and ice hold on gentle ground only: faces steeper than ~35° stay bare rock, which is what gives a range its relief
 float steep=sst(.12,.3,slope),sn=sst(-.5,-5.,T)*(1.-steep)*sst(.35,.7,vn(pf*220.)+.3),ice=sst(-11.,-15.,T)*(1.-.85*steep);
 // (Q52) the high ranges were one white cap: wind-scoured rock shows through where the ice is thin (outcrops on a ~4 km
 // and ~1.2 km noise, more on steeper slopes, none on flat ice sheets), old blue glacier ice in the hollows, and the snow's tone varies
 if(uIv>0.){float ex=vn(pf*300.)*.6+vn(pf*1100.)*.4,bare=sst(.55,.68,ex+.25*sst(.05,.12,slope))*sst(.003,.02,slope);ice*=1.-.85*bare*uIv;sn*=1.-.85*bare*uIv;
  snow=mix(snow,vec3(.42,.52,.62),sst(.6,.78,vn(pf*640.+5.))*.45*uIv*sst(.02,.0,slope))*(1.-.1*uIv+.2*uIv*mid);}
 float k=sst(155.,34.,fw)*sst(70.,520.,h)*max(sst(.13,.6,max(m,v)),sst(.05,.18,slope));
 if(uNS>0)k*=sst(2000.,4500.,length(pf-uSites[0].xyz)*uPR);
 if(k>.001)rockFace(pf,loc,h,fw,v,k,npf,col,snow,sn,ice);
 // The same arcs have dark gravel and black sand just above the wash.
 if(uVolcano>.5&&v>.41&&h<110.&&fw<430.){
  vec4 sand=bedrock(pf*(uPR/5200.),fw*(64./5200.));
  float shore=sst(.41,.75,v)*sst(430.,105.,fw)*sst(80.,11.,h+40.*sand.z);
  col=mix(col,vec3(.028,.026,.031)*clamp(.95+1.2*sand.w+.5*det,.5,1.7),shore);
 }
 if(uVolcano>.5&&v>.15&&fw<920.)volcanicRock(g,pf,loc,v,fw,col);
 if(uFjordCraft.w>.5&&abs(pf.y)>.66&&h<960.&&fw<730.){
  float bank=fjordBank(g,w,fw);
  if(bank>.001)fjordRock(pf,loc,h,fw,slope,bank,col,npf);
 }
 if(uPolar>.5&&abs(pf.y)>.83&&T<-.5)glacier(g,pf,loc,fw,slope,T,m,w.x,snow,ice,npf);
 return mix(mix(col,snow,max(sn,ice)),seaC,sea);}
// clouds: one thin shell at 3 km. Coverage is the same value noise, in planet-fixed coordinates (so weather turns with the
// planet) drifting slowly (uCT), with a large-scale term that groups cells into weather systems.
// A cheap domain warp (three value-noise lookups) swirls the cells; stretching y makes them run east–west like zonal winds.
// fw: the pixel's footprint on the shell (unit-sphere units). Far and grazing samples widen the threshold toward the mean
// coverage instead of aliasing into speckle and a hard bright rim where the shell is seen edge-on.
// (Q323, BEAUTY B6.1) From mid orbit the deck was a white swirl hiding every continent, though the planet is ~85 % clear
// at full detail (sim/space.js cloudAt): the far-field widening was lopsided (the window's low edge fell 0.3, its high
// edge rose 0.12), so a blurred pixel came out about 4× cloudier than the ground under it. It now widens evenly about
// the same centre. Also a milder stretch (×1.25 along y, not ×1.8: fewer streaks), a large-scale patchiness term, and
// mild latitude belts (a wetter equator, clearer subtropics, the storm tracks). cloudAt carries the same formula.
float cloudCovF(vec3 u,float fw){vec3 w=vec3(vn(u*4.+uCT*.3),vn(u*4.+vec3(5.2,1.3,uCT*.3)),vn(u*4.+vec3(9.1,uCT*.3,2.7)))-.5;
 vec3 q=(u+w*.26)*vec3(7.,8.75,7.)+vec3(uCT,0.,uCT*.6);
 float la=abs(u.y),belt=.03*(1.-smoothstep(.0,.16,la))-.05*smoothstep(.16,.26,la)*(1.-smoothstep(.5,.62,la))+.02*smoothstep(.66,.8,la)*(1.-smoothstep(.9,.97,la));
 float c=fbm(q)+.35*(fbm(u*1.7+vec3(4.,1.,uCT*.2))-.5)+.18*(vn(u*2.6+vec3(7.,uCT*.1,3.))-.5)+belt,k=clamp(fw*15.,0.,.3);return smoothstep(.55-k,.72+k,c)*(1.-k*.8);}   // k grows once the finest octave (~1/220 of the radius) is under a pixel: the weather cells stay sharp from mid orbit
float cloudCov(vec3 u){return cloudCovF(u,0.);}
// the deck with depth, near a low camera (uVk > 0: the camera is under ~20 km): a slab from 2 to 5.5 km marched out to
// uVD. Coverage comes from uCov, cloudCovF baked round the point under the camera (gnomonic, half-extent uCvX m; the
// same coverage the shell and cloudAt use), and sets each column's height: thin cover makes low puffs, thick cover
// towers. Two octaves of 3D value noise (planet-fixed, drifting) erode it into billows. Lit by height in the column (tops
// bright, bellies dark), one step toward the sun, and the sky; aerial perspective like the shell's.
float covNear(vec3 cu){float g=dot(cu,uCv0);vec2 uv=uPR*vec2(dot(cu,uCvE),dot(cu,uCvN))/(g*uCvX)*.5+.5;
 if(g<=0.||any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))return 0.;return texture(uCov,uv).r;}
float cdLod=0.;   // (Q250) the march's step length over the billows' scale: their finer octave fades where steps outgrow it (set by SLAB_MAIN)
float cloudDens(vec3 q){float r=length(q);vec3 u=q/r,cu=uProt*u;float hf=(r-uPR-2000.)/3500.;if(hf<0.||hf>1.)return 0.;
 float c=covNear(cu);if(c<.01)return 0.;
 vec3 w=cu*uPR+vec3(uCT*400.,0.,uCT*250.);float n=vn(w/650.)*.65+mix(vn(w/230.),.5,cdLod)*.35,tw=vn(w/2600.);
 float top=mix(.15,1.,c*c*(3.-2.*c))*(.45+1.1*tw)*mix(1.,.55+.9*vn(w/9000.+3.7),uVv),shape=smoothstep(0.,.06,hf)*smoothstep(top,top*.5,hf);
 return clamp(c*shape*1.9-(1.-n)*.85,0.,1.);}
// ---- the sky behind everything (aerofx; PLAYTEST #10). Inertial directions, so the sky turns as the planet does not.
// The home galaxy is generated from the world seed (galaxyParams): a band on a great circle (normal uGx) with a bulge at
// its centre (uGc), dust lanes along its midplane, a satellite galaxy (uGs: direction, size) and a nebula (uGn).
// uGp = (band half-width, bulge size, dust, arm contrast); uGt = the band's tint.
${SKY_B5?`vec3 galaxy(vec3 d,out float band){vec4 g=texture(uGalC,d);band=g.a;return uGalE>.5?g.rgb*g.rgb*.05:g.rgb;}   // (Q321) baked; RGBA8 stores sqrt(20 c)
// stars (Q321): three layers on hashed cells, ~40 bright, ~300 medium, ~1,500 faint in a 60° frame, more along the band;
// brightness by a power law, colour by temperature; each a small sharp disc at least a pixel wide (no shimmer as the view
// turns), a soft halo on the brightest. uStK lifts them when the exposure is low (the floor, D18.2: in daylight only the
// brightest stay). The twinkle is deliberate (Caio 2026-10-12): each star's brightness drifts on its own seed, ±35 %.
vec3 starsAt(vec3 d,float band){vec3 c=vec3(0.);
 for(int k=0;k<3;k++){float sc=k==0?90.:k==1?200.:420.;vec3 sd=d*sc,ci=floor(sd);
  float th=(k==0?.9967:k==1?.995:.994)-(k==2?.02:.002)*band;if(h3(ci)<th)continue;
  vec3 j=vec3(h3(ci+3.1),h3(ci+7.7),h3(ci+1.3));float r=length(d-normalize((ci+.3+j*.4)/sc));
  float m=h3(ci+9.),br=k==0?.25+2.2*pow(m,5.):k==1?.07+.25*pow(m,2.):.025+.05*m;
  float t=h3(ci+5.3);vec3 tc=t<.1?vec3(.62,.74,1.):t<.45?vec3(.88,.92,1.):t<.75?vec3(1.,.95,.84):t<.92?vec3(1.,.84,.62):vec3(1.,.66,.45);
  float ph=h3(ci+2.2)*6.2832,f=1.5+2.5*h3(ci+4.4),tw=max(1.+.35*(.5*sin(uStT*f+ph)+.3*sin(uStT*f*2.3+ph*1.7)+.2*sin(uStT*f*5.1+ph*.3)),0.);
  float rad=min(uSPx*(.6+.45*sqrt(br)),.22/sc);c+=tc*br*tw*exp(-r*r/(rad*rad))*.9;}   // uSPx: a pixel of the screen, not of a view drawn above it (v1.366), or the stars thin out as the view is supersampled
 // (PLAYTEST #96) the brightest stars' halo reaches past their cell, so it comes from the 2×2×2 cells nearest this
 // pixel (it was cut straight at the border), fading to nothing within half a cell, which those always cover; each star kept by the band at its own place, so the halo can't half-vanish
 vec3 c0=floor(d*90.-.5);for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 ci=c0+vec3(x,y,z);float hs=h3(ci);if(hs<.9947)continue;
  float m=h3(ci+9.),br=.25+2.2*pow(m,5.);if(br<=1.2)continue;vec3 j=vec3(h3(ci+3.1),h3(ci+7.7),h3(ci+1.3)),sd=normalize((ci+.3+j*.4)/90.);
  if(hs<.9967-.002*textureLod(uGalC,sd,0.).a)continue;float r=length(d-sd),t=h3(ci+5.3);
  vec3 tc=t<.1?vec3(.62,.74,1.):t<.45?vec3(.88,.92,1.):t<.75?vec3(1.,.95,.84):t<.92?vec3(1.,.84,.62):vec3(1.,.66,.45);
  float ph=h3(ci+2.2)*6.2832,f=1.5+2.5*h3(ci+4.4),tw=max(1.+.35*(.5*sin(uStT*f+ph)+.3*sin(uStT*f*2.3+ph*1.7)+.2*sin(uStT*f*5.1+ph*.3)),0.);
  c+=tc*br*tw*.015*exp(-r/(uSPx*5.))*smoothstep(.5/90.,.15/90.,r);}   // and fades out within half a cell, inside the cells that draw it
 return c*uStK;}
// the sun (Q321): a limb-darkened disc (0.27°) that clips to white at any exposure, a tight glare and a faint veil; no
// diffraction spikes (they were a camera's, fixed to the screen)
vec3 sunAt(vec3 d){float sdn=dot(d,uSun);if(sdn<0.)return vec3(0.);float th=acos(clamp(sdn,-1.,1.)),r=th/.0047;
 float disc=r<1.?(1.-.55*(1.-sqrt(1.-r*r))):0.;disc*=smoothstep(1.,.92,r);
 return vec3(1.,.97,.92)*(disc*250.+exp(-th/.003)*4.+exp(-th/.02)*.35+exp(-th/.15)*.015);}   // the game's bloom spreads it: kept small
`:`vec3 galaxy(vec3 d,out float band){float b=dot(d,uGx),lc=dot(d,uGc),cl=.5+.5*lc,w=uGp.x*(.6+.9*cl*cl);   // the band widens toward the centre
 band=exp(-b*b/(w*w));float ac=acos(clamp(lc,-1.,1.)),bulge=exp(-ac*ac/(uGp.y*uGp.y))*exp(-b*b/(uGp.y*uGp.y*.35));
 // everything sampled on the sphere (no angle coordinates, so no seams); clumps stretched along the band by squashing
 // the noise across it
 vec3 q=d-uGx*b*.65;float n=vn(q*7.)*.5+vn(q*19.+1.7)*.3+vn(q*53.+4.1)*.2,arm=mix(1.,smoothstep(.3,.75,vn(q*4.+2.)),uGp.w);
 float dust=uGp.z*smoothstep(.38,.62,vn(q*13.+3.)*.6+vn(q*37.)*.4)*exp(-b*b/(w*w*.15));
 float I=(band*(.3+1.1*n*n)*arm+bulge*2.2)*(1.-.8*dust)+band*.15;
 vec3 c=mix(uGt,vec3(1.,.8,.55),clamp(bulge*1.4,0.,1.))*I*.07;
 float sa=acos(clamp(dot(d,uGs.xyz),-1.,1.));c+=vec3(.8,.86,1.)*exp(-sa*sa/(uGs.w*uGs.w))*(.5+.7*vn(d*70.))*.022;
 float na=acos(clamp(dot(d,uGn.xyz),-1.,1.));c+=vec3(1.,.32,.42)*exp(-na*na/(uGn.w*uGn.w))*smoothstep(.35,.8,vn(d*26.)*.6+vn(d*80.)*.4)*.05;
 return c;}
// stars: two layers on hashed cells; colours by temperature (blue-white → orange-red), a few bright ones, many faint, and
// more of them along the galactic band
vec3 starsAt(vec3 d,float band){vec3 c=vec3(0.);
 for(int k=0;k<2;k++){float sc=k==0?220.:560.;vec3 sd=d*sc,ci=floor(sd),j=vec3(h3(ci+3.1),h3(ci+7.7),h3(ci+1.3));
  float th=k==0?.993-.004*band:.9965-.012*band;if(h3(ci)<th)continue;
  float t=h3(ci+5.3),br=(k==0?.25+3.5*pow(h3(ci+9.),5.):.12+.25*h3(ci+9.)),r=length(fract(sd)-j*.6-.2);
  vec3 tc=t<.12?vec3(.7,.8,1.):t<.55?vec3(.95,.97,1.):t<.8?vec3(1.,.92,.75):vec3(1.,.72,.5);
  c+=tc*br*smoothstep(k==0?.22:.16,0.,r)*.6;}
 return c;}
// the sun: a limb-darkened disc (0.27°), a corona and wide glow, and four diffraction spikes in screen space
vec3 sunAt(vec3 d){float sdn=dot(d,uSun);if(sdn<0.)return vec3(0.);float th=acos(clamp(sdn,-1.,1.)),r=th/.0047;
 float disc=r<1.?(1.-.55*(1.-sqrt(1.-r*r))):0.;disc*=smoothstep(1.,.92,r);
 vec3 q=d-uSun*sdn;float a=atan(dot(q,uU),dot(q,uR));
 float sp=(pow(abs(cos(a*2.)),600.)+.4*pow(abs(cos(a*2.+.785)),500.))*exp(-th/.025)*smoothstep(.003,.006,th);   // camera-fixed spikes (a lens artefact)
 return vec3(1.,.96,.88)*(disc*60.+exp(-th/.0035)*3.+exp(-th/.02)*.35+exp(-th/.12)*.04+sp*1.6);}
`}float cloudShadow(vec3 p){float b=dot(p,uSun),c=dot(p,p)-uCR*uCR;if(c>0.||uCR<=0.)return 1.;vec3 q=p+uSun*(-b+sqrt(max(b*b-c,0.)));return 1.-.7*cloudCov(uProt*normalize(q));}
// (Q374, PLAYTEST #11) the planets as points of light on the stars' scale (planetSky: br from each one's magnitude,
// as the stars' brightest is ~−1.5), sharp and steady (no twinkle in space or air: they're discs, not points), under
// the stars' exposure floor uStK. uPlnD = direction, br; uPlnC = colour, its point's radius in pixels
vec3 planetsAt(vec3 d){vec3 c=vec3(0.);for(int i=0;i<6;i++){if(i>=uNPl)break;vec4 P=uPlnD[i];float r=length(d-P.xyz),rad=uSPx*uPlnC[i].w;
 if(r<rad*4.)c+=uPlnC[i].rgb*P.w*exp(-r*r/(rad*rad))*.9;}return c*uStK;}
// the cloud volume's own shadow on the ground (QUEUE Q65): the light through the 2–5.5 km slab toward the sun (the
// volume's extinction 1/180 m⁻¹, floor 0.25 for skylight); blended into the shell's shadow by uVk and a fade at the bake's
// edge, so the shadows under the deck match the clouds drawn above them. uVs = 0 turns it off (A/B). (Q379) The march
// toward the sun (5 cloudDens per ground pixel, 1.4 ms of the pad's sky pass, Q326) is baked: uShd holds it from the
// slab's base (SHD_FS, on uCov's grid), and a ground point reads it where its sun ray reaches 2 km (exact below 2 km).
float cloudShadowV(vec3 p){float sh=cloudShadow(p);if(uVk*uVs<=0.)return sh;vec3 cu=uProt*normalize(p);float g=dot(cu,uCv0);
 vec2 uv=uPR*vec2(dot(cu,uCvE),dot(cu,uCvN))/(g*uCvX)*.5+.5;float e=max(abs(uv.x-.5),abs(uv.y-.5)),w=uVk*uVs*(1.-smoothstep(.36,.47,e))*step(0.,g);
 float s=dot(normalize(p),uSun);if(w<=0.||s<=.02)return sh;vec3 qu=uProt*normalize(p+uSun*max(2000.-(length(p)-uPR),0.)/s);
 vec2 uq=uPR*vec2(dot(qu,uCvE),dot(qu,uCvN))/(dot(qu,uCv0)*uCvX)*.5+.5;
 return mix(sh,texture(uShd,uq).r,w);}
void main(){
 vec3 d=normalize(uR*vNdc.x*uTan.x+uU*vNdc.y*uTan.y+uF);
 float hT=0.,tP=march(d,hT,coarseStart()),tM=1e30;float hwT=fwidth(tP)<.3*tP?min(fwidth(hT),2000.):0.;   // (Q403) the height's change across the pixel, here where control flow is uniform; none at a silhouette
#ifdef SIMPLE_SKY
 vec3 hitPos=d*min(tP,2.e8);
 vec3 face=cross(dFdx(hitPos),dFdy(hitPos));
#endif
 if(uSelDOn>.5){float hS;tM=selHit(hS);}else{vec2 hm=sph(uMc,uMcc,d);if(uMcc>0.&&hm.x>0.)tM=hm.x;}   // (Q91) Selene's relief, else its sphere
 float tH=min(tP,tM);vec3 trans;vec3 ins=scatter(d,tH,trans);vec3 col;vec4 atl=vec4(0.);float atlL=1.,vis=0.;
 if(tP<tM){
  vec3 p=d*tP-uPc,n=normalize(p),pf=uProt*n,loc=uProt*(d*tP)+uPdet;
  float fw=tP*uPix/max(-dot(d,n),.06),lt=asin(clamp(pf.y,-1.,1.));vec2 gx=vec2(atan(pf.z,pf.x)*cos(lt),lt)*uPR;   // footprint, ground coords (m)
#ifdef SIMPLE_SKY
  // Depth derivatives are noisy at metre scales. Fade them in only when the
  // footprint is wide enough, and reject faces across a silhouette.
  vec3 npf=pf;
  if(fw>2.&&hT>=0.&&dot(face,face)>1e-12){
   vec3 f=uProt*normalize(face);float v=dot(pf,f);
   if(abs(v)>.35)npf=normalize(mix(pf,sign(v)*f,.75*sst(2.,18.,fw)));
  }
  vec2 climate=textureLod(uClim,wUV(toGen(pf)),0.).xy;
  float temp=climate.x-.004*max(0.,hT),wet=climate.y;
  vec3 land=mix(vec3(.32,.23,.13),vec3(.054,.08,.029),sst(.26,.78,wet));
  land=mix(land,vec3(.14,.12,.10),sst(1200.,3900.,hT));
  land=mix(land,vec3(.6,.64,.68),sst(0.,-8.,temp));
  vec3 sea=mix(vec3(.015,.10,.12),vec3(.003,.016,.06),sst(0.,900.,-hT));
  vec3 alb=sea;
  if(hT>=0.){
   alb=land*(.8+.4*vn(pf*900.));
   if(fw<40.)alb*=1.+.9*(detailF(loc,fw)-.5)*sst(40.,5.,fw);
   vec3 pv=loc-uPadL;
   if(uPadK.x>-.5&&dot(pv,pv)<1.44e8){
    float paved;alb=padGround(vec2(dot(pv,uPadE),dot(pv,uPadS)),alb,fw,paved);
   }
   if(uWayN>0&&fw<67.)highwayGround(loc-uWayBase,fw,alb,gLit);
  }
  vec2 eq=vec2(atan(pf.z,pf.x)/6.2831853+.5,lt/3.1415927+.5);
  float ndl=dot(n,uSun),light=max(0.,dot(npf,uProt*uSun))*sst(-.05,.08,ndl);
  col=alb*(vec3(.015,.023,.04)+light*sunTrans(p+20.*n)*5.*cloudShadow(p));
  if(hT>=0.)col+=vec3(1.,.6,.25)*textureLod(uCity,eq,max(0.,log2(fw/3900.))).g*.55*(1.-sst(-.12,.05,ndl));
  col+=vec3(1.,.6,.25)*gLit*.55*(1.-sst(-.12,.05,ndl));
  if(uAtl>0.){atl=texture(uAtlas,eq);atlL=.5+.5*smoothstep(-.12,.2,ndl);}
#else
  float fade=sst(4000.,150.,tP),det=fade>0.?detailF(loc,fw):.5,oc;
  // the terrain normal from the height field (planet-fixed), over about a pixel and a half
  vec3 npf=pf;if(hT>=0.){float kF=octT(tP,tP*uPix),eps=max(fw*1.5,1.);vec3 t1=normalize(cross(vec3(0,1,0),pf)+vec3(1e-6,0,0)),t2=cross(pf,t1);
   // On high ground a one-metre difference amplifies float rounding into visible stripes.
   // Average the underlying slope over a few metres. The detailed material supplies the fine normal.
   if(uNS==0||length(pf-uSites[0].xyz)*uPR>4500.)eps=max(eps,mix(1.,8.,sst(600.,1800.,hT)));
   // Low glacial troughs have the same precision issue as mountaintops.
   if(uPolar>.5)eps=max(eps,5.*sst(.83,.9,abs(pf.y)));
   vec2 rise;
   for(int j=0;j<uSlopeSamples-1;j++)rise[j]=terr(normalize(pf+(j==0?t1:t2)*(eps/uPR)),kF)-hT;
   npf=normalize(pf-(t1*rise.x+t2*rise.y)/eps);
   if(uPadK.x>1.5){vec2 q=padXZ(pf);if(dot(q,q)<${SHAPE_R*SHAPE_R}.&&abs(siteShapeG(q))>.05)npf=normalize(mix(npf,pf,.5));}}   // (Q105) the pad's own ground: relief shading halved, so a cut bank facing away from the sun isn't black (the sky's ambient is ~1 %)
  float bankSlope=1.-dot(npf,pf);
  gLit=0.;vec3 alb=tellus(pf,npf,hT,gx,det,fade,fw,hwT,oc,loc);
  alb=estuary(pf,alb,oc,hT,fw,bankSlope);
  // (Q105) the site's own ground cover, in the nearest pad's frame: Coastal's clearing of cut grass, the jungle's dark,
  // mottled canopy round it (the rails and the assembly building kept clear, down to the beach when wet; the contrast
  // makes the treeline, since an equatorial site's own colour is already rainforest), Isle's pasture on its headland
  if(oc<.5&&(abs(uPadK.x-3.)<.5||uPadK.x>4.5)){vec3 pv=loc-uPadL;vec2 q=vec2(dot(pv,uPadE),dot(pv,uPadS));float far=1.-sst(1100.,1600.,length(q));
   if(far>0.&&uPadK.x<3.5){float al_;vec2 dr_;float jm=sst(66.,82.,length(q*vec2(1.,.9))+8.*vn(vec3(q/23.,5.)))*(1.-(1.-sst(14.,20.,abs(q.x)))*sst(-178.,-166.,q.y)*step(q.y,0.))
     *(1.-uPadK.z*sst(340.,372.,q.y+10.*sin(q.x*.019)))
     *(uRdN>1?sst(6.,11.,roadD(q,al_,dr_)):1.)*(uGate.z>0.?sst(1.2,2.6,abs(length(q)-uGate.z)):1.);float cn=vn(vec3(q/6.,9.))+.5*vn(vec3(q/2.3,4.));
     alb=mix(alb,mix(vec3(.11,.15,.05)*(.9+.2*vn(vec3(q/13.,2.))),vec3(.011,.03,.011)*(.35+1.1*cn),jm),far);}
   else if(far>0.){float pm=1.-sst(.05,.3,siteShapeG(q)/min(uPadK.y,-1.));alb=mix(alb,vec3(.075,.15,.04)*(.85+.3*vn(vec3(q/31.,3.))),pm*far*.85);}}
  // the nearest pad's own frame (east, south): its ground plan, the road out and the town (Q426, Q404), out to 12 km
  float paved=0.;if(oc<.5&&uPadK.x>-.5){vec3 pv=loc-uPadL;if(dot(pv,pv)<1.44e8){vec2 q=vec2(dot(pv,uPadE),dot(pv,uPadS));alb=padGround(q,alb,fw,paved);}}
  if(fade>0.&&oc<.5){
   // (Q509) Tufts of straw and scrub. loc rebases by whole kilometres, so the 2.5 m cells
   // and their 400-cell hash repeat stay put, even when the floating origin moves.
   float grn=sst(.95,1.48,alb.g/max(alb.r,.01)),grass=grn*(1.-paved)*fade*sst(3.,1.,fw);
   if(grass>.001&&fw<3.){
    float fleck=pn(loc*2.,2000.)-.5,tuft=det-.5;
    alb*=1.+grass*(vec3(.95,.56,.23)*tuft+vec3(.54,.45,.29)*fleck*sst(.52,.12,fw));
    if(fw<.95){
     vec3 a=abs(pf),s=uProt*uSun;
     bool x=a.x>max(a.y,a.z),y=a.y>a.z;
     vec2 q=(x?loc.yz:y?loc.xz:loc.xy)/2.5,light=x?s.yz:y?s.xz:s.xy;
     vec2 c=mod(floor(q),400.);float hs=h3(vec3(c,5.)),w=.07+.18*h3(vec3(c,9.));
     vec2 off=.28+.44*vec2(h3(vec3(c,6.)),h3(vec3(c,8.))),d=(fract(q)-off)/w;
     float shrubs=sst(.69,.84,hs+1.25*tuft)*grass*sst(.95,.26,fw);
     float aa=.12+fw/(w*2.5),r=length(d)+.34*fleck;
     float shadow=sst(1.1+aa,.5-aa,length(d+.48*light));
     float sun=clamp(.46+.58*dot(d,light)+.32*(1.-r)+.48*fleck,0.,1.);
     alb*=1.-.47*shadow*shrubs;
     alb=mix(alb,alb*mix(vec3(.19,.31,.23),vec3(.84,.88,.49),sun),shrubs*sst(1.+aa,.8-aa,r));
    }
   }
   npf=normalize(mix(npf,pf,paved));}
  vec3 st=sunTrans(p+n*20.);vec3 nb=oc>.5?n:normalize(transpose(uProt)*npf);   // npf is planet-fixed; n is inertial
  float ndl=dot(n,uSun),ndb=max(dot(nb,uSun),0.)*smoothstep(-.05,.08,ndl);   // relief shading, but never lit past the terminator
  // cities: an equirectangular texture (r = built-up, g = lights); a street grid shows up close
  vec2 eq=vec2(atan(pf.z,pf.x)/6.2831853+.5,asin(clamp(pf.y,-1.,1.))/3.1415927+.5);vec4 ct=textureLod(uCity,eq,max(0.,log2(fw/3900.)));float urb=ct.r*(1.-oc);   // (Q323) the mip by the pixel's footprint (a texel is ~3.9 km)
  // The old glow covers only a few texels per city. Resolve the
  // district lights until a pixel spans several neighbourhoods.
  if(fw<2300.&&oc<.5&&cityOrbit()>0.){
    int id=int(texelFetch(uCity,clamp(ivec2(eq*vec2(2048.,1024.)),ivec2(0),ivec2(2047,1023)),0).b*255.+.5)-1;
    if(id>=0){
      vec4 city=uCityTiles[id];vec3 axis=abs(city.y)<.9?vec3(0,1,0):vec3(1,0,0),ex=normalize(cross(axis,city.xyz));
      vec2 uv=vec2(dot(pf,ex),dot(pf,cross(ex,city.xyz)))*uPR/city.w;
      float lod=clamp(log2(max(1.,fw*128./city.w)),0.,4.);
      vec2 at=(vec2(id%16,id/16)+.5+clamp(uv,-.42,.42))/vec2(16.,8.);
      float district=textureLod(uCity,at,lod).a*(1.-sst(.38,.44,length(uv)));
      ct.g=mix(ct.g,district,cityOrbit()*(1.-sst(800.,2300.,fw)));
    }
  }
  if(uAtl>0.){atl=texture(uAtlas,eq);atlL=.5+.5*smoothstep(-.12,.2,ndl);}   // the atlas stays readable on the night side
  float street=0.;if(urb>.01){vec2 g=abs(fract(gx/90.)-.5);street=smoothstep(.46,.49,max(g.x,g.y));alb=mix(alb,vec3(.13,.12,.11)*(1.-.5*fade*street),urb*.85);}
  // (Q394) the nearest city's own ground (cityG), in its tangent frame: the point's direction carried onto the plane the buildings stand on
  float ciS=1.,ciL=0.,ciM=1.;if(uCiP.y>.5&&oc<.5){vec3 pv=loc-uCiL;float e2=max(.73*uCiQ.x,1.03*uCiK);if(dot(pv,pv)<e2*e2){vec3 sp=uProt*uSun,a0=alb;
    alb=cityG(uPR*vec2(dot(pv,uCiX),dot(pv,uCiZ))/(uPR+dot(pv,uCiU)),alb,fw,vec3(dot(sp,uCiX),dot(sp,uCiZ),dot(sp,uCiU)),ciM,ciS,ciL);alb=mix(a0,alb,uCiF);ciM=mix(1.,ciM,uCiF);ciL*=uCiF;street*=ciM;ciS=mix(1.,mix(.2,1.,ciS),uCiF);}}   // a shadow keeps a fifth: the sky's light, which the ground's own ambient term leaves out
  if(uWindO.w>0.&&oc<.5){vec3 v=loc-uWindO.xyz;if(dot(v,v)<1600000.)windGround(v,uProt*uSun,fw,alb,ciS);}
  if(uWayN>0&&oc<.5&&fw<67.)highwayGround(loc-uWayBase,fw,alb,ciL);
  col=alb*(ndb*st*5.*cloudShadowV(p)*ciS+vec3(.01,.016,.03));
  // Skylight reaches the shaded side of the range even at a low sun.
  col+=alb*vec3(.21,.30,.46)*gRockFill*sst(-.07,.32,ndl);
  // night lights: a soft glow from orbit; up close they gather onto the streets
  col+=vec3(1.,.6,.25)*(ct.g*mix(1.,.08+1.6*street,fade)*ciM+ciL+${NIGHT_VIL.toFixed(2)}*gLit)*(1.-oc)*.55*(1.-smoothstep(-.12,.05,ndl));   // (Q447) + villages and the site's town
  // (Q323, BEAUTY B6.3, Q268) the sea: the sky reflected by Fresnel (it brightens toward the limb), and a sunglint as a
  // wind-roughened surface makes it (Beckmann, slope 0.18: a wide smeared patch from orbit, not a pin)
  if(oc>.5){vec3 h2=normalize(uSun-d);float cv=max(dot(-d,n),0.),Fr=.02+.98*pow(1.-cv,5.),ch=max(dot(n,h2),1e-3),c2=ch*ch,m2=.0324;
   float gl=exp(-(1.-c2)/(c2*m2))/(4.*m2*c2*c2*max(cv,.05))*(.02+.98*pow(1.-max(dot(h2,uSun),0.),5.));
   gl*=1.-gPack;Fr*=1.-gPack;
   col+=st*5.*gl*max(ndl,0.)+Fr*vec3(.05,.1,.2)*smoothstep(-.1,.2,ndl);}
#endif
  col=col*trans+ins;
 }else if(tM<1e29){
  // (Q322 slice 2, BEAUTY B6.5) Selene is shaded by the moon pass (drawMoons, MOON_FS), added on top of this pass:
  // here only the air in front of it, and in alpha (vis) how much of it the clouds below let through
  col=ins;vis=1.;
 }else{
  float band;vec3 gal=galaxy(d,band);
  // (Q395, PLAYTEST #92) the eye's contrast: each star, the planets and the galaxy lose the sky's brightness behind them
  // ×SKY_CK (after the exposure floor), so faint ones and the halos go first: none in a blue day sky, a few at dusk, all
  // at night and in space
  vec3 stp=(starsAt(d,band)+planetsAt(d))*trans,gl3=gal*trans;float Ys=dot(ins,vec3(.2126,.7152,.0722))*${SKY_CK.toFixed(1)};
  stp*=max(0.,1.-Ys/max(dot(stp,vec3(.2126,.7152,.0722)),1e-6));gl3*=max(0.,1.-Ys/max(dot(gl3,vec3(.2126,.7152,.0722)),1e-6));
  col=ins+stp+gl3+trans*sunAt(d);
  // (Q374) a Selene under 1.5 px is the moon pass's point: let it through here as for the disc
  if(uMR<uPix*1.5*length(uMc)&&length(d-normalize(uMc))<uPix*3.)vis=1.;
 }
 // the cloud deck in front of whatever the ray hit: lit tops, darker bellies seen from below, the air between applied
 // approximately (transmittance raised to the fraction of the path, in-scatter in proportion to the extinction)
 float tC=-1.,tD=tH;vec3 vAvg=vec3(-1.);   // (Q420) the volume's mean colour along this ray, where it has some
 // (Q313) marched at half resolution by its own pass (SLAB_MAIN, before this one) and brought up here: of the four nearest
 // half-res texels, those whose ground hit matches this pixel's count (a depth-aware upsample, so the deck doesn't bleed
 // over a ridge or the rocket); the air between is applied here at the deck's mean depth (tm), with this pixel's own
 // transmittance and in-scatter
 if(uVk>0.&&uCR>0.){vec2 hp=gl_FragCoord.xy*.5-.5,f=fract(hp);ivec2 b=ivec2(floor(hp)),sz=textureSize(uSlabA,0);vec4 A=vec4(0.);float tm=0.,tO=0.,ws=0.,wb=-1.,lh=log(1.+min(tP,1e9));
  for(int k=0;k<4;k++){ivec2 o2=ivec2(k&1,k>>1),c=clamp(b+o2,ivec2(0),sz-1);vec4 bb=texelFetch(uSlabB,c,0);
   float w=(o2.x==1?f.x:1.-f.x)*(o2.y==1?f.y:1.-f.y)*exp(-abs(log(1.+min(bb.z,1e9))-lh)*6.)+1e-6;A+=w*texelFetch(uSlabA,c,0);tm+=w*bb.x;ws+=w;if(w>wb){wb=w;tO=bb.y;}}
  A/=ws;tm/=ws;float T=A.a;if(T<.95)vAvg=A.rgb/(1.-T);
  if(T<.999){vec2 ta=sph(uPc,dot(uPc,uPc)-uAR*uAR,d);float tEnd=tH<1e29?tH:max(ta.y,tm+1.);
   vec3 tr=pow(max(trans,vec3(1e-4)),vec3(clamp(tm/tEnd,0.,1.))),ic=ins*(1.-tr)/max(vec3(1.)-trans,vec3(1e-3));
   col=col*(1.-uVk*(1.-T))+uVk*(A.rgb*tr+(1.-T)*ic);vis*=1.-uVk*(1.-T);if(tO>0.&&tO<tD)tD=tO;}}
 if(uCR>0.){vec2 hc=sph(uPc,uCcc,d);tC=uCcc>0.?(hc.x>0.&&hc.x<=hc.y?hc.x:-1.):hc.y;}
 float shW=1.-uVk*(1.-smoothstep(.5*uVD,uVD,tC));   // inside uVD the volume stands in for the shell
 if(tC>0.&&tC<tH&&shW>.001){vec3 cp=d*tC-uPc,cn=normalize(cp),cu=uProt*cn;float mu=abs(dot(d,cn)),fw=tC*uPix/max(mu,1e-3)/uCR,cov=cloudCovF(cu,fw)*smoothstep(.0,.035,mu);
  // up close: billowy detail on top of the weather-scale coverage (fades out with distance, so orbit views pay nothing)
  // (Q250) each octave (2.5 km, 820 m) fades once a pixel's footprint on the deck outgrows it: seen edge-on from under
  // the deck it drew slivers that popped from frame to frame
  float near=smoothstep(60000.,4000.,tC),dn=0.;if(near>0.&&cov>.002){float fm=fw*uCR;dn=.5+(vn(cu*2600.+uCT*3.)-.5)*.6*(1.-smoothstep(800.,3200.,fm))+(vn(cu*7800.)-.5)*.4*(1.-smoothstep(250.,1000.,fm));cov=clamp(cov+(dn-.55)*1.6*near*smoothstep(0.,.3,cov),0.,1.);}   // breaks the deck into lumps and holes up close
  if(cov>.002){float ndl=dot(cn,uSun),below=uCcc<0.?1.:0.,lit=clamp(ndl*.6+.4,0.,1.)*smoothstep(-.15,.1,ndl);
   vec3 cc=vec3(.92)*sunTrans(cp)*5.*lit*mix(1.,.45,below*cov)*(.78+.22*cov)*(1.-near*.25*(1.-dn))+vec3(.015,.02,.03);
   // (Q453) seen from below, where the volume has cloud on this ray, the far deck's underside takes the volume's own mean colour
   // (its formula lit it at .45 of a sunlit top: a cream streak at the horizon under the deck); from inside the deck it is
   // that colour without the air too (100–200 km of haze drew a pale line where rays leave through the slab's base)
   if(below>.5&&vAvg.x>=0.)cc=mix(cc,vAvg,uVk);float hk=length(uPc)-uPR,iD=below*step(0.,vAvg.x)*uVk*smoothstep(1500.,2200.,hk)*smoothstep(6000.,5000.,hk);
   vec2 ta=sph(uPc,dot(uPc,uPc)-uAR*uAR,d);float tEnd=tH<1e29?tH:max(ta.y,tC+1.);
   vec3 tr=pow(max(trans,vec3(1e-4)),vec3(clamp(tC/tEnd,0.,1.))),ic=ins*(1.-tr)/max(vec3(1.)-trans,vec3(1e-3));
   col=mix(col,mix(cc*tr+ic,vAvg,iD),cov*.95*shW*(1.-.85*uAtl));vis*=1.-cov*.95*shW*(1.-.85*uAtl);if(cov*shW>.5)tD=min(tD,tC);}}
 // (Q420) from inside the deck (the camera in the 2–5.5 km slab), a ray that stays in the slab past the volume's reach
 // (it fades out over uVD/2–uVD) showed the shell lit like a top, or far ground, as a bright line at the horizon. It goes
 // on through cloud: fog it in the volume's own mean colour along this ray, by how far past uVD/2 it stays in the slab
 {float hc=length(uPc)-uPR,inC=uVk*smoothstep(1500.,2200.,hc)*smoothstep(6000.,5000.,hc);   // (no volume on this ray, a gap: the far deck as its underside, half as bright)
  if(inC>0.){float r0=length(uPc),RB=uPR+2000.,RT=uPR+5500.;vec2 hb=sph(uPc,r0*r0-RB*RB,d),ht=sph(uPc,r0*r0-RT*RT,d);
   float f=inC*smoothstep(.5*uVD,uVD,min(hb.x>0.?hb.x:ht.y,tH));col=mix(col,vAvg.x>=0.?vAvg:col*.5,f);vis*=1.-f;}}
 if(atl.a>0.)col=mix(col,pow(atl.rgb,vec3(2.2))*1.7*atlL,atl.a*uAtl);   // over the clouds: it's a map
 o=vec4(col,vis);   // (Q314) linear light: the composite exposes and tone-maps the frame once (its grain dithers); alpha: Selene's share (Q322)
 gl_FragDepth=tD<1e29?min(log2(1.+tD*dot(d,uF))*uFc*.5,.9999999):1.;
}`;
const MESH_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in float aM;layout(location=4) in vec4 aU;layout(location=5) in vec2 aK;
uniform mat4 uVP,uM;uniform float uFc;uniform vec4 uMv[48];out vec3 vN,vC,vP,vO,vNo;out float vW,vM;out vec4 vU;out vec2 vK;
// moving parts (setMoves, QUEUE Q23): up to 16 entries of three vec4s, (pivot, part index), (mode, axis x, axis z, -),
// (rotation): mode 1 an engine's bell (kind 2) turned by a quaternion about its throat; mode 2 a steerable fin ring's
// flaps (kind 19, FLAP_K, Q635), flap j by angle .[j] about its hinge, the radial axis FIN4[j] through the pivot; mode 3
// a radial fin's flap, .x
vec3 rotA(vec3 v,vec3 a,float t){float c=cos(t),s=sin(t);return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c);}
vec3 qrv(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 P=aP,N=aN;int k=int(aK.x+.5)%32;
 if((k==2||k==19||k==20)&&aK.y>-.5)for(int j=0;j<16;j++){vec4 A=uMv[j*3],B=uMv[j*3+1],Q=uMv[j*3+2];if(B.x<.5||abs(A.w-aK.y)>.5)continue;vec3 d=P-A.xyz;
  if(B.x<1.5){if(k==2||k==20){P=A.xyz+qrv(Q,d);N=qrv(Q,N);}}   // the bell, and what is fixed to it (20, FIT_K, Q638)
  else if(k!=19);
  else if(B.x<2.5){vec2 a=abs(d.x)>abs(d.z)?vec2(sign(d.x),0.):vec2(0.,sign(d.z));int i=a.x>.5?0:a.y>.5?1:a.x<-.5?2:3;
   vec3 ax=vec3(a.x,0.,a.y);P=A.xyz+rotA(d,ax,Q[i]);N=rotA(N,ax,Q[i]);}
  else{vec3 ax=vec3(B.y,0.,B.z);P=A.xyz+rotA(d,ax,Q.x);N=rotA(N,ax,Q.x);}
  break;}
 vec4 w=uM*vec4(P,1.);vP=w.xyz;vO=aP;vNo=N;gl_Position=uVP*w;vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;vN=mat3(uM)*N;vC=aC;vM=aM;vU=aU;vK=aK;}`;
const MESH_FS=`#version 300 es
precision highp float;in vec3 vN,vC,vP,vO,vNo;in float vW,vM;in vec4 vU;in vec2 vK;out vec4 o;
uniform vec3 uSun,uSunCol,uSky,uGnd,uUp,uLimb;uniform vec4 uDsk;uniform float uLit,uGlow,uShadow,uFc,uSeam;uniform mat4 uM;uniform vec4 uMk[96],uCh[96],uHt[24];uniform vec3 uFl[4];uniform float uFlI;uniform vec4 uPl,uPl2;uniform vec3 uPlC,uPlC2;uniform vec3 uFlC;uniform float uPadM;
uniform vec4 uAo[96];   // (Q316) per part: how far the part below and the part above stand out past this one (m), and the span of its height that has a neighbour alongside
uniform mat4 uShM;uniform highp sampler2DShadow uShT;uniform vec4 uShB;   // (Q316) the ship's shadow map: uShB = (strength, normal offset m, depth bias, half a texel)
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55);}
float sdStar5(vec2 p,float r,float rf){const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-k1.x,k1.y);p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;
 p.x=abs(p.x);p.y-=r;vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0,1);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
vec3 hsv(float h,float s,float v){vec3 c=clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);return v*mix(vec3(1.),c,s);}
const bool ROUNDEL_ON=true;   // false: no roundels (edit here for an A/B)
const bool MOUNT_ON=true;   // false: the engine mount's plain cone (Q638; edit here for an A/B)
const bool SKIN_ON=true;   // false: no surface pass (Q316, B1.4; edit here for an A/B)
// the roundel (Q102 step 5; Q228 for the other four, app/flags.js roundelBody's designs): a disc of radius 1 in u, by
// school: Cape red and white stripes with a blue canton of small stars; Steppe one gold star on red; Arsenal a chevron
// and a gold disc on the dark field; Coastal rings; Mountain a sun with eight rays; Isle four stars on the dark field.
// A white rim. Returns (colour, coverage); px is the pixel size in u. A is the power's hue, B its dark complement
vec4 roundel(vec2 u,int sch,float px,float hue){float r=length(u),cov=1.-smoothstep(1.-px,1.+px,r);if(cov<=0.)return vec4(0.);vec3 c;
 vec3 A=hsv(hue,.82,.71),B=hsv(fract(hue+.4167),.67,.39),W=vec3(.95,.94,.9);
 if(r>.88)c=vec3(.92);
 else if(sch==1)c=mix(hsv(hue,.88,.62),vec3(.95,.78,.22),1.-smoothstep(-px,px,sdStar5(u*1.05,.62,.42)));
 else if(sch==2){float ay=abs(u.y),ch=max(max(-.1-1.3*ay-u.x,u.x-.2+1.3*ay),ay-.5);c=length(u-vec2(.42,0.))<.26?vec3(.91,.76,.23):mix(B,A,1.-smoothstep(-px,px,ch));}
 else if(sch==3)c=r<.32?A:r<.6?W:B;
 else if(sch==4){float da=mod(atan(u.y,u.x)+.3927,.7854)-.3927,ray=max(r*abs(sin(da))-.045,r-.8);c=r<.36||ray<0.?A:W;}
 else if(sch==5){float st=min(min(sdStar5((u-vec2(0.,.5))/.17,1.,.42)*.17,sdStar5((u-vec2(.42,0.))/.14,1.,.42)*.14),min(sdStar5((u-vec2(0.,-.5))/.19,1.,.42)*.19,sdStar5((u-vec2(-.42,-.05))/.12,1.,.42)*.12));
  c=mix(B,W,1.-smoothstep(-px,px,st));}
 else if(u.y>.05&&u.x<-.05){vec2 g=fract(u*6.)-.5;c=mix(hsv(fract(hue+.55),.75,.36),vec3(.95),1.-smoothstep(.13,.13+px*6.,length(g)));}
 else c=mod(floor(u.y*4.5+.5),2.)<.5?hsv(hue,.85,.68):vec3(.94);
 return vec4(pow(c,vec3(2.2)),cov);}
// a stencilled four-digit serial from the part's index (Arsenal, Q228): a 3×5 font, q in font pixels from the bottom left
const int DG[10]=int[10](31599,11415,29671,29391,23497,31183,31215,29330,31727,31695);
float serial(vec2 q,int pi){if(q.x<0.||q.x>=15.||q.y<0.||q.y>=5.)return 0.;int i=int(q.x)/4,cx=int(q.x)-i*4;if(cx>2)return 0.;
 int n=(max(pi,0)*37+1013)%9000+1000,d=(n/(i==0?1000:i==1?100:i==2?10:1))%10;return float((DG[d]>>(int(q.y)*3+(2-cx)))&1);}
// (Q637) lettering down the hull: uTx = the word, a 5×7 capital a letter (FONT57's 35 bits, rows top to bottom: .x the
// top four rows, .y the bottom three), uTxN its length. A letter is read with bilinear taps and cut at half, so the
// stencil's corners round off and it stays smooth at any size; q in font pixels from the letter's top left.
uniform ivec2 uTx[12];uniform int uTxN;uniform vec2 uSf;   // uSf: (the brushed grain on bare metal, the cabin's light in the windows), 0 or 1 (A/B)
float gbit(ivec2 g,int r,int c){if(r<0||r>6||c<0||c>4)return 0.;return float(r<4?(g.x>>(19-r*5-c))&1:(g.y>>(14-(r-4)*5-c))&1);}
float glyph(ivec2 g,vec2 q,float fw){q-=.5;vec2 t=fract(q);ivec2 i=ivec2(floor(q));
 float a=mix(mix(gbit(g,i.y,i.x),gbit(g,i.y,i.x+1),t.x),mix(gbit(g,i.y+1,i.x),gbit(g,i.y+1,i.x+1),t.x),t.y);return smoothstep(.42-fw,.42+fw,a);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
// Footprint-filtered pattern pieces; fw is the pixel footprint of the coordinate, taken once outside the per-part branches.
// lin: lines of half-width hw every per (same units as x), fading to their mean coverage as the footprint grows
float lin(float x,float per,float hw,float fw){float d=abs(fract(x/per+.5)-.5)*per,l=1.-smoothstep(hw,hw+fw*1.5,d);return mix(2.*hw/per,l,smoothstep(per*.5,per*.12,fw));}
// sqw: square wave, 1 on the first half of each unit cycle of x (fw = footprint in cycles)
// (Q565) a line that keeps its true coverage: under a pixel wide it is drawn a pixel wide and dimmed by the ratio, so
// thin lines fade with distance instead of holding a 1–2 px width (lin keeps ~1.5 px and paints a fine grid too bright)
float linc(float x,float per,float hw,float fw){float d=abs(fract(x/per+.5)-.5)*per,w=max(hw,fw*.5);return mix((1.-smoothstep(w-fw*.5,w+fw*.5,d))*hw/w,2.*hw/per,smoothstep(per*.3,per,fw));}
float sqw(float x,float fw){fw=min(fw,.25);return mix(.5,smoothstep(.25-fw,.25+fw,abs(fract(x-.25)-.5)),smoothstep(.5,.2,fw));}
// band: inside [a,b]
float band(float x,float a,float b,float fw){fw=fw*.75+1e-5;return smoothstep(a-fw,a+fw,x)*(1.-smoothstep(b-fw,b+fw,x));}
// dots of radius rad every per along s, on the row at height v0 (rivets, bolts)
float dots(float s,float v,float v0,float per,float rad,float fw){vec2 q=vec2((fract(s/per+.5)-.5)*per,v-v0);return(1.-smoothstep(rad,rad+fw,length(q)))*smoothstep(rad*2.5,rad*.6,fw);}
// Same light as the planet: sun irradiance already reddened by the air (uSunCol, CPU-integrated), sky above and the
// body below as a disc of light (BEAUTY B1.2, Q315: uDsk = sin and cos of its angular radius, the reflection's edge
// width; uGnd its colour, lit fraction included; at the pad the disc is a hemisphere and this is the old ambient), Blinn–Phong specular normalised by roughness, metals and glass reflecting a sky/ground
// gradient, in the same linear light as the sky (Q314: the composite tone-maps both), so a white tank and the ground
// under it agree.
void main(){gl_FragDepth=log2(1.+vW)*uFc*.5;
 if(uShadow>0.){o=vec4(0.,0.,0.,uShadow);return;}
 if(uGlow>0.){o=vec4(pow(vC*uGlow,vec3(2.2)),1.);return;}   // additive light (lamps, lit windows); uGlow > 1 is brighter than paint
 vec3 V=normalize(-vP);bool inside=dot(vN,vP)>0.;
 int m=int(vM+.5);float metal=m==1||m==5?1.:0.,rough=m==1?.32:m==2?.9:m==4?.06:m==5?.24:.42;
 vec3 alb=pow(vC,vec3(2.2)),nO=vNo,emis=vec3(0.);
 // Part detail, early-era hardware (ship, debris and the builder only). Each part carries its own surface frame: a = angle
 // around its axis, s = arc length at its nominal radius R, v = height above its bottom, h = its height; sc scales the
 // 1.25 m class detail sizes to the part. T is the tangent around the axis, for bump detail that tilts the normal.
 int k=int(vK.x+.5),pi=int(vK.y+.5),hq=k/256,sch=(k/32)%8;k=k%32;float ao=clamp(1.-(vK.x-floor(vK.x+.5))/.45,0.,1.);bool up=hq>=64;hq=hq%64;float hue=float(hq)/36.;   // school, livery hue and the upper-stage flag ride in the kind (Q102, Q228)
 float a=vU.x*6.2832,R=max(vU.z,.05),s=a*R,v=vU.y,h=vU.w,sc=R/.625,fu=fwidth(vU.x),fs=fu*6.2832*R,fv=fwidth(v);bool side=abs(vNo.y)<.6;
 float fp=side?max(fs,fv):length(fwidth(vO.xz));   // on caps the around-axis rate differs per triangle: use the planar footprint
 vec3 T=vec3(-sin(a),0.,cos(a));float blk=0.,ltr=0.;vec4 rdl=vec4(0.);   // rdl: the roundel, laid on after the school's paint; ltr: the lettering, likewise
 int skin=k;
 if(k>=21&&k<=24)k=1; // retain the tank lettering, surface shading and frost
 if(k==26)emis+=vec3(1.,.74,.44)*.1*uSf.y*(1.-.95*clamp(dot(uSunCol,vec3(.33))*uLit,0.,1.));
 if(uSeam>0.&&k>0){
  if(k==1&&side){                                         // propellant tank
   float b=.07*sc,paint=band(v,b,h-b,fv);
   if(h>3.*sc){float bh=min(1.4*sc,h*.2),q=sqw(vU.x*2.,fu*2.);                  // roll-pattern checker bands, top and bottom
    float rt=sqw((v-(h-b-bh))/bh,fv/bh),rb=sqw((v-b)/bh,fv/bh);
    blk=band(v,h-b-bh,h-b,fv)*mix(1.-rt,rt,q)+band(v,b,b+bh,fv)*mix(rb,1.-rb,q);}
   else if(h>1.5*sc){float dq=abs(fract(vU.x*2.+.5)-.5)*3.1416*R;blk=(1.-smoothstep(.09*sc,.09*sc+fs,dq))*paint;}   // two opposite stripes
   float ring=lin(v-b,1.25*sc,.006,fv)*paint,seam=lin(s-1.5708*R,6.2832*R,.004,fs)*paint,pan=hh(vec2(floor((v-b)/(1.25*sc)),3.))-.5;
   float str=vn2(vec2(s*2.2,v*.12))*vn2(vec2(s*7.,v*.5+9.)),fd=smoothstep(.05,.012,fp);
   if(sch!=0)blk=0.;   // the roll pattern is Cape's alone (Q102, Q228)
   if(sch==1)ring=seam=0.;   // (Q259) Steppe draws its own panel seams below: Cape's weld rings came through its paint as a second, paler set 5 cm a bay off
   alb=mix(alb,pow(hsv(hue,.55,.16),vec3(2.2)),blk);alb*=(1.-.45*ring)*(1.-.3*seam)*(1.+.06*pan*fd)*(1.-.16*str*fd);
   float rv=max(dots(s,v,b*.5,.07*sc,.009*sc,fp),dots(s,v,h-b*.5,.07*sc,.009*sc,fp));alb=mix(alb,vec3(.09),rv*(1.-paint));
   if(uTxN>0&&h>3.*sc){float bh=min(1.4*sc,h*.2),pit=min(.5*sc,(h-2.*(b+bh)-.3*sc)/float(uTxN)),px=pit/9.;   // (Q637) the program's name, a letter under a letter (7 rows and 2 of space each)
    float x=(fract(vU.x*2.+.5)-.5)*3.1416*R,tl=(h*.5+pit*float(uTxN)*.5-v)/pit;int li=int(floor(tl));
    if(li>=0&&li<uTxN&&abs(x)<3.5*px)ltr=glyph(uTx[li],vec2(2.5-x/px,fract(tl)*9.-1.),clamp(fp/px*.7,.02,.5))*smoothstep(1.4,.6,fp/px);}
   if(ROUNDEL_ON&&h>1.5*sc&&h<=3.*sc){float rs=.3*sc;rdl=roundel(vec2(s-1.5708*R,v-h*.5)/rs,sch,fp/rs,hue);rdl.a*=paint;}}   // the roundel, between the stripes
  else if(k==2){                                           // bell: regen tubes, heat tint toward the throat, a stiffener at the lip
   float t=clamp(v/max(h,.01),0.,1.),N=floor(6.2832*R/.035+.5),ph=fract(vU.x*N),fd=smoothstep(.5,.15,fu*N);
   nO+=T*sin(ph*6.2832)*.35*fd*(inside?-1.:1.);alb*=1.-.35*fd*smoothstep(.75,1.,abs(ph-.5)*2.);
   vec3 tint=mix(mix(vec3(1.,.82,.5),vec3(.45,.5,1.),smoothstep(.55,.8,t)),vec3(.8,.45,.9),smoothstep(.8,.95,t));
   alb*=mix(vec3(1.),tint*1.25,.65*smoothstep(.35,.7,t));
   float lip=band(v,-.01,.035*sc,fv);alb=mix(alb,vec3(.35,.34,.33),lip);rough=mix(rough,.5,lip);
   if(inside){alb*=.3;rough=.7;}}
  else if(k==16&&side){                                    // station module: meteoroid-shield panels on the pressure hull
   float pv=band(v,.1*sc,h-.1*sc,fv),NA=8.,pa=fract(vU.x*NA),ph=.55*sc,pr=v/ph,
     sa=lin(vU.x*NA,1.,.012*NA/(6.2832*R),fu*NA),sr=lin(v,ph,.006*sc,fv),seam=max(sa,sr)*pv,
     pid=hh(vec2(floor(vU.x*NA),floor(pr))),pil=(pa-.5)*(fract(pr)-.5),fd=smoothstep(.04,.01,fp);
   alb*=(1.-.4*seam)*(.94+.1*pid*fd);nO+=T*(pa-.5)*.12*pv*fd;
   float bl=dots(s,v,ph,6.2832*R/NA,.008*sc,fp)*pv;alb=mix(alb,vec3(.42,.43,.45),bl);}
  else if(k==15){                                          // engine mount: bolt ring under the tank flange
   alb=mix(alb,vec3(.05),dots(s,v,h-.035*sc,.06*sc,.008*sc,fp));
   // (Q638) the thrust structure's cone: stiffening ribs down it, a frame where it meets the skirt (an engine's own
   // mount only: its faces look down; boxes of this kind, thrusters and arms, are left alone)
   if(MOUNT_ON&&vNo.y<-.3&&m==0){float N=floor(6.2832*R/(.16*sc)+.5),ph=fract(vU.x*N),e=abs(ph-.5)*2.,fN=smoothstep(.5,.15,fu*N);
    nO+=T*smoothstep(.72,.95,e)*sign(ph-.5)*.6*fN;alb*=1.-mix(.06,.35*smoothstep(.82,1.,e),fN);
    alb*=1.-.25*vn2(vec2(vU.x*40.,v*6.));}}
  else if(k==3&&side){                                     // capsule: dark corrugated shingles, a window, a hatch
   float body=band(v,.06*sc,1.2*sc,fv),N=floor(6.2832*R/.04+.5),ph=fract(vU.x*N),fd=smoothstep(.5,.15,fu*N);
   alb=mix(alb,vec3(.028,.029,.032),body);metal=mix(metal,.6,body);rough=mix(rough,.48,body);
   nO+=T*sin(ph*6.2832)*.22*fd*body;
   float vr=v-.06*sc,row=lin(vr,.22*sc,.004*sc,fv),rn=hh(vec2(floor(vr/(.22*sc)),floor(vU.x*6.)))-.5;
   alb*=(1.-.55*row*body)*(1.+.25*rn*body);alb=mix(alb,vec3(.1),dots(s,mod(vr,.22*sc),.018*sc,.05*sc,.005*sc,fp)*body);
   float du=abs(fract(vU.x-.125+.5)-.5),win=band(du,-1.,.032,fu)*band(v,.44*sc,.72*sc,fv),frm=band(du,-1.,.042,fu)*band(v,.40*sc,.76*sc,fv);
   alb=mix(alb,vec3(.16,.16,.17),frm);metal=mix(metal,1.,frm);
   if(win>.01){alb=mix(alb,vec3(.01,.012,.015),win);metal*=1.-win;rough=mix(rough,.05,win);m=win>.5?4:m;
    emis+=vec3(1.,.74,.44)*.1*win*uSf.y*(1.-.95*clamp(dot(uSunCol,vec3(.33))*uLit,0.,1.));}   // (Q637) the cabin's light: a warm pane on the night side and in eclipse; in sunlight the glass stays dark (the light is there, twenty times fainter than the sky it mirrors)
   float dh=abs(fract(vU.x-.375+.5)-.5),hat=band(dh,-1.,.035,fu)*band(v,.16*sc,.58*sc,fv),hin=band(dh,-1.,.030,fu)*band(v,.18*sc,.56*sc,fv);
   alb*=1.-.7*(hat-hin);alb=mix(alb,vec3(.2),dots(dh*6.2832*R,v,.36*sc,1.,.014*sc,fp));}
  else if(k==4&&side){                                     // nose cone: fairing split lines with rivets, a ring, a scorched tip
   float dq=abs(fract(vU.x*2.+.25)-.5)*3.1416*R;float sp=1.-smoothstep(.004,.004+fs*1.5,dq);
   alb*=1.-.5*sp;alb=mix(alb,vec3(.15),dots(v,dq,.022,.06,.006,fp)*band(v,.05,1.2*sc,fv));
   alb*=1.-.4*lin(v-.3*sc,8.,.005,fv)*band(v,.2*sc,.4*sc,fv);
   alb*=1.-.35*vn2(vec2(s*9.,v*4.))*band(v,1.25*sc,2.*sc,fv);}
  else if(k==5&&side){                                     // decoupler: hazard band, ribbed skirt, separation groove + bolts, interstage vents
   float y1=.12*sc,hz=sqw((s+v)/(.14*sc),(fs+fv)/(.14*sc));alb=mix(alb,vec3(.02),(1.-hz)*band(v,.015*sc,y1-.015*sc,fv));
   float sk=band(v,y1,.25*sc,fv),N=floor(6.2832*R/.06+.5),ph=fract(vU.x*N),fd=smoothstep(.5,.15,fu*N);
   nO+=T*smoothstep(.75,.95,abs(ph-.5)*2.)*sign(ph-.5)*.5*fd*sk;
   alb*=1.-.7*lin(v-y1,9.,.004,fv);alb=mix(alb,vec3(.4),dots(s,v,y1+.03*sc,.08*sc,.008*sc,fp));
   float sh=band(v,.25*sc,9.,fv);if(sh>0.){float N2=floor(6.2832*R/.12+.5),p2=fract(vU.x*N2),f2=smoothstep(.5,.15,fu*N2);
    nO+=T*smoothstep(.8,.97,abs(p2-.5)*2.)*sign(p2-.5)*.4*f2*sh;alb*=1.-.6*lin(v-.25*sc,.9*sc,.004,fv)*sh;
    alb=mix(alb,vec3(.02),dots(s,v,.25*sc+.35*sc,.5*sc,.05*sc,fp)*sh);}}
  else if(k==6||k==19){                                    // fin ring rivets; fins and their flaps (19, Q635) keep the paint, with grime
   if(side&&R>.5)alb=mix(alb,vec3(.3),max(dots(s,v,.04*sc,.07*sc,.007*sc,fp),dots(s,v,h-.04*sc,.07*sc,.007*sc,fp)));
   alb*=1.-.12*vn2(vec2(vO.x*3.+vO.z*3.,vO.y*.8))*smoothstep(.05,.012,fp);}
  else if(k==7){                                           // instruments: crinkled gold foil between bolted equipment rings
   if(m==5){vec2 g=vec2(s,v)*vec2(60.,46.);float fd=smoothstep(.02,.005,fp),fd2=smoothstep(.008,.002,fp);   // crinkles: tilt, not tint
    float nx=vn2(g)-.5+.5*(vn2(g*2.3+7.)-.5)*fd2,ny=vn2(g+3.1)-.5+.5*(vn2(g*2.3+1.)-.5)*fd2;
    nO+=(T*nx+vec3(0.,1.,0.)*ny)*.75*fd;float sv=1.-smoothstep(.05,.2,alb.r-alb.b);alb*=mix(.92+.16*vn2(g*.25),.72+.5*vn2(g*.25)*vn2(g*.6+5.),sv*fd);}   // (Q396) silver foil: tilts read less against the sky, so it mottles more
   else if(side)alb=mix(alb,vec3(.45),max(dots(s,v,.035*sc,.09*sc,.009*sc,fp),dots(s,v,h-.035*sc,.09*sc,.009*sc,fp)));}
  else if(k==8&&side){                                     // biocapsule: a porthole with a bolted frame, a hatch seam
   vec2 q=vec2(abs(fract(vU.x-.125+.5)-.5)*6.2832*R*.75,v-.47*sc);float dr=length(q);
   float win=1.-smoothstep(.075*sc,.075*sc+fp,dr),frm=1.-smoothstep(.1*sc,.1*sc+fp,dr);
   alb=mix(alb,vec3(.25),frm-win);metal=mix(metal,1.,frm-win);
   if(win>.01){alb=mix(alb,vec3(.01,.012,.015),win);rough=mix(rough,.05,win);m=win>.5?4:m;}
   alb*=1.-.6*lin(s-3.1416*R,6.2832*R,.004,fs)*band(v,.15*sc,.8*sc,fv);}
  else if(k==9&&side){                                     // mass simulator: bolted steel plates
   float pl=band(v,.05*sc,.45*sc,fv);alb*=1.-.6*pl*max(lin(v-.05*sc,.1*sc,.003,fv),lin(s,1.5708*R,.003,fs));
   alb=mix(alb,vec3(.06),dots(s+.025*sc,mod(v-.05*sc,.1*sc),.05*sc,.15*sc,.008*sc,fp)*pl);
   alb*=1.+.15*(hh(vec2(floor((v-.05*sc)/(.1*sc)),floor(vU.x*4.)))-.5)*pl;}
  else if(k==10){                                          // parachute: canister straps, woven canvas cap
   float cap=step(.22*sc,v);if(side&&cap<.5){float dq=abs(fract(vU.x*2.+.5)-.5)*3.1416*R;alb=mix(alb,vec3(.05,.05,.04),1.-smoothstep(.025,.025+fs,dq));}
   alb*=1.-.15*cap*sqw(s*60.,fs*60.)*sqw(v*60.,fv*60.)*smoothstep(.02,.008,fp);}
  else if(k==11){                                          // heat shield: ablator honeycomb, charred unevenly
   vec2 g=(side?vec2(s,v):vO.xz)/(.045*sc);g.x+=.5*floor(g.y);float fg=fp/(.045*sc);
   float cell=max(lin(g.x,1.,.06,fg),lin(g.y,1.,.06,fg));alb*=(1.-.5*cell)*(.75+.5*vn2(g*.3));rough=.95;}
  else if(k==12&&side){                                    // adapter: black roll quadrants on the cone, rivets on the flanges
   float cone=band(v,.15*sc,1.35*sc,fv);blk=sch!=0?0.:sqw(vU.x*2.,fu*2.)*cone;alb=mix(alb,vec3(.018),blk);
   alb=mix(alb,vec3(.4),max(dots(s,v,.075*sc,.08*sc,.008*sc,fp),dots(vU.x*6.2832*.625*sc,v,1.425*sc,.07*sc,.008*sc,fp)));}
  else if(k==13){                                          // radial decoupler: hazard chevrons, bolts
   alb=mix(alb,vec3(.02),1.-sqw((v+vO.x*.5)/.12,fv/.12+.01));}
  else if(k==14&&side){                                    // reinforcement collar: a bolt row
   alb=mix(alb,vec3(.6),dots(s,v,h*.5,.06,.01,fp));}
  else if(k==17){                                          // (Q565) solar cells: vU = metres on the broad face (rboxUV), its width, its height
   if(vU.z<0.){alb=pow(vec3(.5,.49,.46),vec3(2.2));m=0;metal=0.;rough=.6;}   // the box's narrow edges: the white substrate
   else{vec2 q=vU.xy,fw=vec2(fwidth(q.x),fwidth(q.y))+1e-6;float W=vU.z;
    // a wing panel is 4 × 4 modules with 6 mm of substrate between them; a body tile is one module. Cells ~2.4 × 4.6 cm,
    // portrait, 0.6 mm apart, a silver contact bar along each one's foot and fine fingers up it
    vec2 mp=W>.3?vec2(W,vU.w)/4.:vec2(W,vU.w),nc=max(vec2(1.),floor(mp/vec2(.024,.046)+.5)),cp=mp/nc,id=floor(q/cp),cf=fract(q/cp)*cp;
    float mg=W>.3?max(linc(q.x,mp.x,.003,fw.x),linc(q.y,mp.y,.003,fw.y)):0.,cg=max(linc(q.x,cp.x,.0003,fw.x),linc(q.y,cp.y,.0003,fw.y)),gap=max(mg,cg*.8);
    float bar=band(cf.y,.0008,.0024,fw.y)*(1.-gap),fg=linc(q.x+cp.x*.25,cp.x/8.,.00012,fw.x)*(1.-gap)*(1.-bar);
    float r1=hh(id+vec2(13.1,7.7)),r2=hh(id.yx+vec2(3.3,1.9)),r3=hh(id+vec2(41.,17.)),fd=smoothstep(.012,.003,max(fw.x,fw.y));
    vec3 cb=alb*mix(vec3(.82,.88,1.),vec3(1.12,.94,1.1),r1)*(.86+.28*r2*fd+.14*(1.-fd));   // each cell its own blue; the spread averages out from afar
    float gz=1.-abs(dot(normalize(vN),V));cb*=mix(vec3(1.),vec3(1.7,1.,1.45),gz*gz*gz);   // the coating turns violet at a grazing look
    cb=mix(cb,vec3(.3,.31,.33),fg*.7);
    vec3 gc=mix(pow(vec3(.3,.32,.38),vec3(2.2)),pow(vec3(.62,.61,.57),vec3(2.2)),step(cg*.8,mg));   // between cells the dark interconnects; between modules the substrate
    alb=mix(mix(cb,gc,gap),vec3(.62,.63,.65),bar);metal=bar;rough=mix(.05,.55,gap);m=gap>.5?0:4;
    vec3 Tt=normalize(cross(vec3(0.,1.,0.),nO)+1e-5);nO+=(Tt*(r3-.5)+vec3(0.,1.,0.)*(hh(id+vec2(5.,29.))-.5))*.07*fd*(1.-gap);}}   // each cover glass sits at its own tilt, so the sun's glint breaks up cell by cell
 }
 // Steppe (Q102): grey-green enamel panel by panel, dark seams where Cape has its roll pattern; olive-tinted bells
 if(uSeam>0.&&sch==1&&k>0){float wl=dot(alb,vec3(.3,.59,.11));
  if(k!=2&&k!=15&&wl>.25){float vb=k==1?v-.07*sc:v,P=1.3*sc,pn=hh(vec2(floor(vb/P),floor(vU.x*8.)))-.5;alb=pow(vec3(.47,.54,.44),vec3(2.2))*(1.+.12*pn)*clamp(wl/.7,.6,1.1);
   // (Q259) the seams: thin and dark, a row of rivets on each side of every one (dv, da: metres to the nearest seam, up and around)
   if(side){float dv=abs(fract(vb/P+.5)-.5)*P,da=abs(fract(vU.x*8.+.5)-.5)*.7854*R;alb*=1.-.6*min(1.,lin(vb,P,.004,fv)+lin(s,.7854*R,.004,fs));
    alb*=1.-.5*max(dots(s,dv,.03*sc,.06*sc,.006*sc,fp),dots(v,da,.03*sc,.06*sc,.006*sc,fp));}
   rough=max(rough,.55);metal=0.;}
  else if(k==2)alb*=vec3(.74,.84,.66);}
 // Arsenal (2), Coastal (3), Mountain (4), Isle (5) (Q228; POWERS.md § "School briefs", mock-ups Q227): each repaints the
 // white base as Steppe does, and has its own bells, joints, decals and interstage cover. up: an upper-stage part
 if(uSeam>0.&&sch>=2&&k>0){float wl=dot(alb,vec3(.3,.59,.11)),lum=clamp(wl/.7,.6,1.1),fd=smoothstep(.05,.012,fp);vec3 hc=pow(hsv(hue,.8,.66),vec3(2.2)),
   pas=pow(hsv(hue,.38,.88),vec3(2.2)),saf=pow(vec3(.96,.6,.15),vec3(2.2)),carb=pow(vec3(.075,.075,.085),vec3(2.2));
  if(k==2){float t=clamp(v/max(h,.01),0.,1.);   // bells (t: 0 at the lip, 1 at the throat)
   if(sch==2)alb=pow(mix(vec3(.42,.36,.55),vec3(.55,.38,.2),smoothstep(0.,.8,t)),vec3(2.2))*(1.-.45*lin(v,.18*sc,.014*sc,fv));   // heat-stained, thick rings
   else if(sch==3)alb=mix(pow(vec3(.78,.79,.82),vec3(2.2)),vec3(.02),smoothstep(.6,.66,t));   // silver, a dark throat
   else if(sch==4)alb*=vec3(1.,.8,.45);   // gold-tinted
   else alb=pow(vec3(.76,.43,.27),vec3(2.2))*(1.-.15*lin(v,.02*sc,.004*sc,fv));   // copper, printed in layers
   if(inside)alb*=.3;}
  else if(k==14&&side){float ym=h*.5;metal=0.;   // the interstage cover
   if(sch==2){float cl=(fract(vU.x*8.+.5)-.5)*6.2832*R/8.,w=max(abs(cl)-.13*sc,abs(v-ym)-h*.21);if(w<0.)discard;   // vent windows (hot staging): the engine shows through
    alb=pow(vec3(.34,.37,.22),vec3(2.2))*(w<.05*sc?.45:1.);rough=.8;}
   else if(sch==3){alb=mix(pow(vec3(.92,.92,.9),vec3(2.2)),pas,band(v,ym-.03*sc,ym+.03*sc,fv));alb=mix(alb,vec3(.02),dots(s,v,h*.75,6.2832*R/16.,.035*sc,fp));rough=.5;}   // smooth, a pastel stripe, round vent ports
   else if(sch==4){alb=mix(pow(vec3(.94,.94,.92),vec3(2.2)),vec3(.3),dots(s,v,.06*sc,6.2832*R/20.,.022*sc,fp));rough=.6;}   // a ring of separation bolts
   else{alb=mix(carb,hc,band(v,ym-.04*sc,ym+.04*sc,fv));rough=.45;}}   // flush carbon, a hue stripe
  else if(k!=15&&wl>.25){float pn=hh(vec2(floor(v/(1.25*sc)),floor(vU.x*6.)))-.5;metal=0.;
   if(sch==2){alb=pow(up?vec3(.66,.68,.7):vec3(.34,.37,.22),vec3(2.2))*(1.+(up?.12:.08)*pn*fd)*lum;metal=up?.75:0.;rough=up?.4:.8;}   // olive below, bare metal above, matte
   else if(sch==3)rough=.5;   // satin white
   else if(sch==4){alb=pow(up?vec3(.94,.94,.92):vec3(.64,.32,.19),vec3(2.2))*lum;rough=.7;}   // terracotta below, white above
   else{float wv=sqw(s*20.+.5*sqw(v*20.,fv*20.),fs*20.);alb=carb*(1.+.35*(wv-.5)*fd)*lum;rough=.5-.15*wv*fd;}}   // matte black carbon; the weave shows in raking light
  if(k==1&&side){float b=.07*sc;
   if(sch==2&&h>1.5*sc)alb=mix(alb,vec3(.8),serial(vec2(s-1.5708*R+.8*sc,v-h*.28)/(.045*sc),pi)*smoothstep(.04*sc,.01*sc,fp));   // a stencilled serial
   if(sch==3){if(up)alb=mix(alb,pas,band(v,h*.5-.16*sc,h*.5+.16*sc,fv));alb=mix(alb,pas,max(band(v,b,b+.025*sc,fv),band(v,h-b-.025*sc,h-b,fv)));}   // one pastel band round the upper stage; pin-stripes at the joints
   if(sch==4)alb=mix(alb,saf,max(band(v,-1.,b+.03*sc,fv),band(v,h-b-.03*sc,h+1.,fv)));   // saffron at every joint
   if(sch==5){if(up)alb=mix(alb,hc,band(v,h-b-.16*sc,h-b-.08*sc,fv));   // the hue band under the fairing; mission patches
    alb=mix(alb,saf,1.-smoothstep(.12*sc,.12*sc+fp,length(vec2(s-1.5708*R-.45*sc,v-h*.72))));alb=mix(alb,pow(vec3(.25,.55,.85),vec3(2.2)),1.-smoothstep(.1*sc,.1*sc+fp,length(vec2(s-1.5708*R-.45*sc,v-h*.72+.3*sc))));}}
  if(k==5&&side){float hz=band(v,0.,.12*sc,fv);   // the separation plane
   if(sch==2)alb=mix(alb,step(.5,fract((s+v)/(.14*sc)))>.5?hc:vec3(.8),hz);   // a striped band, in the livery's hue
   else if(sch==3)alb=mix(alb,mix(pow(vec3(.92),vec3(2.2)),pas,band(v,.045*sc,.075*sc,fv)),hz);
   else if(sch==4)alb=mix(alb,saf,hz);
   else alb=mix(alb,carb,hz);}}
  if(k==25){
    float span=max(abs(vO.x),abs(vO.z));
    float w=max(fwidth(span),.0001);
    vec3 ink=sch==0?vec3(.9,.19,.038):sch==1?vec3(.85,.098,.042):sch==2?vec3(.83,.58,.14):sch==3?vec3(.21,.59,.82):sch==4?vec3(.97,.46,.028):vec3(.063,.676,.53);
    float tipStart=sch==3?1.28:sch==4?1.345:1.448;
    if(sch==2)alb=mix(alb,vec3(.037),band(span,1.31,1.367,w));
    alb=mix(alb,ink,smoothstep(tipStart-w,tipStart+w,span));
  }
  if(skin>=21&&skin<=24&&side){
    if(ROUNDEL_ON&&skin<=22){
      float size=h>3.*sc?.243:h>1.5*sc?.186:.13;
      rdl=roundel(vec2(s-1.5708*R,v-h*(h>6.*sc?.576:h>3.*sc?.5:.55))/(size*sc),sch,fp/(size*sc),hue);
    }else rdl=vec4(0.);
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
 alb=mix(alb,rdl.rgb,rdl.a);
 if(ltr>0.)alb=mix(alb,dot(alb,vec3(.3,.59,.11))>.1?vec3(.012,.012,.014):vec3(.75),ltr);   // (Q637) black on a light paint, white on a dark one
 // (Q316, BEAUTY B1.4) the skin under the paint, on tanks, nose cones and adapters. Paint on sheet metal is told from
 // plastic by its highlight and by what the sheet does under it: Cape's white is gloss (the sun draws a line down the
 // tank, the sky shows at its edges), and every school's gloss varies a little from place to place; a tank's skin bows
 // between its ring frames and between eight gores round it, and carries shallow dents, so the highlight breaks bay by
 // bay; the ends of a tall tank are skirts stiffened by stringers (under the roll pattern, as on the real thing), and so
 // is an adapter's cone, for the schools that build that way; grime gathers toward each joint, in streaks.
 if(SKIN_ON&&uSeam>0.&&side&&(k==1||k==4||k==12)){float b=k==1?.07*sc:0.,bay=(sch==1?1.3:1.25)*sc,fd2=smoothstep(.3,.08,fp);vec2 q=vec2(s,v)/sc;
  float g1=vn2(q*vec2(2.6,1.1)+11.),g2=vn2(q*vec2(1.3,2.2)+5.),g3=vn2(vec2(q.x*9.,q.y*.5)+2.);
  if(sch==0&&m==0)rough=.3;rough=clamp(rough*(.8+.45*g1),.05,1.);
  nO+=(T*(g1-.5)+vec3(0.,1.,0.)*(g2-.5))*.05*fd2;
  if(k==1){float pb=band(v,b,h-b,fv);nO+=(T*(fract(vU.x*8.)-.5)*.05+vec3(0.,1.,0.)*(fract((v-b)/bay)-.5)*.05)*pb*smoothstep(bay*.4,bay*.08,fp);}
  bool ribs=sch<=2||sch==4;float sk=k==12?band(v,.15*sc,1.35*sc,fv):h>1.5*sc?band(v,b,b+.32*sc,fv)+band(v,h-b-.32*sc,h-b,fv):0.;
  if(ribs&&sk>0.){float N=floor(6.2832*R/(.07*sc)+.5),ph=fract(vU.x*N),e=abs(ph-.5)*2.,fN=smoothstep(.5,.15,fu*N);
   nO+=T*smoothstep(.7,.95,e)*sign(ph-.5)*.5*fN*sk;alb*=1.-sk*mix(.07,.3*smoothstep(.8,1.,e),fN);
   if(k==1)alb*=1.-.4*max(lin(v-b-.32*sc,9e3,.005*sc,fv),lin(v-h+b+.32*sc,9e3,.005*sc,fv));}   // the frame where each skirt ends
  float gj=min(1.,exp(-max(v-b,0.)/(.14*sc))+exp(-max(h-b-v,0.)/(.14*sc)));alb*=1.-.3*gj*(.45+1.1*g3*g1);}
 // Flight marks, per part (see marksTick): uMk = (soot, frost, fuel level, nozzle glow), uCh = (windward direction in the
 // ship frame, char). Soot climbs streakily from the part's base; char scorches the paint yellow-brown, then blackens it, on
 // the side the air came from (all over on the shield); frost sits below the fuel line in patches that thin as it sheds;
 // a vacuum nozzle extension glows dull red to orange from the exit up.
 if(uSeam>0.&&k>0&&pi>=0&&pi<96){vec4 mk=uMk[pi],ch=uCh[pi];vec2 q2=side?vec2(s,v):vO.xz;float nz=vn2(q2*vec2(3.,1.5)),nz2=vn2(q2*vec2(11.,6.)+4.);
  if(mk.x>0.){float st=mk.x*(k==2||k==15?1.:exp(-v/(.9*sc)))*(.7+.3*vn2(vec2(s*6.,v*.7)));st=clamp(st*1.2,0.,.985);   // soot is blacker than black paint
   alb=mix(alb,vec3(.004,.0036,.003),st);rough=mix(rough,max(rough,.85),st);metal*=1.-.6*st;}
  if(ch.w>0.){float c1=ch.w*(k==11?1.:smoothstep(-.3,.7,dot(vNo,ch.xyz)))*(.65+.7*vn2(side?vec2(s*9.,v*.9):q2*7.)),cb=k==11?smoothstep(.1,.6,c1):smoothstep(.25,1.,c1);   // streaked along the flow (planar on caps)
   float dk=1.-smoothstep(.04,.18,dot(alb,vec3(.3,.59,.11)));   // dark paint (the capsule's shingles): char can't blacken black
   alb=mix(alb,alb*vec3(.85,.7,.45),smoothstep(0.,.35,c1));alb=mix(alb,vec3(.006,.0045,.0035),min(1.,cb*(.75+.35*nz)));
   alb=mix(alb,mix(vec3(.10,.068,.04),vec3(.05,.058,.078),nz2),dk*.8*smoothstep(.1,.5,c1)*(1.-.45*cb));   // Q24: it heat-tints instead, bronze to blue-grey, like Mercury's shingles
   rough=mix(rough,max(rough,.85),cb);metal*=1.-cb;}
  // frost: a fine, translucent rime below the fuel line (the paint shows through it, so a new tank still looks new), a
  // little thicker toward the bottom, with a soft ragged edge at the fuel line and faint run-off streaks; not opaque
  // blotches (PLAYTEST #3: those read as worn paint)
  if(k==1&&mk.y>0.&&side){float lv=mk.z*h,fine=vn2(q2*vec2(46.,23.)+7.)*.55+vn2(q2*vec2(120.,60.)+2.)*.45,
    edge=1.-smoothstep(lv-(.1+.12*nz)*sc,lv,v),run=.75+.25*vn2(vec2(s*30.,v*1.2)),
    fr=mk.y*edge*run*(.12+.16*fine+.1*(1.-clamp(v/max(lv,.01),0.,1.)))*(1.-.75*ltr);   // (Q639) thin over the lettering: black paint in the sun sheds its rime, and the name stays readable on the pad
   alb=mix(alb,vec3(.86,.9,.95),fr);rough=mix(rough,.8,fr);metal*=1.-fr;nO+=T*(fine-.5)*.15*fr;}
  if(k==2&&mk.w>0.){float g=mk.w*(1.-smoothstep(.35,.75,clamp(v/max(h,.01),0.,1.)));emis+=mix(vec3(.6,.05,0.),vec3(1.,.55,.15),g)*g*g*4.;}
  // (Q318, BEAUTY B4.1) the hull glows: uHt = the windward skin's surface temperature (K, four parts per vec4). Hottest
  // where the face meets the flow (the char's direction), falling to half on the sides; streaked like the char. Emitted as a
  // blackbody in the scene's linear units (1 = 8,150 cd/m²; sunlit white paint ≈ 4): per channel a Wien fit to
  // Planck → sRGB, exp(a − x/T), within 1 % (r) and 10 % (g) over 1,000–2,800 K. Steep on purpose: 1,200 K is a dull red
  // only the night shows, 1,700 K out-glows sunlit paint, 2,200 K is yellow-white and blooms.
  float ht=uHt[pi/4][pi%4];
  if(ht>800.){float wd=dot(ch.xyz,ch.xyz)>.5?smoothstep(-.2,.95,dot(vNo,ch.xyz)):1.,Tl=ht*(.5+.5*wd)*(.95+.1*vn2(side?vec2(s*9.,v*.9):q2*7.));
   emis+=.85*exp(vec3(16.46,17.03,20.83)-vec3(23014.,26819.,41004.)/Tl);}
 }
 // the launch complex (uPadM, set while the pad and its rig draw; PLAYTEST #4): surface detail from the pad-local position
 // (metres) and the material class. Concrete: formwork seams, mottling, rain stains running down from the tops. White
 // paint (tanks, the LOX sphere, the water tower): weld rings every 2.4 m with rust weeping from them. Steel: mill
 // mottling and rust spots. Everything darkens toward its foot (grime, ground contact). Fades out with distance.
 if(uPadM>0.){vec3 o=vO,an=abs(vNo);bool vt=an.y<.55;vec2 uv=vt?vec2(an.x>an.z?o.z:o.x,o.y):o.xz;
  vec2 fw=fwidth(uv);float fd=smoothstep(.25,.03,max(fw.x,fw.y)),n1=vn2(uv*.4),n2=vn2(uv*1.9+3.),n3=vn2(uv*8.+1.);
  float foot=mix(.62,1.,smoothstep(0.,1.6,o.y));bool white=m==0&&dot(alb,vec3(.333))>.45;
  if(m==2){float sm=vt?max(lin(o.y,1.2,.012,fw.y),lin(uv.x,3.,.014,fw.x)):max(lin(uv.x,4.,.02,fw.x),lin(uv.y,4.,.02,fw.y));
   float st=vt?smoothstep(.45,.85,vn2(vec2(uv.x*1.4,o.y*.12))*.75+n2*.25):0.;
   alb*=(1.-.32*sm*fd)*(.84+.3*n1)*(.93+.14*n3*fd)*(1.-.22*st*fd)*foot;rough=max(rough,.85);}
  else if(white){float ring=vt?lin(o.y,2.4,.018,fw.y):0.,wk=vt?smoothstep(.6,.9,vn2(vec2(uv.x*2.6,o.y*.35)))*(1.-smoothstep(0.,1.6,fract(o.y/2.4)*2.4)):0.;
   alb*=(1.-.35*ring*fd)*(.95+.08*n1);alb=mix(alb,alb*vec3(.78,.62,.45),.45*wk*fd);alb*=foot;}
  else if(m==1){alb*=.8+.35*n2;alb=mix(alb,vec3(.23,.12,.06),smoothstep(.72,.86,n3*.6+n1*.4)*.55*fd);alb*=foot;}
  else{alb*=(.9+.15*n1)*(.96+.06*n3*fd)*foot;}}
 // (Q637) bare metal is turned or rolled: fine lines round the hull. Up close they are in the normal; from further
 // off, where they are under a pixel, what they do to the light stays: the sun's highlight spread along the axis (bsp)
 float bsp=0.;
 if(uSf.x>0.&&uSeam>0.&&metal>.5&&m!=5&&k!=2&&k!=3&&k!=17&&side){float gn=smoothstep(.012,.003,fv);
  nO.y+=((vn2(vec2(s*3.,v*110.))-.5)*.16+(vn2(vec2(s*5.+7.,v*420.))-.5)*.1)*gn;bsp=.11;rough=clamp(rough*(.85+.3*vn2(vec2(s*2.,v*30.))),.05,1.);}
 vec3 n=normalize(mat3(uM)*nO);if(dot(n,vP)>0.)n=-n;
 vec3 F0=mix(vec3(m==4?.06:.04),alb,metal),dif=alb*(1.-metal);
 // (Q316, BEAUTY B1.3) ambient occlusion. Steps: where the next part in the stack is wider, it is a ledge of width w
 // over (or under) this wall, and a point d from it has lost .5·(1 − d/√(d²+w²)) of its sky (half at the corner, 15 % one
 // width away, 5 % at two). Exact per pixel from the part's own frame, so no rings of vertices are needed at the joint. Creases: what a
 // side-by-side part hides is baked per vertex (shipAO) as if the neighbour ran the part's whole height (a tank has
 // rings of vertices only at its ends), arrives in the fraction of the part's kind (vK.x), and is cut here to the neighbour's span.
 if(k==18);   // a greeble keeps what was baked under it (the cut below is for the part's own creases)
 else if(uSeam>0.&&pi>=0&&pi<96&&k!=14){vec4 aw=uAo[pi];float fl=.5*R+.1,db=max(v,0.),dt=max(h-v,0.);
  ao=1.-(1.-ao)*smoothstep(aw.z-fl,aw.z,v)*(1.-smoothstep(aw.w,aw.w+fl,v));
  if(side&&aw.x>0.)ao*=.5+.5*db*inversesqrt(db*db+aw.x*aw.x);if(side&&aw.y>0.)ao*=.5+.5*dt*inversesqrt(dt*dt+aw.y*aw.y);}
 else ao=1.;
 float ndl=max(dot(n,uSun),0.),nv=max(dot(n,V),0.);vec3 H=normalize(uSun+V);
 float ex=2./(rough*rough*rough*rough+1e-4)-2.,spec=(ex+8.)/25.13*pow(max(dot(n,H),0.),ex);
 if(bsp>0.){vec3 ax=normalize(mat3(uM)*vec3(0.,1.,0.))*bsp;spec=(spec+(ex+8.)/25.13*(pow(max(dot(normalize(n+ax),H),0.),ex)+pow(max(dot(normalize(n-ax),H),0.),ex)+pow(max(dot(normalize(n+2.*ax),H),0.),ex)+pow(max(dot(normalize(n-2.*ax),H),0.),ex)))*.2;}
 vec3 Fs=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.),Fv=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough);
 float ds=uDsk.x,dn=-dot(n,uUp),wp=ds*ds*clamp((dn+ds)/(1.+ds),0.,1.);   // the disc's share of the light on n: sin²α·cos θ, wrapped past its rim
 vec3 sun=uSunCol*uLit,amb=mix(uSky,uGnd,wp)*ao;
 // (Q316, BEAUTY B1.3) the ship's own shadow, High only: the point, pushed off the surface along the mesh normal (by the
 // map's texel and by the sag of a 28-sided round part, so a smooth-shaded facet doesn't shade itself), in the light's
 // box; four bilinear compares half a texel apart. Outside the box, and where the surface turns from the light, lit.
 if(uShB.x>0.&&ndl>0.){vec3 ng=normalize(vN);if(dot(ng,vP)>0.)ng=-ng;
  vec4 q=uShM*vec4(vP+ng*(uShB.y+.012*vU.z),1.);
  if(all(lessThan(abs(q.xyz),vec3(1.)))){vec3 s=q.xyz*.5+.5;s.z-=uShB.z;float e=uShB.w;
   float sh=.25*(texture(uShT,s+vec3(e,e,0.))+texture(uShT,s+vec3(-e,e,0.))+texture(uShT,s+vec3(e,-e,0.))+texture(uShT,s+vec3(-e,-e,0.)));
   sun*=mix(1.,sh,uShB.x*smoothstep(0.,.1,ndl));}}
 vec3 Rr=reflect(-V,n);float dr=-dot(Rr,uUp)-uDsk.y,lb=dr/(uDsk.z+rough*rough*1.6);   // the reflected ray against the disc's rim (0 at the limb), blurred by roughness: rough metal sees the planet past its rim
 vec3 env=mix(uSky*1.3,uGnd,smoothstep(-1.25,.75,lb))+uLimb*exp(-lb*lb*4.);   // the planet in the hull, its blue limb a thin ring
 env*=ao;
 vec3 c=dif*(sun*ndl+amb)+sun*ndl*Fs*spec*.25+env*Fv*(metal+(m==4?1.:.35))+emis;
 c+=sun*ndl*F0*metal*rough*.6;   // (Q315) rough metal spreads the sun past its highlight: in orbit, with no planet in its reflection, a bell still reads
 // floodlights: banks on 16 m poles aimed at the pad (uFlC); a soft cone and inverse-square falloff, so the pad and the
 // near faces of buildings are lit and the far sides and the outskirts fall to dark (PLAYTEST #4)
 if(uFlI>0.){float fl=0.;for(int i=0;i<4;i++){vec3 L=uFl[i]-vP;float d2=dot(L,L);vec3 Ld=L*inversesqrt(d2);
    float cone=smoothstep(.5,.86,dot(-Ld,normalize(uFlC-uFl[i])));fl+=max(dot(n,Ld),0.)*cone*420./(d2+60.);}
  c+=dif*vec3(1.,.88,.7)*(fl+.05*smoothstep(160.,40.,length(vP-uFlC)))*uFlI;}   // + faint spill bounced off the apron
 // the engine plumes' light (plumeLight, aerofx): one soft point light in the flame, uPl = (position, core radius)
 if(uPlC.r+uPlC.g>0.){vec3 L=uPl.xyz-vP;float d2=dot(L,L);c+=dif*uPlC*(max(dot(n,L*inversesqrt(d2)),0.)*.85+.15)/(d2+uPl.w*uPl.w);}
 if(uPlC2.r+uPlC2.g>0.){vec3 L=uPl2.xyz-vP;float d2=dot(L,L);c+=dif*uPlC2*(max(dot(n,L*inversesqrt(d2)),0.)*.85+.15)/(d2+uPl2.w*uPl2.w);}   // (Q319, B2.5) the other side of a wide cluster
 o=vec4(max(c,vec3(0.)),1.);}`;
const LINE_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=2) in vec4 aC;uniform mat4 uVP;uniform float uFc;out vec4 vC;out float vW;
void main(){gl_Position=uVP*vec4(aP,1.);vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;vC=aC;}`;
const LINE_FS=`#version 300 es
precision highp float;in vec4 vC;in float vW;out vec4 o;uniform float uFc,uLk;void main(){o=vec4(pow(vC.rgb,vec3(2.2))*uLk,vC.a);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
function mkProg(vs,fs){const p=gl.createProgram();
  for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const f=gl.getActiveUniform(p,i);u[f.name]=gl.getUniformLocation(p,f.name)}
  if(u.uSlopeSamples){gl.useProgram(p);gl.uniform1i(u.uSlopeSamples,3)}
  if(u.uCache){gl.useProgram(p);gl.uniform1i(u.uCache,8);if(u.uZmax)gl.uniform1i(u.uZmax,7)}   // (G3.5) an array sampler left on unit 0 would clash with the 2D ones there
  if(u.uShT){gl.useProgram(p);gl.uniform1i(u.uShT,16)}   // (Q316) the ship's shadow map keeps unit 16 to itself: a compare sampler can't share a unit with a plain one
  return{p,u}}
// ==== SALT LEVELS BEGIN
// Each dry depression has its own mineral shoreline. Sample the actual
// ground under each salt seed, then share a level across neighbouring seeds.
// Store metres in the unused climate alpha, leaving the simulation map alone.
function saltLevels(c){
  const weight=new Float32Array(WTW*WTH);
  for(let k=0;k<weight.length;k++){
    const salt=WORLD.S[k];
    if(salt<.04)continue;
    const i=k%WTW,j=Math.floor(k/WTW),g=mapU(WTW,WTH,i,j);
    const level=Math.max(0,hgtGen(g,6));
    for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
      if(j+y<0||j+y>=WTH)continue;
      const w=salt*salt*Math.max(0,1-(x*x+y*y)/13)**3;
      const p=(j+y)*WTW+(i+x+WTW)%WTW;
      c[4*p+3]+=level*w;weight[p]+=w;
    }
  }
  for(let k=0;k<weight.length;k++)if(weight[k])c[4*k+3]/=weight[k];
}
// ==== SALT LEVELS END
const TIDAL_TEX=(()=>{
  const t=gl.createTexture(),n=TIDAL_N,target=gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(target,t);
  gl.texImage3D(target,0,gl.RGBA8,n,n,TIDAL_SITES.length+1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(let i=0;i<TIDAL_SITES.length;i++)
    gl.texSubImage3D(target,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,tidalTile(i));
  gl.texSubImage3D(target,0,0,0,TIDAL_SITES.length,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,lavaAtlas(n));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(target);gl.bindTexture(target,null);
  return t;
})();
// the baked world for the ground shader: heights etc. as exact floats (read with texelFetch), climate filtered
const WORLD_TEX=(()=>{const n=WTW*WTH,a=new Float32Array(n*4),c=new Float32Array(n*4);
  saltLevels(c);
  for(let k=0;k<n;k++){a[k*4]=WORLD.E[k];a[k*4+1]=WORLD.M[k];a[k*4+2]=WORLD.V[k];a[k*4+3]=WORLD.S[k];c[k*4]=WORLD.T[k];c[k*4+1]=WORLD.W[k];c[k*4+2]=WORLD.U[k]}
  const mk=(fmt,data,filt)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt,WTW,WTH,0,gl.RGBA,gl.FLOAT,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filt);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filt);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
  return{w:mk(gl.RGBA32F,a,gl.NEAREST),c:mk(gl.RGBA16F,c,gl.LINEAR)}})();
// (Q322) the transmittance table for SKY_FS's trL: 256 (mu) × 64 (r) texels, each the sea of air from radius r along
// mu to the top (64 midpoint steps, Rayleigh + Mie with the shader's coefficients), on texture unit 13 for good
const TRL_TEX=(()=>{const W=256,Hn=64,Rg=TELLUS.R,Rt=TELLUS.R+TELLUS.atm,H=Math.sqrt(Rt*Rt-Rg*Rg),HR=TELLUS.H,HM=TELLUS.H*1200/5600,
    BR=[5.8e-6,13.5e-6,33.1e-6],BM=5e-6,d=new Float32Array(W*Hn*4);
  for(let j=0;j<Hn;j++)for(let i=0;i<W;i++){const xr=j/(Hn-1),xm=i/(W-1),rho=H*xr,r=Math.sqrt(rho*rho+Rg*Rg),dn=Rt-r,dx=rho+H,dd=dn+xm*(dx-dn),
      mu=dd===0?1:Math.max(-1,Math.min(1,(H*H-rho*rho-dd*dd)/(2*r*dd))),N=64,ds=dd/N;let lR=0,lM=0;
    for(let k=0;k<N;k++){const t=(k+.5)*ds,hq=Math.max(Math.sqrt(t*t+2*r*mu*t+r*r)-Rg,0);lR+=Math.exp(-hq/HR)*ds;lM+=Math.exp(-hq/HM)*ds}
    const o=(j*W+i)*4;for(let c=0;c<3;c++)d[o+c]=Math.exp(-(BR[c]*lR+BM*1.1*lM));d[o+3]=1}
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,W,Hn,0,gl.RGBA,gl.FLOAT,d);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0);return t})();
function makeCityTexture(){const W=2048,H=1024,d=new Uint8Array(W*H*4),R=rng(99);
  for(const c of CITIES){const lat=Math.asin(c.u[1]),lon=Math.atan2(c.u[2],c.u[0]),ang=c.rad/TELLUS.R,tx=Math.PI*TELLUS.R/H,rpx=ang/Math.PI*H*1.05+.7,amp=Math.min(1,(c.rad/(1.2*tx))**2);   // (Q473) a town smaller than a texel (3.9 km) is dimmer, not wider: it lit the land 14 km round it
    const cx=(lon/6.2832+.5)*W,cy=(lat/Math.PI+.5)*H,sx=rpx/Math.max(.2,Math.cos(lat));
    for(let y=Math.floor(cy-rpx);y<=cy+rpx;y++)for(let x=Math.floor(cx-sx);x<=cx+sx;x++){const dx=(x-cx)/sx,dy=(y-cy)/rpx,r2=dx*dx+dy*dy;if(r2>1||y<0||y>=H)continue;
      const k=((y*W+((x%W)+W)%W)*4),v=amp*Math.exp(-r2*2.6)*(.7+.3*R());d[k]=Math.min(255,d[k]+v*255);d[k+1]=Math.min(255,d[k+1]+v*255*(.5+.5*Math.min(1,c.pop/1e6)))}}
  CITY_CENTRES=cityLightTiles(d,W,H,CITIES,TELLUS.R);
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);   // (Q323) mips: the lights from orbit
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
// (Q314) the emission volumes' radiance in the scene's linear units (plume, plasma, impingement): what was compressed
// in display space (1 − e^−C) is now passed as is, so a core is many times brighter than sunlit paint and blooms
const FXK=.8;
const PLUME_SC=.5;
// (Q640, PLAYTEST #181) the jet's edge: in vacuum the gas turns out round the lip and then runs nearly straight (a bulb, not
// a cone): tan(spread) × (PL_B[0] re (1 − e^(−s / PL_B[1] re)) + PL_B[2] s); in air the shear layer grows slowly, PL_AIR per
// metre at sea level (was .035: a 12 m plume that doubled its width read as a cone). PLK: the flame's radiance over
// FXK, so a sea-level core is tens of times sunlit paint and blooms. plumeShape (JS) mirrors rb for the proxy's size.
const PL_VG=.08;   // (Q644) the share of the flame's gain the gas glow keeps in vacuum
const PL_VAC=.75;   // (Q642) the tangent of the spread a jet reaches in vacuum, over .03 (was .52: real ones turn further out still)
const PL_B=[9.6,6,.35],PL_AIR=.022,PL_TAIL=0,PLK=10,PL_HALO=.02,PL_TAPER=.5;   // PL_TAIL: the flame's end billowing wider (Q645: 0, the end now tapers by PL_TAPER and breaks into tongues); PL_HALO: the air round the flame glowing   // (Q319) the exhaust's sunlight scattering: albedo × density scale (the gas glow term's units)
// engine plume: a raymarched volume, axisymmetric about the nozzle axis, inside a bounding cylinder (unit lathe scaled by
// uB = [R, L, exit radius]; local frame in metres, y 0 at the nozzle exit → −L downstream, s = −y). Shape follows the
// pressure ratio n = pe/pa (exit over ambient): over-expanded jets pinch in, matched ones run straight with shock
// diamonds every Lc ∝ √n, under-expanded ones balloon (spread angle grows with log n), and the gas thins as (re/rb)² as
// it spreads, so a vacuum plume is wide and faint. Colours and strengths come from the engine's propellant profile (PFX):
// a hot core over the potential-core length, diamonds, a fuel-rich afterburning mantle that needs air, a gas glow, and
// soot that absorbs (premultiplied blend, so a kerolox tail can darken what is behind it).
// uS: x = n (pe/pa), y = tan of the spread angle, z = diamond visibility, w = air density ratio; uK: core, diamond, mantle,
// soot gains. rb(s) is the jet boundary radius; the vertex shader bends the proxy lathe to ~1.9 rb (Waterfall-style mesh
// deformation), so the march only runs where there can be plume.
const PLUME_RB=`float rb(float s,float re){return (re*mix(1.,sqrt(clamp(uS.x,.3,1.)),smoothstep(0.,1.5*re,s))+uS.y*(${PL_B[0].toFixed(1)}*re*(1.-exp(-s/(${PL_B[1].toFixed(1)}*re)))+${PL_B[2].toFixed(2)}*s)+uS.w*s*(${PL_AIR.toFixed(3)}+${PL_TAIL.toFixed(3)}*smoothstep(.35*uB.y,uB.y,s)))*(1.+uIg.w*mix(.15,1.,smoothstep(0.,.08,uS.w))*(.5+1.2*smoothstep(0.,4.*re,s)));}`;
const PLUME_VS=`#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uB;uniform vec4 uS,uIg;uniform float uFc;out vec3 vL;out float vW;
${PLUME_RB}
void main(){float s=-aP.y*uB.y,k=min(uB.x,1.9*rb(s,uB.z)+.15*uB.z)*1.0086;vL=vec3(aP.x*k,-s,aP.z*k);
 vec4 w=uM*vec4(vL,1.);gl_Position=uVP*w;vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;}`;
const PLUME_FS=`#version 300 es
precision highp float;const float FXK=${FXK.toFixed(3)},PSC=${PLUME_SC.toFixed(2)},PLK=${PLK.toFixed(2)},HALO=${PL_HALO.toFixed(3)},PLVG=${PL_VG.toFixed(3)},TAPER=${PL_TAPER.toFixed(2)};precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uB,uCam,uCo,uDi,uMa,uVa,uSo,uSunL,uSunC;uniform vec4 uK,uS,uGp,uIg;uniform float uFc,uT,uIn,uI,uOp,uPf,uLn,uLm;uniform vec2 uSc;uniform sampler3D uN;
${PLUME_RB}
void main(){float R=uB.x,L=uB.y,re=uB.z;vec3 rd=normalize(vL-uCam);
 // (Q319, BEAUTY B2.1) sunlight scattered by the exhaust's droplets, soot and alumina: strongly forward (Henyey–Greenstein,
 // g = 0.7, half isotropic), so a plume between the camera and the sun lights up. Seen against a dark sky at altitude or at
 // twilight it is the glow of the plume itself, the "jellyfish"; at sea level the flame outshines it
 float cs=dot(rd,uSunL),ph=.5*(.51/pow(1.49-1.4*cs,1.5)+1.)/12.566;vec3 sunS=uSunC*ph*PSC;
 // the stretch of the ray inside the bounding cylinder: from the proxy's front face (or the eye, when inside) to where it leaves
 vec3 p0=uIn>.5?uCam:vL;float t1;
 {float a=dot(rd.xz,rd.xz),b=dot(p0.xz,rd.xz),c=dot(p0.xz,p0.xz)-R*R,ts=a>1e-9?(-b+sqrt(max(0.,b*b-a*c)))/a:1e9;
  float ty=rd.y<-1e-6?(-L-p0.y)/rd.y:rd.y>1e-6?-p0.y/rd.y:1e9;t1=max(0.,min(ts,ty));if(uIn>.5)t1=min(t1,length(vL-uCam));}
 const int N=32;float ds=t1/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float Lc=re*2.4*sqrt(clamp(uS.x,.3,4.)),Lp=re*(3.5+2.5*uS.w)*mix(1.,uLn,uS.w),st=ds/re;
 float thin=smoothstep(0.,.08,uS.w);   // 1 in air thicker than 0.08 atm (about 18 km), 0 in vacuum
 float burn=uS.w*smoothstep(.008,.07,uS.w);   // what needs air to burn or glow: the mantle, the body, the soot, the halo (Q645: the halo too, it was the orange rim round the bulb to 45 km)
 vec3 C=vec3(0.),Tr=vec3(1.);
 for(int i=0;i<N;i++){vec3 p=p0+rd*(ds*(float(i)+j));float s=-p.y;if(dot(p,uGp.xyz)<uGp.w)break;if(s<0.||s>L)continue;   // the ground (uGp: its plane) is opaque
  float b=rb(s,re),r=length(p.xz);if(r>1.95*b)continue;   // outside even the noisiest edge: skip before any noise
  vec3 q=vec3(p.x,s-uT*re*30.,p.z)/(re*.8);float nn=texture(uN,q*.03125).r*.65+texture(uN,q*.0844+.21).r*.35;
  // (Q645, Caio: "the end of the plume… currently kind of fades out, but in images and videos there are flames, or maybe it
  // tapers in") in air the flame narrows over its last 60 % (tp) and ends in tongues of unequal length that flicker (Le,
  // below), where it used to widen and fade. In vacuum the gas only thins: the soft end stays
  float tp=1.-TAPER*thin*smoothstep(.4*L,L,s);
  float u=r/(b*tp*(1.+(.08+.3*s/L)*(nn-.5)*2.)),d=pow(re/b,1.3);   // density ∝ (re/rb)², seen through a path ∝ rb
  // (Q640) the air round a flame this bright glows with it: a soft skirt past the jet's edge, in air only
  if(u>1.4){C+=Tr*uI*PLK*uLm*HALO*burn*uK.x*mix(uCo,uMa,.5)*exp(-3.*(r/(b*tp)-1.))*smoothstep(L,.5*L,s)*smoothstep(0.,2.*re,s)*st;continue;}
  // (Q640, PLAYTEST #122) nothing is left where the proxy ends: the density goes to zero before its far cap and before its
  // side (the noise used to carry a little of it to both, and the plume ended in a straight cut seen in vacuum)
  float tg=clamp(texture(uN,vec3(p.x/b*.05,(s-uT*re*40.)/(re*256.),p.z/b*.05)+.37).r*1.8-.4,0.,1.),Le=L*(.5+.5*tg);   // (Q645) each tongue's own length, scrolling down the jet
  float prof=exp(-2.2*u*u)*smoothstep(1.4,1.,u)*smoothstep(R,.82*R,r),fade=mix(smoothstep(L,L*.45,s+(nn-.5)*L*.25),smoothstep(Le,.72*Le,s+(nn-.5)*L*.12),thin)*smoothstep(L,.86*L,s);
  // (Q319, B2.2) the core is turbulent, not a tube: eddies scrolling down at jet speed brighten and dim it and fray its edge
  float ne=texture(uN,vec3(p.x*3.,s-uT*re*90.,p.z*3.)/re*.06+.53).r;
  float core=smoothstep(Lp,0.,s+2.2*re*(u+.25*(ne-.5)))*smoothstep(1.05,.4,u+.3*(ne-.5))*(.65+.7*ne);
  // (B2.3) shock diamonds, stronger the further off design the nozzle runs (|ln pe/pa|), with a Mach disk, a bright flat
  // disc across the axis, at the first cell
  float od=clamp(abs(log(uS.x))*.8,.25,1.),k=floor(s/Lc+.5),f=s/Lc-k,dm=k>=1.&&k<6.?od*1.6*exp(-.45*(k-1.))*exp(-f*f*14.-u*u*4.):0.;
  if(k==1.)dm+=od*2.*exp(-f*f*90.)*smoothstep(.5,.1,u);
  // (burn is set before the loop)   // (Q644) what burns in the air needs air: gone faster than the pressure above ~20 km (the wide bulb's long path kept it orange to 45 km); (Q645) sooner still, nothing by 34 km: at 25 to 30 km it was an orange-brown dome with a dark rim
  float mantle=uK.z*burn*smoothstep(.35,.95,u)*smoothstep(1.35,1.,u)*smoothstep(0.,3.*re,s)*fade*(.4+1.2*nn);
  // (Q645, Caio: "when i start the engine in space, there is a flash bigger than the plume at maximum") the fuel-rich start
  // and tail-off burn in the air and not without it (it lit the whole vacuum bulb orange, cut straight at the proxy's end)
  float rich=uIg.w*thin*(.5+nn);vec3 co=mix(uCo,uMa*vec3(1.,.8,.6),min(rich,1.));
  float gf=min(1.,uIg.r+uIg.g+uIg.b);   // while the igniter flashes, its colour outshines the young flame
  // the gas cools as it expands (Q319, B2.2): its own glow falls with the plume's widening, (re/rb)^1.6, unless air mixes in
  // and burns (uS.w), so a vacuum plume glows only near the nozzle and the rest is seen by the sunlight it scatters
  float cool=mix(pow(min(1.,re/b),1.6),1.,max(uS.w,uSc.y));   // (Q642) uSc.y: a solid's particles stay hot
  // (Q644, Caio: "the plume looks very visible in space… the transition from atmosphere to space looks weird") the gas's own
  // glow got the flame's whole gain (PLK) at every height, so above 20 km the white column turned into a big orange-brown
  // bulb and stayed one in space. Its gain now falls with the air (full at 0.08 atm, about 18 km; PL_VG of it in vacuum)
  // and its colour pales as it does; a solid's keeps more (uSc.y)
  vec3 gv=mix(vec3(.8,.76,.7)*dot(uVa,vec3(.333)),uVa,thin)*mix(max(PLVG,uSc.y),1.,thin);
  // (Q640) the flame's body in air: the afterburning column, core-coloured near the bell and the mantle's colour by its end
  float body=burn*uK.z*prof*fade*smoothstep(0.,2.*re,s)*(.55+.9*nn);vec3 bc=mix(co,uMa,smoothstep(.1*L,.7*L,s));
  vec3 e=uI*PLK*uLm*(co*uK.x*core*d*.45+uDi*uK.y*uS.z*dm*.45*(1.-uIg.w)+uMa*(mantle+rich*prof*fade*.6)*sqrt(d)*.5+bc*body*.3+gv*prof*d*fade*(.6+.4*nn)*.18*cool)*(1.-.85*gf)
   +sunS*uSc.x*uI*prof*d*fade*(.55+.45*nn)
   +uIg.rgb*(core*2.+prof*(.6+nn)*mix(.25,1.,thin))*d*smoothstep(6.*re,0.,s);   // the igniter's flash (TEA-TEB green on kerolox)
  float soot=uK.w*burn*(smoothstep(.45*L,.9*L,s)*prof*fade*nn*2.+smoothstep(.6,.95,u)*smoothstep(1.25,1.,u)*smoothstep(4.5*re,1.5*re,s)*2.2)+(uK.w+uPf)*rich*prof*smoothstep(1.5*re,5.*re,s)*smoothstep(14.*re,6.*re,s)*1.5;   // start/stop soot stays near the nozzle; (Q319, B2.4) the dark curtain round a kerolox flame's root, the F-1's turbine exhaust
  C+=Tr*e*st;Tr*=exp(-(uSo*soot+uOp*uI*(core*d*.4+mantle*.25+body*.12))*st);if(max(Tr.r,max(Tr.g,Tr.b))<.02)break;}
 float a=1.-dot(Tr,vec3(.333));
 o=vec4(C*FXK,a);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;   // (Q314) radiance as it is: the core outshines the day and blooms
// Tellus bedrock. A periodic 64³ height field, with the downhill vector in RGB and the
// height in A. Mips average the vector before lighting. Every scale samples the same volume.
// ==== ROCK FIELD BEGIN
const ROCK_N=64;
function rockField(){
  const n=ROCK_N,N=n*n*n,R=rng(405),noise=Float32Array.from({length:N},()=>R()-.5);
  const idx=(x,y,z)=>((z&(n-1))*n+(y&(n-1)))*n+(x&(n-1));
  function field(x,y,z,k){
    const i=Math.floor(x),j=Math.floor(y),l=Math.floor(z),mask=k-1;
    const x0=i&mask,x1=(i+1)&mask,y0=(j&mask)*n,y1=((j+1)&mask)*n,z0=(l&mask)*n*n,z1=((l+1)&mask)*n*n;
    const a=x-i,b=y-j,c=z-l;
    return ((noise[z0+y0+x0]*(1-a)+noise[z0+y0+x1]*a)*(1-b)+(noise[z0+y1+x0]*(1-a)+noise[z0+y1+x1]*a)*b)*(1-c)
          +((noise[z1+y0+x0]*(1-a)+noise[z1+y0+x1]*a)*(1-b)+(noise[z1+y1+x0]*(1-a)+noise[z1+y1+x1]*a)*b)*c;
  }
  const h=new Float32Array(N),out=new Uint8ClampedArray(4*N);
  for(let z=0,p=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,p++){
    const a=field(x/16,y/16,z/16,4),b=field(x/8+3+a,y/8-a,z/8+5,8);
    const c=field(x/4+b,y/4+3,z/4-a,16),d=field(x/2,y/2+b,z/2+7,32);
    // Broad planes cut by narrow joints and finer broken edges.
    const seam=Math.max(0,1-14*Math.abs(b+.22*c));
    h[p]=.56+.79*a+.42*b+.3*c+.18*d+.105*noise[p]-.22*seam;
  }
  for(let z=0,p=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,p++){
    out[4*p]=127.5+460*(h[idx(x-1,y,z)]-h[idx(x+1,y,z)]);
    out[4*p+1]=127.5+460*(h[idx(x,y-1,z)]-h[idx(x,y+1,z)]);
    out[4*p+2]=127.5+460*(h[idx(x,y,z-1)]-h[idx(x,y,z+1)]);
    out[4*p+3]=255*h[p];
  }
  return new Uint8Array(out.buffer);
}
// ==== ROCK FIELD END
const ROCK_TEX=(()=>{
  const t=gl.createTexture(),n=ROCK_N;
  gl.bindTexture(gl.TEXTURE_3D,t);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,rockField());
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_3D);gl.bindTexture(gl.TEXTURE_3D,null);
  return t;
})();
// 32³ tiling value noise for the plume's turbulence: one trilinear fetch per octave instead of eight hashes
const PNOISE=(()=>{const n=32,d=new Uint8Array(n*n*n);let x=12345;for(let i=0;i<d.length;i++){x=(x*1103515245+12345)>>>0;d[i]=x>>>24}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,n,n,n,0,gl.RED,gl.UNSIGNED_BYTE,d);
  for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,w,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_3D,null);return t})();
// smoke: camera-facing puffs, soft round falloff, lit like the meshes and tone-mapped the same way
const SMOKE_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec4 aQ;layout(location=2) in float aS;uniform mat4 uVP;uniform float uFc;uniform vec4 uPl,uPl2;uniform vec3 uPlC,uPlC2;out vec4 vQ;out float vW,vS;out vec3 vPl;
void main(){vec3 L=uPl.xyz-aP,L2=uPl2.xyz-aP;vPl=uPlC*.18/(dot(L,L)+4.*uPl.w*uPl.w)+uPlC2*.18/(dot(L2,L2)+4.*uPl2.w*uPl2.w);gl_Position=uVP*vec4(aP,1.);vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;vQ=aQ;vS=aS;}`;
const SMOKE_FS=`#version 300 es
precision highp float;in vec4 vQ;in float vW,vS;in vec3 vPl;out vec4 o;uniform vec3 uLight,uAmb,uSq;uniform float uFc;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 q=vec3(vQ.xy*2.2,vS);float n=nz(q)*.65+nz(q*2.3)*.35,r=length(vQ.xy)+.42*(n-.5);if(r>1.)discard;   // lumpy edge per puff
 float a=vQ.z*smoothstep(1.,.2,r)*(.75+.5*n);
 // each puff shaded as a lumpy sphere: sun side bright, the far side in its own shadow (uSq = sun in the quad's frame)
 vec3 sn=normalize(vec3(vQ.xy,sqrt(max(0.,1.-r*r))+.3)+.35*vec3(n-.5,nz(q*1.7+5.)-.5,0.));float ls=.18+.82*smoothstep(-.3,.8,dot(sn,uSq));
 vec3 c=vec3(.84,.83,.81)*(.8+.35*n)*(uLight*ls*1.25+uAmb*.55*(.6+.4*sn.y))+vec3(1.,.5,.15)*vQ.w*.8+vPl*(.7+.5*n);
 o=vec4(c,a);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// terrain depth pre-pass: the sky shader's functions with a main that only marches and writes the hit distance (Q91: the
// nearer of Tellus's ground and Selene's)
const PDEPTH=gl.getExtension('EXT_color_buffer_float')?mkProg(QUAD_VS,SKY_FS.slice(0,SKY_FS.indexOf('void main(){'))+
  'void main(){vec3 d=normalize(uR*vNdc.x*uTan.x+uU*vNdc.y*uTan.y+uF);float hh,hs;o=vec4(min(march(d,hh,0.),marchS(d,hs,0.)),0.,0.,1.);}'):null;
const DEPTH_RT={tex:null,fb:null,w:0,h:0};
// (Q91, GROUND.md G3) Selene's ground at full resolution, marched once from the pre-pass's start into SELD_RT (x the hit
// distance, y the height there; unit 4), which the sky pass (what is in front, the depth) and the moon pass (the shading) read
const PSELD=PDEPTH?mkProg(QUAD_VS,SKY_FS.slice(0,SKY_FS.indexOf('void main(){'))+
  'void main(){vec3 d=normalize(uR*vNdc.x*uTan.x+uU*vNdc.y*uTan.y+uF);float hs,t=marchS(d,hs,coarseStartS());o=vec4(t,hs,0.,1.);}'):null;
const SELD_RT={tex:null,fb:null,w:0,h:0,on:false};
// (G3.5) the near-field cache's bake: one level at a time, texel (i, j) at (i + ½ − N/2, j + ½ − N/2) × uBs metres on the
// gnomonic grid round uBc (axes uBe, uBn, Selene's frame), as selCache reads it
const PCACHE=PDEPTH?mkProg(QUAD_VS,SKY_FS.slice(0,SKY_FS.indexOf('void main(){'))+`uniform vec3 uBc,uBe,uBn;uniform float uBs,uBnb;
void main(){vec2 x=(gl_FragCoord.xy-${SELC_N/2}.)*uBs;float h=selH(uBc+(uBe*x.x+uBn*x.y)/SR,uBnb);o=vec4(h,sFresh,0.,1.);}`):null;   // (G4) uBnb: a far level has only the bands its texels resolve
// (G4) the shadow clipmap's passes (SELZ): ZINIT, each texel's z from the level's heights (SELC); ZSTEP, the running max
// toward the sun: the texel uO texels ahead along its great circle (bilinear), and itself unless uFirst; never past the
// subsolar point (where the line toward the sun ends). After ZINIT, uO = 1 (first), 1, 2, 4 … N/2: from 1 to N texels ahead
const SELZ_PRE=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
out vec4 o;uniform highp sampler2DArray uH,uZ;uniform int uK;uniform vec3 uBc,uBe,uBn,uS,uA;uniform float uBs,uAl,uO,uFirst;
const float SR=float(${SELENE.R});const int N=${SELC_N};
float zRel(vec3 B){return(2.*dot(uA,B)+dot(B,B))/(length(uA+B)+uAl);}
`;
const PZINIT=PDEPTH?mkProg(QUAD_VS,SELZ_PRE+`void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec2 g=(gl_FragCoord.xy-float(N/2))*uBs;float h=texelFetch(uH,ivec3(ip,uK),0).x,q=dot(g,g)/(SR*SR),L=sqrt(1.+q);
 vec3 g3=uBe*g.x+uBn*g.y,up=(uBc+g3/SR)/L,dP=uBc*(SR*-q/(L*(1.+L)))+g3/L+up*h;   // the texel's ground from the centre's ground point, without subtracting large numbers
 o=vec4(zRel(cross(dP,uS)),0.,0.,1.);}`):null;
const PZSTEP=PDEPTH?mkProg(QUAD_VS,SELZ_PRE+`float zAt(vec2 q){vec2 c=q-.5,f=floor(c),t=c-f;ivec2 i=ivec2(f);if(i.x<0||i.y<0||i.x>=N-1||i.y>=N-1)return -1e30;
 return mix(mix(texelFetch(uZ,ivec3(i,uK),0).x,texelFetch(uZ,ivec3(i.x+1,i.y,uK),0).x,t.x),mix(texelFetch(uZ,ivec3(i.x,i.y+1,uK),0).x,texelFetch(uZ,ivec3(i.x+1,i.y+1,uK),0).x,t.x),t.y);}
void main(){vec2 q=gl_FragCoord.xy,g=(q-float(N/2))*uBs,ss=SR*vec2(dot(uS,uBe),dot(uS,uBn));float sc=dot(uS,uBc),me=uFirst>.5?-1e30:texelFetch(uZ,ivec3(ivec2(q),uK),0).x;
 vec2 dd=ss-g*sc;float L=length(dd);if(L<1e-3){o=vec4(me,0.,0.,1.);return;}   // the sun straight up
 bool ok=sc<=0.||uO*uBs<=length(ss/sc-g);   // the subsolar point (ss/sc on the grid) is where the line toward the sun ends
 o=vec4(max(me,ok?zAt(q+dd/L*uO):-1e30),0.,0.,1.);}`):null;
function seldTarget(w,h){const D=SELD_RT;if(D.w===w&&D.h===h)return D;if(!D.tex){D.tex=gl.createTexture();D.fb=gl.createFramebuffer()}
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG32F,w,h,0,gl.RG,gl.FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,D.tex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);D.w=w;D.h=h;return D}
// (Q313, BEAUTY B0.1) the cloud deck with depth at half resolution, after the depth pre-pass and before the sky: the sky's
// functions with a main that marches only the slab (its 72 steps × 3 density lookups were most of the sky's cost under
// clouds: views 80–81 spent 5.6–9.7 ms of 10.8–14.5 on it). Out: A = (light, transmittance), B = (mean depth, depth where
// it turns opaque, the ground hit it marched to). The sky upsamples it by depth and adds the air between
const SLAB_MAIN=`layout(location=1) out vec4 o2;
void main(){vec3 d=normalize(uR*vNdc.x*uTan.x+uU*vNdc.y*uTan.y+uF);
 float tH=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).x;vec3 C=vec3(0.);float T=1.,tm=0.,tO=0.;
 float r0=length(uPc),RB=uPR+2000.,RT=uPR+5500.;vec2 hb=sph(uPc,r0*r0-RB*RB,d),ht=sph(uPc,r0*r0-RT*RT,d);float tA=-1.,tB=-1.;
 if(r0<RB){tA=hb.y;tB=ht.y;}else if(r0<RT){tA=0.;tB=hb.x>0.?hb.x:ht.y;}else if(ht.x>0.){tA=ht.x;tB=hb.x>0.?hb.x:ht.y;}
 tB=min(min(tB,tH),uVD);
 if(tA>=0.&&tB>tA){const int N=72;float L=tB-tA,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 sT=sunTrans(d*(.5*(tA+tB))-uPc)*5.,amb=vec3(.42,.5,.62)*(.12+.88*clamp(dot(normalize(-uPc),uSun)*3.+.3,0.,1.));
  for(int i=0;i<N;i++){float x=(float(i)+j)/float(N),t=tA+L*x*x,ds=L*2.*x/float(N)+L/float(N*N);
   vec3 q=d*t-uPc;cdLod=smoothstep(230.,700.,ds);float dn=cloudDens(q)*(1.-smoothstep(.5*uVD,uVD,t));if(dn<.003)continue;
   float a=1.-exp(-dn*ds/180.),hf=(length(q)-uPR-2000.)/3500.,dl=cloudDens(q+uSun*250.)+cloudDens(q+uSun*800.),lt=max(exp(-dl*2.2),mix(.4,.28,uVv)*exp(-dl*.35));
   vec3 cs=vec3(.9)*(sT*(.08+.92*lt)*(.5+.5*smoothstep(0.,.8,hf))*.8+amb*(.35+.4*hf)*.6);
   if(uVv>0.)cs*=mix(1.,.82+.32*vn(uProt*normalize(q)*uPR/7000.+1.3),uVv);
   C+=T*a*cs;tm+=T*a*t;T*=1.-a;if(T<.5&&tO==0.)tO=t;if(T<.02)break;}}
 o=vec4(C,T);o2=vec4(T<.999?tm/(1.-T):0.,tO,tH,0.);}`;
const PSLAB=PDEPTH?mkProg(QUAD_VS,SKY_FS.slice(0,SKY_FS.indexOf('void main(){'))+SLAB_MAIN):null;
const SLAB_RT={a:null,b:null,fb:null,w:0,h:0};
function slabTarget(w,h){const T=SLAB_RT;if(T.w===w&&T.h===h)return T;if(!T.fb){T.a=gl.createTexture();T.b=gl.createTexture();T.fb=gl.createFramebuffer()}
  gl.activeTexture(gl.TEXTURE10);for(const[t,f,ty]of[[T.a,gl.RGBA16F,gl.HALF_FLOAT],[T.b,gl.RGBA32F,gl.FLOAT]]){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,f,w,h,0,gl.RGBA,ty,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,T.a,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,T.b,0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);T.w=w;T.h=h;return T}
function depthTarget(w,h){const D=DEPTH_RT;if(D.w===w&&D.h===h)return D;if(!D.tex){D.tex=gl.createTexture();D.fb=gl.createFramebuffer()}
  // on its own unit (5, where the sky reads it): binding it on the active unit replaced whatever texture the sky had just
  // been given there (unit 0: the city lights) for that one frame, so every resize lit the night side (PLAYTEST #7)
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,w,h,0,gl.RED,gl.FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,D.tex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);D.w=w;D.h=h;return D}
// re-entry plasma: a volume raymarched in a flow-aligned frame (y = upstream, origin ahead of the ship, s = −y downstream)
// inside the plume's proxy cylinder (uB = [R, L]). The hull is a capped cylinder (axis uA through uM0, radius uRb, half
// length uHl). Three parts, all scaled by the heat level uK (0 at ~15 kW/m², 1 at an orbital entry's ~160 kW/m² peak):
// the shock layer, a thin hot sheath on the faces that meet the flow (standoff uD); the wake, a cooling trail of
// streaks peeling off the hull's edges, uLw long; and a dim core in the wake.
// the hull's envelope radius at 32 stations from its bottom to its top (ship frame; radial parts count by their offset)
let PLASMA_FX=true;   // false hides the re-entry plasma (GPU A/B)
const PLASMA_SH=7,PLASMA_WK=.5;   // (Q318) the sheath's and the wake's brightness: the sheath outshines the day (was 3 and .35 before HDR)
const HULLPR=new Float32Array(32);
function hullProfile(s,all){const y0=s.cm[1]+s.yBot,dy=(s.yTop-s.yBot)/31;HULLPR.fill(0);
  for(const p of s.parts){if(!p.on&&!all)continue;const off=Math.hypot(p.pos[0],p.pos[2]),pr=p.d.prof;
    for(let i=0;i<32;i++){const y=y0+i*dy-p.y0;if(y<-1e-6||y>p.h+1e-6)continue;let r=pr[pr.length-1][0];
      for(let k=1;k<pr.length;k++)if(y<=pr[k][1]){const a=pr[k-1],b=pr[k],t=b[1]>a[1]?(y-a[1])/(b[1]-a[1]):1;r=a[0]+(b[0]-a[0])*t;break}
      HULLPR[i]=Math.max(HULLPR[i],off+r)}}
  return HULLPR}
// Keep the shoulder attached to the stack. Opposite the crossflow, expansion
// lasts further aft. Limit the bias at high incidence and fade broadside.
let AERO_FLOW_FX=true;
function vaporFlow(fl,q){
  const k=1.12*sstep(3500,19000,q)*sstep(.55,.92,Math.abs(fl[1]));
  return [-fl[0],-fl[2],k]
}
let VAPOR_FX=true;   // false hides the vapor cones (GPU A/B)
// hull shoulders for vapor cones, walking the profile downstream from the leading end (dir −1: from station 31 down):
// where the radius stops growing after a nose or flare, or steps down. Strength by how much it grew or dropped.
function hullShoulders(pr,dir){const out=[],n=pr.length,st=dir<0?n-1:0,en=dir<0?-1:n;let lo=pr[st];
  for(let i=st+dir;i!==en-dir&&i+dir!==en;i+=dir){const r=pr[i],nx=pr[i+dir];if(r<=1e-3){lo=nx;continue}lo=Math.min(lo,r);
    const grew=(r-lo)/r,drop=(r-nx)/r;
    if((grew>.15&&nx<=r+1e-3)||(drop>.1&&nx>1e-3)){out.push([i,r,Math.min(1,Math.max(grew,drop)*1.6)]);lo=nx}}
  return out.sort((a,b)=>b[2]-a[2]).slice(0,3)}
// draws the vapor collars of the ship S when it is transonic in humid air (camera-relative frame like the meshes).
// One volume per stack line (QUEUE Q64): the core with its surface parts, and each side booster on its own axis with
// its own profile, so a booster's nose makes its own collar (the envelope alone only knew the outermost radius).
const SHA=new Float32Array(12),VLPR=new Float32Array(32);
// the radius profile of some parts about the axis (ax, az), 32 stations over [lo, hi] (vessel coordinates)
// (Q647) hull: only what turns the flow like a body of revolution, for finding shoulders: no engines (a step down to the
// bell at the base made a collar round the flame, under the fins) and nothing off the axis (radial fins, pods)
function lineProfile(parts,lo,hi,ax,az,hull){const dy=(hi-lo)/31;VLPR.fill(0);
  for(const p of parts){const off=Math.hypot(p.pos[0]-ax,p.pos[2]-az),pr=typeof drawnProf==='function'?drawnProf(p.d):p.d.prof;if(!pr)continue;if(hull&&(p.d.kind==='engine'||off>.05))continue;
    for(let i=0;i<32;i++){const y=lo+i*dy-p.y0;if(y<-1e-6||y>p.h+1e-6)continue;let r=pr[pr.length-1][0];
      for(let k=1;k<pr.length;k++)if(y<=pr[k][1]){const a=pr[k-1],b=pr[k],t=b[1]>a[1]?(y-a[1])/(b[1]-a[1]):1;r=a[0]+(b[0]-a[0])*t;break}
      VLPR[i]=Math.max(VLPR[i],off+r)}}
  return VLPR}
// the ship's stack lines for the vapor: [{parts, lo, hi, ax, az}], core first. Side lines are the boosters' own stacks
// (inst.line > 0); the core keeps everything else that is on (its surface parts too), but not the radial decouplers.
function vaporLines(s){const L=new Map();
  for(const p of s.parts){if(!p.on)continue;const ln=p.inst?p.inst.line:0;if(p.inst&&p.inst.rdec)continue;const k=ln>0?ln:0;
    let e=L.get(k);if(!e){e={parts:[],lo:1e9,hi:-1e9,ax:k?p.pos[0]:0,az:k?p.pos[2]:0};L.set(k,e)}e.parts.push(p);e.lo=Math.min(e.lo,p.y0);e.hi=Math.max(e.hi,p.y0+p.h)}
  return[...L.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).filter(e=>e.hi>e.lo)}
let VAPOR_SIDE=true;   // false: the core's collars only (A/B for Q64)
// Cloud cover is a moisture proxy, not a measurement of relative humidity.
// A moister layer sustains condensation over a wider speed range. Dimensions
// are in shoulder radii, with the downstream end moving aft as Mach rises.
function vaporCone(M,h,cover){
  const wet=sstep(0,.85,cover),on=sstep(.91-.044*wet,.976-.028*wet,M),
    off=1-sstep(1.035+.04*wet,1.135+.082*wet,M),depth=on*off*(1-sstep(5000,13500,h));
  const length=1.65+1.62*sstep(.86,1.235,M);
  return {strength:depth*(.84+.42*wet),length,flare:(.79+.48*depth+.16*wet)*(1-.24*sstep(1.,1.23,M))}
}
function drawVapor(VP,camW){
  if(!VAPOR_FX||!S.alive||S.body!==TELLUS)return;
  const h=len(S.r)-TELLUS.R,M=S.mach;
  if(!(M>.86&&M<1.22&&h<13500))return;
  const cover=cloudAt(toPF(TELLUS,norm(S.r),simT),tNow()+CLOUD_DT),cone=vaporCone(M,h,cover);
  if(cone.strength<.01)return;
  const va=sub(S.v,surfVel(S.body,S.r)),vl=len(va);if(vl<1)return;const fl=qrot(qconj(S.q),mul(va,1/vl)),ds=fl[1]>0?1:-1;   // downstream is −y when flying nose first
  const p=shipWorld(),O=sub(p,camW),cl=qrot(qconj(S.q),mul(O,-1)),u=PVAPOR.u,E=lightEnv(camW);let first=true;
  const flow=AERO_FLOW_FX?vaporFlow(fl,S.qdyn||0):[0,0,1];if(flow[2]<.01)return;
  for(const ln of vaporLines(S)){if(!first&&!VAPOR_SIDE)break;first=false;
    const hl=(ln.hi-ln.lo)/2,dy=2*hl/31,sh=hullShoulders(lineProfile(ln.parts,ln.lo,ln.hi,ln.ax,ln.az,true),ds>0?-1:1).filter((x,i,a)=>x[2]>=.9*a[0][2]&&a.slice(0,i).every(y=>Math.abs(y[0]-x[0])>4));if(!sh.length)continue;const pr=lineProfile(ln.parts,ln.lo,ln.hi,ln.ax,ln.az);   // the whole profile for what hides the cloud   // (PLAYTEST #88) the strongest shoulder, and only others as strong and apart: weaker ones stacked into bands
    const rmax=Math.max(...pr),m=rmax*.5,R=rmax*3.05+.3,L=2*hl+2*m,top=ln.hi-S.cm[1]+m,ox=ln.ax-S.cm[0],oz=ln.az-S.cm[2],
      Mo=modelQ(S.q,O,[ox,top,oz]),clL=[cl[0]-ox,cl[1]-top,cl[2]-oz],
      inside=clL[1]<.01&&clL[1]>-L-.01&&Math.hypot(clL[0],clL[2])<R*1.01+.05;
    SHA.fill(0);sh.forEach(([i,r,k],j)=>SHA.set([-hl+i*dy,r,k,r*cone.length],j*4));
    gl.useProgram(PVAPOR.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uM,false,Mo);gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uT,simT%1000);
    gl.uniform3f(u.uB,R,L,0);gl.uniform3fv(u.uCam,clL);gl.uniform1f(u.uIn,inside?1:0);gl.uniform3f(u.uM0,0,-(m+hl),0);gl.uniform1f(u.uHl,hl);gl.uniform1fv(u['uPr[0]'],pr);
    gl.uniform4fv(u['uSh[0]'],SHA);gl.uniform1f(u.uV,cone.strength*flow[2]);gl.uniform1f(u.uFlare,cone.flare);gl.uniform1f(u.uDs,ds);
    gl.uniform2f(u.uFlow,flow[0],flow[1]);
    gl.uniform3fv(u.uSunL,qrot(qconj(S.q),SUN));gl.uniform3fv(u.uLight,E.sun.map(x=>x*.45));gl.uniform3fv(u.uAmb,E.sky.map((x,i)=>x+E.gnd[i]));
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(u.uN,7);gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(inside?gl.BACK:gl.FRONT);
    gl.bindVertexArray(PLUME.vao);gl.drawArrays(gl.TRIANGLES,0,PLUME.n);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND)}
  gl.useProgram(PMESH.p)}
const PLASMA_VS=`#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uB;uniform float uFc;out vec3 vL;out float vW;
void main(){vL=aP*vec3(uB.x*1.0086,uB.y,uB.x*1.0086);vec4 w=uM*vec4(vL,1.);gl_Position=uVP*w;vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;}`;
const PLASMA_FS=`#version 300 es
precision highp float;const float FXK=${FXK.toFixed(3)},PSH=${PLASMA_SH.toFixed(2)},PWK=${PLASMA_WK.toFixed(2)};precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uB,uCam,uA,uM0,uC;uniform float uFc,uT,uIn,uK,uRb,uHl,uD,uLw,uEf,uEp,uPr[32];uniform sampler3D uN;
// (Q318, BEAUTY B4.2) the shock layer's colours by heat level k, after Orion's and Dragon's entry footage: the stagnation
// point white-yellow (orange while k is low), the sheath's edge rose turning lavender as it heats, the wake magenta with
// the ablator's orange in it. plasmaLight's colour is core(k).
vec3 core(float k){return mix(vec3(1.,.45,.12),vec3(1.,.86,.62),smoothstep(.3,1.2,k));}
vec3 edge(float k){return mix(vec3(1.,.26,.34),vec3(.82,.46,1.),smoothstep(.4,1.2,k));}
void main(){float R=uB.x,L=uB.y;vec3 rd=normalize(vL-uCam),p0=uIn>.5?uCam:vL;float t1;
 {float a=dot(rd.xz,rd.xz),b=dot(p0.xz,rd.xz),c=dot(p0.xz,p0.xz)-R*R,ts=a>1e-9?(-b+sqrt(max(0.,b*b-a*c)))/a:1e9;
  float ty=rd.y<-1e-6?(-L-p0.y)/rd.y:rd.y>1e-6?-p0.y/rd.y:1e9;t1=max(0.,min(ts,ty));if(uIn>.5)t1=min(t1,length(vL-uCam));}
 // steps sized by the distance to the hull: fine through the thin shock layer, coarse down the wake (≤ 56 steps);
 // ahead of the hull and clear of the shock layer, a step jumps straight to it
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dmax=t1/16.,t=0.,h=0.;
 vec3 C=vec3(0.),cc=core(uK),ce=edge(uK),ca=vec3(1.,.42,.13),cw=ce;
 for(int i=0;i<56;i++){if(t>=t1)break;vec3 p=p0+rd*(t+h*j),q=p-uM0;
  // the hull's signed distance and the normal of its nearest face; the ray stops at the hull
  // (the slope correction to the radial distance only holds near the surface: far out it would pull distant points in)
  float ta=dot(q,uA);vec3 rv=q-uA*ta;float rr=length(rv),fi=clamp((ta+uHl)/(2.*uHl),0.,1.)*31.;int i0=min(int(fi),30);
  float r0=uPr[i0],r1=uPr[i0+1],sl=abs(ta)<uHl?clamp((r1-r0)*15.5/uHl,-2.5,2.5):0.,dr=rr-mix(r0,r1,fi-float(i0)),dS=dr*mix(1.,inversesqrt(1.+sl*sl),smoothstep(4.*uD,uD,dr)),dC=abs(ta)-uHl,sd=length(max(vec2(dS,dC),0.))+min(max(dS,dC),0.);
  if(sd<0.)break;
  vec3 qc=p-uC;float x=-qc.y-uEf;
  if(sd>5.*uD&&x<-2.*uEf){h=max(sd-4.5*uD,uD);t+=h;h=0.;continue;}
  h=clamp(sd*.35+uD*.2,uD*.25,dmax);h=min(h,t1-t);   // this sample stands for the stretch [t, t+h]
  vec3 n=dS>dC?normalize(rv/max(rr,1e-4)-uA*sl):uA*sign(ta);float w=n.y;   // facing the flow: n·upstream
  float nn=texture(uN,vec3(p.x,p.y*.35-uT*6.,p.z)/(uEp*.9)*.25).r;
  float sh=exp(-pow(sd/uD,1.4))*smoothstep(4.*uD,2.5*uD,sd)*smoothstep(-.1,.9,w)*(.75+.5*nn)*.8;
  // the wake: from the hull's downstream edge, distance x past it, radius ρ off the flow axis
  float rho=length(qc.xz),W=uEp*.8+.035*max(x,0.);
  float wk=0.;if(x>-2.*uEf&&rho<1.6*W){float xe=max(x,0.),dec=exp(-xe/uLw*3.)*smoothstep(-2.*uEf,0.,x);
   vec2 dr=qc.xz/max(rho,1e-4);float n2=texture(uN,vec3(dr*.7,xe/(uEp*5.)-uT*4.)).r,n3=texture(uN,vec3(dr*1.6,xe/(uEp*2.5)-uT*7.)+.37).r;
   float ring=exp(-pow((rho/W-.75)/.3,2.)),strk=smoothstep(.4,.8,n2*.6+n3*.4);
   wk=dec*(ring*(.2+1.3*strk)+.3*exp(-3.*rho*rho/(W*W))*(.6+.6*n3))*(.55+.9*texture(uN,vec3(dr*.4,xe/(uEp*3.)-uT*11.)+.71).r);cw=mix(ca,ce,smoothstep(0.,.3*uLw,xe+uEp*(n2-.5)));}   // the ablator's orange off the hull, rose to lavender downstream
  vec3 cs=mix(ce,cc,smoothstep(.15,.9,w)*exp(-max(sd,0.)/(1.5*uD)));   // white-yellow facing the flow at the hull, the edge colour off it
  C+=(cs*sh*PSH+cw*wk*PWK)*uK*h/max(uEp,.3);t+=h;}
 o=vec4(C*FXK,0.);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// transonic vapor cones: a lit cloud raymarched in the ship's frame (y = ship axis, origin above the top, the plume's proxy
// lathe). Flow speeds up round each hull shoulder (the end of a nose cone, a step down in diameter), the air expands and
// cools, and humid air condenses until the shock behind it recompresses it: a collar with a soft front at the shoulder
// and a sharp rear edge at the shock, which slides aft as Mach rises. uSh[k] = (axial position, radius, strength, length) of
// up to three shoulders; uV = visibility (Mach window × humid low air); uDs = +1 if downstream is −y.
const VAPOR_K=.75;   // (Q647) the vapor's optical depth per hull radius at full density
const VAPOR_FS=`#version 300 es
precision highp float;const float VAPK=${VAPOR_K.toFixed(2)};precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uB,uCam,uM0,uSunL,uLight,uAmb;uniform vec2 uFlow;uniform vec4 uSh[3];uniform float uFc,uT,uIn,uV,uFlare,uDs,uHl,uPr[32];uniform sampler3D uN;
void main(){float R=uB.x,L=uB.y;vec3 rd=normalize(vL-uCam),p0=uIn>.5?uCam:vL;float t1;
 {float a=dot(rd.xz,rd.xz),b=dot(p0.xz,rd.xz),c=dot(p0.xz,p0.xz)-R*R,ts=a>1e-9?(-b+sqrt(max(0.,b*b-a*c)))/a:1e9;
  float ty=rd.y<-1e-6?(-L-p0.y)/rd.y:rd.y>1e-6?-p0.y/rd.y:1e9;t1=max(0.,min(ts,ty));if(uIn>.5)t1=min(t1,length(vL-uCam));}
 const int N=40;float ds=t1/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float Tr=1.,ls=0.,acc=0.;
 for(int i=0;i<N;i++){vec3 p=p0+rd*(ds*(float(i)+j));float ta=p.y-uM0.y,rr=length(p.xz);
  float fi=clamp((ta+uHl)/(2.*uHl),0.,1.)*31.;int i0=min(int(fi),30);float rh=mix(uPr[i0],uPr[i0+1],fi-float(i0));
  if(abs(ta)<uHl&&rr<rh)break;   // the hull
  float dens=0.;
  float lee=clamp(dot(p.xz,uFlow.xy)*5.5/max(rr,.001),-.94,.94);
  // A flared expansion region attached to the shoulder, terminated by a
  // narrow recompression front. The whole volume stays in the ship frame.
  for(int k=0;k<3;k++){
   vec4 S=uSh[k];if(S.z<=0.)continue;
   float z=(S.x-ta)*uDs;
   float zn=z/(S.w*(1.+.27*lee));
   if(zn<=0.||zn>1.07)continue;
   float spread=uFlare*(1.+.23*lee);
   float outboard=(rr-S.y)/S.y;
   float gap=spread*zn-outboard;
   if(gap<-.18)continue;

   // Sample the expanding stream at its upstream radius. Small variations
   // persist along a streamline while fine detail travels aft with the air.
   vec2 root=p.xz/(S.y*(1.+spread*zn));
   float bands=texture(uN,vec3(root*.27,float(k)*.31+zn*.016)).r-.5;
   float fine=texture(uN,vec3(root*.57,zn*.072-uT*.155)).r-.5;
   float wisps=.65*bands+.35*fine;
   float front=smoothstep(.0,.22,zn);
   float side=smoothstep(-.105,.16,gap+.11*wisps);
   float shock=1.-.036*max(outboard,0.)+.032*bands+.012*fine;
   float rear=1.-smoothstep(shock-.045,shock+.018,zn);
   float rim=smoothstep(.12,.93,zn);
   float veil=.16+.22*rim+.34*exp(-6.*abs(gap-.12));
   float streaks=max(.12,1.+(1.+.7*rim)*wisps);
   float density=front*side*rear*veil*streaks*(1.+.34*lee);
   dens+=S.z*density*(1.-smoothstep(.93,1.,rr/R));
  }
  if(dens<=0.)continue;
  float sg=dens*uV*VAPK/max(uSh[0].y,.3),a=1.-exp(-sg*ds);   // (PLAYTEST #88) a thin mist (was ×3: near opaque white)
  vec3 nr=vec3(p.x,0.,p.z)/max(rr,1e-3);float l=.5+.5*max(dot(nr,uSunL),0.)+.6*pow(max(dot(rd,uSunL),0.),6.);
  ls+=Tr*a*l;acc+=Tr*a;Tr*=1.-a;if(Tr<.02)break;}
 if(acc<1e-4)discard;
 vec3 c=vec3(.86,.88,.92)*(uLight*(ls/acc)*.95+uAmb*.55);   // (PLAYTEST #88) less bright white than sunlit paint
 float al=1.-Tr;o=vec4(c*al,al);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// the plume meeting the ground: a volume in a ground frame (y up; on the pad, the pad's frame, x east, z south down the
// flame channel) inside a box uLo..uHi. Around the impact point uIP a hot splash spreads over the deck; on the pad most of
// the flow (uCh = 1) is driven down the channel between its walls (|x| < 3.4 m, from z ≈ 0), rising and cooling as it
// goes: white-hot near the impact, then the mantle's orange, then soot. uW = how much jet still reaches the ground.
const IMP_VS=`#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uLo,uHi;uniform float uFc;out vec3 vL;out float vW;
void main(){vL=mix(uLo,uHi,aP*.5+.5);vec4 w=uM*vec4(vL,1.);gl_Position=uVP*w;vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;}`;
const IMP_FS=`#version 300 es
precision highp float;const float FXK=${FXK.toFixed(3)};precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uLo,uHi,uCam,uCo,uMa,uVa,uSo;uniform vec4 uK,uIg,uIP[4];uniform float uFc,uT,uIn,uI,uOp,uW,uCh,uRe;uniform int uNH;uniform sampler3D uN;
void main(){vec3 rd=normalize(vL-uCam),iv=1./rd,ta=(uLo-uCam)*iv,tb=(uHi-uCam)*iv,tn3=min(ta,tb),tf3=max(ta,tb);
 float tN=max(max(tn3.x,tn3.y),max(tn3.z,0.)),tF=min(min(tf3.x,tf3.y),tf3.z);
 // (VBOX's faces wind outward: outside, its front faces are drawn; inside, its back faces. Either way the march runs
 // over the ray's whole stretch inside the box, from the entry, or the eye)
 vec3 p0=uCam+rd*tN;float t1=max(0.,tF-tN);
 const int N=28;float ds=t1/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),st=ds/max(uRe,.3);
 vec3 C=vec3(0.),Tr=vec3(1.);
 for(int i=0;i<N;i++){vec3 p=p0+rd*(ds*(float(i)+j));float h=p.y;if(h<0.)break;
  // the splash round each impact (uIP[k] = x, z, jet strength); q, rho: the nearest, for the swirl and the cooling.
  // (Q543) Windowed to zero inside its box (drawImpact: half-width 9 re), so no square edge, as the landing dust
  float a=p.z,re=uRe,sp=0.,rho=1e9;vec2 q=vec2(0.);
  for(int k=0;k<4;k++){if(k>=uNH)break;vec2 qk=p.xz-uIP[k].xy;float rk=length(qk);sp+=uIP[k].z*exp(-rk/(re*3.2))*smoothstep(re*9.,re*6.,rk)*exp(-h/(re*(.45+.2*rk/re)));if(rk<rho){rho=rk;q=qk;}}
  sp*=1.-.6*uCh;
  float cm=uCh*smoothstep(3.6,2.4,abs(p.x))*smoothstep(-1.,4.,a),thc=1.3+.1*max(a,0.),ch=cm*exp(-max(a,0.)/35.)*exp(-h/thc);
  if(sp+ch<.003)continue;
  vec2 dr=q/max(rho,1e-3);float n1=texture(uN,vec3(p.x,p.y*1.5,p.z-uT*14.*uCh)*.18-vec3(dr*uT*1.2*(1.-uCh),0.).xzy).r,n2=texture(uN,vec3(p.xz*.5,p.y*.8-uT*2.).xzy+.3).r;
  float d=(sp+uW*ch)*(.15+1.5*n1*n2),tau=mix(exp(-rho/(re*3.)),exp(-max(a,0.)/12.),ch/(sp+ch+1e-4));
  vec3 e=uI*(uCo*uK.x*.15*tau*tau*tau+uMa*2.2*tau*(1.+uIg.w)+uVa*.4*tau)*d*(1.-.85*min(1.,uIg.r+uIg.g+uIg.b))+uIg.rgb*1.5*tau*d;   // + the igniter's flash, fuel-rich start
  C+=Tr*e*st;Tr*=exp(-(uSo*uK.w*1.4*(1.-tau)+uOp*.3*tau+.08)*d*st);if(max(Tr.r,max(Tr.g,Tr.b))<.02)break;}
 float al=1.-dot(Tr,vec3(.333));o=vec4(C*FXK,al);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// the plume's light on the ground (the ground is the sky shader's): an additive disc just above it, like the floodlight
// pools. Local frame: x/z on the ground, the light uLh above the disc's centre.
const POOL_VS=`#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;uniform float uFc,uR;out vec2 vG;out float vW;
void main(){vG=aP.xz*uR;vec4 w=uM*vec4(vG.x,.06,vG.y,1.);gl_Position=uVP*w;vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;}`;
const POOL_FS=`#version 300 es
precision highp float;in vec2 vG;in float vW;out vec4 o;uniform vec3 uPlC;uniform float uLh,uR0,uFc,uR,uDk;
void main(){float d2=dot(vG,vG)+uLh*uLh,E=uLh*inversesqrt(d2)/(d2+uR0*uR0);vec3 c=uPlC*E*.3*uDk*smoothstep(uR,uR*.6,length(vG));
 o=vec4(c*1.6,1.);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// the coverage bake for the near cloud volume: cloudCovF over a gnomonic patch round the point under the camera, sliced
// out of SKY_FS so the noise and the coverage are the very same code
const COV_FS=(()=>{const a=SKY_FS.indexOf('float h3('),b=SKY_FS.indexOf('float hp('),c=SKY_FS.indexOf('float fbm('),e=SKY_FS.indexOf('\n',c),
    f=SKY_FS.indexOf('float cloudCovF('),g=SKY_FS.indexOf('float cloudCov(');
  if([a,b,c,e,f,g].some(x=>x<0))throw new Error('COV_FS: SKY_FS markers moved');
  return `#version 300 es
precision highp float;in vec2 vNdc;out vec4 o;uniform float uCT,uPR,uCvX;uniform vec3 uCv0,uCvE,uCvN;
${SKY_FS.slice(a,b)}${SKY_FS.slice(c,e+1)}${SKY_FS.slice(f,g)}
void main(){vec2 xy=vNdc*uCvX;vec3 u=normalize(uCv0+(xy.x*uCvE+xy.y*uCvN)/uPR);o=vec4(cloudCovF(u,0.),0.,0.,1.);}`})();
// landing dust on an airless body: a jet reaching the ground there throws a thin sheet of dust outward in radial streaks
// (no air to slow or loft it), with the ground swept clear right under the nozzle. A volume in the ground frame (the
// impingement's box, IMP_VS), lit by the sun like the surface. uIP: impact x, z, strength, clear radius; uRd: reach.
const DUST_FS=`#version 300 es
precision highp float;precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uLo,uHi,uCam,uSunL,uAlb;uniform vec4 uIP;uniform float uFc,uT,uIn,uRd,uLit;uniform sampler3D uN;
void main(){vec3 rd=normalize(vL-uCam),iv=1./rd,ta=(uLo-uCam)*iv,tb=(uHi-uCam)*iv,tn3=min(ta,tb),tf3=max(ta,tb);
 float tN=max(max(tn3.x,tn3.y),max(tn3.z,0.)),tF=min(min(tf3.x,tf3.y),tf3.z);
 // (VBOX's faces wind outward: outside, its front faces are drawn; inside, its back faces. Either way the march runs
 // over the ray's whole stretch inside the box, from the entry, or the eye)
 vec3 p0=uCam+rd*tN;float t1=max(0.,tF-tN);
 const int N=40;float ds=t1/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float T=1.,L=0.;
 for(int i=0;i<N;i++){vec3 p=p0+rd*(ds*(float(i)+j));if(p.y<0.)break;
  vec2 q=p.xz-uIP.xy;float rho=length(q);vec2 dr=q/max(rho,1e-3);
  // (Q543, PLAYTEST #149) the sheet fades to nothing inside the box: a radial window that reaches zero at 1.5 × the reach (the
  // box's inscribed circle is 1.6 uRd) and a cap on the thickness under its lid. Before, the exponential fall still held
  // ~1.6 % of the centre's density at the box's sides, and a grazing ray summed that over tens of metres: the box's
  // square footprint showed as a pale wall round the lander. (Box: drawDust, half-width 1.6 uRd, height 2 + .12 uRd.)
  float Hb=2.+.12*uRd,H=min(.45+.09*rho,.25*Hb),clr=smoothstep(uIP.w*.6,uIP.w*1.4,rho),fall=exp(-2.6*rho/uRd)*smoothstep(1.5*uRd,.75*uRd,rho)*smoothstep(Hb,.5*Hb,p.y);
  if(fall<1e-5)continue;
  float n1=texture(uN,vec3(dr*2.2,rho*.05-uT*2.2)).r,n2=texture(uN,vec3(dr*5.3+.3,rho*.12-uT*4.)).r,strk=smoothstep(.38,.78,n1*.6+n2*.4);
  float d=uIP.z*clr*fall*exp(-p.y/H)*(.1+2.2*strk);
  float a=1.-exp(-d*1.6*ds);L+=T*a;T*=1.-a;if(T<.03)break;}
 if(T>.997)discard;
 float ph=.55+.45*smoothstep(-.2,1.,dot(-rd,uSunL));   // dust scatters forward: brighter looking toward the sun
 vec3 c=uAlb*(uLit*ph+.02)*(L/max(1.-T,1e-4));
 float al=1.-T;o=vec4(c*al,al);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// explosions: a raymarched fireball that turns into a rising, lit smoke cloud (in air) or flashes and thins out (vacuum).
// Local frame: y up (radial), origin at the blast; the box proxy (BOOM_VS) follows the cloud. uA: age (s), uR: radius (m),
// uRise: the cloud's centre height (m), uAir: 1 in thick air → 0 in vacuum.
// Always rasterize the exit face. The eye can move inside the expanding proxy.
// Fragment depth comes from the first smoke on the ray, so clipping the box itself
// against the scene (or using log depth on vertices behind the eye) would cut a hole.
const BOOM_VS=`#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uLo,uHi;out vec3 vL;out float vW;
void main(){vL=mix(uLo,uHi,aP*.5+.5);gl_Position=uVP*uM*vec4(vL,1.);vW=gl_Position.w;gl_Position.z=0.;}`;
const BOOM_FS=`#version 300 es
precision highp float;precision highp sampler3D;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uLo,uHi,uCam,uSunL,uLight,uAmb;uniform float uFc,uA,uR,uRise,uAir,uSeed,uGround;uniform sampler3D uN;
vec3 heat(float k){return k>.66?mix(vec3(1.,.75,.35),vec3(1.,.95,.8),(k-.66)*3.):k>.33?mix(vec3(1.,.38,.08),vec3(1.,.75,.35),(k-.33)*3.):mix(vec3(.35,.05,.01),vec3(1.,.38,.08),k*3.);}
void main(){vec3 rd=normalize(vL-uCam),iv=1./rd,ta=(uLo-uCam)*iv,tb=(uHi-uCam)*iv,tn3=min(ta,tb),tf3=max(ta,tb);
 float tN=max(max(tn3.x,tn3.y),max(tn3.z,0.)),tF=min(min(tf3.x,tf3.y),tf3.z);
 float first=tF;
 vec3 p0=uCam+rd*tN;float t1=max(0.,tF-tN);
 const int N=40;float ds=t1/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),st=ds/uR;
 float F=exp(-uA/(.35+.5*uAir)),sm=uAir*(1.-exp(-uA/.6))*(1.-smoothstep(7.,14.,uA))+.35*(1.-uAir)*exp(-uA/.8);
 vec3 C=vec3(0.);float T=1.,L=0.,A=0.;
 for(int i=0;i<N;i++){vec3 p=p0+rd*(ds*(float(i)+j)),q=(p-vec3(0.,uRise,0.))/uR;q.y*=1.+.25*uAir*smoothstep(1.,5.,uA);   // the cloud flattens a little as it rises
  float r=length(q);if(r>1.5)continue;
  if(p.y < -uGround)continue;
  // Large lobes roll outward while fine folds climb. Advect with age, including across clock wraps.
  vec3 w=q+vec3(0.,-.16*uA,0.)+uSeed;
  float l=texture(uN,w*.108).r,m=texture(uN,w*.29+.4).r,n=texture(uN,w*.79+.7).r;
  float fold=.57*l+.29*m+.14*n;
  float e=r+.94*(fold-.5),dens=1.-smoothstep(.68,1.,e);if(dens<.01)continue;
  first=min(first,tN+ds*(float(i)+j));
  // Soot collects on the cool outer folds, with isolated hot pockets visible through gaps.
  float hot=clamp(1.25-1.05*r+1.65*(m-.5)+.85*(n-.5)-.42*uA,0.,1.);
  float hk=clamp(F*(.12+1.46*hot),0.,1.);
  vec3 flame=mix(vec3(1.,.068,.004),heat(hk),smoothstep(.56,1.,hk));
  vec3 em=flame*hk*hk*(7.+42.*exp(-uA*8.))*dens*mix(vec3(1.,.26,.07),vec3(1.),exp(-6.*uA));
  float sg=dens*(sm*(8.-5.*hot)+F*.76),a=1.-exp(-sg*st);
  float lt=.14+.86*smoothstep(-.45,.92,dot(normalize(q+vec3(1e-4)),uSunL)+1.2*(m-.5)-.55*(l-.5));
  C+=T*em*st;L+=T*a*lt;A+=T*a;T*=1.-a;if(T<.02)break;}
 vec3 sc=mix(vec3(.07,.065,.06),vec3(.3,.29,.28),smoothstep(1.,6.,uA));   // black soot first, greying as it cools and spreads
 vec3 smk=sc*(uLight*(L/max(A,1e-4))+uAmb*.2)*A;   // sunlit side brighter
 vec3 c=smk+C;
 float al=1.-T;if(al<.003&&max(c.r,max(c.g,c.b))<.003)discard;o=vec4(c,al);gl_FragDepth=log2(1.+vW*first/max(length(vL-uCam),1e-5))*uFc*.5;}`;
// Event geometry, all dimensions in metres. Draw a horizontal patch of foam, the perforated
// sheet at its leading edge, and ballistic drops. Dry impacts share the particle path.
const BURST_VS=`#version 300 es
precision highp float;
uniform mat4 uVP,uM;uniform vec3 uRight,uUp;
uniform vec4 uBed; // depth at impact, gradient along X and Z, first bed contact in seconds
uniform highp int uKind;uniform float uFc,uA,uK,uRad,uSeed,uG,uFloor;
out vec3 vP;out vec2 vUV;out float vW,vFade;
float rnd(float i){float x=fract((i+uSeed)*.1031);x*=x+33.33;x*=x+x;return fract(x);}
void main(){
 int j=gl_VertexID;float t=uA,k=uK,s=sqrt(k);
 vec2 d=vec2((j==1||j==3)?1.:-1.,j>=2?1.:-1.);
 vec3 p;vUV=d;vFade=1.;
 if(uKind==0){
  float reach=uRad+6.*s*log(1.+t)+2.;
  p=vec3(d.x*reach,uBed.x < 25. ? .018 : .075,d.y*reach);
 }else if(uKind==1){
  float a=float(j/2)*6.2831853/256.,h=float(j%2);
  float lobe=.5+.22*sin(7.*a+uSeed)+.16*sin(15.*a)+.12*sin(31.*a-uSeed);
  float r=uRad+t*s*(2.3+1.6*lobe)*(.77+.23*h)*(1.+.65*max(0.,k-1.));
  float shallow=smoothstep(0.,1.25,uBed.x);
  float y=t*(s*(3.3+3.7*lobe)*mix(.50,1.,shallow)-.5*uG*t);
  p=vec3(cos(a)*r,.045+max(0.,y)*h,sin(a)*r);
  vUV=vec2(lobe,h);vFade=smoothstep(0.,.48,y);
 }else{
  float id=float(gl_InstanceID),a=id*2.399963+uSeed;
  float b=rnd(id*7.),c=rnd(id*13.+21.),f=rnd(id*3.+51.);
  vec3 dir=vec3(cos(a),0.,sin(a)),up=vec3(0.,1.,0.);
  float w,streak=0.;vec3 vel=vec3(0.);
  if(uKind==2){
   // The smallest beads clear the crown. The rest fall through its lower edge.
   float vy=(2.5+6.5*b)*s*mix(.57,1.,smoothstep(0.,1.25,uBed.x)),vr=(1.5+5.*c)*s*(1.+.65*max(0.,k-1.));
   p=dir*(uRad*(.55+.6*f)+t*vr)+up*(.06+t*(vy-.5*uG*t));
   vel=dir*vr+up*(vy-uG*t);w=(.008+.025*f*f*f)*s;streak=.006;
   vFade=smoothstep(0.,.18,p.y)*(1.-smoothstep(1.5,2.15,t/s));
  }else if(uKind==3){
   float speed=(19.+39.*c)*s,vy=speed*(1.7*b-.72),vr=speed*sqrt(max(0.,1.-vy*vy/(speed*speed)));
   if(uFloor<2.*k)vy=abs(vy);
   float drag=exp(-t*.85);
   p=(dir*vr+up*vy)*((1.-drag)/.85)-up*(.5*uG*t*t);
   vel=(dir*vr+up*vy)*drag-up*uG*t;
   w=max((.025+.105*f*f)*s,.0016*length(uM[3].xyz));streak=.022+.031*c;
   vFade=smoothstep(0.,.2,p.y+uFloor)*(1.-smoothstep(.35+f,1.+1.45*f,t));
  }else{
   float phase=t*(.63+.49*b);
   w=k*(1.4+phase*2.6);
   p=dir*(k*(2.+(17.+8.*c)*(1.-exp(-phase*2.15))))+up*(.19*w-uFloor);
   vFade=(1.-smoothstep(.4,3.4,phase))*.66;
  }
  vec2 xy=vec2(dot(vel,uRight),dot(vel,uUp));
  vec2 axis=length(xy)>.001?normalize(xy):vec2(0.,1.);
  vec2 off=vec2(axis.y,-axis.x)*w*d.x+axis*(w+streak*length(xy))*d.y;
  p+=uRight*off.x+uUp*off.y;
 }
 vP=p;gl_Position=uVP*uM*vec4(p,1.);vW=gl_Position.w;
 gl_Position.z=(log2(max(1e-6,1.+vW))*uFc-1.)*vW;
}`;
const BURST_FS=`#version 300 es
precision highp float;precision highp sampler3D;
uniform vec4 uBed; // depth at impact, gradient along X and Z, first bed contact in seconds
uniform highp int uKind;uniform float uFc,uA,uK,uRad,uSeed,uFloor;
uniform vec3 uLight;uniform sampler3D uN;
in vec3 vP;in vec2 vUV;in float vW,vFade;out vec4 o;
float foam(vec3 p){return dot(vec3(texture(uN,p).r,texture(uN,2.7*p).r,texture(uN,7.2*p).r),vec3(.5,.3,.2));}
void main(){
 float t=uA,s=sqrt(uK),a=vFade;vec3 col=uLight;
 if(uKind==0){
  float r=length(vP.xz),wave=6.*s*log(1.+t),front=uRad+wave;
  float localDepth=uBed.x+dot(vP.xz,uBed.yz);
  if(localDepth<=0.)discard;
  front-=min(wave*.36,max(0.,uBed.x-localDepth)*2.4);
  if(r>front+1.5)discard;
  vec3 q=vec3(vP.xz/(1.+.24*wave),uSeed+.012*t);
  float n=foam(.15*q),d=r-front+1.3*(n-.5);
  float width=.24+.12*s+.045*wave;
  float crest=1.-smoothstep(0.,width,abs(d));
  float echo=1.-smoothstep(0.,width*.72,abs(d+wave*.29));
  float froth=(1.-smoothstep(.36,.95,r/front))*(1.-smoothstep(.7,4.,t));
  float lace=smoothstep(.31,.67,foam(q*.68)+.7*(n-.5));
  float white=(crest+.49*echo+.8*froth)*(.13+.89*lace);
  float trough=.42*(1.-smoothstep(0.,width,abs(d-width)));
  // Slow the shoreward crest, let it gather briefly along the waterline,
  // then drain. A real bottom strike stirs an ochre patch under the foam.
  float depth=localDepth,slope=length(uBed.yz);
  float wet=smoothstep(.001,.004+.42*slope,depth);
  float shallows=1.-smoothstep(.02,1.3,uBed.x);
  float wash=(1.-smoothstep(0.,.015+.58*slope,depth))*smoothstep(.01,.06,slope)
             *smoothstep(-.35,.12,-d)*(1.-smoothstep(.3,2.2,-d));
  float tau=t-uBed.w;
  float plume=smoothstep(0.,.28,tau)*(1.-smoothstep(1.1,4.8,tau))*shallows;
  vec2 drift=uBed.yz/max(.04,slope)*max(tau,0.)*.38;
  float mudR=uRad+1.7*sqrt(max(0.,tau))*s;
  float mud=plume*(1.-smoothstep(.24,1.12,length(vP.xz-drift)/mudR+.8*(n-.5)));
  float alpha=min(.95,(white+trough+wash*lace)*(1.-.38*shallows))*(1.-smoothstep(.65,5.,t))*smoothstep(0.,.09,t);
  vec3 frothCol=mix(vec3(.018,.08,.12),vec3(.57,.82,.98),(white+wash)/max(.001,white+wash+trough));
  float sediment=.75*mud*(1.-alpha);
  col*=(alpha*frothCol+sediment*vec3(.46,.31,.135))/max(.001,alpha+sediment);
  a=wet*(alpha+sediment);
 }else if(uKind==1){
  float h=vUV.y,n=foam(vec3(vP.xz*.24,uSeed+.065*h-.07*t));
  a*=smoothstep(0.,.015+.35*length(uBed.yz),uBed.x+dot(vP.xz,uBed.yz));
  a*=smoothstep(.13,.56,n-.29*h)*(1.-smoothstep(.72,1.,h))*.77;
  col*=mix(vec3(.035,.19,.32),vec3(.78,.95,1.),smoothstep(.36,.74,n+.14*h));
 }else{
  float r=length(vUV);if(r>1.)discard;
  if(uKind==2){a*=1.-smoothstep(.25,1.,r);col*=vec3(.78,.95,1.05);}
  if(uKind==3){a*=1.-smoothstep(.05,1.,r);col=vec3(20.,5.8,1.1)*(.13+.87*a);}
  if(uKind==4){
   float n=foam(vP/(uK*9.)+vec3(uSeed,-t*.064,0.));
   // Feather over a fraction of the expanding cloud, so the base never cuts a straight line.
   float base=(vP.y+uFloor)/(uK*(1.4+2.6*t));
   a*=smoothstep(.01,.39,base)*(1.-smoothstep(.08,.97,r+.67*(n-.5)));
   col=col*vec3(.64,.48,.33)*(.42+n)+vec3(3.,.82,.15)*exp(-4.*t);
  }
 }
 if(a<.003)discard;o=vec4(col*a,a);gl_FragDepth=log2(1.+vW)*uFc*.5;
}`;
const PBURST=mkProg(BURST_VS,BURST_FS);
// One draw per layer, independent of particle count. Translate in double precision before uploading.
function drawBursts(VP,camW,right,up,now){
  const u=PBURST.u,low=quality==='low';let active=false;
  function setup(e,t,k,rad,floor){
    const v=fromPF(e.b,e.pf,simT),p=add(bodyPos(e.b,simT),v),o=sub(p,camW);
    if(len(o)>2500*k)return false;
    if(!active){active=true;gl.useProgram(PBURST.p);gl.bindVertexArray(null);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(u.uN,7);gl.activeTexture(gl.TEXTURE0)}
    const Y=norm(v),X=norm(cross(Y,Math.abs(Y[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,Y),local=d=>[dot(d,X),dot(d,Y),dot(d,Z)],E=lightEnv(p);
    gl.uniformMatrix4fv(u.uM,false,mat4(X,Y,Z,o));gl.uniform3fv(u.uRight,local(right));gl.uniform3fv(u.uUp,local(up));
    gl.uniform3fv(u.uLight,E.sky.map((x,i)=>.006+.54*x+.22*E.sun[i]*Math.max(0,dot(Y,SUN))));
    gl.uniform1f(u.uA,t);gl.uniform1f(u.uK,k);gl.uniform1f(u.uRad,rad);gl.uniform1f(u.uSeed,e.seed);
    gl.uniform1f(u.uG,e.b.mu/dot(v,v));gl.uniform1f(u.uFloor,floor);return true}
  function layer(kind,count){gl.uniform1i(u.uKind,kind);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,kind===1?514:4,count)}
  for(let i=splashes.length-1;i>=0;i--){
    const e=splashes[i],t=(now-e.t0)/1000;
    if(t>=5){splashes.splice(i,1);continue}
    if(t<0||!setup(e,t,e.k,e.radius,0))continue;
    gl.uniform4f(u.uBed,...e.bed,e.bottom??99);
    layer(0,1);
    if(t<1.6*Math.sqrt(e.k))layer(1,1);
    if(t<2.15*Math.sqrt(e.k))layer(2,Math.floor((low?240:860)*e.k))}
  for(const e of booms){
    const t=(now-e.t0)/1000;
    if(t<0||t>5.5||!setup(e,t,e.size,0,e.ground))continue;
    if(!e.water&&e.air>.05&&e.ground<2*e.size)layer(4,low?20:38);
    if(t<2.45)layer(3,Math.floor((low?44:94)*Math.sqrt(e.size)))}
  if(active){gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(PMESH.p)}}
// ---- bloom and the composite (aerofx; HDR since Q314, BEAUTY B0.2–0.4): the frame is drawn in linear light into a
// multisampled RGBA16F target, resolved, and shrunk through ½, ¼, ⅛ and 1/16 resolution (a tent each step, so the chain
// blurs). No threshold: a small share of every pixel's light spreads (uK), so only what is far brighter than sunlit
// paint (the sun, plume cores, fireballs, lamps at night) shows a glow. The first step weights its taps by 1/(1 + exposed
// luminance) (Karis), so a lone bright pixel doesn't flicker. The 1/16 level also gives the exposure (expoTick).
// (Q385) Alpha carries the brightest spot down the chain (a max, not a blur): the first step takes the luminance of the
// full-resolution texels under it (uMx 0; 2 a 4×4 grid of the Low pass's 16×16 block), each later one the max of the
// 2×2 alphas (uMx 1). So the 1/16 level knows a sunlit cloud is 4.6 even when it is a few pixels in a dark sea.
const BLOOM_FS=`#version 300 es
precision highp float;in vec2 vNdc;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uTh;uniform int uMx;
vec3 fin(vec3 c){bvec3 b=equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u));return vec3(b.x?0.:c.x,b.y?0.:c.y,b.z?0.:c.z);}   // NaN and ∞ to 0 by their bits (D3D compiles isnan away)
void main(){vec2 uv=vNdc*.5+.5;vec3 c=vec3(0.);float ws=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 t=fin(texture(uT,uv+vec2(i,j)*uPx*2.).rgb);float w=(i==0?2.:1.)*(j==0?2.:1.);
  if(uTh>0.)w/=1.+dot(t,vec3(.2126,.7152,.0722))*uTh;c+=t*w;ws+=w;}   // a 3×3 tent: no blocks
 float m=0.;ivec2 q=ivec2(gl_FragCoord.xy),sz=textureSize(uT,0)-1;
 if(uMx==1){for(int i=0;i<2;i++)for(int j=0;j<2;j++)m=max(m,texelFetch(uT,min(q*2+ivec2(i,j),sz),0).a);}
 else{int n=uMx==0?2:4,st=uMx==0?1:4;for(int i=0;i<n;i++)for(int j=0;j<n;j++)m=max(m,dot(fin(texelFetch(uT,min(q*n*st+ivec2(i,j)*st,sz),0).rgb),vec3(.2126,.7152,.0722)));}
 o=vec4(c/ws,min(m,6e4));}`;
// the composite: bloom added in linear light, the exposure (uE, one number for the frame: expoTick), a vignette, AgX
// (Sobotka's curve, the Blender 4 default; Wrensch's fit: fire keeps its colour into white instead of ACES's flat
// orange), then the grade (a 32³ LUT on the display values: GRADE_LUT) and grain, which also dithers the 8-bit output
const COMP_FS=`#version 300 es
precision highp float;precision highp sampler3D;in vec2 vNdc;out vec4 o;uniform sampler2D uS,uB1,uB2,uB3,uB4;uniform sampler3D uLut;uniform vec2 uP4,uAs;uniform float uK,uE,uT,uVg,uGr,uHt;uniform vec4 uHa[4],uHb[4];uniform int uHn;
vec3 fin(vec3 c){bvec3 b=equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u));return vec3(b.x?0.:c.x,b.y?0.:c.y,b.z?0.:c.z);}   // NaN and ∞ to 0 by their bits (D3D compiles isnan away)
vec3 tent(sampler2D t,vec2 uv,vec2 px){vec3 c=texture(t,uv).rgb*4.;c+=texture(t,uv+vec2(px.x,0.)).rgb*2.+texture(t,uv-vec2(px.x,0.)).rgb*2.+texture(t,uv+vec2(0.,px.y)).rgb*2.+texture(t,uv-vec2(0.,px.y)).rgb*2.;
 c+=texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv+vec2(-px.x,px.y)).rgb;return c/16.;}
vec3 agx(vec3 c){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 vec3 x=clamp((log2(max(I*c,vec3(1e-10)))+12.47393)/16.5,0.,1.),x2=x*x,x4=x2*x2;
 x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;return clamp(O*x,0.,1.);}
void main(){vec2 uv=vNdc*.5+.5;
 // (Q319, BEAUTY B2.6) heat haze, High only: behind each nozzle firing in air (uHa: the segment's ends, aspect-corrected
 // NDC; uHb: half-widths at each end, strength) the scene is looked up a little off, in ripples that scroll down the jet
 if(uHn>0){float as=uAs.x/uAs.y;vec2 P=vNdc*vec2(as,1.),off=vec2(0.);
  for(int i=0;i<4;i++){if(i>=uHn)break;vec4 A=uHa[i],B=uHb[i];vec2 ab=A.zw-A.xy;float L2=max(dot(ab,ab),1e-8),t=clamp(dot(P-A.xy,ab)/L2,0.,1.);
   vec2 cp=A.xy+ab*t;float d=length(P-cp),w=mix(B.x,B.y,t);if(d>=w)continue;
   vec2 ax=ab*inversesqrt(L2),pp=vec2(-ax.y,ax.x);float s=t*sqrt(L2)/max(w,1e-4),u=dot(P-cp,pp)/w,m=B.z*(1.-d/w)*(1.-d/w)*smoothstep(0.,.08,t)*(1.-smoothstep(.7,1.,t));
   off+=m*w*.05*(pp*sin(s*7.-uHt*23.+u*5.)+ax*.5*sin(s*11.+u*9.-uHt*31.));}
  uv+=off*vec2(1./as,1.)*.5;}
 vec3 c=fin(texture(uS,uv).rgb);   // a stray NaN pixel (a degenerate normal) stays one black pixel
 if(uK>0.)c+=uK*(texture(uB1,uv).rgb*.3+tent(uB2,uv,uP4*.25)*.3+tent(uB3,uv,uP4*.5)*.25+tent(uB4,uv,uP4)*.15);   // each level tent-filtered at its own texel size (uP4 is the 1/16 level's)
 vec2 q=vNdc*uAs;c*=uE*(1.-uVg*pow(dot(q,q),1.25));   // the lens falls off toward the corners (uAs: aspect, the corner at 1)
 vec3 d=texture(uLut,agx(c)*(31./32.)+.5/32.).rgb;
 vec2 g=gl_FragCoord.xy+uT;float n=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(g,vec2(39.3468,11.135)))*24634.6345)-1.;   // triangular noise
 float Y=dot(d,vec3(.2126,.7152,.0722));d+=n*uGr*(.35+2.6*Y*(1.-Y));   // film grain: most in the mid-tones
 o=vec4(d,1.);}`;
// fin-tip vapor (aerofx): ribbons of condensed vortex core trailing from loaded fin tips. Vertices: camera-relative
// position, the side across the ribbon (−1..1), opacity, phase at emission and age. Lit like smoke.
// (Q634) the RCS jet's numbers. T: seconds a pulse stays on screen after its last tick (one 20 ms pulse must be seen);
// L: metres at 150 N (it goes with √thrust); r0: the bell's exit radius; tan: the width gained per metre (cold gas into
// vacuum spreads wide); k: the core's optical depth; op: the most a jet may cover of what is behind it; drift: m/s the
// tail is drawn leaving the bell after the cutoff (the real gas is gone in 2 ms; this is for the eye); off: the bell's
// exit from the nozzle point (the quad's bells, partsMesh 'rcs'); dark: the light it keeps in full shadow (the craft's own lamps)
const RCS_JET={T:.1,L:1.3,r0:.02,tan:.15,k:1.2,op:.35,drift:9,off:.075,dark:.04};
// one nozzle's jet, `age` seconds after its last pulse: its length, its fade and the gap behind the departing gas; null when gone
function rcsJet(F,age){if(!(age>=0)||age>=RCS_JET.T)return null;const k=1-age/RCS_JET.T;return{L:RCS_JET.L*clamp(Math.sqrt(F/150),.6,2.5),a:k*k,gone:RCS_JET.drift*age}}
// its colour: the gas scatters the sun (E = lightEnv, lt = lit(p): 0 in a body's shadow) and the sky's and ground's fill
function rcsJetCol(E,lt){return E.sun.map((x,i)=>.95*(x*.4*lt+(E.sky[i]+E.gnd[i])*.6)+RCS_JET.dark)}
const VTR_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec4 aS;uniform mat4 uVP;uniform float uFc;out vec4 vS;out float vW;
void main(){gl_Position=uVP*vec4(aP,1.);vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;vS=aS;}`;
const VTR_FS=`#version 300 es
precision highp float;in vec4 vS;in float vW;out vec4 o;uniform vec3 uLight,uAmb;uniform float uFc,uFlow;
void main(){float e=1.-vS.x*vS.x,a=vS.y*e*e;
 if(uFlow>.5){
  // A close flight camera only sees the first few hundredths of a
  // second. Let the core loosen there, with the fine wisps moving aft.
  float z=vS.z,t=vS.w,roll=z*.72-t*129.,spread=smoothstep(.002,.046,t);
  float rip=.64*sin(roll+sin(z*.37))+.36*sin(2.3*roll+.7*sin(z*.51));
  float x=vS.x-.24*rip*spread;
  float core=exp(-22.*x*x),veil=exp(-4.5*x*x);
  float line=exp(-42.*pow(abs(x-.4*sin(roll)),2.));
  float breakup=mix(1.,.35+.65*smoothstep(-.9,.55,rip),spread);
  a=vS.y*(.54*core+.4*veil+.2*line)*breakup*exp(-12.*t)*(1.-smoothstep(.7,1.,abs(vS.x)));
 }
 if(a<.004)discard;vec3 c=vec3(.95,.96,.98)*(uLight*1.1+uAmb*.6);
 o=vec4(c*a,a);gl_FragDepth=log2(1.+vW)*uFc*.5;}`;
// ---- (Q634) an RCS jet: cold gas leaving a nozzle into vacuum. No flame: the gas (and what condenses in it) only
// scatters the light that falls on it, so it is white in the sun and next to nothing in shadow. Drawn in a box along the
// exhaust axis (IMP_VS; local +Y is downstream, the origin the bell's exit). The density is a Gaussian across the axis
// whose width grows with distance (R0 + y·TN) and whose core thins as 1/width², as a free jet's does; the fragment sums
// it along the eye's ray over the stretch within 3 widths of the axis (12 taps: the core near the bell is 2 cm wide,
// so the box's whole depth would miss it). uJ: length, fade, how far the gas has left the bell since the cutoff, the
// opacity's cap. The depth is the ray's nearest point to the axis, so the hull hides a jet on its far side.
const JET_FS=`#version 300 es
precision highp float;in vec3 vL;in float vW;out vec4 o;
uniform vec3 uLo,uHi,uCam,uCol,uSunL;uniform vec4 uJ;uniform float uFc;
const float R0=${RCS_JET.r0.toFixed(3)},TN=${RCS_JET.tan.toFixed(3)},KD=${RCS_JET.k.toFixed(3)};
float dens(vec3 p){if(p.y<=0.||p.y>=uJ.x)return 0.;float s=R0+p.y*TN,e=1.-p.y/uJ.x;
 return R0*R0/(s*s)*exp(-dot(p.xz,p.xz)/(s*s))*e*e*e*smoothstep(.6*uJ.z,uJ.z+1e-4,p.y);}
void main(){vec3 rd=normalize(vL-uCam),iv=1./rd,ta=(uLo-uCam)*iv,tb=(uHi-uCam)*iv,tn3=min(ta,tb),tf3=max(ta,tb);
 float tN=max(max(tn3.x,tn3.y),max(tn3.z,0.)),tF=min(min(tf3.x,tf3.y),tf3.z);
 float sn2=max(dot(rd.xz,rd.xz),1e-6),ts=-dot(uCam.xz,rd.xz)/sn2,s=R0+max(uCam.y+ts*rd.y,0.)*TN,dn=sqrt(sn2)-3.*TN*abs(rd.y);
 float hw=dn>.02?3.*s/dn:1e3,a=max(tN,ts-hw),b=min(tF,ts+hw);if(b<=a)discard;
 vec2 dx=uCam.xz+ts*rd.xz;float sm=3.*(s+TN*abs(rd.y)*min(hw,tF-tN));if(dn>.02&&dot(dx,dx)>sm*sm)discard;   // the ray passes clear of the cone: most of the box
 const int N=12;float ds=(b-a)/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),c=0.;
 for(int i=0;i<N;i++)c+=dens(uCam+rd*(a+(float(i)+j)*ds));
 float al=uJ.w*uJ.y*(1.-exp(-KD*c*ds/R0))-.003;if(al<=0.)discard;   // (less the little the screen's gamma would lift into a halo with an edge)
 float ph=1.+.5*pow(max(dot(rd,uSunL),0.),6.);   // a little brighter looking up-sun through it (droplets scatter forward)
 o=vec4(uCol*ph*al,al);gl_FragDepth=log2(1.+vW*clamp(ts,a,b)/length(vL-uCam))*uFc*.5;}`;
const PJET=mkProg(IMP_VS,JET_FS);
const PSKY=mkProg(QUAD_VS,SKY_FS),PMESH=mkProg(MESH_VS,MESH_FS),PLINE=mkProg(LINE_VS,LINE_FS),PPLUME=mkProg(PLUME_VS,PLUME_FS),PSMOKE=mkProg(SMOKE_VS,SMOKE_FS);const PPLASMA=mkProg(PLASMA_VS,PLASMA_FS);const PIMP=mkProg(IMP_VS,IMP_FS);const PVTR=mkProg(VTR_VS,VTR_FS);const PBLM=mkProg(QUAD_VS,BLOOM_FS),PCOMP=mkProg(QUAD_VS,COMP_FS);const PBOOM=mkProg(BOOM_VS,BOOM_FS);const PDUST=mkProg(IMP_VS,DUST_FS);const PCOV=mkProg(QUAD_VS,COV_FS);const PPOOL=mkProg(POOL_VS,POOL_FS);const PVAPOR=mkProg(PLASMA_VS,VAPOR_FS);
// ---- (Q316, BEAUTY B1.3) the ship's own shadows, High only (SHIP_SHADOW; Low: off). One depth map from the light,
// fitted to the ship: boosters shade the core, fins the skirt, a wide stage the narrow one under it. The ship (and what
// is docked to it) is drawn once more with MESH_VS's moving parts (PSSM: the same vertex shader without the log depth,
// no colour), then MESH_FS compares against it on unit 16 (uShT, uShM, uShB). The unit always holds the map (1 px
// until the first use), so a draw with the lookup off never meets an empty unit.
// shadowFit: the light's box round a list of [model matrix, bounds] (bounds = [min x,y,z, max x,y,z] in the model's
// frame): z toward the light L, x along the first model's long axis as the light sees it, so a tall thin rocket fills
// the square map (its texels are finer across the stack, where one part shades another, than along it). Returns the
// camera-relative world → clip matrix m, the half-sizes hx, hy and the depth dz (all m).
let SHIP_SHADOW=true;const SSM_N=2048;
function shadowFit(list,L){const M0=list[0][0],Y=norm([M0[4],M0[5],M0[6]]);let X=sub(Y,mul(L,dot(Y,L)));if(len(X)<.05){const X0=norm([M0[0],M0[1],M0[2]]);X=sub(X0,mul(L,dot(X0,L)))}
  X=norm(X);const V=cross(L,X),lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
  for(const[M,bb]of list)for(let i=0;i<8;i++){const c=[bb[i&1?3:0],bb[i&2?4:1],bb[i&4?5:2]],w=[M[0]*c[0]+M[4]*c[1]+M[8]*c[2]+M[12],M[1]*c[0]+M[5]*c[1]+M[9]*c[2]+M[13],M[2]*c[0]+M[6]*c[1]+M[10]*c[2]+M[14]],q=[dot(w,X),dot(w,V),dot(w,L)];
    for(let k=0;k<3;k++){if(q[k]<lo[k])lo[k]=q[k];if(q[k]>hi[k])hi[k]=q[k]}}
  const pad=k=>(hi[k]-lo[k])*.03+.25,cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2,hx=(hi[0]-lo[0])/2+pad(0),hy=(hi[1]-lo[1])/2+pad(1),zn=hi[2]+pad(2),dz=zn-lo[2]+pad(2);   // the margin: a swung bell, a turned fin
  return{m:[X[0]/hx,V[0]/hy,-2*L[0]/dz,0, X[1]/hx,V[1]/hy,-2*L[1]/dz,0, X[2]/hx,V[2]/hy,-2*L[2]/dz,0, -cx/hx,-cy/hy,2*zn/dz-1,1],hx,hy,dz}}
const SSM_VS=MESH_VS.replace('gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;',''),SSM={tex:null,fb:null,n:0};
const PSSM=SSM_VS!==MESH_VS?mkProg(SSM_VS,'#version 300 es\nprecision highp float;void main(){}'):null;
function ssmTarget(n){const D=SSM;if(D.n===n)return D;if(!D.tex){D.tex=gl.createTexture();D.fb=gl.createFramebuffer()}
  gl.activeTexture(gl.TEXTURE16);gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,n,n,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,D.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);D.n=n;return D}
ssmTarget(1);
// the pass: list = [[mesh, model matrix, parts], ...], the ship first; L the light's direction (the sun; the lamp on the
// desk). Leaves the map's framebuffer and PSSM bound: the caller goes back to the scene. Returns MESH_FS's uShM and uShB
function shipShadow(list,L,k=1){const T=ssmTarget(SSM_N),F=shadowFit(list.map(x=>[x[1],x[0].bb]),L),tx=2*Math.max(F.hx,F.hy)/T.n,off=1.5*tx;
  gl.useProgram(PSSM.p);gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb);gl.viewport(0,0,T.n,T.n);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);
  gl.uniformMatrix4fv(PSSM.u.uVP,false,F.m);
  for(const[mesh,M,parts]of list){setMoves(PSSM.u,parts);gl.uniformMatrix4fv(PSSM.u.uM,false,M);gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.n)}
  gl.disable(gl.POLYGON_OFFSET_FILL);return{m:F.m,b:[k,off,.5*off/F.dz,.5/T.n],fit:F}}
// ---- the moons (Nyx, and since Q322 slice 2 Selene): one full-screen ray-cast each, after the sky pass. The fragment
// shader is SKY_FS's helpers (sph, trL, scatter, crat, fbm, detail) plus its own main. Selene (uSel 1) is added on top of
// the sky pass, which drew the air in front of it and left in alpha what the clouds let through (blend DST_ALPHA, ONE);
// Nyx (uSel 0) is drawn opaque with its own air, depth-tested against the sky (the sky pass doesn't know it's there).
// (BEAUTY B6.5) Both are filtered by the pixel's footprint: every crater octave and fbm octave fades to its mean once its
// cells near a pixel, and the relief's slope is taken over the footprint, so a 13 px Selene seen from Tellus is calm
// instead of shimmering (Q250, PLAYTEST #49) and close up the craters go on down (uNoct). Regolith photometry: McEwen's
// lunar-Lambert (a full Selene is a flat disc, not a ball), an opposition surge, a terminator where only the rims catch
// light, and earthshine: the light of Tellus's lit face, by its phase seen from the ground.
const MOON_FS=SKY_FS.slice(0,SKY_FS.lastIndexOf('void main(){'))+`
uniform vec3 uNc,uNdet,uNalb;uniform float uNcc,uNR,uSel,uNs,uNdt,uNa,uSelSh;uniform vec2 uNrot;uniform vec4 uNoct;
uniform int uMarkCount;
uniform vec4 uSelMark[16]; // body-fixed offset from camera, signed radius
uniform float uSweep[16];
// Work in metres at the moon pass's terrain hit. This keeps prints on the
// relief, under rocks, and in the same light and shadow as the surrounding soil.
float selSoil(vec3 hit,vec3 up,vec3 sun,float pixel,float noise){
 float wash=0.,printShade=0.,lip=0.;
 for(int i=0;i<16;i++){
  if(i>=uMarkCount)break;
  vec4 m=uSelMark[i];vec3 diff=hit-m.xyz;
  vec3 q=diff-up*dot(diff,up);
  float r=length(q),w=max(.006,pixel*.65);
  if(m.w<0.){
   if(r>.34+w)continue;
   float fade=1.-smoothstep(.08,.27,pixel);
   float edge=r+.014*(noise-.5),rim=1.-smoothstep(.008,.035+w,abs(edge-.215));
   float shade=1.-smoothstep(.18-w,.21+w,edge);
   printShade=max(printShade,fade*(.55*shade+.24*rim));
   lip=max(lip,fade*rim*max(0.,dot(q,sun)/.21)*.65);
  }else if(r<m.w*1.28){
   // Radial streaks stay fixed in the soil as the light moves. Fade fine
   // patches with the pixel footprint, particularly near the nozzle axis.
   vec3 ray=q/max(.085,r);
   float detail=1.-smoothstep(.018,.09,pixel);
   float bands=detail*(.31*(vn(ray*5.+q*.4)-.5)+.24*(vn(ray*14.+q*.8)-.5));
   float grit=detail*(vn(q*8.)-.5);
   float x=r/m.w,edge=clamp(.93+bands+.18*grit+.2*(noise-.5),.5,1.26);
   float k=.42+.44*bands*smoothstep(.03,.21,x)+.13*grit;
   wash=max(wash,uSweep[i]*(1.-smoothstep(.09,edge,x))*k);
  }
 }
 return (1.-wash)*(1.-printShade)+lip;
}
const float CM=-.0022;   // cratG()'s mean
uniform sampler2D uDust,uBasin;
vec4 regolithPits(vec3 p,vec3 up,float fw){
 vec3 w=up*up;w*=w;w*=w;w/=dot(w,vec3(1.));
 float level=max(0.,log2(max(1.,fw*10.24)));
 vec3 a=textureLod(uDust,p.yz/50.,level).xyz-.5;
 vec3 b=textureLod(uDust,p.zx/50.,level).xyz-.5;
 vec3 c=textureLod(uDust,p.xy/50.,level).xyz-.5;
 vec3 s=w.x*vec3(0.,a.xy)+w.y*vec3(b.y,0.,b.x)+w.z*vec3(c.xy,0.);
 return vec4(s,dot(w,vec3(a.z,b.z,c.z)))*sst(1.1,.26,fw);
}
// The existing atlas carries the actual young impacts in its spare channel. The terrain
// marcher needs nearest samples, so filter the ejecta here, wrapping at the date line.
float impactDust(vec3 u){
 vec2 uv=sUV(u),f=fract(uv);ivec2 i=ivec2(floor(uv));
 int a=(i.x+1024)%1024,b=(a+1)%1024,j=clamp(i.y,0,511),k=clamp(i.y+1,0,511);
 return mix(mix(texelFetch(uSelM,ivec2(a,j),0).w,texelFetch(uSelM,ivec2(b,j),0).w,f.x),
            mix(texelFetch(uSelM,ivec2(a,k),0).w,texelFetch(uSelM,ivec2(b,k),0).w,f.x),f.y);
}
// Selene's regolith, from dark basalt plains and bright powdered ejecta down to
// fractured slabs and grit. Every fine period divides the 1 km floating origin.
void lunarSoil(vec3 up,vec3 local,float height,float fw,float mare,vec3 pits,
               inout vec3 normal,inout vec3 alb){
 vec3 p=up*(uNR+height);
 vec4 province=bedrock(p/52000.,fw*(64./52000.));
 vec4 ridges=bedrock(p/7800.+province.xyz*.018,fw*(64./7800.));
 vec4 rubble=bedrock(p/1150.+ridges.xyz*.025,fw*(64./1150.));
 vec4 dust=vec4(0.),grit=vec4(0.);
 if(fw<35.)dust=(bedrock(local/250.,fw*.256)+.82*bedrock(local/25.,fw*2.56))*sst(35.,9.,fw);
 if(uRockHi>.5&&fw<1.5){
  grit=bedrock(local/5.,fw*12.8)*sst(1.5,.32,fw);
  grit+=1.46*regolithPits(local,up,fw);
 }
 vec3 nf=selF(normal);
 // Resolve kilometre-scale slump blocks and summit ridges in the fixed frame.
 vec4 relief=vec4(0.);
 if(fw<3800.){
  float span=float(textureSize(uBasin,0).x)*fw/(6.2831853*uNR);
  vec4 b=textureLod(uBasin,wUV(up),log2(max(span,1.)));
  relief=vec4((255.*b.rg-128.)/200.,b.ba)*sst(3800.,950.,fw);
  vec3 east=normalize(vec3(-up.z,0.,up.x)+vec3(1e-7,0.,0.));
  nf=normalize(nf+(east*relief.x+cross(east,up)*relief.y)*max(dot(nf,up),0.));
 }
 float slope=sst(.001,.075,1.-dot(up,nf));
 float basin=mare*(1.-.77*slope);
 float broken=.38+.71*slope+.29*(1.-basin)+.65*relief.w;
 vec3 textureN=(.18*province.xyz+.26*ridges.xyz+.25*rubble.xyz+.23*dust.xyz+.10*grit.xyz)*broken;
 // cratG returns a height gradient with the old 25x gain. Remove it and the
 // first octave's frequency/amplitude. A bowl's normal points back towards its centre.
 vec3 micro=pits*(.62/(25.*uNoct.x*uNa));
 vec3 perturb=textureN-micro+.066*grit.xyz;
 normal=selI(normalize(nf+perturb-nf*dot(nf,perturb)));
 float grain=.55*province.w+.83*ridges.w+.75*rubble.w+.73*dust.w+.64*grit.w;
 float fresh=fw<4900.?impactDust(up)*sst(4900.,1200.,fw):0.;
 float scar=slope*sst(-.04,.28,grain);
 vec3 tint=mix(vec3(1.,.994,.986),vec3(.83,.88,.96),basin);
 tint=mix(tint,vec3(1.04,1.04,1.07),fresh);
 float tone=clamp(.95+.61*grain-.21*scar+.08*slope+relief.z,.46,1.65);
 // Preserve the distant disc's brightness as surface features become subpixel.
 float resolved=sst(3300.,750.,fw);
 alb=mix(alb,alb*tint*tone*(.60-.105*basin)+vec3(.115,.114,.11)*fresh,resolved);
}
float fbmF(vec3 p,float w){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*mix(.5,vn(p),1.-smoothstep(.25,.6,w));p=p*2.03+vec3(1.7,9.2,3.1);w*=2.03;a*=.5;}return s;}
// (Q494, PLAYTEST #129) one crater's profile, craterProf in sim/ground.js: (height, dh/dk) at k = distance / radius. The
// bowl -d+(d+rim)·kk^p from the floor's edge kf, a central peak pk, the ejecta rim·k⁻³ out to 1.75, the two joined by a
// smooth minimum w wide (a fresh rim sharp, an old one rounded; its slope is the blend's, exactly)
vec2 crProf(float k,float d,float rim,float p,float kf,float pk,float w){
 float kk=max(k-kf,0.)/(1.-kf),pw=pow(max(kk,1e-6),p-1.),a=-d+(d+rim)*pw*kk,da=(d+rim)*p*pw/(1.-kf);
 if(k<.18&&pk>0.){float q=1.-k*k/.0324;a+=pk*q*q;da-=pk*q*k*(4./.0324);}
 float kc=max(k,.3),k3=kc*kc*kc,t=clamp((k-1.3)/.45,0.,1.),fo=1.-t*t*(3.-2.*t),b=rim/k3*fo,db=(k<.3?-0.:-3.*b/kc)-rim/k3*6.*t*(1.-t)/.45;
 float m=clamp(.5+.5*(b-a)/w,0.,1.);return vec2(b+(a-b)*m-w*m*(1.-m),db+(da-db)*m);}
// craters with their gradient (xyz) in one pass, so the relief needs no second evaluation. Radii .1–.28 of a cell (the
// octaves make the power law: many small) (reach 1.75×, under half a cell), so only the 2×2×2 nearest cells can reach a point: 8 cells, not 27; 5 % of
// cells empty. Each crater as the CPU's (craterH): depth and rim by size (complex past uNdt: flat floor, peak past 1.4×)
// and freshness (hash³: most old and soft), squashed up to 1.3× along a hashed axis, its rim higher on one side. The
// slope is size-free, as real craters' (it was steeper the smaller the crater); the rim's lean is left out of it. Gains:
// the height (only the albedo reads it) ×3.2 and the slope ×25 keep the old field's
// spread and mean slope (views 184–185 at a low sun).
// s = a cell in uNdt (the body's simple → complex size)
vec4 cratG(vec3 p,float s){vec3 i=floor(p-.5),f=p-i;vec4 r=vec4(0.);
 for(int x=0;x<=1;x++)for(int y=0;y<=1;y++)for(int z=0;z<=1;z++){vec3 o=vec3(x,y,z),c=i+o;float hv=h3(c+29.3);if(fract(hv*97.1)>.95)continue;
  vec3 j=vec3(h3(c),h3(c+17.3),h3(c+41.9)),q=o+j-f,ua=normalize(fract(j*7.37+hv)-.5+1e-4);float hr=h3(c+5.1),rad=.1+.18*hr,e=.3*hv*hv;
  vec3 m=q+e*ua*dot(ua,q);float l=length(m),k=l/rad;if(k>=1.75)continue;
  float fr=fract(hv*41.3),Dr=2.*rad*s;fr*=fr*fr;bool cx=Dr>=1.;
  vec3 lv=normalize(fract(j*13.1+hv*3.)-.5+1e-4);float xl=dot(m,lv)/max(l,1e-6);
  float d=(cx?.276*pow(Dr,-.699):.4)*(.5+.5*fr),rim=(cx?.084*pow(Dr,-.601):.072)*(.35+.65*fr)*(1.+.35*xl+.2*(2.*xl*xl-1.));
  vec2 h=crProf(k,d,rim,cx?2.:1.6,cx?.35:0.,Dr>1.4?.5*d:0.,rim*(.1+1.4*(1.-fr)));
  r+=vec4(3.2*h.x,-25.*h.y*(m+e*ua*dot(ua,m))/max(l,1e-6));}return r;}
// (Q324, PLAYTEST #143) rocks near the camera: one in ~7 of the 1 m cells (camera-relative metres in the body's frame,
// periods dividing 1000) holds a pebble 4–31 cm across, most of them small: half an ellipsoid on the ground, hit by the view
// ray (V, toward the camera) so it stands up and hides what's behind it, lit as one (a lumpy normal), its shadow cast down-sun (to 3
// heights' length: long at a low sun). Returns the sun's light here relative to the flat ground (1 = none); each rock fades
// out by its footprint (gone under ~1.5 px), so none shimmer. The cells searched are centred part way up the ray, where
// a rock that covers this pixel stands
float rocksL(vec3 l,vec3 up,vec3 sb,vec3 V,float fw){float vu=max(dot(V,up),.1);vec3 off=V*min(.18/vu,1.),c=floor(l+off),f=l+off-c;
 float m=1.,e=dot(up,sb),ct=min(sqrt(max(1.-e*e,0.))/max(e,.05),3.),tb=-1.,sh=1.;vec3 st=normalize(sb-up*e+1e-6);
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),cc=mod(c+o,1000.);float h=h3(cc);if(h<.86)continue;
  float r=.019+.135*pow(h3(cc+11.),3.),k=1.-smoothstep(.6*r,1.5*r,fw);if(k<=0.)continue;
  vec3 q=f-off-o-.5-(vec3(h3(cc+3.1),h3(cc+5.7),h3(cc+9.3))-.5)*.6,qt=q-up*dot(q,up);   // the ground point from the rock's foot
  float hf=.34+.47*h3(cc+17.),iu=1./hf-1.;vec3 Vs=V+up*dot(V,up)*iu;   // squashed to hf of its radius: the ray in the rock's round space
  float A=dot(Vs,Vs),b=-dot(Vs,qt),D=b*b-A*(dot(qt,qt)-r*r);
  if(D>0.){float t=(b+sqrt(D))/A;if(t>tb){tb=t;vec3 n=Vs*t+qt,N=normalize(n+up*dot(n,up)*iu),pl=n*(2.5/r)+cc;N=normalize(N+1.15*(vec3(vn(pl),vn(pl+5.2),vn(pl+9.7))-.5));m=mix(1.,(.37+.47*h3(cc+37.))*max(dot(N,sb),.018)/max(e,.12),k);}}
  sh*=1.-.39*k*(1.-smoothstep(.75*r,1.47*r,length(qt)));
  float a=-dot(qt,st),L=r*(.66+hf*ct);if(a>0.&&a<L){float bb=length(qt+st*a),wd=r*sqrt(1.-a/L);sh*=1.-.75*k*(1.-smoothstep(.8*wd,wd,bb));}}
 return tb>0.?m:sh;}
// craters at uNoct.w octaves from uNoct.x cells per radius, each uNoct.y finer and uNoct.z as deep; w = the footprint in
// radii. x = height, yzw = its gradient on the unit sphere. (Q493, PLAYTEST #128) An octave is whole while its craters
// are 2 px across or more and gone by ~1 px (w·f .06 → .2; it was .25 → .6, which kept sub-pixel craters at full weight:
// their rims, steeper each octave (×3 finer, ×.45 deep), turned pixels black and flashed as the camera moved)
vec4 cratF(vec3 n,float w){vec4 s=vec4(0.);float f=uNoct.x,a=1.;for(int i=0;i<7;i++){if(float(i)>=uNoct.w)break;float k=1.-smoothstep(.06,.2,w*f);if(k<=0.)break;
 vec4 c=cratG(n*f+float(i)*7.31,uNR/(f*uNdt));s+=a*k*vec4(c.x-CM,c.yzw*f);f*=uNoct.y;a*=uNoct.z;}return s;}
void main(){
 vec3 d=normalize(uR*vNdc.x*uTan.x+uU*vNdc.y*uTan.y+uF);
 vec2 hn=sph(uNc,uNcc,d);float dc=length(uNc),aR=uNR/dc;bool pt=!(uNcc>0.&&hn.x>0.);
 // (Q91, GROUND.md G3) Selene's relief: the sky pass's march again, from the same pre-pass start, so both find the same ground
 float hS=0.;bool rel=uSel>0.&&uSelDOn>.5;if(rel){float tr=selHit(hS);pt=tr>1e29;hn.x=tr;}
 // (Q374) under 1.5 px the disc would flicker between pixel centres: a point instead, with the whole disc's light (its
 // solid angle × the mean radiance at this phase, a Lambert sphere's) spread over a pixel, so it shrinks into a dot smoothly
 float th=length(d-uNc/dc);if(pt&&(aR>uPix*1.5||th>uPix*3.))discard;
 float tN=pt?dc:hn.x;
 vec3 trans,ins=vec3(0.);
 if(uSel>0.){   // the sky pass drew the air in front: here only its transmittance, from the table (the ray reaches space)
  vec3 c=-uPc;float r=length(c),mu=dot(c,d)/r;
  if(r<uAR)trans=trL(r,mu);else{float b=-dot(c,d),rm=length(c+d*b);trans=b>0.&&b<tN&&rm<uAR?pow(trL(rm,0.),vec3(2.)):vec3(1.);}}
 else ins=scatter(d,tN,trans);
 if(pt){float ca=dot(uSun,-uNc/dc),al=acos(clamp(ca,-1.,1.)),Ph=(sin(al)+(3.14159265-al)*ca)/3.14159265,rho=uPix*.7;
  vec3 alb=uSel>0.?vec3(.19,.186,.18):uNalb;vec3 col=alb*(2.2*.8*Ph)*(aR*aR/(rho*rho))*exp(-th*th/(rho*rho));
  if(uSel<=0.&&max(col.r,max(col.g,col.b))<1e-5)discard;   // Nyx is drawn opaque: only where its point shows
  o=uSel>0.?vec4(col*trans,0.):vec4(col*trans+ins,1.);gl_FragDepth=min(log2(1.+tN*dot(d,uF))*uFc*.5,.9999999);return;}
 vec3 p=d*tN-uNc,n=normalize(p);
 // the body's own frame (it turns: uNrot = cos, sin of its angle)
 #define MB(v) vec3(uNrot.x*(v).x-uNrot.y*(v).z,(v).y,uNrot.y*(v).x+uNrot.x*(v).z)
 vec3 V=-d,nb=MB(n);float mu=max(dot(n,V),0.),w=tN*uPix/uNR/max(mu,.005);   // (Q493) the footprint along the view: at .2 craters aliased into dashes toward the horizon
 vec3 ts=normalize(uSun-n*dot(uSun,n));vec4 cg4=cratF(nb,w)*uNa;   // (Q91) on Selene's relief, only craters finer than its bands (shading)
 // (Q91) the relief's own normal, from Selene's height over about a pixel and a half (as Tellus's), at the march's bands
 vec3 nr=n;float fwm=w*uNR,sl=1.;if(rel){float kF=selNb(tN,tN*uPix/max(mu,.08)),eps=max(fwm*1.5,1.);vec3 t1=normalize(cross(vec3(0,1,0),nb)+vec3(1e-6,0,0)),t2=cross(nb,t1);   // the march's bands at this point (its footprint law), so hS is this ground
  float h1=0.,h2=0.;for(int i=0;i<2;i++){float h=selHc(d*tN+selI(i==0?t1:t2)*eps,kF);if(i==0)h1=h;else h2=h;}nr=selI(normalize(nb-(t1*(h1-hS)+t2*(h2-hS))/eps));   // one call site (each is a copy of selBands); the point's own last, for sFresh   (G3.5: through the cache near the camera)
  if(uSelSh>.5&&dot(nr,uSun)>0.)sl=selShadow(selF(d*tN),nb,hS);}   // (G4) the sun's disc past the relief, from the shadow clipmap
 float cr=cg4.x,slope=clamp(dot(cg4.yzw,MB(ts))*uNs,-.9,1.2),fade=smoothstep(8000.,300.,tN),det=fade>0.?detailF(MB(d*tN)+uNdet,w*uNR):.5;   // (Q493) filtered by the footprint in metres
 vec3 alb;
 if(uSel>0.){float mare=smoothstep(.5,.65,fbmF(nb*1.6+3.,w*.6)-${MARE_NEAR}*nb.x);   // filtered loosely: the seas are what a small disc shows
  alb=vec3(.16+.09*fbmF(nb*3.,w*3.)-.07*mare+.03*cr*(1.-.4*mare)+.16*fade*(det-.5)+.09*(fbmF(nb*300.,w*300.)-.5)+.06*(fbmF(nb*30.,w*30.)-.5))*vec3(1.,.98,.95);   // (Q324, #143) mottled from 12 km down to the regolith's 25 cm
  if(rel){
   alb*=1.+.35*sFresh;
   lunarSoil(nb,MB(d*tN)+uNdet,hS,fwm,mare,cg4.yzw,nr,alb);
   slope=0.;  // the fine impacts are already in the new normal
  }
  // Impressions shade the finished regolith, including fresh ejecta.
  if(uMarkCount>0&&fwm<.4)alb*=mix(selSoil(MB(d*tN),nb,MB(uSun),fwm,det),1.,smoothstep(.14,.4,fwm));
 }
 else alb=uNalb*(.75+.5*fbmF(n*2.5,w*2.5)-.3*smoothstep(.45,.7,fbmF(n*1.2+7.,w*1.2))+.12*cr+.25*fade*(det-.5));
 float e=dot(n,uSun),mu0=clamp(e+slope*sqrt(max(1.-e*e,0.))*.8*smoothstep(-.12,.05,e),0.,1.6);   // past the terminator only the rims catch the sun
 if(rel){float er=dot(nr,uSun);mu0=clamp(er+slope*sqrt(max(1.-er*er,0.))*.8,0.,1.6)*smoothstep(-.15,.02,e)*sl;mu=max(dot(nr,V),0.);}   // (Q91) lit by the relief; (G4) sl: the sun's disc seen past it
 float cg=dot(uSun,V),g=acos(clamp(cg,-1.,1.))*57.29578,L=clamp(1.-.019*g+2.42e-4*g*g-1.46e-6*g*g*g,0.,1.);
 float B=1.+.6/(1.+sqrt(max(1.-cg*cg,0.))/max(1.+cg,1e-3)/.05);   // the opposition surge (tan g/2 over a width of .05)
 float refl=(2.*L*mu0/max(mu0+mu,1e-3)+(1.-L)*mu0)*B;
 if(uSel>0.&&w*uNR<.5)refl*=rocksL(MB(d*tN)+uNdet,nb,MB(uSun),MB(V),w*uNR);   // (Q324) boulders within a few hundred metres
 // earthshine: Tellus's lit face (albedo .35, a Lambert sphere's phase). Real, it's ~1/4000 of the sun, far under what
 // the exposure (×4 at most) can show; ×100 so a night side under a full Tellus reads as a dim grey (3 % of the sunlit side)
 vec3 wT=uPc-d*tN;float dT=length(wT);wT/=dT;float al=acos(clamp(dot(uSun,-wT),-1.,1.)),Ph=(sin(al)+(3.14159265-al)*cos(al))/3.14159265;
 float eT=dot(n,wT),es=100.*.35*.6667*(uPR/dT)*(uPR/dT)*Ph*(rel?clamp(dot(nr,wT),0.,1.6)*smoothstep(-.15,.02,eT):clamp(eT+clamp(dot(cg4.yzw,MB(normalize(wT-n*eT)))*uNs,-.9,1.2)*sqrt(max(1.-eT*eT,0.))*.8*smoothstep(-.12,.05,eT),0.,1.6));   // with the relief, as the sun's
 vec3 col=alb*(refl*2.2+es*2.2+.0003);col=col*trans+ins;
 o=uSel>0.?vec4(col,0.):vec4(col,1.);   // (Q314) linear light
 gl_FragDepth=min(log2(1.+tN*dot(d,uF))*uFc*.5,.9999999);
}`;
const PMOON=mkProg(QUAD_VS,MOON_FS);
// ==== LUNAR DUST BEGIN
// A 50 m tile of weathered impacts smaller than the last shaded crater band.
// Height differences wrap in both axes. Mips average signed slopes before lighting.
function lunarDust(){
  const n=512,rand=rng(407),height=new Float32Array(n*n),out=new Uint8ClampedArray(4*n*n);
  const at=(x,y)=>(y&511)*n+(x&511);
  for(let i=0;i<850;i++){
    const x=rand()*n,y=rand()*n,r=2.4/Math.sqrt(1-.992*rand()),wear=.055+.12*rand()**2;
    const squash=.88+.24*rand(),size=Math.ceil(1.65*r);
    for(let j=-size;j<=size;j++)for(let k=-size;k<=size;k++){
      const a=Math.floor(x)+k,b=Math.floor(y)+j,d=Math.hypot((a-x)*squash,b-y)/r;
      if(d>1.44)continue;
      const bowl=1-sstep(0,1,d),lip=1-sstep(0,.37,Math.abs(d-.94));
      height[at(a,b)]+=wear*r*(.21*lip-bowl);
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),p=i*4;
    out[p]=127.5+310*(height[at(x-1,y)]-height[at(x+1,y)])+31*(rand()-.5);
    out[p+1]=127.5+310*(height[at(x,y-1)]-height[at(x,y+1)])+31*(rand()-.5);
    out[p+2]=127.5+rand()*84-42+68*clamp(height[i],-1,1);
    out[p+3]=255;
  }
  return new Uint8Array(out.buffer);
}
// ==== LUNAR DUST END
// ==== LUNAR BASINS BEGIN
// A signed correction to the *lighting* slopes of the big impacts. Leave E,
// the landing surface and the shadow march on the same surveyed profile.
// Work in each crater's tangent plane, in radii, so the fluting survives
// crossing a pole or the longitude seam. Depth and colour share the same scars.
async function lunarBasins(m,R,W){
  const H=W/2,step=Math.PI*R/H,A=new Uint8ClampedArray(W*H*4),h=new Float32Array(W*H);
  const {Dt}=m;
  // Yield between scanlines. The moon can already be in view during a load.
  let until=performance.now()+4;
  async function pause(){
    await new Promise(done=>setTimeout(done,0));
    until=performance.now()+4;
  }
  async function stamp({c,D,fr,young},seed){
    const size=sstep(1.4*Dt,2.2*Dt,D),ang=D/(2*R),reach=ang*(size?1.32:1);
    const lat=Math.asin(c[1]),lon=Math.atan2(c[2],c[0]),cos=Math.cos(lat),limit=Math.cos(reach);
    const j0=Math.max(0,Math.floor(H*(lat/Math.PI+.5)-reach*H/Math.PI));
    const j1=Math.min(H-1,Math.ceil(H*(lat/Math.PI+.5)+reach*H/Math.PI));
    // A given displacement gives steeper slopes on smaller, deeper bowls.
    const gain=.59+.49*sstep(35000,98000,D);
    const depth=-craterH(.3,D,Dt,fr),turn=seed*2.4,cs=Math.cos(turn),sn=Math.sin(turn);
    for(let j=j0;j<=j1;j++){
      if(performance.now()>until)await pause();
      const la=Math.PI*((j+.5)/H-.5),cl=Math.cos(la),sl=Math.sin(la);
      const span=Math.acos(clamp((limit-sl*c[1])/(cl*cos),-1,1));
      const i0=Math.ceil((lon-span)*H/Math.PI+H-.5),i1=Math.floor((lon+span)*H/Math.PI+H-.5);
      for(let ii=i0;ii<=i1;ii++){
        const dl=Math.PI*((ii+.5)/H-1)-lon,px=cl*Math.cos(dl);
        const r=Math.acos(clamp(px*cos+sl*c[1],-1,1))/ang;
        if(r>=1.32)continue;
        const i=(ii+W)%W,k=j*W+i;
        // As in mapCrater, even a small later impact buries earlier details.
        if(r<1){
          const keep=sstep(.7,1,r);
          h[k]*=keep;A[k*4+2]*=keep;A[k*4+3]*=keep;
        }
        if(!size)continue;
        const dry=young?1:1-sstep(.05,.5,mapBil(m.M,m.W,m.H,mapU(W,H,i,j)));
        if(!dry)continue;
        const x=cl*Math.sin(dl)/ang,y=(sl*cos-px*c[1])/ang;
        const broad=tn(x*4,y*4,seed)-.5,rock=tn(x*13,y*13,seed+219)-.5;
        const chips=tn(x*32,y*32,seed+438)-.5;
        let dh=0,light=0,broken=0;
        if(r<.34){
          // Split the smooth central dome into a broken ridge of offset summits.
          const a=x*cs-y*sn,b=x*sn+y*cs;
          const crag=Math.max(0,1-8*Math.hypot(a+.045,b-.02),
            .83-9*Math.hypot(a-.063,b+.021),.61-8*Math.hypot(a-.02,b-.09));
          const dome=Math.max(0,1-(r/.18)**2)**2;
          broken=sstep(.27,.09,r+.07*broad);
          dh=depth*(.34+.87*gain)*(.76*crag-.43*dome+broken*(.33*rock+.16*chips));
          light=.27*crag+.08*broken;
        }else{
          // Keep failures coherent down the wall. The head scarp loses its
          // crest and the displaced block comes to rest at the foot of the wall.
          const u=x/r,v=y/r,slip=sstep(.56,.81,tn(u*3,v*3,seed+657)+.21*broad);
          const flute=tn(u*26+3*x,v*26+3*y,seed+876)-.5;
          const q=r+.112*broad+.042*rock+.019*chips+.011*flute;
          const wall=sstep(.39,.71,q)*sstep(1.26,1.01,q);
          const crest=sstep(.15,0,Math.abs(q-1.01));
          const toe=sstep(.21,0,Math.abs(q-.59-.09*rock));
          const shelf=q+.061*broad+.019*rock;
          const steps=.22*sstep(.53,.59,shelf)+.33*sstep(.714,.767,shelf)+.45*sstep(.88,.945,shelf);
          const t=clamp((q-.35)/.65,0,1);
          const bench=(steps-t*t)*sstep(1.03,.93,q)*(.72+.38*fr)*(1-.88*slip);
          broken=wall*(.76+.38*rock)+.64*toe*slip;
          dh=craterH(q,D,Dt,fr)-craterH(r,D,Dt,fr)
            +depth*(bench+crest*(.22-.52*slip)+.31*slip*toe
              +broken*(.21*rock+.074*flute+.12*chips));
          dh*=gain*sstep(.34,.43,r);
          light=.155*crest+.066*wall+.38*bench+slip*(.13*toe-.14*crest)+.28*rock*broken;
        }
        const f=size*dry*sstep(1.32,1.19,r);
        h[k]+=f*dh;
        A[k*4+2]+=f*255*Math.max(0,light);
        A[k*4+3]+=f*255*broken;
      }
    }
  }
  for(const young of [false,true])for(const [i,cr] of m.craters.entries()){
    if(cr.young===young)await stamp(cr,i);
  }
  // Central differences in metres. Longitude wraps, and shrinks with latitude.
  for(let j=0;j<H;j++){
    if(performance.now()>until)await pause();
    const sx=100/(step*Math.sin(Math.PI*(j+.5)/H)),sy=100/step;
    for(let i=0;i<W;i++){
      const k=j*W+i;
      A[4*k]=128+sx*(h[i?k-1:k+W-1]-h[i===W-1?k-W+1:k+1]);
      A[4*k+1]=128+sy*(h[j?k-W:k]-h[j===H-1?k:k+W]);
    }
  }
  return A;
}
// ==== LUNAR BASINS END
const BASIN_W=3072;
let selDustTex=null,selBasinTex=null,selBasinData=null;
function bindLunarDust(u){
  gl.activeTexture(gl.TEXTURE12);
  if(!selDustTex){
    selDustTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,selDustTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,lunarDust());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }else gl.bindTexture(gl.TEXTURE_2D,selDustTex);
  gl.uniform1i(u.uDust,12);
  gl.activeTexture(gl.TEXTURE11);
  if(!selBasinTex){
    selBasinTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,selBasinTex);
    // A neutral texel until the complete bake is ready. Upload only at draw time.
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,0,0]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }else gl.bindTexture(gl.TEXTURE_2D,selBasinTex);
  if(selBasinData){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,BASIN_W,BASIN_W/2,0,gl.RGBA,gl.UNSIGNED_BYTE,selBasinData);
    gl.generateMipmap(gl.TEXTURE_2D);
    selBasinData=null;
  }
  gl.uniform1i(u.uBasin,11);gl.activeTexture(gl.TEXTURE0);
}
NYX.alb=[.085,.068,.054];   // carbonaceous: darker and browner than Selene
// per body: crater octaves (cells per radius, finer by, deeper by, count) and the relief's slope gain
const MOON_OCT=new Map([[SELENE,{oct:[12.6,3,.45,5],ns:.0056*1.43}],[NYX,{oct:[6.3,3.3,.6,4],ns:.0036*1.43}]]);
// (Q91, GROUND.md G3) Selene's map on the GPU: E alone on unit 9; on unit 15 x M as baked (sim/ground.js seleneMap), y U, E's max over (selTexData)
// ±2 rows and ±2/cos(lat) columns (a bound for the spline between texels, and for the march's skips). Made once Selene's
// ground is live and the CPU has baked the map; until then the shaders draw the sphere. The bake (~0.8 s) happens on the
// first need: the physics near Selene, or selBake() at idle after load (app/loop.js), so a flight never waits for it.
const SELTEX={tex:null,e:null};
// a map's max over ±n rows and ±n/cos(lat) columns (the whole row near the poles): a bound for what lies within n texels
function mapMax(A,W,H,n){const Rw=new Float32Array(W*H),O=new Float32Array(W*H);
  for(let j=0;j<H;j++){let cl=1;for(let q=Math.max(0,j-n);q<=Math.min(H-1,j+n);q++)cl=Math.min(cl,Math.cos(((q+.5)/H-.5)*Math.PI));
    const w=Math.ceil(n/Math.max(cl,1e-4)),o=j*W;
    if(w>64){let mx=-Infinity;for(let i=0;i<W;i++)mx=Math.max(mx,A[o+i]);Rw.fill(mx,o,o+W);continue}
    for(let i=0;i<W;i++){let mx=-Infinity;for(let a=-w;a<=w;a++)mx=Math.max(mx,A[o+(i+a+W)%W]);Rw[o+i]=mx}}
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){let mx=-Infinity;for(let q=Math.max(0,j-n);q<=Math.min(H-1,j+n);q++)mx=Math.max(mx,Rw[q*W+i]);O[j*W+i]=mx}
  return O}
// x M; y U, E's max within 2 texels (the march's bound); z the mare mask's max within 3 texels: under .05 no crater of
// band 2 or finer (reach ≤ 2.8 km, 1.3 texels) near the point is thinned, so selBands skips their mask fetches
// ==== SELENE RAYS BEGIN
// Exposed, bright ejecta from the youngest large impacts. Write only the unused alpha
// channel of the existing terrain atlas. Distances and ray bearings are on the sphere.
function selEjecta(A,W,H,craters,R){
  for(const {c,D,fr,young} of craters){
    if(!young||fr<.22)continue;
    const lat=Math.asin(c[1]),lon=Math.atan2(c[2],c[0]),radius=D/(2*R);
    const span=radius*(3+4*fr),frame=siteFrame(c);
    const seed=fr*82.7;
    const j0=Math.max(0,Math.floor((lat-span)/Math.PI*H+H/2));
    const j1=Math.min(H-1,Math.ceil((lat+span)/Math.PI*H+H/2));
    for(let j=j0;j<=j1;j++){
      const a=((j+.5)/H-.5)*Math.PI;
      const half=Math.acos(clamp((Math.cos(span)-Math.sin(a)*c[1])/
        Math.max(1e-9,Math.cos(a)*Math.cos(lat)),-1,1));
      const i0=Math.floor((lon-half)/(2*Math.PI)*W+W/2);
      const end=Math.min(i0+W,Math.ceil((lon+half)/(2*Math.PI)*W+W/2));
      for(let col=i0;col<end;col++){
        const i=(col+W)%W,u=mapU(W,H,i,j),r=Math.acos(clamp(dot(u,c),-1,1))/radius;
        if(r>span/radius)continue;
        const dust=tn(u[0]*68,u[1]*68,u[2]*68)-.5;
        const a=Math.atan2(dot(u,frame.e),dot(u,frame.n))+seed+.075*dust;
        const spokes=Math.sin(9*a+2*Math.sin(3*a))+.6*Math.sin(23*a-seed)+.42*Math.sin(38*a);
        const ray=sstep(.24,1.7,spokes)*sstep(span/radius,1,r);
        const apron=.62*sstep(2.15,.99,r)+ray*1.25;
        const ejecta=fr*apron*sstep(.58,1.04,r)*(.83+.76*dust);
        const k=(j*W+i)*4+3;
        A[k]=Math.min(1,Math.max(A[k],ejecta));
      }
    }
  }
}
// ==== SELENE RAYS END
function selTexData(m){const{W,H,E,M}=m,U=mapMax(E,W,H,2),X=mapMax(M,W,H,3),A=new Float32Array(W*H*4);
  selEjecta(A,W,H,m.craters,SELENE.R);
  for(let k=0;k<W*H;k++){A[k*4]=M[k];A[k*4+1]=U[k];A[k*4+2]=X[k]}
  return A}
function selTex(){if(!SELENE.ground||!SEL_MAP)return null;if(SELTEX.tex)return SELTEX.tex;const m=SEL_MAP,mk=(unit,fmt,f,data)=>{const t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt,m.W,m.H,0,f,gl.FLOAT,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0);return t};
  lunarBasins(m,SELENE.R,BASIN_W).then(data=>{selBasinData=data});
  SELTEX.e=mk(9,gl.R32F,gl.RED,m.E);return SELTEX.tex=mk(15,gl.RGBA32F,gl.RGBA,selTexData(m))}
// the camera near Selene (or the ship there) can't wait for the idle bake: bake now
function selNear(camW){if(SELENE.ground&&!SEL_MAP&&len(sub(bodyPos(SELENE,simT),camW))<SELENE.R*6)seleneMap()}
const selBake=()=>{if(SELENE.ground&&!SEL_MAP)seleneMap();selTex()};
// (G3.5) Selene's near-field cache (SELC: a 512² × 7 RG32F array on unit 8; GROUND.md § G3.5, G4). Each level is baked
// (PCACHE, below: selH and its freshness) round the ground under the camera, again when the camera has drifted an eighth
// of the level from its centre. Levels 0–2 (0.5, 2, 8 m: 256 m, 1 km, 4 km across) have all six bands, on with the
// camera within 5 km of the ground: the march and the moon pass's normal read them (selCache), beyond them they compute
// the bands. (G4) Levels 3–6 (32 m to 2 km: 16 to 1,000 km across) have the bands their texels resolve (a crater 1.5
// texels across at the least), on within 1,000 km of the ground: only the shadows read them
const SELC={tex:null,fb:null,lv:[.5,2,8,32,128,512,2048].map((s,k)=>({s,k,nb:k<3?6:GR_BANDS.filter((D,b)=>(GR_BANDS[b+1]||82)>=1.5*s).length,c:null,e:null,n:null,on:false})),on:false};
// (G4) the shadow clipmap (SELZ: two 512² × 7 R32F arrays, ping-pong; the answer in a, on unit 7): each level's Zmax
// (selShadow), swept at once when the level is baked, and again when the sun has moved 0.003° in Selene's frame since
// its last sweep (at 1× about every 6 s): two levels a frame at most, the stalest first (a sweep is ~.07 ms on the RTX,
// ~.4 on the iGPU), so time warp doesn't pay for all seven every frame
const SELZ={a:null,b:null,on:false};
function selCacheTick(camW){SELC.on=false;SELZ.on=false;if(!PCACHE||!selTex())return;const B=SELENE,cp=toPF(B,sub(camW,bodyPos(B,simT)),simT),g=norm(cp),alt=len(cp)-B.R-groundAlt(B,g);
  if(alt>1e6){SELC.lv.forEach(L=>L.on=false);return}
  if(!SELC.tex){const mk=(f,c)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,f,SELC_N,SELC_N,7,0,c,gl.FLOAT,null);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.activeTexture(gl.TEXTURE0);return t};
    SELC.tex=mk(gl.RG32F,gl.RG);SELZ.a=mk(gl.R32F,gl.RED);SELZ.b=mk(gl.R32F,gl.RED);SELC.fb=gl.createFramebuffer()}
  let baked=false;const fb0=gl.getParameter(gl.FRAMEBUFFER_BINDING),vp=gl.getParameter(gl.VIEWPORT);
  const begin=()=>{if(baked)return;gl.bindFramebuffer(gl.FRAMEBUFFER,SELC.fb);gl.viewport(0,0,SELC_N,SELC_N);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindVertexArray(quadVAO);baked=true};
  let pc=false;SELC.lv.forEach(L=>{const want=L.k<3?alt<5e3:true;if(!want){L.on=false;return}
    if(L.on&&L.c&&Math.acos(clamp(dot(L.c,g),-1,1))*B.R<SELC_N*L.s/8)return;
    const e=norm(Math.abs(g[1])<.99?cross([0,1,0],g):cross([1,0,0],g)),n=cross(g,e);Object.assign(L,{c:g,e,n,on:true});
    begin();if(!pc){gl.useProgram(PCACHE.p);selUniforms(PCACHE.u,camW,true);pc=true}
    gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,SELC.tex,0,L.k);
    gl.uniform3fv(PCACHE.u.uBc,g);gl.uniform3fv(PCACHE.u.uBe,e);gl.uniform3fv(PCACHE.u.uBn,n);gl.uniform1f(PCACHE.u.uBs,L.s);gl.uniform1f(PCACHE.u.uBnb,L.nb);gl.drawArrays(gl.TRIANGLES,0,3);L.z=false});
  const sun=toPF(B,SUN,simT),age=L=>!L.z?9:Math.acos(clamp(dot(sun,L.zs),-1,1)),due=SELC.lv.filter(L=>L.on&&age(L)>5e-5).sort((a,b)=>age(b)-age(a)),fresh=due.filter(L=>!L.z);
  if(PZSTEP&&due.length){begin();
    (fresh.length?fresh:due).slice(0,fresh.length||2).forEach(L=>{const A=cross(mul(L.c,B.R),sun);L.A=A;L.Al=len(A);L.z=true;L.zs=sun;
      const pass=(P,src,dst,O,first)=>{gl.useProgram(P.p);const u=P.u;gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,dst,0,L.k);
        gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D_ARRAY,src);gl.uniform1i(P===PZINIT?u.uH:u.uZ,8);gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(u.uK,L.k);gl.uniform3fv(u.uBc,L.c);gl.uniform3fv(u.uBe,L.e);gl.uniform3fv(u.uBn,L.n);gl.uniform3fv(u.uS,sun);gl.uniform3fv(u.uA,A);gl.uniform1f(u.uAl,L.Al);gl.uniform1f(u.uBs,L.s);
        if(u.uO){gl.uniform1f(u.uO,O);gl.uniform1f(u.uFirst,first?1:0)}gl.drawArrays(gl.TRIANGLES,0,3)};
      pass(PZINIT,SELC.tex,SELZ.a,0,false);let src=SELZ.a,dst=SELZ.b;
      for(let m=0;m<=Math.log2(SELC_N)+.5;m++){pass(PZSTEP,src,dst,m===0?1:2**(m-1),m===0);[src,dst]=[dst,src]}})}   // ten passes: the answer back in a
  if(baked){gl.bindFramebuffer(gl.FRAMEBUFFER,fb0);gl.viewport(vp[0],vp[1],vp[2],vp[3]);gl.enable(gl.DEPTH_TEST)}   // back to the scene's target
  SELC.on=SELC.lv.some(L=>L.on);SELZ.on=!!PZSTEP&&SELC.on;SELC.cp=cp}
// the cache's uniforms: each level's frame, and the camera from its centre's ground point (float64 here, small there);
// (G4) the shadow clipmap's: each level's (c R) × s and the sun at the sweep
function selCacheUniforms(u){if(!u.uCacheOn&&!u.uShOn)return;if(u.uCacheOn)gl.uniform1f(u.uCacheOn,SELC.on?1:0);if(u.uShOn)gl.uniform1f(u.uShOn,SELZ.on?1:0);if(!SELC.on)return;const R=SELENE.R,L=SELC.lv;
  gl.uniform3fv(u['uCq[0]'],L.flatMap(l=>l.c?sub(SELC.cp,mul(l.c,R)):[0,0,0]));for(const k of['c','e','n'])gl.uniform3fv(u[`uC${k}[0]`],L.flatMap(l=>l[k]||[0,0,0]));
  gl.uniform4fv(u['uCl[0]'],L.flatMap(l=>[l.s,l.on?1:0,l.Al||1,0]));
  if(u['uZA[0]']){gl.uniform3fv(u['uZA[0]'],L.flatMap(l=>l.A||[0,0,0]));gl.uniform3fv(u['uZs[0]'],L.flatMap(l=>l.zs||[1,0,0]));gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D_ARRAY,SELZ.a);gl.uniform1i(u.uZmax,7)}
  gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D_ARRAY,SELC.tex);gl.uniform1i(u.uCache,8);gl.activeTexture(gl.TEXTURE0)}
// Selene's uniforms for a program built on SKY_FS (the sky, its pre-pass, the moon pass); noCache: the bake itself
function selUniforms(u,camW,noCache){const on=!!selTex();gl.uniform1f(u.uSelOn,on?1:0);if(!on)return;if(noCache){if(u.uCacheOn)gl.uniform1f(u.uCacheOn,0)}else selCacheUniforms(u);
  const C=sub(bodyPos(SELENE,simT),camW),dm=len(C),th=bodyTheta(SELENE,simT),Rt=SELENE.R+SEL_MAP.hi+SEL_GL.all;
  gl.uniform3fv(u.uMc,C);gl.uniform1f(u.uMcc,(dm-SELENE.R)*(dm+SELENE.R));gl.uniform1f(u.uMR,SELENE.R);gl.uniform1f(u.uMtcc,(dm-Rt)*(dm+Rt));gl.uniform2f(u.uMrot,Math.cos(th),Math.sin(th));
  gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,SELTEX.tex);gl.uniform1i(u.uSelM,15);gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,SELTEX.e);gl.uniform1i(u.uSelE,9);gl.activeTexture(gl.TEXTURE0)}
addEventListener('load',()=>{if(window.requestIdleCallback)requestIdleCallback(selBake,{timeout:10000});else setTimeout(selBake,3000)});
const SEL_FINE=[12.6*3**5,3,.45,2],SEL_FINE_A=.45**5;   // (Q91) the moon pass's crater octaves past Selene's finest band (82 m): 8–63 m, shading only
let SEL_SH=1;   // (G4) Selene's cast shadows on (0: off, for A/B timing: terrain-probe.js)
let SEL_MARKS_FX=true;
function selMarkUniforms(u,C){
  let count=0;
  const marks=HOOK.selReplayMarks||PROG.selMarks;
  if(SEL_MARKS_FX&&marks?.length&&len(C)<SELENE.R+bodyTop(SELENE)+220){
    const eye=toPF(SELENE,mul(C,-1),simT),near=[];
    for(const m of marks){
      const v=sub(m.p,eye),d=dot(v,v);
      if(d<220*220)near.push({m,v,d})
    }
    near.sort((a,b)=>a.d-b.d);
    count=Math.min(near.length,16);
    if(count){
      const data=new Float32Array(4*count),strength=new Float32Array(count);
      for(let i=0;i<count;i++){
        const {m,v}=near[i];data.set([...v,m.r||-1],4*i);strength[i]=m.k
      }
      gl.uniform4fv(u['uSelMark[0]'],data);gl.uniform1fv(u['uSweep[0]'],strength)
    }
  }
  gl.uniform1i(u.uMarkCount,count)
}
function drawMoons(camW,R,U,Fw,tanX,tanY){const u=PMOON.u;let on=false;
  for(const b of BODIES){if(!b.parent)continue;const C=sub(bodyPos(b,simT),camW),dc=len(C),sel=b===SELENE,rel=sel&&!!selTex();if(dc<b.R&&!rel)continue;
    if(!on){on=true;gl.useProgram(PMOON.p);gl.uniform3fv(u.uR,R);gl.uniform3fv(u.uU,U);gl.uniform3fv(u.uF,Fw);gl.uniform3fv(u.uSun,SUN);gl.uniform2f(u.uTan,tanX,tanY);gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uPix,2*tanY/H);
      const Cp=mul(camW,-1),d=len(Cp);gl.uniform3fv(u.uPc,Cp);gl.uniform1f(u.uPcc,(d-TELLUS.R)*(d+TELLUS.R));gl.uniform1f(u.uPR,TELLUS.R);gl.uniform1f(u.uAR,TELLUS.R+TELLUS.atm);if(u.uTrL)gl.uniform1i(u.uTrL,13);gl.bindVertexArray(quadVAO)
      bindLunarDust(u);
      // The shadow clipmap is a 2D array on unit 7. Keep the 3D material on a separate unit.
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,ROCK_TEX);gl.uniform1i(u.uRock,6);gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(u.uRockHi,quality==='high'?1:0);
      selUniforms(u,camW);gl.uniform1i(u.uDepth,5);gl.uniform1f(u.uUseDepth,PDEPTH?1:0);gl.uniform1i(u.uSelD,4);gl.uniform1f(u.uSelDOn,SELD_RT.on?1:0)}   // (Q91) the sky's pre-pass depth (unit 5) and Selene's hits (unit 4) are still bound
    const th=b.lock||sel?bodyTheta(b,simT):0,mo=MOON_OCT.get(b)||MOON_OCT.get(NYX);
    gl.uniform3fv(u.uNc,C);gl.uniform1f(u.uNcc,(dc-b.R)*(dc+b.R));gl.uniform1f(u.uNR,b.R);gl.uniform3fv(u.uNalb,b.alb||[.15,.15,.15]);gl.uniform1f(u.uSel,sel?1:0);
    gl.uniform2f(u.uNrot,Math.cos(th),Math.sin(th));gl.uniform4fv(u.uNoct,rel?SEL_FINE:mo.oct);gl.uniform1f(u.uNa,rel?SEL_FINE_A:1);gl.uniform1f(u.uSelSh,SEL_SH);gl.uniform1f(u.uNs,mo.ns);gl.uniform1f(u.uNdt,GR_DT/(b.mu/(b.R*b.R)));
    if(sel)selMarkUniforms(u,C);
    gl.uniform3fv(u.uNdet,rotY(mul(C,-1),-th).map(x=>x-Math.round(x/1000)*1000));
    // Selene: added where the sky pass found it (its alpha), depth untouched; Nyx: opaque, depth-tested
    if(sel){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.DST_ALPHA,gl.ONE,gl.ZERO,gl.ONE);gl.depthFunc(gl.ALWAYS);gl.depthMask(false)}
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(sel){gl.disable(gl.BLEND);gl.depthFunc(gl.LESS);gl.depthMask(true)}}
  // the default framebuffer (no scene target) must not keep the sky's alpha: the page would show through
  if(!SCN.on){gl.colorMask(false,false,false,true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0)}}
// (Q374, PLAYTEST #11) the planets in the sky, for SKY_FS's planetsAt: each one's magnitude from Tellus at program time T
// (geometric albedo p, radius R, distances r from Helios and Δ from Tellus, a Lambert sphere's phase), m = −26.74 −
// 2.5 log10(p (R/Δ)² (TU/r)² Φ(α)), set on the stars' scale: their brightest (br 2.45) taken as m −1.5, so br =
// 2.45·10^(−0.4 (m + 1.5)), capped at 8 (Hesper at its best, ~m −5). Under br .02 a planet isn't drawn.
const PLANET_ALB={Hesper:.7,Enyo:.17,Astraea:.09,Hyperion:.5,Erebus:.5};
function planetSky(T){const out=[],tu=TU();
  for(const b of SYSTEM_BODIES){if(b.name==='Tellus')continue;const h=helioPos(b.name,T),q=fromTellus(b.name,T),r=len(h),D=len(q);
    const ca=dot(h,q)/(r*D),al=Math.acos(clamp(ca,-1,1)),Ph=(Math.sin(al)+(Math.PI-al)*ca)/Math.PI;if(Ph<=0)continue;
    const m=-26.74-2.5*Math.log10((PLANET_ALB[b.name]??.3)*(b.R/D)**2*(tu/r)**2*Ph),br=Math.min(8,2.45*10**(-0.4*(m+1.5)));if(br<.02)continue;
    const c=[1,3,5].map(i=>(parseInt(b.color.slice(i,i+2),16)/255)**2.2),cm=Math.max(...c);
    out.push({name:b.name,m,br,u:norm(q),c:c.map(x=>.35+.65*x/cm),px:.6+.45*Math.sqrt(Math.min(br,4))})}
  return out}
const smokeVAO=gl.createVertexArray(),smokeBuf=gl.createBuffer();gl.bindVertexArray(smokeVAO);gl.bindBuffer(gl.ARRAY_BUFFER,smokeBuf);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,32,28);gl.bindVertexArray(null);
const quadVAO=gl.createVertexArray();gl.bindVertexArray(quadVAO);{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)}
const lineVAO=gl.createVertexArray(),lineBuf=gl.createBuffer();gl.bindVertexArray(lineVAO);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,28,12);gl.bindVertexArray(null);
function makeMesh(arr){const data=new Float32Array(arr),vao=gl.createVertexArray(),b=gl.createBuffer(),B=VX*4;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,B,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,B,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,B,24);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.FLOAT,false,B,36);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,B,40);gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,2,gl.FLOAT,false,B,56);gl.bindVertexArray(null);
  return{vao,n:data.length/VX,free(){gl.deleteBuffer(b);gl.deleteVertexArray(vao)}}}
// vertex = position, normal, colour, material (colour arrays may carry the material as a 4th entry), then the part's own
// surface frame for the mesh shader's detail: (turns around the part's axis, height above its bottom, its nominal radius,
// its height) and (detail kind, part index). PK is the part being built; outside partShape it is PK0 (kind 0 = no detail).
const VX=16,PK0={o:[0,0,0],k:0,R:0,h:0,i:-1};let PK=PK0;
const KIND={tank:1,bell:2,pod:3,cone:4,dec:5,fins:6,sci:7,bio:8,ballast:9,chute:10,shield:11,adapt:12,rdec:13,collar:14,mount:15,rfin:6,cam:7,ant:7,rcs:15,gas:15,port:7,claw:15,core:7,bay:15,hab:16,lab:16,arm:15,beacon:15,rover:15,frame:7,comp:7};   // (Q396) frame, comp: kind 7, so their foil crinkles
// one vertex; u = turns around the part axis (lathe passes its own angle; otherwise it comes from the position)
function pv(out,P,N,c,u){if(u==null){u=Math.atan2(P[2]-PK.o[2],P[0]-PK.o[0])/6.2832;if(u<0)u+=1}
  out.push(P[0],P[1],P[2],N[0],N[1],N[2],c[0],c[1],c[2],c[3]||0,u,P[1]-PK.o[1],PK.R,PK.h,PK.k+32*(PK.sch||0)+256*(PK.hq||0)+16384*(PK.up||0),PK.i)}   // the school (×32), the maker's hue (×256, 10° steps) and the upper-stage flag (×16384, Q228) ride in the kind (Q102)
// surface of revolution around +Y; prof = [[r,y,rgb],...] bottom→top; per-vertex colour (duplicate a point for a hard band).
// Normals are smooth along the profile where two segments meet at under SMOOTH_DEG (a bell's or a nose's curve, BEAUTY
// B1.1, Q315), hard at real edges (a shoulder, a flange, a cap); a duplicated point for a colour band doesn't break them.
let SMOOTH_FX=true;const SMOOTH_DEG=24;
function latheN(prof){const N=[];for(let i=0;i<prof.length-1;i++){const[r0,y0]=prof[i],[r1,y1]=prof[i+1];const nr=y1-y0,ny=-(r1-r0),l=Math.hypot(nr,ny);N.push(l<1e-9?null:[nr/l,ny/l])}
  const c=Math.cos(SMOOTH_DEG*Math.PI/180),E=[];   // E[i] = [normal at the segment's start, at its end]
  for(let i=0;i<N.length;i++){if(!N[i]){E.push(null);continue}let a=N[i],b=N[i];
    if(SMOOTH_FX){let j=i-1;while(j>=0&&!N[j])j--;if(j>=0&&N[j][0]*N[i][0]+N[j][1]*N[i][1]>c){const m=[N[j][0]+N[i][0],N[j][1]+N[i][1]],l=Math.hypot(m[0],m[1]);a=[m[0]/l,m[1]/l]}
      j=i+1;while(j<N.length&&!N[j])j++;if(j<N.length&&N[j][0]*N[i][0]+N[j][1]*N[i][1]>c){const m=[N[j][0]+N[i][0],N[j][1]+N[i][1]],l=Math.hypot(m[0],m[1]);b=[m[0]/l,m[1]/l]}}
    E.push([a,b])}return E}
function lathe(out,prof,o=[0,0,0],seg=28,caps=[true,true]){const own=o[0]===PK.o[0]&&o[2]===PK.o[2],E=latheN(prof);
  const V=(r,y,a,[nr,ny],c)=>{const ca=Math.cos(a),sa=Math.sin(a);pv(out,[o[0]+r*ca,o[1]+y,o[2]+r*sa],[nr*ca,ny,nr*sa],c,own?a/6.2832:null)};
  for(let i=0;i<prof.length-1;i++){if(!E[i])continue;const[r0,y0,c0]=prof[i],[r1,y1,c1]=prof[i+1],[n0,n1]=E[i];
    for(let j=0;j<seg;j++){const a0=j/seg*6.2832,a1=(j+1)/seg*6.2832;
      V(r0,y0,a0,n0,c0);V(r1,y1,a0,n1,c1);V(r1,y1,a1,n1,c1);V(r0,y0,a0,n0,c0);V(r1,y1,a1,n1,c1);V(r0,y0,a1,n0,c0)}}
  const cap=(r,y,c,ny)=>{if(r<=0)return;for(let j=0;j<seg;j++){const a0=j/seg*6.2832,a1=(j+1)/seg*6.2832;
    V(0,y,(a0+a1)/2,[0,ny],c);V(r,y,a0,[0,ny],c);V(r,y,a1,[0,ny],c)}};
  if(caps[0])cap(prof[0][0],prof[0][1],prof[0][2],-1);const L=prof[prof.length-1];if(caps[1])cap(L[0],L[1],L[2],1)}
const C={W:[.86,.87,.88],D:[.16,.17,.19],G:[.55,.57,.6],O:[.85,.42,.12],K:[.36,.33,.31,1],Y:[.75,.6,.15],R:[.7,.12,.1],GL:[.05,.06,.08,4],CON:[.6,.59,.56,2],SH:[.35,.22,.12,2],
  BK:[.07,.07,.08],ST:[.5,.5,.52,1],AU:[.8,.6,.22,5],AG:[.78,.8,.84,5]};   // AG: silver foil (Q396), crinkled like the gold
function box(out,c,hx,hy,hz,col){for(const[ax,s]of[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){const n=[0,0,0];n[ax]=s;const h=[hx,hy,hz],u=(ax+1)%3,v=(ax+2)%3,P=(a,b)=>{const p=c.slice();p[ax]+=s*h[ax];p[u]+=a*h[u];p[v]+=b*h[v];return p};
  const q=[P(-1,-1),P(1,-1),P(1,1),P(-1,1)];for(const i of[0,1,2,0,2,3])pv(out,q[i],n,col)}}
function rbox(out,c,hx,hy,hz,col,phi){const a=[];box(a,[0,0,0],hx,hy,hz,col);for(let i=0;i<a.length;i+=VX){const P=rotY([a[i],a[i+1],a[i+2]],-phi),N=rotY([a[i+3],a[i+4],a[i+5]],-phi);
  out.push(P[0]+c[0],P[1]+c[1],P[2]+c[2],...N,...a.slice(i+6,i+VX))}}
// (Q565) a box of solar cells: as rbox, but kind SOLAR_K and, in the u/v slots, the position in metres from the corner of
// its broad face (its thinnest axis is the face's normal; v runs up when y isn't that axis), the face's width and height
// in the R/h slots; R = -1 on the box's narrow edges. No school or hue bits: a school's repaint must not touch the cells
const SOLAR_K=17;
function rboxUV(out,c,hx,hy,hz,col,phi){const a=[],H=[hx,hy,hz],t=H.indexOf(Math.min(hx,hy,hz)),va=t===1?2:1,ua=[0,1,2].find(i=>i!==t&&i!==va);box(a,[0,0,0],hx,hy,hz,col);
  for(let i=0;i<a.length;i+=VX){const P=rotY([a[i],a[i+1],a[i+2]],-phi),N=rotY([a[i+3],a[i+4],a[i+5]],-phi),broad=Math.abs(a[i+3+t])>.5;
    out.push(P[0]+c[0],P[1]+c[1],P[2]+c[2],...N,...a.slice(i+6,i+10),a[i+ua]+H[ua],a[i+va]+H[va],broad?2*H[ua]:-1,2*H[va],SOLAR_K,PK.i)}}
// a swept, tapered fin at angle a around the part axis: root chord ch on the hull (radius r0), tip chord ×0.45 flush with
// the trailing edge (the fin's bottom edge, y = 0, straight out from the hull); the leading edge is a bare-metal strip,
// the faces take the paint. (Q635) The fin has a section: a symmetric aerofoil (the NACA 00xx thickness law: a round
// nose, thickest 30 % back, a thin trailing edge), its thickest half-thickness t at the root falling to FIN_TIP·t at the
// tip, and flaring by opt.fl into the hull over the first few % of the span (a root fillet; opt.shoe paints that foot
// bare metal, a radial fin's mounting shoe). opt.flap: the steerable fin, drawn as a fixed fin with a hinged
// trailing-edge flap. The fin is cut FLAP_CH·ch above the trailing edge from FLAP_IN of the span out to the tip; the flap
// (a round nose on the hinge line, a wedge to the trailing edge, a control horn on each face) is a kind of its own,
// FLAP_K, which MESH_VS turns about the hinge (setMoves). The sim's plate is all-moving: the flap is how it is drawn.
// FIN_FX=false: the flat slab from before (A/B; its steerable plates stay put).
let FIN_FX=true;const FLAP_K=19,FLAP_CH=.24,FLAP_IN=.14,FLAP_GAP=.012,FLAP_GAIN=1.5,FIN_TIP=.4,FIN_XS=[0,.006,.025,.06,.12,.2,.3,.42,.56,.7,.85,1],FIN_US=[0,.05,FLAP_IN,.9,.965,1],FIN_RND=.11;   // along the span: close together at the root's flare, one straight run, then the tip's rounded leading corner (Q638: the last tenth of the span, the nose line dropping FIN_RND of the chord)
const finSec=x=>(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x)*10+.1*x;   // half-thickness along the chord (0 nose, 1 trailing edge), 1 at its thickest
function finShape(out,o,a,r0,sp,ch,t,col,opt={}){const ca=Math.cos(a),sa=Math.sin(a),P=(rr,y,s)=>[o[0]+rr*ca-s*sa,o[1]+y,o[2]+rr*sa+s*ca],N=(nr,ny,ns)=>[nr*ca-ns*sa,ny,nr*sa+ns*ca];
  const tri=(A,B,Cc,n,c)=>{pv(out,A,n,c);pv(out,B,n,c);pv(out,Cc,n,c)};
  if(!FIN_FX){const q=[[r0,0],[r0+sp,0],[r0+sp,ch*.45],[r0,ch]];
    for(const s of[-1,1]){const n=N(0,0,s),Q=q.map(([r,y])=>P(r,y,s*t));tri(Q[0],Q[1],Q[2],n,col);tri(Q[0],Q[2],Q[3],n,col)}
    for(let e=0;e<4;e++){const[r1,y1]=q[e],[r2,y2]=q[(e+1)%4],l=Math.hypot(r2-r1,y2-y1),n=N((y2-y1)/l,-(r2-r1)/l,0),c=e===2?C.ST:col;
      const A=P(r1,y1,-t),B=P(r2,y2,-t),Cc=P(r2,y2,t),D=P(r1,y1,t);tri(A,B,Cc,n,c);tri(A,Cc,D,n,c)}
    return}
  const fl=opt.fl??.6,flap=!!opt.flap,sink=opt.sink??.03,nx=FIN_XS.length,
    yLE=u=>{const w=clamp((u-.9)/.1,0,1);return ch*(1-.55*u-FIN_RND*(1-Math.sqrt(1-w*w)))},T=u=>t*(1-(1-FIN_TIP)*u)*(1+fl*Math.exp(-u/.045)),half=(u,x)=>T(u)*finSec(x),
    yh=FLAP_CH*ch,rho=u=>half(u,1-yh/yLE(u)),xEnd=(u,cut)=>cut?1-(yh+rho(u)+FLAP_GAP)/yLE(u):1,   // a cut section stops a gap ahead of the flap's nose
    L=(u,x,s)=>[r0+sp*u,yLE(u)*(1-x),s*half(u,x)],W=(u,x,s)=>P(r0+sp*u-(u<=0?sink:0),yLE(u)*(1-x),s*half(u,x)),   // the root station sits inside the hull's skin
    nrm=(u,x,s)=>{if(x<1e-6){const ua=Math.max(u-.004,0),ub=Math.min(u+.004,.997),dy=(yLE(ua)-yLE(ub))/(ub-ua)/sp,l=Math.hypot(dy,1);return N(dy/l,1/l,0)}   // the nose line: straight out of the plate's plane
      const e=1e-4,A=L(u,Math.max(x-e,1e-6),s),B=L(u,Math.min(x+e,1),s),Cc=L(Math.max(u-e,0),x,s),D=L(u+e,x,s);let n=norm(cross(sub(B,A),sub(D,Cc)));if(n[2]*s<0)n=mul(n,-1);return N(n[0],n[1],n[2])},
    quad=(A,B,Cc,D,n,c)=>{tri(A,B,Cc,n,c);tri(A,Cc,D,n,c)};
  for(let i=0;i<FIN_US.length-1;i++){const u0=FIN_US[i],u1=FIN_US[i+1],cut=flap&&u0>=FLAP_IN-1e-9,e0=xEnd(u0,cut),e1=xEnd(u1,cut);
    for(const s of[-1,1])for(let j=0;j<nx-1;j++){const xa=FIN_XS[j],xb=FIN_XS[j+1],c=j<3||opt.shoe&&u1<=.05+1e-9?C.ST:col,
        q=[[u0,xa*e0],[u1,xa*e1],[u1,xb*e1],[u0,xb*e0]];
      for(const k of[0,1,2,0,2,3])pv(out,W(q[k][0],q[k][1],s),nrm(q[k][0],q[k][1],s),c)}
    quad(W(u0,e0,-1),W(u1,e1,-1),W(u1,e1,1),W(u0,e0,1),N(0,-1,0),cut?C.D:col)}   // the trailing edge; on a cut section, the cove the flap's nose sits in
  const wall=(u,xa,xb,m,c)=>{for(let k=0;k<m;k++){const x0=xa+(xb-xa)*k/m,x1=xa+(xb-xa)*(k+1)/m;quad(W(u,x0,1),W(u,x0,-1),W(u,x1,-1),W(u,x1,1),N(1,0,0),c)}};
  if(opt.rib)for(const s of[-1,1])tube(out,W(.12,.3,s),W(.8,.3,s),.009,C.ST,6);   // a big plate's stiffener, half sunk in each face
  wall(1,0,xEnd(1,flap),8,col);   // the tip
  if(!flap)return;
  wall(FLAP_IN,xEnd(FLAP_IN,true),1,4,C.D);   // the inboard end of the cut-out
  const k0=PK.k,fc=opt.fcol||col,U=[FLAP_IN+FLAP_GAP/sp,1],   // (the flap's hinge and trailing edge are straight: one run)
    sec=u=>{const r=rho(u),tau=half(u,1),l=Math.hypot(r-tau,yh),S=[[0,tau,-(r-tau)/l,yh/l],[yh,r,-(r-tau)/l,yh/l]];   // [y, s, normal y, normal s]: a face, the nose round the hinge, the other face, the trailing edge
      for(let k=0;k<=8;k++){const g=Math.PI/2-k*Math.PI/8;S.push([yh+r*Math.cos(g),r*Math.sin(g),Math.cos(g),Math.sin(g)])}
      S.push([yh,-r,-(r-tau)/l,-yh/l],[0,-tau,-(r-tau)/l,-yh/l],[0,-tau,-1,0],[0,tau,-1,0]);return S},
    FP=(u,q)=>P(r0+sp*u,q[0],q[1]),FN=q=>N(0,q[2],q[3]),hard=k=>k===1||k===10||k===12;   // outline points where one face ends and the next begins
  for(const s of[-1,1]){const u=.24,y0=yh+rho(u)+FLAP_GAP,at=y=>P(r0+sp*u,y,s*half(u,1-y/yLE(u)));tube(out,at(y0+.01*ch),at(y0+.2*ch),.016*ch,C.D,6,true)}   // the actuator's fairing on the fin, ahead of each horn
  PK.k=FLAP_K;
  for(let i=0;i<U.length-1;i++){const A=sec(U[i]),B=sec(U[i+1]);
    for(let k=0;k<A.length-1;k++){if(hard(k))continue;for(const[S,u,q]of[[A,U[i],k],[B,U[i+1],k],[B,U[i+1],k+1],[A,U[i],k],[B,U[i+1],k+1],[A,U[i],k+1]])pv(out,FP(u,S[q]),FN(S[q]),fc)}}
  for(const[u,sg]of[[U[0],-1],[1,1]]){const S=sec(u),c=FP(u,[yh/2,0]),n=N(sg,0,0);for(let k=0;k<S.length-1;k++)if(!hard(k))tri(c,FP(u,S[k]),FP(u,S[k+1]),n,fc)}   // its two ends
  for(const s of[-1,1]){const u=.24,r=rho(u),tau=half(u,1),at=y=>P(r0+sp*u,y,s*(tau+(r-tau)*y/yh));tube(out,at(yh*.92),at(yh*.3),.011*ch,C.D,6,true)}   // the control horns
  PK.k=k0}
// One shape per kind of fin, built once at the origin and turned into place for each plate (a ship rebuilds its whole mesh
// at every builder edit and staging, and a ring is four of these).
const FIN_T=new Map();
function fin(out,o,a,r0,sp,ch,t,col,opt={}){if(!FIN_FX)return finShape(out,o,a,r0,sp,ch,t,col,opt);
  const key=[r0,sp,ch,t,col,opt.fcol||'',opt.fl??'',opt.sink??'',+!!opt.flap,+!!opt.shoe,+!!opt.rib].join();let T=FIN_T.get(key);
  if(!T){const pk=PK;PK={...PK0};T=[];try{finShape(T,[0,0,0],0,r0,sp,ch,t,col,opt)}finally{PK=pk}FIN_T.set(key,T)}
  const ca=Math.cos(a),sa=Math.sin(a),k0=PK.k;
  for(let i=0;i<T.length;i+=VX){PK.k=T[i+14]===FLAP_K?FLAP_K:k0;
    pv(out,[o[0]+T[i]*ca-T[i+2]*sa,o[1]+T[i+1],o[2]+T[i]*sa+T[i+2]*ca],[T[i+3]*ca-T[i+5]*sa,T[i+4],T[i+3]*sa+T[i+5]*ca],[T[i+6],T[i+7],T[i+8],T[i+9]])}
  PK.k=k0}
// station trim: yellow handrails along the hull at the given angles, on standoffs (the crew's way along the outside)
function stationTrim(out,x,y,z,h,angs){const HR=[.85,.65,.12];for(const a of angs){const c=Math.cos(a),sn=Math.sin(a),P=(r,yy)=>[x+c*r,y+yy,z+sn*r];
  tube(out,P(.7,.35),P(.7,h-.35),.018,HR,6);for(let yy=.35;yy<=h-.34;yy+=.6)tube(out,P(.625,yy),P(.7,yy),.012,HR,4)}}
// a round window on the hull: a dark frame, glass, eight bolts (the lab's science window)
function labWindow(out,x,y,z,yy,a){const c=Math.cos(a),sn=Math.sin(a);rbox(out,[x+c*.632,y+yy,z+sn*.632],.012,.16,.16,C.D,a);rbox(out,[x+c*.642,y+yy,z+sn*.642],.008,.12,.12,C.GL,a);
  for(let k=0;k<8;k++){const t=k*Math.PI/4,dy=Math.cos(t)*.14,ds=Math.sin(t)*.14;rbox(out,[x+c*.646-sn*ds,y+yy+dy,z+sn*.646+c*ds],.008,.012,.012,[.5,.5,.52,1],a)}}
function partShape(out,p){
  // (Q618) a part mounted on a frame: drawn in its own frame (a stack part up +Y from its base, a surface part's outer side
  // +X, centred on its foot), then turned and moved onto its foot
  if(p.pose){const a=[],q=p.pose.q,f=p.pose.f;partShape(a,{...p,pose:null,pos:[0,0,0],y0:p.pose.sf?-p.h/2:0,phi:0});
    for(let i=0;i<a.length;i+=VX){const P=qrot(q,[a[i],a[i+1],a[i+2]]),N=qrot(q,[a[i+3],a[i+4],a[i+5]]);out.push(P[0]+f[0],P[1]+f[1],P[2]+f[2],N[0],N[1],N[2]);for(let k=6;k<VX;k++)out.push(a[i+k])}
    const bk=p.pose.bk;if(bk&&len(bk)>.004){const r=clamp(.25*(p.d.r||.05),.012,.03);tube(out,sub(f,bk),f,r,C.G,8,true);tube(out,sub(f,mul(bk,1.02)),sub(f,mul(bk,.96)),r*2.2,C.D,10,true)}   // (Q619) the bracket a tilted part stands on, its foot plate on the frame
    return}
  if(p.d.sc){const a=[],k=p.d.sc;partShape(a,{...p,d:PARTS[p.d.base],y0:0,pos:[0,0,0]});
    for(let i=0;i<a.length;i+=VX)out.push(a[i]*k+p.pos[0],a[i+1]*k+p.y0,a[i+2]*k+p.pos[2],a[i+3],a[i+4],a[i+5],a[i+6],a[i+7],a[i+8],a[i+9],a[i+10],a[i+11]*k,a[i+12]*k,a[i+13]*k,a[i+14],a[i+15]);return}
  const d=p.d,sch=partSchool(p);PK={o:[p.pos[0],p.y0,p.pos[2]],k:KIND[d.kind]||KIND[d.key]||0,R:d.r,h:d.h,i:p.i??-1,sch,hq:partHue(p),up:sch>=2&&UPPER&&UPPER.has(p)?1:0};partBody(out,p);PK=PK0}
// ---- hardware schools (QUEUE Q102; NOTES § "Hardware schools in the game: the plan"). A part draws in its maker's school:
// the seller's when it was bought abroad (sourceOf), else the program's. Built: Cape (0, today's look), Steppe (1), and
// Arsenal (2), Coastal (3), Mountain (4), Isle (5) (Q228). Their pads and signature designs are still Cape's (steps 6–7). A power's school is drawn once from POWERS.md's
// affinity weights, seeded by the world and the power, so it never changes. SCHOOL_FORCE (tester, views) overrides.
const SCHOOL_IDS={cape:0,steppe:1,arsenal:2,coastal:3,mountain:4,isle:5},SCHOOL_AFF={openSuper:{cape:.6,coastal:.2,mountain:.2},closedSuper:{steppe:.7,arsenal:.3},
  rising:{arsenal:.4,mountain:.4,steppe:.2},frugal:{coastal:.5,mountain:.3,isle:.2},security:{arsenal:.6,steppe:.3,mountain:.1}};
let SCHOOL_FORCE=null;
function schoolOf(i){if(typeof POWERS==='undefined'||!POWERS[i])return 0;if(POWERS[i].school&&!(i===0&&PROG.homeArch&&PROG.homeArch!==POWERS[0].arch))return SCHOOL_IDS[POWERS[i].school]??0;/* the SIM's school (economy, Q103): one source of truth */const aff=SCHOOL_AFF[typeof archOf==='function'?archOf(i):POWERS[i].arch];if(!aff)return 0;   // a resource state has none: its parts are its sellers'
  const R=rng(WSEED*7907+i*131+17),x=R()*Object.values(aff).reduce((a,b)=>a+b,0);let acc=0;for(const k in aff){acc+=aff[k];if(x<acc)return SCHOOL_IDS[k]??0}return 0}
function partMaker(p){try{const src=typeof sourceOf==='function'&&p.d?sourceOf(p.d.base||p.d.key):null;return src&&src.how==='import'?src.from:HOME}catch(e){return 0}}
function partSchool(p){if(SCHOOL_FORCE!=null)return SCHOOL_FORCE;return schoolOf(partMaker(p))}
// the livery's hue (POWERS.md § Livery): the maker's own colour, in 10° steps, for the school's accent and the roundel
function partHue(p){const i=partMaker(p);return typeof POWERS!=='undefined'&&POWERS[i]?Math.round((POWERS[i].hue||0)/10)%36:2}
// an engine: the bell (exit → throat) gets kind 'bell' with R = its exit radius and h = the throat height; the rest is the
// mount. Big engines carry a turbopump beside the throat, its exhaust duct running down into the bell wall.
// The bell's contour (BEAUTY B1.1, Q315): Rao's thrust-optimised parabola, a quadratic Bézier from the throat to the exit
// lip, tangent at the lip at θe and through a control point at height f of the bell (from the lip), so it opens fast
// below the throat and runs nearly straight at the exit. Per family [f, θe°]: a vacuum engine flares hardest; boosters
// stay slimmer. Drawing only: the sim's outline (PARTS prof) and the exit radius are unchanged. BELL_FX = false: the cone.
let BELL_FX=true;const BELL_RAO={wren:[.55,12],sparrow:[.6,10],petrel:[.72,8],kestrel:[.6,9],condor:[.62,7]};
function raoBell(re,rt,yt,f,te,c0,c1,n=7){const yc=f*yt,rc=re-Math.tan(te*Math.PI/180)*yc,P=[];
  for(let i=0;i<=n;i++){const t=i/n,a=(1-t)*(1-t),b=2*t*(1-t),c=t*t;   // the colour (and material) blends lip → throat, as the two-point bell's did
    P.push([a*re+b*rc+c*rt,b*yc+c*yt,[0,1,2,3].map(k=>(c0[k]||0)*(1-t)+(c1[k]||0)*t)])}return P}
// (Q350) a part's outline as drawn: an engine's straight bell (PARTS prof, the sim's) swapped for the Rao curve `engine`
// lathes, which bulges up to a few cm past it, so a click on the bell's edge picks it (hitPart) and the vapor's profile
// sees it. Other parts: their prof. Cached per part definition; the sim's aero keeps prof (its tape is the physics')
const DRAWN_PR=new Map();
function drawnProf(d){const pr=d.prof;if(!pr||d.kind!=='engine'||!BELL_FX)return pr;let o=DRAWN_PR.get(d);if(o)return o;
  let ti=0;for(let i=1;i<pr.length;i++)if(pr[i][0]<pr[ti][0])ti=i;const RB=BELL_RAO[d.base||d.key];
  o=RB&&ti===1?[...raoBell(pr[0][0],pr[1][0],pr[1][1],RB[0],RB[1],[],[]).map(q=>[q[0],q[1]]),...pr.slice(2).map(q=>[q[0],q[1]])]:pr;DRAWN_PR.set(d,o);return o}
// (Q638, the rest of BEAUTY B1.5) an engine's plumbing, from its own outline. On the bell, turning with it (kind
// FIT_K, which MESH_VS's mode 1 moves as it moves the bell): a fuel manifold ring a third of the way up from the lip and
// two downcomers feeding it from the chamber. On the mount, fixed: two gimbal actuators a quarter turn apart, from the
// thrust structure's cone down to brackets on the bell (the brackets turn; a full swing moves them a few cm against the
// rods). Sizes follow the throat. PLUMB_FX = false: none (A/B).
let PLUMB_FX=true;const FIT_K=20;
function enginePlumbing(out,p,prof,ti,o,K){const[rt,yt]=prof[ti],re=prof[0][0],RB=BELL_RAO[p.d.base||p.d.key];if(yt<.2||prof.length<ti+2)return;
  const bell=BELL_FX&&RB&&ti===1?raoBell(re,rt,yt,RB[0],RB[1],[0,0,0],[0,0,0]):prof.slice(0,ti+1),   // exit → throat
    rAt=y=>{for(let i=0;i<bell.length-1;i++){const[r0,y0]=bell[i],[r1,y1]=bell[i+1];if(y<=y1+1e-9)return r0+(r1-r0)*(y-y0)/Math.max(y1-y0,1e-9)}return rt},
    cone=prof.slice(ti),cAt=y=>{for(let i=0;i<cone.length-1;i++){const[r0,y0]=cone[i],[r1,y1]=cone[i+1];if(y<=y1+1e-9)return r0+(r1-r0)*(y-y0)/Math.max(y1-y0,1e-9)}return cone[cone.length-1][0]},
    k=clamp(rt/.22,.45,1.4),P=(a,r,y)=>[o[0]+Math.cos(a)*r,o[1]+y,o[2]+Math.sin(a)*r],ST=C.ST,DK=C.D;
  PK={...K,k:FIT_K,R:re,h:yt};
  const ym=yt*.36,rm=rAt(ym)+.034*k,NT=14;   // the manifold: a ring of short tubes
  for(let j=0;j<NT;j++)tube(out,P(j/NT*6.2832,rm,ym),P((j+1)/NT*6.2832,rm,ym),.03*k,ST,5);
  for(const a of[.785,3.927]){const y1=yt*.97,y2=(ym+yt)/2;   // the downcomers, hugging the bell
    tube(out,P(a,rAt(y1)+.05*k,y1),P(a,rAt(y2)+.045*k,y2),.022*k,ST,5);tube(out,P(a,rAt(y2)+.045*k,y2),P(a,rm,ym+.01),.022*k,ST,5)}
  const yb=yt*.7,rb=rAt(yb)+.02*k,yc=yt+(cone[cone.length-1][1]-yt)*.5,rc=cAt(yc)-.01;
  for(const a of[1.5708,3.1416])tube(out,P(a,rb,yb+.03*k),P(a,rb,yb-.03*k),.035*k,DK,6,true);   // the actuators' brackets
  PK={...K,k:KIND.mount};
  for(const a of[1.5708,3.1416]){const A=P(a,rc,yc),B=P(a,rb+.035*k,yb),M=add(A,mul(sub(B,A),.6));   // the actuators: a body, then its rod
    tube(out,A,M,.034*k,DK,6,true);tube(out,M,B,.016*k,ST,5)}}
function engine(out,p,prof,o){let ti=0;for(let i=1;i<prof.length;i++)if(prof[i][0]<prof[ti][0])ti=i;const K=PK,[rt,yt]=prof[ti];
  PK={...K,k:KIND.bell,R:prof[0][0],h:yt};const RB=BELL_RAO[p.d.base||p.d.key];
  lathe(out,BELL_FX&&RB&&ti===1?raoBell(prof[0][0],rt,yt,RB[0],RB[1],prof[0][2],prof[1][2]):prof.slice(0,ti+1),o,32,[false,false]);
  PK={...K,k:KIND.mount};lathe(out,prof.slice(ti),o,28,[false,true]);
  if(PLUMB_FX)enginePlumbing(out,p,prof,ti,o,K);
  if(p.d.thrust>=200){const px=o[0]+rt+.15,pz=o[2],G=C.ST;
    lathe(out,[[0,yt-.08,G],[.07,yt-.06,G],[.09,yt,G],[.09,yt+.22,G],[.06,yt+.26,G],[0,yt+.27,G]],[px,o[1],pz],12,[false,false]);
    lathe(out,[[.035,yt*.55,C.K],[.035,yt-.05,C.K]],[px,o[1],pz],8,[false,false]);
    lathe(out,[[.05,yt+.02,G],[.05,yt+.16,G]],[o[0]-rt-.08,o[1],o[2]],10,[true,true])}
  PK=K}
// one roof half of a cargo bay: a quarter-dome on side sd (±x), swung by th about its hinge on the rim; two-sided
// (Q24) the inside is grey insulation, so a half mid-swing reads as a door, not a white eggshell; hinge brackets on the rim
function bayDoor(out,o,R,top,H,sd,th,col,trim){const c=Math.cos(th),sn=Math.sin(th),nu=6,na=12,cin=[.36,.37,.39,1];
  const P=(u,a,inset=0)=>{const r=(R-inset)*Math.cos(u*Math.PI/2),yy=(H-inset)*Math.sin(u*Math.PI/2),dx=r*Math.cos(a)-R,dy=yy;   // in the half's own frame (x toward its hinge)
    return[o[0]+sd*(R+dx*c+dy*sn),o[1]+top-dx*sn+dy*c,o[2]+r*Math.sin(a)]};
  for(let i=0;i<nu;i++)for(let j=0;j<na;j++){const u0=i/nu,u1=(i+1)/nu,a0=-Math.PI/2+j/na*Math.PI,a1=-Math.PI/2+(j+1)/na*Math.PI,A=P(u0,a0),B=P(u1,a0),Cc=P(u1,a1),D=P(u0,a1);
    let n=norm(cross(sub(B,A),sub(D,A)));if(sd<0)n=mul(n,-1);for(const[x,y,z]of[[A,B,Cc],[A,Cc,D]]){pv(out,x,n,col);pv(out,y,n,col);pv(out,z,n,col);
      if(!trim){pv(out,z,mul(n,-1),cin);pv(out,y,mul(n,-1),cin);pv(out,x,mul(n,-1),cin)}
    }
    // A separate liner on the detailed doors avoids coincident faces. The painted lip follows the hinge.
    if(trim){
      const ni=mul(n,-1),A=P(u0,a0,.016),B=P(u1,a0,.016),C=P(u1,a1,.016),D=P(u0,a1,.016);
      for(const v of [C,B,A,D,C,A])pv(out,v,ni,cin);
      if(!j||j===na-1){
        const a=j?a1:a0;
        tube(out,P(u0,a),P(u1,a),.014,trim.edge,6);
      }
    }
  }
  if(trim){
    const h=o[1]+top,X=o[0]+sd*R,z=o[2];
    tube(out,[X,h,z-.51],[X,h,z+.51],.034,trim.metal,10,true);
    for(const dz of [-.44,0,.44]){
      const r=Math.sqrt(R*R-dz*dz);
      box(out,[o[0]+sd*(r+R)*.5,h-.054,z+dz],(R-r)*.5+.039,.059,.066,trim.edge);
      tube(out,[X,h,z+dz-.062],[X,h,z+dz+.062],.052,trim.accent,10,true);
    }
    return;
  }
  for(const zz of[-.55,0,.55])rbox(out,[o[0]+sd*(R+.02),o[1]+top+.02,o[2]+zz*R],.04,.05,.07,C.D,0)}
// a lathe over part of the turn (a0..a1), both faces: a payload fairing's shell cut away in the Assembly, or one of its
// halves falling away (vehicle, Q337); the inside is grey insulation
function latheArc(out,prof,o,a0,a1,cOut,cIn,seg=20){const own=o[0]===PK.o[0]&&o[2]===PK.o[2];
  const V=(r,y,a,nr,ny,c)=>{const ca=Math.cos(a),sa=Math.sin(a);pv(out,[o[0]+r*ca,o[1]+y,o[2]+r*sa],[nr*ca,ny,nr*sa],c,own?a/6.2832:null)};
  for(let i=0;i<prof.length-1;i++){const[r0,y0]=prof[i],[r1,y1]=prof[i+1];let nr=y1-y0,ny=-(r1-r0);const l=Math.hypot(nr,ny);if(l<1e-9)continue;nr/=l;ny/=l;
    for(let j=0;j<seg;j++){const b0=a0+(a1-a0)*j/seg,b1=a0+(a1-a0)*(j+1)/seg,q0=Math.max(r0-.02,0),q1=Math.max(r1-.02,0);
      V(r0,y0,b0,nr,ny,cOut);V(r1,y1,b0,nr,ny,cOut);V(r1,y1,b1,nr,ny,cOut);V(r0,y0,b0,nr,ny,cOut);V(r1,y1,b1,nr,ny,cOut);V(r0,y0,b1,nr,ny,cOut);
      V(q0,y0,b0,-nr,-ny,cIn);V(q1,y1,b1,-nr,-ny,cIn);V(q1,y1,b0,-nr,-ny,cIn);V(q0,y0,b0,-nr,-ny,cIn);V(q0,y0,b1,-nr,-ny,cIn);V(q1,y1,b1,-nr,-ny,cIn)}}}
// a tangent ogive nose (BEAUTY B1.1, Q315): radius R at its base, tangent to the hull there, a point at height L; painted
// c0 below yb, c1 above (the scorched tip), 8 points. OGIVE_FX = false: the old faceted cone.
let OGIVE_FX=true;
function ogive(R,L,yb,c0,c1){const rho=(R*R+L*L)/(2*R),r=y=>Math.max(0,Math.sqrt(Math.max(rho*rho-y*y,0))+R-rho),P=[];
  for(const y of[0,.3,.6,.85,1.05,yb])P.push([r(y),y,c0]);P.push([r(yb),yb,c1]);for(const y of[1.42,1.53,L])P.push([r(y),y,c1]);return P}
// (Q396) the fairing's two separation rails, along the seams between its halves (angles 0 and π), a hair proud of the shell
function fairSeams(out,pr,o){for(const a of[0,Math.PI]){const c=Math.cos(a),sn=Math.sin(a);for(let i=0;i+1<pr.length;i++){const[r0,y0]=pr[i],[r1,y1]=pr[i+1];if(r0<.05&&r1<.05)continue;
  tube(out,[o[0]+c*(r0+.008),o[1]+y0,o[2]+sn*(r0+.008)],[o[0]+c*(r1+.008),o[1]+y1,o[2]+sn*(r1+.008)],.014,C.D,4)}}}
// (Q411) folding parts move: the sim stamps p.depT when a wing, boom antenna or leg starts out or back (wingOp, legOp, as
// doorT for bay doors), and the drawing follows its fraction in sim time, so it pauses and warps with the game: a wing's
// boom slides out and its panels unfold one after another (4 s), a boom antenna swings up and out, then extends (3 s), a
// leg swings down (1.6 s). No stamp (set in the Assembly, a loaded save): at once. 0 stowed … 1 out
const DEP_S={wing:6,ant:3,leg:1.6};   // (Q565, Caio) the wing 4 → 6 s, its panels opening together
function depF(p){const on=!!p.dep;if(p.depT==null)return on?1:0;const T=p.d.kind==='leg'?DEP_S.leg:p.d.wing?DEP_S.wing:DEP_S.ant,f=clamp((simT-p.depT)/T,0,1);return on?f:1-f}
const depKey=s=>s?s.parts.filter(p=>p.on&&p.depT!=null).map(p=>Math.round(depF(p)*40)).join():'';
function partBody(out,p){
  const d=p.d,y=p.y0,x=p.pos[0],z=p.pos[2],o=[x,y,z],h=d.h;
  switch(d.key){
    case'cone':lathe(out,OGIVE_FX?ogive(.625,1.6,1.25,C.W,C.D):[[.625,0,C.W],[.6,.3,C.W],[.5,.75,C.W],[.3,1.25,C.W],[.3,1.25,C.D],[0,1.6,C.D]],o);break;
    case'fins':case'cfins':lathe(out,[[.625,0,C.D],[.625,.9,C.D]],o);{const sp=d.span,ch=d.chord;
      for(let i=0;i<4;i++)fin(out,o,i*Math.PI/2,R0,sp,ch,.035,i%2?C.BK:C.W,{flap:!!d.ctl,fcol:i%2?C.W:C.BK})}break;
    case'rdec':{
      const a=p.phi||0,g=.125*VEHICLE_ART.spread(p),k=PK.k;
      PK.k=GREEBLE_K;
      for(const s of [-1,1]){
        rbox(out,[x+s*g*Math.cos(a),y+h/2,z+s*g*Math.sin(a)],.026,.19,.14,C.D,a);
        rbox(out,[x,y+h/2+s*.119,z],g,.039,.119,C.ST,a);
      }
      PK.k=k;break;
    }
    // reaction wheel (Q23): a squat machined housing between bolted flanges, a gold-foil band, four motor pods
    case'rwheel':lathe(out,[[.625,0,C.D],[.625,.035,C.D],[.6,.035,C.ST],[.6,.1,C.ST],[.6,.1,C.AU],[.6,.2,C.AU],[.6,.2,C.ST],[.6,.265,C.ST],[.625,.265,C.D],[.625,.3,C.D]],o);
      for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;rbox(out,[x+Math.cos(a)*.63,y+h/2,z+Math.sin(a)*.63],.035,.07,.06,C.D,a)}break;
    // (Q396) the root doubler grows with the fin's size (0.9 / 1.35 / 2 m, Q348), and the bigger plates carry a stiffener
    // rib along their span on both faces
    // (Q635) the doubler is the fin's own foot now, flaring into a bare-metal shoe (fin's opt.fl, opt.shoe); the stiffener a
    // bead along the section's thickest line (opt.rib); a steerable fin carries its flap (opt.flap)
    case'rfin':case'cfin':{const k=d.span/.9,bk=(p.i||0)%2;fin(out,o,p.phi,0,d.span,h,.035*Math.min(k,1.4),bk?C.BK:C.W,{fl:1,shoe:true,rib:k>1.2,flap:!!d.ctl,fcol:bk?C.W:C.BK})}break;
    // docking port: a bolted collar, the capture ring, a probe on the axis, three radial guide vanes and three latches
    case'port':lathe(out,[[.625,0,C.D],[.625,.14,C.D],[.625,.14,C.ST],[.5,.2,C.ST],[.5,.3,C.W],[.46,.3,C.D],[.46,.27,C.D]],o,32,[true,false]);
      tube(out,[x,y+.27,z],[x,y+.44,z],.035,C.ST,10,false);lathe(out,[[.035,0,C.ST],[.05,.03,C.ST],[0,.07,C.ST]],[x,y+.44,z],10,[false,false]);
      for(let k=0;k<3;k++){const a=k*2.0944;fin(out,[x,y+.27,z],a,.3,.16,.16,.012,C.Y);
        const b=a+1.0472;box(out,[x+Math.cos(b)*.48,y+.31,z+Math.sin(b)*.48],.03,.025,.03,C.D)}break;
    // claw: a drive housing with a bolted base flange and a hazard band, a turntable, and three jointed fingers (a
    // hinge knuckle at the base and the elbow, a hydraulic ram along each, rubber-padded tips) around a dark contact plate
    case'rport':{const n=[Math.cos(p.phi),0,Math.sin(p.phi)],qr=qFromTo([0,1,0],n),B=[x,y+h/2,z],a=[];   // built along +Y, then turned to face out
      lathe(a,[[d.r,0,C.D],[d.r,.16,C.G],[.4,.2,C.G],[.4,d.depth,C.W]],[0,0,0],28,[false,true]);
      for(let i=0;i<a.length;i+=VX){const P=add(B,qrot(qr,[a[i],a[i+1],a[i+2]])),N=qrot(qr,[a[i+3],a[i+4],a[i+5]]);a[i]=P[0];a[i+1]=P[1];a[i+2]=P[2];a[i+3]=N[0];a[i+4]=N[1];a[i+5]=N[2]}
      for(const v of a)out.push(v)}break;
    case'beacon':lathe(out,[[.3,0,C.D],[.3,.08,C.D],[.08,.1,C.G],[.05,.5,C.G],[0,.55,C.G]],o);box(out,[x,y+.57,z],.04,.04,.04,[1,.2,.1]);break;
     case'rvfold':{const n=[Math.cos(p.phi),0,Math.sin(p.phi)],tg=[-n[2],0,n[0]];for(const s of[-1,1])rbox(out,[x+n[0]*.03+tg[0]*s*.5,y+h/2,z+n[2]*.03+tg[2]*s*.5],.03,h/2,.04,C.ST,p.phi);
       if(!p.rvOut&&p.dn&&p.dn.rvd){rbox(out,[x+n[0]*.21,y+h/2,z+n[2]*.21],.18,h/2-.05,.52,C.AU,p.phi);
         for(const a of[.27,.73])for(const s of[-1,1])rbox(out,[x+n[0]*.41+tg[0]*s*.27,y+h*a,z+n[2]*.41+tg[2]*s*.27],.025,.2,.2,C.BK,p.phi)}}break;
     case'rvdeck':lathe(out,[[d.r,0,C.D],[d.r,.3,C.ST]],o,32);for(const s of[-1,1])box(out,[x+s*(d.r-.08),y+1,z],.05,.7,.5,C.G);
       if(!p.rvOut&&p.dn&&p.dn.rvd)rvOnDeck(out,p.dn.rvd,[x,y+.3,z]);break;
    case'arm':{const n=[Math.cos(p.phi),0,Math.sin(p.phi)];rbox(out,[x+n[0]*.1,y+h/2,z+n[2]*.1],.1,.32,.3,C.G,p.phi);   // the base plate, a turret, its drive ring
      tube(out,[x+n[0]*.2,y+h/2,z+n[2]*.2],[x+n[0]*.36,y+h/2,z+n[2]*.36],.13,C.W,14,true);tube(out,[x+n[0]*.24,y+h/2,z+n[2]*.24],[x+n[0]*.28,y+h/2,z+n[2]*.28],.145,C.D,14,true)}break;
    case'hab':lathe(out,[[.6,0,C.D],[.625,.03,C.D],[.625,.1,C.D],[.625,.1,C.W],[.625,3.1,C.W],[.625,3.1,C.D],[.625,3.17,C.D],[.6,3.2,C.D]],o);
      for(let k=0;k<6;k++){const a=k*Math.PI/3+.3;rbox(out,[x+Math.cos(a)*.632,y+1.9,z+Math.sin(a)*.632],.012,.13,.1,C.D,a);rbox(out,[x+Math.cos(a)*.64,y+1.9,z+Math.sin(a)*.64],.01,.1,.075,C.GL,a)}   // portholes in dark frames
      stationTrim(out,x,y,z,3.2,[.3+Math.PI/6,.3+Math.PI*7/6]);
      for(const s2 of[1,-1]){const a=.3+Math.PI/2*s2;rbox(out,[x+Math.cos(a)*.72,y+1.1,z+Math.sin(a)*.72],.012,.7,.3,[.9,.9,.92,1],a);   // radiators on standoffs
        tube(out,[x+Math.cos(a)*.62,y+.6,z+Math.sin(a)*.62],[x+Math.cos(a)*.71,y+.6,z+Math.sin(a)*.71],.02,C.ST,4);tube(out,[x+Math.cos(a)*.62,y+1.6,z+Math.sin(a)*.62],[x+Math.cos(a)*.71,y+1.6,z+Math.sin(a)*.71],.02,C.ST,4)}
      break;
    case'lab':lathe(out,[[.6,0,C.D],[.625,.03,C.D],[.625,.1,C.D],[.625,.1,C.W],[.625,1.2,C.W],[.625,1.2,C.AU],[.625,2.0,C.AU],[.625,2.0,C.W],[.625,3.1,C.W],[.625,3.1,C.D],[.625,3.17,C.D],[.6,3.2,C.D]],o);
      labWindow(out,x,y,z,2.6,1.2);stationTrim(out,x,y,z,3.2,[.6,.6+Math.PI]);
      for(let k=0;k<3;k++){const a=2.3+k*.45;rbox(out,[x+Math.cos(a)*.7,y+1.6,z+Math.sin(a)*.7],.07,.12+.05*k,.09,k%2?C.ST:[.62,.63,.6],a)}   // external experiment boxes on the gold band
      break;
    case'bay':{const top=h+d.bayL,th=doorF(p)*1.75;
      lathe(out,[[d.r,0,C.W],[d.r,top,C.W],[d.r,top,C.G],[d.bayIn,top,C.G],[d.bayIn,h,C.D],[0,h,C.D]],o,32,[true,false]);
      for(const sd of[1,-1])bayDoor(out,o,d.r,top,d.roofH,sd,th,C.W)}break;
    // probe core: a guidance and avionics ring, foil between bolted rings; four equipment boxes on the band (two with
    // thermal louvers), a sun sensor, a status lamp, and two whip antennas on the top ring
    case'core':lathe(out,[[.625,0,C.D],[.625,.04,C.D],[.6,.04,C.AU],[.6,.21,C.AU],[.625,.21,C.D],[.625,.25,C.D]],o);
      for(let k=0;k<4;k++){const a=.4+k*Math.PI/2,c=Math.cos(a),sn=Math.sin(a),P=r=>[x+c*r,y+.125,z+sn*r];
        rbox(out,P(.63),.035,.06,.09,k%2?[.62,.63,.6]:C.ST,a);
        if(k%2)for(let j=-2;j<=2;j++)rbox(out,[x+c*.668,y+.125+j*.022,z+sn*.668],.004,.006,.08,C.D,a)}
      rbox(out,[x+Math.cos(1.17)*.635,y+.2,z+Math.sin(1.17)*.635],.02,.02,.02,C.BK,1.17);
      box(out,[x+Math.cos(2.7)*.63,y+.06,z+Math.sin(2.7)*.63],.012,.012,.012,[.9,.25,.15]);
      for(const a of[.9,4.04]){const c=Math.cos(a),sn=Math.sin(a);tube(out,[x+c*.6,y+.24,z+sn*.6],[x+c*.82,y+.6,z+sn*.82],.006,C.D,4)}break;
    case'claw':lathe(out,[[.35,0,C.D],[.35,.04,C.D],[.35,.04,C.ST],[.35,.15,C.ST],[.35,.15,C.Y],[.35,.22,C.Y],[.3,.25,C.ST],[.24,.27,C.ST],[.24,.3,C.D]],o);
      lathe(out,[[.17,.3,C.BK],[.17,.31,C.BK]],o,24,[false,true]);
      for(let k=0;k<3;k++){const a=k*2.0944,c=Math.cos(a),sn=Math.sin(a),P=(r,yy)=>[x+c*r,y+yy,z+sn*r],t=[-sn,0,c],J=(r,yy)=>tube(out,madd(P(r,yy),t,-.045),madd(P(r,yy),t,.045),.035,C.ST,8,true);
        J(.22,.28);J(.3,.45);tube(out,P(.22,.28),P(.3,.45),.032,C.D,6,false);tube(out,P(.3,.45),P(.15,.545),.027,C.D,6,false);
        tube(out,P(.16,.29),P(.27,.41),.012,[.75,.76,.78,1],6,false);box(out,P(.14,.55),.025,.012,.025,C.BK)}break;
    case'rcs':{const n=[Math.cos(p.phi),0,Math.sin(p.phi)],t=[-n[2],0,n[0]],e=[x+n[0]*RCS_OFF,y+h/2,z+n[2]*RCS_OFF];
      // an outrigger and a housing at the nozzle cluster; four little bells (throat, flared exit, heat-tinted lip) on the thrust axes
      rbox(out,[x+n[0]*d.off,y+h/2,z+n[2]*d.off],d.off,.05,.045,C.ST,p.phi);rbox(out,e,.035,.035,.035,C.G,p.phi);
      for(const dd of[[0,1,0],[0,-1,0],t,mul(t,-1)]){tube(out,madd(e,dd,-.03),madd(e,dd,-.05),.011,C.K,6,false);tube(out,madd(e,dd,-.05),madd(e,dd,-.075),.02,C.K,8,false);
        tube(out,madd(e,dd,-.072),madd(e,dd,-.077),.022,[.55,.36,.24,1],8,false)}}break;
    // gas bottle: painted, a green service band, two straps, a valve and regulator on top, a feed line to the hull
    case'gas':{const B=[.78,.79,.8],GN=[.16,.42,.22],c=[x+Math.cos(p.phi)*d.off,y,z+Math.sin(p.phi)*d.off];
      lathe(out,[[0,0,B],[.11,.03,B],[.17,.12,B],[.17,.33,B],[.17,.33,GN],[.17,.39,GN],[.17,.39,B],[.17,.48,B],[.11,.57,B],[0,.6,B]],c,16,[false,false]);
      for(const yy of[.17,.44])lathe(out,[[.177,yy,C.D],[.177,yy+.03,C.D]],c,16,[false,false]);
      tube(out,add(c,[0,.59,0]),add(c,[0,.66,0]),.02,C.ST,8,true);box(out,add(c,[0,.68,0]),.03,.02,.03,C.G);
      tube(out,add(c,[0,.68,0]),[x,y+.68,z],.008,C.ST,5,false)}break;
    case'les':lathe(out,[[.18,0,C.D],[.18,1.3,C.R],[.26,1.42,C.D],[.26,1.6,C.R],[.1,1.9,C.R],[0,2.1,C.D]],o);break;
    case'crew':case'pod':lathe(out,[[.625,0,C.D],[.625,.06,C.D],[.62,.06,C.G],[.34,1.0,C.G],[.34,1.0,C.D],[.3,1.06,C.D],[.3,1.06,C.G],[.3,1.2,C.G]],o);break;
    case'cam':lathe(out,[[.625,0,C.D],[.625,.04,C.D],[.625,.04,C.ST],[.625,.26,C.ST],[.625,.26,C.D],[.625,.3,C.D]],o);
      box(out,[x,y+.15,z+.6],.18,.1,.05,C.BK);tube(out,[x,y+.15,z+.56],[x,y+.15,z+.72],.09,C.D,14,false);tube(out,[x,y+.15,z+.56],[x,y+.15,z+.67],.07,C.GL,14,true);
      box(out,[x,y+.15,z-.61],.13,.08,.03,C.G);break;
    // the octagonal frame (Q396, PROBES § 7: a compact core with real materials): a bus of eight bays between dark
    // machined end rings; six bays in silver foil, two opposite in black radiator panels with louvre blades; bare aluminium
    // posts at the corners and a belt round the middle, all proud of the faces so they cast shadows
    // the shaped frame (Q617): a plain prism, foil between two machined end rings; its look is parts & pad's (Q417)
    case'frame':{const f=d.fr,r=d.r,rt=d.rt,e=Math.min(.03,h*.15),at=yy=>r+(rt-r)*yy/h;
      lathe(out,[[r,0,C.D],[at(e),e,C.D],[at(e),e,C.AU],[at(h-e),h-e,C.AU],[at(h-e),h-e,C.D],[rt,h,C.D]],o,f.n)}break;
    case'oct':case'octl':{lathe(out,[[.4,0,C.D],[.4,.04,C.D],[.36,.04,C.D],[.36,h-.04,C.D],[.4,h-.04,C.D],[.4,h,C.D]],o,8);
      const ap=.4*Math.cos(Math.PI/8),hw=.4*Math.sin(Math.PI/8),fh=(h-.08)/2;
      for(let k=0;k<8;k++){const a=(k+.5)*Math.PI/4,c=Math.cos(a),sn=Math.sin(a),rad=k%4===1,F=(r,yy)=>[x+c*r,y+yy,z+sn*r];
        rbox(out,F(ap-.008,h/2),.008,fh,hw-.012,rad?C.BK:C.AG,a);
        if(rad)for(let j=0;j<5;j++)rbox(out,F(ap+.006,.04+(j+.5)*(h-.08)/5),.006,(h-.08)/12,hw-.03,C.ST,a);   // louvres
        const b=k*Math.PI/4;tube(out,[x+Math.cos(b)*.395,y+.04,z+Math.sin(b)*.395],[x+Math.cos(b)*.395,y+h-.04,z+Math.sin(b)*.395],.014,C.ST,4)}   // corner posts
      lathe(out,[[.408,h/2-.015,C.ST],[.408,h/2+.015,C.ST]],o,8,[false,false])}break;
    case'ant':lathe(out,[[.625,0,C.D],[.625,.12,C.D],[.3,.3,C.W]],o);tube(out,[x,y+.3,z],[x,y+.62,z],.03,C.ST,8);
      {const pr=[];for(let i=0;i<=8;i++){const r=.3*i/8;pr.push([r,.62+r*r/.6,[.84,.85,.86]])}lathe(out,pr,[x,y,z],24,[false,false]);
       for(let k=0;k<3;k++){const t=k*2.094;tube(out,[x+.29*Math.cos(t),y+.76,z+.29*Math.sin(t)],[x,y+.79,z],.008,C.D,4)}tube(out,[x,y+.74,z],[x,y+.81,z],.03,C.D,8,true);
       for(const t of[.8,3.9])tube(out,[x+.55*Math.cos(t),y+.1,z+.55*Math.sin(t)],[x+.8*Math.cos(t),y+.95,z+.8*Math.sin(t)],.008,C.D,4)}break;
    case'sci':lathe(out,[[.625,0,C.D],[.625,.07,C.D],[.625,.07,C.AU],[.625,.38,C.AU],[.625,.38,C.D],[.625,.45,C.D]],o);
      box(out,[x+.45,y+.6,z],.015,.25,.015,C.G);box(out,[x-.45,y+.55,z],.015,.2,.015,C.G);break;
    case'bio':lathe(out,[[.625,0,C.D],[.625,.08,C.D],[.6,.08,C.W],[.42,.85,C.W],[.42,.85,C.D],[.3,.88,C.D],[.3,1.0,C.D]],o);break;
    case'ballast':lathe(out,[[.625,0,C.D],[.625,.05,C.D],[.625,.05,C.ST],[.625,.45,C.ST],[.625,.45,C.D],[.625,.5,C.D]],o);break;
    case'chute':lathe(out,[[.3,0,C.G],[.3,.22,C.G],[.3,.22,C.O],[.16,.38,C.O],[0,.42,C.O]],o);break;
    case'shield':lathe(out,[[.66,0,C.SH],[.66,.1,C.SH],[.625,.2,C.D]],o);break;
    case'dec':lathe(out,[[.625,0,C.Y],[.625,.12,C.Y],[.625,.12,C.D],[.625,.25,C.D]],o);break;
    case'istage':lathe(out,[[.625,0,C.Y],[.625,.12,C.Y],[.625,.12,C.D],[.625,.25,C.D]],o);if(p.shell)lathe(out,[[.627,.25,C.G],[.627,.25+p.shell,C.G]],o,28,[false,false]);break;
    // payload fairing (Q337): the ring, and its shell while on; cut away on one side at the design table so the payload shows
    case'fair':{if(p.half){const pr=fairProf(d,p.fll??d.fl0).slice(1);latheArc(out,pr,o,p.half>0?0:Math.PI,p.half>0?Math.PI:2*Math.PI,C.W,C.G,14);fairSeams(out,pr,o);break}
      lathe(out,[[.625,0,C.D],[.625,.06,C.D],[.69,.06,C.Y],[.8,h,C.Y]],o);if(p.fj)break;const pr=fairProf(d,p.fll??d.fl0).slice(1),ed=typeof mode!=='undefined'&&mode==='editor'&&!(typeof atRoll!=='undefined'&&atRoll);
      if(ed&&typeof BLD!=='undefined'&&BLD.fairHidden&&BLD.fairHidden())break;   // hidden to build inside (Q512): the ring only
      if(ed)latheArc(out,pr,o,.5*Math.PI,2*Math.PI,C.W,C.G,24);else lathe(out,pr.map(([r,yy])=>[r,yy,C.W]),o,28,[false,false]);
      fairSeams(out,pr,o)}break;
    case'adapt':lathe(out,[[1.25,0,C.D],[1.25,.15,C.D],[1.25,.15,C.W],[.625,1.35,C.W],[.625,1.35,C.D],[.625,1.5,C.D]],o);break;
    case'wren':engine(out,p,[[.25,0,C.K],[.1,.25,C.D],[.35,.35,C.G],[.625,.5,C.G],[.625,.55,C.G]],o);break;
    case'sparrow':engine(out,p,[[.3,0,C.K],[.12,.45,C.D],[.3,.55,C.G],[.625,.72,C.G],[.625,.8,C.G]],o);break;
    case'petrel':engine(out,p,[[.6,0,C.K],[.15,.7,C.D],[.3,.8,C.G],[.625,.9,C.G],[.625,1,C.G]],o);break;
    case'kestrel':engine(out,p,[[.55,0,C.K],[.22,.75,C.D],[.4,.9,C.G],[.625,1.15,C.G],[.625,1.3,C.G]],o);break;
    case'condor':engine(out,p,[[.62,0,C.K],[.28,1.1,C.D],[.45,1.3,C.G],[.625,1.65,C.G],[.625,1.9,C.G]],o);break;
    // power parts and the landing leg (QUEUE Q97, effects beat on the parts & pad's behalf). n is the part's outward
    // direction on its host's skin, t across it.
    // solar wing: stowed, a folded pack of four panels against the skin; deployed, a boom and yoke out to a wing of four
    // framed panels (its plane holds n and y, as power.js assumes)
    case'wpanel':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],P=(r,yy)=>[x+n[0]*r,y+yy,z+n[2]*r],CELL=[.08,.11,.28,4];
      const f=depF(p);if(f>0){const L=d.span,w=L/4,b0=.13+.47*sstep(0,.25,f),u=clamp((f-.25)/.75,0,1);tube(out,P(.02,h/2),P(b0-.05,h/2),.03,C.ST,6);rbox(out,P(b0-.03,h/2),.03,h*.5,.025,C.D,a);   // boom, yoke
        // (Q411) the panels unfold as an accordion hinged at alternate edges; (Q565, Caio) all together, not one after another
        let H=P(b0,h/2);for(let k=0;k<4;k++){const g=sstep(0,1,u),th=(1-g)*Math.PI/2*(k%2?-1:1),dr=[Math.cos(a+th),0,Math.sin(a+th)],fo=(1-g)*k*.02,c=[H[0]+dr[0]*w/2+n[0]*fo,H[1],H[2]+dr[2]*w/2+n[2]*fo];
          rboxUV(out,c,w/2-.015,h/2-.02,.008,CELL,a+th);rbox(out,c,w/2,h/2,.004,C.ST,a+th);H=[H[0]+dr[0]*w,H[1],H[2]+dr[2]*w]}   // cells on a frame
        if(u>=1){rbox(out,P(b0+L/2,h-.01),L/2,.012,.012,C.ST,a);rbox(out,P(b0+L/2,.01),L/2,.012,.012,C.ST,a)}}   // the wing's edge spars, once flat
      else{for(let k=0;k<4;k++)rbox(out,P(.03+k*.025,h/2),.011,h/2-.01,.2,k%2?CELL:C.ST,a);rbox(out,P(.13,h/2),.012,h/2,.21,C.D,a)}}break;   // folded pack, cover
    // solar cells on the body: tiles that follow a 0.625 m hull's curve (4 columns × 4 rows), on a thin steel backing
    // RTG (vehicle session, Q131; placeholder): a dark finned drum standing off the skin on a short strut
    // side antennas (vehicle, Q337; placeholders for look & sound): a whip on a small foot; a boom antenna as a folded
    // canister on the skin, or out: a thin boom from the side, a little rising, with its element at the tip
    // the side boxes (Q337; placeholders): a box standing off the skin on two struts, each with its tell (a lens, louvers, cells' cover, a vent grille)
    // within off + r of the skin, so they fit a fairing; the camera's lens looks outward
    // (Q396) each with an outline of its own at a glance: the camera a silver box behind a black lens hood; the instruments
    // gold foil with a sensor's round mouth and a radiator strip; the battery a dark ribbed block with an orange band and
    // two terminals; the computer grey with heat-sink fins and a cable into the hull. All within off + r of the skin
    case'scam':case'ssci':case'sbatt':case'scomp':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],t=[-n[2],0,n[0]],P=(r,yy,w=0)=>[x+n[0]*r+t[0]*w,y+yy,z+n[2]*r+t[2]*w];
      const D=(d.off||0)+d.r,W=d.w||d.r,k=d.key,b1=D-(k==='scam'?.045:k==='scomp'?.02:.012),col=k==='scam'?C.AG:k==='ssci'?C.AU:k==='sbatt'?C.D:C.G;
      for(const yy of[.08,h-.08])tube(out,P(0,yy),P(.02,yy),.012,C.ST,5);
      rbox(out,P((.02+b1)/2,h/2),(b1-.02)/2,h/2,W,col,a);
      if(k==='scam'){tube(out,P(b1-.005,h*.6),P(D,h*.6),.055,C.BK,12,false);tube(out,P(b1,h*.6),P(D-.02,h*.6),.04,C.GL,12,true);   // hood, lens
        rbox(out,P(b1+.004,h*.22),.004,.03,W*.7,C.W,a)}   // a white radiator plate below it
      else if(k==='ssci'){tube(out,P(b1-.004,h*.62),P(D,h*.62),.045,C.ST,12,false);tube(out,P(b1,h*.62),P(D-.004,h*.62),.032,C.BK,12,true);   // the sensor's mouth
        rbox(out,P(b1+.004,h*.22),.004,h*.12,W*.8,C.W,a)}
      else if(k==='sbatt'){for(let j=0;j<5;j++)rbox(out,P(b1+.004,h/2,(j-2)*W*.38),.006,h/2-.03,W*.12,C.BK,a);   // cell ribs
        rbox(out,P((.02+b1)/2,h*.78),(b1-.02)/2+.002,.012,W+.002,C.O,a);for(const w of[-.4,.4])tube(out,P(b1*.6,h,W*w),P(b1*.6,h+.03,W*w),.008,C.R,5)}   // band, terminals
      else{for(let j=0;j<6;j++)rbox(out,P(b1+.01,h/2,(j-2.5)*W*.32),.01,h/2-.05,.003,C.ST,a);   // heat-sink fins
        tube(out,P(.03,.05),P(b1*.7,.04),.008,C.BK,5)}}break;
    // (Q396) the whip: a foot, a spring, a thin rod tapering to a ball at the tip
    case'whip':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],c=[x+n[0]*.04,y,z+n[2]*.04],tp=[c[0]+n[0]*.02,y+h+.5,c[2]+n[2]*.02],mid=[c[0]+n[0]*.01,y+.08+(h+.42)*.5,c[2]+n[2]*.01];
      rbox(out,[c[0],y+.035,c[2]],.03,.035,.03,C.D,a);for(let j=0;j<3;j++)lathe(out,[[.016,.075+j*.022,C.ST],[.016,.087+j*.022,C.ST]],[c[0],y,c[2]],8,[false,false]);
      tube(out,[c[0],y+.08,c[2]],mid,.008,C.ST,6);tube(out,mid,tp,.005,C.ST,6);rbox(out,tp,.014,.014,.014,C.D,a)}break;
    // (Q396) the boom antenna: a canister with its hinge; out, a thin three-longeron lattice boom rising a little, and at
    // its tip a crossed dipole on a small white hub (PROBES § 7: long thin lines, never a fat cylinder)
    case'bant':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],tg=[-n[2],0,n[0]],P=(r,yy,w=0)=>[x+n[0]*r+tg[0]*w,y+yy,z+n[2]*r+tg[2]*w];rbox(out,P(.06,h/2),.05,h/2,.06,C.D,a);
      rbox(out,P(.11,h*.6),.012,.03,.05,C.ST,a);   // the hinge
      const f=depF(p);if(f>0){const sw=sstep(0,.35,f),Le=d.span*(.12+.88*sstep(.35,1,f)),e=.022,lon=[[0,e],[-e*.87,-e*.5],[e*.87,-e*.5]],B=P(.12,h*.6);   // (Q411) swings up and out, then extends
        const D=norm([n[0]*sw,1-sw+.18*sw,n[2]*sw]),u2=norm(cross(D,tg)),Q=(fr,j)=>[B[0]+D[0]*Le*fr+tg[0]*lon[j][0]+u2[0]*lon[j][1],B[1]+D[1]*Le*fr+u2[1]*lon[j][1],B[2]+D[2]*Le*fr+tg[2]*lon[j][0]+u2[2]*lon[j][1]],N=Math.max(2,Math.round(Le/.3));
        for(let j=0;j<3;j++){tube(out,Q(0,j),Q(1,j),.004,C.ST,4);for(let i=0;i<N;i++)tube(out,Q(i/N,j),Q((i+1)/N,(j+1)%3),.0025,C.ST,3)}
        const tp=[B[0]+D[0]*Le,B[1]+D[1]*Le,B[2]+D[2]*Le],dl=.3*sstep(.85,1,f);rbox(out,tp,.035,.035,.035,C.W,a);if(dl>.01)for(const[u,v]of[[dl,0],[0,dl]])tube(out,[tp[0]-tg[0]*u,tp[1]-v,tp[2]-tg[2]*u],[tp[0]+tg[0]*u,tp[1]+v,tp[2]+tg[2]*u],.006,C.ST,4)}
      else rbox(out,P(.13,h/2),.02,h/2-.03,.04,C.ST,a)}break;
    case'rtg':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],c=[x+n[0]*.3,y,z+n[2]*.3];tube(out,[x,y+h/2,z],[c[0],y+h/2,c[2]],.03,C.ST,6);
      lathe(out,[[0,.05,C.D],[.12,.05,C.D],[.12,h-.05,C.D],[0,h-.05,C.D]],c,12,[false,false]);for(let k=0;k<4;k++)fin(out,c,k*Math.PI/2,.12,.08,h-.1,.01,C.D)}break;
    case'bpanel':{const a=p.phi||0,R=.625,cx=x-Math.cos(a)*R,cz=z-Math.sin(a)*R,CELL=[.08,.11,.28,4];
      for(let k=0;k<4;k++){const ak=a+(k-1.5)*.17,c=Math.cos(ak),s=Math.sin(ak);rbox(out,[cx+c*(R+.008),y+h/2,cz+s*(R+.008)],.004,h/2,.054,C.ST,ak);
        for(let j=0;j<4;j++)rboxUV(out,[cx+c*(R+.014),y+(j+.5)*h/4,cz+s*(R+.014)],.004,h/8-.012,.046,CELL,ak)}}break;
    // battery: a ribbed ring of cells, an orange stripe, two terminal boxes
    case'batt':{const pr=[[.625,0,C.D],[.625,.02,C.D]];for(let k=0;k<5;k++){const y0=.02+k*.022;pr.push([.61,y0,C.K],[.61,y0+.011,C.K],[.625,y0+.011,C.D],[.625,y0+.022,C.D])}
      pr.push([.625,.13,C.O],[.625,h,C.O]);lathe(out,pr,o);for(const a of[.6,3.7])rbox(out,[x+Math.cos(a)*.64,y+h*.55,z+Math.sin(a)*.64],.025,.04,.06,C.D,a)}break;
    // onboard computer: a dark equipment ring with six gold-foil avionics boxes and a cable run between them
    case'ocomp':{lathe(out,[[.625,0,C.D],[.625,h,C.D]],o);for(let k=0;k<6;k++){const a=k*Math.PI/3+.3;
        rbox(out,[x+Math.cos(a)*.66,y+h/2,z+Math.sin(a)*.66],.035,h*.36,.11,k%3?C.AU:C.BK,a)}
      lathe(out,[[.645,h*.12,C.K],[.645,h*.2,C.K]],o,28,[false,false])}break;
    // landing leg. The foot is where the sim puts it (legFoot: reach out, drop below the leg's bottom). Stowed: the shock
    // strut lies along the skin, its footpad folded flat at the bottom, the brace beside it. Deployed: hinge → outer cylinder
    // → chrome piston → footpad on a ball joint, and a brace from the lower mount to the strut's middle.
    case'leg':{const a=p.phi||0,n=[Math.cos(a),0,Math.sin(a)],P=(r,yy)=>[x+n[0]*r,y+yy,z+n[2]*r],PIS=[.74,.75,.77,1],H=P(.08,h*.9);
      rbox(out,P(.05,h*.9),.05,.07,.1,C.D,a);rbox(out,P(.04,h*.12),.04,.05,.08,C.D,a);   // hinge and lower mount fittings
      const f=depF(p);if(f>0){const g=sstep(0,1,f),F1=[x+n[0]*d.reach,y-d.drop,z+n[2]*d.reach],F0=P(.1,.05),F=add(F0,mul(sub(F1,F0),g)),K=add(H,mul(sub(F,H),.55)),Fp=add(F,[0,.09,0]);   // (Q411) swings down
        tube(out,H,K,.05,C.ST,10);tube(out,K,Fp,.032,PIS,10);tube(out,P(.06,h*.12),add(H,mul(sub(F,H),.6)),.022,C.D,6);
        lathe(out,[[.02,.06,C.D],[.05,.09,C.D],[.02,.12,C.D]],F,8,[false,false]);   // ball joint
        lathe(out,[[0,0,C.D],[.2,0,C.D],[.22,.04,C.D],[.12,.07,C.D],[0,.07,C.D]],F,16,[false,false])}   // footpad
      else{tube(out,H,P(.08,h*.4),.05,C.ST,10);tube(out,P(.08,h*.4),P(.08,.1),.032,PIS,10);tube(out,P(.05,h*.12),P(.07,h*.55),.02,C.D,6);
        rbox(out,P(.1,.05),.03,.05,.16,C.D,a)}}break;   // folded footpad
    // the payload bench's parts (vehicle, Q416/Q422): plain shapes at their real size, from their profiles; parts & pad styles them (Q396)
    case'padapt':case'padapt6':case'padapt3':{const t=d.prof[d.prof.length-1];lathe(out,[[.625,0,C.D],[.625,.05,C.D],[.625,.05,C.ST],[t[0],t[1],C.ST]],o,32)}break;   // narrowing to a small payload (Q505)
    case'kick30':case'kick80':case'kick200':lathe(out,d.prof.map(([r,yy],i)=>[r,yy,i<2?C.ST:C.BK]),o,20);break;
    case'apogee':lathe(out,d.prof.map(([r,yy],i)=>[r,yy,i<2?C.ST:C.D]),o,16);break;
    case'hthr':lathe(out,[[.2,0,C.D],[.2,h,C.D]],o,16);for(let k=0;k<4;k++){const a2=k*Math.PI/2+Math.PI/4;lathe(out,[[.025,-.05,C.ST],[.012,0,C.ST]],[x+Math.cos(a2)*.13,y,z+Math.sin(a2)*.13],8,[false,false])}break;
    case'sph4':case'sph7':{const r=d.r,pts=[];for(let i=0;i<=10;i++){const t=Math.PI*i/10;pts.push([Math.max(.001,Math.sin(t)*r),h/2-Math.cos(t)*h/2,C.AU])}lathe(out,pts,o,20)}break;
    case'bwt':rbox(out,[x+Math.cos(p.phi)*d.off,y+h/2,z+Math.sin(p.phi)*d.off],d.off,h/2,.08,C.D,p.phi);break;
    default:{const b=.07;lathe(out,[[.625,0,C.D],[.625,b,C.D],[.625,b,C.W],[.625,h-b,C.W],[.625,h-b,C.D],[.625,h,C.D]],o)}}}
// the rotation taking +y to t (t a unit vector near +y): a canted nozzle's frame
function tiltQ(t){const Z=norm(cross([1,0,0],t)),X=cross(t,Z);return qFromBasis(X,t,Z)}
// the parts on an upper stage: above a decoupler on their own stack line (Q228: Arsenal and Mountain paint stages apart)
let UPPER=null;
function upperOf(parts){const decs=parts.filter(q=>q.d.kind==='dec');return new Set(parts.filter(p=>decs.some(q=>q!==p&&Math.abs(q.pos[0]-p.pos[0])<1e-3&&Math.abs(q.pos[2]-p.pos[2])<1e-3&&p.y0>=q.y0+q.h-1e-3)))}
// ---- (Q316, BEAUTY B1.3) ambient occlusion at joints and steps, worked out when a ship's mesh is built (both settings;
// a few operations per pixel). a = the vertex array, rg = [[part, first float, end], ...] (a part's own shape, before
// its collars). Per part, into AOS = [below, above, lo, hi] (MESH_FS's uAo, set by setMarks):
//   steps   — below, above: how far the stacked neighbour under and over the part stands out past it (m). MESH_FS
//             turns that ledge into occlusion per pixel;
//   creases — per vertex, what the round parts on another axis (a side booster against the core) hide of the sky,
//             taken together as one cylinder of the widest one's radius r: at distance d in the direction c =
//             cos(normal, toward it) it hides about .7·(r/d)²·c.
//             Baked as if the neighbour ran the whole height of the part (a tank has vertices only at its ends, so a
//             fade along it can't be baked) into the fraction of the vertex's kind (aK.x, a whole number per part; .45 = black; the shaders'
//             int(aK.x+.5) still reads the kind. Not the material: a bell's runs through fractions along its profile); lo, hi: the span of the part's height (m above its bottom) that
//             really has a neighbour, which MESH_FS cuts the crease to.
// Posed and tilted parts neither take nor give (their frame is not the stack's). AO_FX = false: none (A/B)
let AO_FX=true;const AOS=new WeakMap(),AO_ROUND={tank:1,engine:1,pod:1,cone:1,dec:1,adapt:1,hab:1,lab:1,bay:1,shield:1,ballast:1};
function shipAO(a,rg){const I=[];
  for(const[p,n0,n1]of rg){if(p.pose||p.tdir||n1<=n0||!p.pos)continue;const x=p.pos[0],z=p.pos[2];let y0=1e30,y1=-1e30;for(let i=n0;i<n1;i+=VX){const y=a[i+1];if(y<y0)y0=y;if(y>y1)y1=y}
    const e=(y1-y0)*.04+1e-4;let rB=0,rT=0;for(let i=n0;i<n1;i+=VX){const y=a[i+1];if(y>y0+e&&y<y1-e)continue;const dx=a[i]-x,dz=a[i+2]-z,r=dx*dx+dz*dz;if(y<=y0+e&&r>rB)rB=r;if(y>=y1-e&&r>rT)rT=r}
    rB=Math.sqrt(rB);rT=Math.sqrt(rT);I.push({p,n0,n1,x,z,y0,y1,rB,rT,round:!!AO_ROUND[p.d.kind],w:null})}
  for(const A of I){let wb=0,wt=0;for(const B of I){if(B===A||!B.round||Math.abs(B.x-A.x)>1e-3||Math.abs(B.z-A.z)>1e-3)continue;
      if(Math.abs(B.y1-A.y0)<.03)wb=Math.max(wb,B.rT-A.rB);if(Math.abs(B.y0-A.y1)<.03)wt=Math.max(wt,B.rB-A.rT)}
    A.w=[wb,wt,0,0];AOS.set(A.p,A.w)}
  // the round parts by axis: a booster's tank, nose and engine are one neighbour, not three (three would hide the sky three times over)
  const G=new Map();for(const B of I){const rM=Math.max(B.rB,B.rT);if(!B.round||rM<.05)continue;const k=Math.round(B.x*100)+','+Math.round(B.z*100);let q=G.get(k);if(!q)G.set(k,q={x:B.x,z:B.z,r:0,y0:1e30,y1:-1e30});
    q.r=Math.max(q.r,rM);q.y0=Math.min(q.y0,B.y0);q.y1=Math.max(q.y1,B.y1)}
  for(const A of I)for(const q of G.values()){const dA=Math.hypot(q.x-A.x,q.z-A.z);if(dA<.02||dA>Math.max(A.rB,A.rT)+3*q.r||A.y0>q.y1||A.y1<q.y0)continue;
    const py=A.p.y0||0,lo=q.y0-py,hi=q.y1-py;if(A.w[2]===A.w[3]){A.w[2]=lo;A.w[3]=hi}else{A.w[2]=Math.min(A.w[2],lo);A.w[3]=Math.max(A.w[3],hi)}
    for(let i=A.n0;i<A.n1;i+=VX){const dx=q.x-a[i],dz=q.z-a[i+2],nd=a[i+3]*dx+a[i+5]*dz;if(nd<=0)continue;const d=Math.sqrt(dx*dx+dz*dz);if(d<1e-4)continue;   // facing away: nothing (most vertices)
      const c=nd/d,s=Math.min(1,q.r/d),m=a[i+14],k=Math.round(m);a[i+14]=k+.45*(1-(1-(m-k)/.45)*(1-.7*s*s*c))}}}
// ---- (Q316, BEAUTY B1.5) greebles: the small things that stand proud of the skin, in real geometry, so they cast a
// shadow (the ship's shadow map, High) and break the outline. Chosen from the part's own data and what it is stacked
// with, never scattered; styled by the maker's school. Drawing only: PARTS, outlines, aero and the builder's attach rules
// never see them. Slice 1:
//   a tank 1.5 m or taller (for a 1.25 m tank; every size below scales with the radius):
//     a cable raceway down its side: Cape, Arsenal, Mountain a closed tunnel with clamps; Steppe two bare pipes on
//       brackets; Coastal a slim half-round duct; Isle a low flush fairing;
//     a propellant feed line with elbows into the domes: Steppe and Arsenal always, Cape on a tank over 3 m, any school
//       when another tank sits on top (its propellant has to get past);
//     an umbilical plate with three connectors, low on the side;
//     retro motors (nozzles up) under a decoupler, and ullage motors (nozzles down) on an upper stage's tank over its
//       engine: Cape, Steppe, Arsenal, Coastal (Mountain has its spin rockets, Isle none);
//   a capsule: four thruster blocks round its base, a handrail on each side of the hatch, an umbilical connector.
// Where they go: the four quadrant centres of the skin (clear of the roll pattern's edges, the roundel, the window and
// the hatch), less any sector a side booster or a part on the skin takes. They share the part's index (its soot, its
// stage) and frame, with kind GREEBLE_K: no surface detail of their own, the school's paint as the part's. Ambient
// occlusion is baked under each (darkest where it meets the skin). partsMesh puts them after everything else in the
// buffer, so meshLod drops them by drawing fewer vertices beyond GREEBLE_FAR metres. GREEBLE_FX = false: none (A/B)
let GREEBLE_FX=true;const GREEBLE_K=18,GREEBLE_FAR={high:150,low:60};
function meshLod(mesh,d){
  if(mesh.nMain==null)return;
  const close=d<=(GREEBLE_FAR[typeof quality==='string'?quality:'high']||150);
  if(mesh.baseVao){
    if(close&&!mesh.near){
      mesh.near=mesh.buildNear();mesh.buildNear=null;mesh.nAll=mesh.near.n;
      const b=mesh.near.bb;
      for(let i=0;i<3;i++){mesh.bb[i]=Math.min(mesh.bb[i],b[i]);mesh.bb[3+i]=Math.max(mesh.bb[3+i],b[3+i])}
    }
    mesh.vao=close?mesh.near.vao:mesh.baseVao;
  }
  mesh.n=close?mesh.nAll:mesh.nMain;
}
function greebles(out,p,parts){if(!GREEBLE_FX||p.pose||p.tdir||!p.pos||!p.d)return;
  const d=p.d,key=d.base||d.key,R=d.r||.625,h=d.h,x=p.pos[0],y=p.y0,z=p.pos[2],k=R/.625,sch=partSchool(p),n0=out.length;
  const tank=d.kind==='tank'&&/^t\d/.test(key)&&h>=1.5*k,pod=key==='pod'||key==='crew';if(!tank&&!pod)return;
  const K0=PK;PK={o:[x,y,z],k:GREEBLE_K,R,h,i:p.i??-1,sch,hq:partHue(p),up:sch>=2&&UPPER&&UPPER.has(p)?1:0};
  const P=(a,r,yy,w=0)=>[x+Math.cos(a)*r-Math.sin(a)*w,y+yy,z+Math.sin(a)*r+Math.cos(a)*w];   // angle round the axis, radius, height, sideways
  const top=q=>q.y0+(q.h??q.d.h),onAx=q=>q!==p&&q.pos&&q.d&&!q.pose&&Math.abs(q.pos[0]-x)<1e-3&&Math.abs(q.pos[2]-z)<1e-3;
  const below=parts.find(q=>onAx(q)&&Math.abs(top(q)-y)<.03),above=parts.find(q=>onAx(q)&&Math.abs(q.y0-(y+h))<.03);
  const blk=[];for(const q of parts){if(q===p||!q.pos||!q.d||q.y0>y+h||top(q)<y)continue;const dx=q.pos[0]-x,dz=q.pos[2]-z,dd=Math.hypot(dx,dz);if(dd<1e-3||dd>R+3)continue;
    blk.push([Math.atan2(dz,dx),Math.asin(Math.min(1,((q.d.w||(AO_ROUND[q.d.kind]?q.d.r:0)||.22)+.14*k)/Math.max(dd,.05)))])}   // what stands beside the part: a sector each (only a round part is as wide as its r: a radial decoupler or a fin carries the stack's default)
  const free=a=>blk.every(([b,w])=>{let e=Math.abs(a-b)%6.2832;if(e>3.1416)e=6.2832-e;return e>w}),QUAD=[3.927,5.498,2.356,.785];
  if(tank){const ST=C.ST,WH=C.W,[a1,a2,a3]=QUAD.filter(free);
    if(a1!=null){const y0=.14*k,y1=h-.14*k,ym=(y0+y1)/2,hy=(y1-y0)/2;   // the raceway
      if(sch===1){tube(out,P(a1,R+.05*k,y0,-.04*k),P(a1,R+.05*k,y1,-.04*k),.028*k,ST,8,true);tube(out,P(a1,R+.04*k,y0,.035*k),P(a1,R+.04*k,y1,.035*k),.018*k,[.5,.36,.22,1],6,true);
        for(let yy=y0+.2*k;yy<y1;yy+=1.3*k)rbox(out,P(a1,R+.03*k,yy),.03*k,.025*k,.085*k,C.D,a1)}
      else if(sch===3)tube(out,P(a1,R+.012*k,y0),P(a1,R+.012*k,y1),.045*k,WH,8,true);
      else if(sch===5)rbox(out,P(a1,R+.012*k,ym),.012*k,hy,.07*k,C.BK,a1);
      else{rbox(out,P(a1,R+.03*k,ym),.03*k,hy,.055*k,WH,a1);for(const e of[y0-.03*k,y1+.03*k])rbox(out,P(a1,R+.016*k,e),.016*k,.03*k,.045*k,WH,a1);   // a tunnel, stepped down at each end
        for(let yy=y0+.6*k;yy<y1-.2*k;yy+=1.25*k)rbox(out,P(a1,R+.033*k,yy),.033*k,.018*k,.062*k,ST,a1)}}
    if(a2!=null&&(sch===1||sch===2||(sch===0&&h>3*k)||(above&&above.d.kind==='tank'))){const rr=R+.05*k,fr=.03*k,y0=.3*k,y1=h-.3*k,c=sch===0||sch===3?[.8,.8,.78]:ST;   // the feed line: 6 cm across on a 1.25 m tank (10 cm read as a drainpipe: Caio, 2026-11-18)
      tube(out,P(a2,rr,y0),P(a2,rr,y1),fr,c,10);tube(out,P(a2,rr,y1),P(a2,R-.02*k,y1+.1*k),fr,c,10);tube(out,P(a2,rr,y0),P(a2,R-.02*k,y0-.1*k),fr,c,10);
      for(const yy of[y0,(y0+y1)/2,y1])rbox(out,P(a2,R+.042*k,yy),.042*k,.022*k,.04*k,C.D,a2)}
    if(a3!=null){rbox(out,P(a3,R+.012*k,.62*k),.012*k,.12*k,.09*k,ST,a3);   // the umbilical plate
      for(const[dy,w,r]of[[.05,-.035,.026],[.05,.035,.026],[-.05,0,.018]])tube(out,P(a3,R+.02*k,(.62+dy)*k,w*k),P(a3,R+.05*k,(.62+dy)*k,w*k),r*k,C.D,8,true)}
    // a small solid motor: its body from yy along s (+1 up, -1 down), a nose cone behind, the nozzle canted outward ahead
    const mot=(a,yy,s)=>{const c=P(a,R+.055*k,yy),e=[c[0],c[1]+s*.3*k,c[2]];tube(out,c,e,.045*k,WH,8,true);
      lathe(out,s>0?[[0,-.09*k,WH],[.045*k,0,WH]]:[[.045*k,0,WH],[0,.09*k,WH]],c,8,[false,false]);tube(out,e,P(a,R+.085*k,yy+s*.36*k),.03*k,C.K,8,false)};
    if(sch<=3){const ms=QUAD.map(a=>a+.5).filter(free);
      if(above&&above.d.kind==='dec')for(const a of ms)mot(a,h-.45*k,1);
      if(below&&below.d.kind==='engine'&&parts.some(q=>onAx(q)&&q.d.kind==='dec'&&q.y0<y))for(const a of[ms[0],ms[2]])if(a!=null)mot(a,.42*k,-1)}}
  const rs=u=>(.62-.28*clamp((u-.06)/.94,0,1))*k;   // a capsule's skin: its radius at height u (in a 1.25 m capsule's metres)
  if(pod){const HR=[.85,.65,.12];
    for(let j=0;j<4;j++){const a=j*1.5708;if(!free(a))continue;rbox(out,P(a,rs(.13)+.02*k,.13*k),.025*k,.03*k,.04*k,C.ST,a);   // thruster blocks, a nozzle to each side
      for(const w of[-1,1])tube(out,P(a,rs(.13)+.02*k,.13*k,w*.04*k),P(a,rs(.13)+.03*k,.13*k,w*.075*k),.014*k,C.K,6,false)}
    for(const a of[2.356-.36,2.356+.36]){if(!free(a))continue;const A=P(a,rs(.2)+.05*k,.2*k),B=P(a,rs(.56)+.05*k,.56*k);tube(out,A,B,.012*k,HR,6,true);   // handrails beside the hatch
      tube(out,P(a,rs(.2),.2*k),A,.009*k,HR,4);tube(out,P(a,rs(.56),.56*k),B,.009*k,HR,4)}
    if(free(5.498)){rbox(out,P(5.498,rs(.12)+.01*k,.12*k),.012*k,.05*k,.07*k,C.ST,5.498);tube(out,P(5.498,rs(.12)+.02*k,.12*k),P(5.498,rs(.12)+.05*k,.12*k),.024*k,C.D,8,true)}}
  for(let i=n0;i<out.length;i+=VX){const r=Math.hypot(out[i]-x,out[i+2]-z),t=clamp((r-(pod?rs((out[i+1]-y)/k):R))/(.07*k),0,1);out[i+14]+=.45*.5*(1-t)}   // the occlusion under each
  PK=K0}
function partsMesh(parts,detail=false){const a=[],rg=[],g=[];UPPER=upperOf(parts);for(const p of parts){const n0=a.length;
    // Keep tilted frame accessories (including payloads) on their native bracket path.
    const art=detail&&!p.pose&&VEHICLE_ART.emit(a,p,parts);
    let up;
    if(INTERSTAGE_FX&&p.d.kind==='dec')up=parts.find(q=>q!==p&&q.d.kind==='engine'&&!q.tdir&&Math.abs(q.y0-(p.y0+p.h))<1e-3&&Math.abs(q.pos[0]-p.pos[0])<1e-3&&Math.abs(q.pos[2]-p.pos[2])<1e-3);
    // Suppress the old explicit shell when the joint already draws a skirt.
    if(!art&&up&&p.shell)partShape(a,{...p,shell:0});
    else if(!art)partShape(a,p);rg.push([p,n0,a.length]);
    if(!art)greebles(g,p,parts);
    if(p.tdir){const q=tiltQ(p.tdir),m=[p.pos[0],p.y0+p.h,p.pos[2]];for(let i=n0;i<a.length;i+=VX){
      const v=qrot(q,[a[i]-m[0],a[i+1]-m[1],a[i+2]-m[2]]),nn=qrot(q,[a[i+3],a[i+4],a[i+5]]);a[i]=v[0]+m[0];a[i+1]=v[1]+m[1];a[i+2]=v[2]+m[2];a[i+3]=nn[0];a[i+4]=nn[1];a[i+5]=nn[2]}}
    // The skirt belongs to the lower part, so its ID and separation follow that stage.
    if(art&&(up||p.shell))VEHICLE_ART.cover(a,p,up?up.h:p.shell);
    else if(up){
      const R=p.d.r+.004,H=up.h,y0=up.y0,x=p.pos[0],z=p.pos[2],sch=partSchool(p);PK={o:[x,y0,z],k:KIND.collar,R,h:H,i:p.i??-1,sch};
        if(!VEHICLE_ART.lattice(sch)){const c=[.08,.08,.09,1];lathe(a,[[R,0,c],[R,H,c]],[x,y0,z],32,[false,false]);
          if(sch===0)for(let k=0;k<24;k++){const g=k/24*6.2832;rbox(a,[x+Math.cos(g)*(R+.008),y0+H/2,z+Math.sin(g)*(R+.008)],.008,H/2-.02,.018,c,g)}   // Cape's ribs
          if(sch===4)for(let k=0;k<4;k++){const g=(k+.5)/4*6.2832,P=yy=>[x+Math.cos(g)*(R+.05),y0+yy,z+Math.sin(g)*(R+.05)];tube(a,P(H-.36),P(H-.08),.045,[.3,.31,.32,1],8)}}   // Mountain's spin rockets
        else{const c=[.17,.2,.17,1],P=(g,yy)=>[x+Math.cos(g)*R,y0+yy,z+Math.sin(g)*R];lathe(a,[[R,0,c],[R,.07,c]],[x,y0,z],32,[false,false]);lathe(a,[[R,H-.07,c],[R,H,c]],[x,y0,z],32,[false,false]);
          for(let k=0;k<12;k++){const g=k/12*6.2832,dg=6.2832/12;tube(a,P(g,.07),P(g+dg,H-.07),.022,c,6);tube(a,P(g+dg,.07),P(g,H-.07),.022,c,6)}}   // lattice
      PK=PK0}
    // reinforced joints show as a dark collar (two for heavy) around a stack joint, a darker box at a side joint
    if(p.jr&&p.parent&&parts.includes(p.parent)){const J=p.jP,rj=Math.min(p.d.r,p.parent.d.r)+.025,c=[.3,.32,.36,1];
      if(Math.abs(p.jA[1])>0.5)for(let k=0;k<p.jr;k++){const yy=J[1]+(k-(p.jr-1)/2)*.2;PK={o:[J[0],yy-.06,J[2]],k:KIND.collar,R:rj,h:.12,i:p.i??-1};lathe(a,[[rj,yy-.06,c],[rj,yy+.06,c]],[J[0],0,J[2]],28,[true,true])}
      else{PK={o:J,k:KIND.collar,R:.25,h:.5,i:p.i??-1};rbox(a,J,.1,.25+.1*p.jr,.25,c,p.phi||0)}PK=PK0}}
  UPPER=null;if(AO_FX)shipAO(a,rg);const nMain=a.length/VX;for(const v of g)a.push(v);   /* (Q316) the greebles last, so a far ship is drawn without them */ const bb=a.length?[1e30,1e30,1e30,-1e30,-1e30,-1e30]:[0,0,0,0,0,0];for(let i=0;i<a.length;i+=VX)for(let k=0;k<3;k++){const x=a[i+k];if(x<bb[k])bb[k]=x;if(x>bb[k+3])bb[k+3]=x}   // (Q316) its bounds, for the shadow map's fit
  const me=makeMesh(a);me.bb=bb;me.nMain=nMain;me.nAll=me.n;
  // Keep the cheap silhouette for distant ships. Build the detailed buffer only when seen up close.
  if(!detail&&GREEBLE_FX&&typeof VEHICLE_ART!=='undefined'&&parts.some(p=>!p.pose&&VEHICLE_ART.eligible(p))){
    const free=me.free;
    me.baseVao=me.vao;me.buildNear=()=>partsMesh(parts,true);
    me.free=()=>{free();if(me.near)me.near.free()};
  }
  return me}
// ---- flight marks: what a flight leaves on the hardware. Render-side only, never read by the sim; kept per part object,
// so they ride along onto debris and landed stages, and a new flight (new parts) starts clean.
//   soot  — a burning engine, and the base of the parts within 3 m above it on its stack line; worse at altitude, where
//           the plume balloons and washes back over the base
//   char  — the peak skin temperature between 480 K and the part's limit (1 = about to burn up); its direction is the
//           heat-weighted airflow in the ship frame, so the windward side takes it. A heat shield blackens from ~420 K (and with
//           the ablator it has used).
//   frost — fuelled tanks waiting on the pad are LOX-cold; frost sheds over the first minute of flight, faster with speed
//   glow  — a vacuum engine's radiatively cooled nozzle extension: heats over ~6 s of burn, cools over ~12 s after cutoff
//   hot   — the windward skin's surface temperature (K) in a fast re-entry (Q318): radiative equilibrium with the shock
//           layer, from the plasma's heat level k (wallT), not the part's p.T: the sim's p.T is the part's bulk, a lumped
//           thermal mass that peaks far lower (700 K on a shield, 920 K on a bare pod; scratch study 2026-10-12). Heats over
//           ~2 s, cools over ~6 s once the air thins or slows. MESH_FS glows it as a blackbody.
const MARKS=new WeakMap(),MKA=new Float32Array(96*4),CHA=new Float32Array(96*4),HTA=new Float32Array(96),AOA=new Float32Array(96*4);
// the skin's surface temperature for a heat level k (plasmaHeat's scale: k ≈ 1 at the peak of a low-orbit return,
// 1.5 coming back from Selene); the ambient below the plasma
const wallT=k=>k>0?700+1000*k:290,hotTo=(m,k,dt)=>{const tg=wallT(k);m.hot+=(tg-m.hot)*(1-Math.exp(-dt/(tg>m.hot?2:6)))};
const markOf=p=>{let m=MARKS.get(p);if(!m)MARKS.set(p,m={soot:0,frost:0,glow:0,char:0,hot:0,cd:[0,0,0]});return m};
// a registered satellite keeps the marks it flew with: soot, and char with its windward direction. Frost and nozzle
// glow are gone within a minute, long before anyone flies past. Rounded: they go into the save.
HOOK.unshape=(parts,by)=>{for(const p of parts){const o=by.get(p.i);if(o&&o.mk)MARKS.set(p,{soot:o.mk[0],char:o.mk[1],cd:o.mk.slice(2),frost:0,glow:0,hot:0})}};   // a rebuilt vessel's marks
HOOK.cloned=(a,b)=>a.forEach((p,i)=>{const m=MARKS.get(p);if(m)MARKS.set(b[i],{...m,cd:m.cd.slice()})});   // a separated vessel keeps its marks
HOOK.satLook=(shape,parts)=>parts.forEach((p,k)=>{const m=MARKS.get(p);if(!m||m.soot<.01&&m.char<.01)return;const l=len(m.cd)||1;
  shape[k].mk=[m.soot,m.char,m.cd[0]/l,m.cd[1]/l,m.cd[2]/l].map(x=>+x.toFixed(3))});
const vacNozzle=d=>d.kind==='engine'&&d.ispA<0.5*d.ispV;
let markT=null;const SPK={n:0,k:0};
// (Q639, BEAUTY B1.6) The frost, in motion. On the pad a propellant tank breathes: a thin white wisp from near its top
// about twice a second, sinking and drifting off downwind. At liftoff the frost breaks away: for ICE.T seconds each
// frosted tank sheds small white flakes from its skin below the fuel line, most of them in the first two seconds, left
// behind and falling as the rocket climbs (ballistic, with the rocket's own speed when they let go; ICE.g, less than
// gravity, for the air holding a flake up). Tellus only, in thick air. They are fxPuff's particles, drawn by the smoke
// pass: at most ICE.max flakes a second for the whole ship, half of everything on Low. ICE_FX = false (Settings ›
// Screens): none.
let ICE_FX=true;const ICE={T:8,tau:2.2,rate:40,max:200,g:7,wisps:1.6,acc:0,wisp:0};
function iceTick(dt,pad,pr){if(!ICE_FX||!S||!S.alive||S.body!==TELLUS||pr<.3||!(dt>0))return;
  const tanks=S.parts.filter(p=>p.on&&p.cap&&p.cap.fuel&&p.d.kind==='tank'&&p.pos&&!p.pose);if(!tanks.length)return;dt=Math.min(dt,.1);
  const R=Math.random,low=typeof quality==='string'&&quality==='low'?.5:1,f=localFrame(S.r),
    W=(p,a,y,r)=>add(S.r,qrot(S.q,sub([p.pos[0]+Math.cos(a)*r,p.y0+y,p.pos[2]+Math.sin(a)*r],S.cm))),out=a=>qrot(S.q,[Math.cos(a),0,Math.sin(a)]);
  if(pad){ICE.acc=0;ICE.wisp+=dt*ICE.wisps*low*Math.min(tanks.length,4);
    for(;ICE.wisp>1;ICE.wisp--){const p=tanks[R()*tanks.length|0],a=R()*6.2832,P=W(p,a,p.h*(.84+.12*R()),(p.d.r||.625)+.05);
      fxPuff(P,add(surfVel(S.body,P),add(mul(out(a),.25+.3*R()),add(mul(f.up,-.15-.2*R()),mul(f.e,.5+.4*R())))),{s0:.18+.12*R(),grow:.5+.4*R(),a0:.3,life:3+2*R()})}
    return}
  const age=S.mkLiftT!=null?simT-S.mkLiftT:1e9;if(age>ICE.T)return;
  ICE.acc+=dt*Math.min(ICE.max,ICE.rate*tanks.length)*low*Math.exp(-age/ICE.tau);
  for(;ICE.acc>1;ICE.acc--){const p=tanks[R()*tanks.length|0];if(!(markOf(p).frost>.05))continue;
    const a=R()*6.2832,lv=clamp(p.res.fuel/p.cap.fuel,0,1),P=W(p,a,p.h*lv*R(),(p.d.r||.625)+.02);
    fxPuff(P,add(S.v,mul(out(a),.4+1.2*R())),{s0:.035+.05*R(),grow:0,a0:.95,life:1.6+1.8*R(),g:mul(f.up,-ICE.g)})}}
function marksTick(){const dt=markT==null||simT<markT?0:Math.min(simT-markT,5);markT=simT;if(mode!=='flight'||!S||!dt)return;
  const b=S.body,pr=pressure(b,len(S.r)-b.R),eng=S.alive&&S.throttle>0?activeEngines(S):[];if(!S.landed&&!S.mkLift){S.mkLift=true;S.mkLiftT=simT}
  const pad=S.landed&&!S.mkLift,fb=qrot(qconj(S.q),sub(S.v,surfVel(b,S.r))),sp=len(fb),base=(1+2*(1-pr))*S.throttle,
    qE=S.alive&&b.atm?plasmaHeat(b,S.r,S.v,S.qHeat):0,kH=qE>1.5e4?clamp(Math.log(qE/1.5e4)/Math.log(1.6e5/1.5e4),0,1.5):0;
  for(const p of S.parts){if(!p.on)continue;const m=markOf(p);
    if(p.cap.fuel)m.frost=pad?1:Math.max(0,m.frost-dt*(1/45+sp/6000));
    if(p.T>480){m.char=Math.max(m.char,clamp((p.T-480)/(p.d.Tmax-480),0,1));if(sp>1)m.cd=madd(m.cd,fb,(p.T-480)*dt/sp)}
    if(p.cap.ablator)m.char=Math.max(m.char,clamp((p.T-420)/300,0,1),Math.min(1,3*(1-p.res.ablator/p.cap.ablator)));   // an ablator blackens far below its rating
    hotTo(m,kH,dt);if(kH>0&&sp>1)m.cd=madd(m.cd,fb,dt*kH/sp);   // the glow's windward side, also on parts whose bulk stays cool
    if(vacNozzle(p.d)){const tg=eng.includes(p)?S.throttle:0;m.glow+=(tg-m.glow)*(1-Math.exp(-dt/(tg>m.glow?6:12)))}}
  // (Q320, B4.3) the ship sheds sparks of ablator (and flakes of paint) from its hot face, as falling stages do
  if(kH>0&&b===TELLUS&&sp>1){const abl=S.parts.some(p=>p.on&&p.cap.ablator&&p.res.ablator>0),va=sub(S.v,surfVel(b,S.r));SPK.n+=dt*kH*(abl?45:12);
    for(;SPK.n>1&&SPK.k<40;SPK.n--,SPK.k++){const R=Math.random,u=norm([R()-.5,R()-.5,R()-.5]);
      fxPuff(madd(S.r,u,S.radius*.8),add(madd(S.v,va,-(.02+.05*R())),mul(u,6*R())),{s0:.025+.035*R(),grow:0,a0:.9,life:.3+.7*R(),hot:abl?2.2:1.4})}SPK.n=Math.min(SPK.n,1);SPK.k=0}
  iceTick(dt,pad,pr);   // (Q639) ice off the tanks at liftoff, vapor from them on the pad
  ventTick(dt);   // (Q294) broken tanks venting
  if(S.wet&&!S.mkSplash){S.mkSplash=true;splashFx(S)}   // (Q267) the moment it hits the sea
  if(S.wet&&S.mkSplash)splashContact(S);
  if(S.landed&&S.water)surfFx(S,b,S.r,S.q,S.yTop-S.yBot,S.radius||1,dt);   // (Q335) afloat: the waterline laps
  for(const e of eng){const top=e.y0+e.h;markOf(e).soot=Math.min(1,markOf(e).soot+dt*base/60);
    for(const p of S.parts){const dy=p.y0-top;if(!p.on||p===e||dy<-.01||dy>3||Math.abs(p.pos[0]-e.pos[0])>.05||Math.abs(p.pos[2]-e.pos[2])>.05)continue;
      const m=markOf(p);m.soot=Math.min(1,m.soot+dt*base/80*(1-dy/3))}}
  for(const d of debris){const kH=d.body.atm?DEBH.get(d)?.k||0:0;
    if(!d.float)d.mkV=len(sub(d.v,surfVel(d.body,d.r)));else{if(d.mkR==null)d.mkR=debrisGeo(d).radius;   // (Q335) a stage that comes down in the sea: the splash, then the waterline
      if(!d.mkSplash){d.mkSplash=true;splashFx({body:d.body,r:d.r,touchV:d.mkV||10,mass:d.mass,radius:d.mkR})}surfFx(d,d.body,d.r,d.q,d.len||4,d.mkR,dt)}
    for(const p of d.parts){const m=MARKS.get(p);if(!m)continue;m.frost=Math.max(0,m.frost-dt/45);m.glow*=Math.exp(-dt/12);hotTo(m,kH,dt)}}}
// the marks of these parts into the mesh shader's per-part-index uniforms (zeros for parts without marks, and for [])
// (Q637) the word down the hull: the home power's short name (POWERS[HOME].root), capitals, at most 12 letters, as
// FONT57's bits split for the shader. Every ship drawn carries it (a rival's craft too: no ship knows its owner here).
let HULL_FX=true,GRAIN_FX=true,CABIN_FX=true;const HULL={s:null,a:new Int32Array(24),n:0};
function hullWord(){return typeof POWERS!=='undefined'&&typeof HOME!=='undefined'&&POWERS[HOME]?String(POWERS[HOME].root||''):''}
function hullBits(w){w=String(w).normalize('NFD').replace(/[^A-Za-z -]/g,'').toUpperCase().trim().slice(0,12);const a=new Int32Array(24);
  for(let i=0;i<w.length;i++){const g=FONT57[w[i]],b=g?parseInt(g,36):0;a[i*2]=Math.floor(b/32768);a[i*2+1]=b%32768}return{a,n:w.length}}
function setHull(u){if(!u.uTxN)return;const w=HULL_FX?hullWord():'';if(w!==HULL.s){const b=hullBits(w);HULL.s=w;HULL.a=b.a;HULL.n=b.n}
  gl.uniform1i(u.uTxN,HULL.n);if(u['uTx[0]'])gl.uniform2iv(u['uTx[0]'],HULL.a);if(u.uSf)gl.uniform2f(u.uSf,GRAIN_FX?1:0,CABIN_FX?1:0)}
function setMarks(u,parts){setHull(u);MKA.fill(0);CHA.fill(0);HTA.fill(0);AOA.fill(0);for(const p of parts){const i=p.i,w=AOS.get(p);if(w&&i!=null&&i>=0&&i<96)AOA.set(w,i*4)}   // (Q316) the steps' ledges, the creases' spans
  gl.uniform4fv(u['uAo[0]'],AOA);
  for(const p of parts){const i=p.i,m=MARKS.get(p);if(!m||i==null||i<0||i>=96)continue;
    MKA.set([m.soot,m.frost,p.cap&&p.cap.fuel?clamp(p.res.fuel/p.cap.fuel,0,1):0,m.glow],i*4);const l=len(m.cd);
    CHA.set(l>1e-9?[m.cd[0]/l,m.cd[1]/l,m.cd[2]/l,m.char]:[0,0,0,m.char],i*4);HTA[i]=m.hot||0}
  gl.uniform4fv(u['uMk[0]'],MKA);gl.uniform4fv(u['uCh[0]'],CHA);gl.uniform4fv(u['uHt[0]'],HTA);setMoves(u,parts)}
// the moving parts of these parts into the mesh shader's uMv table (QUEUE Q23): engine bells turned by their gimbal
// (p.gv: the thrust along tdir + gv, the bell turning about its throat) and steerable fins' flaps by the plate's deflection
// (p.fd, rad, the sim's sign, times FLAP_GAIN: the sim turns the whole plate, the drawing a flap a quarter of its chord,
// so the flap swings further to read; Q635). Up to 16; parts at rest are left out.
const MVA=new Float32Array(48*4),BELL_YT=new Map();
function bellThroat(d){let y=BELL_YT.get(d.key);if(y!=null)return y;const a=[],b=d.sc?PARTS[d.base]:d;partShape(a,{d:b,pos:[0,0,0],y0:0,h:b.h,i:0});y=0;
  for(let i=0;i<a.length;i+=VX)if(a[i+14]%32===KIND.bell){y=a[i+13];break}y*=d.sc||1;BELL_YT.set(d.key,y);return y}
function engMove(p){const g=p.gv;if(!g||Math.abs(g[0])+Math.abs(g[1])+Math.abs(g[2])<1e-5)return null;const t=p.tdir||[0,1,0],q=qFromTo(t,norm(add(t,g)));
  let pv=[p.pos[0],p.y0+bellThroat(p.d),p.pos[2]];if(p.tdir){const m=[p.pos[0],p.y0+p.h,p.pos[2]];pv=add(m,qrot(tiltQ(p.tdir),sub(pv,m)))}return{pv,q}}
// an engine's exhaust frame (vessel coordinates): qt its tilt (null: straight down the axis), ex the nozzle exit. Follows
// the cant (tdir, about the mount) and the gimbal (about the throat), so the plume leaves the bell where it is drawn.
function plumeFrame(e){const t=e.tdir||null;let ex=[e.pos[0],e.y0,e.pos[2]],qt=t?tiltQ(t):null;
  if(t&&e.h){const m=[e.pos[0],e.y0+e.h,e.pos[2]];ex=add(m,qrot(qt,sub(ex,m)))}   // (escape-tower nozzles carry no h: their exit is their mount)
  const mv=MOVES_FX?engMove(e):null;if(mv){qt=tiltQ(norm(add(t||[0,1,0],e.gv)));ex=add(mv.pv,qrot(mv.q,sub(ex,mv.pv)))}return{qt,ex}}
let INTERSTAGE_FX=true;   // false: no interstage covers (A/B, Q102 step 4)
let MOVES_FX=true;   // false: bells and fin plates stay put (A/B)
function setMoves(u,parts){MVA.fill(0);let n=0;if(MOVES_FX)for(const p of parts){if(n>=16)break;const i=p.i;if(i==null||i<0||i>=96||!p.on)continue;const d=p.d;
    if(d.kind==='engine'){const e=engMove(p);if(!e)continue;MVA.set([...e.pv,i,1,0,0,0,...e.q],n*12);n++}
    else if(d.ctl&&p.fd&&p.fd.some(x=>Math.abs(x)>1e-4)){const g=FIN_FX?FLAP_GAIN:0,f=j=>(p.fd[j]||0)*g;   // (Q635) the pivot is the flap's hinge line, FLAP_CH of the chord above the trailing edge
      if(d.kind==='fins')MVA.set([p.pos[0],p.y0+FLAP_CH*d.chord,p.pos[2],i,2,0,0,0,f(0),f(1),f(2),f(3)],n*12);
      else MVA.set([p.pos[0],p.y0+FLAP_CH*d.h,p.pos[2],i,3,Math.cos(p.phi),Math.sin(p.phi),0,f(0),0,0,0],n*12);n++}}
  gl.uniform4fv(u['uMv[0]'],MVA)}
// (Q640, PLAYTEST #122) the far cap wound like the wall. lathe() winds both caps one way, right for a profile that climbs;
// this one descends, so its far cap faced the other way from its wall and was culled with the wrong half: seen from
// behind (the chase camera in space) the plume had a hole the cap's shape, with a straight edge
const PLUME=(()=>{const a=[],w=[1,1,1],pr=[],n=24;for(let i=0;i<=16;i++)pr.push([1,-i/16,w]);lathe(a,pr,[0,0,0],n,[true,false]);
  for(let j=0;j<n;j++){const a0=j/n*6.2832,a1=(j+1)/n*6.2832;pv(a,[0,-1,0],[0,-1,0],w);pv(a,[Math.cos(a1),-1,Math.sin(a1)],[0,-1,0],w);pv(a,[Math.cos(a0),-1,Math.sin(a0)],[0,-1,0],w)}return makeMesh(a)})();
// (Q642) in space, by kind. sc: how much sunlight the exhaust scatters (× PLUME_SC): a liquid engine's is gas with a little
// soot or none, nearly invisible but for the glow at the bell; a solid's is a cloud of alumina, bright. hot: how far down
// the plume its own glow lasts in vacuum (0: the gas cools as it spreads; a solid's particles stay incandescent)
// (Q640) len: the flame's length in air (× 22 exit radii at full throttle); lum: how luminous it is beside kerolox's sooty
// flame (× PLK): solids brighter still, alcohol under half, hydrogen's nearly invisible
// propellant profiles (Waterfall's "templates"): colours of core, diamonds, afterburning mantle, gas glow, soot absorption
// per channel; K = gains [core, diamonds, mantle, soot]. Engines pick one plus their exit pressure pe (atm) in PFX.
const PROPS={
  // ig: the igniter's flash colour and length (s), rich: how long the fuel-rich start lasts (s)
  kerolox:{len:2,lum:1,sc:.2,hot:0,ig:[.25,1,.35],igT:.3,rich:.7,tail:.8,co:[1,.72,.4],di:[1,.88,.65],ma:[1,.42,.1],va:[1,.42,.12],so:[.75,.9,1.05],K:[5,2.5,1.3,.5],op:1.2},
  alcohol:{len:1.3,lum:.3,sc:.15,hot:0,ig:[1,.75,.35],igT:.15,rich:.4,tail:.4,co:[1,.86,.72],di:[1,.85,.6],ma:[1,.6,.3],va:[.9,.65,.55],so:[.8,.9,1],K:[2.6,2.6,1.6,.04],op:.8},
  hypergolic:{len:1.2,lum:.3,sc:.12,hot:0,ig:[1,.55,.5],igT:.05,rich:.15,tail:.15,co:[1,.62,.45],di:[1,.72,.52],ma:[1,.48,.36],va:[1,.5,.4],so:[.35,.75,1.4],K:[2.4,1.8,.5,0],op:.25,pf:1.6},   // pf (Q319): the brown NO₂ puff of a fuel-rich start (so absorbs blue: brown)
  // solid: aluminised composite, blinding white-yellow, nearly opaque, few diamonds; its smoke is white (alumina)
  solid:{len:2.2,lum:1.3,sc:1.6,hot:.6,ig:[1,.95,.8],igT:.06,rich:.12,tail:.35,co:[1,.92,.78],di:[1,.9,.75],ma:[1,.62,.3],va:[1,.82,.6],so:[1,1,1],K:[7,.4,1.6,0],op:1.6},
  hydrolox:{len:1,lum:.15,sc:.06,hot:0,ig:[.6,.6,1],igT:.05,rich:.1,tail:.1,co:[.55,.65,1],di:[1,.62,.75],ma:[.6,.5,.95],va:[.45,.55,1],so:[1,1,1],K:[1.2,2.6,.15,0],op:.03}};
const PFX={les:{prop:'solid',pe:.9},sparrow:{prop:'alcohol',pe:.9},wren:{prop:'hypergolic',pe:.12},petrel:{prop:'kerolox',pe:.025},
  kestrel:{prop:'kerolox',pe:.75},condor:{prop:'kerolox',pe:.8},albatross:{prop:'kerolox',pe:.7}};
// an engine without an entry: kerolox, with a vacuum nozzle if its sea-level Isp is under half its vacuum one
// (Q642) a solid motor without an entry (the kick motors) is a solid: it drew a kerosene flame
const pfxOf=d=>PFX[d.key]||PFX[d.base]||(d.solid?{prop:'solid',pe:.3}:{prop:'kerolox',pe:d.ispA<0.5*d.ispV?.025:.75});
// (Q644, Caio: "at the lowest level of burn, the plume seems very bright… there should be some ramp-up") the flame's
// brightness with throttle: was 0.45 + 0.55 thr, so the lowest setting burned at half of full. Now 0.08 + 0.92 thr^1.4
const plumeGain=thr=>.08+.92*Math.pow(clamp(thr,0,1),1.4);
// render-side spool: plumes grow over ~0.3 s after ignition (and follow throttle with the same lag)
// the ground under the ship, camera-relative: on (within 300 m of) the launch pad its frame (x east, y up, z south down the
// flame channel), else the terrain below with an arbitrary heading. {O, X, Y, Z, pad}
function groundFrame(camW){const b=S.body,p=add(bodyPos(b,simT),S.r);
  if(b===TELLUS){const F=padFrame(camW),d=sub(sub(p,camW),F.O),hz=sub(d,mul(F.Y,dot(d,F.Y)));if(len(hz)<300)return{O:F.O,X:F.X,Y:F.Y,Z:F.Z,pad:true}}
  const up=norm(S.r),g=add(bodyPos(b,simT),mul(up,groundR(b,toPF(b,S.r,simT)))),X=norm(cross(up,Math.abs(up[1])<.9?[0,1,0]:[1,0,0]));
  return{O:sub(g,camW),X,Y:up,Z:cross(X,up),pad:false}}
// the plumes' light, one point light for all burning engines: at the flame's bright part (a quarter of the plume down,
// lower when the jet reaches the ground), coloured from the propellant's core and mantle, strength ∝ exit area × spool,
// with the plume's flicker. PLT = {p: [camera-relative position, core radius], c: colour × strength, g: ground info}.
let CLOUD_VOL=true;   // false: the flat shell everywhere (A/B)
let ICE_VARY=true;   // false: the old uniform ice caps on the high ranges (A/B, Q52)
let POLAR_FX=true;   // false for comparisons without sea ice and ice streams
let REEF_FX=true;    // false for comparisons without the tropical reef survey
let VOLCANO_FX=true; // false for comparisons without the lava fields and crater minerals
let FJORD_FX=true;   // false for the original smooth fjord banks
let HORIZON_FX=true; // false reproduces the short march along a near slope
let CLOUD_VARY=true;   // false: no 9 km swell in the deck's top heights (A/B, Q65: a more varied deck seen from 8 km)
let CLOUD_SHADOW_V=true;   // false: the ground keeps the shell's cloud shadow under the volume too (A/B, Q65)
let CLOUD_DT=0;   // debug/reference views only: shifts the drawn weather in time (s). cloudAt (satellites) ignores it
// the coverage texture for the near cloud volume: 512² over ±50 km round the point under the camera (planet-fixed,
// gnomonic). Re-baked when the camera has moved 5 km or the weather has drifted (uCT) noticeably.
const COV={tex:null,fb:null,n0:512,ext:5e4,vd:4e4,c0:[0,1,0],e:[1,0,0],n:[0,0,1],ct:-1};
function covBake(camW){const th=bodyTheta(TELLUS,simT),c=Math.cos(th),s=Math.sin(th),u=norm(camW),
    c0=[c*u[0]-s*u[2],u[1],s*u[0]+c*u[2]],ct=((tNow()+CLOUD_DT)*2e-4)%500;   // the camera's direction, planet-fixed: uProt·u (uProt's columns are (c,0,s), (0,1,0), (−s,0,c))
  if(COV.tex&&dot(c0,COV.c0)>Math.cos(5000/TELLUS.R)&&Math.abs(ct-COV.ct)<.02)return;
  if(!COV.tex){COV.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,COV.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,COV.n0,COV.n0,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    COV.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,COV.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,COV.tex,0)}
  const e=norm(cross([0,1,0],c0)),n=cross(c0,e);Object.assign(COV,{c0,e,n,ct});
  const u2=PCOV.u;gl.useProgram(PCOV.p);gl.bindFramebuffer(gl.FRAMEBUFFER,COV.fb);gl.viewport(0,0,COV.n0,COV.n0);gl.disable(gl.DEPTH_TEST);
  gl.uniform1f(u2.uCT,ct);gl.uniform1f(u2.uPR,TELLUS.R);gl.uniform1f(u2.uCvX,COV.ext);gl.uniform3fv(u2.uCv0,c0);gl.uniform3fv(u2.uCvE,e);gl.uniform3fv(u2.uCvN,n);
  gl.bindVertexArray(quadVAO);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFB());gl.enable(gl.DEPTH_TEST)}
// (Q379) the volume's shadow baked on the coverage's grid: each texel is the light reaching the slab's base (2 km) through
// the slab toward the sun (5 steps, as cloudShadowV marched per pixel before). Planet-fixed (uProt = I, the sun turned
// into the planet's frame). Re-baked with the coverage, or when the sun has turned 0.1° over the ground
const SHD_FS=SKY_FS.slice(0,SKY_FS.lastIndexOf('void main(){'))+`
void main(){vec2 xy=vNdc*uCvX;vec3 u=normalize(uCv0+(xy.x*uCvE+xy.y*uCvN)/uPR);float s=dot(u,uSun);if(s<=.02){o=vec4(1.);return;}
 vec3 P=u*(uPR+2000.);float dt=min(3500./s,30000.)/5.,od=0.;
 for(int i=0;i<5;i++)od+=cloudDens(P+uSun*(float(i)+.5)*dt);
 o=vec4(max(exp(-od*dt/180.),.25),0.,0.,1.);}`;
const PSHD=mkProg(QUAD_VS,SHD_FS);
const SHD={tex:null,fb:null,key:''};
function shdBake(){const th=bodyTheta(TELLUS,simT),c=Math.cos(th),s=Math.sin(th),sp=[c*SUN[0]-s*SUN[2],SUN[1],s*SUN[0]+c*SUN[2]],
    key=[COV.ct,...COV.c0,CLOUD_VARY?1:0].join(',');
  if(SHD.tex&&SHD.key===key&&dot(sp,SHD.sp)>Math.cos(.0017))return;
  if(!SHD.tex){SHD.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHD.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,COV.n0,COV.n0,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    SHD.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,SHD.tex,0)}
  SHD.key=key;SHD.sp=sp;const u=PSHD.u;gl.useProgram(PSHD.p);gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.fb);gl.viewport(0,0,COV.n0,COV.n0);gl.disable(gl.DEPTH_TEST);
  gl.uniformMatrix3fv(u.uProt,false,[1,0,0,0,1,0,0,0,1]);gl.uniform3fv(u.uSun,sp);gl.uniform1f(u.uPR,TELLUS.R);gl.uniform1f(u.uCT,COV.ct);gl.uniform1f(u.uVv,CLOUD_VARY?1:0);
  gl.uniform1f(u.uCvX,COV.ext);gl.uniform3fv(u.uCv0,COV.c0);gl.uniform3fv(u.uCvE,COV.e);gl.uniform3fv(u.uCvN,COV.n);
  gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,COV.tex);gl.uniform1i(u.uCov,6);gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(quadVAO);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFB());gl.enable(gl.DEPTH_TEST)}
let BLOOM=true;   // false: no glow (Low; A/B). The frame still goes through the HDR target and the composite (Q314)
const HDR_RT=!!gl.getExtension('EXT_color_buffer_float');   // RGBA16F targets; without it, RGBA8 (light above 1 clips)
const SCN={w:0,h:0,on:false};
function texRT(w,h,ldr){const t=gl.createTexture(),f16=HDR_RT&&!ldr;gl.bindTexture(gl.TEXTURE_2D,t);   // ldr: 8 bits (the graded frame, Q560)
  gl.texImage2D(gl.TEXTURE_2D,0,f16?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,fb,w,h}}
// the scene target for this frame size (multisampled colour + depth/stencil, a resolve texture, the bloom chain)
function sceneTarget(w,h){if(SCN.w===w&&SCN.h===h)return SCN;
  if(SCN.ms){gl.deleteFramebuffer(SCN.ms);gl.deleteRenderbuffer(SCN.rc);gl.deleteRenderbuffer(SCN.rd);for(const x of[SCN.res,SCN.out,SCN.aa,...SCN.chain]){gl.deleteTexture(x.t);gl.deleteFramebuffer(x.fb)}}
  const ns=Math.min(4,gl.getParameter(gl.MAX_SAMPLES)),rc=gl.createRenderbuffer(),rd=gl.createRenderbuffer(),ms=gl.createFramebuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ns,HDR_RT?gl.RGBA16F:gl.RGBA8,w,h);
  gl.bindRenderbuffer(gl.RENDERBUFFER,rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ns,gl.DEPTH24_STENCIL8,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rc);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rd);
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  const res=texRT(w,h),out=texRT(w,h,true),aa=texRT(w,h,true),chain=[2,4,8,16].map(k=>texRT(Math.max(1,Math.ceil(w/k)),Math.max(1,Math.ceil(h/k))));
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);Object.assign(SCN,{w,h,ms,rc,rd,res,out,aa,chain,ok});return SCN}
// the framebuffer the 3D frame is being drawn into (passes that render elsewhere mid-frame come back to it)
const sceneFB=()=>SCN.on?SCN.ms:null;
function bloomBegin(w,h){SCN.on=false;const T=sceneTarget(w,h);if(!T.ok)return;SCN.on=true;gl.bindFramebuffer(gl.FRAMEBUFFER,T.ms)}
// (Q314) the grade: a 32³ LUT on AgX's display values. D18.1, 1960s press photography: contrast back into AgX's soft
// curve (a logit S, per channel, and a little saturation back, since AgX desaturates), blacks a little crushed toward blue-black, warm
// highlights. One LUT for now; a LUT per era later (BEAUTY B0.4)
const GRADE={c:1.4,b:-.06,sat:1.12,warm:[.035,.008,-.045],cool:[-.012,-.004,.018],K:.22,vg:.2,gr:.012};   // (Q392, PLAYTEST #89) grain .035 → .012: ~3.7 grey levels of noise in a smooth hazy sky read as dither; .012 still dithers the 8-bit output
function gradeFn(r,g,b){const lg=x=>{x=Math.min(Math.max(x,1e-4),1-1e-4);return Math.log(x/(1-x))},sg=x=>1/(1+Math.exp(-x));
  let o=[r,g,b].map(x=>x<=0?0:sg(GRADE.c*lg(x)+GRADE.b));{const y=.2126*o[0]+.7152*o[1]+.0722*o[2];o=o.map(x=>y+(x-y)*GRADE.sat)}const Y=.2126*o[0]+.7152*o[1]+.0722*o[2],hi=Y*Y,lo=4*Y*(1-Y)*(1-Y);
  return o.map((x,i)=>Math.min(1,Math.max(0,x+GRADE.warm[i]*hi+GRADE.cool[i]*lo)))}
const GRADE_LUT=(()=>{const n=32,d=new Uint8Array(n*n*n*4);for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){const o=gradeFn(r/(n-1),g/(n-1),b/(n-1)),k=((b*n+g)*n+r)*4;
    d[k]=Math.round(o[0]*255);d[k+1]=Math.round(o[1]*255);d[k+2]=Math.round(o[2]*255);d[k+3]=255}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
  for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,w,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_3D,null);return t})();
// (Q314, BEAUTY B0.3) auto-exposure: the log-mean luminance of the 1/16 level (centre-weighted), read back a frame or
// two late without stalling (a pixel-pack buffer and a fence), turned into one exposure E for the frame, eased in log
// over ~1 s. Partial adaptation (E ∝ L^−a, a < 1): night stays darker than day, the plume's glare still darkens the
// sky. Highlight priority: the brightest 2 % of the frame (H) may not pass hi/E, so a sunlit planet in black space or
// the paper under the desk lamp isn't blown. (Q385) H reads each 1/16 texel's brightest spot (the chain's alpha), not
// its blur: a disc of small bright clouds on black read H ≈ 0.9 through the blur and was exposed ~3× too bright; hi
// 2.4 → 2 with it (only bright-on-black frames reach the cap: orbit, the planet from afar, a fireball). L and H are the scene's own light (before E), so there is no feedback loop. E.auto false holds E (A/B, refset).
const EXPO={E:1,t:1,L:null,auto:true,cal:1,Lref:.35,a:.55,floor:.03,hi:2,H:null,min:.25,max:4,tau:.35,pbo:null,fence:null,buf:null,w:0,h:0,last:0};
function expoTarget(L,Hi){return Math.min(EXPO.max,EXPO.hi/Math.max(Hi??0,1e-6),Math.max(EXPO.min,EXPO.cal*Math.pow(EXPO.Lref/Math.max(L,1e-6),EXPO.a)))}
function expoMean(a,w,h){let s=0,ws=0;const Ls=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,L=.2126*a[k]+.7152*a[k+1]+.0722*a[k+2],m=a[k+3],
    u=(x+.5)/w*2-1,v=(y+.5)/h*2-1,wt=1-.6*Math.min(1,(u*u+v*v)/2);Ls[y*w+x]=m>=0&&m<1e30?m:0;if(!(L>=0&&L<1e30))continue;s+=wt*Math.log2(Math.min(Math.max(L,EXPO.floor),1e4));ws+=wt}Ls.sort();EXPO.H=Ls[Math.floor(Ls.length*.98)];return ws>0?Math.pow(2,s/ws):null}
function expoTick(T){const c=T.chain[3],now=performance.now(),dt=Math.min(.25,(now-EXPO.last)/1000);EXPO.last=now;
  if(EXPO.fence&&gl.getSyncParameter(EXPO.fence,gl.SYNC_STATUS)===gl.SIGNALED){gl.deleteSync(EXPO.fence);EXPO.fence=null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,EXPO.pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,EXPO.buf);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    EXPO.L=expoMean(EXPO.buf,EXPO.w,EXPO.h)??EXPO.L;if(EXPO.L)EXPO.t=expoTarget(EXPO.L,EXPO.H)}
  if(!EXPO.fence&&HDR_RT){if(!EXPO.pbo)EXPO.pbo=gl.createBuffer();const n=c.w*c.h*4;
    if(!EXPO.buf||EXPO.buf.length!==n){EXPO.buf=new Float32Array(n);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,EXPO.pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,n*4,gl.STREAM_READ)}
    EXPO.w=c.w;EXPO.h=c.h;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,EXPO.pbo);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,c.fb);gl.readPixels(0,0,c.w,c.h,gl.RGBA,gl.FLOAT,0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);EXPO.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)}
  if(EXPO.auto)EXPO.E=Math.exp(Math.log(EXPO.E)+(Math.log(EXPO.t)-Math.log(EXPO.E))*(1-Math.exp(-dt/EXPO.tau)))}
// the exposure settled at once, for the reference views and stills (a blocking read; never in play)
function expoNow(){const T=SCN;if(!T.chain||!HDR_RT)return;const c=T.chain[3],a=new Float32Array(c.w*c.h*4);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,c.fb);gl.readPixels(0,0,c.w,c.h,gl.RGBA,gl.FLOAT,a);EXPO.L=expoMean(a,c.w,c.h)??EXPO.L;if(EXPO.L)EXPO.t=expoTarget(EXPO.L,EXPO.H);if(EXPO.auto)EXPO.E=EXPO.t}
// (Q560) the upscale. When the scaler has the 3D view below the screen's pixels, the graded frame used to be stretched by
// the browser (bilinear: soft, and blocky on edges). Now the canvas stays at device pixels and this pass brings the
// frame up: Catmull-Rom through nine bilinear taps (it keeps edges where bilinear smears them), then a sharpen against
// the local mean, held inside the range of the four nearest texels so no edge rings or haloes. Done on the graded
// 8-bit frame, where a step in value is a step the eye sees. The film grain is laid here, at device pixels: grain the
// size of an upscaled texel reads as blocks. uSh: the sharpen (more the further the frame is stretched).
// (v1.366; Caio 2026-11-18, on v1.365: "the greebling on the craft and other elements still have the same issue") The
// same pass brings the frame DOWN when the 3D view is drawn above the screen's pixels (High, when the GPU has room:
// QUAL.high.rs, resNext). What the edge filter can't mend is anything about a pixel wide: a handrail, a feed line, the
// stripes of a roundel, a rivet row. Those need more samples, and averaged after the grade, where the multisample
// resolve averages before it. uDn = the view's pixels per canvas pixel; above 1, four bilinear taps a quarter of a
// canvas pixel out (at 2× exactly the 2×2 box, at 1.5× a trapezoid 1.75 texels wide), no sharpen.
const UPS_FS=`#version 300 es
precision highp float;in vec2 vNdc;out vec4 o;uniform sampler2D uS;uniform vec2 uSz;uniform float uSh,uGr,uT,uDn;
void main(){vec2 uv=vNdc*.5+.5,sp=uv*uSz,tc=floor(sp-.5)+.5,f=sp-tc,px=1./uSz;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2;
 vec2 t0=(tc-1.)*px,t3=(tc+2.)*px,t12=(tc+w2/w12)*px;
 vec3 c;if(uDn>1.){vec2 q=.25*uDn*px;c=(texture(uS,uv-q).rgb+texture(uS,uv+vec2(q.x,-q.y)).rgb+texture(uS,uv+vec2(-q.x,q.y)).rgb+texture(uS,uv+q).rgb)*.25;}else{
 c=texture(uS,vec2(t0.x,t0.y)).rgb*w0.x*w0.y+texture(uS,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(uS,vec2(t3.x,t0.y)).rgb*w3.x*w0.y
  +texture(uS,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(uS,vec2(t12.x,t12.y)).rgb*w12.x*w12.y+texture(uS,vec2(t3.x,t12.y)).rgb*w3.x*w12.y
  +texture(uS,vec2(t0.x,t3.y)).rgb*w0.x*w3.y+texture(uS,vec2(t12.x,t3.y)).rgb*w12.x*w3.y+texture(uS,vec2(t3.x,t3.y)).rgb*w3.x*w3.y;
 vec3 a=texture(uS,tc*px).rgb,b=texture(uS,(tc+vec2(1.,0.))*px).rgb,d=texture(uS,(tc+vec2(0.,1.))*px).rgb,e=texture(uS,(tc+1.)*px).rgb;
 vec3 lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));
 c=clamp(c+uSh*(c-(a+b+d+e)*.25),lo,hi);}
 vec2 g=gl_FragCoord.xy+uT;float n=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(g,vec2(39.3468,11.135)))*24634.6345)-1.;
 float Y=dot(c,vec3(.2126,.7152,.0722));o=vec4(c+n*uGr*(.35+2.6*Y*(1.-Y)),1.);}`;
// ---- (Q316 follow-up; Caio 2026-11-18: "the edges of things still show up pixelated") an edge filter on the graded frame.
// The scene's 4× multisampling is resolved by a blit before the tone map, in scene light: a sunlit hull is far over
// display white there, so a pixel a quarter covered by it against space is near white once graded, and the edge steps
// (22 → 187 of 255 in one pixel, notes/look.md § v1.364). WebGL2 can't read the samples one by one, so the edge is
// mended where a step is what the eye sees: after the grade. FXAA's edge walk (Lottes): where a pixel's contrast with its
// four neighbours is over a threshold, find which way the edge runs, walk along it both ways to where it ends (up to
// ~20 px), and shift the lookup across the edge by the pixel's place in that span, so a staircase becomes a ramp. No
// sub-pixel blur term: a star is one bright pixel, its span ends at once on both sides, and it is left exactly as it
// was; so is a straight one-pixel line. The film grain is added after (uGr; 0 when the upscale pass adds it).
// EDGE_AA = false: the frame as before (A/B)
let EDGE_AA=true;
const AA_FS=`#version 300 es
precision highp float;in vec2 vNdc;out vec4 o;uniform sampler2D uS;uniform vec2 uPx;uniform float uGr,uT;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
float Lt(vec2 p){return L(texture(uS,p).rgb);}
void main(){vec2 uv=vNdc*.5+.5;vec3 c=texture(uS,uv).rgb;float lM=L(c),lN=Lt(uv+vec2(0.,uPx.y)),lS=Lt(uv-vec2(0.,uPx.y)),lE=Lt(uv+vec2(uPx.x,0.)),lW=Lt(uv-vec2(uPx.x,0.));
 float mx=max(lM,max(max(lN,lS),max(lE,lW))),mn=min(lM,min(min(lN,lS),min(lE,lW)));
 if(mx-mn>=max(.05,mx*.125)){float lNE=Lt(uv+uPx),lSW=Lt(uv-uPx),lNW=Lt(uv+vec2(-uPx.x,uPx.y)),lSE=Lt(uv+vec2(uPx.x,-uPx.y));
  float eH=abs(lNW+lSW-2.*lW)+2.*abs(lN+lS-2.*lM)+abs(lNE+lSE-2.*lE),eV=abs(lNW+lNE-2.*lN)+2.*abs(lW+lE-2.*lM)+abs(lSW+lSE-2.*lS);
  bool hz=eH>=eV;float l1=hz?lS:lW,l2=hz?lN:lE,g1=abs(l1-lM),g2=abs(l2-lM),gs=.25*max(g1,g2),st=hz?uPx.y:uPx.x,lA;
  if(g1>=g2){st=-st;lA=.5*(l1+lM);}else lA=.5*(l2+lM);
  vec2 p=uv,off=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);if(hz)p.y+=st*.5;else p.x+=st*.5;
  vec2 p1=p-off,p2=p+off;float e1=Lt(p1)-lA,e2=Lt(p2)-lA;bool r1=abs(e1)>=gs,r2=abs(e2)>=gs;
  for(int i=0;i<10;i++){if(r1&&r2)break;float q=i<4?1.:i<6?1.5:i<9?2.:4.;
   if(!r1){p1-=off*q;e1=Lt(p1)-lA;r1=abs(e1)>=gs;}if(!r2){p2+=off*q;e2=Lt(p2)-lA;r2=abs(e2)>=gs;}}
  float d1=hz?uv.x-p1.x:uv.y-p1.y,d2=hz?p2.x-uv.x:p2.y-uv.y,po=.5-min(d1,d2)/(d1+d2);
  if(((d1<d2?e1:e2)<0.)!=(lM<lA)){vec2 f=uv;if(hz)f.y+=po*st;else f.x+=po*st;c=texture(uS,f).rgb;}}
 vec2 g=gl_FragCoord.xy+uT;float n=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(g,vec2(39.3468,11.135)))*24634.6345)-1.;
 float Y=dot(c,vec3(.2126,.7152,.0722));o=vec4(c+n*uGr*(.35+2.6*Y*(1.-Y)),1.);}`;
const PAA=mkProg(QUAD_VS,AA_FS);
let UPSCALE=true;   // false: the old way, the canvas at the 3D view's size and the browser's stretch (A/B)
const PUPS=mkProg(QUAD_VS,UPS_FS);
function bloomEnd(){if(!SCN.on)return;const T=SCN,w=T.w,h=T.h;SCN.on=false;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.res.fb);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.bindVertexArray(quadVAO);
  const u=PBLM.u;gl.useProgram(PBLM.p);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uT,0);
  if(BLOOM){let src=T.res;T.chain.forEach((dst,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.t);
    gl.uniform2f(u.uPx,.5/src.w,.5/src.h);gl.uniform1f(u.uTh,i===0?EXPO.E:0);gl.uniform1i(u.uMx,i===0?0:1);gl.drawArrays(gl.TRIANGLES,0,3);src=dst})}
  else{const dst=T.chain[3];gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,T.res.t);   // Low: the 1/16 level in one pass (sparser taps; only the exposure reads it)
    gl.uniform2f(u.uPx,4/w,4/h);gl.uniform1f(u.uTh,0);gl.uniform1i(u.uMx,2);gl.drawArrays(gl.TRIANGLES,0,3)}
  expoTick(T);
  const up=cv.width!==w||cv.height!==h;   // (Q560) the canvas is larger than the 3D view: grade into T.out, then the upscale pass
  const aa=EDGE_AA&&!!PAA;   // the edge filter reads the graded frame, so the grade goes to T.out even at 100 %
  gl.bindFramebuffer(gl.FRAMEBUFFER,up||aa?T.out.fb:null);gl.viewport(0,0,w,h);const c=PCOMP.u;gl.useProgram(PCOMP.p);
  [T.res,...T.chain].forEach((x,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x.t)});gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,GRADE_LUT);
  gl.uniform1i(c.uS,0);gl.uniform1i(c.uB1,1);gl.uniform1i(c.uB2,2);gl.uniform1i(c.uB3,3);gl.uniform1i(c.uB4,4);gl.uniform1i(c.uLut,5);
  gl.uniform2f(c.uP4,1/T.chain[3].w,1/T.chain[3].h);gl.uniform1f(c.uK,BLOOM?GRADE.K*.25:0);gl.uniform1f(c.uE,EXPO.E);gl.uniform1f(c.uT,fxNow()%997);
  {const r=Math.sqrt(w*w+h*h);gl.uniform2f(c.uAs,w/r,h/r)}gl.uniform1f(c.uVg,GRADE.vg);gl.uniform1f(c.uGr,up||aa?0:GRADE.gr);
  gl.uniform1i(c.uHn,HAZE.n);if(HAZE.n){gl.uniform4fv(c['uHa[0]'],HAZE.a);gl.uniform4fv(c['uHb[0]'],HAZE.b);gl.uniform1f(c.uHt,simT%1000)}gl.drawArrays(gl.TRIANGLES,0,3);
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,null);gl.activeTexture(gl.TEXTURE0);
  if(aa){const q=PAA.u;gl.bindFramebuffer(gl.FRAMEBUFFER,up?T.aa.fb:null);gl.useProgram(PAA.p);gl.bindTexture(gl.TEXTURE_2D,T.out.t);gl.uniform1i(q.uS,0);gl.uniform2f(q.uPx,1/w,1/h);
    gl.uniform1f(q.uGr,up?0:GRADE.gr);gl.uniform1f(q.uT,fxNow()%997);gl.drawArrays(gl.TRIANGLES,0,3)}
  if(up){const q=PUPS.u;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(PUPS.p);gl.bindTexture(gl.TEXTURE_2D,aa?T.aa.t:T.out.t);
    gl.uniform1i(q.uS,0);gl.uniform2f(q.uSz,w,h);gl.uniform1f(q.uSh,Math.max(0,Math.min(1,1.6*(1-w/cv.width))));gl.uniform1f(q.uDn,w/cv.width);gl.uniform1f(q.uGr,GRADE.gr);gl.uniform1f(q.uT,fxNow()%997);
    gl.drawArrays(gl.TRIANGLES,0,3);gl.viewport(0,0,w,h)}
  gl.depthMask(true);gl.enable(gl.DEPTH_TEST)}
// ---- fin-tip vapor: each fin tip's recent path, planet-fixed, with how much vapor it shed there. A fin sheds a tip
// vortex in proportion to its load: the cross-flow component along its normal (so in a turn two fins of a ring trail
// and two don't), dynamic pressure and angle of attack; condensation needs humid low air and subsonic-to-low-supersonic
// flow (the same window as the vapor cones, wider in Mach). Render-side; trails last ~1.2 s.
let FINTIP_FX=true;
const FTR=new Map(),FTV={buf:null,vao:null,n:0,cap:0};
function finTips(s){const out=[];for(const p of s.parts){if(!p.on)continue;const k=p.d.kind;
    if(k==='fins'){const sp=p.d.span,r=(p.d.r||R0)+sp;for(let i=0;i<4;i++){const a=i*Math.PI/2;out.push({key:p,i,pos:[p.pos[0]+r*Math.cos(a),p.y0+p.d.chord*.12,p.pos[2]+r*Math.sin(a)],nrm:[-Math.sin(a),0,Math.cos(a)]})}}
    else if(k==='rfin'){const a=p.phi||0,sp=p.d.span;out.push({key:p,i:0,pos:[p.pos[0]+sp*Math.cos(a),p.y0+p.h*.12,p.pos[2]+sp*Math.sin(a)],nrm:[-Math.sin(a),0,Math.cos(a)]})}}
  return out}
// Local incidence as in the fin plates in aero(): steering, translation
// and angular motion can load just one pair, even with the nose on course.
function tipFlow(f,vb,wb,cm,env,q){
  const dl=f.key.fd?.[f.i]||0,c=Math.cos(dl),n=[f.nrm[0]*c,-Math.sin(dl),f.nrm[2]*c];
  const v=add(vb,cross(wb,sub(f.pos,cm))),sa=clamp(dot(n,v)/Math.max(1,len(v)),-1,1);
  const aoa=Math.asin(Math.abs(sa)),base=env*sstep(.06,.2,aoa)*sstep(3e3,15e3,q);
  return {I:base,drift:mul(n,Math.sign(sa)*Math.min(5,Math.abs(sa)*23))}
}
let tipShip=null,tipTime=-Infinity;
function finTipTick(){
  if(tipShip!==S||simT<tipTime||simT-tipTime>.24)FTR.clear();
  tipShip=S;tipTime=simT;
  if(!FINTIP_FX||mode!=='flight'||!S||!S.alive||S.body!==TELLUS){FTR.clear();return}
  const h=len(S.r)-TELLUS.R,M=S.mach||0,va=sub(S.v,surfVel(TELLUS,S.r)),sp=len(va);
  for(const[k,t]of FTR){while(t.pts.length&&simT-t.pts[0].t>1.4)t.pts.shift();if(!t.pts.length)FTR.delete(k)}
  if(sp<30)return;const vb=qrot(qconj(S.q),mul(va,1/sp)),cr=[vb[0],0,vb[2]],cl=len(cr),aoa=Math.asin(Math.min(1,cl));
  const env=(1-sstep(5000,11000,h))*(1-sstep(1.3,1.8,M))*sstep(.25,.5,M),base=env*sstep(.06,.2,aoa)*sstep(3e3,15e3,S.qdyn||0);   // (Q647) from 3.5° off the flow (was 1°: two white wires beside the flame on any climb)
  const vel=mul(vb,sp),wb=qrot(qconj(S.q),S.w);
  for(const f of finTips(S)){const key=f.key.i*8+f.i,load=cl>1e-6?Math.abs(dot(f.nrm,cr))/cl:0;
    const {I,drift}=AERO_FLOW_FX?tipFlow(f,vel,wb,S.cm,env,S.qdyn||0):{I:base*load};
    let t=FTR.get(key);const pw=add(S.r,qrot(S.q,sub(f.pos,S.cm)));
    if(!t){if(I<.02)continue;t={pts:[]};FTR.set(key,t)}const last=t.pts[t.pts.length-1];
    if(last&&simT-last.t<1e-4)continue;
    if(I<.002&&last?.I<.002)continue;
    t.pts.push({pf:toPF(TELLUS,pw,simT),t:simT,I,seed:key*2.71,drift:drift&&toPF(TELLUS,qrot(S.q,drift),simT)})}}
function drawFinTips(VP,camW,R,U){if(!FTR.size)return;const th=bodyTheta(TELLUS,simT),c=Math.cos(th),sn=Math.sin(th),v=[];
  for(const t of FTR.values()){const P=t.pts;if(P.length<2)continue;
    const W=P.map(q=>{const a=simT-q.t,p=q.drift?madd(q.pf,q.drift,a/(1.+a)):q.pf;
      const x=p[0],y=p[1],z=p[2];return[c*x+sn*z-camW[0],y-camW[1],-sn*x+c*z-camW[2]]});
    // Share both edges across segments. Otherwise a turn opens cracks where
    // adjacent strips face the camera at slightly different angles.
    const sides=W.map((a,i)=>norm(cross(sub(W[Math.min(i+1,W.length-1)],W[Math.max(i-1,0)]),a)));
    for(let i=0;i<P.length-1;i++){const a=W[i],b=W[i+1],d=sub(b,a);const ln=len(d);if(ln<1e-4||P[i+1].t-P[i].t>.24)continue;
      const age0=simT-P[i].t,age1=simT-P[i+1].t;
      const w0=.15+1.1*Math.sqrt(age0),w1=.15+1.1*Math.sqrt(age1),al0=Math.min(.4,P[i].I*.7)*Math.exp(-age0/.4),al1=Math.min(.4,P[i+1].I*.7)*Math.exp(-age1/.4);   // (Q647) half as opaque, gone sooner
      const h0=w0*(AERO_FLOW_FX?1+.58*sstep(.002,.045,age0):1),h1=w1*(AERO_FLOW_FX?1+.58*sstep(.002,.045,age1):1);
      const A0=madd(a,sides[i],-h0),A1=madd(a,sides[i],h0),B0=madd(b,sides[i+1],-h1),B1=madd(b,sides[i+1],h1);
      const z0=P[i].t%10000*15+P[i].seed,z1=z0+(P[i+1].t-P[i].t)*15;
      v.push(...A0,-1,al0,z0,age0,...A1,1,al0,z0,age0,...B1,1,al1,z1,age1,
             ...A0,-1,al0,z0,age0,...B1,1,al1,z1,age1,...B0,-1,al1,z1,age1)}}
  const n=v.length/7;if(!n)return;
  if(!FTV.vao){FTV.vao=gl.createVertexArray();FTV.buf=gl.createBuffer();gl.bindVertexArray(FTV.vao);gl.bindBuffer(gl.ARRAY_BUFFER,FTV.buf);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12)}
  gl.bindVertexArray(FTV.vao);gl.bindBuffer(gl.ARRAY_BUFFER,FTV.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);
  const E=lightEnv(camW),u=PVTR.u;gl.useProgram(PVTR.p);gl.uniform1f(u.uFlow,AERO_FLOW_FX?1:0);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
  gl.uniform3fv(u.uLight,E.sun.map(x=>x*.45));gl.uniform3fv(u.uAmb,E.sky.map((x,i)=>x+E.gnd[i]));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,n);gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(PMESH.p)}
// the glow's heat level: the stagnation flux, faded in by airspeed around PLASMA_V (terrain's blackout threshold, Q17).
// Dense air on an ordinary climb reaches the flux at ~1 km/s (Mach 3.5, PLAYTEST #17) but is not hot enough to glow;
// the shock layer lights up at orbital-class speeds. Fades over .85–1.05 PLASMA_V so the shell grows in, not pops.
// (Q302) q is unset before the first physics step (reference views, a load): 0, not NaN
function plasmaHeat(b,r,v,q){const s=len(sub(v,surfVel(b,r))),x=clamp((s-.85*PLASMA_V)/(.2*PLASMA_V),0,1);return (q||0)*x*x*(3-2*x)}
// the plasma for one body: S needs body, r, v, q, parts, cm, radius, yTop, yBot (the ship, or debrisGeo for a stage)
function drawPlasma(VP,camW,S,p,qH,all){const va=sub(S.v,surfVel(S.body,S.r)),vl=len(va);if(vl>50){
  const f=mul(va,1/vl),k=clamp(Math.log(qH/1.5e4)/Math.log(1.6e5/1.5e4),0,1.5),Y=qrot(S.q,[0,1,0]),ca=Math.abs(dot(Y,f)),sa=Math.sqrt(Math.max(0,1-ca*ca)),
    rb=S.radius,hl=(S.yTop-S.yBot)/2,mid=(S.yTop+S.yBot)/2,ef=ca*hl+sa*rb,ep=sa*hl+ca*rb,D=.12*Math.min(ep,rb*1.2)+.06,Lw=ep*(5+14*Math.min(k,1)),
    su=ef+Math.abs(dot(Y,f)*mid)+3*D,X=norm(cross(f,Math.abs(f[1])<.9?[0,1,0]:[1,0,0])),Z=cross(X,f),Qf=qFromBasis(X,f,Z),qi=qconj(Qf),
    O=add(sub(p,camW),mul(f,su)),R=ep*1.9+D*3+.06*Lw+.2,L=su+ef+Lw+ep,cl=qrot(qi,mul(O,-1)),c=[0,-su,0],A=qrot(qi,Y),m0=add(c,mul(A,mid)),
    inside=cl[1]<.01&&cl[1]>-L-.01&&Math.hypot(cl[0],cl[2])<R*1.01+.05,pu=PPLASMA.u;
  gl.useProgram(PPLASMA.p);gl.uniformMatrix4fv(pu.uVP,false,VP);gl.uniform1f(pu.uFc,FC);gl.uniform1f(pu.uT,fxNow()/1000%1000);
  gl.uniformMatrix4fv(pu.uM,false,modelQ(Qf,O));gl.uniform3f(pu.uB,R,L,0);gl.uniform3fv(pu.uCam,cl);gl.uniform1f(pu.uIn,inside?1:0);
  gl.uniform3fv(pu.uA,A);gl.uniform3fv(pu.uM0,m0);gl.uniform3fv(pu.uC,m0);gl.uniform1f(pu.uK,k);gl.uniform1f(pu.uRb,rb);gl.uniform1f(pu.uHl,hl);
  gl.uniform1f(pu.uD,D);gl.uniform1f(pu.uLw,Lw);gl.uniform1f(pu.uEf,ef);gl.uniform1f(pu.uEp,ep);gl.uniform1fv(pu['uPr[0]'],hullProfile(S,all));
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(pu.uN,7);gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.CULL_FACE);gl.cullFace(inside?gl.BACK:gl.FRONT);gl.bindVertexArray(PLUME.vao);gl.drawArrays(gl.TRIANGLES,0,PLUME.n);gl.disable(gl.CULL_FACE);
  gl.useProgram(PMESH.p)}}
// ---- spent stages falling back (render-side): a stagnation heat flux per debris piece from its speed through the air
// (Sutton–Graves, nose radius from its widest part), smoothed; drives its plasma, char marks on its parts, sparks shed
// from the hot face and a dark smoke trail while it burns. Geometry (y range, radius) worked out once per piece.
const DEBH=new WeakMap();
function debrisGeo(d){const g={body:d.body,r:d.r,v:d.v,q:d.q,parts:d.parts,cm:d.cm};let y0=1e9,y1=-1e9,rad=.3;
  for(const p of d.parts){y0=Math.min(y0,p.y0);y1=Math.max(y1,p.y0+p.h);rad=Math.max(rad,(p.d.r||R0)+Math.hypot(p.pos[0],p.pos[2])*.5)}
  g.yBot=y0-d.cm[1];g.yTop=y1-d.cm[1];g.radius=rad;return g}
function debrisHeat(){if(mode!=='flight')return;const dt=Math.min(.1,Math.max(0,simT-(debrisHeat.t??simT)));debrisHeat.t=simT;if(!dt)return;
  for(const d of debris){const b=d.body;if(!b.atm)continue;const h=len(d.r)-b.R,rho=density(b,h);let g=DEBH.get(d);
    if(!g){if(rho<=0)continue;g={geo:debrisGeo(d),q:0,spk:0,smk:0};DEBH.set(d,g)}
    g.geo.r=d.r;g.geo.v=d.v;g.geo.q=d.q;const va=sub(d.v,surfVel(b,d.r)),sp=len(va),
      qs=rho>0?Math.sqrt(rho/Math.max(g.geo.radius,.3))*sp*sp*sp*SG*HEAT_GAIN:0;g.q+=(qs-g.q)*(1-Math.exp(-dt/.5));
    g.k=0;if(g.q<1.5e4)continue;const k=g.k=clamp(Math.log(g.q/1.5e4)/Math.log(1.6e5/1.5e4),0,1.5),fb=sp>1?qrot(qconj(d.q),mul(va,1/sp)):[0,1,0];
    for(const p of d.parts){const m=markOf(p);m.char=Math.min(1,m.char+dt*k*.12);m.cd=madd(m.cd,fb,dt*k)}   // it chars as it burns
    if(b!==TELLUS)continue;const lead=add(d.r,mul(va,-(g.geo.radius+.5)/Math.max(sp,1)*0));
    g.spk+=dt*k*40;while(g.spk>1){g.spk-=1;const R=Math.random,u=norm([R()-.5,R()-.5,R()-.5]);   // sparks peel off and fall behind
      fxPuff(madd(lead,u,g.geo.radius*.8),add(madd(d.v,va,-(.02+.05*R())),mul(u,6*R())),{s0:.06+.08*R(),grow:0,a0:.9,life:.4+.8*R(),hot:1.8})}
    g.smk+=dt*k*12;while(g.smk>1){g.smk-=1;if(smoke.length>2500)smoke.shift();const R=Math.random;   // a dark trail of ablated paint and insulation
      smoke.push({pf:toPF(b,madd(d.r,[R()-.5,R()-.5,R()-.5],g.geo.radius),simT),t0:simT,s0:g.geo.radius*(1+R()),grow:3+3*R(),a0:.35*clamp(rho*3,.1,1),life:25+20*R(),rise:0,seed:R()*97})}}}
let PLUME_LIGHT=true;   // false turns the plume light off (A/B)
// (Q319, B2.6) heat haze: up to four jets' screen segments for the composite, gathered while the plumes draw (hazeAdd)
let HAZE_FX=true;const HAZE={n:0,a:new Float32Array(16),b:new Float32Array(16)};
// a jet from o (camera-relative, its exit) along d, L long, re exit radius, R its widest radius, k strength: projected with VP
// into aspect-corrected NDC (y up, the screen's half-height = 1; ty = tan of half the vertical field of view); skipped when either end is behind the camera
function hazeAdd(VP,o,d,L,re,R,k,asp,ty){if(!HAZE_FX||HAZE.n>=4||k<.02)return;const pr=p=>{const x=VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12],y=VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13],w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];return w>.1?[x/w*asp,y/w,w]:null};
  const p0=pr(madd(o,d,re*.5)),p1=pr(madd(o,d,L*1.1));if(!p0||!p1)return;const i=HAZE.n++;
  HAZE.a.set([p0[0],p0[1],p1[0],p1[1]],i*4);HAZE.b.set([re*2.4/(p0[2]*ty),R*1.3/(p1[2]*ty),Math.min(1,k),0],i*4)}
let PLUME_LK=175;   // the plume light's strength (Q319, B2.5: was 110 before HDR, when the flame itself was capped at display white)
const PLT={p:new Float32Array(4),c:new Float32Array(3),p2:new Float32Array(4),c2:new Float32Array(3),g:null};   // p2/c2: a wide cluster's other side (Q319)
const DISC=(()=>{const a=[],w=[1,1,1];lathe(a,[[0,0,w],[1,0,w]],[0,0,0],40,[false,false]);return makeMesh(a)})();
function plumeLight(camW){PLT.c.fill(0);PLT.c2.fill(0);PLT.g=null;if(!PLUME_LIGHT||mode!=='flight'||!S||!S.alive)return;const E=plumeEngines().map(x=>x[0]);if(!E.length)return;
  const p=add(bodyPos(S.body,simT),S.r),pa=S.body.atm?pressure(S.body,len(S.r)-S.body.R):0,GF=groundFrame(camW);let W=0,P=[0,0,0],C=[0,0,0],R0=0,hg=1e9;const rec=[];
  for(const e of E){const sp=SPOOL.get(e),thr=sp?sp.k:S.throttle;const f=pfxOf(e.d),Pr=PROPS[f.prop]||PROPS.kerolox,g=ignOf(e,Pr),L=plumeShape(e.d,thr,pa)[2],
      pf=plumeFrame(e),Q=pf.qt?qmul(S.q,pf.qt):S.q,o=add(sub(p,camW),qrot(S.q,sub(pf.ex,S.cm))),dW=qrot(Q,[0,-1,0]),dn=dot(dW,GF.Y);
    if(thr<.01&&g[0]+g[1]+g[2]<.01)continue;
    let at=L*.25;if(dn<-.2){const sg=dot(sub(GF.O,o),GF.Y)/dn;if(sg>0){at=Math.min(at,sg*.85);hg=Math.min(hg,sg)}}
    const w=thr*(e.d.exit/.55)**2*(.6+.4*Pr.K[0]/5),tt=simT*7+e.i*1.7,fl=.94+.03*Math.sin(tt*9.1)+.03*Math.sin(tt*23.7);
    const q=add(o,mul(dW,at)),gf=Math.min(1,g[0]+g[1]+g[2]),ce=[0,1,2].map(k=>w*fl*(Pr.co[k]*.4+Pr.ma[k]*.6)*(1-.8*gf)+(e.d.exit/.55)**2*g[k]*.6);
    P=madd(P,q,w);for(let k=0;k<3;k++)C[k]+=ce[k];W+=Math.max(w,.05);R0=Math.max(R0,e.d.exit*2.5);rec.push({q,w:Math.max(w,.05),ce,x:e.pos[0],z:e.pos[2]})}   // (1−0.8 gf: the igniter's flash outshines the young flame)
  if(W<=0)return;P=mul(P,1/W);const K=PLUME_LK*Math.min(1,pa*4+.15);   // dimmer in thin air (the plume's own glow goes too)
  PLT.p.set([P[0],P[1],P[2],R0]);PLT.c.set(C.map(x=>x*K));
  // (Q319, B2.5) a wide rocket (engines spread over 2.5 m: boosters, a broad cluster) gets a light per side, split
  // across its widest spread, so each side lights its own flank and the pad under it
  let ax=null,dm=2.5;for(const a of rec)for(const b of rec){const d=Math.hypot(a.x-b.x,a.z-b.z);if(d>dm){dm=d;ax=[(a.x-b.x)/d,(a.z-b.z)/d]}}
  if(ax){const cx=rec.reduce((s,r)=>s+r.x*r.w,0)/W,cz=rec.reduce((s,r)=>s+r.z*r.w,0)/W,G2=[[],[]];for(const r of rec){const t=((r.x-cx)*ax[0]+(r.z-cz)*ax[1])/(dm/2);if(Math.abs(t)<.35){const h={...r,w:r.w/2,ce:r.ce.map(x=>x/2)};G2[0].push(h);G2[1].push(h)}else G2[t>0?1:0].push(r)}   // the core between them feeds both
    if(G2[0].length&&G2[1].length){const sum=(g,P_,C_)=>{let w=0,q=[0,0,0],c=[0,0,0];for(const r of g){w+=r.w;q=madd(q,r.q,r.w);for(let k=0;k<3;k++)c[k]+=r.ce[k]}q=mul(q,1/w);P_.set([q[0],q[1],q[2],R0]);C_.set(c.map(x=>x*K))};
      sum(G2[0],PLT.p,PLT.c);sum(G2[1],PLT.p2,PLT.c2)}}
  const h=dot(sub(P,GF.O),GF.Y);if(h>0&&h<60)PLT.g={F:GF,h,foot:sub(P,mul(GF.Y,h))}}
function drawPlumePool(VP){const g=PLT.g;if(!g)return;const u=PPOOL.u,F=g.F,Rp=Math.max(12,g.h*3.2);gl.useProgram(PPOOL.p);
  gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uM,false,mat4(F.X,F.Y,F.Z,g.foot));gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uR,Rp);
  const dk=1-sstep(-.05,.2,dot(norm(S.r),SUN));gl.uniform1f(u.uDk,.12+.88*dk);   // added onto already-lit ground: in daylight a flame pool barely shows
  gl.uniform3f(u.uPlC,PLT.c[0]+PLT.c2[0],PLT.c[1]+PLT.c2[1],PLT.c[2]+PLT.c2[2]);gl.uniform1f(u.uLh,g.h);gl.uniform1f(u.uR0,PLT.p[3]);gl.bindVertexArray(DISC.vao);gl.drawArrays(gl.TRIANGLES,0,DISC.n);gl.useProgram(PMESH.p)}
// an explosion's flash, as the scene's point light (PLT) while it outshines the plumes: decays over ~0.3 s, then the
// fireball's glow lingers dimmer for ~1 s
function boomLight(camW){const now=fxNow();let best=null,bk=0;
  for(const bm of booms){const a=(now-bm.t0)/1000;if(a<0||a>2)continue;const k=bm.size*(900*Math.exp(-a/.12)+120*Math.exp(-a/.8));if(k>bk){bk=k;best=[bm,a]}}
  if(!best||bk<PLT.c[0]+PLT.c[1]+PLT.c[2]+PLT.c2[0]+PLT.c2[1]+PLT.c2[2])return;PLT.c2.fill(0);const[bm,a]=best,ps=fromPF(bm.b,bm.pf,simT),P=sub(add(bodyPos(bm.b,simT),ps),camW),R0=bm.size*(2+6*Math.sqrt(a));
  PLT.p.set([P[0],P[1],P[2],R0]);PLT.c.set([bk,bk*.62,bk*.3]);
  if(bm.b===TELLUS){const Y=norm(ps),g=groundR(TELLUS,toPF(TELLUS,ps,simT)),h=len(ps)-g;
    if(h>-1&&h<80){const X=norm(cross(Y,Math.abs(Y[1])<.9?[0,1,0]:[1,0,0]));PLT.g={F:{X,Y,Z:cross(X,Y)},h:Math.max(h,R0*.5),foot:sub(P,mul(Y,h))}}}}
// the re-entry plasma's light on the hull (QUEUE Q63): the shock layer as the scene's point light (PLT) while it
// outshines the plumes. It sits in the sheath just ahead of the leading face, as wide as the ship's cross-flow extent,
// so the windward face takes most of it and the sides a soft wash; colour follows the shell's (deep red → orange →
// pink-white with the heat level k). Lights smoke too (the same PLT); no ground pool (nothing glows near the ground).
let PLASMA_LIGHT=true;   // false turns it off (A/B)
function plasmaLight(camW){if(!PLASMA_LIGHT||!PLASMA_FX||mode!=='flight'||!S||!S.alive||!S.body.atm)return;
  const qE=plasmaHeat(S.body,S.r,S.v,S.qHeat);if(!(qE>1.5e4))return;const va=sub(S.v,surfVel(S.body,S.r)),vl=len(va);if(vl<50)return;
  const k=clamp(Math.log(qE/1.5e4)/Math.log(1.6e5/1.5e4),0,1.5),f=mul(va,1/vl),Y=qrot(S.q,[0,1,0]),ca=Math.abs(dot(Y,f)),sa=Math.sqrt(Math.max(0,1-ca*ca)),
    rb=S.radius,hl=(S.yTop-S.yBot)/2,mid=(S.yTop+S.yBot)/2,ef=ca*hl+sa*rb+Math.abs(dot(Y,f)*mid),ep=sa*hl+ca*rb,D=.12*Math.min(ep,rb*1.2)+.06,
    a=clamp((k-.3)/.9,0,1),b=a*a*(3-2*a),c=[1,.45+.41*b,.12+.5*b],K=PLASMA_LK*k*k*Math.min(2.25,ep*ep),
    P=add(sub(add(bodyPos(S.body,simT),S.r),camW),mul(f,ef+2*D));
  if(K*(c[0]+c[1]+c[2])<PLT.c[0]+PLT.c[1]+PLT.c[2]+PLT.c2[0]+PLT.c2[1]+PLT.c2[2])return;PLT.c2.fill(0);const fl=.86+.08*Math.sin(simT*41.3)+.06*Math.sin(simT*97.1);   // (Q320, B4.4) the sheath flickers, and with it its light on everything
  PLT.p.set([P[0],P[1],P[2],ep*1.2]);PLT.c.set(c.map(x=>x*K*fl));PLT.g=null}
// (Q320, BEAUTY B3.2 and B4.4) the camera shakes: a buffet through max-q, worst near Mach 1, and the rumble of re-entry by
// the plasma's heat level. A sum of sines on sim time (deterministic, still when paused), in radians of view direction;
// off in the map, out of flight and with SHAKE_FX = false (Settings › camera shake, Q360).
// (Q360, Caio 2026-10-13: "too intense and unpleasant to watch") It was a 6–13 Hz jitter, near the frame rate, so it
// strobed, up to 0.3° at Mach 1. Now a sway at 1.5–4 Hz, about a quarter as strong: felt, not watched
let SHAKE_FX=true,SHAKE_LV=1;   // (Q402) 0 off, 1 gentle, 2 full (Settings › Screens › Camera shake); SHAKE_FX = SHAKE_LV > 0
// (Q402, PLAYTEST #98) the sway only round the transonic and peak q (from 15 kPa), and short jolts, not a steady buzz:
// one as the ship goes through Mach 1, one at each staging (fewer parts on the same ship), a damped knock of ~0.25 s
const SHK={s:null,n:0,m:0,t:-1e9,k:0,ph:0};
function camShake(){if(!SHAKE_FX||!SHAKE_LV||mode!=='flight'||view==='map'||!S||!S.alive||!S.body.atm)return null;
  const M=S.mach||0,q=S.qdyn||0,n=S.parts.reduce((c,p)=>c+(p.on?1:0),0),t=simT;
  if(SHK.s!==S){SHK.s=S;SHK.n=n;SHK.m=M;SHK.t=-1e9}
  if(n<SHK.n){SHK.t=t;SHK.k=.0032;SHK.ph=t*7.3%6.28}else if(SHK.m<1&&M>=1&&q>5e3){SHK.t=t;SHK.k=.0022*Math.min(1,q/2e4);SHK.ph=t*5.1%6.28}SHK.n=n;SHK.m=M;
  const bf=.0007*sstep(15e3,30e3,q)*(1+1.2*Math.exp(-(((M-1)/.15)**2))),
    qE=plasmaHeat(S.body,S.r,S.v,S.qHeat),kH=qE>1.5e4?clamp(Math.log(qE/1.5e4)/Math.log(1.6e5/1.5e4),0,1.5):0,A=(bf+.0011*kH)*SHAKE_LV,
    dj=t-SHK.t,J=dj>=0&&dj<1?SHK.k*SHAKE_LV*Math.exp(-dj/.12)*Math.sin(dj*25):0;
  if(A<1e-5&&Math.abs(J)<1e-5)return null;
  return[A*(Math.sin(t*15.1)*.5+Math.sin(t*23.7+1.3)*.3+Math.sin(t*9.4+2.1)*.2)+J*Math.cos(SHK.ph)*.5,A*(Math.sin(t*17.3+.7)*.5+Math.sin(t*25.9+2.9)*.3+Math.sin(t*10.6+.4)*.2)+J*(.7+.3*Math.sin(SHK.ph))]}
let PLASMA_LK=5;   // the plasma light's brightness at k = 1, per square metre of cross-flow extent (tuned against views 40, 46, 47)
// (Q302) an incoming debris fragment: the sim rolls a hit FRAG_LEAD (3 s) ahead and hands it over (HOOK.fragIn: size L,
// crossing speed vr, direction dir). A centimetre fragment kilometres off is invisible, so it's drawn as what an eye
// might catch: a sunlit glint streaking in along its path, a line 0.06 s of its travel long, brighter for a bigger piece
// and as it closes, dark in a planet's shadow; at the strike a flash and a spray of sparks off the face it hit.
const FRAGS=[];HOOK.fragIn=(s,x)=>{FRAGS.push({s,x})};const FRB=new Float32Array(14);
function fragDraw(VP,camW,lit){if(!FRAGS.length)return;let used=false;
  for(let i=FRAGS.length-1;i>=0;i--){const F=FRAGS[i],s=F.s,x=F.x,left=x.at-simT;
    if(left<-.5){FRAGS.splice(i,1);continue}   // struck while nobody was looking (the map): no late flash
    if(left<=0){FRAGS.splice(i,1);if(s.alive&&s.body===TELLUS){const R=Math.random,P=madd(s.r,x.dir,-(s.radius||1)*.9);   // the strike
        fxPuff(P,s.v,{s0:.5+2*Math.min(x.L,.3),grow:4,a0:1,life:.12,hot:4});
        for(let k=0;k<20+Math.round(80*Math.min(x.L,.3));k++){const u=norm([R()-.5,R()-.5,R()-.5]);fxPuff(P,add(s.v,add(mul(x.dir,-60*R()),mul(u,40*R()))),{s0:.03+.04*R(),grow:0,a0:.9,life:.2+.6*R(),hot:2.4})}}
      continue}
    if(left>FRAG_LEAD+.5||!s.body)continue;const B=bodyPos(s.body,simT),Pf=madd(s.r,x.dir,-x.vr*left),Pt=madd(Pf,x.dir,-x.vr*.06),W=add(B,Pf);
    if(len(sub(W,camW))>6e4)continue;const L=lit(W);if(!L)continue;
    const a=1-left/FRAG_LEAD,b=Math.min(2,Math.max(.25,x.L/.04))*(.3+2.7*a*a)*L;
    const p=sub(W,camW),q=sub(add(B,Pt),camW);FRB.set([p[0],p[1],p[2],.95,.97,1,1,q[0],q[1],q[2],.6,.7,.9,1]);
    if(!used){gl.useProgram(PLINE.p);gl.uniformMatrix4fv(PLINE.u.uVP,false,VP);gl.uniform1f(PLINE.u.uFc,FC);gl.bindVertexArray(lineVAO);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);used=true}
    gl.uniform1f(PLINE.u.uLk,b*6);gl.bufferData(gl.ARRAY_BUFFER,FRB,gl.DYNAMIC_DRAW);gl.drawArrays(gl.LINES,0,2)}
  if(used)gl.useProgram(PMESH.p)}
const VBOX=(()=>{const F=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]],v=[];
  for(const[n,a,b]of F){const c=(i,j)=>[n[0]+a[0]*i+b[0]*j,n[1]+a[1]*i+b[1]*j,n[2]+a[2]*i+b[2]*j];v.push(...c(-1,-1),...c(1,-1),...c(1,1),...c(-1,-1),...c(1,1),...c(-1,1))}
  const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.bindVertexArray(null);return{vao,n:36}})();
// ---- HUD gauges (aerofx session; PLAYTEST #9's graphics). Self-contained instrument widgets drawn on the 2D overlay:
// an altitude tape, the atmosphere's depth, dynamic pressure with a max-q pointer, Mach, and the hottest part's skin
// temperature. drawGauges(x, y, s) draws the whole strip with its top-left at (x, y) in overlay pixels, scale s; where it
// sits is the HUD layout's business (the ui session's slice 4) — gaugeRect() is a placeholder beside the navball.
// Look: early-era instruments, cream dial faces with black ink on a dark panel, red limits, amber cautions.
let GAUGES=true;   // false hides the strip
const GQ={ship:null,peak:0,peakT:0};   // max-q, held per vessel (render-side)
const GC={panel:'#17191c',bezel:'#2b2e33',face:'#e8e1cc',faceDim:'#c9c1a9',ink:'#1b1a17',red:'#b8322a',amber:'#d79b1c',green:'#4f7f3a',lab:'#b9b29c'};
// (flow, UI slice 4b) the strip's place is #gslot, the left of the bottom cluster (gauges | throttle | navball | SAS);
// app/hud.js shows the slot while the Ascent condition holds, so in space the cluster narrows. Scaled to the slot's width.
function gaugeRect(){const g=document.getElementById('gslot');if(!g||g.closest('.hidden')||!g.offsetParent||getComputedStyle(g).visibility==='hidden')return null;   // the HUD hidden: no gauges
  const r=g.getBoundingClientRect(),k=W/cv.clientWidth;return{x:r.left*k,y:r.top*k,s:k*r.width/318}}
function gaugeFont(px,s,w=600){return `${w} ${Math.round(px*s)}px Bahnschrift,"DIN Alternate","Arial Narrow",Arial,sans-serif`}
function drawGauges(x0,y0,s){if(!GAUGES||!S)return;const g=octx,b=S.body,h=len(S.r)-b.R;
  // the data
  if(GQ.ship!==S){GQ.ship=S;GQ.peak=0;GQ.peakT=0}if(S.qdyn>GQ.peak){GQ.peak=S.qdyn;GQ.peakT=simT}
  const el=elements(S.r,S.v,b.mu),low=!S.landed&&h<TERR_TOP+20000,radar=low?Math.max(0,groundGap(S)):null,
    pa=b.atm&&h<b.atm?pressure(b,h):0,M=S.mach||0,q=S.qdyn||0;
  let hot=null;for(const p of S.parts)if(p.on&&p.d.Tmax&&(!hot||p.T/p.d.Tmax>hot.T/hot.d.Tmax))hot=p;
  const W=318,H=150;g.save();g.translate(x0,y0);g.scale(s,s);
  // the panel
  g.fillStyle=GC.panel;g.strokeStyle=GC.bezel;g.lineWidth=2;rrect(g,0,0,W,H,7);g.fill();g.stroke();
  g.textBaseline='middle';
  // 1. altitude tape: a scrolling scale round the current altitude, span by altitude; marks for the top of the air, the
  //    cloud deck, Ap and Pe; the window shows the altitude (radar altitude over it when low)
  {const X=8,Y=8,w=64,hh=H-16,cy=Y+hh/2,span=clamp(h*1.4,1500,6e5),k=hh/span,ty=v=>cy-(v-h)*k;
    g.save();rrect(g,X,Y,w,hh,4);g.clip();g.fillStyle=GC.face;g.fillRect(X,Y,w,hh);
    if(b.atm){const t=ty(b.atm);g.fillStyle='#d6dde3';g.fillRect(X,Y,w,Math.max(0,t-Y))}   // above the air: pale
    if(b===TELLUS){const a=ty(5500),c=ty(2000);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(X,a,w,c-a);g.strokeStyle=GC.faceDim;g.lineWidth=1;g.strokeRect(X+.5,a,w-1,c-a)}
    const st=niceStep(span/6);g.strokeStyle=GC.ink;g.fillStyle=GC.ink;g.font=gaugeFont(9,1);g.textAlign='left';
    for(let v=Math.floor((h-span/2)/st)*st;v<=h+span/2;v+=st){if(v<0)continue;const yy=ty(v);g.lineWidth=1.2;g.beginPath();g.moveTo(X+w-12,yy);g.lineTo(X+w,yy);g.stroke();
      for(let m=1;m<5;m++){const y2=ty(v+st*m/5);g.lineWidth=.6;g.beginPath();g.moveTo(X+w-6,y2);g.lineTo(X+w,y2);g.stroke()}
      g.fillText(fmtAlt(v),X+3,yy)}
    const mark=(v,txt,col)=>{const yy=ty(v);if(yy<Y-6||yy>Y+hh+6)return;g.fillStyle=col;g.beginPath();g.moveTo(X+w,yy);g.lineTo(X+w-9,yy-5);g.lineTo(X+w-9,yy+5);g.fill();
      g.font=gaugeFont(8,1,700);g.textAlign='right';g.fillText(txt,X+w-11,yy);g.textAlign='left'};
    if(b.atm)mark(b.atm,'AIR',GC.green);
    if(!S.landed&&el.e<1){mark(el.ap-b.R,'Ap',GC.red);if(el.pe>b.R)mark(el.pe-b.R,'Pe',GC.red)}
    g.restore();
    // the window
    g.fillStyle=GC.ink;g.strokeStyle=GC.amber;g.lineWidth=1.5;rrect(g,X-2,cy-10,w+4,20,3);g.fill();g.stroke();
    g.fillStyle=GC.face;g.font=gaugeFont(12,1,700);g.textAlign='center';g.fillText(fmtAlt(h,true),X+w/2,cy+.5);
    g.font=gaugeFont(8,1);g.fillStyle=GC.lab;g.fillText(radar!=null?`RADAR ${fmtAlt(radar,true)}`:'ALTITUDE',X+w/2,Y+hh+4.5);}
  // 2. the air: a column from sea-level pressure to vacuum, filled to the current pressure (log scale, 1 → 1e-4 atm)
  {const X=80,Y=14,w=18,hh=H-28;rrect(g,X,Y,w,hh,3);g.fillStyle='#08090b';g.fill();
    const gr=g.createLinearGradient(0,Y+hh,0,Y);gr.addColorStop(0,'#7fb3e0');gr.addColorStop(.55,'#2b4f8e');gr.addColorStop(1,'#0b1020');
    const f=pa>0?clamp(1+Math.log10(pa)/4,0,1):0;g.save();rrect(g,X,Y,w,hh,3);g.clip();g.fillStyle=gr;g.fillRect(X,Y+hh*(1-f),w,hh*f);g.restore();
    g.strokeStyle=GC.bezel;g.lineWidth=1;rrect(g,X,Y,w,hh,3);g.stroke();
    g.fillStyle=GC.lab;g.font=gaugeFont(8,1);g.textAlign='center';g.fillText('AIR',X+w/2,Y-5);
    g.fillText(pa>=.01?pa.toFixed(2):pa>0?pa.toExponential(0).replace('e-','e−'):'VAC',X+w/2,Y+hh+6)}
  // 3. dynamic pressure: a dial 0–qmax (kPa), the needle, a red pointer held at the flight's max-q; Mach in a drum below
  {const cx=166,cy=72,R=50,qmax=Math.max(40e3,GQ.peak*1.15),a0=Math.PI*.8,a1=Math.PI*2.2,ang=v=>a0+(a1-a0)*clamp(v/qmax,0,1);
    g.fillStyle=GC.face;g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.fill();g.strokeStyle=GC.bezel;g.lineWidth=3;g.stroke();
    g.strokeStyle=GC.ink;g.fillStyle=GC.ink;g.textAlign='center';g.font=gaugeFont(8,1);const st=niceStep(qmax/5);
    for(let v=0;v<=qmax+1;v+=st/2){const a=ang(v),big=Math.abs(v/st-Math.round(v/st))<1e-6;g.lineWidth=big?1.4:.7;g.beginPath();
      g.moveTo(cx+Math.cos(a)*(R-3),cy+Math.sin(a)*(R-3));g.lineTo(cx+Math.cos(a)*(R-(big?10:6)),cy+Math.sin(a)*(R-(big?10:6)));g.stroke();
      if(big)g.fillText((v/1e3).toFixed(0),cx+Math.cos(a)*(R-17),cy+Math.sin(a)*(R-17))}
    g.font=gaugeFont(8,1,700);g.fillText('q kPa',cx,cy-17);
    if(GQ.peak>500){const a=ang(GQ.peak);g.fillStyle=GC.red;g.beginPath();g.moveTo(cx+Math.cos(a)*(R-1),cy+Math.sin(a)*(R-1));
      g.lineTo(cx+Math.cos(a+.07)*(R+7),cy+Math.sin(a+.07)*(R+7));g.lineTo(cx+Math.cos(a-.07)*(R+7),cy+Math.sin(a-.07)*(R+7));g.fill()}
    {const a=ang(q);g.strokeStyle=GC.ink;g.lineWidth=2.4;g.beginPath();g.moveTo(cx-Math.cos(a)*8,cy-Math.sin(a)*8);g.lineTo(cx+Math.cos(a)*(R-8),cy+Math.sin(a)*(R-8));g.stroke();
      g.fillStyle=GC.ink;g.beginPath();g.arc(cx,cy,4,0,Math.PI*2);g.fill()}
    g.font=gaugeFont(8,1);g.fillStyle=GC.ink;g.fillText(`MAX ${(GQ.peak/1e3).toFixed(1)}`,cx,cy+17);
    // Mach drum: amber through the transonic band
    const tr=M>.85&&M<1.25,mw=56;g.fillStyle=tr?GC.amber:GC.ink;rrect(g,cx-mw/2,cy+R+3,mw,17,3);g.fill();
    g.fillStyle=tr?GC.ink:GC.face;g.font=gaugeFont(11,1,700);g.fillText(`M ${M.toFixed(2)}`,cx,cy+R+12)}
  // 4. heat: the hottest part's skin temperature against its limit, green → amber → red, with its name
  {const X=228,Y=14,w=16,hh=H-34,f=hot?clamp((hot.T-250)/(hot.d.Tmax-250),0,1):0,col=f<.6?GC.green:f<.85?GC.amber:GC.red;
    rrect(g,X,Y,w,hh,3);g.fillStyle='#08090b';g.fill();g.save();rrect(g,X,Y,w,hh,3);g.clip();g.fillStyle=col;g.fillRect(X,Y+hh*(1-f),w,hh*f);g.restore();
    g.strokeStyle=GC.red;g.lineWidth=1.5;g.beginPath();g.moveTo(X-3,Y+hh*.15);g.lineTo(X+w+3,Y+hh*.15);g.stroke();
    g.strokeStyle=GC.bezel;g.lineWidth=1;rrect(g,X,Y,w,hh,3);g.stroke();
    g.fillStyle=GC.lab;g.font=gaugeFont(8,1);g.textAlign='center';g.fillText('HEAT',X+w/2,Y-5);
    g.textAlign='left';g.font=gaugeFont(10,1,700);g.fillStyle=f>.85?GC.red:GC.face;g.fillText(hot?`${hot.T.toFixed(0)} K`:'—',X+w+7,Y+hh-26);
    g.font=gaugeFont(8,1);g.fillStyle=GC.lab;g.fillText(hot?`of ${hot.d.Tmax} K`:'',X+w+7,Y+hh-13);
    g.fillText(hot?hot.d.name.split(' ')[0].toUpperCase():'',X+w+7,Y+hh)}
  g.restore()}
function rrect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function niceStep(x){const p=Math.pow(10,Math.floor(Math.log10(x))),m=x/p;return(m<1.5?1:m<3.5?2:m<7.5?5:10)*p}
function fmtAlt(v,fine){const a=Math.abs(v);return a>=1e5?(v/1e3).toFixed(0)+' km':a>=1e4?(v/1e3).toFixed(fine?1:0)+' km':a>=1e3?(v/1e3).toFixed(fine?2:1)+' km':v.toFixed(0)+' m'}
// the home galaxy's look, from a seed (PLAYTEST #10, Caio: each world's sky different): a great-circle band
// with a bulge, dust, arms, a satellite galaxy and a nebula, all as directions in the inertial frame
function makeGal(seed){const R=rng(seed*7919+101),dir=()=>norm([R()*2-1,R()*2-1,R()*2-1]);
  const gx=norm(add(dir(),[0,.3,0])),c0=dir(),gc=norm(sub(c0,mul(gx,dot(c0,gx)))),off=a=>norm(add(gc,a));
  const s=dir(),nb=norm(add(mul(gc,.6),add(mul(gx,.15),mul(dir(),.5))));
  return{seed,gx,gc,gt:[.75+.2*R(),.82+.1*R(),1],p:[.09+.07*R(),.18+.14*R(),.5+.5*R(),.3+.5*R()],s:[...s,.035+.04*R()],n:[...nb,.06+.07*R()],...galSights(gx,R)}}
// (Q321, W39) the sights against the band: the nebula 22° off its midline at a seeded point along it (nebulae lie along
// the band; Orion is ~20° off), the spiral 40° off (spirals are seen only far from the band's dust, the zone of
// avoidance); a seeded noise offset and the spiral's roll, so each program draws its own
function galSights(gx,R){const bp=v=>norm(sub(v,mul(gx,dot(v,gx)))),off=(p,a,sg)=>norm(add(mul(p,Math.cos(a)),mul(gx,sg*Math.sin(a)))),dir=()=>norm([R()*2-1,R()*2-1,R()*2-1]);
  const nd=off(bp(dir()),22*Math.PI/180,R()<.5?-1:1),sd=off(bp(dir()),40*Math.PI/180,R()<.5?-1:1);
  return{nd,sd,go:[R()*40,R()*40,R()*40],sr:[R()*6.2832,.8+.5*R()]}}
// a different galaxy each playthrough (QUEUE Q21): the program's own seed PROG.gseed, drawn the first time the sky is
// drawn and saved with the program (a reset clears it; the tester's sandbox has its own). The planet stays WSEED's.
let GAL=makeGal(WSEED);
// the bake (Q321): GAL_FS draws the band, the nebula and the spiral (mockups/sky/'s functions and Caio's levels: the band
// 100 %, the nebula 7.5 %, the spiral 4.5 % of round 2's, one palette for both galaxies, the nebula in the Hubble
// palette), the band's density in alpha for the stars; into a cube map (512² a face on High, 256² on Low; RGBA16F, or
// RGBA8 holding sqrt(20 c)), once per program seed and setting, mipmapped. ~10 ms once; nothing per frame.
const GAL_FS=`#version 300 es
precision highp float;in vec2 vNdc;out vec4 o;uniform int uFace;uniform vec3 uGx,uGc,uNbD,uSpD,uGo;uniform vec2 uSpR;uniform float uEnc;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+1.7;a*=.5;}return s;}
void frameOf(vec3 c,out vec3 T,out vec3 B){T=normalize(cross(c,abs(c.y)<.9?vec3(0,1,0):vec3(1,0,0)));B=cross(T,c);}
vec3 band(vec3 d,out float bd){float b=dot(d,uGx),lc=dot(d,uGc),cl=.5+.5*lc,w=.10*(.55+1.1*cl*cl);
 bd=exp(-b*b/(w*w));float ac=acos(clamp(lc,-1.,1.)),bulge=exp(-ac*ac/.09)*exp(-b*b/.012);
 vec3 q=d+uGo*.01;float cloud=fbm(q*6.)*.6+fbm(q*23.+3.)*.3+fbm(q*70.)*.1,cl2=smoothstep(.35,.85,cloud);
 float lane=smoothstep(.42,.7,fbm(q*11.+7.))*exp(-b*b/(w*w*.18))*(.55+.45*cl);
 float I=bd*(.12+1.25*cl2*cl2)+bulge*1.8;I*=1.-.88*lane;
 vec3 c=mix(vec3(.78,.84,1.),vec3(1.,.83,.6),clamp(bulge*1.2+cl*.25,0.,1.))*I;
 c+=vec3(1.,.28,.38)*smoothstep(.72,.9,fbm(q*17.+11.))*bd*(1.-lane)*.35+vec3(.55,.7,1.)*smoothstep(.93,.99,vn(q*170.+5.))*bd*.6;
 return c*.03;}
vec3 nebula(vec3 d){if(dot(d,uNbD)<.6)return vec3(0.);vec3 T,B;frameOf(uNbD,T,B);vec2 p=vec2(dot(d,T),dot(d,B))/.22;
 p=mat2(.8,-.6,.6,.8)*p;p.x*=.62;float r=length(p);if(r>2.4)return vec3(0.);
 vec3 w=vec3(p*1.6,3.)+uGo+vec3(fbm(vec3(p*1.3,1.)+uGo),fbm(vec3(p*1.3,5.)+uGo),0.)*1.6;
 float edge=fbm(vec3(p*1.2,8.)+uGo)*.9+fbm(vec3(p*4.,3.)+uGo)*.3,env=exp(-r*r*1.1)*smoothstep(.3,.8,edge+.6-.5*r)*smoothstep(2.,1.1,r);
 float f1=1.-abs(2.*fbm(w)-1.),f2=1.-abs(2.*fbm(w*2.7+4.)-1.),fil=pow(f1,4.)*.7+pow(f2,6.)*.5;
 float core=exp(-r*r*3.5),oiii=(fil*.6+.4*fbm(w*1.3+9.))*core,ha=(fil*1.4+.15)*env*(1.-.85*core),sii=pow(f2,8.)*env*smoothstep(.3,1.,r);
 float dl=1.-abs(2.*fbm(vec3(p*.9,12.)+uGo+.4*fbm(w*2.))-1.),dst=smoothstep(.82,.95,dl)*smoothstep(1.8,.6,r),rim=(smoothstep(.72,.82,dl)-smoothstep(.82,.9,dl))*env*core*2.;
 vec3 c=vec3(1.,.68,.18)*ha+vec3(.1,.5,1.)*oiii*.9+vec3(1.,.25,.08)*sii*1.2+vec3(.2,.35,.8)*fbm(w*.7+2.)*env*.12+vec3(1.,.9,.7)*rim;
 c*=1.-.93*dst;c+=vec3(.75,.85,1.)*exp(-r*r*80.)*.8;return c*.08*.075;}
vec3 spiral(vec3 d){if(dot(d,uSpD)<.95)return vec3(0.);vec3 T,B;frameOf(uSpD,T,B);vec2 p=vec2(dot(d,T),dot(d,B))/.2;
 float ca=cos(uSpR.x),sa=sin(uSpR.x);p=mat2(ca,-sa,sa,ca)*p;p.y/=cos(uSpR.y);float r=length(p),th=atan(p.y,p.x);if(r>1.4)return vec3(0.);
 float ph=th-log(max(r,.02))/tan(.3)+fbm(vec3(p*3.,1.)+uGo)*.6,arm=pow(.5+.5*cos(2.*ph),3.),lane=pow(.5+.5*cos(2.*ph-.6),10.);
 float disc=exp(-r/.4)*smoothstep(1.35,.7,r),bul=exp(-r*r/.012),knots=smoothstep(.75,.9,vn(vec3(p*22.,4.)+uGo))*arm*smoothstep(.15,.3,r)*disc;
 vec3 c=mix(vec3(.78,.84,1.),vec3(.66,.76,1.),arm*.5)*disc*(.25+arm*1.1)*(1.-.75*lane*smoothstep(.08,.2,r))+vec3(1.,.8,.5)*bul*2.2+vec3(1.,.35,.55)*knots*1.4;
 return c*.35*.045;}
void main(){vec2 q=vNdc;vec3 d=uFace==0?vec3(1.,-q.y,-q.x):uFace==1?vec3(-1.,-q.y,q.x):uFace==2?vec3(q.x,1.,q.y):uFace==3?vec3(q.x,-1.,-q.y):uFace==4?vec3(q.x,-q.y,1.):vec3(-q.x,-q.y,-1.);
 d=normalize(d);float bd;vec3 c=band(d,bd)+nebula(d)+spiral(d);o=vec4(uEnc>.5?sqrt(c*20.):c,bd);}`;
const PGALB=SKY_B5?mkProg(QUAD_VS,GAL_FS):null,GALC={tex:null,fb:null,seed:null,n:0,enc:0};
function galBake(){const g=galaxy(),n=typeof quality!=='undefined'&&quality==='low'?256:512;if(!PGALB||GALC.seed===g.seed&&GALC.n===n)return GALC;
  const C=GALC,f16=HDR_RT;if(C.tex)gl.deleteTexture(C.tex);C.tex=gl.createTexture();if(!C.fb)C.fb=gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_CUBE_MAP,C.tex);
  for(let f=0;f<6;f++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,f16?gl.RGBA16F:gl.RGBA8,n,n,0,gl.RGBA,f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_CUBE_MAP,w,gl.CLAMP_TO_EDGE);
  const fb0=gl.getParameter(gl.FRAMEBUFFER_BINDING),vp=gl.getParameter(gl.VIEWPORT),dt=gl.isEnabled(gl.DEPTH_TEST),u=PGALB.u;
  gl.useProgram(PGALB.p);gl.uniform3fv(u.uGx,g.gx);gl.uniform3fv(u.uGc,g.gc);gl.uniform3fv(u.uNbD,g.nd);gl.uniform3fv(u.uSpD,g.sd);gl.uniform3fv(u.uGo,g.go);gl.uniform2fv(u.uSpR,g.sr);gl.uniform1f(u.uEnc,f16?0:1);
  gl.bindFramebuffer(gl.FRAMEBUFFER,C.fb);gl.viewport(0,0,n,n);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(quadVAO);
  for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,C.tex,0);gl.uniform1i(u.uFace,f);gl.drawArrays(gl.TRIANGLES,0,3)}
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X,null,0);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb0);gl.viewport(vp[0],vp[1],vp[2],vp[3]);if(dt)gl.enable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE0);
  C.seed=g.seed;C.n=n;C.enc=f16?0:1;return C}
function galaxy(){if(PROG.gseed==null)PROG.gseed=1+Math.floor(Math.random()*2147483646);if(GAL.seed!==PROG.gseed)GAL=makeGal(PROG.gseed);return GAL}
let IMPACT_FX=true;   // false hides the plume's ground impingement volume (GPU A/B)
const CUBE=(()=>{const a=[];box(a,[0,0,0],1,1,1,[1,1,1]);return makeMesh(a)})();
// one volume for all the engines whose jets reach the ground (up to 4 impact points; the strongest engine's propellant).
// Drawing one per engine overdrew the whole flame channel once per engine: ~6 ms for the Heavy's three on the pad.
// Selene: the ground throws material, then the grains fly free even if the nozzle moves or shuts off.
// Keep short batches of launches in the rotating surface frame. No simulation or save state.
let SEL_DUST_FX=true,selDust=null;
function selDustStep(s,d){
  const b=SELENE,t=simT;
  if(!s.alive||s.body!==b||len(s.r)-b.R>bodyTop(b)+s.len+90)return null;
  if(!d||d.ship!==s||t<d.t||t-d.t>1.6)d={ship:s,t:-Infinity,launches:[],last:new Map(),feet:new Set(),burn:new Map()};
  if(t===d.t)return d;
  d.t=t;
  const a=d.launches;
  while(a.length&&t-a[0].t>=1.6)a.shift();
  function emit(pf,k,kind,spread=0,drift=null){
    if(a.length>=64)a.shift();
    a.push({pf:mul(norm(pf),groundR(b,pf)),n:toPF(b,groundNormal(b,pf),t),t,k,kind,spread,drift,seed:(t*731+13*a.length)%997})
  }
  // Springs can remain compressed for the first few steps of takeoff.
  // Those feet have already touched down.
  if(s.landed){
    if(!d.feet.size)for(const f of footPoints(s))if(f.p.d.kind==='leg')d.feet.add(f.p)
  }else if(s.inContact&&!s.roused){
    for(const f of footPoints(s))if(f.a&&f.p.d.kind==='leg'&&!d.feet.has(f.p)){
      d.feet.add(f.p);emit(f.a,clamp(s.touchV*.85,.08,1.3),2)}
  }else d.feet.clear();
  function jet(id,at,axis,power,reach,kind){
    if(t-(d.last.get(id)??-Infinity)<(kind ? .119 : .059))return;
    const r=add(s.r,qrot(s.q,sub(at,s.cm))),dir=qrot(s.q,axis),down=-dot(norm(r),dir);
    if(down<.2)return;
    const dist=aglAt(b,r,t)/down;if(dist<0||dist>=reach)return;
    const k=Math.min(1.6,power*down*sstep(reach,0,dist)**2);
    if(k<.015)return;
    d.last.set(id,t);
    const pf=toPF(b,madd(r,dir,dist),t);
    if(kind){emit(pf,k,kind);return}
    // Keep the existing ballistic spray. A low start briefly strips the loose
    // surface layer. At height the jet reaches a wider, less concentrated area.
    if(!d.burn.has(id))d.burn.set(id,t);
    const kick=sstep(.19,0,t-d.burn.get(id))*sstep(3,.25,dist);
    const slip=sub(s.v,surfVel(b,s.r)),lateral=madd(slip,norm(r),-dot(slip,norm(r)));
    const drift=toPF(b,sub(mul(dir,1.35),mul(lateral,.11)),t);
    emit(pf,Math.min(1.6,k*(1+.42*kick)),0,Math.min(1,dist/12),drift)
  }
  if(!s.throttle)d.burn.clear();
  if(s.throttle>0)for(const e of activeEngines(s)){
    const {ex,qt}=plumeFrame(e),v=[0,-1,0];
    jet(e,ex,qt?qrot(qt,v):v,Math.sqrt(e.d.thrust*s.throttle/5),Math.min(85,15+40*e.d.exit),0)}
  if(!s.landed&&s.rcsJ)for(const j of s.rcsShots||[]){
    const z=s.rcsJ.N[j];if(z)jet(j,z.at,mul(z.d,-1),.72*Math.sqrt(z.F/150),5,1)}
  return d
}
const PSEL_DUST=mkProg(`#version 300 es
precision highp float;
uniform mat4 uVP;
uniform vec4 uStart[64],uNormal[64],uParams[64];
uniform vec3 uRight,uUp,uLight;
uniform float uFc,uG;
out vec2 uv;out vec4 col;out float vW;
float rnd(float p){vec3 q=fract(p*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  int i=gl_InstanceID/160,j=gl_InstanceID%160;
  vec4 o=uStart[i],n=uNormal[i],p=uParams[i];
  float h=float(j)+p.x, k=n.w, age=o.w, smallJet=step(.5,p.y), foot=step(1.5,p.y);
  vec3 Y=n.xyz,X=normalize(cross(Y,abs(Y.y)<.9?vec3(0,1,0):vec3(1,0,0))),Z=cross(X,Y);
  float a=6.283185*rnd(h);
  vec3 radial=cos(a)*X+sin(a)*Z;
  vec3 drift=p.z*X+p.w*Z;
  vec3 dir=radial+drift*min(1.,.7/max(.001,length(drift)));
  float speed=mix(5.,24.,rnd(h+33.7))*mix(1.,.21,smallJet)*mix(1.,.56,foot)*sqrt(k);
  float vz=mix(.32,1.25,rnd(h+74.2))*mix(1.,.72,smallJet)*min(1.,sqrt(k)+.12);
  float t=age+.027*rnd(h+2.7),life=2.*vz/uG,phase=t/life;
  if(phase>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float spread=fract(p.y)*2.;
  float r=t*speed+.06;
  vec3 center=o.xyz+radial*(spread*5.*sqrt(rnd(h+41.5)))+dir*r+Y*(.035+t*(vz-.5*uG*t));
  vec3 vel=dir*speed+Y*(vz-uG*t);
  // Project the velocity into the camera plane so a streak shortens when seen end-on.
  vec2 v=vec2(dot(vel,uRight),dot(vel,uUp)),along=v/max(length(v),.001);
  uv=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
  float fine=step(85.,float(j)), scale=mix(1.,.55,smallJet);
  float width=mix(.085*scale+.032*r,.012*scale+.0016*r,fine)*(.65+.7*rnd(h+81.));
  float span=width+length(v)*mix(.052+.07*t,.012,fine);
  vec2 off=along*uv.x*span+vec2(-along.y,along.x)*uv.y*width;
  gl_Position=uVP*vec4(center+uRight*off.x+uUp*off.y,1.);
  vW=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+vW))*uFc-1.)*vW;
  float alpha=mix(.20,.55,fine)*min(1.55,k*(1.+.62*smallJet+.36*foot))*(1.-smoothstep(.55,1.,phase))/(1.+.21*r);
  col=vec4(uLight*mix(.30,1.27,rnd(h+48.))*mix(1.,1.5,fine),alpha);
}`,`#version 300 es
precision highp float;
in vec2 uv;in vec4 col;in float vW;
uniform float uFc;
out vec4 frag;
void main(){
  float w=max(0.,1.-dot(uv,uv)),a=col.a*w*w;
  frag=vec4(col.rgb*a,a);gl_FragDepth=log2(1.+vW)*uFc*.5;
}`);
function drawSelDust(d,VP,camW,right,up,lit){
  if(!d||!d.launches.length)return;
  const b=SELENE,base=sub(bodyPos(b,simT),camW),m=d.launches.length,u=PSEL_DUST.u,
    start=new Float32Array(m*4),normal=new Float32Array(m*4),params=new Float32Array(m*4);
  for(let i=0;i<m;i++){
    const a=d.launches[i];
    start.set([...add(base,fromPF(b,a.pf,simT)),simT-a.t],4*i);
    const y=fromPF(b,a.n,simT),x=norm(cross(y,Math.abs(y[1])<.9?[0,1,0]:[1,0,0]));
    const drift=a.drift?fromPF(b,a.drift,simT):[0,0,0];
    normal.set([...y,a.k],4*i);params.set([a.seed,a.kind+.49*a.spread,dot(drift,x),dot(drift,cross(x,y))],4*i)}
  const p=add(bodyPos(b,simT),S.r),E=lightEnv(p),sun=lit(p)*sstep(-.04,.25,dot(norm(S.r),SUN));
  gl.useProgram(PSEL_DUST.p);gl.bindVertexArray(null);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uG,b.mu/(b.R*b.R));
  gl.uniform3fv(u.uRight,right);gl.uniform3fv(u.uUp,up);
  gl.uniform3fv(u.uLight,E.sun.map((x,i)=>(x*.17*sun+.35*E.sky[i])*[1,.96,.89][i]));
  gl.uniform4fv(u['uStart[0]'],start);gl.uniform4fv(u['uNormal[0]'],normal);gl.uniform4fv(u['uParams[0]'],params);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,m*160);
  gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(PMESH.p)
}
// landing dust (airless bodies): one volume for the strongest jet. It starts ~30–40 m up (more for bigger nozzles) and
// thickens as the nozzle comes down; the cleared patch under the nozzle widens as it gets close.
function drawDust(G,hits,VP){let h=null,best=0;for(const x of hits){const k=x.thr*(x.re/.25)**2*sstep(30+40*x.re,2,x.sg);if(k>best){best=k;h=x}}if(!h||best<.01)return;
  const u=PDUST.u,loc=v=>{const d=sub(v,G.O);return[dot(d,G.X),dot(d,G.Y),dot(d,G.Z)]},cl=loc([0,0,0]),ip=loc(h.P),w=Math.min(1.5,best),
    Rd=8+28*w,Hb=2+.12*Rd,lo=[ip[0]-Rd*1.6,0,ip[2]-Rd*1.6],hi=[ip[0]+Rd*1.6,Hb,ip[2]+Rd*1.6],
    inside=cl[0]>lo[0]&&cl[0]<hi[0]&&cl[1]>lo[1]&&cl[1]<hi[1]&&cl[2]>lo[2]&&cl[2]<hi[2],sl=[dot(SUN,G.X),dot(SUN,G.Y),dot(SUN,G.Z)];
  gl.useProgram(PDUST.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uT,fxNow()/1000%1000);
  gl.uniformMatrix4fv(u.uM,false,mat4(G.X,G.Y,G.Z,G.O));gl.uniform3fv(u.uLo,lo);gl.uniform3fv(u.uHi,hi);gl.uniform3fv(u.uCam,cl);gl.uniform1f(u.uIn,inside?1:0);
  gl.uniform4f(u.uIP,ip[0],ip[2],w,h.re*2+.15*h.sg);gl.uniform1f(u.uRd,Rd);gl.uniform3fv(u.uSunL,sl);gl.uniform3f(u.uAlb,.78,.76,.72);gl.uniform1f(u.uLit,4*Math.max(0,sl[1])+.05);
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,PNOISE);gl.uniform1i(u.uN,7);gl.activeTexture(gl.TEXTURE0);
  gl.cullFace(inside?gl.FRONT:gl.BACK);gl.bindVertexArray(VBOX.vao);gl.drawArrays(gl.TRIANGLES,0,VBOX.n);gl.bindVertexArray(PLUME.vao);gl.useProgram(PPLUME.p)}
const IPA=new Float32Array(16);
function drawImpact(G,hits,VP){const u=PIMP.u;gl.useProgram(PIMP.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);gl.uniform1f(u.uT,fxNow()/1000%1000);
  gl.uniformMatrix4fv(u.uM,false,mat4(G.X,G.Y,G.Z,G.O));gl.bindVertexArray(VBOX.vao);
  const loc=v=>{const d=sub(v,G.O);return[dot(d,G.X),dot(d,G.Y),dot(d,G.Z)]},cl=loc([0,0,0]);
  hits.sort((a,b)=>b.w*b.re*b.re-a.w*a.re*a.re);const H4=hits.slice(0,4),top=H4[0],P=top.P2;
  let lo=[1e9,0,1e9],hi=[-1e9,0,-1e9],W=0,re=0,ig=[0,0,0,0];IPA.fill(0);
  H4.forEach((h,k)=>{const ip=loc(h.P),Rs=h.re*9,w=Math.max(h.w,.7*(h.ig?h.ig[3]:0));IPA.set([ip[0],ip[2],w,0],k*4);
    lo=[Math.min(lo[0],ip[0]-Rs),0,Math.min(lo[2],ip[2]-Rs)];hi=[Math.max(hi[0],ip[0]+Rs),Math.max(hi[1],h.re*4+(G.pad?5:2)),Math.max(hi[2],ip[2]+Rs)];
    W=Math.max(W,w);re=Math.max(re,h.re);if(h.ig)for(let c=0;c<4;c++)ig[c]=Math.max(ig[c],h.ig[c])});
  if(G.pad){lo[0]=Math.min(lo[0],-4.2);hi[0]=Math.max(hi[0],4.2);hi[2]=Math.max(hi[2],38)}
  const inside=cl[0]>lo[0]&&cl[0]<hi[0]&&cl[1]>lo[1]&&cl[1]<hi[1]&&cl[2]>lo[2]&&cl[2]<hi[2];
  gl.uniform3fv(u.uLo,lo);gl.uniform3fv(u.uHi,hi);gl.uniform3fv(u.uCam,cl);gl.uniform1f(u.uIn,inside?1:0);gl.uniform4fv(u['uIP[0]'],IPA);gl.uniform1i(u.uNH,H4.length);
  gl.uniform3fv(u.uCo,P.co);gl.uniform3fv(u.uMa,P.ma);gl.uniform3fv(u.uVa,P.va);gl.uniform3fv(u.uSo,P.so);gl.uniform4fv(u.uK,P.K);gl.uniform1f(u.uOp,P.op);
  gl.uniform4fv(u.uIg,ig);gl.uniform1f(u.uI,1);gl.uniform1f(u.uW,Math.min(1.3,W*(.7+.3*H4.length)));gl.uniform1f(u.uCh,G.pad?1:0);gl.uniform1f(u.uRe,re);
  gl.cullFace(inside?gl.FRONT:gl.BACK);gl.bindVertexArray(VBOX.vao);gl.drawArrays(gl.TRIANGLES,0,VBOX.n);
  gl.bindVertexArray(PLUME.vao);gl.useProgram(PPLUME.p)}
// (Q393, PLAYTEST #90) the effects' clock, in ms: it runs with real time (flames flicker and fireballs grow at their own
// pace under time warp too) but stops while the game is paused, so a paused frame holds still. The plume, plasma, dust,
// impact and composite shaders, explosions' ages and light, and the stars' twinkle read it; frame() advances it.
// Reference views pin it (HOOK.fxT, Q312)
let FXT=0;const fxNow=()=>HOOK.fxT??FXT;
const SPOOL=new WeakMap();
// the spool: the plume follows the throttle with a lag (0.12 s; 0.3 s while starting); a start from (near) zero stamps the
// ignition time sp.ig, which drives the igniter flash and the fuel-rich start (ignOf)
// on = the engine is still burning (in activeEngines); an engine that stops (cutoff, flameout) keeps a decaying plume, and
// the moment its target drops to zero stamps sp.off, the cutoff clock for the tail-off (ignOf) and a smoke puff
// (Q368) The spool only moves when a frame draws the plume. When the last drawn frame is more than half a second of sim
// time back (a script stepping the physics without drawing, as the reference views do; the camera far away), whatever
// started or stopped did so out of sight: the spool takes its target with no igniter flash, fuel-rich start or puff.
// SPOOL_F = [the previous drawn frame's simT, this one's], kept by render().
const SPOOL_F=[-1e9,-1e9];
function spoolFrame(){if(simT<SPOOL_F[1])SPOOL_F[1]=-1e9;if(simT!==SPOOL_F[1]){SPOOL_F[0]=SPOOL_F[1];SPOOL_F[1]=simT}}   // the clock going back (a new flight): no last frame
function spoolOf(e,on=true){let sp=SPOOL.get(e);if(!sp)SPOOL.set(e,sp={k:0,t:SPOOL_F[0],ig:-1e9,off:-1e9,tg:0});const gap=simT-sp.t,dt=clamp(gap,0,5);sp.t=simT;
  const tg=on?(e.les?1:S.throttle):0;if(gap>.5){sp.k=tg;sp.tg=tg;return sp}if(sp.k<.02&&tg>0)sp.ig=simT;if(sp.tg>0&&tg<=0&&sp.k>.2){sp.off=simT;cutoffPuff(e)}sp.tg=tg;
  const a=simT-sp.ig;sp.k+=(tg-sp.k)*(1-Math.exp(-dt/(tg<sp.k?.22:a<.6?.3:.12)));return sp}
// the engines whose plume shows: the burning ones, and stopped ones still tailing off: [[engine, burning]]
function plumeEngines(){const A=S.alive?activeEngines(S):[],out=A.map(e=>[e,true]);
  for(const p of S.parts)if(p.on&&p.d.kind==='engine'&&!A.includes(p)){const sp=SPOOL.get(p);if(sp&&sp.k>.005)out.push([p,false])}
  for(const p of S.parts)if(p.on&&p.d.kind==='les')for(const z of lesNozzles(p)){const sp=SPOOL.get(z),on=S.lesT>0;if(on||sp&&sp.k>.005)out.push([z,on])}
  return out}
// the escape tower's motor: four nozzles round the bottom of its motor housing (1.33 m up the tower, r 0.26 m), canted 35°
// outward so the jets clear the capsule. Plume-only stand-ins shaped like engines (the part mesh has no nozzles).
const LESN=new WeakMap();
function lesNozzles(p){let z=LESN.get(p);if(z)return z;const a=35/57.2958,d={key:'les',kind:'engine',exit:.1,ispA:250,ispV:270};
  z=[0,1,2,3].map(k=>{const t=k*Math.PI/2+Math.PI/4,c=Math.cos(t),s=Math.sin(t);
    return{les:true,i:900+k,d,pos:[p.pos[0]+.26*c,0,p.pos[2]+.26*s],y0:p.y0+1.33,tdir:norm([-Math.sin(a)*c,Math.cos(a),-Math.sin(a)*s])}});
  LESN.set(p,z);return z}
// the escape motor's smoke: dense white puffs laid along each jet while it burns (air only)
let lesAcc=0;
function emitLesSmoke(dt){const les=S.parts.find(p=>p.on&&p.d.kind==='les');if(!les||S.body!==TELLUS)return;const h=len(S.r)-TELLUS.R,rho=density(TELLUS,h);if(rho<.02)return;
  const sp=len(sub(S.v,surfVel(TELLUS,S.r))),s0=.7+sp*.012,gap=Math.max(.004,.3*s0/Math.max(sp,1));   // spaced by distance, like the main trail
  lesAcc+=dt;while(lesAcc>gap){lesAcc-=gap;for(const z of lesNozzles(les)){if(smoke.length>2500)smoke.shift();const R=Math.random,dir=qrot(S.q,mul(z.tdir,-1)),
      at=add(S.r,qrot(S.q,[z.pos[0]-S.cm[0],z.y0-S.cm[1],z.pos[2]-S.cm[2]])),pw=madd(at,dir,1.5+3*R());
    smoke.push({pf:toPF(TELLUS,pw,simT),t0:simT,s0:s0*(.8+.4*R()),grow:3+2*R(),a0:.7*clamp(rho*1.1,.3,1),life:40+30*R(),rise:.3*R(),seed:R()*97})}}}
// cutoff: a puff of unburnt propellant at the nozzle (kerolox: a dark sooty one), carried with the ship
// (Q645, Caio: "a big cloud of smoke when i turn it off" in space) smoke hangs in air: in vacuum the puff is a faint wisp gone in a second
function cutoffPuff(e){if(S.body!==TELLUS)return;const P=PROPS[pfxOf(e.d).prop]||PROPS.kerolox,n=Math.round(4+8*(P.tail||.3)),
    at=add(S.r,qrot(S.q,[e.pos[0]-S.cm[0],e.y0-S.cm[1]-e.d.exit,e.pos[2]-S.cm[2]])),dn=qrot(S.q,[0,-1,0]),pa=pressure(TELLUS,len(S.r)-TELLUS.R);
  for(let i=0;i<n;i++){const R=Math.random,j=[R()-.5,R()-.5,R()-.5];
    fxPuff(madd(at,j,e.d.exit),add(S.v,add(mul(dn,6+10*R()),mul(j,4))),{s0:e.d.exit*(1+R()),grow:2+3*R()*(1+2*(1-pa)),a0:(.35+.3*(P.tail||.3))*(.03+.97*sstep(0,.08,pa)),life:1+2*sstep(0,.08,pa)+3*R()*pa,hot:.4*sstep(0,.08,pa)})}}
// a puff that travels with a velocity (inertial frame, Tellus-centred) instead of hanging in the air: separation gas,
// cutoff puffs, sparks. hot = how much it glows (sparks ~1)
function fxPuff(r,v,o){if(smoke.length>4000)smoke.shift();smoke.push({iv:true,r0:r,v,t0:simT,s0:o.s0,grow:o.grow,a0:o.a0,life:o.life,hot:o.hot||0,g:o.g,rise:0,seed:Math.random()*97})}

// [igniter colour × flash strength, richness] for an engine's current age since ignition
function ignOf(e,P){const sp=SPOOL.get(e),a=sp?simT-sp.ig:1e9,ao=sp?simT-sp.off:1e9;if(a>3&&ao>3)return[0,0,0,0];const T=P.igT||.1,
    fl=a<0||a>3?0:Math.exp(-a/T)*sstep(0,.02,a)*1.4,rich=a>3?0:sstep(0,.05,a)*Math.exp(-a/(P.rich||.2)),
    tail=ao<0||ao>3?0:sstep(0,.04,ao)*Math.exp(-ao/.5)*(P.tail||.3)*1.4;   // the tail-off: the dying flame goes fuel-rich
  return[P.ig[0]*fl,P.ig[1]*fl,P.ig[2]*fl,Math.max(rich,tail)]}

// the plume's bounding size for an exit radius, throttle and ambient pressure (atm): [n, spread tan, length, radius]
// (Q640) the length: a propellant's flame in air is PROPS.len × the old 22 exit radii at full throttle (kerolox and solids
// burn on in the air for a rocket's length; hydrogen's is short), 2.4 × in vacuum for all, as before
function plumeShape(d,thr,pa){const f=pfxOf(d),re=d.exit,n=f.pe/Math.max(pa,1e-5),tn=.03+PL_VAC*sstep(0,2.5,Math.log10(Math.max(n,1))),a=clamp(pa,0,1),
    ln=(PROPS[f.prop]||PROPS.kerolox).len||1,L=re*(10+12*thr)*(2.4+(ln-2.4)*a),
    rb=re*Math.sqrt(clamp(n,.3,1))+tn*(PL_B[0]*re*(1-Math.exp(-L/(PL_B[1]*re)))+PL_B[2]*L)+(PL_AIR+PL_TAIL)*pa*L;return[n,tn,L,rb*1.12+re*.3]}
const FIRE=(()=>{const a=[],pr=[];for(let i=0;i<=10;i++){const t=i/10*Math.PI;pr.push([Math.sin(t),-Math.cos(t),[1,.55+.3*Math.sin(t),.15]])}lathe(a,pr,[0,0,0],18,[false,false]);return makeMesh(a)})();
function canopyFor(p){return typeof VEHICLE_ART==='undefined'?CANOPY:VEHICLE_ART.canopy(p)}
// Q678. Both patterned skirts and the plain fallback gather at the same eye. The riser to the
// canister is drawn separately in metres, so it stays visible as the chute reefs and expands.
const CHUTE_EYE=[0,-2,0];
function canopyCord(out,edge,a){
  const mid=[.115*Math.sin(a),-1.77,.115*Math.cos(a)];
  tube(out,edge,mid,.0025,[.92,.89,.8,2],5);
  tube(out,mid,CHUTE_EYE,.004,[.16,.188,.219,2],5);
}
const CHUTE_RISER=(()=>{const a=[];
  tube(a,[0,0,0],[0,.95,0],.06,[.16,.188,.219,2],8,true);
  tube(a,[0,.94,0],[0,1,0],.074,[.78,.48,.23,2],8,true);
  return makeMesh(a)})();
const CANOPY=(()=>{const a=[];lathe(a,[[1,0,C.O],[.92,.35,C.O],[.92,.35,C.W],[.7,.7,C.W],[.7,.7,C.O],[.38,.92,C.O],[0,1,C.W]],[0,0,0],24,[false,false]);
  for(let i=0;i<12;i++){const t=i*Math.PI/6;canopyCord(a,[Math.sin(t),0,Math.cos(t)],t)}
  return makeMesh(a)})();
// a straight tube from A to B (struts, pipes, masts, legs): seg sides, optional flat end caps
function tube(out,A,B,r,col,seg=6,caps=false){const d=sub(B,A),L=len(d),Y=mul(d,1/L),X=norm(cross(Math.abs(Y[1])<.9?[0,1,0]:[1,0,0],Y)),Z=cross(X,Y);
  const N=a=>add(mul(X,Math.cos(a)),mul(Z,Math.sin(a))),P=(a,y)=>add(add(A,mul(Y,y)),mul(N(a),r));
  for(let j=0;j<seg;j++){const a0=j/seg*6.2832,a1=(j+1)/seg*6.2832;for(const[a,y]of[[a0,0],[a0,L],[a1,L],[a0,0],[a1,L],[a1,0]])pv(out,P(a,y),N(a),col)}
  if(caps)for(const[y,s]of[[0,-1],[L,1]])for(let j=0;j<seg;j++){const a0=j/seg*6.2832,a1=(j+1)/seg*6.2832,n=mul(Y,s);pv(out,add(A,mul(Y,y)),n,col);pv(out,P(a0,y),n,col);pv(out,P(a1,y),n,col)}}
// an open lattice tower, w square and H tall at (x, z): corner posts, a girder ring every ~2.5 m, a zig-zag brace per bay
function lattice(out,x,z,w,H,col){const c=[[x-w/2,z-w/2],[x+w/2,z-w/2],[x+w/2,z+w/2],[x-w/2,z+w/2]],n=Math.round(H/2.5);
  for(const[a,b]of c)tube(out,[a,0,b],[a,H,b],.12,col);
  for(let i=0;i<=n;i++){const y=i*H/n;for(let k=0;k<4;k++){const[a,b]=c[k],[a2,b2]=c[(k+1)%4];tube(out,[a,y,b],[a2,y,b2],.07,col,5)}}
  for(let i=0;i<n;i++){const y0=i*H/n,y1=(i+1)*H/n;for(let k=0;k<4;k++){const[a,b]=c[k],[a2,b2]=c[(k+1)%4],f=(i+k)%2;tube(out,[a,f?y0:y1,b],[a2,f?y1:y0,b2],.05,col,4)}}}
// a flat strip on the ground from A to B ((x, z) pairs), w wide and h tall: roads, rail beds, slab paths, cable trenches
function strip(out,A,B,w,h,col){const dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,nx=-uz,nz=ux;
  const P=(t,s,y)=>[A[0]+ux*t+nx*s*w/2,y,A[1]+uz*t+nz*s*w/2],q=(p,n)=>{for(const i of[0,1,2,0,2,3])pv(out,p[i],n,col)};
  q([P(0,-1,h),P(L,-1,h),P(L,1,h),P(0,1,h)],[0,1,0]);for(const s of[-1,1])q([P(0,s,0),P(L,s,0),P(L,s,h),P(0,s,h)],[nx*s,0,nz*s])}
// The launch complex, in the pad's frame (x east, y up, z south; the rocket stands at the origin and flies east, so the
// control side is up-range to the west). Everything sits at or above the ground, which the sky shader draws; near the
// pad the buildings stand on the concrete it paints (padGround: apron r 40, slabs at (36,18), (−45,−25), (20,−30), the
// road leaving to the north-west). Further out, slabs, rail beds and roads are thin meshes. TH is the umbilical tower's
// height (sized to the rocket); the service gantry and the lightning masts scale with it. Early-era Cape style.
function buildPad(TH,sch=0,pw=null){const a=[],OR=[.78,.3,.12],CO=[.48,.47,.44,2],STL=[.45,.46,.48,1],DK=[.1,.1,.1,2],AS=[.06,.06,.065,2],W=C.W;
  if(sch===1)steppeTable(a,CO,STL,DK);else if(sch>=2)[arsenalPad,coastalPad,mountainPad,islePad][sch-2](a,TH,CO,STL,DK,padName(sch,pw));else{   // (the pad per school, Q159: Steppe's below; Q231: the other four)
  // launch table: the concrete pad, a steel flame grate under the engines with radial bars, four hold-down posts
  lathe(a,[[7,-.8,[.3,.29,.28,2]],[7,.02,[.3,.29,.28,2]]],[0,0,0],36);lathe(a,[[2.6,.02,[.05,.05,.05,1]],[2.6,.035,[.05,.05,.05,1]]],[0,0,0],32);
  for(let i=0;i<8;i++)rbox(a,[0,.05,0],2.6,.02,.06,STL,i*Math.PI/8);
  // (the four hold-down posts are in the rig, buildRig: they move to clear the rocket's boosters)
  // flame channel running south: low sooted walls on a dark floor (the ground itself can't be dug)
  for(const s of[-1,1])box(a,[3.4*s,.6,21],.4,.6,14.5,CO);box(a,[0,.012,21],3,.01,14.5,DK);
  // the umbilical tower: an orange lattice east of the rocket, a cap platform, a hammerhead jib, a lightning mast, the
  // elevator shaft (its swing arms move, so they are in the rig)
  const TX=7,TW=3;lattice(a,TX,0,TW,TH,OR);box(a,[TX,TH+.15,0],TW/2+.6,.15,TW/2+.6,STL);
  box(a,[TX-2,TH+1.2,0],3.5,.25,.25,OR);tube(a,[TX-5.3,TH+1.2,0],[TX-5.3,TH-1.5,0],.03,DK,4);tube(a,[TX,TH+.3,0],[TX,TH+8,0],.08,STL,6);
  box(a,[TX,TH/2,0],.5,TH/2,.5,[.22,.23,.25,1]);
  // the service gantry's twin rails, from the launch table to its parking spot ~80 m north (the gantry is in the rig)
  for(const x of[-PAD_GX,PAD_GX]){strip(a,[x,5],[x,-118],1.6,.05,CO);strip(a,[x-.25,5],[x-.25,-118],.12,.17,STL);strip(a,[x+.25,5],[x+.25,-118],.12,.17,STL)}}
  if(sch<2){   // Cape's buildings, which Steppe shares (the other schools build their own, Q231)
  // propellant farm on its slab: a LOX sphere on legs, a horizontal RP-1 tank on saddles, both feeding the pad by pipe
  {const pr=[];for(let i=0;i<=14;i++){const t=-Math.PI/2+i/14*Math.PI;pr.push([4.5*Math.cos(t),6+4.5*Math.sin(t),W])}lathe(a,pr,[33,0,13],24,[false,false]);
   for(let i=0;i<6;i++){const t=i/6*6.2832;tube(a,[33+5*Math.cos(t),0,13+5*Math.sin(t)],[33+4.4*Math.cos(t),6,13+4.4*Math.sin(t)],.18,STL,6)}}
  tube(a,[33,2.3,24],[45,2.3,22],2,W,20,true);for(const x of[35,39,43])box(a,[x,.6,23.7-(x-33)/6],.3,.6,1.4,CO);
  tube(a,[33,.4,9],[4,.4,4.2],.25,STL,8);tube(a,[35,.35,21],[4.2,.35,2.6],.2,STL,8);
  // high-pressure gas storage on the west slab: three racks of long nitrogen/helium bottles, four across and three high;
  // its line to the pad runs in a covered trench, flush enough for the gantry's trucks to roll over
  for(const z of[-33,-25,-17]){for(let r=0;r<3;r++)for(let c=0;c<4;c++)tube(a,[-52,.6+r*.95,z-1.4+c*.95],[-38,.6+r*.95,z-1.4+c*.95],.42,[.74,.74,.7],10,true);
    for(const x of[-50,-45,-40])box(a,[x,1.5,z],.15,1.5,2.1,STL)}
  strip(a,[-38,-25],[-5,-2],.6,.06,DK);
  // deluge water: a ground tank and its pump house by the south-west edge of the apron, piped to the flame channel
  lathe(a,[[10,.025,CO],[10,.045,CO]],[-28,0,30],28);lathe(a,[[6,0,W],[6,8,W],[5.6,8.6,W],[0,9.4,W]],[-28,0,30],28,[false,false]);
  box(a,[-19,1.6,25],2.5,1.6,2,[.66,.64,.58,2]);box(a,[-19,3.3,25],2.7,.1,2.2,C.D);tube(a,[-17,.4,24],[-3.2,.4,9],.3,STL,8);
  // two lightning masts with a catenary wire across the pad
  for(const[x,z]of[[-14,12],[14,-14]])tube(a,[x,0,z],[x,TH+12,z],.22,[.6,.6,.62,1],8);tube(a,[-14,TH+11.5,12],[14,TH+11.5,-14],.02,DK,4);
  // the compressor/power building on the small slab
  box(a,[20,2,-30],4.5,2,3,[.68,.66,.6,2]);box(a,[20,4.1,-30],4.7,.1,3.2,C.D);
  // camera bunkers ringed ~90 m out (slit window facing the pad) and two camera towers with a hut on top
  for(const deg of[20,60,130,-30,-150]){const t=deg*Math.PI/180,x=90*Math.cos(t),z=90*Math.sin(t),ph=Math.atan2(-z,-x);
    rbox(a,[x,1,z],1.3,1,1.1,[.55,.54,.5,2],-ph);rbox(a,[x-Math.cos(t)*1.12,1.35,z-Math.sin(t)*1.12],.02,.12,.8,DK,-ph)}
  for(const deg of[100,-60]){const t=deg*Math.PI/180,x=70*Math.cos(t),z=70*Math.sin(t);lattice(a,x,z,1.6,10,STL);box(a,[x,11,z],1.4,1,1.4,[.6,.6,.58,2]);box(a,[x,12.05,z],1.6,.08,1.6,C.D)}
  // the blockhouse, up-range ~230 m west: a thick concrete dome on its own slab with a band of periscope slots and an
  // antenna mast, a spur road down to the access road, and a flush cable trench running to the pad
  {const BX=-230,BZ=-60;lathe(a,[[26,.03,CO],[26,.05,CO]],[BX,0,BZ],40);
   lathe(a,[[11,0,CO],[11,1.8,CO],[11,1.8,DK],[10.8,2.4,DK],[10.8,2.4,CO],[9.6,5,CO],[7.5,7.4,CO],[4.5,8.9,CO],[0,9.6,CO]],[BX,0,BZ],36,[false,false]);
   tube(a,[BX,9.5,BZ],[BX,16,BZ],.06,STL,4);strip(a,[BX,BZ-26],[BX,-194],6,.04,AS);strip(a,[BX+24,BZ+4],[-7,-2],.7,.08,CO)}
  }
  if(sch===0&&typeof CAPE_ART!=='undefined')CAPE_ART.site(a,TH);
  // floodlight poles around the apron, their heads aimed at the pad (lit at night: PAD_LIGHTS, padLights, PAD_GLOW)
  for(const[x,z]of PAD_LIGHTS){tube(a,[x,0,z],[x,16,z],.15,STL,6);box(a,[x,16.4,z],.8,.4,.3,C.D)}
  return makeMesh(a)}
// ---- the pad per school (QUEUE Q159, Q102 step 7; POWERS.md § Schools). A site's pad is built in its owner's school
// (a sea platform: home's), SCHOOL_FORCE overriding as for parts. Cape is the complex above. Steppe has no tower: the
// rocket is rolled out lying on a transporter-erector, raised over a flame pit and left hanging in the launch table's
// four support arms, which fall back outward at lift-off; two cable masts fall back with them, and the two halves of
// the service structure, closed round the rocket at the start of a flight, fold down to the ground east and west.
// The pit can't be dug (the ground is the sky shader's), so its mouth is a near-black floor inside parapet walls, as
// Cape's flame channel, opening south down a sooted slope. The erector's rail line runs north to the assembly hall.
const PIT_W=6.5;   // the pit's half-width (m): the table ring sits over it, the service halves hinge beyond it
function steppeTable(a,CO,STL,DK){const PIT=[.012,.012,.014,2],GL=[.64,.62,.57,2],zN=-PIT_W;
  box(a,[0,.016,(zN+26)/2],PIT_W,.012,(26-zN)/2,PIT);   // the pit's mouth
  for(const s of[-1,1]){const x=(PIT_W+.4)*s;box(a,[x,.55,(zN+26)/2],.4,.55,(26-zN)/2+.4,CO);tube(a,[x,1.75,zN-.4],[x,1.75,26],.04,STL,4);
    for(let z=zN;z<=26;z+=3.4)tube(a,[x,1.1,z],[x,1.75,z],.04,STL,4)}
  box(a,[0,.55,zN-.4],PIT_W+.8,.55,.4,CO);tube(a,[-PIT_W-.4,1.75,zN-.4],[PIT_W+.4,1.75,zN-.4],.04,STL,4);
  box(a,[0,.012,33],PIT_W,.01,7,DK);   // the sooted slope below the mouth, where the flame leaves the pit
  // the erector's rail line, north to the hall: a ballast bed, two rails, sleepers
  strip(a,[0,zN-1],[0,-122],5,.05,[.3,.29,.27,2]);for(const x of[-1.6,1.6])strip(a,[x,zN-1],[x,-122],.12,.2,STL);
  for(let z=zN-3;z>-122;z-=4)box(a,[0,.08,z],2.2,.03,.15,[.2,.18,.16,2]);
  // the horizontal assembly hall: the rocket is put together lying down and leaves through the door facing the pad
  box(a,[0,8,-152],13,8,30,GL);box(a,[0,16.2,-152],13.4,.2,30.4,C.D);box(a,[0,6.5,-121.9],7,6.5,.1,[.16,.17,.18,2])}
// ---- the other four schools' pads (QUEUE Q231, Q102 step 7; POWERS.md § "School briefs", mock-ups Q227 `mockups/schools/`
// Pads). Each builds its own complex in place of Cape's; only the floodlight poles are shared (padLights lights them).
// The moving parts are schoolRig's. The ground stays the sky shader's, and the site's shape (Arsenal's hill, Coastal's
// jungle, Mountain's ridge, Isle's peninsula) is world's (siteShape, Q105, v1.193): what rises above it here is mesh, inside the sea
// platform's deck (x −256…86, z −194…80).
// a heightfield patch y = f(x, z) over [x0, x1] × [z0, z1] in n × m cells (earth banks, the Arsenal hall's net); col a
// colour or a function of the cell's corner
function hfield(out,f,x0,x1,z0,z1,n,m,col){const P=(i,j)=>{const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*j/m;return[x,f(x,z),z]},e=.4,
    N=p=>norm([f(p[0]-e,p[2])-f(p[0]+e,p[2]),2*e,f(p[0],p[2]-e)-f(p[0],p[2]+e)]),cf=typeof col==='function'?col:()=>col;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const q=[P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)],k=cf(q[0]);for(const t of[0,2,1,0,3,2])pv(out,q[t],N(q[t]),k)}}
// a lattice like lattice(), every member coloured by col(y, i): Arsenal's camouflaged tower
function camoLattice(out,x,z,w,H,col){const c=[[x-w/2,z-w/2],[x+w/2,z-w/2],[x+w/2,z+w/2],[x-w/2,z+w/2]],n=Math.round(H/2.5);
  for(let i=0;i<n;i++){const y0=i*H/n,y1=(i+1)*H/n;for(let k=0;k<4;k++){const[a,b]=c[k],[a2,b2]=c[(k+1)%4],f=(i+k)%2,cc=col(y0,i*4+k);
    tube(out,[a,y0,b],[a,y1,b],.12,cc);tube(out,[a,y1,b],[a2,y1,b2],.07,cc,5);tube(out,[a,f?y0:y1,b],[a2,f?y1:y0,b2],.05,cc,4)}}}
const CAMO=[[.3,.34,.2,2],[.4,.33,.21,2],[.56,.52,.38,2],[.18,.2,.14,2]],camoAt=(x,z)=>CAMO[Math.abs(Math.floor(x/4.3)*7+Math.floor(z/3.1)*3+Math.floor((x+z)/5.7))%4];
// an earth-covered bunker at (x, z): a low mound with a concrete portal and a blast door facing the pad
function bunker(a,x,z,r,CO){const pr=[];for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;pr.push([r*Math.cos(t),r*.55*Math.sin(t),[.36,.37,.24,2]])}lathe(a,pr,[x,0,z],18,[false,false]);
  const t=Math.atan2(z,x),c=Math.cos(t),s=Math.sin(t);rbox(a,[x-c*(r*.82),1.2,z-s*(r*.82)],.6,1.2,1.9,CO,t);rbox(a,[x-c*(r*.82+.62),1,z-s*(r*.82+.62)],.03,.95,1.2,[.24,.26,.2,1],t)}
// Arsenal: a terrace cut into a hillside, the hill rising behind it (north); the flame chute a concrete channel out of
// the side (south); a camouflaged lattice tower east (its crew arm, if any, is the rig's, as Cape's); the road
// transporter-erector parked on the apron, its beam down, having raised the rocket and driven off; earth-covered bunkers
// with blast doors, a blockhouse with periscopes up-range, the assembly hall under a camouflage net, the propellant
// tanks in a revetment
function arsenalPad(a,TH,CO,STL,DK){const OL=[.31,.34,.21,2],EA=[.36,.37,.24,2];
  box(a,[0,.05,0],17,.05,10.4,CO);box(a,[0,2.3,-10.8],17,2.3,.4,CO);   // the terrace and its retaining wall; the hill behind it is the ground's (siteShape, Q105)
  lathe(a,[[2.6,.1,[.05,.05,.05,1]],[2.6,.12,[.05,.05,.05,1]]],[0,0,0],32);for(let i=0;i<8;i++)rbox(a,[0,.13,0],2.6,.02,.06,STL,i*Math.PI/8);
  for(const s of[-1,1])box(a,[2.7*s,.75,19],.35,.75,15.5,CO);box(a,[0,.11,19],2.35,.01,15.5,DK);   // the chute, south
  const TX=7,TW=3;camoLattice(a,TX,0,TW,TH,(y,i)=>CAMO[(Math.floor(y/5)*3+i)%4]);box(a,[TX,TH+.15,0],TW/2+.5,.15,TW/2+.5,OL);tube(a,[TX,TH+.3,0],[TX,TH+7,0],.08,STL,6);
  // the transporter-erector, parked west of the apron facing south: cab, chassis, five axles, the beam lowered on it
  {const X=-21,Z=4;box(a,[X,1.15,Z],1.25,.3,7.5,OL);rbox(a,[X,2.05,Z+8.3],1.3,1.2,1,OL,0);box(a,[X,2.6,Z+9.31],1.05,.42,.02,C.GL);
   for(const z of[-5.6,-3.8,1.2,3,5.4])for(const s of[-1,1])tube(a,[X+s*.95,.62,Z+z],[X+s*1.35,.62,Z+z],.62,[.1,.1,.1,2],10,true);
   box(a,[X,1.75,Z-.6],.42,.3,6.6,OL);for(const z of[-4.5,0,4])box(a,[X,2.15,Z+z],.9,.12,.25,STL);tube(a,[X,1.5,Z+4.6],[X,1.95,Z+2.2],.16,STL,6)}
  bunker(a,-36,18,5.5,CO);bunker(a,30,26,4.8,CO);
  // the blockhouse up-range: a squat concrete block banked with earth, periscopes on its roof
  {const BX=-82,BZ=6;box(a,[BX,1.4,BZ],4,1.4,3,CO);hfield(a,(x,z)=>Math.max(0,2.6-.8*Math.max(Math.abs(x-BX)-4,Math.abs(z-BZ)-3,0)),BX-8,BX+2,BZ-7,BZ+7,6,8,EA);
   for(const z of[-1.6,0,1.6])tube(a,[BX+2.6,2.8,BZ+z],[BX+2.6,3.9,BZ+z],.13,STL,6,true)}
  // the assembly hall on the north-west slab, under a camouflage net draped to the ground
  box(a,[-45,3,-25],7,3,9,[.5,.48,.42,2]);
  hfield(a,(x,z)=>{const e=Math.max(Math.abs(x+45)-7.6,Math.abs(z+25)-9.6,0);return 6.6+.3*Math.sin(x*1.1)*Math.sin(z*.9)-6.5*sstep(0,3.2,e)},-55.5,-34.5,-37.5,-12.5,24,28,q=>camoAt(q[0],q[2]));
  // the propellant tanks (hypergolic: low, horizontal) in an earth revetment on the east slab
  for(const z of[14,20])tube(a,[29,1.4,z],[43,1.4,z],1.35,OL,14,true);for(const[x,z,hx,hz]of[[36,10.6,8.5,.8],[36,23.4,8.5,.8],[45.5,17,.8,5.6]])box(a,[x,1.2,z],hx,1.2,hz,EA);
  tube(a,[29,.4,17],[3.5,.4,2],.22,STL,8)}
// Coastal: stacked upright in the assembly building and rolled out standing on a mobile launch table (the rig's) along
// twin rails to a towerless pad: four lightning masts with wires between their tops, the giant deluge water tower,
// smart low white buildings and a glass control centre, the cryogenic spheres
// (Q245) lettering on the pads: a 5×7 capital font (35 bits a letter, rows top to bottom, base 36), built as geometry, one
// box per run of lit pixels on a row, a hair proud of the wall, so the letters take the building's light; a line
// break starts a line. Accents are dropped; anything not in the font is a space
const FONT57={A:'76cqm29',B:'f2h64ou',C:'76btkxa',D:'f2gwzzy',E:'fjnugin',F:'fjnugi8',G:'76byipb',H:'8nmknjl',I:'6ywdqq6',J:'3hg6vrg',K:'8o8aez5',L:'85aef4v',M:'8t8nepd',N:'8nrdgz5',O:'76cgs32',P:'f2h63v4',Q:'76cgv9p',R:'f2h672p',S:'7nj2num',T:'fcs3z44',U:'8nmatke',V:'8nmatdw',W:'8nmdpyi',X:'8nho7qp',Y:'8nho2o4',Z:'fb2xk4f','-':'lrsw'};
function padText(a,s,c,hMax,wMax,col){const L=String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().split('\n'),m=Math.max(...L.map(l=>l.length));if(!m)return;
  const p=Math.min(hMax/(9*L.length-2),wMax/(m*6-1));   // lines 7 pixels tall, 2 apart
  L.forEach((l,li)=>{const n=l.length,x0=c[0]-(n*6-1)*p/2,yc=c[1]+((L.length-1)/2-li)*9*p;
    for(let i=0;i<n;i++){const g=FONT57[l[i]];if(!g)continue;const b=parseInt(g,36);
      for(let r=0;r<7;r++){const y=yc+(3-r)*p;let k=0;while(k<5){if(!(Math.floor(b/2**(34-r*5-k))&1)){k++;continue}let e=k;while(e<5&&Math.floor(b/2**(34-r*5-e))&1)e++;
        box(a,[x0+(i*6+(k+e)/2)*p,y,c[2]+.025],(e-k)*p/2,p/2,.025,col);k=e}}}})}
// the names they carry: Coastal's agency over its assembly building's door, Isle's company on the hangar's sign
function padName(sch,pw){const P=pw!=null&&typeof POWERS!=='undefined'?POWERS[pw]:null;if(!P)return'';return sch===3?'Centre Spatial\n'+P.root:sch===5?P.root+' Launch Co':''}
function coastalPad(a,TH,CO,STL,DK,name){const WH=[.9,.9,.88,2],PA=[.62,.75,.86,2];
  box(a,[0,.04,0],17,.04,17,[.68,.67,.64,2]);box(a,[0,.09,8.5],2.6,.01,8.5,DK);for(const s of[-1,1])box(a,[3*s,.35,9.5],.3,.35,7.5,WH);   // the slab, the flame duct's mouth
  for(const x of[-3,3]){strip(a,[x,8],[x,-128],1.4,.05,CO);strip(a,[x,8],[x,-128],.14,.2,STL)}   // the twin rails, north to the building
  box(a,[0,17,-140],12,17,11,WH);box(a,[0,13,-128.95],5,13,.06,[.3,.31,.33,1]);box(a,[0,30.5,-128.9],12.05,.6,.06,PA);   // the assembly building, its door, a pastel band
  padText(a,name,[0,27.95,-129],3.5,21,[.16,.25,.4,2]);   // the agency's name over the door (Q245)
  for(const[x,z]of[[-15,-15],[15,-15],[15,15],[-15,15]]){tube(a,[x,0,z],[x,TH+14,z],.32,[.82,.83,.84,1],8);tube(a,[x,TH+14,z],[x,TH+17,z],.06,STL,4);box(a,[x,.5,z],.9,.5,.9,CO)}
  for(let i=0;i<4;i++){const P=[[-15,-15],[15,-15],[15,15],[-15,15]],[x0,z0]=P[i],[x1,z1]=P[(i+1)%4];tube(a,[x0,TH+16.5,z0],[x1,TH+16.5,z1],.025,DK,4)}
  lathe(a,[[1.8,0,WH],[1.8,30,WH],[6,30,WH],[6,38,WH],[6,38,PA],[5.6,38.8,PA],[0,40.5,WH]],[-42,0,-30],28,[false,true]);   // the deluge water tower
  box(a,[36,2.5,22],9,2.5,5,WH);box(a,[36,3.9,22],9.04,.22,5.04,PA);box(a,[36,5.06,22],9.2,.06,5.2,[.6,.6,.6,2]);   // low white buildings
  box(a,[-30,2,24],7,2,6,C.GL);box(a,[-30,4.15,24],7.4,.15,6.4,WH);box(a,[-30,.12,24],7.4,.12,6.4,WH);   // the glass control centre
  for(const[x,z,r]of[[22,-30,4],[13,-34,5]]){const pr=[];for(let i=0;i<=14;i++){const t=-Math.PI/2+i/14*Math.PI;pr.push([r*Math.cos(t),r+1.5+r*Math.sin(t),WH])}lathe(a,pr,[x,0,z],24,[false,false]);
    for(let i=0;i<6;i++){const t=i/6*6.2832;tube(a,[x+(r+.4)*Math.cos(t),0,z+(r+.4)*Math.sin(t)],[x+(r-.3)*Math.cos(t),r+1.5,z+(r-.3)*Math.sin(t)],.15,STL,6)}}
  tube(a,[18,.35,-26],[3.6,.35,-3],.22,STL,8)}
// Mountain: a pad on terraces stepping up a ridge to the north, a tidy assembly hall and a control house on them. What
// holds the rocket (the rail launcher, or the shelter and its umbilical tower) is the rig's: it depends on the rocket
function mountainPad(a,TH,CO,STL,DK){const ST=[.62,.6,.54,2],GR=[.38,.47,.29,2],WH=[.9,.9,.88,2];
  box(a,[0,.05,0],14,.05,13,CO);lathe(a,[[2.4,.1,[.05,.05,.05,1]],[2.4,.12,[.05,.05,.05,1]]],[0,0,0],32);box(a,[0,.11,9],2.2,.01,4,DK);
  for(let k=1;k<=3;k++){const z0=-12-8*(k-1),z1=k<3?-12-8*k:-64;box(a,[-12,1.5*k,(z0+z1)/2],40,1.5*k,(z0-z1)/2,ST);box(a,[-12,3*k+.03,(z0+z1)/2-.15],40,.03,(z0-z1)/2-.15,GR)}
  for(let k=1;k<=3;k++)for(let x=-48;x<=24;x+=6)tube(a,[x,3*k,-12-8*(k-1)+.1],[x+6,3*k,-12-8*(k-1)+.1],.04,STL,4);   // railings along each terrace's edge
  box(a,[-22,13,-48],9,4,7,WH);box(a,[-22,17.3,-48],9.4,.3,7.4,[.22,.32,.46,2]);box(a,[-22,10.2,-40.95],3,1.2,.06,[.3,.31,.33,1]);box(a,[-22,15.5,-40.96],9.02,.18,.05,[.95,.62,.2,2]);   // the hall, its door, a saffron band
  box(a,[-58,2.2,6],5,2.2,4,WH);box(a,[-58,4.5,6],5.3,.12,4.3,[.22,.32,.46,2]);box(a,[-52.95,2.6,6],.06,.7,3,C.GL);   // the control house, its window to the pad
  for(const z of[-6,-2])box(a,[30,1.1,z],2.2,1.1,1.5,ST)}   // motor stores
// Isle: a tiny pad, a gravel track north to the hangar the rocket rolls out of; a shed, a container office, one mast;
// sheep. The strongback and its trailer are the rig's
function islePad(a,TH,CO,STL,DK,name){const GV=[.5,.48,.44,2],WO=[.88,.86,.8,2],SH=[.12,.11,.1,2];
  box(a,[0,.15,0],5.5,.15,5.5,CO);box(a,[0,.31,2.6],1.6,.01,2.2,DK);strip(a,[0,-5.5],[0,-75],4,.03,GV);
  box(a,[0,5,-84],13,5,9,[.8,.81,.82,1]);box(a,[0,10.1,-84],13.3,.12,9.3,[.3,.31,.32,1]);box(a,[0,4.2,-74.96],7,4.2,.05,[.32,.33,.35,1]);box(a,[0,8.9,-74.95],9,.75,.05,C.BK);
  padText(a,name,[0,8.9,-74.9],1.05,16.5,C.W);   // the company's name on its sign (Q245)
  box(a,[14,1.6,-20],3,1.6,2.5,[.55,.5,.42,2]);box(a,[14,3.3,-20],3.2,.12,2.7,[.3,.29,.28,1]);   // the shed
  box(a,[-14,1.3,-14],3.05,1.3,1.22,[.16,.32,.56,1]);box(a,[-14,1.5,-12.77],1.4,.5,.02,C.GL);   // the container office
  tube(a,[-10,0,6],[-10,20,6],.12,STL,6);box(a,[-10,20.2,6],.25,.2,.25,C.D);   // the mast
  const R=rng(4242);for(let i=0;i<11;i++){const t=R()*6.2832,r=46+R()*34,x=r*Math.cos(t),z=r*Math.sin(t),ph=R()*6.2832,c=Math.cos(ph),s=Math.sin(ph);   // sheep
    rbox(a,[x,.78,z],.55,.36,.34,WO,-ph);rbox(a,[x+c*.68,.92,z-s*.68],.16,.15,.13,SH,-ph);for(const[u,v]of[[.35,.2],[.35,-.2],[-.35,.2],[-.35,-.2]])box(a,[x+c*u+s*v,.22,z-s*u+c*v],.05,.22,.05,SH)}}
// the school a site's pad is built in, and the mesh it draws (the current site's is sized to the rocket, padSync; any
// other site in another school gets a default-height one, built once)
const padSchoolOf=t=>SCHOOL_FORCE!=null?SCHOOL_FORCE:schoolOf(t&&t.power!=null?t.power:HOME);
SITE_SCHOOL=t=>padSchoolOf(t);   // the ground under a site is its drawn pad's (sim/world.js siteShape, Q105)
const PADX={};function padFor(t){const k=padSchoolOf(t),pw=t&&t.power!=null?t.power:null,x=k+':'+pw;return k===padSch&&pw===padPw?PAD:PADX[x]||(PADX[x]=buildPad(32,k,pw))}   // (Q245) per power too: the lettering
// ---- (Q404, PLAYTEST #100; Q426) the road out of a site. Each school's complex has its own drive (SITE_PLAN[k].d, pad
// frame: x east, z south, m) to a junction inside its fence (radius rf); from there the road is found over the ground to
// the town that serves the site: up-range 4–7 km, on the flattest, lowest dry land (tr: the town's radius). The route is
// A* on 50 m cells, the sea shut out, grades priced by their square and over 15 % all but shut, the fenced site kept
// clear; then smoothed and thinned to the sky shader's 32 points. siteRoad(t) caches per site and school: the polyline,
// the town (x, z, radius, the street grid's angle), the gate (where the road crosses the fence). The sky shader paints
// road and town (padGround, townG); the fence, the gate and the site office are siteMesh's. No dry town within reach (a
// small island): the road runs 600 m out from the gate and stops at the shore
const SITE_PLAN=[{d:[[-20,-36],[-230,-194]],rf:360,tr:600},{d:[[-20,-36],[-230,-194]],rf:360,tr:550},
  {d:[[-21,10],[-60,22],[-100,24],[-120,24]],rf:170,tr:450},{d:[[-26,-148],[-40,-165],[-60,-200]],rf:250,tr:700},
  {d:[[-34,14],[-70,16],[-100,18],[-130,20]],rf:180,tr:350},{d:[[-16,-68],[-24,-100],[-5,-130]],rf:170,tr:250}];
const ROADS=new Map();
function siteRoad(t){if(!t||t.kind!=='pad')return null;const k=padSchoolOf(t),c=ROADS.get(t);if(c&&c.k===k)return c;
  const P=SITE_PLAN[k]||SITE_PLAN[0],f=siteFrame(t.u),R=TELLUS.R,H=(x,z)=>terrainH(norm([0,1,2].map(i=>t.u[i]+(f.e[i]*x+f.s[i]*z)/R)));
  // (Q650) toward the site's support town, now 7 km and more off: the road's village is on the way to it, not a second place
  const J=P.d[P.d.length-1],st=typeof CITIES!=='undefined'&&CITIES.find(c=>c.town===t.id),a0=st?Math.atan2(dot(st.u,f.s),dot(st.u,f.e)):Math.PI,aw=st?60:120;let T=null;
  for(const r of[5500,4200,7000])for(let a=-aw;a<=aw;a+=15){const th=a0+a*Math.PI/180,x=r*Math.cos(th),z=r*Math.sin(th);let lo=1e9,hi=-1e9,dry=true;
    for(let i=0;i<9;i++){const u=i/8*2*Math.PI,q=i?P.tr*.8:0,h=H(x+q*Math.cos(u),z+q*Math.sin(u));if(h<3){dry=false;break}lo=Math.min(lo,h);hi=Math.max(hi,h)}
    if(!dry)continue;const sc=(hi-lo)/P.tr*12+Math.abs(a)/50+Math.max(0,lo-600)/300+Math.abs(r-5500)/2500;if(!T||sc<T.sc)T={x,z,sc}}
  let path=null;
  if(T){const C=50,x0=Math.min(J[0],T.x)-1500,z0=Math.min(J[1],T.z)-1500,nx=Math.ceil((Math.max(J[0],T.x)+1500-x0)/C)+1,nz=Math.ceil((Math.max(J[1],T.z)+1500-z0)/C)+1,N=nx*nz;
    const h=new Float32Array(N),shut=new Uint8Array(N),X=i=>x0+(i%nx)*C,Z=i=>z0+Math.floor(i/nx)*C;
    for(let i=0;i<N;i++){const x=X(i),z=Z(i);h[i]=H(x,z);shut[i]=h[i]<2||(Math.hypot(x,z)<P.rf-20&&Math.hypot(x-J[0],z-J[1])>110)?1:0}
    const at=(x,z)=>Math.round((z-z0)/C)*nx+Math.round((x-x0)/C),s0=at(J[0],J[1]),g0=at(T.x,T.z),G=new Float64Array(N).fill(Infinity),from=new Int32Array(N).fill(-1),done=new Uint8Array(N);
    const hp=[],push=(i,p)=>{hp.push([p,i]);let j=hp.length-1;while(j>0){const q=(j-1)>>1;if(hp[q][0]<=hp[j][0])break;[hp[q],hp[j]]=[hp[j],hp[q]];j=q}},
      pop=()=>{const top=hp[0],l=hp.pop();if(hp.length){hp[0]=l;let j=0;for(;;){const a=2*j+1,b=a+1;let m=j;if(a<hp.length&&hp[a][0]<hp[m][0])m=a;if(b<hp.length&&hp[b][0]<hp[m][0])m=b;if(m===j)break;[hp[m],hp[j]]=[hp[j],hp[m]];j=m}}return top};
    shut[s0]=0;shut[g0]=0;G[s0]=0;push(s0,0);
    while(hp.length){const[,i]=pop();if(done[i])continue;done[i]=1;if(i===g0)break;const ix=i%nx,iz=(i-ix)/nx;
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=nx||jz>=nz)continue;const j=jz*nx+jx;if(shut[j]||done[j])continue;
        const L=C*Math.hypot(dx,dz),gr=Math.abs(h[j]-h[i])/L,c=G[i]+L*(1+(gr/.05)**2)+(gr>.15?L*50:0);
        if(c<G[j]){G[j]=c;from[j]=i;push(j,c+Math.hypot(X(j)-T.x,Z(j)-T.z))}}}
    if(from[g0]>=0){path=[];for(let i=g0;i>=0&&i!==s0;i=from[i])path.push([X(i),Z(i)]);path.reverse();path[path.length-1]=[T.x,T.z]}}
  let pts;
  if(path){let q=[J,...path];for(let it=0;it<2;it++){const o=[q[0]];for(let i=0;i+1<q.length;i++){const a=q[i],b=q[i+1];o.push([.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]],[.25*a[0]+.75*b[0],.25*a[1]+.75*b[1]])}o.push(q[q.length-1]);q=o}   // Chaikin, twice
    const dp=(q,tol)=>{const keep=new Uint8Array(q.length);keep[0]=keep[q.length-1]=1;const st=[[0,q.length-1]];
      while(st.length){const[a,b]=st.pop();let m=-1,dm=tol;for(let i=a+1;i<b;i++){const d=segD(q[i],q[a],q[b]);if(d>dm){dm=d;m=i}}if(m>0){keep[m]=1;st.push([a,m],[m,b])}}return q.filter((_,i)=>keep[i])};
    const segD=(p,a,b)=>{const bx=b[0]-a[0],bz=b[1]-a[1],L2=bx*bx+bz*bz||1,u=clamp(((p[0]-a[0])*bx+(p[1]-a[1])*bz)/L2,0,1);return Math.hypot(p[0]-a[0]-bx*u,p[1]-a[1]-bz*u)};
    let tol=6,r;do{r=dp(q,tol);tol*=1.5}while(r.length>32-P.d.length+1);pts=[...P.d.slice(0,-1),...r]}
  else{const a=Math.atan2(J[1],J[0]);pts=[...P.d,[(P.rf+600)*Math.cos(a),(P.rf+600)*Math.sin(a)]];T=null}
  // the gate: where the road first passes the fence on the way out
  let gate=null;for(let i=0;i+1<pts.length&&!gate;i++){const a=pts[i],b=pts[i+1],ra=Math.hypot(a[0],a[1]),rb=Math.hypot(b[0],b[1]);
    if(ra<P.rf&&rb>=P.rf){let lo=0,hi=1;for(let n=0;n<30;n++){const m=(lo+hi)/2;Math.hypot(a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m)<P.rf?lo=m:hi=m}
      gate={x:a[0]+(b[0]-a[0])*lo,z:a[1]+(b[1]-a[1])*lo,a:Math.atan2(b[1]-a[1],b[0]-a[0])}}}
  const e=pts[pts.length-1],e0=pts[pts.length-2];
  const out={k,pts,rf:P.rf,gate,town:T?[T.x,T.z,P.tr,Math.atan2(e[1]-e0[1],e[0]-e0[0])]:null};ROADS.set(t,out);return out}
// the fence round the site (posts every 4 m, two wires; none in the sea, an opening for the road), and at the gate a
// barrier, a gatehouse and, inside, the site office by its car park, in the school's colours. Built per site (the
// ground beyond the pad isn't flat: every piece stands on terrainH), drawn with the pad (render.js)
const SMESH=new Map();
function siteMesh(t){const rd=siteRoad(t);if(!rd)return null;const c=SMESH.get(t);if(c&&c.rd===rd)return c.mesh;if(c)c.mesh.free();
  const a=[],k=rd.k,f=siteFrame(t.u),R=TELLUS.R,Y=(x,z)=>terrainH(norm([0,1,2].map(i=>t.u[i]+(f.e[i]*x+f.s[i]*z)/R)))-t.h,STL=[.45,.46,.48,1],DK=[.1,.1,.1,2],
    WALL=[[.66,.64,.58,2],[.6,.6,.56,2],[.31,.34,.21,2],[.9,.9,.88,2],[.9,.9,.88,2],[.55,.5,.42,2]][k]||[.66,.64,.58,2],ROOF=[[.3,.31,.32,1],[.3,.31,.32,1],[.36,.37,.24,2],[.62,.75,.86,2],[.22,.32,.46,2],[.3,.29,.28,1]][k]||[.3,.31,.32,1];
  const N=Math.round(2*Math.PI*rd.rf/4),g=rd.gate;let prev=null;
  for(let i=0;i<=N;i++){const th=i/N*2*Math.PI,x=rd.rf*Math.cos(th),z=rd.rf*Math.sin(th),y=Y(x,z);
    if(y+t.h<1||(g&&Math.hypot(x-g.x,z-g.z)<8)){prev=null;continue}
    if(i<N)tube(a,[x,y,z],[x,y+2.2,z],.045,STL,4);if(prev)for(const hh of[1.05,2.1])tube(a,[prev[0],prev[1]+hh,prev[2]],[x,y+hh,z],.01,STL,3);prev=[x,y,z]}
  if(g){const u=[Math.cos(g.a),Math.sin(g.a)],v=[-u[1],u[0]],W=k===4?2.6:k===5?2.1:k===3?3.6:3.5,at=(s,w)=>[g.x+u[0]*s+v[0]*w,g.z+u[1]*s+v[1]*w],
      B=(s,w,y,hx,hy,hz,col)=>{const[x,z]=at(s,w);rbox(a,[x,Y(x,z)+y,z],hx,hy,hz,col,g.a)};
    // the barrier: a post beside the road, a red and white arm across it
    {const[x,z]=at(-1,W+1.2),y=Y(x,z);tube(a,[x,y,z],[x,y+1.1,z],.12,DK,6);for(let i=0;i<5;i++){const[x0,z0]=at(-1,W+1.2-i*(2*W+1)/5),[x1,z1]=at(-1,W+1.2-(i+1)*(2*W+1)/5);tube(a,[x0,y+1,z0],[x1,y+1,z1],.05,i%2?[.9,.9,.88,2]:[.7,.12,.08,2],5)}}
    B(-5,W+4.5,1.4,2,1.4,1.6,WALL);B(-5,W+4.5,2.9,2.3,.1,1.9,ROOF);B(-5+2.02,W+4.5,1.7,.02,.55,1.1,C.GL);   // the gatehouse, its window on the road
    B(-38,W+16,3.2,11,3.2,6,WALL);B(-38,W+16,6.5,11.3,.12,6.3,ROOF);B(-38,W+16-6.02,3.4,9,.5,.02,C.GL);B(-38,W+16-6.02,1.2,1.2,1.2,.02,[.25,.26,.28,1]);   // the site office, windows and door to the road
    B(-38,-(W+12),.02,12,.02,7,[.2,.2,.21,2]);   // its car park, across the road
    const R2=rng(77+k);for(let i=0;i<6;i++)if(R2()<.7)B(-46.5+i*3.4,-(W+12)+(R2()<.5?3.5:-3.5),.7,.9,.7,2.1,[[.6,.1,.08,1],[.15,.2,.4,1],[.8,.8,.78,1],[.12,.12,.12,1],[.5,.5,.52,1]][Math.floor(R2()*5)])}   // a few cars
  const mesh=makeMesh(a);SMESH.set(t,{rd,mesh});return mesh}
// ==== SCREE BEGIN
// Selene uses the simulation's 20 m surfaceHit grid. A cell that intersects the reference
// sphere can be a thin sliver. Project the candidates back and keep only those still in it.
// The landing test judges a cell under the craft's centre, not collisions with each mesh.
function selStoneGroup(i,j,k){
  const R=SELENE.R,a=R/20,centre=[i+.5,j+.5,k+.5];
  if(Math.abs(len(centre)-a)>.87||ih3(i,j,k+501)>=SURF_MOON.rough)return [];
  const rand=rng(ih3(i,j,k+407)*16777216),out=[];
  const size=.75+1.1*rand();
  for(let t=0;t<15;t++){
    const u=norm([i+rand(),j+rand(),k+rand()]);
    if(Math.floor(u[0]*a)!==i||Math.floor(u[1]*a)!==j||Math.floor(u[2]*a)!==k)continue;
    const r=out.length ? .16+size*.61*rand()**2 : size;
    if(out.some(b=>dot(u,b.u)>1-.5*((b.r+r)/R)**2))continue;
    const h=seleneH(u),f=siteFrame(u);
    const slope=v=>(seleneH(madd(u,v,1/R))-h);
    const normal=norm(madd(madd(u,f.e,-slope(f.e)),f.s,-slope(f.s)));
    out.push({p:mul(u,R+h),normal,u,r,seed:rand(),volcanic:selMare(u)});
  }
  return out;
}
function selStoneField(eye,cache){
  const a=SELENE.R/20,N=2*Math.ceil(a)+32;
  const [x,y,z]=mul(norm(eye),a).map(Math.floor),next=new Map(),data=[];
  for(let i=x-8;i<=x+8;i++)for(let j=y-8;j<=y+8;j++)for(let k=z-8;k<=z+8;k++){
    const key=(i*N+j)*N+k;
    const group=cache.get(key)||selStoneGroup(i,j,k);
    if(!group.length)continue;
    next.set(key,group);
    for(const b of group){
      const d=sub(b.p,eye);
      if(dot(d,d)<(15+Math.min(114,53+b.r*87))**2)data.push(...d,...b.normal,b.r,b.seed,b.volcanic);
    }
  }
  return {cache:next,data:new Float32Array(data)};
}
// Planet-fixed rows, with an integral number of cells right around each parallel.
// Only the outer fringe is rebuilt on a short move. Cache empty cells as well.
function screeField(eye,cache){
  const R=TELLUS.R,up=norm(eye),next=new Map(),data=[];
  const rows=Math.ceil(Math.PI*R/9),lat=Math.asin(up[1]),lon=Math.atan2(up[2],up[0]);
  const row=Math.floor((lat/Math.PI+.5)*rows);
  for(let j=Math.max(0,row-16);j<=Math.min(rows-1,row+16);j++){
    const a=(j+.5)*Math.PI/rows-Math.PI/2,n=Math.max(1,Math.round(2*rows*Math.cos(a)));
    const col=Math.floor(lon/(2*Math.PI)*n);
    for(let i=col-16;i<=Math.min(col+16,col-16+n-1);i++){
      const k=(i%n+n)%n,key=j*rows*2+k;
      const group=cache.get(key)||screeGroup(j,k,rows,n);
      next.set(key,group);
      // Allow 15 m of camera travel before refreshing the buffer. Match farD in SCREE_VS.
      for(const b of group){
        const d=sub(b.p,eye);
        if(dot(d,d)<(15+Math.min(114,53+b.r*87))**2)data.push(...d,...b.normal,b.r,b.seed,b.volcanic);
      }
    }
  }
  return {cache:next,data:new Float32Array(data)};
}
function screeGroup(j,k,rows,n){
  const rand=rng(ih3(j,k,406)*16777216),R=TELLUS.R;
  const a=(j+.15+.7*rand())*Math.PI/rows-Math.PI/2,b=(k+.15+.7*rand())*2*Math.PI/n;
  const u=[Math.cos(a)*Math.cos(b),Math.sin(a),Math.cos(a)*Math.sin(b)];
  const g=toGen(u),[,m,v,salt]=wSpl(g);
  const density=sstep(.17,.58,Math.max(m,v))*(1-sstep(.04,.45,salt));
  if(rand()>density*(.36+.57*tn(g[0]*21000,g[1]*21000,g[2]*21000)))return [];
  const h=hgtGen(g);
  if(h<440)return [];
  const f=siteFrame(u),shift=(axis,d)=>norm(madd(u,axis,d/R));
  const de=(hgtGen(toGen(shift(f.e,1.5)))-h)/1.5,ds=(hgtGen(toGen(shift(f.s,1.5)))-h)/1.5;
  if(Math.hypot(de,ds)>1.25)return [];
  const normal=norm(madd(madd(u,f.e,-de),f.s,-ds));
  const radius=.27+1.38*rand()**2.6,rocks=[],count=2+Math.floor(rand()*5);
  for(let i=0;i<count;i++){
    const r=i?radius*(.16+.38*rand()):radius,theta=rand()*2*Math.PI;
    if(r<.14)continue;
    const axis=madd(mul(f.e,Math.sin(theta)),f.s,Math.cos(theta));
    const dir=i?shift(axis,radius*(1.1+2.1*rand())):u;
    const p=mul(dir,R+(i?hgtGen(toGen(dir)):h));
    if(rocks.some(o=>len(sub(p,o.p))<.88*(o.r+r)))continue;
    rocks.push({p,normal,r,seed:rand(),volcanic:sstep(.25,.72,v)});
  }
  return rocks;
}
// A split crown, a broad shoulder, and a skirt buried in the slope. Vary the proportions
// and shear per instance in the vertex shader. The first two triangles are the contact patch.
function screeShape(){
  const out=[],rand=rng(406),ring=(r,y,dy,dx)=>Array.from({length:8},(_,i)=>{
    const a=i*Math.PI/4+.21*rand(),w=r*(.79+.36*rand());
    return [dx+Math.cos(a)*w,y+dy*(rand()-.5),Math.sin(a)*w];
  });
  for(const i of [0,1,2,0,2,3])out.push(i===0||i===3?-1:1,0,i<2?-1:1,0,0,0);
  const bottom=ring(.77,-.59,.12,0),belt=ring(1,.21,.27,0),top=ring(.62,.71,.33,.13);
  function face(a,b,c){
    const normal=norm(cross(sub(b,a),sub(c,a)));
    for(const v of [a,b,c])out.push(...v,...normal);
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    for(const [lo,hi] of [[bottom,belt],[belt,top]]){
      face(lo[i],hi[i],lo[j]);face(lo[j],hi[i],hi[j]);
    }
    face(top[i],[.22,.91,-.07],top[j]);
  }
  return new Float32Array(out);
}
// ==== SCREE END
const SCREE_VS=`#version 300 es
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 aBase;
layout(location=3) in vec3 aUp;
layout(location=4) in vec3 aRock;
uniform mat4 uM,uVP;
uniform float uFc;
uniform vec3 uSun;
out vec3 vP,vN;
out float vW;
flat out vec3 vRock;
void main(){
 vec3 base=(uM*vec4(aBase,1.)).xyz;
 float r=aRock.x,seed=aRock.y,angle=seed*62.83;
 float farD=min(114.,53.+r*87.);
 float fade=1.-smoothstep(.66*farD,farD,length(base));
 vec3 up=mat3(uM)*aUp;
 vec3 tangent=normalize(cross(abs(up.y)<.98?vec3(0,1,0):vec3(1,0,0),up));
 vec3 x=cos(angle)*tangent+sin(angle)*cross(tangent,up);
 mat3 frame=mat3(x,up,cross(x,up));
 float height=.58+.83*fract(17.1*seed),width=.54+.48*fract(71.3*seed);
 float tilt=.53*(fract(29.*seed)-.5);
 vec3 scale=vec3(1.,height,width);
 vec3 p=aP*scale;
 vP=aP;vRock=vec3(seed,aRock.z,fade);
 if(gl_VertexID<6){
  vec3 s=transpose(frame)*uSun;
  vec2 shift=-s.xz*.40*height/max(.35,s.y);
  p.xz=aP.xz*vec2(1.43,width*1.58)+shift;
  p.xz+=shift*dot(aP.xz,shift)/max(.12,length(shift));
  p.y=.085;vN=vec3(0.);
 }else{
  p.x+=tilt*p.y;
  vec3 n=aN/scale;n.y-=n.x*tilt;
  vN=frame*normalize(n);
 }
 vec3 pos=base+frame*(p*r*fade);
 if(gl_VertexID<6)pos+=up*.076;
 gl_Position=uVP*vec4(pos,1.);vW=gl_Position.w;
 gl_Position.z=(log2(max(1e-6,1.+vW))*uFc-1.)*vW;
}`;
const SCREE_FS=`#version 300 es
precision highp float;
uniform vec3 uSun,uLight,uSky;
uniform float uFc;
uniform highp sampler3D uRock;
uniform float uLunar;
in vec3 vP,vN;
in float vW;
flat in vec3 vRock;
out vec4 o;
void main(){
 gl_FragDepth=log2(1.+vW)*uFc*.5;
 if(dot(vN,vN)<.1){
  // Bias towards the eye instead of lifting the footprint off the slope at grazing angles.
  gl_FragDepth=log2(1.+max(.01,vW-.22))*uFc*.5;
  o=vec4(.008,.009,.011,.68*vRock.z*(1.-smoothstep(.37,1.,length(vP.xz))));return;
 }
 vec4 grit=texture(uRock,vP*.54+vRock.x*4.)-.5;
 vec3 n=normalize(vN+.24*grit.xyz);
 float light=max(0.,dot(n,uSun)),top=smoothstep(-.14,.74,vP.y+grit.w*.31);
 vec3 stone=mix(vec3(.134,.112,.096),vec3(.084,.068,.063),vRock.y);
 if(uLunar>.5)stone=mix(vec3(.124,.12,.116),vec3(.074,.075,.081),vRock.y);
 stone*=clamp(.65+.76*vRock.x+.83*grit.w,.27,1.64);
 o=vec4(stone*(uLight*light+uSky*(.48+.37*top)+vec3(.011,.016,.026))*(.45+.61*top),1.);
}`;
let SCREE_FX=true,screeGL=null;
function drawScree(camW,VP){
  const lunar=len(camW)>TELLUS.R+TERR_TOP+200,body=lunar?SELENE:TELLUS;
  const rel=lunar?sub(camW,bodyPos(SELENE,simT)):camW,alt=len(rel)-body.R;
  if(lunar){
    if(!SELD_RT.on||SELENE.ground!==SELENE_GROUND||Math.abs(alt)>SELENE_GROUND.top+200)return;
  }else if(alt<250)return;
  const eye=toPF(body,rel,simT),up=norm(eye);
  if(Math.abs(alt-(lunar?seleneH(up):hgtGen(toGen(up))))>195)return;
  if(!lunar&&(SITES.some(t=>dot(up,t.u)>1-.5*(5000/TELLUS.R)**2)
    ||CITIES.some(t=>dot(up,t.u)>1-.5*((t.rad+500)/TELLUS.R)**2)))return;
  if(!screeGL){
    const P=mkProg(SCREE_VS,SCREE_FS),shape=screeShape();
    const vao=gl.createVertexArray(),buf=gl.createBuffer(),instances=gl.createBuffer();
    gl.bindVertexArray(vao);
    const attr=(i,stride,offset)=>{
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride*4,offset*4);
      if(i>1)gl.vertexAttribDivisor(i,1);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,shape,gl.STATIC_DRAW);
    attr(0,6,0);attr(1,6,3);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);attr(2,9,0);attr(3,9,3);attr(4,9,6);
    screeGL={P,vao,instances,n:shape.length/6-6,cache:new Map()};
  }
  const G=screeGL;
  if(G.body!==body){G.body=body;G.eye=null;G.cache.clear()}
  if(!G.eye||len(sub(eye,G.eye))>15){
    const field=lunar?selStoneField(eye,G.cache):screeField(eye,G.cache);
    G.eye=eye;G.cache=field.cache;G.count=field.data.length/9;
    gl.bindBuffer(gl.ARRAY_BUFFER,G.instances);gl.bufferData(gl.ARRAY_BUFFER,field.data,gl.DYNAMIC_DRAW);
  }
  if(!G.count)return;
  const th=bodyTheta(body,simT),c=Math.cos(th),s=Math.sin(th);
  const M=mat4([c,0,-s],[0,1,0],[s,0,c],rotY(sub(G.eye,eye),th));
  const E=lightEnv(camW),u=G.P.u,day=lunar ? .63*sstep(-.02,.04,dot(E.up,SUN))*selPartLit(camW):sstep(-.04,.09,dot(E.up,SUN));
  gl.useProgram(G.P.p);gl.bindVertexArray(G.vao);gl.uniform1f(u.uLunar,lunar?1:0);
  gl.uniformMatrix4fv(u.uM,false,M);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
  gl.uniform3fv(u.uSun,SUN);gl.uniform3fv(u.uLight,mul(E.sun,day));gl.uniform3fv(u.uSky,E.sky);
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_3D,ROCK_TEX);gl.uniform1i(u.uRock,7);gl.activeTexture(gl.TEXTURE0);
  if(day>0){
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,G.count);
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  gl.drawArraysInstanced(gl.TRIANGLES,6,G.n,G.count);gl.useProgram(PMESH.p);
}

// (Q509) The two wooded ranges are level to PAD_FLAT. Keep trees within that shelf, off Coastal's
// beach, the service roads and the gate buildings. One seeded stand per site, fixed as the camera moves.
// ==== GROVE PLAN BEGIN
function grovePlan(rd,wet,seed){
  const jungle=rd.k===3,step=jungle?7:9,R=rng(seed),trees=[];
  for(let i=-50;i<50;i++)for(let j=-50;j<50;j++){
    const x=(i+.12+.76*R())*step,z=(j+.12+.76*R())*step,r=Math.hypot(x,z);
    if(r>345||Math.abs(r-rd.rf)<8)continue;
    if(jungle){
      if(Math.hypot(x,.9*z)<78||Math.abs(x)<34&&z<0&&z>-177||wet&&z>325)continue;
    }else if(r<100||Math.abs(x)<36&&z<0&&z>-200)continue;
    // Clear the gatehouse, office and parking bay on the inside of the fence.
    const g=rd.gate;
    if(g&&Math.hypot(x-g.x,z-g.z)<66)continue;
    if(rd.pts.some(([bx,bz],k)=>{
      if(!k)return false;
      const [ax,az]=rd.pts[k-1],dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-ax-t*dx,z-az-t*dz)<13;
    }))continue;
    const patch=.65*vn(x/46,z/46,2)+.35*vn(x/16,z/16,5);
    if(patch+.18*R()<(jungle?.36:.66)+.48*sstep(250,345,r))continue;
    const h=(jungle?10:7)*(.45+1.04*R()+.52*patch),w=2.3+2.6*R();
    trees.push([x,z,h,w,R()*6.283,R()]);
  }
  return trees;
}
// ==== GROVE PLAN END
// A tapered trunk and overlapping, uneven lobes. Each instance rotates the whole tree and varies
// its height, spread and colour. The first six vertices are the footprint for a soft cast shadow.
function groveShape(){
  const a=[],R=rng(509);
  for(const [x,z]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])a.push(x,0,z,0,1,0,-1);
  function ring(n,x,y,z,r,ny,phase){
    return Array.from({length:n},(_,i)=>{
      const t=i*2*Math.PI/n+phase,c=Math.cos(t),s=Math.sin(t),w=r*(.85+.3*R());
      return [x+c*w,y,z+s*w,c,ny,s];
    });
  }
  function band(b,t,v){
    for(let i=0;i<b.length;i++){
      const j=(i+1)%b.length;
      for(const p of [b[i],t[i],b[j],b[j],t[i],t[j]])a.push(...p,v);
    }
  }
  band(ring(5,0,-.05,0,.079,0,0),ring(5,0,.64,0,.034,0,0),0);
  function crown(x,y,z,w,h,n,v){
    const b=ring(n,x,y-h*.47,z,w,-.4,0),t=ring(n,x,y+h*.58,z,w*.79,.6,.47);
    band(b,t,v);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      for(const p of [b[i],b[j],[x,y-h,z,0,-1,0],t[j],t[i],[x,y+h,z,0,1,0]])a.push(...p,v);
    }
  }
  crown(.12,.73,0,.84,.27,7,1);
  for(let i=0;i<3;i++)crown(.61*Math.cos(i*2.1),.48+.116*i,.61*Math.sin(i*2.1),.58,.22,5,.68+.12*i);
  return new Float32Array(a);
}
const GROVE_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aK;
layout(location=3) in vec4 aTree;layout(location=4) in vec3 aVar;uniform float uStreet;
uniform mat4 uM,uVP;uniform vec3 uSun;uniform float uFc;
out vec3 vN,vP;out float vW,vShade;flat out float vTint;
void main(){
 vec3 base=vec3(aTree.x,aVar.z,aTree.y),p;float h=aTree.z,w=aTree.w;
 float fade=1.-smoothstep(410.+uStreet*180.,740.+uStreet*160.,length((uM*vec4(base,1.)).xyz));
 vTint=aVar.y;vShade=aK;vP=aP;
 if(aK<0.){
  vec3 s=transpose(mat3(uM))*uSun;
  vec2 q=base.xz+aP.xz*w*1.35-s.xz*h*.58/max(.32,s.y);
  p=vec3(q.x,.14-dot(q,q)/${(2*TELLUS.R).toFixed(1)},q.y);vN=vec3(0.,fade,0.);
 }else{
  float c=cos(aVar.x),s=sin(aVar.x);mat2 rot=mat2(c,s,-s,c);
  // Offset each lobe and change the crown profile, preserving the shared vertices of adjacent faces.
  vec3 l=aP;
  if(aK>0.){
   float shape=fract(aVar.y*31.7);
   l.y+=.15*(fract(shape*7.1+aK*4.3)-.5)+.14*(shape-.5)*aP.x;
   l.xz*=1.+.24*(shape-.5)+.12*sin(aP.y*14.+aVar.x);
  }
  p=l*vec3(w,h,w)*fade;p.xz=rot*p.xz;p+=base;
  vN=aN;vN.xz=rot*aN.xz;vN=mat3(uM)*vN;
 }
 gl_Position=uVP*uM*vec4(p,1.);vW=gl_Position.w;
 gl_Position.z=(log2(max(1e-6,1.+vW))*uFc-1.)*vW;
}`;
const GROVE_FS=`#version 300 es
precision highp float;
in vec3 vN,vP;in float vW,vShade;flat in float vTint;
uniform vec3 uSun,uLight,uSky;uniform float uFc;out vec4 o;
void main(){
 gl_FragDepth=log2(1.+vW)*uFc*.5;
 if(vShade<0.){o=vec4(.003,.008,.012,.57*vN.y*(1.-smoothstep(.38,1.,length(vP.xz))));return;}
 vec3 n=normalize(vN);float top=smoothstep(.27,1.,vP.y);
 vec3 leaf=mix(vec3(.019,.052,.021),vec3(.065,.102,.032),vTint)*vShade;
 // Local leaf clusters blend out at a distance.
 vec3 q=vP*vec3(10.,24.,10.)+vTint*30.;
 leaf*=1.+.16*(1.-smoothstep(95.,310.,vW))*sin(q.x+sin(q.z*2.))*sin(q.y+cos(q.x*1.3));
 vec3 albedo=vShade==0.?vec3(.073,.045,.026):leaf*(.53+.72*top);
 float light=clamp(.22+.78*dot(n,uSun),0.,1.);
 o=vec4(albedo*(uLight*light+uSky*(.48+.6*top)+vec3(.012,.018,.028)),1.);
}`;
let GROVE_FX=true,groveGL=null;
function groveBuffers(street){
    const P=mkProg(GROVE_VS,GROVE_FS),shape=groveShape();
    const vao=gl.createVertexArray(),buf=gl.createBuffer(),instances=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,shape,gl.STATIC_DRAW);
    const attr=(i,n,stride,offset)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset*4)};
    attr(0,3,7,0);attr(1,3,7,3);attr(2,1,7,6);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);attr(3,4,street?7:6,0);attr(4,street?3:2,street?7:6,4);
    gl.vertexAttribDivisor(3,1);gl.vertexAttribDivisor(4,1);
    return {P,vao,instances,n:shape.length/7-6};
}
// ==== STREET TREES BEGIN
// Rows are tied to blocks, independent of the camera. Only sample the
// terrain near the viewer. The margin covers the rounded camera's
// diagonal and half a row beyond the 900 m fade distance.
function streetTrees(rows,cx,cz,gh,radius,lots){
  // Bin only nearby ground floors. The packed instance buffer already
  // contains the scaled footprint, rotation and vertical offset.
  const bins=new Map(),trees=[];
  for(let i=0;i<lots.length;i+=12){
    const x=lots[i],z=lots[i+2];
    if(lots[i+7]>=16||Math.abs(x-cx)>1450||Math.abs(z-cz)>1450)continue;
    const w=lots[i+4]/2,d=lots[i+6]/2,r=w+d+9;
    for(let u=Math.floor((x-r)/80);u<=Math.floor((x+r)/80);u++)
      for(let v=Math.floor((z-r)/80);v<=Math.floor((z+r)/80);v++){
        const key=u*4096+v;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(i);
      }
  }
  for(let i=0;i<rows.length;i+=4){
    const x=rows[i],z=rows[i+1],dx=rows[i+2],dz=rows[i+3];
    if((x-cx)**2+(z-cz)**2>1150**2)continue;
    const R=rng(Math.round(x*13)^Math.imul(1777,Math.round(z*17)));
    const size=6+R()*5,space=13+9*R();
    for(let step=-2;step<=2;step++){
      if(R()<.2)continue;
      const t=step*space+R()*3-1.5,X=x+t*dx,Z=z+t*dz,h=size*(.7+.4*R()),w=h*(.26+.15*R()),rot=R()*6.283,tint=R();
      const y=gh(X,Z);if(y==null)continue;
      const k=1+y/radius;
      const px=X*k,pz=Z*k,cell=bins.get(Math.floor(px/80)*4096+Math.floor(pz/80));
      let width=w;
      if(cell)for(const j of cell){
        const dx=px-lots[j],dz=pz-lots[j+2],c=Math.cos(lots[j+3]),s=Math.sin(lots[j+3]);
        const gap=Math.max(Math.abs(c*dx+s*dz)-lots[j+4]/2,Math.abs(c*dz-s*dx)-lots[j+6]/2);
        width=Math.min(width,.62*gap);
      }
      if(width>1.)trees.push(px,pz,Math.min(h,5*width),width,rot,tint,y-.32);
    }
  }
  return new Float32Array(trees);
}
// ==== STREET TREES END
let streetGL=null;
function drawStreetTrees(I,M,VP,E){
  // Camera coordinates in the same tangent frame as the city plan.
  const x=-(M[0]*M[12]+M[1]*M[13]+M[2]*M[14]),z=-(M[8]*M[12]+M[9]*M[13]+M[10]*M[14]);
  const cx=Math.round(x/220)*220,cz=Math.round(z/220)*220;
  const G=streetGL||(streetGL=groveBuffers(true));
  if(G.rows!==I.rows||cx!==G.cx||cz!==G.cz){
    const data=streetTrees(I.rows,cx,cz,I.gh,TELLUS.R,I.lots);
    gl.bindBuffer(gl.ARRAY_BUFFER,G.instances);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    G.cx=cx;G.cz=cz;G.rows=I.rows;G.count=data.length/7;
  }
  if(!G.count)return;
  const u=G.P.u;
  gl.useProgram(G.P.p);gl.bindVertexArray(G.vao);
  gl.uniformMatrix4fv(u.uM,false,M);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
  gl.uniform3fv(u.uSun,SUN);gl.uniform3fv(u.uLight,mul(E.sun,sstep(-.04,.09,dot(E.up,SUN))));gl.uniform3fv(u.uSky,E.sky);
  gl.uniform1f(u.uStreet,1);
  gl.drawArraysInstanced(gl.TRIANGLES,6,G.n,G.count);
  gl.useProgram(PCITY.p);
}
function drawGrove(t,M,VP,site){
  const rd=siteRoad(t),G=groveGL||(groveGL=groveBuffers(false));
  if(G.rd!==rd){
    const trees=grovePlan(rd,siteWet(t),509+SITES.indexOf(t));
    gl.bindBuffer(gl.ARRAY_BUFFER,G.instances);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(trees.flat()),gl.STATIC_DRAW);
    G.rd=rd;G.count=trees.length;
  }
  const E=lightEnv(site),u=G.P.u,day=sstep(-.04,.09,dot(E.up,SUN));
  gl.useProgram(G.P.p);gl.bindVertexArray(G.vao);
  gl.uniformMatrix4fv(u.uM,false,M);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1f(u.uFc,FC);
  gl.uniform3fv(u.uSun,SUN);gl.uniform3fv(u.uLight,mul(E.sun,day));gl.uniform3fv(u.uSky,E.sky);
  if(day>0){
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,G.count);
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  gl.drawArraysInstanced(gl.TRIANGLES,6,G.n,G.count);gl.useProgram(PMESH.p);
}
const PAD_GX=10.5,PAD_LIGHTS=[0,1,2,3].map(i=>{const t=.9+i*Math.PI/2;return[34*Math.cos(t),34*Math.sin(t)]});
// what glows at night: the lamp faces, and the pools of light they throw on the ground around the pad (the ground is the
// sky shader's, so the pools are additive discs just above it, drawn in the glow pass)
const PAD_GLOW=(()=>{const a=[],L=[1,.9,.72];for(const[x,z]of PAD_LIGHTS){const d=Math.hypot(x,z),ux=-x/d,uz=-z/d;
    box(a,[x+ux*.32,16.4,z+uz*.32],.7,.32,.7,L);lathe(a,[[0,.08,[.3,.27,.2]],[9,.08,[.17,.15,.11]],[20,.08,[0,0,0]]],[x*.42,0,z*.42],32,[false,false])}
  return makeMesh(a)})();
// The moving parts of the pad, each built in its own frame so animating it is just a matrix: three swing arms hinged at
// the tower's west face (pointing west at angle 0, folded north along the face at 90°), four hold-down arms pivoting on
// their table posts, and the mobile service gantry rolling along its rails. rig (padRig) says where the rocket is.
function buildRig(TH,rig,sch=0){if(sch===1)return steppeRig(TH,rig);if(sch>=2)return schoolRig(TH,rig,sch);const OR=[.78,.3,.12],RD=[.096,.412,.438],STL=[.45,.46,.48,1];
  const arms=swingArms(TH,rig,OR),{crew,crewFig}=crewArm(rig,arms,sch,OR),{holds,posts}=holdDowns(rig,OR);
  // the gantry, centred on z = 0 here: four lattice columns on rail trucks, work decks across its back half (the open
  // front closes around the rocket in service position), girders, a roof, a bridge crane
  const g=[],GH=TH+6,GX=PAD_GX,z0=-6,z1=6;
  for(const x of[-GX,GX])for(const z of[z0,z1]){lattice(g,x,z,2.2,GH,RD);box(g,[x,.45,z],1.4,.3,1.8,STL)}
  for(let y=6;y<GH-2;y+=6)box(g,[0,y,z0+3.5],GX+1.1,.15,3.5,[.5,.5,.48]);
  // girders: across the back, and along each side; none across the open front, which rolls past the rocket (PLAYTEST #2)
  for(const y of[GH*.33,GH*.66]){box(g,[0,y,z0],GX,.25,.25,RD);for(const x of[-GX,GX])box(g,[x,y,(z0+z1)/2],.25,.25,(z1-z0)/2,RD)}
  box(g,[0,GH+.25,0],GX+1.2,.25,7,RD);box(g,[0,GH+1.5,0],1,1,5,STL);box(g,[0,GH+2.6,3],.4,.15,4,RD);
  // service position: the decks (front edge at z = 1 here) stop 0.5 m short of the stack's widest reach, boosters included
  if(typeof CAPE_ART!=='undefined')CAPE_ART.gantry(g,GH,GX);
  const gantry=makeMesh(g),zS=Math.min(-3.3,-((rig?rig.zr:R0)+1.5));
  return{arms,holds,posts,gantry,zS,crew,crewFig,free(){for(const x of arms)x.mesh.free();for(const x of holds)x.mesh.free();posts.free();gantry.free();if(crew)crew.mesh.free();if(crewFig)for(const x of crewFig)x.mesh.free()}}}
// Cape's swing arms (three, at 30, 55 and 80 % of the tower) in colour col; also Mountain's umbilical tower's (Q231)
function swingArms(TH,rig,col){const STL=[.45,.46,.48,1],DK=[.1,.1,.1,2],x0=7-1.5;
  return[.3,.55,.8].map((f,i)=>{const h=Math.round(TH*f),xr=rig&&rig.xs[i],L=xr!=null?x0-(xr+.12):4.8,a=[];
    box(a,[-L/2,0,0],L/2,.35,.45,col);box(a,[-L-.05,-.1,0],.05,.45,.35,STL);tube(a,[-.6,-.35,.3],[-L-.3,-.55,.3],.07,DK,6);return{mesh:makeMesh(a),h,reach:xr!=null}})}
// the crew access arm (Q195): a walkway with railings to the capsule's hatch, hinged on the tower's west face (x = 5.5)
// like the swing arms (west at angle 0); a swing arm within 1.6 m of it stands down. The crew stand on it in the Assembly
// (app/crew-look.js), in the pad's school's suits. Cape's tower, and every school's with a tower at x = 7 (Q231)
function crewArm(rig,arms,sch,col){if(!(rig&&rig.crew&&rig.crew.x!=null))return{crew:null,crewFig:null};const x0=7-1.5,h=rig.crew.h,L=Math.max(1.5,x0-(rig.crew.x+.15)),a=[],GR=[.4,.41,.42,1];
  box(a,[-L/2,-.06,0],L/2,.06,.8,GR);box(a,[-L/2,-.3,0],L/2,.18,.12,col);
  for(const z of[-.8,.8]){tube(a,[0,1.05,z],[-L,1.05,z],.025,col,4);tube(a,[0,.55,z],[-L,.55,z],.02,col,4);for(let x=0;x>=-L-.01;x-=Math.min(1.2,L/2))tube(a,[x,0,z],[x,1.05,z],.025,col,4)}
  for(const A of arms)if(Math.abs(A.h-h)<1.6)A.skip=true;return{crew:{mesh:makeMesh(a),h,L},crewFig:typeof crewMeshes==='function'?crewMeshes(rig.crew.n,sch):null}}
// hold-downs: from the posts up to clamps on the rocket's base, above its engines (in the editor the ship hangs higher,
// as in an assembly hall, and they become the launch stool it stands on)
// Where they stand comes from padRig (rig.hold): turned off the diagonals if boosters sit there, each clamping the outermost
// part on its line, its post 1.2 m beyond. With no rocket the posts stand on the diagonals at 3.4 m.
function holdDowns(rig,col){const STL=[.45,.46,.48,1],HD=rig?rig.hold:{t:[0,1,2,3].map(i=>Math.PI/4+i*Math.PI/2),rp:[3.4,3.4,3.4,3.4]},pa=[];
  HD.t.forEach((t,i)=>box(pa,[HD.rp[i]*Math.cos(t),.25,HD.rp[i]*Math.sin(t)],.3,.25,.3,STL));const posts=makeMesh(pa);
  const holds=rig?[0,1,2,3].map(i=>{const t=HD.t[i],c=Math.cos(t),sn=Math.sin(t),y=rig.base+rig.hE*.85,r=HD.r[i],P=[HD.rp[i]*c,.45,HD.rp[i]*sn],a=[];
    const E=[r*c-P[0],y-P[1],r*sn-P[2]];tube(a,[0,0,0],E,.14,STL,8);box(a,add(E,[.1*c,0,.1*sn]),.18,.22,.18,col);return{mesh:makeMesh(a),P,k:[-sn,0,c]}}):[];
  return{holds,posts}}
// Steppe's moving parts (Q159), each in its own frame like Cape's: the table ring (fixed), four support arms pivoting on
// it and leaning in to clamp the rocket a third of the way up (holds; the same angles as Cape's hold-downs, so they miss
// the boosters), two cable masts north of the ring (arms), one service half (gantry, drawn twice: east, and turned 180°
// west), and the transporter-erector: its rail car and its boom, hinged at the car's south end, with cradle arms that
// reach to the rocket. rig.st and rig.prof come from padRig.
function steppeRig(TH,rig){const STL=[.42,.44,.45,1],SG=[.6,.63,.64,1],ER=[.32,.4,.31,1],DK=[.1,.1,.1,2],OR=[.78,.3,.12];
  const ext=rig?rig.ext:R0,base=rig?rig.base:0,L=rig?rig.L:20,st=rig?rig.st:{hc:6,t:[0,1,2,3].map(i=>Math.PI/4+i*Math.PI/2),r:[R0,R0,R0,R0]};
  const rp=st.r.map(r=>Math.max(r+Math.max(1.6,.15*st.hc),ext+1)),ri=ext+.5,ro=Math.max(...rp)+.8;
  // the ring, and two girders carrying it to the pit's walls
  const pa=[];lathe(pa,[[ri,0,STL],[ro,0,STL],[ro,.5,STL],[ri,.5,STL],[ri,0,STL]],[0,0,0],48,[false,false]);
  if(ro<PIT_W)for(const s of[-1,1])box(pa,[s*(ro+PIT_W)/2,.3,0],(PIT_W-ro)/2+.3,.3,.6,STL);const posts=makeMesh(pa);
  const holds=st.t.map((t,i)=>{const c=Math.cos(t),sn=Math.sin(t),P=[rp[i]*c,.5,rp[i]*sn],E=[(st.r[i]+.15)*c-P[0],st.hc-.5,(st.r[i]+.15)*sn-P[2]],k=[-sn,0,c],a=[];
    const n=Math.max(2,Math.round(len(E)/1.4));for(const o of[-.3,.3])tube(a,mul(k,o),add(E,mul(k,o*.5)),.09,STL,6);
    for(let j=0;j<n;j++){const A=mul(E,j/n),B=mul(E,(j+1)/n),f=j%2?.3:-.3;tube(a,add(A,mul(k,f*(1-.5*j/n))),add(B,mul(k,-f*(1-.5*(j+1)/n))),.05,STL,4)}
    box(a,add(E,[.12*c,0,.12*sn]),.2,.35,.2,OR);box(a,[.7*c,-.05,.7*sn],.45,.4,.45,DK);   // the clamp shoe; the counterweight behind the pivot
    return{mesh:makeMesh(a),P,k}});
  // the cable masts: lattices north of the ring, an arm from the top to the rocket's side; they fall back north
  const hm=base+L*.55,zm=Math.max(ro+1.2,PIT_W+.4),arms=[-1,1].map(sx=>{const P=[sx*3.2,0,-zm],a=[];lattice(a,0,0,1.1,hm,STL);
    const rT=rig?Math.max(rig.rAt(hm-.6),rig.rAt(hm-.4),rig.rAt(hm-.2)):R0,d=norm([P[0],0,P[2]]),Q=mul(d,rT+.25);tube(a,[0,hm-.4,0],[Q[0]-P[0],hm-.4,Q[2]-P[2]],.12,STL,6);return{mesh:makeMesh(a),P}});
  // a service half: lattice columns at its outer (hinge) side on the pit's edge, open grating decks every 5 m reaching in
  // to the rocket (solid decks folded down read as walls), a roof
  const xh=Math.max(ext+3.5,PIT_W+1.2),D=xh-(ext+.5),g=[];for(const z of[-3,3])lattice(g,-1,z,2,TH,SG);
  for(let y=5;y<TH-1;y+=5){for(const z of[-3.6,3.6])tube(g,[0,y,z],[-D,y,z],.07,SG,4);for(let x=-.6;x>=-D;x-=1.2)tube(g,[x,y,-3.6],[x,y,3.6],.05,SG,4);tube(g,[-D,y,-3.6],[-D,y,3.6],.07,SG,4)}
  box(g,[-1,TH+.2,0],1.6,.2,4,SG);
  // the erector: a car on the rails north of the ring, and the boom (raised in the editor: the rocket just stood up)
  const zb=Math.max(ro+1,PIT_W+1),Lb=L+base+1,c=[],b=[];box(c,[0,.7,-(zb+Lb/2)],1.9,.5,Lb/2,ER);box(c,[0,1.3,-(zb+1)],1.6,.3,1,ER);
  for(const x of[-1,1])tube(b,[x,0,0],[x,Lb,0],.14,ER,6);for(let y=0;y<Lb;y+=2.5)tube(b,[-1,y,0],[1,y+1.25,0],.06,ER,4);
  for(let y=4;y<Lb-1;y+=7){const r=rig?Math.max(rig.rAt(y+1.2),rig.rAt(y+1.4),rig.rAt(y+1.6)):R0;if(r<=0)continue;const rch=zb-r-.25;tube(b,[0,y,0],[0,y,rch],.12,ER,6);box(b,[0,y,rch],1,.2,.1,ER)}
  const car=makeMesh(c),boom=makeMesh(b),gantry=makeMesh(g);
  return{sch:1,arms,holds,posts,gantry,car,boom,xh,bP:[0,1.4,-zb],zS:0,free(){for(const x of arms)x.mesh.free();for(const x of holds)x.mesh.free();posts.free();gantry.free();car.free();boom.free()}}}
// The other four schools' moving parts (Q231), in the same frames: fixed (built with the rocket, still: the Coastal
// table, Mountain's rail launcher or umbilical tower, a crew tower), movers (each tips about its axis k at its pivot P by
// angle a, from t0 s after lift-off over d s), doors (Mountain's shelter halves, turned a about the vertical at P as they
// open, from a flight's start). Cape's hold-downs where the rocket stands on a table, and Cape's crew arm wherever a
// tower stands at x = 7 (Arsenal's, Mountain's umbilical tower; Coastal and Isle put up a slim crew tower there for a
// crewed rocket).
//  Arsenal: one umbilical mast north of the rocket, its arm on the upper stage; it falls back north at lift-off.
//  Coastal: the mobile launch table round the engines, on bogies over the rails; two short umbilical masts on its west
//    side, their arms swinging clear at lift-off.
//  Mountain: a small uncrewed single stack (≤ 24 m, no side boosters) hangs under the rail launcher: a turntable ring, the boom raised to
//    vertical beside it with hangers, two struts (look only: the rocket flies vertically until QUEUE Q230 tilts it).
//    Anything else stands in the shelter: two halves, closed round it when a flight starts, swinging open like doors
//    (hinged at the east ends of their outer walls; the east side is open to the umbilical tower, whose swing arms are Cape's).
//  Isle: a strongback north of the rocket on its trailer, clamped on, tilting back 4° at lift-off.
function schoolRig(TH,rig,sch){const STL=[.45,.46,.48,1],DK=[.1,.1,.1,2],ext=rig?rig.ext:R0,base=rig?rig.base:0,L=rig?rig.L:20,rAt=rig?rig.rAt:()=>R0,crewed=!!(rig&&rig.crew);
  const fx=[],movers=[],doors=[],rp=rig?Math.max(...rig.hold.rp):3.4,OL=[.31,.34,.21,2],WH=[.86,.87,.86,1],SF=[.95,.62,.2,2];
  const rail=sch===4&&rig&&!crewed&&!rig.side&&L<=24;let arms=[],tower=sch===2;
  const mover=(a,P,k,ang,t0,d)=>movers.push({mesh:makeMesh(a),P,k,a:ang,t0,d});
  if(sch===2){const zm=-Math.max(ext+2.2,rp+.6),hm=base+clamp(L*.7,4,TH-2),a=[];lattice(a,0,0,.7,hm,OL);
    const r=Math.max(rAt(hm-.5),rAt(hm-.7),rAt(hm-.3));tube(a,[0,hm-.5,0],[0,hm-.5,-zm-r-.15],.12,OL,6);box(a,[0,hm-.5,-zm-r-.2],.3,.25,.06,STL);
    mover(a,[0,0,zm],[1,0,0],-.42,0,1.3)}
  if(sch===3){const hh=ext+.4,ox=Math.max(hh+3.5,rp+1.2),oz=Math.max(hh+2.5,rp+.8),GY=[.55,.56,.57,1];   // the table: a deck round a hole for the engines
    box(fx,[0,.35,-(oz+hh)/2],ox,.35,(oz-hh)/2,GY);box(fx,[0,.35,(oz+hh)/2],ox,.35,(oz-hh)/2,GY);for(const s of[-1,1])box(fx,[s*(ox+hh)/2,.35,0],(ox-hh)/2,.35,hh,GY);
    for(const x of[-3,3])for(const z of[-oz+.8,oz-.8])box(fx,[x,.2,z],.5,.2,.7,DK);
    const mx=-(ox-.9);[[-1.7,.42],[1.7,.68]].forEach(([mz,f])=>{const h=Math.min(base+clamp(L*f,3,40),TH),d=norm([-mx,0,-mz]),r=Math.max(rAt(h-.3),rAt(h),rAt(h+.3)),D=Math.hypot(mx,mz)-r-.2,a=[];
      lattice(fx,mx,mz,1,h+.6,WH);tube(a,[0,0,0],mul(d,D),.16,WH,6);box(a,mul(d,D-.1),.12,.25,.12,STL);mover(a,[mx,h,mz],[0,1,0],mz<0?1.3:-1.3,0,1.4)})}
  if(sch===4&&rail){const ri=ext+.3,ro=Math.max(3,ext+2),xb=-(ext+.6),hb=base+L*.9,LG=[.7,.72,.72,1];
    lathe(fx,[[ri,0,STL],[ro,0,STL],[ro,.6,STL],[ri,.6,STL],[ri,0,STL]],[0,0,0],40,[false,false]);
    lattice(fx,xb,0,.7,hb,LG);tube(fx,[xb+.38,.6,0],[xb+.38,hb,0],.07,SF,6);
    for(const f of[.2,.5,.8]){const h=base+L*f,r=Math.max(rAt(h-.2),rAt(h),rAt(h+.2));if(r>0)box(fx,[(xb+.35-r)/2,h,0],Math.max(.05,(-r-(xb+.35))/2),.1,.1,LG)}
    for(const s of[-1,1])tube(fx,[-(ro-.2),.6,1.4*s],[xb,hb*.5,.3*s],.14,LG,6)}
  if(sch===4&&!rail){tower=true;arms=swingArms(TH,rig,WH);
    const hs=Math.max(3.3,ext+1.2),he=Math.min(hs,5.2),Hh=base+L+1.5,WL=[.9,.9,.87,2];
    for(const s of[-1,1]){const P=[he,0,s*hs],W=he+hs,a=[];   // a half: its outer wall and half the west wall, built from its hinge at the outer wall's east end (so it swings outward)
      box(a,[-W/2,Hh/2,0],W/2,Hh/2,.15,WL);box(a,[-W,Hh/2,-s*hs/2],.15,Hh/2,hs/2,WL);box(a,[-W/2,Hh-.6,0],W/2+.02,.25,.17,SF);
      doors.push({mesh:makeMesh(a),P,a:s*1.75})}}
  if(sch===5){const zs=-(ext+.9),hs=base+L*.92,GD=[.24,.25,.26,1],a=[];lattice(a,0,0,.8,hs,GD);
    for(const f of[.3,.6,.85]){const h=base+L*f,r=Math.max(rAt(h-.2),rAt(h),rAt(h+.2));if(r>0){const D=-zs-r-.05;box(a,[0,h,D/2],.3,.12,Math.max(.05,D/2),GD);box(a,[0,h,D],.7,.2,.06,DK)}}
    mover(a,[0,0,zs],[1,0,0],-.07,0,1.5);
    box(fx,[0,.8,zs-7.5],1.3,.25,7,[.12,.12,.13,1]);for(const z of[-12,-10.6,-3])for(const s of[-1,1])tube(fx,[s*1.05,.45,zs+z],[s*1.45,.45,zs+z],.45,DK,10,true)}
  if((sch===3||sch===5)&&crewed){tower=true;lattice(fx,7,0,3,rig.crew.h+3,sch===3?WH:[.24,.25,.26,1])}
  if(sch===4&&!rail){lattice(fx,7,0,3,TH,WH);box(fx,[7,TH+.15,0],2,.15,2,STL)}
  const{crew,crewFig}=tower?crewArm(rig,arms,sch,sch===2?OL:sch===4?SF:WH):{crew:null,crewFig:null},{holds,posts}=rail?{holds:[],posts:null}:holdDowns(rig,sch===2?OL:sch===4?SF:[.78,.3,.12]);
  const fixed=fx.length?makeMesh(fx):null;
  return{sch,rail,arms,holds,posts,fixed,movers,doors,crew,crewFig,zS:0,free(){for(const x of[...arms,...holds,...movers,...doors])x.mesh.free();if(posts)posts.free();if(fixed)fixed.free();if(crew)crew.mesh.free();if(crewFig)for(const x of crewFig)x.mesh.free()}}}
// The tower is sized to the rocket standing on the pad (or being built): about 3 m above its top, in whole lattice bays,
// 12.5–60 m. While a rocket stands there (or is being built) the pad holds it: swing arms reach from the tower to the
// widest thing at each arm's height (boosters included), and hold-downs clamp its base. Ship x is pad x (east) here.
let PAD=buildPad(32),RIG=buildRig(32,null),padTH=32,padSch=0,padPw=null,padKey='',padShip=null,padMode=null,padT0=-1e9,padNight=0;
function padRig(TH){
  // The builder can leave a gap below a pinned design. Rollout sets it down again.
  // Match the displayed foot to the site, rounding away planet-scale floating point noise.
  const base=mode==='editor'&&S.pf&&S.site?Math.max(0,Math.round((len(S.pf)-TELLUS.R-S.site.h+S.yBot)*1000)/1000):0;
  const ps=S.parts.filter(p=>p.on);if(!ps.length)return null;
  const bot=ps.filter(p=>p.y0<.01),core=bot.find(p=>Math.abs(p.pos[0])<.05&&Math.abs(p.pos[2])<.05)||bot[0];
  const xAt=h=>{let x=null;for(const p of ps){const y0=p.y0+base;if(h>=y0&&h<=y0+p.h){const e=p.pos[0]+p.d.r;if(x==null||e>x)x=e}}return x};
  const hold=holdPlan(ps,core,base),rB=core?core.d.r:R0;
  // Steppe (Q159): the widest reach, the stack's length, the radius at a height, and where the support arms clamp (radial
  // decouplers are small brackets, not the stack's width: left out)
  const pb=ps.filter(p=>p.d.kind!=='rdec'),rAt=h=>{let m=0;for(const p of pb){const y0=p.y0+base;if(h>=y0&&h<=y0+p.h)m=Math.max(m,Math.hypot(p.pos[0],p.pos[2])+p.d.r)}return m},
    ray=(t,h)=>{const c=Math.cos(t),s=Math.sin(t);let r=0;for(const p of pb){const y0=p.y0+base;if(h<y0||h>y0+p.h)continue;const x=p.pos[0],z=p.pos[2],b=x*c+z*s,D=b*b-(x*x+z*z-p.d.r*p.d.r);if(D>=0)r=Math.max(r,b+Math.sqrt(D))}return r||rB},
    L=Math.max(...pb.map(p=>p.y0+p.h)),hc=base+clamp(L*.3,2.5,18);
  return{base,hE:core?core.h:1,rB,xs:[.3,.55,.8].map(f=>xAt(Math.round(TH*f))),zr:Math.max(...ps.map(p=>Math.abs(p.pos[2])+p.d.r)),hold,
    crew:(c=>c?{n:c.d.crew,h:base+c.y0+c.h*.3,x:xAt(base+c.y0+c.h*.3)}:null)(ps.find(p=>p.d.crew)),   // the hatch (Q195)
    ext:Math.max(...pb.map(p=>Math.hypot(p.pos[0],p.pos[2])+p.d.r)),side:pb.some(p=>Math.hypot(p.pos[0],p.pos[2])>.05),L,rAt,st:{hc,t:hold.t,r:hold.t.map(t=>ray(t,hc))},prof:Array.from({length:Math.ceil(L/2.5)+1},(_,i)=>rAt(base+i*2.5))}}
// the hold-downs: four arms 90° apart, on the diagonals unless something stands there (boosters at 45°, three at 120°…);
// then the set turns to the angle with the most room between the parts down at clamp height. Each arm clamps the
// outermost part on its line (the core, or a booster if one is in the way) and its post stands 1.2 m beyond, ≥ 3.4 m.
function holdPlan(ps,core,base){const yc=base+(core?core.h:1)*.85,low=ps.filter(p=>p.y0+base<=yc+.3),dir=t=>[Math.cos(t),Math.sin(t)];
  const room=t=>{const[c,s]=dir(t);let m=9;for(const p of low){if(Math.hypot(p.pos[0],p.pos[2])<.05)continue;   // (the core's own stack: that's what it clamps)
      const x=p.pos[0],z=p.pos[2],a=x*c+z*s;m=Math.min(m,(a>0?Math.abs(z*c-x*s):Math.hypot(x,z))-p.d.r)}return m},
    reach=t=>{const[c,s]=dir(t);let r=core?core.d.r:R0;for(const p of low){const x=p.pos[0],z=p.pos[2],b=x*c+z*s,D=b*b-(x*x+z*z-p.d.r*p.d.r);if(D>=0)r=Math.max(r,b+Math.sqrt(D))}return r},
    set=f=>[0,1,2,3].map(i=>Math.PI/4+f+i*Math.PI/2),score=f=>Math.min(...set(f).map(room));
  let f=0;if(score(0)<.3){let best=score(0);for(let k=1;k<90;k++){const g=score(k*Math.PI/180);if(g>best+1e-9){best=g;f=k*Math.PI/180}}}
  const t=set(f),r=t.map(x=>reach(x)+.12);return{f,t,r,rp:r.map(x=>Math.max(3.4,x+1.2))}}
function padSync(){if(!S||!S.parts)return;const pre=mode==='editor'||S.landed&&!S.mkLift;
  // a flight that starts on the pad starts with the gantry in service position; it rolls back from then (padT0)
  if(S!==padShip||mode!==padMode){padShip=S;padMode=mode;padT0=mode==='flight'&&S.landed&&!S.mkLift?simT:-1e9}
  if(!pre)return;   // after liftoff the rig keeps its shape and only animates
  const H=clamp(Math.ceil((S.len+3)/2.5)*2.5,12.5,60),rig=padRig(H),sch=padSchoolOf(curSite());
  const key=H+'|'+sch+'|'+curSite().power+'|'+(typeof crewGen==='function'?crewGen():0)+'|'+(rig?[rig.base,rig.hE.toFixed(2),rig.rB,rig.zr.toFixed(2),rig.hold.f.toFixed(3),...rig.hold.r.map(x=>x.toFixed(2)),...rig.xs.map(x=>x==null?'-':x.toFixed(2)),...(rig.crew?['c'+rig.crew.h.toFixed(2)]:[]),...(sch!==0?[rig.ext.toFixed(2),rig.L.toFixed(1),...rig.st.r.map(x=>x.toFixed(2)),...rig.prof.map(x=>x.toFixed(2))]:[])].join(','):'free');
  if(key===padKey)return;const pw=curSite().power;if(H!==padTH||sch!==padSch||pw!==padPw){PAD.free();PAD=buildPad(H,sch,pw);padTH=H;padSch=sch;padPw=pw}RIG.free();RIG=buildRig(H,rig,sch);padKey=key}
// the frame of the pad the rocket uses (curSite(): every site draws the static pad; the rig and the lights are only at
// this one), with the same axes the pad's own draw uses (siteFrame: e, up, s)
const padPF=()=>{const t=curSite();return mul(t.u,TELLUS.R+t.h)};
function padFrame(camW){const th=bodyTheta(TELLUS,simT),t=curSite(),f=siteFrame(t.u),site=fromPF(TELLUS,mul(t.u,TELLUS.R+t.h),simT);
  return{site,O:sub(site,camW),X:rotY(f.e,th),Y:rotY(f.up,th),Z:rotY(f.s,th)}}
const padW=(F,v)=>add(add(mul(F.X,v[0]),mul(F.Y,v[1])),mul(F.Z,v[2]));
function padMat(F,a,b,c,T){return mat4(padW(F,a),padW(F,b),padW(F,c),add(F.O,padW(F,T)))}
// rotation by ang about the unit axis k (Rodrigues), as the images of x, y, z
function rotAx(k,ang){const c=Math.cos(ang),s=Math.sin(ang),R=v=>{const kv=dot(k,v);return add(add(mul(v,c),mul(cross(k,v),s)),mul(k,kv*(1-c)))};return[R([1,0,0]),R([0,1,0]),R([0,0,1])]}
// Each frame: the rig. Gantry: parked in the editor; on a flight from the pad, rolls from service position (RIG.zS) to
// its parking spot (−80 m) over 14 s. Swing arms: connected until liftoff, then swing back top first, 1.5 s each, 0.25 s
// apart; arms with no rocket at their height stay folded. Hold-downs: tip outward 0.9 rad in 0.6 s at liftoff.
function drawPadRig(drawMesh,camW){const F=padFrame(camW);if(len(F.O)>3e5||HOOK.noRig)return;   // (noRig: views.js close-ups)
  const pre=mode==='editor'||S&&S.landed&&!S.mkLift,tl=S&&S.mkLiftT!=null?simT-S.mkLiftT:1e9;if(RIG.sch===1)return drawSteppeRig(drawMesh,F,pre,tl);if(RIG.sch>=2)return drawSchoolRig(drawMesh,F,pre,tl);
  RIG.arms.forEach((A,i)=>{if(A.skip)return;const u=!A.reach?1:pre?0:clamp((tl-(2-i)*.25)/1.5,0,1),f=sstep(0,1,u)*Math.PI/2;
    drawMesh(A.mesh,padMat(F,[Math.cos(f),0,Math.sin(f)],[0,1,0],[-Math.sin(f),0,Math.cos(f)],[5.5,A.h,0]),F.site)});
  const al=pre?0:-.9*sstep(0,1,clamp(tl/.6,0,1));for(const Hd of RIG.holds){const[a,b,c]=rotAx(Hd.k,al);drawMesh(Hd.mesh,padMat(F,a,b,c,Hd.P),F.site)}
  drawMesh(RIG.posts,padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,0]),F.site);
  if(RIG.crew){const f=mode==='editor'?0:Math.PI/2;drawMesh(RIG.crew.mesh,padMat(F,[Math.cos(f),0,Math.sin(f)],[0,1,0],[-Math.sin(f),0,Math.cos(f)],[5.5,RIG.crew.h,0]),F.site)}   // at the hatch in the Assembly; swung back in flight (the crew are aboard)
  const zg=mode==='editor'?-80:RIG.zS+(-80-RIG.zS)*sstep(0,1,clamp((simT-padT0)/14,0,1));drawMesh(RIG.gantry,padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,zg]),F.site)}
// The other four schools' rigs each frame (Q231): hold-downs and Cape-style swing arms as Cape's; movers tip at lift-off;
// Mountain's shelter halves are open in the editor, closed when a flight starts on the pad and swing open from 2 s to
// 12 s (as Cape's gantry rolls back); the crew arm at the hatch in the Assembly, swung back in flight.
function drawSchoolRig(drawMesh,F,pre,tl){const R=RIG,I=padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,0]);
  if(R.fixed)drawMesh(R.fixed,I,F.site);if(R.posts)drawMesh(R.posts,I,F.site);
  const al=pre?0:-.9*sstep(0,1,clamp(tl/.6,0,1));for(const Hd of R.holds){const[a,b,c]=rotAx(Hd.k,al);drawMesh(Hd.mesh,padMat(F,a,b,c,Hd.P),F.site)}
  R.arms.forEach((A,i)=>{if(A.skip)return;const u=!A.reach?1:pre?0:clamp((tl-(2-i)*.25)/1.5,0,1),f=sstep(0,1,u)*Math.PI/2;
    drawMesh(A.mesh,padMat(F,[Math.cos(f),0,Math.sin(f)],[0,1,0],[-Math.sin(f),0,Math.cos(f)],[5.5,A.h,0]),F.site)});
  if(R.crew){const f=mode==='editor'?0:Math.PI/2;drawMesh(R.crew.mesh,padMat(F,[Math.cos(f),0,Math.sin(f)],[0,1,0],[-Math.sin(f),0,Math.cos(f)],[5.5,R.crew.h,0]),F.site)}
  for(const M of R.movers){const[a,b,c]=rotAx(M.k,pre?0:M.a*sstep(0,1,clamp((tl-M.t0)/M.d,0,1)));drawMesh(M.mesh,padMat(F,a,b,c,M.P),F.site)}
  const o=mode==='editor'?1:sstep(0,1,clamp((simT-padT0-2)/10,0,1));for(const D of R.doors){const[a,b,c]=rotAx([0,1,0],D.a*o);drawMesh(D.mesh,padMat(F,a,b,c,D.P),F.site)}}
// Steppe's rig each frame (Q159). Support arms: closed until lift-off, then fall back outward 66° in 1.4 s, starting
// 0.1 s after it (the counterweights take them as the rocket rises). Cable masts: fall back north 0.55 rad in 0.8 s at
// lift-off. Service halves: closed round the rocket when a flight starts on the pad, folding down to the ground over
// 14 s from 2 s in (as Cape's gantry rolls away); down in the editor. Erector: boom up in the editor, down on its car
// in flight.
// The Rollout (Q193, flow, rollPhase in app/rollout.js): the car comes down the rails from the hall's door (rollDz), the
// boom rises from lying on it, and the support arms and masts stand open until the rocket is up, then close on it.
const ROLL_DOOR=121.9;   // the hall's door, m north of the pad (steppeTable)
const rollDz=R=>-(ROLL_DOOR+RIG.bP[2])*(1-R.roll);
function drawSteppeRig(drawMesh,F,pre,tl){const R=typeof rollPhase==='function'?rollPhase():null,dz=R?rollDz(R):0,I=padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,0]);
  drawMesh(RIG.posts,I,F.site);drawMesh(RIG.car,padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,dz]),F.site);
  const al=R?-1.15*(1-R.arms):pre?0:-1.15*sstep(0,1,clamp((tl-.1)/1.4,0,1));for(const Hd of RIG.holds){const[a,b,c]=rotAx(Hd.k,al);drawMesh(Hd.mesh,padMat(F,a,b,c,Hd.P),F.site)}
  const am=R?-.55*(1-R.arms):pre?0:-.55*sstep(0,1,clamp(tl/.8,0,1));for(const M of RIG.arms){const[a,b,c]=rotAx([1,0,0],am);drawMesh(M.mesh,padMat(F,a,b,c,M.P),F.site)}
  const f=mode==='editor'?Math.PI/2:Math.PI/2*sstep(0,1,clamp((simT-padT0-2)/14,0,1));
  {const[a,b,c]=rotAx([0,0,1],-f);drawMesh(RIG.gantry,padMat(F,a,b,c,[RIG.xh,0,0]),F.site)}
  {const[a,b,c]=rotAx([0,0,1],f);drawMesh(RIG.gantry,padMat(F,mul(a,-1),b,mul(c,-1),[-RIG.xh,0,0]),F.site)}
  const[a,b,c]=rotAx([1,0,0],R?-Math.PI/2*(1-R.up):mode==='editor'?0:-Math.PI/2);drawMesh(RIG.boom,padMat(F,a,b,c,add(RIG.bP,[0,0,dz])),F.site)}
// the ship's model matrix during the Rollout: turned with the boom about its hinge and carried with the car (Q193)
function rollTilt(camW,M){const R=RIG.sch===1&&typeof rollPhase==='function'&&rollPhase();if(!R||R.up>=1)return M;
  const F=padFrame(camW),[x,y,z]=rotAx(F.X,-Math.PI/2*(1-R.up)),H0=add(F.O,padW(F,RIG.bP)),H1=add(F.O,padW(F,add(RIG.bP,[0,0,rollDz(R)])));
  return mmul(mat4(x,y,z,sub(H1,add(add(mul(x,H0[0]),mul(y,H0[1])),mul(z,H0[2])))),M)}
// floodlights: on from dusk (the sun 4° above the pad's horizon) to dawn; four point lights for the mesh shader, which
// lights the rocket, the tower and the pad's buildings with them
function padLights(u,camW){const F=padFrame(camW),e=dot(norm(sub(F.site,bodyPos(TELLUS,simT))),SUN);padNight=len(F.O)<2e4?1-sstep(-.05,.07,e):0;
  const P=[];for(const[x,z]of PAD_LIGHTS)P.push(...add(F.O,padW(F,[x*.98,16.2,z*.98])));gl.uniform3fv(u['uFl[0]'],P);gl.uniform1f(u.uFlI,padNight);gl.uniform3fv(u.uFlC,add(F.O,padW(F,[0,6,4])))}   // aimed at the launch table
function drawPadGlow(u,camW){if(padNight<.01)return;const F=padFrame(camW);gl.uniformMatrix4fv(u.uM,false,padMat(F,[1,0,0],[0,1,0],[0,0,1],[0,0,0]));
  gl.uniform1f(u.uGlow,padNight);gl.bindVertexArray(PAD_GLOW.vao);gl.drawArrays(gl.TRIANGLES,0,PAD_GLOW.n)}

// ---- (Q394, PLAYTEST #91) a city's plan: where its buildings stand and how tall, from mockups/city/. Two layouts.
// 'grid' (New World): a downtown of towers on a street grid of 125 m blocks, mid-rise round it, brick inner blocks,
// sheds and chimneys along a railway, and low sprawl to a ragged edge. 'radial' (Old World): a low old town round a
// cathedral, courtyard blocks on bent rings and boulevards, a tower district outside the centre (a few blocks in 1960, grown by 1985), slab
// estates in the suburbs. The era (0 = 1960, 1 = 1985, 2 = 2010) raises the towers (170 → 280 → 440 m in the largest
// city), adds more of them, turns them to glass and widens the city; a town of 20,000 keeps a tenth of the height. Tall
// towers step back toward the top. Returns boxes {x, z (m east and south of the centre), y (the ground there, from
// o.gh, which returns null over water), w, d, h, a (turned about the vertical), c (linear rgb), g (0 masonry … 1 glass),
// top}, tallest first, so a far view draws only the head of the list. Pure: it reads nothing but its arguments and rng.
// ==== HIGHWAYS BEGIN
// Keep each connected pair in one tangent frame. Their roads then
// agree across the point where the closest city's atlas switches.
const HIGHWAY_PAIRS=[
  [518402545,629120683], // Toros Heights – Selis
  [119049122,754563406], // Kari – Vabru
  [663006309,324087563], // Ortel – Havalville
  [162977376,876965874], // Lobru Heights – Empask
  [572258720,622212584], // Fenka – Selhav
  [390802731,944389162], // Paan – Gorfensk
  [845197494,923986944]  // Lois – Selmarville
];
function highwayDistricts(){
  const airports=airportSites(),ports=harbourSites(),farms=windSites(),zones=[];
  for(const c of CITIES){
    const pair=HIGHWAY_PAIRS.find(p=>p.includes(c.seed));
    if(pair&&pair[1]===c.seed)continue;
    const cities=pair?[c,CITIES.find(v=>v.seed===pair[1])].filter(Boolean):[c];
    const near=list=>list.filter(f=>cities.some(k=>k.seed===f.seed));
    const air=near(airports),sea=near(ports),town=cities.find(k=>k.town);
    const site=town&&SITES.find(t=>t.id===town.town&&t.kind==='pad');
    if(!air.length&&!sea.length&&!site&&cities.length===1)continue;
    const u=norm(add(c.u,cities.at(-1).u)),X=norm(cross([0,1,0],u)),Z=cross(X,u);
    zones.push({cities,air,sea,site,u,X,Z,farms:near(farms)});
  }
  return zones;
}
// Search cross-sections along a corridor. Costs penalise steep grades,
// sharp changes of bearing and detours. The lateral candidates let a
// highway follow a valley instead of simply joining two coordinates.
function highwayTrace(start,end,sample){
  const dx=end[0]-start[0],dz=end[1]-start[1],D=Math.hypot(dx,dz);
  if(D<460)return [start,end];
  const n=Math.ceil(D/(D>35000?1150:310)),step=D/n,off=step*.36;
  let prev=[{p:start,h:sample(start).h,j:0,turn:0,cost:0}];
  for(let i=1;i<=n;i++){
    const row=[],w=Math.min(15,i*2,(n-i)*2);
    for(let j=-w;j<=w;j++){
      const p=i===n?end:[start[0]+dx*i/n-dz/D*j*off,start[1]+dz*i/n+dx/D*j*off];
      const {h,penalty}=sample(p);
      let cost=Infinity,parent,turn;
      for(const b of prev){
        const dj=j-b.j;if(Math.abs(dj)>2)continue;
        const l=Math.hypot(step,dj*off),grade=(h-b.h)/l;
        const val=b.cost+l*(1+.8*Math.max(0,Math.abs(grade)-.048)*50+230*grade*grade+.07*(dj-b.turn)**2+.002*j*j+penalty);
        if(val<cost){cost=val;parent=b;turn=dj}
      }
      row.push({p,h,j,cost,parent,turn});
    }
    prev=row;
  }
  const path=[];
  for(let b=prev[0];b;b=b.parent)path.push(b.p);
  return path.reverse();
}
function highwaySmooth(path){
  const pts=[path[0]];
  for(let i=1;i+1<path.length;i++){
    const [x,z]=path[i],a=path[i-1],b=path[i+1];
    const a0=Math.min(.42,330/Math.hypot(x-a[0],z-a[1])),a1=Math.min(.42,330/Math.hypot(x-b[0],z-b[1]));
    const ax=(a[0]-x)*a0,az=(a[1]-z)*a0,bx=(b[0]-x)*a1,bz=(b[1]-z)*a1;
    if(Math.abs(ax*bz-az*bx)<.001&&ax*bx+az*bz<=0)continue;
    for(let j=0;j<=3;j++){
      const u=(1-j/3)**2,v=(j/3)**2;
      pts.push([x+u*ax+v*bx,z+u*az+v*bz]);
    }
  }
  pts.push(path.at(-1));return pts;
}
function highwayPlan(zone){
  const {cities,air,sea,site,u,X,Z,farms}=zone,R=TELLUS.R,o=mul(u,R);
  const project=v=>[dot(v,X)*R/dot(v,u),dot(v,Z)*R/dot(v,u)];
  const ground=([x,z])=>norm(add(o,add(mul(X,x),mul(Z,z))));
  const at=(f,x,z)=>project(add(f.o,add(mul(f.X,x),mul(f.Z,z))));
  const routes=[],obstacles=[];
  for(const f of air)obstacles.push([project(f.u),f.half+410]);
  for(const f of farms)obstacles.push([at(f,67,265),1040]);
  if(site)obstacles.push([project(site.u),1850]);
  const sample=p=>{
    const h=terrainH(ground(p));
    let penalty=h<2?500:0;
    for(const [[x,z],r] of obstacles)if(Math.hypot(p[0]-x,p[1]-z)<r)penalty+=100;
    return {h,penalty};
  };
  // Snap to a junction in the grid or to a ring in the warped plan.
  function junction(c,toward){
    const e=norm(cross(Math.abs(c.u[1])<.9?[0,1,0]:[1,0,0],c.u)),s=cross(e,c.u),origin=mul(c.u,R);
    const v=ground(toward),a=Math.atan2(dot(v,s),dot(v,e)),dist=len(sub(v,c.u))*R;
    // Use the smallest (early) city footprint and the actual relief.
    // A point inside the nominal radius can still be open countryside.
    const gh=(x,z)=>{
      const h=terrainH(norm(add(origin,add(mul(e,x),mul(s,z)))));
      return h<1?null:h-(x*x+z*z)/(2*R);
    };
    const lay=cityLay(c),plan=cityPlan(c,{lay,era:0,survey:true,gh}),cs=Math.cos(plan.angle),sn=Math.sin(plan.angle);
    const ox=(c.seed%100)*3.7;
    function snap(r){
      if(lay==='grid'){
        const block=t=>CITY_P*Math.round(t/CITY_P);
        const x=block(r*Math.cos(a-plan.angle)),z=block(r*Math.sin(a-plan.angle));
        return [cs*x-sn*z,sn*x+cs*z];
      }
      const ring=Math.max(1,Math.round(r/CITY_SP))*CITY_SP;
      let rm=ring;
      for(let j=0;j<10;j++)rm=ring-CITY_RA*Math.sin(rm/CITY_RL+plan.phase);
      const px=rm*Math.cos(a),pz=rm*Math.sin(a);
      let x=px,z=pz;
      for(let j=0;j<9;j++){const w=cityWarp(x,z,ox);x=px-w[0];z=pz-w[1]}
      return [x,z];
    }
    for(let r=Math.min(.44*c.rad,.54*dist);;r=Math.max(0,r-130)){
      const [x,z]=snap(r);
      if(!r||[[0,0],[90,0],[-90,0],[0,90],[0,-90]].every(([i,j])=>plan.lu(x+i,z+j,.12)[1]<.76))
        return project(add(origin,add(mul(e,x),mul(s,z))));
    }
  }
  function join(type,c,width,head,tail){
    const p=head.at(-1),q=tail[0];
    const path=[...head.slice(0,-1),...highwayTrace(p,q,sample),...tail.slice(1)];
    routes.push({type,c,width,pts:highwaySmooth(path)});
  }
  for(const f of air){
    const c=cities.find(k=>k.seed===f.seed),A=(x,z)=>at(f,x,z);
    const goal=junction(c,project(f.u)),v=ground(goal),dir=dot(v,f.X)>0?1:-1;
    const head=[A(0,315),A(0,570)];
    if(dot(v,f.Z)*R<1200){
      const end=dir*(f.half+580);
      head.push(A(dir*300,780),A(dir*(f.half+100),780),A(end,435));
      if(dot(v,f.Z)<0)head.push(A(end,-620));
    }else head.push(A(0,f.half+500));
    // Isdun Springs crosses the inlet on a surveyed straight span.
    if(f.seed===934762343){
      const axis=t=>A(-5100+t*.8,5620-t*.6);
      const a=axis(1190),b=axis(-1430);
      routes.push({type:'airport',width:11,c,pts:[...highwaySmooth([A(0,315),A(0,780),A(-640,1640),A(-1940,2520),A(-2840,3925),a]),b,
        ...highwaySmooth([b,A(-7100,7120),goal]).slice(1)],span:[a,b]});
    }else if(f.seed===356911972){
      // Alven's road crosses a steep ravine between two ridge crests.
      const a=A(9850,-1970),b=A(10825,-2750);
      routes.push({type:'airport',width:11,c,pts:[...highwaySmooth([...head.slice(0,-1),
        ...highwayTrace(head.at(-1),A(9730,-1874),sample),a]),b,
        ...highwaySmooth([b,...highwayTrace(A(10975,-2870),goal,sample)]).slice(1)],span:[a,b]});
    }else join('airport',c,11,head,[goal]);
  }
  for(const f of sea){
    const c=cities.find(k=>k.seed===f.seed);
    join('port',c,8,[at(f,0,-14),at(f,0,-115)],[junction(c,project(f.u))]);
  }
  if(site){
    const c=cities.find(k=>k.town===site.id),road=siteRoad(site);
    if(road?.town){
      const [x,z]=road.town,frame=siteFrame(site.u);
      const start=project(add(mul(site.u,R),add(mul(frame.e,x),mul(frame.s,z))));
      join('pad',c,7,[start],[junction(c,start)]);
    }
  }
  if(cities.length===2){
    const [a,b]=cities;
    join('trunk',a,13,[junction(a,project(b.u))],[junction(b,project(a.u))]);
  }
  return {routes,project,ground,o,X,Z,u};
}

// Groups of eight adjacent segments share a bounding box. Leave the
// elevated spans out of the ground pass so the valley stays untouched.
function highwayPack(net){
  const data=new Float32Array(40*80);
  let n=0;
  for(const {pts,width,span} of net.routes){
    let dist=0,j=0,base;
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[u,v]=pts[i],l=Math.hypot(u-x,v-z);
      if(span&&pts[i]===span[1]){dist+=l;j=0;continue}
      if(!j){
        base=n++*40;
        data.set([x,z,x,z,x,z,dist,width],base);
      }
      data[base]=Math.min(data[base],u);data[base+1]=Math.min(data[base+1],v);
      data[base+2]=Math.max(data[base+2],u);data[base+3]=Math.max(data[base+3],v);
      dist+=l;data.set([u,v,dist,width],base+8+4*j);j=(j+1)%8;
    }
  }
  return {data,n};
}
function reserveRoads(P,net,c,ex,ez){
  const lines=[],R=TELLUS.R;
  function local(p){
    const u=net.ground(p),k=R/dot(u,c.u);
    return [k*dot(u,ex),k*dot(u,ez)];
  }
  for(const r of net.routes){
    const pts=r.pts.map(local),lim=2*c.rad+200;
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[u,v]=pts[i];
      if(Math.min(x,u)>lim||Math.max(x,u)<-lim||Math.min(z,v)>lim||Math.max(z,v)<-lim)continue;
      lines.push({x,z,dx:u-x,dz:v-z,inv:1/((u-x)**2+(v-z)**2),w:r.width+3});
    }
  }
  const hits=(x,z,r)=>{
    for(const s of lines){
      const a=x-s.x,b=z-s.z,t=clamp((a*s.dx+b*s.dz)*s.inv,0,1);
      if((a-s.dx*t)**2+(b-s.dz*t)**2<(s.w+r)**2)return true;
    }
    return false;
  };
  // Retire the whole stack if its widest floor overlaps pavement.
  const gone=new Set();
  for(const b of P.B)if(hits(b.x,b.z,.5*Math.hypot(b.w,b.d)))gone.add(b.x+','+b.z);
  if(gone.size)P.B=P.B.filter(b=>!gone.has(b.x+','+b.z));
  const rows=P.rows;
  let n=0;
  for(let i=0;i<rows.length;i+=4)if(!hits(rows[i],rows[i+1],42)){
    for(let k=0;k<4;k++)rows[n++]=rows[i+k];
  }
  rows.length=n;
}
// ==== HIGHWAYS END
let HIGHWAY_FX=true,highwayZones,highwayUpload;
function roadsFor(c){
  if(!HIGHWAY_FX)return null;
  const zone=(highwayZones??=highwayDistricts()).find(z=>z.cities.includes(c));
  if(!zone)return null;
  const key=zone.cities.map(cityLay).join()+'/'+(zone.site?padSchoolOf(zone.site):'');
  if(zone.key!==key){zone.net=highwayPlan(zone);zone.key=zone.net.key=key}
  return zone.net;
}
function highwayNear(camW){
  if(!HIGHWAY_FX||len(camW)>TELLUS.R+80000)return null;
  const cpf=toPF(TELLUS,camW,simT);
  let best=125000,city;
  for(const z of highwayZones??=highwayDistricts()){
    const d=len(sub(cpf,mul(z.u,TELLUS.R)));
    if(d<best){best=d;city=z.cities[0]}
  }
  return city?roadsFor(city):null;
}
function uploadHighways(u,net,camW){
  if(!net){gl.uniform1i(u.uWayN,0);return}
  if(highwayUpload?.net!==net){
    const {data,n}=highwayPack(net);
    gl.bindBuffer(gl.UNIFORM_BUFFER,highwayBuffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER,0,data);
    highwayUpload={net,n};
  }
  const cpf=toPF(TELLUS,camW,simT);
  gl.uniform1i(u.uWayN,highwayUpload.n);
  gl.uniform3fv(u.uWayBase,net.o.map((x,i)=>x-Math.round(cpf[i]/1000)*1000));
  gl.uniform3fv(u.uWayX,net.X);gl.uniform3fv(u.uWayZ,net.Z);
}
// ==== ROAD BRIDGES BEGIN
function highwayBridge(net,route){
  const [a,b]=route.span.map(net.ground),R=TELLUS.R,up=norm(add(a,b)),X=norm(sub(b,a)),Z=cross(X,up);
  const o=mul(up,R),D=R*len(sub(b,a)),h0=terrainH(a),h1=terrainH(b),inlet=h0<100;
  const body=[],lights=[],stone=[.64,.65,.63],steel=[.18,.32,.37],tar=[.26,.28,.3],ivory=[.92,.9,.81],red=[.84,.22,.09];
  const x=t=>(t-.5)*D;
  const y=t=>h0+(h1-h0)*t-x(t)**2/(2*R)+(inlet?24:16)*Math.sin(Math.PI*t);
  // Each strip follows the same vertical curve, including the fascia,
  // rails and lane paint. Short triangles survive near-plane clipping.
  function strip(s,t,z,h,v,k,c){
    const p=[x(s),y(s)+h,z],q=[x(s),y(s)+k,v],r=[x(t),y(t)+k,v],w=[x(t),y(t)+h,z];
    const n=norm(cross(sub(q,p),sub(r,p)));
    for(const p0 of [p,q,r,p,r,w])pv(body,p0,n,c);
  }
  const N=Math.ceil(D/15);
  for(let i=0;i<N;i++){
    const s=i/N,t=(i+1)/N;
    strip(s,t,-12,0,12,0,tar);
    strip(s,t,10,-4,-10,-4,steel);
    strip(s,t,-1,.12,1,.12,stone);
    for(const side of [-1,1]){
      const z=side*12;
      strip(s,t,z,0,side*10,-4,steel);
      strip(s,t,z,1.1,z,0,stone);
      strip(s,t,side*11.35,1.1,z,1.1,ivory);
      strip(s,t,side*11.35,0,side*11.35,1.1,stone);
      for(const l of [1.45,10])strip(s,t,side*l,.08,side*l+.21,.08,ivory);
      strip(s,s+.44/N,side*5.6,.08,side*5.6+.26,.08,ivory);
    }
  }
  const amber=[1,.58,.18];
  for(let i=1;i<N;i+=3)for(const z of [-11.6,11.6]){
    const t=i/N;
    box(lights,[x(t),y(t)+1.35,z],.94,.38,.43,amber);
  }
  function pier(t,wide){
    const top=y(t)-3,base=terrainH(norm(add(o,mul(X,x(t)))))-x(t)**2/(2*R)-18;
    const cx=x(t);
    box(body,[cx,top-2,0],wide?9:4,2,11,stone);
    for(const side of [-1,1]){
      const z=side*(wide?13:6);
      box(body,[cx,(base+top)/2,z],wide?8:3,(top-base)/2,wide?5:2.6,stone);
      if(!inlet)for(let y0=top-40;y0>base;y0-=47)box(body,[cx,y0,z/2],2.7,1.6,3.1,stone);
    }
  }
  if(inlet){
    // Two A frames leave a clear navigation channel between the fans.
    for(const t of [.48,.68]){
      pier(t,true);
      const cx=x(t),h=y(t);
      box(body,[cx,h-3,0],8,3,18,stone);
      for(const side of [-1,1]){
        const leg=f=>[cx,h+119*f,side*(16-13*f)];
        tube(body,leg(-.045),leg(.94),4.1,ivory,8);
        tube(lights,leg(.02),leg(.94),4.19,[.056,.098,.135],8);
        tube(body,leg(.94),leg(1),4.15,red,8,true);
        box(lights,leg(1),1.3,1,1.3,[1,.05,.01]);
        for(const dir of [-1,1])for(let j=0;j<10;j++){
          const u=t+dir*(.018+.0085*j);
          tube(body,leg(.51+.045*j),[x(u),y(u),side*11.85],.37,ivory,5);
        }
      }
      box(body,[cx,h+54,0],3,2.5,10,ivory);
    }
    for(let i=1;i<32;i++)if(i<12||i>25)pier(i/32,false);
  }else for(let i=1;i<12;i++)pier(i/12,false);
  return {o,X,up,Z,body:makeMesh(body),lights:makeMesh(lights)};
}
// ==== ROAD BRIDGES END
let bridgeGL;
function drawBridge(net,camW,draw,nightCities){
  const route=net.routes.find(r=>r.span);
  if(!route)return;
  if(bridgeGL?.route!==route){
    bridgeGL?.body.free();bridgeGL?.lights.free();
    bridgeGL={route,...highwayBridge(net,route)};
  }
  const {o,X,up,Z,body,lights}=bridgeGL,p=fromPF(TELLUS,o,simT),th=bodyTheta(TELLUS,simT);
  const M=mat4(rotY(X,th),rotY(up,th),rotY(Z,th),sub(p,camW));
  draw(body,M,p);
  const night=1-sstep(-.1,.08,dot(rotY(up,th),SUN));
  if(night>0)nightCities.push([lights,M,night*6]);
}

// ==== AIRPORTS BEGIN
// Offsets in the anchor city's tangent frame. The last two numbers
// clear the surveyed terrain, including the coarser relief at distance.
function airportSites(){
  const sites=[],R=TELLUS.R;
  for(const [seed,dx,dz,yaw,size,h,far] of [
    [709830456,11153,-4506,4.71239,0,753,775], // Kaos Beach
    [356911972,16368,7288,3.92699,2,1169,1179], // Alven
    [119049122,10207,10570,5.49779,1,35,38], // Kari
    [463896145,-16682,6740,2.35619,2,496,505], // Selan
    [390802731,-14997,-6677,1.9635,1,538,555], // Paan
    [622212584,4576,-7926,0,0,184,191], // Selhav
    [663006309,2319,-16502,4.71239,1,622,625], // Ortel
    [675929921,10167,-17610,3.92699,2,406,414], // Ossel
    [518402545,3447,-13824,1.5708,1,576,581], // Toros Heights
    [934762343,-11941,-417,3.92699,0,84,85] // Isdun Springs
  ]){
    const c=CITIES.find(v=>v.seed===seed);if(!c)continue;
    const e=norm(cross([0,1,0],c.u));
    const u=norm(add(mul(c.u,R),add(mul(e,dx),mul(cross(e,c.u),dz)))),a=norm(cross([0,1,0],u));
    const X=add(mul(a,Math.cos(yaw)),mul(cross(a,u),Math.sin(yaw))),Z=cross(X,u);
    const number=Math.round((90+yaw*180/Math.PI)/10)%36||36;
    sites.push({name:c.name,seed,size,h,far,u,X,Z,o:mul(u,R),number,half:750+325*size});
  }
  return sites;
}
function airportPlan(f){
  const gates=[],count=2+2*f.size;
  for(let i=0;i<count;i++)gates.push({x:(i-(count-1)/2)*56,k:f.size===0?.74:(i%3===2?.83:1)});
  return {gates,hall:28*count,edge:28*count+178,ends:[f.number,(f.number+18)%36||36]};
}
// ==== AIRPORTS END
function airportMesh(f,close){
  const a=[],lights=[],L=f.half,{gates,hall,edge,ends}=airportPlan(f);
  const tar=[.195,.205,.216],asphalt=[.27,.28,.29],concrete=[.55,.55,.53],steel=[.29,.34,.39],dark=[.105,.135,.16];
  const white=[.88,.875,.83],silver=[.69,.71,.7],glass=[.12,.25,.31,4],gold=[1,.72,.14],red=[.82,.195,.095];
  const liveries=[[.08,.45,.52],red,[.12,.31,.6],[.96,.53,.08],[.18,.52,.37]],trim=liveries[f.seed%5];
  const grass=[663006309,119049122,463896145,390802731].includes(f.seed)?[.49,.445,.295]:
    f.seed===356911972?[.245,.34,.245]:[.31,.403,.23];
  const boxAt=(x,y,z,w,h,d,c)=>box(a,[x,y,z],w/2,h/2,d/2,c);
  const lamp=(x,y,z,w,h,d,c)=>box(lights,[x,y,z],w/2,h/2,d/2,c);
  function quad(p,q,r,s,c){
    const n=norm(cross(sub(q,p),sub(r,p)));
    for(const v of [p,q,r,p,r,s])pv(a,v,n,c);
  }
  // Large triangles crossing behind a low camera clip against the
  // logarithmic depth plane. Keep the visible pavement in short tiles.
  function rect(x,z,w,d,y,c){
    const nx=close?Math.ceil(w/52):1,nz=close?Math.ceil(d/52):1;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const l=x-w/2+i*w/nx,r=l+w/nx,b=z-d/2+j*d/nz,t=b+d/nz;
      quad([l,y,b],[l,y,t],[r,y,t],[r,y,b],c);
    }
  }
  function stripe(x,z,u,v,w,y,c){
    const s=w/(2*Math.hypot(u-x,v-z)),dx=(v-z)*s,dz=(x-u)*s;
    quad([x+dx,y,z+dz],[x-dx,y,z-dz],[u-dx,y,v-dz],[u+dx,y,v+dz],c);
  }
  // A level strip with sloping shoulders down into the natural terrain.
  // Both the aircraft and the buildings stand on the same apron at y=4.
  const verge=edge+30,bounds=[[-L-52,-216],[L+52,-216],[L+52,80],[verge,80],[verge,338],[-verge,338],[-verge,80],[-L-52,80]];
  const outer=bounds.map(([x,z])=>[x+Math.sign(x)*96,-38,z+(z<0?-96:96)]);
  for(let i=0;i<8;i++){
    const j=(i+1)%8,p=bounds[i],q=bounds[j];
    const n=close?Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/55):1;
    const at=(l,r,k)=>l.map((v,b)=>v+(r[b]-v)*k/n);
    for(let k=0;k<n;k++){
      const s=at(p,q,k),t=at(p,q,k+1);
      quad([s[0],3.68,s[1]],[t[0],3.68,t[1]],at(outer[i],outer[j],k+1),at(outer[i],outer[j],k),grass);
    }
  }
  rect(0,-68,2*L+104,296,3.68,grass);
  rect(0,209,2*verge,258,3.68,grass);
  if(close)for(let z=-200;z<70;z+=27)rect(0,z,2*L+100,13,3.71,grass.map(v=>v*.96));
  // The landside access descends from the level apron to the terrain.
  rect(0,322,22,33,4.08,tar);
  for(let z=338;z<518;z+=30){
    const y=4.08-(z-338)*.08,h=y-2.4;
    quad([-11,y,z],[-11,h,z+30],[11,h,z+30],[11,y,z],tar);
    quad([-1,y+.08,z],[-1,h+.08,z+30],[1,h+.08,z+30],[1,y+.08,z],concrete);
    for(const x of [-11,11])quad([x,y,z],[x,h,z+30],[x*2,h-12,z+30],[x*2,y-12,z],grass);
  }
  const deck=a.length/VX;
  rect(0,189,2*edge,246,4,concrete);
  const deckN=a.length/VX-deck;
  if(close){
    for(let x=-edge+15;x<edge;x+=15)rect(x,189,.11,246,4.03,asphalt);
    for(let z=81;z<311;z+=15)rect(0,z,2*edge,.11,4.03,asphalt);
  }
  // Runway, parallel taxiway and the four links between them.
  rect(0,-140,2*L+14,62,3.85,asphalt);
  rect(0,-140,2*L,48,4,tar);
  rect(0,24,2*L-72,26,3.91,asphalt);
  for(const sign of [-1,1]){
    for(const x of [sign*(L-50),sign*(hall+120)]){
      rect(x,-49,26,153,3.94,asphalt);
      const side=x>0?-1:1;
      // Quarter-turn fillets at the taxiway junctions.
      for(const [z,dir] of [[-116,1],[11,-1]]){
        quad([x+side*13,3.96,z],[x+side*13,3.96,z+dir*23],[x+side*23,3.96,z+dir*8],[x+side*36,3.96,z],asphalt);
      }
      rect(x,-50,1.1,113,4.06,gold);
      for(const z of [-88,-85])rect(x,z,23,.82,4.08,gold);
      for(const [z,dir] of [[-140,1],[24,-1]]){
        let px=x,pz=z+dir*30;
        for(let j=1;j<=8;j++){
          const t=j*Math.PI/16,u=x+side*30*(1-Math.cos(t)),v=z+dir*30*(1-Math.sin(t));
          stripe(px,pz,u,v,1.1,4.08,gold);px=u;pz=v;
        }
      }
    }
    const x=sign*(hall+56);
    rect(x,51,31,57,3.95,asphalt);rect(x,75,1,102,4.13,gold);
    rect(0,-140+sign*22,L*2,1.2,4.14,white);
    for(let j=0;j<10;j++)rect(sign*(L-24),-140+(j-4.5)*3.8,31,2.3,4.15,white);
    for(const side of [-1,1]){
      rect(sign*(L-274),-140+side*13,46,6,4.15,white);
      for(const d of [147,405])for(let i=0;i<2;i++)rect(sign*(L-d),-140+side*(11+i*4),26,2.2,4.15,white);
      if(close)for(let i=0;i<3;i++)rect(sign*(L-210+i*18),-140+side*(4+i),100,1.4,4.05,[.15,.16,.17]);
    }
    // Two digits read from each approach, reciprocal headings.
    const number=String(ends[sign<0?0:1]).padStart(2,'0');
    for(let j=0;j<2;j++){
      const bits=[63,6,91,79,102,109,125,7,127,111][Number(number[j])];
      const cx=sign*(L-76),cz=-140-sign*(j-.5)*13;
      [[-13,0],[ -6.5,4],[6.5,4],[13,0],[6.5,-4],[-6.5,-4],[0,0]].forEach(([dx,dz],i)=>{
        if(bits&(1<<i))rect(cx+sign*dx,cz-sign*dz,dz?13:2.5,dz?2.5:10,4.17,white);
      });
    }
    for(let x=-L;x<=L;x+=50){
      lamp(x,4.6,-140+sign*25,2.5,1.05,2.5,Math.abs(x)>L-300?[1,.72,.24]:[1,.97,.86]);
      if(Math.abs(x)<L-50)lamp(x,4.6,24+sign*14,2,1,2,[.13,.45,1]);
    }
    for(let j=-5;j<=5;j++)lamp(sign*L,4.75,-140+4*j,2,1.5,2,[.11,1,.56]);
  }
  rect(0,24,2*L-160,1.1,4.08,gold);
  for(let x=-L+115;x<L-100;x+=54)rect(x,-140,28,1.05,4.18,white);
  rect(0,125,2*hall+113,1,4.15,gold);
  for(const {x} of gates){
    rect(x,171,1,92,4.15,gold);rect(x,216,13,1.1,4.15,gold);
    for(const j of [-1,1])rect(x+j*25,188,.6,79,4.14,white);
  }
  // Service lanes lead to the hangar doors and parking bays.
  for(const x of [-hall-44,-hall-121,hall+103,hall+143]){
    rect(x,154,.88,108,4.15,gold);
    rect(x,195,11,.8,4.16,gold);
    for(const side of [-1,1])rect(x+side*17,176,.52,55,4.16,white);
  }
  rect(0,100,2*(hall+143),.84,4.14,gold);
  for(let lane=0;lane<2;lane++){
    const x=lane===0?-hall-88:hall+74;
    for(let j=0;j<7;j++)stripe(x,151+6*j,x+9,155+6*j,.67,4.14,white);
  }
  if(!close){
    // At orbital distances several lamps fall into the same pixel.
    // Use dim continuous lines for the light carried by each row.
    for(const side of [-1,1]){
      lamp(0,5,-140+side*25,2*L,1,9,[.56,.53,.42]);
      lamp(0,5,24+side*14,2*L-84,1,6,[.1,.26,.55]);
      lamp(side*L,5,-140,14,1.5,57,[.07,.79,.46]);
    }
    lamp(0,4.4,168,2*hall,1,70,[.21,.17,.11]);
  }
  const yard=a.length/VX;
  // Apron lights and a small baggage train outside the sheds.
  for(const side of [-1,1]){
    const u=side*(hall+75);
    for(let i=0;i<4;i++){
      const z=166+i*6;
      boxAt(u,5.12,z,2.8,1.6,4.6,i?steel:gold);
      boxAt(u,6.18,z,2.6,.55,4.5,white);
      if(close)for(const s of [-1,1])boxAt(u+s*1.31,4.55,z,.54,1,3.3,dark);
    }
  }
  for(let i=0;i<=gates.length;i++){
    const x=-hall+i*56;
    boxAt(x,13,226,.46,18,.46,steel);
    boxAt(x,22,226,4,.9,1.2,dark);
    lamp(x,21.8,225.2,3.8,.8,.65,[.92,.83,.61]);
    for(let j=0;j<12;j++){
      const edge=t=>[x+39*Math.cos(t*Math.PI/6),4.23,195+43*Math.sin(t*Math.PI/6)];
      pv(lights,[x,4.23,195],[0,1,0],[.26,.21,.146]);
      for(const v of [edge(j+1),edge(j)])pv(lights,v,[0,1,0],[0,0,0]);
    }
  }
  // A glazed concourse with a folded canopy, landside check-in hall
  // and individual boarding bridges. The gates face the parallel taxiway.
  const roof=15+f.size*2;
  boxAt(0,9,255,2*hall,10,38,steel);
  boxAt(0,roof-4,255,2*hall+1,7,39,glass);
  boxAt(0,roof,255,2*hall+5,1.7,44,trim);
  boxAt(0,roof+1,255,2*hall+3,1,42,silver);
  boxAt(0,roof*.5+4,286,hall*1.3,roof,31,silver);
  boxAt(0,roof+4,286,hall*1.3+4,1.2,35,white);
  for(let x=-hall;x<hall;x+=14){
    boxAt(x,roof*.5+2,235,1.1,roof-4,1.6,white);
    lamp(x+7,roof-4,235.3,11,3,.5,[.86,.62,.34]);
    if(close){
      quad([x,roof+1.6,233],[x+7,roof+4,233],[x+7,roof+4,276],[x,roof+1.6,276],white);
      quad([x+7,roof+4,233],[x+14,roof+1.6,233],[x+14,roof+1.6,276],[x+7,roof+4,276],silver);
    }
  }
  // An octagonal control room with outward-sloping glass and a gallery.
  const tx=hall+46,tz=221,H=40+f.size*8;
  boxAt(tx,9,tz,27,10,24,steel);
  lathe(a,[[6,11,silver],[4.4,H-9,silver],[4.4,H-9,trim],[10,H-4,trim],[11,H-4,steel],
    [11,H-3,steel],[8,H-3,glass],[10,H+4,glass],[11,H+4,white],[11,H+5,white],[4,H+6,steel]],[tx,0,tz],8);
  for(let i=0;i<8;i++){
    const u=Math.cos(i*Math.PI/4),v=Math.sin(i*Math.PI/4);
    tube(a,[tx+8*u,H-3,tz+8*v],[tx+10*u,H+4,tz+10*v],.25,white,4);
  }
  lathe(lights,[[8.8,H-.5,[.32,.65,.86]],[9.42,H+1.5,[.32,.65,.86]]],[tx,0,tz],8,[false,false]);
  boxAt(tx,H+11,tz,.74,12,.74,red);
  lamp(tx,H+17,tz,1.5,1.4,1.5,[1,.08,.03]);
  // Two hangars with barrel roofs and sliding doors.
  for(const x of [-hall-44,-hall-121]){
    boxAt(x,13,245,68,18,67,silver);
    boxAt(x,12,211,57,16,2,dark);
    boxAt(x,21,210,68,2.2,3,trim);
    for(let j=-3;j<=3;j++)boxAt(x+j*8,11.8,209.8,7.6,15,.5,j===0&&x<-hall-80?dark:steel);
    for(let j=0;j<12;j++){
      const point=(t,z)=>[x-34*Math.cos(t*Math.PI/12),22+9*Math.sin(t*Math.PI/12),z];
      quad(point(j,211),point(j,279),point(j+1,279),point(j+1,211),j%3===1?[.53,.6,.64]:silver);
      for(const z of [211,279]){
        const p=point(j,z),q=point(j+1,z);
        for(const v of [[x,22,z],p,q])pv(a,v,[0,0,z===211?-1:1],silver);
      }
    }
    lamp(x,20,208.4,52,.85,.4,[1,.69,.32]);
  }
  for(const x of [hall+104,hall+143]){
    boxAt(x,11,261,35,14,61,steel);
    boxAt(x,18,261,37,1,63,white);
    boxAt(x,12,230,28,11,1,dark);
  }
  // Parked passenger jets. Loft the nose and swept-up tail around
  // the cabin axis. Scale the wing, engine pods and gear together.
  gates.forEach(({x,k},index)=>{
    const colour=liveries[(index+f.seed)%liveries.length];
    const p=(u,y,z)=>[x+k*u,4+k*y,214+k*(z-22)];
    const b=(u,y,z,w,h,d,c)=>boxAt(...p(u,y,z),k*w,k*h,k*d,c);
    const rod=(u,v,r,c)=>tube(a,p(...u),p(...v),k*r,c,close?10:6,true);
    const stations=[[-22,.18,6],[-17,1.08,5.35],[-12,1.95,4.8],[13,2.06,4.8],
      [16.5,1.87,4.73],[18.7,1.49,4.45],[20.7,.87,4.16],[22,.06,4.08]];
    const count=close?14:8;
    for(let i=1;i<stations.length;i++){
      const v=(s,j)=>p(s[1]*Math.cos(2*Math.PI*j/count),s[2]+s[1]*Math.sin(2*Math.PI*j/count),s[0]);
      for(let j=0;j<count;j++){
        const low=Math.sin(2*Math.PI*(j+.5)/count),s=stations[i-1],t=stations[i];
        const c=low<-.58?colour:i===5&&low>.2&&low<.92?glass:white;
        quad(v(s,j),v(s,j+1),v(t,j+1),v(t,j),c);
      }
    }
    for(const side of [-1,1]){
      const w=(u,y,z)=>p(side*u,y,z);
      // Swept wings, upturned tips and horizontal stabilisers.
      quad(w(1,4.1,6),w(19,5.6,-5),w(19,5.6,-7),w(1,4.1,-4),silver);
      quad(w(1,4.1,6),w(1,3.6,5.9),w(19,5.4,-5),w(19,5.6,-5),steel);
      quad(w(19,5.6,-5),w(19.8,7.9,-6.4),w(19.8,8,-7.4),w(19,5.6,-7),colour);
      quad(w(0,6,-14),w(7,6.6,-19.2),w(7,6.6,-21),w(0,6,-19),white);
      b(7*side,3.9,1.7,.7,2.2,2.6,steel);
      rod([7*side,2.69,.2],[7*side,2.69,4.9],1.36,colour);
      rod([7*side,2.69,4.9],[7*side,2.69,5.24],1.37,silver);
      rod([7*side,2.69,5.24],[7*side,2.69,5.31],1.09,dark);
      if(close){
        for(let j=-11;j<=14;j++)b(side*2.01,5.29,j,.16,.48,.49,glass);
        b(side*2.02,4.24,13,.18,2.32,1.2,silver);
        b(side*3,2.1,-3,.45,3,.5,steel);
        rod([side*2.5,.76,-3],[side*3.6,.76,-3],.76,dark);
      }
    }
    quad(p(0,6,-11),p(0,14,-18),p(0,14,-21),p(0,6,-20),colour);
    if(close){
      b(0,1.8,14,.37,3,.38,steel);
      rod([-.46,.57,14],[.46,.57,14],.57,dark);
      for(const side of [-1,1])quad(p(side*.035,9,-16),p(side*.035,11,-17.6),p(side*.035,11,-20.3),p(side*.035,9,-20),white);
    }
    const gateZ=214-9*k;
    boxAt(x+13,8.6,(236+gateZ)/2,4.2,3.4,236-gateZ,silver);
    boxAt(x+8,8.6,gateZ,12,3.5,4,white);
    boxAt(x+13,6.3,gateZ,1.7,4.6,1.9,dark);
    lamp(x+13,9,gateZ-2.15,3,.88,.4,[.95,.61,.28]);
    if(close){
      boxAt(x-15,5.2,214,3,2.4,7,white);
      boxAt(x-15,6,211,3.1,.88,2.3,glass);
      boxAt(x-15,6.6,214,2,.5,2,gold);
    }
  });
  return {body:makeMesh(a),lights:makeMesh(lights),deck,deckN,yard};
}
let AIRPORT_FX=true,airportCache,airportGL;
function drawAirport(camW,draw,nightCities){
  if(!AIRPORT_FX||len(camW)>TELLUS.R+80000)return;
  const cpf=toPF(TELLUS,camW,simT);
  for(const f of airportCache??=airportSites()){
    const d=len(sub(cpf,f.o));if(d>=80000)continue;
    const close=d<(airportGL?.close?8200:7100);
    if(airportGL?.site!==f||airportGL.close!==close){
      airportGL?.body.free();airportGL?.lights.free();
      airportGL={site:f,close,...airportMesh(f,close)};
    }
    const th=bodyTheta(TELLUS,simT),scale=1-sstep(65000,80000,d);
    const axis=v=>mul(rotY(v,th),scale),up=rotY(f.u,th);
    // Leave room for the height change as the terrain loses octaves.
    const h=f.h+(f.far-f.h)*sstep(2000,10200,d),p=mul(up,TELLUS.R+h-4);
    const M=mat4(axis(f.X),axis(f.u),axis(f.Z),sub(p,camW));
    draw(airportGL.body,M,p);
    const sunY=dot(up,SUN),night=1-sstep(-.1,.08,sunY);
    if(close&&quality==='high'&&sunY>.14)apronShadow(airportGL,M,sunY);
    if(night>0)nightCities.push([airportGL.body,M,night*.76],[airportGL.lights,M,night*7]);
    return;
  }
}

// ==== HARBOURS BEGIN
// Surveyed stretches of coast in each city's tangent frame. Z points
// offshore. A site's fixed heading keeps both quays parallel to land.
function harbourSites(){
  const R=TELLUS.R,sites=[];
  for(const [seed,dx,dz,yaw,size] of [
    [709830456,-1724,996,2.66902,0], // Kaos Beach
    [773568808,509,-755,-.9432,1],   // Alal
    [322422652,3439,4733,1.4591,2],  // Oshav
    [845197494,1671,-965,-.24449,1], // Lois
    [390802731,1946,3510,.62016,2],  // Paan
    [356981014,-5287,5670,1.83725,2],// Lyal Bay
    [578382399,-1006,-289,-2.93562,0],// Goral Beach
    [934762343,613,-2139,-1.68243,0] // Isdun Springs
  ]){
    const c=CITIES.find(v=>v.seed===seed);if(!c)continue;
    const east=v=>norm(cross([0,1,0],v)),e=east(c.u);
    const u=norm(add(mul(c.u,R),add(mul(e,dx),mul(cross(e,c.u),dz)))),o=mul(u,R),a=east(u);
    const Z=add(mul(a,Math.cos(yaw)),mul(cross(a,u),Math.sin(yaw))),X=cross(u,Z);
    sites.push({name:c.name,seed,size,u,o,X,Z});
  }
  return sites;
}

// All dimensions in metres. Share the same dock edges, ship stations
// and crane rails between the close and distant meshes.
function harbourPlan(f){
  const w=150+58*f.size,ships=[{x:f.size===2?-86:0,z:325,k:[.76,.93,1][f.size],dir:1}];
  if(f.size===2)ships.push({x:156,z:320,k:.62,dir:-1});
  const arms=[[-1,1],[1,-1]].map(([side,hand])=>{
    const x=side*(w+125),z=402+25*f.size;
    const end=side*94+(f.seed%2?46:-46);
    let land=-28;
    while(land>-124&&terrainH(add(f.o,add(mul(f.X,x),mul(f.Z,land))))<2.5)land-=8;
    return [[x,land],[x,z-60],[x+hand*78,z+40],[end,z+40]];
  });
  return {w,ships,arms};
}
// ==== HARBOURS END
function harbourMesh(f,close){
  const a=[],lights=[],R=rng(f.seed+806),{w,ships,arms}=harbourPlan(f),size=f.size;
  const dark=[.105,.14,.17],steel=[.3,.36,.4],stone=[.42,.42,.4],rim=[.68,.66,.6],white=[.85,.84,.77];
  const red=[.79,.19,.1],gold=[.98,.63,.13],glass=[.095,.22,.29,4],pale=[.64,.69,.71];
  const paint=[red,[.11,.48,.52],[.22,.36,.52],[.68,.34,.19],gold,white,[.25,.43,.37],[.54,.21,.16]];
  const crane=[gold,red,[.13,.52,.58]][f.seed%3];
  const block=(x,y,z,l,h,b,c)=>box(a,[x,y,z],l/2,h/2,b/2,c);
  const bar=(p,q,r,c)=>tube(a,p,q,r,c,5);
  const lamp=(x,y,z,l,h,b,c)=>box(lights,[x,y,z],l/2,h/2,b/2,c);
  const amber=[1,.68,.32],cool=[.68,.86,1];
  const face=(p,q,r,s,c)=>{
    const n=norm(cross(sub(q,p),sub(r,p)));
    for(const v of [p,q,r,p,r,s])pv(a,v,n,c);
  };
  // Causeway rises from the beach and meets the yard at deck level.
  function ramp(x,z){return [x,1.2+(z+48)*2.8/122,z]}
  face(ramp(-19,-48),ramp(-19,74),ramp(19,74),ramp(19,-48),steel);
  for(const x of [-19,19]){
    face([x,-3,-48],ramp(x,-48),ramp(x,74),[x,-3,74],stone);
    if(close)bar(ramp(x,-48),ramp(x,74),.68,rim);
  }
  block(0,.5,187,w*2,6.96,230,steel);
  const deck=a.length/VX;
  face([-w,4,72],[-w,4,302],[w,4,302],[w,4,72],[.48,.47,.435]);
  if(close)for(let z=-35;z<68;z+=12)bar(ramp(0,z),ramp(0,z+6),.26,white);
  block(0,3.9,302,w*2,.8,1.7,rim);
  for(const side of [-1,1]){
    block(w*side,3.9,187,1.6,.65,230,rim);
    block(w*.5*side,3.9,72,w-1,.6,1.6,rim);
  }
  // Bent rubble arms and tapered entry lights. Vary the exposed
  // stone without changing the layout when switching detail levels.
  const rubble=rng(f.seed+12);
  arms.forEach((path,index)=>{
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],l=Math.hypot(u-x,v-z),phi=Math.atan2(v-z,u-x);
      rbox(a,[(x+u)/2,-.9,(z+v)/2],l/2+3.6,2.9,10,stone,phi);
      rbox(a,[(x+u)/2,2.35,(z+v)/2],l/2+1.8,.65,5.6,rim,phi);
      if(close)for(let t=0;t<l;t+=5.5)for(const j of [-1,1]){
        const b=j*(8+3*rubble()),grey=.27+.23*rubble();
        rbox(a,[x+((u-x)*t-(v-z)*b)/l,.3+rubble(),z+((v-z)*t+(u-x)*b)/l],3.5,1.2+rubble(),2.8,[grey,grey*.98,grey*.92],phi+rubble());
      }
    }
    const [x,z]=path.at(-1),c=index?red:[.09,.48,.34];
    lathe(a,[[6,1,steel],[6,4,steel],[3,4,white],[2.5,9,white],[2.5,9,c],[2.1,14,c],[3,14,dark],[3,15,dark],[1.6,15,white],[1.6,18,white],[2,18,c],[.15,20,c]],[x,0,z],10);
    lamp(x,16.6,z,3.6,2.8,3.6,index?[1,.06,.025]:[.08,1,.52]);
  });
  // Container stacks. The distant version replaces a whole stack
  // with a single box. Both versions use the same colour sequence.
  function stack(x,y,z,h,k){
    const c=paint[Math.floor(R()*paint.length)];
    if(!close){block(x,y+1.35*k*h,z,12*k,2.7*k*h,2.48*k,c);return}
    for(let i=0;i<h;i++){
      const col=i&&i%2?paint[(paint.indexOf(c)+3)%paint.length]:c;
      block(x,y+(i+.5)*2.7*k,z,12*k,2.61*k,2.45*k,col);
    }
  }
  // Dark bays, cross aisles and a central road along the causeway.
  const yard=a.length/VX,cols=size+2;
  for(const side of [-1,1])for(let col=0;col<cols;col++){
    const base=side*(45+col*58);
    for(let j=0;j<3;j++){
      const z=163+j*34;
      block(base,4.035,z,52,.07,20,[.29,.285,.27]);
      for(let i=0;i<4;i++)for(let row=0;row<5;row++){
        if(R()<.14)continue;
        stack(base+(i-1.5)*12.45,4.1,z+(row-2)*3,1+Math.floor(R()*(size+2)),1);
      }
      if(close)block(base,4.06,z+11,51,.12,.32,gold);
    }
  }
  if(close){
    for(let x=-w+6;x<w;x+=12){
      block(x,4.11,253,6,.22,.35,white);
      block(x,1.8,303,1.8,4.7,1.25,dark);
      block(x,4.7,300,1.5,1.5,1.4,gold);
    }
    for(let z=81;z<245;z+=12)block(0,4.09,z,.4,.18,6,white);
    for(const z of [264,294])block(0,4.12,z,2*w,.24,1,dark);
    for(const x of [-12,12])block(x,4.07,156,.36,.14,160,white);
  }
  // Two loading sheds with ridges, skylights and recessed doors.
  for(const side of [-1,1]){
    const x=side*(w*.41),l=w*.55,lo=x-l/2,hi=x+l/2;
    block(x,4.12,110,l+5,.24,49,steel);
    block(x,11,110,l,14,41,pale);
    for(const j of [-1,1]){
      const z=110+j*22;
      face([lo-1,18,z],[lo-1,23,110],[hi+1,23,110],[hi+1,18,z],j===1?steel:[.44,.51,.54]);
      if(close)for(let i=lo+9;i<hi-5;i+=14){
        block(i,9,110+20.6*j,8,10,.5,dark);
        block(i,15,110+20.7*j,9,.6,.6,rim);
        lamp(i,15.4,110+21*j,5,.6,.4,amber);
        bar([i,18.2,z],[i,23.2,110],.3,pale);
      }
    }
    for(const u of [lo,hi])face([u,18,89],[u,23,110],[u,18,131],[u,17,110],pale);
  }
  for(const side of [-1,1])for(const z of [96,124]){
    const x=(w-21)*side,h=23+size*4;
    lathe(a,[[12,4,steel],[12,6,steel],[12,6,white],[12,h-3,white],[12,h-3,red],[12,h,red],[11.8,h,pale],[1,h+1,pale]],[x,0,z],close?18:9);
  }
  // Hull stations run from the transom to the bow. Flare the hull
  // above a red boot stripe, with the bridge just aft of the cargo.
  for(const {x,z,k,dir} of ships){
    const p=(u,y,v)=>[x+u*k*dir,y*k,z+v*k];
    const b=(u,y,v,l,h,d,c)=>block(...p(u,y,v),l*k,h*k,d*k,c);
    const hull=size===1?[.1,.33,.36]:[.09,.18,.29];
    const stations=[[-111,12],[-98,18],[-80,19],[68,19],[86,16],[103,8],[115,.6]];
    const lines=[[-8,.7],[2,.93],[11,1],[12,1]];
    for(let i=1;i<stations.length;i++){
      const [u,w0]=stations[i-1],[v,w1]=stations[i];
      for(const s of [-1,1])for(let j=1;j<lines.length;j++){
        const [y0,a0]=lines[j-1],[y1,a1]=lines[j];
        face(p(u,y0,w0*s*a0),p(v,y0,w1*s*a0),p(v,y1,w1*s*a1),p(u,y1,w0*s*a1),[null,red,hull,rim][j]);
      }
      face(p(u,12,-w0),p(u,12,w0),p(v,12,w1),p(v,12,-w1),steel);
    }
    for(const [u,r] of [stations[0],stations.at(-1)])for(let j=1;j<lines.length;j++){
      const [y0,a0]=lines[j-1],[y1,a1]=lines[j];
      face(p(u,y0,-r*a0),p(u,y1,-r*a1),p(u,y1,r*a1),p(u,y0,r*a0),j===1?red:hull);
    }
    for(let i=0;i<11;i++)for(let j=-5;j<=5;j++){
      const h=2+Math.floor(R()*3),v=p(-55+i*12.7,12,j*3);
      stack(v[0],v[1],v[2],h,k);
    }
    b(-78,22,0,21,20,25,white);
    b(-77,32,0,18,3,38,white);
    b(-77,34,0,17,2.5,34,glass);
    b(-77,35.7,0,19,1.1,37,white);
    b(-96,22,0,9,20,12,red);b(-96,32,0,9,4,12,dark);
    b(-77,41,0,1,10,1,white);b(-77,44,0,1,1,8,white);
    b(97,17,0,.8,10,.8,rim);
    if(close)for(let i=0;i<4;i++)b(-78,16+i*4,0,21.2,1.4,25.3,glass);
    lamp(...p(-77,34,0),17.2*k,1.3*k,34.2*k,amber);
    lamp(...p(-77,46,0),1.4,1.4,1.4,red);
    // Portal frames on two rails. Cables hold the seaward jib and
    // the counterweight, with a suspended spreader over each hold.
    for(const offset of (k<.7?[12]:size===2?[-40,16,65]:[-28,48])){
      const cx=x+dir*k*offset;
      for(const j of [-1,1]){
        const u=cx+j*10;
        for(const v of [264,294]){
          block(u,6,v,7,3.5,3,dark);
          bar([u,7,v],[cx+j*6,49,v],1.75,crane);
          if(close)bar([u,12,v],[cx-j*6,46,v],.57,crane);
        }
        bar([u,8,264],[u,8,294],1.45,crane);
        bar([cx+j*6,49,264],[cx+j*5,80,291],1.22,crane);
        bar([cx+j*6,49,294],[cx+j*5,80,291],1.4,crane);
        for(const v of [242,321,353])bar([cx+j*5,79,291],[cx+j*4,50,v],.36,steel);
        block(cx+j*4,49,297,2.2,3.1,118,crane);
        if(close){
          for(let q=0;q<11;q++)bar([cx+j*4,50+q%2*3,240+q*10],[cx+j*4,53-q%2*3,250+q*10],.42,crane);
          block(cx+j*4,53,296,.8,.8,114,crane);
          bar([cx+j*3,49,z],[cx+j*3,30,z],.18,dark);
        }
      }
      block(cx,79,291,12,3,3,crane);
      block(cx,51,247,13,8,14,white);
      block(cx,47,z,12,3,6,steel);
      block(cx,29.5,z,12,1.4,3,gold);
      block(cx,46,301,6,5,5,glass);
      lamp(cx,81,291,2,1,2,[1,.1,.04]);
      lamp(cx,46,301,6.1,1.8,5.1,cool);
    }
  }
  // Pools fade to black at the rim so the additive pass leaves the
  // pavement untouched there. Lights use the city's dusk threshold.
  for(const side of [-1,1])for(let i=0;i<=size+1;i++){
    const x=side*(27+i*(w-45)/(size+1));
    for(const z of [141,248]){
      block(x,17,z,.8,26,.8,steel);
      block(x,30,z,6,1.5,2,dark);
      lamp(x,29.6,z,6.2,1.2,2.2,cool);
      for(let j=0;j<12;j++){
        const edge=t=>[x+22*Math.cos(t*Math.PI/6),4.26,z+22*Math.sin(t*Math.PI/6)];
        pv(lights,[x,4.26,z],[0,1,0],[.29,.21,.13]);
        for(const v of [edge(j+1),edge(j)])pv(lights,v,[0,1,0],[0,0,0]);
      }
    }
    for(let z=90;z<302;z+=24)lamp(side*(w-1),4.65,z,1.7,.9,1.7,amber);
  }
  return {deck,yard,body:makeMesh(a),lights:makeMesh(lights)};
}

// Reuse the ship's planar-shadow pass. Mark just the flat apron in
// stencil, then project the yard and cranes onto it in one draw. Each
// covered pixel is darkened once, even where several shadows overlap.
function apronShadow(mesh,M,sunY){
  const u=PMESH.u,X=M.slice(0,3),Y=M.slice(4,7),Z=M.slice(8,11),base=M.slice(12,15);
  const slant=mul(sub(SUN,mul(Y,sunY)),1/sunY);
  const plane=madd(base,Y,4.26);
  gl.depthMask(false);gl.enable(gl.STENCIL_TEST);gl.colorMask(false,false,false,false);
  gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
  gl.uniformMatrix4fv(u.uM,false,mat4(X,Y,Z,madd(base,Y,.26)));
  gl.uniform1f(u.uShadow,.48*sstep(.14,.36,sunY));
  gl.drawArrays(gl.TRIANGLES,mesh.deck,mesh.deckN||6);
  gl.colorMask(true,true,true,true);gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.ZERO);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.uniformMatrix4fv(u.uM,false,mat4(X,mul(slant,-1),Z,madd(plane,slant,4)));
  gl.drawArrays(gl.TRIANGLES,mesh.yard,mesh.body.n-mesh.yard);
  gl.uniform1f(u.uShadow,0);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);
  gl.clear(gl.STENCIL_BUFFER_BIT);gl.depthMask(true);
}
let HARBOUR_FX=true,harbourCache,harbourGL;
function drawHarbour(camW,draw,nightCities){
  if(!HARBOUR_FX||len(camW)>TELLUS.R+80000)return;
  const cpf=toPF(TELLUS,camW,simT);
  for(const f of harbourCache??=harbourSites()){
    const d=len(sub(cpf,f.o));if(d>=80000)continue;
    // The sites are more than 160 km apart. Retain only the current
    // terminal, and give the detail switch a little hysteresis.
    const close=d<(harbourGL?.close?6500:5500);
    if(harbourGL?.site!==f||harbourGL.close!==close){
      harbourGL?.body.free();harbourGL?.lights.free();
      harbourGL={site:f,close,...harbourMesh(f,close)};
    }
    const th=bodyTheta(TELLUS,simT),scale=1-sstep(65000,80000,d);
    const axis=v=>mul(rotY(v,th),scale),p=fromPF(TELLUS,f.o,simT);
    const M=mat4(axis(f.X),axis(f.u),axis(f.Z),sub(p,camW));
    draw(harbourGL.body,M,p);
    const sunY=dot(rotY(f.u,th),SUN),night=1-sstep(-.1,.08,sunY);
    if(close&&quality==='high'&&sunY>.14)apronShadow(harbourGL,M,sunY);
    if(night>0)nightCities.push([harbourGL.body,M,night*.61],[harbourGL.lights,M,night*6]);
    return;
  }
}

// ==== WIND SITES BEGIN
// Surveyed patches of dry ground. Offsets in the anchor city's tangent
// frame keep these landmarks fixed as the city grows through its eras.
function windSites(){
  const farms=[],R=TELLUS.R;
  for(const [seed,dx,dz,yaw,half] of [
    [709830456,-5585,-5585,.62,2], // Kaos Beach
    [336770928,11838,11838,0,2],   // Kamar
    [340718124,14998,-4873,2.12,1],// Quelka Heights
    [356911972,14913,3580,.62,2],  // Alven
    [845197494,6853,9433,1.31,1],  // Lois
    [578382399,-6466,-3963,0,1],   // Goral Beach
    [622212584,-6672,2764,2.12,2]  // Selhav
  ]){
    const c=CITIES.find(k=>k.seed===seed);if(!c)continue;
    const east=v=>norm(cross([0,1,0],v)),e=east(c.u);
    const u=norm(add(mul(c.u,R),add(mul(e,dx),mul(cross(e,c.u),dz)))),o=mul(u,R),a=east(u);
    const X=add(mul(a,Math.cos(yaw)),mul(cross(a,u),Math.sin(yaw))),Z=cross(X,u),towers=[];
    // Two staggered rows, dimensions and rotor phases shared with windGround.
    for(let j=0;j<2;j++)for(let i=-half;i<=half;i++){
      const pf=norm(add(o,add(mul(X,346*i+134*j),mul(Z,532*j)))),h=terrainH(pf);
      towers.push({p:mul(pf,R+h),h,phase:i*1.87+j*.73});
    }
    if(towers.every(t=>t.h>5))farms.push({name:c.name,u,o,X,Z,half,towers});
  }
  return farms;
}
// ==== WIND SITES END
let WIND_FX=true,FRINGE_FX=true,windCache,windMeshes;
function windNear(camW){
  if(!WIND_FX||len(camW)>TELLUS.R+22000)return null;
  const cpf=toPF(TELLUS,camW,simT);
  for(const f of windCache??=windSites()){
    const d=len(sub(cpf,f.o));if(d>=21500)continue;
    const local=f.o.map((x,i)=>x-Math.round(cpf[i]/1000)*1000);
    return {f,local,scale:1-sstep(15500,21500,d),spin:(simT*1.12)%(2*Math.PI)};
  }
  return null;
}
function makeWindMeshes(){
  const tower=[],rotor=[],chalk=[.79,.81,.8],shade=[.5,.55,.56],slate=[.11,.19,.21],tip=[.84,.105,.035];
  lathe(tower,[[4.7,-4,shade],[4.7,.7,shade],[3.1,.7,shade],[3.1,.7,slate],[2.9,5,slate],
    [2.9,5,shade],[2.85,6,shade],[2.85,6,chalk],[1.65,88.5,chalk]],[0,0,0],16);
  box(tower,[0,2.2,-3],.77,1.5,.18,shade);
  for(const y of [31,60,87])lathe(tower,[[3-.015*y,y,shade],[3-.015*y,y+.22,shade]],[0,0,0],16,[false,false]);
  box(tower,[0,90,1],2.1,1.95,5.45,chalk);
  box(tower,[0,92.1,3.7],1.8,.23,2,shade);
  box(tower,[0,90,6.48],1.65,1.1,.08,slate);
  for(const x of [-2.11,2.11])box(tower,[x,89.9,3],.05,.29,3.4,slate);
  tube(tower,[0,90,-4],[0,90,-6],1.44,slate,12);
  tube(rotor,[0,0,1.3],[0,0,-1.6],2.1,chalk,16,true);
  tube(rotor,[0,0,-1.6],[0,0,-2.1],1.48,shade,16,true);
  // Loft three swept blades. The thick circular root flattens and
  // twists into a narrow airfoil, with a painted tip on both faces.
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3,c=Math.cos(a),s=Math.sin(a);
    let last;
    for(const [r,w,t,b] of [[1,1,1,0],[4,1,1,0],[9,2.05,.6,-.45],[22,1.68,.34,-.1],[41,1,.17,.85],[46,.65,.1,1.4],[47,.03,.02,1.8]]){
      const ring=[];
      for(let k=0;k<8;k++){
        const u=k*Math.PI/4,h=Math.cos(u)*w,x=b+h;
        ring.push([c*x+s*r,c*r-s*x,Math.sin(u)*t+h*.33*(1-r/47)]);
      }
      if(last)for(let k=0;k<8;k++){
        const j=(k+1)%8,A=last[k],B=ring[k],D=last[j],N=norm(cross(sub(B,A),sub(D,A)));
        for(const p of [A,B,D,B,ring[j],D])pv(rotor,p,N,r>41?tip:chalk);
      }
      last=ring;
    }
  }
  return [makeMesh(tower),makeMesh(rotor)];
}
function drawWind({f,scale,spin},camW,draw){
  const [tower,rotor]=windMeshes??=makeWindMeshes(),th=bodyTheta(TELLUS,simT);
  const axis=v=>mul(rotY(v,th),scale),X=axis(f.X),Y=axis(f.u),Z=axis(f.Z);
  for(const t of f.towers){
    const p=fromPF(TELLUS,t.p,simT),base=sub(p,camW),a=spin+t.phase,c=Math.cos(a),s=Math.sin(a);
    draw(tower,mat4(X,Y,Z,base),p);
    draw(rotor,mat4(add(mul(X,c),mul(Y,-s)),add(mul(X,s),mul(Y,c)),Z,add(base,add(mul(Y,90),mul(Z,-6)))),p);
  }
}

// ==== CITY PLAN BEGIN
// The streets are not stored: the ground shader (cityG in SKY_FS) finds them again from the same rules, so every number
// and formula marked (=GLSL) below has its twin there. A grid city: blocks of CITY_P m turned by ga, every sixth street an
// avenue. An old core: plan = world + cityWarp(world) (a smooth bend of ±CITY_WA/2 m), then rings CITY_SP m apart in
// rho = r + CITY_RA·sin(r/CITY_RL + ph), each cut into sectors at cityCut. What a block is (cells: its class and how
// far out it lies) is drawn here with the dice and handed to the shader as a small table.
const CITY_MAX=16000,CITY_P=125,CITY_SP=150,CITY_WA=700,CITY_WF=1/2200,CITY_RA=45,CITY_RL=260,CITY_CLS={out:0,cbd:1,inner:2,sub:3,park:4,ind:5,old:6};
const cityH2=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};   // (=GLSL ciH)
const cityN=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),a=cityH2(xi,yi),b=cityH2(xi+1,yi),c=cityH2(xi,yi+1),d=cityH2(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};   // (=GLSL ciN)
function cityWarp(x,z,ox){const f=(u,v)=>.6*cityN(u+ox,v)+.4*cityN(u*2.1+5.3+ox,v*2.1),a=CITY_WF;return[CITY_WA*(f(x*a+3.1,z*a)-.5),CITY_WA*(f(x*a,z*a+7.7)-.5)]}   // (=GLSL ciW)
const cityNs=(k,Ru)=>{const rm=(k+.5)*CITY_SP;return Math.max(5,Math.floor(6.2832*rm/(rm<.15*Ru?70:130)+.5))};   // sectors in ring k (=GLSL)
const cityCut=(k,q,ns)=>(q+(cityH2(k*13+5,((q%ns)+ns)%ns)-.5)*.7)/ns*6.2832,cityOff=k=>6.2832*cityH2(k,911);   // where sector q of ring k starts, before the ring's own turn (=GLSL)
const CITY_SPOKE=[[.2,9],[1.05,9],[1.7,.55],[2.75,9],[3.5,.7],[4.45,9],[5.35,.5]],CITY_BLVD=[[.13,40],[.45,45]];   // boulevards: (angle past a0, how far out in Ru), and the two ring roads (radius in Ru, width) (=GLSL)
function cityPlan(c,o){
  const R=rng(c.seed),B=[],U=[],rows=[],lay=o.lay,e=Math.min(2,Math.max(0,o.era||0)),gh=o.gh||(()=>0),L3=a=>e<1?a[0]+(a[1]-a[0])*e:a[1]+(a[2]-a[1])*(e-1);
  const popK=Math.min(1,Math.max(0,Math.log(c.pop/2e4)/Math.log(60))),cap=L3([170,280,440])*(.12+.88*popK),towerK=L3([.4,1,1.6])*(.2+.8*popK),Ru=c.rad*L3([.72,.88,1]);
  const lo=Math.min(60,cap*.5),midK=.4+.6*popK,ox=(c.seed%100)*3.7,E=Math.ceil(3.7*Ru/100)*100;
  const fb=(x,y)=>.5*cityN(x+ox,y)+.3*cityN(x*2.1+5.3+ox,y*2.1)+.2*cityN(x*4.3+ox,y*4.3+9.1);
  const pick=a=>a[R()*a.length|0],cl=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2),CL=a=>a.map(cl);
  const STONE=CL(['#b9b4a8','#a8a296','#c4bfb3','#b5afa3','#a39d92']),GLA=CL(['#5d7286','#6f7d74','#8a8f96','#4f5f70','#5a4a3c','#3a4046']),GLB=CL(['#5d7286','#4c6378','#7d93a6','#6f8a96','#9aa4ac','#4f6b62','#2e353c','#6b5a48','#b9c2c8','#8a7a66','#3c4a44','#c8c4bc']);
  const BRICK=CL(['#8f5e4a','#a0705a','#c2b8a4','#b4ab9c','#9d9a92','#b98f72']),SHED=CL(['#a9adb0','#b7b2a6','#9fa6a8']),OLD=CL(['#b8a88c','#c4b394','#a99a80','#b59f86','#9e8f78']),COURT=CL(['#d3c7ae','#cbbd9f','#c6b89c','#bfae94']);
  const LOW=cl('#c9c4b8'),POD=cl('#9c988f'),STACK=cl('#8a7c70'),SLAB=cl('#cfcac0'),CATH=cl('#a39a88'),MID=cl('#b0aba1');
  // Reuse the residential palette membership so the extra detail
  // consumes no random numbers and the underlying plan is unchanged.
  // Keep generating the same random plan through rejected blocks. Only
  // the draw list changes. Stacked floors share the ground floor's lift.
  let blocked=false,lift=0;
  function foundation(x,z,w,d,h,a,y){
    const cs=.5*Math.cos(a),sn=.5*Math.sin(a);
    let lo=y,hi=y;
    for(const i of [-1,1])for(const j of [-1,1]){
      const v=gh(x+i*w*cs-j*d*sn,z+i*w*sn+j*d*cs);
      if(v==null)return null;
      lo=Math.min(lo,v);hi=Math.max(hi,v);
    }
    if(hi-lo>.4*Math.hypot(w,d))return null;
    const rise=Math.max(0,hi-y-h+3);
    return rise>3?null:rise;
  }
  const add=(x,z,w,d,h,a,col,g=0,up=0)=>{
    if(blocked)return;
    const y=gh(x,z);if(y==null)return;
    if(o.fringe){
      if(!up)lift=foundation(x,z,w,d,h,a,y);
      if(lift==null)return;
    }
    const home=col===LOW||BRICK.includes(col)||OLD.includes(col)||COURT.includes(col);
    B.push({x,z,y:y+up+lift,w,d,h,a,c:col,g,home,top:up+h});
  };
  // a tower: glass from the 1980s; a tall one steps back twice and may carry a mast
  const glassP=Math.min(.62,Math.max(0,(e-.3)/1.4));
  const tower=(x,z,w,d,h,a)=>{const gs=R()<glassP,col=gs?pick(e<1.5?GLA:GLB):pick(STONE),g=gs?.6+.4*R():.15*R();
    if(h>90&&R()<(gs?.35:.85)){const k1=.55+.15*R(),k2=.84+.08*R();add(x,z,w,d,h*k1,a,col,g);add(x,z,w*.74,d*.74,h*(k2-k1),a,col,g,h*k1);add(x,z,w*.46,d*.46,h*(1-k2),a,col,g,h*k2);
      if(h>200&&R()<.6)add(x,z,2.5,2.5,h*.14,a,STACK,0,h)}
    else add(x,z,w,d,h,a,col,g)};
  // land use at a point (both layouts): the centre, parks, industry along a line through the city, inner blocks, sprawl
  const ia=R()*6.2832,inx=Math.cos(ia),inz=Math.sin(ia),ioff=(R()-.5)*.5*Ru,iw=Math.min(1600,.22*Ru);
  // (Q649) not a disc: the city reaches further along some bearings than others (arms and bays: three waves round the
  // compass, each turned at random), a wide noise frays it, and it keeps to its plain: ground above the centre's counts
  // as further out (300 m up is half a radius), ground below it a little nearer
  const lob=[2,3,5].map(n=>[n,R()*6.2832]),shp=a=>(1+.2*Math.cos(lob[0][0]*(a-lob[0][1]))+.13*Math.cos(lob[1][0]*(a-lob[1][1]))+.08*Math.cos(lob[2][0]*(a-lob[2][1])))/1.02,h0=gh(0,0)||0;
  const lu=(x,z,cbd)=>{const r=Math.hypot(x,z);if(r>1.85*Ru)return['out',2];const y=gh(x,z);if(y==null)return['out',2];
    const t=r/(Ru*shp(Math.atan2(z,x)))+(fb(x/3200,z/3200)-.5)*.6+Math.min(1,r/(.25*Ru))*Math.max(-.08,Math.min(.6,(y-h0)/600));
    if(t>1)return['out',t];if(t<cbd)return['cbd',t];
    if(fb(x/700+11,z/700)>.7)return['park',t];
    if(t>.35&&t<.97&&Math.abs(x*inx+z*inz-ioff)<iw&&fb(x/1800+3,z/1800)>.52)return['ind',t];
    if(t<.4)return['inner',t];
    if(t>.8&&fb(x/420+31,z/420)<.3+.5*(t-.8)/.2)return['out',t];   // the edge frays in patches
    return['sub',t]};
  if(o.survey){const phase=lay==='grid'?0:R()*6.2832;return{lu,phase,angle:R()*(lay==='grid'?1.5708:6.2832)}}
  let cells,par;
  const cell=(i,j,k,t,rad,x,z)=>{
    if(o.fringe){
      // Reject a steep whole block together with its paving and tree rows.
      // Use two perpendicular 64 m baselines and leave shorelines open.
      const a=gh(x-32,z),b=gh(x+32,z),c=gh(x,z-32),d=gh(x,z+32);
      blocked=a==null||b==null||c==null||d==null||Math.hypot(b-a,d-c)>64*(k==='sub'?.32:.48);
      if(blocked)return;
    }
    const n=(j*cells.w+i)*2;cells.d[n]=CITY_CLS[k];cells.d[n+1]=Math.max(1,Math.min(255,Math.round(t*200)));U.push(x,z,rad);
  };
  // Pick short groups of homes on the existing garden lots. Use the
  // block hash instead of advancing the generator that places towers.
  const hamlet=(i,j,t)=>o.fringe&&!blocked&&t<.9&&cityH2(i+17,j+ox)<Math.min(.72,1800/(Ru/125)**2)*(.96-t)*1.7;
  if(lay==='grid'){
    const ga=R()*1.5708,cs=Math.cos(ga),sn=Math.sin(ga),P=CITY_P,M=Math.ceil(Ru*1.85/P),toW=(gx,gz)=>[gx*cs-gz*sn,gx*sn+gz*cs];
    cells={w:2*M,h:2*M,d:new Uint8Array(8*M*M)};par=[ga,M,0];
    for(let i=-M;i<M;i++)for(let j=-M;j<M;j++){
      const sx0=i%6===0?18:7,sz0=j%6===0?18:7,bx0=i*P+sx0,bz0=j*P+sz0,bw=P-sx0-7,bd=P-sz0-7,[wx,wz]=toW(bx0+bw/2,bz0+bd/2);   // (=GLSL) the block inside its streets
      const[k,t]=lu(wx,wz,.13);if(k==='out')continue;cell(i+M,j+M,k,t,.75*P,wx,wz);
      // Set trees back from kerbs on residential blocks. The centre of
      // each row sits on the block's side, parallel to its street.
      if(!blocked&&(k==='inner'||k==='park'||k==='sub'&&t<.8)){
        rows.push(...toW(bx0+bw/2,bz0+1.35),cs,sn,...toW(bx0+1.35,bz0+bd/2),-sn,cs);
        if(k==='park')rows.push(wx,wz,cs,sn);
      }
      if(k==='park')continue;
      if(k==='sub'){if(R()<.04+.55*Math.max(0,(.72-t)/.32)){const w=30+R()*40,d=18+R()*30;add(...toW(bx0+bw/2+(R()-.5)*(bw-w),bz0+bd/2+(R()-.5)*(bd-d)),w,d,6+R()*(t<.55?12:7),ga,R()<.5?LOW:pick(BRICK))}
        else if(hamlet(i,j,t)){
          const row=cityH2(i,j+42)<.5?0:2;
          for(let b=0;b<5;b++){
            const v=cityH2(b+(i+M)*31,row+(j+M)*31),f=v*37.3%1;
            if(v>1.25-t*.75)continue;
            add(...toW(bx0+(b+.5)*19,bz0+(row+.5)*27+(f-.5)*6),9+5*f,10+6*(v*91.7%1),5+4*f,ga,BRICK[Math.floor(v*BRICK.length)]);
          }
        }
      }
      else if(k==='cbd'){const L=bw/2;for(let a=0;a<2;a++)for(let b=0;b<2;b++){const[x,z]=toW(bx0+a*L+L/2,bz0+b*(bd/2)+bd/4),r=Math.hypot(x,z);
          const pt=Math.min(.95,towerK*(.12+.75*Math.exp(-((r/(.13*Ru))**2))));
          if(R()<pt){const h=lo+(cap-lo)*Math.pow(R(),1.8)*(.35+.65*Math.exp(-((r/(.09*Ru))**2))),f=24+R()*20;tower(x,z,f,f*(.8+R()*.5),Math.max(.75*lo,h),ga);add(x,z,L*.9,bd/2*.9,7+R()*7,ga,POD)}
          else add(x,z,L*.85,bd/2*.85,(18+R()*30)*midK,ga,pick(STONE),.1)}}
      else if(k==='inner'){const L=bw/3;for(let a=0;a<3;a++)for(let b=0;b<2;b++){if(R()>.85)continue;const[x,z]=toW(bx0+a*L+L/2,bz0+b*bd/2+bd/4);
          const tall=R()<.05*Math.min(1,e)*popK;add(x,z,L*.8,bd/2*.8,tall?40+R()*55:(9+R()*20)*(.6+.4*popK),ga,tall?SLAB:pick(BRICK))}}
      else if(k==='ind'){const n=1+(R()<.5);for(let q=0;q<n;q++){const w=40+R()*40,d=30+R()*35,[x,z]=toW(bx0+w/2+R()*(bw-w),bz0+d/2+R()*(bd-d));add(x,z,w,d,8+R()*7,ga,pick(SHED))}
        if(R()<.15*(1-e/2.2)){const[x,z]=toW(bx0+bw*.92,bz0+bd*.08);add(x,z,5,5,(55+R()*25)*(.5+.5*popK),ga,STACK)}}}
    if(o.fringe){
      // A slope can leave a tower on a one-block island. Flood the
      // street grid, then trim tiny disconnected pockets from every
      // layer using the same block table the ground shader reads.
      const {w,d}=cells,seen=new Uint8Array(w*w),group=[];
      for(let start=0;start<seen.length;start++){
        if(!d[start*2]||seen[start])continue;
        group.length=0;group.push(start);seen[start]=1;
        for(let a=0;a<group.length;a++){
          const id=group[a];
          for(const j of [id-w,id+w,id-1,id+1]){
            if(!d[j*2]||seen[j]||Math.abs(j%w-id%w)>1)continue;
            seen[j]=1;group.push(j);
          }
        }
        if(group.length<6)for(const id of group)d[2*id]=d[2*id+1]=0;
      }
      const kept=(x,z)=>d[2*((M+Math.floor((z*cs-x*sn)/P))*w+M+Math.floor((x*cs+z*sn)/P))];
      let n=0;
      for(const b of B)if(kept(b.x,b.z))B[n++]=b;
      B.length=n;
      for(const [list,stride] of [[U,3],[rows,4]]){
        n=0;
        for(let i=0;i<list.length;i+=stride)if(kept(list[i],list[i+1])){
          for(let k=0;k<stride;k++)list[n++]=list[i+k];
        }
        list.length=n;
      }
    }
  }
  else{
    // an old city grows from its core outward along old roads. Building in plan space (even rings), each point is carried
    // back to the world through the bend's inverse (un: the bend is a contraction, so stepping converges)
    const un=(px,pz)=>{let x=px,z=pz;for(let i=0;i<9;i++){const w=cityWarp(x,z,ox);x=px-w[0];z=pz-w[1]}return[x,z]};
    const ph=R()*6.2832,rOf=rho=>{let r=rho;for(let i=0;i<10;i++)r=rho-CITY_RA*Math.sin(r/CITY_RL+ph);return r};
    const SP=CITY_SP,K=Math.ceil(Ru*1.85/SP),a0=R()*6.2832;cells={w:cityNs(K,Ru)+2,h:K+1,d:null};cells.d=new Uint8Array(cells.w*cells.h*2);par=[a0,K,ph];
    const spokes=CITY_SPOKE.map(([a,r1])=>({a:(a+a0)%6.2832,r1:r1*Ru})),bds=CITY_BLVD.map(([r,w])=>({r:r*Ru,w}));
    const bizA=a0+.9,bizR=.33*Ru,bx=bizR*Math.cos(bizA),bz=bizR*Math.sin(bizA),bizRad=.075*Ru*(1.3-.3*popK)*(.55+.45*Math.min(1,e));   // the tower district (plan space): a few blocks in 1960, grown by 1985
    const onRoad=(x,z,m)=>{const r=Math.hypot(x,z),a=Math.atan2(z,x);for(const p of spokes){if(r>p.r1)continue;const da=Math.abs(((a-p.a)%6.2832+9.4248)%6.2832-3.1416);if(da*r<18+m&&r>60)return true}
      for(const b of bds)if(Math.abs(r-b.r)<b.w/2+m)return true;return false};
    for(let k=1;k<K;k++){const h0=k*SP+6,h1=(k+1)*SP-6,hm=(h0+h1)/2,r0=rOf(h0),r1=rOf(h1),rm=rOf(hm),ns=cityNs(k,Ru),off=cityOff(k);
      for(let q=0;q<ns;q++){const s0=cityCut(k,q,ns)+off+3.5/rm,s1=cityCut(k,q+1,ns)+off-3.5/rm,am=(s0+s1)/2,X0=rm*Math.cos(am),Z0=rm*Math.sin(am),[x,z]=un(X0,Z0);
        let[kk,t]=lu(x,z,.12);if(kk==='out')continue;
        const inBiz=Math.hypot(X0-bx,Z0-bz)<bizRad;if(inBiz)kk='cbd';else if(kk==='cbd')kk='old';
        const arc=(s1-s0)*rm;cell(q,k,kk,t,.6*Math.max(arc,r1-r0),x,z);if(kk==='park'){if(!blocked&&!onRoad(X0,Z0,50))rows.push(x,z,-Math.sin(am),Math.cos(am));continue}
        // a building at (radius rr, angle aa) of the plan, w along the ring and d across it, turned with the bend
        const put=(rr,aa,w,d,h,col,j=0,g=0,tw=false)=>{const X=rr*Math.cos(aa),Z=rr*Math.sin(aa);if(onRoad(X,Z,Math.max(w,d)/2))return;const[px,pz]=un(X,Z),[qx,qz]=un(X-8*Math.sin(aa),Z+8*Math.cos(aa)),an=Math.atan2(qz-pz,qx-px)+j;
          if(tw)tower(px,pz,w,d,h,an);else add(px,pz,w,d,h,an,col,g)};
        if(kk==='old'){if(rm<70)continue;const m=Math.max(2,Math.round(arc/26));for(let i=0;i<m;i++)for(let b=0;b<2;b++){if(R()<.12)continue;
            put(r0+(b+.5)*(r1-r0)/2+(R()-.5)*10,s0+(i+.5)*(s1-s0)/m,arc/m*(.6+.35*R()),(r1-r0)/2*(.55+.35*R()),(8+R()*14)*(.7+.3*popK),pick(OLD),(R()-.5)*.5)}}
        else if(kk==='inner'){const m=Math.max(1,Math.round(arc/(70+60*R())));for(let i=0;i<m;i++){const aa=s0+(i+.5)*(s1-s0)/m,w=arc/m*.92,col=pick(COURT),h=(15+R()*11)*(.6+.4*popK);
            if(R()<.025)put(rm,aa,9,9,(32+R()*30)*(.6+.4*popK),CATH);else if(R()<.1)put(rm,aa,w*.9,(r1-r0)*.8,h,col);else{
              if(!blocked&&w>80&&!onRoad(rm*Math.cos(aa),rm*Math.sin(aa),48))rows.push(...un(rm*Math.cos(aa),rm*Math.sin(aa)),-.7*Math.sin(aa),.7*Math.cos(aa));
              put(r1-14,aa,w,24,h,col);put(r0+14,aa,w,24,h+(R()-.5)*6,col)}}}   // perimeter blocks round a courtyard, now and then one solid block or a church tower
        else if(kk==='cbd'){for(let i=0;i<2;i++){const aa=s0+(i+.5)*(s1-s0)/2,d2=Math.hypot(rm*Math.cos(aa)-bx,rm*Math.sin(aa)-bz);
            if(R()<towerK*.75)put(rm,aa,26+R()*18,26+R()*16,Math.max(.75*lo,lo+(cap-lo)*Math.pow(R(),1.6)*(.4+.6*Math.exp(-((d2/(bizRad*.6))**2)))),null,0,0,true);
            else put(rm,aa,arc/2*.8,(r1-r0)*.7,(14+R()*20)*midK,MID,0,.1)}}
        else if(kk==='sub'){if(R()<.03+.5*Math.max(0,(.72-t)/.32))put(rm,am,Math.min(arc*.7,30+R()*30),Math.min((r1-r0)*.7,18+R()*20),6+R()*9,R()<.5?LOW:pick(COURT))
          else if(arc>64&&hamlet(q,k,t)){
            const rr=cityH2(q+1,k)<.5?r0+19:r1-19;
            for(let i=0;i<3;i++)put(rr,am+(i-1)*19/rm,12,13,5+4*cityH2(q+i,k),COURT[i]);
          }
        }
        else if(kk==='ind'){put(rm,am,Math.min(arc*.8,90),(r1-r0)*.7,8+R()*7,pick(SHED));if(R()<.12*(1-e/2.2))put(r0+20,s0+.2*(s1-s0),5,5,(55+R()*25)*(.5+.5*popK),STACK)}}}
    blocked=false;
    // the slab estates (1960 on): two rows of four along a ring, where the ground is sprawl; and the cathedral with its spire
    for(let q=0,n=Math.round(1+3*popK);q<n;q++){const a=a0+2.1+q*1.37,k=Math.round(Ru*(.56+.12*R())/SP),h0=k*SP+6,h1=(k+1)*SP-6,o2=(R()-.5)*.3;
      for(let i=0;i<8;i++){const rr=rOf(i<4?h0+26:h1-26),aa=a+(i%4-1.5)*150/rr,X=rr*Math.cos(aa),Z=rr*Math.sin(aa),[px,pz]=un(X,Z),[qx,qz]=un(X-8*Math.sin(aa),Z+8*Math.cos(aa));
        add(px,pz,110,14,(e>.5?30+R()*20:24+R()*12)*(.6+.4*popK),Math.atan2(qz-pz,qx-px)+o2,SLAB)}}
    {const[cx,cz]=un(0,0),k=.6+.4*popK;add(cx,cz,62*k,22*k,28*k,a0,CATH);add(cx+22*k*Math.cos(a0),cz+22*k*Math.sin(a0),10*k,10*k,95*k,a0,CATH)}}
  B.sort((p,q)=>q.top-p.top);if(B.length>CITY_MAX)B.length=CITY_MAX;
  return{B,U,rows,cells,par,ox,E,Ru,cap,lay}}
// ==== CITY PLAN END
// which layout a city takes: its country's (the school's region: Cape, Coastal and Mountain build grids, Steppe,
// Arsenal and Isle old cores), one city in six the other way, so a country isn't one kind of city
function cityLay(c){const s=c.power&&typeof schoolOf==='function'?schoolOf(c.power.i):c.seed%6,g=s===0||s===3||s===4;return(rng(c.seed+77)()<.17?!g:g)?'grid':'radial'}
// the era a city is drawn in: the world's date (the program's day), 12.5 years an era, in quarter steps so a city is
// rebuilt every three years at most; CITY_ERA pins it (reference views)
let CITY_ERA=null,CITY_FX=true;   // CITY_FX false: the old scatter of boxes (A/B)
let CITY_DETAIL=true;   // reference views can switch off the foundations and facade detail
let HOUSING_FX=true;   // pitched roofs, residential finishes, trees and street lighting
// ==== ORBITAL CITY LIGHTS BEGIN
// The world texture's B channel indexes a 128 px local map in A. Each
// tile covers four city radii. R and G keep their planet-wide mip chains.
// Reuse the plan's district rules without spawning any buildings. The
// coarse outline represents the mature city on level ground. The surface
// shader clips coasts, and nearby flights get the era's actual streets.
function cityLightTiles(d,W,H,cities,planetR){
  const tx=Math.PI*planetR/H,N=128,cols=W/N;
  const centres=new Float32Array(cities.length*4);
  for(let id=0;id<cities.length&&id<cols*(H/N);id++){
    const c=cities[id],lat=Math.asin(c.u[1]),lon=Math.atan2(c.u[2],c.u[0]),E=4*c.rad;
    centres.set([...c.u,E],4*id);
    const cx=(lon/(2*Math.PI)+.5)*W,cy=(lat/Math.PI+.5)*H;
    // A coarse texel may touch two towns. Give it to the nearer centre.
    const r=E*.5/tx,cs=Math.cos(lat),rx=r/Math.max(.05,cs);
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(H-1,cy+r);y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){
      const k=4*(y*W+(x+W)%W)+2;
      if(d[k]){
        const p=cities[d[k]-1].u,dx=Math.atan2(p[2],p[0])/(2*Math.PI)*W+W*.5-x-.5,dy=(Math.asin(p[1])/Math.PI+.5)*H-y-.5;
        if(Math.hypot((dx-W*Math.round(dx/W))*cs,dy)<Math.hypot((x+.5-cx)*cs,y+.5-cy))continue;
      }
      d[k]=id+1;
    }
    const lay=cityLay(c),grid=lay==='grid',plan=cityPlan(c,{lay,era:2,survey:true});
    const ca=Math.cos(plan.angle),sa=Math.sin(plan.angle),ox=(id%cols)*N,oy=Math.floor(id/cols)*N;
    const light=rng(c.seed+217),gain=.48+.52*Math.min(1,c.pop/1e6);
    const spokes=CITY_SPOKE.map(([a,stop])=>[Math.cos(a),Math.sin(a),stop*c.rad]);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const x=((i+.5)/N-.5)*E,z=((j+.5)/N-.5)*E,r=Math.hypot(x,z);
      if(r>1.75*c.rad)continue;
      const [kind,t]=plan.lu(x,z,grid?.13:.12);
      if(kind==='out')continue;
      // Major grid avenues, or ring roads and spokes. At this scale a
      // texel is a neighbourhood, so give each road a filtered width.
      const a=ca*x+sa*z,b=ca*z-sa*x,period=CITY_P*6;
      let road=grid?Math.min(Math.abs(a-period*Math.round(a/period)),Math.abs(b-period*Math.round(b/period))):
        Math.min(Math.abs(r-.13*c.rad),Math.abs(r-.45*c.rad));
      if(!grid)for(const [cs,sn,stop] of spokes)if(r<stop&&a*cs+b*sn>0)road=Math.min(road,Math.abs(a*sn-b*cs));
      const avenue=Math.max(0,1-road/(E/N*.95)),core=Math.max(0,1-t);
      const v=kind==='park'?.004:(.018+.12*core*core+.21*avenue+.22*(kind==='cbd'))*(.15+light()**2*1.65);
      d[4*((oy+j)*W+ox+i)+3]=Math.min(255,Math.round(255*gain*v));
    }
  }
  return centres;
}
// ==== ORBITAL CITY LIGHTS END
let CITY_CENTRES;
const CITY_TEX=makeCityTexture();
function cityEra(){if(CITY_ERA!=null)return CITY_ERA;const y=typeof PROG!=='undefined'&&PROG&&PROG.day?PROG.day/YEAR_D:0;return Math.min(2,Math.floor(y/12.5*4)/4)}
// Four walls and a roof with two ridge vertices (42 vertices per instance), drawn in one call per city, with
// its place, size, turn, colour and glass in three vec4s. A box sinks a little into the ground under it (more for a wide
// one: the ground is not flat) and drops with the planet's curve, as the old boxes did.
const CITY_VS=`#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aA;layout(location=3) in vec4 aB;layout(location=4) in vec4 aC;
uniform mat4 uVP,uM;uniform float uFc,uCityDetail,uHousing;out vec3 vP,vL,vNl,vN,vQ;out vec4 vC;flat out vec4 vB;out float vY;
void main(){vec3 l=aP*aB.xyz;
 // Only base boxes have a negative floor offset. Extend their lower edge
 // into a steep bank without moving roofs, upper setbacks or windows.
 if(aP.y==0.&&aB.w<16.)l.y-=uCityDetail*length(aB.xz);
 // A house has a negative glass flag. Fold the top along its longer
 // axis. The ridge shortens at either end, leaving two triangular hips.
 vec3 normal=aN;
 if(aN.y>.5){
  float sd=fract(aB.w),span=min(aB.x,aB.z),run=min(.45*span,8.);
  float rise=aC.a<0.&&sd>.23?min(5.2,span*(.105+.11*sd))*uHousing:0.;
  mat2 rot=aB.x>aB.z?mat2(1.):mat2(0.,1.,-1.,0.);
  vec2 size=vec2(max(aB.x,aB.z),span);
  if(aP.y>1.)size.x-=2.*run;
  l=vec3(0.,aB.y+(aP.y-1.)*rise,0.);l.xz=rot*(aP.xz*size);
  normal.xz=rot*(aN.xz*rise/vec2(run,.5*span));
 }
 float c=cos(aA.w),s=sin(aA.w);vec3 p=vec3(c*l.x-s*l.z,l.y,s*l.x+c*l.z)+aA.xyz,n=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z);
 vec4 w=uM*vec4(p,1.);vP=w.xyz;vL=l;vNl=aN;vN=mat3(uM)*n;vC=aC;vB=aB;vY=l.y;vQ=vec3(p.x,l.y+floor(aB.w)-16.,p.z);gl_Position=uVP*w;gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*uFc-1.)*gl_Position.w;}`;
// Walls: floors of 3.4 m and bays of 3.2 m, a window in each (wider on a glass tower); under a pixel they become their
// mean. Glass reflects the sky or the ground and glints when the sun's reflection meets the eye. Roofs: a parapet's
// rim and plant boxes. At night (uNight) a share of the windows is lit, each building its own share. Last, the air
// between the eye and the wall, as the sky shader's scatter() gives the ground behind it, in closed form (the sun's
// light the same along the path): without it a city 40 km off stood out of its own haze.
const CITY_FS=`#version 300 es
precision highp float;in vec3 vP,vL,vNl,vN,vQ;in vec4 vC;flat in vec4 vB;in float vY;out vec4 o;
uniform mat4 uM;uniform vec3 uSun,uSky,uGnd,uCam,uSh;uniform float uCityDetail,uHousing,uLit,uNight,uPR,uAR;uniform sampler2D uCiT,uTrL;
const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6);const float BM=5e-6,HR=${TELLUS.H.toFixed(1)},HM=${(TELLUS.H*1200/5600).toFixed(1)},SUNI=22.;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 trL(float r,float mu){if(r>=uAR)return vec3(1.);float H=sqrt((uAR-uPR)*(uAR+uPR)),rho=sqrt(max((r-uPR)*(r+uPR),0.)),c=(uAR-r)*(uAR+r),s=sqrt(max(c+r*r*mu*mu,0.));   // as SKY_FS's
 float d=mu>=0.?c/max(r*mu+s,1e-3):s-r*mu,dn=uAR-r,dx=rho+H,xm=clamp((d-dn)/max(dx-dn,1e-3),0.,1.),xr=rho/H;
 return texture(uTrL,vec2(.5/256.+xm*(255./256.),.5/64.+xr*(63./64.))).rgb*smoothstep(-rho/r-.005,-rho/r,mu);}
void main(){vec3 n=normalize(vN),V=normalize(-vP),up=normalize(uM[1].xyz),P=vP+uCam,sT=trL(max(length(P),uPR+1.),dot(P,uSun)/length(P)),sun=5.*sT*uLit,col;float ndl=max(dot(n,uSun),0.),sd=fract(vB.w),g=max(0.,vC.a);
 // the other buildings' shadows: six samples toward the sun over the city's heights (uCiT, r; uSh = the square's side,
 // on, a texel), from 1.6 texels out so a wall is not shaded by its own footprint
 vec3 sv=transpose(mat3(uM))*uSun;if(uSh.y>.5&&sv.y>.03&&ndl>0.){float ct=sv.y/max(length(sv.xz),1e-3),reach=min(1200.,max(480.-vQ.y,30.)/ct);vec2 dir=normalize(sv.xz);float s=1.;
  for(int i=1;i<=6;i++){float f=float(i)/6.,dS=reach*f*f+1.6*uSh.z,hh=textureLod(uCiT,(vQ.xz+dir*dS)/uSh.x+.5,0.).r*510.;s=min(s,1.-smoothstep(0.,4.+.1*dS*ct,hh-vQ.y-dS*ct));}
  sun*=s;}
 if(vNl.y>.5){vec2 q=vL.xz,hs=.5*vB.xz;float fw=max(fwidth(q.x),fwidth(q.y)),e=min(hs.x-abs(q.x),hs.y-abs(q.y)),rim=1.-smoothstep(.5,.9+fw,e);
  vec2 cq=floor(q/5.+sd*9.);float pl=step(.82,h21(cq+sd))*step(2.,e)*(1.-smoothstep(.6,2.5,fw));
  vec3 rc=mix(mix(vec3(.05,.05,.055),vec3(.32,.32,.31),step(.72,h21(vec2(sd,7.)))*g),vC.rgb,.3)*(1.-.35*rim)*(1.-.4*pl);
  if(vC.a<0.&&uHousing>.5){
   // Tile, slate and weathered metal. Dim the eaves and pick out
   // courses or standing seams only when individual rows resolve.
   float pick=fract(sd*27.13),pitch=step(.23,sd);
   vec3 tile=pick<.33?vec3(.245,.071,.036):pick<.54?vec3(.145,.062,.036):
             pick<.78?vec3(.047,.063,.077):pick<.91?vec3(.09,.124,.115):vec3(.19,.164,.133);
   vec2 along=vB.x>vB.z?q:q.yx;
   float panel=pick<.54?along.y*2.8:along.x*1.3;
   float grain=(1.-smoothstep(.08,.47,fwidth(panel)))*(fract(panel)-.5);
   vec3 slope=tile*(.82+.34*fract(sd*43.)+.26*grain)*(1.-.46*rim);
   rc=mix(rc*(.68+.62*pick),slope,pitch);
  }
  col=rc*(sun*ndl+.6*uSky);}
 else{float uu=abs(vNl.x)>.5?vL.z:vL.x,fl=vY/3.4+sd,u=uu/3.2+sd*7.,fw=max(fwidth(fl),fwidth(u));
  float wy=mix(.4,.16,g),wx=mix(.34,.07,g),m=step(wy,fract(fl))*step(wx,fract(u))*step(1.2,vY/3.4),cov=(1.-wy)*(1.-wx),far=smoothstep(.15,.6,fw),mf=mix(m,cov,far);
  float ao=mix(.55,1.,smoothstep(0.,14.,vY));vec3 amb=.3*(uGnd+uSky)*ao,wall=vC.rgb*(sun*ndl+amb);
  vec3 Rr=reflect(-V,n);float fr=.05+.95*pow(1.-max(dot(V,n),0.),5.);
  vec3 env=mix(uGnd,uSky*1.3,smoothstep(-.15,.3,dot(Rr,up)))*ao,glass=mix(vec3(.02,.025,.03),vC.rgb*.35,g)*(sun*ndl+amb)+env*(fr+.12*g)+sun*pow(max(dot(Rr,uSun),0.),180.)*1.2;
  float detail=uCityDetail*(1.-far),foundation=uCityDetail*(1.-smoothstep(0.,3.,vY));
  // Floor slabs, recessed glazing, mullions and occasional blinds. Fade
  // the narrow features before they start to break up in the distance.
  if(detail>0.){
    vec2 pane=(fract(vec2(u,fl))-vec2(wx,wy))/(1.-vec2(wx,wy));
    float roll=h21(floor(vec2(u,fl))+sd*113.);
    float fine=detail*(1.-smoothstep(.035,.14,fw));
    float bar=1.-smoothstep(.012,.026+fw,abs(pane.x-.5));
    float blind=step(.74,roll)*smoothstep(.42,.48,pane.y+.35*fract(roll*32.));
    float reveal=smoothstep(.0,.12,min(pane.x,1.-pane.y));
    glass=mix(glass,wall*.58,bar*fine*.83+blind*detail*.16);
    glass*=1.-detail*(.12+.26*(1.-reveal)+.18*roll);
    wall*=1.-fine*.32*(1.-smoothstep(.015,.05+fw,abs(fract(fl)-wy*.73)));
    m*=(1.-bar*fine)*(1.-.6*blind*detail);
  }
  wall=mix(wall,wall*.56,foundation);
  col=mix(wall,glass,mf*(1.-foundation));
  if(vC.a<0.&&uHousing>.5){
    // Paired sashes, a recessed entry with a lintel and a masonry base.
    // Use height above the lot, independent of the buried foundation.
    float height=vQ.y,mid=abs(uu),edge=abs(fract(u)-(.5+.5*wx));
    float fine=1.-smoothstep(.07,.38,fw);
    float jamb=1.-smoothstep(.29,.33+fw,edge);
    float ledge=1.-smoothstep(.018,.05+fw,abs(fract(fl)-wy));
    col=mix(col,wall*1.23,fine*ledge*jamb*.65);
    float plinth=1.-smoothstep(.5,.6+fw,height);
    col=mix(col,wall*.68,plinth*fine);
    float door=max(mid-1.05,height-2.75),frame=1.-smoothstep(.25,.32+fw,door);
    vec3 wood=mix(wall*.83,wall*vec3(.21,.19,.16),1.-smoothstep(.0,.08+fw,door));
    wood+=vec3(.28,.15,.056)*uNight*step(2.1,height)*step(door,0.);
    col=mix(col,wood,frame*fine);
    m*=1.-frame*fine;
  }
  float lp=.05+.3*h21(vec2(sd,3.)),lit=step(h21(floor(vec2(fl,u))+sd*91.),lp),band=cov*lp*(.3+1.4*h21(floor(vec2(fl,u)/vec2(3.,5.))+sd*37.));   // from mid range: floors lit in bands
  vec3 bulb=mix(vec3(1.,.66,.36),mix(vec3(1.,.49,.2),vec3(.66,.82,1.),smoothstep(.26,.89,sd)),uCityDetail);
  col+=(bulb*mix(mix(m*lit,band,far),cov*lp,smoothstep(1.,4.,fw))*mix(1.6,1.05,uCityDetail)*(1.-foundation)+vec3(1.,.6,.25)*vC.rgb*.25*exp(-abs(vY)/7.))*uNight;}
 float hp=max(length(P)-uPR,0.),hc=max(length(uCam)-uPR,0.),d=length(vP),xR=(hc-hp)/HR,xM=(hc-hp)/HM;
 float odR=d*exp(-hp/HR)*(abs(xR)<1e-3?1.:(1.-exp(-xR))/xR),odM=d*exp(-hp/HM)*(abs(xM)<1e-3?1.:(1.-exp(-xM))/xM);
 vec3 tau=BR*odR+BM*1.1*odM,tr=exp(-tau);float mu=-dot(V,uSun),gg=.76,pR=3./(16.*3.14159)*(1.+mu*mu),pM=3./(8.*3.14159)*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
 vec3 ins=SUNI*sT*uLit*(BR*pR*odR+BM*pM*odM)*(1.-tr)/max(tau,vec3(1e-7));
 o=vec4(max(col*tr+ins,vec3(0.)),1.);}`;
let PCITY=null,CITY_BOX=null;const CITY_I=new Map();
function cityProg(){if(PCITY)return PCITY;PCITY=mkProg(CITY_VS,CITY_FS);const a=[],F=(n,q)=>{for(const i of[0,1,2,0,2,3])a.push(...q[i],...n)};
  // Roof ridge along x. The vertex shader turns it for deeper lots.
  const A=[-.5,1,-.5],B=[-.5,1,.5],C=[.5,1,.5],D=[.5,1,-.5],L=[-.5,2,0],R=[.5,2,0];
  F([0,1,-1],[A,L,R,D]);F([0,1,1],[L,B,C,R]);
  for(const v of [A,B,L])a.push(...v,-1,1,0);
  for(const v of [D,R,C])a.push(...v,1,1,0);
  for(const[nx,nz]of[[1,0],[-1,0],[0,1],[0,-1]]){const tx=-nz*.5,tz=nx*.5,cx=nx*.5,cz=nz*.5;F([nx,0,nz],[[cx-tx,0,cz-tz],[cx+tx,0,cz+tz],[cx+tx,1,cz+tz],[cx-tx,1,cz-tz]])}
  CITY_BOX=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,CITY_BOX);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return PCITY}
// the city's texture for the ground shader (cityG) and the buildings' shadows, N×N over the plan's square E: r = the
// buildings' heights (2 m a step, each box's footprint, the tallest wins), a = where the city's blocks are (a disc a
// block), both read filtered; g, b = the table of blocks (class, how far out), read by block number with texelFetch
function cityTex(P,N){const d=new Uint8Array(N*N*4),s=N/P.E,h=N/2,C=P.cells,cl=v=>v<0?0:v>N-1?N-1:v;
  for(const b of P.B){const cs=Math.cos(b.a),sn=Math.sin(b.a),hw=b.w/2+.5/s,hd=b.d/2+.5/s,ex=Math.abs(cs)*hw+Math.abs(sn)*hd,ez=Math.abs(sn)*hw+Math.abs(cs)*hd,v=Math.min(255,Math.round(b.top/2));
    for(let j=cl(Math.floor((b.z-ez)*s+h));j<=cl(Math.ceil((b.z+ez)*s+h));j++)for(let i=cl(Math.floor((b.x-ex)*s+h));i<=cl(Math.ceil((b.x+ex)*s+h));i++){
      const dx=(i+.5-h)/s-b.x,dz=(j+.5-h)/s-b.z;if(Math.abs(cs*dx+sn*dz)>hw||Math.abs(cs*dz-sn*dx)>hd)continue;const o=(j*N+i)*4;if(d[o]<v)d[o]=v}}
  for(let q=0;q<P.U.length;q+=3){const x=P.U[q],z=P.U[q+1],rr=P.U[q+2];
    for(let j=cl(Math.floor((z-rr)*s+h));j<=cl(Math.ceil((z+rr)*s+h));j++)for(let i=cl(Math.floor((x-rr)*s+h));i<=cl(Math.ceil((x+rr)*s+h));i++){const dx=(i+.5-h)/s-x,dz=(j+.5-h)/s-z;if(dx*dx+dz*dz<rr*rr)d[(j*N+i)*4+3]=255}}
  for(let j=0;j<C.h;j++)for(let i=0;i<C.w;i++){const o=(j*N+i)*4,n=(j*C.w+i)*2;d[o+1]=C.d[n];d[o+2]=C.d[n+1]}
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);return t}
// Small towns use the same atlas on both presets. Only rebuild on a quality
// change if the requested resolution differs from the cached one.
function cityTexSize(E){return E<=12000||typeof quality!=='undefined'&&quality==='low'?1024:2048}
function cityInst(c){const era=cityEra(),lay=cityLay(c),fringe=typeof FRINGE_FX!=='undefined'&&FRINGE_FX,
  roads=typeof roadsFor==='function'?roadsFor(c):null,key=lay+era+(fringe?'f':'')+(roads?'r'+roads.key:''),old=CITY_I.get(c);
  if(old&&old.key===key&&old.N===cityTexSize(old.E))return old;
  if(old){old.free();CITY_I.delete(c)}cityProg();
  const ex=norm(cross(Math.abs(c.u[1])<.9?[0,1,0]:[1,0,0],c.u)),ez=cross(ex,c.u),R0=mul(c.u,TELLUS.R);
  const gh=(x,z)=>{const h=terrainH(norm(add(R0,add(mul(ex,x),mul(ez,z)))));return h<1?null:h-(x*x+z*z)/(2*TELLUS.R)};
  const P=cityPlan(c,{lay,era,gh,fringe});
  if(roads)reserveRoads(P,roads,c,ex,ez);
  const B=P.B,n=B.length,d=new Float32Array(n*12),tops=new Float32Array(n),Rs=rng(c.seed+3);
  // (a box stands where its ground is seen: the ground's point is further out by its height over the planet's radius)
  B.forEach((b,i)=>{const sink=Math.min(8,1.5+.06*Math.max(b.w,b.d))*(b.top>b.h+.01?0:1),k=1+b.y/TELLUS.R;d.set([b.x*k,b.y-sink,b.z*k,b.a,b.w,b.h+sink,b.d,Math.floor(b.top-b.h-sink+16)+Rs()*.98+.01,b.c[0],b.c[1],b.c[2],b.home?-1:b.g],i*12);tops[i]=b.top});
  const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,CITY_BOX);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);
  for(let k=0;k<3;k++){gl.enableVertexAttribArray(2+k);gl.vertexAttribPointer(2+k,4,gl.FLOAT,false,48,16*k);gl.vertexAttribDivisor(2+k,1)}
  gl.bindVertexArray(null);
  const N=cityTexSize(P.E),tex=cityTex(P,N);
  const climate=biomeAt(c.u),green=climate.T>1&&climate.wet>.22;
  const m={c,gh,lots:green?d:null,rows:green?new Float32Array(P.rows):null,key,vao,n,tops,lay,era,tex,N,E:P.E,Ru:P.Ru,par:P.par,ox:P.ox,ex,ez,count(hmin){if(hmin<=0)return n;let a=0,b=n;while(a<b){const q=a+b>>1;if(tops[q]>=hmin)a=q+1;else b=q}return a},free(){gl.deleteBuffer(buf);gl.deleteVertexArray(vao);gl.deleteTexture(tex)}};
  CITY_I.set(c,m);return m}
// A city is built (its plan and a texture of 4 or 16 MB) when the camera first comes within CITY_FAR of it
// below CITY_ALT; an orbit passes dozens, so only the CITY_KEEP last drawn are kept (cityTrim, once a frame).
function cityTrim(fr){if(CITY_I.size<=CITY_KEEP)return;let old=null;for(const[c,I]of CITY_I)if(I.used!==fr&&(!old||I.used<old[1].used))old=[c,I];if(old){old[1].free();CITY_I.delete(old[0])}}
// how much of a city a view draws: every building within 20 km; further off the low ones go first (under a pixel there),
// until past 60 km only towers of 60 m and more stand, and at CITY_FAR only those of 110 m
const CITY_FAR=16e4,CITY_ALT=8e4,CITY_KEEP=3,cityLod=d=>d<2e4?0:d<6e4?60*(d-2e4)/4e4:60+50*(d-6e4)/1e5;
// the old look (CITY_FX false): boxes in the city's tangent plane, dropped by the curvature, taller toward the centre; built when first needed
const cityMeshes=new Map();
// the sea platform's hull: a deck on columns and pontoons, from the deck (y = 0) down past the waterline (y = −SEA_DECK).
// The deck covers the whole launch complex (the PAD mesh spans x −256…86, z −194…80 m in the pad's frame), so nothing
// stands on open water: a big converted platform. A sea-specific complex (tower and table only) would be smaller.
let SEA_HULL=null;function seaHull(){if(SEA_HULL)return SEA_HULL;const a=[],g=[.42,.43,.45],r=[.62,.22,.16],cx=-85,cz=-57,hx=180,hz=146;
  box(a,[cx,-1.5,cz],hx,1.5,hz,g);for(const dx of[-.8,-.27,.27,.8])for(const dz of[-.75,.75])box(a,[cx+dx*hx,-7,cz+dz*hz],7,5.5,7,g);
  for(const dz of[-.75,.75])box(a,[cx,-15.5,cz+dz*hz],hx*.95,3,11,r);SEA_HULL=makeMesh(a);return SEA_HULL}
function cityMesh(c){if(cityMeshes.has(c))return cityMeshes.get(c);const a=[],R=rng(c.seed),n=Math.min(900,Math.round(160+c.pop/2500));
  // the same tangent frame the renderer uses (planet-fixed here): each building stands on the terrain under it, none in the water
  const ex=norm(cross(Math.abs(c.u[1])<.9?[0,1,0]:[1,0,0],c.u)),ez=cross(ex,c.u);
  for(let i=0;i<n;i++){const rr=Math.sqrt(R())*c.rad*.9,th=R()*6.2832,x=rr*Math.cos(th),z=rr*Math.sin(th),core=Math.exp(-((rr/c.rad)**2)*3);
    const w=12+R()*30,dpt=12+R()*30,hgt=6+R()*12+core*(40+R()*120),drop=(x*x+z*z)/(2*TELLUS.R),g=.62+R()*.28,w2=R()<.5,col=[g*(w2?1:.94),g*.97,g*(w2?.92:1)];   // light concrete: the mesh shader has no tone map, so mid-greys read as black
    const gh=terrainH(norm(add(mul(c.u,TELLUS.R),add(mul(ex,x),mul(ez,z)))));if(gh<1)continue;
    box(a,[x,gh+hgt/2-drop-1,z],w/2,hgt/2,dpt/2,col)}
  const m=makeMesh(a);cityMeshes.set(c,m);return m}
// ---- light at a point (world): the sun's colour after the air between here and space (same coefficients as the sky
// shader), plus hemispheric sky/ground ambient that fades with altitude and night. ×5 matches the ground's sun term.
// near an airless body (QUEUE Q116, PLAYTEST #32) the fill comes from its own sunlit ground: light bounced up off the
// regolith (albedo ~0.12) as the hemisphere's ground term, about that body's up, fading with height; no sky. Without it a
// lander with the sun behind it was a black silhouette (this function only knew Tellus's air). Earthshine (Q428): the
// sky term carries Tellus's lit face as the moon pass lights the ground with it (albedo .35, a Lambert sphere's phase,
// ×100 so a night side under a full Tellus reads), on the mesh's sun scale (5 to the ground's 2.2) and by how high
// Tellus stands; without it a lander on Selene's night side was darker than its ground. FILL_FX = false turns it off (A/B).
let FILL_FX=true;
function airlessFill(p){let nb=null;if(!FILL_FX)return null;for(const b of BODIES){if(b===TELLUS||b.atm)continue;const q=sub(p,bodyPos(b,simT)),d=len(q);
    if(d<b.R*4&&(!nb||d-b.R<nb.h))nb={b,q,h:d-b.R}}
  if(!nb)return null;const up=norm(nb.q),g=5*(nb.b.albedo??.12)*Math.max(0,dot(up,SUN))*Math.exp(-Math.max(nb.h,0)/(nb.b.R*.6));
  const sa=Math.min(nb.b.R/(nb.b.R+Math.max(nb.h,0)),1),wT=sub(bodyPos(TELLUS,simT),p),dT=len(wT),tu=norm(wT);
  const al=Math.acos(Math.max(-1,Math.min(1,-dot(SUN,tu)))),Ph=(Math.sin(al)+(Math.PI-al)*Math.cos(al))/Math.PI,eu=dot(up,tu),k=Math.max(0,Math.min(1,(eu+.1)/.2));
  const es=5*100*.35*.6667*(TELLUS.R/dT)**2*Ph*Math.max(0,Math.min(1,.35+.65*eu))*k*k*(3-2*k);
  return{sun:[5,5,5],up,sky:[.006,.007,.01].map((x,i)=>x+es*[.92,.97,1.08][i]),gnd:[.95,.92,.88].map(x=>x*g),dsk:diskOf(sa),limb:[0,0,0]}}
// the body below as a disc (BEAUTY B1.2, Q315): sin and cos of its angular radius and the width of its rim in the hull's
// reflection (soft at the pad, where the disc is the whole lower hemisphere, sharp from orbit)
function diskOf(sa){const ca=Math.sqrt(Math.max(1-sa*sa,0));return[sa,ca,.03+.17*sa**8,0]}
function lightEnv(p){const af=airlessFill(p);if(af)return af;const up=norm(p),h=len(p)-TELLUS.R,mu=dot(up,SUN),BR=[5.8e-6,13.5e-6,33.1e-6],BM=5e-6*1.1;
  let odR=0,odM=0;if(h<TELLUS.atm){const b=dot(p,SUN),c=dot(p,p)-(TELLUS.R+TELLUS.atm)**2,tl=-b+Math.sqrt(Math.max(b*b-c,0)),n=10,sl=tl/n;
    for(let i=0;i<n;i++){const q=madd(p,SUN,(i+.5)*sl),hq=Math.max(0,len(q)-TELLUS.R);odR+=Math.exp(-hq/TELLUS.H)*sl;odM+=Math.exp(-hq/(TELLUS.H*1200/5600))*sl}}
  const T=BR.map(b=>Math.exp(-(b*odR+BM*odM))),day=clamp((mu+.08)/.35,0,1),air=Math.exp(-Math.max(h,0)/22000),shine=clamp(mu+.25,0,1);
  // the ground near the pad (brown, through the air), Tellus from above (Q315: blue-white, sea and cloud; its lit share
  // goes from the local sun at the pad to half the disc lit when it's small), the blue limb when the air is a thin shell
  const sa=Math.min(TELLUS.R/len(p),1),lit=clamp((.5+.5*mu)*(1-sa**8)+(mu+.25)*sa**8,0,1),hi=1-air,lm=clamp(mu+.3,0,1)*hi*(PLANET_FX?1:0);
  const gnd=PLANET_FX?[.30,.27,.21].map((x,i)=>x*(.6*day+.35*shine)*air+[.2,.26,.36][i]*lit*hi):[.30,.27,.21].map(x=>x*(.6*day*air+.35*shine*Math.exp(-Math.max(h,0)/2.5e6)));
  return{sun:T.map(t=>5*t),up,sky:[.30,.45,.80].map(x=>x*.75*day*air),gnd,dsk:PLANET_FX?diskOf(sa):[1,0,.2,0],limb:[.05,.11,.3].map(x=>x*lm)}}
let PLANET_FX=true;   // false: the old brown hemisphere below the craft at every height (A/B)
// ---- matrices (column-major)
function mat4(R,U,Fw,t){return[R[0],R[1],R[2],0,U[0],U[1],U[2],0,Fw[0],Fw[1],Fw[2],0,t[0],t[1],t[2],1]}
function mmul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
// shift: a body-frame offset (or just a y offset) applied before rotating, e.g. −(centre of mass)
function modelQ(q,pos,shift=0,sc=[1,1,1]){const X=qrot(q,[1,0,0]),Y=qrot(q,[0,1,0]),Z=qrot(q,[0,0,1]),sh=typeof shift==='number'?[0,shift,0]:shift;return mat4(mul(X,sc[0]),mul(Y,sc[1]),mul(Z,sc[2]),add(pos,qrot(q,sh)))}
