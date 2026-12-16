import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL(f, import.meta.url),'utf8');
const {suitModel,chain,suits}=new Function(read('../../../app/suit-art.js')+'\nreturn SUIT_ART.studio')();
for(const [id,[name]] of suits.entries()){
  let peak=0;
  for(let pose=0;pose<4;pose++)for(const raised of [true,false]){
    const {nodes}=suitModel({id,pose,raised,lights:pose%2});
    let count=0,lo=Infinity,hi=-Infinity;const pieces=new Set();
    for(const g of nodes){
      g.world=g.parent?chain(g.parent.world,g.local):g.local;
      assert(g.world.flat().every(Number.isFinite));
      assert.equal(g.data.length%36,0);
      assert(g.data.every(Number.isFinite));
      count+=g.data.length/36;
      if(g.data.length)pieces.add(g.owner);
      const [a,b,c,d]=g.world;
      for(let i=0;i<g.data.length;i+=12){
        const y=a[1]*g.data[i]+b[1]*g.data[i+1]+c[1]*g.data[i+2]+d[1];
        lo=Math.min(lo,y);hi=Math.max(hi,y);
      }
    }
    assert.equal(pieces.size,id>=3?5:4);
    if(!pose){
      assert(Math.abs(lo+.92)<.025, name+' boots');
      assert(hi-lo>1.78&&hi-lo<2.01, name+' stature');
    }
    assert(count>0);peak=Math.max(peak,count);
  }
  console.log(name,peak,'peak triangles · 8 configurations passed');
}
