import assert from 'node:assert/strict';
export function check({hardware,reference,chain,point,dot,cross}){
 for(let id=0;id<4;id++){
  let minX=Infinity,err=0,minY=Infinity,maxMove=0,prev=[];
  for(const ship of [false,true]){
   const {nodes,pose,pads}=hardware({id,ship});prev=[];
   assert(nodes.every(n=>n.data.length%36===0&&n.data.every(Number.isFinite)));
   for(let i=0;i<=80;i++){
    pose(i/80);
    for(const g of nodes){
     const loc=typeof g.local==='function'?g.local(i/80):g.local;
     g.world=g.parent?chain(g.parent.world,loc):loc;
     assert(Math.abs(dot(cross(...g.world),g.world[2])-1)<1e-6);
    }
    for(const [j,pad] of pads.entries()){
     const c=pad.world[3];if(prev[j])maxMove=Math.max(maxMove,Math.hypot(...c.map((v,k)=>v-prev[j][k])));prev[j]=c;
     if(i===80&&ship)err=Math.max(err,Math.hypot(...c.map((v,k)=>v-reference.feet[j][4+k])));
     if(!ship)for(let k=0;k<pad.data.length;k+=12){
       const [x,y]=point(pad.world,pad.data.slice(k,k+3));minX=Math.min(minX,x);minY=Math.min(minY,y);
     }
    }
   }
   console.log(id,ship?'ship':'leg',nodes.reduce((n,g)=>n+g.data.length/36,0),'triangles');
  }
  if(id<3){console.log({minX,minY,err,maxMove});assert(err<1e-6&&minX>0&&minY>=-1.0001&&maxMove<.052)}
 }
}
