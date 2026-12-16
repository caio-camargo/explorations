// Snapshot the art and the leg contact anchors from the local reference craft.
import {boot} from '../../../apphost.mjs';
const H=boot(),r=H.run;r('ttlFound()');H.click({go:'assembly'});
const snapshot=r(`(()=>{
 const des=toV2(['pod','t1','wren']),find=(n,k)=>n.k===k?n:(n.c||[]).map(c=>find(c,k)).find(Boolean);
 find(des.root,'t1').c.push({k:'leg',at:{y:.3,a:Math.PI/4,n:4,cy:.5},c:[]});
 stackDef=des;editorChanged();
 const leg=S.parts.find(p=>p.d.key==='leg'),other=S.parts.filter(p=>p.d.key!=='leg');
 const emit=(school,stock)=>{
  SCHOOL_FORCE=school;let a=[];
  if(stock){partShape(a,{...leg,pos:[0,0,0],y0:0,phi:0,dep:stock===2})}
  else {UPPER=upperOf(S.parts);for(let p of other)VEHICLE_ART.emit(a,p,S.parts);UPPER=null}
  let out=[];for(let i=0;i<a.length;i+=VX){
   const k=Math.round(a[i+14])%32;
   let col=a.slice(i+6,i+10);
   if(col[3]===2)col[3]=0;
   if(!stock&&k>=21&&k<=24)col=[...[ [.9,.89,.85],[.49,.59,.47],[.89,.92,.94] ][school===3?2:school],0];
   out.push(...a.slice(i,i+6),...col);
  }
  return out;
 };
 return {feet:S.parts.filter(p=>p.d.key==='leg').map(p=>[p.pos[0],p.y0,p.pos[2],p.phi,...legFoot(p)]),time:DEP_S.leg,parts:[emit(0,1),emit(0,2),emit(0),emit(1),emit(3)]};
})()`);
if(H.errs.length)throw Error(JSON.stringify(H.errs));

snapshot.parts=snapshot.parts.map(a=>{
 if(!a.every(Number.isFinite))throw Error('mesh');
 return Buffer.from(Int16Array.from(a,x=>Math.round(x*5000)).buffer).toString('base64');
});
export default 'const reference='+JSON.stringify(snapshot)+';';
