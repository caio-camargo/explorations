import assert from 'node:assert/strict';

export function check({hardware,reference,point,chain,cross,dot}){
  const {decode,encode,codes,variants}=reference;
  const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' differs from '+b);
  for(const x of ['','123456','9876543','7100000','1111117','11111110'])assert.equal(decode(x),null);
  // All distinct pairs of columns of this array cover every combination modulo seven.
  const cases=new Set(codes);
  for(let a=0;a<7;a++)for(let b=0;b<7;b++){
    const parts=variants.map((slot,i)=>((a+i*b)%7)%slot.length);
    cases.add(encode({parts,school:b%6}));
  }
  const covered=new Set();
  let samples=0,largest=0;
  for(const code of cases){
    const state=decode(code);assert.equal(encode(state),code);
    const {parts}=state;
    for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)covered.add([i,parts[i],j,parts[j]].join());
    const {nodes,joints,floor,mount}=hardware(state);
    const wheels=nodes.filter(g=>g.tag==='tyre');
    const tally=new Map();
    assert.equal(wheels.length,[6,3,10,6,3,3][parts[4]]);
    assert.equal(mount.length,parts[5]===6?8:10);
    let count=0;
    for(const g of nodes){
      assert.equal(g.data.length%36,0);
      assert(g.data.every(Number.isFinite));
      count+=g.data.length/36;
      if(g.parent)assert.equal(g.owner,g.parent.owner);
      if(g.data.length)tally.set(g.owner,true);
    }
    largest=Math.max(largest,count);
    assert.equal(tally.size,parts[5]===6?5:6);
    const middle=mount[1];
    if([1,3,4].includes(parts[1])){
      const panes=[];
      for(let i=0;i<middle.data.length;i+=12)if(middle.data[i+9]===4)panes.push(middle.data[i+2]);
      assert(Math.max(...panes)-Math.min(...panes)>2,'cabin glazing spans the cabin');
    }
    for(let j=0;j<=20;j++){
      const t=j/20;
      for(const g of nodes){
        const local=typeof g.local==='function'?g.local(t,t*6,0):g.local;
        near(dot(local[0],cross(local[1],local[2])),1);
        g.world=g.parent?chain(g.parent.world,local):local;
        assert(g.world.flat().every(Number.isFinite));
      }
      for(const tyre of wheels){
        const bottom=tyre.world[3][1]-tyre.radius;
        assert(bottom>=floor-1e-5);
        if(j===20)near(bottom,floor);
      }
      samples++;
    }
    for(const g of nodes)for(let i=0;i<g.data.length;i+=12){
      const y=g.world[3][1]+g.world[0][1]*g.data[i]+g.world[1][1]*g.data[i+1]+g.world[2][1]*g.data[i+2];
      assert(y>=floor-1e-5,'ground clearance '+code);
    }
    const pairs=new Map();
    for(const j of joints){
      if(!pairs.has(j.id))pairs.set(j.id,[]);
      pairs.get(j.id).push(j);
    }
    assert.equal(pairs.size,parts[5]===6?7:9);
    for(const pair of pairs.values()){
      assert.equal(pair.length,2);
      const separation=gap=>{
        const [a,b]=pair.map(({g,p})=>point(g.local(1,0,gap),p));
        return Math.hypot(...a.map((v,i)=>v-b[i]));
      };
      near(separation(0),0);assert(separation(1)>1.8);
    }
  }
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
    for(const a of variants[i].keys())for(const b of variants[j].keys())
      assert(covered.has([i,a,j,b].join()));
  }
  for(let solo=0;solo<6;solo++){
    const {nodes}=hardware({...decode('1234561'),solo});
    assert(nodes.length&&nodes.every(g=>g.owner===solo));
  }
  console.log('Strata assembly · '+cases.size+' builds, '+covered.size+' part pairs, '+samples+' poses, largest '+largest+' triangles.');
}
