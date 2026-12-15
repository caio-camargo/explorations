import {boot} from '../../../apphost.mjs';
const H=boot(),r=H.run;r('ttlFound()');H.click({go:'assembly'});
const snapshot=r(`['istage','adapt','petrel','t4','T32'].flatMap(key=>Array.from({length:key==='istage'||key==='adapt'?1:6},(_,school)=>{
  SCHOOL_FORCE=school;
  const d=PARTS[key],a=[],p={d,h:d.h,phi:0,pos:[0,0,0],y0:0,i:0,shell:d.istage?PARTS.petrel.h:0};
  if(d.istage||key==='adapt'||!VEHICLE_ART.emit(a,p,[p]))partShape(a,p);
  const data=[];
  for(let i=0;i<a.length;i+=VX)data.push(...a.slice(i,i+10));
  return {key,school,h:d.h,r:d.r,data};
}))`);
if(H.errs.length)throw Error(JSON.stringify(H.errs));
for(const m of snapshot){
 const verts=[],faces=[],index=new Map();
 for(let i=0;i<m.data.length;i+=10){
   const p=m.data.slice(i,i+10).map(x=>Math.round(x*4096));
   if(!p.every(x=>Number.isFinite(x)&&x>=-32768&&x<=32767))throw Error(m.key+' range');
   const key=p.join('/');if(!index.has(key)){index.set(key,verts.length/10);verts.push(...p)}
   faces.push(index.get(key));
 }
 if(index.size>=65536)throw Error('index');
  m.data=Buffer.from(Int16Array.from(verts).buffer).toString('base64');
 m.index=Buffer.from(Uint16Array.from(faces).buffer).toString('base64');
}
export default 'const reference='+JSON.stringify(snapshot)+';';
