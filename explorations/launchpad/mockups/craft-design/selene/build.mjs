import {reader} from '../workshop-tools.mjs';
import {common,shader as studio} from '../station/library.mjs';
const read=reader(import.meta.url);
const geometry=read('../../../app/suit-art.js')+'\nconst reference={deck:3,wheel:.41,ramp:6,drop:1.24,seconds:[10,8,10]};\n'+
  common.replace('school,kind,stock','school,kind,person=true,surface=true,unloader=0')+
  read('operations.js')+'\n'+read('models.js');
// Fixed framing keeps a moving rover or a swinging mast from changing the camera.
const shader=studio.slice(0,studio.indexOf('    let x0=Infinity'))+`
    for(const g of nodes){
      const local=typeof g.local==='function'?g.local(cam.t):g.local;
      g.world=g.parent?chain(g.parent.world,local):local;
    }
    radius=cam.radius;
    const sun=unit([-.75,cam.sun,.52]),right=unit(cross(Y,sun)),up=cross(sun,right);
    `+studio.slice(studio.indexOf('const light=[0,1,2]'))
    .replace('const span=cam.span/cam.zoom;', 'const span=Math.max(cam.span,cam.width*h/w)/cam.zoom;');
const lunar=shader
 .replace('float nl=max(0.,dot(n,sun)),vis=visibility(N);',`
      float nl=max(0.,dot(n,sun)),vis=visibility(N);
      if(m==8){
        vec2 u=W.xz;
        float peb=noise(u*27.)*.45+noise(u*108.)*.55;
        float rock=noise(u*.85)*.38+noise(u*3.13)*.27+noise(u*8.4)*.21+.14*peb;
        float l=.33+.34*rock+.09*peb;
        vec3 dust=vec3(.92,.926,.986)*l;
        float ao=1.-.34*exp(-length(u)*.85);
        color=vec4(dust*ao*(vec3(.24,.29,.344)+vec3(.93,.826,.716)*nl*vis),1.);
        return;
      }
      albedo*=.8+.2*smoothstep(.0,.34,W.y);
      `)
 .replace('return .29+.71*v/9.;','return .116+.884*v/9.;')
 .replace('vec3(.265,.314,.414)','vec3(.232,.271,.35)')
 .replace('vec3(.119,.163,.211)','vec3(.104,.147,.203)')
 .replace('cam.sky?2:1','cam.sky?2:0')
 .replace('env*vec3(.45,.7,.99)','env*vec3(.34,.56,.702)')
 .replace('vec3(.048,.28,.44)','vec3(.029,.122,.211)');
export {geometry,lunar as shader};
