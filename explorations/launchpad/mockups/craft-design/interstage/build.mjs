import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
import referenceData from './extract.mjs';
import {shader as stationShader,common} from '../station/library.mjs';
const core=common
 .replace('function hardware({school,kind,stock})','function hardware({school,kind,stock,stack,engine})')+read('models.js');
const shader=stationShader
 .replace(/    let x0=Infinity[\s\S]+?    radius=cam.radius;/,`    for(const g of nodes){
      const local=typeof g.local==='function'?g.local(cam.t):g.local;
      g.world=g.parent?chain(g.parent.world,local):local;
    }
    radius=cam.radius;`)
 .replace('float nl=max',`if(m==9||m==10){
        float v=P.y,turn=atan(P.z,P.x)/6.2831853,school=tex.x;
        float s=turn*(m==9?3.927:7.854);
        if(m==9){
          if(v>.015&&v<.105){
            float q=(s+v)/.14;
            if(school<.5||school>1.5&&school<2.5)albedo=mix(vec3(.02),albedo,smoothstep(.23,.27,abs(fract(q-.25)-.5)));
            else albedo=school>2.5&&school<3.5?vec3(.8,.87,.9):vec3(.125,.15,.16);
          }
          if(v>.25){
            albedo*=.77+.23*smoothstep(0.,.074,abs(fract(turn*33.)-.5));
            if(length(vec2((fract(s/.5)-.5)*.5,v-.6))<.05)albedo=vec3(.035);
          }
        }else if(v>.15&&v<1.35&&school<.5&&fract(turn*2.)<.5)albedo=vec3(.039);
      }
      float nl=max`);
const geometry=referenceData+'\n'+core;
export {geometry,shader};
