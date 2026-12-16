import assert from 'node:assert/strict';
export function check({hardware,point,chain,dot,cross}){
 const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
 let samples=0;
 for(let visitor=0;visitor<4;visitor++)for(let school=0;school<6;school++){
   const {ship,nodes}=hardware({visitor,school,docked:true});
   assert(nodes.length>1);
   const panels=nodes.filter(g=>g.panel),bogies=nodes.filter(g=>g.bogie);
   assert.equal(bogies.length,visitor===3?3:0);
   assert.equal(nodes.filter(g=>g.hinge).length,visitor%2?2:0);
   assert.equal(nodes.filter(g=>g.service).length,visitor===0?1:0);
   if(!visitor)assert(panels.length>=4);
   const station=nodes.findIndex((g,i)=>i>0&&!g.parent);
   assert(station>0);
   const port=nodes.slice(station).find(n=>n.owner===0&&n.parent===nodes[station]);
   assert(port);
   for(const g of nodes){
     assert.equal(g.data.length%36,0);assert(g.data.every(Number.isFinite));
   }
   for(let i=0;i<=12;i++){
     const t=i/12,gap=i<7?0:(i-6)/6;
     for(const g of nodes){
       const m=typeof g.local==='function'?g.local(t,gap,0):g.local;
       g.world=g.parent?chain(g.parent.world,m):m;
       assert(g.world.flat().every(Number.isFinite));
       if(typeof g.local==='function')near(dot(cross(m[0],m[1]),m[2]),1)
     }
     near(dot(ship.world[1],port.world[1]),-1);
     point(port.world,[0,3.2+gap*3.75,0]).forEach((x,j)=>near(x,ship.world[3][j]));
     for(const [j,g] of panels.entries()){
       const [w,k,N]=g.panel;
       if(k+1<N)point(g.world,[w,0,0]).forEach((x,d)=>near(x,panels[j+1].world[3][d]))
     }
     samples++;
   }
   if(visitor===3){
     const legs=bogies.map(g=>g.local(0,0,1));
     const ground=legs.map((m,j)=>bogies[j].parent.local[3][2]+m[3][2]-(j===0?.913+.141:.732+.194));
     ground.forEach(z=>near(z,ground[0]));
   }
 }
 console.log('24 variants, '+samples+' docking and mechanism poses checked. Mesh buffers, collar alignment, solar hinges and wheel heights passed.');
}
