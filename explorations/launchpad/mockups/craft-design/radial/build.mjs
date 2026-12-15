import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
import referenceData from './extract.mjs';
import {shader as stationShader,common} from '../station/library.mjs';
const core=common
 .replace('function hardware({school,kind,stock})','function hardware({school,mounted,stock})')+read('mounts.js');
const shader=stationShader
 .replace(/    let x0=Infinity[\s\S]+?    radius=cam.radius;/,`    for(const g of nodes){
      const local=typeof g.local==='function'?g.local(cam.t):g.local;
      g.world=g.parent?chain(g.parent.world,local):local;
    }
    radius=cam.radius;`)
 .replace('vec3(.265,.314,.414)','vec3(.351,.391,.463)').replace('return .29+.71*v/9.;','return .43+.57*v/9.;')
 .replace('float nl=max',`if(m==9){
        float q=(P.y+.2+P.x*.5)/.12;
        float w=min(fwidth(q)+.01,.25);
        albedo=mix(vec3(.02),albedo,smoothstep(.25-w,.25+w,abs(fract(q-.25)-.5)));
      }
      float nl=max`);
const geometry=referenceData+'\n'+core;
export {geometry,shader};
