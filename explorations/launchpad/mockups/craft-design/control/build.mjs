import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
import referenceData from './extract.mjs';
const lib=read('../docking/' + 'geometry.js');
const common=lib.slice(lib.indexOf("'use strict'"),lib.indexOf('  const ice=id')).replace('function hardware({id,mode,hatch}){','function hardware({school,kind,ship,open,stock}){')+
 lib.slice(lib.indexOf('  const axis=(g,a)'),lib.indexOf('  function bolt('));
const glow=`if(mat.a>6.5){
        float t=tex.y;
        vec3 n=normalize(N);
        float f=pow(abs(n.z),1.36)*pow(max(0.,1.-t),1.4);
        float v=tex.x*6.28318;
        float j=.8+.2*noise(vec2(sin(v)*5.+t*6.,t*36.-clock*21.));
        float hot=step(7.5,mat.a);
        vec3 plume=mix(mat.rgb,vec3(1.,.94,.87),hot*(1.-smoothstep(.04,.48,t)));
        color=vec4(plume*f*j*(.7+.5*hot),0.);return;
      }`;
let shader=read('../docking/' + 'render.js')
 .replace('if(!g.count)continue;', 'g.hidden=g.visible&&!g.visible(cam.t);if(!g.count||g.hidden)continue;')
 .replace('if(g.count){','if(g.count&&!g.hidden&&!!g.glow===glowing){')
 .replace('function pass(p,mode){','function pass(p,mode,glowing=false){')
 .replace('uniform float highlight;', 'uniform float highlight,clock;')
 .replace('vec3 n=normalize(N);',glow+'\\n      vec3 n=normalize(N);')
 .replace('gl.uniform1i(loc(p,\'pass\'),mode);',"if(!mode)gl.uniform1f(loc(p,'clock'),cam.t);gl.uniform1i(loc(p,'pass'),mode);")
 .replace('pass(shader,0);',`pass(shader,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
    pass(shader,0,true);
    gl.disable(gl.BLEND);gl.depthMask(true);`)
 .replace('const span=Math.max((x1-x0)*h/w/.87,(y1-y0)/.86,cam.pair?1.96:1.6)*.5/cam.zoom;', 'const span=cam.span/cam.zoom;')
 .replace('const crop=[(x1+x0)*.5+cam.dx*span,(y1+y0)*.5+span*cam.dy,h/w/span,1/span];', 'const pivot=point(view,cam.focus);const crop=[pivot[0]+cam.dx*span,pivot[1]+span*cam.dy,h/w/span,1/span];')
 .replace('for(let i=0;i<v.length;i+=36)','for(let i=0;i<v.length;i+=144)')
 .replace('radius=Math.sqrt(extent)*1.04','radius=Math.sqrt(extent)*1.2')
 .replace('2400000','1400000')
 .replaceAll('1536','1280');
const models=common+read('models.js');
shader=shader.slice(0,shader.indexOf("      const [a,b,c,d]=chain(view,g.world)"))+'    }\n    radius=cam.radius;\n    '+shader.slice(shader.indexOf("const light=[0,1,2]"));
const geometry=referenceData+'\n'+models;
export {geometry,shader};
