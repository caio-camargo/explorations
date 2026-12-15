import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const {buildCape,transform,views}=new Function(read('scenery.js')+'\n'+read('grounds.js')+'\n'+read('controls.js').split('function start()')[0]+'\nreturn {buildCape,transform,views}')();
const nodes=buildCape();
let count=0;
for(const g of nodes){
  assert.equal(g.data.length%36,0);
  assert(g.data.every(Number.isFinite));
  count+=g.data.length/36;
}
assert.equal(nodes.filter(g=>g.kind==='ship').length,1);
assert.equal(nodes.filter(g=>g.kind==='bridge').length,3);
assert.equal(nodes.filter(g=>g.kind==='gantry').length,1);
for(const service of [0,.25,.5,.75,1])for(const release of [0,1]){
  for(const g of nodes){
    const m=transform(g,{service,release});
    assert(m.flat().every(Number.isFinite));
    if(g.kind==='gantry'){
      assert.equal(m[3][0],0);
      assert.equal(m[3][2],-74+service*61);
    }
  }
}
for(const [name,,center,,pitch,distance] of views)assert(center[1]+Math.sin(pitch)*distance>0,name+' camera underground');
console.log(count,'finite triangles.',nodes.length,'groups.',views.length,'views.', 'Ten combinations of rail and bridge positions passed.');
