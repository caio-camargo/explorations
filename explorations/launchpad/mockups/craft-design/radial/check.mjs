import assert from 'node:assert/strict';
export function check({hardware,reference,point,chain}){
 assert.equal(reference[0].gap,.25);
 assert.equal(reference[0].h,.4);
 const box=hardware({stock:true,school:0}).g;
 assert.equal(box.data.length/36,12);
 for(let school=0;school<6;school++){
   const {g,nodes}=hardware({mounted:true,school});
   const tanks=nodes.filter(n=>n.tank);
   assert.equal(tanks.length,2);
   for(const n of nodes){
     assert.equal(n.data.length%36,0);assert(n.data.every(Number.isFinite));
   }
   const ends=[0,0],contact=[0,0];
   let width=0,height=0;
   for(let j=0;j<g.data.length;j+=12){
      const [x,y,z]=g.data.slice(j,j+3),k=+(x>0);
      height=Math.max(height,Math.abs(y));width=Math.max(width,Math.abs(z));
      const a=Math.PI/14, angle=Math.atan2(z,.75-Math.abs(x)),normal=(Math.floor(angle/a)+.5)*a;
      const overlap=.615*Math.cos(a*.5)-((.75-Math.abs(x))*Math.cos(normal)+z*Math.sin(normal));
      ends[k]=Math.max(ends[k],overlap);
      if(overlap>=0)contact[k]++;
   }
   assert(height<=.2&&width<=.22);
   assert(ends.every(x=>x>0&&x<.007),JSON.stringify(ends));
   assert(contact.every(x=>x>30));
   for(const p of [0,.5,1]){
     const [left,right]=tanks.map(n=>point(n.local(p),[0,0,0])[0]);
     assert(Math.abs((right-left)-(1.5+.624*p))<1e-6);
   }
   console.log(school,g.data.length/36,'triangles',height*2,width*2,'shoe overlap mm',ends.map(x=>+(1000*x).toFixed(2)));
 }
}
