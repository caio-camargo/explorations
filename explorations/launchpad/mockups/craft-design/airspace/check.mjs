import assert from 'node:assert/strict';
export function check({hardware,reference,chain,point,dot,cross}){
  let peak=0,samples=0;
  const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' differs from '+b);
  assert.equal(new Set(reference.names.flat()).size,18);
  for(let school=0;school<6;school++)for(let kind=0;kind<3;kind++){
    const {nodes,floor}=hardware({school,kind,apron:true});
    const tags=k=>nodes.filter(g=>g.tag===k);
    const wheels=tags('tyre');
    assert.equal(wheels.length,6);
    assert.equal(tags('leg').length,3);
    assert.equal(tags('door').length,6);
    assert.equal(tags('apron').length,1);
    let total=0;
    for(const g of nodes){
      assert.equal(g.data.length%36,0);
      assert(g.data.every(Number.isFinite));
      total+=g.data.length/36;
    }
    peak=Math.max(peak,total);
    let last=Infinity;
    for(let j=0;j<=40;j++){
      const t=j/40;
      for(const g of nodes){
        const m=typeof g.local==='function'?g.local(t):g.local;
        assert(m.flat().every(Number.isFinite));
        near(dot(m[0],cross(m[1],m[2])),1);
        g.world=g.parent?chain(g.parent.world,m):m;
      }
      for(const tyre of wheels){
        const y=tyre.world[3][1]-tyre.radius;
        assert(y>=floor-1e-5);
        if(t===1)near(y,floor);
      }
      const y=wheels[0].world[3][1];
      assert(y<=last+1e-6);
      last=y;
      if(t===1){
        near(tags('apron')[0].world[3][1],floor);
        for(const g of nodes)if(g.tag!=='apron')for(let i=0;i<g.data.length;i+=12){
          const v=point(g.world,g.data.slice(i,i+3));
          assert(v[1]>=floor-1e-5,'ground contact '+school+'/'+kind);
        }
      }
      samples++;
    }
  }
  console.log('Strata · 18 aircraft, '+samples+' gear poses. Largest assembly '+peak+' triangles.');
}
