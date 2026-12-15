import {reader} from '../workshop-tools.mjs';
import {common,shader as studio} from '../station/library.mjs';
const read=reader(import.meta.url);
const geometry=read('fleet.js')+'\n'+common.replace('school,kind,stock','school,kind,apron=false')+read('models.js');
// Gear travel must leave the camera framing unchanged.
const shader=studio.slice(0,studio.indexOf('    let x0=Infinity'))+`
    for(const g of nodes){
      const local=typeof g.local==='function'?g.local(cam.t,cam.phase):g.local;
      g.world=g.parent?chain(g.parent.world,local):local;
    }
    // Project the airframe and extended gear, leaving out the optional scenery.
    // Only recompute when the view changes, so extending the gear never zooms the camera.
    const key=[cam.yaw,cam.pitch,cam.roll,w,h].join('/');
    if(nodes[0].key!==key){
      nodes[0].key=key;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const g of nodes){
        if(g.tag==='apron')continue;
        const pose=typeof g.local==='function'?g.local(1):g.local;
        g.down=g.parent?chain(g.parent.down,pose):pose;
        const [a,b,c,d]=chain(view,g.down),v=g.data;
        for(let i=0;i<v.length;i+=12){
          const x=a[0]*v[i]+b[0]*v[i+1]+c[0]*v[i+2]+d[0];
          const y=a[1]*v[i]+b[1]*v[i+1]+c[1]*v[i+2]+d[1];
          x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
      }
      cam.span=Math.max((x1-x0)*h/w/.866,(y1-y0)/.786)*.5;
      cam.focus=plus(times([view[0][0],view[1][0],view[2][0]],(x0+x1)*.5),
        times([view[0][1],view[1][1],view[2][1]],(y0+y1)*.5));
    }
    radius=cam.radius;
    const sun=unit([-.75,cam.sun,.52]),right=unit(cross(Y,sun)),up=cross(sun,right);
    `+studio.slice(studio.indexOf('const light=[0,1,2]'));
const finish=shader.replace('float nl=max(0.,dot(n,sun)),vis=visibility(N);',`
      if(m==8){
        vec2 at=vec2(P.x+.54*P.y,P.z)*6.;
        albedo*=.91+.19*hash(floor(at))-.39*grid(at,.032);
      }
      if(m==9){
        vec2 p=P.xz;
        float seam=grid(p*.398,.002);
        float trim=1.-smoothstep(.022,.038,abs(abs(p.x)-3.69));
        float stripe=(1.-smoothstep(.056,.069,abs(p.x)))*step(.33,fract(p.y*.38));
        albedo*=.975+.038*noise(p*39.)-.25*seam;
        albedo=mix(albedo,vec3(.94,.66,.236),trim);
        albedo=mix(albedo,vec3(.91),stripe*.86);
        albedo*=.69+.31*smoothstep(.0,3.94,length(p*vec2(1.,.53)));
      }
      float nl=max(0.,dot(n,sun)),vis=visibility(N);`)
    .replace('cam.sky?2:1','cam.sky?(cam.clouds?3:2):0')
    .replace('if(backdrop==2)',`if(backdrop==3){
        float y=p.y+.106*p.x-.083;
        float haze=exp(-abs(y)*5.5);
        vec3 sky=mix(vec3(.048,.163,.321),vec3(.729,.853,.923),haze);
        if(y<0.){
          vec2 q=vec2(p.x*.806,1.06)/(.041-y);
          float f=0.;
          for(int k=0;k<6;k++){
            f+=noise(q)*(.49*pow(.53,float(k)));
            q=mat2(1.6,-1.17,1.17,1.6)*q;
          }
          vec3 cloud=mix(vec3(.346,.526,.678),vec3(.973,.947,.89),smoothstep(.389,.67,f));
          sky=mix(sky,cloud,(1.-haze)*smoothstep(.27,.552,f));
        }
        color=vec4(sky,1.);return;
      }
      if(backdrop==2)`);
export {geometry,finish as shader};
