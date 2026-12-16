import assert from 'node:assert/strict';
export function check({hardware,reference,chain,point,dot,cross}){
 const near=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' expected '+b);
 function verify(kind,school,stock=false){
   const {nodes,parts,ports}=hardware({kind,school,stock});
   assert.equal(parts.length,kind<0?8:1);
   for(const g of nodes){
     assert.equal(g.data.length%36,0);
     assert(g.data.every(Number.isFinite));
   }
   assert.equal(ports.length,kind<0?6:0);
   for(const [,axis,transform] of ports){
     const m=transform(1,0);
     near(dot(axis,m[1]),1);
     axis.forEach((x,i)=>near(m[3][i],.98*x));
   }
   const leaves=nodes.filter(n=>n.fold);
   assert.equal(leaves.length,kind<0?48:kind===5?24:0);
   let first;
   for(let i=0;i<=12;i++){
     const t=i/12,gap=1-t;
     for(const [index,g] of nodes.entries()){
       const local=typeof g.local==='function'?g.local(t,gap):g.local;
       const m=g.world=g.parent?chain(g.parent.world,local):local;
       assert(m.flat().every(Number.isFinite));
       // Collars have a fixed radial scale. Every pose must preserve the rest shape.
       const rest=i?first[index]:m;
       assert(dot(cross(m[0],m[1]),m[2])>0);
       for(let a=0;a<3;a++)for(let b=0;b<=a;b++)near(dot(m[a],m[b]),dot(rest[a],rest[b]));
     }
     for(const [j,g] of leaves.entries()){
       if(g.fold.k===5)continue;
       const next=leaves[j+1];
       assert(g.parent===next.parent);
       point(g.world,[g.fold.width,0,0]).forEach((x,k)=>near(x,next.world[3][k]));
     }
     if(i===0)first=nodes.map(n=>n.world);
     if(i===12&&kind>=3)assert.notDeepEqual(first,nodes.map(n=>n.world));
   }
   if(kind===0||kind===1){
     const {h,r}=reference[kind];
     near(h,3.2);near(r,.625);
     let lo=Infinity,hi=-Infinity;
     for(const {world:m,data:d} of nodes){
       for(let i=0;i<d.length;i+=12){
         const y=m[0][1]*d[i]+m[1][1]*d[i+1]+m[2][1]*d[i+2]+m[3][1];
         lo=Math.min(lo,y);hi=Math.max(hi,y);
       }
     }
     near(lo,0,.002);near(hi,h,.002);
   }
 }
 for(let s=-1;s<6;s++)for(let k=-1;k<=6;k++)verify(k,s);
 for(let k=0;k<2;k++)verify(k,0,true);
 console.log('58 configurations checked at 13 poses each. Mesh data, docking planes, solar hinges and rigid motion passed.');
}
