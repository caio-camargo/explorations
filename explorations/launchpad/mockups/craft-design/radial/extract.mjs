import {boot} from '../../../apphost.mjs';
const H=boot(),r=H.run;r('ttlFound()');H.click({go:'assembly'});
const snapshot=r(`[-1,0,1,2,3,4,5].map(id=>{
  SCHOOL_FORCE=Math.max(0,id);
  const d=PARTS[id<0?'rdec':'t1'],a=[],p={d,h:d.h,phi:0,pos:[0,0,0],y0:-d.h/2,i:0};
  // Preserve the striped reference from v1.403.1 independently of the live LODs.
  if(id<0)rbox(a,[0,0,0],.14,d.h/2,.22,C.Y,0);
  else if(!VEHICLE_ART.emit(a,p,[p]))throw Error('tank');
  const data=[];
  for(let i=0;i<a.length;i+=VX)data.push(...a.slice(i,i+10));
  return {name:d.name,h:d.h,r:d.r,gap:RGAP,data};
})`);
if(H.errs.length)throw Error(JSON.stringify(H.errs));
for(const m of snapshot){
 if(!m.data.every(Number.isFinite))throw Error('mesh');

 m.data=Buffer.from(Int16Array.from(m.data,x=>Math.round(x*4096)).buffer).toString('base64');
}
export default 'const reference='+JSON.stringify(snapshot)+';';
