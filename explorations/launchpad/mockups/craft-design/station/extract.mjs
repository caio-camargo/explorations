// Read the current checkout, using the game's own offline mesh generator.
import {boot} from '../../../apphost.mjs';
const H=boot(),r=H.run;r('ttlFound()');H.click({go:'assembly'});
const snapshot=r(`['hab','lab'].map(key=>{
  const d=PARTS[key],a=[];partShape(a,{d,h:d.h,phi:0,pos:[0,0,0],y0:0,i:0});
  const data=[];
  for(let i=0;i<a.length;i+=VX)data.push(...a.slice(i,i+10));
  return {name:d.name,h:d.h,r:d.r,berths:d.berths,data};
})`);
if(H.errs.length)throw Error(JSON.stringify(H.errs));
for(const m of snapshot){
 if(!m.data.every(Number.isFinite))throw Error('mesh');

 m.data=Buffer.from(Int16Array.from(m.data,x=>Math.round(x*4096)).buffer).toString('base64');
}
export default 'const reference='+JSON.stringify(snapshot)+';';
