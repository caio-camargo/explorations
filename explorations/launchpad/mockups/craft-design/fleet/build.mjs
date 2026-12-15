import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
import referenceData from '../station/extract.mjs';
import {shader as stationShader,models as stationModels} from '../station/library.mjs';
const core=stationModels
  .replace('function hardware({school,kind,stock})','function geometry({school,kind,stock,visitor,docked})')
  .replace('  if(full){\n    part(2,frame());',read('vehicles.js')+'\n  if(full){\n    part(2,frame());');
const assemble=`
function hardware({visitor,school,docked}){
 const ship=geometry({school,kind:8,visitor,docked});
 if(!docked)return ship;
 const station=geometry({kind:-1,school:-1});
 for(const n of station.nodes)if(typeof n.local==='function')n.local=n.local(1,0);
 ship.nodes.push(...station.nodes);
 return ship;
}
`;
const shader=stationShader
 .replace('g.local(cam.t,cam.gap)','g.local(cam.t,cam.gap,cam.gear)')
 .replace('const [cx,cy]=point(view,cam.focus);','const [cx,cy]=[(x0+x1)/2,(y0+y1)/2];')
 .replace('const pivot=point(view,cam.focus);','const pivot=[cx,cy];')
 .replace('x1-cx)*h/w*1.1','x1-cx)*h/w*cam.padding')
 .replace('y1-cy)*1.11','y1-cy)*cam.padding')
 .replace(/if\(!g\.bounds\)\{[\s\S]*?\n      \}\n      const m=chain\(view,g.world\);/,`if(!g.bounds){
        // Large hull meshes combine swept wings, fins and cabin. Bound each patch separately.
        g.bounds=[];
        const chunk=cam.radius===8.3?12*120:g.data.length;
        for(let i=0;i<g.data.length;i+=chunk){
          const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
          for(let j=i;j<Math.min(i+chunk,g.data.length);j+=12)for(let k=0;k<3;k++){
            lo[k]=Math.min(lo[k],g.data[j+k]);hi[k]=Math.max(hi[k],g.data[j+k]);
          }
          for(let j=0;j<8;j++)g.bounds.push(lo.map((x,k)=>j&(1<<k)?hi[k]:x))
        }
      }
      const m=chain(view,g.world);`)
 .replace('float nl=max',`if(m==8){
        vec2 st=tex*vec2(12.,6.);
        albedo+=vec3(.018)*hash(floor(st))-grid(st,.025)*.052;
      }
      float nl=max`);
const geometry=referenceData+'\n'+core+'\n'+assemble;
export {geometry,shader};
