// Read the existing game's meshes. No saves, files, or catalog entries are changed.
import {boot} from '../../../apphost.mjs';
const H=boot(),r=H.run;r('ttlFound()');H.click({go:'assembly'});
const snapshot=r(`(()=>{
 const des=toV2(['pod','rwheel','t2','cfins','petrel']),find=(n,k)=>n.k===k?n:(n.c||[]).map(c=>find(c,k)).find(Boolean);
 const tank=find(des.root,'t2');
 tank.c.push({k:'rcs',at:{y:1.47,a:.4*Math.PI,n:4,cy:.5},c:[]});
 stackDef=des;editorChanged();
 const ps=S.parts,get=k=>ps.find(p=>p.d.key===k);
 const emit=(school,key)=>{
  SCHOOL_FORCE=school;let a=[];
  const stock=!!key;
  if(stock){
   const d=PARTS[key];partShape(a,{d,h:d.h,phi:0,pos:[0,0,0],y0:0,i:0});
  }else{
   UPPER=upperOf(ps);for(let p of ps)if(['pod','t2','petrel'].includes(p.d.key))VEHICLE_ART.emit(a,p,ps);UPPER=null;
  }
  let out=[];for(let i=0;i<a.length;i+=VX){
   const k=Math.round(a[i+14])%32;let col=a.slice(i+6,i+10);
   if(col[3]===2)col[3]=0;
   if(!stock&&k>=21&&k<=24)col=[...[[.9,.89,.85],[.49,.59,.47],[.46,.5,.3],[.89,.92,.94],[.69,.32,.18],[.14,.17,.23]][school],0];
   out.push(...a.slice(i,i+6),...col);
  }
  return out;
 };
 return {mounts:ps.map(p=>[p.d.key,p.y0,p.h,p.pos[0],p.pos[2],p.phi]),offset:RCS_OFF,
  flap:FLAP_CH*PARTS.cfin.h,limit:FLAP_GAIN*PARTS.cfin.ctl,
  parts:['rcs','rwheel','cfin','cfins'].map(key=>emit(0,key)).concat([0,1,2,3,4,5].map(n=>emit(n)))};
})()`);
if(H.errs.length)throw Error(JSON.stringify(H.errs));

snapshot.parts=snapshot.parts.map(a=>{
 if(!a.every(Number.isFinite))throw Error('mesh');
 return Buffer.from(Int16Array.from(a,x=>Math.round(x*4096)).buffer).toString('base64');
});
export default 'const reference='+JSON.stringify(snapshot)+';';
