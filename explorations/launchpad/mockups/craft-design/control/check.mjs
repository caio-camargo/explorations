import assert from 'node:assert/strict';
export function check({hardware,reference,chain,point,dot,cross}){
 const stats=[[],[],[],[]];
 let total=0;
 for(let school=0;school<6;school++)for(let kind=0;kind<4;kind++){
  for(const ship of [false,true])for(const open of kind===1&&!ship?[false,true]:[true]){
   const {nodes,movements}=hardware({school,kind,ship,open,stock:false});
   assert(nodes.every(n=>n.data.length%36===0&&n.data.every(Number.isFinite)));
   if(!ship&&open)stats[kind].push(nodes.reduce((count,n)=>count+n.data.length/36,0));
   let tip=[];
   for(let step=0;step<=32;step++){
     const t=step/32;
     for(const n of nodes){
      const frame=typeof n.local==='function'?n.local(t):n.local;
      n.world=n.parent?chain(n.parent.world,frame):frame;
      assert(n.world.flat().every(Number.isFinite));
      assert(dot(cross(n.world[0],n.world[1]),n.world[2])>0);
     }
     if(!ship){
      if(kind===0){
       assert.equal(movements.length,4);
       for(const {g} of movements){
         const pos=point(g.world,[0,.077,0]);
         assert(Math.abs(pos[0]-reference.offset)<1e-7);
         assert(Math.abs(Math.hypot(pos[1]-.1,pos[2])-.077)<1e-7);
       }
      }
      if(kind===3){
        const flap=movements[0].g;
        const pivot=point(flap.world,[.5,reference.flap,0]);
        assert(Math.hypot(pivot[0]-.5,pivot[1]-reference.flap,pivot[2])<1e-6);
        for(const s of [-1,1]){
          const end=point(flap.world,[school===1||school===2?.298:.255,.125,s*.088]);
          const len=Math.hypot(end[1]-.538,end[2]-.063*s);
          assert(len<.476&&len>.24);
        }
      }
      if(kind!==0)tip.push(point(movements[0].g.world,[.1,0,0]));
     }
     total++;
   }
   if(tip.length)assert(tip.some(p=>Math.hypot(...p.map((v,k)=>tip[0][k]-v))>.01));
  }
 }
 for(const kind of [0,1,3])for(const ship of [true,false]){
  const {nodes}=hardware({kind,ship,school:0,stock:true});
  assert(nodes.some(n=>n.data.length)&&nodes.every(n=>n.data.every(Number.isFinite)));
 }
 console.log('Verified',total,'poses, six schools, three game comparisons. Part triangle counts',stats);
}
